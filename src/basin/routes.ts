import { length, type Point, type Run3D } from "./sim";

// Price the outbound leg, including tile previews. Average the existing
// 0–1 exposure samples across the leg, independently of its path length.
export function routeMetrics(s: Run3D, path: Point[]) {
  if (!path.length) return null;
  const metres = length(s, path);
  const mean = path.reduce((sum, p) => sum + s.exposure(p), 0) / path.length;
  return {
    distance: Math.round(metres),
    seconds: Math.ceil(metres / s.speedLimit),
    water: Math.ceil(metres / s.interval),
    exposure: Math.round(1000 * mean) / 10,
  };
}
type Metrics = ReturnType<typeof routeMetrics>;
const signed = (n: number) => (n > 0 ? "+" + n : String(n));
export function routeDifference(fast: Metrics, safe: Metrics) {
  if (!fast || !safe) return "No passable route.";
  const exposure = fast.exposure
    ? signed(
        Math.round((100 * (safe.exposure - fast.exposure)) / fast.exposure),
      ) + "% exposure"
    : safe.exposure
      ? "exposure rises from 0% to " + safe.exposure + "%"
      : "0% exposure change";
  return [
    signed(safe.distance - fast.distance) + " m",
    signed(safe.seconds - fast.seconds) + " s",
    signed(safe.water - fast.water) + " water",
    exposure,
  ].join(" · ");
}
