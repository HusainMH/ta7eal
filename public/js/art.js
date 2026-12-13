// Original illustrations for the four moods, drawn as layered SVG with a
// painterly displacement filter and film grain. viewBox is 400 × 500.

let uid = 0;

function defs(id, extra = '') {
  return `<defs>
    <filter id="${id}p" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.028" numOctaves="3" seed="${(uid % 9) + 2}" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="${id}s" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="4" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="3"/>
    </filter>
    <filter id="${id}b"><feGaussianBlur stdDeviation="14"/></filter>
    <filter id="${id}b2"><feGaussianBlur stdDeviation="2.2"/></filter>
    <filter id="${id}g" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/>
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer><feFuncA type="table" tableValues="0 0.55"/></feComponentTransfer>
    </filter>
    <radialGradient id="${id}v" cx="50%" cy="45%" r="75%">
      <stop offset="55%" stop-color="#000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000" stop-opacity="0.55"/>
    </radialGradient>
    ${extra}
  </defs>`;
}

const finish = (id, vignette = 1) => `
  <rect width="400" height="500" fill="url(#${id}v)" opacity="${vignette}"/>
  <rect width="400" height="500" filter="url(#${id}g)" opacity="0.5" style="mix-blend-mode:overlay"/>`;

// ---------------------------------------------------------------- PEACEFUL
function peaceful(id) {
  return `${defs(id, `
    <linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e4e3cc"/><stop offset=".55" stop-color="#d3d9bd"/><stop offset="1" stop-color="#c3cba9"/>
    </linearGradient>`)}
  <rect width="400" height="500" fill="url(#${id}sky)"/>
  <circle cx="282" cy="150" r="86" fill="#f8f2da" filter="url(#${id}b)" opacity=".95"/>
  <circle cx="282" cy="150" r="27" fill="#fbf7e8" opacity=".9"/>
  <g filter="url(#${id}b)" fill="#f4f1e2" opacity=".7">
    <ellipse cx="90" cy="120" rx="80" ry="14"/><ellipse cx="190" cy="92" rx="60" ry="9"/><ellipse cx="330" cy="215" rx="70" ry="10"/>
  </g>
  <g fill="none" stroke="#56664a" stroke-width="1.4" stroke-linecap="round" opacity=".7">
    <path d="M118 170 q5 -5 10 0 q5 -5 10 0"/><path d="M150 186 q4 -4 8 0 q4 -4 8 0"/>
  </g>
  <g filter="url(#${id}p)">
    <path d="M-20 262 C60 236 120 252 185 240 S300 214 420 236 V520 H-20Z" fill="#b6c19c" opacity=".85"/>
    <path d="M-20 298 C70 268 160 292 240 276 S350 252 420 270 V520 H-20Z" fill="#98aa82"/>
    <g fill="#5f7350">
      <path d="M326 268 l2 -34 l3 0 l1 34z" fill="#4a5a3e"/>
      <ellipse cx="329" cy="226" rx="20" ry="17"/><ellipse cx="316" cy="236" rx="13" ry="10"/><ellipse cx="342" cy="238" rx="14" ry="10"/>
    </g>
    <path d="M-20 346 C80 318 190 334 270 356 S380 398 420 404 V520 H-20Z" fill="#7b9064"/>
    <path d="M-20 430 C110 400 230 424 420 460 V520 H-20Z" fill="#566c46"/>
  </g>
  <g stroke="#4c5f3d" stroke-width="1.2" stroke-linecap="round" opacity=".55" filter="url(#${id}s)">
    <path d="M40 470 l-4 -22M48 472 l2 -26M60 468 l-6 -18M300 486 l3 -24M310 488 l-3 -20M318 484 l5 -18"/>
  </g>
  <!-- solitary figure, seated, looking toward the light -->
  <g fill="#2f3a2a" stroke="#2f3a2a" stroke-linecap="round" stroke-linejoin="round" filter="url(#${id}s)">
    <circle cx="151" cy="303" r="5.6" stroke="none"/>
    <path d="M146 309 Q141 321 143 331 L158 331 Q158 319 155 310 Z" stroke="none"/>
    <path d="M145 330 L162 319 L167 331" fill="none" stroke-width="5"/>
    <path d="M155 313 L163 321" fill="none" stroke-width="3"/>
  </g>
  ${finish(id, 0.5)}`;
}

