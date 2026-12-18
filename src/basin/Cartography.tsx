import { useEffect, useRef, useState, useMemo } from "react";
import {
  LockKeyhole,
  Layers,
  Route,
  Flame,
  Check,
  Navigation,
  Mountain,
  Flag,
  Droplet,
  Wind,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { height, clamp } from "./sim";
import { regions, level, type Profile } from "./progress";
import "./maps.css";

// The overview is a schematic relief. The survey samples the same elevation
// function as the driveable surface. Both share the same north-west lighting.
function noise(x: number, y: number) {
  function hash(a: number, b: number) {
    let v = Math.imul(a, 1597334677) ^ Math.imul(b, 3812015801);
    v = Math.imul(v ^ (v >>> 16), 0x45d9f3b);
    return ((v ^ (v >>> 16)) >>> 0) / 2147483648 - 1;
  }
  const i = Math.floor(x),
    j = Math.floor(y);
  let a = x - i,
    b = y - j;
  a *= a * (3 - 2 * a);
  b *= b * (3 - 2 * b);
  return (
    (1 - b) * ((1 - a) * hash(i, j) + a * hash(i + 1, j)) +
    b * ((1 - a) * hash(i, j + 1) + a * hash(i + 1, j + 1))
  );
}
function elevation(x: number, y: number) {
  const warp = noise(4 * x, 4 * y);
  let u = x * 4.7 + 0.4 * noise(6 * x, 4 * y),
    v = y * 4.1 + 0.44 * warp,
    ridge = 0;
  for (let k = 0, amp = 1; k < 7; k++, amp *= 0.51) {
    ridge += amp * (1 - Math.abs(noise(u, v))) ** 3;
    const a = u * 1.64 - v * 1.17;
    v = u * 1.17 + v * 1.64;
    u = a;
  }
  const ranges =
    0.5 + 0.5 * Math.sin(x * 15 + y * 10 + warp * 3 + 2 * noise(7 * x, 7 * y));
  const dune = Math.sin(
    x * 177 + y * 84 + 12 * warp + 4 * noise(12 * x, 10 * y),
  );
  return (
    ridge * (0.15 + 0.85 * ranges) + 0.05 * dune * (1 - ranges) + 0.16 * warp
  );
}
const relief = new Map<boolean, HTMLCanvasElement>();
function paint(survey: boolean) {
  const cached = relief.get(survey);
  if (cached) return cached;
  const c = document.createElement("canvas"),
    ctx = c.getContext("2d")!;
  const w = (c.width = survey ? surveyFrame.width : 800),
    h = (c.height = survey ? surveyFrame.height : 625);
  const image = ctx.createImageData(w, h),
    pixels = image.data,
    values = new Float32Array(w * h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      values[j * w + i] = survey
        ? height(i - surveyFrame.half, surveyFrame.top - j) / 13
        : elevation(i / w, j / h);
    }
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const n = j * w + i,
        z = values[n],
        a = i ? values[n - 1] : z,
        b = j ? values[n - w] : z;
      const x = i / w,
        y = j / h;
      const light = clamp((2 * z - a - b) * (survey ? 11 : 8), -0.78, 1.25);
      const contour =
        Math.floor(z * 9) !== Math.floor(a * 9) ||
        Math.floor(z * 9) !== Math.floor(b * 9);
      const grain = noise(i * 1.22, j * 1.25) * 6;
      const shade = 1 - 0.4 * Math.hypot(x - 0.48, y - 0.48);
      const intensity =
        (survey ? 64 + z * 18 : reliefTone(z, x, y)) * (1 + light) * shade +
        grain +
        (contour ? (survey ? 30 : 9) : 0);
      const cool = survey
        ? 0.71
        : clamp((x - y) * 1.5 + 0.06 + noise(6 * x, 5 * y) * 0.33, 0, 1);
      pixels[n * 4] = 12 + intensity * (1.24 - 0.55 * cool);
      pixels[n * 4 + 1] = 18 + intensity * (0.81 + 0.04 * cool);
      pixels[n * 4 + 2] = 19 + intensity * (0.45 + 0.51 * cool);
      pixels[n * 4 + 3] = 255;
    }
  ctx.putImageData(image, 0, 0);
  relief.set(survey, c);
  return c;
}
function reliefTone(z: number, x: number, y: number) {
  return 62 + z * 46 + 16 * Math.sin(8 * x + 5 * y);
}
export function Relief({ survey = false }: { survey?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const dest = ref.current!,
      source = paint(survey);
    dest.width = source.width;
    dest.height = source.height;
    dest.getContext("2d")!.drawImage(source, 0, 0);
  }, [survey]);
  return <canvas ref={ref} aria-hidden="true" className="landform" />;
}
export function North() {
  return (
    <div className="north" aria-hidden="true">
      N
      <svg viewBox="0 0 32 38">
        <path fill="currentColor" d="M16 0 3 36 16 28Z" />
        <path fill="currentColor" opacity=".45" d="M16 0 29 36 16 28Z" />
      </svg>
    </div>
  );
}
const sites = [
  [14, 72],
  [21, 43],
  [39, 63],
  [39, 18],
  [57, 38],
  [76, 14],
  [86, 42],
  [71, 72],
  [50, 83],
];
const trails = [
  "M14 72 C9 54 27 62 21 43",
  "M21 43 C30 43 29 56 39 63",
  "M39 63 C54 45 30 35 39 18",
  "M39 18 C53 14 52 27 57 38",
  "M57 38 C63 26 73 32 76 14",
  "M76 14 C83 20 90 26 86 42",
  "M86 42 C89 60 76 54 71 72",
  "M71 72 C62 71 61 85 50 83",
];
const icons = [
  Flag,
  TriangleAlert,
  Droplet,
  Mountain,
  ShieldCheck,
  Wind,
  Layers,
  Route,
  Flame,
];
export const surveyFrame = { width: 990, height: 865, top: 768, half: 495 };
export const surveyView = `-${surveyFrame.half} -${surveyFrame.top} ${surveyFrame.width} ${surveyFrame.height}`;
export function Regions({
  p,
  save,
}: {
  p: Profile;
  save: (change: Partial<Profile>) => void;
}) {
  const lvl = level(p),
    [preview, highlight] = useState<number | null>(null);
  const focus = preview ?? p.area;
  return (
    <>
      <div className="mapTitle">
        <h2>World map</h2>
        <div>
          Level {lvl}
          <progress value={p.xp % 150} max={150} />
          {150 - (p.xp % 150)} XP to next level
        </div>
      </div>
      <div className="worldLayout">
        <div className="worldPlate">
          <Relief />
          <div className="geoGrid" />
          <North />
          <svg
            className="trails"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {trails.map((d, i) => (
              <g key={i}>
                <path
                  d={d}
                  stroke="#171612"
                  strokeWidth="4"
                  opacity=".55"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d={d}
                  vectorEffect="non-scaling-stroke"
                  stroke={i + 2 <= lvl ? "#ffc26c" : "#eedbb9"}
                  strokeWidth="2"
                  strokeDasharray={i + 2 <= lvl ? "" : "5 6"}
                />
              </g>
            ))}
          </svg>
          {regions.map(([name, , l], i) => {
            const locked = l > lvl,
              active = p.area === i;
            return (
              <button
                key={name}
                className={"station " + (focus === i ? "lit" : "")}
                style={{ left: sites[i][0] + "%", top: sites[i][1] + "%" }}
                aria-label={name + (locked ? " unlocks at level " + l : "")}
                aria-pressed={active}
                aria-disabled={locked}
                onMouseEnter={() => highlight(i)}
                onMouseLeave={() => highlight(null)}
                onFocus={() => highlight(i)}
                onBlur={() => highlight(null)}
                onClick={() => {
                  if (!locked) save({ area: i });
                  highlight(i);
                }}
              >
                <strong>
                  {locked ? (
                    <LockKeyhole />
                  ) : p.cleared.includes(i) ? (
                    <Check />
                  ) : (
                    "0" + (i + 1)
                  )}
                </strong>
                <span>{name}</span>
              </button>
            );
          })}
          <div className="mapKey">
            <i />
            Selected <LockKeyhole />
            Locked <Check />
            Cleared
          </div>
        </div>
        <div className="regionList">
          {regions.map(([name, detail, l, color], i) => {
            const locked = l > lvl,
              Icon = icons[i];
            return (
              <button
                key={name}
                className={focus === i ? "lit" : ""}
                aria-disabled={locked}
                aria-pressed={p.area === i}
                onMouseEnter={() => highlight(i)}
                onMouseLeave={() => highlight(null)}
                onFocus={() => highlight(i)}
                onBlur={() => highlight(null)}
                onClick={() => {
                  if (!locked) save({ area: i });
                  highlight(i);
                }}
              >
                <Icon style={{ color }} />
                <div>
                  <b>{name}</b>
                  <span>{detail}</span>
                </div>
                <em>
                  {locked ? (
                    <>
                      <LockKeyhole />
                      Level {l}
                    </>
                  ) : p.area === i ? (
                    <>
                      <Navigation />
                      Selected
                    </>
                  ) : p.cleared.includes(i) ? (
                    <>
                      <Check />
                      Cleared
                    </>
                  ) : (
                    "Open"
                  )}
                </em>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

import type { Point, Run3D } from "./sim";
import { dock, dist, bounds } from "./sim";
import { Diamond, House, Navigation2, BrickWall, Waves } from "lucide-react";

function trail(origin: Point, points: Point[]) {
  return [origin, ...points].map((p) => p.x + "," + -p.z).join(" ");
}
export function Survey({
  s,
  a,
  b,
  field,
  goal,
  inspect,
  select,
}: {
  s: Run3D;
  a: Point[];
  b: Point[];
  field: number;
  goal: Point | null;
  inspect: (p: Point) => void;
  select: (i: number) => void;
}) {
  const blind = s.storm > 0 && s.profile.area === 5;
  const targets = [...s.fields, dock];
  const heat = useMemo(() => {
    const cells = [];
    for (let x = -bounds.side; x <= bounds.side; x += 16)
      for (let z = 72; z <= bounds.north; z += 16) {
        const p = { x, z };
        if (s.known(p) && s.exposure(p) > 0.02)
          cells.push({ ...p, risk: s.exposure(p) });
      }
    return cells;
  }, [s]);
  return (
    <>
      <div className="surveyPlate">
        <Relief survey />
        <svg
          className="survey"
          viewBox={surveyView}
          aria-label="Route survey. Select a field or inspect a tile."
          onClick={(e) => {
            if (blind) return;
            const svg = e.currentTarget,
              pt = svg.createSVGPoint();
            pt.x = e.clientX;
            pt.y = e.clientY;
            const q = pt.matrixTransform(svg.getScreenCTM()!.inverse());
            if (
              Math.abs(q.x) > bounds.side ||
              q.y < -bounds.north ||
              q.y > -bounds.south
            )
              return;
            inspect({
              x: Math.round(q.x / 8) * 8,
              z: -Math.round(q.y / 8) * 8,
            });
          }}
        >
          <defs>
            <pattern
              id="surveyGrid"
              width="50"
              height="50"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M0 50V0H50"
                stroke="#fff"
                strokeWidth="1"
                opacity=".24"
                fill="none"
              />
            </pattern>
            <pattern
              id="wallHatch"
              width="14"
              height="14"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(32)"
            >
              <rect width="14" height="14" fill="#6e5640" />
              <path d="M0 0V14" stroke="#c1a477" strokeWidth="4" />
            </pattern>
            <mask id="unseen">
              <rect
                x={-surveyFrame.half}
                y={-surveyFrame.top}
                width={surveyFrame.width}
                height={surveyFrame.height}
                fill="white"
              />
              <rect
                x={-bounds.side}
                y="-72"
                width={bounds.side * 2}
                height="132"
                fill="black"
              />
              {[...s.explored, s].map((v, i) => (
                <circle key={i} cx={v.x} cy={-v.z} r="42" fill="black" />
              ))}
              {s.scans.map((v, i) => (
                <circle key={i} cx={v.x} cy={-v.z} r={s.radius} fill="black" />
              ))}
            </mask>
            <radialGradient id="dangerZone">
              <stop stopColor="#ff5221" />
              <stop offset="1" stopColor="#ff5221" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="ridge" x2=".6" y2="1">
              <stop stopColor="#bdad95" />
              <stop offset=".5" stopColor="#837462" />
              <stop offset="1" stopColor="#433d38" />
            </linearGradient>
          </defs>
          <rect
            x={-surveyFrame.half}
            y={-surveyFrame.top}
            width={surveyFrame.width}
            height={surveyFrame.height}
            fill="#06131b"
            opacity=".51"
            mask="url(#unseen)"
          />
          <rect
            x={-bounds.side}
            y={-bounds.north}
            width={bounds.side * 2}
            height={bounds.north - bounds.south}
            fill="url(#surveyGrid)"
            stroke="#efe5c8"
            strokeOpacity=".36"
            strokeDasharray="4 6"
          />
          {!blind && (
            <>
              {!s.storm &&
                heat.map(({ x, z, risk }, i) => (
                  <circle
                    key={i}
                    cx={x}
                    cy={-z}
                    r="28"
                    opacity={risk * 0.68}
                    fill="url(#dangerZone)"
                  />
                ))}
              <path
                d="M-456 -68H-12V-51H-21V-12H-12V6H-456Z M456 -68H12V-51H21V-12H12V6H456Z"
                fill="url(#wallHatch)"
                stroke="#b49a76"
                strokeWidth="2"
              />
              {s.barriers.map(([x, z, r], i) => (
                <g
                  key={i}
                  transform={`translate(${x} ${-z}) scale(${r / 20})`}
                  opacity={s.known({ x, z }) ? 1 : 0.67}
                >
                  <circle
                    r="20"
                    fill="#171a1e"
                    stroke="#cfc8af"
                    strokeWidth="1.1"
                  />
                  <path
                    d="M-18 5 -12 -13 3 -19 15 -9 19 4 8 16 -10 15Z"
                    fill="url(#ridge)"
                  />
                  <path
                    d="M-18 5 -3 -7 3 -19 7 0 19 4 7 12 -2 1Z"
                    fill="#292626"
                    opacity=".66"
                  />
                </g>
              ))}
              {s.worm && (
                <g transform={`translate(${s.worm.x} ${-s.worm.z})`}>
                  <circle r="68" fill="url(#dangerZone)" />
                  <circle
                    r="42"
                    fill="none"
                    stroke="#ff7556"
                    strokeDasharray="5 6"
                    strokeWidth="2"
                  />
                  <path
                    d="M-18 7 Q-10 -16 0 0 T18 -9"
                    fill="none"
                    stroke="#ffb18a"
                    strokeWidth="7"
                  />
                </g>
              )}
              {[b, a].map(
                (route, k) =>
                  !!route.length && (
                    <g
                      key={k}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      fill="none"
                    >
                      <polyline
                        points={trail(s, route)}
                        stroke="#0d171d"
                        strokeWidth={k ? 8 : 11}
                        strokeDasharray={k ? "10 12" : undefined}
                      />
                      <polyline
                        points={trail(s, route)}
                        stroke={k ? "#ffd173" : "#61ece7"}
                        strokeWidth={k ? 5 : 7}
                        strokeDasharray={k ? "10 12" : undefined}
                      />
                    </g>
                  ),
              )}
              {s.decoy && (
                <circle cx={s.decoy.x} cy={-s.decoy.z} r="10" fill="#eee" />
              )}
              {goal && (
                <g
                  transform={`translate(${goal.x} ${-goal.z})`}
                  stroke={a.length ? "#fff" : "#ff7a57"}
                  fill="none"
                  strokeWidth="3"
                >
                  <circle r="16" />
                  <path d="M0 -27V-8 M0 27V8 M-27 0H-8M27 0H8" />
                </g>
              )}
              <path
                d="M0 -18 L12 12 L0 7 L-12 12Z"
                fill="white"
                stroke="#06161c"
                strokeWidth="3"
                transform={`translate(${s.x} ${-s.z}) rotate(${(s.yaw * 180) / Math.PI})`}
              />
            </>
          )}
        </svg>
        <North />
        {blind ? (
          <div className="blackout">Radar offline · {s.storm} actions left</div>
        ) : (
          <>
            {targets.map((t, k) => {
              const depot = k === 3,
                i = depot ? -1 : k,
                here = dist(s, t) < 22;
              return (
                <button
                  key={i}
                  aria-label={"Select " + t.name}
                  aria-pressed={!goal && i === field}
                  className={
                    "beacon " +
                    (depot ? "depot " : "") +
                    (here ? "here " : "") +
                    (!depot && !s.stocks[i] ? "empty" : "")
                  }
                  style={{
                    left:
                      (100 * (t.x + surveyFrame.half)) / surveyFrame.width +
                      "%",
                    top:
                      (100 * (surveyFrame.top - t.z)) / surveyFrame.height +
                      "%",
                  }}
                  onClick={() => select(i)}
                >
                  <strong>{!here && (depot ? <House /> : <Diamond />)}</strong>
                  <span>
                    {t.name}
                    {here ? " · You" : ""}
                  </span>
                </button>
              );
            })}
            <div
              className="ruler"
              style={{ width: 10000 / surveyFrame.width + "%" }}
            >
              100 m
            </div>
          </>
        )}
      </div>
      <div className="surveyKey">
        <span>
          <Diamond />
          Spice
        </span>
        <span>
          <House />
          Depot
        </span>
        <span>
          <Mountain />
          Rock
        </span>
        <span>
          <BrickWall />
          Wall
        </span>
        <span>
          <Navigation2 />
          You
        </span>
        <span>
          <Waves />
          Worm
        </span>
        <span>
          <i />
          Heat
        </span>
      </div>
    </>
  );
}
