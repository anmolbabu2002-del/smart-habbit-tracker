/// <reference path="../../node_modules/onnxruntime-web/types.d.ts" />
// Video proof: MoViNet-A0 (Google, Kinetics-600: 600 everyday actions) watches a few seconds of
// live video on the phone and says what the person is doing. It runs on the same ONNX engine the
// photo check already downloaded, so the only extra file is the 15 MB model, shipped with the app.
// Streaming: each frame goes in with the model's memory of the earlier ones (kept here), so
// the clip is understood as movement, not as separate pictures. Nothing is saved or sent.
import { engineURL, proofOf } from './proof';
import type { InferenceSession, Tensor } from 'onnxruntime-web';

const MODEL = 'models/movinet_a0_stream.onnx';
const LABELS = 'models/kinetics600.json';
const DIMS = [2, 2, 2, 4, 2, 2, 4, 2, 2, 2, 4]; // temporal-conv buffer depths (11 convs)
const OFFS = DIMS.map((_, i) => DIMS.slice(0, i).reduce((a, b) => a + b, 0));
export const SIZE = 172;

type Ort = typeof import('onnxruntime-web');
let ort: Ort | null = null;
let session: InferenceSession | null = null;
let labels: string[] = [];
// The habit head: a small add-on trained on the model's 2048-number understanding layer (frozen
// model, Charades home videos) for everyday habits Kinetics lacks. Optional: if its files are
// missing the video check works exactly as before.
const HEAD = 'models/habit_head.onnx';
const HEAD_META = 'models/habit_head.json';
let head: InferenceSession | null = null;
let headNames: string[] = [];
let headTh: number[] = [];
let loading: Promise<void> | null = null;

/** Load the model (once). Safe to call again; resolves when ready. */
export function loadAction(): Promise<void> {
  if (session) return Promise.resolve();
  if (loading) return loading;
  loading = (async () => {
    const mod = (await import('onnxruntime-web/webgpu')) as unknown as Ort;
    mod.env.wasm.numThreads = 1;
    mod.env.wasm.wasmPaths = { mjs: new URL('vendor/ort-wasm-simd-threaded.jsep.mjs', location.href).href, wasm: await engineURL() };
    ort = mod;
    const [buf, names] = await Promise.all([
      fetch(new URL(MODEL, location.href).href).then(r => r.arrayBuffer()),
      fetch(new URL(LABELS, location.href).href).then(r => r.json() as Promise<string[]>)
    ]);
    session = await mod.InferenceSession.create(buf, { executionProviders: ['wasm'] });
    labels = names;
    try {
      const [hb, meta] = await Promise.all([
        fetch(new URL(HEAD, location.href).href).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }),
        fetch(new URL(HEAD_META, location.href).href).then(r => { if (!r.ok) throw 0; return r.json() as Promise<{ habits: string[]; thresholds: number[] }>; })
      ]);
      head = await mod.InferenceSession.create(hb, { executionProviders: ['wasm'] });
      headNames = meta.habits; headTh = meta.thresholds;
    } catch { head = null; }
  })().finally(() => { loading = null; });
  return loading;
}

const zeros = (dims: number[]) => new ort!.Tensor('float32', new Float32Array(dims.reduce((a, b) => a * b, 1)), dims);

/** One clip: feed frames in order, then read what it saw */
export class Clip {
  private hist: Tensor[][] = [];
  private psum: Tensor[] = [];
  private n = 0;
  private logits: Float32Array | null = null;
  private hs: Float32Array | null = null;

