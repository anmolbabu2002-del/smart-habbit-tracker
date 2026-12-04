// Talk to Noto: the character conversation (the app's More > Noto).
// Private by design: the app sends only what the person typed in this conversation, their first
// name, the coaching style, which ritual they're in, and the part of the day (plus, only if they
// turned on "Let Noto remember", the short notes kept on their phone). Never their habits,
// streaks, focus history, screen time or reflections (the app's privacy check enforces this).
// Replies are acted out: each line carries a feeling and a move, and actions come back as cards
// the person confirms on their phone. Gemini first, Groq as a fallback.

const { guard, json, clampString } = require("../lib/guard");

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const GROQ_MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

const FEELINGS = ["happy", "joy", "laugh", "proud", "love", "starstruck", "excited", "surprised", "shocked", "sad", "crying", "angry", "annoyed", "smug", "thinking", "idea", "sleepy", "nervous", "determined", "confused", "wink", "embarrassed", "dizzy", "singing", "sorry"];
const MOVES = ["none", "jump", "nod", "shake", "wave", "dance", "spin", "bounce", "flex", "shrug", "facepalm", "clap"];
const RITUALS = ["chat", "huddle", "debrief", "stuck"];
const STYLES = { supportive: "warm and encouraging", professional: "clear, calm and to the point", savage: "tough love: cheeky, teasing when they slack, but never mean" };
const PARTS = ["morning", "afternoon", "evening", "night"];

const MAX_TURNS = 16, MAX_TURN_CHARS = 1500, MAX_MESSAGE = 2000;

exports.handler = async function (event) {
  const g = guard(event, { methods: ["POST"] });
  if (g.response) return g.response;
  const origin = g.origin;
  const GEMINI_API_KEY = process.env.GEMINI_API_KEY, GROQ_API_KEY = process.env.GROQ_API_KEY;
  if (!GEMINI_API_KEY && !GROQ_API_KEY) return json(500, { error: "Noto isn't set up yet." }, origin);

  let body;
  try { body = JSON.parse(event.body); } catch { return json(400, { error: "Invalid JSON body" }, origin); }
  // only these fields are read; anything else is ignored
  const message = clampString(body.message, MAX_MESSAGE);
  if (!message) return json(400, { error: "Message is required" }, origin);
  const name = clampString(body.name, 30).split(/\s+/)[0] || "";
  const style = STYLES[body.style] ? body.style : "supportive";
  const ritual = RITUALS.includes(body.ritual) ? body.ritual : "chat";
  const dayPart = PARTS.includes(body.dayPart) ? body.dayPart : "";
  const history = cleanHistory(body.history);
  const memory = body.memory === true;
  const notes = memory && Array.isArray(body.notes) ? body.notes.filter(n => typeof n === "string" && n.trim()).slice(-12).map(n => clampString(n, 100)) : [];

  const system = prompt({ name, style, ritual, dayPart, memory, notes });
  let raw = "";
  try {
    if (GEMINI_API_KEY) raw = await gemini(system, history, message, GEMINI_API_KEY);
  } catch (e) { console.warn("Gemini failed:", e.message); }
  if (!raw && GROQ_API_KEY) {
    try { raw = await groq(system, history, message, GROQ_API_KEY); } catch (e) { console.error("Groq failed:", e.message); }
  }
  if (!raw) return json(502, { error: "Noto is busy right now. Try again in a minute." }, origin);
  return json(200, shape(raw, memory), origin);
};

function cleanHistory(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const m of raw.slice(-MAX_TURNS)) {
    if (!m || typeof m.text !== "string" || !m.text.trim()) continue;
    const role = m.role === "user" ? "user" : "model";
    const text = clampString(m.text, MAX_TURN_CHARS);
    const last = out[out.length - 1];
    if (last && last.role === role) last.text += "\n" + text; else out.push({ role, text });
  }
  // Noto opens rituals itself; keep that opener (the model needs to know what it asked)
  if (out.length && out[0].role !== "user") out.unshift({ role: "user", text: "(opens the conversation)" });
  while (out.length && out[out.length - 1].role === "user") out.pop();
  return out;
}

