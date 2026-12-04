const hero = document.querySelector(".hero");
const sticky = document.querySelector(".hero__sticky");
const stage = document.querySelector(".hero__stage");
const canvas = document.querySelector(".hero__canvas");
const context = canvas ? canvas.getContext("2d") : null;
const title = document.querySelector(".hero__title");
const sloganLines = Array.from(document.querySelectorAll(".hero__slogan-line"));
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const FRAME_COUNT = 60;
// La frame 001 reste figée au début, le temps du titre + pilote détouré.
const HOLD_END = 0.06;
const CUTOUT_FADE = [0.035, 0.065];
const TITLE_FADE = [0.06, 0.4];
// Le message se révèle sur la fin de la séquence (frames ~42 à 60).
const SLOGAN_WINDOWS = [
  [0.7, 0.85],
  [0.76, 0.92],
  [0.84, 1],
];

let targetProgress = 0;
let renderedProgress = 0;
let animationRequest = 0;
let currentFrameIndex = 0;
let posX = 0.5;

const frames = [];
for (let index = 0; index < FRAME_COUNT; index += 1) {
  const image = new Image();
  image.decoding = "async";
  image.src = `assets/frames/ezgif-frame-${String(index + 1).padStart(3, "0")}.jpg`;
  image.addEventListener("load", () => {
    if (index === currentFrameIndex) drawCanvas();
  });
  frames.push(image);
}

const clamp = (value) => Math.min(1, Math.max(0, value));
const easeOutCubic = (value) => 1 - Math.pow(1 - value, 3);

function drawCanvas() {
  if (!context) return;
  const image = frames[currentFrameIndex];
  if (!image || !image.complete || !image.naturalWidth) return;

  const canvasWidth = canvas.width;
  const canvasHeight = canvas.height;
  const scale = Math.max(
    canvasWidth / image.naturalWidth,
    canvasHeight / image.naturalHeight,
  );
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  context.drawImage(
    image,
    (canvasWidth - drawWidth) * posX,
    (canvasHeight - drawHeight) / 2,
    drawWidth,
    drawHeight,
  );
}

function resizeCanvas() {
  if (!canvas || !context) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(stage.clientWidth * dpr);
  canvas.height = Math.round(stage.clientHeight * dpr);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  drawCanvas();
}

function applyProgress(progress) {
  const scrub = clamp((progress - HOLD_END) / (1 - HOLD_END));
  const frameIndex = Math.min(
    FRAME_COUNT - 1,
    Math.round(scrub * (FRAME_COUNT - 1)),
  );
  if (frameIndex !== currentFrameIndex) {
    currentFrameIndex = frameIndex;
    drawCanvas();
  }

  // Sur mobile, la recadrage suit le pilote : centré sur la frame 001,
  // il revient progressivement au centre pendant l'orbite.
  const basePosX = parseFloat(
    getComputedStyle(stage).getPropertyValue("--media-px"),
  );
  posX = basePosX + (0.5 - basePosX) * scrub;
  drawCanvas();

  hero.style.setProperty("--media-y", `${progress * -1.4}vh`);
  hero.style.setProperty("--media-scale", (1 + progress * 0.03).toFixed(4));

  const cutoutFade = easeOutCubic(
    clamp((progress - CUTOUT_FADE[0]) / (CUTOUT_FADE[1] - CUTOUT_FADE[0])),
  );
  hero.style.setProperty("--cutout-opacity", (1 - cutoutFade).toFixed(4));

  const titleFade = easeOutCubic(
    clamp((progress - TITLE_FADE[0]) / (TITLE_FADE[1] - TITLE_FADE[0])),
  );
  hero.style.setProperty("--title-opacity", (0.58 * (1 - titleFade)).toFixed(4));
  hero.style.setProperty("--title-x", `${titleFade * -3.5}vw`);
  hero.style.setProperty("--title-y", `${titleFade * -2}vh`);
  hero.style.setProperty("--title-scale", (1 - titleFade * 0.05).toFixed(4));

  sloganLines.forEach((line, index) => {
    const [start, end] = SLOGAN_WINDOWS[index];
    const lineProgress = easeOutCubic(
      clamp((progress - start) / (end - start)),
    );
    line.style.opacity = lineProgress.toFixed(4);
    line.style.clipPath = `inset(0 ${((1 - lineProgress) * 100).toFixed(2)}% 0 0)`;
    line.style.transform = `translate3d(0, ${((1 - lineProgress) * 46).toFixed(2)}px, 0)`;
  });
}

function render() {
  animationRequest = 0;

  const difference = targetProgress - renderedProgress;
  renderedProgress = Math.abs(difference) < 0.0005
    ? targetProgress
    : renderedProgress + difference * 0.12;

  applyProgress(renderedProgress);

  if (renderedProgress !== targetProgress) {
    animationRequest = requestAnimationFrame(render);
  }
}

function requestRender() {
  if (!animationRequest) animationRequest = requestAnimationFrame(render);
}

function updateScrollProgress() {
  if (reducedMotion.matches) return;

  const scrollableDistance = hero.offsetHeight - sticky.offsetHeight;
  const heroTop = hero.getBoundingClientRect().top;
  targetProgress = scrollableDistance > 0
    ? clamp(-heroTop / scrollableDistance)
    : 0;
  requestRender();
}

window.addEventListener("scroll", updateScrollProgress, { passive: true });
window.addEventListener("resize", () => {
  resizeCanvas();
  updateScrollProgress();
});

reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) {
    cancelAnimationFrame(animationRequest);
    animationRequest = 0;
    targetProgress = 0;
    renderedProgress = 0;
    currentFrameIndex = 0;
    resizeCanvas();
  } else {
    updateScrollProgress();
  }
});

resizeCanvas();
updateScrollProgress();
