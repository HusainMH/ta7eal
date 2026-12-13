import { moodArt } from './art.js';
import { T, MOODS, MOOD_TEXT, STORY_LANGS, SPARKS } from './i18n.js';
import { Narrator, ttsSupported, watchVoices, voicesFor, allVoices, voiceGender } from './speech.js';

// ------------------------------------------------------------------ state
const store = {
  get: (k, d, s = localStorage) => { try { return JSON.parse(s.getItem('ta7eal.' + k)) ?? d; } catch { return d; } },
  set: (k, v, s = localStorage) => { try { s.setItem('ta7eal.' + k, JSON.stringify(v)); } catch {} },
};

const state = {
  ui: store.get('ui', 'ar'),
  mood: store.get('mood', null, sessionStorage),
  storyLang: store.get('storyLang', 'ar'),
  prompt: store.get('prompt', '', sessionStorage),
  story: store.get('story', null, sessionStorage), // { title, paragraphs, language, mood }
  translations: store.get('translations', {}, sessionStorage),
  showing: null, // null = original, otherwise language code
  lastAction: null,
  controller: null,
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const t = (k) => T[state.ui][k];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const langName = (code) => STORY_LANGS[code][state.ui];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- i18n UI
function applyUi() {
  const html = document.documentElement;
  html.lang = state.ui;
  html.dir = state.ui === 'ar' ? 'rtl' : 'ltr';
  $$('[data-i18n]').forEach((el) => {
    const v = t(el.dataset.i18n);
    if (typeof v === 'string') el.textContent = v;
  });
  $$('#uiLangToggle [data-lang]').forEach((s) => s.classList.toggle('on', s.dataset.lang === state.ui));
  $('#uiLangToggle').setAttribute('aria-label', state.ui === 'ar' ? 'Switch to English' : 'التبديل إلى العربية');
  $('#tonightDate').textContent = new Date().toLocaleDateString(state.ui === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  $('#promptInput').placeholder = t('placeholder');
  renderMoods();
  renderCreate();
  if (state.story) renderStory();
  updateContinue();
}

$('#uiLangToggle').addEventListener('click', () => {
  state.ui = state.ui === 'ar' ? 'en' : 'ar';
  store.set('ui', state.ui);
  applyUi();
});

// ----------------------------------------------------------------- router
const VIEWS = ['home', 'create', 'loading', 'story'];
let current = null;

function show(view) {
  if (current === 'story' && view !== 'story') narrator.stop();
  current = view;
  VIEWS.forEach((v) => ($(`[data-view="${v}"]`).hidden = v !== view));
  document.body.dataset.screen = view;
  document.body.dataset.mood = state.mood || '';
  window.scrollTo({ top: 0, behavior: 'instant' });
  $('#main').focus({ preventScroll: true });
}

function route() {
  const r = location.hash.replace(/^#\/?/, '');
  if (state.controller && r !== 'loading') { state.controller.abort(); state.controller = null; }
  if (r === 'create' && state.mood) return renderCreate(), show('create');
  if (r === 'story' && state.story) return renderStory(), show('story');
  if (r && r !== '') return go('');
  show('home');
}
const go = (r) => {
  if (location.hash.replace(/^#\/?/, '') === r) route();
  else location.hash = '#/' + r;
};
window.addEventListener('hashchange', route);

document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-action]');
  if (!a) return;
  if (a.dataset.action === 'home') go('');
  if (a.dataset.action === 'create') go('create');
});

// ------------------------------------------------------------------- home
function renderMoods() {
  const grid = $('#moodGrid');
  $$('.mood-card', grid).forEach((c) => c.remove());
  MOODS.forEach((m, i) => {
    const txt = MOOD_TEXT[state.ui][m];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mood-card';
    b.dataset.mood = m;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(state.mood === m));
    b.tabIndex = state.mood ? (state.mood === m ? 0 : -1) : i === 0 ? 0 : -1;
    b.innerHTML = `
      <span class="mood-art">${moodArt(m)}</span>
      <span class="mood-num" aria-hidden="true">${state.ui === 'ar' ? 'رقم' : 'No.'} 0${i + 1}</span>
      <span class="mood-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></span>
      <span class="mood-meta">
        <span class="mood-name">${txt.name}</span>
        <span class="mood-desc">${txt.desc}</span>
      </span>`;
    b.addEventListener('click', () => selectMood(m));
    b.addEventListener('dblclick', () => go('create'));
    grid.append(b);
  });
  grid.dataset.selected = state.mood || '';
}

function selectMood(m) {
  state.mood = m;
  store.set('mood', m, sessionStorage);
  $$('.mood-card').forEach((c) => {
    const on = c.dataset.mood === m;
    c.setAttribute('aria-checked', String(on));
    c.tabIndex = on ? 0 : -1;
  });
  $('#moodGrid').dataset.selected = m;
  document.body.dataset.mood = m;
  updateContinue();
}

$('#moodGrid').addEventListener('keydown', (e) => {
  const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
  if (!(e.key in keys)) return;
  e.preventDefault();
  const cards = $$('.mood-card');
  let i = cards.indexOf(document.activeElement);
  let d = keys[e.key];
  if (document.dir === 'rtl' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) d = -d;
  i = (i + d + cards.length) % cards.length;
  cards[i].focus();
  selectMood(cards[i].dataset.mood);
});

function updateContinue() {
  const btn = $('#continueBtn');
  btn.disabled = !state.mood;
  $('#continueNote').textContent = state.mood ? t('picked')(MOOD_TEXT[state.ui][state.mood].name) : t('pickFirst');
  $('#continueBar').classList.toggle('ready', !!state.mood);
}
$('#continueBtn').addEventListener('click', () => state.mood && go('create'));

// ----------------------------------------------------------------- create
function renderCreate() {
  if (!state.mood) return;
  $('#createArt').innerHTML = moodArt(state.mood);
  $('#createMoodName').textContent = MOOD_TEXT[state.ui][state.mood].name;
  const input = $('#promptInput');
  if (!input.value && state.prompt) input.value = state.prompt;
  updateCounter();

  $('#sparks').innerHTML = SPARKS[state.ui]
    .map((s) => `<button type="button" class="spark">+ ${esc(s)}</button>`)
    .join('');
  $$('.spark').forEach((b) =>
    b.addEventListener('click', () => {
      const word = b.textContent.slice(2);
      const sep = state.ui === 'ar' ? '، ' : ', ';
      input.value = input.value.trim() ? input.value.trim().replace(/[،,]$/, '') + sep + word : word;
      updateCounter();
      input.focus();
    }),
  );

  $('#storyLangSeg').innerHTML = Object.entries(STORY_LANGS)
    .map(([code, l]) => `<label class="seg-opt"><input type="radio" name="storyLang" value="${code}" ${code === state.storyLang ? 'checked' : ''}/><span lang="${code}">${l.native}</span></label>`)
    .join('');
  $$('#storyLangSeg input').forEach((r) =>
    r.addEventListener('change', () => {
      state.storyLang = r.value;
      store.set('storyLang', r.value);
    }),
  );
}

function updateCounter() {
  const v = $('#promptInput').value;
  $('#counter').textContent = `${v.length} / 600`;
  $('#formError').hidden = true;
}
$('#promptInput').addEventListener('input', updateCounter);
$('#promptInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) $('#createForm').requestSubmit();
});

