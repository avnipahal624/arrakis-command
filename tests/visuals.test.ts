import { expect, it } from "vitest";
import {
  grades,
  breach,
  spin,
  treadAlpha,
  FrameCounter,
} from "../src/basin/lighting";
import { regions } from "../src/basin/progress";
import { surface } from "../src/basin/draw";
import { crystals, segment, auger } from "../src/basin/mesh";
it("gives every region a distinct sky, depth fog and sand palette", () => {
  for (const k of ["sky", "fog", "sand"] as const)
    expect(new Set(grades.map((g) => g[k].join())).size).toBe(regions.length);
});
it("orders swell, dust wall and emergence and respects reduced motion", () => {
  expect(breach(0.1, 8, false)).toMatchObject({ swell: 1, rise: 0, wall: 0 });
  expect(breach(0.6, 7, false).wall).toBeGreaterThan(0.4);
  expect(breach(0.6, 7, false).rise).toBe(0);
  expect(breach(1.5, 6, false).rise).toBe(1);
  expect(breach(1.2, 6, true).impact).toBe(0);
  expect(breach(1.2, 6, false).impact).toBeGreaterThan(0.3);
  expect(breach(4, 1, false).rumble).toBeGreaterThan(
    breach(2, 5, false).rumble,
  );
});
it("fades treads and spins the auger independently of the frame rate", () => {
  expect(treadAlpha(0)).toBeGreaterThan(treadAlpha(3));
  expect(treadAlpha(6)).toBe(0);
  let speed = 0;
  for (let i = 0; i < 60; i++) speed = spin(speed, true, 1 / 60);
  expect(speed).toBeCloseTo(spin(0, true, 1), 7);
  expect(spin(speed, false, 1)).toBeLessThan(1);
});
it("counts measured frame intervals over five seconds and discards paused samples", () => {
  const m = new FrameCounter();
  for (let i = 0; i <= 150; i++) m.sample(1000 + (i * 1000) / 30);
  expect(m.fps).toBe(30);
  m.reset();
  m.sample(15000);
  expect(m.fps).toBe(0);
  m.sample(20100);
  expect(m.fps).toBe(0.2);
});
it("generates valid meshes and repeatable sand shading", () => {
  for (const g of [crystals(0, 248), segment(true), auger()]) {
    expect(g.p.every(Number.isFinite)).toBe(true);
    expect(Math.max(...g.ix)).toBeLessThan(g.p.length / 3);
    expect(g.c.length).toBe(g.p.length);
  }
  const a = surface(true).image.data,
    b = surface(true).image.data;
  expect(a.every((v, i) => b[i] === v)).toBe(true);
  expect(new Set(a).size).toBeGreaterThan(60);
});
import { layout, dist, rupturePoint } from "../src/basin/sim";
it("keeps the worm's approach range while avoiding an obstructed field", () => {
  const { fields, barriers } = layout(0);
  const start = { x: 0, z: fields[0].z - 14 };
  const point = rupturePoint(start, barriers);
  expect(dist(start, point)).toBeCloseTo(Math.hypot(48, 69));
  for (let t = 0.1; t <= 1; t += 0.1)
    for (const [x, z, r] of barriers) {
      expect(
        Math.hypot(
          start.x + (point.x - start.x) * t - x,
          start.z + (point.z - start.z) * t - z,
        ),
      ).toBeGreaterThan(r);
    }
  expect(rupturePoint(start, []).x).toBeCloseTo(48);
});
import { terrain } from "../src/basin/mesh";
it("matches the decal coordinates and elevation across adjacent CPU terrain patches", () => {
  const left = terrain([], [], 0, 0, 212, 6),
    right = terrain([], [], 0, 6, 212, 6);
  expect(left.p.slice(6, 9)).toEqual(right.p.slice(3, 6));
  expect(left.uv.slice(4, 6)).toEqual(right.uv.slice(2, 4));
  const [u, v] = left.uv.slice(4, 6);
  expect(u * 9).toBeCloseTo(6);
  expect((v - u) * 9).toBeCloseTo(218);
});
