# %% [markdown]
# # Habit video head: teach the app's video model 16 more everyday habits
#
# The app's video check is MoViNet-A0-Stream (Kinetics-600). This notebook keeps that model
# exactly as it is (frozen) and trains a small extra "head" on its 2048-number understanding
# layer, so it also recognizes habits Kinetics doesn't have: laptop work, reading, journaling,
# drinking water, eating, medicine, dishes, cooking, cleaning, tidying, hand washing, waking up,
# getting dressed, grooming, going to bed and laundry.
#
# Data: Charades (Allen Institute for AI), ~10,000 home videos. Its license is non-commercial:
# fine for a personal app, but the head must be retrained on other data before any commercial use.
# Every clip is also used in degraded versions (dark, blurry, low resolution, compressed, shaky,
# low frame rate) so the head works on poor phone footage too.
#
# Run on a GPU runtime: Runtime > Change runtime type > T4 GPU, then Runtime > Run all.

# %% Setup
import os, subprocess, sys, time, json, csv, random, math
LOCAL = os.environ.get('LOCAL_TEST') == '1'   # quick pipeline check on a laptop, no GPU or data
ROOT = os.environ.get('WORK', '/content')
os.makedirs(ROOT, exist_ok=True); os.chdir(ROOT)
if not LOCAL:
    subprocess.run('nvidia-smi -L', shell=True)
    subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', 'onnxruntime-gpu', 'onnx'], check=True)
import numpy as np, onnx, onnxruntime as ort, cv2
from onnx import helper, numpy_helper, TensorProto
print('onnxruntime', ort.__version__, ort.get_available_providers())

# %% Download: labels (3 MB), videos (15.6 GB, 480p) and the app's model (15 MB)
def sh(cmd):
    print('$', cmd); r = subprocess.run(cmd, shell=True)
    if r.returncode: raise RuntimeError(cmd)
CH = 'https://ai2-public-datasets.s3-us-west-2.amazonaws.com/charades/'
MODEL_URL = 'https://huggingface.co/mlboydaisuke/MoViNet-A0-Stream-OpenVINO/resolve/main/movinet_a0_stream.onnx'
if not LOCAL:
    t0 = time.time()
    if not os.path.exists('Charades/Charades_v1_train.csv'):
        sh(f'wget -q -c {CH}Charades.zip && unzip -q -o Charades.zip')
    if not os.path.exists('movinet_a0_stream.onnx'):
        sh(f'wget -q -O movinet_a0_stream.onnx {MODEL_URL}')
    assert os.path.getsize('movinet_a0_stream.onnx') == 15243826, 'not the same model as the app'
    if not os.path.isdir('Charades_v1_480'):
        sh(f'wget -q -c {CH}Charades_v1_480.zip')
        sh('unzip -q -o Charades_v1_480.zip && rm Charades_v1_480.zip')
    print(f'downloads ready in {(time.time() - t0) / 60:.1f} min;', len(os.listdir('Charades_v1_480')), 'videos')

# %% A batched copy of the app's model that also outputs the 2048-d features
# Same weights; checked to give the same answers as the original (max difference ~5e-6).
DIMS = [2, 2, 2, 4, 2, 2, 4, 2, 2, 2, 4]           # stream buffer depth of each temporal conv
OFFS = [sum(DIMS[:i]) for i in range(11)]
FEAT = 'stream_model.MoViNetA0Stream/movinets.models.Swish_1;1'
nm = lambda i: f'serving_default_args_{i}'
on = lambda i: f'serving_default_output_{i}_output'

