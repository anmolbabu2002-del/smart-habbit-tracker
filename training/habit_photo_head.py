# %% [markdown]
# # Habit photo head: teach the app's photo check from real photos
#
# The app's photo check is CLIP ViT-B/32 used "zero-shot": it compares the photo with text
# descriptions of the habit ("a person reading a book") and of everyday scenes. It was never
# shown real photos of our habits. This notebook keeps CLIP exactly as it is (frozen) and trains
# a tiny extra "head" on CLIP's 512-number picture summary, from real labelled photos. In the
# app a photo passes if the old check OR the head is sure, and the head ships only for the
# habits where the test below shows it helps without letting more cheats through.
#
# Data: Stanford 40 Actions (Stanford Vision Lab), 9,532 photos of 40 everyday actions, 305 MB.
# Licence: research use. Fine for a free personal app; retrain on other data before any
# commercial use.
#
# Every photo is also used the way a weak phone camera would take it (dark, then brightened the
# way the app does it; low resolution with grain and compression; blurry), and as a cheat: the
# photo shown on a screen (bezel, glare, screen tint), which must never pass.
#
# Run on a GPU runtime: Runtime > Change runtime type > T4 GPU, then Runtime > Run all.
# About 25 minutes (preparing the photo copies on Colab's 2 CPU cores is the slow part). At the end it downloads photo_head.json for app/public/models/.

# %% Setup
import os, sys, subprocess, json, random, time, io, math, zipfile, urllib.request
LOCAL = os.environ.get('LOCAL_TEST') == '1'   # quick pipeline check on a laptop: fake photos, tiny random CLIP
ROOT = os.environ.get('WORK', '/content')
os.makedirs(ROOT, exist_ok=True); os.chdir(ROOT)
if not LOCAL:
    subprocess.run('nvidia-smi -L', shell=True)
    subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', 'onnxruntime'], check=True)
import numpy as np, torch
from PIL import Image, ImageFilter, ImageDraw, ImageEnhance
from transformers import CLIPModel, CLIPProcessor, CLIPConfig, CLIPImageProcessor
from sklearn.linear_model import LogisticRegression
random.seed(0); np.random.seed(0); torch.manual_seed(0)
DEV = 'cuda' if torch.cuda.is_available() else 'cpu'
print('device', DEV)
T0 = time.time()

# %% What the app does today (kept in step with app/src/lib/proof.ts)
RAW = 'https://raw.githubusercontent.com/anmolbabu2002-del/smart-habbit-tracker/main/app/src/lib/proof-data.json'
THRESHOLD, FAMILY_THRESHOLD = 0.45, 0.62
FAMILIES = [
    ['pushups', 'squats', 'plank', 'yoga', 'stretch', 'skipping', 'gym', 'workout', 'sports'],
    ['meditate', 'yoga', 'stretch'], ['walking', 'running', 'walkdog', 'cycling'], ['reading', 'study', 'writing', 'coding'],
    ['dishes', 'makebed', 'cleaning'], ['cooking', 'healthyfood'], ['teeth', 'skincare']]
def family(c): return sorted({c, *[x for f in FAMILIES if c in f for x in f]})
if LOCAL:
    DATA = {'categories': [{'id': c, 'show': [f'a person {c}'], 'exclude': []} for c in
             ['reading', 'writing', 'coding', 'cooking', 'dishes', 'cleaning', 'teeth', 'water', 'plants', 'music', 'running', 'walkdog', 'cycling', 'study', 'healthyfood', 'makebed', 'skincare', 'walking']],
            'scenes': ['an empty room', 'a phone or computer screen']}
else:
    DATA = json.loads(urllib.request.urlopen(RAW).read())
CATS = {c['id']: c for c in DATA['categories']}
SCENES = DATA['scenes']

# Stanford 40 actions that show each app habit. The other actions are everyday things that
# should NOT pass (phoning, texting, watching TV, smoking, waving, ...).
MAP = {
    'reading': ['reading'], 'writing': ['writing_on_a_book', 'writing_on_a_board'], 'coding': ['using_a_computer'],
    'cooking': ['cooking', 'cutting_vegetables'], 'dishes': ['washing_dishes'], 'cleaning': ['cleaning_the_floor'],
    'teeth': ['brushing_teeth'], 'water': ['drinking'], 'plants': ['gardening'], 'music': ['playing_guitar', 'playing_violin'],
    'running': ['running'], 'walkdog': ['walking_the_dog'], 'cycling': ['riding_a_bike']}
