// Ta7'eal — local dev/production server: static files + the two AI endpoints.
// On Vercel the same logic runs as functions in api/ (see lib/api.js).
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runApi } from './lib/api.js';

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

async function readBody(req, limit = 40_000) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > limit) break;
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString('utf8');
}

const fail = (res, status, code) => send(res, status, { error: code });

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
      const name = req.url.slice('/api/'.length).split('?')[0];
      const { status, body } = await runApi(name, await readBody(req), ip);
      return send(res, status, body, { 'Cache-Control': 'no-store' });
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
