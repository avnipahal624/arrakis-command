import {
  cycle,
  drilling,
  rolling,
  type Orders,
  type Schedule,
  type Priority,
} from "./planning";
import { affordableTrips, type Decision } from "./telemetry";
import { defaults, stats, regions, type Profile } from "./progress";
import { append, inspect, type Entry } from "../ledger";
export type Point = { x: number; z: number };
export const dock = { x: 0, z: 32, name: "Castle depot" };
export const veins = [
  { x: 0, z: 248, name: "Ember Flats", yield: 20, risk: 1 },
  { x: -200, z: 336, name: "Silt Valley", yield: 25, risk: 0.68 },
  { x: 216, z: 424, name: "Crown Ridge", yield: 40, risk: 1.45 },
];
export const rocks = [
  [-44, 115, 18],
  [53, 140, 24],
  [-78, 170, 16],
  [91, 200, 26],
  [65, 245, 22],
  [-48, 263, 20],
  [-195, 236, 25],
  [142, 330, 26],
  [-82, 390, 32],
  [260, 290, 34],
  [10, 438, 37],
  [-266, 408, 26],
  [300, 456, 22],
  [-162, 133, 26],
  [177, 112, 32],
  [30, 304, 24],
  [-125, 317, 29],
  [214, 255, 28],
  [-210, 230, 32],
  [-203, 56, 32],
  [190, 345, 21],
  [127, 88, 16],
];
export const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z);
export const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z);
export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const clamp = (n: number, a: number, b: number) =>
  Math.max(a, Math.min(n, b));