  /** A video frame (any canvas), cropped to the centre square (a square frame goes in whole) */
  async add(frame: HTMLCanvasElement) {
    if (!session || !ort) throw new Error('Video check not loaded');
    const c = document.createElement('canvas');
    c.width = c.height = SIZE;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    const s = Math.min(frame.width, frame.height);
    x.drawImage(frame, (frame.width - s) / 2, (frame.height - s) / 2, s, s, 0, 0, SIZE, SIZE);
    const px = x.getImageData(0, 0, SIZE, SIZE).data, plane = SIZE * SIZE;
    const data = new Float32Array(3 * plane);
    for (let i = 0; i < plane; i++) { data[i] = px[i * 4] / 255; data[plane + i] = px[i * 4 + 1] / 255; data[2 * plane + i] = px[i * 4 + 2] / 255; }
    const name = (i: number) => `serving_default_args_${i}`;
    this.n++;
    const feeds: Record<string, Tensor> = {
      [name(0)]: new ort.Tensor('float32', data, [1, 3, SIZE, SIZE]),
      [name(45)]: new ort.Tensor('float32', new Float32Array([1 / this.n]), [1, 1, 1, 1]),
      [name(46)]: new ort.Tensor('float32', new Float32Array([1]), [1, 1, 1, 1])
    };
    for (let c2 = 0; c2 < 11; c2++) for (let i = 0; i < DIMS[c2]; i++) {
      const k = name(1 + OFFS[c2] + i);
      feeds[k] = this.hist[c2]?.[i] || zeros(STATE_SHAPES[1 + OFFS[c2] + i]);
    }
    for (let i = 0; i < 16; i++) {
      const k = name(29 + i);
      feeds[k] = this.psum[i] || zeros(STATE_SHAPES[29 + i]);
    }
    const out = await session.run(feeds);
    const o = (i: number) => out[`serving_default_output_${i}_output`];
    this.logits = o(0).data as Float32Array;
    if (head && out.features) {
      const h = await head.run({ features: new ort.Tensor('float32', out.features.data as Float32Array, [1, 2048]) });
      this.hs = Float32Array.from(h.logits.data as Float32Array, v => 1 / (1 + Math.exp(-v)));
    }
    for (let c2 = 0; c2 < 11; c2++) {
      const prev = this.hist[c2] || Array.from({ length: DIMS[c2] }, (_, i) => feeds[name(1 + OFFS[c2] + i)]);
      this.hist[c2] = [...prev.slice(1), o(1 + c2)];
    }
    for (let i = 0; i < 16; i++) {
      const a = (this.psum[i] || feeds[name(29 + i)]).data as Float32Array, b = o(12 + i).data as Float32Array;
      const sum = new Float32Array(a.length);
      for (let j = 0; j < a.length; j++) sum[j] = a[j] + b[j];
      this.psum[i] = new ort.Tensor('float32', sum, o(12 + i).dims as number[]);
    }
  }

  get frames() { return this.n; }

  /** The habit head's yes-probability for each of its habits (empty without the head) */
  habitScores() { return this.hs || new Float32Array(0); }

  /** Probability of each of the 600 actions */
  probs() {
    if (!this.logits) return new Float32Array(600);
    const l = this.logits, m = Math.max(...l), e = Array.from(l, v => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0);
    return Float32Array.from(e, v => v / s);
  }
}

// Input shapes of the model (read from the .onnx file); the state starts from zeros
const STATE_SHAPES: number[][] = [[1, 3, 172, 172], [1, 80, 22, 22], [1, 80, 22, 22], [1, 80, 22, 22], [1, 80, 22, 22], [1, 80, 22, 22], [1, 80, 22, 22], [1, 184, 11, 11], [1, 184, 11, 11], [1, 184, 11, 11], [1, 184, 11, 11], [1, 112, 11, 11], [1, 112, 11, 11], [1, 184, 11, 11], [1, 184, 11, 11], [1, 184, 11, 11], [1, 184, 11, 11], [1, 184, 11, 11], [1, 184, 11, 11], [1, 184, 11, 11], [1, 184, 11, 11], [1, 184, 11, 11], [1, 184, 11, 11], [1, 184, 11, 11], [1, 184, 11, 11], [1, 384, 6, 6], [1, 384, 6, 6], [1, 384, 6, 6], [1, 384, 6, 6], [1, 24, 1, 1], [1, 80, 1, 1], [1, 80, 1, 1], [1, 80, 1, 1], [1, 184, 1, 1], [1, 112, 1, 1], [1, 184, 1, 1], [1, 184, 1, 1], [1, 184, 1, 1], [1, 184, 1, 1], [1, 184, 1, 1], [1, 384, 1, 1], [1, 280, 1, 1], [1, 280, 1, 1], [1, 344, 1, 1], [1, 480, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1]];

