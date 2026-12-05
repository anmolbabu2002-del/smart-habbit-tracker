// Build-time privacy check for Noto (runs in `npm run build`, so a failing check stops the build,
// the Android APK and the website deploy). It makes sure the only thing sent to Noto's AI is what
// app/src/lib/noto/ask.ts allows: what was typed, the first name, the style, the ritual and the
// part of the day.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { transformSync } from 'esbuild';

const root = new URL('../src/', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
const askPath = join(root, 'lib/noto/ask.ts');
const src = readFileSync(askPath, 'utf8');
const fail = msg => { console.error('\nNoto privacy check FAILED: ' + msg + '\n'); process.exit(1); };

// 1. ask.ts may only import types (no store, no app data)
for (const m of src.matchAll(/^\s*import\s+(?!type\b)[^;]*?from\s+['"]([^'"]+)['"]/gm)) fail(`ask.ts imports ${m[1]} (only "import type" is allowed there)`);
if (/getState|useApp|localStorage\.getItem\((?!'notoLastSent')/.test(src)) fail('ask.ts reads app data');

// 2. nothing but ask.ts knows where Noto's AI lives
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
for (const f of walk(root).filter(f => /\.(ts|tsx)$/.test(f) && f !== askPath)) {
  if (/functions\/noto\b|ultradian-noto|workers\.dev/.test(readFileSync(f, 'utf8'))) fail(`${relative(root, f)} mentions Noto's AI address; only ask.ts may (use askNoto)`);
}

// 2b. what Noto notices about your day (lib/noto/day.ts) is only spoken, never put in the
// conversation: nothing that builds the conversation may use it
const talk = readFileSync(join(root, 'screens/more/NotoTalk.tsx'), 'utf8');
if (/setTurns\([^)]*day\.hello/.test(talk) || /role: 'model', text: day\./.test(talk)) fail('NotoTalk puts what Noto noticed about your day into the conversation');

// 3. run buildPayload with a pile of private data mixed in: only the allowed fields may come out
const js = transformSync(src, { loader: 'ts', format: 'esm' }).code;
const mod = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const ALLOWED = ['message', 'name', 'ritual', 'dayPart', 'history', 'memory', 'notes'];
if (JSON.stringify([...mod.SENT_FIELDS]) !== JSON.stringify(ALLOWED)) fail('SENT_FIELDS changed: ' + mod.SENT_FIELDS.join(', '));
const out = mod.buildPayload({
  message: 'plan my day', name: 'Alex Private Surname', style: 'savage', ritual: 'huddle', dayPart: 'morning',
  history: [{ role: 'user', text: 'hi', habits: ['secret'], streak: 40 }, { role: 'model', text: 'hey', id: 'x' }],
  habits: [{ name: 'secret habit' }], streak: 99, screenTime: { app: 3 }, reflections: ['private'], email: 'a@b.c', why: 'private why'
});
const keys = Object.keys(out).sort();
if (JSON.stringify(keys) !== JSON.stringify([...ALLOWED].sort())) fail('payload has fields ' + keys.join(', '));
if (out.name !== 'Alex') fail('more than the first name is sent: ' + out.name);
for (const t of out.history) if (JSON.stringify(Object.keys(t).sort()) !== '["role","text"]') fail('history turns carry extra fields: ' + Object.keys(t).join(', '));
if (out.memory !== false || out.notes.length) fail('notes are sent without memory turned on');
const on = mod.buildPayload({ message: 'hi', memory: true, notes: ['exam on Friday', { secret: 'x' }, 42, 'y'.repeat(500)] });
if (on.notes.length !== 2 || on.notes[1].length > 100 || JSON.stringify(on.notes).includes('secret')) fail('notes are not cleaned: ' + JSON.stringify(on.notes).slice(0, 120));
const truthy = mod.buildPayload({ message: 'hi', memory: 'yes', notes: ['x'] });
if (truthy.memory || truthy.notes.length) fail('memory must be exactly true to send notes');
const text = JSON.stringify(out);
for (const secret of ['secret', 'Surname', 'private', 'a@b.c', '99', '40']) if (text.includes(secret)) fail(`"${secret}" leaked into the payload`);
// 4. Noto's voice: only Noto's lines and their feeling go out
if (JSON.stringify([...mod.VOICE_FIELDS]) !== '["speak"]') fail('VOICE_FIELDS changed: ' + mod.VOICE_FIELDS.join(', '));
const sp = mod.buildSpeech([{ text: 'Hi Alex!', feel: 'joy', habits: ['secret'], streak: 40 }, { text: 'ok', feel: 'DROP TABLE' }, 'secret string', null, { text: 'a' }, { text: 'b' }]);
if (JSON.stringify(Object.keys(sp)) !== '["speak"]') fail('voice request has fields ' + Object.keys(sp).join(', '));
for (const l of sp.speak) if (JSON.stringify(Object.keys(l).sort()) !== '["feel","text"]') fail('voice lines carry extra fields: ' + Object.keys(l).join(', '));
if (sp.speak.length > 4 || JSON.stringify(sp).includes('secret') || JSON.stringify(sp).includes('40') || sp.speak[1].feel !== 'happy') fail('voice request not cleaned: ' + JSON.stringify(sp));
// what actually goes over the wire for the voice (normal and streamed): the cleaned lines, nothing else
const wire = [];
globalThis.fetch = async (_url, opts) => { wire.push(JSON.parse(opts.body)); return new Response('', { status: 500 }); };
const dirty = [{ text: 'Hi', feel: 'joy', habits: ['secret'] }];
await mod.voiceFor('x', dirty);
for await (const _ of mod.voiceStream('x', dirty)) { /* nothing */ }
if (wire.length !== 2) fail('voice requests not seen');
if (JSON.stringify(Object.keys(wire[0])) !== '["speak"]' || JSON.stringify(Object.keys(wire[1]).sort()) !== '["speak","stream"]' || wire[1].stream !== true || JSON.stringify(wire).includes('secret')) fail('voice request sends ' + JSON.stringify(wire));
console.log('Noto privacy check passed: only ' + ALLOWED.join(', ') + ' are sent.');
