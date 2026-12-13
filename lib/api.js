// API logic shared by the local server (server.js) and the Vercel
// functions (api/*.js). Input: endpoint name, raw body text, client IP.
// Output: { status, body } — body is always a small JSON object, never a raw
// upstream error.
import { complete, AIError } from './openrouter.js';
import { storyPrompt, translatePrompt, parseStory, MOODS, LANGUAGES } from './prompts.js';

// --- small per-IP rate limit (protects the API key from abuse) ------------
// In-memory: per process locally, per warm instance on Vercel.
const WINDOW_MS = 10 * 60_000;
const MAX_REQ = 30;
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, a] of hits) if (!a.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  const arr = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > MAX_REQ;
}

const wordCount = (paras) => paras.join(' ').split(/\s+/).filter(Boolean).length;
const reply = (status, body) => ({ status, body });
const invalid = () => reply(400, { error: 'invalid' });

async function story(body) {
  const mood = String(body.mood || '');
  const language = String(body.language || 'ar');
  const prompt = String(body.prompt || '').trim().slice(0, 600);
  if (!MOODS[mood] || !LANGUAGES[language] || prompt.length < 2) return invalid();

  // Arabic packs more meaning per word, so its word range is lower.
  const [min, max] = language === 'ar' ? [220, 430] : [260, 480];
  const text = await complete({
    ...storyPrompt({ mood, prompt, language }),
    temperature: 0.95,
    assess: (t) => {
      const s = parseStory(t);
      if (s.paragraphs.length < 3) return 1e6;
      const w = wordCount(s.paragraphs);
      return w < min ? min - w : w > max ? w - max : 0;
    },
  });
  const out = parseStory(text);
  if (out.paragraphs.length < 2) throw new AIError('empty');
  return reply(200, { ...out, mood, language });
}

async function translate(body) {
  const from = String(body.from || '');
  const to = String(body.to || '');
  const title = String(body.title || '').slice(0, 200);
  const paragraphs = Array.isArray(body.paragraphs)
    ? body.paragraphs.map((p) => String(p).slice(0, 4000)).slice(0, 20)
    : [];
  if (!LANGUAGES[from] || !LANGUAGES[to] || from === to || !paragraphs.length) return invalid();

  const text = await complete({
    ...translatePrompt({ title, paragraphs, from, to }),
    temperature: 0.3,
    maxTokens: 2600,
    assess: (t) => {
      const out = parseStory(t);
      const ratio = wordCount(out.paragraphs) / wordCount(paragraphs);
      // complete = same paragraph count and no large omissions
      return (out.title ? 0 : 50) + Math.abs(out.paragraphs.length - paragraphs.length) * 100 + (ratio < 0.6 ? 500 : 0);
    },
  });
  const out = parseStory(text);
  if (!out.paragraphs.length) throw new AIError('empty');
  return reply(200, { ...out, language: to });
}

const ENDPOINTS = { story: { run: story, limit: 16_384 }, translate: { run: translate, limit: 32_768 } };

/** @param {'story'|'translate'} name */
export async function runApi(name, raw, ip = 'unknown') {
  const ep = ENDPOINTS[name];
  if (!ep) return reply(404, { error: 'not_found' });
  if (rateLimited(ip)) return reply(429, { error: 'rate' });
  if (raw.length > ep.limit) return invalid();
  let body;
  try {
    body = JSON.parse(raw || '{}');
    if (!body || typeof body !== 'object') return invalid();
  } catch {
    return invalid();
  }
  try {
    return await ep.run(body);
  } catch (err) {
    const code = err instanceof AIError ? err.code : 'unavailable';
    if (!(err instanceof AIError)) console.error(err);
    return reply(code === 'busy' || code === 'quota' ? 503 : 502, { error: code });
  }
}

/** Web-standard handler (used by the Vercel functions). */
export async function handleRequest(name, request) {
  if (request.method !== 'POST') return Response.json({ error: 'method' }, { status: 405 });
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  const { status, body } = await runApi(name, await request.text(), ip);
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}
