import type { PlayerInfo } from "./activity";
export const regions = [
  ["Windward Gate", "Learn the gates, drill and weighbridge.", 1, "#ffc584"],
  ["Ember Flats", "Hot sand wakes worms 40% sooner.", 2, "#ff9148"],
  ["Silt Valley", "Begin with 20% less water.", 3, "#c8b796"],
  ["Crown Ridge", "Tight rock corridors split the routes.", 4, "#88bed7"],
  [
    "Saltglass Reach",
    "Inspect every delivery for forged entries.",
    5,
    "#edffff",
  ],
  ["Stormwall Pass", "Frequent storms cut radar contact.", 6, "#dea39a"],
  ["Shale Basin", "Dense shale slows every dig by 30%.", 7, "#dfa99a"],
  ["Copper Narrows", "Two rock spurs force a winding detour.", 8, "#ebb371"],
  ["Cinder Vault", "Cooling each pulse costs 3 water.", 9, "#ef8a79"],
] as const;
export const crew = [
  [
    "Nadira Vell",
    "Scout",
    "Mapped the western passes on foot.",
    "50% wider radar and scan radius",
    1,
  ],
  [
    "Kasim Orrin",
    "Pilot",
    "Once outran a moving dune.",
    "10% more speed, same vibration rate",
    1,
  ],
  [
    "Yusra Tal",
    "Analyst",
    "Listens for tremors beneath engine noise.",
    "Earlier, more precise alerts",
    1,
  ],
  [
    "Brannoch Dey",
    "Thumper specialist",
    "Builds decoys out of retired engines.",
    "One extra thumper",
    2,
  ],
  [
    "Mirel Haddad",
    "Auditor",
    "Traced the missing reserve tanks.",
    "Highlights a forgery without a time cost",
    3,
  ],
  [
    "Riva Tern",
    "Mechanic",
    "Rebuilt the depot’s first auger.",
    "20% shorter drill cycles",
    4,
  ],
  [
    "Tao Sen",
    "Water engineer",
    "Salvages coolant from exhaust.",
    "15% less water while driving",
    5,
  ],
  [
    "Omi Vey",
    "Signal officer",
    "Keeps the relay alive through storms.",
    "Scan again in 3 s instead of 6",
    6,
  ],
] as const;
export const rigs = [
  {
    name: "Hauler",
    cap: 100,
    speed: 7.5,
    noise: 1,
    water: 1,
    level: 1,
    price: 0,
    color: 0xc8a26f,
  },
  {
    name: "Sprinter",
    cap: 80,
    speed: 9.5,
    noise: 1.17,
    water: 0.72,
    level: 1,
    price: 0,
    color: 0xbd6338,
  },
  {
    name: "Deep Driller",
    cap: 135,
    speed: 6.95,
    noise: 1.27,
    water: 1.12,
    level: 1,
    price: 0,
    color: 0x94a7b3,
  },
  {
    name: "Whisper",
    cap: 85,
    speed: 8.4,
    noise: 0.51,
    water: 0.75,
    level: 3,
    price: 180,
    color: 0x69958e,
  },
  {
    name: "Kestrel",
    cap: 100,
    speed: 8.9,
    noise: 1.32,
    water: 0.86,
    level: 4,
    price: 220,
    color: 0x457d99,
  },
  {
    name: "Ironback",
    cap: 150,
    speed: 6.65,
    noise: 0.85,
    water: 1.16,
    level: 6,
    price: 300,
    color: 0xbb633c,
  },
];
export const mods = [
  ["Quiet engine", "−12% noise · −2% speed"],
  ["Tank", "+12 water · −2% speed"],
  ["Hold", "+10 cargo · +3% drive water"],
  ["Sensors", "Earlier, tighter alerts · −1 starting water"],
  ["Ledger seal", "Narrower suspect list · −1 starting water"],
];
export const defaults = () => ({
  xp: 0,
  credits: 0,
  area: 0,
  rig: 0,
  crew: 0,
  owned: [0, 1, 2],
  up: [0, 0, 0, 0, 0],
  cleared: [] as number[],
  mute: false,
  voice: true,
  low: false,
  reduce: false,
  intro: false,
});
export type Profile = ReturnType<typeof defaults> & PlayerInfo;
export const level = (p: Profile) => 1 + Math.floor(p.xp / 150);
export const saveKey = "pulse.expedition.1";
export function load() {
  const p = defaults();
  try {
    p.reduce = !!window.matchMedia?.("(prefers-reduced-motion: reduce)")
      .matches;
    const v = JSON.parse(localStorage.getItem(saveKey) || "null");
    if (
      v &&
      [v.xp, v.credits, v.area, v.rig, v.crew].every(
        (x) => Number.isInteger(x) && x >= 0,
      ) &&
      v.area < regions.length &&
      regions[v.area][2] <= level(v) &&
      v.rig < rigs.length &&
      rigs[v.rig].level <= level(v) &&
      v.crew < crew.length &&
      crew[v.crew][4] <= level(v) &&
      Array.isArray(v.owned) &&
      v.owned.includes(v.rig) &&
      v.owned.every(
        (i: number) => Number.isInteger(i) && i >= 0 && i < rigs.length,
      ) &&
      Array.isArray(v.cleared) &&
      Array.isArray(v.up) &&
      v.up.length === mods.length &&
      v.up.every((x: number) => Number.isInteger(x) && x >= 0 && x <= 3)
    )
      return { ...p, ...v } as Profile;
  } catch {}
  return p;
}
export function stats(p: Profile) {
  const rig = rigs[p.rig],
    [quiet, tank, hold, sensors, seal] = p.up;
  return {
    ...rig,
    cap: rig.cap + 10 * hold,
    speed: rig.speed * (1 - 0.02 * (quiet + tank)) * (p.crew === 1 ? 1.1 : 1),
    noise: rig.noise * (1 - 0.12 * quiet),
    water: rig.water * (1 + 0.03 * hold) * (p.crew === 6 ? 0.85 : 1),
    drillSeconds: Number(
      (
        (p.rig === 2 ? 1.75 : 2.25) *
        (p.crew === 5 ? 0.8 : 1) *
        (p.area === 6 ? 1.3 : 1)
      ).toFixed(3),
    ),
    scanCooldown: p.crew === 7 ? 3 : 6,
    pulseCost: p.area === 8 ? 3 : 1,
    tank: Math.round(
      (100 + 12 * tank) * (p.area === 2 ? 0.8 : 1) - sensors - seal,
    ),
    range: p.crew === 0 ? 1.5 : 1,
    precision: sensors + (p.crew === 2 ? 2 : 0),
    lures: p.crew === 3 ? 3 : 2,
    seal,
  };
}
export function resetProgress(p: Profile): Profile {
  const { mute, voice, low, reduce } = p;
  return { ...defaults(), mute, voice, low, reduce };
}
export function upgrade(p: Profile, i: number) {
  if (!Number.isInteger(i) || !mods[i] || p.up[i] >= 3) return null;
  const cost = 45 + 30 * p.up[i];
  const up = p.up.map((n, j) => n + Number(i === j));
  const before = stats(p),
    after = stats({ ...p, up });
  const preview = [
    [
      `Noise ${Math.round(100 * before.noise)} → ${Math.round(100 * after.noise)}%`,
      `Speed ${(3.6 * before.speed).toFixed(1)} → ${(3.6 * after.speed).toFixed(1)} km/h`,
    ],
    [
      `Water ${before.tank} → ${after.tank}`,
      `Speed ${(3.6 * before.speed).toFixed(1)} → ${(3.6 * after.speed).toFixed(1)} km/h`,
    ],
    [
      `Cargo ${before.cap} → ${after.cap}`,
      `Range ${(26 / before.water).toFixed(1)} → ${(26 / after.water).toFixed(1)} m per water`,
    ],
    [
      `Warning ${(2 + before.precision * 0.7).toFixed(1)} → ${(2 + after.precision * 0.7).toFixed(1)} s`,
      `Water ${before.tank} → ${after.tank}`,
    ],
    [
      `Suspect entries ${before.seal ? 9 - 2 * before.seal : 8} → ≤${9 - 2 * after.seal}`,
      `Water ${before.tank} → ${after.tank}`,
    ],
  ][i];
  return {
    cost,
    preview,
    purchase: p.credits >= cost ? { credits: p.credits - cost, up } : null,
  };
}
export function reward(s: {
  bank: number;
  water: number;
  repelled: number;
  diverted: number;
  caught: number;
  fleet: number;
  panel: string;
  forgeries: number;
  config: { tank: number };
}) {
  const win = s.panel === "won" || s.bank >= 200;
  const used = Math.max(0, Math.ceil(s.config.tank - s.water));
  const breakdown = [
    { label: "Spice delivered", xp: Math.floor(s.bank / 2) },
    { label: "Worms survived", xp: 15 * (s.repelled + s.diverted) },
    { label: "Forgeries caught", xp: 25 * s.forgeries },
    { label: "Sensor checks", xp: 25 * (s.caught - s.forgeries) },
    { label: "Water efficiency", xp: win ? Math.max(0, 100 - used) : 0 },
    { label: "Fleet intact", xp: win && s.fleet === 3 ? 35 : 0 },
    { label: "Mission complete", xp: win ? 50 : 0 },
  ];
  return {
    breakdown,
    xp: breakdown.reduce((n, item) => n + item.xp, 0),
    credits: Math.floor(s.bank * 0.65) + s.caught * 20 + (win ? 45 : 0),
  };
}
export function award(
  p: Profile,
  r: { xp: number; credits: number },
  win: boolean,
) {
  return {
    ...p,
    xp: p.xp + r.xp,
    credits: p.credits + r.credits,
    cleared: win ? [...new Set([...p.cleared, p.area])] : p.cleared,
  };
}
