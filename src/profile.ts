import {
  base,
  classic,
  dailySeed,
  equipment,
  fresh,
  GOAL,
  START,
  type Run,
  type State,
} from "./game";
import { check } from "./ledger";
export const key = "arrakis.evacuate.v2";
export const randomSeed = () => Math.floor(Math.random() * 999999) + 1;
export function empty(demo = false) {
  return {
    started: demo,
    seed: demo ? 628 : randomSeed(),
    salvage: demo ? 3 : 0,
    cleared: [] as number[],
    owned: [] as number[],
    kit: [] as number[],
    checkpoint: null as State | null,
    best: {} as Record<number, string>,
  };
}
export type Profile = ReturnType<typeof empty>;
export type Result = {
  mode: string;
  seed: number;
  score: number;
  sectors: number;
  time: number;
  rank: string;
  day: string;
};
export type Settings = { mute: boolean; less: boolean; contrast: boolean };
export const blank = () => ({
  version: 2,
  profile: empty(),
  settings: {
    mute: true,
    less:
      typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches,
    contrast: false,
  },
  records: [] as Result[],
});
export type Save = ReturnType<typeof blank>;
export function encode(data: Save) {
  return JSON.stringify(data, (_k, v) => (v instanceof Set ? [...v] : v));
}
export function decode(raw: string): Save {
  const d = JSON.parse(raw),
    p = d.profile,
    c = p.checkpoint;
  const valid = (a: number[], n: number) =>
    Array.isArray(a) &&
    new Set(a).size === a.length &&
    a.every((i) => Number.isInteger(i) && i >= 0 && i < n);
  if (
    d.version !== 2 ||
    typeof p.started !== "boolean" ||
    !valid(p.cleared, 5) ||
    !valid(p.owned, 6) ||
    !valid(p.kit, 6) ||
    !p.kit.every((i: number) => p.owned.includes(i)) ||
    !Number.isInteger(p.seed) ||
    !Number.isInteger(p.salvage) ||
    p.salvage < 0 ||
    !p.best ||
    typeof p.best !== "object" ||
    !Object.values(p.best).every((v) => v === "A" || v === "S") ||
    p.kit.filter((v: number) => v >= 3).length > 1 ||
    !Array.isArray(d.records) ||
    !d.records.every(
      (r: Result) =>
        r &&
        typeof r.mode === "string" &&
        typeof r.rank === "string" &&
        typeof r.day === "string" &&
        Number.isInteger(r.seed) &&
        Number.isInteger(r.sectors) &&
        Number.isFinite(r.time) &&
        Number.isFinite(r.score),
    ) ||
    !["mute", "less", "contrast"].every(
      (k) => typeof d.settings[k] === "boolean",
    )
  )
    throw Error("Unsupported campaign data");
  if (c !== null) {
    if (
      c.phase !== "live" ||
      c.mode ||
      c.pos !== base ||
      c.cfg.mode !== "Campaign" ||
      c.cfg.seed !== p.seed ||
      !Number.isInteger(c.cfg.region) ||
      c.cfg.region < 0 ||
      c.cfg.region > 4 ||
      !valid(c.cfg.kit, 6) ||
      !valid(c.walls, 400) ||
      !valid(c.rocks, 400) ||
      !Array.isArray(c.events) ||
      check(c.events).broken ||
      !(c.remaining > 0 && c.remaining <= START) ||
      !(c.water > 0 && c.water <= 115) ||
      !(c.lives > 0 && c.lives <= 3) ||
      !Array.isArray(c.heat) ||
      c.heat.length !== 400 ||
      !c.heat.every(Number.isFinite) ||
      !Array.isArray(c.tracks) ||
      !Array.isArray(c.trace) ||
      !Array.isArray(c.closed) ||
      !(c.selected >= 0 && c.selected < 3)
    )
      throw Error("Invalid checkpoint");
    const integer = (v: number, max: number) =>
      Number.isInteger(v) && v >= 0 && v <= max;
    const m = fresh({
      ...classic,
      mode: "Campaign",
      seed: p.seed,
      kit: c.cfg.kit,
      region: c.cfg.region,
    });
    if (
      !integer(c.score, GOAL - 1) ||
      !integer(c.lives, 3) ||
      !integer(c.water, m.cap) ||
      !integer(c.selected, 2) ||
      c.cargo !== 0 ||
      !integer(c.steps, Number.MAX_SAFE_INTEGER) ||
      !Number.isInteger(c.scanned) ||
      c.worm !== null ||
      c.sensor !== null ||
      !Array.isArray(c.route) ||
      c.route.length ||
      c.stage !== c.closed.length ||
      !integer(c.stage, m.corridors.length) ||
      !integer(c.closeIn, 8) ||
      c.closed.some((v: number, i: number) => v !== m.corridors[i]) ||
      !c.events.length ||
      !Array.isArray(c.resets) ||
      !c.resets.every(
        (r: State["resets"][number]) =>
          r && integer(r.center, 399) && integer(r.index, c.trace.length),
      ) ||
      !c.trace.every(
        (t: State["trace"][number]) =>
          t && integer(t.p, 399) && [0, 2, 3, 8].includes(t.amount),
      ) ||
      c.tracks.length !== m.tracks.length ||
      !c.tracks.every(
        (t: State["tracks"][number]) =>
          t &&
          integer(t.p, 399) &&
          integer(t.cooldown, 6) &&
          Number.isFinite(t.angle),
      ) ||
      !["", "caught", "trusted"].includes(c.verdict) ||
      !integer(c.incidents, 3) ||
      !integer(c.correct, c.incidents) ||
      !Number.isInteger(c.depleted) ||
      c.depleted < -1 ||
      c.depleted > 2 ||
      typeof c.error !== "string" ||
      typeof c.shelf !== "boolean"
    )
      throw Error("Invalid base state");
    const walls = new Set([...m.walls, ...c.closed]);
    if (
      walls.size !== c.walls.length ||
      c.walls.some((v: number) => !walls.has(v))
    )
      throw Error("Terrain mismatch");
    p.checkpoint = {
      ...m,
      ...c,
      cfg: m.cfg,
      cap: m.cap,
      corridors: m.corridors,
      fields: m.fields,
      terrain: m.terrain,
      rocks: m.rocks,
      walls,
      impact: null,
      sensor: null,
      simulation: false,
    };
  }
  return d;
}
export function readSave() {
  try {
    const raw = localStorage.getItem(key);
    return { data: raw ? decode(raw) : blank(), warning: "" };
  } catch {
    return {
      data: blank(),
      warning:
        "Save unavailable or outdated. Playing in memory. Reset local data in Settings to start saving again.",
    };
  }
}
export function equip(p: Profile, i: number): Profile {
  if (!equipment[i]) return p;
  const owned = p.owned.includes(i);
  if (!owned && p.salvage < 2) return p;
  let kit = p.kit.filter((k) => (i < 3 ? k !== i : k < 3));
  if (!p.kit.includes(i)) kit.push(i);
  return {
    ...p,
    kit,
    salvage: p.salvage - (owned ? 0 : 2),
    owned: owned ? p.owned : [...p.owned, i],
  };
}
export function rank(s: State) {
  return s.score >= GOAL
    ? s.lives === s.cfg.fleet && s.correct === s.incidents
      ? "S"
      : "A"
    : s.score >= 100
      ? "B"
      : "C";
}
export function clear(p: Profile, s: State) {
  if (s.cfg.mode !== "Campaign" || s.phase !== "end" || s.score < GOAL)
    return p;
  const i = s.cfg.region,
    award = !p.cleared.includes(i);
  const grade = rank(s);
  return {
    ...p,
    checkpoint: null,
    cleared: award ? [...p.cleared, i] : p.cleared,
    salvage: p.salvage + (award ? 3 : 0),
    best: { ...p.best, [i]: p.best[i] === "S" ? "S" : grade },
  };
}
export function nextSector(s: State, repair = true): Run {
  return {
    ...s.cfg,
    sector: s.cfg.sector + 1,
    fleet: Math.min(3, s.lives + (repair && s.cfg.sector % 3 === 0 ? 1 : 0)),
  };
}
export function daily(): Run {
  return { ...classic, mode: "Daily", seed: dailySeed() };
}
