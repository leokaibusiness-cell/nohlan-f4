import { FrameSequence, fitCanvas, isMobile } from './scrub.js';

gsap.registerPlugin(ScrollTrigger);

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ *
 * Sticky frame sequences
 * Each chapter declares the frame range it must land on, so the camera
 * stays locked to the copy no matter how tall a chapter renders.
 * ------------------------------------------------------------------ */

function mountSequence(canvasEl, seqEl, { dir, count }) {
  const ctx = canvasEl.getContext('2d', { alpha: false });
  const seq = new FrameSequence({ dir, count });
  const chapters = [...seqEl.querySelectorAll('[data-frame-start]')].map(el => ({
    el,
    from: +el.dataset.frameStart,
    to: +el.dataset.frameEnd,
  }));

  let target = chapters[0].from;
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
    for (const c of chapters) {
      const p = c.st.progress;
      if (p >= 1) t = c.to;
      else if (p > 0) { t = c.from + (c.to - c.from) * p; break; }
      else break;
    }
    target = t;
  }

  ScrollTrigger.create({
    trigger: seqEl,
    start: 'top bottom',
    end: 'bottom top',
    onToggle(self) {
      visible = self.isActive;
      if (visible) seq.preload(Math.round(target), 1);
    },
  });

  let lastI = 0;
  function frame() {
    requestAnimationFrame(frame);
    recompute();
    if (!visible) return;
    const { w, h } = fitCanvas(canvasEl, ctx);
    const ease = prefersReduced ? 1 : 0.22;
    shown += (target - shown) * ease;
    if (Math.abs(target - shown) < 0.02) shown = target;
    const i = Math.max(1, Math.min(count, Math.round(shown)));
    const dir = i >= lastI ? 1 : -1;
    lastI = i;
    canvasEl.dataset.frame = i;
    seq.render(ctx, i, w, h, dir);
  }

  // First paint: block on the opening frame so there is never a blank canvas.
  seq.ready(chapters[0].from).then(() => {
    shown = target = chapters[0].from;
    const { w, h } = fitCanvas(canvasEl, ctx);
    seq.render(ctx, shown, w, h, 1);
    requestAnimationFrame(frame);
  });

  window.addEventListener('resize', () => {
    const { w, h } = fitCanvas(canvasEl, ctx);
    seq.render(ctx, Math.round(shown), w, h, 1);
  });

  return seq;
}

/* ------------------------------------------------------------------ *
 * Boot
 * ------------------------------------------------------------------ */

document.documentElement.classList.add('js');

const story = mountSequence(
  document.getElementById('storyCanvas'),
  document.getElementById('story'),
  { dir: isMobile ? 'story-m' : 'story', count: 179 },
);

const milestones = mountSequence(
  document.getElementById('milestoneCanvas'),
  document.getElementById('milestones'),
  { dir: isMobile ? 'milestones-m' : 'milestones', count: 121 },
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

/* Smooth in-page navigation without fighting ScrollTrigger. */
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const el = document.querySelector(a.getAttribute('href'));
    if (!el) return;
    e.preventDefault();
    const top = el.getBoundingClientRect().top + window.scrollY - 8;
    window.scrollTo({ top, behavior: prefersReduced ? 'auto' : 'smooth' });
  });
});

window.addEventListener('beforeunload', () => { story.destroy(); milestones.destroy(); });
