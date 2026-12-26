import { dist, type Run3D } from "./sim";

export const guideSeconds = 30;

// Only live play advances age. All route, audit and pause screens freeze it.
export function coaching(s: Run3D, planned: boolean, manual: boolean) {
  const left = Math.ceil(guideSeconds - s.age);
  if (left <= 0 || s.worm) return null;
  const card = (title: string, body: string) => ({ title, body, left });
  if (!s.riding) {
    if (s.action)
      return card(
        "Board " + s.callsign,
        "Press E to board. The five-minute timer starts on board.",
      );
    if (s.auto)
      return card(
        "Cross the courtyard",
        "Follow the yellow marker. Press E when you reach the rig.",
      );
    return card(
      "Reach your rig",
      "Walk with WASD or press G to follow the marker. Drag to look around.",
    );
  }
  if (s.auto && s.selected < 0)
    return card(
      "Returning to base",
      "Follow the blue depot marker. Check the manifest on arrival.",
    );
  if (s.near && s.cargo)
    return card(
      "Unload the hold",
      "Press E to deliver. Check the manifest for mismatched hashes.",
    );
  if (s.cargo === s.cap || (s.selected < 0 && !s.near))
    return card(
      "Protect your cargo",
      "Press R to return. Deliver at the depot before the storm.",
    );
  if (s.mining)
    return card(
      "Watch vibration",
      "Press E to stop drilling. At worm sign, hold F to defend the rig.",
    );
  if (s.action === "Mine spice")
    return card(
      "Start the drill",
      "Press E to mine. A dig costs 2 water. Watch the vibration gauge.",
    );
  if (manual && !s.auto && Math.abs(s.speed) < 1)
    return card(
      "Drive manually",
      "Press W to drive, S to reverse and A or D to steer. Space brakes.",
    );
  if (s.auto || manual || Math.abs(s.speed) > 1) {
    if (!s.scans.length)
      return card(
        "Scan the sand",
        "Press X to reveal nearby terrain and improve the forecast.",
      );
    if (!s.sensorSeen)
      return card(
        "Cross-check the sensor",
        "Compare the readings. Reject a difference over 4 percentage points.",
      );
    return card(
      "Reach the field",
      "Follow the diamond. Press E to mine when the field is in range.",
    );
  }
  if (!planned)
    return card(
      "Plan the first trip",
      "Press M to compare the fastest and safest routes. Check the water cost.",
    );
  return card(
    "Leave the depot",
    "Press G to follow your route or use WASD to drive.",
  );
}

export type Command = { key: string; label: string; primary: boolean };
export function commands(s: Run3D) {
  const rows: Command[] = [];
  const show = (key: string, label: string, primary = false) =>
    rows.push({ key, label, primary });
  if (s.panel !== "play") return rows;
  const canExit = !s.auto && !s.worm && Math.abs(s.speed) <= 2;
  if (s.action && (s.action !== "Exit vehicle" || canExit))
    show("e", s.action, s.action !== "Exit vehicle" && !s.worm);
  if (!s.riding) {
    if (!s.action) show("g", s.auto ? "Stop route" : "Walk to rig", !s.auto);
    return rows;
  }
  // Keep the held fire control mounted between shots.
  if (s.worm && dist(s, s.worm) <= 105)
    show(
      "f",
      s.config.pulseCost > 1
        ? "Fire pulse · " + s.config.pulseCost + " water"
        : "Fire pulse",
      true,
    );
  if (
    s.z >= 75 &&
    s.thumpers > 0 &&
    !s.decoy &&
    (s.worm || s.pending || s.mining || s.heat >= 35)
  )
    show("t", "Thumper ×" + s.thumpers);
  if (s.auto) show("g", "Stop route");
  else if (
    !s.mining &&
    s.selected >= 0 &&
    s.stocks[s.selected] > 0 &&
    s.cargo < s.cap &&
    dist(s, s.destination) >= 17
  )
    show("g", "Follow route", s.near && !s.worm);
  show("m", "Routes");
  if (!s.scanTime) show("x", "Scan");
  if (!s.near && !(s.auto && s.selected < 0))
    show("r", "Return", !s.worm && (s.cargo === s.cap || s.selected < 0));
  return rows;
}

export function navigation(s: Run3D, idx: number, policy: Run3D["policy"]) {
  if (s.mining) s.use();
  s.cancelOrders();
  s.choose(idx);
  s.policy = policy;
  s.open("play");
}

type Plan = ReturnType<Run3D["option"]>;
export function recommendation(s: Run3D, plan: Plan | undefined) {
  if (!plan)
    return s.cargo
      ? "Return to the depot to deliver your cargo."
      : "No field fits the remaining time and water.";
  const name = s.fields[plan.i].name;
  return `The ${plan.safe ? "safest" : "fastest"} route to ${name} gives the most spice per unit of water after allowing for risk.`;
}