def batchify(src, dst):
    m = onnx.load(src); g = m.graph
    inits = {i.name: i for i in g.initializer}
    for n in g.node:
        if n.op_type == 'Reshape' and n.input[1] in inits:
            a = numpy_helper.to_array(inits[n.input[1]]).copy()
            if a.ndim == 1 and len(a) >= 2 and a[0] == 1 and -1 not in a:
                a[0] = -1; inits[n.input[1]].CopyFrom(numpy_helper.from_array(a.astype(np.int64), n.input[1]))
        if n.op_type == 'ReduceSum':
            for a in n.attribute:
                if a.name == 'keepdims': a.i = 1
    for v in list(g.input) + list(g.output):
        d = v.type.tensor_type.shape.dim
        if len(d): d[0].ClearField('dim_value'); d[0].dim_param = 'N'
    g.node.append(helper.make_node('Identity', [FEAT], ['features']))
    g.output.append(helper.make_tensor_value_info('features', TensorProto.FLOAT, None))
    for i in range(16):   # running pool sums, kept inside the graph so state never leaves the GPU
        g.node.append(helper.make_node('Add', [on(12 + i), nm(29 + i)], [f'psum_{i}']))
        g.output.append(helper.make_tensor_value_info(f'psum_{i}', TensorProto.FLOAT, None))
    del g.value_info[:]
    onnx.save(m, dst)

MODEL_SRC = os.environ.get('MODEL_SRC', 'movinet_a0_stream.onnx')
batchify(MODEL_SRC, 'movinet_batch.onnx')

class Runner:
    """Feeds N clips through the stream model in lockstep; returns features at chosen frames."""
    def __init__(self, path):
        so = ort.SessionOptions(); so.log_severity_level = 3
        prov = [p for p in ['CUDAExecutionProvider', 'CPUExecutionProvider'] if p in ort.get_available_providers()]
        self.s = ort.InferenceSession(path, so, providers=prov)
        self.dev = 'cuda' if self.s.get_providers()[0] == 'CUDAExecutionProvider' else 'cpu'
        self.shapes = {i.name: i.shape for i in self.s.get_inputs()}
        self.outs = ['features'] + [on(1 + c) for c in range(11)] + [f'psum_{i}' for i in range(16)]
        print('feature model on', self.dev)

    def _val(self, a):
        return ort.OrtValue.ortvalue_from_numpy(np.ascontiguousarray(a), self.dev, 0)

    def run(self, clips, keep):
        """clips: uint8 [N, T, 172, 172, 3] RGB; keep: frame indices to return features at."""
        N, T = clips.shape[:2]
        z = lambda k: self._val(np.zeros([N] + list(self.shapes[k][1:]), np.float32))
        hist = [[z(nm(1 + OFFS[c] + i)) for i in range(DIMS[c])] for c in range(11)]
        psum = [z(nm(29 + i)) for i in range(16)]
        one = self._val(np.ones((N, 1, 1, 1), np.float32))
        got = {}
        for t in range(T):
            io = self.s.io_binding()
            io.bind_cpu_input(nm(0), np.ascontiguousarray(clips[:, t].transpose(0, 3, 1, 2), dtype=np.float32) / np.float32(255))
            io.bind_cpu_input(nm(45), np.full((N, 1, 1, 1), 1 / (t + 1), np.float32))
            io.bind_ortvalue_input(nm(46), one)
            for c in range(11):
                for i in range(DIMS[c]): io.bind_ortvalue_input(nm(1 + OFFS[c] + i), hist[c][i])
            for i in range(16): io.bind_ortvalue_input(nm(29 + i), psum[i])
            for o in self.outs: io.bind_output(o, self.dev)
            self.s.run_with_iobinding(io)
            res = dict(zip(self.outs, io.get_outputs()))
            for c in range(11): hist[c] = hist[c][1:] + [res[on(1 + c)]]
            psum = [res[f'psum_{i}'] for i in range(16)]
            if t in keep: got[t] = res['features'].numpy().reshape(N, -1).astype(np.float16)
        return got

runner = Runner('movinet_batch.onnx')

# %% Habit categories (Charades action classes) and 8-second training windows
CATS = {
    'laptop': ['c052'], 'reading': ['c032'], 'writing': ['c145'], 'drinking': ['c106'],
    'eating': ['c156', 'c065'], 'medicine': ['c129'], 'dishes': ['c121', 'c111'], 'cooking': ['c147'],
    'cleaning': ['c102', 'c013', 'c091', 'c095'], 'tidying': ['c127', 'c012', 'c082', 'c114', 'c004', 'c075'],
    'handwash': ['c139'], 'wakeup': ['c133', 'c146'], 'dressing': ['c148'], 'hair': ['c144'],
    'bed': ['c134'], 'laundry': ['c005'],
}
# close look-alikes: neither a yes nor a no for that habit (e.g. watching a video on a laptop)
IGNORE = {'laptop': ['c051'], 'reading': ['c026', 'c027', 'c025'], 'writing': ['c115']}
NAMES = list(CATS); K = len(NAMES)
FAKES = {'phone': ['c016', 'c019', 'c015'], 'tv': ['c132', 'c131'], 'sofa': ['c123', 'c122']}
WIN, FPS, T = 8.0, 5, 40
KEEP = (14, 24, 39)          # features after 3 s, 5 s and 8 s (the app judges from 3 s on)
POS_MIN = 3.0                # seconds of the habit inside the window to count as a yes
CAP_TRAIN = 500 if not LOCAL else 3

