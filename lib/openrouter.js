// The one and only OpenRouter integration. Server-side only.
// Reads OPENROUTER_API_KEY / OPENROUTER_MODEL from the environment.

const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
// Fast paid models first (stories in a few seconds); free models last as a
// safety net. Override with OPENROUTER_MODEL (comma-separated, best first).
const DEFAULT_MODELS = [
  'anthropic/claude-haiku-5.5',
  'google/gemini-3.8-flash',
  'nvidia/nemotron-3-ultra-550b-a55b:free',
];

export class AIError extends Error {
  /** @param {'config'|'busy'|'quota'|'unavailable'|'empty'} code */
  constructor(code, detail) {
    super(detail || code);
    this.code = code;
  }
}

function models() {
  const raw = process.env.OPENROUTER_MODEL;
  const list = raw ? raw.split(',').map((s) => s.trim()).filter(Boolean) : [];
  return list.length ? list : DEFAULT_MODELS;
}

function cleanOutput(text) {
  return String(text || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```[a-z]*\n?|```$/gim, '')
    .trim();
}

/**
 * Send a chat completion. Each configured model gets up to two attempts
 * (a free model occasionally drops a connection or returns a weak draft);
 * rate-limited models are skipped. `assess(text)` scores a draft: 0 means
 * accept, higher is worse; if no draft scores 0 the closest one is returned.
 * @returns {Promise<string>} the assistant text
 */
export async function complete({ system, user, temperature = 0.9, maxTokens = 2000, assess, deadlineMs = 150_000 }) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new AIError('config', 'OPENROUTER_API_KEY is not set');

  const deadline = Date.now() + deadlineMs;
  const skip = new Set();
  let best = null; // { text, score }
  let lastErr = new AIError('unavailable');

  for (const model of models().flatMap((m) => [m, m])) {
    if (skip.has(model)) continue;
    const remaining = deadline - Date.now();
    if (remaining < 5_000) break;
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        signal: AbortSignal.timeout(Math.min(model.endsWith(':free') ? 90_000 : 40_000, remaining)),
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.SITE_URL || 'http://localhost:3000',
          'X-Title': "Ta7'eal",
        },
        body: JSON.stringify({
          model,
          temperature,
          max_tokens: maxTokens,
          // Creative writing/translation needs no hidden chain-of-thought;
          // reasoning models otherwise spend the whole budget thinking.
          reasoning: { enabled: false },
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        const status = data?.error?.code || res.status;
        console.warn(`[openrouter] ${model} -> ${status}: ${data?.error?.message || res.statusText}`);
        if (status === 401 || status === 402 || status === 403) {
          throw new AIError('config', `auth/credits (${status})`);
        }
        if (status === 429) skip.add(model);
        const daily = /per-day|daily/i.test(data?.error?.message || '');
        lastErr = new AIError(status === 429 ? (daily ? 'quota' : 'busy') : 'unavailable', String(status));
        continue;
      }

      const text = cleanOutput(data?.choices?.[0]?.message?.content);
      if (text.length < 40) {
        const c = data?.choices?.[0];
        console.warn(`[openrouter] ${model} returned empty/short output (finish=${c?.finish_reason}, native=${c?.native_finish_reason}, reasoning=${(c?.message?.reasoning || '').length}, provider=${data?.provider})`);
        lastErr = new AIError('empty');
        continue;
      }
      const score = assess ? assess(text) : 0;
      if (score > 0) {
        console.warn(`[openrouter] ${model} draft off-target (score ${score}), retrying`);
        if (!best || score < best.score) best = { text, score };
        continue;
      }
      return text;
    } catch (err) {
      if (err instanceof AIError && err.code === 'config') throw err;
      console.warn(`[openrouter] ${model} failed: ${err.message}`);
      lastErr = err instanceof AIError ? err : new AIError('unavailable', err.message);
    }
  }
  if (best) return best.text;
  throw lastErr;
}
