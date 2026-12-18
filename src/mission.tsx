import { Crew } from "./Crew";
import {
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { MissionProps } from "./Campaign";
import {
  regions,
  equipment,
  shortest,
  previewDig,
  closurePreview,
  START,
  useGear,
  log,
} from "./game";
import { rank as grade } from "./profile";
import {
  Activity,
  AudioLines,
  BookOpen,
  Package,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  Crosshair,
  FastForward,
  Hourglass,
  Pause,
  Pickaxe,
  Radio,
  Route,
  Star,
  Undo2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import {
  type State,
  advisor,
  base,
  begin,
  clock,
  decide,
  escape,
  exposed,
  GOAL,
  inject,
  multiplier,
  nextYield,
  order,
  pathTo,
  risk,
  sand,
  scan,
  STEP,
  tick,
  warn,
} from "./game";
import { check, tamper } from "./ledger";
import {
  Crystal,
  Divider,
  Drop,
  Frame,
  icons,
  TriangleAlert,
  Brand,
} from "./art";
import { Map } from "./Map";
import "@fontsource/cinzel/latin-700.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow/latin-500.css";
import "./style.css";
type Props = { s: State; act: (fn: () => void) => void };
const pct = (n: number) => Math.round(n * 100) + "%";
const sec = (n: number) => ((n * STEP) / 1000).toFixed(1) + "s";
const level = (n: number) => (n < 0.25 ? "Low" : n < 0.6 ? "Moderate" : "High");
function Brief({ s, act, pick }: { pick: (i: number) => void } & Props) {
  const { best, plans } = useMemo(() => advisor(s), [s]),
    region = regions[s.cfg.region],
    classic = s.cfg.mode === "Classic";
  return (
    <main className="brief">
      <div className="left">
        <Map s={s} pick={pick} path={[]} />
        <section className="cards">
          {plans.map(({ f, i, trip, value }, n) => (
            <div
              className={"fieldWrap " + (s.selected === n ? "chosen" : "")}
              key={n}
            >
              {best?.i === i && (
                <div className="rec">
                  <Star fill="currentColor" size={14} /> Recommended
                </div>
              )}
              <button
                className={"field f" + n}
                aria-pressed={s.selected === n}
                onClick={() => pick(n)}
              >
                <div className="fieldArt">
                  <Crystal size={82} />
                </div>
                <h2>Field {f.name}</h2>
                <span>
                  <Crystal size={18} />
                  {value} spice
                </span>
                <span>
                  <Drop size={18} />
                  {trip} water <small>round trip</small>
                </span>
                <span className="hazard">
                  <ChartNoAxesColumnIncreasing size={18} />
                  {f.level} risk
                </span>
                <span className="eta">
                  {plans[i].feasible
                    ? (plans[i].time / 1000).toFixed(1) + "s"
                    : plans[i].out
                      ? "Over budget"
                      : "No route"}{" "}
                  · Rock{" "}
                  {Math.min(
                    ...s.rocks.map(
                      (p) => shortest(s, f.p, p)?.length ?? Infinity,
                    ),
                  )}{" "}
                  tiles
                </span>
              </button>
            </div>
          ))}
        </section>
        {best && (
          <div className="why">
            <Crew who="lookout" />
            <strong>Why Field {best.f.name}?</strong>
            <span>
              {best.digs} digs yield {best.value} spice for {best.trip} water
              with {level(best.danger).toLowerCase()} risk.
            </span>
          </div>
        )}
      </div>
      <Frame extra="briefPanel">
        <Crew who="commander" />
        <div className="eyebrow">
          {s.cfg.mode} ·{" "}
          {s.cfg.mode === "Endless"
            ? "Sector " + s.cfg.sector
            : classic
              ? "Briefing"
              : "Region 0" + (s.cfg.region + 1)}
        </div>
        <h1>{region.name}</h1>
        <Divider />
        <p>
          {classic
            ? "Commander, a storm is closing in. Return each load to base before the storm arrives."
            : region.hint}
        </p>
        <div className="stats">
          {["Deliver", "Time limit", "Water", "Harvesters"].map((name, i) => (
            <div key={name}>
              {icons[i]}
              <span>{name}</span>
              <strong>
                {[GOAL + " spice", clock(s.remaining), s.water, s.lives][i]}
              </strong>
            </div>
          ))}
        </div>
        <p className="note">
          Only delivered spice counts.
          {s.cfg.mode === "Campaign" ? " Save 40 passengers." : ""}
          <br />
          {s.cfg.mode === "Classic"
            ? "Standard loadout"
            : "Seed " +
              s.cfg.seed +
              (s.cfg.speed !== 1 ? " · " + s.cfg.speed + "× storm" : "") +
              (s.cfg.kit.length
                ? " · " + s.cfg.kit.map((k) => equipment[k][0]).join(" · ")
                : "")}
        </p>
        <button className="primary" onClick={() => act(() => begin(s))}>
          Begin mission
        </button>
        <div className="trim">◆</div>
      </Frame>
    </main>
  );
}
function Greed({ s }: { s: State }) {
  return (
    <div className="greed">
      <span>Greed</span>
      {[1, 1.5, 2].map((n, i) => (
        <span key={n} className={i <= s.streak ? "lit" : ""}>
          {n}×
        </span>
      ))}
    </div>
  );
}
function Worm({ s, act }: { s: State } & Pick<Props, "act">) {
  const left = s.worm!.left,
    way = s.mode === "retreat" ? s.route : escape(s),
    n = way.length,
    post = previewDig(s),
    home = way.length
      ? pathTo(s, base, way.at(-1), s.water - way.length)
      : null,
    funded = !!home && home.length + n <= s.water,
    haven = s.rocks.includes(way.at(-1)!)
      ? "rock"
      : way.at(-1) === base
        ? "base"
        : "clear sand";
  return (
    <div className="danger">
      <div className="eyebrow">
        <Activity size={20} /> Worm sign
      </div>
      <h2>
        {left} action{left === 1 ? "" : "s"} to strike
      </h2>
      <div className="ticks">
        {Array.from({ length: 5 }, (_, i) => (
          <i key={i} className={i < left ? "lit" : ""} />
        ))}
      </div>
      <Crew who="ranger">
        <p>
          {left === n
            ? "Leave now. Take the cyan route."
            : left < n
              ? "We can’t clear the sand in time."
              : "Each tile, dig or scan costs an action. Stay off red sand at zero."}
        </p>
      </Crew>
      {funded && <small>After escape · {home?.length} tiles to base</small>}
      <Greed s={s} />
      <button
        className="mineChoice"
        disabled={!!s.mode || s.pos !== s.fields[s.selected].p}
        onClick={() => act(() => order(s, "mine"))}
      >
        <b>
          Mine again <em>+{nextYield(s)}</em>
        </b>
        <span>
          {s.water - 1} water left • {Math.max(0, left - 1)} actions •{" "}
          {s.mode ? "Resolving" : post.reason}
        </span>
      </button>
      <button
        className="retreat"
        disabled={!!s.mode || !n}
        onClick={() => act(() => order(s, "retreat"))}
      >
        <b>Retreat now</b>
        <span>
          {s.cargo} aboard •{" "}
          {n ? n + " moves to " + haven + " · " + sec(n) : "No escape route"}
        </span>
      </button>
      <p>
        {!funded
          ? "No funded escape and return."
          : n > left
            ? "Impact before escape."
            : n === left
              ? "Leave now to survive."
              : "Escape margin • " +
                (left - n) +
                " action" +
                (left - n === 1 ? "" : "s")}
      </p>
    </div>
  );
}
function Live({
  s,
  act,
  pick,
  open,
}: { pick: (i: number) => void; open: () => void } & Props) {
  const plans = useMemo(
    () => advisor(s).plans,
    [
      s,
      s.steps,
      s.selected,
      s.verdict,
      s.worm?.left,
      s.mode,
      s.shelf,
      s.closeIn,
      s.used,
      s.blackout,
      s.pos === base && s.remaining < 30000 ? Math.ceil(s.remaining / 1000) : 0,
    ],
  );
  const best = plans
      .filter((p) => p.feasible && p.time * s.cfg.speed <= s.remaining)
      .sort((a, b) => b.rank - a.rank)[0],
    plan = plans[s.selected],
    { f, out } = plan,
    atBase = s.pos === base,
    atField = s.pos === f.p;
  const home = pathTo(s, base),
    danger = exposed(s),
    goHome = !atBase && s.mode !== "move";
  const path = s.route.length
    ? s.route
    : danger
      ? escape(s)
      : goHome
        ? home
        : out;
  const direct = shortest(s, s.pos, goHome ? base : f.p)?.length ?? Infinity;
  const here = atBase ? f.p : s.pos,
    actual = risk(s, here),
    trust = s.verdict === "trusted";
  const last = s.events.at(-1),
    safe = s.rocks.includes(s.pos),
    busy = !!s.mode;
  const closure = s.closeIn ? closurePreview(s) : null,
    utility = s.cfg.kit.find((v) => v >= 4);
  const actions = [
    {
      label: "Move",
      icon: <FastForward />,
      do: () => order(s, "move"),
      disabled: !atBase || !out,
      primary: atBase,
    },
    {
      label: "Mine",
      icon: <Pickaxe />,
      do: () => order(s, "mine"),
      disabled: !atField,
      primary: atField && !danger,
    },
    {
      label: "Scan",
      icon: <Radio />,
      do: () => scan(s),
      disabled: false,
      primary: false,
    },
    {
      label: "Return",
      icon: <Undo2 />,
      do: () => order(s, "return"),
      disabled: atBase || danger || !home,
      primary: !atBase && !danger && (safe || s.cargo > 0),
    },
  ];
  return (
    <main className="live">
      <header>
        <Brand />
        {["Time left", "Delivered", "Unbanked", "Water", "Harvesters"].map(
          (label, i) => (
            <div className="counter" key={label}>
              {
                [
                  <Hourglass />,
                  <Crystal />,
                  <Package color="var(--gold)" size={29} />,
                  <Drop />,
                  icons[3],
                ][i]
              }
              <div>
                <small>{label}</small>
                <b>
                  {[clock(s.remaining), s.score, s.cargo, s.water, s.lives][i]}
                  <em>
                    {
                      [
                        "",
                        " / " + GOAL,
                        "",
                        " / " + s.cap,
                        " / " + s.cfg.fleet,
                      ][i]
                    }
                  </em>
                </b>
              </div>
            </div>
          ),
        )}
      </header>
      <div className="play">
        <div className="fieldView">
          <Map s={s} pick={pick} path={path ?? []} />
          {s.cfg.region === 4 && (
            <div
              className="squall"
              style={{
                width:
                  20 +
                  25 *
                    [180, 90, 30].filter((t) => s.remaining <= t * 1000)
                      .length +
                  "%",
              }}
            />
          )}
          <div className="weather">
            <span>
              {s.cfg.mode === "Classic"
                ? "Classic"
                : regions[s.cfg.region].weather}
              {s.cfg.mode === "Endless" ? " · Sector " + s.cfg.sector : ""}
            </span>
            {s.cfg.kit.includes(0) && <span> · Tremor +2 / tile</span>}
            {s.closeIn > 0 ? (
              <b>
                Pass {s.stage + 1} · {s.closeIn} actions ·{" "}
                {closure?.open
                  ? "After closure " + (closure.route?.length ?? "—") + " tiles"
                  : "Closure held for safety"}
              </b>
            ) : s.stage > 0 ? (
              <b>
                {s.stage} pass{s.stage === 1 ? "" : "es"} closed
              </b>
            ) : null}
            {s.depleted >= 0 && (
              <b>Field {s.fields[s.depleted].name} · −40% yield</b>
            )}
            {s.diversion > 0 && <b>Decoy · {s.diversion} actions</b>}
          </div>
          {atBase && s.cfg.region === 1 && !s.stage && (
            <button
              className="utility"
              aria-pressed={s.shelf}
              disabled={busy}
              onClick={() =>
                act(() => {
                  s.shelf = !s.shelf;
                  log(
                    s,
                    "Order",
                    s.shelf ? "Shelf route selected" : "Pass route selected",
                  );
                })
              }
            >
              {s.shelf ? "Use unstable pass" : "Use longer shelf"}
            </button>
          )}
          {utility !== undefined && !atBase && (
            <button
              className="utility"
              disabled={busy || atBase || s.used || (utility === 4 && !!s.worm)}
              onClick={() => act(() => useGear(s))}
            >
              {s.used
                ? "Used"
                : utility === 5
                  ? "Lift · lose cargo"
                  : "Use decoy"}
            </button>
          )}

          {last &&
            ["Delivery", "Recycler", "Loss", "Survived"].includes(
              last.kind,
            ) && (
              <div key={last.id} className={"toast " + last.kind}>
                {last.kind === "Recycler"
                  ? s.events.at(-2)?.message + " · "
                  : ""}
                {last.message}
                {last.kind === "Loss" && best
                  ? " · Next field " +
                    best.f.name +
                    " / " +
                    best.trip +
                    " water"
                  : ""}
              </div>
            )}
          <div className="orders">
            {actions.map((a, i) => (
              <button
                key={a.label}
                className={a.primary ? "active" : ""}
                disabled={busy || a.disabled || (danger && i === 1)}
                onClick={() => act(a.do)}
              >
                {a.icon}
                {a.label}
                <small>
                  {
                    [
                      "1 / tile",
                      "+" + nextYield(s),
                      "Free",
                      s.worm && !danger && !atBase
                        ? "+" +
                          s.worm.left +
                          " scan" +
                          (s.worm.left === 1 ? "" : "s")
                        : "1 / tile",
                    ][i]
                  }
                </small>
              </button>
            ))}
          </div>
        </div>
        <Frame extra={"side " + (danger ? "red" : "")}>
          {danger ? (
            <Worm s={s} act={act} />
          ) : (
            <div className="intel">
              <div className="eyebrow">
                <Crosshair size={16} />{" "}
                {busy
                  ? s.mode === "mine"
                    ? "Extracting"
                    : "In transit"
                  : atBase
                    ? "Select destination"
                    : safe
                      ? "Safe rock"
                      : atField
                        ? "On deposit"
                        : "Clear sand"}
              </div>
              <h2>Field {f.name}</h2>
              <div className="tabs">
                {s.fields.map((v, i) => (
                  <button
                    key={i}
                    aria-pressed={s.selected === i}
                    disabled={busy || !atBase}
                    onClick={() => pick(i)}
                  >
                    Field {v.name}
                  </button>
                ))}
              </div>
              <div className="readings">
                <div>
                  <Crystal size={17} />
                  {!atBase && s.mode !== "move" && !atField
                    ? "Cargo to bank"
                    : atField
                      ? "Next dig"
                      : "Yield · " +
                        plan.digs +
                        " dig" +
                        (plan.digs === 1 ? "" : "s")}
                  <b>
                    +
                    {atField
                      ? nextYield(s)
                      : !atBase && s.mode !== "move"
                        ? s.cargo
                        : plan.value}{" "}
                    spice
                  </b>
                </div>
                <div>
                  <Route size={17} />
                  {s.mode === "move" || atBase ? "Outbound" : "Return"} route
                  <b>
                    {path
                      ? path.length + " tiles · " + sec(path.length)
                      : "No route"}
                  </b>
                </div>
                <div>
                  <Drop size={17} />
                  {atBase ? "Round trip" : "To base"}
                  <b>
                    {atBase
                      ? out && plan.back
                        ? plan.trip > s.water
                          ? "Too little water"
                          : plan.trip + " water"
                        : "No route"
                      : home
                        ? home.length + " water"
                        : "No route"}
                  </b>
                </div>
                <div>
                  <Activity size={17} />
                  {atBase ? "Field" : "Local"} risk
                  <b className={actual >= 0.6 ? "bad" : ""}>
                    {level(actual)} · {pct(actual)}
                  </b>
                </div>
              </div>
              <Greed s={s} />
              <div className="advice">
                <Crew who="scout" />
                <strong>
                  <AudioLines size={17} />
                  {trust
                    ? "Unverified sensor"
                    : s.cfg.region === 3
                      ? "Signals · " + s.correct + "/" + s.incidents
                      : s.verdict === "caught"
                        ? "Verified forecast"
                        : "Field advisor"}
                </strong>
                {atBase && (!path || !plan.back)
                  ? "No route through the basalt. Choose another deposit."
                  : atBase && plan.shortcut
                    ? "Low water forces a shorter, riskier route."
                    : s.blackout
                      ? "Advance forecast offline · " + s.blackout + " actions"
                      : atBase && path && path.length === direct && actual > 0.5
                        ? "Direct route through high risk. Check the heatmap."
                        : !atBase && home && home.length >= s.water
                          ? "Return now. No water remains for mining."
                          : s.worm
                            ? "Safe from impact • " +
                              s.worm.left +
                              " action" +
                              (s.worm.left === 1 ? "" : "s") +
                              " left. Return scans here until impact."
                            : atBase && !best
                              ? "No forecast delivery fits the remaining water and time."
                              : trust
                                ? "Sensor reports low risk. " +
                                  (atField
                                    ? "Keep mining for " +
                                      nextYield(s) +
                                      " more spice."
                                    : "Take the direct route.") +
                                  " Real heat remains active."
                                : atBase
                                  ? best
                                    ? "Field " +
                                      best.f.name +
                                      " offers the best return at " +
                                      best.trip +
                                      " water and " +
                                      level(best.danger).toLowerCase() +
                                      " risk."
                                    : "No forecast delivery fits the remaining water and time."
                                  : safe
                                    ? "Harvester safe. Return to bank " +
                                      s.cargo +
                                      " spice."
                                    : atField
                                      ? "Mine for +" +
                                        nextYield(s) +
                                        " at " +
                                        multiplier(s.streak) +
                                        "× or return with " +
                                        s.cargo +
                                        "."
                                      : busy
                                        ? "Tracking the lowest-risk route."
                                        : "Return to base to choose a new field."}
                {atBase && path && path.length > direct && (
                  <div className="detour">
                    A* detour · {path.length} tiles vs {direct} direct
                  </div>
                )}
              </div>
            </div>
          )}
          {s.error && (
            <div className="bad error" role="alert">
              {s.error}
            </div>
          )}
          <div className="feed">
            <button onClick={open}>
              <BookOpen size={18} />
              Mission journal
              <ChevronDown size={17} />
            </button>
            {s.events
              .slice(-2)
              .reverse()
              .map((e) => (
                <div key={e.id}>
                  <time>{clock(e.at)}</time>
                  {e.message}
                </div>
              ))}
          </div>
        </Frame>
      </div>
    </main>
  );
}
function Breach({ s, act }: Props) {
  const v = s.sensor!,
    data = [0, ...v.series, v.reading],
    max = Math.max(...data, v.high);
  const points = data.map((n, i) =>
    [(i * 400) / (data.length - 1), 85 - (n / max) * 75].join(","),
  );
  return (
    <div className="breach">
      <Crew who="intelligence" />
      <div className="eyebrow">
        <TriangleAlert size={17} /> Sensor anomaly · clock paused
      </div>
      <h2>Intel breach</h2>
      <Divider />
      <p>
        {v.demo ? "Simulated anomaly. " : ""}
        {v.passage
          ? "Passage report claims a clear route. The independent terrain survey marks tile " +
            (Array.from(s.walls)[0] + 1) +
            " as blocked."
          : "Check the reading against your action log."}{" "}
        Moves add {s.cfg.kit.includes(0) ? 2 : 3}, digs add 8. Replaying the log
        with 5% decay per step predicts {v.expected.toFixed(1)} here.
      </p>
      <div className="compare">
        <span>
          Reported <b>{v.reading}</b>
        </span>
        <span>
          Expected{" "}
          <b>
            {v.low}–{v.high}
          </b>
        </span>
      </div>
      <small>
        {v.demo
          ? "Simulated trace"
          : s.trace
              .slice(-5)
              .map((t) =>
                t.amount === 8
                  ? "Dig +8"
                  : t.amount
                    ? "Move +" + t.amount
                    : "Scan",
              )
              .join(" → ")}
      </small>
      <svg
        className="chart"
        viewBox="0 0 410 95"
        aria-label="Reconstructed vibration and final reported value"
      >
        <polyline
          stroke="#ffbe5a"
          strokeWidth="3"
          points={points.slice(0, -1).join(" ")}
          fill="none"
        />
        <polyline
          stroke="#ff594c"
          strokeWidth="3"
          points={points.slice(-2).join(" ")}
          fill="none"
          strokeDasharray="5 3"
        />
        <circle
          cx={400}
          cy={85 - (v.reading / max) * 75}
          r={5}
          fill="#ff594c"
        />
      </svg>
      <div className="bad">
        Record #{s.events.length} · {s.events.at(-1)?.message}
      </div>
      <p>
        {s.cfg.region === 3
          ? "Rejecting a true signal disables forecasts for three actions. Trusting a false one understates risk."
          : "Trusting this signal understates route risk. Actual worm behavior stays the same."}
      </p>
      <div className="choices">
        <button className="retreat" onClick={() => act(() => decide(s, false))}>
          Quarantine reading
        </button>
        <button onClick={() => act(() => decide(s, true))}>Trust sensor</button>
      </div>
    </div>
  );
}
function Journal({ s, edit }: { s: State; edit: () => void }) {
  const status = check(s.events);
  if (status.reason.startsWith("Malformed"))
    return (
      <p role="alert" className="bad">
        {status.reason} at record #{status.broken}. Unable to read journal.
      </p>
    );
  return (
    <>
      <h2>Mission journal</h2>
      <p>
        SHA-256 integrity demonstration. Tampering edits a review copy. A
        browser owner can rewrite the local chain.
      </p>
      <div className="validation">
        <strong className={status.broken ? "bad" : "good"}>
          {status.broken ? "Broken chain · #" + status.broken + " · " : ""}
          {status.reason}
        </strong>
        <button
          disabled={s.events.length < 2 || !!status.broken}
          onClick={edit}
        >
          Tamper record
        </button>
      </div>
      <div className="records">
        {s.events.map((e) => (
          <details
            open={status.broken === e.id}
            className={status.broken === e.id ? "broken" : ""}
            key={e.id}
          >
            <summary>
              #{e.id} · {clock(e.at)} · <b>{e.kind}</b> · {e.message}
            </summary>
            <code>
              {e.meta && (
                <>
                  {e.meta.mission} · Seed {e.meta.seed} · Water {e.meta.water} ·
                  Cargo {e.meta.cargo} · Delivered {e.meta.delivered} · Fleet{" "}
                  {e.meta.fleet} ·{" "}
                  {e.meta.gear
                    ? e.meta.gear
                        .split(",")
                        .map((k) => equipment[+k]?.[0])
                        .join(" / ")
                    : "Standard"}
                  <br />
                </>
              )}
              Previous {e.previous}
              <br />
              SHA-256 {e.hash}
            </code>
          </details>
        ))}
      </div>
    </>
  );
}
function End({ props, open }: { props: MissionProps; open: () => void }) {
  const { s, p, award, retry, garage, campaign, next, home } = props;
  const rank = grade(s),
    won = s.score >= GOAL,
    camp = s.cfg.mode === "Campaign",
    endless = s.cfg.mode === "Endless";
  const [passengers, count] = useState(0);
  useEffect(() => {
    if (!award) return;
    if (props.settings.less) {
      count(40);
      return;
    }
    let n = 0;
    const timer = setInterval(() => {
      count(++n);
      if (n >= 40) clearInterval(timer);
    }, 36);
    return () => clearInterval(timer);
  }, [award, props.settings.less]);
  const events = s.events
    .filter(
      (e) =>
        ["Intel", "Delivery", "Loss", "End"].includes(e.kind) ||
        (e.kind === "Order" && e.message.startsWith("Retreat")),
    )
    .slice(-6);
  return (
    <main
      className={
        "end " + (won ? "successful" : !s.lives ? "fallen" : "overtaken")
      }
    >
      <div className="finalScene" />
      {won && (
        <div className="depart">
          <i />
          <i />
        </div>
      )}
      <div className="closingLine">
        <Crew who={won ? "pilot" : "heir"}>
          <p>
            {won
              ? camp && award
                ? "Passengers secured. We have liftoff."
                : "The last shipment is in. Clear for departure."
              : !s.lives
                ? "We lost the fleet. Pull everyone back."
                : "Seal the depot. The evacuation is on hold."}
          </p>
        </Crew>
      </div>
      <Frame extra="report">
        <div className="eyebrow">
          {won ? "Mission complete" : "Mission failed"} · Rank {rank}
        </div>
        <h1>{s.reason}</h1>
        <Divider />
        <div className="results">
          {["Delivered", "Saved", "Water", "Sabotage"].map((a, i) => (
            <span key={a}>
              {a}
              <b>
                {
                  [
                    s.score + " / " + GOAL,
                    s.lives + " / " + s.cfg.fleet,
                    s.water,
                    s.cfg.region === 3
                      ? s.correct + "/" + s.incidents
                      : s.verdict === "caught"
                        ? "Caught"
                        : s.verdict
                          ? "Missed"
                          : "No signal",
                  ][i]
                }
              </b>
            </span>
          ))}
        </div>
        <div className="timeline">
          {events.map((e) => (
            <div key={e.id}>
              <time>{clock(e.at)}</time>
              {e.message}
            </div>
          ))}
        </div>
        <div className="future">
          {clock((START - s.remaining) / s.cfg.speed)} elapsed · {s.cfg.mode} ·
          Seed {s.cfg.seed}
          {camp && (
            <b>
              {award
                ? "+" + passengers + " evacuated · +3 salvage"
                : "No new rewards"}{" "}
              · {p.cleared.length * 40} / 200 rescued
            </b>
          )}
          {endless && (
            <b>
              Sector {s.cfg.sector}
              {won && s.cfg.sector % 3 === 0 && s.lives < 3
                ? " · One vehicle repaired"
                : ""}
            </b>
          )}
        </div>
        {won && (camp || endless) && (
          <button className="primary" onClick={next}>
            {endless
              ? "Next sector"
              : p.cleared.length === 5
                ? "Campaign summary"
                : "Next district"}
          </button>
        )}
        <div className="endbuttons">
          <button onClick={retry}>{camp ? "Retry" : "Play again"}</button>
          <button onClick={open}>Review decisions</button>
          {camp && (
            <>
              <button onClick={garage}>Garage</button>
              <button onClick={campaign}>Campaign</button>
            </>
          )}
          <button onClick={home}>Menu</button>
        </div>
      </Frame>
    </main>
  );
}

let audio: AudioContext | undefined;
function sound(freq: number, pan = 0) {
  try {
    audio ??= new AudioContext();
    void audio.resume().catch(() => {});
    const o = audio.createOscillator(),
      gain = audio.createGain(),
      t = audio.currentTime;
    o.connect(gain);
    const stereo = audio.createStereoPanner();
    stereo.pan.value = pan;
    gain.connect(stereo);
    stereo.connect(audio.destination);
    o.type = "triangle";
    o.frequency.value = freq;
    o.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.18);
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.start();
    o.stop(t + 0.26);
  } catch {
    /* Audio is optional. */
  }
}
function Modal({
  close,
  children,
}: {
  close?: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close?.();
      }}
    >
      {close && (
        <button className="close" aria-label="Close" onClick={close}>
          <X size={18} />
        </button>
      )}
      {children}
    </dialog>
  );
}
export function Mission(props: MissionProps) {
  const {
    s,
    settings: { mute, less },
    settingsChange,
    checkpoint,
    complete,
    retry: reset,
  } = props;
  const [, draw] = useReducer((n) => n + 1, 0),
    [popup, show] = useState(""),
    [demo, tools] = useState(false);
  const [review, reviewSet] = useState<State | null>(null);
  const lastSaved = useRef(-1),
    done = useRef(false);
  useEffect(() => {
    if (
      s.phase === "live" &&
      s.pos === base &&
      !s.mode &&
      !s.sensor &&
      !s.worm &&
      lastSaved.current !== s.steps
    ) {
      lastSaved.current = s.steps;
      checkpoint(s);
    }
    if (s.phase === "end" && !done.current) {
      done.current = true;
      complete(s);
    }
  }, [s.phase, s.steps, s.mode, s.sensor, s.used]);
  useEffect(
    () => () => {
      if (audio) {
        void audio.close().catch(() => {});
        audio = undefined;
      }
    },
    [],
  );
  const act = (fn: () => void) => {
    fn();
    draw();
    if (!mute) sound(410);
  };
  const live = s.phase === "live",
    started = s.phase !== "brief",
    paused = !!popup || !!s.sensor;
  const pick = (i: number) =>
    act(() => {
      if (!s.mode && s.pos === base) {
        s.error = "";
        s.selected = i;
      }
    });
  useEffect(() => {
    if (!live || paused) return;
    let prev = performance.now();
    const timer = setInterval(() => {
      const now = performance.now(),
        count = s.events.length,
        second = Math.ceil(s.remaining / 1000);
      tick(s, now - prev);
      prev = now;
      if (
        count !== s.events.length ||
        second !== Math.ceil(s.remaining / 1000)
      ) {
        const last = s.events.at(-1);
        if (!mute && count !== s.events.length)
          sound(
            last?.kind === "Delivery"
              ? 880
              : last?.kind === "Warning"
                ? 92
                : 210,
            s.tracks.length
              ? ((s.tracks[Math.max(s.committed, 0)].p % 20) - 9.5) / 10
              : 0,
          );
        draw();
      }
    }, 40);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        tools(false);
        show("pause");
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      clearInterval(timer);
      window.removeEventListener("keydown", key);
    };
  }, [s, live, paused, mute]);
  const open = () => {
      tools(false);
      reviewSet(null);
      show("journal");
    },
    edit = () =>
      act(() => {
        const copy = { ...s, events: structuredClone(s.events) };
        tamper(copy.events);
        tools(false);
        reviewSet(copy);
        show("journal");
      });
  return (
    <div
      className={
        "app " + (less ? "still " : "") + s.phase + " district" + s.cfg.region
      }
      style={
        {
          "--land": "url(" + regions[s.cfg.region].scene + ")",
        } as React.CSSProperties
      }
    >
      {!started ? (
        <Brief {...{ s, act, pick }} />
      ) : live ? (
        <Live {...{ s, act, pick, open }} />
      ) : (
        <End props={props} open={open} />
      )}
      <nav className="tools">
        {!started && (
          <button title="Back" aria-label="Back" onClick={props.back}>
            <Undo2 size={17} />
          </button>
        )}
        {live && (
          <button
            aria-label="Pause"
            title="Pause (Esc)"
            onClick={() => {
              show("pause");
              tools(false);
            }}
          >
            <Pause size={17} />
          </button>
        )}
        <button
          aria-label={mute ? "Enable sound" : "Mute"}
          title={mute ? "Enable sound" : "Mute"}
          onClick={() => {
            if (mute) sound(480);
            settingsChange({ mute: !mute });
          }}
        >
          {mute ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <button
          title="Reduced motion"
          aria-label="Reduced motion"
          aria-pressed={less}
          onClick={() => settingsChange({ less: !less })}
        >
          <Zap size={17} />
        </button>
        {started && (props.demo || s.cfg.mode === "Classic") && (
          <button
            className="demo"
            aria-expanded={demo}
            onClick={() => tools(!demo)}
          >
            Demo <ChevronDown size={14} />
          </button>
        )}
        {demo && (
          <section>
            <button
              disabled={
                !live ||
                !!s.mode ||
                !sand(s.pos, s) ||
                !s.tracks.length ||
                !!s.worm
              }
              onClick={() =>
                act(() => {
                  warn(s);
                  tools(false);
                })
              }
            >
              Trigger Worm Warning
            </button>
            <button
              disabled={!live || !!s.mode || !!s.verdict}
              onClick={() =>
                act(() => {
                  inject(s);
                  tools(false);
                })
              }
            >
              Trigger Fake Sensor
            </button>
            <button
              disabled={s.events.length < 2 || !!check(s.events).broken}
              onClick={edit}
            >
              Tamper Record
            </button>
            <button onClick={reset}>Reset Run</button>
          </section>
        )}
      </nav>
      {s.sensor && (
        <Modal>
          <Breach {...{ s, act }} />
        </Modal>
      )}
      {popup && (
        <Modal close={() => show("")}>
          {popup === "journal" ? (
            <Journal s={review ?? s} edit={edit} />
          ) : (
            <>
              <h2>Mission paused</h2>
              <p>
                Move to your selected field, mine, then return to bank your
                cargo. Each tile and dig costs one water. Scan reveals nearby
                risk values for {s.cfg.kit.includes(2) ? 5 : 3} actions.
              </p>
              <p>
                During a warning, each tile, scan or dig spends one action.
                Reach rock or clear the red zone by the fifth action.
              </p>
              <p>
                {s.cfg.mode === "Campaign"
                  ? "Leaving resumes from the last base checkpoint. Equipment changes apply to new missions."
                  : "Leaving ends this attempt."}
              </p>
              <div className="choices">
                <button onClick={props.home}>Main menu</button>
                <button onClick={props.retry}>Restart</button>
              </div>
              <button className="primary" onClick={() => show("")}>
                Resume mission
              </button>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
