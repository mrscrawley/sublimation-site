(() => {
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
gsap.registerPlugin(ScrollTrigger);
/* телефон/планшет: лёгкий набор кадров, без тяжёлых эффектов (класс lite в стилях) */
const LITE = matchMedia('(max-width:900px),(hover:none) and (pointer:coarse)').matches;
document.documentElement.classList.toggle('lite', LITE);
const whenNear = (el, margin, fn) => { const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: margin }); io.observe(el); };

/* очередь загрузки. На медленном интернете всё сразу мешает друг другу, поэтому: сперва видео первого экрана,
   затем опорные кадры, а раздел, к которому подошли, обгоняет остальных */
const Q = (() => {
  const jobs = [], boost = {}, v = document.getElementById('heroVideo'), t0 = performance.now(); let live = 0, open = false, top = 0, avg = 0;
  const away = () => scrollY > innerHeight * .35;
  /* хватает ли видео запаса, чтобы идти без остановок */
  const fed = () => { if (!v || !v.duration) return false; const b = v.buffered; for (let i = 0; i < b.length; i++) if (b.start(i) <= v.currentTime + .1 && (b.end(i) - v.currentTime > 4 || b.end(i) > v.duration - .5)) return true; return false; };
  const net = navigator.connection || {}, slow = () => net.saveData || net.downlink < 4 || avg > 350;
  /* видео уже целиком здесь */
  const whole = () => !!(v && v.duration && v.buffered.length && v.buffered.end(v.buffered.length - 1) > v.duration - .5);
  const pump = () => {
    const ok = fed() || away(), late = !v || v.error || !v.buffered.length && performance.now() - t0 > 9000; /* видео не грузится вовсе (энергосбережение) */
    if (!open) { if (!(ok || performance.now() - t0 > 9000)) return; open = true; }
    /* пока видео догружается по медленной сети, берём по одному файлу и только при запасе */
    const max = !(whole() || away()) && (!avg || slow()) ? (ok || late ? 1 : 0) : avg > 700 ? 3 : 8;
    while (live < max && jobs.length) {
      let k = 0; for (let i = 1; i < jobs.length; i++) if (jobs[i].p - (boost[jobs[i].g] || 0) < jobs[k].p - (boost[jobs[k].g] || 0)) k = i;
      if (!avg && live && jobs[k].p >= .5) break; /* сперва по первым файлам узнаём скорость */
      const j = jobs.splice(k, 1)[0], im = j.run(); if (!im || im.complete) continue;
      const t = performance.now(); let end = false; live++;
      const fin = () => { if (end) return; end = true; live--; const d = performance.now() - t; avg = avg ? avg * .8 + d * .2 : d; pump(); };
      im.addEventListener('load', fin); im.addEventListener('error', fin);
    }
  };
  setInterval(() => { if (jobs.length) pump(); }, 300);
  addEventListener('scroll', () => { if (!open && away()) pump(); }, { passive: true });
  return { slow, fed, add(g, p, run) { jobs.push({ g, p, run }); if (open) pump(); }, near(g, el, m) { whenNear(el, m, () => { boost[g] = top += 100; pump(); }); } };
})();

/* плавная прокрутка */
let lenis = null;
if (!reduce && !LITE && window.Lenis) {
  lenis = new Lenis({ lerp: 0.09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
/* переход к разделу: встаём его заголовком сразу под шапку, а не на верхний отступ; «Процесс» закреплён - его ставим целиком */
const levelOf = el => {
  const h2 = el.id === 'process' || el.id === 'top' ? null : el.querySelector('h2'), lab = h2 && h2.previousElementSibling;
  const h = lab && lab.matches('.mono') ? lab : h2, nav = document.querySelector('.nav');
  let y = (h || el).getBoundingClientRect().top + scrollY - (h ? nav.offsetHeight + 28 : 0);
  /* в спецификации заголовок прилипает к экрану, по нему место не определить: считаем по началу самого раздела */
  if (el.id === 'spec') y = el.getBoundingClientRect().top + scrollY + parseFloat(getComputedStyle(el).paddingTop) - nav.offsetHeight - (LITE ? 28 : 44);
  return y;
};
const goTo = (el, now) => {
  const y = levelOf(el);
  if (lenis) lenis.scrollTo(y, now ? { immediate: true, force: true } : { duration: 1.6 });
  else scrollTo({ top: y, behavior: now ? 'instant' : reduce ? 'auto' : 'smooth' });
};
document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const el = document.querySelector(a.getAttribute('href')); if (!el) return;
  e.preventDefault(); if (e.detail) a.blur(); // после клика мышью рамка фокуса на пункте не нужна
  goTo(el);
}));
/* пришли по ссылке с другой страницы (…/#spec): тот же уровень. При обновлении страницы и если уже листают - не трогаем */
{ const el = location.hash.length > 1 && !location.search && document.getElementById(location.hash.slice(1)), nt = performance.getEntriesByType('navigation')[0];
  if (el && (!nt || nt.type === 'navigate')) {
    let busy = false; const ev = ['wheel', 'touchstart', 'keydown', 'pointerdown'], hit = () => { busy = true; };
    ev.forEach(n => addEventListener(n, hit, { passive: true, once: true }));
    /* пока страница грузится, браузер сам держит её у раздела: через отступ подсказываем ему тот же уровень */
    const put = () => { if (busy) return; el.style.scrollMarginTop = el.getBoundingClientRect().top + scrollY - levelOf(el) + 'px'; goTo(el, true); };
    requestAnimationFrame(put); if (document.fonts) document.fonts.ready.then(put); addEventListener('load', () => setTimeout(put, 60));   // сразу, со шрифтами и когда всё загрузилось
  } }

/* шапка */
const nav = document.getElementById('nav');
ScrollTrigger.create({ start: 80, onUpdate: s => nav.classList.toggle('solid', s.scroll() > 80) });

