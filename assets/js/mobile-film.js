/* The mobile film.

   Three shots, straight from the reference plates: a studio orbit around the driver
   (references 1 and 2, which are one continuous move), then the night circuit dolly
   that ends beside the Formula 4 (reference 3). It opens the page on a phone and the
   rest of the site follows it. The finger is the playhead — scrolling forward rolls
   the footage, scrolling back rewinds it, and no frame is ever played on a timer.

   The scroll length of each act lives in CSS, sized from its frame count, so the
   scrub rate is the same in every shot; this file only reads back what it costs. */

import { FrameSequence, fitCanvas, PHONE_QUERY } from './scrub.js';

const FRAME_RATIO = 612 / 1088;

/* The orbit and the circuit are different shots, so their join is a dissolve
   rather than a cut: the last frame of the orbit rests while the circuit rolls in
   beneath it. A hard cut from a white studio to a night sky would read as a flash. */
const DISSOLVE = 22;

const COUNTS = { 'film-orbit': 182, 'film-circuit': 241 };

const film = document.getElementById('mfilm');
const stage = document.getElementById('mfilmStage');
const canvas = document.getElementById('mfilmCanvas');
const ctx = canvas.getContext('2d', { alpha: false });
const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function parseHex(s) {
  return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
}

const acts = [...document.querySelectorAll('.mfilm__act')].map((el) => ({
  el,
  seq: el.dataset.seq,
  from: +el.dataset.from,
  to: +el.dataset.to,
  rgb: parseHex(el.dataset.bg),
}));

const seqs = new Map();
function seqFor(dir) {
  if (!seqs.has(dir)) seqs.set(dir, new FrameSequence({ dir, count: COUNTS[dir] }));
  return seqs.get(dir);
}

/* The plates are portrait and a phone is not always held upright. Where the screen
   is wider than the shot, cover-fit would throw the top and bottom of the frame
   away, so the film switches to contain and lets the studio or the night sky fill
   the bars instead. Nothing from the references is ever cropped out. */
function fitMode(w, h) {
  return w / h > FRAME_RATIO ? 'contain' : 'cover';
}

function blend(a, b, t) {
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
}

const themeColor = document.querySelector('meta[name="theme-color"]');
const siteTheme = themeColor?.getAttribute('content') ?? '';

/* The bars the browser draws around the film follow the shot, so a night circuit
   does not sit under a white status bar. Only the stage is painted, never the body:
   below the film the page keeps its own paper. When the film leaves the screen the
   status bar returns to the site's own tint. */
let onScreen = true;
function setBackdrop(bg) {
  if (!onScreen) return;
  if (bg === paint.bg) return;
  paint.bg = bg;
  stage.style.backgroundColor = bg;
  themeColor?.setAttribute('content', bg);
}

new IntersectionObserver(([e]) => {
  onScreen = e.isIntersecting;
  if (!onScreen && siteTheme) themeColor?.setAttribute('content', siteTheme);
}, { threshold: 0 }).observe(film);

/* Walk the acts in order: a finished one pins the footage to its last frame, the
   first partly scrolled one owns the interpolated value. Polled from the live
   geometry every frame, so a fast flick that lands past an act still resolves. */
function locate() {
  let t = acts[0].from;
  let idx = 0;
  for (let k = 0; k < acts.length; k++) {
    const a = acts[k];
    const r = a.el.getBoundingClientRect();
    if (!r.height) continue;
    const p = Math.max(0, Math.min(1, -r.top / r.height));
    if (p >= 1) { t = a.to; idx = k; }
    else if (p > 0) { t = a.from + (a.to - a.from) * p; idx = k; break; }
    else break;
  }
  return { t, idx };
}

let target = acts[0].from;
let shown = target;
let owner = acts[0];
let ownerIdx = 0;
let lastSeq = owner.seq;
let lastI = -1;
let lastD = 1;
let force = true;
let primed = false;
let running = false;
const paint = { w: 0, h: 0, mode: '', bg: '' };
let lastT = performance.now();

function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);

  /* Time-based approach, not a per-frame factor: a fixed lerp converges twice as
     fast on a 120Hz phone, so the frame would trail the thumb by a different
     amount on every device. */
  const dt = Math.min((now - lastT) / 1000, 0.1);
  lastT = now;

  const at = locate();
  ownerIdx = at.idx;
  owner = acts[ownerIdx];
  target = at.t;

  /* A reload in the middle of the film restores the scroll position. The playhead
     starts where that scroll is, rather than running the footage to catch up. */
  if (!primed) { primed = true; shown = target; force = true; }

  /* Two shots are different frame spaces, so crossing from one to the other snaps
     to where the scroll says we are instead of scrubbing backwards through the
     outgoing sequence. */
  if (owner.seq !== lastSeq) { lastSeq = owner.seq; shown = target; force = true; }

  const k = prefersReduced ? 1 : 1 - Math.exp(-13 * dt);
  shown += (target - shown) * k;
  if (Math.abs(target - shown) < 0.02) shown = target;

  const { w, h } = fitCanvas(canvas, ctx);
  const mode = fitMode(w, h);
  const i = Math.max(1, Math.min(owner.to, Math.round(shown)));
  const prev = ownerIdx > 0 && acts[ownerIdx - 1].seq !== owner.seq ? acts[ownerIdx - 1] : null;
  const d = prev ? Math.min(1, Math.max(0, (shown - owner.from) / DISSOLVE)) : 1;
  const e = d * d * (3 - 2 * d);

  if (!force && i === lastI && d === lastD && mode === paint.mode && w === paint.w && h === paint.h) return;

  const bg = prev ? blend(prev.rgb, owner.rgb, e) : `rgb(${owner.rgb.join(',')})`;
  if (mode === 'contain') {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }
  setBackdrop(bg);

  const dir = lastI < 0 || i >= lastI ? 1 : -1;
  const seq = seqFor(owner.seq);
  let ok;
  if (d < 1) {
    seqFor(prev.seq).paint(ctx, prev.to, w, h, mode);
    ctx.globalAlpha = e;
    ok = seq.render(ctx, i, w, h, dir, mode);
    ctx.globalAlpha = 1;
  } else {
    ok = seq.render(ctx, i, w, h, dir, mode);
  }

  paint.w = w;
  paint.h = h;
  paint.mode = mode;
  lastI = ok ? i : -1;
  lastD = d;
  force = false;
  canvas.dataset.frame = i;
  canvas.dataset.seq = owner.seq;
}

function start() {
  if (running) return;
  running = true;
  primed = false;
  lastT = performance.now();
  requestAnimationFrame(frame);
}

function stop() {
  running = false;
  for (const s of seqs.values()) s.destroy();
  seqs.clear();
  lastI = -1;
}

/* The opening plate is decoded before the first paint so the film never starts on an
   empty canvas; after that the loop reads the scroll and never shows a blank frame. */
seqFor(acts[0].seq).ready(acts[0].from).then(() => {
  const { w, h } = fitCanvas(canvas, ctx);
  paint.w = w;
  paint.h = h;
  paint.mode = fitMode(w, h);
  stage.style.backgroundColor = `rgb(${acts[0].rgb.join(',')})`;
  seqFor(acts[0].seq).render(ctx, acts[0].from, w, h, 1, paint.mode);
  start();
});

/* Below the phone breakpoint the acts collapse to zero height, so the scrubber has
   nothing to read. Crossing back releases its decoders instead of letting them spin
   on a hidden canvas, and the desktop page the window has become keeps running. */
window.matchMedia(PHONE_QUERY).addEventListener('change', (e) => {
  if (e.matches) start();
  else stop();
});
