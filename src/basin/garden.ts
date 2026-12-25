import * as T from "three";
import { Shape, type V } from "./mesh";
import { seedRandom, poisson, canals, bank, lane, waterHeight } from "./delta";

export function courtyard() {
  const stone = new Shape(),
    water = new Shape();
  for (const side of [-1, 1]) {
    for (const [a, b] of canals) {
      const mid = (a + b) * 0.5;
      water.face(
        [side * lane, waterHeight, a],
        [side * bank, waterHeight, a],
        [side * bank, waterHeight, b],
        [side * lane, waterHeight, b],
        0x57888a,
        1,
      );
      for (const x of [lane, bank]) {
        stone.box(side * x, 0.063, mid, 0.29, 0.2, b - a, 0x393635);
        stone.box(side * x, 0.17, mid, 0.085, 0.022, b - a, 0xbf8551);
        for (let z = a + 0.6; z < b; z += 2.6)
          stone.box(side * x, 0.186, z, 0.127, 0.016, 0.35, 0xffbb62, 1.36);
      }
      for (const end of [a, b])
        stone.box(
          side * (bank + lane) * 0.5,
          0.06,
          end,
          bank - lane,
          0.18,
          0.32,
          0x514239,
        );
    }
  }
  return { stone, water };
}

type Spray = { x: number; y: number; z: number; angle: number; size: number };
export function grove(seed: number, coarse: boolean) {
  const wood = new Shape(),
    sprays: Spray[] = [],
    rand = seedRandom(seed);
  // Fan the last internodes outward to form broad, wind-pruned crowns.
  function fork(
    p: V,
    az: number,
    tilt: number,
    len: number,
    r: number,
    depth: number,
  ) {
    const [x, y, z] = p,
      reach = len * Math.sin(tilt);
    const q: V = [
      x + Math.cos(az) * reach + 0.09 * len,
      y + len * Math.cos(tilt),
      z + Math.sin(az) * reach,
    ];
    const segs = coarse ? 4 : 6;
    const rim = (pos: V, i: number, radius: number): V => {
      const a = (i * Math.PI * 2) / segs,
        ds = radius * Math.sin(a),
        dc = radius * Math.cos(a);
      return [
        pos[0] - Math.sin(az) * dc + Math.cos(tilt) * Math.cos(az) * ds,
        pos[1] - Math.sin(tilt) * ds,
        pos[2] + Math.cos(az) * dc + Math.cos(tilt) * Math.sin(az) * ds,
      ];
    };
    for (let j = 0; j < segs; j++)
      wood.face(
        rim(p, j, r),
        rim(p, j + 1, r),
        rim(q, j + 1, r * 0.64),
        rim(q, j, r * 0.64),
        0x594136,
      );
    if (depth === 0) {
      const scale = 0.82 + rand() * 0.74;
      for (let k = 0; k < (coarse ? 3 : 5); k++) {
        const angle = k * 2.4 + az,
          dx = Math.cos(angle) * scale,
          dz = Math.sin(angle) * scale;
        if (coarse) {
          const h = q[1] + rand() * 0.32;
          wood.face(
            [q[0], h - 0.33, q[2]],
            [q[0] + dx - dz * 0.54, h, q[2] + dz + dx * 0.54],
            [q[0] + dx * 1.24, h + 0.22, q[2] + dz * 1.24],
            [q[0] + dx + dz * 0.51, h, q[2] + dz - dx * 0.51],
            k === 0 ? 0xaf9d53 : 0x828349,
            0.75 + 0.4 * rand(),
          );
        } else
          sprays.push({
            x: q[0] + dx * 0.49,
            y: q[1] + rand() * 0.38,
            z: q[2] + dz * 0.49,
            angle,
            size: scale,
          });
      }
      return;
    }
    const n = depth >= 3 ? 3 : 2;
    for (let j = 0; j < n; j++)
      fork(
        q,
        az + (j - (n - 1) * 0.5) * (depth >= 3 ? 2.14 : 1.65) + rand() * 0.43,
        Math.min(1.51, tilt * 0.51 + 0.42 + rand() * 0.71),
        len * (0.59 + 0.15 * rand()),
        r * 0.59,
        depth - 1,
      );
  }
  for (const side of [-1, 1]) {
    for (const z of [-19, -10, 17, 26, 36, 46]) {
      const x = side * (z < 0 ? 12.9 : 13.75);
      wood.ring(x, 0.21, z, 1.18, 1.18, 0.44, 0x493d32, 1, 10, 0.88);
      wood.ring(x, 0.44, z, 1.06, 1.06, 0.06, 0xb68249, 1, 10);
      fork(
        [x, 0.28, z],
        rand() * 6,
        0.13,
        2.6 + rand() * 0.82,
        0.29,
        coarse ? 3 : 4,
      );
    }
    // Reed beds break up the straight edge of each reflecting pool.
    for (const [a, b] of canals) {
      for (const { x, z } of poisson(
        0.96,
        b - a - 0.6,
        coarse ? 0.94 : 0.46,
        seed + side * 13 + a,
      )) {
        const X = side * (bank + 0.19 + x),
          Z = a + 0.3 + z,
          h = 0.34 + 0.6 * rand();
        if (!coarse)
          sprays.push({
            x: X,
            y: 0.23 * h,
            z: Z,
            angle: rand() * 6.28,
            size: h * 0.63,
          });
        for (let i = 0; i < (coarse ? 3 : 7); i++) {
          const r = i * 2.39,
            u = Math.sin(r),
            v = Math.cos(r);
          const tip: V = [
            X + h * u * 0.39,
            h * (0.44 + rand() * 0.58),
            Z + h * v * 0.39,
          ];
          wood.face(
            [X - 0.052 * v, 0, Z + 0.052 * u],
            [X + 0.052 * v, 0, Z - 0.052 * u],
            tip,
            tip,
            i % 2 ? 0xc0aa64 : 0x757647,
            0.88,
          );
        }
      }
    }
  }
  return { wood, sprays };
}

