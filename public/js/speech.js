// Free, client-side narration using the browser's Web Speech API.
// No external audio service and no API key. Voices differ by device.

const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
export const ttsSupported = !!(synth && 'SpeechSynthesisUtterance' in window);

const FEMALE = new Set(('samantha karen moira tessa victoria zira susan hazel fiona veena allison ava serena kate emma ' +
  'amelie audrey aurelie julie marie celine hortense denise monica paulina helena laura lucia elvira sabina conchita ' +
  'penelope salli joanna kendra kimberly ivy laila hoda mariam zariyah salma amany fatima sana hala noura jenny aria ' +
  'michelle libby sonia nathalie sylvie dalia elena ximena catherine nicky flo sandy shelley grandma female woman ' +
  'marisol esperanza dalia sofia isabela isabella mia chloe lea léa vivienne brigitte eloise alba elsa').split(' '));
const MALE = new Set(('daniel alex fred tom thomas oliver george james rishi aaron arthur david mark guy ryan eric ' +
  'christopher nicolas henri paul claude jorge diego juan carlos pablo alvaro álvaro enrique raul raúl maged tarik naayf ' +
  'hamed shakir bassel omar hamdan rocko reed eddy grandpa male brian matthew joey justin remy rémy gordon lee jacques ' +
  'antoine gerard gérard alonso dario darío tristan hassan moaz zayd').split(' '));

export function voiceGender(v) {
  const words = v.name.toLowerCase().split(/[^a-zà-ÿ]+/);
  if (words.some((w) => FEMALE.has(w))) return 'female';
  if (words.some((w) => MALE.has(w))) return 'male';
  return null;
}

let cachedVoices = [];
/** Load voices, handling the async `voiceschanged` event. Calls cb on every change. */
export function watchVoices(cb) {
  if (!ttsSupported) return () => {};
  const update = () => {
    cachedVoices = synth.getVoices();
    cb(cachedVoices);
  };
  update();
  synth.addEventListener?.('voiceschanged', update);
  // Some Safari versions never fire voiceschanged: poll briefly.
  let tries = 0;
  const poll = setInterval(() => {
    if (cachedVoices.length || ++tries > 20) return clearInterval(poll);
    update();
  }, 250);
  return () => {
    clearInterval(poll);
    synth.removeEventListener?.('voiceschanged', update);
  };
}

const norm = (l) => (l || '').replace('_', '-').toLowerCase();

/** Voices matching a language ("ar", "en"...), best first. */
export function voicesFor(lang, bcp) {
  const prefix = lang.toLowerCase();
  const score = (v) =>
    (norm(v.lang) === bcp.toLowerCase() ? 4 : 0) +
    (/natural|neural|premium|enhanced|online/i.test(v.name) ? 3 : 0) +
    (/google/i.test(v.name) ? 2 : 0) +
    (v.default ? 1 : 0);
  return cachedVoices
    .filter((v) => norm(v.lang).split('-')[0] === prefix)
    .sort((a, b) => score(b) - score(a));
}

export function allVoices() {
  return [...cachedVoices].sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
}

// Split paragraphs into short chunks: avoids Chrome cutting off long
// utterances and lets pause/resume continue from the current sentence.
function chunk(paragraphs) {
  const out = [];
  paragraphs.forEach((para, p) => {
    const sentences = para.match(/[^.!?؟…]+[.!?؟…]+["»”')]*\s*|[^.!?؟…]+$/g) || [para];
    let buf = '';
    const push = () => {
      if (buf.trim()) out.push({ text: buf.trim(), p });
      buf = '';
    };
    for (let s of sentences) {
      while (s.length > 240) {
        const cut = Math.max(s.lastIndexOf('،', 220), s.lastIndexOf(',', 220), s.lastIndexOf(' ', 220));
        const at = cut > 60 ? cut + 1 : 220;
        buf += s.slice(0, at);
        push();
        s = s.slice(at);
      }
      if ((buf + s).length > 220) push();
      buf += s;
    }
    push();
  });
  return out;
}

export class Narrator {
  constructor({ onState = () => {}, onProgress = () => {} } = {}) {
    this.onState = onState;
    this.onProgress = onProgress;
    this.chunks = [];
    this.index = 0;
    this.state = 'idle'; // idle | playing | paused
    this.gen = 0;
    this.opts = { lang: 'ar-SA', voice: null, rate: 1 };
  }

  load(paragraphs, opts = {}) {
    this.stop();
    this.chunks = chunk(paragraphs);
    this.index = 0;
    Object.assign(this.opts, opts);
    this.onProgress(0, -1);
  }

  set(opts) {
    Object.assign(this.opts, opts);
    if (this.state === 'playing') this._speakFrom(this.index); // apply immediately
  }

  play() {
    if (!ttsSupported || !this.chunks.length) return;
    if (this.index >= this.chunks.length) this.index = 0;
    this._speakFrom(this.index);
  }

  // Pause is implemented as cancel + remember position: native pause()
  // is unreliable on Android Chrome and some desktop builds.
  pause() {
    if (this.state !== 'playing') return;
    this.gen++;
    synth.cancel();
    this._setState('paused');
  }

  resume() {
    if (this.state === 'paused') this._speakFrom(this.index);
  }

  stop() {
    this.gen++;
    if (ttsSupported) synth.cancel();
    this.index = 0;
    this._setState('idle');
    this.onProgress(0, -1);
  }

  _setState(s) {
    this.state = s;
    this.onState(s);
  }

  _speakFrom(i) {
    const gen = ++this.gen;
    synth.cancel();
    this.index = i;
    this._setState('playing');
    // Chrome sometimes drops an utterance queued right after cancel().
    setTimeout(() => gen === this.gen && this._speakOne(gen), 60);
  }

  _speakOne(gen) {
    if (gen !== this.gen) return;
    const c = this.chunks[this.index];
    if (!c) {
      this.index = 0;
      this._setState('idle');
      this.onProgress(1, -1);
      return;
    }
    const u = new SpeechSynthesisUtterance(c.text);
    u.lang = this.opts.voice?.lang || this.opts.lang;
    if (this.opts.voice) u.voice = this.opts.voice;
    u.rate = this.opts.rate;
    u.pitch = 1;
    u.onstart = () => gen === this.gen && this.onProgress(this.index / this.chunks.length, c.p);
    u.onend = () => {
      if (gen !== this.gen) return;
      this.index++;
      this.onProgress(this.index / this.chunks.length, c.p);
      this._speakOne(gen);
    };
    u.onerror = (e) => {
      if (gen !== this.gen || e.error === 'interrupted' || e.error === 'canceled') return;
      console.warn('speech error', e.error);
      this.index++;
      this._speakOne(gen);
    };
    synth.speak(u);
    if (synth.paused) synth.resume(); // Safari can get stuck paused
  }
}