$('#createForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const prompt = $('#promptInput').value.trim();
  if (prompt.length < 2) {
    const err = $('#formError');
    err.textContent = t('tooShort');
    err.hidden = false;
    $('#promptInput').focus();
    return;
  }
  state.prompt = prompt;
  store.set('prompt', prompt, sessionStorage);
  generate();
});

// -------------------------------------------------------------------- API
async function api(path, body, signal) {
  if (!navigator.onLine) throw new Error('offline');
  let res;
  try {
    res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new Error(navigator.onLine ? 'unavailable' : 'offline');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error && T.en.errors[data.error] ? data.error : 'unavailable');
  return data;
}

// --------------------------------------------------------------- loading
let lineTimer;
function startLoading(lines) {
  $('.loading').hidden = false;
  $('#errorCard').hidden = true;
  let i = 0;
  const el = $('#loadingLine');
  el.textContent = lines[0];
  clearInterval(lineTimer);
  lineTimer = setInterval(() => {
    i = (i + 1) % lines.length;
    el.classList.add('fade');
    setTimeout(() => { el.textContent = lines[i]; el.classList.remove('fade'); }, 350);
  }, 2800);
  show('loading');
}

function showError(code) {
  clearInterval(lineTimer);
  $('.loading').hidden = true;
  $('#errorCard').hidden = false;
  $('#errorTitle').textContent = t('errTitle');
  $('#errorText').textContent = t('errors')[code] || t('errors').unavailable;
  $('#retryBtn').focus();
}

