import { useState, useMemo } from "react";
import {
  Activity,
  ArrowRight,
  Clock3,
  Droplet,
  ShieldCheck,
  TriangleAlert,
  Download,
} from "lucide-react";
import {
  goals,
  itineraries,
  selectPlans,
  signs,
  cycle,
  type Priority,
  type Sample,
} from "./planning";
import { type Run3D } from "./sim";
import { regions } from "./progress";
import { accounting, downloadReport } from "./mission";
import "./strategy.css";

const time = (seconds: number) =>
  Math.floor(Math.ceil(seconds) / 60) +
  ":" +
  String(Math.ceil(seconds) % 60).padStart(2, "0");
const num = (n: number) => Number(n.toFixed(1));
const priorities = Object.keys(goals) as Priority[];
const icons = { time: Clock3, water: Droplet, danger: Activity };

export function Trace({
  samples,
  end,
  contact,
  work,
  observed = false,
}: {
  samples: Sample[];
  end: number;
  contact: number[];
  work?: number[];
  observed?: boolean;
}) {
  const sx = (n: number) => (n * 600) / Math.max(end, 1),
    sy = (n: number) => 112 - 1.04 * n;
  const line = samples
    .map(({ t, heat }) => sx(t).toFixed(1) + "," + sy(heat).toFixed(1))
    .join(" ");
  const peak = Math.round(Math.max(0, ...samples.map((p) => p.heat)));
  return (
    <div className="signals">
      <div className="signalKey">
        <strong>{observed ? "Recorded" : "Projected"} vibration</strong>
        <span>Peak {peak}%</span>
      </div>
      <div className="plot">
        <svg
          viewBox="0 0 600 120"
          preserveAspectRatio="none"
          role="img"
          aria-label={`Vibration over ${time(end)}. Peak ${peak}%. ${contact.length} worm signs.`}
        >
          <defs>
            <linearGradient id="waveTint" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#66f3ef" stopOpacity=".34" />
              <stop offset="1" stopColor="#66f3ef" stopOpacity=".01" />
            </linearGradient>
          </defs>
          {Array.from({ length: 11 }, (_, i) => (
            <path key={i} d={`M${i * 60} 0v120`} stroke="#9ad9dd1f" />
          ))}
          {[0, 25, 50, 75, 100].map((n) => (
            <path key={n} d={`M0 ${sy(n)}h600`} stroke="#9ad9dd25" />
          ))}
          {work && (
            <rect
              x={sx(work[0])}
              y="0"
              width={sx(work[1] - work[0])}
              height="120"
              fill="#ffc26831"
            />
          )}
          <rect
            x="0"
            y={sy(69)}
            width="600"
            height={sy(61) - sy(69)}
            fill="#ff785f33"
          />
          <path d={`M0 ${sy(65)}h600`} stroke="#ff987b" strokeDasharray="6 6" />
          <polygon
            points={"0,112 " + line + " " + sx(end) + ",112"}
            fill="url(#waveTint)"
          />
          <polyline
            points={line}
            stroke="#90efe5"
            strokeWidth="2.5"
            fill="none"
            vectorEffect="non-scaling-stroke"
          />
          {contact.map((n, i) => (
            <path
              key={i}
              d={`M${sx(n)} 0v120m-6 -78l6 -6 6 6 -6 6Z`}
              stroke="#ff9174"
              fill="#ff9174"
              strokeWidth="2"
            />
          ))}
        </svg>
      </div>
      <div className="axis">
        <span>0:00</span>
        <span>
          {work && work[1] > work[0] && <i>▥ Drill window　</i>}
          <em>┄ 61–69% rupture band</em>
        </span>
        <span>{time(end)}</span>
      </div>
    </div>
  );
}

