// Noto's server on Cloudflare Workers (free plan). It runs the same code as the Netlify function
// (netlify/functions/noto.js): this file only turns a Cloudflare request into the event that code
// expects and its answer back into a response. Keys are Cloudflare secrets (GEMINI_API_KEY, and
// optionally GROQ_API_KEY), never in this repository.
import noto from "../../netlify/functions/noto.js";

export default {
  async fetch(request, env) {
    for (const [k, v] of Object.entries(env)) if (typeof v === "string") process.env[k] = v;
    const headers = {};
    request.headers.forEach((v, k) => { headers[k] = v; });
    const event = { httpMethod: request.method, headers, body: request.method === "POST" ? await request.text() : null, canStream: true, ai: env.AI };
    const r = await noto.handler(event);
    return new Response(r.stream || r.body || null, { status: r.statusCode, headers: r.headers || {} });
  }
};
