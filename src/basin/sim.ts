import { append, check, type Entry } from "../ledger";
export type Point = { x: number; z: number };
export const dock = { x: 0, z: 32, name: "Castle depot" };
export const veins = [
  { x: 0, z: 168, name: "Ember Flats", yield: 20, risk: 1 },
  { x: -136, z: 224, name: "Silt Valley", yield: 25, risk: 0.68 },
  { x: 144, z: 288, name: "Crown Ridge", yield: 40, risk: 1.45 },
];
export const rocks = [
  [-44, 115, 18],
  [53, 140, 24],
  [-78, 170, 16],
  [91, 200, 26],
  [-24, 236, 31],
  [-162, 133, 26],
  [177, 112, 32],
  [30, 304, 24],
  [-134, 317, 35],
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
export function blocked(x: number, z: number, pad = 0) {
  if (z < -60 || z > 370 || Math.abs(x) > 235) return true;
  if (z < 68 && z >= -6 && Math.abs(x) > (z < 12 || z > 51 ? 12 : 21) - pad)
    return true;
  return rocks.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + pad);
}
// A* on an eight metre lattice. Extra cost represents predicted exposure to the moving worm.
export function route(start: Point, end: Point, threat?: Point) {
  const cell = (p: Point) => ({
    x: Math.round(p.x / 8) * 8,
    z: Math.round(p.z / 8) * 8,
  });
  const id = (p: Point) => p.z * 1024 + p.x;
  const first = cell(start),
    goal = cell(end);
  let q = [first];
  const cost = new Map([[id(first), 0]]),
    parent = new Map<number, Point>();
  const score = (p: Point) => cost.get(id(p))! + dist(p, goal);
  for (let k = 0; k < 5000 && q.length; k++) {
    let i = 0;
    for (let j = 1; j < q.length; j++) if (score(q[j]) < score(q[i])) i = j;
    const p = q.splice(i, 1)[0];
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
        if (blocked(b.x, b.z, 5) || blocked(p.x + dx / 2, p.z + dz / 2, 4))
          continue;
        const g =
          cost.get(id(p))! +
          Math.hypot(dx, dz) *
            (1 + (threat ? Math.max(0, 1 - dist(b, threat) / 65) * 10 : 0));
        if (g >= (cost.get(id(b)) ?? Infinity)) continue;
        if (!cost.has(id(b))) q.push(b);
        cost.set(id(b), g);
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
  "play" | "map" | "pause" | "audit" | "won" | "lost" | "log" | "help";
export type Worm = Point & { hp: number; heading: number; age: number };
export class Run3D {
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
  constructor() {
    this.log("Dispatch", "Windward Gate · 3 harvesters ready");
  }
  get field() {
    return veins.findIndex((v, i) => dist(v, this) < 17 && this.stocks[i] > 0);
  }
  get near() {
    return dist(this, dock) < 12;
  }
  get destination() {
    return !this.riding
      ? { ...this.car, name: "Harvester" }
      : this.selected === -1
        ? dock
        : veins[this.selected];
  }
  get eta() {
    if (!this.worm) return Infinity;
    return Math.max(0, (dist(this, this.worm) - 8) / this.pursuit);
  }
  get forecast() {
    if (this.field < 0 || this.worm || this.cargo === 100) return Infinity;
    return (
      this.safe + Math.max(0, 65 - this.heat) / (24 * veins[this.field].risk)
    );
  }
  get pursuit() {
    return 8.4 + this.heat * 0.028;
  }
  get action() {
    if (!this.riding) return dist(this, this.car) < 7 ? "Board harvester" : "";
    if (this.cargo && this.near) return "Unload spice";
    if (this.mining) return "Stop drill";
    if (this.field >= 0 && this.cargo < 100) return "Mine spice";
    return "Exit vehicle";
  }
  log(kind: string, msg: string) {
    append(this.records, Math.floor((300 - this.time) * 1000), kind, msg, {
      mission: "Windward",
      seed: 1,
      water: Math.ceil(this.water),
      cargo: this.cargo,
      delivered: this.bank,
      fleet: this.fleet,
      gear: "Sonic lance",
    });
  }
  say(s: string, t = 3) {
    this.message = s;
    this.until = this.age + t;
  }
  open(panel: Panel) {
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
    this.path = route(this, this.destination, this.worm ?? undefined);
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
      this.log("Board", "Pilot aboard");
      this.cue("board");
      if (this.selected < 0 && !this.cargo) this.choose(this.best());
      return;
    }
    if (this.near && this.cargo) {
      this.unload();
      return;
    }
    if (this.mining) {
      this.mining = false;
      return;
    }
    if (this.field >= 0 && this.cargo < 100) {
      this.auto = false;
      this.mining = true;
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
    let k = 0,
      top = -1;
    veins.forEach((v, i) => {
      const n = Math.min(100, this.stocks[i]),
        d =
          length(this, route(this, v, this.worm ?? undefined)) +
          length(v, route(v, dock));
      const score = n / (d / 15 + Math.ceil(n / v.yield) * 2 + v.risk * 5);
      if (score > top) {
        top = score;
        k = i;
      }
    });
    return k;
  }
  attack() {
    if (!this.riding || this.cool > 0) return;
    if (!this.worm || dist(this, this.worm) > 105) {
      this.say("No lock · wait for worm sign within 105 m");
      return;
    }
    this.water = Math.max(0, this.water - 1);
    this.cool = 1.3;
    this.shock = 0.58;
    this.worm.hp--;
    this.cue("pulse");
    this.log("Pulse", "Sonic strike · −1 water");
    if (!this.worm.hp) {
      this.repelled++;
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
    this.cue("board");
    this.say("Thumper active · leave the strike zone");
    this.log("Decoy", "Thumper deployed");
  }
  unload() {
    this.auto = false;
    this.speed = 0;
    this.mining = false;
    this.log("Weighbridge", this.cargo + " spice measured");
    if (!this.detected) {
      this.review = this.records.map((e) => ({ ...e }));
      this.review.at(-1)!.message = this.cargo + 60 + " spice measured";
      // Untrusted scale display is never used as the authoritative cargo count.
      if (check(this.review).broken) {
        this.open("audit");
        this.cue("alarm");
      } else this.accept();
    } else this.accept();
  }
  audit(index: number) {
    if (this.panel !== "audit") return;
    if (check(this.review).broken !== index) {
      this.say("That entry is intact. Match the scale to your cargo.", 4);
      return;
    }
    this.detected = true;
    this.log("Security", "Forged weight rejected · original reading restored");
    this.open("play");
    this.accept();
  }
  accept() {
    this.bank += this.cargo;
    this.say(
      "Delivered " + this.cargo + " spice · " + this.bank + " / 200 banked",
      4,
    );
    this.cargo = 0;
    this.log("Delivery", this.bank + " spice banked in total");
    this.heat = 0;
    this.cue("clear");
    if (this.bank >= 200) {
      this.open("won");
      return;
    }
    this.choose(this.best());
    this.yaw = 0;
  }
  lose(s: string) {
    this.lost = s;
    this.open("lost");
    this.cue("alarm");
  }
  tick(dt: number) {
    if (this.panel !== "play") return;
    this.age += dt;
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
    const max = this.riding ? 23 : 7.8;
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
      !blocked(x, z, this.riding ? 2 : 0.45) &&
      (this.riding ||
        dist({ x, z }, this.car) > 3.1 ||
        dist({ x, z }, this.car) > dist(this, this.car))
    ) {
      this.x = x;
      this.z = z;
      this.walk += d;
      if (this.riding) {
        this.water = Math.max(0, this.water - Math.abs(d) / 15);
        this.odometer += Math.abs(d);
        if (this.odometer >= 15) {
          this.odometer -= 15;
          this.log("Move", "15 m · −1 water");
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
      this.drill += dt;
      if (this.drill >= 1.65) {
        this.drill -= 1.65;
        const n = Math.min(veins[f].yield, 100 - this.cargo, this.stocks[f]);
        this.cargo += n;
        this.stocks[f] -= n;
        this.water = Math.max(0, this.water - 2);
        this.log("Extract", "+" + n + " spice · −2 water");
        this.cue("drill");
        if (this.cargo === 100 || !this.stocks[f]) {
          this.mining = false;
          this.choose(-1);
          this.say("Load secured · R to return to the castle", 3);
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
              ? 24 * veins[f].risk
              : this.riding && Math.abs(this.speed) > 1
                ? 2.4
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
    if (!this.worm && this.heat >= 65) {
      this.worm = {
        x: this.x + (this.x > 0 ? -48 : 48),
        z: this.z + 69,
        hp: 3,
        age: 0,
        heading: 0,
      };
      this.cue("alarm");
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
      this.say("Worm diverted");
      this.log("Defense", "Diversion successful");
      return;
    }
    this.strike = dist(w, this) < 9 ? this.strike + dt : 0;
    if (this.strike >= 1.4) {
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
      this.log("Loss", "Harvester and cargo lost");
      this.say("Harvester lost · reserve vehicle deployed", 5);
      if (!this.fleet) this.lose("All three harvesters were lost.");
      else if (this.bank + this.stocks.reduce((a, b) => a + b, 0) < 200)
        this.lose("Insufficient spice remains in the basin.");
    }
  }
}
