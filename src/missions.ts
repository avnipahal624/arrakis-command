export type Mode = "Campaign" | "Classic" | "Endless" | "Daily" | "Sandbox";
export type Run = {
  mode: Mode;
  region: number;
  seed: number;
  kit: number[];
  difficulty: number;
  sector: number;
  water: number;
  fleet: number;
  richness: number;
  worms: number;
  speed: number;
};
export const classic: Run = {
  mode: "Classic",
  region: 0,
  seed: 0,
  kit: [],
  difficulty: 0,
  sector: 1,
  water: 100,
  fleet: 3,
  richness: 1,
  worms: 1,
  speed: 1,
};
export const regions = [
  {
    name: "The Last Harvest",
    scene: "/assets/terrain/dunes.jpg",
    hazard: "Depletion",
    hint: "A delivery reduces that field’s next yield by 40%. Switch deposits to let it recover.",
    weather: "Dust front",
  },
  {
    name: "The Shattered Basin",
    scene: "/assets/terrain/basin.jpg",
    hazard: "Unstable pass",
    hint: "Cross before the basalt pass collapses or take the longer shelf. Watch the amber countdown.",
    weather: "Rockfall",
  },
  {
    name: "The Crimson Wastes",
    scene: "/assets/backgrounds/crimson.jpg",
    hazard: "Twin hunters",
    hint: "One worm follows your tracks. Another circles the rich deposits. Scan to predict their next two moves.",
    weather: "Ash winds",
  },
  {
    name: "The Silent Fortress",
    scene: "/assets/backgrounds/fortress.jpg",
    hazard: "Signal interference",
    hint: "Inspect the reports. Rejecting a genuine reading costs three actions of advance forecasts.",
    weather: "Static",
  },
  {
    name: "Doomsday",
    scene: "/assets/effects/barrage.jpg",
    hazard: "Closing corridors",
    hint: "The storm takes three passes as the clock runs down. Launch the final evacuation flight.",
    weather: "Eclipse",
  },
];
export const equipment = [
  [
    "Quieter Engine",
    "Movement vibration",
    "3.0",
    "2.0",
    "Reduces the tremor left by each tile of travel.",
  ],
  [
    "Larger Tank",
    "Starting water",
    "100",
    "115",
    "Carry fifteen more units of water into each district.",
  ],
  [
    "Better Sensors",
    "Scan duration",
    "3",
    "5",
    "See projected worm tracks and retain readings longer.",
  ],
  [
    "Water Recycler",
    "Water per delivery",
    "0",
    "+4",
    "Reclaim four water at each delivery, up to tank capacity.",
  ],
  [
    "Decoy",
    "Diversion",
    "0",
    "3 turns",
    "Lure uncommitted worms away for three actions. Once per mission.",
  ],
  [
    "Emergency Lift",
    "Rescues",
    "0",
    "1",
    "Extract the vehicle to base once. All cargo on board is forfeited.",
  ],
];
export const N = 20,
  cell = (x: number, y: number) => y * N + x,
  x = (p: number) => p % N,
  y = (p: number) => Math.floor(p / N),
  distance = (a: number, b: number) =>
    Math.abs(x(a) - x(b)) + Math.abs(y(a) - y(b)),
  base = cell(3, 13);
export const fields = [
  { name: "A", p: cell(6, 5), yield: 12, level: "Low", threshold: 34 },
  { name: "B", p: cell(12, 13), yield: 24, level: "Moderate", threshold: 25 },
  { name: "C", p: cell(16, 6), yield: 40, level: "High", threshold: 18 },
];
export const rocks = [230, 165, 94, 316, 82];
const walls = [
  [
    181, 182, 202, 110, 111, 131, 132, 216, 217, 237, 347, 348, 368, 374, 24,
    78,
  ],
  [
    26, 46, 66, 86, 106, 126, 146, 166, 186, 206, 226, 246, 286, 306, 326, 346,
    102, 103, 191, 192, 193, 194, 195, 196, 197, 235, 255, 275, 315, 335,
  ],
  [
    43, 44, 45, 65, 85, 105, 225, 226, 227, 248, 289, 310, 331, 352, 155, 156,
    175, 176, 195, 257, 277, 297, 113, 114, 134,
  ],
  [
    81, 82, 83, 84, 85, 86, 87, 88, 148, 149, 150, 151, 152, 153, 154, 155, 156,
    188, 208, 228, 248, 288, 308, 328, 332, 352, 372, 235, 236, 237, 238,
  ],
  [
    62, 63, 64, 84, 104, 126, 146, 166, 186, 206, 226, 246, 286, 306, 326, 133,
    153, 173, 193, 213, 233, 253, 293, 313, 333, 353, 76, 77, 78,
  ],
];
export const blocked = new Set(walls[0]);
export const tiles = Array.from({ length: N * N }, (_, i) => i);
export const dailySeed = (date = new Date()) =>
  Number(date.toISOString().slice(0, 10).replaceAll("-", ""));
