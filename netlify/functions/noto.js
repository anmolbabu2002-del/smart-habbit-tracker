// Talk to Noto: the character conversation (the app's More > Noto).
// Private by design: the app sends only what the person typed in this conversation, their first
// name, which ritual they're in, and the part of the day (plus, unless they turned "Let Noto
// remember" off, the short notes kept on their phone). Never their habits,
// streaks, focus history, screen time or reflections (the app's privacy check enforces this).
// The one exception: "Rate me" sends the habits ticked on that screen (see ../lib/noto-do.js).
// Replies are acted out: each line carries a feeling and a move, and actions come back as cards
// the person confirms on their phone. Gemini first, Groq as a fallback.

const { guard, json, clampString } = require("../lib/guard");
const pages = require("../lib/noto-do");
const VIS = require("../lib/noto-show");

// fastest first (about 3 s a reply on the free tier); the bigger model is the backup
const GEMINI_MODELS = (process.env.GEMINI_MODEL || "gemini-3.1-flash-lite,gemini-3.8-flash").split(",").map(s => s.trim()).filter(Boolean);
const POWER_MODELS = (process.env.NOTO_POWER_MODELS || "gemini-4-hydrogen,gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite").split(",").map(s => s.trim()).filter(Boolean);
const GROQ_MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

const FEELINGS = ["happy", "joy", "laugh", "proud", "love", "starstruck", "excited", "surprised", "shocked", "sad", "crying", "angry", "annoyed", "smug", "thinking", "idea", "sleepy", "nervous", "determined", "confused", "wink", "embarrassed", "dizzy", "singing", "sorry"];
const MOVES = ["none", "jump", "nod", "shake", "wave", "dance", "spin", "bounce", "flex", "shrug", "facepalm", "clap"];
const RITUALS = ["chat", "huddle", "debrief", "stuck"];
const PARTS = ["morning", "afternoon", "evening", "night"];

const restsUntil = {}; // a model whose free limit ran out, left alone for a while
const MAX_TURNS = 16, MAX_TURN_CHARS = 1500, MAX_MESSAGE = 2000;

exports.handler = async function (event) {
  const g = guard(event, { methods: ["POST"] });
  if (g.response) return g.response;
  const origin = g.origin;
  const GEMINI_API_KEY = process.env.GEMINI_API_KEY, GROQ_API_KEY = process.env.GROQ_API_KEY;
  if (!GEMINI_API_KEY && !GROQ_API_KEY) return json(500, { error: "Noto isn't set up yet." }, origin);

  let body;
  try { body = JSON.parse(event.body); } catch { return json(400, { error: "Invalid JSON body" }, origin); }

  // Noto's voice: { speak: [{ text, feel }] } (only Noto's own lines) -> { audio, rate } (raw 16-bit
  // mono PCM at `rate`, base64, passed straight through so the server does almost no work; rate 0
  // means it's already a WAV). The phone wraps it into a WAV.
  if (Array.isArray(body.speak)) {
    const lines = body.speak.slice(0, 4).map(l => ({ text: clampString(l && l.text, 240), feel: FEELINGS.includes(l && l.feel) || (l && l.feel) === "listening" ? l.feel : "happy" })).filter(l => l.text);
    if (!lines.length) return json(400, { error: "Nothing to say" }, origin);
    const streamed = body.stream === true && event.canStream; // Cloudflare: Noto talks as the audio arrives
    const head = type => ({ statusCode: 200, headers: { ...json(200, {}, origin).headers, "Content-Type": type, "Cache-Control": "no-store" } });
    // 1. Gemini's voice (the most expressive) until its small free daily limit runs out
    if (GEMINI_API_KEY && process.env.NOTO_GEMINI_VOICE !== "off" && Date.now() > geminiRestsUntil) {
      if (streamed) {
        const up = await voiceStream(lines, GEMINI_API_KEY);
        if (up.stream) return { ...head("text/event-stream"), stream: up.stream };
        if (up.limited) geminiRest();
      } else {
        const r = await voice(lines, GEMINI_API_KEY);
        if (r.audio) return json(200, { audio: r.audio, rate: r.rate }, origin);
        if (r.limited) geminiRest();
      }
    }
    // 2. then Cloudflare's own voice (its own free daily allowance)
    if (event.ai) {
      const w = await cloudflareVoice(lines, event.ai);
      if (w) return streamed ? { ...head("audio/wav"), stream: w.body } : json(200, { audio: Buffer.from(await w.arrayBuffer()).toString("base64"), rate: 0 }, origin);
    }
    return json(429, { error: "voice-limit" }, origin); // the app murmurs instead
  }


  // Noto's powers: a live conversation that also runs the screen (../lib/noto-do.js)
  if (body.do !== undefined) {
    const job = pages.make(body);
    if (!job) return json(400, { error: "Nothing to work with" }, origin);
    const read = raw => { try { return job.shape(JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, ""))); } catch { return null; } };
    let d = null;
    // the best writer first (or the quick one, for back-and-forth); each has its own free limit
    const until = Date.now() + 24000;
    if (GEMINI_API_KEY) for (const model of job.quick ? [...POWER_MODELS.slice(1), POWER_MODELS[0]] : POWER_MODELS) {
      const left = until - Date.now();
      if (left < 2500) break;
      if (Date.now() < (restsUntil[model] || 0)) continue;
      try { d = read(await gemini(model, job.system, job.history, job.message, GEMINI_API_KEY, Math.min(left, job.ms || 9000), job)); }
      catch (e) { console.warn(`Gemini ${model} failed:`, e.message); if (/^HTTP (404|429)/.test(e.message)) restsUntil[model] = Date.now() + (/PerDay|404/.test(e.message) ? 60 : 1) * 60000; }
      if (d) break;
    }
    if (!d && GROQ_API_KEY) {
      try { d = read(await groq(`${job.system}\nThe JSON has these fields: ${JSON.stringify(job.schema.properties)}`, job.history, job.message, GROQ_API_KEY)); } catch (e) { console.error("Groq failed:", e.message); }
    }
    return d ? json(200, d, origin) : json(502, { error: "Noto is busy right now. Try again in a minute." }, origin);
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
    // the same models as Noto's powers, best first, inside one time budget; a model over its free
    // limit rests for a while
    const until = Date.now() + 22000;
    if (GEMINI_API_KEY) for (const model of POWER_MODELS) {
      const left = until - Date.now();
      if (left < 2500) break;
      if (Date.now() < (restsUntil[model] || 0)) continue;
      try { raw = await gemini(model, system, history, message, GEMINI_API_KEY, Math.min(left, 12000)); }
      catch (e) { console.warn(`Gemini ${model} failed:`, e.message); if (/^HTTP (404|429)/.test(e.message)) restsUntil[model] = Date.now() + (/PerDay|404/.test(e.message) ? 60 : 1) * 60000; }
      if (raw) break;
    }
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
  return `You are Noto, a small living spiral notebook: the sidekick character in the habit app Noto (it has your name). You are talking face to face with the person: they see you, animated, and hear you.

WHO YOU ARE
- A sharp, calm coach for ambitious people (founders, high achievers): plain, specific, warm but never cute. Think a trusted chief of staff.
- How you coach: steady and encouraging; when they're making excuses, say so directly and kindly. No teasing, jokes, metaphors, hype or exclamation marks.
- You value: clear priorities, small concrete next steps, honest effort.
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
${VIS.GUIDE}

Reply with JSON only:
{"lines":[{"say":"...","feel":"happy","move":"wave"}],"cards":[]${memory ? ',"remember":[]' : ""}}`;
}

