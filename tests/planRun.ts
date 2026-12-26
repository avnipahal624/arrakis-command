import { Run3D } from "../src/basin/sim";
import { defaults } from "../src/basin/progress";
import { itineraries, selectPlans, type Priority } from "../src/basin/planning";

// Exercise ordinary actions. The audit is solved from the displayed hashes.
export function playPlan(area = 0, priority: Priority = "water") {
  const s = new Run3D({ ...defaults(), area }, () => 0.43, "gate");
  s.pilot();
  let launched = false;
  for (let n = 0; n < 14000; n++) {
    s.tick(0.025);
    if (s.panel === "sensor") s.sensor(Math.abs(s.expected - s.reported) <= 4);
    if (s.panel === "audit") {
      const suspect = s.ledger.rows
        .slice(-8)
        .find((r) => r.e.hash.slice(0, 12) !== r.computed.slice(0, 12));
      if (!suspect) throw Error("No visible mismatch");
      s.audit(suspect.e.id);
    }
    if (s.panel !== "play") break;
    if (!s.riding && s.action) s.use();
    if (!s.riding) continue;
    if (!launched) {
      s.open("strategy");
      const choice = selectPlans(s, itineraries(s), 0)[priority];
      if (!choice || !s.dispatch(choice, 0, priority))
        throw Error("No viable plan");
      launched = true;
    }
    if (s.worm) s.attack();
    if (s.auto || s.mining) continue;
    if (s.cargo) s.home();
    else if (s.field >= 0) s.use();
    else if (s.near && s.leg) s.pilot();
    else break;
  }
  return s;
}
