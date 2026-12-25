import * as T from "three";
import { Ground, type Track } from "./ground";
import { grades, breach, spin, ease, FrameCounter } from "./lighting";
import * as M from "./mesh";
import { courtyard, grove, foliage } from "./garden";
import { cistern } from "./cistern";
import { atmosphere, pollen } from "./atmosphere";
import {
  mineralMap,
  plateDetails,
  weathered,
  dunes,
  duneGrid,
} from "./materials";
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
  const grade = grades[s.profile.area];
  const [r, g, b] = grade.fog;
  const ground = new Ground();
  const params = new URLSearchParams(location.search);
  const meter = new FrameCounter(params.get("stats") === "1");
  scene.fog = new T.Fog((r << 16) | (g << 8) | b, 12, grade.far);
  const gl =
    params.get("renderer") === "cpu"
      ? null
      : canvas.getContext("webgl2", { alpha: true, antialias: true });
  const renderer = gl
    ? new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
    : null;
  const cpu = renderer ? null : new Raster(canvas, grade, ground);
  const clouds = sky(s.profile.area),
    bg = back.getContext("2d")!,
    fx = front.getContext("2d")!;
  const noiseMap = mineralMap(),
    rockMap = surface(),
    sandMap = surface(true);
  const hdr = !!renderer?.extensions.has("EXT_color_buffer_float");
  const light = renderer
    ? atmosphere(renderer, scene, cam, s.profile.area, clouds, noiseMap, hdr)
    : null;
  const basic = (map: T.Texture) =>
    new T.MeshBasicMaterial({ map, vertexColors: true, side: T.DoubleSide });
  const mat = renderer
    ? [weathered(rockMap, noiseMap), dunes(sandMap, rockMap, noiseMap, ground)]
    : [basic(rockMap), basic(sandMap)];
  const garden = grove(384 + s.profile.area, !!cpu);
  const channels = courtyard();
  const leaves = renderer ? foliage(garden.sprays) : null;
  const water = renderer
    ? cistern(channels.water, noiseMap, scene.fog!.color, hdr)
    : null;
  const particles = renderer ? pollen() : null;
  if (leaves) scene.add(leaves);
  if (water) scene.add(water.mirror);
  if (particles) scene.add(particles.motes);
  const glowMaterial = renderer
    ? new T.MeshStandardMaterial({
        map: rockMap,
        vertexColors: true,
        roughness: 0.33,
        side: T.DoubleSide,
        emissive: 0xff6415,
        emissiveIntensity: 0.89,
      })
    : null;
  const geometries = new Set<T.BufferGeometry>();
  function add(
    m: M.Shape | T.BufferGeometry,
    parent: T.Object3D = scene,
    sand = false,
  ) {
    const geo = m instanceof M.Shape ? m.build() : m;
    if (renderer && !sand && !geometries.has(geo)) plateDetails(geo);
    geometries.add(geo);
    const obj = new T.Mesh(geo, mat[+sand]);
    obj.userData.terrain = sand;
    obj.castShadow = !sand;
    obj.receiveShadow = true;
    parent.add(obj);
    return obj;
  }
  function staticMesh(shape: M.Shape, span: number, reflect = false) {
    const groups = cpu ? M.spatialBatches(shape, span) : [shape];
    for (const batch of groups) add(batch).userData.reflect = reflect;
  }
  add(channels.stone);
  staticMesh(garden.wood, 16, true);
  if (cpu) {
    const pool = add(channels.water);
    pool.userData.flow = noiseMap.image.data;
  }
  staticMesh(M.castle(), 28, true);
  const patches: T.Mesh[] = [];
  if (cpu) {
    // Culling 96 m patches avoids projecting the entire desert on a CPU.
    for (let x = -528; x < 528; x += 96)
      for (let z = -100; z < 816; z += 96)
        add(
          M.terrain(s.fields, s.barriers, s.profile.area, x, z, 96),
          scene,
          true,
        );
  } else {
    const terrain = M.terrain(s.fields, s.barriers, s.profile.area).build();
    for (const patch of duneGrid(terrain))
      patches.push(add(patch, scene, true));
  }

  // Skip off-screen outcrop groups before transforming vertices in software.
  for (const rock of s.barriers) add(M.valley([rock], false));
  staticMesh(M.valley([]), 96);
  const towers = s.fields.map((v) => {
    const o = add(M.mine());
    o.scale.y = 1;
    o.position.set(v.x, height(v.x, v.z), -v.z);
    return o;
  });
  const ore = s.fields.map((f) => add(M.crystals(f.x, f.z)));
  const car = add(M.vehicle(s.profile.rig)),
    man = add(M.pilot());
  const joints = [-1, 1, -1, 1].map((k, i) => {
    let part = add(M.limb(i < 2), man);
    part.position.set((i < 2 ? 0.14 : 0.36) * k, i < 2 ? 0.83 : 1.46, 0);
    return part;
  });
  for (const k of [-1, 1])
    for (const v of [12, 16, 37, 44, 50]) {
      const guard = man.clone();
      const onDeck = v === 12 || v === 50;
      guard.position.set(
        k * (onDeck ? 17.1 : 15.4 + 0.28 * sin(v)),
        onDeck ? 10.6 : 0.04,
        -v,
      );
      guard.rotation.y = k * 1.56;
      scene.add(guard);
    }
  const drill = add(M.auger(), car);
  let rotor = 0;
  const bin = new M.Shape();
  bin.box(0, 0, 0, 2.52, 0.44, 1.56, 0xff8327, 1.45);
  const load = add(bin, car);
  if (glowMaterial)
    for (const mesh of [...ore, load]) mesh.material = glowMaterial;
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
  const foot = add(shade);
  foot.castShadow = false;
  foot.scale.set(0.17, 1, 0.27);
  const tracks: Track[] = [];
  let low = s.profile.low;
  let last = { x: s.x, z: s.z },
    focus = 0,
    aim = 0,
    viewYaw = s.yaw,
    h = 1,
    w = 1,
    orbit = 0,
    pitch = 0,
    shake = 0;
  function resize() {
    meter.reset();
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
      light!.resize(low);
    }
    const res = low ? Math.min(0.42, 440 / w) : 1;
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
    g.addColorStop(0.33, color + "65");
    g.addColorStop(1, color + "00");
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
  const plume = c.getImageData(0, 0, 96, 96);
  const turbulence = noiseMap.image.data;
  for (let j = 0; j < 96; j++)
    for (let i = 0; i < 96; i++) {
      plume.data[(i + 96 * j) * 4 + 3] *=
        0.42 + (1.35 * turbulence[(i + 256 * j) * 4 + 3]) / 255;
    }
  c.putImageData(plume, 0, 0);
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
    if (low !== s.profile.low) resize();
    rotor = spin(rotor, s.mining, dt);
    drill.position.set(-2.95, 0.63 - (0.87 * rotor) / 19, 0.83);
    drill.rotation.y += rotor * dt;
    load.visible = s.cargo > 0;
    load.position.set(0, 2.96 + (0.38 * s.cargo) / s.cap, 1.92);
    const rig = riding ? s : s.car;
    place(car, rig, rig.yaw, 0.09 + sin(s.walk * 3) * 0.035);

    man.visible = !riding;
    foot.visible = !riding && (!!cpu || low);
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
    towers.forEach((v, i) => {
      v.visible = ore[i].visible = s.stocks[i] > 0;
    });
    while (tracks.length && age - tracks[0].t > 6) tracks.shift();
    ground.draw(rig, tracks, age, riding, !!cpu);
    thumper.visible = !!s.decoy;
    if (s.decoy) place(thumper, s.decoy, 0, 0.15 * sin(14 * age));
    const motion = beast ? breach(beast.age, s.eta, s.profile.reduce) : null;
    worm.forEach((part, i) => {
      part.visible = !!beast && beast.age > 0.64 + i * 0.085;
      if (!beast || !part.visible) return;
      const k = ease((beast.age - 0.64 - i * 0.085) / 0.85);
      const q =
        beast.heading + sin(age * 2 - 0.44 * i) * 0.095 * Math.min(1, i / 5);
      const X = beast.x - sin(q) * i * 6.2,
        Z = beast.z - cos(q) * i * 6.2;
      const lunge = ease((s.eta - 1) / 3);
      const lift =
        -15 +
        k *
          (12 +
            max(0, 1 - i / 5) * (10 + 8 * lunge) +
            1.9 * sin(3 * age - 0.59 * i));
      part.position.set(X, height(X, Z) + lift, -Z);
      const radius = 2.22 - 0.067 * i;
      part.scale.set(radius, radius, 1.85);
      part.rotation.set(0.14 * cos(age * 2.8 - i * 0.45) - 0.08, -q, 0, "YXZ");
    });
    const lock =
      beast &&
      Math.abs(orbit) < 0.1 &&
      (s.mining || (Math.abs(s.speed) < 0.5 && !s.auto));
    const wanted = lock ? bearing(s, beast) : yaw + orbit;
    viewYaw += angle(wanted - viewYaw) * (1 - Math.exp(-dt * 6));
    const blend = 1 - Math.exp(-dt * 6);
    focus += ((lock ? 1 : 0) - focus) * blend;
    let radius = riding ? 15.1 + 3 * focus : 6.65;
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
      eye = riding ? 6.85 - 1.05 * focus : 2.09,
      dx = x - a * radius,
      dz = z - b * radius;
    shake = s.profile.reduce
      ? 0
      : s.shock * 0.24 + (motion?.impact ?? 0) + (s.mining ? 0.028 : 0);
    cam.position.set(
      dx + shake * (Math.random() - 0.5),
      max(height(dx, dz) + 1.2, Y + eye + walk) + shake * (Math.random() - 0.5),
      -dz,
    );
    // Keep the head below the compass while the body clears the dune.
    const trackY = beast
      ? max(height(beast.x, beast.z), worm[0].position.y)
      : 0;
    const lookUp = lock
      ? Math.atan2(trackY - cam.position.y, dist(beast, { x: dx, z: dz }))
      : 0;
    aim += (clamp(lookUp, -0.06, 0.37) - aim) * blend;
    const depression = clamp(
      (riding ? 0.202 - focus * (0.09 + aim) : z < 0 ? -0.064 : 0.017) + pitch,
      -0.35,
      0.62,
    );
    cam.rotation.set(-depression, -viewYaw, 0, "YXZ");
    cam.updateMatrixWorld();
    const focal = h / (2 * Math.tan((cam.fov * PI) / 360));
    const visualTime = s.profile.reduce ? 0 : age;
    if (light && water && particles) {
      // Cull only fully fogged tiles by view depth, including at wide aspect ratios.
      const view = cam.matrixWorldInverse.elements;
      for (const patch of patches) {
        const { center, radius } = patch.geometry.boundingSphere!;
        const depth = -(view[2] * center.x + view[10] * center.z + view[14]);
        patch.visible = depth < grade.far + radius + 12;
      }
      water.update(z, visualTime, low);
      particles.update(x, Y, z, visualTime, !!s.storm, low);
      light.render(x, z, visualTime, load, s.cargo / s.cap);
    } else {
      const horizon = h / 2 - focal * Math.tan(depression),
        sw = focal * PI * 2,
        sh = focal * 1.17;
      bg.fillStyle = "rgb(" + grade.fog.join(",") + ")";
      bg.fillRect(0, 0, w, h);
      const start = w / 2 - (angle(viewYaw) / (2 * PI) + 0.5) * sw;
      for (let i = -2; i <= 2; i++)
        bg.drawImage(clouds, start + sw * i, horizon - sh, sw + 1, sh + 2);
      cpu!.draw(scene, cam, visualTime, !low);
    }
    fx.clearRect(0, 0, w, h);
    if (beast && motion) {
      const p = project(beast.x, height(beast.x, beast.z), beast.z);
      if (p.ok) {
        const r = focal / max(14, Math.hypot(beast.x - dx, beast.z - dz));
        // Sand wave spreads before the breach. Its front is lit, the lee falls into shadow.
        fx.save();
        fx.translate(p.x, p.y);
        fx.scale(1, 0.29);
        for (let i = 0; i < 3; i++) {
          const t = (beast.age * 0.91 + i / 3) % 1;
          const radius = r * (7 + 22 * t);
          const ring = fx.createRadialGradient(
            0,
            0,
            radius * 0.68,
            0,
            0,
            radius,
          );
          for (const [offset, color] of [
            [0, "#27130a00"],
            [0.37, "#2e190fea"],
            [0.67, "#754122cb"],
            [0.72, "#ffde99df"],
            [1, "#f8c48d00"],
          ] as const)
            ring.addColorStop(offset, color);
          fx.globalAlpha = (1 - t) * motion.swell;
          fx.fillStyle = ring;
          fx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
        }
        fx.restore();
        // Occluding dust splits to either side of the emerging head.
        for (let i = 0; i < (low ? 30 : 58); i++) {
          const t = (beast.age * 0.77 + 0.618 * i) % 1,
            side = i % 2 ? 1 : -1;
          const horizontal = side * ((i % 13) * 1.1 + motion.rise * 9 + t * 5);
          const high = (4 + 11 * Math.abs(sin(i * 7.12))) * t * motion.wall;
          const width = (3 + 6 * t) * r;
          fx.globalAlpha = (1 - t * t) * motion.wall * 0.86;
          fx.drawImage(
            sprite,
            p.x + horizontal * r - width,
            p.y - high * r - width,
            width * 2,
            width * 2,
          );
        }
        fx.globalAlpha = 1;
        if (motion.rise > 0.6) {
          const head = project(beast.x, worm[0].position.y, beast.z);
          if (head.ok) glow(head.x, head.y, 5 * r, "#cc3811", 0.29);
        }
      }
    }
    if (riding) {
      fx.save();
      fx.globalCompositeOperation = "lighter";
      for (const side of [-1, 1]) {
        const lamp = (forward: number, offset: number, y: number) => {
          const lateral = 1.65 * side + offset;
          const X = x + lateral * cos(yaw) + forward * sin(yaw),
            Z = z - lateral * sin(yaw) + forward * cos(yaw);
          return project(X, height(X, Z) + y, Z);
        };
        const source = lamp(3.14, 0, 1.72),
          left = lamp(18, -3.4, 0.1),
          right = lamp(18, 3.4, 0.1);
        if (source.ok && left.ok && right.ok) {
          const g = fx.createLinearGradient(
            source.x,
            source.y,
            (left.x + right.x) / 2,
            (left.y + right.y) / 2,
          );
          g.addColorStop(0, "#fff0b231");
          g.addColorStop(1, "#ffe7aa00");
          fx.fillStyle = g;
          fx.beginPath();
          fx.moveTo(source.x, source.y);
          fx.lineTo(left.x, left.y);
          fx.lineTo(right.x, right.y);
          fx.fill();
        }
        if (source.ok && cos(viewYaw - yaw) < -0.1)
          glow(source.x, source.y, 38, "#ffe9a7", 0.8);
      }
      if (s.cargo && cos(viewYaw - yaw) > 0.1) {
        const p = project(x - 1.9 * sin(yaw), Y + 3.32, z - 1.9 * cos(yaw));
        if (p.ok) glow(p.x, p.y, h * 0.12, "#ff6914", (0.8 * s.cargo) / s.cap);
      }
      fx.restore();
    }
    for (const [i, f] of s.fields.entries()) {
      if (!s.stocks[i] || dist(s, f) > 115) continue;
      const patch = project(f.x, height(f.x, f.z) + 0.5, f.z);
      if (patch.ok) {
        fx.save();
        fx.translate(patch.x, patch.y);
        fx.scale(1, 0.27);
        fx.globalCompositeOperation = "lighter";
        glow(
          0,
          0,
          min(w * 0.62, (24 * focal) / max(8, dist(f, s))),
          "#ff6b10",
          0.38,
        );
        fx.restore();
      }
      for (let j = 0; j < (low ? 42 : 96); j++) {
        const X = f.x + sin(j * 4.5) * (j % 18),
          Z = f.z + cos(j * 4.5) * (j % 18);
        if (Math.hypot(X - x, Z - z) < 3.6) continue;
        const p = project(
          X,
          height(X, Z) + 0.5 + ((j * 0.337 + age * 0.28) % 1) * 2,
          Z,
        );
        if (p.ok && sin(j * 17 + age * 4) > 0.8) {
          fx.fillStyle = "#fff4b5";
          fx.fillRect(p.x - 1, p.y - 2, 2, 4);
          fx.fillRect(p.x - 3, p.y, 6, 1);
        }
        if (p.ok)
          glow(
            p.x,
            p.y,
            j % 13 === 0 ? 13 : 3,
            "#ffbf47",
            0.63 + 0.34 * sin(j + age * 3),
          );
      }
    }
    if (z > 55 && !s.profile.reduce) {
      for (let i = 0; i < (low ? 32 : 86); i++) {
        const X = x + ((i * 17.67 + age * (s.storm ? 14 : 4.7)) % 76) - 38,
          Z = z + ((13.43 * i) % 74) - 37;
        const p = project(
          X,
          height(X, Z) + 0.29 + 1.15 * Math.abs(sin(i * 43)),
          Z,
        );
        if (!p.ok) continue;
        const size = min(120, focal / max(6, Math.hypot(dx - X, dz - Z)));
        fx.globalAlpha = 0.29 + 0.18 * sin(i + age);
        if (i % 5 === 0)
          fx.drawImage(
            sprite,
            p.x - size * 4,
            p.y - size * 0.3,
            size * 8,
            size * 0.6,
          );
        else {
          fx.fillStyle = "#ffe5b4";
          fx.fillRect(p.x, p.y, size * 0.13, 1.1);
        }
      }
      fx.globalAlpha = 1;
    }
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
        fx.globalAlpha = p.life * (s.profile.reduce ? 0.17 : 0.46);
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
          const point = project(11.65 * side, 1.1, 5 * j);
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
      const p = project(
        beast.x,
        max(height(beast.x, beast.z) + 1, worm[0].position.y),
        beast.z,
      );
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
      fx.globalAlpha = 0.042;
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
    meter,
    rendererName: cpu ? "Software fallback" : "GPU · WebGL 2",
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
      for (const resource of [
        ...mat,
        rockMap,
        sandMap,
        noiseMap,
        glowMaterial,
        water,
        particles,
        light,
      ])
        resource?.dispose();
      if (leaves) {
        leaves.material.alphaMap!.dispose();
        leaves.material.dispose();
        leaves.geometry.dispose();
        leaves.dispose();
      }
      ground.texture.dispose();
      renderer?.dispose();
    },
  };
}
