// What Noto shows while it talks: one picture from a small, hand-drawn set (a 2x2 sort, a timeline,
// a choice, a loop, a flow, stairs, bars, a rating, a checklist), filled in by its AI. Drawn like the rest of the
// app: round, in colour, with the same icons as habits. Items light up as Noto talks about them, and can be tapped.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowsClockwise, Check, Flag, Play, Plus, X } from '@phosphor-icons/react';
import { HabitIcon, colorFor, iconFor } from './HabitIcon';
import type { Visual, VisualItem } from '../lib/noto/ask';
import type { Color } from '../lib/types';
import { useApp } from '../lib/store';
import { play } from '../lib/sound';

type Props = { v: Visual; lit: string[]; onAct: (item: VisualItem) => void; onSay: (text: string) => void };

export function NotoVisual({ v, lit, onAct, onSay }: Props) {
  const on = (x: VisualItem) => (lit.length ? (lit.includes(x.id) ? ' lit' : ' dim') : '');
  const body = (() => {
    switch (v.kind) {
      case 'grid': return <Grid v={v} on={on} onAct={onAct} />;
      case 'timeline': return <Timeline v={v} on={on} onAct={onAct} />;
      case 'choice': return <Choice v={v} on={on} onAct={onAct} />;
      case 'loop': return <Loop v={v} on={on} onAct={onAct} />;
      case 'flow': return <Flow v={v} on={on} onAct={onAct} />;
      case 'ladder': return <Ladder v={v} on={on} onAct={onAct} />;
      case 'bars': return <Bars v={v} on={on} onAct={onAct} />;
      case 'scale': return <Scale v={v} onSay={onSay} />;
      case 'checklist': return <Checklist v={v} on={on} onSay={onSay} />;
    }
  })();
  return <div className={'vz is-' + v.kind + (lit.length ? ' pointing' : '')}>{v.title && <small className="nt-label">{v.title}</small>}{body}</div>;
}

type Part = { v: Visual; on: (x: VisualItem) => string; onAct: (x: VisualItem) => void };

const RUN: Color[] = ['blue', 'purple', 'orange', 'mint', 'red', 'yellow'];
/** An item's colour: good is mint and bad is red; else its icon's own, or the next in line */
const hue = (x: VisualItem, k: number, v: Visual): Color => {
  if (x.tone === 'good') return 'mint';
  if (x.tone === 'bad') return 'red';
  return v.kind === 'timeline' && iconFor(x.label) !== 'star' ? colorFor(iconFor(x.label)) : RUN[k % RUN.length];
};
const paint = (c: Color) => ({ ['--c' as string]: `var(--${c})`, ['--ce' as string]: `var(--${c}-edge)`, ['--cs' as string]: `var(--${c}-soft)` });

/** A round badge: the icon the app uses for such a thing, or its place in the row when there's none that fits */
function Badge({ x, c, k, size = 40 }: { x: VisualItem; c: Color; k: number; size?: number }) {
  const icon = iconFor(x.label);
  return <span className={'vz-badge' + (icon === 'star' ? ' num' : '')} style={{ width: size, height: size }}>{icon === 'star' ? k + 1 : <HabitIcon icon={icon} color={c} size={size * 0.64} />}</span>;
}

/** One tappable item. What tapping does is shown on it */
function Node({ x, c, on, onAct, children, className = '' }: { x: VisualItem; c: Color; on: (x: VisualItem) => string; onAct: (x: VisualItem) => void; children: ReactNode; className?: string }) {
  const busy = !!useApp().focus.active;
  return (
    <button type="button" className={`vz-node${on(x)} ${className}`} style={paint(c)} disabled={x.act === 'none' || (x.act === 'focus' && busy)} data-id={x.id}
      onClick={() => { play('tap'); onAct(x); }}>
      {children}
    </button>
  );
}
const Do = ({ x }: { x: VisualItem }) => (x.act === 'focus' ? <i className="vz-do"><Play size={11} weight="fill" /> {x.minutes} min</i> : x.act === 'habit' ? <i className="vz-do"><Plus size={11} weight="bold" /> Habit</i> : null);
const Text = ({ x, note = true }: { x: VisualItem; note?: boolean }) => <span className="vz-text"><b>{x.label}</b>{note && x.note && <small>{x.note}</small>}<Do x={x} /></span>;