$('#retryBtn').addEventListener('click', () => state.lastAction?.());

async function generate() {
  state.lastAction = generate;
  state.controller?.abort();
  const ctrl = (state.controller = new AbortController());
  startLoading(t('loadingLines'));
  try {
    const story = await api('/api/story', { mood: state.mood, prompt: state.prompt, language: state.storyLang }, ctrl.signal);
    if (ctrl.signal.aborted) return;
    state.story = story;
    state.translations = {};
    state.showing = null;
    store.set('story', story, sessionStorage);
    store.set('translations', {}, sessionStorage);
    clearInterval(lineTimer);
    state.controller = null;
    go('story');
  } catch (err) {
    if (err.name === 'AbortError') return;
    showError(err.message);
  }
}

// ------------------------------------------------------------------ story
function displayed() {
  const s = state.story;
  if (state.showing && state.translations[state.showing]) {
    return { ...state.translations[state.showing], language: state.showing };
  }
  return { title: s.title, paragraphs: s.paragraphs, language: s.language };
}

function renderStory() {
  const s = state.story;
  if (!s) return;
  const d = displayed();
  const L = STORY_LANGS[d.language];
  document.body.dataset.mood = s.mood;

  $('#storyBanner').innerHTML = moodArt(s.mood);
  $('#storyPlate').innerHTML = moodArt(s.mood);
  const idx = MOODS.indexOf(s.mood) + 1;
  $('#storyMood').textContent = `${state.ui === 'ar' ? 'رقم' : 'No.'} 0${idx} · ${MOOD_TEXT[state.ui][s.mood].name}`;

  const book = $('#book');
  book.lang = d.language;
  book.dir = L.dir;
  book.dataset.lang = d.language;
  $('#storyTitle').textContent = d.title || '—';
  $('#storyText').innerHTML = d.paragraphs.map((p, i) => `<p data-p="${i}"${i === 0 ? ' class="first"' : ''}>${esc(p)}</p>`).join('');

  // original / translation switcher
  const langs = Object.keys(state.translations);
  const sw = $('#versionSwitch');
  sw.hidden = !langs.length;
  sw.innerHTML = [null, ...langs]
    .map((code) => {
      const label = code ? STORY_LANGS[code].native : `${t('original')} · ${STORY_LANGS[s.language].native}`;
      return `<button type="button" role="tab" aria-selected="${state.showing === code}" data-code="${code || ''}">${esc(label)}</button>`;
    })
    .join('');
  $$('button', sw).forEach((b) => b.addEventListener('click', () => switchVersion(b.dataset.code || null)));

  // translate panel
  $('#originalLangName').textContent = langName(s.language);
  $('#translateSeg').innerHTML = Object.keys(STORY_LANGS)
    .filter((c) => c !== s.language)
    .map((c) => `<button type="button" class="chip${state.showing === c ? ' on' : ''}" data-code="${c}"><span lang="${c}">${STORY_LANGS[c].native}</span></button>`)
    .join('');
  $$('#translateSeg .chip').forEach((b) => b.addEventListener('click', () => translate(b.dataset.code)));

  loadNarration();
}

function switchVersion(code) {
  state.showing = code;
  renderStory();
}

$('#translateBtn').addEventListener('click', () => {
  const p = $('#translatePanel');
  p.hidden = !p.hidden;
  $('#translateBtn').setAttribute('aria-expanded', String(!p.hidden));
  if (!p.hidden) p.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
});

async function translate(to) {
  if (state.translations[to]) return switchVersion(to);
  const status = $('#translateStatus');
  const chips = $$('#translateSeg .chip');
  chips.forEach((c) => (c.disabled = true));
  status.className = 'panel-status busy';
  status.textContent = t('translating');
  const s = state.story;
  try {
    const out = await api('/api/translate', { title: s.title, paragraphs: s.paragraphs, from: s.language, to });
    state.translations[to] = { title: out.title, paragraphs: out.paragraphs };
    store.set('translations', state.translations, sessionStorage);
    state.showing = to;
    renderStory();
    const st = $('#translateStatus');
    st.className = 'panel-status ok';
    st.textContent = t('translated');
    $('#book').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  } catch (err) {
    status.className = 'panel-status err';
    status.innerHTML = `${esc(t('errors')[err.message] || t('errors').unavailable)} <button type="button" class="btn-link" id="trRetry">${esc(t('retry'))}</button>`;
    $('#trRetry').addEventListener('click', () => translate(to));
  } finally {
    $$('#translateSeg .chip').forEach((c) => (c.disabled = false));
  }
}

