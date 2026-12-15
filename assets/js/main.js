import { FrameSequence, fitCanvas, isMobile, PHONE_QUERY } from './scrub.js';

gsap.registerPlugin(ScrollTrigger);

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ *
 * Sticky frame sequences
 * Each chapter declares the frame range it must land on, so the camera
 * stays locked to the copy no matter how tall a chapter renders.
 * ------------------------------------------------------------------ */

const FRAME_COUNTS = {
  story: 179,
  milestones: 121,
};

/* A phone streams the reduced encodes of the same two sequences. The frame numbers
   are identical, so every chapter's declared range still maps to the same camera
   position — only the pixels cost less. */
const FOLDER = isMobile
  ? { story: 'story-m', milestones: 'milestones-m' }
  : { story: 'story', milestones: 'milestones' };

function mountSequence(canvasEl, seqEl, fallbackDir) {
  const ctx = canvasEl.getContext('2d', { alpha: false });
  const seqs = new Map();
  const sourceFor = (dir) => {
    if (!seqs.has(dir)) seqs.set(dir, new FrameSequence({ dir: FOLDER[dir], count: FRAME_COUNTS[dir] }));
    return seqs.get(dir);
  };

  const chapters = [...seqEl.querySelectorAll('[data-frame-start]')].map((el) => ({
    el,
    dir: fallbackDir,
    count: FRAME_COUNTS[fallbackDir],
    from: +el.dataset.frameStart,
    to: +el.dataset.frameEnd,
  }));

  let active = chapters[0];
  let target = active.from;
  let shown = 0;
  let visible = false;

  chapters.forEach((c) => {
    c.st = ScrollTrigger.create({ trigger: c.el, start: 'top top', end: 'bottom top' });
  });

  /* Walk the chapters in order: finished ones pin the frame to their end,
     the first partially scrolled chapter owns the interpolated value.
     Progress is polled from ScrollTrigger rather than cached in onUpdate so a
     fast scroll that lands past a chapter's end still resolves to its last frame. */
  function recompute() {
    let t = chapters[0].from;
    let owner = chapters[0];
    for (const c of chapters) {
      const p = c.st.progress;
      if (p >= 1) { t = c.to; owner = c; }
      else if (p > 0) { t = c.from + (c.to - c.from) * p; owner = c; break; }
      else break;
    }
    target = t;
    active = owner;
  }

  ScrollTrigger.create({
    trigger: seqEl,
    start: 'top bottom',
    end: 'bottom top',
    onToggle(self) {
      visible = self.isActive;
      if (visible) sourceFor(active.dir).preload(Math.round(target), 1);
    },
  });

  let lastI = 0;
  let lastT = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    /* Time-based approach instead of a fixed per-frame factor: a per-frame lerp
       converges twice as fast on a 120Hz phone as on a 60Hz one, so the frame
       would lag the thumb by a different amount on every device. */
    const dt = Math.min((now - lastT) / 1000, 0.1);
    lastT = now;
    recompute();
    if (!visible) { shown = target; return; }
    const { w, h } = fitCanvas(canvasEl, ctx);
    const k = prefersReduced ? 1 : 1 - Math.exp(-13 * dt);
    shown += (target - shown) * k;
    if (Math.abs(target - shown) < 0.02) shown = target;
    const i = Math.max(1, Math.min(active.count, Math.round(shown)));
    const dir = i >= lastI ? 1 : -1;
    lastI = i;
    canvasEl.dataset.frame = i;
    canvasEl.dataset.seq = active.dir;
    sourceFor(active.dir).render(ctx, i, w, h, dir);
  }

  // First paint: block on the opening frame so there is never a blank canvas.
  sourceFor(chapters[0].dir).ready(chapters[0].from).then(() => {
    shown = target = chapters[0].from;
    const { w, h } = fitCanvas(canvasEl, ctx);
    sourceFor(chapters[0].dir).render(ctx, shown, w, h, 1);
    requestAnimationFrame(frame);
  });

  window.addEventListener('resize', () => {
    const { w, h } = fitCanvas(canvasEl, ctx);
    sourceFor(active.dir).render(ctx, Math.round(shown), w, h, 1);
  });

  return { destroy() { for (const s of seqs.values()) s.destroy(); } };
}

/* ------------------------------------------------------------------ *
 * Boot
 * ------------------------------------------------------------------ */

document.documentElement.classList.add('js');

const story = mountSequence(
  document.getElementById('storyCanvas'),
  document.getElementById('story'),
  'story',
);

const milestones = mountSequence(
  document.getElementById('milestoneCanvas'),
  document.getElementById('milestones'),
  'milestones',
);

/* The nav and page invert for the dark cinematic act, then reset after it. */
ScrollTrigger.create({
  trigger: '#milestones',
  start: 'top 55%',
  end: 'bottom 55%',
  onToggle(self) { document.body.classList.toggle('theme-dark', self.isActive); },
});

/* Editorial reveals. */
gsap.utils.toArray('.reveal').forEach((el) => {
  gsap.fromTo(el,
    { y: prefersReduced ? 0 : 34, opacity: prefersReduced ? 1 : 0 },
    {
      y: 0,
      opacity: 1,
      duration: prefersReduced ? 0.01 : 0.95,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 86%' },
    });
});

/* Roadmap: the car travels the full length of the timeline as the section scrolls. */
const rail = document.querySelector('.roadmap__rail');
if (rail && !prefersReduced) {
  gsap.fromTo('.roadmap__car',
    { x: 0 },
    {
      x: () => Math.max(0, rail.clientWidth - document.querySelector('.roadmap__car').offsetWidth),
      ease: 'none',
      scrollTrigger: { trigger: '.roadmap__track', start: 'top 82%', end: 'bottom 70%', scrub: 0.6, invalidateOnRefresh: true },
    });
  gsap.fromTo('.roadmap__milestone',
    { opacity: 0, y: 26 },
    {
      opacity: 1, y: 0, stagger: 0.12, duration: 0.7, ease: 'power2.out',
      scrollTrigger: { trigger: '.roadmap__rail', start: 'top 80%' },
    });
}

/* Smooth in-page navigation without fighting ScrollTrigger. On a phone the bar is a
   frosted overlay, so a landing has to clear it; a desktop keeps its own offset. */
const phone = window.matchMedia(PHONE_QUERY);
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const el = document.querySelector(a.getAttribute('href'));
    if (!el) return;
    e.preventDefault();
    const inset = phone.matches
      ? parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 0
      : 0;
    const top = el.getBoundingClientRect().top + window.scrollY - inset - 8;
    window.scrollTo({ top, behavior: prefersReduced ? 'auto' : 'smooth' });
  });
});

/* The phone navigation folds into a sheet; the links stay inline on a desktop, where
   the burger is display:none and can never be reached. */
const burger = document.getElementById('navBurger');
const scrim = document.getElementById('navScrim');
if (burger && scrim) {
  const setMenu = (open) => {
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  burger.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  scrim.addEventListener('click', () => setMenu(false));
  document.querySelectorAll('#navLinks a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
}

window.addEventListener('beforeunload', () => { story.destroy(); milestones.destroy(); });