export function seeded(seed: number) {
  let n = seed | 0;
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
export function scenario(options: Partial<Run> = {}) {
  const cfg = { ...classic, ...options };
  if (cfg.mode === "Classic") Object.assign(cfg, classic);
  if (cfg.mode === "Sandbox") {
    const within = (n: number, min: number, max: number) =>
      Number.isFinite(n) && n >= min && n <= max;
    if (
      !Number.isInteger(cfg.region) ||
      !regions[cfg.region] ||
      !Number.isInteger(cfg.seed) ||
      !within(cfg.seed, 0, 99999999) ||
      !Number.isInteger(cfg.fleet) ||
      !within(cfg.fleet, 1, 6) ||
      !Number.isInteger(cfg.water) ||
      !within(cfg.water, 50, 200) ||
      !Number.isInteger(cfg.worms) ||
      !within(cfg.worms, 0, 3) ||
      !within(cfg.speed, 0.5, 3) ||
      !within(cfg.richness, 0.5, 2)
    )
      throw Error("Invalid sandbox settings");
    cfg.kit = [];
  }
  if (cfg.mode === "Daily")
    Object.assign(cfg, {
      ...classic,
      mode: "Daily",
      seed: cfg.seed,
      region: cfg.seed % 5,
    });
  if (cfg.mode === "Endless") cfg.region = (cfg.sector - 1) % 5;
  if (cfg.mode !== "Sandbox") {
    cfg.worms =
      cfg.region === 2 || (cfg.mode === "Endless" && cfg.sector > 2) ? 2 : 1;
    cfg.water = cfg.kit.includes(1) ? 115 : 100;
  }
  const vanilla = cfg.mode === "Classic",
    r = cfg.region,
    random = seeded(cfg.seed + 1009 * r + 4001 * cfg.sector);
  const wallsNow = new Set(walls[r]);
  const starts = [
    [106, 272, 136],
    [104, 270, 116],
    [144, 251, 116],
    [124, 270, 116],
    [144, 271, 116],
  ][r];
  const pads = [
    [165, 230, 94],
    [164, 248, 74],
    [184, 229, 74],
    [164, 230, 74],
    [184, 231, 74],
  ][r];
  const deposits = fields.map((f, i) => {
    if (vanilla) return { ...f };
    const offset = random() > 0.5 ? 1 : 0;
    const p = starts[i] + offset;
    const pressure =
      cfg.mode === "Endless"
        ? Math.min(6, cfg.difficulty * 2 + Math.floor((cfg.sector - 1) / 2))
        : 0;
    return {
      ...f,
      p,
      yield: Math.round(f.yield * cfg.richness),
      threshold: f.threshold - pressure,
    };
  });
  const safe = vanilla ? [...rocks] : [...pads, 316, 82];
  const corridors = [[267], [266], [267], [268], [266, 273, 167]][r];
  for (const p of [...deposits.map((f) => f.p), ...safe, ...corridors, base])
    wallsNow.delete(p);
  // Keep a continuous line along the central access pass in every generated sector.
  if (!vanilla)
    for (let k = 0; k < 11; k++) {
      const p = Math.floor(random() * 400);
      if (
        (y(p) < 4 || y(p) > 16) &&
        !safe.includes(p) &&
        !deposits.some((f) => distance(f.p, p) < 3)
      )
        wallsNow.add(p);
    }
  const terrain = tiles.map((p) =>
    Math.max(
      0,
      (r === 1 || r === 4 ? 0.28 : 0.97) -
        0.34 * distance(p, r === 1 || r === 4 ? cell(8, 10) : 267),
      0.83 - 0.22 * distance(p, deposits[2].p),
      0.32 - 0.13 * distance(p, deposits[1].p),
      0.12 - 0.06 * distance(p, deposits[0].p),
    ),
  );
  return {
    cfg,
    fields: deposits,
    rocks: safe,
    walls: wallsNow,
    terrain,
    corridors,
    cap: cfg.water,
    passDelay: Math.floor(random() * 3) + 1,
    tracks: Array.from({ length: cfg.worms }, (_, i) => ({
      p: [319, 49, 179][i] + Math.floor(random() * 3) - 1,
      prev: -1,
      cooldown: 0,
      angle: 0,
    })),
    stage: 0,
    closeIn: 0,
    closed: [] as number[],
    depleted: -1,
    blackout: 0,
    diversion: 0,
    used: false,
    incidents: 0,
    correct: 0,
    committed: -1,
    impact: null as null | { p: number; hit: boolean; step: number },
    simulation: false,
  };
}
