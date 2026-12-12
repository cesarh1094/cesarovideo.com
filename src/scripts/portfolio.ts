/* A single exposure. The tile is made once at the display's pixel density. */
function filmStock() {
  const tile = document.createElement("canvas");
  const density = Math.min(2, Math.max(1, devicePixelRatio));
  const n = Math.round(384 * density);
  tile.width = tile.height = n;
  const ctx = tile.getContext("2d")!,
    frame = ctx.createImageData(n, n);
  let seed = 1273;
  function noise() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296 - 0.5;
  }
  const field = Float32Array.from(
    { length: n * n },
    () => noise() + noise() + noise(),
  );
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = n * y + x;
      const cluster =
        field[n * y + ((x + 1) % n)] +
        field[n * y + ((x + n - 1) % n)] +
        field[n * ((y + 1) % n) + x] +
        field[n * ((y + n - 1) % n) + x];
      const v = 122 + field[i] * 109 + cluster * 25;
      frame.data.set([v, v, v, 255], 4 * i);
    }
  ctx.putImageData(frame, 0, 0);
  document.body.style.setProperty("--silver", "url(" + tile.toDataURL() + ")");
}
filmStock();
const canvas = document.querySelector<HTMLCanvasElement>(".art canvas")!,
  button = document.querySelector<HTMLButtonElement>(".art")!,
  reduced = matchMedia("(prefers-reduced-motion: reduce)");
const context = canvas.getContext("2d")!;
let size = 0,
  time = 0;
let img: ImageData, along: Float32Array, depth: Float32Array;
function resize() {
  const width = Math.min(416, Math.round(canvas.clientWidth * 2));
  if (!width || width === size) return;
  size = canvas.width = canvas.height = width;
  img = context.createImageData(size, size);
  along = new Float32Array(size * size);
  depth = new Float32Array(size * size);
  shade(time);
}
function shade(seconds: number) {
  if (!size) return;
  const pix = img.data;
  pix.fill(0);
  depth.fill(-Infinity);
  const { sin, cos, PI, max, min, ceil, floor, sqrt, pow } = Math;
  const scale = size * 0.124;
  // Slow orbit and two independent tilts keep the crossings in motion.
  const yaw = -0.28 + 0.35 * sin(0.57 * seconds),
    pitch = 0.32 * sin(0.43 * seconds);
  const roll = -0.32 + 0.121 * seconds;
  const steps = ceil(size * 1.45);
  for (let j = 0; j < steps; j++) {
    const t = (2 * PI * j) / steps;
    // A traveling swell changes the reach and thickness of each loop.
    const reach =
      1.97 +
      0.32 * sin(2 * t - 0.87 * seconds) +
      0.14 * cos(3 * t + 0.61 * seconds);
    const r =
      scale *
      (0.49 +
        0.079 * sin(3 * t - 1.86 * seconds) +
        0.048 * cos(5 * t - 2.65 * seconds));
    const x = sin(t) + reach * sin(2 * t),
      y = cos(t) - reach * cos(2 * t);
    const z = -1.34 * sin(3 * t) + 0.36 * cos(t + 0.73 * seconds);
    const u = x * cos(yaw) + z * sin(yaw),
      v = z * cos(yaw) - x * sin(yaw);
    const w = y * cos(pitch) - v * sin(pitch);
    const cx = size * 0.5 + scale * (u * cos(roll) - w * sin(roll));
    const cy = size * 0.5 + scale * (w * cos(roll) + u * sin(roll));
    const cz = scale * (v * cos(pitch) + y * sin(pitch));
    for (
      let py = max(0, floor(cy - r));
      py <= min(size - 1, ceil(cy + r));
      py++
    ) {
      const dy = py - cy,
        rr = r * r - dy * dy;
      if (rr < 0) continue;
      const dx = sqrt(rr);
      for (
        let px = max(0, ceil(cx - dx));
        px <= min(size - 1, floor(cx + dx));
        px++
      ) {
        const i = py * size + px,
          zz = cz + sqrt(max(0, rr - (px - cx) ** 2));
        if (zz > depth[i]) {
          depth[i] = zz;
          along[i] = t;
        }
      }
    }
  }
  for (let y = 1; y < size - 1; y++)
    for (let x = 1; x < size - 1; x++) {
      const i = y * size + x,
        d = depth[i];
      if (!Number.isFinite(d)) continue;
      const dx = (depth[i - 1] - depth[i + 1]) * 0.5,
        dy = (depth[i - size] - depth[i + size]) * 0.5;
      const norm = Math.hypot(dx, dy, 1),
        nx = dx / norm,
        ny = dy / norm,
        nz = 1 / norm;
      // Bend the reflected light along the same continuous path through each crossing.
      const phase = along[i] - 0.61 * seconds;
      const swell =
        sin(3 * phase + 0.75 * ny) +
        0.45 * sin(5 * phase + nx + 0.34 * seconds);
      const reflection = 0.7 * nx + 0.45 * ny + 0.3 * nz + 0.24 * swell;
      const shine = 0.5 + 0.5 * cos(5 * reflection);
      const ribbon = pow(
        0.5 + 0.5 * cos(10 * reflection + 0.8 * sin(4 * phase)),
        6,
      );
      const spec = pow(max(0, 0.52 * nx - 0.66 * ny + 0.54 * nz), 8);
      const rim = pow(1 - nz, 2.2);
      const light =
        (0.63 + (0.14 * d) / scale) *
        (0.115 +
          0.38 * spec +
          0.32 * shine +
          0.26 * rim -
          0.1 * ny +
          0.29 * ribbon * (0.75 + 0.25 * swell));
      const value = Number.isFinite(light) ? max(0, light) : 0.19;
      pix[i * 4] = 17 + value * 157;
      pix[i * 4 + 1] = 19 + value * 173;
      pix[i * 4 + 2] = 23 + value * 198;
      pix[i * 4 + 3] = 255;
    }
  context.putImageData(img, 0, 0);
}
let stopped = reduced.matches,
  visible = true,
  frame = 0,
  last: number | null = null;
function tick(now: number) {
  if (last === null) last = now;
  const elapsed = now - last;
  if (elapsed >= 1000 / 30 - 1) {
    time += Math.min(elapsed, 80) / 1000;
    last = now;
    shade(time);
  }
  frame = requestAnimationFrame(tick);
}
function setMotion() {
  cancelAnimationFrame(frame);
  last = null;
  if (!stopped && visible && !document.hidden)
    frame = requestAnimationFrame(tick);
  const text = stopped ? "Play motion" : "Pause motion";
  button.title = text;
  button.setAttribute("aria-label", text);
}
button.onclick = () => {
  stopped = !stopped;
  setMotion();
};
reduced.onchange = () => {
  stopped = reduced.matches;
  setMotion();
};
document.addEventListener("visibilitychange", setMotion);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  setMotion();
}).observe(canvas);
resize();
new ResizeObserver(resize).observe(canvas);
setMotion();
if (!reduced.matches)
  document.querySelector("h1")?.animate(
    [
      { opacity: 0.6, transform: "translateY(5px)" },
      { opacity: 1, transform: "translateY(0)" },
    ],
    { duration: 480, easing: "cubic-bezier(.16,.75,.24,1)" },
  );