/* первый экран */
if (!reduce) {
  /* заставка: логотип собирается, затем шторка уходит вверх и открывает первый экран */
  const ld = document.getElementById('loader'), D = 1.55;
  if (lenis) lenis.stop();
  gsap.timeline({ onComplete: () => { ld.classList.add('gone'); if (lenis) lenis.start(); } })
    .from('.ld-m>span', { yPercent: 110, duration: .9, ease: 'expo.out', stagger: .1 })
    .from('.ld-logo .mark circle', { scale: 0, y: 6, transformOrigin: '50% 50%', duration: .7, ease: 'back.out(2.5)', stagger: .12 }, .2)
    .to('.ld-logo', { opacity: 0, y: -20, duration: .45, ease: 'power2.in' }, 1.15)
    .to(ld, { yPercent: -100, duration: .9, ease: 'expo.inOut' }, 1.2);
  gsap.from('.hero-title .mask>span', { yPercent: 110, duration: 1.5, ease: 'expo.out', stagger: .14, delay: D });
  gsap.from('.hero-foot', { opacity: 0, y: 24, duration: 1.2, ease: 'power3.out', delay: D + .6 });
  if (!LITE) gsap.from('.hero-media', { opacity: 0, scale: 1.08, transformOrigin: '80% 50%', duration: 2.2, ease: 'power3.out', delay: D - .3 });
  if (!LITE) gsap.to('.hero-title', { yPercent: -18, opacity: .2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
}

if (reduce) document.getElementById('loader').classList.add('gone');

/* курсор-точка: растёт над ссылками и кнопками */
if (matchMedia('(hover:hover) and (pointer:fine)').matches && !reduce) {
  const cur = document.getElementById('cur');
  document.documentElement.classList.add('has-cdot');
  const qx = gsap.quickTo(cur, 'x', { duration: .06, ease: 'none' }), qy = gsap.quickTo(cur, 'y', { duration: .06, ease: 'none' });
  addEventListener('pointermove', e => { qx(e.clientX); qy(e.clientY); cur.classList.add('on'); cur.classList.toggle('big', !!e.target.closest('a,button,.rail span') && !e.target.closest('.pick,.send,.rfq-x'));
    cur.classList.toggle('hide', !!e.target.closest('input,textarea')); });
  document.addEventListener('pointerleave', () => cur.classList.remove('on'));
}

/* фильм: на первом экране идёт сам, без звука и без финального титра; по кнопке раскрывается на всё окно - целиком и со звуком */
let filmOn = false;
{ const dlg = document.getElementById('filmDlg'), v = document.getElementById('filmVideo'), box = document.getElementById('heroMedia'), pr = dlg.querySelector('.film-pr b'), hero = document.getElementById('heroVideo');
  const hevc = v.canPlayType('video/mp4; codecs="hvc1.1.6.L120.90"'); /* на компьютере всегда 1080p, медленной сети - сжатый сильнее */
  const from = () => { const r = box.getBoundingClientRect(); return `inset(${Math.max(0, r.top)}px ${Math.max(0, innerWidth - r.right)}px ${Math.max(0, innerHeight - r.bottom)}px ${Math.max(0, r.left)}px)`; };
  const grow = (back, ms) => reduce || !dlg.animate ? Promise.resolve() : dlg.animate([{ clipPath: from(), opacity: 0 }, { opacity: 1, offset: .22 }, { clipPath: 'inset(0px)', opacity: 1 }], { duration: ms, easing: 'cubic-bezier(.6,0,.1,1)', direction: back ? 'reverse' : 'normal', fill: 'both' }).finished.then(a => { if (!back) a.cancel(); }, () => {});
  let leaving = false, mouse = false;
  const play = () => { const p = v.play(); if (p) p.catch(() => {}); };
  const open = e => {
    if (dlg.open) return; mouse = !!(e && e.detail);
    if (!v.src) v.src = `media/film/film-${LITE ? '720' : Q.slow() && hevc ? '1080l' : '1080'}.mp4?v=1`;
    filmOn = true; hero.pause(); if (lenis) lenis.stop(); document.documentElement.style.overflow = 'hidden';
    dlg.showModal(); if (v.currentTime) v.currentTime = 0; v.muted = false; play(); grow(false, 800);
  };
  const shut = () => { if (leaving || !dlg.open) return; leaving = true; v.pause(); grow(true, 480).then(() => dlg.close()); };
  dlg.addEventListener('close', () => { leaving = filmOn = false; v.pause(); dlg.getAnimations().forEach(a => a.cancel()); document.documentElement.style.overflow = ''; if (lenis) lenis.start(); if (mouse && document.activeElement) document.activeElement.blur(); hero.dispatchEvent(new Event('canplay')); });
  dlg.addEventListener('cancel', e => { e.preventDefault(); shut(); });
  document.getElementById('filmBtn').onclick = box.onclick = open;
  document.getElementById('filmClose').onclick = shut;
  document.getElementById('filmPause').onclick = v.onclick = () => v.paused ? play() : v.pause();
  ['play', 'pause'].forEach(e => v.addEventListener(e, () => dlg.classList.toggle('play', !v.paused)));
  v.addEventListener('ended', shut);
  v.addEventListener('timeupdate', () => { if (v.duration) pr.style.transform = `scaleX(${v.currentTime / v.duration})`; });
}

/* принцип: слова проявляются по прокрутке */
const st = document.getElementById('statement');
const ST_RU = st.textContent.trim();
let words = [], stProg = 0;
function buildStatement(txt) {
  st.innerHTML = txt.split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' ');
  words = [...st.querySelectorAll('.w')];
  const n = reduce ? words.length : Math.round(stProg * words.length); words.forEach((w, i) => w.classList.toggle('on', i < n));
}
buildStatement(ST_RU);
if (!reduce) ScrollTrigger.create({ trigger: st, start: 'top 82%', end: 'bottom 45%', onUpdate: s => { stProg = s.progress; const n = Math.round(s.progress * words.length); words.forEach((w, i) => w.classList.toggle('on', i < n)); } });

/* заголовки-маски */
document.querySelectorAll('.reveal').forEach(h => {
  if (reduce) return;
  gsap.from(h.querySelectorAll('.mask>span'), { yPercent: 110, duration: 1.3, ease: 'expo.out', stagger: .12, scrollTrigger: { trigger: h, start: 'top 85%' } });
});

/* ───── процесс ───── */
const SEQ = window.SEQ || { n1: 0, n2: 0 }, SEQDIR = 'media/seqz/';
const TOTAL = SEQ.n1 + SEQ.n2;
const cv = document.getElementById('seq'), ctx = cv.getContext('2d');
const off = document.createElement('canvas'), octx = off.getContext('2d');
const frames = new Array(TOTAL);
const src = i => i < SEQ.n1 ? `${SEQDIR}a${String(i + 1).padStart(4, '0')}.webp?v=2` : `${SEQDIR}b${String(i - SEQ.n1 + 1).padStart(4, '0')}.webp?v=2`;
let onCv = -1; /* кадр, который на холсте на самом деле */
/* медленная сеть: движение между стадиями идёт по лёгким кадрам (в 2,5 раза меньше), сами стадии - в полном качестве.
   Как только догрузится плотная сетка полных кадров, лёгкие больше не нужны */
const lows = []; let lowN = 0, evens = 0;
const HELD = new Set([0, SEQ.n1 - 1, TOTAL - 7, TOTAL - 1]);
function loadLow(i) { if (!Q.slow() || lows[i] || frames[i] && frames[i].ok && !HELD.has(i)) return null; const im = new Image(); im.decoding = 'async'; im.src = src(i).replace('seqz/', 'seql/').replace(/v=\d+/, 'v=1'); lows[i] = im; im.onload = () => { im.ok = true; lowN++; if (Math.abs(i - lastDrawn) < 8) dirty = true; }; return im; }
const near = (a, i, m) => { for (let d = 0; d < m; d++) { let x = a[i - d]; if (x && x.ok) return x; x = a[i + d]; if (x && x.ok) return x; } return null; };
function load(i) { if (frames[i] || i < 0 || i >= TOTAL) return null; const im = new Image(); im.decoding = 'async'; im.src = src(i); frames[i] = im; im.onload = () => { im.ok = true; if (i % 2 === 0) evens++; if (lastDrawn < 0 || Math.abs(i - lastDrawn) < Math.abs(onCv - lastDrawn)) dirty = true; }; return im; }
/* первый кадр, затем кадры самих стадий, затем всё более густая сетка между ними */
if (!LITE && TOTAL) {
  Q.add('proc', -1, () => load(0));
  [SEQ.n1 - 1, TOTAL - 7, TOTAL - 1].forEach(i => Q.add('proc', 0, () => load(i)));
  [[16, .5], [8, .6], [4, .7], [2, .8]].forEach(([st, p]) => { for (let i = 0; i < TOTAL; i += st) Q.add('proc', p, () => loadLow(i)); });
  [[8, 1], [4, 2], [2, 5], [1, 7]].forEach(([st, p]) => { for (let i = 0; i < TOTAL; i += st) Q.add('proc', p, () => load(i)); });
  Q.near('proc', document.getElementById('process'), '60% 0px');
}

let W = 0, H = 0, dirty = true, lastDrawn = -1;
function size() { if (LITE) return; const d = Math.min(1.5, devicePixelRatio || 1), w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d); if (w === W && h === H) return; W = cv.width = w; H = cv.height = h; dirty = true; }
addEventListener('resize', size); size();

let pBox = null;
function phoneBox() {
  if (pBox) return pBox;
  const c = document.querySelector('.copy'), top = c.offsetTop + Math.max(...[...c.querySelectorAll('.scene')].map(s => s.offsetHeight)) + 10;
  return (pBox = { top, bot: document.querySelector('.hud').offsetTop - 12 });
}
addEventListener('resize', () => { pBox = null; dirty = true; if (LITE) placeStills(); });
document.fonts && document.fonts.ready.then(() => { pBox = null; dirty = true; if (LITE) placeStills(); });
/* телефон: по картинке на стадию, новая проявляется поверх прежней. Прозрачностью занимается видеочип,
   скрипт работает только в момент смены стадии, а не на каждом кадре прокрутки */
