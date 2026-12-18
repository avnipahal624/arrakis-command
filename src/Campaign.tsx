import { Crew } from "./Crew";
import { useState, useEffect, useRef } from "react";
import {
  Radio,
  RefreshCw,
  Cog,
  Check,
  Droplet,
  Fuel,
  Plane,
  AudioLines,
} from "lucide-react";
import {
  type State,
  type Run,
  base,
  classic,
  equipment,
  regions,
  fresh,
  clock,
  START,
  GOAL,
  copyState,
} from "./game";
import {
  empty,
  blank,
  encode,
  readSave,
  key,
  randomSeed,
  rank,
  equip,
  clear,
  daily,
  nextSector,
  type Profile,
  type Result,
  type Save,
} from "./profile";
import { Planet } from "./Planet";
import { Brand, Frame, Insignia, Divider } from "./art";
import { Mission } from "./mission";
import "./campaign.css";
const parts = [Cog, Fuel, Radio, Droplet, AudioLines, Plane];
const spots = [
  [44, 49],
  [27, 40],
  [69, 23],
  [53, 32],
  [33, 20],
  [71, 52],
];
function Garage({
  p,
  buy,
  back,
}: {
  p: Profile;
  buy: (i: number) => void;
  back: () => void;
}) {
  const [i, select] = useState(0),
    owned = p.owned.includes(i),
    fitted = p.kit.includes(i),
    part = equipment[i],
    Icon = parts[i];
  const utility = p.kit.find((k) => k >= 3);
  return (
    <main className="bay">
      <div className="bayTitle">
        <h1>Command Garage</h1>
        <strong>
          <Cog /> {p.salvage} salvage
        </strong>
      </div>
      <div className="hangar">
        <div className="rig">
          <div className="equipmentPhoto">
            {spots.map(([x, y], j) => (
              <button
                key={j}
                title={equipment[j][0]}
                aria-label={"Inspect " + equipment[j][0]}
                aria-pressed={i === j}
                onClick={() => select(j)}
                className="hotspot"
                style={{ left: x + "%", top: y + "%" }}
              />
            ))}
          </div>
        </div>
        <div className="parts">
          {equipment.map(([name], j) => {
            const Part = parts[j];
            return (
              <button key={j} aria-pressed={i === j} onClick={() => select(j)}>
                <Part />
                {name}
                {p.kit.includes(j) && <Check size={14} />}
              </button>
            );
          })}
        </div>
      </div>
      <Frame extra="mechanic">
        <div className="blueprint">
          <div
            key={i}
            className="partView"
            style={{
              backgroundPosition: spots[i][0] + "% " + spots[i][1] + "%",
            }}
          />
          <Icon size={40} strokeWidth={1.4} />
        </div>
        <h2>{part[0]}</h2>
        <Divider />
        <Crew who="engineer">
          <p>{part[4]}</p>
        </Crew>
        <span className="eyebrow">{part[1]}</span>
        <div className="upgrade">
          {part[fitted ? 3 : 2]} <span>→</span> <b>{part[fitted ? 2 : 3]}</b>
        </div>
        <p className="status">
          {fitted
            ? "Installed for new campaign missions"
            : i > 2 && utility !== undefined
              ? "Replaces " + equipment[utility][0]
              : "Fits the " +
                (["engine", "tank", "sensor"][i] ?? "utility") +
                " slot"}
        </p>
        <button
          className="primary"
          disabled={!owned && p.salvage < 2}
          onClick={() => buy(i)}
        >
          {fitted
            ? "Remove"
            : owned
              ? "Equip"
              : p.salvage < 2
                ? "Need 2 salvage"
                : "Install · 2 salvage"}
        </button>
        <small>
          {!owned && p.salvage < 2
            ? "Earn 3 salvage on your first clear of a district."
            : "Owned parts can be swapped for free."}
        </small>
      </Frame>
      <button className="back" onClick={back}>
        Back
      </button>
    </main>
  );
}
function Setup({
  endless,
  start,
}: {
  endless: boolean;
  start: (c: Run) => void;
}) {
  const [cfg, change] = useState<Run>(() => ({
    ...classic,
    seed: randomSeed(),
    mode: endless ? "Endless" : "Sandbox",
  }));
  const set = (params: Partial<Run>) => change({ ...cfg, ...params });
  const valid =
    Number.isInteger(cfg.seed) && cfg.seed >= 1 && cfg.seed <= 99999999;
  const s = fresh(valid ? cfg : { ...cfg, seed: 1 });
  return (
    <>
      <h2>{endless ? "Endless Survival" : "Sandbox"}</h2>
      <div
        className="mapPreview"
        style={{ backgroundImage: "url(" + regions[s.cfg.region].scene + ")" }}
      >
        {[...s.walls, ...s.fields.map((f) => f.p), base].map((p) => (
          <i
            key={p}
            style={{
              left: (p % 20) * 5 + "%",
              top: Math.floor(p / 20) * 5 + "%",
              background:
                p === base ? "cyan" : s.walls.has(p) ? "#141320cf" : "#ffcc53",
            }}
          />
        ))}
        <span>{regions[s.cfg.region].name}</span>
      </div>
      <label>
        Map seed
        <input
          type="number"
          value={cfg.seed || ""}
          min={1}
          max={99999999}
          onChange={(e) => set({ seed: Number(e.target.value) })}
        />
        <button
          aria-label="Reroll seed"
          onClick={() => set({ seed: randomSeed() })}
        >
          <RefreshCw size={16} />
        </button>
      </label>
      {endless ? (
        <>
          <label>
            Difficulty
            <select
              value={cfg.difficulty}
              onChange={(e) => set({ difficulty: +e.target.value })}
            >
              {["Scout", "Veteran", "Nightmare"].map((v, i) => (
                <option value={i} key={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <p>
            Bank 200 per sector. Water refills each time. Surviving harvesters
            carry over, with a repair after every third launch. Higher
            difficulty attracts worms sooner.
          </p>
        </>
      ) : (
        <>
          <label>
            Region
            <select
              value={cfg.region}
              onChange={(e) => set({ region: +e.target.value })}
            >
              {regions.map((r, i) => (
                <option key={i} value={i}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          {(
            [
              ["water", "Water", 50, 200, 5],
              ["fleet", "Fleet", 1, 6, 1],
              ["richness", "Spice yield", 0.5, 2, 0.25],
              ["worms", "Worms", 0, 3, 1],
              ["speed", "Storm speed", 0.5, 3, 0.5],
            ] as const
          ).map(([k, name, min, max, step]) => (
            <label key={k}>
              {name}
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={cfg[k]}
                onChange={(e) => set({ [k]: +e.target.value })}
              />
              <b>
                {cfg[k]}
                {["speed", "richness"].includes(k) ? "×" : ""}
              </b>
            </label>
          ))}
        </>
      )}
      <button className="primary" disabled={!valid} onClick={() => start(cfg)}>
        {valid ? "View briefing" : "Enter seed 1–99999999"}
      </button>
    </>
  );
}
type Page =
  | "home"
  | "planet"
  | "garage"
  | "modes"
  | "settings"
  | "confirm"
  | "delete"
  | "sandbox"
  | "endless"
  | "records"
  | "summary"
  | "mission";
type Trip = { s: State; total: number; elapsed: number; id: number };
export function Campaign({back3D}:{back3D:()=>void}) {
  const [initial] = useState(readSave),
    [data, save] = useState(initial.data),
    [notice, notify] = useState(initial.warning);
  const [demo, toggle] = useState(false),
    [trial, setTrial] = useState(() => empty(true)),
    [page, nav] = useState<Page>("home"),
    [i, choose] = useState(0),
    [origin, from] = useState<Page>("home");
  const [trip, setTrip] = useState<Trip | null>(null),
    [award, earned] = useState(false);
  const [testSettings, setTestSettings] = useState(data.settings);
  const id = useRef(0),
    p = demo ? trial : data.profile,
    settings = demo ? testSettings : data.settings,
    openIndex =
      p.cleared.length === 5
        ? 4
        : regions.findIndex((_, j) => !p.cleared.includes(j));
  function write(next: Save, force = false) {
    save(next);
    if (!notice || force)
      try {
        localStorage.setItem(key, encode(next));
        notify("");
      } catch {
        notify("Storage unavailable. Progress is held in memory.");
      }
  }
  function update(next: Profile) {
    if (demo) setTrial(next);
    else write({ ...data, profile: next });
  }
  function home() {
    nav("home");
    setTrip(null);
  }
  function globe(index = openIndex) {
    choose(index);
    nav("planet");
    setTrip(null);
  }
  function garage(where: Page) {
    from(where);
    nav("garage");
  }
  function run(c: Run, s = fresh(c), total = 0, elapsed = 0) {
    earned(false);
    setTrip({ s, id: ++id.current, total, elapsed });
    nav("mission");
  }
  function start(j: number) {
    run({
      ...classic,
      mode: "Campaign",
      region: j,
      kit: [...p.kit],
      seed: p.seed,
    });
  }
  function newCampaign() {
    const next = empty(demo);
    next.started = true;
    update(next);
    globe(0);
  }
  function settingsChange(changes: Partial<Save["settings"]>) {
    if (demo) {
      setTestSettings({ ...testSettings, ...changes });
      return;
    }
    write({ ...data, settings: { ...settings, ...changes } });
  }
  function back() {
    if (page === "home") return;
    if (page === "garage") nav(origin);
    else if (page === "sandbox" || page === "records") nav("modes");
    else if (page === "delete") nav("settings");
    else if (page === "mission" && trip?.s.cfg.mode === "Campaign")
      globe(trip.s.cfg.region);
    else if (page === "mission" && trip?.s.cfg.mode !== "Endless") nav("modes");
    else home();
  }
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && page !== "mission") back();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  });
  function checkpoint(s: State) {
    if (s.cfg.mode === "Campaign") update({ ...p, checkpoint: copyState(s) });
  }
  function complete(s: State) {
    const c = s.cfg;
    if (c.mode === "Campaign") {
      earned(!p.cleared.includes(c.region) && s.score >= GOAL);
      update(clear({ ...p, checkpoint: null }, s));
      return;
    }
    if (demo || c.mode === "Sandbox") return;
    const result: Result = {
      day: new Date().toISOString().slice(0, 10),
      mode: c.mode,
      seed: c.seed,
      score: (trip?.total ?? 0) + s.score,
      sectors: c.sector - 1 + Number(s.score >= 200),
      time: (trip?.elapsed ?? 0) + START - s.remaining,
      rank: rank(s),
    };
    write({ ...data, records: [result, ...data.records].slice(0, 60) });
  }

  const inMission = page === "mission" && trip;
  return (
    <div
      className={
        "shell " +
        (settings.less ? "still " : "") +
        (settings.contrast ? "contrast" : "")
      }
    >
      <svg style={{ position: "absolute" }} width={0} height={0}>
        <defs>
          <linearGradient id="brass" x1="0" y1="0" x2="1" y2=".7">
            <stop stopColor="#875120" />
            <stop offset=".45" stopColor="#ffdf8c" />
            <stop offset="1" stopColor="#9d5a21" />
          </linearGradient>
        </defs>
      </svg>
      {demo && <span className="trial">Demo profile</span>}
      {notice && (
        <div className="saveWarning" role="alert">
          {notice}
        </div>
      )}
      {page === "home" ? (
        <main
          className="titleScene"
          onPointerMove={(e) => {
            if (settings.less) return;
            e.currentTarget.style.setProperty(
              "--drift",
              (e.clientX / window.innerWidth - 0.5) * 14 + "px",
            );
            e.currentTarget.style.setProperty(
              "--rise",
              (e.clientY / window.innerHeight - 0.5) * 10 + "px",
            );
          }}
        >
          <div className="duneWall" />
          <div className="eclipse" />
          <div className="wind" />

          <div className="motefield">
            {Array.from({ length: 50 }, (_, j) => (
              <i
                key={j}
                style={{
                  top: ((j * 43) % 100) + "%",
                  left: ((j * 73) % 100) + "%",
                  animationDelay: -j * 0.39 + "s",
                  animationDuration: 5 + (j % 8) + "s",
                }}
              />
            ))}
          </div>
          <div className="gild" />
          <div className="titleColumn">
            <Insignia />
            <Brand />
            <nav className="menu" aria-label="Main menu">
              <button onClick={back3D}>3D expedition</button>
              {p.started && (
                <button
                  onClick={() =>
                    p.checkpoint
                      ? run(p.checkpoint.cfg, copyState(p.checkpoint))
                      : globe()
                  }
                >
                  Continue campaign
                </button>
              )}
              {p.checkpoint && (
                <button onClick={() => globe(p.checkpoint?.cfg.region)}>
                  Campaign map
                </button>
              )}
              <button
                onClick={() => (p.started ? nav("confirm") : newCampaign())}
              >
                New campaign
              </button>
              <button onClick={() => nav("endless")}>Endless survival</button>
              <button onClick={() => garage("home")}>Command garage</button>
              <button onClick={() => nav("modes")}>Other modes</button>
              <button onClick={() => nav("settings")}>Settings</button>
            </nav>
          </div>
          <div className="manifest">
            <span>
              Evacuated　<b>{p.cleared.length * 40} / 200</b>
            </span>
            {p.started && (
              <small>
                {p.cleared.length === 5 ? (
                  <button onClick={() => nav("summary")}>
                    Campaign summary ›
                  </button>
                ) : (
                  (p.checkpoint ? "Base checkpoint · " : "Next · ") +
                  regions[p.checkpoint?.cfg.region ?? openIndex].name
                )}
              </small>
            )}
          </div>
          <button
            className="demoProfile"
            onClick={() => {
              if (!demo) {
                setTestSettings(data.settings);
                setTrial(empty(true));
              }
              toggle(!demo);
            }}
          >
            {demo ? "Exit demo" : "Demo profile"}
          </button>
        </main>
      ) : page === "planet" ? (
        <Planet
          {...{ p, demo, i, choose, less: settings.less }}
          garage={() => garage("planet")}
          brief={() =>
            p.checkpoint?.cfg.region === i
              ? run(p.checkpoint.cfg, copyState(p.checkpoint))
              : start(i)
          }
          back={home}
        />
      ) : page === "garage" ? (
        <Garage p={p} buy={(j) => update(equip(p, j))} back={back} />
      ) : inMission ? (
        <Mission
          key={trip.id}
          {...{
            s: trip.s,
            settings,
            settingsChange,
            checkpoint,
            complete,
            back,
            home,
            award,
            demo,
            p,
          }}
          retry={() =>
            run(
              trip.s.cfg.mode === "Campaign"
                ? { ...trip.s.cfg, kit: [...p.kit] }
                : trip.s.cfg,
              undefined,
              trip.total,
              trip.elapsed,
            )
          }
          next={() => {
            const s = trip.s;
            if (s.cfg.mode === "Endless")
              run(
                nextSector(s),
                undefined,
                trip.total + s.score,
                trip.elapsed + START - s.remaining,
              );
            else if (p.cleared.length === 5) nav("summary");
            else globe(openIndex);
          }}
          garage={() => garage("planet")}
          campaign={() => globe(trip.s.cfg.region)}
        />
      ) : (
        <main className={"subPage " + page}>
          <section className="box">
            {page === "modes" && (
              <>
                <h2>Other modes</h2>
                <Divider />
                <button onClick={() => run(classic)}>
                  Classic · The Last Harvest
                </button>
                <button onClick={() => run(daily())}>
                  Daily challenge · {new Date().toISOString().slice(0, 10)} UTC
                </button>
                <button onClick={() => nav("sandbox")}>Sandbox</button>
                <button onClick={() => nav("records")}>Local records</button>
              </>
            )}
            {(page === "sandbox" || page === "endless") && (
              <Setup endless={page === "endless"} start={(c) => run(c)} />
            )}
            {page === "records" && (
              <>
                <h2>Local records</h2>
                <span className="eyebrow">On this device</span>
                {demo ? (
                  <p>Demo runs do not affect your records.</p>
                ) : data.records.length ? (
                  <div className="records">
                    {data.records.map((r, j) => (
                      <article key={j}>
                        <b>
                          {r.mode} · {r.day} · Rank {r.rank}
                        </b>
                        <br />
                        {r.score} spice · {r.sectors} clear · {clock(r.time)} ·
                        Seed {r.seed}
                      </article>
                    ))}
                  </div>
                ) : (
                  <p>
                    Finish a Classic, Endless or Daily run to see its result
                    here.
                  </p>
                )}
              </>
            )}
            {page === "summary" && (
              <>
                <Insignia />
                <h2>All ships away</h2>
                <p>200 people evacuated in five launches.</p>
                {regions.map((r, j) => (
                  <label key={j}>
                    <Check /> {r.name}
                    <b>40 · Rank {p.best[j]}</b>
                  </label>
                ))}
                <button onClick={() => globe()}>Campaign map</button>
              </>
            )}
            {page === "settings" && (
              <>
                <h2>Settings</h2>
                {(["mute", "less", "contrast"] as const).map((k, j) => (
                  <button
                    key={k}
                    aria-pressed={settings[k]}
                    onClick={() => settingsChange({ [k]: !settings[k] })}
                  >
                    {["Mute sound", "Reduced motion", "High contrast"][j]} ·{" "}
                    {settings[k] ? "On" : "Off"}
                  </button>
                ))}
                <p>
                  Use Tab to select, Enter to confirm and Esc to pause or go
                  back. Drag the planet or use the left and right keys.
                </p>
                <p>
                  Campaign progress saves on this device. Interrupted
                  expeditions restart at the last base checkpoint, with the
                  equipment fitted at launch.
                </p>
                <button
                  onClick={() => {
                    if (demo) {
                      setTrial(empty(true));
                      home();
                    } else nav("delete");
                  }}
                >
                  {demo ? "Reset demo profile" : "Reset local data"}
                </button>
              </>
            )}
            {(page === "confirm" || page === "delete") && (
              <>
                <h2>
                  {page === "confirm" ? "Start over?" : "Erase local data?"}
                </h2>
                <p>
                  {page === "confirm"
                    ? "Your existing campaign, salvage and garage will be replaced."
                    : "This erases all campaign saves, settings and records on this device."}
                </p>
                <button
                  onClick={() => {
                    if (page === "confirm") newCampaign();
                    else {
                      write(blank(), true);
                      home();
                    }
                  }}
                >
                  {page === "confirm" ? "Replace campaign" : "Erase local data"}
                </button>
              </>
            )}
            <button className="subBack" onClick={back}>
              {page === "confirm" || page === "delete" ? "Cancel" : "Back"}
            </button>
            {page === "settings" && (
              <small className="credits">
                Mars texture ·{" "}
                <a
                  href="https://www.solarsystemscope.com/textures/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Solar System Scope
                </a>{" "}
                ·{" "}
                <a
                  href="https://creativecommons.org/licenses/by/4.0/"
                  target="_blank"
                  rel="noreferrer"
                >
                  CC BY 4.0
                </a>{" "}
                · projected and shaded
                <br />
                Crawler · NASA / Kim Shiflett
                <br />
                Eclipse · NASA / Aubrey Gemignani
              </small>
            )}
          </section>
        </main>
      )}
    </div>
  );
}
export type MissionProps = {
  s: State;
  settings: Save["settings"];
  settingsChange: (v: Partial<Save["settings"]>) => void;
  checkpoint: (s: State) => void;
  complete: (s: State) => void;
  back: () => void;
  home: () => void;
  retry: () => void;
  next: () => void;
  garage: () => void;
  campaign: () => void;
  award: boolean;
  demo: boolean;
  p: Profile;
};
