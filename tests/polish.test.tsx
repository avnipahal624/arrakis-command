import { it, expect } from "vitest";
import { renderToStaticMarkup as render } from "react-dom/server";
import { confidenceNote, confidenceText } from "../src/basin/telemetry";
import { Run3D, length } from "../src/basin/sim";
import { routeDifference, routeMetrics } from "../src/basin/routes";
import { Plans, Replay } from "../src/basin/Intel";
import { FrameCounter } from "../src/basin/lighting";

it("formats agreement shares before rounding, including the exact 95% boundary", () => {
  for (let i = 0; i <= 1000; i++) {
    const share = i / 1000;
    expect(confidenceText(share)).toBe(
      i > 950 ? "95%+" : Math.round(share * 100) + "%",
    );
  }
  expect(confidenceText(20 / 21)).toBe("95%+");
  expect(confidenceText(0.950000001)).toBe("95%+");
  expect(confidenceText(0.95)).toBe("95%");
});
const noop = () => {};
function plans(s: Run3D) {
  return render(<Plans s={s} follow={noop} manual={noop} close={noop} />);
}
it("caps the visible field and replay confidence and retains the raw prediction", () => {
  const s = new Run3D();
  const prediction = s.predict(2, 0, 0)!;
  expect(prediction.agreement).toBe(1);
  expect(prediction.confidence).toBe(100);
  const html = plans(s);
  expect(html).toContain(confidenceNote);
  expect(html).toContain("95%+ confidence");
  expect(html).not.toContain("100% confidence");
  expect(s.predict(2, 0, 0)).toEqual(prediction);
  s.lastConfidence = prediction.agreement;
  s.frames = [];
  s.capture("Warning");
  expect(render(<Replay s={s} back={noop} />)).toContain(
    "95%+ forecast confidence",
  );
  expect(s.frames[0].warningShare).toBe(1);
});
it("uses identical rounded outbound metrics for the two cards and difference text", () => {
  const s = new Run3D();
  Object.assign(s, s.car);
  const html = plans(s);
  const [fast, safe] = [false, true].map((mode) => {
    const path = s.option(0, mode).path;
    const m = routeMetrics(s, path)!;
    expect(m.distance).toBe(Math.round(length(s, path)));
    expect(m.seconds).toBe(Math.ceil(length(s, path) / s.speedLimit));
    expect(m.water).toBe(Math.ceil(length(s, path) / s.interval));
    expect(m.exposure).toBeGreaterThan(0);
    expect(m.exposure).toBeLessThanOrEqual(100);
    expect(html).toContain(
      m.distance +
        " m · " +
        m.seconds +
        " s · " +
        m.water +
        " water</span><span>" +
        m.exposure +
        "% exposure",
    );
    return m;
  });
  const delta = routeDifference(fast, safe);
  const diff = (n: number) => (n > 0 ? "+" + n : String(n));
  expect(delta).toBe(
    diff(safe.distance - fast.distance) +
      " m · " +
      diff(safe.seconds - fast.seconds) +
      " s · " +
      diff(safe.water - fast.water) +
      " water · " +
      diff(
        Math.round(((safe.exposure - fast.exposure) * 100) / fast.exposure),
      ) +
      "% exposure",
  );
  expect(html).toContain(delta);
  expect(html).not.toMatch(/\bmoves?\b/i);
});
it("handles zero exposure and unreachable tiles without dividing by zero", () => {
  const s = new Run3D();
  const m = routeMetrics(s, [{ x: 0, z: 10 }])!;
  expect(routeDifference(m, m)).toContain("0% exposure change");
  expect(routeDifference(m, { ...m, exposure: 8 })).toContain("from 0% to 8%");
  expect(routeDifference(m, routeMetrics(s, []))).toBe("No passable route.");
});
it("offers Low once per run after a complete slow window without modifying quality", () => {
  const m = new FrameCounter();
  expect(m.visible).toBe(false);
  for (let n = 0; n < 100; n++) expect(m.sample(n * 50)).toBe(false);
  expect(m.sample(5000)).toBe(true);
  expect(m.fps).toBe(20);
  expect(m.average).toBeNull();
  m.reset();
  for (let n = 0; n <= 100; n++) expect(m.sample(6000 + n * 50)).toBe(false);
});
it("ignores pauses, exactly 24 FPS and Low resolution for the prompt", () => {
  const m = new FrameCounter();
  for (let n = 0; n <= 120; n++) expect(m.sample((n * 5000) / 120)).toBe(false);
  expect(m.fps).toBe(24);
  m.sample(6000);
  m.reset();
  expect(m.sample(24000)).toBe(false);
  expect(m.sample(28999)).toBe(false);
  expect(m.sample(29000, true)).toBe(false);
  expect(m.sample(34000, false)).toBe(true);
});
it("accumulates the enabled play intervals only and clears them when hidden", () => {
  const m = new FrameCounter();
  m.sample(0);
  m.sample(1200);
  m.toggle();
  m.sample(1250);
  m.sample(1300);
  m.reset();
  m.sample(15000);
  m.sample(15025);
  expect(m.average).toBe(24);
  m.toggle();
  expect(m.average).toBeNull();
  m.toggle();
  expect(m.average).toBeNull();
});