HEADS = list(MAP)

# %% Download: Stanford 40 photos (305 MB) and splits, and the app's own compressed vision model (89 MB)
def sh(cmd):
    print('$', cmd); r = subprocess.run(cmd, shell=True)
    if r.returncode: raise RuntimeError(cmd)
S40 = 'https://vision.stanford.edu/Datasets/'
APP_MODEL = 'https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/onnx/vision_model_quantized.onnx'
if not LOCAL:
    if not os.path.exists('JPEGImages'): sh(f'wget -q {S40}Stanford40_JPEGImages.zip && unzip -q -o Stanford40_JPEGImages.zip')
    if not os.path.exists('ImageSplits'): sh(f'wget -q {S40}Stanford40_ImageSplits.zip && unzip -q -o Stanford40_ImageSplits.zip')
    if not os.path.exists('vision_model_quantized.onnx'): sh(f'wget -q -O vision_model_quantized.onnx {APP_MODEL}')
    ACTIONS = [l.split()[0] for l in open('ImageSplits/actions.txt').read().splitlines()[1:] if l.strip()]
    def split(name): return {a: open(f'ImageSplits/{a}_{name}.txt').read().split() for a in ACTIONS}
    TRAIN, TEST = split('train'), split('test')
    PATH = lambda f: f'JPEGImages/{f}'
else:  # fake photos: a coloured shape per action, so the pipeline runs end to end
    ACTIONS = sorted({a for v in MAP.values() for a in v} | {'phoning', 'texting_message', 'watching_TV'})
    os.makedirs('fake', exist_ok=True)
    def fake(a, i):
        p = f'fake/{a}_{i:03d}.jpg'
        if not os.path.exists(p):
            r = random.Random(hash(a) % 1000 + i); im = Image.new('RGB', (320, 240), tuple(r.randrange(256) for _ in range(3)))
            ImageDraw.Draw(im).ellipse([r.randrange(100), r.randrange(80), 200 + r.randrange(100), 160 + r.randrange(80)], fill=tuple((hash(a) >> k) & 255 for k in (0, 8, 16)))
            im.save(p)
        return os.path.basename(p)
    TRAIN = {a: [fake(a, i) for i in range(10)] for a in ACTIONS}
    TEST = {a: [fake(a, i) for i in range(10, 16)] for a in ACTIONS}
    PATH = lambda f: f'fake/{f}'
print(len(ACTIONS), 'actions,', sum(map(len, TRAIN.values())), 'train,', sum(map(len, TEST.values())), 'test photos')
HABIT_OF = {a: c for c, acts in MAP.items() for a in acts}   # action -> app habit (None: should not pass)

# %% Photos the way a weak phone camera takes them, and the screen cheat
def app_fix(im):
    """What the app does to a dim or flat frame before checking (frames.ts)"""
    g = np.asarray(im.convert('L').resize((32, 32)), dtype=np.float32)
    mean, spread = g.mean(), g.std()
    if mean >= 90 and spread >= 28: return im
    b = min(2.2, max(1, 115 / max(mean, 20))); k = min(1.6, max(1, 40 / max(spread, 10)))
    return ImageEnhance.Contrast(ImageEnhance.Brightness(im).enhance(b)).enhance(k)
def noise(im, s):
    a = np.asarray(im, dtype=np.float32); a += np.random.normal(0, s, a.shape)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def jpeg(im, q):
    b = io.BytesIO(); im.save(b, 'JPEG', quality=q); b.seek(0); return Image.open(b).convert('RGB')
def dark(im):
    im = ImageEnhance.Brightness(im).enhance(random.uniform(0.22, 0.45))
    return app_fix(jpeg(noise(im, random.uniform(3, 7)), 60))
def weak(im):
    w, h = im.size; k = random.uniform(160, 260) / max(w, h)
    im = im.resize((max(8, int(w * k)), max(8, int(h * k))), Image.BILINEAR).resize((w, h), Image.BILINEAR)
    return app_fix(jpeg(noise(im, random.uniform(6, 14)), random.randint(22, 45)))
