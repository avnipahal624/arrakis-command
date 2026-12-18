import * as T from "three";
import * as M from "./mesh";
import { Raster, surface, sky } from "./draw";
import {
  Run3D,
  angle,
  bearing,
  clamp,
  dist,
  height,
  veins,
  blocked,
  Point,
} from "./sim";
const { sin, cos, PI, max, min } = Math;
export function createWorld(
  canvas: HTMLCanvasElement,
  back: HTMLCanvasElement,
  front: HTMLCanvasElement,
  s: Run3D,
) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(62, 1, 0.18, 680);
  scene.fog = new T.Fog(0xdbbfa3, 18, 305);
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  const renderer = gl
    ? new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
    : null;
  const cpu = renderer ? null : new Raster(canvas);
  const clouds = sky(),
    bg = back.getContext("2d")!,
    fx = front.getContext("2d")!;
  const mat = [false, true].map(
    (sand) =>
      new T.MeshBasicMaterial({
        vertexColors: true,
        map: surface(sand),
        side: T.DoubleSide,
      }),
  );
  const geometries = new Set<T.BufferGeometry>();
  function add(
    m: M.Shape | T.BufferGeometry,
    parent: T.Object3D = scene,
    sand = false,
  ) {
    const geo = m instanceof M.Shape ? m.build() : m;
    geometries.add(geo);
    const obj = new T.Mesh(geo, mat[+sand]);
    parent.add(obj);
    return obj;
  }
  add(M.terrain(), scene, true);
  add(M.castle());
  add(M.valley());
  const towers = veins.map((v) => {
    const o = add(M.mine());
    o.position.set(v.x, height(v.x, v.z), -v.z);
    return o;
  });
  const car = add(M.vehicle()),
    man = add(M.pilot());
  const joints = [-1, 1, -1, 1].map((k, i) => {
    let part = add(M.limb(i < 2), man);
    part.position.set((i < 2 ? 0.14 : 0.36) * k, i < 2 ? 0.83 : 1.46, 0);
    return part;
  });
  const scarf = new M.Shape();
  scarf.box(0, 0, 0, 0.175, 0.055, 1.19, 0xc07334);
  const strip = add(scarf, man);
  strip.position.set(0.22, 1.47, 0.56);
  const body = M.segment(false).build();
  const worm = Array.from({ length: 13 }, (_, i) =>
    add(i ? body : M.segment(true)),
  );
  const spike = new M.Shape();
  spike.ring(0, 0.65, 0, 0.21, 0.21, 1.5, 0x635242, 1);
  spike.box(0, 1.48, 0, 0.37, 0.18, 0.37, 0xfb6a32, 1.65);
  const thumper = add(spike);
  const shade = new M.Shape();
  for (let j = 0; j < 24; j++) {
    const dot = (a: number): M.V => [
      cos((a * PI) / 12) * 2.75 + 0.44,
      0,
      sin((a * PI) / 12) * 3.38 + 0.16,
    ];
    shade.face([0, 0, 0], dot(j), dot(j + 1), [0, 0, 0], 0x564536, 1);
  }
  const shadow = add(shade),
    foot = add(shadow.geometry);
  foot.scale.set(0.17, 1, 0.27);
  const track = new M.Shape();
  for (const k of [-1, 1])
    track.box(1.69 * k, 0, 0, 1.14, 0.035, 0.33, 0x997855, 0.95);
  const shoe = new M.Shape();
  shoe.box(0, 0, 0, 0.18, 0.02, 0.32, 0x977857);
  const tread = track.build(),
    print = shoe.build();
  const tracks = Array.from({ length: 108 }, () => {
    const t = add(tread);
    t.visible = false;
    return t;
  });
  geometries.add(print);
  let last = { x: s.x, z: s.z },
    n = 0,
    viewYaw = s.yaw,
    h = 1,
    w = 1,
    orbit = 0,
    pitch = 0,
    look = false,
    shake = 0;
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    back.width = front.width = w;
    back.height = front.height = h;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    if (renderer) {
      renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio));
      renderer.setSize(w, h, false);
    }
    cpu?.resize(w, h);
  }
  resize();
  window.addEventListener("resize", resize);
  function place(obj: T.Object3D, p: Point, yaw: number, lift = 0) {
    const { x, z } = p;
    obj.position.set(x, height(x, z) + lift, -z);
    const a = sin(yaw),
      b = cos(yaw);
    obj.rotation.set(
      Math.atan((height(x + a, z + b) - height(x - a, z - b)) * 0.5),
      -yaw,
      Math.atan((height(x + b, z - a) - height(x - b, z + a)) * 0.5),
      "YXZ",
    );
  }
  const vec = new T.Vector3();
  function project(x: number, y: number, z: number) {
    vec.set(x, y, -z).project(cam);
    return {
      x: (1 + vec.x) * 0.5 * w,
      y: (1 - vec.y) * 0.5 * h,
      ok:
        vec.z < 1 &&
        vec.z > 0 &&
        Math.abs(vec.x) < 1.4 &&
        Math.abs(vec.y) < 1.35,
    };
  }
  function glow(x: number, y: number, r: number, color: string, alpha: number) {
    const g = fx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    fx.globalAlpha = alpha;
    fx.fillStyle = g;
    fx.fillRect(x - r, y - r, r * 2, r * 2);
    fx.globalAlpha = 1;
  }
  type Dust = { x: number; y: number; z: number; life: number; size: number };
  const dust: Dust[] = [];
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 96;
  const c = sprite.getContext("2d")!,
    grad = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  grad.addColorStop(0, "#e6c9a2ba");
  grad.addColorStop(0.48, "#c8a67b6b");
  grad.addColorStop(1, "#b78d6100");
  c.fillStyle = grad;
  c.fillRect(0, 0, 96, 96);
  function puff(x: number, z: number, size: number) {
    dust.push({ x, y: height(x, z) + 0.45, z, life: 1, size });
  }
  function draw(dt: number) {
    const { x, z, yaw, riding, age, worm: beast } = s;
    const rig = riding ? s : s.car;
    place(car, rig, rig.yaw, 0.09 + sin(s.walk * 3) * 0.035);
    place(shadow, rig, rig.yaw, 0.075);
    man.visible = foot.visible = !riding;
    if (!riding) {
      man.position.set(
        x,
        height(x, z) + 0.035 + Math.abs(sin(s.walk * 1.67)) * 0.066,
        -z,
      );
      man.rotation.y = -yaw;
      place(foot, s, yaw, 0.045);
      joints.forEach((j, i) => {
        j.rotation.x =
          sin(s.walk * 1.67) * (i % 2 === 0 ? 1 : -1) * (i < 2 ? 0.61 : -0.5);
      });
      strip.rotation.set(
        0.21 + sin(age * 6) * 0.1,
        0.35 + sin(age * 4) * 0.2,
        0.42,
      );
    }
    if (dist(last, s) > (riding ? 0.63 : 0.83)) {
      const item = tracks[n++ % tracks.length];
      item.visible = true;
      item.geometry = riding ? tread : print;
      const k = riding ? 0 : n % 2 ? -0.145 : 0.145;
      place(item, { x: x + k * cos(yaw), z: z - k * sin(yaw) }, yaw, 0.055);
      last = { x, z };
      if (riding && z > 61)
        for (const a of [-1, 1])
          puff(
            x + 1.72 * a * cos(yaw) - 2.65 * sin(yaw),
            z - 1.72 * a * sin(yaw) - 2.65 * cos(yaw),
            1 + Math.random(),
          );
    }
    if (s.mining && Math.random() < 0.6)
      puff(x + Math.random() * 5 - 2.5, z + 2, 2);
    towers.forEach((v, i) => (v.visible = s.stocks[i] > 0));
    thumper.visible = !!s.decoy;
    if (s.decoy) place(thumper, s.decoy, 0, 0.15 * sin(14 * age));
    worm.forEach((part, i) => {
      part.visible = !!beast;
      if (!beast) return;
      const q = beast.heading + sin(age * 1.8 - 0.4 * i) * 0.145,
        X = beast.x - sin(q) * i * 3.68,
        Z = beast.z - cos(q) * i * 3.68;
      const lift =
        sin(2.2 * age - i * 0.55) * 2.5 - 1.65 + max(0, 1 - i / 5) * 7.4;
      part.position.set(X, height(X, Z) + lift, -Z);
      part.rotation.set(0.31 * cos(age * 2.2 - 0.55 * i), -q, 0, "YXZ");
      if (i < 5 && Math.random() < 0.5)
        puff(X + Math.random() * 8 - 4, Z, 4 + Math.random() * 4);
    });
    const lock =
      beast && (look || s.mining || (Math.abs(s.speed) < 0.5 && !s.auto));
    const wanted = lock ? bearing(s, beast) : yaw + orbit;
    viewYaw += angle(wanted - viewYaw) * (1 - Math.exp(-dt * 6));
    let radius = riding ? 13.4 : 6.65;
    const a = sin(viewYaw),
      b = cos(viewYaw);
    for (let j = 1; j < radius; j += 0.5)
      if (blocked(x - a * j, z - b * j, -0.6)) {
        radius = max(0.8, j - 0.6);
        break;
      }
    const walk = riding
      ? 0
      : Math.min(1, Math.abs(s.speed) / 5) * 0.055 * sin(s.walk * 3.34);
    const Y = height(x, z),
      eye = riding ? (lock ? 9.45 : 6.85) : 2.09,
      dx = x - a * radius,
      dz = z - b * radius;
    shake =
      s.shock * 0.24 +
      (beast ? max(0, 1 - dist(beast, s) / 70) * 0.085 : 0) +
      (s.mining ? 0.028 : 0);
    cam.position.set(
      dx,
      max(height(dx, dz) + 1.2, Y + eye + walk) + shake * (Math.random() - 0.5),
      -dz,
    );
    const depression = clamp(
      (riding ? (lock ? 0.327 : 0.202) : z < 0 ? -0.064 : 0.017) + pitch,
      -0.35,
      0.62,
    );
    cam.rotation.set(-depression, -viewYaw, 0, "YXZ");
    cam.updateMatrixWorld();
    const focal = h / (2 * Math.tan((cam.fov * PI) / 360));
    const horizon = h / 2 - focal * Math.tan(depression),
      sw = focal * PI * 2,
      sh = focal * 1.17;
    bg.fillStyle = "#dbbfa3";
    bg.fillRect(0, 0, w, h);
    const start = w / 2 - (viewYaw / (2 * PI) + 0.5) * sw;
    for (let i = -2; i <= 2; i++)
      bg.drawImage(clouds, start + sw * i, horizon - sh, sw + 1, sh + 2);
    if (renderer) renderer.render(scene, cam);
    else cpu!.draw(scene, cam);
    fx.clearRect(0, 0, w, h);
    for (let i = dust.length - 1; i >= 0; i--) {
      const p = dust[i];
      p.life -= dt * 0.84;
      if (p.life <= 0) {
        dust.splice(i, 1);
        continue;
      }
      p.x += dt * 1.5;
      p.y += dt * p.size * 1.45;
      const point = project(p.x, p.y, p.z);
      if (point.ok) {
        const r = min(
          h * 0.34,
          (focal * p.size * (1.42 - p.life)) /
            max(2, Math.hypot(dx - p.x, dz - p.z)),
        );
        fx.globalAlpha = p.life * 0.65;
        fx.drawImage(sprite, point.x - r, point.y - r, 2 * r, 2 * r);
      }
    }
    fx.globalAlpha = 1;
    // Warm spill from working lamps. Only draw the tail lamps from behind.
    if (riding && cos(viewYaw - rig.yaw) > 0.4) {
      for (const side of [-1, 1])
        for (const i of [1.49, 1.82]) {
          vec
            .set(side * i, 1.72, 3.18)
            .applyMatrix4(car.matrixWorld)
            .project(cam);
          if (vec.z > 0 && vec.z < 1)
            glow(
              (1 + vec.x) * w * 0.5,
              (1 - vec.y) * h * 0.5,
              19,
              "#ff3b15",
              0.96,
            );
        }
    }
    if (z < 60) {
      for (const side of [-1, 1])
        for (let j = -3; j <= 12; j++) {
          const point = project(10.8 * side, 1.1, 5 * j);
          if (point.ok && Math.abs(5 * j - dz) < 55)
            glow(
              point.x,
              point.y,
              min(23, 230 / Math.max(4, Math.abs(5 * j - dz))),
              "#ffac42",
              0.69,
            );
        }
    }
    if (s.shock > 0) {
      const t = 1 - s.shock / 0.58;
      fx.strokeStyle = "rgba(170,240,255," + (1 - t) + ")";
      fx.lineWidth = 2.5;
      fx.beginPath();
      fx.ellipse(
        w / 2,
        h * 0.65,
        w * t * 0.8 + 1,
        h * t * 0.3 + 1,
        0,
        0,
        2 * PI,
      );
      fx.stroke();
      if (beast) {
        const p = project(beast.x, height(beast.x, beast.z) + 3, beast.z);
        if (p.ok) glow(p.x, p.y, h * 0.17, "#cbf4ff", 1 - t);
      }
    }
    if (beast && s.riding) {
      const p = project(beast.x, height(beast.x, beast.z) + 4, beast.z);
      if (p.ok) {
        fx.strokeStyle = "#ffc19c";
        fx.lineWidth = 1.5;
        fx.beginPath();
        fx.arc(p.x, p.y, 17, 0, PI * 2);
        fx.stroke();
        for (let i = 0; i < 3; i++) {
          fx.fillStyle = i < beast.hp ? "#ff8753" : "#442821";
          fx.fillRect(p.x - 22 + i * 16, p.y - 28, 13, 4);
        }
      }
    }
    if (!s.worm || !lock) {
      const dest = s.destination,
        d = dist(s, dest);
      const p = project(
        dest.x,
        height(dest.x, dest.z) + (s.riding ? 8 : 5.35),
        dest.z,
      );
      if (p.ok && d > 7) {
        const cy = clamp(p.y, 110, h * 0.64);
        fx.save();
        fx.translate(clamp(p.x, 74, w - 74), cy);
        fx.shadowColor = "#170f09";
        fx.shadowBlur = 5;
        fx.fillStyle = "#fff2ce";
        fx.textAlign = "center";
        fx.font = '600 15px "Barlow Condensed", sans-serif';
        fx.fillText(
          dest.name.toUpperCase() + "   " + Math.round(d) + " M",
          0,
          -20,
        );
        fx.rotate(PI / 4);
        fx.lineWidth = 2;
        fx.strokeStyle = "#ffde9e";
        fx.strokeRect(-6, -6, 12, 12);
        fx.fillRect(-2, -2, 4, 4);
        fx.restore();
      }
    }
    if (s.flash > 0) {
      fx.fillStyle = "rgba(185,56,14," + s.flash * 0.6 + ")";
      fx.fillRect(0, 0, w, h);
    }
  }
  return {
    draw,
    rotate: (dx: number, dy: number) => {
      orbit -= dx * 0.005;
      pitch = clamp(pitch + dy * 0.003, -0.35, 0.42);
    },
    center: () => {
      orbit = pitch = 0;
    },
    focus: (b: boolean) => (look = b),
    dispose() {
      window.removeEventListener("resize", resize);
      geometries.forEach((g) => g.dispose());
      mat.forEach((m) => {
        m.map!.dispose();
        m.dispose();
      });
      renderer?.dispose();
    },
  };
}
