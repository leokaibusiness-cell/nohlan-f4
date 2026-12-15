/* Deterministic scroll-driven frame player.
   Frames are fetched as Blobs (cheap to hold) and decoded through a small LRU of
   ImageBitmaps, so forward and reverse scrubbing stay smooth without ever keeping
   a whole sequence decoded in memory. */

const isMobile = window.matchMedia('(max-width: 820px), (pointer: coarse)').matches;

/* The one switch between the desktop page and the mobile film. Both sides read
   it, so the two compositions can never disagree about who is looking. */
export const PHONE_QUERY = '(max-width: 820px), (hover: none) and (pointer: coarse)';
export const isPhone = window.matchMedia(PHONE_QUERY).matches;
/* Whether to stream the half-width encodes of the desktop sequences. */
export { isMobile };

export class FrameSequence {
  constructor({ dir, count, cacheSize = 16 }) {
    this.dir = dir;
    this.count = count;
    this.blobs = new Array(count + 1).fill(undefined);
    this.bitmaps = new Map();
    this.maxCached = isMobile ? 8 : cacheSize;
    this.pending = new Map();
    this.queue = [];
    this.active = 0;
    this.destroyed = false;
  }

  url(i) { return `assets/frames/${this.dir}/${String(i).padStart(3, '0')}.jpg`; }

  _touch(i, bmp) {
    this.bitmaps.delete(i);
    this.bitmaps.set(i, bmp);
    while (this.bitmaps.size > this.maxCached) {
      const oldest = this.bitmaps.keys().next().value;
      if (oldest === i) break;
      const evicted = this.bitmaps.get(oldest);
      this.bitmaps.delete(oldest);
      evicted?.close?.();
    }
  }

  async _blob(i) {
    if (this.blobs[i] !== undefined) return this.blobs[i];
    if (this.pending.has(i)) return this.pending.get(i);
    const p = fetch(this.url(i))
      .then(r => (r.ok ? r.blob() : null))
      .then(b => { this.blobs[i] = b; this.pending.delete(i); return b; })
      .catch(() => { this.blobs[i] = null; this.pending.delete(i); return null; });
    this.pending.set(i, p);
    return p;
  }

  async _decode(i) {
    if (this.bitmaps.has(i)) { this._touch(i, this.bitmaps.get(i)); return this.bitmaps.get(i); }
    if (this.pending.has(-i)) return null;
    const blob = await this._blob(i);
    if (!blob || this.destroyed) return null;
    const p = createImageBitmap(blob)
      .then(bmp => { if (this.destroyed) { bmp.close(); return null; } this._touch(i, bmp); this.pending.delete(-i); return bmp; })
      .catch(() => { this.pending.delete(-i); return null; });
    this.pending.set(-i, p);
    return p;
  }

  /* Warm the window around `i`, biased toward the direction of travel. */
  preload(i, dir = 1) {
    const span = isMobile ? 5 : 9;
    const ahead = [];
    for (let s = 1; s <= span; s++) ahead.push(i + dir * s);
    for (let s = 1; s <= 3; s++) ahead.push(i - dir * s);
    const behind = [];
    for (let s = 1; s <= 3; s++) { behind.push(i - s); behind.push(i + s); }
    const list = [...new Set([...ahead, ...behind])].filter(n => n >= 1 && n <= this.count);
    this.queue = list.concat(this.queue).slice(0, 24);
    this._drain();
  }

  _drain() {
    if (this._draining) return;
    this._draining = true;
    const step = () => {
      if (this.destroyed) { this._draining = false; return; }
      const next = this.queue.shift();
      if (next === undefined) { this._draining = false; return; }
      if (next < 1 || next > this.count || this.bitmaps.has(next)) { step(); return; }
      this._decode(next).finally(step);
    };
    // Two parallel decoders keeps up with fast scrolling without saturating the main thread.
    step(); step();
  }

  /* Draw frame index (1-based) immediately if decoded, otherwise fall back to the
     nearest decoded frame so the canvas is never blank mid-scroll.
     Also warms the window around the frame, so it owns the preload cursor. */
  render(ctx, i, w, h, dir = 1, mode = 'cover') {
    i = Math.max(1, Math.min(this.count, Math.round(i)));
    if (i !== this.active) this.preload(this.active = i, dir);
    return this.paint(ctx, i, w, h, mode);
  }

  /* Draw without moving the preload cursor, for compositing two shots at once. */
  paint(ctx, i, w, h, mode = 'cover') {
    i = Math.max(1, Math.min(this.count, Math.round(i)));
    const bmp = this.bitmaps.get(i);
    if (bmp) {
      this._touch(i, bmp);
      this._fit(ctx, bmp, w, h, mode);
      return true;
    }
    this._decode(i);
    let best = null, bestD = Infinity;
    for (const [k, v] of this.bitmaps) {
      const d = Math.abs(k - i);
      if (d < bestD) { bestD = d; best = v; }
    }
    if (best) this._fit(ctx, best, w, h, mode);
    return false;
  }

  /* cover fills the canvas and loses the overflow; contain keeps the whole frame
     and lets the backdrop show through. Source is always centre-cropped so the
     framing is never stretched. */
  _fit(ctx, bmp, w, h, mode) {
    const srcRatio = bmp.width / bmp.height;
    const dstRatio = w / h;
    if (mode === 'contain' && dstRatio > srcRatio) {
      const dh = h, dw = h * srcRatio;
      ctx.drawImage(bmp, 0, 0, bmp.width, bmp.height, (w - dw) / 2, 0, dw, dh);
      return;
    }
    let sx = 0, sy = 0, sw = bmp.width, sh = bmp.height;
    if (srcRatio > dstRatio) {
      sw = bmp.height * dstRatio;
      sx = (bmp.width - sw) / 2;
    } else {
      sh = bmp.width / dstRatio;
      sy = (bmp.height - sh) / 2;
    }
    ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, w, h);
  }

  /* Resolve once the frames covering the given window are decoded. */
  async ready(i) {
    i = Math.max(1, Math.min(this.count, Math.round(i)));
    await this._decode(i);
  }

  destroy() {
    this.destroyed = true;
    for (const bmp of this.bitmaps.values()) bmp.close?.();
    this.bitmaps.clear();
  }
}

/* Canvas sized to the viewport with cover-fit framing and DPR cap. */
export function fitCanvas(canvas, ctx) {
  const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.6 : 2);
  const w = Math.round(canvas.clientWidth * dpr);
  const h = Math.round(canvas.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    ctx.imageSmoothingQuality = 'high';
  }
  return { w, h };
}