def blurry(im): return app_fix(im.filter(ImageFilter.GaussianBlur(random.uniform(1.8, 3.2))))
def screen(im, bg):
    """The photo shown on a phone or laptop screen, photographed: bezel, screen tint, glare, a room behind"""
    W, H = 640, 480
    canvas = bg.resize((W, H)).filter(ImageFilter.GaussianBlur(6))
    sw = random.randint(300, 520); sh_ = int(sw * random.choice([0.62, 0.75, 1.6])); sh_ = min(sh_, H - 40); sw = min(sw, W - 40)
    x, y = random.randint(10, W - sw - 10), random.randint(10, H - sh_ - 10)
    d = ImageDraw.Draw(canvas); d.rounded_rectangle([x - 12, y - 12, x + sw + 12, y + sh_ + 12], radius=14, fill=(18, 18, 22))
    shot = ImageEnhance.Color(im.resize((sw, sh_))).enhance(random.uniform(0.8, 1.2))
    a = np.asarray(shot, dtype=np.float32); a[..., 2] *= random.uniform(1.0, 1.12); a *= random.uniform(0.75, 1.05)
    rows = np.arange(sh_)[:, None, None]; a += 6 * np.sin(rows * random.uniform(0.6, 1.4))   # a little scanline moire
    gl = np.linspace(0, 1, sw)[None, :, None] * np.linspace(1, 0, sh_)[:, None, None]; a += 70 * gl ** 2   # glare
    canvas.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (x, y))
    return weak(canvas) if random.random() < 0.5 else app_fix(canvas)
TRAIN_VIEWS = {'clean': lambda im: app_fix(im), 'dark': dark, 'weak': weak, 'blurry': blurry}
TEST_VIEWS = {'clean': lambda im: app_fix(im), 'dark': dark, 'weak': weak}

# %% CLIP, as in the app
if LOCAL:   # tiny random CLIP: no download, same shapes of everything
    cfg = CLIPConfig(text_config={'hidden_size': 32, 'intermediate_size': 64, 'num_attention_heads': 2, 'num_hidden_layers': 1},
                     vision_config={'hidden_size': 32, 'intermediate_size': 64, 'num_attention_heads': 2, 'num_hidden_layers': 1, 'image_size': 224, 'patch_size': 32},
                     projection_dim=512)
    model = CLIPModel(cfg).eval().to(DEV); proc = CLIPImageProcessor()
    def text_feats(texts): g = np.random.default_rng(len(texts)); v = g.normal(size=(len(texts), 512)); return v / np.linalg.norm(v, axis=1, keepdims=True)
else:
    model = CLIPModel.from_pretrained('openai/clip-vit-base-patch32').eval().to(DEV)
    full = CLIPProcessor.from_pretrained('openai/clip-vit-base-patch32'); proc = full.image_processor
    @torch.no_grad()
    def text_feats(texts):
        t = full.tokenizer(texts, padding=True, return_tensors='pt').to(DEV)
        v = model.text_projection(model.text_model(**t).pooler_output).float().cpu().numpy(); return v / np.linalg.norm(v, axis=1, keepdims=True)