const stills = []; let stillZ = 1, stillBox = null;
if (LITE) {
  cv.hidden = true;
  stillBox = document.createElement('div'); stillBox.className = 'stills'; cv.after(stillBox);
  for (const [n, i] of [1, 2, 4, 5].entries()) { const im = new Image(); im.alt = ''; im.decoding = 'async'; const go = () => { im.src = `media/stages/s${i}.webp?v=5`; return im; }; if (i === 1) go(); else Q.add('proc', n, go); stillBox.appendChild(im); stills.push(im); }
  Q.near('proc', document.getElementById('process'), '100% 0px');
  stills[0].style.opacity = 1;
}
function placeStills() { const b = phoneBox(); stillBox.style.top = b.top + 'px'; stillBox.style.height = b.bot - b.top + 'px'; }
function showStill(i) {
  const n = stills[i], z = ++stillZ; n.style.zIndex = z; n.style.opacity = 1;
  const done = () => { if (stillZ === z) stills.forEach(s => { if (s !== n) s.style.opacity = 0; }); };
  if (reduce || !n.animate) return done();
  n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease-in-out' }).onfinish = done;
}
/* прокрутка → номер кадра: от стадии к стадии без пауз, картинка трогается с первого же движения */
const FR = [[.04, 0], [.42, SEQ.n1 - 1], [.76, TOTAL - 7], [.97, TOTAL - 1]];
function frameAt(p) {
  if (p <= FR[0][0]) return 0;
  for (let i = 1; i < FR.length; i++) if (p <= FR[i][0]) return Math.round(lerp(FR[i - 1][1], FR[i][1], (p - FR[i - 1][0]) / (FR[i][0] - FR[i - 1][0])));
  return TOTAL - 1;
}
function draw(p) {
  let i = frameAt(p), im = frames[i];
  if (lowN > 7 && evens < TOTAL / 2 && !(HELD.has(i) && im && im.ok)) im = near(lows, i, 9) || im;
  if (!im || !im.ok) im = near(frames, i, TOTAL);
  if (!im || !im.ok) return;
  lastDrawn = i; onCv = frames.indexOf(im);
  const iw = 1440, ih = 701, cam = camAt(p), zoom = cam.z;
  ctx.clearRect(0, 0, W, H);
  let r, x, y;
  if (H > W) {
    /* телефон: отдельная композиция в два яруса целиком помещается между текстом стадии и шкалой */
    const k = W / cv.clientWidth, b = phoneBox(), m = 10 * k;
    r = Math.min((W - m * 2) / iw, (b.bot - b.top) * k / ih); x = (W - iw * r) / 2; y = (b.top + b.bot) / 2 * k - ih * r / 2;
  } else {
    /* широкий экран: облако справа от текста стадий, над шкалой */
    r = Math.min(W * .6, H * 1.2) / iw * zoom; x = W * (.655 + cam.x) - iw * r / 2; y = H * (.545 + cam.y) - ih * r / 2;
  }
  const w = Math.round(iw * r), h = Math.round(ih * r);
  /* фон кадров вырезан в прозрачность заранее: фрукты стоят прямо на странице, без маски и рамки */
  ctx.drawImage(im.bmp || im, x, y, w, h);
}

/* камера: на сырье поднос издалека, к результату - ближе */
const CAM = [[0, 1, 0, 0], [1, 1, 0, 0]];
function camAt(p) {
  let i = 0; while (i < CAM.length - 2 && p > CAM[i + 1][0]) i++;
  const a = CAM[i], b = CAM[i + 1], t = clamp((p - a[0]) / (b[0] - a[0])), e = t * t * (3 - 2 * t);
  return { z: lerp(a[1], b[1], e), x: lerp(a[2], b[2], e), y: lerp(a[3], b[3], e) };
}
/* свет стадий: тёплый, иней, тёплый, розовый */
const LIGHT = [[255, 222, 200, .55], [255, 255, 255, .85], [255, 214, 180, .5], [255, 200, 214, .55]];

/* ключевые точки цикла: p, T °C, P мбар, влага % */
const K = [[0, 4, 1013, 87], [.12, 4, 1013, 87], [.34, -40, 1013, 87], [.48, -40, 1013, 87], [.56, -20, .3, 60], [.74, 45, .3, 6], [.82, 45, .3, 6], [.92, 20, 1013, 5], [1, 20, 1013, 5]];
function sample(p) {
  let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], t = clamp((p - a[0]) / (b[0] - a[0] || 1));
  return { T: lerp(a[1], b[1], t), P: Math.pow(10, lerp(Math.log10(a[2]), Math.log10(b[2]), t)), M: lerp(a[3], b[3], t) };
}
const sceneAt = p => p < .12 ? 0 : p < .50 ? 1 : p < .84 ? 2 : 3;
/* какие приборы видны на стадии: сырьё - никаких, заморозка - температура, сублимация - температура, результат - температура и влага */
const GAUGES = [[], ['gT'], ['gT'], ['gT', 'gM']];

