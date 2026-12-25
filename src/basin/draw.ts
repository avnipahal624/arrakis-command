import * as T from "three";
import { waterHeight } from "./delta";
import { grades } from "./lighting";
import type { Ground } from "./ground";
import { clamp } from "./sim";
const { floor, sin, cos, PI, max, min } = Math;
const random = new Float32Array(256 * 256);
let seed = 941;
for (let i = 0; i < random.length; i++) {
  seed = (seed * 16807) % 2147483647;
  random[i] = seed / 2147483647;
}
function noise(x: number, y: number, mask = 255) {
  const h = floor(x),
    k = floor(y),
    a = h & mask,
    b = (h + 1) & mask,
    c = (k & mask) * 256,
    d = ((k + 1) & mask) * 256;
  let u = x - h,
    v = y - k;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  return (
    ((1 - u) * random[a + c] + u * random[b + c]) * (1 - v) +
    ((1 - u) * random[a + d] + u * random[b + d]) * v
  );
}
const sqrtNormal = (x: number, z: number) => Math.sqrt(1 + x * x + z * z);
function fbm(x: number, y: number, oct = 6) {
  let val = 0,
    f = 1;
  for (let i = 0; i < oct; i++, f *= 2) val += (noise(x * f, y * f) - 0.5) / f;
  return val;
}
// A tile of mineral flecks, erosion and wind ripples shared between both renderers.
export function surface(sand = false) {
  const data = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < 65536; i++) {
    const x = (i % 256) / 256,
      y = floor(i / 256) / 256;
    let grain = 0;
    for (let f = 4; f <= 128; f *= 2)
      grain +=
        ((noise(x * f, y * f, f - 1) - 0.5) * (sand ? 16 : 38)) /
        Math.pow(f / 4, 0.28);
    // Derive a periodic tangent normal from a wind-sheared ripple profile.
    // Bake its response to the fixed low sun for both rasterizers.
    const u = 2 * PI * x,
      v = 2 * PI * y;
    const phase =
      5 * u +
      18 * v +
      4 * sin(u) +
      2 * sin(2 * u + v) +
      1.5 * cos(3 * u - 2 * v);
    const slope = 0.14 * cos(phase) + 0.057 * cos(phase * 2 + 0.65);
    const nx =
      (-slope *
        (5 + 4 * cos(u) + 4 * cos(2 * u + v) - 4.5 * sin(3 * u - 2 * v))) /
      18;
    const nz =
      (-slope * (18 + 2 * cos(2 * u + v) + 3 * sin(3 * u - 2 * v))) / 18;
    const ripple = clamp(
      (0.22 - 0.2 * nx + 0.95 * nz) / sqrtNormal(nx, nz),
      0,
      1,
    );
    const value = clamp(
      (sand ? 218 : 231) +
        grain +
        (random[i] - 0.5) * (sand ? 21 : 37) +
        (sand ? 148 * (ripple - 0.16) : 0),
      138,
      255,
    );
    data.set([value, value, value, 255], i * 4);
  }
  const tex = new T.DataTexture(data, 256, 256);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.colorSpace = T.SRGBColorSpace;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
