import { it, expect } from "vitest";
import { Run3D, dist, veins, route, dock, blocked } from "../src/basin/sim";
import {
  defaults,
  award,
  reward,
  level,
  stats,
  regions,
} from "../src/basin/progress";
import { check, inspect } from "../src/ledger";
const step = (s: Run3D, seconds: number) => {
  for (let i = 0; i < seconds * 40; i++) s.tick(0.025);
};
function arrive(s: Run3D) {
  for (let i = 0; i < 5000 && s.auto; i++) {
    s.tick(0.025);
    if (s.panel === "sensor") s.sensor(s.reported === s.expected);
    if (s.worm) s.attack();
  }
  expect(
    dist(s, s.destination),
    JSON.stringify({ pos: [s.x, s.z], goal: s.destination, reason: s.message }),
  ).toBeLessThan(13);
}
function board(s: Run3D) {
  s.pilot();
  arrive(s);
  s.use();
  expect(s.riding).toBe(true);
}
it.each(regions.map((_, i) => i))(
  "clears region %i by driving, checking sensors, drilling and rejecting forgeries",
  (area) => {
    const s = new Run3D({ ...defaults(), area }, () => 0.43);
    s.pilot();
    for (let n = 0; n < 16000; n++) {
      s.tick(0.025);
      if (s.panel === "audit") {
        const previous = s.bank,
          initial = s.time;
        const rows = s.ledger.rows.slice(-8);
        expect(rows).toHaveLength(8);
        expect(rows.filter((r) => !r.valid)).toHaveLength(1);
        expect(s.ledger.score).toBeLessThan(100);
        expect(s.ledger.broken).toBe(check(s.review).broken);
        s.audit(rows.find((r) => r.valid)!.e.id);
        expect(s.bank).toBe(previous);
        expect(s.time).toBeCloseTo(initial - 10);
        s.verify();
        expect(s.time).toBeCloseTo(initial - 15);
        s.audit(s.ledger.broken);
      }
      if (s.panel === "sensor") s.sensor(false);
      if (s.panel !== "play") break;
      if (!s.riding && s.action) {
        s.use();
        s.pilot();
      }
      if (s.worm) s.attack();
      if (!s.auto && !s.mining) {
        if (s.cargo) s.home();
        else if (s.field >= 0) s.use();
        else if (s.near && s.selected >= 0) s.pilot();
        else break;
      }
    }
    expect(s.panel).toBe("won");
    expect(s.bank).toBe(200);
    expect(s.caught).toBe(area === 4 ? 3 : 2);
    expect(s.ledger.score).toBe(100);
    expect(s.hit).toBeGreaterThan(0);
    expect(s.repelled).toBeGreaterThan(0);
    expect(s.frames.some((v) => v.tip)).toBe(true);
    expect(s.time).toBeGreaterThan(30);
    const next = award(s.profile, reward(s), true);
    expect(next.cleared).toContain(area);
    expect(level(next)).toBeGreaterThan(1);
    expect(next.credits).toBeGreaterThan(0);
  },
  20000,
);
it("finds routes to all fields, including the rocky western pass", () => {
  for (let i = 0; i < 3; i++) {
    const s = new Run3D(defaults(), () => 0.5);
    board(s);
    s.choose(i);
    s.pilot();
    arrive(s);
    expect(s.field).toBe(i);
    const path = route(veins[i], dock);
    expect(path.length).toBeGreaterThan(5);
    expect(path.some((p) => blocked(p.x, p.z))).toBe(false);
    s.home();
    arrive(s);
  }
});
it("permits manual drive, on-foot exit, pauses and guards the gate walls", () => {
  const s = new Run3D(defaults(), () => 0.5);
  s.keys.add("w");
  step(s, 8.5);
  s.keys.clear();
  s.use();
  expect(s.riding).toBe(true);
  s.keys.add("w");
  step(s, 7);
  expect(s.z).toBeGreaterThan(80);
  s.keys.clear();
  step(s, 2);
  s.use();
  expect(s.riding).toBe(false);
  s.open("pause");
  const t = s.time;
  step(s, 10);
  expect(s.time).toBe(t);
  expect(blocked(22, 0)).toBe(true);
});
it("applies strike, thumper diversion and terminal water loss", () => {
  const s = new Run3D(defaults(), () => 0.5);
  board(s);
  s.pilot();
  arrive(s);
  s.use();
  step(s, 15);
  expect(s.fleet).toBe(2);
  expect(s.cargo).toBe(0);
  s.z = 168;
  s.safe = 0;
  s.heat = 90;
  step(s, 1);
  s.lure();
  s.keys.add("w");
  step(s, 9);
  expect(s.worm).toBeNull();
  expect(s.thumpers).toBe(1);
  expect(s.fleet).toBe(2);
  s.water = 0;
  step(s, 1);
  expect(s.panel).toBe("lost");
});
it("forecasts first rupture and supports sustained defense during a dig", () => {
  const s = new Run3D(defaults(), () => 0.5);
  board(s);
  s.pilot();
  arrive(s);
  const predicted = s.forecast;
  s.use();
  step(s, predicted - 0.1);
  expect(s.worm).toBeNull();
  step(s, 0.2);
  expect(s.worm).not.toBeNull();
  s.keys.add("f");
  step(s, 3);
  expect(s.worm).toBeNull();
  expect(s.repelled).toBe(1);
});
it("sweeps terrain, cools down and clears storms by action count", () => {
  const s = new Run3D(defaults(), () => 0.5);
  Object.assign(s, { riding: true, z: 115, nextStorm: 1 });
  const probe = { x: 70, z: 115 };
  expect(s.known(probe)).toBe(false);
  s.scan();
  s.scan();
  expect(s.scans).toHaveLength(1);
  expect(s.known(probe)).toBe(true);
  expect(s.storm).toBe(3);
  for (let i = 0; i < 3; i++) s.actionStep();
  expect(s.storm).toBe(0);
});
it("prices both routes and respects mission budgets", () => {
  const s = new Run3D();
  Object.assign(s, dock, { riding: true });
  const fast = s.option(0),
    safe = s.option(0, true);
  expect(fast.metres).toBeLessThan(safe.metres);
  expect(fast.exposure).toBeGreaterThan(safe.exposure);
  expect(s.best()).toBe(0);
  s.time = 1;
  expect(s.best()).toBe(-1);
  s.time = 250;
  s.water = 3;
  expect(s.best()).toBe(-1);
  s.z = 230;
  expect(s.homeBudget.actions).toBeLessThan(0);
});
it("counts a stopped drill warning as a false alarm", () => {
  const s = new Run3D(defaults(), () => 0.5);
  Object.assign(s, s.fields[0], { riding: true, sensorSeen: true, heat: 50 });
  s.use();
  s.tick(0.025);
  expect(s.pending).toBeGreaterThan(0);
  s.use();
  step(s, 5);
  expect(s.miss).toBe(1);
  expect(s.hit).toBe(0);
});
it("resolves timeout, fleet loss and both sensor outcomes", () => {
  const s = new Run3D();
  Object.assign(s, {
    started: true,
    time: 12,
    panel: "sensor",
    reported: 23,
    expected: 21,
  });
  s.sensor(true);
  expect(s.caught).toBe(1);
  s.open("sensor");
  s.sensor(false);
  expect(s.panel).toBe("lost");
  const v = new Run3D();
  v.started = true;
  v.time = 0.1;
  step(v, 0.25);
  expect(v.panel).toBe("lost");
  const f = new Run3D();
  Object.assign(f, {
    fleet: 1,
    z: 165,
    heat: 99,
    started: true,
    riding: true,
    sensorSeen: true,
  });
  step(f, 13);
  expect(f.fleet).toBe(0);
  expect(f.panel).toBe("lost");
});
it("changes the forged category, checks the scale, and makes an auditor hint free", () => {
  const kinds = new Set();
  for (const r of [0, 0.4, 0.99]) {
    const s = new Run3D({ ...defaults(), crew: 4 }, () => r);
    s.cargo = 20;
    s.log("Extract", "+20 spice · −2 water");
    s.log("Water", "100 remaining");
    s.unload();
    const bad = s.ledger.rows.find((a) => !a.valid)!;
    kinds.add(bad.e.kind);
    expect(bad.reason).toBeTruthy();
    s.verify();
    expect(s.time).toBe(300);
  }
  expect(kinds.size).toBe(3);
});
it("checks plausible accounting even when hashes match", () => {
  const s = new Run3D();
  s.bank = 100;
  s.log("Delivery", "100 spice banked in total");
  expect(check(s.records).broken).toBe(0);
  expect(inspect(s.records).rows.at(-1)?.reason).toMatch(/more spice/i);
});
it("applies upgrade costs, rig differences and crew perks", () => {
  const p = defaults(),
    v = stats({ ...p, up: [1, 1, 1, 1, 1] });
  expect(v.cap).toBe(110);
  expect(v.tank).toBe(110);
  expect(v.noise).toBeLessThan(1);
  expect(v.speed).toBeLessThan(7.5);
  expect(v.water).toBeGreaterThan(1);
  expect(stats({ ...p, crew: 3 }).lures).toBe(3);
  expect(stats({ ...p, crew: 1 }).speed).toBeCloseTo(8.25);
  expect(stats({ ...p, rig: 3 }).noise).toBeLessThan(0.6);
  expect(stats({ ...p, crew: 2 }).precision).toBe(2);
});
