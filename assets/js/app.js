/* =====================================================================
   AVDH512 — ONE PIXEL. MANY WORLDS.
   No dependencies. Handles: trailer modal, hero CRT channels, scroll
   tracking, the sticky pixel stage (320x420 canvas, 12fps), reveals.
   ===================================================================== */
(() => {
  'use strict';
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reduceMotion.matches;

  /* ------------------------------------------------------------ trailer modal */
  const dialog = $('#trailer-modal');
  const video = $('#trailer-video');
  const openers = $$('[data-open-trailer]');

  function openTrailer() {
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    document.documentElement.classList.add('modal-open');
    if (video) {
      try {
        video.currentTime = 0;
        const p = video.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (e) { /* no-op: user still has controls */ }
    }
  }
  function closeTrailer() {
    if (!dialog) return;
    if (video && !video.paused) video.pause();
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
    document.documentElement.classList.remove('modal-open');
  }
  openers.forEach((btn) => btn.addEventListener('click', openTrailer));
  if (dialog) {
    $$('[data-close-trailer]', dialog).forEach((btn) => btn.addEventListener('click', closeTrailer));
    dialog.addEventListener('click', (e) => { if (e.target === dialog) closeTrailer(); });
    dialog.addEventListener('close', () => {
      if (video && !video.paused) video.pause();
      document.documentElement.classList.remove('modal-open');
    });
  }
  if (video) {
    video.addEventListener('error', showVideoFallback);
    const src = video.querySelector('source');
    if (src) src.addEventListener('error', showVideoFallback);
  }
  function showVideoFallback() {
    if (!video || video.dataset.fallbackShown) return;
    video.dataset.fallbackShown = '1';
    const note = document.createElement('p');
    note.className = 'note-box';
    note.textContent = 'The embedded trailer could not load here. You can still download the MP4 from the link below.';
    video.insertAdjacentElement('afterend', note);
  }

  /* ------------------------------------------------------------ reveal on scroll */
  const revealEls = $$('[data-reveal]');
  if ('IntersectionObserver' in window && !reduced) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('in'));
  }

  /* ------------------------------------------------------------ hero CRT channels */
  const slides = $$('.hero-slide');
  const channels = $$('.channel');
  const crt = $('.crt');
  let slideIndex = 0, slideTimer = null;
  const SLIDE_MS = 5000;

  function setSlide(i) {
    if (!slides.length) return;
    slideIndex = ((i % slides.length) + slides.length) % slides.length;
    slides.forEach((slide, k) => {
      const on = k === slideIndex;
      slide.classList.toggle('is-active', on);
      slide.setAttribute('aria-hidden', on ? 'false' : 'true');
      if (on) {
        const img = slide.querySelector('img');
        if (img && !reduced) { img.style.animation = 'none'; void img.offsetWidth; img.style.animation = ''; }
      }
    });
    channels.forEach((c, k) => {
      const on = k === slideIndex;
      c.classList.toggle('is-active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function stopSlides() { if (slideTimer) { window.clearTimeout(slideTimer); slideTimer = null; } }
  function queueSlide() {
    stopSlides();
    if (reduced || document.hidden) return;
    slideTimer = window.setTimeout(() => { setSlide(slideIndex + 1); queueSlide(); }, SLIDE_MS);
  }
  channels.forEach((ch, k) => ch.addEventListener('click', () => { setSlide(k); queueSlide(); }));
  if (crt) {
    crt.addEventListener('mouseenter', stopSlides);
    crt.addEventListener('mouseleave', queueSlide);
    crt.addEventListener('focusin', stopSlides);
    crt.addEventListener('focusout', queueSlide);
  }
  document.addEventListener('visibilitychange', queueSlide);
  if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', (e) => { reduced = e.matches; queueSlide(); resetRevealsForMotion(); });
  setSlide(0);
  queueSlide();

  function resetRevealsForMotion() {
    if (reduced) revealEls.forEach((el) => el.classList.add('in'));
  }

  /* =====================================================================
     PIXEL STAGE — canvas 300x420, drawn at 150x210 logical pixels (2x).
     The hero is anchored at (75,146) in every world; the world changes.
     ===================================================================== */
  const canvas = $('#world-canvas');
  const stage = $('#pixel-stage');
  const badge = $('#stage-badge');
  const captionEl = $('#stage-caption');
  const dots = $$('#stage-dots i');
  const nextBtn = $('#stage-next');
  const chapters = $$('.chapter');

  const C = {
    ink: '#0b1020', night: '#111a33', navy: '#17284a', navy2: '#243d6b', slate: '#3d4a6b', gray: '#8d93aa',
    cream: '#f4ead4', white: '#fffaf0', yellow: '#f7e04b', gold: '#e7b83e', orange: '#f29a3f', ember: '#ffb347',
    red: '#c8372d', redD: '#8f2720', peri: '#8fa6ff', periD: '#566fd8', sky: '#bfe0ff', teal: '#79d0c0', green: '#2f7a4f',
    greenD: '#193b2c', greenD2: '#10261f', wood: '#8b5e34', brown: '#6b4a2f', pink: '#ff6f9f', pinkD: '#c9406f',
    purple: '#7d5bd6', amber: '#f3dfb8', paper: '#f2e8d6', sumi: '#211a13',
  };

  const HERO_A = [
    '...IIIIIII...', '..IYYYYYYYI..', '.IYWWYYYYYYI.', '.IYWYYYYYYYI.', 'IYYYYYYYYYYYI',
    'IYYKKYYYKKYYI', 'IYYKKYYYKKYYI', 'IYYYYYYYYYYYI', 'IYYYYRRRYYYYI', '.IYYYYYYYYYI.', '..IIIIIIIII..',
  ];
  const HERO_BLINK = [
    '...IIIIIII...', '..IYYYYYYYI..', '.IYWWYYYYYYI.', '.IYWYYYYYYYI.', 'IYYYYYYYYYYYI',
    'IYYYYYYYYYYYI', 'IYYYYYYYYYYYI', 'IYYYYYYYYYYYI', 'IYYYYRRRYYYYI', '.IYYYYYYYYYI.', '..IIIIIIIII..',
  ];
  const HERO_HAPPY = [
    '...IIIIIII...', '..IYYYYYYYI..', '.IYWWYYYYYYI.', '.IYWYYYYYYYI.', 'IYYYYYYYYYYYI',
    'IYYKYYYYYKYYI', 'IYYYKYYYKYYYI', 'IYYYYYYYYYYYI', 'IYYYRRRRRYYYI', '.IYYYYYYYYYI.', '..IIIIIIIII..',
  ];
  const HERO_MAP = { I: C.ink, Y: C.yellow, W: C.white, R: C.red };

  const r = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const p = (g, x, y, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
  function tri(g, pts, c) {
    g.fillStyle = c; g.beginPath(); g.moveTo(Math.round(pts[0][0]), Math.round(pts[0][1]));
    for (let i = 1; i < pts.length; i++) g.lineTo(Math.round(pts[i][0]), Math.round(pts[i][1]));
    g.closePath(); g.fill();
  }
  function pline(g, x0, y0, x1, y1, c, th = 1) {
    g.fillStyle = c; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); const o = (th - 1) / 2;
    for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + (x1 - x0) * i / n - o), Math.round(y0 + (y1 - y0) * i / n - o), th, th);
  }
  function disk(g, cx, cy, rad, c) {
    g.fillStyle = c; for (let y = -rad; y <= rad; y++) { const w = Math.floor(Math.sqrt(rad * rad - y * y)); g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1); }
  }
  function ring(g, cx, cy, rx, ry, c, th = 1) {
    g.fillStyle = c; const steps = Math.ceil(rx * 6) + 8;
    for (let i = 0; i < steps; i++) { const a = i / steps * Math.PI * 2; g.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), th, th); }
  }
  function glow(g, cx, cy, r0, r1, c, step, div = 3) {
    g.fillStyle = c;
    for (let y = Math.floor(cy - r1); y <= cy + r1; y++) for (let x = Math.floor(cx - r1); x <= cx + r1; x++) {
      const d = Math.hypot(x - cx, y - cy); if (d < r0 || d > r1) continue;
      if (((x * 7 + y * 13 + step) % div) === 0) g.fillRect(x, y, 1, 1);
    }
  }
  function starField(g, step, n, y0, y1, cols) {
    for (let i = 0; i < n; i++) {
      const x = 4 + ((i * 37 + 11) % 142), y = y0 + ((i * 23 + 5) % Math.max(1, y1 - y0));
      if ((step + i * 3) % 17 === 0) { p(g, x, y, cols[1]); p(g, x - 1, y, cols[0]); p(g, x + 1, y, cols[0]); p(g, x, y - 1, cols[0]); p(g, x, y + 1, cols[0]); }
      else if (i % 3 !== 0) p(g, x, y, cols[0]);
    }
  }
  function hero(g, step, shadow) {
    const blink = ((step + 37) % 43) < 2;
    const rows = blink ? HERO_BLINK : (((step >> 3) % 7 === 3) ? HERO_HAPPY : HERO_A);
    const cx = 75, cy = 146, ox = cx - 13, oy = cy - 11, sc = 2;
    const draw = (dx, dy, map) => {
      for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) {
        const ch = rows[j][i]; if (ch === '.') continue; g.fillStyle = map[ch]; g.fillRect(ox + dx + i * sc, oy + dy + j * sc, sc, sc);
      }
    };
    if (shadow) draw(1, 1, { I: C.ink, Y: C.ink, W: C.ink, R: C.ink });
    draw(0, 0, HERO_MAP);
  }
  function pine(g, x, base, h, w, sway) {
    r(g, x - 1, base - Math.round(h * 0.2), 2, Math.round(h * 0.2) + 1, '#4a3528');
    for (let t = 0; t < 3; t++) {
      const top = base - h + Math.round(t * h * 0.24), bot = top + Math.round(h * 0.42), hw = w * (0.45 + 0.3 * t), tip = t === 0 ? sway : 0;
      tri(g, [[x + 0.5 + tip, top], [x + 0.5 + hw, bot], [x + 0.5 - hw, bot]], '#0c211c');
      pline(g, x + hw - 1, bot - 1, x + tip, top + 2, '#214b3c');
    }
  }
  function hut(g, x, y, w, h, step) {
    r(g, x, y + 6, w, h, '#3b2e2a'); r(g, x, y + 6, w, 1, '#5a4436');
    tri(g, [[x - 2, y + 7], [x + w / 2, y], [x + w + 2, y + 7]], '#241a1c');
    r(g, x + 3, y + 6 + h - 5, 4, 5, '#1a1316');
    const lit = (Math.floor(step / 12) + x) % 7 !== 0;
    for (const wx of [x + w - 12, x + w - 6]) if (wx + 3 < x + w) { r(g, wx, y + 10, 3, 3, lit ? C.yellow : '#5a4a2a'); r(g, wx + 1, y + 10, 1, 3, '#3a2a1c'); }
  }
  function flySprite(g, x, y, k, step) {
    const f = Math.floor(step / 2 + k) % 2, xx = Math.round(x), yy = Math.round(y), wingY = f ? yy - 7 : yy - 6;
    // outlined wings so they read on periwinkle, teal and cream
    r(g, xx - 7, wingY - 1, 6, 4, C.ink); r(g, xx + 2, wingY - 1, 6, 4, C.ink);
    r(g, xx - 6, wingY, 4, 2, C.white); r(g, xx + 3, wingY, 4, 2, C.white);
    p(g, xx - 5, wingY, C.sky); p(g, xx + 4, wingY, C.sky);
    r(g, xx - 1, yy - 3, 3, 6, '#3a2a1c'); r(g, xx - 1, yy - 4, 3, 2, C.ink); p(g, xx - 4, yy + 4, C.cream); p(g, xx + 3, yy + 3, C.cream);
  }
  function butterfly(g, x, y, k, step) {
    const f = Math.floor(step / 2 + k) % 2, xx = Math.round(x), yy = Math.round(y), c1 = k % 2 ? C.orange : C.pink, c2 = k % 2 ? C.yellow : C.teal, open = f ? 4 : 2;
    r(g, xx - 1, yy - 2, 2, 5, C.ink);
    r(g, xx - 1 - open, yy - 3, open, 3, c1); r(g, xx + 1, yy - 3, open, 3, c1);
    r(g, xx - 1 - open, yy, open, 2, c2); r(g, xx + 1, yy, open, 2, c2);
    p(g, xx - 2 - open, yy - 2, C.white); p(g, xx + 2 + open, yy - 2, C.white);
  }

  /* ---------------- world 1: One Neuron */
  function drawNeuron(g, t, step) {
    r(g, 0, 0, 150, 210, C.ink);
    r(g, 0, 16, 150, 66, '#0d1b2c'); r(g, 0, 38, 150, 44, '#10252a'); r(g, 0, 62, 150, 70, '#122f2c');
    starField(g, step, 24, 18, 86, ['#4b5e87', C.cream]);
    tri(g, [[0, 120], [26, 106], [52, 116], [82, 102], [116, 115], [150, 105], [150, 134], [0, 134]], '#0f2525');
    r(g, 0, 120, 150, 14, '#1b4333'); r(g, 0, 134, 150, 76, '#153327'); r(g, 0, 166, 150, 44, '#10261f'); r(g, 0, 120, 150, 1, '#2f6e4d');
    for (let i = 0; i < 16; i++) { const gx = (i * 31 + 9) % 144, gy = 124 + ((i * 17) % 66); p(g, gx, gy, i % 2 ? '#2f6e4d' : '#234f3a'); if (i % 4 === 0) r(g, gx, gy - 2, 1, 3, '#3f8560'); }
    pine(g, 8, 162, 42, 10, (step >> 2) % 2); pine(g, 19, 150, 26, 7, 0); pine(g, 140, 160, 38, 10, (step >> 3) % 2); pine(g, 130, 152, 22, 7, 0);
    hut(g, 22, 128, 24, 17, step); hut(g, 104, 124, 27, 18, step);
    // neuron orb above the hero
    glow(g, 75, 78, 16, 40, C.ember, step >> 1, 4);
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3 + 0.3, sx = 75 + Math.cos(a) * 15, sy = 78 + Math.sin(a) * 15;
      pline(g, 75 + Math.cos(a) * 15, 78 + Math.sin(a) * 15, 75 + Math.cos(a) * 24, 78 + Math.sin(a) * 24, '#6b5a3e');
      r(g, sx - 1, sy - 1, 3, 3, (step + k * 2) % 8 < 5 ? C.ember : C.gold);
      p(g, 75 + Math.cos(a) * 24, 78 + Math.sin(a) * 24, C.gold);
    }
    disk(g, 75, 78, 13, C.ink); disk(g, 75, 78, 11, '#243b3a'); ring(g, 75, 78, 11, 11, '#49605a');
    disk(g, 75, 78, 6, C.ink); disk(g, 75, 78, 3, (step % 6 < 3) ? C.ember : C.yellow);
    // 8 inputs on the left edge, output gauge on the right
    for (let k = 0; k < 8; k++) {
      const iy = 42 + k * 8, lit = (step + k * 3) % 9 < 4;
      r(g, 6, iy, 5, 5, lit ? C.ember : C.slate); if (lit) r(g, 7, iy + 1, 2, 2, C.yellow);
      const px = 11 + ((step + k * 2) % 12); const py = iy + 2 + Math.round((78 - (iy + 2)) * ((px - 11) / 52));
      pline(g, 11, iy + 2, 62, 78, lit ? '#7a5a36' : '#2c3f55');
      if ((step + k * 3) % 9 < 6) p(g, px, py, lit ? C.yellow : C.gray);
    }
    pline(g, 88, 78, 110, 78, C.ember); for (let k = 0; k < 4; k++) if ((step + k) % 4 < 2) p(g, 92 + k * 5, 78, C.yellow);
    r(g, 110, 54, 20, 46, C.ink); r(g, 111, 55, 18, 44, C.ember); r(g, 112, 56, 16, 42, C.ink);
    const lvl = 5 + Math.round(3 * (0.5 + 0.5 * Math.sin(Math.floor(step / 2) * 0.6)));
    for (let k = 0; k < 8; k++) r(g, 115, 94 - k * 5, 10, 3, k < lvl ? (k > 4 ? C.yellow : C.ember) : '#2a3448');
    // campfire + villagers + sparks
    glow(g, 75, 177, 10, 38, C.ember, (step >> 1) % 3, 5);
    const f = Math.floor(step / 2) % 3;
    r(g, 63, 177, 24, 4, C.wood); r(g, 67, 180, 16, 2, C.brown);
    r(g, 69, 172 - f, 12, 6, C.orange); r(g, 72, 165 + f, 7, 9 - f, C.ember); r(g, 74, 161 - f, 3, 8, C.yellow); p(g, 73, 176, C.yellow); p(g, 79, 174, C.red);
    for (const [vx, vy, c] of [[55, 171, C.cream], [51, 176, C.teal], [91, 171, C.peri], [95, 176, C.pink]]) {
      r(g, vx, vy, 3, 5, c); r(g, vx, vy - 2, 3, 2, C.ink); p(g, vx + 1, vy + 1, C.ink);
      pline(g, vx + (vx < 75 ? 3 : -1), vy + 2, vx + (vx < 75 ? 9 : -8), vy + 3, c);
    }
    for (let i = 0; i < 8; i++) {
      const ex = 75 + Math.round(Math.sin(Math.floor(t * 2) * 1.7 + i * 1.9) * (5 + i)), ey = 170 - ((step + i * 11) % 42);
      if (ey > 18 && (step + i) % 7 !== 0) p(g, ex, ey, i % 3 ? C.ember : C.yellow);
    }
    hero(g, step, false);
    r(g, 62, 160, 26, 1, '#0b1c16');
  }

  /* ---------------- world 2: Drosophila */
  function drawFlies(g, t, step) {
    r(g, 0, 0, 150, 210, C.peri);
    for (let y = 20; y < 210; y += 14) for (let x = 3 + ((y / 14) % 2 ? 7 : 0); x < 150; x += 14) p(g, x, y, C.periD);
    // notebook page
    r(g, 13, 27, 52, 40, C.ink); r(g, 12, 26, 52, 40, C.cream); r(g, 12, 26, 52, 1, C.periD);
    for (let k = 0; k < 4; k++) r(g, 18, 35 + k * 6, 34 - k * 5, 1, k === 0 ? C.ink : C.gray);
    // axes + parabola
    r(g, 112, 25, 1, 42, C.ink); r(g, 94, 58, 38, 1, C.ink);
    for (let x = -15; x <= 15; x++) { const y = Math.round(56 - (x * x) / 12); if (y > 27) { p(g, 112 + x, y, C.red); if (x % 3 === 0) p(g, 112 + x, y + 1, C.red); } }
    p(g, 112, 58, C.yellow);
    // petri ring around the hero + tiled dots inside
    ring(g, 75, 156, 56, 19, C.periD, 2); ring(g, 75, 156, 50, 15, '#738cf0', 1);
    for (let i = 0; i < 9; i++) p(g, 34 + ((i * 23) % 84), 150 + ((i * 7) % 12), C.periD);
    // orbiting flies
    for (let k = 0; k < 4; k++) {
      const a = Math.floor(t * 2) * 0.55 + k * 1.75, fx = 75 + Math.cos(a) * (30 + k * 7), fy = 92 + Math.sin(a * 1.3) * 20 - k * 3;
      flySprite(g, fx, fy, k, step);
    }
    hero(g, step, false);
    r(g, 62, 160, 26, 1, C.periD);
  }

  /* ---------------- world 3: Four Games (cycles through four mini-worlds) */
  function gameFeathers(g, t, step) {
    r(g, 0, 0, 150, 210, C.cream);
    for (let y = 22; y < 210; y += 10) for (let x = 5 + ((y / 10) % 2 ? 5 : 0); x < 150; x += 10) p(g, x, y, '#e4d5b7');
    r(g, 0, 166, 150, 44, '#e8d7b2'); r(g, 0, 166, 150, 1, C.ink);
    // slingshot
    r(g, 22, 138, 4, 29, C.wood); r(g, 18, 118, 4, 22, C.wood); r(g, 28, 118, 4, 22, C.wood); pline(g, 20, 128, 29, 128, C.ink); pline(g, 19, 129, 29, 129, C.ink);
    // block tower with green pigs
    for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) {
      if ((row + col) % 3 === 1 && row < 3) continue;
      const bx = 106 + col * 9, by = 144 - row * 7; r(g, bx, by, 8, 6, row % 2 ? C.wood : '#a97945'); r(g, bx, by, 8, 1, '#d0a16a');
    }
    r(g, 103, 166, 34, 3, '#e8d7b2'); r(g, 122, 150, 6, 5, C.green); p(g, 124, 152, C.ink); p(g, 126, 152, C.ink); r(g, 110, 140, 6, 5, C.green); p(g, 112, 142, C.ink);
    for (let k = 0; k <= 10; k++) { const u = k / 10, bx = 36 + u * 68, by = 120 - 30 * Math.sin(Math.PI * u) + 14 * u * u; if (k % 2 === 0) r(g, bx, by, 2, 2, k < 3 ? C.red : C.gold); }
    const u = (Math.floor(t * 2) * 0.11) % 1, bx = 36 + u * 68, by = 120 - 30 * Math.sin(Math.PI * u) + 14 * u * u;
    disk(g, bx, by, 4, C.ink); p(g, bx - 1, by - 1, C.white);
    hero(g, step, true);
    r(g, 62, 160, 26, 1, '#cdbb98');
  }
  function gameAftermiles(g, t, step) {
    r(g, 0, 0, 150, 210, '#0b1328'); r(g, 0, 26, 150, 22, '#152447'); r(g, 0, 48, 150, 24, '#2a3358'); r(g, 0, 72, 150, 18, '#5a4058'); r(g, 0, 90, 150, 16, '#a25e4a');
    starField(g, step, 16, 18, 66, ['#6d7da6', C.cream]);
    disk(g, 112, 46, 9, '#f4e2b8'); disk(g, 115, 44, 8, '#1a2848');
    for (let k = 0; k < 14; k++) { const tx = 4 + k * 11, th = 11 + ((k * 7) % 13); tri(g, [[tx - 6, 106], [tx, 106 - th], [tx + 6, 106]], '#0f1c2e'); }
    r(g, 0, 106, 150, 104, '#17231f'); r(g, 0, 106, 150, 2, '#3b3a45');
    tri(g, [[70, 106], [80, 106], [122, 210], [26, 210]], '#1d2433'); pline(g, 70, 106, 26, 210, '#e8dcc0'); pline(g, 80, 106, 122, 210, '#e8dcc0');
    for (let k = 0; k < 6; k++) { const u = (k / 6 + (Math.floor(t * 2) * 0.06)) % 1, y = Math.round(107 + u * u * 94), half = 1 + u * 3, cx = 75 + (y - 107) * 0.02; r(g, cx - half, y, half * 2 + 1, 1 + Math.round(u * 3), C.gold); }
    r(g, 98, 105, 20, 9, '#c98d36'); r(g, 103, 100, 10, 6, '#c98d36'); r(g, 104, 101, 4, 3, '#bfe0ff'); r(g, 109, 101, 2, 3, '#bfe0ff'); r(g, 100, 114, 4, 3, C.ink); r(g, 112, 114, 4, 3, C.ink); p(g, 118, 108, C.yellow);
    hero(g, step, false);
  }
  function gameStonehold(g, t, step) {
    r(g, 0, 0, 150, 210, '#0b1220'); r(g, 0, 16, 150, 52, '#101b2f'); r(g, 0, 68, 150, 40, '#17263c'); r(g, 0, 108, 150, 60, '#1d3048');
    starField(g, step, 18, 18, 96, ['#4d638c', C.cream]);
    disk(g, 112, 46, 11, '#e8e2c8'); disk(g, 112, 46, 9, '#dcd4b8'); p(g, 108, 44, '#b8b096'); p(g, 116, 50, '#b8b096');
    ring(g, 75, 178, 64, 15, '#3a4d6d', 2); ring(g, 75, 178, 54, 11, '#243247', 2); ring(g, 75, 176, 28, 6, '#3a4d6d', 1);
    for (const [bx, by] of [[10, 142], [130, 138]]) { r(g, bx, by, 10, 32, '#1c2a44'); r(g, bx + 1, by - 4, 8, 5, '#3a4d6d'); glow(g, bx + 5, by - 5, 2, 14, C.orange, step >> 1, 3); r(g, bx + 4, by - 11, 2, 7, C.ember); r(g, bx + 4, by - 13, 2, 3, C.yellow); }
    glow(g, 75, 96, 8, 30, '#63d6e8', step >> 1, 4);
    tri(g, [[75, 82], [85, 96], [75, 114], [65, 96]], '#2c3a66'); tri(g, [[75, 85], [82, 96], [75, 110], [68, 96]], '#63d6e8');
    pline(g, 75, 86, 75, 109, '#d5f7ff'); pline(g, 69, 96, 75, 90, '#a7ecf6'); pline(g, 81, 96, 75, 104, '#3a8fb0');
    for (let k = 0; k < 6; k++) { const a = Math.floor(t * 2) * 0.25 + k * 1.05, ex = 75 + Math.cos(a) * 40, ey = 152 + Math.sin(a) * 12; r(g, ex, ey, 3, 3, k % 2 ? '#8a3a8a' : C.red); p(g, ex, ey - 2, '#d7a4ff'); }
    hero(g, step, false);
  }
  function gameGoodboy(g, t, step) {
    r(g, 0, 0, 150, 210, '#bfe3ea'); r(g, 0, 46, 150, 44, '#d6ecf0'); r(g, 0, 90, 150, 44, '#eef4e2');
    glow(g, 30, 44, 10, 28, C.yellow, step >> 1, 4); disk(g, 30, 44, 9, C.yellow);
    for (let i = 0; i < 3; i++) { const cx = (20 + i * 46 + Math.floor(t * 2) * 1.5) % 170 - 16, cy = 36 + i * 9; r(g, cx, cy, 18, 4, C.white); r(g, cx + 5, cy - 3, 11, 3, C.white); r(g, cx + 2, cy + 4, 15, 1, '#d6e4e8'); }
    tri(g, [[0, 146], [34, 130], [72, 140], [114, 126], [150, 142], [150, 210], [0, 210]], '#8fbf76');
    tri(g, [[0, 158], [40, 150], [82, 158], [124, 148], [150, 156], [150, 210], [0, 210]], '#6ea65f');
    r(g, 108, 120, 28, 24, '#e8d7b2'); tri(g, [[104, 121], [122, 106], [140, 121]], '#c8573f'); r(g, 113, 128, 7, 7, '#6f9aa8'); r(g, 114, 129, 5, 5, '#bfe0ff'); r(g, 127, 132, 5, 12, C.wood); p(g, 131, 139, C.gold);
    r(g, 20, 140, 5, 28, '#6b4a2f'); disk(g, 22, 134, 14, '#4f8a55'); p(g, 14, 128, '#7fb56e'); p(g, 28, 132, '#3a6e47'); p(g, 22, 140, '#3a6e47');
    for (let k = 0; k < 10; k++) { const fx = 8 + k * 14; r(g, fx, 170 + (k % 3) * 4, 1, 4, '#3f7a4d'); p(g, fx, 169 + (k % 3) * 4, k % 3 === 0 ? C.pink : C.yellow); }
    // Biscuit the dog
    const wag = (Math.floor(step / 3) % 2) ? 1 : -1;
    r(g, 46, 146, 11, 6, C.white); r(g, 43, 144, 5, 5, C.white); r(g, 42, 146, 2, 3, C.brown); p(g, 46, 147, C.ink); r(g, 48, 152, 2, 5, C.white); r(g, 54, 152, 2, 5, C.white);
    pline(g, 57, 147, 59 + wag, 143, C.white); r(g, 56, 146, 2, 2, C.ink); r(g, 50, 148, 3, 1, C.pink);
    hero(g, step, true);
    r(g, 62, 160, 26, 1, '#4f7c47');
  }
  function drawGames(g, t, step) {
    const sub = Math.floor((t + 0.3) / 2.7) % 4;
    if (sub === 0) gameFeathers(g, t, step);
    else if (sub === 1) gameAftermiles(g, t, step);
    else if (sub === 2) gameStonehold(g, t, step);
    else gameGoodboy(g, t, step);
  }

  /* ---------------- world 4: The Atelier (four mini-tools) */
  function atelierKiseki(g, t, step) {
    r(g, 0, 0, 150, 210, C.paper);
    for (let y = 18; y < 210; y += 9) for (let x = 4 + ((y / 9) % 2 ? 6 : 0); x < 150; x += 13) p(g, x, y, '#e4d6bd');
    r(g, 12, 24, 16, 16, C.red); r(g, 14, 26, 12, 12, C.paper); r(g, 16, 28, 2, 8, C.red); r(g, 20, 28, 4, 2, C.red); r(g, 20, 32, 2, 2, C.red); r(g, 16, 34, 8, 2, C.red);
    const phase = (t * 2) % 4;
    for (let k = 0; k < 9; k++) {
      for (let i = 0; i < 126; i += 2) {
        const x = 10 + i, y = 52 + k * 15 + Math.round(5 * Math.sin(i * 0.09 + k * 1.6 + phase) + 2 * Math.sin(i * 0.22 + k));
        if (x > 20 && x < 60 && y > 128 && y < 164) continue;
        if (y > 194) continue;
        pline(g, x, y, x + 2, 52 + k * 15 + Math.round(5 * Math.sin((i + 2) * 0.09 + k * 1.6 + phase) + 2 * Math.sin((i + 2) * 0.22 + k)), k % 2 ? C.sumi : '#7a6852');
      }
    }
    r(g, 10, 184, 16, 6, C.sumi); r(g, 12, 186, 12, 2, '#3d332b'); pline(g, 104, 190, 128, 170, C.wood); pline(g, 105, 190, 129, 170, C.sumi); r(g, 128, 166, 5, 6, C.sumi); pline(g, 107, 190, 131, 170, '#c9973f');
    hero(g, step, true);
  }
  function atelierTulip(g, t, step) {
    r(g, 0, 0, 150, 210, '#fff6e2');
    for (let y = 20; y < 164; y += 12) for (let x = 5 + ((y / 12) % 2 ? 5 : 0); x < 150; x += 12) p(g, x, y, '#f0e2c8');
    r(g, 0, 164, 150, 46, '#bfe3a6'); r(g, 0, 164, 150, 1, '#8fc27a');
    for (let k = 0; k < 16; k++) { const gx = 4 + k * 10; r(g, gx, 163 + (k % 2), 1, 3, '#7eb26b'); p(g, gx + 1, 161, k % 3 === 0 ? C.pink : C.yellow); }
    const xs = [14, 28, 42, 108, 122, 136], cols = [C.pink, C.red, C.orange, C.purple, C.pinkD, C.red];
    for (let i = 0; i < 6; i++) {
      const x = xs[i], bt = (t * 0.9 + i * 0.17) % 2.7, grow = Math.min(1, Math.max(0, (bt - 0.15) / 0.6)), gk = 1 - (1 - grow) * (1 - grow), h = Math.round(4 + gk * 30), bob = (Math.floor(step / 3) + i) % 2;
      r(g, x, 165 - h, 2, h, '#3f8a52'); r(g, x - 5, 165 - Math.round(h * 0.5), 6, 3, '#5eab62'); r(g, x + 1, 165 - Math.round(h * 0.36), 6, 3, '#5eab62');
      const fy = 165 - h + bob, c = cols[i];
      if (gk > 0.55) { r(g, x - 6, fy, 14, 8, c); r(g, x - 5, fy - 5, 4, 6, c); r(g, x + 1, fy - 5, 4, 6, c); r(g, x - 2, fy - 3, 4, 5, c); r(g, x - 1, fy + 2, 3, 5, i % 2 ? C.red : C.pinkD); p(g, x - 3, fy - 4, C.yellow); p(g, x + 3, fy - 4, C.yellow); }
      else { r(g, x - 2, 165 - h - 5, 6, 6, c); r(g, x, 165 - h - 7, 2, 3, c); }
    }
    const lx = 6 + ((step * 2) % 130); r(g, lx, 172, 3, 2, C.red); p(g, lx + 1, 172, C.ink); p(g, lx, 173, C.ink); p(g, lx + 2, 173, C.ink);
    for (let k = 0; k < 4; k++) { const a = Math.floor(t * 2) * 0.6 + k * 1.4; butterfly(g, 75 + Math.cos(a) * 42, 96 + Math.sin(a * 1.2) * 20, k, step); }
    hero(g, step, true);
  }
  function atelierNeuro(g, t, step) {
    r(g, 0, 0, 150, 210, C.amber);
    for (let y = 38; y < 170; y += 11) r(g, 0, y, 150, 1, '#dcc194');
    r(g, 18, 16, 1, 160, '#c9867a'); r(g, 17, 16, 1, 160, '#e2b6ab');
    r(g, 32, 32, 54, 76, '#c9ac7a'); r(g, 30, 30, 54, 76, '#fffaf0'); r(g, 30, 30, 54, 1, '#e7d9bd');
    for (let y = 46; y < 104; y += 9) r(g, 35, y, 44, 1, '#d9c7a8'); r(g, 42, 30, 1, 76, '#e0a39a');
    const len = Math.round(Math.min(1, (t * 0.75) % 3.2) * 42);
    for (let i = 0; i < len; i++) { const x = 46 + (i % 34), row = Math.floor(i / 34), y = 40 + row * 17 + Math.round(2.3 * Math.sin(i * 0.9) + 1.5 * Math.sin(i * 0.37)); p(g, x, y, C.sumi); if (i % 3 === 0) p(g, x, y + 1, '#5a463a'); }
    for (let k = 0; k <= 22; k++) { const u = k / 22; r(g, 112 + u * 24 - 3, 140 - u * 24 - 3, 6, 6, u > 0.86 ? '#f1dcc0' : (k % 5 === 0 ? '#d9a52c' : C.yellow)); }
    r(g, 108, 137, 6, 6, C.pink); p(g, 108, 137, C.white);
    r(g, 112, 156, 26, 20, C.ink); r(g, 113, 157, 24, 18, '#fffaf0'); r(g, 115, 158, 20, 16, '#fffbeb');
    for (let yy = -5; yy <= 5; yy++) for (let xx = -2; xx <= 2; xx++) { const d = Math.round((xx + 2) * 1.7 + Math.abs(yy) * 0.5); if (d < 4) p(g, 116 + Math.abs(yy) + 3, 166 + yy, C.sumi); p(g, 127 + Math.max(0, 4 - Math.abs(yy)) + (yy < 0 ? 0 : 2), 166 + yy, C.sumi); }
    for (let k = 0; k < 8; k++) { const gx = 6 + k * 19, hh = 10 + ((k * 7) % 12); tri(g, [[gx - 5, 162], [gx, 162 - hh], [gx + 5, 162]], k % 2 ? '#7fb56e' : '#5c9a67'); }
    hero(g, step, true);
  }
  function atelierSketch(g, t, step) {
    r(g, 0, 0, 150, 210, '#f6ecd6');
    for (let y = 20; y < 210; y += 11) for (let x = 5 + ((y / 11) % 2 ? 5 : 0); x < 150; x += 11) p(g, x, y, '#eadcc2');
    const spots = [[6, 26], [112, 26], [6, 74], [112, 74], [6, 122], [112, 122]];
    const kinds = ['sun', 'hill', 'leaf', 'wave', 'eye', 'tulip'];
    const hot = Math.floor(t * 2) % spots.length;
    spots.forEach(([x, y], i) => {
      r(g, x + 2, y + 2, 34, 28, '#d9c9ac'); r(g, x, y, 34, 28, C.ink); r(g, x + 1, y + 1, 32, 26, i === hot ? '#fffdf6' : '#fffaf0');
      if (i === hot) { r(g, x - 1, y - 1, 36, 1, '#3555e8'); r(g, x - 1, y + 28, 36, 1, '#3555e8'); r(g, x - 1, y, 1, 28, '#3555e8'); r(g, x + 34, y, 1, 28, '#3555e8'); }
      const cx = x + 17, cy = y + 14, k = kinds[i];
      if (k === 'sun') { disk(g, cx, cy - 1, 5, C.gold); for (let a = 0; a < 8; a++) p(g, cx + Math.round(Math.cos(a * 0.785) * 9), cy - 1 + Math.round(Math.sin(a * 0.785) * 9), C.red); r(g, cx - 10, cy + 9, 20, 1, C.sumi); }
      else if (k === 'hill') { tri(g, [[cx - 13, cy + 7], [cx - 3, cy - 5], [cx + 4, cy + 2], [cx + 9, cy - 3], [cx + 14, cy + 7]], '#5c7a55'); disk(g, cx + 8, cy - 8, 2, C.gold); }
      else if (k === 'leaf') { pline(g, cx - 10, cy + 2, cx + 9, cy - 5, '#3f8a52'); for (let j = 0; j < 4; j++) pline(g, cx - 6 + j * 4, cy, cx - 2 + j * 4, cy - 6, '#3f8a52'); }
      else if (k === 'wave') { for (let j = -11; j <= 11; j++) { p(g, cx + j, cy - 4 + Math.round(2 * Math.sin(j * 0.7 + Math.floor(t * 2) * 0.8)), '#3555e8'); p(g, cx + j, cy + 4 + Math.round(2 * Math.sin(j * 0.7 + 1.2 + Math.floor(t * 2) * 0.8)), '#3555e8'); } }
      else if (k === 'eye') { ring(g, cx, cy, 10, 6, C.sumi, 2); disk(g, cx, cy, 4, '#6a4b8f'); p(g, cx - 1, cy - 1, C.white); }
      else { r(g, cx - 1, cy - 3, 2, 12, '#3f8a52'); r(g, cx - 6, cy - 8, 5, 5, C.pink); r(g, cx + 1, cy - 8, 5, 5, C.pink); r(g, cx - 2, cy - 10, 4, 5, C.red); r(g, cx - 10, cy + 8, 20, 1, C.sumi); }
    });
    hero(g, step, true);
  }
  function drawAtelier(g, t, step) {
    const sub = Math.floor((t + 0.3) / 2.9) % 4;
    if (sub === 0) atelierKiseki(g, t, step);
    else if (sub === 1) atelierTulip(g, t, step);
    else if (sub === 2) atelierNeuro(g, t, step);
    else atelierSketch(g, t, step);
  }

  function drawStage(world, time) {
    if (!canvas) return;
    const g = canvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(2, 0, 0, 2, 0, 0);
    const step = Math.floor(time * 12);
    if (world === 'flies') drawFlies(g, time, step);
    else if (world === 'games') drawGames(g, time, step);
    else if (world === 'atelier') drawAtelier(g, time, step);
    else drawNeuron(g, time, step);
  }

  let currentWorld = 'neuron', currentIndex = 0, stageAnimating = false, stageStarted = 0, stageRaf = 0, stageOnScreen = true;
  function stageTick(now) {
    if (!stageOnScreen || reduced) { stageAnimating = false; return; }
    if (!stageStarted) stageStarted = now;
    drawStage(currentWorld, (now - stageStarted) / 1000);
    stageRaf = window.requestAnimationFrame(stageTick);
  }
  function startStage() {
    if (reduced || stageAnimating || !canvas) { if (reduced) drawStage(currentWorld, 3.2); return; }
    stageAnimating = true;
    if (!stageStarted) stageStarted = performance.now();
    stageRaf = window.requestAnimationFrame(stageTick);
  }
  function stopStage() { stageAnimating = false; if (stageRaf) window.cancelAnimationFrame(stageRaf); }

  function applyChapter(i) {
    if (!chapters.length) return;
    const idx = Math.max(0, Math.min(chapters.length - 1, i));
    const ch = chapters[idx];
    currentIndex = idx; currentWorld = ch.dataset.world || 'neuron';
    if (stage) stage.dataset.world = currentWorld;
    if (badge) badge.textContent = ch.dataset.badge || '';
    if (captionEl) captionEl.textContent = ch.dataset.caption || '';
    dots.forEach((d, k) => d.classList.toggle('on', k === idx));
    if (canvas) canvas.setAttribute('aria-label', `Pixel art scene for ${ch.dataset.label || currentWorld}: the yellow pixel hero anchored in the world while the scene animates around it`);
    if (nextBtn) nextBtn.setAttribute('aria-label', `Go to the next world: ${chapters[(idx + 1) % chapters.length].dataset.label || 'next'}`);
    if (reduced) drawStage(currentWorld, 3.2);
  }

  let scrollQueued = false;
  function updateActiveByScroll() {
    scrollQueued = false;
    if (!chapters.length) return;
    const line = window.innerHeight * 0.44;
    let idx = 0;
    chapters.forEach((ch, i) => { if (ch.getBoundingClientRect().top <= line) idx = i; });
    if (idx !== currentIndex) applyChapter(idx);
  }
  function queueScrollUpdate() {
    if (scrollQueued) return;
    scrollQueued = true;
    window.requestAnimationFrame(updateActiveByScroll);
  }
  window.addEventListener('scroll', queueScrollUpdate, { passive: true });
  window.addEventListener('resize', queueScrollUpdate);
  if (nextBtn) nextBtn.addEventListener('click', () => {
    const target = chapters[(currentIndex + 1) % chapters.length];
    if (target) target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  });
  if ('IntersectionObserver' in window && canvas) {
    const stageIO = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        stageOnScreen = entry.isIntersecting;
        if (stageOnScreen) startStage(); else stopStage();
      });
    }, { threshold: 0.04 });
    stageIO.observe(canvas);
  } else {
    startStage();
  }
  if (reduceMotion.addEventListener) {
    reduceMotion.addEventListener('change', (e) => {
      reduced = e.matches;
      if (reduced) { stopStage(); drawStage(currentWorld, 3.2); }
      else if (stageOnScreen) { stageStarted = 0; startStage(); }
    });
  }
  applyChapter(0);
  updateActiveByScroll();

  /* ------------------------------------------------------------ nav: current section mark */
  const navLinks = $$('.nav-link');
  const sections = navLinks.map((a) => ({ a, section: document.getElementById(a.getAttribute('href').slice(1)) })).filter((x) => x.section);
  let navQueued = false;
  function updateNav() {
    navQueued = false;
    const line = window.innerHeight * 0.35;
    let cur = null;
    sections.forEach(({ a, section }) => {
      const rect = section.getBoundingClientRect();
      if (rect.top <= line && rect.bottom > line) cur = a;
      else a.classList.remove('is-current');
    });
    if (cur) cur.classList.add('is-current');
  }
  window.addEventListener('scroll', () => { if (navQueued) return; navQueued = true; window.requestAnimationFrame(updateNav); }, { passive: true });
  updateNav();
})();