def read_split(split):
    out = []
    for r in csv.DictReader(open(f'Charades/Charades_v1_{split}.csv', encoding='utf8')):
        acts = {}
        for a in (r['actions'] or '').split(';'):
            if a:
                c, s, e = a.split(' '); acts.setdefault(c, []).append((float(s), float(e)))
        out.append({'id': r['id'], 'len': float(r['length']), 'acts': acts, 'split': split})
    return out

def covered(ints, a, b):
    segs = sorted((max(s, a), min(e, b)) for s, e in ints if e > a and s < b)
    tot, cur = 0.0, None
    for s, e in segs:
        if cur and s <= cur[1]: cur = (cur[0], max(cur[1], e))
        else:
            if cur: tot += cur[1] - cur[0]
            cur = (s, e)
    return tot + (cur[1] - cur[0] if cur else 0.0)

def label(v, a):
    b = a + WIN; y = np.zeros(K, np.float32); m = np.ones(K, np.float32)
    for k, cat in enumerate(NAMES):
        cov = covered([iv for c in CATS[cat] for iv in v['acts'].get(c, [])], a, b)
        if cov >= POS_MIN: y[k] = 1
        elif cov > 0.5: m[k] = 0
        if not y[k] and covered([iv for c in IGNORE.get(cat, []) for iv in v['acts'].get(c, [])], a, b) > 0.5: m[k] = 0
    fake = [f for f, cs in FAKES.items() if covered([iv for c in cs for iv in v['acts'].get(c, [])], a, b) >= POS_MIN]
    return y, m, fake

def windows(vids, rng, cap):
    jobs, per = [], {c: 0 for c in NAMES}
    insts = [(v, cat, s, e) for v in vids for cat in NAMES for c in CATS[cat] for s, e in v['acts'].get(c, [])]
    rng.shuffle(insts)
    for v, cat, s, e in insts:
        if cap and per[cat] >= cap: continue
        L = e - s
        a = rng.uniform(s, e - WIN) if L >= WIN else s - (WIN - L) / 2 + rng.uniform(-1, 1)
        a = min(max(0.0, a), max(0.0, v['len'] - WIN))
        y, m, fake = label(v, a)
        if y.sum() == 0: continue
        per[cat] += 1; jobs.append(dict(vid=v['id'], start=a, split=v['split'], y=y, m=m, fake=fake))
    nbg = (3000 if vids[0]['split'] == 'train' else 800) if not LOCAL else 4
    for v in rng.sample(vids, min(nbg, len(vids))):   # everyday footage that isn't (mostly) a habit
        a = rng.uniform(0, max(0.0, v['len'] - WIN)); y, m, fake = label(v, a)
        jobs.append(dict(vid=v['id'], start=a, split=v['split'], y=y, m=m, fake=fake))
    return jobs, per