/* фазовая диаграмма */
const pd = document.getElementById('pd') || document.createElementNS('http://www.w3.org/2000/svg', 'svg'), NS = 'http://www.w3.org/2000/svg';
const X = T => 30 + (T + 60) / 120 * 222, Y = P => 156 - (Math.log10(P) - Math.log10(.05)) / (Math.log10(2000) - Math.log10(.05)) * 144;
const sub = [[-48, .05], [-40, .128], [-30, .38], [-20, 1.03], [-10, 2.6], [0, 6.11]], vap = [[0, 6.11], [10, 12.3], [20, 23.4], [30, 42.4], [40, 73.8], [50, 123], [60, 199]];
const path = a => a.map((q, i) => (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)).join('');
const el = (n, at, txt) => { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); if (txt) e.textContent = txt; pd.appendChild(e); return e; };
el('path', { d: 'M30 8V156H254', fill: 'none', stroke: 'rgba(14,23,35,.2)' });
el('path', { d: path(sub), fill: 'none', stroke: 'rgba(14,23,35,.45)', 'stroke-width': 1.2 });
el('path', { d: path(vap), fill: 'none', stroke: 'rgba(14,23,35,.45)', 'stroke-width': 1.2 });
el('path', { d: `M${X(0)} ${Y(6.11)}V${Y(2000)}`, fill: 'none', stroke: 'rgba(14,23,35,.45)', 'stroke-width': 1.2 });
el('circle', { cx: X(0), cy: Y(6.11), r: 2.4, fill: '#0e1723' });
el('text', { x: X(0) + 6, y: Y(6.11) + 11 }, 'ТРОЙНАЯ ТОЧКА');
el('text', { x: X(-46), y: Y(120) }, 'ЛЁД'); el('text', { x: X(24), y: Y(500) }, 'ВОДА'); el('text', { x: X(-16), y: Y(.09) }, 'ПАР');
el('text', { x: 30, y: 170 }, '−60 °C'); el('text', { x: 224, y: 170 }, '+60 °C');
const trail = el('path', { d: '', fill: 'none', stroke: '#d4245e', 'stroke-width': 1.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
const dot = el('circle', { r: 4, fill: '#d4245e', stroke: '#ffffff', 'stroke-width': 1.5 });
function drawTrail(p) {
  let d = ''; const n = Math.max(2, Math.round(p * 90));
  for (let i = 0; i <= n; i++) { const s = sample(p * i / n); d += (i ? 'L' : 'M') + X(s.T).toFixed(1) + ' ' + Y(s.P).toFixed(1); }
  trail.setAttribute('d', d); const s = sample(p); dot.setAttribute('cx', X(s.T)); dot.setAttribute('cy', Y(s.P));
}

const $ = id => document.getElementById(id), scenes = [...document.querySelectorAll('.scene')], rail = [...document.querySelectorAll('#rail span')];
let active = -1;
/* полоска прогресса доходит ровно до конца подписи текущей стадии */
const STOPS = [.04, .42, .76, .97];
let railEnds = null;
function measureRail() {
  const rb = $('rail').getBoundingClientRect(), r = document.createRange();
  railEnds = rail.map(s => { r.selectNodeContents(s); const b = r.getBoundingClientRect(); return b.width ? (b.right - rb.left + 6) / rb.width : (s.getBoundingClientRect().left - rb.left + 40) / rb.width; });
}
addEventListener('resize', () => { railEnds = null; dirty = true; });
document.fonts && document.fonts.ready.then(() => { railEnds = null; dirty = true; });
function railFill(p) {
  if (!railEnds) measureRail();
  if (p <= STOPS[0]) return railEnds[0] * p / STOPS[0];
  for (let i = 1; i < STOPS.length; i++) if (p <= STOPS[i]) return lerp(railEnds[i - 1], railEnds[i], (p - STOPS[i - 1]) / (STOPS[i] - STOPS[i - 1]));
  return railEnds[railEnds.length - 1];
}
/* давление «дышит» в последнем знаке, как живой датчик */
let curP = 1013;
const fmtP = P => P >= 10 ? Math.round(P) : P.toFixed(P < 1 ? 2 : 1).replace('.', document.documentElement.lang === 'en' ? '.' : ',');
let procOn = true;
if (!reduce) setInterval(() => { if (curP < 10 && procOn) roll($('vP'), '' + fmtP(Math.max(.01, curP + (Math.random() - .5) * (curP < 1 ? .03 : .3)))); }, 650);
const stageLight = $('stageLight');
/* «микроскоп»: соты клеток; слои воды, льда, пара и влаги включаются по стадиям */
const lensEl = $('lens') || document.createElementNS(NS, 'svg'), lensCap = $('lensCap') || document.createElement('b');
const LCAP = ['вода в клетках', 'кристаллы льда', 'лёд уходит в пар', 'пористый каркас'];
const LSHOW = [['water'], ['ice'], ['ice', 'vap'], []];
const lensG = {};
(() => {
  const S = n => document.createElementNS(NS, n), R = 15, cells = [];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let q = -6; q <= 6; q++) for (let r = -6; r <= 6; r++) {
    const x = R * 1.5 * q, y = R * Math.sqrt(3) * (r + q / 2);
    if (Math.hypot(x, y) < 86) cells.push([x + (rnd() - .5) * 3, y + (rnd() - .5) * 3]);
  }
  const hex = (x, y, k) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i; return (x + Math.cos(a) * R * k).toFixed(1) + ',' + (y + Math.sin(a) * R * k).toFixed(1); }).join(' ');
  const clip = S('clipPath'); clip.id = 'lensClip'; const cc = S('circle'); cc.setAttribute('r', 78); clip.appendChild(cc); lensEl.appendChild(clip);
  ['water', 'ice', 'vap', 'mst', 'wall'].forEach(k => { const g = S('g'); g.setAttribute('clip-path', 'url(#lensClip)'); g.setAttribute('class', k); lensEl.appendChild(g); lensG[k] = g; });
  cells.forEach(([x, y], n) => {
    const w = S('polygon'); w.setAttribute('points', hex(x, y, .93)); lensG.wall.appendChild(w);
    const wa = S('polygon'); wa.setAttribute('points', hex(x, y, .8)); lensG.water.appendChild(wa);
    const ic = S('polygon'); const a0 = rnd() * 6; ic.setAttribute('points', Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i + a0, rr = R * (.35 + rnd() * .25); return (x + Math.cos(a) * rr).toFixed(1) + ',' + (y + Math.sin(a) * rr).toFixed(1); }).join(' ')); lensG.ice.appendChild(ic);
    const v = S('circle'); v.setAttribute('cx', x + (rnd() - .5) * 8); v.setAttribute('cy', y); v.setAttribute('r', 1.3); v.style.animationDelay = (-rnd() * 2.4).toFixed(2) + 's'; lensG.vap.appendChild(v);
    if (n % 3 === 0) { const m = S('circle'); m.setAttribute('cx', x + (rnd() - .5) * 10); m.setAttribute('cy', y + (rnd() - .5) * 10); m.setAttribute('r', 1.4); lensG.mst.appendChild(m); }
  });
  lensG.ice.classList.add('ice'); lensG.vap.classList.add('vap'); lensG.mst.classList.add('mst'); lensG.water.classList.add('water'); lensG.wall.classList.add('wall');
  [...lensG.ice.children].forEach(e => e.setAttribute('class', 'ice')); [...lensG.vap.children].forEach(e => e.setAttribute('class', 'vap'));
  setLens(0);
})();
function setLens(i) {
  for (const k in lensG) if (k !== 'wall') lensG[k].style.opacity = LSHOW[i].includes(k) ? 1 : 0;
  lensG.wall.style.opacity = i === 3 ? 1 : .55;
  if (lensCap.textContent !== LCAP[i]) gsap.fromTo(lensCap, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .6, onStart: () => { lensCap.textContent = LCAP[i]; } });
}
if (!reduce) {
  document.documentElement.classList.add('js-scenes');
  scenes.forEach((s, i) => { if (i) { gsap.set(s.querySelectorAll('.mask>span'), { yPercent: 150 }); gsap.set(s.querySelectorAll('.no,p'), { opacity: 0 }); } });
}
/* табло: каждая цифра - барабан 0-9 */
function roll(el, str) {
  if (el.dataset.v === str) return; el.dataset.v = str;
  if (!el.classList.contains('roll') || el.childElementCount !== str.length || [...str].some((ch, i) => /\d/.test(ch) !== el.children[i].classList.contains('d'))) {
    el.classList.add('roll');
    el.innerHTML = [...str].map(ch => /\d/.test(ch) ? '<span class="d"><span class="s">' + '0123456789'.split('').map(n => '<i>' + n + '</i>').join('') + '</span></span>' : '<span>' + ch + '</span>').join('');
  }
  [...str].forEach((ch, i) => { const c = el.children[i]; if (c.classList.contains('d')) c.firstChild.style.transform = `translateY(${-+ch * 1.15}em)`; else c.textContent = ch; });
}
/* смена стадии: строки уезжают под маску, новые выезжают снизу */
function showScene(idx, prev) {
  if (reduce || prev < 0) return;
  const dir = idx > prev ? 1 : -1, o = scenes[prev], n = scenes[idx];
  gsap.to(o.querySelectorAll('.mask>span'), { yPercent: -150 * dir, duration: .55, ease: 'power3.in', overwrite: true });
  gsap.to(o.querySelectorAll('.no,p'), { opacity: 0, y: -14 * dir, duration: .4, ease: 'power2.in', overwrite: true });
  gsap.fromTo(n.querySelectorAll('.mask>span'), { yPercent: 150 * dir }, { yPercent: 0, duration: 1.1, ease: 'expo.out', delay: .3, overwrite: true });
  gsap.fromTo(n.querySelectorAll('.no,p'), { opacity: 0, y: 18 * dir }, { opacity: 1, y: 0, duration: .9, ease: 'power3.out', delay: .5, stagger: .08, overwrite: true });
}
function ui(p) {
  const s = sample(p), idx = sceneAt(p);
  roll($('vT'), (s.T > .5 ? '+' : s.T < -.5 ? '−' : '') + Math.abs(Math.round(s.T)));
  curP = s.P; roll($('vP'), String(fmtP(s.P)));
  roll($('vM'), idx === 3 ? '0-5' : String(Math.round(s.M)));
  $('vFrom').classList.toggle('on', idx > 1);
  ['gT', 'gM', 'gP'].forEach(g => $(g).classList.toggle('off', !GAUGES[idx].includes(g)));
  /* свет: плавно между соседними стадиями */
  { let k = 0; while (k < STOPS.length - 2 && p > STOPS[k + 1]) k++;
    const t = clamp((p - STOPS[k]) / (STOPS[k + 1] - STOPS[k])), A = LIGHT[k], B = LIGHT[k + 1];
    stageLight.style.setProperty('--light', `rgba(${A.slice(0, 3).map((v, n) => Math.round(lerp(v, B[n], t))).join(',')},${lerp(A[3], B[3], t).toFixed(3)})`); }
  rail.forEach((r, i) => r.style.setProperty('--f', i === 0 ? clamp(p / STOPS[0]) : clamp((p - STOPS[i - 1]) / (STOPS[i] - STOPS[i - 1]))));
  $('gT').classList.toggle('hot', idx === 1 || idx === 2); $('gP').classList.toggle('hot', idx === 2);
  $('gM').classList.toggle('hot', idx === 3);
  if (!LITE) drawTrail(p);
  if (idx !== active) { showScene(idx, active); setLens(idx); active = idx; scenes.forEach((e, i) => e.classList.toggle('on', i === idx)); rail.forEach((e, i) => { e.classList.toggle('on', i <= idx); e.classList.toggle('cur', i === idx); }); }
}