class Photos(torch.utils.data.Dataset):
    def __init__(self, items, views): self.items, self.views = items, views
    def __len__(self): return len(self.items) * len(self.views)
    def __getitem__(self, i):
        (f, bgf), vname = self.items[i // len(self.views)], list(self.views)[i % len(self.views)]
        random.seed(i * 7919 + hash(f) % 997); np.random.seed((i * 7919) % 2**31)
        im = Image.open(PATH(f)).convert('RGB')
        im = screen(im, Image.open(PATH(bgf)).convert('RGB')) if vname == 'screen' else self.views[vname](im)
        return proc(images=im, return_tensors='pt')['pixel_values'][0], i
@torch.no_grad()
def embed(items, views, bs=128):
    ds = Photos(items, views)
    dl = torch.utils.data.DataLoader(ds, batch_size=bs, num_workers=0 if LOCAL else 2)
    out = np.zeros((len(ds), 512), np.float32); pix = []
    for x, idx in dl:
        # CLIP's picture summary, the same as the app's image_embeds (called directly: works on every transformers version)
        v = model.visual_projection(model.vision_model(pixel_values=x.to(DEV)).pooler_output).float().cpu().numpy()
        out[idx.numpy()] = v / np.linalg.norm(v, axis=1, keepdims=True)
    return out.reshape(len(items), len(views), 512)

def items_of(split):
    rows = [(f, a) for a in ACTIONS for f in split[a]]
    bgs = [f for f, _ in rows]; random.Random(1).shuffle(bgs)
    return [(f, bgs[i]) for i, (f, _) in enumerate(rows)], [a for _, a in rows]
tr_items, tr_act = items_of(TRAIN); te_items, te_act = items_of(TEST)
views_tr = {**TRAIN_VIEWS, 'screen': None}; views_te = {**TEST_VIEWS, 'screen': None}
t = time.time(); Etr = embed(tr_items, views_tr); print(f'train: {Etr.shape} in {time.time() - t:.0f}s')
t = time.time(); Ete = embed(te_items, views_te); print(f'test: {Ete.shape} in {time.time() - t:.0f}s')

# %% Today's check (zero-shot), exactly as proof.ts does it
TF = {}
def tf(texts):
    new = [x for x in texts if x not in TF]
    if new:
        for x, v in zip(new, text_feats(['a photo of ' + x for x in new])): TF[x] = v
    return np.stack([TF[x] for x in texts])
def zero_shot(E, c):
    fam = [x for x in family(c) if x in CATS]
    prompts = [p for x in fam for p in CATS[x]['show']]
    excl = {e for x in fam for e in CATS[x].get('exclude', [])}
    scenes = [s for s in SCENES if s not in excl]
    own = (E @ tf(prompts).T * 100).max(-1, keepdims=True)
    logits = np.concatenate([own, E @ tf(scenes).T * 100], -1)
    p = np.exp(logits - logits.max(-1, keepdims=True)); p /= p.sum(-1, keepdims=True)
    return p[..., 0] >= (FAMILY_THRESHOLD if len(fam) > 1 else THRESHOLD)

# %% Train the head: one small yes/no per habit on CLIP's picture summary
VTR = list(views_tr); real_tr = [VTR.index(v) for v in TRAIN_VIEWS]; scr_tr = VTR.index('screen')
rng = np.random.default_rng(0)
val_mask = rng.random(len(tr_items)) < 0.2   # held out to choose each habit's bar
def xy(mask, c):
    X, Y = [], []
    for i in np.where(mask)[0]:
        pos = HABIT_OF.get(tr_act[i]) == c
        for v in real_tr: X.append(Etr[i, v]); Y.append(int(pos))
        X.append(Etr[i, scr_tr]); Y.append(0)        # a screen never passes
    return np.array(X), np.array(Y)
W, B, TH = {}, {}, {}
for c in HEADS:
    X, Y = xy(~val_mask, c)
    clf = LogisticRegression(C=2.0, class_weight='balanced', max_iter=2000).fit(X, Y)
    Xv, Yv = xy(val_mask, c)
    sv = clf.decision_function(Xv)
    # the bar: the lowest score at which at most 1.5% of things that aren't this habit's family pass
    fam = set(family(c))
    nonfam = []
    for i in np.where(val_mask)[0]:
        h = HABIT_OF.get(tr_act[i])
        for v in real_tr:
            if h not in fam: nonfam.append(clf.decision_function(Etr[i, v][None])[0])
        nonfam.append(clf.decision_function(Etr[i, scr_tr][None])[0])
    TH[c] = float(np.quantile(nonfam, 0.985)) if nonfam else 0.0
    W[c], B[c] = clf.coef_[0].astype(np.float32), float(clf.intercept_[0])
print('heads trained', f'{time.time() - T0:.0f}s so far')

# %% The test: photos it never saw. Per habit, before (today) vs after (today OR head)
VTE = list(views_te); real_te = [VTE.index(v) for v in TEST_VIEWS]; scr_te = VTE.index('screen')
def head_pass(E, c):
    """A photo passes the head for habit c if any head in c's family is sure (as the app will use it)"""
    out = np.zeros(E.shape[:-1], bool)
    for x in family(c):
        if x in W: out |= (E @ W[x] + B[x]) >= TH[x]
    return out
report, ship = {}, []
te_act_arr = np.array(te_act)
for c in HEADS:
    fam = set(family(c))
    is_c = np.array([HABIT_OF.get(a) == c for a in te_act])
    not_fam = np.array([HABIT_OF.get(a) not in fam for a in te_act])
    zs, hd = zero_shot(Ete, c), head_pass(Ete, c)
    new = zs | hd
    r = {}
    for k, v in enumerate(TEST_VIEWS):
        vi = real_te[k]
        r[v] = {'real_before': zs[is_c, vi].mean(), 'real_after': new[is_c, vi].mean(),
                'wrong_before': zs[not_fam, vi].mean(), 'wrong_after': new[not_fam, vi].mean()}
    r['screen'] = {'before': zs[:, scr_te].mean(), 'after': new[:, scr_te].mean()}
    real_b = np.mean([r[v]['real_before'] for v in TEST_VIEWS]); real_a = np.mean([r[v]['real_after'] for v in TEST_VIEWS])
    wrong_b = np.mean([r[v]['wrong_before'] for v in TEST_VIEWS]); wrong_a = np.mean([r[v]['wrong_after'] for v in TEST_VIEWS])
    ok = real_a >= real_b + 0.05 and wrong_a <= wrong_b + 0.01 and r['screen']['after'] <= r['screen']['before'] + 0.01
    if ok: ship.append(c)
    report[c] = {'photos': int(is_c.sum()), 'real': [real_b, real_a], 'wrong': [wrong_b, wrong_a], 'screen': [r['screen']['before'], r['screen']['after']], 'by_view': r, 'ship': ok}
    print(f"{c:9s} real photos pass {real_b:5.1%} -> {real_a:5.1%} | wrong photos pass {wrong_b:5.1%} -> {wrong_a:5.1%} | screens {r['screen']['before']:5.1%} -> {r['screen']['after']:5.1%} | {'SHIP' if ok else 'no'}")
print('by camera (all habits): ' + ', '.join(f"{v} {np.mean([report[c]['by_view'][v]['real_before'] for c in HEADS]):.0%}->{np.mean([report[c]['by_view'][v]['real_after'] for c in HEADS]):.0%}" for v in TEST_VIEWS))

# %% Same answers with the app's own compressed model? (a sample of test photos)
import onnxruntime as ort
if not LOCAL and ship:
    sess = ort.InferenceSession('vision_model_quantized.onnx', providers=['CPUExecutionProvider'])
    name = sess.get_inputs()[0].name
    idx = np.random.default_rng(1).choice(len(te_items), min(600, len(te_items)), replace=False)
    same = tot = 0; cos = []
    for i in idx:
        f, _ = te_items[i]; im = app_fix(Image.open(PATH(f)).convert('RGB'))
        x = proc(images=im, return_tensors='np')['pixel_values'].astype(np.float32)
        outs = sess.run(None, {name: x}); v = [o for o in outs if o.shape[-1] == 512][0][0]
        v = v / np.linalg.norm(v); cos.append(float(v @ Ete[i, VTE.index('clean')]))
        for c in ship:
            a = (v @ W[c] + B[c]) >= TH[c]; b = (Ete[i, VTE.index('clean')] @ W[c] + B[c]) >= TH[c]
            same += int(a == b); tot += 1
    print(f'app model vs training model: picture summaries {np.mean(cos):.3f} alike, head answers the same {same / max(tot, 1):.1%}')

# %% Export: only the habits that passed the test
out = {'model': 'Xenova/clip-vit-base-patch32', 'data': 'Stanford 40 Actions (research use)', 'habits': ship,
       'w': [[round(float(x), 5) for x in W[c]] for c in ship], 'b': [round(B[c], 5) for c in ship], 'th': [round(TH[c], 5) for c in ship],
       'report': {c: {k: (v if k == 'ship' or k == 'photos' else [round(float(x), 4) for x in v]) for k, v in report[c].items() if k != 'by_view'} for c in HEADS}}
json.dump(out, open('photo_head.json', 'w'), default=lambda o: o.item() if hasattr(o, 'item') else str(o))  # numpy values
print(f'photo_head.json: {len(ship)} habits ({", ".join(ship) or "none"}), {os.path.getsize("photo_head.json") / 1024:.0f} KB, total {time.time() - T0:.0f}s')
if not LOCAL:
    try:
        from google.colab import files
        files.download('photo_head.json')
    except Exception as e: print('download it from the files panel:', e)
