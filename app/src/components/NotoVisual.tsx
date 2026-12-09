// What Noto shows while it talks: one visual from a small, well-made set (a 2x2 sort, a timeline,
// a choice, a loop, a flow, a ladder, bars, a rating, a checklist), filled in by its AI. Items
// light up as Noto talks about them, and each one can be tapped.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Play, Plus } from '@phosphor-icons/react';
import type { Visual, VisualItem } from '../lib/noto/ask';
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

/** One tappable item: what tapping does is shown on it */
function Node({ x, on, onAct, children, className = '' }: { x: VisualItem; on: (x: VisualItem) => string; onAct: (x: VisualItem) => void; children?: ReactNode; className?: string }) {
  const busy = !!useApp().focus.active;
  return (
    <button type="button" className={`vz-node t-${x.tone}${on(x)} ${className}`} disabled={x.act === 'none' || (x.act === 'focus' && busy)} data-id={x.id}
      onClick={() => { play('tap'); onAct(x); }}>
      {children ?? <><b>{x.label}</b>{x.note && <small>{x.note}</small>}</>}
      {x.act === 'focus' && <i className="vz-do"><Play size={12} weight="fill" /> {x.minutes} min</i>}
      {x.act === 'habit' && <i className="vz-do"><Plus size={12} weight="bold" /> Habit</i>}
    </button>
  );
}

function Grid({ v, on, onAct }: Part) {
  return (
    <div className="vz-grid">
      {v.groups.map((g, n) => (
        <div key={n} className={'vz-q q' + n}>
          <small>{g}</small>
          {v.items.filter(x => x.group === n).map(x => <Node key={x.id} x={x} on={on} onAct={onAct}><b>{x.label}</b></Node>)}
        </div>
      ))}
    </div>
  );
}

function Timeline({ v, on, onAct }: Part) {
  return (
    <ol className="vz-time">
      {v.items.map(x => (
        <li key={x.id} style={{ minHeight: x.minutes ? Math.min(110, 44 + x.minutes / 2) : undefined }}>
          <span className="vz-when">{x.note}</span>
          <Node x={x} on={on} onAct={onAct}><b>{x.label}</b>{x.minutes && x.act !== 'focus' && <small>{x.minutes} min</small>}</Node>
        </li>
      ))}
    </ol>
  );
}

function Choice({ v, on, onAct }: Part) {
  return (
    <div className={'vz-choice n' + v.items.length}>
      {v.items.map(x => (
        <Node key={x.id} x={{ ...x, act: x.act === 'none' ? 'ask' : x.act, ask: x.ask || `I’ll go with ${x.label}` }} on={on} onAct={onAct}>
          <b>{x.label}</b>{x.note && <small>{x.note}</small>}
          {x.points.length > 0 && <ul>{x.points.map(p => <li key={p} className={p.startsWith('-') ? 'con' : 'pro'}>{p.replace(/^[+-]\s*/, '')}</li>)}</ul>}
        </Node>
      ))}
    </div>
  );
}

/** A cycle: the items round a ring, arrows running clockwise */
function Loop({ v, on, onAct }: Part) {
  const n = v.items.length, R = 33, at = (k: number) => { const a = -Math.PI / 2 + (k * 2 * Math.PI) / n; return [50 + R * Math.cos(a), 50 + R * Math.sin(a)]; };
  const arcs = v.items.map((_, k) => {
    const gap = 0.42, a0 = -Math.PI / 2 + (k * 2 * Math.PI) / n + gap, a1 = -Math.PI / 2 + ((k + 1) * 2 * Math.PI) / n - gap;
    return `M${50 + R * Math.cos(a0)} ${50 + R * Math.sin(a0)} A${R} ${R} 0 0 1 ${50 + R * Math.cos(a1)} ${50 + R * Math.sin(a1)}`;
  });
  return (
    <div className="vz-loop">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs><marker id="vz-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M1 1 9 5 1 9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></marker></defs>
        {arcs.map((d, k) => <path key={k} d={d} fill="none" stroke="currentColor" strokeWidth="1" markerEnd="url(#vz-arrow)" />)}
      </svg>
      {v.items.map((x, k) => { const [l, t] = at(k); return <div key={x.id} className="vz-at" style={{ left: `${l}%`, top: `${t}%` }}><Node x={x} on={on} onAct={onAct}><b>{x.label}</b></Node></div>; })}
    </div>
  );
}