let target = 0, cur = 0, shown = -1, aim = null; /* aim - стадия, к которой едем при доводке */
/* процесс: обычная прокрутка (страница никогда не блокируется), секция закреплена;
   когда прокрутка остановилась, мягко доводим до ближайшей стадии */
{
  const sec = document.getElementById('process'), hint = $('hint');
  const procST = ScrollTrigger.create({ trigger: sec, start: 'top top', end: 'bottom bottom', onToggle: s => { procOn = s.isActive; }, onUpdate: s => { target = aim == null ? s.progress : aim; if (LITE) liteStage(Math.min(3, Math.floor(s.progress * 4))); if (s.progress > .02) hint.classList.remove('on'); },
    onEnter: () => setTimeout(() => { if (procST.progress < .03) hint.classList.add('on'); }, 1200) });
  const yAt = p => procST.start + (procST.end - procST.start) * p;
  const toStop = (i, d) => LITE ? scrollTo({ top: yAt((i + .5) / 4), behavior: 'smooth' }) : lenis ? lenis.scrollTo(yAt(STOPS[i]), { duration: d, easing: t => 1 - Math.pow(1 - t, 3), force: true }) : scrollTo({ top: yAt(STOPS[i]), behavior: 'smooth' });
  let idle = null, snapping = false, snapT = 0, fromP = null, prevF = null, dir = 0, acc = 0;
  /* к какой стадии ведёт жест: f - откуда начали, p - куда докрутили. Чуть вниз - следующая, чуть вверх - предыдущая */
  const pick = (f, p) => {
    const d = f == null ? 0 : p - f;
    let k;
    if (Math.abs(d) < .004) { k = 0; STOPS.forEach((v, i) => { if (Math.abs(v - p) < Math.abs(STOPS[k] - p)) k = i; }); }
    else if (d > 0) { k = STOPS.findIndex(v => v > f + .004); if (k < 0) return -1; const nx = STOPS.findIndex(v => v >= p); if (nx > k && p - STOPS[nx - 1] < (STOPS[nx] - p) * .5) k = nx - 1; else if (nx > k) k = nx; else if (nx < 0) k = STOPS.length - 1; }
    else { k = -1; STOPS.forEach((v, i) => { if (v < f - .004) k = i; }); if (k < 0) return -1; let pv = -1; STOPS.forEach((v, i) => { if (v <= p) pv = i; }); if (pv >= 0 && pv < k) k = (STOPS[pv + 1] - p < (p - STOPS[pv]) * .5) ? pv + 1 : pv; else if (pv < 0) k = 0; }
    return k;
  };
  const along = (f, p) => f == null || !dir ? p : dir > 0 ? Math.max(p, f + .005) : Math.min(p, f - .005);
  const free = () => { aim = null; target = procST.progress; };
  const snap = () => {
    const f = fromP, p0 = procST.progress, p = Math.abs(acc) > (procST.end - procST.start) * .006 ? along(f, p0) : p0; prevF = f; fromP = null; dir = 0; acc = 0;
    if (snapping) return;
    if (reduce || p0 <= 0 || p0 >= 1) return free();
    if ((p < STOPS[0] && (f == null || f >= p)) || (p > STOPS[STOPS.length - 1] && (f == null || f <= p))) return free(); // у краёв даём выйти
    const k = pick(f, p); if (k < 0) return free();
    if (Math.abs(yAt(STOPS[k]) - scrollY) < 3) return free();
    snapping = true; target = aim = STOPS[k]; toStop(k, .85); snapT = setTimeout(() => { snapping = false; free(); }, 900);
  };
  /* жест ещё идёт, а направление уже ясно: картинка сразу едет к стадии, на которой остановится страница */
  const lead = e => {
    const p0 = procST.progress; if (reduce || e.ctrlKey || p0 <= 0 || p0 >= 1 || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    const range = procST.end - procST.start, dy = e.deltaY * (e.deltaMode === 1 ? 33 : 1), nd = Math.sign(dy); if (!nd) return;
    if (snapping) { clearTimeout(snapT); snapping = false; fromP = prevF; } // крутанули ещё раз, не дожидаясь конца доводки
    if (dir && nd !== dir) { acc = 0; fromP = p0; }
    const had = Math.abs(acc) > range * .006; dir = nd; acc += dy; if (Math.abs(acc) <= range * .006) return;
    if (!had && aim != null && fromP === prevF) fromP = aim;
    const p = along(fromP, clamp(((lenis ? lenis.targetScroll : scrollY) - procST.start) / range)), k = pick(fromP, p);
    if (k >= 0) target = aim = STOPS[k];
  };
  if (!LITE) {
  /* жест закончился (нет колеса/касания 140 мс) - сразу доводим, не ждём, пока затухнет инерция */
  let touching = false;
  const arm = () => { clearTimeout(idle); idle = setTimeout(() => { if (!touching) snap(); }, 140); };
  addEventListener('wheel', e => { byTouch = false; if (fromP == null && !snapping) { fromP = procST.progress; prevF = null; } lead(e); arm(); }, { passive: true });
  let byTouch = false;
  addEventListener('touchstart', () => { touching = true; byTouch = true; clearTimeout(snapT); snapping = false; dir = acc = 0; aim = null; fromP = procST.progress; clearTimeout(idle); }, { passive: true });
  const lift = () => { touching = false; arm(); };
  addEventListener('touchend', lift, { passive: true }); addEventListener('touchcancel', lift, { passive: true });
  /* на телефоне ждём, пока страница сама остановится: доводка не спорит с инерцией */
  addEventListener('scroll', () => { if (byTouch && !touching && !snapping) arm(); }, { passive: true });
  addEventListener('keyup', arm);
  if (!lenis) addEventListener('scroll', () => { if (!snapping) arm(); }, { passive: true });
  }
  rail.forEach((r, i) => { r.style.cursor = 'pointer'; r.addEventListener('click', () => toStop(i, 1.2)); });
}
let liteI = -1;
function liteStage(i, force) { if (i === liteI && !force) return; const first = liteI < 0; if (i !== liteI && !first) showStill(i); liteI = i; ui(STOPS[i]); }
if (LITE) { placeStills(); liteStage(0); addEventListener('resize', () => liteStage(liteI, true)); }
else gsap.ticker.add(() => {
  /* кадры идут с ровной скоростью, как видео: не ползут по одному в конце шага и не прыгают в начале */
  const left = target - cur, dt = Math.min(3, gsap.ticker.deltaRatio());
  let v = Math.max(Math.abs(left) * .2, .0045) * dt; if (aim != null) v = Math.min(v, .011 * dt);
  cur = reduce || Math.abs(left) <= v ? target : cur + Math.sign(left) * v;
  if (Math.abs(cur - shown) > .0004 || dirty) { shown = cur; dirty = false; draw(cur); ui(cur); }
});
window.__setP = v => { target = cur = v; dirty = true; };

/* ассортимент - по прайсу от 21.12.2026 и спецификациям от 22 и 24.12.2026 */
const RANGE = [
  ['raspberry', 'Малина', ['целая', '3-5 мм', 'порошок'], '#f4c3d1', 'malina'],
  ['strawberry', 'Клубника', ['целая', '1-5 мм', '5-10 мм', 'слайсы', 'порошок'], '#f7c6c0', 'klubnika'],
  ['blackberry', 'Ежевика', ['целая', '3-5 мм', 'порошок'], '#dccbe6', 'ezhevika'],
  ['cherry', 'Вишня', ['целая', '1-5 мм', 'порошок'], '#efc0c7', 'vishnya'],
  ['blueberry', 'Черника', ['целая', 'порошок'], '#cfd6f0', 'chernika'],
  ['blackcurrant', 'Чёрная смородина', ['целая', 'порошок'], '#d9c9e3', 'chernaya-smorodina'],
  ['redcurrant', 'Красная смородина', ['целая'], '#f6c2c6', 'krasnaya-smorodina'],
  ['seabuckthorn', 'Облепиха', ['целая'], '#fbd8b6', 'oblepiha'],
  ['lingonberry', 'Брусника', ['целая'], '#f2c1c9', 'brusnika'],
  ['cranberry', 'Клюква', ['целая', 'порошок'], '#f3bfc3', 'klyukva'],
  ['apple', 'Яблоко', ['1-5 мм', '5-10 мм', 'порошок'], '#efe7cb', 'yabloko'],
  ['banana', 'Банан', ['1-5 мм', 'слайсы', 'порошок'], '#f6ebbf', 'banan'],
  ['plum', 'Слива', ['порошок'], '#e3cbd8', 'sliva'],
  ['peach', 'Персик', ['1-5 мм'], '#fbd9bd', 'persik'],
  ['apricot', 'Абрикос', ['1-5 мм'], '#fcd3a8', 'abrikos'],
  ['mango', 'Манго', ['1-5 мм'], '#f8e3a6', 'mango']
];
/* предзагрузка вырезок */
const preRange = () => RANGE.forEach(([k]) => Q.add('range', 4, () => { const i = new Image(); i.src = `media/float2/${k}.webp?v=5`; return i; }));
Q.near('range', document.getElementById('range'), '60% 0px');
if (LITE) whenNear(document.getElementById('range'), '200% 0px', preRange); else preRange();
const namesEl = document.getElementById('names'), vit = document.getElementById('vitrine'), showcase = document.getElementById('showcase');
const N = RANGE.length, COPIES = 5, MID = N * 2;
namesEl.innerHTML = Array.from({ length: N * COPIES }, (_, j) => `<li><button type="button" data-j="${j}"${j >= MID && j < MID + N ? '' : ' tabindex="-1" aria-hidden="true"'}>${RANGE[j % N][1]}</button></li>`).join('');
const btns = [...namesEl.querySelectorAll('button')], flyA = document.getElementById('flyA'), flyB = document.getElementById('flyB');
const mod = i => ((i % N) + N) % N;
let vCur = -1, slot = MID, front = flyA, back = flyB, userTook = false;
function show(i) {
  if (i === vCur) return; vCur = i;
  const [k, n, f, tone, slug] = RANGE[i];
  document.getElementById('vOpen').href = `catalog/${slug}/`;
  back.src = `media/float2/${k}.webp?v=5`; back.alt = `${n}, сублимированная`;
  back.classList.add('on'); front.classList.remove('on'); [front, back] = [back, front];
  vit.style.setProperty('--tone', tone);
  if (window.Spin) Spin.show(k, RANGE[(i + 1) % RANGE.length][0]);
  document.getElementById('vName').textContent = n;
  document.getElementById('vChips').innerHTML = f.map(x => `<span>${x}</span>`).join('');
}
/* бесконечная лента: пять одинаковых копий, после каждого шага тихо возвращаемся в среднюю */
const xFor = s => { const li = btns[s].parentElement; return namesEl.parentElement.clientWidth / 2 - (li.offsetLeft + li.offsetWidth / 2); };
function mark() { btns.forEach((b, j) => b.classList.toggle('on', j === slot)); }
function place(anim) {
  mark();
  gsap.to(namesEl, { x: xFor(slot), duration: anim && !reduce ? .8 : 0, ease: 'power3.out', overwrite: true, onComplete: () => {
    const s = MID + mod(slot); if (s !== slot) { slot = s; gsap.set(namesEl, { x: xFor(slot) }); mark(); }
  } });
}
function go(s) {
  /* при быстрых жестах подряд лента не должна добежать до края копий */
  if (s < N || s >= N * 4) { const m = MID + mod(s), k = m - s; gsap.set(namesEl, { x: gsap.getProperty(namesEl, 'x') + xFor(m) - xFor(s) }); s += k; }
  slot = s; show(mod(s)); place(true);
}
const step = d => go(slot + d);
btns.forEach(b => b.addEventListener('click', () => { if (dragged) return; userTook = true; go(+b.dataset.j); }));
document.getElementById('vPrev').addEventListener('click', () => { userTook = true; step(-1); });
document.getElementById('vNext').addEventListener('click', () => { userTook = true; step(1); });
/* свайп пальцем или мышью по всей витрине; вертикальная прокрутка страницы не трогается */
let px = null, py = 0, dragged = false;
showcase.addEventListener('pointerdown', e => { if (e.button) return; px = e.clientX; py = e.clientY; dragged = false; });
addEventListener('pointerup', e => {
  if (px == null) return; const dx = e.clientX - px, dy = e.clientY - py; px = null;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) { dragged = true; userTook = true; step(dx < 0 ? 1 : -1); setTimeout(() => { dragged = false; }, 50); }
});
addEventListener('pointercancel', () => { px = null; });
/* горизонтальный жест трекпада: один жест - один шаг. Хвост инерции только затухает,
   поэтому новый свайп узнаём по паузе, смене направления или новому разгону */
