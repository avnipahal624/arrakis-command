import { it, expect, vi } from "vitest";
import { directDemo, expedition } from "../src/basin/launch";
import { defaults, regions } from "../src/basin/progress";
import { Run3D, blocked, dist } from "../src/basin/sim";

it("opens the demo via an explicit link or dedicated file only", () => {
  expect(directDemo("", false)).toBe(false);
  expect(directDemo("?demo=0", false)).toBe(false);
  expect(directDemo("?stats=1&demo=1", false)).toBe(true);
  expect(directDemo("", true)).toBe(true);
});
it("starts at the gate with fresh resources and preserves presentation settings and campaign state", () => {
  const p = {
    ...defaults(),
    area: 7,
    crew: 5,
    rig: 4,
    owned: [0, 1, 2, 4],
    xp: 1173,
    credits: 575,
    up: [1, 0, 0, 0, 0],
    low: true,
    mute: true,
    voice: false,
    reduce: true,
  };
  const previous = structuredClone(p);
  const first = expedition(p, true);
  expect(first.s.profile).toEqual({
    ...defaults(),
    low: true,
    mute: true,
    voice: false,
    reduce: true,
  });
  expect(first.s.frames[0].z).toBe(first.s.z);
  expect(blocked(first.s.x, first.s.z)).toBe(false);
  expect(dist(first.s, first.s.car)).toBe(38);
  first.s.pilot();
  for (let i = 0; i < 280 && !first.s.action; i++) first.s.tick(0.025);
  expect(first.s.action).toBe("Board harvester");
  expect(first.s.time).toBe(300);
  first.s.use();
  first.s.scan();
  first.s.tick(1);
  const restart = expedition(p, true);
  expect(restart.s).toMatchObject({
    started: false,
    riding: false,
    bank: 0,
    water: 100,
    time: 300,
    scans: [],
    fleet: 3,
    z: -6,
  });
  expect(p).toEqual(previous);
  const campaign = expedition(p);
  expect(campaign.s.profile).toEqual(p);
  expect(campaign.s.z).toBe(-34);
});

// Include scan and paid verification in the demo. For regional benchmarks
// resolve the visible hash mismatch manually and avoid all timer penalties.
function play(s: Run3D, demo: boolean) {
  const marks: Record<string, number> = {};
  function mark(name: string) {
    marks[name] ??= Number(s.age.toFixed(2));
  }
  s.pilot();
  for (let n = 0; n < 14000; n++) {
    s.tick(0.025);
    if (s.panel === "sensor") {
      mark("sensor");
      s.sensor(Math.abs(s.reported - s.expected) <= 4);
    }
    if (s.panel === "audit") {
      mark("audit");
      if (demo) s.verify();
      const row = s.ledger.rows
        .slice(-8)
        .find((r) => r.e.hash.slice(0, 12) !== r.computed.slice(0, 12));
      if (!row) throw new Error("No visibly mismatched hash");
      s.audit(row.e.id);
      if (demo) break;
    }
    if (s.panel !== "play") break;
    if (!s.riding && s.action) {
      mark("board");
      s.use();
      if (demo) {
        s.open("map");
        s.choose(0);
        s.open("play");
        s.scan();
      }
      s.pilot();
    }
    if (s.pending) mark("warning");
    if (s.worm) {
      mark("worm");
      s.attack();
    }
    if (s.riding && !s.auto && !s.mining) {
      if (s.cargo) {
        mark("return");
        s.home();
      } else if (s.action === "Mine spice") {
        mark("dig");
        s.use();
      } else if (s.near && s.selected >= 0) s.pilot();
    }
  }
  return {
    ...marks,
    clockSeconds: Number((300 - s.time).toFixed(2)),
    water: Number(s.water.toFixed(2)),
    warnings: s.hit,
    falseAlarms: s.miss,
  };
}
it.each([0.01, 0.43, 0.99])(
  "rehearses the one-load demo for random sample %s",
  (sample) => {
    const random = vi.spyOn(Math, "random").mockReturnValue(sample);
    try {
      const { s } = expedition(defaults(), true);
      const result = play(s, true);
      console.log("DEMO", sample, JSON.stringify(result));
      expect(s.bank).toBe(100);
      expect(s.hit).toBeGreaterThan(0);
      expect(s.repelled).toBe(1);
      expect(s.caught).toBe(2);
      expect(s.ledger.score).toBe(100);
      expect(s.scans).toHaveLength(1);
      expect(s.age).toBeLessThan(100);
      expect(s.panel).toBe("play");
      expect(s.time).toBeGreaterThan(200);
    } finally {
      random.mockRestore();
    }
  },
  20000,
);
it.each(regions.map((r, i) => [i, r[0]] as const))(
  "measures a clean two-trip run in region %i %s",
  (area, name) => {
    const s = new Run3D({ ...defaults(), area }, () => 0.43);
    const result = play(s, false);
    console.log("REGION", name, JSON.stringify(result));
    expect(result.clockSeconds).toBeGreaterThanOrEqual(150);
    expect(result.clockSeconds).toBeLessThanOrEqual(270);
    expect(s.panel).toBe("won");
    expect(s.bank).toBe(200);
    expect(s.water).toBeGreaterThan(0);
    expect(s.fleet).toBe(3);
    expect(s.ledger.score).toBe(100);
    expect(s.records.filter((r) => r.kind === "Delivery")).toHaveLength(2);
  },
  20000,
);
