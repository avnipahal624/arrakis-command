import { decide, inject, risk } from "../src/game";
import { expect, it } from "vitest";
import {
  begin,
  fresh,
  schedule,
  tick,
  STEP,
  START,
  DIG,
  base,
  fields,
} from "../src/game";
it("charges once per tile and dig and banks only on arrival", () => {
  const s = fresh();
  tick(s, 5000);
  expect(s.remaining).toBe(START);
  begin(s);
  order(s, "move");
  tick(s, 8000);
  expect(s.pos).toBe(fields[1].p);
  expect(s.water).toBe(100 - s.steps);
  const before = s.water;
  order(s, "mine");
  tick(s, DIG);
  expect(s.water).toBe(before - 1);
  expect(s.cargo).toBe(24);
  order(s, "return");
  while (s.route.length > 1) {
    tick(s, STEP);
    expect(s.score).toBe(0);
  }
  expect(s.score).toBe(0);
  tick(s, STEP);
  expect(s.score).toBe(24);
  expect(s.cargo).toBe(0);
});
it("times out even with unbanked cargo", () => {
  const s = fresh();
  begin(s);
  s.cargo = 200;
  tick(s, START);
  expect(s.reason).toBe("Storm arrived");
});
import { warn, scan, rocks } from "../src/game";
it("warns from mining, counts actions only and destroys exposed cargo", () => {
  const s = fresh();
  begin(s);
  s.pos = fields[1].p;
  for (let i = 0; i < 4; i++) {
    schedule(s, "mine");
    tick(s, DIG);
    decide(s, false);
  }
  expect(s.worm?.left).toBe(5);
  tick(s, 2000);
  expect(s.worm?.left).toBe(5);
  for (let i = 0; i < 5; i++) scan(s);
  expect([s.lives, s.cargo, s.pos]).toEqual([2, 0, base]);
});
it("safe rock protects even inside the radius", () => {
  const s = fresh();
  begin(s);
  s.pos = fields[1].p;
  warn(s);
  s.pos = rocks[0];
  for (let i = 0; i < 5; i++) scan(s);
  expect(s.lives).toBe(3);
  expect(s.worm).toBe(null);
});
import { astar, advisor, blocked, order, escape } from "../src/game";
it("bends around the seismic patch and excludes blocked terrain", () => {
  const s = fresh();
  const { plans, best } = advisor(s);
  expect(best?.i).toBe(1);
  const path = plans[1].out!;
  expect(path.length).toBeGreaterThan(9);
  expect(path.some((p) => blocked.has(p))).toBe(false);
  expect(astar(0, 2, (p) => (p === 1 ? 1 : 0))).toEqual([20, 21, 22, 2]);
  expect(astar(0, 2, () => 0, new Set([1, 20]))).toBeNull();
  s.water = 1;
  expect(advisor(s).best).toBeUndefined();
});
it("has a four step escape and a funded route home", () => {
  const s = fresh();
  begin(s);
  order(s, "move");
  tick(s, 10000);
  expect(s.pos).toBe(fields[1].p);
  for (let i = 0; i < 3; i++) {
    order(s, "mine");
    tick(s, DIG);
    decide(s, false);
  }
  expect(s.worm?.left).toBe(5);
  expect(escape(s)).toHaveLength(4);
  order(s, "retreat");
  tick(s, 2000);
  expect(rocks).toContain(s.pos);
  expect(s.score).toBe(0);
  order(s, "return");
  tick(s, 10000);
  expect(s.lives).toBe(3);
  expect(s.score).toBeGreaterThan(0);
});
it("delivers 216 in two B runs and resets", () => {
  const s = fresh();
  begin(s);
  for (let i = 0; i < 2; i++) {
    s.selected = 1;
    order(s, "move");
    tick(s, 10000);
    for (let n = 0; n < 3; n++) {
      order(s, "mine");
      tick(s, DIG);
      decide(s, false);
    }
    expect(s.cargo).toBe(108);
    order(s, "retreat");
    tick(s, 2000);
    order(s, "return");
    tick(s, 10000);
  }
  expect(s.reason).toBe("Quota fulfilled");
  expect(s.score).toBe(216);
  expect(fresh().score).toBe(0);
});
it("pauses on a bad reading and changes advice only", () => {
  const s = fresh();
  begin(s);
  inject(s);
  const trusted = structuredClone(s);
  tick(s, 2000);
  expect(s.remaining).toBe(START);
  decide(s, false);
  decide(trusted, true);
  expect(s.verdict).toBe("caught");
  expect(advisor(trusted).plans[1].out!.length).toBe(9);
  expect(risk(trusted, 267)).toBe(risk(s, 267));
  expect(risk(trusted, 267, true)).toBeLessThan(0.01);
});
it("guards an unaffordable return and ends on the third loss", () => {
  const s = fresh();
  begin(s);
  s.pos = fields[1].p;
  s.water = 1;
  order(s, "return");
  expect(s.error).toMatch(/Insufficient/);
  s.water = 100;
  for (let n = 0; n < 3; n++) {
    s.pos = fields[1].p;
    warn(s);
    for (let j = 0; j < 5; j++) scan(s);
  }
  expect(s.reason).toBe("Fleet destroyed");
});
it("forecasts the water actually needed for three digs including a retreat", () => {
  for (const i of [0, 1, 2]) {
    const s = fresh();
    s.selected = i;
    const plan = advisor(s).plans[i];
    expect(plan.feasible).toBe(true);
    expect(s.events).toHaveLength(0);
    begin(s);
    order(s, "move");
    tick(s, 18000);
    for (let j = 0; j < 3; j++) {
      order(s, "mine");
      tick(s, DIG);
      decide(s, false);
    }
    if (s.worm) {
      order(s, "retreat");
      tick(s, 5000);
    }
    order(s, "return");
    tick(s, 18000);
    expect(s.score).toBe(plan.value);
    expect(100 - s.water).toBe(plan.trip);
  }
});
it("does not recommend a field without enough time, a path and sufficient water", () => {
  const s = fresh();
  for (const water of [1, 18, 19, 20, 21, 24, 26, 29, 32, 33, 34, 35]) {
    s.water = water;
    const result = advisor(s).best;
    if (result) expect(result.trip).toBeLessThanOrEqual(water);
  }
  s.remaining = 500;
  expect(advisor(s).best).toBeUndefined();
});
it("tests the last safe action at impact, including an exact-quota win", () => {
  const s = fresh();
  begin(s);
  s.pos = fields[1].p;
  s.score = 44;
  for (let n = 0; n < 4; n++) {
    order(s, "mine");
    tick(s, DIG);
    decide(s, false);
  }
  // Starting directly on the field omits arrival vibration.
  if (s.worm?.left === 5) scan(s);
  expect(s.worm?.left).toBe(4);
  order(s, "retreat");
  tick(s, 4 * STEP);
  expect(s.lives).toBe(3);
  expect(s.worm).toBeNull();
  order(s, "return");
  tick(s, 12000);
  expect(s.score).toBe(200);
  expect(s.reason).toBe("Quota fulfilled");
});
it("rejects an invalid tile without charging movement", () => {
  const s = fresh();
  begin(s);
  schedule(s, "move", [base + 2]);
  tick(s, STEP);
  expect(s.error).toMatch(/Invalid route/);
  expect(s.water).toBe(100);
});
it("fades vibration per action and keeps distant tiles quiet", () => {
  const s = fresh();
  begin(s);
  s.pos = fields[1].p;
  order(s, "mine");
  tick(s, DIG);
  expect(s.heat[s.pos]).toBe(8);
  expect(s.heat[s.pos + 1]).toBeLessThan(8);
  expect(s.heat[0]).toBe(0);
  scan(s);
  expect(s.heat[s.pos]).toBeCloseTo(7.6);
});
it("injects a single fake reading, stops the clock and restores the forecast", () => {
  const s = fresh();
  begin(s);
  order(s, "move");
  tick(s, 10000);
  for (let n = 0; n < 2; n++) {
    order(s, "mine");
    tick(s, DIG);
  }
  const before = s.remaining;
  tick(s, 10000);
  expect(s.remaining).toBe(before);
  expect(s.sensor!.expected).toBeCloseTo(s.heat[s.pos]);
  expect(s.sensor!.reading).toBeLessThan(s.sensor!.low);
  decide(s, false);
  inject(s);
  expect(s.sensor).toBeNull();
  expect(s.events.filter((e) => e.kind === "Anomaly")).toHaveLength(1);
});
