import { append, type Entry } from "./ledger";
import {
  base,
  rocks,
  blocked,
  tiles,
  x,
  y,
  distance,
  scenario,
  type Run,
} from "./missions";
export * from "./missions";
export const GOAL = 200,
  START = 300000,
  STEP = 320,
  DIG = 650;
export const clock = (ms: number) =>
  [Math.floor(Math.ceil(ms / 1000) / 60), Math.ceil(ms / 1000) % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
export function fresh(opts: Partial<Run> = {}) {
  const m = scenario(opts);
  return {
    ...m,
    resets: [] as { center: number; index: number }[],
    trace: [] as { p: number; amount: number }[],
    verdict: "" as "" | "trusted" | "caught",
    sensor: null as Sensor | null,
    heat: tiles.map(() => 0),
    scanned: -1,
    worm: null as null | { center: number; left: number },
    phase: "brief" as "brief" | "live" | "end",
    reason: "",
    remaining: START,
    water: m.cap,
    lives: m.cfg.fleet,
    cargo: 0,
    score: 0,
    pos: base,
    selected: 1,
    shelf: false,
    streak: 0,
    route: [] as number[],
    mode: "" as "" | "move" | "return" | "retreat" | "mine",
    delay: 0,
    steps: 0,
    error: "",
    events: [] as Entry[],
  };
}
export type State = ReturnType<typeof fresh>;
export function log(s: State, kind: string, message: string) {
  append(s.events, START - s.remaining, kind, message, {
    mission: s.cfg.mode + "/" + s.cfg.region + "/" + s.cfg.sector,
    seed: s.cfg.seed,
    water: s.water,
    cargo: s.cargo,
    delivered: s.score,
    fleet: s.lives,
    gear: s.cfg.kit.join(","),
  });
}
function canDispatch(s: State) {
  return s.fields.some(
    (f) => 2 * (shortest(s, base, f.p)?.length ?? Infinity) + 1 <= s.water,
  );
}
function end(s: State, reason: string) {
  s.phase = "end";
  s.sensor = null;
  s.reason = reason;
  s.mode = "";
  s.route = [];
  log(s, "End", reason);
}
export function begin(s: State) {
  if (s.phase !== "brief") return;
  s.phase = "live";
  log(s, "Launch", "Mission started • Field " + s.fields[s.selected].name);
}
export function schedule(s: State, mode: State["mode"], route: number[] = []) {
  if (s.sensor || s.phase !== "live" || s.mode || !mode) return;
  s.error = "";
  if (mode === "mine" && s.fields[s.selected].p !== s.pos) {
    s.error = "Move to a field first.";
    return;
  }
  if (mode !== "mine" && !route.length) {
    s.error = "No route to destination.";
    return;
  }
  if (s.water < (mode === "mine" ? 1 : route.length)) {
    s.error = "Insufficient water for this order.";
    return;
  }
  s.mode = mode;
  s.route = route.slice();
  s.delay = mode === "mine" ? DIG : STEP;
}
function resolve(s: State) {
  const mining = s.mode === "mine";
  if (!mining) {
    const next = s.route.shift();
    if (
      next === undefined ||
      distance(s.pos, next) !== 1 ||
      !tiles.includes(next) ||
      s.walls.has(next)
    ) {
      s.error = "Invalid route. Order stopped.";
      s.mode = "";
      s.route = [];
      return;
    }
    s.pos = next;
    s.streak = 0;
  }
  s.steps++;
  s.water--;
  if (mining) {
    const amount = nextYield(s);
    s.streak++;
    s.cargo += amount;
    log(s, "Mine", "+" + amount + " spice • −1 water • " + s.cargo + " aboard");
  } else
    log(
      s,
      "Move",
      "Tile " + (x(s.pos) + 1) + ", " + (y(s.pos) + 1) + " • −1 water",
    );
  if (s.pos === base && s.cargo > 0) {
    s.score += s.cargo;
    const load = s.cargo;
    s.cargo = 0;
    log(s, "Delivery", "+" + load + " delivered • " + s.score + " banked");
    if (s.cfg.mode !== "Classic" && s.cfg.region === 0) s.depleted = s.selected;
    if (s.cfg.kit.includes(3)) {
      const n = Math.min(4, s.cap - s.water);
      s.water += n;
      log(s, "Recycler", "+" + n + " water reclaimed");
    }
  }
  if (!s.route.length) s.mode = "";
  s.delay = STEP;
  seismic(s, mining ? 8 : s.cfg.kit.includes(0) ? 2 : 3);
  if (s.phase === "end") return;
  if (
    mining &&
    s.streak > 0 &&
    s.remaining > 0 &&
    s.water &&
    !s.simulation &&
    s.incidents < (s.cfg.region === 3 ? 3 : 1) &&
    s.events.filter((e) => e.kind === "Mine").length >=
      (s.cfg.region === 3 ? [1, 2, 4][s.incidents] : 2)
  )
    inject(s, false);
  if (s.route.length && s.mode !== "retreat") {
    const dest = s.route[s.route.length - 1];
    const reserve =
      dest === base ? 0 : 1 + (shortest(s, dest, base)?.length ?? Infinity);
    const updated = pathTo(s, dest, s.pos, s.water - reserve);
    if (updated && updated.length <= s.water - reserve) s.route = updated;
    else {
      s.mode = "";
      s.route = [];
      s.error = updated
        ? "Insufficient water for a safe return."
        : "No route through the basalt.";
    }
  }
  if (s.score >= GOAL) end(s, "Quota fulfilled");
  else if (!s.water) end(s, "Water depleted");
  else if (s.pos === base && !canDispatch(s))
    end(s, "Insufficient water for another trip");
}
export function tick(s: State, ms: number) {
  if (s.sensor || s.phase !== "live" || !Number.isFinite(ms) || ms <= 0) return;
  const speed = s.cfg.speed;
  while (ms > 0 && !s.sensor && s.phase === "live") {
    const dt = Math.min(ms, s.remaining / speed, s.mode ? s.delay : Infinity);
    ms -= dt;
    s.remaining = dt >= s.remaining / speed ? 0 : s.remaining - dt * speed;
    weather(s);
    if (s.mode) {
      s.delay -= dt;
      if (s.delay <= 0) resolve(s);
    }
    if (s.phase === "live" && s.remaining <= 0) end(s, "Storm arrived");
  }
}

export const shelter = (p: number, s?: State) =>
  p === base || (s?.rocks ?? rocks).includes(p);
export const sand = (p: number, s?: State) =>
  !shelter(p, s) && !(s?.walls ?? blocked).has(p);
export const zone = (center: number, p: number, s?: State) =>
  sand(p, s) && distance(center, p) <= 4;
export const exposed = (s: State) => !!s.worm && zone(s.worm.center, s.pos, s);
const threshold = (s: State, p: number) =>
  s.fields.find((f) => f.p === p)?.threshold ?? 30;
export function warn(s: State) {
  if (
    s.sensor ||
    s.phase !== "live" ||
    s.worm ||
    !sand(s.pos, s) ||
    !s.tracks.length ||
    s.mode
  )
    return;
  s.committed =
    s.tracks
      .map((t, i) => ({ i, d: t.cooldown ? Infinity : distance(s.pos, t.p) }))
      .sort((a, b) => a.d - b.d)[0]?.i ?? -1;
  s.worm = { center: s.pos, left: 5 };
  log(s, "Warning", "Worm sign • 5 actions until impact");
}
function seismic(s: State, amount: number) {
  if (s.impact && s.steps - s.impact.step > 4) s.impact = null;
  s.trace.push({ p: s.pos, amount });
  s.heat = s.heat.map((v, p) =>
    sand(p, s)
      ? v * 0.95 + amount * Math.max(0, 1 - distance(s.pos, p) / 3)
      : 0,
  );
  if (s.blackout) s.blackout--;
  moveTracks(s);
  if (s.diversion) s.diversion--;
  terrainStep(s);
  if (s.worm) {
    if (--s.worm.left === 0) {
      const hit = exposed(s);
      s.heat = s.heat.map((v, p) => (zone(s.worm!.center, p, s) ? 0 : v));
      s.impact = { p: s.worm.center, hit, step: s.steps };
      if (s.committed >= 0) s.tracks[s.committed].cooldown = 6;
      s.committed = -1;
      s.worm = null;
      // Forget only the disturbance cleared by the strike. Retain the trace
      // for independent estimates in regions the wave did not affect.
      const center = s.impact.p;
      s.resets.push({ center, index: s.trace.length });
      if (hit) {
        const lost = s.cargo;
        s.pos = base;
        s.cargo = 0;
        s.streak = 0;
        s.lives--;
        log(s, "Loss", "Harvester lost • " + lost + " spice destroyed");
        s.route = [];
        s.mode = "";
        if (!s.lives) end(s, "Fleet destroyed");
        else if (!canDispatch(s)) end(s, "Insufficient water for another trip");
      } else log(s, "Survived", "Strike clear • harvester safe");
    }
  } else if (
    s.tracks.some((t) => !t.cooldown) &&
    s.heat[s.pos] >= threshold(s, s.pos) + (s.diversion ? 12 : 0)
  ) {
    s.mode = "";
    s.route = [];
    warn(s);
  }
}
export function scan(s: State) {
  if (s.sensor || s.mode || s.phase !== "live") return;
  s.steps++;
  s.scanned = s.steps;
  log(
    s,
    "Scan",
    "Local vibration " + s.heat[s.pos].toFixed(1) + " • no water used",
  );
  seismic(s, 0);
}

// Return steps excluding the start. Null is distinct from already there.
export function astar(
  start: number,
  goal: number,
  risk: (p: number) => number,
  walls = blocked,
): number[] | null {
  if (
    !tiles.includes(start) ||
    !tiles.includes(goal) ||
    walls.has(goal) ||
    walls.has(start)
  )
    return null;
  const cost = tiles.map(() => Infinity),
    prev = tiles.map(() => -1),
    open = new Set([start]);
  cost[start] = 0;
  while (open.size) {
    let node = -1,
      best = Infinity;
    for (const p of open) {
      const score = cost[p] + distance(p, goal);
      if (score < best) {
        best = score;
        node = p;
      }
    }
    if (node === goal) {
      const path: number[] = [];
      for (let p = node; p !== start; p = prev[p]) path.unshift(p);
      return path;
    }
    open.delete(node);
    for (const p of [node - 20, node + 1, node + 20, node - 1]) {
      if (p < 0 || p >= 400 || walls.has(p) || distance(p, node) !== 1)
        continue;
      const danger = risk(p);
      if (!Number.isFinite(danger) || danger < 0 || danger > 1) continue;
      const value = cost[node] + 1 + 10 * danger;
      if (value < cost[p]) {
        cost[p] = value;
        prev[p] = node;
        open.add(p);
      }
    }
  }
  return null;
}
export function shortest(s: State, start: number, end: number) {
  return astar(start, end, () => 0, s.walls);
}
export function risk(s: State, p: number, advice = false) {
  if (!sand(p, s)) return 0;
  if (s.worm && zone(s.worm.center, p, s)) return 1;
  if (advice && s.verdict === "trusted") return s.terrain[p] * 0.005;
  const pressure =
    s.cfg.mode === "Classic"
      ? 0
      : Math.max(
          0,
          ...s.tracks.map((t) =>
            t.cooldown ? 0 : 0.18 - distance(t.p, p) * 0.06,
          ),
        );
  return Math.min(
    1,
    pressure + s.terrain[p] + (s.heat[p] / threshold(s, p)) * 0.78,
  );
}
function travelWalls(s: State, dest: number) {
  if (
    !s.shelf ||
    s.cfg.region !== 1 ||
    s.stage ||
    dest === base ||
    s.pos === 266
  )
    return s.walls;
  return new Set([...s.walls, 266]);
}
export function pathTo(
  s: State,
  dest: number,
  start = s.pos,
  budget = s.water,
) {
  const walls = travelWalls(s, dest);
  const safe = astar(start, dest, (p) => risk(s, p, true), walls);
  if (!safe || safe.length <= budget) return safe;
  return astar(start, dest, () => 0, walls);
}
export function escape(s: State) {
  if (!s.worm || !exposed(s)) return [];
  // Within a strike every exposed tile has equal risk. Prioritize the fewest actions, then shelter.
  const paths = [
    ...s.rocks,
    base,
    ...tiles.filter((p) => distance(s.worm!.center, p) === 5),
  ]
    .filter((p) => !s.walls.has(p))
    .map((p) => shortest(s, s.pos, p))
    .filter((r): r is number[] => !!r);
  paths.sort((a, b) => a.length - b.length);
  // Prefer shelter, but never spend the last water going to an unreachable refuge.
  return (
    paths.find(
      (r) =>
        r.length <= s.worm!.left &&
        r.length + (shortest(s, r.at(-1)!, base)?.length ?? Infinity) <=
          s.water,
    ) ??
    paths[0] ??
    []
  );
}

// Rehearse the trip on a private copy. No forecast may spend water or append to the real ledger.
function rehearse(s: State, i: number, out: number[], maxDigs = 3) {
  const sim: State = {
    ...copyState(s),
    simulation: true,
    selected: i,
    phase: "live",
    mode: "",
    verdict: s.verdict || "caught",
    sensor: null,
    remaining: START,
    events: [],
    trace: [],
    route: [],
    worm: null,
  };
  sim.cfg = { ...sim.cfg, speed: 1 };
  schedule(sim, "move", out);
  finishAction(sim);
  if (sim.pos !== s.fields[i].p) return null;
  for (let n = 0; n < maxDigs; n++) {
    if (sim.worm && escape(sim).length >= sim.worm.left) break;
    order(sim, "mine");
    if (!sim.mode) break;
    tick(sim, DIG);
  }
  if (!sim.cargo) return null;
  const value = sim.cargo;
  if (exposed(sim)) {
    order(sim, "retreat");
    finishAction(sim);
  }
  order(sim, "return");
  finishAction(sim);
  if (sim.pos !== base || sim.score - s.score !== value) return null;
  const digs = sim.events.filter((e) => e.kind === "Mine").length;
  const trip =
    sim.steps - s.steps - sim.events.filter((e) => e.kind === "Scan").length;
  return { trip, time: (trip - digs) * STEP + digs * DIG, value, digs };
}
export function outbound(s: State, i: number) {
  const to = s.fields[i].p;
  return pathTo(
    s,
    to,
    s.pos,
    s.water - 1 - (shortest(s, to, base)?.length ?? Infinity),
  );
}
export function forecast(s: State, i: number) {
  const f = s.fields[i],
    out = outbound(s, i),
    back = pathTo(s, base, f.p, s.water - (out?.length ?? 0) - 3);
  let sim = null;
  if (out && s.pos === base) {
    for (let limit = 3; limit > 0; limit--) {
      const attempt = rehearse(s, i, out, limit);
      if (attempt && (!sim || attempt.time * s.cfg.speed <= s.remaining))
        sim = attempt;
      if (sim && sim.time * s.cfg.speed <= s.remaining) break;
    }
  }
  const trip = sim?.trip ?? (out?.length ?? 0) + (back?.length ?? 0) + 3;
  const time = sim?.time ?? (trip - 3) * STEP + 3 * DIG;
  const danger = risk(s, f.p, true);
  const value =
    sim?.value ??
    [1, 1.5, 2].reduce(
      (a, m) => a + Math.round(f.yield * m * (s.depleted === i ? 0.6 : 1)),
      0,
    );
  const routeRisk = (out ?? []).reduce((sum, p) => sum + risk(s, p, true), 0);
  const unrestricted =
    out && s.pos === base ? pathTo(s, f.p, base, Infinity) : null;
  const shortcut = !!out && !!unrestricted && out.length < unrestricted.length;
  const feasible =
    !s.blackout &&
    !!sim &&
    !!out &&
    !!back &&
    trip <= s.water &&
    time * s.cfg.speed <= s.remaining;
  const rank = feasible
    ? ((Math.min(value, GOAL - s.score) / trip) * (1 - danger * 0.83)) /
      (1 + routeRisk * 0.08 + time / 60000)
    : -Infinity;
  return {
    i,
    f,
    out,
    back,
    trip,
    time,
    danger,
    value,
    rank,
    feasible,
    shortcut,
    digs: sim ? sim.digs : 3,
  };
}
export function advisor(s: State) {
  const plans = s.fields.map((_, i) => forecast(s, i));
  const best = plans
    .filter((p) => p.feasible)
    .sort((a, b) => b.rank - a.rank)[0];
  return { plans, best };
}
export function order(s: State, mode: State["mode"]) {
  if (!mode || s.mode || s.sensor || s.phase !== "live") return;
  if (mode === "move" && s.pos !== base) {
    s.error = "Return to base before dispatching.";
    return;
  }
  if (mode === "return" && exposed(s)) {
    s.error = "Retreat to safety first.";
    return;
  }
  if (mode === "retreat" && !exposed(s)) {
    s.error = "Already outside the strike.";
    return;
  }
  // A return order from shelter includes explicit zero-water scan actions.
  // Do not walk off a rock into the still-active impact zone.
  if (mode === "return" && s.worm && !exposed(s) && s.pos !== base) {
    const count = s.worm.left;
    for (let n = 0; n < count; n++) scan(s);
    log(
      s,
      "Hold",
      count + " shelter scan" + (count === 1 ? "" : "s") + " before return",
    );
  }
  const here = s.fields[s.selected].p,
    back = pathTo(s, base);
  const route =
    mode === "retreat"
      ? escape(s)
      : mode === "return"
        ? back
        : mode === "move"
          ? outbound(s, s.selected)
          : [];
  if (!route) {
    s.error = "No route through the basalt.";
    return;
  }
  if (
    mode === "retreat" &&
    route.length + (shortest(s, route.at(-1)!, base)?.length ?? Infinity) >
      s.water
  ) {
    s.error = "Insufficient water for this escape and return.";
    return;
  }
  if (mode === "move" || mode === "mine") {
    const home = shortest(s, here, base);
    if (!home) {
      s.error = "No return route.";
      return;
    }
    if (route.length + 1 + home.length > s.water) {
      s.error = "Insufficient water to mine and return.";
      return;
    }
  }
  if (mode === "return" && route.length > s.water) {
    s.error = "Insufficient water for return.";
    return;
  }
  schedule(s, mode, route);
  if (s.mode)
    log(
      s,
      "Order",
      mode === "mine"
        ? "Mine Field " + s.fields[s.selected].name
        : (mode === "move"
            ? "Dispatch to " + s.fields[s.selected].name
            : mode === "retreat"
              ? "Retreat"
              : "Return") +
            " • " +
            route.length +
            " tiles",
    );
}
export const multiplier = (streak: number) => [1, 1.5, 2][Math.min(2, streak)];
export const nextYield = (s: State) =>
  Math.round(
    s.fields[s.selected].yield *
      multiplier(s.streak) *
      (s.depleted === s.selected ? 0.6 : 1),
  );

export type Sensor = {
  expected: number;
  low: number;
  high: number;
  reading: number;
  series: number[];
  demo: boolean;
  genuine: boolean;
  passage: boolean;
};
export function inject(s: State, demo = true) {
  if (
    s.sensor ||
    s.phase !== "live" ||
    s.mode ||
    (s.verdict && s.cfg.region !== 3)
  )
    return;
  // Reconstruct local tremor from the action trace, independent of the sensor.
  const sample =
    demo && !s.trace.some((a) => a.amount === 8)
      ? [8, 8].map((amount) => ({ p: s.pos, amount }))
      : s.trace.slice(
          s.resets.reduce(
            (start, r) => (zone(r.center, s.pos, s) ? r.index : start),
            0,
          ),
        );
  let estimate = 0;
  const series = sample.map(
    (a) =>
      (estimate =
        estimate * 0.95 + a.amount * Math.max(0, 1 - distance(s.pos, a.p) / 3)),
  );
  const expected = estimate || 15.6;
  const genuine = !demo && s.cfg.region === 3 && s.incidents === s.cfg.seed % 2;
  const passage = !demo && s.cfg.region === 3 && s.incidents === 2;
  s.incidents++;
  s.sensor = {
    genuine,
    passage,
    expected,
    low: Math.floor(expected * 0.9),
    high: Math.ceil(expected * 1.1),
    reading: genuine ? Math.round(expected) : Math.round(expected * 0.09),
    series: series.slice(-8),
    demo,
  };
  log(
    s,
    "Anomaly",
    passage
      ? "Clear passage claimed through a blocked tile"
      : "Sensor reports " +
          s.sensor.reading +
          " • expected " +
          s.sensor.low +
          "–" +
          s.sensor.high,
  );
}
export function decide(s: State, trust: boolean) {
  if (!s.sensor) return;
  if (trust === s.sensor.genuine) s.correct++;
  if (s.sensor.genuine) {
    s.sensor = null;
    s.blackout = trust ? 0 : 3;
    log(
      s,
      "Intel",
      trust
        ? "True signal confirmed"
        : "Good signal rejected • forecasts lost for 3 actions",
    );
    return;
  }
  s.verdict = trust ? "trusted" : "caught";
  s.sensor = null;
  log(
    s,
    "Intel",
    trust
      ? "Sensor trusted • risk understated"
      : "Reading quarantined • forecast restored",
  );
}

export function copyState(s: State): State {
  return {
    ...s,
    tracks: s.tracks.map((t) => ({ ...t })),
    heat: s.heat.slice(),
    walls: new Set(s.walls),
    worm: s.worm && { ...s.worm },
    closed: s.closed.slice(),
    events: s.events.slice(),
    trace: s.trace.slice(),
    resets: s.resets.slice(),
    route: s.route.slice(),
  };
}
export function finishAction(s: State) {
  for (let i = 0; i < 100 && s.phase === "live" && s.mode && !s.sensor; i++)
    tick(s, s.delay);
}
export function previewDig(s: State) {
  const d = copyState(s);
  d.simulation = true;
  order(d, "mine");
  if (!d.mode) return { ok: false, reason: d.error };
  finishAction(d);
  const way = escape(d),
    n = way.length,
    home = shortest(d, way.at(-1) ?? d.pos, base);
  const ok =
    d.phase === "live" &&
    d.lives === s.lives &&
    !!home &&
    d.water >= n + home.length &&
    (!d.worm || (n > 0 && n <= d.worm.left));
  return {
    ok,
    reason: !ok
      ? "No safe return"
      : d.worm?.left === n
        ? "No margin left"
        : d.worm?.left === n + 1
          ? "1 action spare"
          : (d.worm?.left ?? 0) - n + " actions spare",
  };
}
export function useGear(s: State) {
  if (s.mode || s.phase !== "live" || s.sensor || s.used || s.pos === base)
    return;
  if (s.cfg.kit.includes(4) && !s.worm) {
    s.used = true;
    s.diversion = 3;
    log(s, "Decoy", "Worms diverted for three actions");
  } else if (s.cfg.kit.includes(5)) {
    const lost = s.cargo;
    s.used = true;
    s.pos = base;
    s.cargo = 0;
    s.streak = 0;
    s.error = "";
    while (s.worm) scan(s);
    log(s, "Lift", "Emergency extraction • " + lost + " cargo abandoned");
    if (!canDispatch(s)) end(s, "Insufficient water for another trip");
  }
}
export function moveTracks(s: State) {
  const peak = s.heat.reduce((j, v, i) => (v > s.heat[j] ? i : j), 0);
  s.tracks.forEach((t, i) => {
    if (t.cooldown) {
      t.cooldown--;
      return;
    }
    const patrol =
      s.fields[i === 1 ? 2 : (i + 1 + Math.floor(s.steps / 9)) % 3].p;
    const goal = s.diversion
      ? s.pos < 200
        ? 378
        : 22
      : i === s.committed && s.worm
        ? s.worm.center
        : s.heat[peak] > (i ? 14 : 2)
          ? peak
          : patrol;
    const choices = [t.p - 20, t.p + 1, t.p + 20, t.p - 1].filter(
      (p) =>
        p >= 0 &&
        p < 400 &&
        distance(t.p, p) === 1 &&
        sand(p, s) &&
        !s.tracks.some((a) => a.p === p),
    );
    const next = choices.sort(
      (a, b) =>
        distance(a, goal) +
        (a === t.prev ? 2 : 0) -
        (distance(b, goal) + (b === t.prev ? 2 : 0)),
    )[0];
    if (next !== undefined) {
      t.prev = t.p;
      t.angle = Math.atan2(y(next) - y(t.p), x(next) - x(t.p));
      t.p = next;
    }
  });
}
export function predictions(s: State) {
  if (
    s.blackout ||
    s.scanned < 0 ||
    s.steps - s.scanned >= (s.cfg.kit.includes(2) ? 5 : 3) ||
    !(s.cfg.region === 2 || s.cfg.kit.includes(2))
  )
    return [];
  const d = copyState(s);
  return [1, 2].flatMap((n) => {
    d.steps++;
    d.heat = d.heat.map((v) => v * 0.95);
    moveTracks(d);
    if (d.diversion) d.diversion--;
    return d.tracks.map((t) => ({ p: t.p, n }));
  });
}
export function pending(s: State) {
  return s.corridors[s.stage];
}
function announce(s: State, n: number) {
  s.closeIn = n;
  log(s, "Hazard", "Pass " + (s.stage + 1) + " closes in " + n + " actions");
}
function weather(s: State) {
  if (s.cfg.region !== 4 || s.closeIn || s.stage >= 3 || s.simulation) return;
  if (s.remaining <= [180, 90, 30][s.stage] * 1000) announce(s, 6);
}
export function closurePreview(s: State) {
  const p = pending(s);
  if (p === undefined) return null;
  const blocked = new Set(s.walls);
  blocked.add(p);
  const d = { ...s, walls: blocked };
  const home = shortest(d, s.pos, base),
    dest = s.pos === base || s.mode === "move" ? s.fields[s.selected].p : base;
  const route = pathTo(d, dest);
  const open =
    !s.worm &&
    p !== s.pos &&
    home &&
    home.length <= s.water &&
    s.mode !== "retreat" &&
    (s.mode !== "move" ||
      (route &&
        route.length + 1 + (shortest(d, dest, base)?.length ?? Infinity) <=
          s.water));
  return { route, open: !!open };
}
function terrainStep(s: State) {
  if (
    s.cfg.region === 1 &&
    s.stage === 0 &&
    !s.closeIn &&
    s.steps >= s.passDelay
  ) {
    announce(s, 8);
    return;
  }
  if (!s.closeIn || --s.closeIn > 0) return;
  const next = closurePreview(s);
  if (!next?.open || s.worm) {
    s.closeIn = 1;
    log(s, "Hazard", "Closure held • protected return or escape");
    return;
  }
  const p = pending(s);
  s.closed.push(p);
  s.walls.add(p);
  s.stage++;
  log(s, "Hazard", "Pass " + s.stage + " closed • route recalculated");
  if (s.mode === "move" || s.mode === "return")
    s.route =
      s.mode === "move"
        ? (outbound(s, s.selected) ?? [])
        : (pathTo(s, base) ?? []);
  if (!s.route.length && s.mode !== "mine") s.mode = "";
}
