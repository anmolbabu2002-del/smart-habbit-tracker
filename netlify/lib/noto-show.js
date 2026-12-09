// Noto's visuals: one small description the app knows how to draw (a 2x2 sort, a timeline, a
// choice, a loop, a flow, a ladder, bars, a rating, a checklist). The AI fills it in only when a
// picture explains better than words, and points at its items while it speaks. Whatever comes
// back is cleaned here, so the app only ever draws something well-formed.

const KINDS = ["grid", "timeline", "choice", "loop", "flow", "ladder", "bars", "scale", "checklist"];
const TONES = ["key", "good", "bad", "plain"];
const ACTS = ["ask", "focus", "habit", "none"];

const S = { type: "STRING" }, I = { type: "INTEGER" }, N = { type: "NUMBER" };
const SCHEMA = {
  type: "OBJECT",
  properties: {
    kind: { type: "STRING", enum: ["none", ...KINDS] },
    title: S, groups: { type: "ARRAY", items: S }, unit: S, low: S, high: S,
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { id: S, label: S, note: S, group: I, value: N, minutes: I, to: { type: "ARRAY", items: S }, points: { type: "ARRAY", items: S }, tone: { type: "STRING", enum: TONES }, act: { type: "STRING", enum: ACTS }, ask: S },
        required: ["id", "label", "tone", "act"]
      }
    }
  },
  required: ["kind", "title", "items"]
};

const GUIDE = `
VISUALS ("show")
You can put one visual on screen under you. Use it only when a picture explains better than words: sorting several tasks, a decision between options, a loop they're stuck in, a plan over time, a goal broken into steps, a process or cause and effect with branches, comparing numbers, a quick rating, or a short checklist to do right now. Most replies need none: "kind" "none" with no items. Never repeat the same visual; change it only when there's something new to show.
- grid: a 2x2 sort. "groups": 4 names, in order top-left, top-right, bottom-left, bottom-right (e.g. "Do now", "Schedule", "Hand off", "Drop"). Each item's "group" is 0 to 3.
- timeline: items in time order; "note" the time or period ("9:00", "Week 2"); "minutes" the length of a block.
- choice: 2 or 3 options; "note" one line each; "points" 2 to 4 short tradeoffs, one per entry, each starting with "+ " or "- ".
- loop: 3 to 6 items in the order the cycle runs; the last leads back to the first.
- flow: 3 to 8 items, each with "to" (the ids it leads to): processes, decision trees, cause and effect.
- ladder: 3 to 6 steps from the first (first item) to the goal (last item).
- bars: 2 to 8 items with "value" and a shared "unit". Only numbers they gave you or their data shows. Never invent numbers.
- scale: they rate something 0 to 10. "title" is the question, "low" and "high" label the ends; no items.
- checklist: 3 to 7 short things to do right now, ticked off on screen.
Items: "id" short and unique (a, b, c), "label" under 6 words, "note" under 12 words or empty, "tone" ("key" for the main one, "good", "bad", "plain"), and what tapping it does: "act" "ask" (they ask you about it; write their question in "ask", under 8 words, in their voice), "focus" (starts a focus session called "label", "minutes" 10 to 120), "habit" (adds "label" as a habit) or "none".
"title": what it shows, under 7 words.
While you talk, point: each line's "point" lists the ids that line is about (empty if none). Don't read the visual out; say what matters and let it show the rest.
A visual you sent earlier stays on screen until you send a new one; the conversation shows it as "(On screen: ...)" with its ids. To talk about it, point at those ids and send no new visual.
Restraint: every visual must help them decide or act; never one for decoration. Don't send a new visual in two replies in a row unless they ask for one or the subject clearly changes.`;

const clean = (s, n) => (typeof s === "string" ? s.replace(/[*_#`]/g, "").replace(/\s*[—–]\s*/g, ", ").replace(/\s+/g, " ").trim().slice(0, n) : "");
const list = v => (Array.isArray(v) ? v : []);
const MIN = { grid: 2, timeline: 2, choice: 2, loop: 3, flow: 2, ladder: 2, bars: 2, scale: 0, checklist: 2 };
const MAX = { grid: 8, timeline: 8, choice: 3, loop: 6, flow: 8, ladder: 6, bars: 8, scale: 0, checklist: 7 };

/** A clean visual, or null when there's nothing worth drawing */
function showOf(v) {
  if (!v || typeof v !== "object" || !KINDS.includes(v.kind)) return null;
  const kind = v.kind, seen = new Set();
  const items = list(v.items).slice(0, MAX[kind]).map((x, n) => {
    let id = clean(x && x.id, 16) || "i" + n;
    while (seen.has(id)) id += "x";
    seen.add(id);
    const value = Number(x && x.value), minutes = Math.round(Number(x && x.minutes)), group = Math.round(Number(x && x.group));
    return {
      id, label: clean(x && x.label, 48), note: clean(x && x.note, 90),
      group: Number.isFinite(group) ? Math.max(0, Math.min(3, group)) : 0,
      value: Number.isFinite(value) ? Math.round(value * 100) / 100 : null,
      minutes: Number.isFinite(minutes) && minutes > 0 ? Math.max(5, Math.min(180, minutes)) : null,
      to: list(x && x.to).map(t => clean(t, 16)).filter(Boolean).slice(0, 4),
      points: list(x && x.points).map(p => clean(p, 70)).filter(Boolean).slice(0, 4),
      tone: TONES.includes(x && x.tone) ? x.tone : "plain",
      act: ACTS.includes(x && x.act) ? x.act : "ask",
      ask: clean(x && x.ask, 60)
    };
  }).filter(x => x.label);
  const ids = new Set(items.map(x => x.id));
  for (const x of items) {
    x.to = x.to.filter(t => ids.has(t) && t !== x.id);
    if (x.act === "focus" && !x.minutes) x.minutes = 25;
    // tradeoffs written on one line ("+ fast - costly"), in the note or a single point
    const one = x.points.length === 1 ? x.points[0] : !x.points.length && /^[+-]\s/.test(x.note) ? x.note : "";
    if (kind === "choice" && one) { x.points = one.split(/\s+(?=[+-]\s)/).map(p => p.trim()).filter(Boolean).slice(0, 4); if (one === x.note) x.note = ""; }
  }
  if (items.length < MIN[kind]) return null;
  if (kind === "bars" && items.some(x => x.value == null)) return null;
  const title = clean(v.title, 60);
  if (kind === "scale" && !title) return null;
  const groups = list(v.groups).map(g => clean(g, 24)).slice(0, 4);
  if (kind === "grid" && (groups.length < 4 || groups.some(g => !g))) return null;
  return { kind, title, items, groups: kind === "grid" ? groups : [], unit: clean(v.unit, 16), low: clean(v.low, 24), high: clean(v.high, 24) };
}
/** What a line points at: only ids the visual really has */
function pointOf(l, show) {
  const ids = show ? new Set(show.items.map(x => x.id)) : null; // with no new visual: the one still on screen (the app matches the ids)
  return list(l && l.point).map(p => clean(p, 16)).filter(p => p && (!ids || ids.has(p))).slice(0, 6);
}

module.exports = { SCHEMA, GUIDE, showOf, pointOf };