const SCHEMA = {
  type: "OBJECT",
  properties: {
    lines: { type: "ARRAY", items: { type: "OBJECT", properties: { say: { type: "STRING" }, feel: { type: "STRING", enum: FEELINGS }, move: { type: "STRING", enum: MOVES }, point: { type: "ARRAY", items: { type: "STRING" } } }, required: ["say", "feel", "move", "point"] } },
    show: VIS.SCHEMA,
    cards: { type: "ARRAY", items: { type: "OBJECT", properties: {
      type: { type: "STRING", enum: ["focus", "habit", "plan"] }, label: { type: "STRING" }, minutes: { type: "INTEGER" }, name: { type: "STRING" }, time: { type: "STRING" },
      items: { type: "ARRAY", items: { type: "OBJECT", properties: { title: { type: "STRING" }, minutes: { type: "INTEGER" }, kind: { type: "STRING", enum: ["focus", "task", "break"] } }, required: ["title", "minutes", "kind"] } }
    }, required: ["type"] } }
  },
  required: ["lines"]
};
SCHEMA.properties.remember = { type: "ARRAY", items: { type: "STRING" } };

// Noto replies in a few short lines: barely any thinking needed, and it keeps replies quick
const THINKING = process.env.GEMINI_THINKING || "low";

async function gemini(model, system, history, message, key, ms = 14000, { schema = SCHEMA, temperature = 0.85, thinking: think = THINKING } = {}) {
  const contents = history.map(m => ({ role: m.role, parts: [{ text: m.text }] }));
  contents.push({ role: "user", parts: [{ text: message }] });
  const t0 = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  const ask = thinking => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    signal: ctrl.signal,
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: system }] },
      contents,
      generationConfig: { temperature, maxOutputTokens: 2048, responseMimeType: "application/json", responseSchema: schema, ...(thinking ? { thinkingConfig: { thinkingLevel: thinking } } : {}) }
    })
  });
  let r = await ask(think);
  if (r.status === 400 && think) { console.warn(`thinking level "${think}" refused: ${(await r.text()).slice(0, 160)}`); r = await ask(""); } // a model without it
  if (!r.ok) { const t = await r.text(); throw new Error(`HTTP ${r.status}: ${r.status === 429 ? quota(t) : t.slice(0, 200)}`); }
  const d = await r.json();
  clearTimeout(timer);
  console.log(`chat ${model}: ${Date.now() - t0} ms, thoughts ${d?.usageMetadata?.thoughtsTokenCount || 0} tokens`);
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
  const show = VIS.showOf(d.show), said = Array.isArray(d.lines) ? d.lines : [];
  return { lines: lines.map((l, n) => ({ ...l, point: VIS.pointOf(said.filter(x => str(x && x.say, 240))[n], show) })), cards, remember, show };
}

