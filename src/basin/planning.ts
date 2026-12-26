import { dock, dist, type Point, type Run3D } from "./sim";

// One low-vibration drive setting for the drill. These are gameplay constants,
// shared with the live integrator. They do not modify vehicle travelling speed.
export function cycle(base: number, quiet: boolean) {
  return quiet ? Math.round(base * 1.6 * 1000) / 1000 : base;
}
export function drilling(rate: number, quiet: boolean) {
  return 10 * rate * (quiet ? 0.07 : 1);
}
export function rolling(exposure: number, noise: number) {
  return (0.78 + 0.82 * exposure) * noise;
}
export type Priority = "time" | "water" | "danger";
export type Sample = { t: number; heat: number };
export type Sortie = {
  field: number;
  safe: boolean;
  quiet: boolean;
  cargo: number;
  digs: number;
  seconds: number;
  water: number;
  distance: number;
  danger: number;
  arrival: number;
  departure: number;
  defense: number;
  signs: number[];
  trace: Sample[];
};
export type Schedule = {
  legs: Sortie[];
  time: number;
  water: number;
  danger: number;
  total: number;
};
export type Orders = {
  legs: Sortie[];
  reserve: number;
  priority: Priority;
  startWater: number;
  startTime: number;
};
export const goals = {
  time: "Beat the storm",
  water: "Save water",
  danger: "Avoid worms",
} as const;

// Simulate one trip without advancing the expedition or consulting its hidden
// random threshold. Estimate each pulse volley at the nominal warning level.
// Model water conservatively, rounding up once per round trip.
function estimate(
  s: Run3D,
  from: Point,
  field: number,
  safe: boolean,
  quiet: boolean,
  cargo: number,
  load: number,
  first: boolean,
): Sortie | null {
  const target = field < 0 ? dock : s.fields[field];
  const path = s.option(field, safe, from, cargo).path;
  const back = field < 0 ? [] : s.option(-1, safe, target).path;
  if (!path.length || (field >= 0 && !back.length)) return null;
  let heat = first ? s.heat : 0,
    clear = first ? s.safe : 0,
    t = 0,
    distance = 0,
    danger = 0;
  const trace: Sample[] = [{ t, heat }],
    signs: number[] = [];
  const pulseSpacing = 1.3;
  let pulses = 0;
  function volley(hp: number) {
    signs.push(t);
    pulses += hp;
    // Charge the existing pulse cooldown and assume the driver stops to fire.
    t +=
      (hp - 1) * pulseSpacing +
      (first && signs.length === 1 ? Math.max(0, s.cool - t) : 0);
    heat = 0;
    clear = 16;
    trace.push({ t, heat });
  }
  if (first && s.worm) volley(s.worm.hp);
  function advance(seconds: number, rate: number) {
    const protectedTime = Math.min(seconds, clear);
    if (protectedTime) {
      heat = Math.max(0, heat - 20 * protectedTime);
      clear -= protectedTime;
      t += protectedTime;
      seconds -= protectedTime;
      trace.push({ t, heat });
    }
    if (seconds <= 0) return;
    const until = Math.max(0, (65 - heat) / rate);
    if (until <= seconds) {
      t += until;
      heat = 65;
      trace.push({ t, heat });
      volley(3);
      advance(seconds - until, rate);
    } else {
      t += seconds;
      heat += rate * seconds;
      trace.push({ t, heat });
    }
  }
  function travel(start: Point, points: Point[]) {
    let p = start;
    for (const q of points) {
      const d = dist(p, q),
        sec = d / s.speedLimit;
      const midpoint = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 };
      const exposure = s.exposure(midpoint);
      danger += exposure * sec;
      distance += d;
      if (midpoint.z < 68) {
        heat = 0;
        clear = Math.max(0, clear - sec);
        t += sec;
        trace.push({ t, heat });
      } else advance(sec, rolling(exposure, s.heatFactor));
      p = q;
    }
  }
  travel(from, path);
  const arrival = t;
  const digs = field < 0 ? 0 : Math.ceil(load / s.fields[field].yield);
  for (let j = 0; j < digs; j++) {
    advance(
      cycle(s.config.drillSeconds, quiet),
      drilling(s.fields[field].risk * s.heatFactor, quiet),
    );
  }
  const departure = t;
  travel(target, back);
  const water = Math.ceil(
    distance / s.interval + 2 * digs + pulses * s.config.pulseCost,
  );
  // Same steering allowance as Run3D.option, plus optional chain verification.
  const check =
    ((!s.detected && first) || s.profile.area === 4) && s.profile.crew !== 4
      ? 5
      : 0;
  const seconds = Math.ceil(t + 5 + check);
  trace.push({ t: seconds, heat: 0 });
  return {
    field,
    safe,
    quiet,
    cargo: cargo + load,
    digs,
    seconds,
    water,
    distance: Math.round(distance),
    danger,
    arrival,
    departure,
    signs,
    defense: pulses * s.config.pulseCost,
    trace,
  };
}

