// Manual smoke check for the Vite dev server, also runnable with ?renderer=cpu.
// Use fixed poses and the actual expedition renderer, with no running clock.
import { createWorld } from "../src/basin/world";
import { Run3D, dock } from "../src/basin/sim";
import { defaults } from "../src/basin/progress";
const [back, canvas, front] = Array.from(document.querySelectorAll("canvas"));
const message = document.querySelector("output")!;
const errors = document.querySelector("pre")!;
const log = console.error;
console.error = (...args) => {
  errors.textContent += args.join(" ") + "\n";
  log(...args);
};
const s = new Run3D(defaults(), () => 0.43);
const init = () => createWorld(canvas, back, front, s);
let view = init();
const [approach, gate, depot, desert, spice, quality, restart] = Array.from(
  document.querySelectorAll("button"),
);
function frame() {
  view.draw(1 / 60);
  const gl = canvas.getContext("webgl2");
  if (gl?.getError()) throw Error("WebGL frame failed");
  message.textContent =
    view.rendererName +
    " / " +
    (s.profile.low ? "Low" : "High") +
    " / " +
    canvas.width +
    "×" +
    canvas.height;
}
function pose(x: number, z: number, driving = false) {
  s.x = x;
  s.z = z;
  s.riding = driving;
  s.cargo = driving ? 65 : 0;
  s.age = 10;
  view.center();
  frame();
}
approach.onclick = () => pose(0, -34);
gate.onclick = () => pose(0, -6);
depot.onclick = () => pose(0, dock.z, true);
desert.onclick = () => pose(0, 109, true);
spice.onclick = () => pose(s.fields[0].x, s.fields[0].z - 14, true);
quality.onclick = () => {
  s.profile.low = !s.profile.low;
  frame();
};
restart.onclick = () => {
  view.dispose();
  view = init();
  frame();
};
window.addEventListener("resize", frame);
pose(0, -6);
