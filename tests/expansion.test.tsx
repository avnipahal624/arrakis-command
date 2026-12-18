import { it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Run3D, bounds, blocked, dock, dist } from "../src/basin/sim";
import {
  crew,
  regions,
  rigs,
  mods,
  stats,
  defaults,
  upgrade,
  reward,
  load,
  resetProgress,
  level,
} from "../src/basin/progress";
import { Regions, surveyFrame } from "../src/basin/Cartography";
import { vehicle } from "../src/basin/mesh";
const run = (area = 0, crew = 0) =>
  new Run3D({ ...defaults(), area, crew }, () => 0.43);
function work(s: Run3D) {
  Object.assign(s, {
    riding: true,
    started: true,
    sensorSeen: true,
    x: s.fields[0].x,
    z: s.fields[0].z,
  });
  s.use();
  for (let k = 0; k < 80; k++) s.tick(0.025);
  return s.cargo;
}
it("Riva completes one dig in the time a standard rig is still drilling", () => {
  const s = run(0, 5),
    base = run();
  expect(s.digTime).toBeCloseTo(0.8 * base.digTime);
  expect(work(s)).toBe(20);
  expect(work(base)).toBe(0);
  expect(s.option(1).seconds).toBeLessThan(base.option(1).seconds);
});
it("Tao saves 15% of actual driving water on the same track", () => {
  const drive = (s: Run3D) => {
    Object.assign(s, { riding: true, started: true, x: dock.x, z: dock.z });
    s.keys.add("w");
    for (let i = 0; i < 220; i++) s.tick(0.025);
    return s.config.tank - s.water;
  };
  const tao = run(0, 6),
    base = run();
  expect(drive(tao)).toBeCloseTo(0.85 * drive(base));
  expect(tao.z).toBeCloseTo(base.z);
  expect(tao.option(1).cost).toBeLessThan(base.option(1).cost);
});
it("Omi can rescan after three seconds and the normal scanner stays on cooldown", () => {
  const omi = run(0, 7),
    base = run();
  for (const s of [omi, base]) {
    s.riding = true;
    s.scan();
    for (let k = 0; k < 121; k++) s.tick(0.025);
    s.scan();
  }
  expect(omi.scans).toHaveLength(2);
  expect(base.scans).toHaveLength(1);
});
it("offers six distinct vehicle builds and live before/after trade-offs at all upgrade tiers", () => {
  expect(rigs).toHaveLength(6);
  expect(crew).toHaveLength(8);
  expect(rigs[4].speed).toBeGreaterThan(rigs[0].speed);
  expect(rigs[4].noise).toBeGreaterThan(rigs[0].noise);
  expect(rigs[5].cap).toBeGreaterThan(rigs[0].cap);
  expect(rigs[5].water).toBeGreaterThan(rigs[0].water);
  expect(new Set(rigs.map((_, i) => vehicle(i).p.join(","))).size).toBe(6);
  for (const area of [0, 2])
    for (let i = 0; i < mods.length; i++) {
      let p = { ...defaults(), area, credits: 400 };
      expect(upgrade(defaults(), i)?.purchase).toBeNull();
      for (let n = 0; n < 3; n++) {
        const before = stats(p);
        const u = upgrade(p, i)!;
        expect(u.preview.every((t) => t.includes("→"))).toBe(true);
        p = { ...p, ...u.purchase };
        const after = stats(p);
        expect(
          [
            after.noise < before.noise,
            after.tank > before.tank,
            after.cap > before.cap,
            after.precision > before.precision,
            after.seal > before.seal,
          ][i],
        ).toBe(true);
        expect(
          i <= 1
            ? after.speed < before.speed
            : i === 2
              ? after.water > before.water
              : after.tank < before.tank,
        ).toBe(true);
      }
      expect(upgrade(p, i)).toBeNull();
      expect(p.credits).toBe(175);
    }
});
it("keeps the expanded terrain inside the survey and all fields reachable", () => {
  const factor =
    (2 * bounds.side * (bounds.north - bounds.south)) / (700 * 615);
  expect(factor).toBeGreaterThanOrEqual(1.5);
  expect(factor).toBeLessThanOrEqual(2);
  expect(surveyFrame.half).toBeGreaterThan(bounds.side);
  expect(surveyFrame.top).toBeGreaterThan(bounds.north);
  expect(blocked(bounds.side + 1, 600)).toBe(true);
  for (let i = 0; i < regions.length; i++) {
    const s = run(i);
    expect(s.fields[2].z).toBeGreaterThan(520);
    for (const field of s.fields) {
      const path = s.pathFor(field, false, dock);
      expect(path.at(-1)).toEqual(field);
      expect(path.every((p) => !blocked(p.x, p.z, 2, s.barriers))).toBe(true);
    }
  }
}, 20000);
it("applies the three new region rules to the forecast, routes, ledger and return budget", () => {
  const shale = run(6),
    narrows = run(7),
    vault = run(8);
  expect(shale.digTime).toBeCloseTo(1.3 * run().digTime);
  expect(shale.predict(0)!.risk).toBeGreaterThan(run().predict(0)!.risk);
  expect(narrows.option(0, false, dock).metres).toBeGreaterThan(
    dist(dock, narrows.fields[0]) + 20,
  );
  const plan = vault.option(0, false, dock);
  expect(plan.cost).toBe(
    Math.ceil(
      (plan.metres + vault.option(-1, false, vault.fields[0]).metres) /
        vault.interval +
        plan.digs * 2 +
        9,
    ),
  );
  Object.assign(vault, { x: 0, z: 210, riding: true });
  const reserve = vault.homeBudget.reserve;
  vault.worm = { x: 0, z: 250, hp: 3, age: 0, heading: 0 };
  expect(vault.homeBudget.reserve).toBe(reserve + 9);
  vault.attack();
  expect(vault.water).toBe(97);
  expect(vault.records.at(-1)?.message).toContain("−3 water");
  expect(vault.homeBudget.reserve).toBe(reserve + 6);
});
it("separates XP from credits and rewards water saved without counting purchased capacity", () => {
  const s = run();
  Object.assign(s, {
    bank: 200,
    water: 34,
    caught: 2,
    forgeries: 1,
    repelled: 1,
    diverted: 1,
    panel: "won",
  });
  const score = reward(s);
  expect(score.xp).toBe(299);
  expect(score.credits).toBe(215);
  expect(score.breakdown.map((t) => t.xp)).toEqual([
    100, 30, 25, 25, 34, 35, 50,
  ]);
  s.config.tank += 12;
  s.water += 12;
  expect(reward(s).xp).toBe(score.xp);
  s.fleet--;
  s.water -= 5;
  expect(reward(s).xp).toBe(score.xp - 40);
  expect(reward(s).credits).toBe(score.credits);
});
it("shows all nine regions including locks and restores old and expanded saves without resetting preferences", () => {
  const p = defaults();
  const screen = renderToStaticMarkup(<Regions p={p} save={() => {}} />);
  expect(regions).toHaveLength(9);
  for (const [name, , required] of regions.slice(1))
    expect(screen).toContain(name + " unlocks at level " + required);
  let data = JSON.stringify({
    ...p,
    credits: 170,
    area: 4,
    crew: 3,
    rig: 3,
    xp: 750,
    owned: [0, 1, 2, 3],
  });
  vi.stubGlobal("window", {});
  vi.stubGlobal("localStorage", { getItem: () => data });
  try {
    expect(load()).toEqual(JSON.parse(data));
    const advanced = {
      ...p,
      xp: 1200,
      credits: 100,
      area: 8,
      crew: 7,
      rig: 5,
      owned: [0, 1, 2, 5],
      up: [1, 1, 1, 1, 1],
      cleared: [0, 7],
      reduce: true,
      mute: true,
    };
    data = JSON.stringify(advanced);
    expect(load()).toEqual(advanced);
    expect(level(load())).toBe(9);
    expect(resetProgress(load())).toEqual({ ...p, reduce: true, mute: true });
    data = JSON.stringify({ ...advanced, xp: 0 });
    expect(load()).toEqual(p);
  } finally {
    vi.unstubAllGlobals();
  }
});