// Enumerate stock-constrained depot trips. Each field is filled to capacity
// or the remaining objective, rounded to whole digs. Keep a direct return
// available with any partial cargo. Cached legs make repeated visits cheap.
export function itineraries(s: Run3D) {
  const out: Schedule[] = [];
  const cache = new Map<string, Sortie | null>();
  function visit(
    legs: Sortie[],
    stock: number[],
    total: number,
    time: number,
    water: number,
    danger: number,
  ) {
    if (total >= 200) {
      out.push({ legs, time, water, danger, total });
      return;
    }
    if (legs.length >= 4) return;
    const first = !legs.length,
      cargo = first ? s.cargo : 0;
    for (let field = cargo ? -1 : 0; field < stock.length; field++) {
      const need = 200 - total - cargo;
      const amount =
        field < 0
          ? 0
          : Math.min(
              stock[field],
              s.cap - cargo,
              Math.ceil(need / s.fields[field].yield) * s.fields[field].yield,
            );
      if (field >= 0 && amount <= 0) continue;
      for (const safe of [false, true])
        for (const quiet of field < 0 ? [false] : [false, true]) {
          const key = [first, field, amount, safe, quiet].join();
          if (!cache.has(key))
            cache.set(
              key,
              estimate(
                s,
                first ? s : dock,
                field,
                safe,
                quiet,
                cargo,
                amount,
                first,
              ),
            );
          const leg = cache.get(key);
          if (!leg) continue;
          const next = stock.slice();
          if (field >= 0) next[field] -= amount;
          visit(
            [...legs, leg],
            next,
            total + leg.cargo,
            time + leg.seconds,
            water + leg.water,
            danger + leg.danger,
          );
        }
    }
  }
  visit([], s.stocks, s.bank, 0, 0, 0);
  return out;
}
export const signs = (p: Schedule) =>
  p.legs.reduce((n, l) => n + l.signs.length, 0);
export function selectPlans(
  s: Run3D,
  plans: Schedule[],
  reserve: number,
  first = -2,
) {
  const allowed = plans.filter(
    (p) => first === -2 || p.legs[0].field === first,
  );
  const limit = Math.floor(s.water) - reserve;
  const cost = (p: Schedule) =>
    Math.max(0, p.water - limit) +
    Math.max(0, p.time - Math.floor(s.time)) / s.digTime;
  const viable = allowed.filter(
    (p) => p.water <= limit && p.water < s.water && p.time <= s.time,
  );
  function best(priority: Priority) {
    const compare = (a: Schedule, b: Schedule) => {
      const safety = signs(a) - signs(b) || a.danger - b.danger;
      if (priority === "danger")
        return safety || a.time - b.time || a.water - b.water;
      return (
        a[priority] - b[priority] ||
        a.water - b.water ||
        a.time - b.time ||
        safety
      );
    };
    return viable.reduce<Schedule | undefined>(
      (a, b) => (!a || compare(b, a) < 0 ? b : a),
      undefined,
    );
  }
  return {
    time: best("time"),
    water: best("water"),
    danger: best("danger"),
    count: viable.length,
    nearest: allowed.reduce<Schedule | undefined>(
      (a, b) => (!a || cost(b) < cost(a) ? b : a),
      undefined,
    ),
  };
}
