import { useState, useEffect, useMemo } from "react";
import { Run3D, dist, dock, blocked, clamp, type Point } from "./sim";
import { routeDifference, routeMetrics } from "./routes";
import {
  confidenceText,
  confidenceNote,
  decisionMarkers,
  type Marker,
} from "./telemetry";
import { Droplet, TriangleAlert } from "lucide-react";
import { navigation, recommendation } from "./operations";
import { Relief, Survey, surveyView } from "./Cartography";
export const clock = (n: number) =>
  Math.floor(Math.ceil(n) / 60) +
  ":" +
  String(Math.ceil(n) % 60).padStart(2, "0");
const fmt = (n: number) => (n > 0 ? "+" + n : String(n));
const points = (a: Point[]) => a.map((p) => p.x + "," + -p.z).join(" ");
export function WaterLine({ s }: { s: Run3D }) {
  const { trips, cost, field, reserve } = s.waterOutlook();
  return (
    <div className={"waterLine " + (!trips ? "lowWater" : "")} role="status">
      <strong>
        {trips ? (
          <Droplet aria-hidden="true" />
        ) : (
          <TriangleAlert aria-hidden="true" />
        )}
        {trips
          ? "Enough water for " +
            trips +
            " more trip" +
            (trips === 1 ? "" : "s")
          : "Not enough water for another trip"}
      </strong>
      {field >= 0 && (
        <span>
          {s.fields[field].name} · {cost} per trip
          {reserve ? " · " + reserve + " to return" : ""}
        </span>
      )}
    </div>
  );
}
export function Radar({
  s,
  large = false,
  a,
  b,
  inspect,
  frame,
  markers = [],
  jump,
}: {
  s: Run3D;
  large?: boolean;
  a?: Point[];
  b?: Point[];
  inspect?: (p: Point) => void;
  frame?: number;
  markers?: Marker[];
  jump?: (n: number) => void;
}) {
  const past = frame === undefined ? null : s.frames[frame],
    p = past ?? s,
    w = past ? past.worm : s.worm,
    range = 120 * s.config.range;
  const hidden = !past && s.storm > 0 && s.profile.area === 5;
  const heat = useMemo(
    () =>
      Array.from({ length: 38 * 31 }, (_, i) => ({
        x: (i % 38) * 24 - 444,
        z: Math.floor(i / 38) * 24 + 4,
      }))
        .filter((t) => t.z > 65 && s.known(t))
        .map((t) => ({ ...t, risk: s.exposure(t) })),
    [s, s.scans.length, s.explored.length, Math.floor(s.age / 2)],
  );
  const path = past
    ? s.frames.slice(0, frame! + 1)
    : (a ?? (s.auto ? s.path : [s.destination]));
  const id = large ? "survey" : "scope";
  return (
    <svg
      className={large ? "atlas" : "wgradar"}
      viewBox={
        large
          ? surveyView
          : [-range * 1.32, -range, range * 2.64, range * 2].join(" ")
      }
      aria-label="Route and worm tracker"
      onClick={(e) => {
        if (!inspect) return;
        const svg = e.currentTarget,
          pt = svg.createSVGPoint();
        pt.x = e.clientX;
        pt.y = e.clientY;
        const q = pt.matrixTransform(svg.getScreenCTM()!.inverse());
        inspect({ x: Math.round(q.x / 8) * 8, z: -Math.round(q.y / 8) * 8 });
      }}
    >
      <defs>
        <pattern
          id={id + "grid"}
          width="24"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M24 0 H0 V24"
            fill="none"
            stroke="#fff"
            strokeWidth="1"
            opacity=".18"
          />
        </pattern>
        <mask id={id}>
          <rect x="-495" y="-768" width="990" height="865" fill="white" />
          <rect x="-495" y="-72" width="990" height="160" fill="black" />
          {[...s.explored, s].map((v, i) => (
            <circle key={i} cx={v.x} cy={-v.z} r="42" fill="black" />
          ))}
          {s.scans.map((v, i) => (
            <circle key={i} cx={v.x} cy={-v.z} r={s.radius} fill="black" />
          ))}
        </mask>
      </defs>
      {hidden ? (
        <text
          textAnchor="middle"
          fontSize={large ? 24 : 22}
          fill="#ffc67d"
          x={0}
          y={large ? -250 : 0}
        >
          Signal lost
        </text>
      ) : (
        <g
          transform={
            large
              ? ""
              : `rotate(${(-p.yaw * 180) / Math.PI}) translate(${-p.x} ${p.z})`
          }
        >
          <rect
            x="-456"
            y="-736"
            width="912"
            height="796"
            fill={past ? "#14212a66" : "#343a3a"}
          />
          <rect
            x="-456"
            y="-736"
            width="912"
            height="796"
            fill={"url(#" + id + "grid)"}
          />
          {!s.storm &&
            !past &&
            heat.map((t, i) => (
              <rect
                key={i}
                x={t.x - 12}
                y={-t.z - 12}
                width="24"
                height="24"
                fill="#ff512f"
                opacity={t.risk * 0.85}
              />
            ))}
          <path
            d="M-456 -60 H-16 V0 H-456 M456 -60 H16 V0 H456"
            fill="#a28a6b"
            stroke="#f1cd98"
            strokeWidth="1.4"
          />
          {s.barriers.map(([x, z, r], i) => (
            <circle
              key={i}
              cx={x}
              cy={-z}
              r={r}
              fill="#8e9394"
              stroke="#abb2b5"
            />
          ))}
          {!past && (
            <rect
              x="-456"
              y="-736"
              width="912"
              height="796"
              fill="#101619"
              opacity=".91"
              mask={"url(#" + id + ")"}
            />
          )}
          {w && (
            <g>
              <circle
                cx={w.x}
                cy={-w.z}
                r="50"
                fill="#ef442752"
                stroke="#ff8057"
                strokeDasharray="7 5"
                strokeWidth="2"
              />
              <path
                transform={`translate(${w.x} ${-w.z})`}
                d="M-13 7 Q-8 -13 0 0 T14 -9"
                fill="none"
                stroke="#ff7d55"
                strokeWidth="7"
              />
            </g>
          )}
          {b && (
            <polyline
              fill="none"
              stroke="#8cded9"
              strokeWidth="8"
              points={points([s, ...b])}
            />
          )}
          <polyline
            fill="none"
            stroke="#ffd083"
            strokeWidth={large ? 4 : 2.6}
            strokeDasharray={past ? "" : large ? "9 5" : "6 3"}
            points={points(past ? path : [s, ...path])}
          />
          {s.fields.map((v, i) => (
            <g key={i} transform={`translate(${v.x} ${-v.z})`}>
              <path
                d="M0 -13 L11 0 L0 13 L-11 0 Z"
                fill={s.stocks[i] || past ? "#ffba56" : "#726b5e"}
              />
              {large && (
                <text y="-23" fill="white" fontSize="21" textAnchor="middle">
                  {v.name}
                </text>
              )}
            </g>
          ))}
          <path d="M-11 -21 V-40 L0 -47 L11 -40 V-21 Z" fill="#98efff" />
          <path
            d="M0 -15 L9 10 L0 6 L-9 10 Z"
            fill="white"
            stroke="#132027"
            strokeWidth="1.5"
            transform={`translate(${p.x} ${-p.z}) rotate(${(p.yaw * 180) / Math.PI})`}
          />
          {!past && s.decoy && (
            <circle cx={s.decoy.x} cy={-s.decoy.z} r="7" fill="white" />
          )}
          {!!a?.length && (
            <circle
              cx={a.at(-1)!.x}
              cy={-a.at(-1)!.z}
              r="18"
              stroke="white"
              strokeWidth="2"
              fill="none"
            />
          )}
          {markers.map((m, i) => {
            const x = clamp(m.x + (m.x > 250 ? -44 : 44), -448, 448),
              y = clamp(-m.z - 37, -729, 34);
            return (
              <g
                className="decisionPin"
                key={m.frame}
                tabIndex={0}
                role="button"
                aria-label={
                  "Decision " + (i + 1) + " at " + clock(m.t) + ". " + m.action
                }
                onClick={() => jump?.(m.frame)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    jump?.(m.frame);
                  }
                }}
              >
                <path
                  d={`M${m.x} ${-m.z}L${x} ${y}`}
                  stroke="#ffd99a"
                  strokeWidth="3"
                />
                <circle
                  cx={m.x}
                  cy={-m.z}
                  r="13"
                  fill="none"
                  stroke="#ffc15c"
                  strokeWidth="3"
                />
                <circle
                  cx={x}
                  cy={y}
                  r="24"
                  fill={frame === m.frame ? "#ffcd7a" : "#141b20"}
                  stroke="#ffcd7a"
                  strokeWidth="3"
                />
                <text
                  x={x}
                  y={y + 9}
                  fontSize="28"
                  fill={frame === m.frame ? "#141b20" : "#fff"}
                  textAnchor="middle"
                >
                  {i + 1}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
}
export function Plans({
  s,
  follow,
  guided = false,
  close,
  manual,
}: {
  s: Run3D;
  guided?: boolean;
  follow: () => void;
  close: () => void;
  manual: () => void;
}) {
  const [idx, set] = useState(s.selected),
    [hover, preview] = useState<number | null>(null),
    [tile, probe] = useState<Point | null>(null);
  const [policy, choose] = useState(s.policy);
  const all = useMemo(
    () => [0, 1, 2, -1].map((i) => [s.option(i), s.option(i, true)]),
    [s],
  );
  const best = all
    .slice(0, 3)
    .flat()
    .filter((t) => t.valid)
    .sort((a, b) => b.score - a.score)[0];
  const i = hover ?? idx,
    [fast, safe] = all[i === -1 ? 3 : i],
    plan = policy === "safe" ? safe : fast;
  const goal = hover === null ? tile : null;
  const probePaths = useMemo(
    () =>
      goal && !blocked(goal.x, goal.z, 2, s.barriers)
        ? [s.pathFor(goal), s.pathFor(goal, true)]
        : [[], []],
    [goal],
  );
  const [a, b] = goal ? probePaths : [fast.path, safe.path];
  const routes = [routeMetrics(s, a), routeMetrics(s, b)];
  function select(k: number) {
    set(k);
    probe(null);
    preview(null);
  }
  function go(auto: boolean) {
    const suggestion = s.advice();

    if (
      suggestion &&
      idx >= 0 &&
      (idx !== suggestion.i || policy !== (suggestion.safe ? "safe" : "fast"))
    ) {
      s.capture(
        "Route selected",
        "Compare " +
          s.fields[suggestion.i].name +
          " for " +
          suggestion.load +
          " spice on about " +
          suggestion.cost +
          " water.",
      );
    }
    navigation(s, idx, policy);
    if (auto) follow();
    else manual();
  }
  return (
    <>
      <div className="mapTitle">
        <h2>Route desk</h2>
        <button
          className="openPlanner"
          onClick={() => s.open("strategy")}
          aria-keyshortcuts="b"
        >
          B · Mission plan
        </button>
        <WaterLine s={s} />
        <div>
          <span>{Math.floor(s.water)} water</span>
          <span>
            Hold {s.cargo} / {s.cap} spice
          </span>
          <span>{clock(s.time)}</span>
        </div>
      </div>
      <div className="routeLayout">
        <div className="surveyBox">
          <Survey
            s={s}
            a={a}
            b={b}
            field={i}
            goal={goal}
            inspect={probe}
            select={select}
          />
          <div className="units">
            One dig is a {s.digTime} s drill cycle costing 2 water. Each pulse
            costs {s.config.pulseCost} water. Your hold fits {s.cap} spice.
          </div>
          <div className="surveyHint">
            {s.storm
              ? "Storm · heatmap offline for " + s.storm + " actions"
              : guided
                ? "Select a field, compare both paths, then choose Follow route."
                : "Scan dark terrain. Choose a beacon or inspect a tile."}
          </div>
        </div>
        <div className="routeInfo">
          <div className="choices">
            {all.map((pair, k) => {
              const p = pair[policy === "fast" ? 0 : 1],
                v = s.fields[k],
                pred = s.predict(k, 0, 0);
              return (
                <button
                  key={k}
                  aria-pressed={idx === p.i}
                  data-preview={i === p.i && !goal}
                  onMouseEnter={() => preview(p.i)}
                  onFocus={(e) => {
                    if (e.currentTarget.matches(":focus-visible")) preview(p.i);
                  }}
                  onBlur={() => preview(null)}
                  onMouseLeave={() => preview(null)}
                  onClick={() => select(p.i)}
                >
                  <b>
                    {v?.name ?? "Castle depot"}
                    {v && best?.i === k && <em>Recommended</em>}
                  </b>
                  <span>
                    {!v && s.near ? (
                      "You are at the depot"
                    ) : (
                      <>
                        {Math.round(p.trip)} m · {p.seconds} s · {p.cost} water{" "}
                        {v ? "round trip" : "home"}
                      </>
                    )}
                  </span>
                  {v ? (
                    <>
                      <span>
                        {!s.stocks[k]
                          ? "Depleted"
                          : !p.load
                            ? "Hold full"
                            : "+" +
                              p.load +
                              " spice · " +
                              v.yield +
                              " per dig · " +
                              s.stocks[k] +
                              " left"}
                        {!p.valid && p.load ? " · Over budget" : ""}
                      </span>
                      {p.load > 0 && (
                        <span>
                          Worm in ~{pred!.seconds.toFixed(1)} s ·{" "}
                          {confidenceText(pred!.agreement)} confidence
                        </span>
                      )}
                    </>
                  ) : (
                    <span>
                      {s.cargo
                        ? "Unload " +
                          s.cargo +
                          " spice and inspect the manifest."
                        : "Deliver cargo here before the storm."}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="forecastNote">
            {confidenceNote} Times assume 0% initial vibration.
          </div>
          <div className="routeTarget">
            <b>
              {goal
                ? "Tile " + goal.x + ", " + goal.z
                : "Route to " + (i < 0 ? "Castle depot" : s.fields[i].name)}
            </b>
            {goal && (
              <button className="inline" onClick={() => probe(null)}>
                Clear tile
              </button>
            )}
          </div>
          <div className="paths">
            {routes.map((metrics, k) => (
              <button
                key={k}
                aria-pressed={!goal && policy === (k ? "safe" : "fast")}
                disabled={!metrics || !!goal}
                onClick={() => choose(k ? "safe" : "fast")}
              >
                <b>
                  <i />
                  {k ? "Safest" : "Fastest"}
                </b>
                {metrics ? (
                  <>
                    <span>
                      {metrics.distance} m · {metrics.seconds} s ·{" "}
                      {metrics.water} water
                    </span>
                    <span>{metrics.exposure}% exposure</span>
                  </>
                ) : (
                  <span>Blocked</span>
                )}
              </button>
            ))}
          </div>
          <div className="reason">
            {a.length && points(a) === points(b)
              ? "Both routes follow the same path."
              : routes[0] && routes[1]
                ? "Safest vs fastest · " + routeDifference(routes[0], routes[1])
                : "No passable route."}
          </div>
          <p className="advice">
            {goal ? (
              "Tile preview only. Select a field or clear this tile to resume planning."
            ) : (
              <>
                {recommendation(s, best)}
                {best && i >= 0 && plan !== best && (
                  <>
                    <br />
                    Advisor vs. {hover === null
                      ? "selection"
                      : "preview"} · {fmt(best.load - plan.load)} spice ·{" "}
                    {fmt(best.cost - plan.cost)} water used
                  </>
                )}
              </>
            )}
          </p>
          <div className="row">
            <button
              className="wglaunch"
              disabled={
                !!tile ||
                (idx < 0
                  ? s.near
                  : dist(s, s.fields[idx]) < 17 ||
                    !all[idx][policy === "safe" ? 1 : 0].valid)
              }
              onClick={() => go(true)}
            >
              {idx < 0 && s.near
                ? "At depot"
                : idx >= 0 && dist(s, s.fields[idx]) < 17
                  ? "At field"
                  : "Follow route"}
            </button>
            <button disabled={!!tile} onClick={() => go(false)}>
              Drive manually
            </button>
            <button onClick={close}>Close map</button>
          </div>
        </div>
      </div>
    </>
  );
}
export function EntryStatus({ valid }: { valid: boolean }) {
  return (
    <strong className={valid ? "good" : "red"}>
      <span aria-hidden="true">{valid ? "✓" : "×"}</span>
      <span className="srOnly">{valid ? "Verified" : "Failed"} </span>{" "}
    </strong>
  );
}
export function Ledger({ s, back }: { s: Run3D; back: () => void }) {
  const audit = s.panel === "audit",
    info = s.ledger;
  const rows = audit ? info.rows.slice(-8) : info.rows.slice().reverse();
  const [refresh, draw] = useState(0);
  const mark = s.verified || !audit;
  return (
    <>
      <small>
        Integrity demonstration　/　SHA-256　/　{info.score}% integrity　/　
        {clock(s.time)}
      </small>
      <h2>{audit ? "Reject the forgery" : "Mission ledger"}</h2>
      {audit && (
        <p>
          Pick the altered record to deliver {s.cargo} spice. A wrong pick costs
          10 seconds. Verification locates the first break.
        </p>
      )}
      <div className="auditHead">
        <span>Event</span>
        <span>Stored hash</span>
        <span>Recomputed</span>
      </div>
      <div className="entries">
        {rows.map(({ e, computed, reason, valid }) => {
          const hint =
            audit &&
            !mark &&
            s.config.seal > 0 &&
            Math.abs(info.broken - e.id) <= 4 - s.config.seal;
          return (
            <button
              key={e.id}
              aria-disabled={!audit}
              className={
                mark && info.broken === e.id ? "broken" : hint ? "suspect" : ""
              }
              onClick={() => {
                if (audit) {
                  s.audit(e.id);
                  draw(refresh + 1);
                }
              }}
            >
              <span>
                {mark && <EntryStatus valid={valid} />}#{e.id} {e.kind} ·{" "}
                {e.message}
                {mark && reason && <em>{reason}</em>}
              </span>
              <code title={e.hash}>{e.hash.slice(0, 12)}</code>
              <code title={computed}>{computed.slice(0, 12)}</code>
            </button>
          );
        })}
      </div>
      {audit ? (
        <div className="row">
          <button
            className="wglaunch"
            disabled={s.verified}
            onClick={() => {
              s.verify();
              draw(refresh + 1);
            }}
          >
            Verify chain · {s.profile.crew === 4 ? "Free" : "−5 s"}
          </button>
          <span>
            {s.alert ||
              (s.verified
                ? "First break at #" + info.broken
                : s.config.seal
                  ? "Gold marks the suspect range."
                  : "Hover a hash to see all 64 characters.")}
          </span>
        </div>
      ) : (
        <button onClick={back}>Back</button>
      )}
    </>
  );
}
export function Replay({ s, back }: { s: Run3D; back: () => void }) {
  const [frame, seek] = useState(0),
    [running, play] = useState(true),
    end = s.frames.length - 1;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => seek((i) => Math.min(i + 1, end)), 100);
    return () => clearInterval(id);
  }, [running, end]);
  const f = s.frames[frame],
    event = s.frames
      .slice(0, frame + 1)
      .reverse()
      .find((v) => v.msg),
    markers = useMemo(() => decisionMarkers(s.frames), [s]);
  const jump = (index: number) => {
    seek(index);
    play(false);
  };
  return (
    <>
      <small>Run replay　/　{clock(f.t)} elapsed</small>
      <div className="plans">
        <div className="replayChart">
          <Relief survey />
          <Radar large s={s} frame={frame} markers={markers} jump={jump} />
        </div>
        <div className="choices">
          <h2>{event?.msg}</h2>
          {event?.warningShare !== undefined && (
            <b>{confidenceText(event.warningShare)} forecast confidence</b>
          )}
          <p>
            {f.cargo} cargo · {f.bank} delivered · {f.water} water
          </p>
          <input
            aria-label="Replay position"
            type="range"
            min="0"
            max={end}
            value={frame}
            onChange={(e) => {
              play(false);
              seek(+e.target.value);
            }}
          />
          <button
            onClick={() => {
              if (frame === end) {
                seek(0);
                play(true);
              } else play(!running);
            }}
          >
            {frame === end ? "Replay again" : running ? "Pause" : "Play"}
          </button>
          <small>Decision review</small>
          {markers.length ? (
            markers.map((m, i) => (
              <button
                key={m.frame}
                className="decisionRow"
                aria-pressed={frame === m.frame}
                onClick={() => jump(m.frame)}
              >
                <b>
                  {i + 1}　{clock(m.t)}
                </b>
                <span>
                  {m.action} · Estimated saving {+m.amount.toFixed(1)} {m.unit}
                </span>
              </button>
            ))
          ) : (
            <p>No clearly better choice found.</p>
          )}
          <button onClick={back}>Back to debrief</button>
        </div>
      </div>
    </>
  );
}