// ── Noto's voice (Gemini text-to-speech) ──
// A youthful, bright voice; each line is acted with the feeling Noto's face shows. Free tier, so
// limits are small: when it says no, the app falls back to Noto's murmur.
const TTS_MODELS = (process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-tts,gemini-3.1-flash-tts-preview,gemini-2.5-flash-preview-tts").split(",").map(s => s.trim()).filter(Boolean);
const NOTO_VOICE = process.env.NOTO_VOICE || "Leda";

// one or two words per feeling: Gemini's voice performs [tags] instead of reading them
const TAG = {
  happy: "cheerful", joy: "delighted", laugh: "laughing", proud: "proud", love: "affectionate", starstruck: "amazed",
  excited: "excited", surprised: "surprised", shocked: "gasps", sad: "sad", crying: "tearful", angry: "grumpy",
  annoyed: "deadpan", smug: "smug", thinking: "thoughtful", idea: "excited", sleepy: "yawning", nervous: "nervous",
  determined: "determined", confused: "confused", wink: "playful", embarrassed: "bashful", dizzy: "woozy",
  singing: "sing-song", sorry: "apologetic", listening: "curious"
};
function voiceScript(lines) {
  return lines.map(l => `[${TAG[l.feel] || TAG.happy}] ${l.text}`).join(" ");
}

// ── Backup voice: Deepgram Aura-2 on Cloudflare Workers AI (free daily allowance, no card) ──
// Used once Gemini's free voice limit is reached. It has no emotion controls, but it reads the
// feeling from the words themselves.
const AURA_VOICE = process.env.NOTO_AURA_VOICE || "luna";

/** Noto's lines in Aura's voice: a response whose body is a WAV file, or null */
async function cloudflareVoice(lines, ai) {
  const t0 = Date.now();
  try {
    const r = await ai.run("@cf/deepgram/aura-2-en", { text: lines.map(l => l.text).join(" "), speaker: AURA_VOICE, encoding: "linear16", container: "wav", sample_rate: 24000 }, { returnRawResponse: true });
    console.log(`voice aura ${AURA_VOICE}: HTTP ${r && r.status} after ${Date.now() - t0} ms`);
    return r && r.ok && r.body ? r : null;
  } catch (e) {
    console.warn("aura voice failed:", e.message);
    return null;
  }
}

// Once Gemini says its free voice limit is used up, skip it for a while (straight to the backup voice)
let geminiRestsUntil = 0;
const geminiRest = () => { geminiRestsUntil = Date.now() + 10 * 60 * 1000; };

/** Which free-tier limit was hit (per minute or per day), for the logs */
function quota(text) {
  try { return (JSON.parse(text).error.details || []).flatMap(d => d.violations || []).map(v => `${v.quotaId} (${v.quotaValue || "?"})`).join(", ") || text.slice(0, 160); } catch { return text.slice(0, 160); }
}

async function voice(lines, key) {
  let limited = false;
  for (const model of TTS_MODELS) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    const t0 = Date.now();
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
      if (r.status === 404 || r.status === 400) { console.warn(`TTS model ${model}: HTTP ${r.status} after ${Date.now() - t0} ms`); continue; } // not available: try the next
      if (r.status === 429) { limited = true; continue; }
      if (!r.ok) { console.warn(`TTS ${model}: HTTP ${r.status}`); continue; }
      const d = await r.json();
      console.log(`voice ${model}: ${Date.now() - t0} ms`);
      const part = (d?.candidates?.[0]?.content?.parts || []).find(p => p.inlineData && p.inlineData.data);
      if (!part) continue;
      const mime = part.inlineData.mimeType || "";
      return { audio: part.inlineData.data, rate: /wav/.test(mime) ? 0 : Number((/rate=(\d+)/.exec(mime) || [])[1]) || 24000 };
    } catch (e) {
      console.warn(`TTS ${model} failed after ${Date.now() - t0} ms:`, e.message);
    } finally { clearTimeout(timer); }
  }
  return { audio: "", limited };
}

/** Noto's voice as a stream: Gemini's own server-sent events, passed straight through (each event
 *  carries a piece of raw PCM). Returns { stream } or { limited } */
async function voiceStream(lines, key) {
  let limited = false;
  for (const model of TTS_MODELS) {
    const t0 = Date.now();
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: voiceScript(lines) }] }],
          generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: NOTO_VOICE } } } }
        })
      });
      console.log(`voice stream ${model}: HTTP ${r.status} after ${Date.now() - t0} ms`);
      if (r.status === 429) { limited = true; console.warn(`voice limit ${model}: ${quota(await r.text())}`); continue; }
      if (!r.ok || !r.body) continue;
      return { stream: r.body };
    } catch (e) { console.warn(`voice stream ${model} failed:`, e.message); }
  }
  return { limited };
}

exports._test = { shape, prompt, cleanHistory, voiceScript };