// ── What counts for each habit ──
const EXERCISE = ['bench pressing', 'clean and jerk', 'deadlifting', 'doing aerobics', 'exercising with an exercise ball', 'front raises', 'gymnastics tumbling', 'high kick', 'jogging', 'jumping jacks', 'lunge', 'mountain climber (exercise)', 'pull ups', 'punching bag', 'push up', 'running on treadmill', 'side kick', 'situp', 'skipping rope', 'snatch weight lifting', 'squat', 'stretching arm', 'stretching leg', 'tai chi', 'yoga', 'zumba', 'drop kicking', 'cartwheeling', 'somersaulting', 'breakdancing', 'jumpstyle dancing', 'robot dancing', 'dancing macarena', 'belly dancing'];
const SPORTS = ['dribbling basketball', 'dunking basketball', 'playing basketball', 'shooting basketball', 'kicking soccer ball', 'passing soccer ball', 'juggling soccer ball', 'playing cricket', 'playing badminton', 'playing tennis', 'playing volleyball', 'playing squash or racquetball', 'playing ping pong', 'hitting baseball', 'catching or throwing baseball', 'golf driving', 'golf putting', 'golf chipping', 'playing field hockey', 'playing netball', 'dodgeball', 'skateboarding', 'jogging'];
const BY_CATEGORY: Record<string, string[]> = {
  pushups: EXERCISE, squats: EXERCISE, plank: EXERCISE, yoga: EXERCISE, stretch: EXERCISE, skipping: EXERCISE, gym: EXERCISE, workout: EXERCISE,
  meditate: ['yoga', 'tai chi'],
  sports: [...SPORTS, ...EXERCISE],
  running: ['jogging', 'running on treadmill'], walking: ['walking the dog', 'walking through snow', 'marching', 'jogging'],
  walkdog: ['walking the dog', 'training dog'], cycling: ['riding a bike', 'biking through snow'],
  swimming: ['swimming backstroke', 'swimming breast stroke', 'swimming butterfly stroke', 'swimming front crawl', 'ice swimming'],
  reading: ['reading book', 'reading newspaper'], study: ['reading book', 'reading newspaper', 'writing'], writing: ['writing', 'drawing'],
  coding: ['assembling computer', 'playing keyboard', 'texting'],
  cooking: ['baking cookies', 'chopping vegetables', 'chopping meat', 'cooking egg', 'scrambling eggs', 'cooking sausages (not on barbeque)', 'cooking scallops', 'flipping pancake', 'frying vegetables', 'making a cake', 'making a sandwich', 'making pizza', 'making sushi', 'making tea', 'peeling potatoes', 'preparing salad', 'cutting apple', 'cutting pineapple', 'cutting watermelon', 'grinding meat'],
  healthyfood: ['preparing salad', 'eating carrots', 'eating watermelon', 'cutting apple', 'cutting orange', 'cutting pineapple', 'cutting watermelon', 'peeling apples'],
  plants: ['watering plants', 'planting trees', 'arranging flowers', 'trimming shrubs', 'mowing lawn'],
  dishes: ['washing dishes'], makebed: ['making the bed', 'folding clothes'],
  cleaning: ['sweeping floor', 'mopping floor', 'vacuuming floor', 'cleaning windows', 'cleaning toilet', 'cleaning shoes', 'doing laundry', 'folding clothes', 'ironing', 'washing dishes', 'hand washing clothes'],
  music: ['playing guitar', 'playing bass guitar', 'tapping guitar', 'strumming guitar', 'playing piano', 'playing keyboard', 'playing organ', 'playing violin', 'playing cello', 'playing flute', 'playing drums', 'playing ukulele', 'playing harmonica', 'playing saxophone', 'playing trumpet', 'playing clarinet', 'playing harp', 'singing'],
  art: ['drawing', 'brush painting', 'spray painting', 'calligraphy', 'knitting', 'sewing', 'clay pottery making'],
  teeth: ['brushing teeth'], skincare: ['applying cream', 'washing hands', 'shaving head', 'trimming or shaving beard'],
  water: [], speaking: ['singing', 'news anchoring', 'presenting weather forecast', 'talking on cell phone']
};
// a video doesn't need movement for these (reading or brushing teeth can be quite still)
const ACTIVE = new Set(['pushups', 'squats', 'yoga', 'stretch', 'skipping', 'gym', 'workout', 'sports', 'running', 'walking', 'walkdog', 'cycling', 'swimming', 'cleaning', 'dishes', 'cooking', 'music']);

