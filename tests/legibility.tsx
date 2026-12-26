// Open /tests/legibility.html on the Vite development server.
// Runs the actual components in sized frames with the game's fonts and CSS.
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow/latin-500.css";
import "../src/basin/Basin";
import { Run3D } from "../src/basin/sim";
import { Plans, Ledger } from "../src/basin/Intel";

const host = document.querySelector<HTMLElement>("#root")!;
import { Strategy, Report } from "../src/basin/Strategy";
import { playPlan } from "./planRun";
const cases = ["strategy", "report", "map", "audit", "log"] as const;
function populate(panel: (typeof cases)[number]) {
  const s = panel === "report" ? playPlan() : new Run3D(undefined, () => 0.2);
  if (panel !== "report") Object.assign(s, s.car);
  if (panel === "audit" || panel === "log") {
    // A full history must scroll only inside the entries pane.
    for (let n = 0; n < 32; n++) s.log("Scan", "Terrain sweep");
    for (let i = 1; i <= 5; i++) {
      s.water -= 2;
      s.cargo = i * 20;
      s.log("Extract", "+20 spice · −2 water");
    }
    s.log("Water", "90 remaining");
    s.unload();
    s.verify();
    if (panel === "log") s.open("log");
  }
  const noop = () => {};
  flushSync(() =>
    createRoot(host).render(
      <main className="wgwind wglive">
        <div className={"veil wg" + panel}>
          <section>
            {panel === "strategy" ? (
              <Strategy s={s} back={noop} follow={noop} />
            ) : panel === "report" ? (
              <Report s={s} back={noop} />
            ) : panel === "map" ? (
              <Plans s={s} follow={noop} close={noop} manual={noop} />
            ) : (
              <Ledger s={s} back={noop} />
            )}
          </section>
        </div>
      </main>,
    ),
  );
}
function check(doc: Document) {
  const view = doc.defaultView!;
  const panel = doc.querySelector<HTMLElement>(".veil")!;
  const errors: string[] = [];
  const walk = doc.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
  let min = Infinity;
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const el = node.parentElement!;
    const message = node.textContent?.trim();
    if (!message || el.closest(".srOnly") || !el.getClientRects().length)
      continue;
    const style = view.getComputedStyle(el);
    if (style.visibility === "hidden" || style.opacity === "0") continue;
    const size = parseFloat(style.fontSize);
    min = Math.min(min, size);
    const decision = el.closest(
      ".beacon, .entries, .units, .surveyHint, .paths, .reason, .advice, .choices, .auditHead, .row",
    );
    const minimum = decision && !el.matches(".choices em") ? 18 : 16;
    if (size < minimum) errors.push(message + " at " + size + "px");
    const range = doc.createRange();
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) {
      if (
        r.left < -1 ||
        r.right > view.innerWidth + 1 ||
        r.top < -1 ||
        (r.bottom > view.innerHeight + 1 && !el.closest(".wglog .entries"))
      )
        errors.push(message + " outside viewport");
    }
  }
  if (!isFinite(min)) errors.push("no rendered text");
  for (const el of panel.querySelectorAll<HTMLElement>(
    "button, .surveyPlate, .routeInfo, .entries, section",
  )) {
    if (el.scrollWidth > el.clientWidth + 1 && !el.matches(".beacon"))
      errors.push(el.className + " horizontal overflow");
  }
  if (panel.scrollHeight > panel.clientHeight + 1) errors.push("page scroll");
  if (errors.length) throw Error(errors.join(", "));
  return min;
}
async function run() {
  for (const [width, height] of [
    [1280, 720],
    [1440, 900],
  ])
    for (const name of cases) {
      const frame = document.createElement("iframe");
      frame.width = String(width);
      frame.height = String(height);
      frame.src = "?screen=" + name;
      const ready = new Promise<void>(
        (resolve) => (frame.onload = () => resolve()),
      );
      document.body.appendChild(frame);
      await ready;
      const doc = frame.contentDocument!;
      await doc.fonts.ready;
      const size = check(doc);
      host.append(
        name + " " + width + " × " + height + " minimum " + size + "px",
        document.createElement("br"),
      );
      frame.remove();
    }
  host.prepend("PASS", document.createElement("br"));
}
const screen = new URLSearchParams(location.search).get("screen");
const panel = cases.find((p) => p === screen);
if (panel) populate(panel);
else
  void run().catch((e) => {
    host.prepend("FAIL " + e.message, document.createElement("br"));
    throw e;
  });