// ------------------------------------------------------------ narration
const narrator = new Narrator({
  onState(s) {
    const player = $('#player');
    player.dataset.state = s;
    $('#playBtn').setAttribute('aria-label', s === 'playing' ? 'Pause' : s === 'paused' ? 'Resume' : 'Play');
    $('#stopBtn').disabled = s === 'idle';
    $('#playerLabel').textContent = s === 'playing' ? t('playing') : s === 'paused' ? t('paused') : t('listen');
    if (s === 'idle') $$('#storyText p').forEach((p) => p.classList.remove('reading'));
  },
  onProgress(frac, p) {
    $('#progressBar').style.width = `${Math.round(frac * 100)}%`;
    $$('#storyText p').forEach((el) => el.classList.toggle('reading', Number(el.dataset.p) === p - 1));
  },
});

const voiceKey = (lang) => 'voice.' + lang;

function loadNarration() {
  const d = displayed();
  // Title is spoken first (index 0), then each paragraph.
  narrator.load([d.title, ...d.paragraphs], { lang: STORY_LANGS[d.language].bcp, rate: Number($('#rateSelect').value) });
  populateVoices();
}

function populateVoices() {
  const note = $('#voiceNote');
  if (!ttsSupported) {
    $('#player').classList.add('unsupported');
    $('#playBtn').disabled = true;
    $('#playerSettingsBtn').disabled = true;
    $('#playerLabel').textContent = t('noTts');
    return;
  }
  const d = displayed();
  const L = STORY_LANGS[d.language];
  const matches = voicesFor(d.language, L.bcp);
  const sel = $('#voiceSelect');
  const gSel = $('#genderSelect');

  const genders = new Set(matches.map(voiceGender).filter(Boolean));
  const canGender = genders.has('female') && genders.has('male');
  $('#genderWrap').hidden = !canGender;
  if (canGender && !gSel.options.length) {
    gSel.innerHTML = ['any', 'female', 'male'].map((g) => `<option value="${g}">${t(g)}</option>`).join('');
  } else if (canGender) {
    [...gSel.options].forEach((o) => (o.textContent = t(o.value)));
  }
  const g = canGender ? gSel.value : 'any';

  let list = matches.filter((v) => g === 'any' || voiceGender(v) === g);
  if (!matches.length) {
    list = allVoices();
    note.textContent = list.length ? t('noVoice')(langName(d.language)) : t('noVoices');
    note.className = 'player-note warn';
  } else {
    note.textContent = t('voiceHint');
    note.className = 'player-note';
  }

  const gLabel = (v) => {
    const vg = voiceGender(v);
    return vg ? ` · ${t(vg)}` : '';
  };
  sel.innerHTML = list.map((v, i) => `<option value="${i}">${esc(v.name.replace(/^(Microsoft|Google)\s+/, ''))} (${esc(v.lang)})${gLabel(v)}</option>`).join('');
  sel._voices = list;
  sel.closest('label').hidden = !list.length;

  const saved = store.get(voiceKey(d.language), null);
  const savedIdx = list.findIndex((v) => v.name === saved);
  sel.value = String(savedIdx >= 0 ? savedIdx : 0);
  narrator.set({ voice: list[Number(sel.value)] || null, lang: L.bcp });
}

watchVoices(() => current === 'story' && populateVoices());

$('#voiceSelect').addEventListener('change', (e) => {
  const v = e.target._voices?.[Number(e.target.value)];
  if (v) store.set(voiceKey(displayed().language), v.name);
  narrator.set({ voice: v || null });
});
$('#genderSelect').addEventListener('change', () => {
  store.set(voiceKey(displayed().language), null);
  populateVoices();
});
$('#rateSelect').addEventListener('change', (e) => narrator.set({ rate: Number(e.target.value) }));

$('#playBtn').addEventListener('click', () => {
  if (narrator.state === 'playing') narrator.pause();
  else if (narrator.state === 'paused') narrator.resume();
  else narrator.play();
});
$('#stopBtn').addEventListener('click', () => narrator.stop());
$('#playerSettingsBtn').addEventListener('click', () => {
  const p = $('#playerSettings');
  p.hidden = !p.hidden;
  $('#playerSettingsBtn').setAttribute('aria-expanded', String(!p.hidden));
});

// Stop narration when the page is hidden/closed.
window.addEventListener('pagehide', () => narrator.stop());

// ------------------------------------------------------------------- boot
applyUi();
route();
