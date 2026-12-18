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
  add(M.terrain(s.fields, s.barriers, s.profile.area), scene, true);
  add(M.castle());
  add(M.valley(s.barriers));
  const towers = s.fields.map((v) => {
    const o = add(M.mine());
    o.scale.y = 0.64;
    o.position.set(v.x, height(v.x, v.z), -v.z);
    return o;
  });
  const car = add(M.vehicle(s.profile.rig)),
    man = add(M.pilot());
  const joints = [-1, 1, -1, 1].map((k, i) => {
    let part = add(M.limb(i < 2), man);
    part.position.set((i < 2 ? 0.14 : 0.36) * k, i < 2 ? 0.83 : 1.46, 0);
    return part;
  });
  for (const k of [-1, 1])
    for (const v of [16, 37, 44]) {
      const guard = man.clone();
      guard.position.set(k * (13 + sin(v)), 0.04, -v);
      guard.rotation.y = k * 1.56;
      scene.add(guard);
    }
  const bit = new M.Shape();
  for (let i = 0; i < 8; i++)
    bit.box(
      0.36 * cos(i * 0.78),
      0.18 * i,
      0.36 * sin(i * 0.78),
      0.42,
      0.21,
      0.4,
      0xffb854,
    );
  const drill = add(bit, car);
  drill.position.set(-2.44, -0.2, 0.55);
  const bin = new M.Shape();
  bin.box(0, 0, 0, 2.52, 0.44, 1.56, 0xff8327, 1.45);
  const load = add(bin, car);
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
  const tracks: (Point & { yaw: number; t: number; ride: boolean })[] = [];
  let low = s.profile.low,
    adaptive = false,
    slow = 0;
  let last = { x: s.x, z: s.z },
    n = 0,
    viewYaw = s.yaw,
    h = 1,
    w = 1,
    orbit = 0,
    pitch = 0,
    shake = 0;
  function resize() {
    low = s.profile.low;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    back.width = front.width = w;
    back.height = front.height = h;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    if (renderer) {
      renderer.setPixelRatio(
        low ? 0.68 : Math.min(1.5, window.devicePixelRatio),
      );
      renderer.setSize(w, h, false);
    }
    const res = low
      ? Math.min(0.42, 440 / w)
      : adaptive
        ? Math.min(0.65, 604 / w)
        : 1;
    cpu?.resize(w * res, h * res);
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
  const film = document.createElement("canvas");
  film.width = film.height = 160;
  const filmCtx = film.getContext("2d")!,
    noise = filmCtx.createImageData(160, 160);
  for (let i = 0; i < noise.data.length; i += 4) {
    const luminance = Math.random() * 255;
    noise.data.set([luminance, luminance, luminance, 255], i);
  }
  filmCtx.putImageData(noise, 0, 0);
  const grain = fx.createPattern(film, "repeat")!;
  function puff(x: number, z: number, size: number) {
    dust.push({ x, y: height(x, z) + 0.45, z, life: 1, size });
  }
  function draw(dt: number) {
    const { x, z, yaw, riding, age, worm: beast } = s;
    if (cpu && !adaptive && dt > 0.14 && ++slow > 5) {
      adaptive = true;
      resize();
    }
    if (low !== s.profile.low) resize();
    drill.visible = s.mining;
    drill.rotation.y = age * 17;
    load.visible = s.cargo > 0;
    load.position.set(0, 2.96 + (0.38 * s.cargo) / s.cap, 1.92);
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
      if (dist(last, s) < 8) tracks.push({ x, z, yaw, t: age, ride: riding });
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
        X = beast.x - sin(q) * i * 5.3,
        Z = beast.z - cos(q) * i * 5.3;
      part.scale.setScalar(1.63);
      const lift =
        -18 * max(0, 1 - beast.age / 1.35) +
        sin(2.2 * age - i * 0.55) * 2.5 -
        1.65 +
        max(0, 1 - i / 6) * 12.4;
      part.position.set(X, height(X, Z) + lift, -Z);
      part.rotation.set(0.31 * cos(age * 2.2 - 0.55 * i), -q, 0, "YXZ");
      if (i < 5 && Math.random() < 0.5)
        puff(X + Math.random() * 8 - 4, Z, 7 + Math.random() * 9);
    });
    const lock =
      beast &&
      Math.abs(orbit) < 0.1 &&
      (s.mining || (Math.abs(s.speed) < 0.5 && !s.auto));
    const wanted = lock ? bearing(s, beast) : yaw + orbit;
    viewYaw += angle(wanted - viewYaw) * (1 - Math.exp(-dt * 6));
    let radius = riding ? 13.4 : 6.65;
    const a = sin(viewYaw),
      b = cos(viewYaw);
    for (let j = 1; j < radius; j += 0.5)
      if (blocked(x - a * j, z - b * j, -0.6, s.barriers)) {
        radius = max(0.8, j - 0.6);
        break;
      }
    const walk =
      riding || s.profile.reduce
        ? 0
        : Math.min(1, Math.abs(s.speed) / 5) * 0.055 * sin(s.walk * 3.34);
    const Y = height(x, z),
      eye = riding ? (lock ? 9.45 : 6.85) : 2.09,
      dx = x - a * radius,
      dz = z - b * radius;
    shake = s.profile.reduce
      ? 0
      : s.shock * 0.24 +
        (beast ? max(0, 1 - dist(beast, s) / 70) * 0.085 : 0) +
        (s.mining ? 0.028 : 0);
    cam.position.set(
      dx,
      max(height(dx, dz) + 1.2, Y + eye + walk) + shake * (Math.random() - 0.5),
      -dz,
    );
    const depression = clamp(
      (riding ? (lock ? 0.153 : 0.202) : z < 0 ? -0.064 : 0.017) + pitch,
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
    while (tracks.length && age - tracks[0].t > 5) tracks.shift();
    for (const tr of tracks) {
      if (dist(tr, s) < (tr.ride ? 3.7 : 0.46)) continue;
      for (const side of tr.ride ? [-1, 1] : [0.01]) {
        const tx = tr.x + 1.64 * side * cos(tr.yaw),
          tz = tr.z - 1.64 * side * sin(tr.yaw);
        const p = project(tx, height(tx, tz) + 0.03, tz);
        if (!p.ok) continue;
        const size =
          min(65, focal / max(1, Math.hypot(dx - tx, dz - tz))) *
          (tr.ride ? 0.82 : 0.21);
        fx.save();
        fx.translate(p.x, p.y);
        fx.scale(1, 0.37);
        fx.rotate(tr.yaw - viewYaw);
        glow(0, 0, size, "#382614", 0.49 * (1 - (age - tr.t) / 5));
        fx.restore();
      }
    }
    if (beast) {
      const p = project(beast.x, height(beast.x, beast.z), beast.z);
      if (p.ok) {
        const r = (focal * 11) / max(9, dist(s, beast));
        fx.save();
        fx.translate(p.x, p.y);
        fx.scale(1, 0.32);
        for (let i = 0; i < 3; i++) {
          const k = (beast.age * 1.2 + i / 3) % 1;
          fx.strokeStyle = "rgba(65,40,22," + 0.72 * (1 - k) + ")";
          fx.lineWidth = r * 0.115;
          fx.beginPath();
          fx.arc(0, 0, r * (0.73 + k), 0, PI * 2);
          fx.stroke();
        }
        fx.restore();
      }
    }
    if (riding) {
      for (const side of [-1, 1])
        for (let j = 0; j < 7; j++) {
          const X = x + side * 1.55 * cos(yaw) + (4 + j * 1.5) * sin(yaw),
            Z = z - side * 1.55 * sin(yaw) + (4 + j * 1.5) * cos(yaw);
          const p = project(X, height(X, Z) + 1.47 - j * 0.22, Z);
          if (p.ok) glow(p.x, p.y, 20 + 5 * j, "#ffdb91", 0.2 - 0.021 * j);
        }
      if (s.cargo && cos(viewYaw - yaw) > 0.3) {
        const p = project(x - 1.9 * sin(yaw), Y + 3.23, z - 1.9 * cos(yaw));
        if (p.ok) glow(p.x, p.y, 65, "#ff982b", (0.72 * s.cargo) / s.cap);
      }
    }
    for (const [i, f] of s.fields.entries()) {
      if (!s.stocks[i] || dist(s, f) > 115) continue;
      for (let j = 0; j < (low ? 42 : 96); j++) {
        const X = f.x + sin(j * 4.5) * (j % 18),
          Z = f.z + cos(j * 4.5) * (j % 18);
        if (Math.hypot(X - x, Z - z) < 3.6) continue;
        const p = project(
          X,
          height(X, Z) + 0.5 + ((j * 0.337 + age * 0.28) % 1) * 2,
          Z,
        );
        if (p.ok)
          glow(
            p.x,
            p.y,
            j % 13 === 0 ? 23 : 3,
            "#ffbf47",
            0.63 + 0.34 * sin(j + age * 3),
          );
      }
    }
    if (z > 67 && !s.profile.reduce && Math.random() < 0.45)
      puff(x + sin(age * 5) * 15, z + cos(age) * 15, 3);
    if (s.storm) {
      fx.fillStyle = "#be864750";
      fx.fillRect(0, 0, w, h);
    }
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
        fx.globalAlpha = p.life * (p.size > 6 ? 0.34 : 0.6);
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
    if (s.shock > 0 && !s.profile.reduce) {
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
      const p = project(beast.x, worm[0].position.y, beast.z);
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
    if (!low) {
      fx.globalAlpha = 0.054;
      fx.fillStyle = grain;
      fx.fillRect(0, 0, w, h);
      fx.globalAlpha = 1;
    }
    if (s.flash > 0 && !s.profile.reduce) {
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
