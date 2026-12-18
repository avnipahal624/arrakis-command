import { describe, it, expect } from "vitest";
import {
  base,
  fresh,
  order,
  begin,
  decide,
  finishAction,
  scan,
  copyState,
  exposed,
  escape,
  forecast,
  shortest,
  advisor,
  tick,
  START,
  moveTracks,
  useGear,
  predictions,
  closurePreview,
  classic,
  type State,
} from "../src/game";
import {
  empty,
  clear,
  equip,
  encode,
  decode,
  blank,
  nextSector,
} from "../src/profile";
import { check, tamper } from "../src/ledger";

function act(s: State, cmd: State["mode"]) {
  order(s, cmd);
  finishAction(s);
  if (s.sensor) decide(s, s.sensor.genuine);
}
function trip(s: State, i = 1) {
  s.selected = i;
  act(s, "move");
  for (let n = 0; n < 3; n++) {
    if (s.worm && escape(s).length >= s.worm.left) break;
    act(s, "mine");
  }
  if (exposed(s)) act(s, "retreat");
  act(s, "return");
}
describe("Generator and baseline play", () => {
  for (const mode of ["Campaign", "Daily", "Endless", "Sandbox"] as const) {
    it(
      mode + " has viable seeded maps and reproducible trips",
      () => {
        for (let seed = 1; seed <= 100; seed++) {
          const opts = { mode, seed, region: seed % 5, sector: (seed % 5) + 1 };
          const s = fresh(opts);
          expect(s.fields).toEqual(fresh(opts).fields);
          expect(s.walls).toEqual(fresh(opts).walls);
          for (const f of s.fields) expect(shortest(s, base, f.p)).toBeTruthy();
          begin(s);
          trip(s);
          expect(
            [s.pos === base, s.lives === 3, s.score > 0, s.water > 0],
            mode + " seed " + seed,
          ).toEqual([true, true, true, true]);
        }
      },
      30000,
    );
  }
  it("wins all districts with a reproducible loadout", () => {
    for (const seed of [628, 197044, 71, 100, 39]) {
      for (let region = 0; region < 5; region++) {
        const s = fresh({
          mode: "Campaign",
          seed,
          region,
          kit: region ? [0] : [],
        });
        begin(s);
        trip(s);
        trip(s, region ? 1 : 2);
        expect(
          s.score,
          "seed " + seed + " region " + region + " " + s.error,
        ).toBeGreaterThanOrEqual(200);
        expect(check(s.events).broken).toBe(0);
      }
    }
  });
});
it("forecasts without spending resources and accounts for depletion", () => {
  const s = fresh({ mode: "Campaign", seed: 628 });
  begin(s);
  const before = copyState(s),
    f = forecast(s, 1);
  expect(s).toEqual(before);
  trip(s);
  expect(s.score).toBe(f.value);
  expect(s.water).toBe(100 - f.trip);
  expect(forecast(s, 1).value).toBe(65);
  s.water = 1;
  expect(advisor(s).best).toBeUndefined();
});
it("guards occupied passes, unfunded returns and active strikes", () => {
  const s = fresh({ mode: "Campaign", region: 1 });
  begin(s);
  s.pos = 266;
  s.closeIn = 1;
  scan(s);
  expect(s.walls.has(266)).toBe(false);
  s.pos = 267;
  s.water = 5;
  expect(closurePreview(s)?.open).toBe(false);
  s.water = 100;
  s.worm = { center: 267, left: 4 };
  scan(s);
  expect(s.stage).toBe(0);
  s.worm = null;
  scan(s);
  expect(s.walls.has(266)).toBe(true);
  expect(shortest(s, s.pos, base)).toBeTruthy();
});
it("announces three closures and leaves a route available", () => {
  const s = fresh({ mode: "Campaign", region: 4 });
  begin(s);
  for (const t of [180, 90, 30]) {
    tick(s, s.remaining - t * 1000);
    expect(s.closeIn).toBe(6);
    for (let n = 0; n < 6; n++) scan(s);
    expect(shortest(s, base, s.fields[1].p)).toBeTruthy();
  }
  expect(s.closed).toHaveLength(3);
});
it("moves two independent tracks, predicts both and staggers attacks", () => {
  const s = fresh({ mode: "Campaign", region: 2 });
  begin(s);
  scan(s);
  expect(predictions(s)).toHaveLength(4);
  const old = copyState(s);
  moveTracks(s);
  expect(s.tracks.every((t, i) => t.p !== old.tracks[i].p)).toBe(true);
  s.pos = s.fields[1].p;
  s.heat[s.pos] = 50;
  scan(s);
  const i = s.committed;
  expect(s.worm?.left).toBe(5);
  for (let k = 0; k < 5; k++) scan(s);
  expect(s.lives).toBe(2);
  expect(s.tracks[i].cooldown).toBe(6);
  expect(s.tracks[1 - i].cooldown).toBe(0);
});
it("reconstructs genuine and fake readings and penalizes false alarms", () => {
  const s = fresh({ mode: "Campaign", region: 3, seed: 628, kit: [0] });
  begin(s);
  act(s, "move");
  order(s, "mine");
  finishAction(s);
  expect(s.sensor?.genuine).toBe(true);
  expect(s.sensor?.expected).toBeCloseTo(s.heat[s.pos]);
  decide(s, false);
  expect(s.blackout).toBe(3);
  for (let n = 0; n < 3; n++) scan(s);
  expect(s.blackout).toBe(0);
  order(s, "mine");
  finishAction(s);
  expect(s.sensor?.genuine).toBe(false);
  decide(s, false);
  expect(s.correct).toBe(1);
});
it("restores a base checkpoint and awards each launch once", () => {
  const d = blank(),
    p = d.profile;
  p.started = true;
  const s = fresh({ mode: "Campaign", region: 1, seed: p.seed });
  begin(s);
  trip(s);
  p.checkpoint = copyState(s);
  const save = encode(d);
  const restored = decode(save).profile.checkpoint!;
  expect(restored).toEqual({ ...s, impact: null });
  trip(restored);
  const won = clear(p, restored);
  expect(won.salvage).toBe(3);
  expect(clear(won, restored).salvage).toBe(3);
  tamper(p.checkpoint.events);
  expect(() => decode(encode(d))).toThrow();
  expect(() => decode("{}")).toThrow();
  expect(() => decode(save.replace('"version":2', '"version":1'))).toThrow();
});
it("isolates modes and repairs only on a third sector transition", () => {
  const p = empty(true);
  const s = fresh({ mode: "Endless", seed: 22, sector: 3 });
  s.lives = 2;
  s.phase = "end";
  s.score = 220;
  expect(nextSector(s).fleet).toBe(3);
  expect(clear(p, s)).toBe(p);
  expect(
    fresh({
      ...classic,
      mode: "Daily",
      seed: 20261214,
      kit: [0, 1],
      water: 120,
    }).cfg.kit,
  ).toEqual([]);
  expect(fresh({ mode: "Sandbox", worms: 0 }).tracks).toHaveLength(0);
});
it("applies equipment and respects the single utility slot", () => {
  let p = { ...empty(true), salvage: 12 };
  for (let i = 0; i < 6; i++) p = equip(p, i);
  expect(p.kit).toEqual([0, 1, 2, 5]);
  p = equip(p, 3);
  expect(p.salvage).toBe(0);
  const s = fresh({ mode: "Campaign", kit: p.kit });
  begin(s);
  expect(s.water).toBe(115);
  act(s, "move");
  expect(s.trace.at(-1)?.amount).toBe(2);
  scan(s);
  for (let j = 0; j < 4; j++) act(s, "mine");
  if (exposed(s)) act(s, "retreat");
  expect(predictions(s)).toEqual([]);
  act(s, "return");
  expect(s.events.some((e) => e.kind === "Recycler")).toBe(true);
  const d = fresh({ mode: "Campaign", kit: [4] });
  begin(d);
  act(d, "move");
  useGear(d);
  expect(d.diversion).toBe(3);
  scan(d);
  scan(d);
  scan(d);
  useGear(d);
  expect(d.diversion).toBe(0);
  const e = fresh({ mode: "Campaign", kit: [5] });
  begin(e);
  act(e, "move");
  act(e, "mine");
  useGear(e);
  expect([e.cargo, e.score, e.pos, e.used]).toEqual([0, 0, base, true]);
  expect(fresh(e.cfg)).toMatchObject({
    remaining: START,
    used: false,
    steps: 0,
    events: [],
    worm: null,
    sensor: null,
  });
});
it("keeps the paid-for route and the alternative shelf distinct", () => {
  const s = fresh({ mode: "Campaign", seed: 628, region: 1 });
  const pass = forecast(s, 1);
  s.shelf = true;
  const shelf = forecast(s, 1);
  expect(pass.out).toContain(266);
  expect(shelf.out).not.toContain(266);
  expect(shelf.out!.length).toBeGreaterThan(pass.out!.length);
  begin(s);
  trip(s);
  expect(s.score).toBe(shelf.value);
});
it("protects an early rock arrival and counts each automatic hold as a scan", () => {
  const s = fresh({ mode: "Campaign", region: 3, seed: 197044, kit: [0] });
  begin(s);
  act(s, "move");
  for (let i = 0; i < 5; i++) act(s, "mine");
  act(s, "retreat");
  expect(s.worm?.left).toBe(1);
  const water = s.water;
  order(s, "return");
  expect(s.water).toBe(water);
  expect(s.worm).toBeNull();
  finishAction(s);
  expect([s.score, s.lives]).toEqual([204, 3]);
});
it("applies storm speed only to time, keeping each tile at 320 ms", () => {
  const s = fresh({ mode: "Sandbox", speed: 3 });
  begin(s);
  order(s, "move");
  tick(s, 320);
  expect(s.steps).toBe(1);
  expect(s.remaining).toBe(START - 960);
  tick(s, 100000);
  expect(s.reason).toBe("Storm arrived");
});
it("retains delivered spice on loss and cannot tamper through an inspection copy", () => {
  const s = fresh();
  begin(s);
  trip(s);
  act(s, "move");
  act(s, "mine");
  act(s, "mine");
  act(s, "mine");
  for (let i = 0; i < 5; i++) scan(s);
  expect([s.score, s.cargo, s.lives]).toEqual([108, 0, 2]);
  const review = structuredClone(s.events);
  tamper(review);
  expect(check(review).broken).toBeGreaterThan(0);
  expect(check(s.events).broken).toBe(0);
  const malformed = structuredClone(s.events);
  malformed[0].meta!.gear = null as unknown as string;
  expect(check(malformed).reason).toBe("Malformed entry");
});
it("extends predictions to five actions with the sensor module", () => {
  for (const enhanced of [true, false]) {
    const s = fresh({ mode: "Campaign", region: 2, kit: enhanced ? [2] : [] });
    begin(s);
    scan(s);
    for (let n = 1; n <= 5; n++) {
      s.steps++;
      expect(predictions(s).length).toBe(n < (enhanced ? 5 : 3) ? 4 : 0);
    }
  }
});

it("rejects invalid sandbox settings and discards ranked equipment", () => {
  for (const values of [
    { worms: 4 },
    { speed: 0 },
    { region: -1 },
    { fleet: 0 },
    { water: NaN },
    { richness: 9 },
  ]) {
    expect(() => fresh({ mode: "Sandbox", ...values })).toThrow(
      "Invalid sandbox settings",
    );
  }
  expect(fresh({ mode: "Sandbox", kit: [2] }).cfg.kit).toEqual([]);
});
it("runs the exact two-trip judge demo", () => {
  const s = fresh({ mode: "Campaign", seed: 628 });
  begin(s);
  for (const [field, digs] of [
    [1, 3],
    [2, 2],
  ]) {
    s.selected = field;
    act(s, "move");
    for (let i = 0; i < digs; i++) act(s, "mine");
    expect(s.worm?.left).toBe(5);
    act(s, "retreat");
    if (field === 1) scan(s);
    expect(s.cargo).toBe(field === 1 ? 108 : 100);
    act(s, "return");
  }
  expect([s.score, s.lives, s.phase]).toEqual([208, 3, "end"]);
});
