/**
 * The Lions, relit live and dithered.
 *
 * tools/bake.py raycasts real elevation data into a small image of three stacked
 * planes (surface normals, snow, height, haze, shadow angles). Here we light those
 * pixels from wherever the sun is, then quantise to a short palette with an 8x8
 * Bayer matrix. Low cloud at the foot of the scene dithers away into the page.
 */
const W = 1280;
const H = 260;
/** Row of the Lions' summits in each baked view, used to frame the crop. */
const SUMMIT = { 'lions-south': 58, 'lions-north': 84 };

type RGB = [number, number, number];
const ramp = (s: string) =>
  s.split(' ').map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB);

// Palettes keyed by sun height: below the ridge, golden hour, full day.
const LAND = [
  ramp('0c1428 18234a 2b3a6e 4d5f98 8f95c2 e6bdb9'),
  ramp('17233f 2c3d68 56659a b98a9c f3ad80 fff0cf'),
  ramp('10302f 1d4f55 3c7f95 84b6cc cde3eb ffffff'),
];
const SKY = [
  ramp('141d3d 27346a 5a5f9b b98aa6 f0b49a'),
  ramp('3d5288 7583b4 c9a0ae f5b98e ffe2ad'),
  ramp('3484ad 5fa6c6 93c8dc c3e2ea eef7f7'),
];

const BAYER = new Float32Array(64);
for (let y = 0; y < 8; y++)
  for (let x = 0; x < 8; x++) {
    let v = 0;
    for (let b = 0; b < 3; b++) {
      const xb = (x >> b) & 1;
      const yb = (y >> b) & 1;
      v |= (((xb ^ yb) << 1) | yb) << (2 * (2 - b));
    }
    BAYER[y * 8 + x] = (v + 0.5) / 64;
  }

/** Tiling value noise for the cloud deck. */
const NW = 512;
const NH = 128;
const NOISE = (() => {
  const out = new Float32Array(NW * NH);
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const [cell, amp] of [[64, 0.55], [32, 0.28], [16, 0.17]]) {
    const gw = NW / cell;
    const gh = (NH / cell) * 2; // clouds are wider than tall
    const grid = Array.from({ length: gw * gh }, rand);
    for (let y = 0; y < NH; y++)
      for (let x = 0; x < NW; x++) {
        const fx = x / cell;
        const fy = (y / cell) * 2;
        const ix = fx | 0;
        const iy = fy | 0;
        const u = (fx - ix) ** 2 * (3 - 2 * (fx - ix));
        const v = (fy - iy) ** 2 * (3 - 2 * (fy - iy));
        const g = (a: number, b: number) => grid[(b % gh) * gw + (a % gw)];
        out[y * NW + x] +=
          amp *
          ((g(ix, iy) * (1 - u) + g(ix + 1, iy) * u) * (1 - v) +
            (g(ix, iy + 1) * (1 - u) + g(ix + 1, iy + 1) * u) * v);
      }
  }
  return out;
})();

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const blend = (ramps: RGB[][], day: number) => {
  const i = day < 1 ? 0 : 1;
  const t = day - i;
  return ramps[i].map((c, k) => c.map((v, j) => Math.round(v + (ramps[i + 1][k][j] - v) * t)));
};

async function load(view: string) {
  const blob = await (await fetch(`/art/${view}.webp`)).blob();
  const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none' });
  const c = new OffscreenCanvas(W, H * 3);
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  return ctx.getImageData(0, 0, W, H * 3).data;
}