const swp = { last: 0, acc: 0, fired: false, at: 0, dir: 0, peak: 0, low: 0 };
document.getElementById('range').addEventListener('wheel', e => {
  const dx = e.deltaX, ad = Math.abs(dx);
  if (ad <= Math.abs(e.deltaY) * .8) return;
  e.preventDefault();
  const now = performance.now(), fresh = () => { swp.acc = 0; swp.fired = false; };
  if (now - swp.last > 120) fresh();
  swp.last = now;
  if (swp.fired) {
    if (Math.sign(dx) !== swp.dir && ad > 4) fresh();
    else {
      swp.peak = Math.max(swp.peak, ad);
      if (swp.low || ad < swp.peak * .6) {
        swp.low = swp.low ? Math.min(swp.low, ad) : ad;
        if (now - swp.at > 200 && ad > swp.low * 1.6 + 5) fresh();
      }
    }
  }
  if (swp.fired) return;
  swp.acc += dx;
  if (Math.abs(swp.acc) > 20) { swp.fired = true; swp.at = now; swp.dir = Math.sign(swp.acc); swp.peak = ad; swp.low = 0; userTook = true; step(swp.dir); }
}, { passive: false });
/* стрелки ← → листают, когда витрина на экране (не мешают полям формы) */
addEventListener('keydown', e => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
  const r = showcase.getBoundingClientRect(); if (r.bottom < innerHeight * .3 || r.top > innerHeight * .7) return;
  userTook = true; step(e.key === 'ArrowRight' ? 1 : -1); e.preventDefault();
});
show(0); place(false);
document.fonts && document.fonts.ready.then(() => place(false));
let wWas = innerWidth;
addEventListener('resize', e => { if (e.isTrusted && innerWidth === wWas) return; wWas = innerWidth; place(false); });
/* сама листает, пока посетитель не выбрал позицию; только когда витрина на экране */
let inView = false;
ScrollTrigger.create({ trigger: '#showcase', start: 'top 80%', end: 'bottom 20%', onToggle: s => { inView = s.isActive; } });
setInterval(() => { if (inView && !userTook && !reduce) step(1); }, window.Spin ? 6500 : 3200);
/* продукт парит и слегка следует за курсором */
const flies = [flyA, flyB, ...(window.Spin ? [Spin.el] : [])];
flies.forEach(el => el.classList.add('float'));
/* за курсором двигаем общую рамку: если двигать сами фото, у спрятанного слоя навсегда остаётся уменьшенный размер */
const vbox = vit.querySelector('.vimg');
if (!reduce) {
  vit.addEventListener('mousemove', e => { const r = vit.getBoundingClientRect(); const dx = (e.clientX - r.left) / r.width - .5, dy = (e.clientY - r.top) / r.height - .5; gsap.to(vbox, { x: dx * 40, y: dy * 30, rotate: dx * 6, duration: 1.2, ease: 'power3.out', overwrite: 'auto' }); });
  vit.addEventListener('mouseleave', () => gsap.to(vbox, { x: 0, y: 0, rotate: 0, duration: 1.6, ease: 'power3.out' }));
  gsap.from('#namesWrap', { opacity: 0, y: 30, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '#showcase', start: 'top 80%' } });
}

/* применение: строка под курсором показывает свой продукт справа */
{
  const li = [...document.querySelectorAll('#useList li')], im = [...document.querySelectorAll('#useStage img')];
  li.forEach((l, i) => l.addEventListener('mouseenter', () => { li.forEach((x, k) => x.classList.toggle('on', k === i)); im.forEach((x, k) => x.classList.toggle('on', k === i)); }));
}