const QUAD: Color[] = ['orange', 'blue', 'purple', 'mint'];
function Grid({ v, on, onAct }: Part) {
  return (
    <div className="vz-grid">
      {v.groups.map((g, n) => (
        <div key={n} className="vz-q" style={paint(QUAD[n % 4])}>
          <b className="vz-q-name">{g}</b>
          {v.items.filter(x => x.group === n).map(x => {
            const icon = iconFor(x.label);
            return <Node key={x.id} x={x} c={QUAD[n % 4]} on={on} onAct={onAct}>{icon === 'star' ? <i className="vz-dot" /> : <HabitIcon icon={icon} color={QUAD[n % 4]} size={22} />}<Text x={x} note={false} /></Node>;
          })}
        </div>
      ))}
    </div>
  );
}

function Timeline({ v, on, onAct }: Part) {
  return (
    <ol className="vz-time">
      {v.items.map((x, k) => {
        const c = hue(x, k, v);
        return (
          <li key={x.id} style={{ ...paint(c), minHeight: x.minutes ? Math.min(104, 58 + x.minutes / 3) : 58 }}>
            <Node x={x} c={c} on={on} onAct={onAct}><Badge x={x} c={c} k={k} /><span className="vz-text">{x.note && <em>{x.note}</em>}<b>{x.label}</b>{x.minutes && x.act !== 'focus' ? <small>{x.minutes} min</small> : null}<Do x={x} /></span></Node>
          </li>
        );
      })}
    </ol>
  );
}

function Choice({ v, on, onAct }: Part) {
  return (
    <div className={'vz-choice n' + v.items.length}>
      {v.items.map((x, k) => {
        const c = RUN[k % 3];
        return (
          <Node key={x.id} x={{ ...x, act: x.act === 'none' ? 'ask' : x.act, ask: x.ask || `I’ll go with ${x.label}` }} c={c} on={on} onAct={onAct}>
            <Badge x={x} c={c} k={k} size={54} />
            <Text x={x} />
            {x.points.length > 0 && <ul>{x.points.map(p => { const bad = p.startsWith('-'); return <li key={p} className={bad ? 'con' : 'pro'}><i>{bad ? <X size={9} weight="bold" /> : <Check size={9} weight="bold" />}</i>{p.replace(/^[+-]\s*/, '')}</li>; })}</ul>}
          </Node>
        );
      })}
    </div>
  );
}

/** A cycle: badges on a ring of thick, coloured arcs that run clockwise into each other */
function Loop({ v, on, onAct }: Part) {
  const n = v.items.length, R = 32, TAU = Math.PI * 2, at = (a: number) => [50 + R * Math.sin(a), 46 - R * Math.cos(a)];
  // room left beside a badge; more where its words stand in the way (under the ones at the sides)
  const gap = (k: number, down: number) => (Math.sin((k / n) * TAU) * down > 0.3 ? 19.5 : 8.8) / R;
  return (
    <div className="vz-loop">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        {v.items.map((x, k) => {
          const a0 = (k / n) * TAU + gap(k, 1), a1 = ((k + 1) / n) * TAU - gap(k + 1, -1) - 0.07, [x0, y0] = at(a0), [x1, y1] = at(a1), turn = (a1 * 180) / Math.PI;
          return <g key={x.id} style={paint(hue(x, k, v))}><path className="vz-arc" d={`M${x0} ${y0}A${R} ${R} 0 0 1 ${x1} ${y1}`} /><path className="vz-tip" d="M-1 -2.1 2 0 -1 2.1Z" transform={`translate(${x1} ${y1}) rotate(${turn})`} /></g>;
        })}
      </svg>
      <span className="vz-hub"><ArrowsClockwise size={30} weight="bold" /></span>
      {v.items.map((x, k) => { const [l, t] = at((k / n) * TAU), c = hue(x, k, v); return <div key={x.id} className="vz-at" style={{ left: `${l}%`, top: `${t}%` }}><Node x={x} c={c} on={on} onAct={onAct}><Badge x={x} c={c} k={k} size={44} /><Text x={x} note={false} /></Node></div>; })}
    </div>
  );
}

