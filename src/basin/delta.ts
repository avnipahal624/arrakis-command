// All planting, branch growth and mineral noise are local to the renderer.
// Never draw from the expedition's random stream.
export function seedRandom(seed: number) {
  let state = seed >>> 0;
  return () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function poisson(
  width: number,
  length: number,
  gap: number,
  seed: number,
) {
  if (!(gap > 0 && width > 0 && length > 0)) return [];
  const random = seedRandom(seed),
    cell = gap / Math.SQRT2,
    stride = Math.ceil(width / cell);
  const grid = new Map<number, number>(),
    points: { x: number; z: number }[] = [],
    active: number[] = [];
  function insert(x: number, z: number) {
    if (x < 0 || x >= width || z < 0 || z >= length) return false;
    const i = Math.floor(x / cell),
      j = Math.floor(z / cell);
    for (let a = Math.max(0, i - 2); a <= Math.min(stride - 1, i + 2); a++)
      for (let b = j - 2; b <= j + 2; b++) {
        const index = grid.get(a + b * stride);
        if (index !== undefined) {
          const p = points[index];
          if ((x - p.x) ** 2 + (z - p.z) ** 2 < gap * gap) return false;
        }
      }
    grid.set(i + j * stride, points.length);
    active.push(points.length);
    points.push({ x, z });
    return true;
  }
  insert(random() * width, random() * length);
  while (active.length) {
    const k = Math.floor(random() * active.length),
      p = points[active[k]];
    let placed = false;
    for (let t = 0; t < 24 && !placed; t++) {
      const a = random() * Math.PI * 2,
        r = gap * Math.sqrt(1 + 3 * random());
      placed = insert(p.x + r * Math.cos(a), p.z + r * Math.sin(a));
    }
    if (!placed) active.splice(k, 1);
  }
  return points;
}

const field = Float32Array.from({ length: 65536 }, seedRandom(4731));
function periodic(u: number, v: number, f: number) {
  const x = u * f,
    y = v * f,
    i = Math.floor(x),
    j = Math.floor(y),
    a = x - i,
    b = y - j;
  const s = a * a * (3 - 2 * a),
    t = b * b * (3 - 2 * b);
  const n = (x: number, y: number) =>
    field[(x & (f - 1)) + 256 * (y & (f - 1))];
  return (
    (n(i, j) * (1 - s) + s * n(i + 1, j)) * (1 - t) +
    (n(i, j + 1) * (1 - s) + s * n(i + 1, j + 1)) * t
  );
}
// Tileable height, two components of curl flow and fractal turbulence.
export function mineral(u: number, v: number) {
  let sum = 0,
    turb = 0;
  for (let f = 4, w = 0.51; f <= 128; f *= 2, w *= 0.5) {
    const n = periodic(u, v, f) - 0.5;
    sum += w * n;
    turb += w * Math.abs(2 * n);
  }
  const e = 1 / 128;
  const dx = periodic(u + e, v, 4) - periodic(u - e, v, 4);
  const dy = periodic(u, v + e, 4) - periodic(u, v - e, 4);
  return [0.5 + sum, 0.5 + 4 * dy, 0.5 - 4 * dx, turb];
}
export function mineralData(size = 256) {
  const bytes = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const p = mineral((i % size) / size, Math.floor(i / size) / size);
    for (let c = 0; c < 4; c++) bytes[4 * i + c] = 255 * p[c];
  }
  return new Uint8Array(bytes.buffer);
}
export const canals = [
  [-26, -1],
  [1, 27],
  [34, 51],
] as const;
export const bank = 11.35,
  lane = 6.85,
  waterHeight = 0.095;
