import { expect, it } from "vitest";
import * as T from "three";
import {
  canals,
  lane,
  bank,
  waterHeight,
  mineral,
  mineralData,
  poisson,
} from "../src/basin/delta";
import { cistern } from "../src/basin/cistern";
import { grove, courtyard } from "../src/basin/garden";
import { duneGrid, plateDetails } from "../src/basin/materials";
import { Shape, spatialBatches, terrain } from "../src/basin/mesh";
import { height } from "../src/basin/sim";
import { pollen } from "../src/basin/atmosphere";

it("wraps relief, turbulence and both flow directions continuously on tile borders", () => {
  for (const v of [-0.71, 0, 0.125, 0.91, 1]) {
    expect(mineral(0, v)).toEqual(mineral(1, v));
    expect(mineral(v, 0)).toEqual(mineral(v, 1));
  }
  const data = mineralData(32);
  expect(data.length).toBe(4096);
  for (let k = 0; k < 4; k++) {
    const values = data.filter((_, i) => i % 4 === k);
    expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(30);
  }
});
it("keeps Poisson plants inside the bank with their minimum separation", () => {
  const sample = poisson(0.96, 16, 0.46, 211);
  expect(sample).toEqual(poisson(0.96, 16, 0.46, 211));
  expect(sample.length).toBeGreaterThan(20);
  let least = Infinity;
  for (const [i, p] of sample.entries()) {
    expect(p.x >= 0 && p.x < 0.96 && p.z >= 0 && p.z < 16).toBe(true);
    for (const q of sample.slice(i + 1))
      least = Math.min(least, Math.hypot(p.x - q.x, p.z - q.z));
  }
  expect(least).toBeGreaterThanOrEqual(0.46);
  expect(poisson(1, 1, 0, 0)).toEqual([]);
});
it("places the six coplanar water surfaces outside the road and keeps the loading bay dry", () => {
  const water = courtyard().water;
  expect(water.p.length).toBe(2 * canals.length * 12);
  for (let i = 0; i < water.p.length; i += 12) {
    expect(Math.abs(water.p[i])).toBe(lane);
    expect(Math.abs(water.p[i + 3])).toBe(bank);
    expect(water.p[i] * water.p[i + 3]).toBeGreaterThan(0);
    expect(-water.p[i + 8] <= 27 || -water.p[i + 2] >= 34).toBe(true);
    for (let j = 1; j < 12; j += 3) expect(water.p[i + j]).toBe(waterHeight);
  }
  expect(lane).toBeGreaterThan(6);
});
it("uses a single horizontal mirror, disables it on Low and culls distant water", () => {
  const flow = new T.Texture();
  const surface = cistern(courtyard().water, flow, new T.Color(), true);
  const { mirror } = surface;
  mirror.updateMatrixWorld();
  const p = mirror.geometry.attributes.position;
  const pt = new T.Vector3();
  for (let i = 0; i < p.count; i++)
    expect(
      pt.fromBufferAttribute(p, i).applyMatrix4(mirror.matrixWorld).y,
    ).toBeCloseTo(waterHeight);
  const { uniforms } = mirror.material as T.ShaderMaterial;
  surface.update(0, 3, false);
  expect(uniforms.reflecting.value).toBe(true);
  expect(uniforms.clock.value).toBe(3);
  surface.update(0, 0, true);
  expect(uniforms.reflecting.value).toBe(false);
  expect(uniforms.clock.value).toBe(0);
  surface.update(340, 2, false);
  expect(mirror.visible).toBe(false);
  surface.dispose();
  flow.dispose();
});
it("regenerates a stable branching canopy with a smaller software model", () => {
  const a = grove(390, false);
  expect(a.sprays.length).toBeGreaterThan(300);
  expect(a.sprays).toEqual(grove(390, false).sprays);
  expect(
    a.sprays.every((p) => Number.isFinite(p.x + p.y + p.z) && p.size > 0),
  ).toBe(true);
  const coarse = grove(390, true);
  expect(coarse.wood.ix.length).toBeLessThan(a.wood.ix.length);
  expect(coarse.sprays).toHaveLength(0);
});
it("retains every complete textured face and remaps its indices when culling static scenery", () => {
  const shape = new Shape();
  for (const x of [-10, 10]) shape.box(x, 0, 10, 2, 2, 2, 0xffffff);
  const batches = [...spatialBatches(shape, 8)];
  expect(batches.length).toBe(2);
  for (const batch of batches)
    expect(Math.max(...batch.ix)).toBe(batch.p.length / 3 - 1);
  for (const key of ["p", "c", "uv"] as const)
    expect(batches.flatMap((b) => b[key])).toEqual(shape[key]);
});
it("keeps every terrain cell in one patch with shared seams and correct simulation heights", () => {
  const tiles = duneGrid(terrain([], [], 0).build());
  const { position, normal, color } = tiles[0].attributes;
  const occupied = new Uint8Array(529 * 460);
  let valid = true;
  const point = new T.Vector3();
  for (const tile of tiles) {
    expect(tile.attributes.position).toBe(position);
    const ix = tile.index!.array;
    for (let i = 0; i < ix.length; i += 6) occupied[ix[i]]++;
    for (const index of ix)
      if (
        !tile.boundingSphere!.containsPoint(
          point.fromBufferAttribute(position, index),
        )
      )
        valid = false;
  }
  expect(valid).toBe(true);
  expect(occupied.filter((n) => n === 1).length).toBe(528 * 459);
  for (const i of [0, 9, 528, 123456, position.count - 1]) {
    expect(position.getY(i)).toBeCloseTo(
      height(position.getX(i), -position.getZ(i)),
    );
    expect(normal.getY(i)).toBeGreaterThan(0);
    expect(Number.isFinite(color.getX(i))).toBe(true);
  }
  for (const t of tiles) t.dispose();
}, 20000);
it("assigns edge coordinates and emission only to luminous faces", () => {
  const part = new Shape();
  part.box(0, 0, 0, 1, 1, 1, 0xffffff, 1);
  part.box(0, 0, 0, 1, 1, 1, 0xff8731, 1.45);
  const geo = part.build();
  plateDetails(geo);
  const a = geo.attributes.plate;
  expect([0, 1, 2, 3].map((i) => [a.getX(i), a.getY(i)])).toEqual([
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ]);
  expect(a.getZ(0)).toBe(0);
  expect(a.getZ(24)).toBe(1);
  geo.dispose();
});
it("reduces particle count on Low and freezes particle time on demand", () => {
  const air = pollen();
  air.update(10, 3, 20, 4, false, false);
  const high = air.motes.geometry.drawRange.count;
  air.update(10, 3, 20, 0, true, true);
  expect(air.motes.geometry.drawRange.count).toBeLessThan(high);
  expect(air.motes.material.uniforms.clock.value).toBe(0);
  air.dispose();
});
