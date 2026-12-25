import * as T from "three";
import { grades } from "./lighting";
import { rigs } from "./progress";
import { height, rocks as stones, veins as seams } from "./sim";
const { sin, cos, PI, sqrt, abs, max, min } = Math;
let seed = 1234;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
export type V = [number, number, number];
// Coordinates in local model space, Z points north. Convert to Three's -Z in the mesh.
export class Shape {
  p: number[] = [];
  c: number[] = [];
  uv: number[] = [];
  ix: number[] = [];
  face(a: V, b: V, c: V, d: V, color: number, light?: number, tile = 6) {
    const i = this.p.length / 3;
    const [x, y, z] = a,
      ax = b[0] - x,
      ay = b[1] - y,
      az = b[2] - z,
      bx = d[0] - x,
      by = d[1] - y,
      bz = d[2] - z;
    const nx = ay * bz - az * by,
      ny = az * bx - ax * bz,
      nz = ax * by - ay * bx;
    const n = sqrt(nx * nx + ny * ny + nz * nz) || 1;
    const l =
      light ??
      0.53 +
        0.52 * max(0, (-0.76 * nx + 0.52 * ny - 0.4 * nz) / n) +
        (0.09 * ny) / n;
    const r = (color >> 16) * l,
      g = ((color >> 8) & 255) * l,
      blue = (color & 255) * l;
    for (const v of [a, b, c, d]) {
      this.p.push(v[0], v[1], -v[2]);
      this.c.push(r, g, blue);
      this.uv.push(
        (abs(nx) > abs(nz) ? v[2] : v[0]) / tile,
        (abs(ny) / n > 0.75 ? v[0] + v[2] : v[1]) / tile,
      );
    }
    this.ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: number,
    l?: number,
    lean = 0,
  ) {
    const a = x - w / 2,
      b = x + w / 2,
      f = z - d / 2,
      k = z + d / 2,
      t = y + h / 2,
      u = y - h / 2;
    const A: V = [a, u, f],
      B: V = [b, u, f],
      C: V = [b + lean, t, f],
      D: V = [a + lean, t, f],
      E: V = [a, u, k],
      F: V = [b, u, k],
      G: V = [b + lean, t, k],
      H: V = [a + lean, t, k];
    this.face(A, D, C, B, col, l);
    this.face(E, F, G, H, col, l);
    this.face(A, E, H, D, col, l);
    this.face(B, C, G, F, col, l);
    this.face(D, H, G, C, col, l);
    this.face(A, B, F, E, col, l);
  }
  ring(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    len: number,
    col: number,
    axis = 2,
    n = 12,
    taper = 1,
    l?: number,
  ) {
    const pt = (i: number, t: number, r = 1): V => {
      const u = rx * cos((i * 2 * PI) / n) * r,
        v = ry * sin((i * 2 * PI) / n) * r;
      return axis === 2
        ? [x + u, y + v, z + t]
        : axis === 1
          ? [x + u, y + t, z - v]
          : [x + t, y + u, z + v];
    };
    for (let i = 0; i < n; i++) {
      const a = pt(i, -len / 2),
        b = pt(i + 1, -len / 2),
        c = pt(i + 1, len / 2, taper),
        d = pt(i, len / 2, taper);
      this.face(a, b, c, d, col, l, 2);
      const e = pt(0, len / 2, 0),
        f = pt(0, -len / 2, 0);
      this.face(d, c, e, e, col, l, 2);
      this.face(b, a, f, f, col, l, 2);
    }
  }
  build() {
    const g = new T.BufferGeometry(),
      linear = [],
      rgb = new T.Color();
    for (let i = 0; i < this.c.length; i += 3) {
      rgb.setRGB(
        this.c[i] / 255,
        this.c[i + 1] / 255,
        this.c[i + 2] / 255,
        T.SRGBColorSpace,
      );
      linear.push(rgb.r, rgb.g, rgb.b);
    }
    for (const [name, arr, n] of [
      ["position", this.p, 3],
      ["uv", this.uv, 2],
      ["color", linear, 3],
      ["tint", this.c, 3],
    ] as const)
      g.setAttribute(name, new T.Float32BufferAttribute(arr, n));
    g.setIndex(this.ix);
    g.computeBoundingSphere();
    return g;
  }
}
// World-space static meshes span hundreds of metres. Bucket whole faces
// together so a software camera can reject distant groups before projection.
export function spatialBatches(shape: Shape, span: number) {
  const batches = new Map<string, Shape>();
  for (let i = 0; i < shape.p.length / 3; i += 4) {
    const x = (shape.p[i * 3] + shape.p[i * 3 + 6]) * 0.5;
    const z = (shape.p[i * 3 + 2] + shape.p[i * 3 + 8]) * 0.5;
    const key = Math.floor(x / span) + "," + Math.floor(z / span);
    let dest = batches.get(key);
    if (!dest) {
      dest = new Shape();
      batches.set(key, dest);
    }
    const j = dest.p.length / 3;
    for (let k = 3 * i; k < 3 * i + 12; k++) {
      dest.p.push(shape.p[k]);
      dest.c.push(shape.c[k]);
    }
    for (let k = 2 * i; k < 2 * i + 8; k++) dest.uv.push(shape.uv[k]);
    dest.ix.push(j, j + 1, j + 2, j, j + 2, j + 3);
  }
  return batches.values();
}
const iron = 0x514945,
  stone = 0x928575,
  rust = 0xa26337,
  black = 0x2c2a29,
  bulb = 0xffb257;
