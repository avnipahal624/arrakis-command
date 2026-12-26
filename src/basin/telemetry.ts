import type { Run3D } from "./sim";

export function affordableTrips(water: number, cost: number) {
  return water > 0 && cost > 0 && Number.isFinite(water / cost)
    ? Math.floor(water / cost)
    : 0;
}
export function cargoStatus(cargo: number, cap: number) {
  if (cargo >= cap) return "Full";
  return cargo > cap * 0.8 ? "Near full" : "Loading";
}
export function heartbeatRate(remaining: number, windowSeconds = 9) {
  const fraction = Math.max(
    0,
    Math.min(1, remaining / Math.max(0.001, windowSeconds)),
  );
  return Math.round(150 - 90 * fraction);
}
export function warningRate(s: Run3D) {
  if (s.panel !== "play") return 0;
  if (s.worm) return heartbeatRate(s.eta);
  if (s.pending && s.rollingWarning && s.driveForecast)
    return heartbeatRate(s.driveForecast.earliest, s.lead);
  if (s.pending && s.mining) return heartbeatRate(s.forecast, s.lead);
  return 0;
}
export type Decision = { action: string; amount: number; unit: "s" | "spice" };
export type Marker = Decision & {
  frame: number;
  x: number;
  z: number;
  t: number;
};
export function decisionMarkers(frames: Run3D["frames"]) {
  const result: Marker[] = [];
  frames.forEach((f, frame) => {
    const d = f.decision;
    if (!d || d.amount <= 0 || !Number.isFinite(d.amount)) return;
    const same = result.find(
      (m) => Math.hypot(m.x - f.x, m.z - f.z) < 30 && m.action === d.action,
    );
    if (same) {
      same.amount += d.amount;
      return;
    }
    if (result.length < 3) result.push({ ...d, frame, x: f.x, z: f.z, t: f.t });
  });
  return result;
}

// Apply the ceiling before rounding. 20/21 is already above 95%.
export function confidenceText(share: number) {
  return share > 0.95 ? "95%+" : Math.round(share * 100) + "%";
}
export const confidenceNote =
  "Confidence = how many of 21 simulated sensor readings agree. It is a rule-based estimate, not a trained model.";
