import * as T from "three";
import { treadAlpha } from "./lighting";
import type { Point } from "./sim";
export type Track = Point & { yaw: number; t: number; ride: boolean };
// A moving 64 m square overlay is sampled in terrain coordinates. All light
// and tread marks follow the dunes and stay behind vehicles and scenery.
export class Ground {
  readonly canvas = document.createElement("canvas");
  readonly ctx = this.canvas.getContext("2d", { willReadFrequently: true })!;
  readonly texture: T.CanvasTexture;
  readonly origin = new T.Vector2();
  pixels?: Uint8ClampedArray;
  constructor() {
    this.canvas.width = this.canvas.height = 256;
    this.texture = new T.CanvasTexture(this.canvas);
    this.texture.flipY = false;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = T.LinearFilter;
  }
  bind(mat: T.MeshBasicMaterial) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.groundLayer = { value: this.texture };
      shader.uniforms.originXZ = { value: this.origin };
      shader.fragmentShader =
        "uniform sampler2D groundLayer; uniform vec2 originXZ;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
       #include <map_fragment>
       vec2 uvGround=(vec2(vMapUv.x,vMapUv.y-vMapUv.x)*9.0-originXZ)/64.0;
       if(all(greaterThanEqual(uvGround,vec2(0.)))&&all(lessThan(uvGround,vec2(1.)))){
         vec4 layer=texture2D(groundLayer,uvGround);
         diffuseColor.rgb=mix(diffuseColor.rgb,layer.rgb*layer.rgb,layer.a);
       }`,
        );
    };
  }
  draw(
    rig: Point & { yaw: number },
    tracks: Track[],
    age: number,
    headlamps: boolean,
    cpu: boolean,
  ) {
    const c = this.ctx;
    const ox = Math.round(rig.x * 4) / 4 - 32,
      oz = Math.round(rig.z * 4) / 4 - 32;
    this.origin.set(ox, oz);
    c.resetTransform();
    c.clearRect(0, 0, 256, 256);
    c.setTransform(4, 0, 0, 4, -4 * ox, -4 * oz);
    for (const tr of tracks) {
      if (tr.z < 62) continue;
      c.save();
      c.translate(tr.x, tr.z);
      c.rotate(-tr.yaw);
      c.globalAlpha = treadAlpha(age - tr.t);
      for (const side of tr.ride ? [-1, 1] : [0]) {
        const x = side * 1.75,
          r = tr.ride ? 0.66 : 0.18;
        const ink = c.createLinearGradient(x - r, 0, x + r, 0);
        for (const [f, a] of [
          [0, 0],
          [0.18, 0.95],
          [0.51, 0.44],
          [0.82, 0.94],
          [1, 0],
        ])
          ink.addColorStop(f, "rgba(62,32,21," + a + ")");
        c.fillStyle = ink;
        c.fillRect(x - r, -0.39, r * 2, 0.78);
        c.fillStyle = "#472414a6";
        if (tr.ride)
          for (const d of [-0.2, 0.12]) c.fillRect(x - 0.47, d, 0.94, 0.14);
      }
      c.restore();
    }
    c.translate(rig.x, rig.z);
    const shade = (
      x: number,
      z: number,
      w: number,
      h: number,
      yaw: number,
      color: string,
    ) => {
      c.save();
      c.translate(x, z);
      c.rotate(yaw);
      c.scale(w, h);
      const g = c.createRadialGradient(0, 0, 0.12, 0, 0, 1);
      g.addColorStop(0, color);
      g.addColorStop(0.55, color);
      g.addColorStop(1, color.slice(0, 7) + "00");
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    };
    if (rig.z > 65) shade(1.45, -6.4, 3.6, 11, 0.215, "#301b188e");
    shade(0, 0, 3.5, 4.6, -rig.yaw, "#1c110eea");
    if (headlamps) {
      c.rotate(-rig.yaw);
      for (const side of [-1, 1]) {
        shade(side * 2.2, 11.2, 2.6, 9, -side * 0.075, "#ffe4a145");
        shade(side * 1.84, 8.2, 1.35, 5.4, -side * 0.07, "#fff4bb69");
      }
    }
    if (cpu) this.pixels = c.getImageData(0, 0, 256, 256).data;
    else this.texture.needsUpdate = true;
  }
}