export function terrain(
  veins = seams,
  rocks = stones,
  area = 0,
  startX = -528,
  startZ = -100,
  span = Infinity,
) {
  const m = new Shape();
  const grade = grades[area];
  for (let z = startZ; z < min(816, startZ + span); z += 6)
    for (let x = startX; x < min(528, startX + span); x += 6) {
      const a: V = [x, height(x, z), z],
        b: V = [x, height(x, z + 6), z + 6],
        c: V = [x + 6, height(x + 6, z + 6), z + 6],
        d: V = [x + 6, height(x + 6, z), z];
      const start = m.c.length;
      m.face(a, b, c, d, 0xffffff, 1, 9);
      for (const [i, [u, _, v]] of [a, b, c, d].entries()) {
        // Keep a single projection over every dune slope for ground decals.
        const uv = (start / 3 + i) * 2;
        m.uv[uv] = u / 9;
        m.uv[uv + 1] = (u + v) / 9;
        const court = v >= 0 && v <= 60 && abs(u) < 24;
        const seam =
          min(...veins.map((f) => Math.hypot(f.x - u, f.z - v))) +
          2 * sin(u * 0.69 + v * 0.4) +
          sin(v * 0.93);
        const ore = max(
          0,
          min(1, (22 - seam) / 11 + 0.09 * sin(u * 0.3 + v * 0.4)),
        );
        const shade =
          max(0, min(1, (abs(u) - 5) / 11)) *
          max(0, min(1, (78 - v) / 14)) *
          max(0, min(1, (v + 11) / 9));
        // Project a softened shadow away from the eclipse, widening the penumbra with distance.
        let ao = 0;
        for (const [rx, rz, r] of rocks) {
          const x = u - rx,
            z = v - rz;
          const along = 0.21 * x - 0.978 * z,
            across = 0.978 * x + 0.21 * z;
          if (along < -r || along > r * 4.4 || abs(across) > r * 1.55) continue;
          const blur = 0.24 + 0.13 * max(0, along / r);
          const edge = 1 - Math.hypot(across / r, (along / r - 1.52) / 2.43);
          ao = max(ao, min(1, edge / blur + 0.34));
        }
        const slope =
          (height(u + 0.21, v - 0.978) - height(u - 0.21, v + 0.978)) * 0.5;
        const light =
          1 +
          min(0.23, slope * 0.92) +
          0.037 * sin(u * 0.15 + v * 0.06) +
          0.025 * sin(u * 0.23 + v * 0.3);
        for (let k = 0; k < 3; k++) {
          const color = court
            ? [119, 110, 97][k]
            : grade.sand[k] * (1 - ore) + [255, 119, 29][k] * ore;
          const shaded = court
            ? 0.47 * shade
            : Math.min(0.82, 0.73 * ao + 0.38 * shade);
          m.c[start + i * 3 + k] =
            color * light * (1 - shaded) + grade.shade[k] * shaded;
        }
      }
    }
  return m;
}
export function castle() {
  seed = 483;
  const m = new Shape(),
    b = m.box.bind(m);
  // Recessed joints divide the depot floor into precast slabs.
  for (let x = -20; x < 20; x += 4)
    for (let z = 0; z < 60; z += 5) {
      const y = 0.013;
      const shade = 0.76 + 0.065 * sin(29 * x + z) - (0.18 * abs(x + 2)) / 20;
      m.face(
        [x, y, z],
        [x, y, z + 4.945],
        [x + 3.96, y, z + 4.945],
        [x + 3.96, y, z],
        0x837568,
        shade,
      );
    }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 15; i++) {
      const x = s * (22 + i * 18),
        h = 56 + rand() * 25 + (i % 4 === 0 ? 25 : 0);
      b(x, h / 2, 3, 18.2, h, 13, stone, 0.62 + rand() * 0.1);
      b(x + s * 3, h * 0.35, -4, 6, h * 0.74, 10, 0x786e64, undefined, -s * 3);
      b(x, h * 0.38, -3, 1.8, h * 0.8, 6, iron);
      for (let j = 0; j < 6; j++)
        b(x + s * 7.2, j * 9 + 5, -4.3, 0.65, 8, 2, black);
      for (const j of [7, 31, 49]) b(x, j, -3.6, 18, 0.34, 1, iron);
      b(x, 5, 57, 18.2, 26, 8, stone);
      b(x, 11, 62, 3, 24, 4, iron);
    }
    // layered jambs and deep load bearing ribs
    for (const z of [2, 57]) {
      const h = z === 2 ? 22 : 11;
      b(0, h + 18, z, 27, 10, 9, stone, 0.58);
      for (let j = 0; j < 9; j++) {
        b(s * (1 + j * 1.54), h + 18, z - 4.64, 0.38, 9, 0.57, iron);
        b(
          s * (1 + j * 1.54),
          h + 19,
          z - 4.98,
          0.15,
          3,
          0.18,
          bulb,
          j % 3 ? 0.56 : 1.15,
        );
      }
      for (let j = 0; j < 3; j++) {
        b(0, h + 14.5 + 4 * j, z - 4.65, 29, 0.29, 1.34, iron);
        b(0, h + 14.9 + 4 * j, z - 5.24, 29, 0.11, 0.12, rust);
      }
      b(15 * s, h + 8, z, 4, 34, 11, iron);
      b(17 * s, h + 11, z, 1.6, 32, 12, stone);
      for (let i = 0; i < 32; i++) {
        const rad = (k: number) => (PI * k) / 32;
        const p = (k: number, r: number, q: number): V => [
          r * cos(rad(k)),
          h + r * sin(rad(k)),
          z + q,
        ];
        for (const f of [-1, 1]) {
          if (s === 1) {
            const a = p(i, 13, f * 4.55),
              c = p(i + 1, 13, f * 4.55);
            m.face(
              a,
              c,
              [c[0], h + 13, c[2]],
              [a[0], h + 13, a[2]],
              stone,
              0.58,
            );
            for (const [r, w] of [
              [13, 3],
              [12.5, 0.5],
              [16, 0.3],
            ]) {
              const t = f * (r === 13 ? 4.7 : 4.95);
              m.face(
                p(i, r, t),
                p(i + 1, r, t),
                p(i + 1, r + w, t),
                p(i, r + w, t),
                r === 13 ? stone : iron,
                0.62 + rand() * 0.19,
              );
            }
            m.face(
              p(i, 12.5, 5),
              p(i + 1, 12.5, 5),
              p(i + 1, 12.5, -5),
              p(i, 12.5, -5),
              iron,
              0.42,
            );
          }
        }
      }
      b(14.25 * s, h * 0.5, z, 3.5, h, 10, stone, 0.61);
      b(12.45 * s, h * 0.5, z, 0.32, h, 10, iron);
      for (let i = 0; i < 4; i++) {
        b(s * (13 + i * 0.94), h * 0.5, z - 5.1, 0.22, h, 1, iron);
        b(s * 12.2, 3 + i * 3.9, z - 4, 0.26, 1, 0.45, bulb, 1.4);
      }
    }
    // Depot interior
    b(s * 26, 14, 31, 9, 32, 48, iron);
    for (let j = 0; j < 5; j++) {
      const z = 11 + j * 10;
      b(s * 21, 12, z, 4, 29, 3, stone);
      b(s * 19.1, 3, z, 1, 7, 4, rust);
      b(s * 18.5, 6, z, 0.35, 1.8, 0.5, bulb, 1.42);
      b(s * 19, 10, z, 6, 1.2, 10, black);
      for (let k = 0; k < 3; k++)
        b(s * 16.3, 10.6 + k * 0.45, z, 0.11, 0.13, 10, rust);
      // Pleated vertical standards facing the gate and catwalk handrails.
      for (let k = 0; k < 10; k++) {
        const X = (j: number) => s * (12 + j * 0.42),
          Z = (j: number) => z + 0.17 * sin(1.33 * j);
        const cloth = (a: number, lo: number, hi: number, col: number) => {
          const drop = (q: number) =>
            lo - (lo === 6 ? 1.9 * Math.sin((PI * q) / 10) : 0);
          m.face(
            [X(a), drop(a), Z(a)],
            [X(a + 1), drop(a + 1), Z(a + 1)],
            [X(a + 1), hi, Z(a + 1)],
            [X(a), hi, Z(a)],
            col,
            0.8 + 0.18 * sin(1.33 * a),
          );
        };
        const trim = k === 0 || k === 9;
        cloth(k, 6, 9, trim ? 0xd29245 : 0x832916);
        cloth(k, 9, 9.25, 0xffc474);
        cloth(k, 9.25, 17.5, trim || k === 4 || k === 5 ? 0xe3ac55 : 0x8d2a17);
      }
      b(s * 14, 17.6, z, 5.1, 0.25, 0.38, iron);
      for (let k = 0; k < 6; k++)
        b(s * 16.3, 11, z + k * 1.7 - 4, 0.12, 1.3, 0.14, iron);
      for (let k = 0; k < (j % 3) + 1; k++) {
        const cx = s * (16.4 + k * 0.48),
          cz = 14 + j * 8;
        b(cx, 1 + 2 * k, cz, 2.65, 1.96, 3, 0x80684f);
        for (const q of [-1, 1])
          b(cx + q * 1.08, 1 + 2 * k, cz, 0.18, 2, 3.08, iron);
      }
    }
    for (let j = -3; j <= 12; j++) {
      b(6.34 * s, 0.04, 5 * j, 0.13, 0.07, 3.6, 0xf9b55b, 0.88);
      b(11.65 * s, 0.46, 5 * j, 0.32, 1.05, 0.32, iron);
      b(11.65 * s, 1.03, 5 * j, 0.28, 0.29, 0.28, 0xffaf46, 1.48);
    }
    for (let i = 0; i < 12; i++) {
      const z = 19 + 2.3 * i;
      b(s * 5, 0.045, z, 0.66, 0.055, 1.03, 0xdca458, 0.9, 0.38);
    }
    for (const z of [13, 47]) {
      b(s * 11, 18, z, 23, 2.2, 2.8, iron);
      for (let i = 0; i < 5; i++)
        b(s * (1 + i * 4), 16.8, z, 2, 0.27, 0.4, 0xffdcac, 1.24);
    }
    for (let j = 0; j < 16; j++) {
      b(s * 15, 1 + j * 1.4, -3.2, 4.7, 0.059, 8, black);
      b(s * 20.3, 1 + j * 3, -12, 6, 0.26, 0.8, black);
      b(s * 13.4, j * 1.38, -7.47, 0.17, 0.16, 0.19, 0xbaa476);
    }
    for (let j = 0; j < 6; j++) {
      const y = 3 + 5.3 * j;
      b(25 * s, y, -9, 13, 0.47, 8, iron);
      for (let k = 0; k < 9; k++)
        b(s * (19 + k * 1.57), y + 0.71, -13, 0.12, 1.37, 0.12, black);
      b(25 * s, y + 1.4, -13, 13, 0.12, 0.13, rust);
      b(24 * s, y - 0.5, -12, 1, 0.13, 0.34, bulb, 1.4);
    }
    b(s * 20, 41, -9, 6, 80, 5, 0x7a7266);
    for (let i = 0; i < 3; i++)
      b(s * (18 + 2 * i), 41, -11.7, 0.5, 83, 1, iron);
    b(s * 20, 24, -12.5, 4, 21, 0.2, 0x913a1d, 0.77);
    b(s * 20, 27, -12.72, 0.18, 13, 0.14, 0xf6ba73);
  }
  return m;
}
export function valley(rocks = stones, horizon = true) {
  const m = new Shape();
  function crag(x: number, z: number, r: number, h: number) {
    const y = height(x, z) - 1;
    // Fractured basalt outcrops. Ragged strata share a slant across each group.
    const leaning = rand() * 0.37 - 0.08;
    for (let j = 0; j < 6; j++) {
      const t = (2 * PI * j) / 5,
        rad = j === 5 ? r * 0.64 : r * (0.31 + rand() * 0.17),
        high = j === 5 ? h : h * (0.22 + rand() * 0.59);
      const X = x + (j === 5 ? 0 : cos(t) * r * 0.55),
        Z = z + (j === 5 ? 0 : sin(t) * r * 0.55);
      const levels: V[][] = [[], [], [], []];
      for (let i = 0; i < 8; i++) {
        const a = i * PI * 0.25 + t,
          rr = rad * (0.78 + rand() * 0.36),
          top = high * (0.74 + 0.22 * rand() + 0.15 * cos(a));
        for (let l = 0; l < 4; l++) {
          const dy = [-8, top * 0.18, top * 0.86, top][l],
            extent = rr * [1.51, 1, 0.68, 0.35][l] * (0.84 + rand() * 0.33);
          levels[l].push([
            X + cos(a) * extent + leaning * dy,
            y + dy,
            Z + sin(a) * extent,
          ]);
        }
      }
      for (let i = 0; i < 8; i++) {
        const k = (i + 1) % 8;
        for (let l = 0; l < 3; l++) {
          const low = levels[l],
            up = levels[l + 1];
          if (l === 1 && !horizon) {
            const point = (idx: number, d: number): V => {
              const u = low[idx],
                v = up[idx];
              const k = d + 0.034 * sin(idx * 3.16 + d * 3);
              const ledge = 1 + 0.035 * sin(39 * d);
              return [
                X + (u[0] + (v[0] - u[0]) * k - X) * ledge,
                u[1] + (v[1] - u[1]) * k,
                Z + (u[2] + (v[2] - u[2]) * k - Z) * ledge,
              ];
            };
            const cuts = [0.28, 0.33, 0.47, 0.72, 0.77, 0.83, 1];
            let a = low[i],
              b = low[k];
            cuts.forEach((f, t) => {
              const c = f === 1 ? up[i] : point(i, f),
                d = f === 1 ? up[k] : point(k, f);
              m.face(
                a,
                c,
                d,
                b,
                [
                  0x594841, 0x34282a, 0x534139, 0x473738, 0x775749, 0x3e3031,
                  0x665345,
                ][t],
              );
              a = c;
              b = d;
            });
            continue;
          }
          m.face(
            low[i],
            up[i],
            up[k],
            low[k],
            l === 2 ? 0x87786a : rand() > 0.5 ? 0x62584d : 0x514744,
          );
        }
        const tip: V = [X + high * leaning, y + high * 0.98, Z];
        m.face(levels[3][i], tip, tip, levels[3][k], 0x796957, 0.92);
      }
    }
  }
  rocks.forEach(([x, z, r]) => crag(x, z, r, r * 0.79));
  if (!horizon) return m;
  for (let i = 0; i < 44; i++) {
    const a = (i * PI) / 22;
    crag(640 * cos(a), 335 + 606 * sin(a), 38 + rand() * 39, 12 + rand() * 45);
  }
  for (let i = 0; i < 920; i++) {
    const x = rand() * 940 - 470,
      z = rand() * 825 - 67,
      r = 0.1 + rand() ** 4 * 0.94;
    if (abs(x) < 23 && z < 65) continue;
    m.box(
      x,
      height(x, z),
      z,
      r,
      r * 0.84,
      r * 1.1,
      0x675348,
      undefined,
      0.26 * r,
    );
  }
  return m;
}
export function mine() {
  const m = new Shape();
  for (const s of [-1, 1]) {
    const x = 15 * s;
    m.ring(x, 1.1, 0, 0.4, 0.4, 3.9, iron, 1, 8, 0.42);
    m.ring(x, 3.04, 0, 0.25, 0.25, 0.44, bulb, 1, 8, 1, 1.65);
    m.box(x, 2.54, 0, 0.7, 0.24, 0.7, black);
  }
  return m;
}
// Low outcrops hug the actual field, with separate points catching the sun.
export function crystals(x: number, z: number) {
  const m = new Shape();
  for (let i = 0; i < 85; i++) {
    const a = i * 2.4,
      r = 3 + 13 * Math.sqrt(rand()),
      u = x + r * cos(a),
      v = z + r * sin(a);
    const Y = height(u, v);
    for (let j = 0; j < 3; j++) {
      const w = 0.12 + rand() * 0.45,
        h = (0.2 + rand() * 0.67) * (j === 0 ? 1.5 : 0.85);
      const base = (k: number): V => [
        u + j * 0.37 + w * cos(k * PI * 0.5),
        Y - 0.32,
        v + w * sin(k * PI * 0.5),
      ];
      const tip: V = [u + 0.32 + j * 0.37, Y + h, v - 0.18];
      for (let k = 0; k < 4; k++)
        m.face(
          base(k),
          base(k + 1),
          tip,
          tip,
          [0xffc156, 0xbc5018, 0xf98b28, 0xffdf80][k],
          0.72 + 0.59 * rand(),
        );
    }
  }
  return m;
}
export function auger() {
  const m = new Shape();
  m.ring(0, 1.25, 0, 0.19, 0.19, 2.65, iron, 1);
  for (let i = 0; i < 48; i++) {
    const v = (k: number, r: number): V => [
      cos(k * 0.39) * r,
      0.043 * k,
      sin(k * 0.39) * r,
    ];
    m.face(
      v(i, 0.17),
      v(i, 0.5),
      v(i + 1, 0.5),
      v(i + 1, 0.17),
      0xf29b37,
      0.82 + 0.23 * cos(i * 0.39),
    );
    m.face(
      v(i, 0.5),
      v(i, 0.5).map((x, j) => (j === 1 ? x + 0.09 : x)) as V,
      v(i + 1, 0.5).map((x, j) => (j === 1 ? x + 0.09 : x)) as V,
      v(i + 1, 0.5),
      0xa7602d,
    );
  }
  return m;
}
export function vehicle(index = 0) {
  const m = new Shape(),
    b = m.box.bind(m),
    r = m.ring.bind(m);
  const paint = rigs[index].color,
    steel = 0x746e67;
  for (let j = 0; j < 8; j++) {
    b(-1.4 + 0.36 * j, 3.05, -1.84, 0.24, 0.15, 1.36, steel);
    b(-1.4 + 0.36 * j, 1.1, -2.86, 0.12, 0.57, 0.14, iron);
    b(-1.44 + 0.326 * j, 3.24, -2.97, 0.084, 0.084, 0.075, 0xb3a189);
  }
  b(-0.9, 3.59, 0.14, 0.08, 1.01, 0.05, iron);
  for (let j = 0; j < 3; j++)
    b(-0.93, 3.23 + 0.24 * j, 0.14, 2.17, 0.03, 0.055, 0x50686c);
  for (const s of [-1, 1]) {
    b(s * 2.17, 1.89, -1.1, 0.23, 0.08, 3.8, steel);
    b(s * 1.77, 1.4, -2.98, 1, 0.14, 0.21, black);
    b(s * 1.7, 2.06, -2.99, 1.06, 0.11, 0.26, paint);
    for (let j = 0; j < 6; j++)
      b(s * (0.34 + j * 0.32), 1.32, -3.01, 0.11, 0.1, 0.1, steel);
    for (let j = 0; j < 6; j++)
      b(s * 1.7, 0.23 + j * 0.22, -2.89, 0.14, 0.106, 0.094, iron);
  }
  b(-2.37, 2.78, -0.83, 1.67, 0.35, 0.87, iron);
  r(-2.95, 2.68, -0.83, 0.51, 0.51, 0.87, paint, 1, 12);
  for (const y of [2.36, 2.72, 3.05])
    r(-2.95, y, -0.83, 0.53, 0.53, 0.08, black, 1, 12);
  b(0, 1.16, 0, 3.62, 1.07, 5.65, black);
  b(0, 1.92, 0, 4.35, 0.44, 6.1, paint);
  b(0, 2.32, -0.4, 3.73, 1.36, 4.81, paint);
  b(-0.9, 3.3, 1.35, 2.15, 1.95, 2.31, paint);
  b(-0.9, 3.59, 1.35, 2.19, 1.06, 2.35, 0x334448);
  b(-0.9, 4.33, 1.35, 2.36, 0.2, 2.57, paint);
  for (let i = 0; i < 4; i++)
    for (const z of [0.16, 2.54])
      b(-1.94 + i * 0.69, 3.58, z, 0.078, 1.26, 0.075, iron);
  for (const s of [-1, 1]) {
    b(s * 1.74, 0.91, 0, 1.1, 1.7, 5.43, black);
    for (let j = 0; j < 7; j++) {
      r(s * 1.89, 0.85, -2.22 + j * 0.74, 0.65, 0.65, 0.89, iron, 0, 10);
      r(s * 1.95, 0.85, -2.22 + j * 0.74, 0.39, 0.39, 0.91, steel, 0, 8);
    }
    for (let j = 0; j < 17; j++)
      b(1.76 * s, 1.72, -2.72 + j * 0.34, 1.22, 0.16, 0.216, 0x484440);
    for (const z of [-1, 1]) {
      for (let j = 0; j < 6; j++)
        b(s * 1.76, 0.21 + j * 0.28, z * 2.763, 1.14, 0.163, 0.16, 0x615c56);
      for (let i = 0; i < 2; i++)
        r(
          s * (1.49 + i * 0.33),
          1.72,
          z * 3.1,
          0.132,
          0.132,
          0.11,
          z < 0 ? 0xff3520 : 0xffdfab,
          2,
          10,
          1,
          1.4,
        );
    }
    b(s * 2.1, 2.78, -0.98, 0.08, 0.09, 3.89, 0xffac37);
    for (let j = 0; j < 5; j++)
      b(s * 2.1, 2.42, -2.91 + 0.95 * j, 0.075, 0.85, 0.075, 0xf4a839);
    b(s * 1.82, 1.27, -2.99, 0.105, 0.8, 0.11, iron);
    for (let j = 0; j < 4; j++)
      b(s * 1.02, 4.52, 0.38 + j * 0.42, 0.24, 0.14, 0.24, bulb, 1.3);
  }
  b(-0.48, 2.58, -2.868, 2.4, 1.36, 0.19, black);
  for (let i = 0; i < 9; i++)
    b(-0.48, 2.02 + i * 0.149, -2.99, 2.41, 0.05, 0.14, 0x988977);
  for (const x of [-1.67, 0.73]) b(x, 2.58, -3, 0.11, 1.38, 0.16, paint);
  for (const x of [1.07, 1.68]) {
    r(x, 2.91, -2.51, 0.299, 0.299, 1.67, 0x98948a, 1);
    for (const y of [2.42, 3.39]) r(x, y, -2.51, 0.325, 0.325, 0.1, iron, 1);
    r(x, 3.85, -2.51, 0.11, 0.11, 0.26, steel, 1);
  }
  r(1.74, 4.38, -1.41, 0.029, 0.029, 3.16, iron, 1, 6, 0.27);
  r(1, 3.19, 0.94, 0.72, 0.72, 0.43, iron, 1);
  r(1, 3.6, 1.81, 0.26, 0.26, 2.39, steel);
  for (let j = 0; j < 5; j++)
    r(1, 3.6, 2.51 + j * 0.13, 0.34, 0.34, 0.08, iron);
  for (const side of [-1, 1]) {
    if (index === 4) {
      // Paired swept radiators and a narrow dorsal fairing.
      for (let k = 0; k < 5; k++)
        b(
          side * 1.81,
          2.73 + k * 0.2,
          -1.95 + k * 0.22,
          0.27,
          0.12,
          2.1 - k * 0.15,
          k === 4 ? 0xe6be78 : paint,
          1,
          0.3 * side,
        );
      b(side * 1.81, 3.32, -1.58, 0.12, 1.57, 0.53, paint, 1, 0.29 * side);
    }
    if (index === 5) {
      b(side * 1.75, 2.7, -1.33, 1.03, 1.36, 3.22, paint);
      for (let k = 0; k < 5; k++)
        b(side * 1.75, 3.4, -2.73 + k * 0.68, 1.16, 0.15, 0.17, iron);
      b(side * 1.75, 3.06, -2.96, 0.85, 0.15, 0.09, 0xffc268);
    }
    if (index === 1)
      b(side * 1.78, 3.28, -2.4, 0.14, 1.5, 1.58, paint, 1, 0.4 * side);
    if (index === 2) r(side * 1.8, 2.72, -0.8, 0.55, 0.55, 3.32, paint, 2, 14);
    if (index === 3)
      for (let j = 0; j < 6; j++)
        b(
          side * 1.73,
          2.58,
          -2.56 + j * 0.52,
          0.6,
          0.7,
          0.18,
          paint,
          1,
          0.32 * side,
        );
  }
  return m;
}
export function pilot() {
  const m = new Shape();
  m.ring(0, 1.14, 0, 0.263, 0.17, 0.74, 0x584b3c, 1, 9, 1.24);
  m.ring(0, 1.65, 0, 0.2, 0.214, 0.24, iron, 1, 16, 1.06);
  m.ring(0, 1.807, 0, 0.21, 0.221, 0.092, 0x615543, 1, 16, 0.83);
  m.ring(0, 1.886, 0, 0.174, 0.184, 0.069, iron, 1, 16, 0.44);
  for (const sign of [-1, 1]) {
    m.ring(sign * 0.2, 1.7, 0, 0.088, 0.073, 0.063, 0x9b855d, 0, 10);
    m.ring(sign * 0.29, 1.409, 0, 0.17, 0.21, 0.164, 0x887157, 1, 9, 0.78);
    m.box(sign * 0.178, 1.18, -0.385, 0.04, 0.48, 0.039, 0x362f22);
    m.box(sign * 0.147, 1.048, -0.39, 0.053, 0.07, 0.027, 0xc1a375);
    m.box(sign * 0.28, 0.89, -0.16, 0.148, 0.193, 0.16, 0x78573a);
  }
  for (let j = 0; j < 4; j++)
    m.box(0, 1.064 + 0.025 * j, -0.382, 0.21, 0.012, 0.025, iron);
  const cloth = (i: number, q: number): V => {
    const a = (i * PI) / 16;
    return [
      cos(a) * (0.32 + q * 0.19),
      1.24 - q * (0.78 + 0.04 * sin(5 * a)),
      sin(a) * (0.2 + 0.042 * sin(13 * a) + q * 0.28) - q * q * 0.2,
    ];
  };
  for (let j = 0; j < 32; j++)
    for (let k = 0; k < 3; k++)
      m.face(
        cloth(j, k / 3),
        cloth(j, (k + 1) / 3),
        cloth(j + 1, (k + 1) / 3),
        cloth(j + 1, k / 3),
        0x64503b,
      );
  m.ring(0, 1.745, 0, 0.21, 0.22, 0.12, black, 1);
  m.ring(0, 1.51, 0, 0.268, 0.23, 0.14, rust, 1);
  m.box(0, 1.21, -0.217, 0.43, 0.54, 0.2, black);
  m.box(0, 1.22, -0.32, 0.34, 0.44, 0.09, 0x8a7560);
  for (const s of [-1, 1])
    m.ring(0.23 * s, 1.23, -0.27, 0.052, 0.052, 0.39, steelColor, 1, 8);
  m.box(0, 1.29, -0.38, 0.06, 0.14, 0.02, bulb, 1.2);
  return m;
}
const steelColor = 0x8f8578;
export function limb(leg: boolean) {
  const m = new Shape();
  m.ring(
    0,
    -0.2,
    0,
    leg ? 0.134 : 0.107,
    leg ? 0.128 : 0.102,
    0.41,
    0x594935,
    1,
    8,
    1.08,
  );
  m.ring(0, -0.53, 0, 0.093, 0.088, 0.34, iron, 1, 8, 1.21);
  m.box(0, -0.718, leg ? 0.06 : 0, 0.209, 0.18, leg ? 0.355 : 0.17, black);
  return m;
}
export function segment(head: boolean) {
  const m = new Shape(),
    n = head ? 40 : 20;
  m.ring(0, 0, 0, 5, 5, 3.9, 0x705445, 2, n, 0.91);
  for (let i = 0; i < n; i++) {
    const p = (j: number, r: number, z: number): V => [
      cos((2 * PI * j) / n) * r,
      sin((2 * PI * j) / n) * r,
      z,
    ];
    m.face(
      p(i, 5.5, -2),
      p(i + 1, 5.5, -2),
      p(i + 1, 4.72, 1.8),
      p(i, 4.72, 1.8),
      i % 3 ? 0x675349 : 0x8e7967,
    );
    if (i % 2 === 0) {
      const scale = head ? 1.5 : 1;
      const tip = p(i + 0.58, 5.5 + scale * (0.57 + 0.74 * rand()), -2.7);
      m.face(p(i, 5.52, -2), p(i + 1, 5.52, -2), tip, tip, 0x937356, 0.85);
      m.face(p(i + 0.5, 4.9, 1.3), p(i, 5.52, -2), tip, tip, 0x382928, 0.85);
      m.face(
        p(i + 1, 5.52, -2),
        p(i + 0.5, 4.9, 1.3),
        tip,
        tip,
        0x654534,
        0.85,
      );
    }
    if (head) {
      if (i % 5 === 0) {
        // Eight hooked exterior jaws frame the recessed rings of teeth.
        const root = p(i + 1, 5.45, 1.2),
          elbow = p(i + 1.6, 5.7, 4.3);
        const left = p(i, 4.8, 3.1),
          right = p(i + 2.4, 4.8, 3.1);
        const tip = p(i + 2.35, 3.45, 6.3);
        m.face(root, left, elbow, elbow, 0x9b6841, 0.78);
        m.face(root, elbow, right, right, 0x503428, 0.88);
        m.face(left, elbow, tip, tip, 0xffd39a, 0.86);
        m.face(elbow, right, tip, tip, 0xa5704a, 0.91);
      }
      m.face(
        p(i, 4.9, 1.8),
        p(i + 1, 4.9, 1.8),
        p(i + 1, 4.7, 3.4),
        p(i, 4.7, 3.4),
        0x442923,
      );
      m.face(
        p(i, 4.7, 3.4),
        p(i + 1, 4.7, 3.4),
        p(i + 1, 3.99, 3.45),
        p(i, 3.99, 3.45),
        0x995339,
        1,
      );
      m.face(
        p(i, 4, 3.45),
        p(i + 1, 4, 3.45),
        p(i + 0.5, 2.5 + rand(), 3.9),
        p(i + 0.5, 2.5 + rand(), 3.9),
        0xffe3ad,
        0.87,
      );
    }
  }
  if (head) {
    m.ring(0, 0, 2.06, 4.41, 4.41, 0.46, 0x160905, 2, 40, 1, 1);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 38; i++) {
        const t = (i * PI) / 19 + j * 0.33,
          r = 3.74 - j * 0.65,
          z = 3.24 - j * 0.35;
        const v = (a: number, b: number, c: number): V => [
          b * cos(a),
          b * sin(a),
          c,
        ];
        const tip = v(t + 0.13, r - 0.65 - rand() * 0.45, z + 0.2);
        m.face(
          v(t, r, z),
          v(t + 0.15, r, z),
          tip,
          tip,
          0xfbc47f,
          0.82 - j * 0.18,
        );
      }
  }
  return m;
}
