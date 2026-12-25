import * as T from "three";
import { mineralData } from "./delta";
import { height } from "./sim";
import type { Ground } from "./ground";

export function mineralMap() {
  const t = new T.DataTexture(mineralData(), 256, 256);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// Preserve the simulation's exact rolling height function. Resample only the
// rendered grid, carrying across field tints from the coarse simulation mesh.
export function duneGrid(source: T.BufferGeometry) {
  const grid = new T.PlaneGeometry(1056, 918, 528, 459);
  grid.rotateX(-Math.PI / 2);
  grid.translate(0, 0, -359);
  const p = grid.attributes.position,
    uv = grid.attributes.uv,
    normal = grid.attributes.normal;
  const col = source.attributes.color,
    colors = new Float32Array(p.count * 3);
  const n = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = -p.getZ(i);
    const u = (x + 528) / 6,
      v = (z + 100) / 6;
    const a = Math.min(175, Math.floor(u)),
      b = Math.min(152, Math.floor(v));
    const f = u - a,
      t = v - b,
      k = (b * 176 + a) * 4;
    for (let c = 0; c < 3; c++) {
      const channel = (j: number) => col.getComponent(k + j, c);
      colors[3 * i + c] =
        (1 - t) * ((1 - f) * channel(0) + f * channel(3)) +
        t * ((1 - f) * channel(1) + f * channel(2));
    }
    p.setY(i, height(x, z));
    uv.setXY(i, x / 9, (x + z) / 9);
    n.set(
      height(x - 0.5, z) - height(x + 0.5, z),
      1,
      height(x, z + 0.5) - height(x, z - 0.5),
    ).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  grid.setAttribute("color", new T.BufferAttribute(colors, 3));
  source.dispose();
  // Shared attributes keep edge vertices identical. Each patch has its own
  // triangle list and bounds, so both cameras can cull it independently.
  const patches: T.BufferGeometry[] = [];
  const indices = grid.index!.array;
  const width = 48,
    rows = 51;
  for (let row = 0; row < 459; row += rows) {
    for (let x = 0; x < 528; x += width) {
      const patch = new T.BufferGeometry();
      for (const [name, attr] of Object.entries(grid.attributes))
        patch.setAttribute(name, attr);
      const local = new Uint32Array(rows * width * 6);
      for (let j = 0; j < rows; j++) {
        const start = ((row + j) * 528 + x) * 6;
        local.set(indices.subarray(start, start + width * 6), j * width * 6);
      }
      patch.setIndex(new T.BufferAttribute(local, 1));
      // The rolling basin is bounded by ±10m plus shader displacement.
      patch.boundingSphere = new T.Sphere(
        new T.Vector3(2 * x - 528 + width, 0, 2 * row - 818 + rows),
        Math.hypot(width, rows, 11),
      );
      patches.push(patch);
    }
  }
  return patches;
}
export function plateDetails(g: T.BufferGeometry) {
  g.computeVertexNormals();
  const p = g.attributes.position,
    tint = g.attributes.tint;
  const detail = new Float32Array(p.count * 3);
  // A face has four vertices, even on the tapered, triangular pieces.
  for (let i = 0; i < p.count; i++) {
    detail[3 * i] = i % 4 === 1 || i % 4 === 2 ? 1 : 0;
    detail[3 * i + 1] = i % 4 >= 2 ? 1 : 0;
    detail[3 * i + 2] = Math.max(0, Math.min(1, (tint.getX(i) - 257) / 65));
  }
  g.setAttribute("plate", new T.BufferAttribute(detail, 3));
}

export function weathered(map: T.Texture, noise: T.Texture) {
  const m = new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.79,
    metalness: 0.13,
  });
  m.onBeforeCompile = (s) => {
    s.uniforms.mineralMap = { value: noise };
    s.vertexShader =
      "attribute vec3 plate; varying vec3 vPlate;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
    vPlate=plate;`,
      );
    s.fragmentShader =
      "uniform sampler2D mineralMap; varying vec3 vPlate;\n" +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
    vec2 rim=min(vPlate.xy,1.-vPlate.xy)/max(fwidth(vPlate.xy),vec2(.0001));
    vec4 grit=texture2D(mineralMap,vMapUv*1.76);
    float chips=(1.-smoothstep(.0,1.45,min(rim.x,rim.y)))*smoothstep(.27,.66,grit.r);
    diffuseColor.rgb=mix(diffuseColor.rgb*1.33,vec3(.56,.45,.32),chips*.34);
    totalEmissiveRadiance+=diffuseColor.rgb*vPlate.z*2.1;
  `,
        )
        .replace(
          "#include <metalnessmap_fragment>",
          `#include <metalnessmap_fragment>
    metalnessFactor+=chips*.46;
    roughnessFactor=clamp(roughnessFactor+.26*(grit.a-.5)-chips*.36,.22,1.);
  `,
        );
  };
  return m;
}
export function dunes(
  map: T.Texture,
  rock: T.Texture,
  noise: T.Texture,
  ground: Ground,
) {
  const m = new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    roughness: 0.96,
    side: T.DoubleSide,
    bumpMap: noise,
    bumpScale: 0.045,
  });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      mineralMap: { value: noise },
      shale: { value: rock },
      groundLayer: { value: ground.texture },
      originXZ: { value: ground.origin },
    });
    s.vertexShader =
      "uniform sampler2D mineralMap;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
   float drift=smoothstep(66.,102.,-position.z);
   transformed.y+=drift*(texture2D(mineralMap,position.xz/63.).r-.5)*.29;
  `,
      );
    s.fragmentShader =
      "uniform sampler2D mineralMap,shale,groundLayer; uniform vec2 originXZ;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
   vec2 metres=vec2(vMapUv.x,vMapUv.y-vMapUv.x)*9.;
   vec4 strata=texture2D(mineralMap,metres/93.);
   vec3 fine=texture2D(map,vMapUv+.08*strata.gb).rgb;
   vec3 gravel=texture2D(shale,metres*.51).rgb*vec3(.6,.52,.44);
   vec3 salt=texture2D(shale,vMapUv.yx*.39).rgb*vec3(1.14,1.2,1.26);
   float stoneMask=smoothstep(.47,.81,strata.r+.15*strata.a);
   float saltMask=smoothstep(.54,.86,strata.a-.23*strata.r);
   diffuseColor.rgb*=1.06*mix(mix(fine,gravel,stoneMask),salt,saltMask);
   vec2 uvGround=(metres-originXZ)/64.;
   if(all(greaterThanEqual(uvGround,vec2(0.)))&&all(lessThan(uvGround,vec2(1.)))){
     vec4 layer=texture2D(groundLayer,uvGround);
     diffuseColor.rgb=mix(diffuseColor.rgb,layer.rgb*layer.rgb,layer.a);
   }`,
      );
  };
  return m;
}