export function Strategy({
  s,
  follow,
  back,
}: {
  s: Run3D;
  follow: () => void;
  back: () => void;
}) {
  const [priority, setPriority] = useState<Priority>(
    s.orders?.priority ?? "water",
  );
  const [reserve, protect] = useState(s.orders?.reserve ?? 0);
  const [first, force] = useState(-2);
  const [step, focus] = useState(0);
  const options = useMemo(() => itineraries(s), [s]);
  const ranks = useMemo(
    () => selectPlans(s, options, reserve, first),
    [s, options, reserve, first],
  );
  const plan = ranks[priority] ?? ranks.nearest;
  const leg = plan?.legs[step] ?? plan?.legs[0];
  const fieldName = (index: number) =>
    index < 0 ? "Return to depot" : s.fields[index].name;
  const shortage = plan
    ? Math.max(
        0,
        Math.ceil(plan.water + reserve - s.water),
        plan.water >= s.water ? 1 : 0,
      )
    : 0;
  const overtime = plan ? Math.max(0, Math.ceil(plan.time - s.time)) : 0;
  return (
    <div className="dispatch">
      <header>
        <div>
          <small>{regions[s.profile.area][0]}　/　Mission plan</small>
          <h2>Bring home {200 - s.bank} spice</h2>
        </div>
        <div className="missionTotals">
          <span>
            <Droplet />
            {Math.floor(s.water)} water
          </span>
          <span>
            <Clock3 />
            {time(s.time)}
          </span>
          <span>{s.cargo} aboard</span>
        </div>
      </header>
      <div className="missionFilters">
        <label>
          First stop{" "}
          <select
            value={first}
            onChange={(e) => {
              force(Number(e.target.value));
              focus(0);
            }}
          >
            <option value={-2}>Best available</option>
            {s.cargo > 0 && <option value={-1}>Return to depot</option>}
            {s.fields.map((f, i) => (
              <option
                key={i}
                value={i}
                disabled={!s.stocks[i] || s.cargo >= s.cap}
              >
                {f.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Keep in reserve{" "}
          <input
            type="range"
            min="0"
            max={Math.max(reserve, Math.floor(s.water))}
            value={reserve}
            onChange={(e) => {
              protect(+e.target.value);
              focus(0);
            }}
            aria-valuetext={reserve + " water"}
          />{" "}
          <output>{reserve} water</output>
        </label>
        <span>{ranks.count} plans fit</span>
      </div>
      <div className="priorities">
        {priorities.map((k) => {
          const item = ranks[k],
            Icon = icons[k];
          return (
            <button
              key={k}
              aria-pressed={k === priority}
              onClick={() => {
                setPriority(k);
                focus(0);
              }}
            >
              <strong>
                <Icon />
                {goals[k]}
                {priority === k && " ✓"}
              </strong>
              <span>
                {item
                  ? `${time(item.time)} · ${item.water} water · ${signs(item)} worm sign${signs(item) === 1 ? "" : "s"}`
                  : "No feasible plan"}
              </span>
            </button>
          );
        })}
      </div>
      {leg && plan ? (
        <div className="missionBody">
          <div className="itinerary">
            <h3>
              {ranks.count ? "Delivery order" : "Closest estimate"}{" "}
              <span>Each trip returns to base</span>
            </h3>
            {plan.legs.map((l, i) => (
              <button
                key={i}
                aria-pressed={step === i}
                onClick={() => focus(i)}
              >
                <b>0{i + 1}</b>
                <span>
                  <strong>{fieldName(l.field)}</strong>
                  <br />
                  {l.safe ? "Safest" : "Fastest"} ·{" "}
                  {l.digs
                    ? l.digs + " digs · " + (l.quiet ? "Quiet" : "Standard")
                    : "Unload"}
                </span>
                <span>
                  {l.cargo} spice
                  <br />
                  {l.water} water
                </span>
              </button>
            ))}
          </div>
          <div className="missionGraph">
            <h3>
              {fieldName(leg.field)}{" "}
              <span>
                {leg.distance} m · {time(leg.seconds)}
              </span>
            </h3>
            <Trace
              samples={leg.trace}
              end={leg.seconds}
              work={[leg.arrival, leg.departure]}
              contact={leg.signs}
            />
            <div className="legInfo">
              {leg.signs.length
                ? `First sign ~${time(leg.signs[0])} into trip · Budget ${leg.defense} water for pulses`
                : leg.trace.some((q) => q.heat >= 61)
                  ? "Near the rupture band. Brake if tremors rise."
                  : "No predicted breach on this trip. Monitor vibration."}
            </div>
          </div>
        </div>
      ) : (
        <div className="planBlocked">
          No complete route fits four trips. Check field stocks or choose
          another first stop.
        </div>
      )}
      <div className="planNote">
        Rule-based estimates assume steady travel, correct checks and pulse
        defense. Quiet drilling takes {cycle(s.config.drillSeconds, true)} s per
        dig instead of {s.config.drillSeconds} s. The drill stops if the next
        dig would cut into your return budget.
      </div>
      <div className="planActions">
        <strong aria-live="polite">
          {ranks.count && plan ? (
            <>
              <ShieldCheck />
              Projected finish · {Math.floor(s.water - plan.water)} water left ·{" "}
              {time(s.time - plan.time)} spare
            </>
          ) : (
            <>
              <TriangleAlert />
              {plan
                ? [
                    shortage ? shortage + " more water needed" : "",
                    overtime ? overtime + " s over time" : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : "No route to quota"}
            </>
          )}
        </strong>
        {s.orders && (
          <button
            onClick={() => {
              s.cancelOrders();
              s.open("play");
            }}
          >
            Clear plan
          </button>
        )}
        <button onClick={back}>Route desk</button>
        <button
          className="wglaunch"
          disabled={!ranks.count}
          onClick={() => {
            if (plan && s.dispatch(plan, reserve, priority)) follow();
          }}
        >
          Start plan <ArrowRight />
        </button>
      </div>
    </div>
  );
}

export function Report({ s, back }: { s: Run3D; back: () => void }) {
  const a = accounting(s);
  return (
    <div className="dispatch report">
      <header>
        <div>
          <small>
            {regions[s.profile.area][0]}　/　{time(300 - s.time)} elapsed
          </small>
          <h2>Expedition report</h2>
        </div>
        <div className="missionTotals">
          <span>{s.bank} delivered</span>
          <span>{num(s.water)} water left</span>
        </div>
      </header>
      <div className="missionBody">
        <div className="ledgerTotals">
          <h3>
            Water spent{" "}
            <span>
              {num(a.spent)} / {s.config.tank}
            </span>
          </h3>
          {(
            [
              ["Travel", a.driving],
              ["Drilling", a.drilling],
              ["Defense", a.defense],
            ] as const
          ).map(([title, n]) => (
            <div key={title}>
              <span>{title}</span>
              <progress
                aria-label={title + " water"}
                max={s.config.tank}
                value={n}
              />
              {num(n)}
            </div>
          ))}
          <h3>
            Spice balance <span>{a.extracted} mined</span>
          </h3>
          <div>
            {s.bank} delivered + {s.cargo} aboard + {a.lost} lost
          </div>
          <div>
            {a.balanced ? "✓ Resources reconcile" : "⚠ Check resource records"}{" "}
            · {a.integrity}% integrity
          </div>
        </div>
        <div className="missionGraph">
          <Trace
            observed
            samples={s.frames}
            end={300 - s.time}
            contact={s.frames
              .filter((f) => f.msg === "Worm sign")
              .map((f) => f.t)}
          />
          <div className="legInfo">
            {s.hit} confirmed · {s.miss} false alarms · {a.missed} unannounced
            breaches
          </div>
          <div>
            {a.error === null
              ? "No confirmed warnings to time."
              : "Mean absolute warning error · " + a.error.toFixed(2) + " s"}
          </div>
        </div>
      </div>
      <div
        className="reportLog"
        tabIndex={0}
        aria-label="Trip comparisons and security checks"
      >
        <h3>Planned → actual</h3>
        {s.receipts.length ? (
          s.receipts.map((r, i) => (
            <div key={i}>
              <b>{r.field}</b>　{r.planned} → {r.actual} spice　·　{r.budget} →{" "}
              {num(r.used)} water　·　{r.seconds} → {Math.round(r.elapsed)} s
            </div>
          ))
        ) : (
          <div>No planned trips completed.</div>
        )}
        <h3>Security checks</h3>
        {s.incidents.length ? (
          s.incidents.map((r, i) => (
            <div key={i}>
              {time(r.t)}　{r.resolved ? "✓" : "×"} {r.event}　·　{r.detail}
            </div>
          ))
        ) : (
          <div>No checks completed.</div>
        )}
      </div>
      <div className="planActions">
        <span>Local integrity demonstration · Rule-based forecasts</span>
        <button onClick={() => downloadReport(s)}>
          <Download />
          Export JSON
        </button>
        <button className="wglaunch" onClick={back}>
          Debrief
        </button>
      </div>
    </div>
  );
}