// -------------------------------------------------------------- MYSTERIOUS
function mysterious(id) {
  const profile =
    'M60 520 C70 440 118 414 160 402 C171 382 169 362 160 347 C128 322 118 272 133 230 C150 180 202 158 242 170 C272 180 287 205 287 236 C288 252 294 260 303 274 L314 294 C312 300 304 302 298 304 C300 310 302 314 300 320 C304 324 302 330 296 332 C298 342 294 352 282 358 C270 362 257 362 252 368 C252 382 257 394 270 402 C312 414 352 432 362 520 Z';
  const hair =
    'M128 262 C108 222 118 170 168 150 C214 132 270 146 292 196 C298 212 294 226 288 236 C276 206 252 192 226 196 C198 202 176 226 166 262 C160 290 160 312 168 340 C146 320 134 292 128 262 Z';
  return `${defs(id, `
    <radialGradient id="${id}bg" cx="60%" cy="38%" r="80%">
      <stop offset="0" stop-color="#8e1622"/><stop offset=".45" stop-color="#4a0912"/><stop offset="1" stop-color="#170306"/>
    </radialGradient>
    <radialGradient id="${id}moon" cx="40%" cy="40%" r="60%">
      <stop offset="0" stop-color="#e2475a"/><stop offset="1" stop-color="#8f1020"/>
    </radialGradient>
    <clipPath id="${id}win"><rect x="170" y="40" width="230" height="330"/></clipPath>`)}
  <rect width="400" height="500" fill="url(#${id}bg)"/>
  <g clip-path="url(#${id}win)" filter="url(#${id}b2)" opacity=".22">
    <g transform="rotate(-14 280 200)" fill="#ff8c8c">
      ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="120" y="${30 + i * 40}" width="360" height="17"/>`).join('')}
    </g>
  </g>
  <circle cx="250" cy="226" r="112" fill="url(#${id}moon)" opacity=".85" filter="url(#${id}s)"/>
  <circle cx="250" cy="226" r="150" fill="#d63045" opacity=".12" filter="url(#${id}b)"/>
  <path d="M86 500 C96 440 76 410 98 378 C116 352 92 330 108 300" fill="none" stroke="#f0a7a7" stroke-width="1.4" opacity=".22" filter="url(#${id}b2)"/>
  <!-- rim light, then silhouette shifted left so the light catches the face -->
  <g fill="none" stroke="#ff6a6f" stroke-width="5" opacity=".75" filter="url(#${id}b2)"><path d="${profile}"/><path d="${hair}"/></g>
  <g transform="translate(-4 1)" fill="#120305" filter="url(#${id}s)"><path d="${profile}"/><path d="${hair}"/>
    <circle cx="118" cy="214" r="34"/></g>
  <path d="M232 160 C262 166 282 186 288 214" fill="none" stroke="#ff8f93" stroke-width="1.2" opacity=".5"/>
  <circle cx="268" cy="250" r="1.8" fill="#ff8f93" opacity=".9"/>
  <g fill="#ffd3d3" opacity=".7">
    <circle cx="340" cy="80" r="1.3"/><circle cx="60" cy="110" r="1"/><circle cx="372" cy="300" r="1.1"/>
  </g>
  ${finish(id, 0.9)}`;
}

// --------------------------------------------------------------- FICTIONAL
function fictional(id) {
  const stars = [
    [234, 252], [252, 270], [262, 246], [240, 300], [268, 312], [248, 330], [230, 282],
  ].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1 : 1.6}" fill="#f4e6c6"/>`).join('');
  return `${defs(id, `
    <linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#284f57"/><stop offset=".42" stop-color="#8d8f82"/><stop offset=".62" stop-color="#d7ad87"/><stop offset=".68" stop-color="#ecd2ae"/>
    </linearGradient>
    <linearGradient id="${id}ground" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#c38f66"/><stop offset="1" stop-color="#7c4c33"/>
    </linearGradient>
    <linearGradient id="${id}night" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#101a36"/><stop offset="1" stop-color="#23365e"/>
    </linearGradient>`)}
  <rect width="400" height="500" fill="url(#${id}sky)"/>
  <g filter="url(#${id}s)">
    <circle cx="118" cy="138" r="66" fill="#efdcc0" opacity=".92"/>
    <path d="M70 124 a60 60 0 0 0 30 70" fill="none" stroke="#d6b994" stroke-width="7" opacity=".6"/>
    <ellipse cx="118" cy="142" rx="104" ry="17" fill="none" stroke="#f3e4cb" stroke-width="2" opacity=".75" transform="rotate(-16 118 142)"/>
  </g>
  <circle cx="318" cy="82" r="9" fill="#f3e4cb" opacity=".85"/>
  <g filter="url(#${id}b)" fill="#f3dcc0" opacity=".55">
    <ellipse cx="300" cy="250" rx="110" ry="10"/><ellipse cx="80" cy="282" rx="90" ry="8"/>
  </g>
  <!-- a fish drifting through the sky -->
  <g transform="translate(300 178) rotate(-8)" fill="#2c5359" opacity=".9" filter="url(#${id}s)">
    <path d="M-26 0 C-14 -12 12 -12 22 0 C12 12 -14 12 -26 0 Z"/><path d="M20 0 L34 -10 L31 0 L34 10 Z"/>
    <circle cx="-16" cy="-2" r="1.6" fill="#ecd2ae"/>
  </g>
  <!-- floating stairs -->
  <g filter="url(#${id}s)">
    ${[[62, 316], [90, 290], [118, 264], [146, 238]].map(([x, y]) => `
      <path d="M${x} ${y} h30 l8 -6 h-30z" fill="#f2e0c2"/>
      <rect x="${x}" y="${y}" width="30" height="12" fill="#d6b58e"/>
      <path d="M${x + 30} ${y} l8 -6 v12 l-8 6z" fill="#9c6c4a"/>
      <ellipse cx="${x + 18}" cy="${y + 26}" rx="16" ry="2.5" fill="#6b4129" opacity=".25"/>`).join('')}
  </g>
  <path d="M-20 334 C100 326 300 328 420 336 V520 H-20Z" fill="url(#${id}ground)" filter="url(#${id}p)"/>
  <path d="M286 372 L420 420 L420 440 L276 376Z" fill="#5e3826" opacity=".55" filter="url(#${id}b2)"/>
  <!-- a door standing alone, opening onto night -->
  <g filter="url(#${id}s)">
    <rect x="222" y="232" width="62" height="142" fill="url(#${id}night)"/>
    ${stars}
    <circle cx="266" cy="262" r="6" fill="#f4e6c6" opacity=".9"/><circle cx="269" cy="260" r="5.5" fill="#15213f"/>
    <path d="M216 226 H290 V376 H284 V232 H222 V376 H216Z" fill="#4a2f21"/>
    <path d="M284 232 L318 244 L318 382 L284 374Z" fill="#7d5034"/>
    <circle cx="311" cy="314" r="2.4" fill="#e8c77f"/>
  </g>
  <g stroke="#6b4129" stroke-width="1" opacity=".35">
    <path d="M0 400 H400M0 440 H400M0 480 H400M200 336 L120 500M200 336 L280 500M200 336 L40 500M200 336 L360 500"/>
  </g>
  ${finish(id, 0.55)}`;
}