rng = random.Random(7)
train_v, test_v = read_split('train'), read_split('test')
val_ids = set(v['id'] for v in rng.sample(train_v, len(train_v) // 10))   # held out to pick thresholds
for v in train_v:
    if v['id'] in val_ids: v['split'] = 'val'
jobs_tr, per_tr = windows([v for v in train_v if v['split'] == 'train'], rng, CAP_TRAIN)
jobs_va, _ = windows([v for v in train_v if v['split'] == 'val'], rng, 0 if not LOCAL else 2)
jobs_te, per_te = windows(test_v, rng, 0 if not LOCAL else 2)
JOBS = jobs_tr + jobs_va + jobs_te
print('windows: train', len(jobs_tr), 'val', len(jobs_va), 'test', len(jobs_te))
print('train examples per habit:', per_tr)

# %% Decoding (ffmpeg, 5 frames a second, centre square like the app) and poor-footage versions
S = 172
VF = f'fps={FPS},scale={S}:{S}:force_original_aspect_ratio=increase,crop={S}:{S}'

def decode(job):
    if LOCAL:   # no videos on the laptop: random frames just to check the pipeline
        return np.random.default_rng(abs(hash(job['vid'])) % 2**32).integers(0, 255, (T, S, S, 3), dtype=np.uint8)
    # one thread each (2 CPU cores on free Colab), and skip B-frames: at 30 fps there are plenty of
    # frames left for 5 a second, and decoding is the slow part of this whole run
    cmd = ['ffmpeg', '-v', 'error', '-threads', '1', '-skip_frame', 'bidir', '-skip_loop_filter', 'all', '-ss', f"{job['start']:.2f}", '-i', f"Charades_v1_480/{job['vid']}.mp4",
           '-t', f'{WIN + 0.4:.2f}', '-an', '-vf', VF, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    raw = subprocess.run(cmd, capture_output=True).stdout
    n = len(raw) // (S * S * 3)
    if n < 10: return None
    f = np.frombuffer(raw, np.uint8)[:n * S * S * 3].reshape(n, S, S, 3)
    return f[:T] if n >= T else np.concatenate([f, np.repeat(f[-1:], T - n, 0)])

def degrade(clip, r):
    """2-4 random problems of real phone footage."""
    x = clip.copy()
    ops = r.choice(['blur', 'lowres', 'jpeg', 'noise', 'dark', 'contrast', 'shake', 'lowfps', 'color'], size=r.integers(2, 5), replace=False)
    for op in ops:
        if op == 'blur':
            k = int(r.choice([3, 5, 7])); x = np.stack([cv2.GaussianBlur(f, (k, k), 0) for f in x])
        elif op == 'lowres':
            d = int(S / r.uniform(2, 4.5)); x = np.stack([cv2.resize(cv2.resize(f, (d, d), interpolation=cv2.INTER_AREA), (S, S)) for f in x])
        elif op == 'jpeg':
            q = int(r.integers(8, 35)); x = np.stack([cv2.imdecode(cv2.imencode('.jpg', f, [cv2.IMWRITE_JPEG_QUALITY, q])[1], 1) for f in x])
        elif op == 'noise':
            x = np.clip(x + r.standard_normal(x.shape, dtype=np.float32) * np.float32(r.uniform(5, 20)), 0, 255).astype(np.uint8)
        elif op == 'dark':
            x = np.clip(255 * (np.arange(256) / 255.0) ** r.uniform(1.3, 2.2) * r.uniform(0.45, 0.85), 0, 255).astype(np.uint8)[x]
        elif op == 'contrast':
            mu = x.mean(); x = np.clip((np.arange(256) - mu) * r.uniform(0.45, 0.8) + mu, 0, 255).astype(np.uint8)[x]
        elif op == 'shake':
            x = np.stack([cv2.warpAffine(f, np.float32([[1, 0, r.uniform(-8, 8)], [0, 1, r.uniform(-8, 8)]]), (S, S), borderMode=cv2.BORDER_REFLECT) for f in x])
        elif op == 'lowfps':
            x = x[np.repeat(np.arange(0, T, 2), 2)[:T]]
        elif op == 'color':
            g = r.uniform(0.75, 1.25, 3); x = np.stack([np.clip(np.arange(256) * g[c], 0, 255).astype(np.uint8)[x[..., c]] for c in range(3)], -1)
    if r.random() < 0.5: x = x[:, :, ::-1]
    return x

# %% Extract features for every window and version (the long step: about an hour on a T4)
from multiprocessing.pool import ThreadPool as Pool   # decoding runs inside ffmpeg, so threads suffice
B = 64 if not LOCAL else 4
nr = np.random.default_rng(11)
feats = {t: [] for t in KEEP}; meta = []      # meta: (job index, 'clean' | 'poor')
pend, pmeta = [], []

def prep(j):
    """Decode one window and make its versions (runs in the worker threads, not the main loop)"""
    clip = decode(JOBS[j])
    if clip is None: return j, None
    r = np.random.default_rng(1000 + j)
    vers = [('clean', clip if r.random() < 0.5 else clip[:, :, ::-1])]
    vers += [('poor', degrade(clip, r)) for _ in range(2 if JOBS[j]['split'] == 'train' else 1)]
    return j, vers

def flush():
    global pend, pmeta
    if not pend: return
    out = runner.run(np.stack(pend), KEEP)
    for t in KEEP: feats[t].append(out[t])
    meta.extend(pmeta); pend, pmeta = [], []

t0 = time.time(); done = 0
with Pool(max(2, (os.cpu_count() or 2) * 2)) as pool:
    for j, vers in pool.imap_unordered(prep, range(len(JOBS)), chunksize=2):
        if vers is None: continue
        for kind, v in vers: pend.append(v); pmeta.append((j, kind))
        if len(pend) >= B: flush()
        done += 1
        if done % 500 == 0:
            el = time.time() - t0; print(f'{done}/{len(JOBS)} windows, {el / 60:.0f} min, ~{el / done * (len(JOBS) - done) / 60:.0f} min left', flush=True)
flush()
F = {t: np.concatenate(feats[t]) for t in KEEP}
JI = np.array([m[0] for m in meta]); KIND = np.array([m[1] for m in meta])
np.savez('features.npz', **{f'f{t}': F[t] for t in KEEP}, ji=JI, kind=KIND)
print(f'features for {len(JI)} clips in {(time.time() - t0) / 60:.0f} min')

# %% Train the head (2048 -> 256 -> 16), multi-label
import torch, torch.nn as nn
dev = 'cuda' if torch.cuda.is_available() else 'cpu'
Y = np.stack([JOBS[j]['y'] for j in JI]); M = np.stack([JOBS[j]['m'] for j in JI])
SPLIT = np.array([JOBS[j]['split'] for j in JI])
tr = SPLIT == 'train'
Xtr = np.concatenate([F[t][tr] for t in KEEP]).astype(np.float32)
Ytr, Mtr = np.tile(Y[tr], (len(KEEP), 1)), np.tile(M[tr], (len(KEEP), 1))
mu, sd = Xtr.mean(0), Xtr.std(0) + 1e-4

class Head(nn.Module):
    def __init__(self):
        super().__init__()
        self.register_buffer('mu', torch.tensor(mu)); self.register_buffer('sd', torch.tensor(sd))
        self.net = nn.Sequential(nn.Dropout(0.2), nn.Linear(2048, 256), nn.ReLU(), nn.Dropout(0.3), nn.Linear(256, K))
    def forward(self, x): return self.net((x - self.mu) / self.sd)

def scores(model, split):
    model.eval(); sel = SPLIT == split
    with torch.no_grad():
        return np.stack([torch.sigmoid(model(torch.tensor(F[t][sel].astype(np.float32), device=dev))).cpu().numpy() for t in KEEP]), sel

def ap(s, y):   # average precision of one habit
    o = np.argsort(-s); y = y[o]; tp = np.cumsum(y)
    return float((tp / np.arange(1, len(y) + 1))[y == 1].mean()) if y.sum() else float('nan')

model = Head().to(dev)
pos = (Ytr * Mtr).sum(0); neg = ((1 - Ytr) * Mtr).sum(0)
lossf = nn.BCEWithLogitsLoss(reduction='none', pos_weight=torch.tensor(np.clip(neg / np.maximum(pos, 1), 1, 15), device=dev))
opt = torch.optim.AdamW(model.parameters(), 1e-3, weight_decay=1e-3)
EPOCHS = 30 if not LOCAL else 2
sched = torch.optim.lr_scheduler.OneCycleLR(opt, 2e-3, total_steps=EPOCHS * math.ceil(len(Xtr) / 512))
Xt, Yt, Mt = (torch.tensor(a, device=dev) for a in (Xtr, Ytr, Mtr))
best, best_state = -1, None
for ep in range(EPOCHS):
    model.train(); perm = torch.randperm(len(Xt), device=dev)
    for i in range(0, len(Xt), 512):
        b = perm[i:i + 512]
        loss = (lossf(model(Xt[b]), Yt[b]) * Mt[b]).sum() / Mt[b].sum().clamp(min=1)
        opt.zero_grad(); loss.backward(); opt.step(); sched.step()
    sv, sel = scores(model, 'val'); smax = sv.max(0)
    mAP = np.nanmean([ap(smax[:, k][M[sel][:, k] > 0], Y[sel][:, k][M[sel][:, k] > 0]) for k in range(K)])
    if mAP > best: best, best_state = mAP, {k: v.clone() for k, v in model.state_dict().items()}
    print(f'epoch {ep + 1}: loss {loss.item():.3f}, val mAP {mAP:.3f}')
model.load_state_dict(best_state)

# %% Pick each habit's pass line on the val set, then report on the untouched test set
# A clip passes, as in the app, if the score clears the line at 3, 5 or 8 seconds.
FALSE_PASS = 0.03     # at most 3% of non-habit clips may pass
sv, sel = scores(model, 'val'); smax = sv.max(0); yv, mv = Y[sel], M[sel]
TH = []
for k in range(K):
    negs = np.sort(smax[:, k][(yv[:, k] == 0) & (mv[:, k] > 0)])
    TH.append(float(max(0.5, negs[int(len(negs) * (1 - FALSE_PASS))] if len(negs) else 0.5)))
st, sel = scores(model, 'test'); sm = st.max(0); yt, mt, kt = Y[sel], M[sel], KIND[sel]
fk = [JOBS[j]['fake'] for j in JI[sel]]
passed = sm >= np.array(TH)
lines = [f'{"habit":10s} {"tests":>5s} {"good video":>10s} {"poor video":>10s} {"by 3 s":>7s} {"false pass":>10s}  most mistaken for']
summary = {}
for k, cat in enumerate(NAMES):
    P = (yt[:, k] == 1); Nn = (yt[:, k] == 0) & (mt[:, k] > 0)
    rc = passed[P & (kt == 'clean'), k].mean(); rp = passed[P & (kt == 'poor'), k].mean()
    r3 = (st[0][:, k] >= TH[k])[P & (kt == 'clean')].mean(); fp = passed[Nn, k].mean()
    conf = {}
    for i in np.where(Nn & passed[:, k])[0]:
        for k2 in np.where(yt[i] == 1)[0]: conf[NAMES[k2]] = conf.get(NAMES[k2], 0) + 1
    worst = max(conf, key=conf.get) if conf else '-'
    summary[cat] = dict(good=round(float(rc), 3), poor=round(float(rp), 3), by3s=round(float(r3), 3), false_pass=round(float(fp), 3), threshold=round(TH[k], 3), tests=int(P.sum()))
    lines.append(f'{cat:10s} {int(P.sum()):5d} {rc:10.0%} {rp:10.0%} {r3:7.0%} {fp:10.1%}  {worst}')
for f in FAKES:   # phone scrolling, TV, sofa: should not pass as any habit
    idx = [i for i in range(len(fk)) if f in fk[i] and yt[i].sum() == 0]
    if idx: lines.append(f'fake "{f}" clips passing as some habit: {passed[idx].any(1).mean():.0%} of {len(idx)}')
report = '\n'.join(lines); print(report)

# %% Save the head for the app (ONNX, ~2 MB) plus its settings and the report
model.eval().cpu()
torch.onnx.export(model, torch.zeros(1, 2048), 'habit_head.onnx', input_names=['features'], output_names=['logits'],
                  dynamic_axes={'features': {0: 'n'}, 'logits': {0: 'n'}}, opset_version=17, dynamo=False)
meta_out = dict(habits=NAMES, thresholds=TH, charades_classes=CATS, keep_frames=list(KEEP), fps=FPS, size=S,
                data='Charades (AI2), non-commercial license: personal use only', results=summary, report=report)
json.dump(meta_out, open('habit_head.json', 'w'), indent=1)
print('saved habit_head.onnx', os.path.getsize('habit_head.onnx'), 'bytes and habit_head.json')
if not LOCAL:
    from google.colab import files
    files.download('habit_head.onnx'); files.download('habit_head.json')
