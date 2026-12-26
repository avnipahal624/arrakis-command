import { expect, it } from "vitest";
import { renderToStaticMarkup as render } from "react-dom/server";
import { Strategy, Report } from "../src/basin/Strategy";
import { accounting, evidence } from "../src/basin/mission";
import { Run3D, dock } from "../src/basin/sim";
import { itineraries, selectPlans, signs } from "../src/basin/planning";
import { defaults, regions } from "../src/basin/progress";
import { append, inspect, check, type Entry } from "../src/ledger";
import { playPlan } from "./planRun";

function board(rig = 0) {
  const s = new Run3D({ ...defaults(), rig }, () => 0.43);
  Object.assign(s, dock);
  s.use();
  return s;
}
const noop = () => {};
it("prices stock-limited itineraries without changing resources or reading hidden thresholds", () => {
  const s = board();
  const snap = () =>
    JSON.stringify([
      s.stocks,
      s.water,
      s.time,
      s.heat,
      s.records,
      s.frames,
      s.cargo,
    ]);
  const before = snap();
  const options = itineraries(s);
  const ranked = selectPlans(s, options, 0);
  expect(ranked.count).toBeGreaterThan(0);
  expect(ranked.water!.water).toBeLessThan(ranked.time!.water);
  expect(ranked.time!.time).toBeLessThan(ranked.water!.time);
  expect(signs(ranked.danger!)).toBeLessThanOrEqual(signs(ranked.time!));
  expect(ranked.water!.legs[0].quiet).toBe(true);
  expect(
    options.every((p) =>
      p.legs.every(
        (l) =>
          l.cargo <= s.cap &&
          l.trace.every(
            (q, i) =>
              q.heat >= 0 && q.heat <= 100 && (!i || q.t >= l.trace[i - 1].t),
          ),
      ),
    ),
  ).toBe(true);
  s.threshold = 61;
  s.random = () => {
    throw Error("Planning consumed live randomness");
  };
  expect(selectPlans(s, itineraries(s), 0).water).toEqual(ranked.water);
  expect(snap()).toBe(before);
  expect(render(<Strategy s={s} back={noop} follow={noop} />)).toContain(
    "Projected vibration",
  );
});
it("enforces water, clock, cargo and chosen departure constraints including a return-only win", () => {
  const s = board();
  const options = itineraries(s);
  const pick = selectPlans(s, options, 0, 1).time!;
  expect(pick.legs[0].field).toBe(1);
  expect(selectPlans(s, options, 100).count).toBe(0);
  expect(s.dispatch(pick, 100, "time")).toBe(false);
  s.time = 1;
  expect(selectPlans(s, options, 0).count).toBe(0);
  expect(render(<Strategy s={s} back={noop} follow={noop} />)).toContain(
    "No feasible plan",
  );
  s.time = 300;
  s.z = 248;
  s.bank = 130;
  s.cargo = 70;
  const back = selectPlans(s, itineraries(s), 0).time!;
  expect(back.legs).toHaveLength(1);
  expect(back.legs[0]).toMatchObject({ field: -1, cargo: 70, digs: 0 });
  s.bank = 0;
  s.cargo = 0;
  s.stocks = [1, 20, 100];
  expect(itineraries(s)).toHaveLength(0);
});
it("stops a planned drill when the next cycle would consume protected water", () => {
  const s = board();
  const plan = selectPlans(s, itineraries(s), 10).water!;
  s.dispatch(plan, 10, "water");
  Object.assign(s, {
    x: s.destination.x,
    z: s.destination.z,
    water: 11,
    auto: false,
    sensorSeen: true,
  });
  s.use();
  s.tick(0.025);
  expect(s.mining).toBe(false);
  expect(s.cargo).toBe(0);
  expect(s.selected).toBe(-1);
  expect(s.water).toBe(11);
  s.cancelOrders();
  expect(s.quiet).toBe(false);
  expect(s.orders).toBeNull();
});
it("uses measured driving vibration and terrain to warn, then scores braking and continued driving separately", () => {
  for (const brake of [true, false]) {
    const s = board();
    Object.assign(s, { z: 160, heat: 60, speed: 7, sensorSeen: true });
    s.keys.add("w");
    s.tick(0.025);
    expect(s.pending).toBeGreaterThan(0);
    expect(s.rollingWarning).toBe(true);
    if (brake) s.keys.add(" ");
    for (let i = 0; i < 490 && !s.worm; i++) s.tick(0.025);
    expect(s.hit).toBe(brake ? 0 : 1);
    expect(s.miss).toBe(brake ? 1 : 0);
  }
});
it("flags inconsistent transfers even on a correctly hashed chain", () => {
  const blank = {
    mission: "test",
    gear: "Hauler",
    seed: 1,
    water: 80,
    fleet: 3,
    delivered: 0,
    cargo: 0,
  };
  for (const [kind, change] of [
    ["Board", { water: 85 }],
    ["Extract", { cargo: 10 }],
    ["Scan", { fleet: 2 }],
    ["Loss", { fleet: 3 }],
  ] as const) {
    const rows: Entry[] = [];
    append(rows, 0, "Dispatch", "Ready", blank);
    append(rows, 1, kind, "+20 spice", { ...blank, ...change });
    expect(check(rows).broken).toBe(0);
    expect(inspect(rows).broken).toBe(2);
  }
});
it("handles actual lost cargo and reports mismatches", () => {
  const s = board();
  s.cargo = 20;
  s.log("Extract", "+20 spice");
  s.cargo = 0;
  s.fleet--;
  s.log("Loss", "Alpha lost");
  expect(accounting(s)).toMatchObject({
    lost: 20,
    difference: 0,
    balanced: true,
  });
  s.bank = 10;
  expect(accounting(s).balanced).toBe(false);
});
it.each(regions.map((_, i) => i))(
  "dispatches and completes the water plan in region %i",
  (area) => {
    const s = playPlan(area);
    expect(s.panel).toBe("won");
    expect(s.bank).toBe(200);
    expect(s.orders).toBeNull();
    expect(s.receipts.length).toBe(2);
    expect(s.receipts.every((l) => l.actual === l.planned)).toBe(true);
    expect(s.water).toBeGreaterThan(0);
    const data = evidence(s);
    expect(data.balance.balanced).toBe(true);
    expect(data.incidents.length).toBeGreaterThanOrEqual(2);
    expect(data.incidents.every((event) => event.resolved)).toBe(true);
    expect(data.warnings.timingErrors.length).toBe(s.hit);
    expect(check(data.ledger).broken).toBe(0);
    if (!area) {
      expect(render(<Report s={s} back={noop} />)).toContain(
        "Recorded vibration",
      );
      expect(data.balance.defense).toBe(3);
      expect(s.bank).toBe(200);
    }
  },
  30000,
);
