import { useEffect, useRef, useState } from "react";
import {
  Check,
  Rocket,
  LockKeyhole,
  Globe2,
  Map as MapIcon,
} from "lucide-react";
import { regions, clock, START } from "./game";
import type { Profile } from "./profile";
import { Frame, Divider, icons } from "./art";
const locations = [
  [-0.84, -0.31],
  [-0.4, -0.04],
  [0.05, 0.15],
  [0.49, 0.42],
  [0.82, 0.78],
];
const TAU = Math.PI * 2;
// Software rasterization of a textured orthographic globe. Precompute the inverse
// projection once, then rotate sampling longitude without requiring a GPU.
function sphere(canvas: HTMLCanvasElement, img: HTMLImageElement) {
  const tex = document.createElement("canvas");
  tex.width = img.width;
  tex.height = img.height;
  const tx = tex.getContext("2d")!,
    ctx = canvas.getContext("2d")!;
  tx.drawImage(img, 0, 0);
  const src = tx.getImageData(0, 0, img.width, img.height).data;
  const n = canvas.width,
    buffer = ctx.createImageData(n, n),
    out = buffer.data;
  const lookup = new Int32Array(n * n),
    light = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) {
    const x = (2 * ((i % n) + 0.5)) / n - 1,
      y = 1 - (2 * (Math.floor(i / n) + 0.5)) / n;
    const z = Math.sqrt(1 - x * x - y * y);
    if (isNaN(z)) {
      lookup[i] = -1;
      continue;
    }
    lookup[i] =
      Math.floor((0.5 - Math.asin(y) / Math.PI) * img.height) * img.width +
      Math.floor((0.5 + Math.atan2(x, z) / TAU) * img.width);
    light[i] = Math.min(
      1.35,
      0.15 + z * 0.68 + y * 0.77 + x * 0.18 + Math.pow(1 - z, 5) * 0.6,
    );
  }
  return (angle: number) => {
    const shift = Math.round((angle * img.width) / TAU);
    for (let i = 0; i < n * n; i++) {
      const pos = lookup[i];
      if (pos < 0) continue;
      const u = pos % img.width,
        j =
          (pos - u + ((((u + shift) % img.width) + img.width) % img.width)) * 4;
      const k = i * 4,
        l = Math.max(0.12, light[i]);
      out[k] = src[j] * l;
      out[k + 1] = src[j + 1] * l;
      out[k + 2] = src[j + 2] * l + 10;
      out[k + 3] = 255;
    }
    ctx.putImageData(buffer, 0, 0);
  };
}
type Props = {
  p: Profile;
  demo: boolean;
  i: number;
  choose: (i: number) => void;
  brief: () => void;
  garage: () => void;
  back: () => void;
  less: boolean;
};
export function Planet({
  p,
  demo,
  i,
  choose,
  brief,
  garage,
  back,
  less,
}: Props) {
  const [flat, atlas] = useState(false),
    [angle, setAngle] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null),
    draw = useRef<((a: number) => void) | null>(null),
    drag = useRef<number | null>(null),
    frame = useRef(0);
  const available = (j: number) => demo || !j || p.cleared.includes(j - 1);
  useEffect(() => {
    const img = new Image();
    let active = true;
    img.onload = () => {
      if (!active) return;
      try {
        draw.current = sphere(canvas.current!, img);
        draw.current(0);
      } catch {
        atlas(true);
      }
    };
    img.onerror = () => active && atlas(true);
    img.src = "/assets/textures/mars.jpg";
    return () => {
      active = false;
      cancelAnimationFrame(frame.current);
    };
  }, []);
  useEffect(() => {
    draw.current?.(angle);
  }, [angle]);
  function pick(j: number) {
    choose(j);
    cancelAnimationFrame(frame.current);
    const start = performance.now(),
      target = locations[j][0] - 0.05;
    const delta = Math.atan2(
      Math.sin(target - angle),
      Math.cos(target - angle),
    );
    const rotate = (now: number) => {
      const t = less ? 1 : Math.min(1, (now - start) / 480);
      setAngle(angle + delta * (1 - (1 - t) ** 3));
      if (t < 1) frame.current = requestAnimationFrame(rotate);
    };
    frame.current = requestAnimationFrame(rotate);
  }
  const points = locations.map(([lon, lat]) => {
    const a = lon - angle;
    return flat
      ? { x: 50 + lon * 42, y: 64 - lat * 60, visible: true }
      : {
          x: 50 + 50 * Math.cos(lat) * Math.sin(a),
          y: 50 - 50 * Math.sin(lat),
          visible: Math.cos(a) > 0.05,
        };
  });
  const reg = regions[i],
    active = p.checkpoint?.cfg.region === i ? p.checkpoint : null;
  return (
    <main className="planetPage">
      <div className="eclipse" />
      <div
        className="orbit"
        tabIndex={0}
        aria-label="Drag the planet or use left and right keys"
        onKeyDown={(e) => {
          if (["ArrowLeft", "ArrowRight"].includes(e.key))
            pick((i + (e.key === "ArrowRight" ? 1 : 4)) % 5);
        }}
        onPointerDown={(e) => {
          if (flat || (e.target as Element).closest("button")) return;
          cancelAnimationFrame(frame.current);
          drag.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (drag.current !== null) {
            setAngle(angle + (drag.current - e.clientX) * 0.004);
            drag.current = e.clientX;
          }
        }}
        onLostPointerCapture={() => (drag.current = null)}
      >
        <div className="orbitTitle">
          <h1>Campaign</h1>
          <span>Evacuated　{p.cleared.length * 40} / 200</span>
        </div>
        <button className="atlasSwitch" onClick={() => atlas(!flat)}>
          {flat ? <Globe2 size={16} /> : <MapIcon size={16} />}
          {flat ? "Globe" : "Atlas"}
        </button>
        <div className={"planet " + (flat ? "flat" : "")}>
          <canvas ref={canvas} width="960" height="960" />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            {points.map((v, j) =>
              j && v.visible && points[j - 1].visible ? (
                <line
                  key={j}
                  x1={points[j - 1].x}
                  y1={points[j - 1].y}
                  x2={v.x}
                  y2={v.y}
                  stroke="#ffdb86"
                  strokeWidth=".33"
                  strokeDasharray=".1 .9"
                  strokeLinecap="round"
                />
              ) : null,
            )}
          </svg>
          {points.map(
            (v, j) =>
              v.visible && (
                <button
                  key={j}
                  className="marker"
                  aria-label={"Select " + regions[j].name}
                  aria-pressed={j === i}
                  style={{ left: v.x + "%", top: v.y + "%" }}
                  onClick={() => pick(j)}
                >
                  0{j + 1}
                  {p.cleared.includes(j) ? (
                    <span>
                      <Rocket size={13} />
                      <Check size={14} />
                    </span>
                  ) : !available(j) ? (
                    <LockKeyhole size={14} />
                  ) : (
                    <span>◆</span>
                  )}
                </button>
              ),
          )}
        </div>
        <div className="missionList">
          {regions.map((r, j) => (
            <button
              key={j}
              aria-pressed={i === j}
              title={r.name}
              aria-label={"Mission " + (j + 1) + " " + r.name}
              onClick={() => pick(j)}
            >
              0{j + 1}
              {!available(j) ? (
                <LockKeyhole size={13} />
              ) : p.best[j] ? (
                " · " + p.best[j]
              ) : (
                ""
              )}
            </button>
          ))}
        </div>
        <button className="back" onClick={back}>
          Back
        </button>
        <button className="garageNav" onClick={garage}>
          Garage
        </button>
      </div>
      <Frame extra="dossier">
        <img className="vista" src={reg.scene} alt="" />
        <div className="eyebrow">
          Mission 0{i + 1} · {active ? "Resume" : reg.hazard}
        </div>
        <h2>{reg.name}</h2>
        <Divider />
        <p>
          {reg.hint}
          {p.checkpoint && !active && available(i) && (
            <strong className="replaceNote">
              {" "}
              Starting here replaces your checkpoint in{" "}
              {regions[p.checkpoint.cfg.region].name}.
            </strong>
          )}
        </p>
        <div className="stats">
          {[
            200 - (active?.score ?? 0) + " spice",
            clock(active?.remaining ?? START),
            (active?.water ?? (p.kit.includes(1) ? 115 : 100)) + " water",
            (active?.lives ?? 3) + " harvesters",
          ].map((label, j) => (
            <div key={j}>
              {icons[j]}
              <strong>{label}</strong>
            </div>
          ))}
        </div>
        {available(i) ? (
          <button className="primary" onClick={brief}>
            {p.checkpoint?.cfg.region === i
              ? "Resume checkpoint"
              : p.cleared.includes(i)
                ? "Replay district"
                : "View briefing"}
          </button>
        ) : (
          <p className="locked">Complete {regions[i - 1].name} to unlock.</p>
        )}
      </Frame>
    </main>
  );
}
