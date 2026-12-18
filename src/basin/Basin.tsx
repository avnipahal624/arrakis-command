import { useEffect, useRef, useState } from "react";
import {
  Volume2,
  VolumeX,
  Pause,
  Map as MapIcon,
  BookOpen,
  ShieldCheck,
  Droplet,
  Box,
  Truck,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Play,
  RotateCcw,
  Home,
} from "lucide-react";
import {
  Run3D,
  veins,
  dock,
  rocks,
  dist,
  bearing,
  angle,
  length,
  route,
  clamp,
} from "./sim";
import { createWorld } from "./world";
import { audio } from "./sound";
import { check } from "../ledger";
import "./basin.css";
const time = (t: number) =>
  Math.floor(Math.ceil(t) / 60) +
  ":" +
  String(Math.ceil(t) % 60).padStart(2, "0");
function Guide() {
  return (
    <div className="instructions">
      <p>
        Deliver <b>200 spice</b> to Windward Gate before the storm. Each
        harvester carries 100. The five-minute clock starts when you board.
      </p>
      <div>
        <kbd>W S</kbd> Walk or drive <kbd>A D</kbd> Turn <kbd>Space</kbd> Brake
      </div>
      <div>
        <kbd>E</kbd> Board, mine or exit <kbd>G</kbd> Follow route <kbd>R</kbd>{" "}
        Return
      </div>
      <div>
        <kbd>M</kbd> Choose field <kbd>F</kbd> Sonic pulse <kbd>T</kbd> Thumper
      </div>
      <p>
        Drag to look around. Double-click to reset. Hold Q to face the worm.
        Hold F to hit it three times within 105 m or drop a thumper and get 14 m
        away. Each shot costs 1 water.
      </p>
      <p>
        Drive through the gate to unload. Compare the scale against your cargo
        and reject any altered entry. Press Esc to pause.
      </p>
    </div>
  );
}
function Radar({ s, large = false }: { s: Run3D; large?: boolean }) {
  const path = large
    ? route(s, s.destination, s.worm ?? undefined)
    : s.auto
      ? s.path
      : [s.destination];
  const w = s.worm;
  return (
    <svg
      className={large ? "atlas" : "wgradar"}
      viewBox={large ? "-250 -384 500 464" : "-109 -109 218 218"}
      aria-label="Route and worm tracker"
    >
      <g
        transform={
          large
            ? ""
            : `rotate(${(-s.yaw * 180) / Math.PI}) translate(${-s.x} ${s.z})`
        }
      >
        <g stroke="#e6dfcd" opacity=".14" strokeWidth=".7">
          {Array.from({ length: 13 }, (_, i) => (
            <path
              key={i}
              d={`M${i * 40 - 240} -380 v480 M-240 ${i * 40 - 380} h480`}
            />
          ))}
        </g>
        <path
          d="M-240 -60 H-16 V0 H-240 M240 -60 H16 V0 H240"
          fill="#8e8574"
          opacity=".62"
        />
        {rocks.map(([x, z, r]) => (
          <circle key={x} cx={x} cy={-z} r={r} fill="#81766b" opacity=".65" />
        ))}
        {w && (
          <g>
            <circle cx={w.x} cy={-w.z} r="54" fill="#ff462c44" />
            <circle cx={w.x} cy={-w.z} r="8" fill="#ff6244" />
          </g>
        )}
        <polyline
          fill="none"
          stroke="#ffda91"
          strokeDasharray={s.auto || large ? "" : "5 4"}
          strokeWidth="2.5"
          points={[s, ...path].map((p) => p.x + "," + -p.z).join(" ")}
        />
        {veins.map(
          (v, i) =>
            s.stocks[i] > 0 && (
              <g key={i}>
                <circle cx={v.x} cy={-v.z} r="10" fill="#e7a358" />
                {large && (
                  <text
                    x={v.x}
                    y={-v.z - 19}
                    textAnchor="middle"
                    fill="white"
                    fontSize="18"
                  >
                    {v.name}
                  </text>
                )}
              </g>
            ),
        )}
        <rect x="-7" y="-39" width="14" height="14" fill="#94e2ef" />
        {s.decoy && (
          <circle cx={s.decoy.x} cy={-s.decoy.z} r="6" fill="white" />
        )}
        <path
          d="M0 -12 L8 9 L0 5 L-8 9 Z"
          fill="white"
          transform={`translate(${s.x} ${-s.z}) rotate(${(s.yaw * 180) / Math.PI})`}
        />
      </g>
    </svg>
  );
}
type View = "menu" | "guide" | "run";
export function Basin({ strategy }: { strategy: () => void }) {
  const [view, set] = useState<View>("menu"),
    [seed, restart] = useState(0);
  const [muted, mute] = useState(false);
  const sound = useRef<ReturnType<typeof audio>>(null);
  const begin = () => {
    if (!sound.current)
      try {
        sound.current = audio();
      } catch {}
    sound.current?.mute(muted);
    restart((x) => x + 1);
    set("run");
  };
  useEffect(
    () => () => {
      sound.current?.close();
    },
    [],
  );
  const toggle = () => {
    sound.current?.mute(!muted);
    mute(!muted);
  };
  const speaker = (
    <button aria-label={muted ? "Enable sound" : "Mute sound"} onClick={toggle}>
      {muted ? <VolumeX /> : <Volume2 />}
    </button>
  );
  if (view === "run")
    return (
      <Expedition
        key={seed}
        speaker={speaker}
        sound={sound.current}
        reset={begin}
        leave={() => {
          sound.current?.close();
          sound.current = null;
          set("menu");
        }}
      />
    );
  return (
    <main className="wgwind gate">
      <div className="wing topRight">{speaker}</div>
      <section className="mast">
        <div className="sigil">
          <i />
          <span>The last harvest</span>
        </div>
        <h1>
          ARRAKIS<span>COMMAND</span>
        </h1>
        <nav>
          <button className="wglaunch" onClick={begin}>
            <Play size={15} fill="currentColor" />
            Enter Windward Gate
          </button>
          <button onClick={() => set("guide")}>Field manual</button>
          <button onClick={strategy}>Strategy campaign</button>
        </nav>
      </section>
      <footer>
        <span>Arrakis Pulse</span>
        <i />
        <span>3D Expedition</span>
      </footer>
      {view === "guide" && (
        <div className="veil guide">
          <section>
            <small>Windward Gate</small>
            <h2>Field manual</h2>
            <Guide />
            <button className="wglaunch" onClick={begin}>
              Begin expedition
            </button>
            <button onClick={() => set("menu")}>Main menu</button>
          </section>
        </div>
      )}
    </main>
  );
}
function Expedition({
  leave,
  reset,
  sound,
  speaker,
}: {
  leave: () => void;
  reset: () => void;
  sound: ReturnType<typeof audio>;
  speaker: React.ReactNode;
}) {
  const [s] = useState(() => new Run3D()),
    [, update] = useState(0),
    [issue, error] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null),
    sky = useRef<HTMLCanvasElement>(null),
    hud = useRef<HTMLCanvasElement>(null);
  const world = useRef<ReturnType<typeof createWorld> | null>(null);
  const logOrigin = useRef<"play" | "won" | "lost" | "pause">("play");
  function log() {
    logOrigin.current = s.panel as typeof logOrigin.current;
    s.open("log");
  }
  function close() {
    if (s.panel === "log") s.open(logOrigin.current);
    else if (s.panel === "help") s.open("pause");
    else if (!["audit", "won", "lost"].includes(s.panel))
      s.open(s.panel === "play" ? "pause" : "play");
  }
  function act(k: string) {
    if (k === "escape") {
      close();
      return;
    }
    if (k === "m" && s.panel === "map") {
      s.open("play");
      return;
    }
    if (s.panel !== "play") return;
    switch (k) {
      case "e":
        s.use();
        break;
      case "g":
        s.pilot();
        world.current?.center();
        break;
      case "r":
        if (s.riding) {
          s.home();
          world.current?.center();
        }
        break;
      case "f":
        s.attack();
        break;
      case "t":
        s.lure();
        break;
      case "m":
        if (s.riding) s.open("map");
        break;
      case "l":
        log();
        break;
      case "c":
        world.current?.center();
        break;
    }
  }
  useEffect(() => {
    let scene: ReturnType<typeof createWorld>;
    try {
      scene = createWorld(canvas.current!, sky.current!, hud.current!, s);
      world.current = scene;
    } catch (e) {
      console.error(e);
      error(true);
      return;
    }
    s.cue = (k) => sound?.cue(k);
    const key = (ev: KeyboardEvent) => {
      if (ev.altKey || ev.metaKey || ev.ctrlKey) return;
      const a = ev.key.toLowerCase(),
        k =
          (
            {
              arrowup: "w",
              arrowdown: "s",
              arrowleft: "a",
              arrowright: "d",
            } as Record<string, string>
          )[a] || a;
      if (k === " " && s.panel !== "play") return;
      if (["w", "a", "s", "d", " "].includes(k)) ev.preventDefault();
      if (ev.type === "keyup") {
        s.keys.delete(k);
        if (k === "q") scene.focus(false);
        return;
      }
      if (ev.repeat) return;
      if (s.panel === "play") {
        s.keys.add(k);
        if (k === "q") scene.focus(true);
      }
      act(k);
    };
    let frame = 0,
      then = performance.now(),
      ui = 0,
      lastPanel = "",
      lastMsg = "";
    function run(t: number) {
      const delta = clamp((t - then) / 1000, 0.001, 0.25);
      then = t;
      let rem = delta;
      while (rem > 0) {
        s.tick(Math.min(rem, 0.025));
        rem -= 0.025;
      }
      if (s.panel === "play" || ui === 0) scene.draw(delta);
      if (
        lastPanel !== s.panel ||
        lastMsg !== s.message ||
        (s.panel === "play" && t - ui >= 65) ||
        !ui
      ) {
        update((i) => i + 1);
        sound?.tick(s);
        ui = t;
        lastPanel = s.panel;
        lastMsg = s.message;
      }
      frame = requestAnimationFrame(run);
    }
    const blur = () => {
      if (s.panel === "play") s.open("pause");
      scene.focus(false);
      sound?.tick(s);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", blur);
    frame = requestAnimationFrame(run);
    return () => {
      cancelAnimationFrame(frame);
      scene.dispose();
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", blur);
    };
  }, []);
  const dest = s.destination,
    near = dist(s, dest),
    delta = angle(bearing(s, dest) - s.yaw);
  const drive = (k: string, child: React.ReactNode, title: string) => (
    <button
      aria-label={title}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        s.keys.add(k);
      }}
      onLostPointerCapture={() => s.keys.delete(k)}
      onPointerUp={() => s.keys.delete(k)}
    >
      {child}
    </button>
  );
  const cmd = (k: string, label: string, hot = false) => (
    <button
      className={hot ? "hot" : ""}
      onPointerDown={(e) => {
        if (k === "f") {
          e.currentTarget.setPointerCapture(e.pointerId);
          s.keys.add("f");
          s.attack();
        }
      }}
      onLostPointerCapture={() => {
        if (k === "f") s.keys.delete("f");
      }}
      onClick={() => act(k)}
    >
      <kbd>{k.toUpperCase()}</kbd>
      {label}
    </button>
  );
  const integrity =
    s.panel === "log" || s.panel === "won" || s.panel === "lost"
      ? check(s.records)
      : { reason: "" };
  const wgcompass = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][
    Math.round((s.yaw * 4) / Math.PI + 8) % 8
  ];
  const risk = Math.round(s.heat);
  const aim = !s.riding
    ? s.action
      ? "Board the harvester"
      : s.z < 0
        ? "Enter the castle"
        : "Reach the harvester"
    : s.near && s.cargo
      ? "Unload spice"
      : s.mining
        ? "Extracting spice"
        : s.field >= 0 && s.cargo < 100
          ? "Mine the spice seam"
          : s.selected < 0
            ? "Return to the depot"
            : "Drive to " + dest.name;
  const help = s.auto
    ? "Following route · steer to take over"
    : !s.riding
      ? "WASD to walk · Drag to look around"
      : "WASD to drive · Space to brake";
  return (
    <main className="wgwind wglive">
      <canvas ref={sky} />
      <canvas ref={canvas} />
      <canvas
        ref={hud}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            world.current?.rotate(e.movementX, e.movementY);
        }}
        onDoubleClick={() => world.current?.center()}
      />
      {issue ? (
        <div className="veil">
          <section>
            <h2>Scene unavailable</h2>
            <button onClick={reset}>Try again</button>
            <button onClick={leave}>Main menu</button>
          </section>
        </div>
      ) : s.panel === "play" ? (
        <>
          <div className="vignette" />
          <div className="wgorders">
            <small>
              {s.z < 65 ? "Windward Gate" : "Spice basin"}　/　{time(s.time)}
            </small>
            <strong>{aim}</strong>
            <span>{s.bank} / 200 spice delivered</span>
          </div>
          <div className="wgcompass">
            <span>
              {wgcompass}　{(Math.round((s.yaw * 180) / Math.PI) + 360) % 360}°
            </span>
            <div>
              <i style={{ left: 50 + clamp(delta * 26, -48, 48) + "%" }} />
            </div>
            {Math.round(near)} m ·{" "}
            {Math.abs(delta) < 0.18
              ? "Ahead"
              : delta > 0
                ? "Turn right"
                : "Turn left"}
          </div>
          <div className="wing topRight">
            {s.riding && (
              <button aria-label="Route map" onClick={() => act("m")}>
                <MapIcon />
              </button>
            )}
            {speaker}
            <button aria-label="Pause" onClick={close}>
              <Pause />
            </button>
          </div>
          {s.worm ? (
            <div className="alert">
              <b>Worm sign　{Math.round(dist(s, s.worm))} m</b>
              <span>
                {s.decoy
                  ? "Decoy active"
                  : s.strike > 0
                    ? "Impact imminent"
                    : s.eta.toFixed(1) + " s to contact at rest"}
                　·　{s.worm.hp} {s.worm.hp === 1 ? "hit" : "hits"} left
              </span>
            </div>
          ) : s.until > s.age ? (
            <div className="notice">{s.message}</div>
          ) : (
            s.riding &&
            Number.isFinite(s.forecast) && (
              <div className="notice">
                Worm sign in ≈ {s.forecast.toFixed(1)} s{" "}
                {s.mining ? "at current output" : "of drilling"}
              </div>
            )
          )}
          <aside className="wgreadings">
            <div>
              <Droplet /> {Math.ceil(s.water)} <span>Water</span>
            </div>
            <div>
              <Box /> {s.cargo}
              <span>/ 100 Spice</span>
            </div>
            <div>
              <Truck /> {s.fleet}
              <span>Fleet</span>
            </div>
            {s.riding && (
              <>
                <meter
                  min="0"
                  max="100"
                  low={40}
                  high={65}
                  optimum={0}
                  value={risk}
                />
                <span>
                  {s.safe
                    ? "Clear " + Math.ceil(s.safe) + " s"
                    : "Vibration " + risk + "%"}
                </span>
              </>
            )}
          </aside>
          {s.riding && (
            <button
              className="scope"
              onClick={() => act("m")}
              aria-label="Open navigation"
            >
              <Radar s={s} />
              <span>{Math.round(Math.abs(s.speed) * 3.6)} km/h</span>
            </button>
          )}
          <div className="controls">
            {s.mining && <progress value={s.drill} max="1.65" />}
            <span>{s.worm ? "Hold F to fire · Hold Q to look" : help}</span>
            <div>
              {s.action &&
                s.action !== "Exit vehicle" &&
                cmd("e", s.action, true)}
              {s.worm &&
                cmd(
                  "f",
                  s.cool > 0 ? s.cool.toFixed(1) + " s" : "Fire pulse",
                  true,
                )}
              {s.riding &&
                s.cargo > 0 &&
                !s.near &&
                !(s.auto && s.selected === -1) &&
                cmd("r", "Return")}
              {(!s.action || s.riding) &&
                !s.mining &&
                cmd(
                  "g",
                  s.auto ? "Stop route" : "Follow route",
                  !s.worm && !s.cargo,
                )}
              {s.riding && !s.worm && !s.mining && cmd("m", "Map")}
              {s.riding &&
                s.thumpers > 0 &&
                s.z >= 75 &&
                cmd("t", "Thumper ×" + s.thumpers)}
              {s.action === "Exit vehicle" &&
                !s.worm &&
                !s.auto &&
                Math.abs(s.speed) < 2 &&
                cmd("e", "Exit")}
            </div>
          </div>
          <div className="touch">
            {drive("a", <ChevronLeft />, "Left")}
            {drive("w", <ChevronUp />, "Forward")}
            {drive("s", <ChevronDown />, "Reverse")}
            {drive("d", <ChevronRight />, "Right")}
          </div>
        </>
      ) : (
        <div className={"veil wg" + s.panel}>
          <section>
            {s.panel === "pause" ? (
              <>
                <small>Clock stopped　/　{time(s.time)}</small>
                <h2>Paused</h2>
                <button className="wglaunch" onClick={close}>
                  <Play /> Resume
                </button>
                <button onClick={() => s.open("help")}>Field manual</button>
                <button onClick={log}>
                  <BookOpen /> Mission ledger
                </button>
                <button onClick={reset}>
                  <RotateCcw /> Restart expedition
                </button>
                <button onClick={leave}>
                  <Home /> Main menu
                </button>
              </>
            ) : s.panel === "help" ? (
              <>
                <h2>Field manual</h2>
                <Guide />
                <button onClick={close}>Back</button>
              </>
            ) : s.panel === "map" ? (
              <>
                <small>
                  Route planning　/　{Math.ceil(s.water)} water remaining
                </small>
                <h2>Spice basin</h2>
                <div className="routeFlex">
                  <Radar s={s} large />
                  <div>
                    {veins.map((v, i) => {
                      const path = route(s, v, s.worm ?? undefined),
                        distance = length(s, path),
                        load = Math.min(100 - s.cargo, s.stocks[i]);
                      const cost = Math.ceil(
                        (distance + length(v, route(v, dock))) / 15 +
                          2 * Math.ceil(load / v.yield),
                      );
                      return (
                        <button
                          key={i}
                          disabled={!load || !path.length}
                          aria-pressed={s.selected === i}
                          onClick={() => s.choose(i)}
                        >
                          <b>
                            {v.name}{" "}
                            {i === s.best() && load > 0 ? " · Recommended" : ""}
                          </b>
                          <span>
                            {load
                              ? Math.round(distance) +
                                " m　/　+" +
                                load +
                                " spice　/　≈ " +
                                cost +
                                " water"
                              : s.cargo === 100
                                ? "Hold full"
                                : "Depleted"}
                          </span>
                          <span>
                            {["Moderate", "Low", "High"][i]} risk · {v.yield}{" "}
                            spice per dig
                          </span>
                          <span>
                            Predicted sign after{" "}
                            {Math.max(0, (65 - s.heat) / (v.risk * 24)).toFixed(
                              1,
                            )}{" "}
                            s drilling
                          </span>
                        </button>
                      );
                    })}
                    <button
                      aria-pressed={s.selected === -1}
                      onClick={() => s.choose(-1)}
                    >
                      Castle depot · {Math.round(dist(s, dock))} m
                    </button>
                  </div>
                </div>
                <p>
                  A* routes avoid rocks and penalize proximity to the worm. The
                  recommendation weighs yield against round-trip water and
                  vibration risk.
                </p>
                <div className="row">
                  <button
                    className="wglaunch"
                    onClick={() => {
                      s.open("play");
                      s.auto = false;
                      act("g");
                    }}
                  >
                    Follow route
                  </button>
                  <button
                    onClick={() => {
                      s.auto = false;
                      close();
                    }}
                  >
                    Drive manually
                  </button>
                </div>
              </>
            ) : s.panel === "audit" ? (
              <>
                <small>Castle depot　/　Manifest mismatch</small>
                <h2>Reject the forgery</h2>
                <p>
                  Your hold contains <b>{s.cargo} spice</b>. One transaction has
                  changed since it was sealed. Select the altered entry to
                  restore your deposit.
                </p>
                {[...s.review.slice(-3)]
                  .sort((a, b) => ((a.id * 7) % 11) - ((b.id * 7) % 11))
                  .map((e) => (
                    <button key={e.id} onClick={() => s.audit(e.id)}>
                      #{e.id}　{e.kind}　{e.message}
                    </button>
                  ))}
                <p>
                  {s.message.startsWith("That entry")
                    ? s.message
                    : "SHA-256 mismatch detected. Cargo held for review."}
                </p>
              </>
            ) : s.panel === "log" ? (
              <>
                <small>SHA-256　/　{integrity.reason}</small>
                <h2>Mission ledger</h2>
                <div className="logs">
                  {s.records
                    .slice()
                    .reverse()
                    .map((e) => (
                      <p key={e.id}>
                        #{e.id}　{e.kind} · {e.message}
                        <code>{e.hash}</code>
                      </p>
                    ))}
                </div>
                <button onClick={close}>Back</button>
              </>
            ) : (
              <>
                <small>
                  {s.panel === "won"
                    ? "Evacuation flight 01"
                    : "Expedition ended"}
                </small>
                <h2>{s.panel === "won" ? "40 people evacuated" : s.lost}</h2>
                <p>
                  {s.bank} spice delivered　/　{Math.ceil(s.water)} water
                  left　/　{s.repelled} worms repelled
                </p>
                {s.detected && (
                  <p>
                    <ShieldCheck /> Forgery intercepted · {integrity.reason}
                  </p>
                )}
                <button className="wglaunch" onClick={reset}>
                  Play again
                </button>
                <button onClick={log}>Mission ledger</button>
                <button onClick={leave}>Main menu</button>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