/** Steps and what they lead to, in rows; lines drawn between the boxes once they're laid out */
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
  const box = useRef<HTMLDivElement>(null), [lines, setLines] = useState<string[]>([]);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const draw = () => {
      const r0 = el.getBoundingClientRect(), pos = (id: string) => el.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)?.getBoundingClientRect();
      setLines(v.items.flatMap(x => x.to.map(t => {
        const a = pos(x.id), b = pos(t);
        if (!a || !b) return '';
        const x1 = a.left + a.width / 2 - r0.left, y1 = a.bottom - r0.top, x2 = b.left + b.width / 2 - r0.left, y2 = b.top - r0.top;
        if (y2 <= y1) return `M${a.right - r0.left} ${a.top + a.height / 2 - r0.top} C${a.right - r0.left + 24} ${a.top - r0.top}, ${b.right - r0.left + 24} ${b.bottom - r0.top}, ${b.right - r0.left} ${b.top + b.height / 2 - r0.top}`;
        const m = (y1 + y2) / 2;
        return `M${x1} ${y1} C${x1} ${m}, ${x2} ${m}, ${x2} ${y2 - 3}`;
      })).filter(Boolean));
    };
    draw();
    const ro = new ResizeObserver(draw), late = setTimeout(draw, 450); // again once it has settled in
    ro.observe(el);
    return () => { ro.disconnect(); clearTimeout(late); };
  }, [v]);
  return (
    <div className="vz-flow" ref={box}>
      <svg aria-hidden="true">
        <defs><marker id="vz-flow-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M1 1 9 5 1 9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></marker></defs>
        {lines.map((d, k) => <path key={k} d={d} fill="none" stroke="currentColor" strokeWidth="1.5" markerEnd="url(#vz-flow-arrow)" />)}
      </svg>
      {rows.map((r, k) => <div key={k} className="vz-row">{r.map(x => <Node key={x.id} x={x} on={on} onAct={onAct} />)}</div>)}
    </div>
  );
}

function Ladder({ v, on, onAct }: Part) {
  const l = v.items.length;
  return (
    <ol className="vz-ladder">
      {[...v.items].reverse().map((x, k) => {
        const n = l - k;
        return <li key={x.id} style={{ marginLeft: `${(n - 1) * (28 / Math.max(1, l - 1))}%` }}><span>{n === l ? 'Goal' : n === 1 ? 'Start' : n}</span><Node x={x} on={on} onAct={onAct} className={n === 1 ? 'first' : ''} /></li>;
      })}
    </ol>
  );
}

function Bars({ v, on, onAct }: Part) {
  const max = Math.max(...v.items.map(x => Math.abs(x.value || 0)), 1);
  return (
    <div className="vz-bars">
      {v.items.map(x => (
        <Node key={x.id} x={x} on={on} onAct={onAct}>
          <span className="vz-bar-top"><b>{x.label}</b><em>{x.value}{v.unit ? ' ' + v.unit : ''}</em></span>
          <span className="vz-bar"><i style={{ width: `${(Math.abs(x.value || 0) / max) * 100}%` }} /></span>
        </Node>
      ))}
    </div>
  );
}

function Scale({ v, onSay }: { v: Visual; onSay: (t: string) => void }) {
  const [n, setN] = useState<number | null>(null);
  return (
    <div className="vz-scale">
      <div className="vz-scale-row">{Array.from({ length: 11 }, (_, k) => <button key={k} type="button" className={n === k ? 'on' : ''} disabled={n != null} onClick={() => { play('pop'); setN(k); onSay(`${v.title} ${k} out of 10.`); }}>{k}</button>)}</div>
      <div className="vz-scale-ends"><span>{v.low}</span><span>{v.high}</span></div>
    </div>
  );
}

function Checklist({ v, on, onSay }: { v: Visual; on: (x: VisualItem) => string; onSay: (t: string) => void }) {
  const [done, setDone] = useState<string[]>([]), [sent, setSent] = useState(false), all = done.length === v.items.length;
  return (
    <div className="vz-check">
      {v.items.map(x => {
        const ok = done.includes(x.id);
        return (
          <button key={x.id} type="button" className={'vz-tick' + (ok ? ' ok' : '') + on(x)} aria-pressed={ok} onClick={() => { play(ok ? 'tap' : 'check'); setDone(d => (ok ? d.filter(i => i !== x.id) : [...d, x.id])); }}>
            <i>{ok && <Check size={14} weight="bold" />}</i><span><b>{x.label}</b>{x.note && <small>{x.note}</small>}</span>
          </button>
        );
      })}
      {all && !sent && <button type="button" className="nt-btn" onClick={() => { setSent(true); onSay('Done. I ticked off all of it.'); }}>Tell Noto it’s done</button>}
    </div>
  );
}
