import { createStage, runStage } from './scene3d.js';

const supportsWebGL = (() => {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
})();

function lazyInit(target, factory) {
  const io = new IntersectionObserver((entries) => {
    if (entries.some(e => e.isIntersecting)) {
      io.disconnect();
      Promise.resolve().then(factory).catch((err) => {
        console.warn('[nohlan] 3D stage failed', err);
        fallback(target, '3D preview unavailable.');
      });
    }
  }, { rootMargin: '35% 0px' });
  io.observe(target);
}

function fallback(canvas, msg) {
  const wrap = canvas.parentElement;
  wrap.classList.add('is-fallback');
  canvas.style.display = 'none';
  const note = document.createElement('p');
  note.className = 'stage__fallback';
  note.textContent = msg;
  wrap.appendChild(note);
}

/* ---------------- Section 11 — driver + Formula 4 switcher ---------------- */

const sponsorStage = document.getElementById('sponsorCanvas');
if (sponsorStage) {
  if (!supportsWebGL) {
    fallback(sponsorStage, '3D preview unavailable — the models require WebGL.');
  } else {
    lazyInit(document.getElementById('sponsors'), async () => {
      const stage = createStage(sponsorStage, {
        fov: 30, autoSpeed: 0.16, baseYaw: -0.5, pointerFollow: 0.12,
      });
      const runner = runStage(stage);

      const models = {
        driver: { obj: null, label: 'The Driver', meta: 'Race suit · HANS device · white livery' },
        car: { obj: null, label: 'The Formula 4', meta: 'White F4 test platform' },
      };

      const label = document.getElementById('sponsorLabel');
      const meta = document.getElementById('sponsorMeta');
      const dots = [...document.querySelectorAll('.sponsor-switch__dot')];
      const order = ['driver', 'car'];
      const src = { driver: 'assets/models/driver.glb', car: 'assets/models/car.glb' };
      const fits = { driver: 1.5, car: 1.45 };
      const jobs = {};
      let idx = 0;

      function apply() {
        const key = order[idx];
        order.forEach((k, i) => { if (models[k].obj) models[k].obj.visible = i === idx; });
        if (models[key].obj) stage.focus(models[key].obj);
        label.textContent = models[key].label;
        meta.textContent = models[key].meta;
        dots.forEach((d, i) => d.classList.toggle('is-active', i === idx));
      }

      function loadModel(key) {
        jobs[key] ??= stage.load(src[key], { fit: fits[key] })
          .then((obj) => { models[key].obj = obj; apply(); return obj; })
          .catch(() => {});
        return jobs[key];
      }

      /* The caption and dots follow the click immediately; the mesh appears when it
         arrives, so the arrows are never dead while a model is still streaming. */
      function show(next) {
        idx = (next + order.length) % order.length;
        apply();
        loadModel(order[idx]);
      }

      document.getElementById('prevSponsor').addEventListener('click', () => show(idx - 1));
      document.getElementById('nextSponsor').addEventListener('click', () => show(idx + 1));

      await loadModel('driver');
      runner.start();
      loadModel('car');
      sponsorStage.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) e.preventDefault();
      }, { passive: false });

      const io = new IntersectionObserver(
        (es) => es.forEach(e => (e.isIntersecting ? runner.start() : runner.stop())),
        { rootMargin: '10% 0px' },
      );
      io.observe(document.getElementById('sponsors'));
    });
  }
}

/* ---------------- Section 13 — contact helmet ---------------- */

const helmetCanvas = document.getElementById('helmetCanvas');
if (helmetCanvas) {
  if (!supportsWebGL) {
    fallback(helmetCanvas, '3D helmet unavailable — the model requires WebGL.');
  } else {
    lazyInit(document.getElementById('contact'), async () => {
      const stage = createStage(helmetCanvas, {
        fov: 26, autoSpeed: 0.22, fit: 1.16, baseYaw: -0.7, pointerFollow: 0.22, groundShadow: false,
      });
      const runner = runStage(stage);
      await stage.load('assets/models/helmet.glb');
      runner.start();

      const io = new IntersectionObserver(
        (es) => es.forEach(e => (e.isIntersecting ? runner.start() : runner.stop())),
        { rootMargin: '10% 0px' },
      );
      io.observe(document.getElementById('contact'));
    });
  }
}