export function sky(area = 0) {
  const grade = grades[area];
  const image = document.createElement("canvas");
  image.width = 2048;
  image.height = 440;
  const ctx = image.getContext("2d")!,
    pixels = ctx.createImageData(2048, 440),
    data = pixels.data;
  for (let j = 0; j < 440; j++)
    for (let i = 0; i < 2048; i++) {
      const y = j / 440,
        x = i / 2048;
      const a = fbm(x * 14, y * 3, 5),
        b = fbm(x * 24 + a, y * 6 + a, 6);
      const t = clamp(
        y * 0.84 +
          0.24 +
          0.23 * a -
          0.65 * max(0, b + 0.16) * (1 - y ** 5) -
          0.55 * max(0, y - 0.54) * max(0, b + 0.35),
        0,
        1,
      );
      const dx = i - 958,
        dy = j - 357,
        sun = Math.hypot(dx, dy),
        ang = Math.atan2(dy, dx);
      const rays =
        1 +
        0.15 * sin(ang * 8 + a * 4) +
        0.12 * cos(ang * 23 + sun * 0.01) +
        0.1 * sin(ang * 43);
      const corona =
        1.55 * Math.exp(-Math.abs(sun - 21) / 3.6) +
        0.68 * Math.exp(-Math.abs(sun - 21) / (18 * rays)) +
        0.42 * Math.exp(-sun / 88);
      const disk = clamp((Math.hypot(dx - 1.2, dy - 0.37) - 19.4) * 1.8, 0, 1);
      const haze = clamp((y - 0.86) * 8, 0, 1);
      const k = (i + j * 2048) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const air = grade.sky[ch] + (grade.fog[ch] - grade.sky[ch]) * t;
        const light = air + corona * (ch === 0 ? 250 : ch === 1 ? 193 : 110);
        data[k + ch] =
          ((1 - disk) * (13 + ch * 4 + sun * 0.5) + light * disk) * (1 - haze) +
          grade.fog[ch] * haze;
      }
      data[k + 3] = 255;
    }
  ctx.putImageData(pixels, 0, 0);
  return image;
}
// Z-buffered triangle renderer for browsers running without WebGL2. It consumes
// the same indexed world meshes and camera, including near plane clipping.
export class Raster {
  ctx: CanvasRenderingContext2D;
  image: ImageData;
  depth = new Float32Array(0);
  view = new T.Matrix4();
  clip = new T.Matrix4();
  frustum = new T.Frustum();
  verts = new Float32Array(0);
  w = 0;
  h = 0;
  f = 0;
  terrain = false;
  constructor(
    canvas: HTMLCanvasElement,
    private grade = grades[0],
    private ground?: Ground,
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.image = this.ctx.createImageData(1, 1);
  }
  resize(w: number, h: number) {
    const scale = Math.min(1, 820 / w, 534 / h);
    this.w = this.ctx.canvas.width = floor(w * scale);
    this.h = this.ctx.canvas.height = floor(h * scale);
    this.depth = new Float32Array(this.w * this.h);
    this.image = this.ctx.createImageData(this.w, this.h);
  }
  private flow?: Uint8Array;
  private phase = 0;
  private pool?: Raster;
  private reflected?: Raster;
  private readonly mirror = new T.Matrix4()
    .makeScale(1, -1, 1)
    .setPosition(0, 2 * waterHeight, 0);
  draw(scene: T.Scene, cam: T.PerspectiveCamera, clock = 0, mirrors = true) {
    scene.updateMatrixWorld();
    this.reflected = undefined;
    if (
      mirrors &&
      Math.abs(cam.position.z + 12) < 89 &&
      Math.abs(cam.position.x) < 66
    ) {
      // The fallback reflects just the static architecture and planting.
      // A quarter-width buffer is enough under the ripples.
      this.pool ??= new Raster(document.createElement("canvas"), this.grade);
      if (
        this.pool.w !== floor(this.w / 4) ||
        this.pool.h !== floor(this.h / 4)
      )
        this.pool.resize(this.w / 4, this.h / 4);
      this.pool.pass(scene, cam, true);
      this.reflected = this.pool;
    }
    this.phase = Math.floor(clock * 28);
    this.pass(scene, cam, false);
    this.ctx.putImageData(this.image, 0, 0);
  }
  private pass(scene: T.Scene, cam: T.PerspectiveCamera, mirror: boolean) {
    this.f = this.h * 0.5 * cam.projectionMatrix.elements[5];
    this.depth.fill(0);
    this.image.data.fill(0);
    const view = mirror
      ? new T.Matrix4().multiplyMatrices(cam.matrixWorldInverse, this.mirror)
      : cam.matrixWorldInverse;
    this.frustum.setFromProjectionMatrix(
      this.clip.multiplyMatrices(cam.projectionMatrix, view),
    );
    // Match the frustum to the depth where surfaces disappear into fog.
    const far = mirror ? 100 : Math.min(315, this.grade.far);
    this.frustum.planes[4].constant += far - cam.far;
    const side = (this.w * 0.5) / this.f;
    const top = (this.h * 0.5) / this.f;
    scene.traverseVisible((o) => {
      if (mirror && !o.userData.reflect) return;
      if (!(o instanceof T.Mesh) || !this.frustum.intersectsObject(o)) return;
      const g = o.geometry as T.BufferGeometry,
        p = g.attributes.position.array,
        c = g.attributes.tint.array,
        uv = g.attributes.uv.array,
        ix = g.index!.array;
      this.terrain = o.userData.terrain === true;
      this.flow = o.userData.flow;
      const tex = o.material.map.image.data as Uint8Array;
      const e = this.view.multiplyMatrices(view, o.matrixWorld).elements;
      if (this.verts.length < p.length) this.verts = new Float32Array(p.length);
      const v = this.verts;
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i],
          y = p[i + 1],
          z = p[i + 2];
        v[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
        v[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        v[i + 2] = -e[2] * x - e[6] * y - e[10] * z - e[14];
      }
      for (let j = 0; j < ix.length; j += 3) {
        const a = ix[j] * 3,
          b = ix[j + 1] * 3,
          d = ix[j + 2] * 3,
          az = v[a + 2],
          bz = v[b + 2],
          cz = v[d + 2];
        // Both reflected meshes use world coordinates. Omit submerged paving.
        if (mirror && Math.max(p[a + 1], p[b + 1], p[d + 1]) <= waterHeight)
          continue;
        if (az > far && bz > far && cz > far) continue;
        if (
          (v[a + 1] > az * top && v[b + 1] > bz * top && v[d + 1] > cz * top) ||
          (v[a + 1] < -az * top && v[b + 1] < -bz * top && v[d + 1] < -cz * top)
        )
          continue;
        if (
          (v[a] > az * side && v[b] > bz * side && v[d] > cz * side) ||
          (v[a] < -az * side && v[b] < -bz * side && v[d] < -cz * side)
        )
          continue;
        if (az < 0.18 && bz < 0.18 && cz < 0.18) continue;
        if (az > 0.18 && bz > 0.18 && cz > 0.18) {
          this.tri(
            v[a],
            v[a + 1],
            az,
            uv[ix[j] * 2],
            uv[ix[j] * 2 + 1],
            v[b],
            v[b + 1],
            bz,
            uv[ix[j + 1] * 2],
            uv[ix[j + 1] * 2 + 1],
            v[d],
            v[d + 1],
            cz,
            uv[ix[j + 2] * 2],
            uv[ix[j + 2] * 2 + 1],
            c[a],
            c[a + 1],
            c[a + 2],
            tex,
            c[b],
            c[b + 1],
            c[b + 2],
            c[d],
            c[d + 1],
            c[d + 2],
          );
        } else {
          const poly: number[][] = [];
          for (let l = 0; l < 3; l++) {
            const u = ix[j + l],
              n = ix[j + ((l + 1) % 3)],
              s = u * 3,
              t = n * 3,
              Z = v[s + 2],
              W = v[t + 2];
            if (Z >= 0.18)
              poly.push([v[s], v[s + 1], Z, uv[u * 2], uv[u * 2 + 1]]);
            if (Z >= 0.18 !== W >= 0.18) {
              const q = (0.18 - Z) / (W - Z);
              poly.push([
                v[s] + (v[t] - v[s]) * q,
                v[s + 1] + (v[t + 1] - v[s + 1]) * q,
                0.18,
                uv[u * 2] + (uv[n * 2] - uv[u * 2]) * q,
                uv[u * 2 + 1] + (uv[n * 2 + 1] - uv[u * 2 + 1]) * q,
              ]);
            }
          }
          for (let k = 2; k < poly.length; k++) {
            const [A, B, C] = [poly[0], poly[k - 1], poly[k]];
            this.tri(
              A[0],
              A[1],
              A[2],
              A[3],
              A[4],
              B[0],
              B[1],
              B[2],
              B[3],
              B[4],
              C[0],
              C[1],
              C[2],
              C[3],
              C[4],
              c[a],
              c[a + 1],
              c[a + 2],
              tex,
              c[b],
              c[b + 1],
              c[b + 2],
              c[d],
              c[d + 1],
              c[d + 2],
            );
          }
        }
      }
    });
  }
  tri(
    ax: number,
    ay: number,
    az: number,
    au: number,
    av: number,
    bx: number,
    by: number,
    bz: number,
    bu: number,
    bv: number,
    cx: number,
    cy: number,
    cz: number,
    cu: number,
    cv: number,
    r: number,
    g: number,
    b: number,
    tex: Uint8Array,
    r1: number,
    g1: number,
    b1: number,
    r2: number,
    g2: number,
    b2: number,
  ) {
    const w = this.w,
      h = this.h,
      f = this.f;
    az = 1 / az;
    bz = 1 / bz;
    cz = 1 / cz;
    ax = w * 0.5 + ax * f * az;
    ay = h * 0.5 - ay * f * az;
    bx = w * 0.5 + bx * f * bz;
    by = h * 0.5 - by * f * bz;
    cx = w * 0.5 + cx * f * cz;
    cy = h * 0.5 - cy * f * cz;
    const l = max(0, Math.ceil(min(ax, bx, cx))),
      right = min(w - 1, floor(max(ax, bx, cx))),
      top = max(0, Math.ceil(min(ay, by, cy))),
      bottom = min(h - 1, floor(max(ay, by, cy)));
    if (l > right || top > bottom) return;
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(den) < 0.002) return;
    const dx = (by - cy) / den,
      dy = (cx - bx) / den,
      ex = (cy - ay) / den,
      ey = (ax - cx) / den;
    au *= az;
    av *= az;
    bu *= bz;
    bv *= bz;
    cu *= cz;
    cv *= cz;
    const gradient = r !== r1 || r !== r2 || g !== g1 || g !== g2;
    const map = this.terrain ? this.ground : undefined,
      layer = map?.pixels;
    const {
      fog: [fr, fg, fb],
      far,
    } = this.grade;
    const buf = this.image.data,
      zbuf = this.depth;
    const wide = (right - l) * (bottom - top) > 500;
    for (let y = top; y <= bottom; y++) {
      let x0 = l,
        x1 = right;
      if (wide) {
        // Clip to the triangle's scanline instead of walking its full bounding box.
        let lo = Infinity,
          hi = -Infinity;
        if (((ay <= y && y <= by) || (by <= y && y <= ay)) && ay !== by) {
          lo = hi = ax + ((y - ay) * (bx - ax)) / (by - ay);
        }
        if (((by <= y && y <= cy) || (cy <= y && y <= by)) && by !== cy) {
          const X = bx + ((y - by) * (cx - bx)) / (cy - by);
          lo = min(lo, X);
          hi = max(hi, X);
        }
        if (((cy <= y && y <= ay) || (ay <= y && y <= cy)) && cy !== ay) {
          const X = cx + ((y - cy) * (ax - cx)) / (ay - cy);
          lo = min(lo, X);
          hi = max(hi, X);
        }
        x0 = max(l, floor(lo));
        x1 = min(right, Math.ceil(hi));
      }
      let u = dx * (x0 - cx) + dy * (y - cy),
        v = ex * (x0 - cx) + ey * (y - cy);
      for (let x = x0, i = y * w + x0; x <= x1; x++, i++, u += dx, v += ex) {
        const t = 1 - u - v;
        if (u < -0.00001 || v < -0.00001 || t < -0.00001) continue;
        const z = u * az + v * bz + t * cz;
        if (z <= zbuf[i]) continue;
        zbuf[i] = z;
        const depth = 1 / z,
          fog = min(1, max(0, (depth - 12) / (far - 12))),
          j = i * 4;
        const U = (au * u + bu * v + cu * t) * depth,
          V = (av * u + bv * v + cv * t) * depth;
        const tc =
          tex[4 * ((floor(U * 256) & 255) + 256 * (floor(V * 256) & 255))];
        const shade =
          (((tc - 230) * max(0, 1 - depth * 0.008) + 230) / 255) * (1 - fog);
        if (gradient) {
          const q = u * az * depth,
            k = v * bz * depth,
            m = 1 - q - k;
          buf[j] = (q * r + k * r1 + m * r2) * shade + fr * fog;
          buf[j + 1] = (q * g + k * g1 + m * g2) * shade + fg * fog;
          buf[j + 2] = (q * b + k * b1 + m * b2) * shade + fb * fog;
        } else {
          buf[j] = r * shade + fr * fog;
          buf[j + 1] = g * shade + fg * fog;
          buf[j + 2] = b * shade + fb * fog;
        }
        if (this.flow) {
          // Shallow ripples with grazing-angle sky colour on the software path.
          const row = (Math.floor((V - U) * 328) + this.phase) & 255;
          const col = Math.floor(U * 147) & 255;
          const n = this.flow[(row * 256 + col) * 4 + 3] / 255;
          const light =
            Math.max(0, n - 0.39) * 0.57 + Math.min(0.32, depth * 0.005);
          buf[j] = 34 + light * fr;
          buf[j + 1] = 78 + light * fg;
          buf[j + 2] = 83 + light * fb;
          const reflection = this.reflected;
          if (reflection) {
            const rx = floor((x * reflection.w) / w + n - 0.5),
              ry = floor((y * reflection.h) / h + (n - 0.5) * 3);
            if (rx >= 0 && rx < reflection.w && ry >= 0 && ry < reflection.h) {
              const pixel = 4 * (ry * reflection.w + rx);
              const reflected = reflection.image.data;
              const t = reflected[pixel + 3]
                ? min(0.6, 0.2 + 0.016 * depth)
                : 0;
              for (let k = 0; k < 3; k++)
                buf[j + k] += (reflected[pixel + k] - buf[j + k]) * t;
            }
          }
          for (let k = 0; k < 3; k++)
            buf[j + k] += (this.grade.fog[k] - buf[j + k]) * fog;
        }
        if (layer && map && depth < 55) {
          const col = floor((U * 9 - map.origin.x) * 4),
            row = floor(((V - U) * 9 - map.origin.y) * 4);
          if (col >= 0 && row >= 0 && col < 256 && row < 256) {
            const id = (row * 256 + col) * 4,
              opacity = layer[id + 3] / 255;
            if (opacity > 0)
              for (let ch = 0; ch < 3; ch++)
                buf[j + ch] += (layer[id + ch] - buf[j + ch]) * opacity;
          }
        }
        buf[j + 3] = 255;
      }
    }
  }
}
