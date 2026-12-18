import { expect, it } from "vitest";
import { renderToStaticMarkup as render } from "react-dom/server";
import { Run3D, dock } from "../src/basin/sim";
import { defaults } from "../src/basin/progress";
import {
  commands,
  coaching,
  navigation,
  recommendation,
} from "../src/basin/operations";
import { Manual, Guide, RadarKey } from "../src/basin/FieldGuide";
import { Plans } from "../src/basin/Intel";

function board() {
  const s = new Run3D(defaults());
  Object.assign(s, { x: s.car.x, z: s.car.z });
  s.use();
  return s;
}
const keys = (s: Run3D) => commands(s).map((c) => c.key);
it("coaches a real approach and boarding, counting only play time", () => {
  const s = new Run3D(defaults());
  expect(keys(s)).toEqual(["g"]);
  expect(coaching(s, false, false)?.left).toBe(30);
  s.pilot();
  for (let i = 0; i < 600 && !s.action; i++) s.tick(0.025);
  expect(keys(s)).toEqual(["e"]);
  expect(coaching(s, false, false)?.title).toContain(s.callsign);
  s.use();
  expect(coaching(s, false, false)?.body).toContain("Press M");
  const remaining = coaching(s, false, false)!.left;
  for (const panel of ["map", "pause", "log"] as const) {
    s.open(panel);
    s.tick(31);
    expect(keys(s)).toEqual([]);
    expect(coaching(s, true, false)?.left).toBe(remaining);
  }
  s.open("play");
  expect(coaching(s, true, true)?.title).toBe("Drive manually");
  expect(
    render(<Guide hint={coaching(s, true, false)!} skip={() => {}} />),
  ).toContain("Skip guide");
  s.age = 29.98;
  expect(coaching(s, true, false)?.left).toBe(1);
  s.tick(0.03);
  expect(coaching(s, true, false)).toBeNull();
});
it("shows only usable actions during travel, scanning, mining, combat and return", () => {
  const s = board();
  expect(keys(s)).toEqual(["e", "g", "m", "x"]);
  s.scan();
  expect(keys(s)).not.toContain("x");
  s.pilot();
  expect(commands(s).map((c) => c.label)).toEqual(["Stop route", "Routes"]);
  s.pilot();
  Object.assign(s, { x: s.fields[0].x, z: s.fields[0].z });
  expect(commands(s)[0].label).toBe("Mine spice");
  s.use();
  expect(commands(s)[0].label).toBe("Stop drill");
  expect(keys(s)).toContain("t");
  s.worm = { x: s.x + 106, z: s.z, age: 0, heading: 0, hp: 3 };
  expect(coaching(s, true, false)).toBeNull();
  expect(keys(s)).not.toContain("f");
  s.worm.x = s.x + 105;
  expect(keys(s)).toContain("f");
  s.lure();
  expect(keys(s)).not.toContain("t");
  s.worm = null;
  s.cargo = s.cap;
  s.home();
  expect(keys(s)).not.toContain("r");
  expect(coaching(s, true, false)?.title).toBe("Returning to base");
  s.pilot();
  Object.assign(s, { x: dock.x, z: dock.z });
  expect(commands(s)[0].label).toBe("Unload spice");
  expect(coaching(s, true, false)?.title).toBe("Unload the hold");
});
it("resets old routes and drilling on manual selection and follows the chosen policy on request", () => {
  const s = board();
  Object.assign(s, { x: s.fields[0].x, z: s.fields[0].z });
  s.use();
  expect(s.mining).toBe(true);
  s.open("map");
  navigation(s, 1, "safe");
  expect(s).toMatchObject({
    panel: "play",
    selected: 1,
    auto: false,
    mining: false,
    policy: "safe",
    path: [],
  });
  s.pilot();
  expect(s.auto).toBe(true);
  expect(s.path).toEqual(s.pathFor(s.fields[1], true));
  navigation(s, 2, "fast");
  expect(s).toMatchObject({
    selected: 2,
    auto: false,
    policy: "fast",
    path: [],
  });
});
it("explains the advisor choice and uses the equipped rig's actual dig time and hold", () => {
  const s = new Run3D({ ...defaults(), rig: 2, up: [0, 0, 1, 0, 0] });
  Object.assign(s, { x: dock.x, z: dock.z, riding: true });
  const plan = s.advice()!;
  const reason = recommendation(s, plan);
  expect(reason).toContain(s.fields[plan.i].name);
  expect(reason).toContain(plan.safe ? "safest" : "fastest");
  const noop = () => {};
  const html = render(<Plans s={s} follow={noop} close={noop} manual={noop} />);
  for (const label of [
    reason,
    s.digTime + " s drill cycle",
    "fits " + s.cap + " spice",
    "You are at the depot",
    "% confidence",
    ...s.fields.map((f) => f.name),
  ])
    expect(html).toContain(label);
  s.water = 0;
  expect(recommendation(s, s.advice())).toContain("No field");
  s.cargo = s.cap;
  expect(recommendation(s, s.advice())).toContain("depot");
});
it("explains map icons, vibration and record checks in the manual and legend", () => {
  const manual = render(<Manual />);
  for (const label of [
    "Deliver 200 spice",
    "Watch vibration",
    "Check the records",
    "mismatched hashes",
    "WASD",
  ])
    expect(manual).toContain(label);
  const legend = render(<RadarKey />);
  for (const label of [
    "Rock",
    "Castle wall",
    "Field",
    "Base",
    "Worm zone",
    "You",
  ])
    expect(legend).toContain(label);
});
it("keeps the cargo confirmation accurate after a return starts", () => {
  const s = board();
  Object.assign(s, {
    x: s.fields[0].x,
    z: s.fields[0].z,
    cargo: s.cap - s.fields[0].yield,
  });
  s.use();
  for (let i = 0; i < 100 && s.mining; i++) {
    if (s.panel === "sensor") s.sensor(Math.abs(s.expected - s.reported) <= 4);
    s.tick(0.025);
  }
  expect(s.cargo).toBe(s.cap);
  s.home();
  expect(s.auto).toBe(true);
  expect(s.radio).toContain(s.cap + " spice on board");
  expect(s.message).not.toContain("R to return");
});