/** Steps and what they lead to, in rows; soft ribbons between them, drawn once they're laid out */
function Flow({ v, on, onAct }: Part) {
  const depth = new Map<string, number>(), byId = new Map(v.items.map(x => [x.id, x]));
  const incoming = new Set(v.items.flatMap(x => x.to));
  const visit = (id: string, d: number, path: Set<string>) => {
    if (path.has(id) || (depth.get(id) ?? -1) >= d) return;
    depth.set(id, d);
    for (const t of byId.get(id)?.to || []) visit(t, d + 1, new Set([...path, id]));
  };
  v.items.filter(x => !incoming.has(x.id)).forEach(x => visit(x.id, 0, new Set()));
  v.items.forEach(x => { if (!depth.has(x.id)) visit(x.id, 0, new Set()); });
  const rows: VisualItem[][] = [];
  v.items.forEach(x => { const d = Math.min(depth.get(x.id) || 0, 5); (rows[d] ||= []).push(x); });
  const tone = (x: VisualItem) => hue(x, v.items.indexOf(x), v);
  const box = useRef<HTMLDivElement>(null), [lines, setLines] = useState<{ d: string; c: Color; end: [number, number] }[]>([]);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const draw = () => {
      const r0 = el.getBoundingClientRect(), pos = (id: string) => el.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)?.getBoundingClientRect();
      setLines(v.items.flatMap(x => x.to.flatMap(t => {
        const a = pos(x.id), b = pos(t), c = tone(byId.get(t) || x);
        if (!a || !b) return [];
        const x1 = a.left + a.width / 2 - r0.left, y1 = a.bottom - r0.top, x2 = b.left + b.width / 2 - r0.left, y2 = b.top - r0.top;
        if (y2 <= y1) { // back up: round the side
          const ax = a.right - r0.left, ay = a.top + a.height / 2 - r0.top, bx = b.right - r0.left, by = b.top + b.height / 2 - r0.top, out = Math.max(ax, bx) + 16;
          return [{ d: `M${ax} ${ay}C${out} ${ay} ${out} ${by} ${bx + 4} ${by}`, c, end: [bx + 4, by] as [number, number] }];
        }
        const m = (y1 + y2) / 2;
        return [{ d: `M${x1} ${y1}C${x1} ${m} ${x2} ${m} ${x2} ${y2 - 5}`, c, end: [x2, y2 - 5] as [number, number] }];
      })));
    };
    draw();
    const ro = new ResizeObserver(draw), late = setTimeout(draw, 450); // again once it has settled in
    ro.observe(el);
    return () => { ro.disconnect(); clearTimeout(late); };
  }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="vz-flow" ref={box}>
      <svg aria-hidden="true">{lines.map((l, k) => <g key={k} style={paint(l.c)}><path className="vz-arc" d={l.d} /><circle className="vz-tip" cx={l.end[0]} cy={l.end[1]} r="4.5" /></g>)}</svg>
      {rows.map((r, k) => <div key={k} className={'vz-row' + (r.length > 2 ? ' many' : '')}>{r.map(x => <Node key={x.id} x={x} c={tone(x)} on={on} onAct={onAct}>{iconFor(x.label) !== 'star' && <HabitIcon icon={iconFor(x.label)} color={tone(x)} size={26} />}<Text x={x} /></Node>)}</div>)}
    </div>
  );
}