// A cutout atlas of feathery leaves. Alpha testing is also used in the depth pass.
export function foliage(sprays: Spray[]) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 128;
  const ctx = tile.getContext("2d")!,
    rand = seedRandom(814);
  ctx.fillStyle = "#fff";
  for (let i = 0; i < 340; i++) {
    const r = Math.sqrt(rand()),
      a = rand() * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(
      64 + 52 * r * Math.cos(a),
      64 + 48 * r * Math.sin(a),
      2 + rand() * 7,
      1 + rand() * 2,
      a + 0.6,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  const mask = new T.CanvasTexture(tile);
  const mat = new T.MeshStandardMaterial({
    alphaMap: mask,
    alphaTest: 0.44,
    roughness: 0.84,
    side: T.DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    // Thin-leaf transmission, using the actual backlight and shadow attenuation.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_end>",
      `
     #include <lights_fragment_end>
     #if NUM_DIR_LIGHTS > 0
       float through=max(0.,-dot(normal,directionalLights[0].direction));
       float fringe=pow(max(0.,dot(-geometryViewDir,directionalLights[0].direction)),4.);
       float visibility=1.;
       #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
         DirectionalLightShadow leafShadow=directionalLightShadows[0];
         visibility=getShadow(directionalShadowMap[0],leafShadow.shadowMapSize,leafShadow.shadowIntensity,leafShadow.shadowBias,leafShadow.shadowRadius,vDirectionalShadowCoord[0]);
       #endif
       reflectedLight.indirectDiffuse+=visibility*directionalLights[0].color*diffuseColor.rgb*vec3(.76,.86,.29)*through*(.14+.46*fringe);
     #endif
   `,
    );
  };
  const leaves = new T.InstancedMesh(
    new T.PlaneGeometry(1.62, 0.97),
    mat,
    sprays.length,
  );
  const part = new T.Object3D(),
    color = new T.Color();
  sprays.forEach(({ x, y, z, angle, size }, i) => {
    part.position.set(x, y, -z);
    part.rotation.set(-0.32 - rand() * 0.88, angle, rand() - 0.5, "YXZ");
    part.scale.setScalar(size);
    part.updateMatrix();
    leaves.setMatrixAt(i, part.matrix);
    leaves.setColorAt(
      i,
      color.setHSL(
        0.165 + rand() * 0.083,
        0.32 + rand() * 0.19,
        0.27 + rand() * 0.23,
        T.SRGBColorSpace,
      ),
    );
  });
  leaves.castShadow = leaves.receiveShadow = true;
  return leaves;
}
