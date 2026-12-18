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
export type Profile = ReturnType<typeof defaults>;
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
      v.area < 6 &&
      v.rig < 4 &&
      v.crew < 5 &&
      Array.isArray(v.owned) &&
      v.owned.includes(v.rig) &&
      Array.isArray(v.cleared) &&
      v.up?.length === 5 &&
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
    water: rig.water * (1 + 0.03 * hold),
    tank: Math.round(
      (100 + 12 * tank - sensors - seal) * (p.area === 2 ? 0.8 : 1),
    ),
    range: p.crew === 0 ? 1.5 : 1,
    precision: sensors + (p.crew === 2 ? 2 : 0),
    lures: p.crew === 3 ? 3 : 2,
    seal,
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
}) {
  const win = s.panel === "won",
    xp =
      Math.floor(s.bank / 2) +
      15 * (s.repelled + s.diverted) +
      25 * s.caught +
      (win && s.fleet === 3 ? 35 : 0) +
      (win ? Math.floor(s.water) : 0) +
      (win ? 50 : 0);
  return {
    xp,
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