export function height(x: number, z: number) {
  const w = clamp((z - 65) / 52, 0, 1);
  const v = 0.063 * x + 0.031 * z + Math.sin(z * 0.037) * 1.6;
  return (
    w *
    w *
    (3 - 2 * w) *
    (4 * Math.sin(x * 0.027 - z * 0.035) +
      3.7 * Math.sin(v) +
      0.95 * Math.sin(2 * v + 0.8) +
      1.3 * Math.cos(0.084 * z - 0.028 * x))
  );
}
// Metres from the castle. The gate stays fixed while the basin opens to the north.
export const bounds = { side: 456, north: 736, south: -60 } as const;
export function layout(area: number) {
  const extra =
    area === 3
      ? [
          [0, 186, 18],
          [-170, 276, 24],
          [64, 369, 25],
          [180, 260, 29],
          [-30, 338, 32],
          [98, 104, 17],
        ]
      : area === 7
        ? [
            [-72, 184, 27],
            [-28, 184, 24],
            [12, 184, 20],
            [52, 184, 22],
            [90, 184, 23],
            [144, 284, 32],
            [95, 284, 26],
            [49, 284, 26],
            [4, 284, 24],
          ]
        : [];
  const fields = veins.map((v, i) => ({
    ...v,
    x:
      (i === 2 ? 288 : v.x) +
      (area
        ? [0, 16, -16, 8, -8, 24, -24, 40, -32][area] * (i === 1 ? -1 : 1)
        : 0),
    z: (i === 2 ? 536 : v.z) + (area ? 8 * ((i + area) % 4) : 0),
  }));
  const barriers = rocks
    .concat(
      extra,
      Array.from({ length: 18 }, (_, i) => {
        const sign = i % 2 ? 1 : -1;
        return i < 10
          ? [
              sign * (372 + 35 * Math.sin(i + area)),
              144 + Math.floor(i / 2) * 106 + 25 * Math.cos(area + i),
              21 + (i % 4) * 4,
            ]
          : [
              -395 + (i - 10) * 112,
              612 + 55 * Math.sin(area + i * 2),
              24 + (i % 3) * 8,
            ];
      }),
    )
    .map(([x, z, r], i) => [
      x + (area ? 8 * Math.round(Math.sin(area + i)) : 0),
      z,
      r,
    ])
    .filter(
      ([x, z, r]) => !fields.some((v) => Math.hypot(v.x - x, v.z - z) < r + 22),
    );
  return { fields, barriers };
}
// Prefer the original approach. If a rock masks it, look for a clear
// corridor at the same radius, keeping the original time to contact.
export function rupturePoint(p: Point, barriers: number[][]) {
  const radius = Math.hypot(48, 69),
    sign = p.x > 0 ? -1 : 1;
  let best = -Infinity,
    point = { x: p.x + 48 * sign, z: p.z + 69 };
  for (let i = 0; i < 32; i++) {
    const a =
      sign *
      (Math.atan2(48, 69) +
        (Math.ceil(i / 2) * (i % 2 ? -1 : 1) * Math.PI) / 16);
    const u = Math.sin(a),
      v = Math.cos(a);
    const candidate = { x: p.x + u * radius, z: p.z + v * radius };
    if (candidate.z < 70) continue;
    let clearance = Infinity;
    for (const [x, z, r] of barriers) {
      const along = clamp((x - p.x) * u + (z - p.z) * v, 10, radius);
      clearance = Math.min(
        clearance,
        Math.hypot(x - p.x - u * along, z - p.z - v * along) - r,
      );
    }
    if (clearance >= 12) return candidate;
    if (clearance > best) {
      best = clearance;
      point = candidate;
    }
  }
  return point;
}
export function blocked(x: number, z: number, pad = 0, barriers = rocks) {
  if (z < bounds.south || z > bounds.north || Math.abs(x) > bounds.side)
    return true;
  if (z < 68 && z >= -6 && Math.abs(x) > (z < 12 || z > 51 ? 12 : 21) - pad)
    return true;
  // A long route tests the same 40+ outcrops for every candidate step.
  for (const [a, b, r] of barriers) {
    const radius = r + pad,
      dx = a - x;
    if (Math.abs(dx) < radius && dx * dx + (b - z) * (b - z) < radius * radius)
      return true;
  }
  return false;
}
// A stable min-heap preserves the previous tie order at intersections.
// A cheaper route to an open node supersedes its old ticket.
type Ticket = { point: Point; score: number; cost: number; order: number };
function before(a: Ticket, b: Ticket) {
  return a.score < b.score || (a.score === b.score && a.order < b.order);
}
class Frontier {
  list: Ticket[] = [];
  push(ticket: Ticket) {
    const q = this.list;
    let i = q.length;
    while (i > 0) {
      const j = (i - 1) >> 1;
      if (!before(ticket, q[j])) break;
      q[i] = q[j];
      i = j;
    }
    q[i] = ticket;
  }
  pop() {
    const q = this.list,
      first = q[0],
      last = q.pop()!;
    if (q.length) {
      let i = 0;
      while (i * 2 + 1 < q.length) {
        let j = i * 2 + 1;
        if (j + 1 < q.length && before(q[j + 1], q[j])) j++;
        if (!before(q[j], last)) break;
        q[i] = q[j];
        i = j;
      }
      q[i] = last;
    }
    return first;
  }
}
// A* on an eight metre lattice. Extra cost represents predicted exposure to the moving worm.
export function route(
  start: Point,
  end: Point,
  threat?: Point,
  barriers = rocks,
  risk?: (p: Point) => number,
  // Only static obstacle tests are reused within the same region.
  occupancy = new Map<number, boolean>(),
) {
  const cell = (p: Point) => ({
    x: Math.round(p.x / 8) * 8,
    z: Math.round(p.z / 8) * 8,
  });
  const id = (p: Point) => p.z * 1024 + p.x;
  const first = cell(start),
    goal = cell(end);
  function occupied(x: number, z: number, pad: 4 | 5) {
    const key = (z * 1024 + x) * 2 + (pad - 4);
    let value = occupancy.get(key);
    if (value === undefined) {
      value = blocked(x, z, pad, barriers);
      occupancy.set(key, value);
    }
    return value;
  }
  const q = new Frontier();
  q.push({ point: first, score: dist(first, goal), order: 0, cost: 0 });
  const cost = new Map([[id(first), 0]]),
    parent = new Map<number, Point>(),
    order = new Map([[id(first), 0]]);
  const weights = new Map<number, number>();
  for (let k = 0; k < 12000 && q.list.length;) {
    const ticket = q.pop(),
      p = ticket.point;
    if (ticket.cost !== cost.get(id(p))) continue;
    k++;
    if (id(p) === id(goal)) {
      const points: Point[] = [end];
      let a = parent.get(id(p));
      while (a && id(a) !== id(first)) {
        points.unshift(a);
        a = parent.get(id(a));
      }
      return points;
    }
    for (let dx = -8; dx <= 8; dx += 8)
      for (let dz = -8; dz <= 8; dz += 8) {
        if (!dx && !dz) continue;
        const b = { x: p.x + dx, z: p.z + dz };
        if (occupied(b.x, b.z, 5) || occupied(p.x + dx / 2, p.z + dz / 2, 4))
          continue;
        const key = id(b);
        const previous = cost.get(key) ?? Infinity;
        const distance = dx && dz ? Math.SQRT2 * 8 : 8;
        if (ticket.cost + distance >= previous) continue;
        let weight = 1;
        if (risk || threat) {
          weight =
            weights.get(key) ??
            1 +
              (risk ? risk(b) * 2.6 : 0) +
              (threat ? Math.max(0, 1 - dist(b, threat) / 65) * 10 : 0);
          weights.set(key, weight);
        }
        const g = ticket.cost + distance * weight;
        if (g >= previous) continue;
        if (!order.has(key)) order.set(key, order.size);
        cost.set(key, g);
        q.push({
          point: b,
          cost: g,
          score: g + dist(b, goal),
          order: order.get(key)!,
        });
        parent.set(id(b), p);
      }
  }
  return [];
}
export function length(p: Point, path: Point[]) {
  let d = 0;
  for (const n of path) {
    d += dist(p, n);
    p = n;
  }
  return d;
}
export type Panel =
  | "play"
  | "map"
  | "strategy"
  | "report"
  | "pause"
  | "audit"
  | "won"
  | "lost"
  | "log"
  | "help"
  | "sensor"
  | "replay"
  | "settings";