/** The actions that prove this habit: by its kind, plus any action that names a word of it */
export function acceptedActions(habitName: string): Set<string> {
  const cat = proofOf(habitName).category || '';
  const set = new Set(BY_CATEGORY[cat] || []);
  const words = habitName.toLowerCase().split(/[^a-z]+/).filter(w => w.length >= 4).map(w => w.replace(/(ing|s)$/, ''));
  if (labels.length) for (const l of labels) if (words.some(w => l.split(/[^a-z]+/).some(lw => lw.startsWith(w)))) set.add(l);
  return set;
}
export const needsMotion = (habitName: string) => ACTIVE.has(proofOf(habitName).category || '');

// Which habit-head habits prove each kind of habit (the head's own names, see habit_head.json).
// Only the ones that tested well: on unseen Charades clips cooking passed 66% and cleaning 62%
// of real attempts with ~3% false passes; the rest were too often wrong to trust.
const HEAD_BY_CATEGORY: Record<string, string[]> = { cooking: ['cooking'], cleaning: ['cleaning'] };
const headFor = (habitName: string) => (HEAD_BY_CATEGORY[proofOf(habitName).category || ''] || []).filter(h => headNames.includes(h));

/** Whether video can judge this habit at all (Kinetics actions or the habit head) */
export const canJudge = (habitName: string) => acceptedActions(habitName).size > 0 || headFor(habitName).length > 0;

/** Enough probability on the habit's actions, or the habit head says yes */
export const VIDEO_THRESHOLD = 0.2;
export function judgeClip(p: Float32Array, habitName: string, hs: Float32Array = new Float32Array(0)) {
  const ok = acceptedActions(habitName);
  let score = 0;
  labels.forEach((l, i) => { if (ok.has(l)) score += p[i]; });
  const heads = headFor(habitName);
  const headPass = heads.some(h => { const i = headNames.indexOf(h); return hs.length > i && hs[i] >= headTh[i]; });
  const headNear = heads.some(h => { const i = headNames.indexOf(h); return hs.length > i && hs[i] >= headTh[i] * 0.8; });
  const order = Array.from(p.keys()).sort((a, b) => p[b] - p[a]).slice(0, 3);
  return {
    pass: (ok.size > 0 && score >= VIDEO_THRESHOLD) || headPass, score,
    near: (ok.size > 0 && score >= VIDEO_THRESHOLD * 0.6) || headNear, // close: see the near-miss rule in frames.ts known: ok.size > 0 || heads.length > 0,
    top: order.map(i => ({ label: labels[i], p: p[i] })), head: heads.map(h => ({ label: h, p: hs[headNames.indexOf(h)] ?? 0 }))
  };
}
