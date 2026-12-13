# تخيّل · Ta7’eal

**Every story begins with an imagination. — كل حكاية تبدأ بخيال.**

A minimal AI bedtime-storytelling site. Choose a mood, give a few words, and receive an original
illustrated-feeling story you can read, listen to (free, in-browser narration) and translate.

## Run it

Requires Node.js ≥ 22. There are no npm dependencies.

```bash
cp .env.example .env      # then put your OpenRouter key in .env
npm start                 # http://localhost:3000
```

| Variable | Purpose |
| --- | --- |
| `OPENROUTER_API_KEY` | **Required.** Server-side only; never sent to the browser. |
| `OPENROUTER_MODEL` | Comma-separated model list, tried in order. Defaults to free models. |
| `PORT` | Port to listen on (default `3000`). |
| `SITE_URL` | Sent to OpenRouter as `HTTP-Referer`. |

`.env` is git-ignored. If you deploy behind a corporate/agent HTTPS proxy, run Node with
`NODE_USE_ENV_PROXY=1` so the built-in `fetch` honours `HTTPS_PROXY`.

## Deploy on Vercel

The repo is Vercel-ready: `public/` is served as static files and `api/story.js` / `api/translate.js`
run as serverless functions (`vercel.json` allows them up to 300 s, since free models are slow).

1. On vercel.com, choose **Add New → Project** and import this GitHub repository.
2. Leave Framework Preset as **Other**; no build command is needed.
3. Under **Environment Variables**, add `OPENROUTER_API_KEY` (and optionally `OPENROUTER_MODEL`).
4. Click **Deploy**. Every push to `main` then redeploys automatically.

### About models

The defaults are OpenRouter **free** models, so the site works on an account without credits, but free
models are rate-limited upstream and can be slow (30–80 s). Once your account has credits, set
`OPENROUTER_MODEL` to one or more faster, stronger paid models (any ID from openrouter.ai/models,
comma-separated, best first). Nothing else needs to change.

## How it works

```
server.js            Local node:http server: static files + POST /api/story, /api/translate
api/story.js         Vercel function → lib/api.js
api/translate.js     Vercel function → lib/api.js
lib/api.js           Endpoint logic shared by both: validation, rate limit, friendly errors
lib/openrouter.js    The single OpenRouter integration (fallback models, retries, deadline)
lib/prompts.js       Mood voices, craft rules, translation prompt, output parser
public/index.html    One page, four views: home → create → loading → story
public/js/app.js     State, hash routing, rendering, API calls, translation, player wiring
public/js/art.js     Four original SVG illustrations (painterly filters + grain)
public/js/speech.js  Web Speech API narrator (voices, chunking, pause/resume, cleanup)
public/js/i18n.js    Arabic / English interface copy, mood text, story languages
public/css/styles.css
```

- **Moods** each have their own narrative voice in `lib/prompts.js`, so a peaceful story reads
  very differently from an energetic one.
- **Story generation** sends mood, words and story language to OpenRouter. The server checks
  length and structure and retries once if a draft is off-target. Users only ever see friendly
  messages; raw API errors stay in the server log.
- **Translation** uses the same integration. It is told to translate the complete text, keep names,
  tone and paragraph count, and not rewrite the story. Users can switch between the original and
  each translation.
- **Narration** uses `speechSynthesis` only: no paid service, no key. Voices load asynchronously
  (`voiceschanged`), the best voice for the story language is picked automatically, and male/female
  filtering appears when voice names make gender identifiable. Speech is cancelled when switching
  version or leaving the page. Voices differ by device and browser; some devices have no Arabic voice.
  The player then says so and offers the other installed voices.
- **Interface language** (Arabic RTL / English LTR) and **story language** (Arabic, English, French,
  Spanish) are separate settings.
- A small per-IP rate limit (30 requests / 10 min) protects the API key.

---

developed by HMM