export async function mountArt(canvas: HTMLCanvasElement) {
  const view = canvas.dataset.view as keyof typeof SUMMIT;
  const box = canvas.parentElement!;
  const ctx = canvas.getContext('2d')!;
  const data = await load(view);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Sun position as fractions of the art box.
  const REST = { x: 0.2, y: 0.25 };
  const target = { ...REST };
  // One sunrise per visit. After that the sun only moves when you move it.
  const risen = sessionStorage.getItem('risen');
  sessionStorage.setItem('risen', '1');
  const sun = risen || still ? { ...REST } : { x: 0.1, y: 0.75 };

  let cols = 0;
  let rows = 0;
  let px = 2;
  let img: ImageData;

  const resize = () => {
    const { width, height } = box.getBoundingClientRect();
    px = Math.max(2, Math.ceil(width / W));
    cols = Math.ceil(width / px);
    rows = Math.max(1, Math.ceil(height / px));
    canvas.width = cols;
    canvas.height = rows;
    canvas.style.width = `${cols * px}px`;
    canvas.style.height = `${rows * px}px`;
    img = ctx.createImageData(cols, rows);
  };

  const draw = (time: number) => {
    const out = img.data;
    const x0 = (W - cols) >> 1;
    const ridge = Math.max(24, Math.round(rows * 0.3));
    const y0 = SUMMIT[view] - ridge;

    // Sun height: 1 at the top of the frame, 0 around the ridgeline, negative below it.
    const up = clamp((0.62 - sun.y) / 0.62);
    const below = clamp((sun.y - 0.5) / 0.35);
    const day = clamp(up * 4 - below) + smooth(0.45, 0.95, up);
    const land = blend(LAND, day);
    const sky = blend(SKY, day);
    const side = (sun.x - 0.5) * 2;
    const phi = side * 1.35;
    const el = 0.06 + up * 0.85;
    const lx = Math.cos(el) * Math.sin(phi);
    const ly = Math.sin(el);
    const lz = Math.cos(el) * Math.cos(phi);
    const power = 1 - below * 0.75;
    const shade = Math.min(1, Math.abs(side) * 1.6) * 1.2;
    const sunX = sun.x * cols;
    const sunY = sun.y * rows;
    const R = Math.max(5, Math.min(9, rows * 0.055));
    const drift = time * 0.0035;

    for (let y = 0; y < rows; y++) {
      const t = y / (rows - 1);
      const sy = y + y0;
      const skyBase = clamp(y / (ridge * 1.5)) * 0.72;
      for (let x = 0; x < cols; x++) {
        const o = (y * cols + x) * 4;
        const b = BAYER[(y & 7) * 8 + (x & 7)];

        // Cloud deck: solid page colour at the bottom, ragged and drifting above.
        const n = NOISE[((y * 2) & (NH - 1)) * NW + ((x + (drift | 0)) & (NW - 1))];
        if (smooth(0.68, 0.93, t + (n - 0.5) * 0.5 * (1 - t * 0.45)) > b || t > 0.985) {
          out[o + 3] = 0;
          continue;
        }

        const i = (sy * W + x + x0) * 4;
        const p2 = i + W * H * 4;
        const dx = x - sunX;
        const dy = y - sunY;
        const d = Math.sqrt(dx * dx + dy * dy);
        let c: number[];
        if (sy < 0 || sy >= H || data[p2 + 2] === 0) {
          const glow = Math.exp(-d / (rows * 0.3)) * 0.5 * power;
          const v = d < R ? 1 : clamp(skyBase + glow) * 0.96;
          c = d < R ? land[5] : sky[Math.min(4, (v * 4 + b) | 0)];
        } else {
          const p3 = p2 + W * H * 4;
          const nx = data[i] / 126 - 1;
          const ny = data[i + 1] / 252;
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
          const snow = data[i + 2] / 252;
          const haze = data[p2 + 1] / 252;
          const horizon = (data[p3 + (side < 0 ? 0 : 1)] / 252) * shade;
          const lit = smooth(horizon - 0.05, horizon + 0.07, el);
          const diff = Math.max(0, nx * lx + ny * ly + nz * lz) * lit * power;
          const v = snow * (0.3 + 0.8 * diff) + (1 - snow) * (0.04 + 0.42 * diff);
          const f = clamp(v + (0.62 - v) * haze * 0.75);
          c = land[Math.min(5, (f * 5 + b) | 0)];
        }
        out[o] = c[0];
        out[o + 1] = c[1];
        out[o + 2] = c[2];
        out[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  };

  let held = false;
  let visible = true;
  let last = -1e9;
  const frame = (now: number) => {
    if (!visible) return;
    const moving = Math.hypot(target.x - sun.x, target.y - sun.y) > 0.002;
    // Clouds crawl at a low frame rate; the sun gets smoother frames.
    if (now - last > (moving ? 30 : 280)) {
      const k = held ? 0.22 : 0.035;
      sun.x += (target.x - sun.x) * k;
      sun.y += (target.y - sun.y) * k;
      draw(now);
      last = now;
    }
    requestAnimationFrame(frame);
  };

  const move = (e: PointerEvent) => {
    const r = box.getBoundingClientRect();
    target.x = clamp((e.clientX - r.left) / r.width);
    target.y = clamp((e.clientY - r.top) / r.height);
    held = true;
    if (still) {
      Object.assign(sun, target);
      draw(0);
    }
  };
  box.addEventListener('pointermove', move);
  box.addEventListener('pointerdown', move);
  // The cursor leaves through the bottom, which would strand the page at dusk.
  box.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    held = false;
    Object.assign(target, REST);
    if (still) {
      Object.assign(sun, REST);
      draw(0);
    }
  });

  resize();
  draw(0);
  new ResizeObserver(() => {
    resize();
    draw(still ? 0 : performance.now());
  }).observe(box);

  if (!still) {
    new IntersectionObserver(([entry]) => {
      const was = visible;
      visible = entry.isIntersecting;
      if (visible && !was) requestAnimationFrame(frame);
    }).observe(box);
    requestAnimationFrame(frame);
  }
}
