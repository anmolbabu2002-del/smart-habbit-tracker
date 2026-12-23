// What Noto does in the Garden, decided from the garden itself. Walking in and out of the screen
// never sets him off. He acts when there's a reason: something grew since he last looked, or it's
// been hours (a new part of the day). One short act about something true today (the plant Gym just
// grew, the bud still closed, a new plant one tick away), then he simply stands there. A tap asks
// for another.
// Kept from getting old: nothing is played twice in a day for the same plant, the last few acts
// aren't picked again, a rare one comes about once in fifteen visits, and his hat and tools change
// with the days won, which never go back.
import { nowDate, today } from './dates';
import { nextPlant, plantPic, bedOf, ticksOf, type Row } from './weekGarden';
import type { State } from './types';

export type Story = 'admire' | 'sniff' | 'water' | 'measure' | 'wait' | 'peek' | 'unveil' | 'rake' | 'plant' | 'basket'
  | 'butterfly' | 'tea' | 'snail' | 'nap' | 'bird' | 'rain' | 'fireflies' | 'star' | 'hat' | 'cheer';
/** pic: the real plant (or bud) that stands beside him, cell: where it is on the island; level: what he wears (hat: the new one) */
export type Act = { story: Story; pic?: string; key: string; cell?: string };
export type Facts = {
  now: boolean;                          // this week, or a week that's over
  done: { id: string; pic: string; cell?: string; isNew?: boolean }[]; // plants grown today (or in that past week)
  buds: { id: string; pic: string; cell?: string }[];   // due today, still closed
  near: { id: string; pic: string; cell?: string }[];   // still closed, and the next tick grows a new plant
  missed: boolean;                       // a bare spot from yesterday
  perfect: boolean; night: boolean; late: boolean; level: number;
};

// ── what he wears: days won, and they only go up ──
export const HAT_DAYS = [0, 7, 30, 100, 365];
export const hatLevel = (s: State) => HAT_DAYS.filter(n => s.perfectDays.length >= n).length - 1;

export function factsOf(s: State, rows: Row[], cur: boolean, perfect: boolean, now = today()): Facts {
  const h = nowDate().getHours(), done: Facts['done'] = [], buds: Facts['buds'] = [], near: Facts['near'] = [];
  let missed = false;
  for (const r of rows) r.cells.forEach((c, i) => {
    if (c.kind === 'plant' && (!cur || c.day === now)) done.push({ id: r.h.id + c.day, cell: r.h.id + c.day, pic: plantPic(c.id!, r.bed), isNew: cur && c.isNew });
    if (c.kind === 'bud') {
      buds.push({ id: r.h.id, cell: r.h.id + c.day, pic: plantPic('bud', r.bed) });
      const n = ticksOf(r.h).length, next = nextPlant(r.h);
      if (next && next.at === n + 1) near.push({ id: r.h.id, cell: r.h.id + c.day, pic: plantPic(next.id, bedOf(r.h)) });
    }
    if (cur && c.kind === 'missed' && r.cells[i + 1]?.day === now) missed = true;
  });
  return { now: cur, done, buds, near, missed, perfect, night: h >= 20 || h < 5, late: h >= 17, level: hatLevel(s) };
}

// ── what he remembers ──
const KEY = 'gardenNoto', RARE = 1 / 11, RARE_GAP = 4, AWAY_MS = 3 * 3600_000;
export type Memo = { n: number; rareAt: number; rare?: Story; recent: Story[]; day: string; keys: string[]; seen: string[]; level: number; last: number };
export const newMemo = (level = 0): Memo => ({ n: 0, rareAt: 0, recent: [], day: '', keys: [], seen: [], level, last: 0 });
function load(day: string): Memo {
  let m = newMemo();
  try { m = { ...m, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* fresh */ }
  return m.day === day ? m : { ...m, day, keys: [], seen: [] };
}
const save = (m: Memo) => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* ignore */ } };

/** Everything that fits right now, and how much */
function fitting(f: Facts, fresh: string[] = []): [Act, number][] {
  const out: [Act, number][] = [], add = (story: Story, w: number, x?: { id: string; pic: string; cell?: string }) => out.push([{ story, pic: x?.pic, cell: x?.cell, key: story + (x ? ':' + x.id : '') }, w]);
  for (const p of f.near) add('peek', 5, p);
  for (const p of f.done) for (const s of ['admire', 'sniff', 'water', 'measure'] as const) add(s, (fresh.includes(p.id) ? 9 : 4) / f.done.length, p); // what just grew comes first
  for (const p of f.buds) { add('wait', (f.late ? 6 : 3) / f.buds.length, p); add('snail', 1 / f.buds.length, p); }
  if (f.missed) add('rake', 4);
  if (f.done.length && !f.buds.length) add('basket', f.perfect || f.now ? 2 : 1);
  if (!f.done.length && !f.buds.length) add('plant', 3);
  if (f.night) add('nap', f.buds.length ? 0.5 : 3); else add('butterfly', 1.2);
  add('tea', 1.2);
  return out;
}

/** The next act, and what he remembers after it. Pure, so it can be tested. `opened`: the garden was
 *  just opened (null: nothing new, he stays calm); otherwise it's a tap. */
export function nextAct(f: Facts, was: Memo, opened: boolean, now: number, rnd = Math.random): { act: Act | null; memo: Memo } {
  const grown = f.now ? f.done.map(p => p.id).filter(id => !was.seen.includes(id)) : [];
  const m = grown.length ? { ...was, seen: [...was.seen, ...grown] } : was;
  const done = (act: Act, more: Partial<Memo> = {}) => ({ act, memo: { ...m, n: m.n + (opened ? 1 : 0), recent: [act.story, ...m.recent].slice(0, 5), keys: [...m.keys, act.key].slice(-80), last: now, ...more } });
  if (f.now) { // a new hat or a new plant always comes first, tapped or not
    if (f.level > m.level) return done({ story: 'hat', key: 'hat' }, { level: f.level });
    const out = f.done.find(p => p.isNew && !m.keys.includes('unveil:' + p.id));
    if (out) return done({ story: 'unveil', pic: out.pic, cell: out.cell, key: 'unveil:' + out.id });
  }
  if (f.now && opened) {
    if (!grown.length && Math.abs(now - m.last) < AWAY_MS) return { act: null, memo: m };
    if (m.n - m.rareAt >= RARE_GAP && rnd() < RARE) {
      const pool = (f.night ? ['fireflies', 'star'] : ['bird', 'rain']) as Story[], story = pool.filter(x => x !== m.rare)[Math.floor(rnd() * pool.filter(x => x !== m.rare).length)];
      return done({ story, key: story }, { rareAt: m.n + 1, rare: story });
    }
  }
  const all = fitting(f, grown);
  const pool = [
    all.filter(([a]) => !m.keys.includes(a.key) && !m.recent.slice(0, 4).includes(a.story)),
    all.filter(([a]) => !m.recent.slice(0, 2).includes(a.story)),
    all.filter(([a]) => a.story !== m.recent[0]), all
  ].find(l => l.length)!;
  let x = rnd() * pool.reduce((n, [, w]) => n + w, 0);
  return done((pool.find(([, w]) => (x -= w) < 0) || pool[pool.length - 1])[0]);
}

export function decide(f: Facts, opened: boolean): Act | null {
  const r = nextAct(f, load(today()), opened, Date.now());
  save(r.memo);
  return r.act;
}
