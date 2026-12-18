import {
  base,
  predictions,
  pending,
  closurePreview,
  tiles,
  risk,
  zone,
  x,
  y,
  type State,
} from "./game";
import { Crystal, Castle, Mountain, TriangleAlert, Brand } from "./art";
import { X, Radio } from "lucide-react";

type Props = { s: State; pick: (i: number) => void; path: number[] };
const defaults = [
  [33, 50],
  [64, 78],
  [84, 51],
  [21, 76],
];
const coord = (p: number) => [(x(p) + 0.5) * 5, (y(p) + 0.5) * 5];
const position = ([left, top]: number[]) => ({
  left: left + "%",
  top: top + "%",
});
export function Map({ s, pick, path }: Props) {
  const { fields, rocks, walls: blocked } = s,
    ahead = predictions(s),
    after = s.closeIn ? closurePreview(s)?.route : null;
  const brief = s.phase === "brief",
    idx = s.selected;
  const briefPos =
    s.cfg.mode === "Classic"
      ? defaults
      : [
          ...fields.map((f) => [14 + 4.1 * x(f.p), 30 + 3.65 * y(f.p)]),
          defaults[3],
        ];
  const point = (p: number, i: number) =>
    position(brief ? briefPos[i] : coord(p));
  const scan =
    !s.blackout &&
    s.steps - s.scanned < (s.cfg.kit.includes(2) ? 5 : 3) &&
    s.scanned >= 0;
  return (
    <div
      className={
        "map " + (brief ? "overview" : "tactical") + (s.worm ? " strike" : "")
      }
    >
      {brief && (
        <>
          <Brand />
          <svg
            className="trails"
            viewBox="0 0 1000 600"
            preserveAspectRatio="none"
          >
            {(s.cfg.mode === "Classic"
              ? [
                  "M210 456 Q190 380 285 360 T330 300",
                  "M210 456 C350 398 420 525 640 468",
                  "M210 456 C430 435 485 289 650 320 S740 300 840 306",
                ]
              : briefPos
                  .slice(0, 3)
                  .map(
                    ([u, v], i) =>
                      "M210 456 Q" +
                      (i === 0 ? 200 : 410) +
                      " " +
                      (i === 1 ? 520 : 350) +
                      " " +
                      u * 10 +
                      " " +
                      v * 6,
                  )
            ).map((d, i) => (
              <path
                key={d}
                d={d}
                stroke={i === idx ? "#ffdb78" : "#ffedcb"}
                strokeWidth={i === idx ? 3.2 : 2.4}
                opacity={i === idx ? 1 : 0.78}
                fill="none"
                strokeDasharray={i === idx ? "9 7" : "3 7"}
                strokeLinecap="round"
              />
            ))}
          </svg>
          <div className="compass">
            N
            <svg viewBox="0 0 80 80">
              <circle cx="40" cy="40" r="29" />
              <circle cx="40" cy="40" r="34" strokeDasharray="1 4" />
              <path d="M40 0 47 35 78 40 47 45 40 80 33 45 2 40 33 35Z" />
              <path
                fill="currentColor"
                d="M40 0V40L33 35ZM40 40 47 45 40 80Z"
              />
            </svg>
          </div>
        </>
      )}
      <div className="plane">
        {!brief && (
          <>
            <div className="grid">
              {tiles.map((p) => {
                const hot = risk(s, p),
                  hit = s.worm && zone(s.worm.center, p, s),
                  wall = blocked.has(p),
                  safe = rocks.includes(p);
                return (
                  <div
                    key={p}
                    title={`(${x(p) + 1}, ${y(p) + 1}) ${wall ? "Blocked basalt" : safe ? "Safe rock" : p === base ? "Base" : "Risk " + Math.round(hot * 100) + "% • vibration " + s.heat[p].toFixed(1)}`}
                    className={
                      s.closeIn && pending(s) === p
                        ? "fracture"
                        : hit
                          ? "target"
                          : wall
                            ? "wall"
                            : safe
                              ? "safe"
                              : ""
                    }
                    style={{
                      backgroundColor: hit
                        ? "#ee241c80"
                        : hot > 0.55
                          ? "rgba(233,15,8," + hot * 0.72 + ")"
                          : "rgba(255,196,0," + hot * 0.84 + ")",
                    }}
                  >
                    {(wall || safe) && <span className="crag" />}
                    {s.closeIn && pending(s) === p ? (
                      <b>{s.closeIn}</b>
                    ) : wall ? (
                      <X size={13} />
                    ) : safe ? (
                      <Mountain size={19} />
                    ) : hot > 0.75 && !hit ? (
                      <TriangleAlert size={18} />
                    ) : scan && hot > 0.05 ? (
                      <small>{Math.round(hot * 100)}</small>
                    ) : null}
                  </div>
                );
              })}
            </div>
            {s.tracks.map((t, j) => (
              <div
                key={j}
                className={"burrow " + (t.cooldown ? "cool" : "")}
                title={(j === 1 ? "Patrol" : "Hunter") + " " + (j + 1)}
                style={{
                  ...position(coord(t.p)),
                  transform: "translate(-50%,-50%) rotate(" + t.angle + "rad)",
                }}
              >
                <i />
                <i />
                <i />
                <b>›</b>
              </div>
            ))}
            {ahead.map(({ p, n }, j) => (
              <span className="futurePos" key={j} style={position(coord(p))}>
                {n}
              </span>
            ))}
            {s.worm && (
              <div
                role="img"
                className={"monster " + (x(s.worm.center) > 14 ? "mirror" : "")}
                aria-label="Worm emerging"
                style={position(coord(s.worm.center))}
              />
            )}
            {s.impact && (
              <div
                key={s.impact.step}
                className={"dustBurst " + (s.impact.hit ? "lost" : "")}
                style={position(coord(s.impact.p))}
              >
                {s.impact.hit && <span className="crawlerPhoto" />}
              </div>
            )}
            <svg
              className="trails liveRoute"
              viewBox="0 0 1000 500"
              preserveAspectRatio="none"
            >
              {after && (
                <polyline
                  points={[s.pos, ...after]
                    .map((p) =>
                      coord(p)
                        .map((a, i) => a * (i ? 5 : 10))
                        .join(","),
                    )
                    .join(" ")}
                  stroke="#ffb04b"
                  strokeWidth="3"
                  fill="none"
                  strokeDasharray="4 4"
                />
              )}
              <polyline
                points={[s.pos, ...path]
                  .map((p) =>
                    coord(p)
                      .map((a, i) => a * (i ? 5 : 10))
                      .join(","),
                  )
                  .join(" ")}
                fill="none"
                stroke="#80ffff"
                strokeWidth="4"
                strokeLinejoin="round"
                strokeDasharray="10 5"
                strokeLinecap="round"
              />
              {path.map((p) => (
                <circle
                  key={p}
                  cx={coord(p)[0] * 10}
                  cy={coord(p)[1] * 5}
                  r="3.7"
                  fill="white"
                />
              ))}
            </svg>
            {s.worm && (
              <div className="shock" style={position(coord(s.worm.center))} />
            )}
            <div
              key={s.steps}
              className={"pulse " + (s.scanned === s.steps ? "radar" : "")}
              style={position(coord(s.pos))}
            />
          </>
        )}
        {!brief && s.mode === "move" && (
          <div
            className="wake"
            key={"dust" + s.steps}
            style={position(coord(s.pos))}
          />
        )}
        <div className="city" style={point(base, 3)}>
          <span className="depotPhoto" />
          <span className="pin">
            <Castle size={17} fill="currentColor" />
            Base
          </span>
        </div>
        {fields.map((f, i) => (
          <button
            key={i}
            aria-label={"Select Field " + f.name}
            disabled={!!s.mode || (!brief && s.pos !== base)}
            aria-pressed={idx === i}
            onClick={() => pick(i)}
            className={"deposit d" + i + (idx === i ? " selected" : "")}
            style={point(f.p, i)}
          >
            <span className="vein">
              <Crystal size={38} />
            </span>
            <span className="pin">
              <Crystal size={22} />
              Field {f.name}
            </span>
            <i />
          </button>
        ))}
        {!brief && (
          <div
            className={"unit " + (s.mode === "mine" ? "digging" : "")}
            style={position(coord(s.pos))}
          >
            <i />
            <span
              className="crawlerPhoto"
              role="img"
              aria-label="Active harvester"
            />
          </div>
        )}
      </div>
      {!brief && (
        <div className="legend">
          {s.tracks.length > 0 && (
            <span>
              {s.tracks
                .map(
                  (t, i) =>
                    "W" +
                    (i + 1) +
                    " " +
                    (t.cooldown
                      ? "rest " + t.cooldown
                      : s.committed === i
                        ? "strike"
                        : ["→", "↓", "←", "↑"][
                            (Math.round(t.angle / (Math.PI / 2)) + 4) % 4
                          ]),
                )
                .join(" · ")}
            </span>
          )}
          <span>
            <Mountain size={16} />
            Safe rock
          </span>
          <span>
            <X size={15} />
            Blocked
          </span>
          <span>
            <TriangleAlert size={15} />
            High risk
          </span>
          <span>
            <Radio size={15} />
            {scan ? "Risk %" : "Route"}
          </span>
        </div>
      )}
    </div>
  );
}
