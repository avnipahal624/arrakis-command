import { award, reward, type Profile } from "./progress";
import type { Run3D } from "./sim";

export const historyLimit = 60;
type Change =
  | "Profile created"
  | "Logged in"
  | "Logged out"
  | "Profile updated"
  | "Password changed"
  | "Campaign reset";
type Result = {
  won: boolean;
  cause: string;
  area: number;
  rig: number;
  crew: number;
  spice: number;
  water: number;
  seconds: number;
  xp: number;
  credits: number;
  hits: number;
  alarms: number;
  forgeries: number;
};
export type Activity = { at: number } & (
  { event: Change } | { event: "Expedition"; result: Result }
);
export type PlayerInfo = {
  displayName?: string;
  badge?: number;
  activity?: Activity[];
};

function record(p: Profile, entry: Activity): Profile {
  return {
    ...p,
    activity: [entry, ...(p.activity ?? [])].slice(0, historyLimit),
  };
}
export function accountEvent(p: Profile, event: Change): Profile {
  return record(p, { event, at: Date.now() });
}
export function finishCampaign(p: Profile, s: Run3D): Profile {
  const won = s.panel === "won";
  const { xp, credits } = reward(s);
  return record(award(p, { xp, credits }, won), {
    event: "Expedition",
    at: Date.now(),
    result: {
      won,
      cause: s.lost,
      area: s.profile.area,
      rig: s.profile.rig,
      crew: s.profile.crew,
      spice: s.bank,
      water: Math.max(0, s.water),
      seconds: 300 - s.time,
      xp,
      credits,
      hits: s.hit,
      alarms: s.miss,
      forgeries: s.forgeries,
    },
  });
}
export const filters = ["All", "Expeditions", "Account"] as const;
export function historyFor(p: Profile, filter: (typeof filters)[number]) {
  return (p.activity ?? []).filter(
    (item) =>
      filter === "All" ||
      (item.event === "Expedition") === (filter === "Expeditions"),
  );
}