// --------------------------------------------------------------- ENERGETIC
function energetic(id) {
  const fig = `
    <circle cx="236" cy="186" r="17" stroke="none"/>
    <path d="M226 210 L200 282" stroke-width="27"/>
    <path d="M222 222 L252 246 L272 220" stroke-width="13"/>
    <path d="M216 222 L188 240 L168 272" stroke-width="13"/>
    <path d="M200 286 L244 312 L236 372 L254 374" stroke-width="17"/>
    <path d="M196 286 L168 326 L118 334" stroke-width="17"/>`;
  return `${defs(id, `
    <linearGradient id="${id}bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2a4cf0"/><stop offset=".55" stop-color="#1a32b8"/><stop offset="1" stop-color="#0b1666"/>
    </linearGradient>`)}
  <rect width="400" height="500" fill="url(#${id}bg)"/>
  <circle cx="292" cy="148" r="84" fill="#e9edfb" filter="url(#${id}s)"/>
  <g transform="rotate(-24 200 250)" filter="url(#${id}p)">
    <rect x="-120" y="226" width="640" height="34" fill="#5d7dff" opacity=".55"/>
    <rect x="-120" y="300" width="640" height="12" fill="#a9bbff" opacity=".5"/>
    <rect x="-120" y="352" width="640" height="70" fill="#0d1a78" opacity=".7"/>
    <rect x="-120" y="120" width="640" height="6" fill="#ffffff" opacity=".35"/>
  </g>
  <g stroke="#ffffff" stroke-linecap="round" opacity=".7" filter="url(#${id}s)">
    <path d="M40 206 H150" stroke-width="3"/><path d="M20 250 H130" stroke-width="2"/><path d="M60 296 H140" stroke-width="3"/>
    <path d="M10 340 H90" stroke-width="2"/>
  </g>
  <path d="M-20 420 L420 356 V520 H-20Z" fill="#08104d" filter="url(#${id}p)"/>
  <!-- runner: highlight edge then body -->
  <g fill="#f4f6ff" stroke="#f4f6ff" stroke-linecap="round" stroke-linejoin="round" opacity=".55" transform="translate(4 -3)" filter="url(#${id}s)">${fig}</g>
  <g fill="#070d3a" stroke="#070d3a" stroke-linecap="round" stroke-linejoin="round" filter="url(#${id}s)">${fig}</g>
  <path d="M96 392 C140 384 180 380 230 384" stroke="#f4f6ff" stroke-width="1.5" fill="none" opacity=".4"/>
  ${finish(id, 0.6)}`;
}

const PAINTERS = { peaceful, mysterious, fictional, energetic };

/** Return an inline SVG string for a mood. */
export function moodArt(mood, { className = '', slice = true } = {}) {
  const id = `a${mood[0]}${++uid}`;
  return `<svg class="${className}" viewBox="0 0 400 500" preserveAspectRatio="${slice ? 'xMidYMid slice' : 'xMidYMid meet'}" role="img" aria-hidden="true" focusable="false">${PAINTERS[mood](id)}</svg>`;
}
