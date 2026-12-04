// Talk to Noto: the character conversation (the app's More > Noto).
// Private by design: the app sends only what the person typed in this conversation, their first
// name, which ritual they're in, and the part of the day (plus, unless they turned "Let Noto
// remember" off, the short notes kept on their phone). Never their habits,
// streaks, focus history, screen time or reflections (the app's privacy check enforces this).
// Replies are acted out: each line carries a feeling and a move, and actions come back as cards
// the person confirms on their phone. Gemini first, Groq as a fallback.

const { guard, json, clampString } = require("../lib/guard");

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const GROQ_MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

const FEELINGS = ["happy", "joy", "laugh", "proud", "love", "starstruck", "excited", "surprised", "shocked", "sad", "crying", "angry", "annoyed", "smug", "thinking", "idea", "sleepy", "nervous", "determined", "confused", "wink", "embarrassed", "dizzy", "singing", "sorry"];
const MOVES = ["none", "jump", "nod", "shake", "wave", "dance", "spin", "bounce", "flex", "shrug", "facepalm", "clap"];
const RITUALS = ["chat", "huddle", "debrief", "stuck"];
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

  // Noto's voice: { speak: [{ text, feel }] } (only Noto's own lines) -> { audio } (a WAV, base64)
  if (Array.isArray(body.speak)) {
    if (!GEMINI_API_KEY) return json(501, { error: "no-voice" }, origin);
    const lines = body.speak.slice(0, 4).map(l => ({ text: clampString(l && l.text, 240), feel: FEELINGS.includes(l && l.feel) || (l && l.feel) === "listening" ? l.feel : "happy" })).filter(l => l.text);
    if (!lines.length) return json(400, { error: "Nothing to say" }, origin);
    const r = await voice(lines, GEMINI_API_KEY);
    return r.audio ? json(200, { audio: r.audio }, origin) : json(r.limited ? 429 : 502, { error: r.limited ? "voice-limit" : "no-voice" }, origin);
  }

  // only these fields are read; anything else is ignored
  const message = clampString(body.message, MAX_MESSAGE);
  if (!message) return json(400, { error: "Message is required" }, origin);
  const name = clampString(body.name, 30).split(/\s+/)[0] || "";
  const ritual = RITUALS.includes(body.ritual) ? body.ritual : "chat";
  const dayPart = PARTS.includes(body.dayPart) ? body.dayPart : "";
  const history = cleanHistory(body.history);
  const memory = body.memory === true;
  const notes = memory && Array.isArray(body.notes) ? body.notes.filter(n => typeof n === "string" && n.trim()).slice(-12).map(n => clampString(n, 100)) : [];

  const system = prompt({ name, ritual, dayPart, memory, notes });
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
function prompt({ name, ritual, dayPart, memory = false, notes = [] }) {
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
- How you coach: warm and encouraging by default; when they're slacking or making excuses, honest tough love with a cheeky tease (never mean, never shaming).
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

// ── Noto's voice (Gemini text-to-speech) ──
// A youthful, bright voice; each line is acted with the feeling Noto's face shows. Free tier, so
// limits are small: when it says no, the app falls back to Noto's murmur.
const TTS_MODELS = (process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-tts,gemini-3.1-flash-tts-preview,gemini-2.5-flash-preview-tts").split(",").map(s => s.trim()).filter(Boolean);
const NOTO_VOICE = process.env.NOTO_VOICE || "Leda";
const HOW = {
  happy: "warmly, with a smile", joy: "giggly and delighted", laugh: "laughing as you say it", proud: "proudly, beaming",
  love: "sweetly, full of affection", starstruck: "amazed, with a little gasp of delight", excited: "super excited, bouncy and quick",
  surprised: "surprised", shocked: "shocked, with a gasp", sad: "softly, a little sad", crying: "tearfully, voice wobbling",
  angry: "grumpy and pouty, but still cute", annoyed: "unimpressed and deadpan", smug: "smug and teasing", thinking: "thoughtfully, slowly, with a little hmm",
  idea: "lighting up with a sudden idea", sleepy: "sleepily, with a yawn", nervous: "nervously, a bit shaky", determined: "determined and pumped up",
  confused: "confused, puzzled", wink: "playfully, cheeky", embarrassed: "bashfully, a little flustered", dizzy: "woozy and dizzy",
  singing: "in a sing-song voice", sorry: "apologetically, softly", listening: "curious and attentive"
};

function voiceScript(lines) {
  return "You are the voice of Noto, a tiny, adorable cartoon notebook: the sidekick in an animated film. " +
    "Bright, youthful and playful, with big, clear emotions, like a lovable animated character. " +
    "Each line starts with how to say it in square brackets. Act that feeling fully, but never read the brackets aloud. " +
    "Leave a short natural pause between lines and say nothing else.\n\n" +
    lines.map(l => `[${HOW[l.feel] || HOW.happy}] ${l.text}`).join("\n");
}

async function voice(lines, key) {
  let limited = false;
  for (const model of TTS_MODELS) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: voiceScript(lines) }] }],
          generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: NOTO_VOICE } } } }
        })
      });
      if (r.status === 404 || r.status === 400) { console.warn(`TTS model ${model}: HTTP ${r.status}`); continue; } // not available: try the next
      if (r.status === 429) { limited = true; continue; }
      if (!r.ok) { console.warn(`TTS ${model}: HTTP ${r.status}`); continue; }
      const d = await r.json();
      const part = (d?.candidates?.[0]?.content?.parts || []).find(p => p.inlineData && p.inlineData.data);
      if (!part) continue;
      const rate = Number((/rate=(\d+)/.exec(part.inlineData.mimeType || "") || [])[1]) || 24000;
      const pcm = Buffer.from(part.inlineData.data, "base64");
      return { audio: (/wav/.test(part.inlineData.mimeType || "") ? pcm : wav(pcm, rate)).toString("base64") };
    } catch (e) {
      console.warn(`TTS ${model} failed:`, e.message);
    } finally { clearTimeout(timer); }
  }
  return { audio: "", limited };
}

/** 16-bit mono PCM -> a WAV file the phone can play */
function wav(pcm, rate) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

exports._test = { shape, prompt, cleanHistory, voiceScript, wav };
