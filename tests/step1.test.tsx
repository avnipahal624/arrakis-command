import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Run3D, dock } from "../src/basin/sim";
import { defaults } from "../src/basin/progress";
import {
  affordableTrips,
  cargoStatus,
  decisionMarkers,
  heartbeatRate,
  warningRate,
} from "../src/basin/telemetry";
import { Ledger, WaterLine } from "../src/basin/Intel";
import { audio } from "../src/basin/sound";
import { append, inspect, type Entry } from "../src/ledger";

it("estimates whole trips at and around affordability boundaries", () => {
  expect(
    [-10, 0, 29.99, 30, 60, 100].map((w) => affordableTrips(w, 30)),
  ).toEqual([0, 0, 0, 1, 2, 3]);
  expect(affordableTrips(13, 0)).toBe(0);
  const s = new Run3D();
  Object.assign(s, dock);
  for (const water of [100, 90, 60, 30, 29, 0]) {
    s.water = water;
    const advice = s.advice(),
      outlook = s.waterOutlook();
    if (advice) {
      expect(outlook.cost).toBe(advice.cost);
      expect(outlook.field).toBe(advice.i);
      expect(outlook.trips).toBe(Math.floor(water / advice.cost));
    } else expect(outlook.trips).toBe(0);
  }
  expect(renderToStaticMarkup(<WaterLine s={s} />)).toContain(
    "Not enough water",
  );
  s.water = 100;
  const original = s.waterOutlook();
  s.z += 100;
  expect(s.waterOutlook().cost).not.toBe(original.cost);
  s.stocks[original.field] = 0;
  expect(s.waterOutlook().field).not.toBe(original.field);
  s.cargo = s.cap;
  const f = s.waterOutlook();
  expect(f.reserve).toBeGreaterThan(0);
  expect(f.trips).toBe(affordableTrips(s.water - f.reserve, f.cost));
});
it("uses actual vehicle and upgraded hold thresholds", () => {
  for (const rig of [0, 1, 2, 3]) {
    const s = new Run3D({ ...defaults(), rig, up: [0, 0, 2, 0, 0] });
    expect(cargoStatus(s.cap * 0.8, s.cap)).toBe("Loading");
    expect(cargoStatus(s.cap * 0.8 + 1, s.cap)).toBe("Near full");
    expect(cargoStatus(s.cap, s.cap)).toBe("Full");
  }
});
it("accelerates monotonically from 60 to 150 BPM", () => {
  const rates = Array.from({ length: 151 }, (_, i) =>
    heartbeatRate(12 - i / 10),
  );
  expect(rates[0]).toBe(60);
  expect(rates.at(-1)).toBe(150);
  expect(
    rates.every((r, i) => r >= 60 && r <= 150 && (!i || rates[i - 1] <= r)),
  ).toBe(true);
  const s = new Run3D();
  s.worm = { x: s.x, z: s.z + 8, hp: 3, heading: 0, age: 3 };
  expect(warningRate(s)).toBe(150);
  s.open("pause");
  expect(warningRate(s)).toBe(0);
});
it("runs a single Web Audio heartbeat voice and cancels it on mute, pause and all-clear", () => {
  const param = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  });
  const gains: ReturnType<typeof param>[] = [];
  const osc = vi.fn(() => ({
    frequency: param(),
    connect: vi.fn(),
    start: vi.fn(),
  }));
  class FakeAudio {
    currentTime = 1;
    createOscillator = osc;
    createGain() {
      const gain = param();
      gains.push(gain);
      return { gain, connect: vi.fn() };
    }
  }
  vi.stubGlobal("window", { AudioContext: FakeAudio });
  try {
    const a = audio()!,
      s = new Run3D(),
      beat = gains[2];
    s.worm = { x: 0, z: 0, hp: 3, heading: 0, age: 1 };
    a.tick(s);
    a.tick(s);
    expect(beat.exponentialRampToValueAtTime).toHaveBeenCalledTimes(4);
    a.mute(true);
    a.tick(s);
    expect(beat.setValueAtTime).toHaveBeenLastCalledWith(0, 1);
    a.mute(false);
    a.tick(s);
    s.open("pause");
    a.tick(s);
    s.open("play");
    a.tick(s);
    s.worm = null;
    a.tick(s);
    expect(beat.cancelScheduledValues).toHaveBeenCalledTimes(3);
    // One engine, one heartbeat, one continuous ground rumble.
    expect(osc).toHaveBeenCalledTimes(3);
    expect(gains[3].setTargetAtTime).toHaveBeenCalled();
    expect(gains[3].setValueAtTime).toHaveBeenCalledTimes(3);
    expect(gains[3].setValueAtTime).toHaveBeenLastCalledWith(0, 1);
  } finally {
    vi.unstubAllGlobals();
  }
});
it("renders accessible verified and failed status with the recomputed hash on same-length edits", () => {
  const s = new Run3D();
  s.open("log");
  const html = () => renderToStaticMarkup(<Ledger s={s} back={() => {}} />);
  expect(html()).toContain("Verified");
  expect(html()).toContain("✓");
  s.records[0].message += " changed";
  expect(s.ledger.score).toBe(0);
  expect(html()).toContain("Failed");
  expect(html()).toContain("Hash mismatch");
  expect(html()).toContain("×");
  expect(html()).not.toContain("✓");
});
it("rejects physically impossible entries even if hashes agree", () => {
  const entries: Entry[] = [];
  const meta = {
    mission: "test",
    seed: 1,
    gear: "Hauler",
    delivered: 0,
    water: 100,
    cargo: 0,
    fleet: 3,
  };
  append(entries, 1, "Water", "88 remaining", meta);
  append(entries, 2, "Delivery", "120 banked", { ...meta, delivered: 120 });
  const rows = inspect(entries).rows;
  expect(rows[0].reason).toMatch(/Water/);
  expect(rows[1].reason).toMatch(/claimed/);
  expect(rows.every((r) => !r.valid)).toBe(true);
});
// No teleportation, status overrides, direct resource edits, or private answer key.
// Advance the clock and use only the ordinary controls and visible hash comparison.
function play(mistakes: boolean) {
  const s = new Run3D(defaults(), () => 0.43);
  s.pilot();
  for (let n = 0; n < 14000; n++) {
    s.tick(0.025);
    if (s.panel === "sensor") {
      const plausible = Math.abs(s.expected - s.reported) <= 4;
      s.sensor(mistakes ? !plausible : plausible);
    }
    if (s.panel === "audit") {
      const shown = s.ledger.rows.slice(-8);
      const broken = shown.find(
        (r) => r.e.hash.slice(0, 12) !== r.computed.slice(0, 12),
      )!;
      if (mistakes) s.audit(shown.find((r) => r !== broken)!.e.id);
      s.audit(broken.e.id);
    }
    if (s.panel !== "play") break;
    if (!s.riding && s.action) {
      s.use();
      s.pilot();
    }
    if (s.worm) s.attack();
    if (!s.auto && !s.mining && s.riding) {
      if (s.cargo) s.home();
      else if (s.action === "Mine spice") s.use();
      else if (s.near) s.pilot();
    }
  }
  expect(s.panel).toBe("won");
  expect(s.hit).toBeGreaterThan(0);
  expect(s.bank).toBe(200);
  expect(s.water).toBeGreaterThan(0);
  return s;
}
it("uses measured sensor and ledger penalties as replay markers", () => {
  const s = play(true),
    marks = decisionMarkers(s.frames);
  expect(marks.map((m) => Math.round(m.amount))).toEqual([12, 10]);
  expect(
    marks.every(
      (m) =>
        m.unit === "s" &&
        m.x === s.frames[m.frame].x &&
        m.z === s.frames[m.frame].z,
    ),
  ).toBe(true);
}, 20000);
it("never invents a mistake on a clean 200-spice run", () => {
  const s = play(false);
  expect(decisionMarkers(s.frames)).toEqual([]);
}, 20000);
it("supports manual forward, reverse, both turns and braking after a guided start", () => {
  const s = new Run3D();
  s.pilot();
  for (let n = 0; n < 500 && !s.action; n++) s.tick(0.025);
  s.use();
  expect(s.riding).toBe(true);
  const hold = (key: string) => {
    s.keys.add(key);
    for (let i = 0; i < 20; i++) s.tick(0.025);
    s.keys.delete(key);
  };
  const start = s.yaw;
  s.pilot();
  hold("w");
  expect(s.auto).toBe(false);
  expect(s.speed).toBeGreaterThan(0);
  hold(" ");
  expect(Math.abs(s.speed)).toBeLessThan(0.01);
  hold("s");
  expect(s.speed).toBeLessThan(0);
  hold("a");
  expect(s.yaw).not.toBeCloseTo(start);
  hold("d");
  expect(s.yaw).toBeCloseTo(start);
});