/* структура: настоящий ролик разлома малины, разобранный на кадры */
const BR = { src: i => `media/crackf/c${String(i + 1).padStart(4, '0')}.webp?v=3`, n: (window.BRK || {}).n || 0, first: 'media/crackf/first.webp?v=2', anim: 'media/crackf/anim.webp?v=2', hold: .12 };
if (reduce) { const im = new Image(); im.alt = ''; im.src = BR.src(BR.n - 1); document.getElementById('brk').replaceWith(im); }
if (!reduce) {
  {
  /* разлом по прокрутке: настоящий ролик в замедлении, кадры листаются скроллом */
  const B = BR, bc = document.getElementById('brk'), bx = bc.getContext('2d'), bf = [];
  const bload = i => { if (bf[i] || i < 0 || i >= B.n) return null; const im = new Image(); im.decoding = 'async'; im.src = B.src(i); bf[i] = im; im.onload = () => { im.ok = true; if (bShown !== bLast || Math.abs(i - bLast) < Math.abs(bReal - bLast)) bDraw(bLast); }; return im; };
  const bAll = () => [[6, 6], [3, 6.5], [1, 8]].forEach(([st, p]) => { for (let i = 0; i < B.n; i += st) Q.add('brk', p, () => bload(i)); });
  if (LITE) {
    /* телефон: ягода ломается один раз сама, когда доехала до середины экрана */
    const im = new Image(); im.alt = ''; im.src = B.first; bc.after(im); bc.hidden = true;
    let url = null, seen = false;
    const play = () => { if (url && seen) { im.src = url; url = null; } };
    whenNear(im, '350% 0px', () => fetch(B.anim).then(r => r.blob()).then(b => { url = URL.createObjectURL(b); play(); }).catch(() => {}));
    whenNear(im, '-35% 0px', () => { seen = true; play(); });
  } else {
    /* целая ягода и опорные кадры идут раньше остальных: даже при быстрой прокрутке место не пустует */
    [0, B.n - 1, 11, 22, 33, 44, 55, 66, 77].forEach(i => Q.add('brk', 3, () => bload(i)));
    Q.near('brk', bc, '80% 0px');
    whenNear(bc, '300% 0px', bAll);
  } /* кадры берём на подходе, чтобы не мешать первому экрану и процессу */
  let bShown = -1, bLast = 0, bReal = 1e3; /* bReal - кадр, который на холсте на самом деле */
  function bDraw(i) {
    bLast = i; let im = bf[i];
    if (!im || !im.ok) { for (let d = 1; d < B.n; d++) { im = bf[i - d]; if (im && im.ok) break; im = bf[i + d]; if (im && im.ok) break; } }
    if (!im || !im.ok) return;
    const d = Math.min(1.5, devicePixelRatio || 1), W = Math.round(bc.clientWidth * d), H = Math.round(bc.clientHeight * d);
    if (bc.width !== W || bc.height !== H) { bc.width = W; bc.height = H; }
    bx.clearRect(0, 0, W, H); bx.drawImage(im.bmp || im, 0, 0, W, H); bShown = i; bReal = bf.indexOf(im);
  }
  if (!LITE) ScrollTrigger.create({ trigger: '.st-media', start: 'center 88%', end: 'center 44%', scrub: .5, onUpdate: s => {
    /* сначала ягода целая, дальше она крошится и половинки расходятся в темпе прокрутки */
    const p = Math.max(0, (s.progress - B.hold) / (1 - B.hold)), i = Math.min(B.n - 1, Math.round(p * (B.n - 1)));
    if (i !== bShown) bDraw(i);
  } });
  if (!LITE) addEventListener('resize', () => { bShown = -1; bDraw(bLast); });
  }
  gsap.from('.lead', { opacity: 0, y: 30, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.lead', start: 'top 88%' } });
  document.querySelectorAll('[data-count]').forEach(n => {
    const to = +n.dataset.count, pre = n.dataset.prefix || '', suf = n.dataset.suffix || '', o = { v: 0 };
    gsap.to(o, { v: to, duration: 1.8, ease: 'power2.out', scrollTrigger: { trigger: n, start: 'top 90%' }, onUpdate: () => { n.textContent = pre + Math.round(o.v) + suf; } });
  });
  gsap.from('#useList li', { opacity: 0, y: 30, duration: 1, ease: 'power3.out', stagger: .1, scrollTrigger: { trigger: '#useList', start: 'top 85%' } });
  /* финал: буквы названия поднимаются одна за другой, вордмарк растянут на всю ширину */
  gsap.from('.wm>span', { yPercent: 105, duration: 1.4, ease: 'expo.out', stagger: .07, scrollTrigger: { trigger: '.wordmark', start: 'top 92%' } });
  /* производство */
  gsap.from('.spec-list div', { opacity: 0, y: 24, duration: .9, ease: 'power3.out', stagger: .07, scrollTrigger: { trigger: '.spec-list', start: 'top 85%' } });
  /* карта: контур области прорисовывается, затем появляются реки и Елец */
  const mtl = gsap.timeline({ scrollTrigger: { trigger: '.map', start: 'top 150%' } }).timeScale(2);
  mtl.fromTo('.m-reg', { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 2.2, ease: 'power2.inOut' })
     .from('.m-fill', { opacity: 0, duration: 1 }, .8)
     .from('.m-riv', { opacity: 0, duration: 1, stagger: .08 }, 1.2)
     .from('.m-city', { opacity: 0, duration: .6 }, 1.6)
     .from('.m-el', { scale: 0, transformOrigin: '50% 50%', duration: .8, ease: 'back.out(2.5)' }, 1.8);
  gsap.from('.fact', { opacity: 0, y: 40, duration: 1, ease: 'power3.out', stagger: .12, scrollTrigger: { trigger: '.facts', start: 'top 85%' } });
  /* форматы */
  gsap.from('.fmt', { opacity: 0, y: 70, scale: .9, duration: 1.2, ease: 'power3.out', stagger: .14, scrollTrigger: { trigger: '.formats', start: 'top 82%' } });
  /* магнитная кнопка */
  const btn = document.querySelector('.btn');
  btn.addEventListener('mousemove', e => { if (btn.dataset.gone) return; const r = btn.getBoundingClientRect(); gsap.to(btn, { x: (e.clientX - r.left - r.width / 2) * .35, y: (e.clientY - r.top - r.height / 2) * .35, duration: .5, ease: 'power3.out' }); });
  btn.addEventListener('mouseleave', () => gsap.to(btn, { x: 0, y: 0, duration: .9, ease: 'elastic.out(1,.4)' }));
}

/* ───── заявка: ягода взрывается и становится формой ───── */
(() => {
  const btn = document.getElementById('berryBtn'), form = document.getElementById('rfq'), done = document.getElementById('rfqDone');
  const FRUITS = ['Малина', 'Клубника', 'Ежевика', 'Вишня', 'Черника', 'Чёрная смородина', 'Красная смородина', 'Облепиха', 'Брусника', 'Клюква', 'Яблоко', 'Банан', 'Слива', 'Персик', 'Абрикос', 'Манго'];
  const FORMS = ['Целые', 'Слайсы', 'Кусочки', 'Порошок'];
  const chips = (el, list) => { el.innerHTML = list.map(x => `<button type="button" aria-pressed="false">${x}</button>`).join(''); el.addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); }); };
  chips(document.getElementById('pickFruit'), FRUITS); chips(document.getElementById('pickForm'), FORMS);

  /* запасной вариант, если ролик взрыва не загрузился: мягкое облачко пудры */
  function puff(img) {
    const r = img.getBoundingClientRect(), p = document.createElement('div'); p.className = 'puff';
    p.style.cssText = `left:${r.left + r.width / 2 + scrollX}px;top:${r.top + r.height / 2 + scrollY}px;width:${r.width * 1.6}px`; document.body.appendChild(p);
    gsap.fromTo(p, { xPercent: -50, yPercent: -50, scale: .4, opacity: .8 }, { scale: 1.3, opacity: 0, duration: 1.1, ease: 'power2.out', onComplete: () => p.remove() });
  }

  function openForm() {
    if (btn.dataset.gone) return; btn.dataset.gone = '1'; btn.setAttribute('aria-expanded', 'true');
    const img = btn.querySelector('.btn-berry'), br = btn.getBoundingClientRect();
    gsap.killTweensOf(btn);
    /* первый кадр ролика - та же малина на том же месте, поэтому кнопку убираем мгновенно, без растворения */
    const film = !reduce && window.Burst && Burst.play(img, () => { gsap.set(btn, { opacity: 0, x: 0, y: 0 }); });
    if (!film) { if (!reduce) puff(img); gsap.to(btn, { x: 0, y: 0, scale: 1.12, opacity: 0, duration: reduce ? 0 : .18, ease: 'power2.out' }); }
    /* раскрытие формы не ждёт окончания анимации ягоды */
    setTimeout(() => {
      btn.style.display = 'none'; form.hidden = false; form.closest('.cta').classList.add('open');
      /* форма вырастает из точки, где была ягода */
      const fr = form.getBoundingClientRect();
      form.style.transformOrigin = `${br.left + br.width / 2 - fr.left}px ${br.top + br.height / 2 - fr.top}px`;
      if (!reduce) {
        gsap.fromTo(form, { opacity: 0, scale: .35, filter: 'blur(14px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 1, ease: 'expo.out', delay: .12 });
        gsap.fromTo(form.querySelectorAll('.rfq-head,.field,.rfq-foot'), { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .7, ease: 'power3.out', stagger: .05, delay: .35 });
      }
      setTimeout(() => document.getElementById('fCompany').focus({ preventScroll: true }), reduce ? 0 : 700);
    }, reduce ? 0 : film ? 620 : 170);
  }
  btn.addEventListener('click', openForm);
  /* пришли из каталога: продукт и формат уже выбраны, форма открывается сама */
  const from = new URLSearchParams(location.search), fr = RANGE.find(x => x[0] === from.get('p'));
  if (fr) {
    const press = (id, i) => { const b = document.getElementById(id).children[i]; if (b) b.setAttribute('aria-pressed', 'true'); };
    press('pickFruit', FRUITS.indexOf(fr[1])); press('pickForm', ['whole', 'slices', 'pieces', 'powder'].indexOf(from.get('f')));
    addEventListener('load', () => setTimeout(() => { const el = document.getElementById('contact'); if (lenis) lenis.scrollTo(el, { immediate: true, force: true }); else el.scrollIntoView(); history.replaceState(null, '', location.pathname); setTimeout(openForm, 900); }, 200));
  }
  /* «Запросить образцы» в шапке ведёт к заявке и сразу раскрывает форму */
  document.querySelectorAll('a[href="#contact"]').forEach(a => a.addEventListener('click', () => setTimeout(openForm, 1500)));

  document.getElementById('rfqClose').addEventListener('click', () => {
    form.hidden = true; form.closest('.cta').classList.remove('open'); btn.style.display = ''; delete btn.dataset.gone; btn.setAttribute('aria-expanded', 'false');
    gsap.fromTo(btn, { scale: .6, opacity: 0 }, { scale: 1, opacity: 1, duration: .8, ease: 'back.out(1.6)' }); btn.focus({ preventScroll: true });
  });

  form.addEventListener('submit', e => {
    e.preventDefault(); let ok = true;
    ['fCompany', 'fContact'].forEach(id => { const el = document.getElementById(id), bad = !el.value.trim(); el.closest('.field').classList.toggle('err', bad); if (bad && ok) { ok = false; el.focus({ preventScroll: true }); } });
    if (!ok) return;
    /* концепт: заявка никуда не отправляется — показываем подтверждение */
    gsap.to(form, { opacity: 0, scale: .96, duration: .35, ease: 'power2.in', onComplete: () => { form.hidden = true; done.hidden = false; if (!reduce) gsap.fromTo(done, { opacity: 0, scale: .9 }, { opacity: 1, scale: 1, duration: .8, ease: 'expo.out' }); } });
  });
  form.querySelectorAll('input').forEach(el => el.addEventListener('input', () => el.closest('.field').classList.remove('err')));
})();

/* ───── RU / EN ───── */
(() => {
  const EN = window.EN || {}, ru = new WeakMap(), ATTR = ['aria-label', 'placeholder', 'alt'];
  let lang = localStorage.getItem('lang') === 'en' ? 'en' : 'ru', busy = false;
  const tr = s => {
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/), core = m[2].replace(/\u00a0/g, ' ');
    let t = EN[core];
    if (t == null && /\d\s?мм$/.test(core)) t = core.replace('мм', 'mm');
    if (t == null && /, сублимированная$/.test(core)) { const f = EN[core.replace(/, сублимированная$/, '')]; if (f) t = 'Freeze-dried ' + f.toLowerCase(); }
    return t == null ? s : m[1] + t.replace(/ (%|kg|°C|mm)/g, '\u00a0$1') + m[3];
  };
  const skip = n => n.parentElement && n.parentElement.closest('script,style,#statement');
  function apply(root) {
    busy = true;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      if (skip(n) || !/\S/.test(n.textContent)) continue;
      if (lang === 'en') { if (!ru.has(n) || tr(ru.get(n)) !== n.textContent && n.textContent !== ru.get(n)) ru.set(n, n.textContent); const t = tr(ru.get(n)); if (n.textContent !== t) n.textContent = t; }
      else if (ru.has(n) && n.textContent !== ru.get(n)) n.textContent = ru.get(n);
    }
    (root.querySelectorAll ? root : document).querySelectorAll('[aria-label],[placeholder],[alt]').forEach(e => ATTR.forEach(a => {
      if (!e.hasAttribute(a)) return; const k = 'ru' + a.replace(/-./g, x => x[1].toUpperCase()).replace(/^./, c => c.toUpperCase());
      if (!(k in e.dataset)) e.dataset[k] = e.getAttribute(a);
      e.setAttribute(a, lang === 'en' ? tr(e.dataset[k]) : e.dataset[k]);
    }));
    busy = false;
  }
  const TITLE_RU = document.title;
  function set(l) {
    lang = l; localStorage.setItem('lang', l);
    document.documentElement.lang = l;
    document.title = l === 'en' ? tr(TITLE_RU) : TITLE_RU;
    buildStatement(l === 'en' ? tr(ST_RU) : ST_RU);
    apply(document.body);
    btn.classList.toggle('en', l === 'en'); btn.setAttribute('aria-checked', l === 'en');
    btn.setAttribute('aria-label', l === 'en' ? 'Русская версия' : 'English version');
    railEnds = null; dirty = true; ScrollTrigger.refresh(); dispatchEvent(new Event('resize'));
  }
  /* текст, который скрипты меняют позже (витрина, «микроскоп», заявка), переводится на лету */
  new MutationObserver(ms => { if (busy || lang !== 'en') return; ms.forEach(m => { if (m.type === 'characterData') apply(m.target.parentElement || document.body); else m.addedNodes.forEach(n => apply(n.nodeType === 3 ? n.parentElement : n)); }); })
    .observe(document.body, { subtree: true, childList: true, characterData: true });
  const btn = document.getElementById('langBtn');
  btn.addEventListener('click', () => set(lang === 'en' ? 'ru' : 'en'));
  if (lang === 'en') set('en');
})();

