// Ta7'eal — tiny dependency-free server: static files + two AI endpoints.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { complete, AIError } from './lib/openrouter.js';
import { storyPrompt, translatePrompt, parseStory, MOODS, LANGUAGES } from './lib/prompts.js';

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = fileURLToPath(new URL('./public/', import.meta.url));
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

// --- small per-IP rate limit (protects the API key from abuse) ------------
const WINDOW_MS = 10 * 60_000;
const MAX_REQ = 30;
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > MAX_REQ;
}
setInterval(() => {
  const now = Date.now();
  for (const [ip, arr] of hits) if (!arr.some((t) => now - t < WINDOW_MS)) hits.delete(ip);
}, WINDOW_MS).unref();

// --- helpers --------------------------------------------------------------
function send(res, status, body, headers = {}) {
  const isJson = typeof body !== 'string' && !Buffer.isBuffer(body);
  res.writeHead(status, {
    'Content-Type': isJson ? 'application/json; charset=utf-8' : headers['Content-Type'],
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...headers,
  });
  res.end(isJson ? JSON.stringify(body) : body);
}

async function readJson(req, limit = 16_384) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw new Error('too_large');
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

const wordCount = (paras) => paras.join(' ').split(/\s+/).filter(Boolean).length;
const fail = (res, status, code) => send(res, status, { error: code });

function aiFailure(res, err) {
  const code = err instanceof AIError ? err.code : 'unavailable';
  if (!(err instanceof AIError)) console.error(err);
  send(res, code === 'busy' || code === 'quota' ? 503 : 502, { error: code });
}

// --- API handlers ---------------------------------------------------------
async function handleStory(req, res) {
  const body = await readJson(req);
  const mood = String(body.mood || '');
  const language = String(body.language || 'ar');
  const prompt = String(body.prompt || '').trim().slice(0, 600);
  if (!MOODS[mood] || !LANGUAGES[language] || prompt.length < 2) return fail(res, 400, 'invalid');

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
  const story = parseStory(text);
  if (story.paragraphs.length < 2) throw new AIError('empty');
  send(res, 200, { ...story, mood, language });
}

async function handleTranslate(req, res) {
  const body = await readJson(req, 32_768);
  const from = String(body.from || '');
  const to = String(body.to || '');
  const title = String(body.title || '').slice(0, 200);
  const paragraphs = Array.isArray(body.paragraphs)
    ? body.paragraphs.map((p) => String(p).slice(0, 4000)).slice(0, 20)
    : [];
  if (!LANGUAGES[from] || !LANGUAGES[to] || from === to || !paragraphs.length) {
    return fail(res, 400, 'invalid');
  }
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
  send(res, 200, { ...out, language: to });
}

// --- static files ---------------------------------------------------------
async function serveStatic(req, res) {
  const url = new URL(req.url, 'http://x');
  let path = decodeURIComponent(url.pathname);
  if (path === '/') path = '/index.html';
  const file = normalize(join(PUBLIC, path));
  if (!file.startsWith(PUBLIC)) return fail(res, 403, 'forbidden');
  try {
    const s = await stat(file);
    if (!s.isFile()) throw new Error();
    const type = MIME[extname(file)] || 'application/octet-stream';
    send(res, 200, await readFile(file), {
      'Content-Type': type,
      'Cache-Control': type.startsWith('text/html') ? 'no-cache' : 'public, max-age=3600',
    });
  } catch {
    // SPA fallback
    send(res, 200, await readFile(join(PUBLIC, 'index.html')), {
      'Content-Type': MIME['.html'],
      'Cache-Control': 'no-cache',
    });
  }
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.url.startsWith('/api/')) {
      if (req.method !== 'POST') return fail(res, 405, 'method');
      const ip = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress;
      if (rateLimited(ip)) return fail(res, 429, 'rate');
      try {
        if (req.url === '/api/story') return await handleStory(req, res);
        if (req.url === '/api/translate') return await handleTranslate(req, res);
        return fail(res, 404, 'not_found');
      } catch (err) {
        if (err instanceof SyntaxError || err.message === 'too_large') return fail(res, 400, 'invalid');
        return aiFailure(res, err);
      }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'method');
    await serveStatic(req, res);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) fail(res, 500, 'server');
  }
});

server.listen(PORT, () => {
  console.log(`تخيّل | Ta7'eal running on http://localhost:${PORT}`);
  if (!process.env.OPENROUTER_API_KEY) console.warn('⚠ OPENROUTER_API_KEY is not set — story generation will fail.');
});
