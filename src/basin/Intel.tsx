import { useState, useEffect, useMemo } from "react";
import { Run3D, dist, dock, blocked, length, clamp, type Point } from "./sim";
import { regions } from "./progress";
export const clock = (n: number) =>
  Math.floor(Math.ceil(n) / 60) +
  ":" +
  String(Math.ceil(n) % 60).padStart(2, "0");
const fmt = (n: number) => (n > 0 ? "+" + n : String(n));
const points = (a: Point[]) => a.map((p) => p.x + "," + -p.z).join(" ");
export function Radar({
  s,
  large = false,
  a,
  b,
  inspect,
  frame,
}: {
  s: Run3D;
  large?: boolean;
  a?: Point[];
  b?: Point[];
  inspect?: (p: Point) => void;
  frame?: number;
}) {
  const past = frame === undefined ? null : s.frames[frame],
    p = past ?? s,
    w = past ? past.worm : s.worm,
    range = 120 * s.config.range;
  const hidden = !past && s.storm > 0 && s.profile.area === 5;
  const heat = useMemo(
    () =>
      Array.from({ length: 30 * 24 }, (_, i) => ({
        x: (i % 30) * 24 - 348,
        z: Math.floor(i / 30) * 24 + 4,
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
          ? "-365 -564 730 634"
          : [-range, -range, range * 2, range * 2].join(" ")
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
          <rect x="-400" y="-610" width="800" height="700" fill="white" />
          <rect x="-400" y="-72" width="800" height="160" fill="black" />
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
          <rect x="-360" y="-565" width="720" height="633" fill="#343a3a" />
          <rect
            x="-360"
            y="-565"
            width="720"
            height="633"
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
            d="M-355 -60 H-16 V0 H-355 M355 -60 H16 V0 H355"
            fill="#897865"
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
              x="-360"
              y="-565"
              width="720"
              height="633"
              fill="#101619"
              opacity=".91"
              mask={"url(#" + id + ")"}
            />
          )}
          {w && (
            <g>
              <circle cx={w.x} cy={-w.z} r="50" fill="#ef442752" />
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
        </g>
      )}
    </svg>
  );
}
export function Plans({ s, follow }: { s: Run3D; follow: () => void }) {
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
  const loss = (path: Point[]) => path.reduce((n, v) => n + s.exposure(v), 0);
  const saving = loss(a) ? Math.round(100 * (1 - loss(b) / loss(a))) : 0;
  function select(k: number) {
    set(k);
    probe(null);
    preview(null);
  }
  function go(auto: boolean) {
    const suggestion = s.advice();
    s.choose(idx);
    s.policy = policy;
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
    s.open("play");
    if (auto) follow();
  }
  return (
    <>
      <small>
        Route desk　/　{Math.floor(s.water)} water　/　Hold {s.cargo} of {s.cap}{" "}
        spice　/　{clock(s.time)}
      </small>
      <div className="plans">
        <div>
          <Radar large s={s} a={a} b={b} inspect={probe} />
          <p className="legend">
            ◆ Spice　<span>⌂ Depot</span>　● Rock　▰ Wall　▲ You　
            <span className="red">∿ Worm · heat</span>
            <br />
            {s.storm
              ? "Storm · heatmap offline for " + s.storm + " actions"
              : "Scan dark tiles. Click a tile to inspect both paths."}
          </p>
          <b>
            {goal
              ? "Tile " + goal.x + ", " + goal.z
              : "Route to " + (i < 0 ? "depot" : s.fields[i].name)}
          </b>
          <div className="paths">
            {[a, b].map((path, k) => (
              <button
                key={k}
                disabled={!path.length || !!goal}
                aria-pressed={!goal && policy === (k ? "safe" : "fast")}
                onClick={() => choose(k ? "safe" : "fast")}
              >
                <b>{k ? "Safest" : "Fastest"}</b>
                <span>
                  {!path.length
                    ? "Blocked"
                    : path.length +
                      " moves · " +
                      Math.ceil(length(s, path) / s.interval) +
                      " water"}
                </span>
                <span>{Math.round(loss(path) * 10) / 10} exposure</span>
              </button>
            ))}
          </div>
          <p>
            {!a.length
              ? "No passable route."
              : b.length === a.length && saving === 0
                ? "Same route at current risk."
                : "Detour " +
                  fmt(Math.round(length(s, b) - length(s, a))) +
                  " m · " +
                  fmt(b.length - a.length) +
                  " moves · " +
                  fmt(-saving) +
                  "% exposure"}{" "}
            {tile && (
              <button className="inline" onClick={() => probe(null)}>
                Clear tile
              </button>
            )}
          </p>
        </div>
        <div className="choices">
          {all.map((pair, k) => {
            const p = pair[policy === "fast" ? 0 : 1],
              v = s.fields[k],
              pred = s.predict(k, 0, 0);
            return (
              <button
                key={k}
                aria-pressed={idx === p.i}
                onMouseEnter={() => preview(p.i)}
                onFocus={() => preview(p.i)}
                onBlur={() => preview(null)}
                onMouseLeave={() => preview(null)}
                onClick={() => select(p.i)}
              >
                <b>
                  {v?.name ?? "Castle depot"}{" "}
                  {v && best?.i === k ? " · Recommended" : ""}
                </b>
                <span>
                  {Math.round(p.metres)} m away · {p.cost} water{" "}
                  {v ? "round trip" : "home"} · {p.seconds} s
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
                        From rest · {pred!.seconds.toFixed(1)} s to sign ·{" "}
                        {pred!.confidence}% confidence
                      </span>
                    )}
                  </>
                ) : (
                  <span>
                    {s.cargo
                      ? "Unload " + s.cargo + " spice and inspect the manifest."
                      : "Return here to bank your cargo."}
                  </span>
                )}
              </button>
            );
          })}
          <p>
            {best ? (
              <>
                {s.fields[best.i].name} wins on spice per water after risk, via
                the {best.safe ? "safer" : "fastest"} path.{" "}
                {i >= 0 && (
                  <>
                    <br />
                    Advisor vs selection　{fmt(best.load - plan.load)} spice ·{" "}
                    {fmt(plan.cost - best.cost)} water saved.
                  </>
                )}
              </>
            ) : s.cargo ? (
              "Return to the depot with your load."
            ) : (
              "No affordable round trip remains."
            )}
          </p>
          <div className="row">
            <button
              className="wglaunch"
              disabled={
                idx < 0 ? s.near : !all[idx][policy === "safe" ? 1 : 0].valid
              }
              onClick={() => go(true)}
            >
              Follow route
            </button>
            <button onClick={() => go(false)}>Drive manually</button>
          </div>
        </div>
      </div>
    </>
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
        SHA-256　/　{info.score}% integrity　/　{clock(s.time)}
      </small>
      <h2>{audit ? "Reject the forgery" : "Mission ledger"}</h2>
      {audit && (
        <p>
          Pick the altered record to bank {s.cargo} spice. A wrong pick costs 10
          seconds. Verification locates the first break.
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
                {mark && (
                  <strong className={valid ? "good" : "red"}>
                    {valid ? "✓" : "×"}{" "}
                  </strong>
                )}
                #{e.id} {e.kind} · {e.message}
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
    events = s.frames.slice(0, frame + 1).reverse(),
    tips = s.frames.filter((f) => f.tip);
  const choice = tips.find((f) => f.msg !== "Worm sign") ?? tips[0];
  return (
    <>
      <small>Run replay　/　{clock(f.t)} elapsed</small>
      <div className="plans">
        <Radar large s={s} frame={frame} />
        <div className="choices">
          <h2>{events.find((v) => v.msg)?.msg}</h2>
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
          {choice ? (
            <button
              onClick={() => {
                seek(s.frames.indexOf(choice));
                play(false);
              }}
            >
              {clock(choice.t)}　
              {choice.tip ||
                "A thumper and a 14 m retreat could save three pulse charges."}
            </button>
          ) : (
            <p>No alternative recorded for this run.</p>
          )}
          <button onClick={back}>Back to debrief</button>
        </div>
      </div>
    </>
  );
}