export type Worm = Point & { hp: number; heading: number; age: number };
let nextRun = 0;
export class Run3D {
  uid = ++nextRun;
  x = 0;
  z = -34;
  yaw = 0;
  speed = 0;
  car = { ...dock, yaw: 0 };
  riding = false;
  started = false;
  panel: Panel = "play";
  water = 100;
  fleet = 3;
  cargo = 0;
  bank = 0;
  time = 300;
  age = 0;
  odometer = 0;
  distanceDriven = 0;
  pulses = 0;
  breaches = 0;
  timingErrors: number[] = [];
  incidents: { t: number; event: string; detail: string; resolved: boolean }[] =
    [];
  orders: Orders | null = null;
  receipts: {
    field: string;
    planned: number;
    actual: number;
    budget: number;
    used: number;
    seconds: number;
    elapsed: number;
  }[] = [];
  get leg() {
    return this.orders?.legs[0];
  }
  get quiet() {
    return !!this.leg?.quiet && this.field === this.leg.field;
  }
  dispatch(plan: Schedule, reserve: number, priority: Priority) {
    if (
      !this.riding ||
      !plan.legs.length ||
      plan.water >= this.water ||
      plan.water + reserve > this.water ||
      plan.time > this.time
    )
      return false;
    if (this.mining) this.use();
    this.orders = {
      legs: plan.legs.slice(),
      reserve,
      priority,
      startWater: this.water,
      startTime: this.time,
    };
    this.stageLeg();
    this.open("play");
    if (this.leg!.field < 0 || this.field !== this.leg!.field) this.pilot();
    else this.speed = 0;
    return true;
  }
  stageLeg() {
    const l = this.leg!;
    this.choose(l.field);
    this.policy = l.safe ? "safe" : "fast";
    const desc =
      l.field < 0
        ? "Return to depot"
        : this.fields[l.field].name +
          " · " +
          l.cargo +
          " spice · " +
          (l.quiet ? "quiet" : "standard") +
          " drill";
    this.log("Plan", desc);
    this.capture(desc);
    this.call(desc);
  }
  cancelOrders() {
    if (this.orders) {
      this.orders = null;
      this.auto = false;
      this.path = [];
      this.mining = false;
      this.drill = 0;
      this.call("Mission plan cleared.");
    }
  }
  stocks = [100, 150, 160];
  selected = 0;
  mining = false;
  drill = 0;
  heat = 0;
  thumpers = 2;
  decoy: (Point & { ttl: number }) | null = null;
  worm: Worm | null = null;
  cool = 0;
  shock = 0;
  forgeries = 0;
  repelled = 0;
  safe = 0;
  flash = 0;
  ping = 0;
  strike = 0;
  auto = false;
  path: Point[] = [];
  replan = 0;
  keys = new Set<string>();
  walk = 0;
  message = "";
  until = 0;
  records: Entry[] = [];
  review: Entry[] = [];
  detected = false;
  lost = "";
  cue = (kind: string) => {};
  profile: Profile;
  config: ReturnType<typeof stats>;
  fields: typeof veins;
  barriers: number[][];
  radio = "";
  radioTime = 0;
  voice = (msg: string) => {};
  ticks = 0;
  digs = 0;
  storm = 0;
  nextStorm = 0;
  scanTime = 0;
  scans: Point[] = [];
  explored: Point[] = [];
  caught = 0;
  diverted = 0;
  verified = false;
  hint = false;
  alert = "";
  sensorSeen = false;
  expected = 0;
  reported = 0;
  hit = 0;
  miss = 0;
  pending = 0;
  predictedAt = 0;
  rollingWarning = false;
  lastConfidence?: number;
  wormConfidence?: number;
  lastFrame = 0;
  frames: (Point & {
    t: number;
    heat: number;
    cargo: number;
    bank: number;
    water: number;
    msg: string;
    warningShare?: number;
    tip: string;
    decision?: Decision;
    yaw: number;
    worm: Point | null;
  })[] = [];
  policy: "fast" | "safe" = "fast";
  random: () => number;
  threshold = 65;
  constructor(
    p = defaults(),
    random = Math.random,
    entry: "gate" | "approach" = "approach",
  ) {
    if (entry === "gate") this.z = -6;
    this.random = random;
    this.profile = { ...p };
    this.config = stats(p);
    const zone = layout(p.area);
    this.fields = zone.fields;
    this.barriers = zone.barriers;
    this.water = this.config.tank;
    this.thumpers = this.config.lures;
    this.nextStorm = 6 + Math.floor(random() * 7);
    this.threshold = 61 + 8 * random();
    this.log("Dispatch", regions[p.area][0] + " · Alpha ready");
    this.capture(entry === "gate" ? "Windward Gate" : "Gate approach");
  }
  get callsign() {
    return ["Alpha", "Beta", "Gamma", "Gamma"][3 - this.fleet] || "Gamma";
  }
  get cap() {
    return this.config.cap;
  }
  get digTime() {
    return cycle(this.config.drillSeconds, this.quiet);
  }
  get interval() {
    return 26 / this.config.water;
  }
  get heatFactor() {
    return this.config.noise * (this.profile.area === 1 ? 1.67 : 1);
  }
  get seismic() {
    return this.heat >= 61 || !!this.worm;
  }
  get radius() {
    return 75 * this.config.range;
  }
  get lead() {
    return 2 + this.config.precision * 0.7;
  }
  get ledger() {
    return inspect(this.panel === "audit" ? this.review : this.records);
  }
  get speedLimit() {
    return this.config.speed;
  }
  capture(msg = "", tip = "", decision?: Decision) {
    this.lastFrame = this.age;
    this.frames.push({
      x: this.x,
      z: this.z,
      t: 300 - this.time,
      heat: this.heat,
      cargo: this.cargo,
      bank: this.bank,
      water: Math.ceil(this.water),
      msg,
      warningShare: msg === "Warning" ? this.lastConfidence : undefined,
      tip,
      decision,
      yaw: this.yaw,
      worm: this.worm ? { x: this.worm.x, z: this.worm.z } : null,
    });
  }
  call(msg: string) {
    this.radio = msg;
    this.radioTime = this.age + 4;
    this.voice(msg);
  }
  actionStep() {
    this.ticks++;
    if (this.storm > 0) this.storm--;
    if (this.ticks >= this.nextStorm && this.z > 75) {
      this.storm = this.profile.area === 5 ? 5 : 3;
      this.nextStorm =
        this.ticks +
        (this.profile.area === 5 ? 8 : 17) +
        Math.floor(this.random() * 7);
      this.call("Sandstorm. Heat readings are down.");
      this.capture("Storm front");
    }
    if (!this.explored.length || dist(this, this.explored.at(-1)!) > 18)
      this.explored.push({ x: this.x, z: this.z });
  }
  known(p: Point) {
    return (
      p.z <= 72 ||
      dist(this, p) < 40 ||
      this.explored.some((a) => dist(a, p) < 42) ||
      this.scans.some((a) => dist(a, p) < this.radius)
    );
  }
  scan() {
    if (this.scanTime > 0 || !this.riding) return;
    this.scans.push({ x: this.x, z: this.z });
    this.scanTime = this.config.scanCooldown;
    this.actionStep();
    this.log("Scan", "Scanned " + Math.round(this.radius) + " m");
    this.call("Terrain sweep complete.");
  }
  get boost() {
    return this.config.precision + (this.scanTime > 0 ? 2 : 0);
  }
  predict(i = this.field, heat = this.heat, safe = this.safe) {
    const f = this.fields[i];
    if (!f) return null;
    const rate = drilling(
      f.risk * this.heatFactor,
      this.leg?.field === i && !!this.leg.quiet,
    );
    const target = this.leg?.field === i ? this.leg.cargo : this.cap;
    const digs = Math.min(
      2,
      Math.ceil(
        Math.min(Math.max(0, target - this.cargo), this.stocks[i]) / f.yield,
      ),
    );
    const progress = this.mining && this.field === i ? this.drill : 0;
    const duration = cycle(
      this.config.drillSeconds,
      this.leg?.field === i && !!this.leg.quiet,
    );
    const span = Math.max(0, digs * duration - progress);
    const after = Math.min(
      100,
      Math.max(0, heat - 20 * Math.min(safe, span)) +
        Math.max(0, span - safe) * rate,
    );
    const seconds =
      safe + Math.max(0, 65 - Math.max(0, heat - safe * 20)) / rate;
    const agreement = this.agreement(rate);
    return {
      seconds,
      digs,
      risk: Math.round(after),
      agreement,
      confidence: Math.round(agreement * 100),
      steps: Math.max(1, Math.ceil((seconds + progress) / duration)),
    };
  }
  private agreement(rate: number) {
    let matches = 0;
    for (let j = -10; j <= 10; j++) {
      const offset =
        (j / 10) * (4 + Math.max(0, 9 - this.boost * 1.5 - this.digs * 0.35));
      if (Math.abs(offset / rate) <= 1.1) matches++;
    }
    return matches / 21;
  }
  // On the move, blend recent measured vibration growth with the current
  // terrain rate. Never inspect the random per-worm trigger.
  get driveForecast() {
    if (
      this.z < 68 ||
      this.safe ||
      this.worm ||
      this.mining ||
      !this.riding ||
      Math.abs(this.speed) <= 1 ||
      this.heat < 45
    )
      return null;
    const rate = rolling(this.exposure(this), this.heatFactor);
    let index = this.frames.length - 1;
    while (index >= 0 && this.frames[index].t > 300 - this.time - 1.5) index--;
    const sample = this.frames[index];
    const elapsed = sample ? 300 - this.time - sample.t : 0;
    const measured =
      sample && elapsed > 0 && elapsed < 3
        ? (this.heat - sample.heat) / elapsed
        : rate;
    const trend = rate * 0.65 + clamp(measured, rate * 0.5, rate * 1.5) * 0.35;
    const earliest = Math.max(0, 61 - this.heat) / trend;
    // Skip warnings when the gate will clear vibration before the lower bound.
    const vz = Math.cos(this.yaw) * this.speed;
    if (vz < 0 && this.z + vz * earliest < 68) return null;
    return {
      seconds: Math.max(0, 65 - this.heat) / trend,
      earliest,
      latest: Math.max(0, 69 - this.heat) / trend,
      agreement: this.agreement(trend),
    };
  }
  assess() {
    if (this.worm || this.pending) return;
    const travel = this.driveForecast;
    const p = this.mining ? this.predict() : travel;
    if (p && (travel?.earliest ?? p.seconds) <= this.lead) {
      this.rollingWarning = !!travel;
      this.predictedAt = this.age + p.seconds;
      this.pending = this.age + (travel?.latest ?? p.seconds) + 1.1;
      this.lastConfidence = p.agreement;
      this.capture("Warning");
      this.call(
        travel
          ? "Tremors rising. Brake to cool the sand."
          : "Tremors rising, Commander.",
      );
    }
  }
  sensor(trust: boolean) {
    if (this.panel !== "sensor") return;
    const plausible = Math.abs(this.reported - this.expected) <= 4;
    const correct = trust === plausible;
    const before = this.time;
    this.incidents.push({
      t: 300 - this.time,
      event: "Tremor sensor",
      detail:
        "Reference " +
        this.expected +
        "% · reported " +
        this.reported +
        "% · " +
        (trust ? "accepted" : "rejected"),
      resolved: correct,
    });
    if (correct) this.caught++;
    else this.time = Math.max(0, this.time - 12);
    this.log(
      "Sensor",
      correct
        ? "Reading classified correctly"
        : "Bad reading decision · 12 s lost",
    );
    this.say(correct ? "Sensor check passed" : "Sensor check failed · −12 s");
    this.capture(
      this.message,
      correct ? "" : "Compare the reading with the reference range.",
      correct
        ? undefined
        : {
            action: plausible
              ? "Accept the in-range reading"
              : "Reject the out-of-range reading",
            amount: before - this.time,
            unit: "s",
          },
    );
    this.call(this.message);
    this.open("play");
    if (!this.time) this.lose("The storm reached the gate.");
  }
  exposure(p: Point) {
    if (p.z < 70) return 0;
    const wave = Math.max(0, 1 - Math.hypot(p.x - 1, p.z - 148) / 43);
    const ridge = Math.max(0, 1 - Math.hypot(p.x + 123, p.z - 218) / 49);
    const worm = this.worm ? Math.max(0, 1 - dist(p, this.worm) / 89) : 0;
    return Math.min(
      1,
      Math.max(
        0.85 * wave,
        0.74 * ridge,
        worm,
        ...this.fields.map(
          (v) => Math.max(0, 1 - dist(v, p) / 54) * v.risk * 0.45,
        ),
      ) * this.heatFactor,
    );
  }
  private occupancy = new Map<number, boolean>();
  pathFor(dest: Point, safe = false, from: Point = this) {
    return route(
      from,
      dest,
      safe ? (this.worm ?? undefined) : undefined,
      this.barriers,
      safe ? (p) => this.exposure(p) : undefined,
      this.occupancy,
    );
  }
  // A* uses 8 m nodes. Reuse only the geometry for each cell, then price
  // the exact first segment, time, remaining capacity and water on every read.
  private geometry = new Map<string, Point[]>();
  private optionPath(i: number, safe: boolean, from: Point) {
    const cell = (n: number) => Math.round(n / 8);
    const threat =
      safe && this.worm ? [cell(this.worm.x), cell(this.worm.z)].join(",") : "";
    const key = [i, safe, cell(from.x), cell(from.z), threat].join(":");
    let path = this.geometry.get(key);
    if (!path) {
      path = this.pathFor(i < 0 ? dock : this.fields[i], safe, from);
      if (this.geometry.size > 500) this.geometry.clear();
      this.geometry.set(key, path);
    }
    return path;
  }
  option(i: number, safe = false, from: Point = this, cargo = this.cargo) {
    const destination = i < 0 ? dock : this.fields[i];
    const path = this.optionPath(i, safe, from),
      back = i < 0 ? [] : this.optionPath(-1, safe, destination);
    const metres = length(from, path),
      trip = metres + length(destination, back);
    const load = i < 0 ? cargo : Math.min(this.cap - cargo, this.stocks[i]);
    const digs = i < 0 ? 0 : Math.ceil(load / this.fields[i].yield);
    const cost = Math.ceil(
      trip / this.interval +
        2 * digs +
        (i >= 0 ? 3 * this.config.pulseCost : 0),
    );
    const seconds = Math.ceil(trip / this.speedLimit + digs * this.digTime + 5);
    const exposure = path.reduce((n, p) => n + this.exposure(p), 0);
    const reachable = !!path.length && (i < 0 || (!!back.length && load > 0));
    const valid = reachable && cost <= this.water && seconds <= this.time;
    const efficiency =
      reachable && i >= 0
        ? load / (cost + exposure * 0.43 + this.fields[i].risk * 5)
        : -1;
    return {
      i,
      safe,
      path,
      metres,
      trip,
      load,
      digs,
      cost,
      seconds,
      exposure,
      valid,
      efficiency,
      score: valid ? efficiency : -1,
    };
  }
  private options(from: Point = this, cargo = this.cargo) {
    return this.fields.flatMap((_, i) => [
      this.option(i, false, from, cargo),
      this.option(i, true, from, cargo),
    ]);
  }
  advice() {
    return this.options()
      .filter((o) => o.valid)
      .sort((a, b) => b.score - a.score)[0];
  }
  waterOutlook() {
    // When the hold is full, get home first and price the next departure.
    // If only the clock rules a trip out, still describe water capacity.
    const full = this.cargo >= this.cap;
    const reserve = full ? this.option(-1, this.policy === "safe").cost : 0;
    const available = Math.max(0, this.water - reserve);
    const options = (full ? this.options(dock, 0) : this.options())
      .filter((o) => o.efficiency > 0)
      .sort((a, b) => b.efficiency - a.efficiency);
    const plan =
      options.find((o) => o.valid && o.cost <= available) ??
      options.find((o) => o.cost <= available) ??
      options[0];
    const cost = plan?.cost ?? 0;
    return {
      trips: affordableTrips(available, cost),
      field: plan?.i ?? -1,
      cost,
      reserve,
    };
  }
  get homeBudget() {
    const path = this.pathFor(dock, this.policy === "safe"),
      d = length(this, path);
    const secs = Math.ceil(d / this.speedLimit + 4),
      reserve =
        Math.ceil(d / this.interval) +
        (this.worm ? this.worm.hp * this.config.pulseCost : 0);
    const actions = Math.floor(
      Math.min((this.time - secs) / this.digTime, (this.water - reserve) / 2),
    );
    return { actions, secs, reserve, path };
  }
  get field() {
    return this.fields.findIndex(
      (v, i) => dist(v, this) < 17 && this.stocks[i] > 0,
    );
  }
  get near() {
    return dist(this, dock) < 12;
  }
  get destination() {
    return !this.riding
      ? { ...this.car, name: "Harvester" }
      : this.selected === -1
        ? dock
        : this.fields[this.selected];
  }
  get eta() {
    if (!this.worm) return Infinity;
    return Math.max(0, (dist(this, this.worm) - 8) / this.pursuit);
  }
  get forecast() {
    return this.worm || this.cargo === this.cap
      ? Infinity
      : (this.predict()?.seconds ?? Infinity);
  }
  get pursuit() {
    return 8.4 + this.heat * 0.028;
  }
  get action() {
    if (!this.riding) return dist(this, this.car) < 7 ? "Board harvester" : "";
    if (this.cargo && this.near) return "Unload spice";
    if (this.mining) return "Stop drill";
    if (this.field >= 0 && this.cargo < this.cap) return "Mine spice";
    return "Exit vehicle";
  }
  log(kind: string, msg: string) {
    append(this.records, Math.floor((300 - this.time) * 1000), kind, msg, {
      mission: regions[this.profile.area][0],
      seed: 1,
      water: Math.ceil(this.water),
      cargo: this.cargo,
      delivered: this.bank,
      fleet: this.fleet,
      gear: this.config.name,
    });
  }
  say(s: string, t = 3) {
    this.message = s;
    this.until = this.age + t;
  }
  stopHeart = () => {};
  open(panel: Panel) {
    if (panel !== "play") this.stopHeart();
    this.keys.clear();
    this.panel = panel;
  }
  choose(i: number) {
    this.selected = i;
    this.auto = false;
    this.path = [];
    this.replan = 0;
  }
  plan() {
    this.path = this.pathFor(
      this.destination,
      this.policy === "safe" && this.riding,
    );
    this.replan = 1.5;
  }
  pilot() {
    if (this.auto) {
      this.auto = false;
      this.speed = 0;
      return;
    }
    this.mining = false;
    this.plan();
    this.auto = !!this.path.length;
    if (!this.auto) this.say("Route blocked. Steer clear of the rocks first.");
  }
  home() {
    this.choose(-1);
    this.pilot();
  }
  use() {
    if (!this.riding) {
      if (dist(this, this.car) >= 7) {
        this.say("Get closer to the harvester or press G to walk there.");
        return;
      }
      Object.assign(this, {
        x: this.car.x,
        z: this.car.z,
        yaw: this.car.yaw,
        riding: true,
        started: true,
        auto: false,
        speed: 0,
      });
      this.log("Board", this.callsign + " online");
      this.call(this.callsign + " online. Watch the storm clock.");
      this.capture("Boarded " + this.callsign);
      this.cue("board");
      if (!this.cargo && !this.leg) this.choose(this.best());
      return;
    }
    if (this.near && this.cargo) {
      this.unload();
      return;
    }
    if (this.mining) {
      this.mining = false;
      this.drill = 0;
      return;
    }
    if (this.field >= 0 && this.cargo < this.cap) {
      if (
        this.leg &&
        (this.leg.field !== this.field || this.leg.cargo <= this.cargo)
      )
        this.cancelOrders();
      this.auto = false;
      this.mining = true;
      this.call("Drill engaged. Watch vibration.");
      this.capture("Mining " + this.fields[this.field].name);
      this.drill = 0;
      this.speed = 0;
      this.cue("drill");
      return;
    }
    if (Math.abs(this.speed) > 2 || this.worm) {
      this.say("Stop in a safe place to dismount.");
      return;
    }
    const side = [1, -1].find(
      (s) =>
        !blocked(
          this.x + s * 3.4 * Math.cos(this.yaw),
          this.z - s * 3.4 * Math.sin(this.yaw),
          0.5,
          this.barriers,
        ),
    );
    if (!side) {
      this.say("Move away from the wall.");
      return;
    }
    this.car = { ...dock, x: this.x, z: this.z, yaw: this.yaw };
    this.riding = false;
    this.speed = 0;
    this.auto = false;
    this.x += side * 3.4 * Math.cos(this.yaw);
    this.z -= side * 3.4 * Math.sin(this.yaw);
  }
  best() {
    return this.advice()?.i ?? -1;
  }
  attack() {
    if (!this.riding || this.cool > 0) return;
    if (!this.worm || dist(this, this.worm) > 105) {
      this.say("No lock · wait for worm sign within 105 m");
      return;
    }
    this.water = Math.max(0, this.water - this.config.pulseCost);
    this.pulses++;
    this.cool = 1.3;
    this.shock = 0.58;
    this.worm.hp--;
    this.cue("pulse");
    this.actionStep();
    this.log("Pulse", "Sonic strike · −" + this.config.pulseCost + " water");
    if (!this.worm.hp) {
      this.stopHeart();
      this.repelled++;
      this.capture("Worm repelled");
      this.call("Contact lost. Sand is clear.");
      this.safe = 16;
      this.heat = 0;
      this.worm = null;
      this.say("Worm repelled · 16 s clear");
      this.log("Defense", "Worm repelled");
      this.cue("clear");
    }
  }
  lure() {
    if (!this.riding || !this.thumpers || this.z < 75) return;
    this.decoy = { x: this.x, z: this.z, ttl: 12 };
    this.thumpers--;
    this.actionStep();
    this.call("Thumper deployed. Drive away now.");
    this.cue("board");
    this.say("Thumper active · leave the strike zone");
    this.log("Decoy", "Thumper deployed");
  }
  unload() {
    this.auto = false;
    this.speed = 0;
    this.mining = false;
    if (inspect(this.records).broken) {
      this.lose("Delivery blocked by an invalid ledger.");
      return;
    }
    this.log("Weighbridge", this.cargo + " spice measured");
    if (!this.detected || this.profile.area === 4) {
      this.review = this.records.map((e) => ({
        ...e,
        meta: e.meta && { ...e.meta },
      }));
      const choices = this.review
        .slice(-8)
        .filter((e) =>
          ["Move", "Water", "Weighbridge", "Extract", "Pulse"].includes(e.kind),
        );
      const target = choices[Math.floor(this.random() * choices.length)];
      if (target.kind === "Move") target.meta!.water += 4;
      else if (target.kind === "Water")
        target.message = target.meta!.water + 2 + " remaining";
      else if (target.kind === "Weighbridge")
        target.message = this.cargo + 60 + " spice measured";
      else target.meta!.delivered += 1000;
      this.alert = "";
      this.hint = false;
      this.verified = false;
      this.open("audit");
      this.cue("alarm");
      this.call("Manifest mismatch. Inspect the chain.");
    } else if (inspect(this.records).broken)
      this.lose("Unverified records. Delivery frozen.");
    else this.accept();
  }
  verify() {
    if (this.panel !== "audit" || this.verified) return;
    this.alert = "";
    this.verified = true;
    if (this.profile.crew !== 4) this.time = Math.max(0, this.time - 5);
    if (!this.time) this.lose("The storm reached the gate.");
  }
  audit(index: number) {
    if (this.panel !== "audit") return;
    if (this.ledger.broken !== index) {
      const before = this.time;
      this.time = Math.max(0, this.time - 10);
      this.incidents.push({
        t: 300 - this.time,
        event: "Manifest #" + index,
        detail: "Intact record rejected · penalty applied",
        resolved: false,
      });
      this.alert = "Intact record. Lost 10 s. Inspect both hashes.";
      this.capture(
        "Incorrect rejection",
        "Check the stored hash against the recomputed one.",
        {
          action: "Reject only mismatched hashes",
          amount: before - this.time,
          unit: "s",
        },
      );
      if (!this.time) this.lose("The storm reached the gate.");
      return;
    }
    this.caught++;
    const row = this.ledger.rows.find((r) => r.e.id === index)!;
    this.incidents.push({
      t: 300 - this.time,
      event: "Manifest #" + index,
      detail: row.e.kind + " · " + row.reason + " · quarantined",
      resolved: true,
    });
    this.forgeries++;
    this.detected = true;
    this.capture("Forgery rejected · #" + index);
    this.log("Security", "Rejected forged record #" + index);
    this.open("play");
    this.accept();
  }
  accept() {
    if (this.orders && this.leg) {
      const o = this.orders,
        l = this.leg;
      this.receipts.push({
        field: l.field < 0 ? "Depot" : this.fields[l.field].name,
        planned: l.cargo,
        actual: this.cargo,
        budget: l.water,
        used: o.startWater - this.water,
        seconds: l.seconds,
        elapsed: o.startTime - this.time,
      });
      o.legs.shift();
      o.startTime = this.time;
      o.startWater = this.water;
      if (
        !o.legs.length ||
        this.cargo !== l.cargo ||
        o.legs.reduce((n, a) => n + a.water, o.reserve) > this.water ||
        o.legs.reduce((n, a) => n + a.seconds, 0) > this.time
      )
        this.orders = null;
    }
    this.bank += this.cargo;
    this.say(
      "Delivered " + this.cargo + " spice · " + this.bank + " / 200 delivered",
      4,
    );
    this.capture("Delivered " + this.cargo + " spice");
    this.call("Depot confirms " + this.bank + " spice delivered.");
    this.cargo = 0;
    this.log("Delivery", this.bank + " spice delivered in total");
    this.heat = 0;
    this.cue("clear");
    if (this.bank >= 200) {
      this.capture("Rescue complete");
      this.open("won");
      return;
    }
    if (this.leg) this.stageLeg();
    else this.choose(this.best());
    this.yaw = 0;
  }
  lose(s: string) {
    this.capture(
      s,
      this.water <= 0
        ? "Budget water for the full return leg."
        : "Use the return deadline on the HUD.",
    );
    this.lost = s;
    this.open("lost");
    this.cue("alarm");
  }
  tick(dt: number) {
    if (this.panel !== "play") return;
    this.age += dt;
    this.scanTime = Math.max(0, this.scanTime - dt);
    if (this.started && this.age - this.lastFrame > 0.8) this.capture();
    if (this.pending && this.age > this.pending) {
      this.pending = 0;
      this.miss++;
      this.capture("Warning expired");
    }
    if (
      this.started &&
      this.riding &&
      this.z > 140 &&
      !this.sensorSeen &&
      !this.worm
    ) {
      this.sensorSeen = true;
      this.expected = Math.round(this.heat);
      this.reported =
        this.random() < 0.22
          ? this.expected
          : Math.min(100, this.expected + 35);
      this.open("sensor");
      this.call("Sensor conflict. Cross-check the reference.");
      return;
    }
    this.assess();

    if (this.started) {
      this.time = Math.max(0, this.time - dt);
      if (!this.time) return this.lose("The storm reached the gate.");
      if (this.water <= 0) return this.lose("Water reserves exhausted.");
    }
    for (const k of ["cool", "safe", "shock", "flash", "ping"] as const)
      this[k] = Math.max(0, this[k] - dt);
    if (this.decoy && (this.decoy.ttl -= dt) <= 0) this.decoy = null;
    let turn = Number(this.keys.has("d")) - Number(this.keys.has("a")),
      drive = Number(this.keys.has("w")) - Number(this.keys.has("s"));
    const max = this.riding ? this.speedLimit : 7.8;
    if (drive || turn || this.keys.has(" ")) {
      this.auto = false;
      this.mining = false;
    }
    if (this.auto) {
      this.replan -= dt;
      if (this.replan <= 0) this.plan();
      const remain = dist(this, this.destination);
      if (!this.path.length || remain < (this.riding ? 6 : 4.6)) {
        this.speed = 0;
        this.auto = false;
        if (this.riding && this.near && this.cargo) {
          this.unload();
          return;
        }
      } else {
        while (this.path.length > 1 && dist(this, this.path[0]) < 3.4)
          this.path.shift();
        const err = angle(bearing(this, this.path[0]) - this.yaw);
        turn = clamp(err * 4, -1, 1);
        drive = Math.abs(err) > 0.68 ? 0 : Math.min(1, remain / 14);
        if (!drive) this.speed *= Math.exp(-dt * 10);
      }
    }
    this.yaw = angle(this.yaw + turn * dt * (this.riding ? 1.9 : 2.45));
    const speed = this.keys.has(" ") ? 0 : drive * max * (drive < 0 ? 0.57 : 1);
    this.speed +=
      (speed - this.speed) *
      (1 - Math.exp(-dt * (this.keys.has(" ") ? 16 : this.riding ? 4 : 11)));
    const d = this.speed * dt,
      x = this.x + Math.sin(this.yaw) * d,
      z = this.z + Math.cos(this.yaw) * d;
    if (
      !blocked(x, z, this.riding ? 2 : 0.45, this.barriers) &&
      (this.riding ||
        dist({ x, z }, this.car) > 3.1 ||
        dist({ x, z }, this.car) > dist(this, this.car))
    ) {
      this.x = x;
      this.z = z;
      this.walk += d;
      if (this.riding) {
        this.water = Math.max(0, this.water - Math.abs(d) / this.interval);
        this.distanceDriven += Math.abs(d);
        this.odometer += Math.abs(d);
        if (this.odometer >= this.interval) {
          this.odometer -= this.interval;
          this.actionStep();
          this.log("Move", Math.round(this.interval) + " m · −1 water");
          if (this.ticks % 3 === 0)
            this.log("Water", Math.ceil(this.water) + " remaining");
        }
      }
    } else if (Math.abs(this.speed) > 0.15) {
      this.speed = 0;
      this.auto = false;
      this.say("Path blocked · turn or reverse", 1.4);
    }
    if (this.riding && this.near && this.cargo) {
      this.unload();
      return;
    }
    const f = this.field;
    if (this.mining && f >= 0) {
      // Check once per cycle, while stationary. A detour can exhaust a
      // previously viable budget. The driver may cancel the plan to override.
      if (this.orders && this.drill < dt) {
        const home = this.homeBudget;
        if (
          this.water < home.reserve + this.orders.reserve + 2 ||
          this.time < home.secs + this.digTime
        ) {
          this.mining = false;
          this.drill = 0;
          this.choose(-1);
          this.call("Reserve limit. Drill stopped. Press R to return.");
          return;
        }
      }
      this.drill += dt;
      if (this.drill >= this.digTime) {
        this.drill -= this.digTime;
        const n = Math.min(
          this.fields[f].yield,
          this.cap - this.cargo,
          this.stocks[f],
        );
        this.cargo += n;
        this.stocks[f] -= n;
        this.water = Math.max(0, this.water - 2);
        this.digs++;
        this.actionStep();
        this.log("Extract", "+" + n + " spice · −2 water");
        this.cue("drill");
        if (
          this.cargo === this.cap ||
          !this.stocks[f] ||
          (this.leg?.field === f && this.cargo >= this.leg.cargo)
        ) {
          this.mining = false;
          this.choose(-1);
          if (!this.worm)
            this.call("Load secured. " + this.cargo + " spice on board.");
        }
      }
    }
    if (this.z < 68) {
      this.heat = 0;
      this.worm = null;
      this.strike = 0;
      return;
    }
    this.heat = clamp(
      this.heat +
        dt *
          (this.safe
            ? -20
            : this.mining
              ? drilling(this.fields[f].risk * this.heatFactor, this.quiet)
              : this.riding && Math.abs(this.speed) > 1
                ? rolling(this.exposure(this), this.heatFactor)
                : -3),
      0,
      100,
    );
    if (
      this.keys.has("f") &&
      this.worm &&
      this.cool <= 0 &&
      this.riding &&
      dist(this, this.worm) <= 105
    )
      this.attack();
    if (!this.worm && this.heat >= this.threshold) {
      this.worm = {
        ...rupturePoint(this, this.barriers),
        hp: 3,
        age: 0,
        heading: 0,
      };
      this.cue("alarm");
      this.breaches++;
      this.wormConfidence = this.pending ? this.lastConfidence : undefined;
      if (this.pending) {
        this.timingErrors.push(Math.abs(this.age - this.predictedAt));
        this.hit++;
        this.pending = 0;
      }
      this.threshold = 61 + this.random() * 8;
      this.capture(
        "Worm sign",
        this.thumpers > 0
          ? "A thumper and a 14 m retreat could save up to three water."
          : "Hold F for three pulses before contact.",
      );
      this.call("Worm sign. Hold fire control or divert it.");
      this.log("Seismic", "Surface rupture predicted");
      this.strike = 0;
    }
    const w = this.worm;
    if (!w) return;
    w.age += dt;
    const target = this.decoy ?? this;
    w.heading = bearing(w, target);
    const advance = Math.min(dist(w, target), dt * this.pursuit);
    w.x += Math.sin(w.heading) * advance;
    w.z += Math.cos(w.heading) * advance;
    if (this.decoy && dist(this.decoy, w) < 6 && dist(this, w) > 14) {
      this.decoy = null;
      this.worm = null;
      this.safe = 14;
      this.heat = 0;
      this.diverted++;
      this.capture("Worm diverted");
      this.say("Worm diverted");
      this.log("Defense", "Diversion successful");
      this.call("The worm took the bait.");
      return;
    }
    this.strike = dist(w, this) < 9 ? this.strike + dt : 0;
    if (this.strike >= 1.4) {
      this.auto = false;
      this.strike = 0;
      this.drill = 0;
      const lost = this.callsign;
      this.capture(
        lost + " lost",
        "Fire three pulses or leave a thumper and retreat before contact.",
        {
          action: "Retreat before contact to protect cargo",
          amount: this.cargo,
          unit: "spice",
        },
      );
      this.orders = null;
      this.fleet--;
      this.flash = 1;
      this.worm = null;
      this.heat = 0;
      this.cargo = 0;
      this.mining = false;
      this.decoy = null;
      this.speed = 0;
      this.x = dock.x;
      this.z = dock.z;
      this.yaw = 0;
      this.riding = true;
      this.safe = 8;
      this.choose(this.best());
      this.cue("alarm");
      this.log("Loss", lost + " and cargo lost");
      this.say(lost + " lost · " + this.callsign + " ready", 5);
      this.call(lost + " lost.");
      if (!this.fleet) this.lose("All three harvesters were lost.");
      else if (this.bank + this.stocks.reduce((a, b) => a + b, 0) < 200)
        this.lose("Insufficient spice remains in the basin.");
    }
  }
}