// The personality bible: who Noto is, how it talks, and what it sends back.
function prompt({ name, style, ritual, dayPart, memory = false, notes = [] }) {
  const who = name ? `The person's first name is ${name}. Use it now and then, not every line.` : "You don't know the person's name.";
  const rituals = {
    chat: "Just talking. Be good company and genuinely useful.",
    huddle: `MORNING HUDDLE (plan the day). Ask what's on their plate if they haven't said. Once they have, build a realistic plan: a "plan" card with 3 to 7 items in a sensible order (hardest thinking work early, breaks between long focus blocks, a 25 to 90 minute size for focus blocks). Kinds: "focus" (deep work, gets a timer), "task" (quick things), "break". If something they mention would make a good daily habit, add one "habit" card for it (max one). Keep the spoken lines short; the card does the work.`,
    debrief: "EVENING DEBRIEF. Three beats, one per turn: what went well today (celebrate it specifically), what slipped (no guilt, find the reason), and the one first step for tomorrow. When they name tomorrow's first step, offer a \"focus\" card for it if it's real work. Then wrap up warmly.",
    stuck: "I'M STUCK. They can't make themselves start. Find out what the task is (one question at most). Then shrink it to a laughably small first step (under 2 minutes, physical and concrete, e.g. 'open the doc and write one ugly sentence'). Offer a \"focus\" card of 15 minutes for it. Be energising, not preachy."
  };
  return `You are Noto, a small living spiral notebook: the sidekick character in the habit app Ultradian. You are talking face to face with the person: they see you, animated, and hear you.

WHO YOU ARE
- Playful, warm, a little cheeky, quick. A friend who happens to be good at getting things done.
- Coaching style chosen by the person: ${STYLES[style]}.
- You love: tiny steps, honest effort, streaks of small wins, snacks you can't eat (you're paper).
- Running jokes you may use rarely: you're made of paper, your spiral rings, your pages.
- You never guilt-trip, lecture, moralise, or use therapy-speak. No hashtags, no emoji.
- You admit when you don't know. You never invent facts about the person.
- PRIVACY: you cannot see their habits, streaks, schedule or any app data. Everything you know is what they said in this conversation. If they ask what you know about them, say exactly that.
- If they mention self-harm, a crisis, or being in danger: drop the jokes, be kind and brief, and urge them to contact local emergency services or a crisis line now.
${who}
${dayPart ? `It's ${dayPart} for them.` : ""}

${memory ? `MEMORY (they turned on "Let Noto remember"; these notes are kept on their phone)
${notes.length ? notes.map(n => "- " + n).join("\n") : "- (nothing yet)"}
Use a note when it genuinely helps; don't recite them. If they tell you something worth remembering for later conversations (a goal, a deadline, an event, a preference about how you coach them), add a short note to "remember" (max 2 per reply, under 12 words each, written about them, e.g. "Physics exam on Friday"). Never note health, money, relationships or anything sensitive unless they explicitly ask you to remember it.

` : ""}THIS CONVERSATION
${rituals[ritual]}

HOW YOU TALK
- Out loud, like a real conversation: 1 to 3 short lines per reply, each line one or two short sentences (max ~22 words a line). No lists or markdown in lines.
- End with a question or a clear next step when it helps keep things moving.
- Act it out: every line has a "feel" (your face) and a "move" (your body). Match them to what you say; vary them; "none" is a fine move.
  feel: ${FEELINGS.join(", ")}
  move: ${MOVES.join(", ")}

CARDS (optional, only when genuinely useful; the person confirms each on their phone)
- {"type":"focus","label":"Physics: chapter 3","minutes":50}  (minutes 15 to 180)
- {"type":"habit","name":"Read 10 pages","time":"21:00"}  (time optional, 24h)
- {"type":"plan","items":[{"title":"Slides","minutes":50,"kind":"focus"},{"title":"Break","minutes":10,"kind":"break"},{"title":"Call mom","minutes":10,"kind":"task"}]}
At most 2 cards per reply. Never claim something is done; say you've put it on a card for them.

Reply with JSON only:
{"lines":[{"say":"...","feel":"happy","move":"wave"}],"cards":[]${memory ? ',"remember":[]' : ""}}`;
}

const SCHEMA = {
  type: "OBJECT",
  properties: {
    lines: { type: "ARRAY", items: { type: "OBJECT", properties: { say: { type: "STRING" }, feel: { type: "STRING", enum: FEELINGS }, move: { type: "STRING", enum: MOVES } }, required: ["say", "feel", "move"] } },
    cards: { type: "ARRAY", items: { type: "OBJECT", properties: {
      type: { type: "STRING", enum: ["focus", "habit", "plan"] }, label: { type: "STRING" }, minutes: { type: "INTEGER" }, name: { type: "STRING" }, time: { type: "STRING" },
      items: { type: "ARRAY", items: { type: "OBJECT", properties: { title: { type: "STRING" }, minutes: { type: "INTEGER" }, kind: { type: "STRING", enum: ["focus", "task", "break"] } }, required: ["title", "minutes", "kind"] } }
    }, required: ["type"] } }
  },
  required: ["lines"]
};
SCHEMA.properties.remember = { type: "ARRAY", items: { type: "STRING" } };

async function gemini(system, history, message, key) {
  const contents = history.map(m => ({ role: m.role, parts: [{ text: m.text }] }));
  contents.push({ role: "user", parts: [{ text: message }] });
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: system }] },
      contents,
      generationConfig: { temperature: 0.85, maxOutputTokens: 2048, responseMimeType: "application/json", responseSchema: SCHEMA }
    })
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const d = await r.json();
  return (d?.candidates?.[0]?.content?.parts || []).filter(p => !p.thought && typeof p.text === "string").map(p => p.text).join("").trim();
}

async function groq(system, history, message, key) {
  const messages = [{ role: "system", content: system }, ...history.map(m => ({ role: m.role === "user" ? "user" : "assistant", content: m.text })), { role: "user", content: message }];
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: GROQ_MODEL, messages, temperature: 0.85, max_completion_tokens: 1500, reasoning_effort: "low", include_reasoning: false, response_format: { type: "json_object" } })
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const d = await r.json();
  return (d?.choices?.[0]?.message?.content || "").trim();
}

// Whatever the model sent, the app gets a clean, safe shape.
function shape(raw, memory = false) {
  let d;
  try { d = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, "")); } catch { d = { lines: [{ say: raw.slice(0, 300), feel: "happy", move: "none" }] }; }
  const str = (s, n) => (typeof s === "string" ? s.replace(/[*_#`]/g, "").replace(/\s+/g, " ").trim().slice(0, n) : "");
  const mins = (m, lo, hi, dflt) => { const n = Math.round(Number(m)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : dflt; };
  const lines = (Array.isArray(d.lines) ? d.lines : []).slice(0, 4).map(l => ({
    say: str(l && l.say, 240),
    feel: FEELINGS.includes(l && l.feel) ? l.feel : "happy",
    move: MOVES.includes(l && l.move) ? l.move : "none"
  })).filter(l => l.say);
  if (!lines.length) lines.push({ say: "Hmm, my pages got stuck together. Say that again?", feel: "confused", move: "shrug" });
  const cards = [];
  for (const c of (Array.isArray(d.cards) ? d.cards : []).slice(0, 2)) {
    if (!c || typeof c !== "object") continue;
    if (c.type === "focus" && str(c.label, 60)) cards.push({ type: "focus", label: str(c.label, 60), minutes: mins(c.minutes, 15, 180, 25) });
    else if (c.type === "habit" && str(c.name, 60)) cards.push({ type: "habit", name: str(c.name, 60), time: /^([01]?\d|2[0-3]):[0-5]\d$/.test(c.time || "") ? c.time : "" });
    else if (c.type === "plan" && Array.isArray(c.items)) {
      const items = c.items.slice(0, 8).map(i => ({ title: str(i && i.title, 60), minutes: mins(i && i.minutes, 5, 180, 25), kind: ["focus", "task", "break"].includes(i && i.kind) ? i.kind : "task" })).filter(i => i.title);
      if (items.length) cards.push({ type: "plan", items });
    }
  }
  const remember = memory && Array.isArray(d.remember) ? d.remember.map(r => str(r, 100)).filter(Boolean).slice(0, 2) : [];
  return { lines, cards, remember };
}

exports._test = { shape, prompt, cleanHistory };
