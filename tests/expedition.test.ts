import { it, expect } from "vitest";
import { Run3D, dist, veins, route, dock, blocked } from "../src/basin/sim";
import { check } from "../src/ledger";
const step = (s: Run3D, seconds: number) => {
  for (let i = 0; i < seconds * 40; i++) s.tick(0.025);
};
function arrive(s: Run3D) {
  for (let i = 0; i < 1500 && s.auto; i++) s.tick(0.025);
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
it("enters the gate, drives two trips, repels worms, rejects forged delivery and wins", () => {
  const s = new Run3D();
  board(s);
  for (let j = 0; j < 2; j++) {
    s.pilot();
    arrive(s);
    s.use();
    for (let i = 0; i < 160 && s.cargo < 100; i++) {
      step(s, 0.1);
      if (s.worm) s.attack();
    }
    expect(s.cargo).toBe(100);
    expect(s.bank).toBe(j * 100);
    s.home();
    arrive(s);
    if (!j) {
      expect(s.panel).toBe("audit");
      expect(check(s.review).broken).toBe(s.review.length);
      s.audit(1);
      expect(s.bank).toBe(0);
      s.audit(s.review.length);
    }
  }
  expect(s.bank).toBe(200);
  expect(s.panel).toBe("won");
  expect(check(s.records).broken).toBe(0);
  expect(s.repelled).toBeGreaterThan(0);
});
it("finds routes to all fields, including the rocky western pass", () => {
  for (let i = 0; i < 3; i++) {
    const s = new Run3D();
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
  const s = new Run3D();
  s.keys.add("w");
  step(s, 8.5);
  s.keys.clear();
  s.use();
  expect(s.riding).toBe(true);
  s.keys.add("w");
  step(s, 4);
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
  const s = new Run3D();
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
  const s = new Run3D();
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