/** Stairs up to a flag: the first one is where you stand */
function Ladder({ v, on, onAct }: Part) {
  const l = v.items.length;
  return (
    <ol className="vz-stairs">
      {[...v.items].reverse().map((x, k) => {
        const n = l - k, c: Color = n === l ? 'mint' : n === 1 ? 'orange' : 'blue';
        return <li key={x.id} style={{ marginLeft: `${((n - 1) * 30) / Math.max(1, l - 1)}%` }}><Node x={x} c={c} on={on} onAct={onAct} className={n === 1 ? 'first' : n === l ? 'goal' : ''}><span className="vz-step">{n === l ? <Flag size={17} weight="fill" /> : n}</span><Text x={x} /></Node></li>;
      })}
    </ol>
  );
}

function Bars({ v, on, onAct }: Part) {
  const max = Math.max(...v.items.map(x => Math.abs(x.value || 0)), 1), top = v.items.find(x => Math.abs(x.value || 0) === max);
  return (
    <div className="vz-bars">
      {v.items.map((x, k) => {
        const c: Color = x.tone === 'good' || x.tone === 'bad' ? hue(x, k, v) : 'blue', icon = iconFor(x.label);
        return (
          <Node key={x.id} x={x} c={c} on={on} onAct={onAct} className={x === top ? 'top' : ''}>
            <span className="vz-bar-top">{icon !== 'star' && <HabitIcon icon={icon} color={c} size={20} />}<b>{x.label}</b><em>{x.value}{v.unit && <small> {v.unit}</small>}</em></span>
            <span className="vz-bar"><i style={{ width: `${Math.max(4, (Math.abs(x.value || 0) / max) * 100)}%` }} /></span>
          </Node>
        );
      })}
    </div>
  );
}

/** 0 to 10 as eleven rising bars: touch one and it fills up to there */
function Scale({ v, onSay }: { v: Visual; onSay: (t: string) => void }) {
  const [n, setN] = useState<number | null>(null);
  return (
    <div className="vz-scale">
      <div className="vz-scale-row">{Array.from({ length: 11 }, (_, k) => <button key={k} type="button" aria-label={`${k} out of 10`} className={n == null ? '' : k <= n ? 'on' : 'off'} disabled={n != null} onClick={() => { play('pop'); setN(k); onSay(`${v.title} ${k} out of 10.`); }}><i style={{ height: 22 + k * 5, ['--k' as string]: `${k * 10}%` }} /><b>{k}</b></button>)}</div>
      <div className="vz-scale-ends"><span>{v.low}</span><span>{v.high}</span></div>
    </div>
  );
}

function Checklist({ v, on, onSay }: { v: Visual; on: (x: VisualItem) => string; onSay: (t: string) => void }) {
  const [done, setDone] = useState<string[]>([]), [sent, setSent] = useState(false), all = done.length === v.items.length;
  return (
    <div className="vz-check">
      {v.items.map((x, k) => {
        const ok = done.includes(x.id), icon = iconFor(x.label), c = icon === 'star' ? RUN[k % RUN.length] : colorFor(icon);
        return (
          <button key={x.id} type="button" className={'vz-tick' + (ok ? ' ok' : '') + on(x)} style={paint(c)} aria-pressed={ok} onClick={() => { play(ok ? 'tap' : 'check'); setDone(d => (ok ? d.filter(i => i !== x.id) : [...d, x.id])); }}>
            <Badge x={x} c={c} k={k} size={38} /><span className="vz-text"><b>{x.label}</b>{x.note && <small>{x.note}</small>}</span><i className="vz-tickbox"><Check size={16} weight="bold" /></i>
          </button>
        );
      })}
      {all && !sent && <button type="button" className="btn block" onClick={() => { setSent(true); onSay('Done. I ticked off all of it.'); }}>Tell Noto it’s done</button>}
    </div>
  );
}