/* фоновое видео. В режиме энергосбережения iOS запрещает автозапуск видео - тогда показываем ролик как картинку.
   Когда первый экран прокручен, движение останавливаем, чтобы не грузить телефон */
(() => {
  const v = document.getElementById('heroVideo'); if (!v) return;
  const box = v.parentElement; let vis = true, anim = null;
  v.muted = true; v.defaultMuted = true;
  const drop = () => { if (anim) { anim.remove(); anim = null; } };
  /* Safari умеет показывать mp4 как обычную картинку: тот же плавный ролик без разрешения на автозапуск.
     Если и это не вышло - неподвижный кадр, который медленно плывёт средствами видеочипа */
  const fallback = () => {
    if (!LITE || reduce || anim || !vis) return;
    const a = anim = new Image(); a.className = 'hero-anim'; a.alt = '';
    a.onerror = () => { a.onerror = null; a.src = 'media/film/hero.jpg?v=1'; a.classList.add('still'); };
    a.src = 'media/film/hero-m.mp4?v=1'; v.after(a);
  };
  const go = () => { if (!vis || filmOn) return; const p = v.play(); if (p && p.then) p.then(drop, e => { if (e && e.name === 'NotAllowedError') fallback(); }); };
  go();
  /* видео не успевает грузиться: одна пауза, пока не накопится запас, вместо десятков мелких остановок */
  let hold = 0;
  v.addEventListener('waiting', () => { if (hold || !vis || v.seeking || Q.fed()) return; v.pause(); const t = performance.now(); hold = setInterval(() => { if (vis && !Q.fed() && performance.now() - t < 8000) return; clearInterval(hold); hold = 0; go(); }, 200); });
  const kick = () => { if (v.paused && !hold) go(); };
  ['touchend', 'click'].forEach(e => addEventListener(e, kick, { passive: true }));
  v.addEventListener('canplay', kick); addEventListener('load', kick);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) go(); });
  /* вернуть ролик может только прокрутка к началу: в самом низу страницы ScrollTrigger тоже считает себя неактивным */
  const show = on => { if (on === vis) return; vis = on; box.style.visibility = on ? '' : 'hidden'; if (on) go(); else { v.pause(); drop(); } };
  ScrollTrigger.create({ trigger: '.hero', start: '95% top', end: 'max', onEnter: () => show(false), onLeaveBack: () => show(true), onRefresh: s => show(s.scroll() < s.start) });
})();
})();

/* повторный заход: картинки и ролики берутся с устройства, а не из сети (sw.js) */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || /[?&]sw/.test(location.search))) navigator.serviceWorker.register('sw.js').catch(() => {});
