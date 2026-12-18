import { useState, useRef, useEffect, useMemo } from "react";
import {
  Volume2,
  VolumeX,
  Pause,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Map,
  Truck,
  Users,
  Settings,
  BookOpen,
} from "lucide-react";
import * as T from "three";
import { Run3D, dist, angle, bearing, clamp } from "./sim";
import { Shape, vehicle } from "./mesh";
import { Raster, surface } from "./draw";
import { createWorld } from "./world";
import { audio } from "./sound";
import {
  regions,
  crew,
  rigs,
  level,
  mods,
  stats,
  load,
  reward,
  award,
  defaults,
  saveKey,
  type Profile,
} from "./progress";
import { Radar, Plans, Ledger, Replay, clock } from "./Intel";
import "./basin.css";

type Prefs = { p: Profile; save: (partial: Partial<Profile>) => void };
function Options({ p, save }: Prefs) {
  return (
    <>
      <h2>Settings</h2>
      {(
        [
          ["mute", "Mute all audio"],
          ["voice", "Spoken radio"],
          ["low", "Low resolution"],
          ["reduce", "Reduced motion"],
        ] as const
      ).map(([key, label]) => (
        <button
          key={key}
          aria-pressed={p[key]}
          onClick={() => save({ [key]: !p[key] })}
        >
          {label}　{p[key] ? "On" : "Off"}
        </button>
      ))}
      <p>Radio captions stay on. Speech uses your device’s available voices.</p>
    </>
  );
}
function Manual() {
  return (
    <>
      <small>Windward operations</small>
      <h2>Field manual</h2>
      <div className="keys">
        {[
          "WASD|Walk or drive",
          "Drag|Look around",
          "E|Board or drill",
          "Space|Brake",
          "M|Plan route",
          "G|Follow or stop",
          "X|Scan terrain",
          "R|Return home",
          "F|Hold to fire",
          "T|Drop thumper",
          "L|Ledger",
          "Esc|Pause",
        ].map((line) => {
          const [k, v] = line.split("|");
          return (
            <div key={k}>
              <kbd>{k}</kbd> {v}
            </div>
          );
        })}
      </div>
      <p>
        <b>01　Deliver 200 spice.</b> Boarding starts five minutes. Budget two
        water per dig and keep enough to get home.
      </p>
      <p>
        <b>02　Watch vibration.</b> Near 65% a worm can surface. Hit it three
        times or drop a thumper and drive at least 14 m away.
      </p>
      <p>
        <b>03　Protect the depot.</b> Compare tremors to the reference. When
        unloading, reject the entry whose hashes disagree.
      </p>
    </>
  );
}
function Turntable({ rig, still }: { rig: number; still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const raster = new Raster(ref.current!),
      scene = new T.Scene(),
      cam = new T.PerspectiveCamera(35, 1.25, 0.1, 80);
    raster.resize(560, 448);
    cam.position.set(0, 5.7, 12.4);
    cam.lookAt(0, 1.2, 0);
    cam.updateMatrixWorld();
    const mat = new T.MeshBasicMaterial({
      map: surface(),
      side: T.DoubleSide,
      vertexColors: true,
    });
    const deck = new Shape();
    deck.ring(0, -0.18, 0, 4.5, 4.5, 0.28, 0x333432, 1, 64);
    deck.ring(0, -0.26, 0, 4.52, 4.52, 0.06, 0xe5a658, 1, 64);
    const plate = new T.Mesh(deck.build(), mat),
      car = new T.Mesh(vehicle(rig).build(), mat);
    scene.add(plate, car);
    let raf = 0,
      prev = -100;
    function draw(t: number) {
      if (t - prev > 45) {
        car.rotation.y = 2.45 + (still ? 0 : t * 0.00038);
        raster.draw(scene, cam);
        prev = t;
      }
      if (!still) raf = requestAnimationFrame(draw);
    }
    draw(0);
    return () => {
      cancelAnimationFrame(raf);
      mat.map?.dispose();
      mat.dispose();
      plate.geometry.dispose();
      car.geometry.dispose();
    };
  }, [rig, still]);
  return (
    <canvas
      className="turntable"
      ref={ref}
      aria-label={rigs[rig].name + " on the rotating platform"}
    />
  );
}
function Hangar({ p, save }: Prefs) {
  const [rig, pick] = useState(p.rig),
    cfg = stats({ ...p, rig }),
    price = p.owned.includes(rig) ? 0 : cfg.price;
  return (
    <>
      <small>
        Garage　/　{p.credits} credits　/　Level {level(p)}
      </small>
      <div className="hangar">
        <div className="stack">
          {rigs.map((r, i) => (
            <button key={i} aria-pressed={rig === i} onClick={() => pick(i)}>
              {r.name}{" "}
              {i === p.rig
                ? " ✓"
                : level(p) < r.level
                  ? " · Lv " + r.level
                  : ""}
            </button>
          ))}
        </div>
        <div>
          <Turntable rig={rig} still={p.reduce} />
          <h2>{cfg.name}</h2>
          <p>
            {cfg.cap} cargo　·　{(cfg.speed * 3.6).toFixed(1)} km/h　·　
            {cfg.tank} water
            <br />
            {Math.round(100 * cfg.noise)}% noise　·　
            {(26 / cfg.water).toFixed(1)} m per water
          </p>
          <button
            className="wglaunch"
            disabled={
              p.rig === rig || p.credits < price || level(p) < cfg.level
            }
            onClick={() =>
              save({
                credits: p.credits - price,
                owned: [...new Set([...p.owned, rig])],
                rig,
              })
            }
          >
            {rig === p.rig
              ? "Equipped"
              : price
                ? "Buy and equip · " + price
                : "Equip"}
          </button>
        </div>
        <div className="stack">
          <small>Fleet upgrades</small>
          {mods.map(([name, desc], i) => {
            const n = p.up[i],
              cost = 45 + 30 * n;
            return (
              <button
                key={i}
                disabled={n === 3 || cost > p.credits}
                onClick={() =>
                  save({
                    credits: p.credits - cost,
                    up: p.up.map((v, j) => v + Number(i === j)),
                  })
                }
              >
                <b>
                  {name}　{n}/3　{n === 3 ? "Max" : cost + " CR"}
                </b>
                <span>{desc}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
function Regions({ p, save }: Prefs) {
  const nodes = [
    [52, 298],
    [152, 175],
    [276, 266],
    [364, 140],
    [467, 211],
    [515, 57],
  ];
  return (
    <>
      <small>
        World map　/　Level {level(p)}　/　{150 - (p.xp % 150)} XP to next level
      </small>
      <div className="plans">
        <svg
          viewBox="0 0 570 360"
          className="regions"
          aria-label="The six regions"
        >
          {nodes.map(([x, y], i) => (
            <g key={i} transform={"translate(" + x + " " + y + ") rotate(-32)"}>
              {Array.from({ length: 12 }, (_, j) => (
                <ellipse
                  key={j}
                  cx={j * 3}
                  rx={20 + j * 10}
                  ry={8 + j * 6}
                  fill="none"
                  stroke={regions[i][3]}
                  opacity=".17"
                />
              ))}
            </g>
          ))}
          <polyline
            points={nodes.map((v) => v.join(",")).join(" ")}
            fill="none"
            stroke="#ffe5ba"
            strokeDasharray="5 7"
            strokeWidth="2"
          />
          {nodes.map(([x, y], i) => (
            <g
              key={i}
              onClick={() => level(p) >= regions[i][2] && save({ area: i })}
              style={{
                cursor: level(p) >= regions[i][2] ? "pointer" : "default",
              }}
            >
              <circle
                cx={x}
                cy={y}
                r={p.area === i ? 26 : 19}
                fill={p.area === i ? regions[i][3] : "#111b20"}
                stroke={regions[i][3]}
              />
              <text
                x={x}
                y={y + 6}
                textAnchor="middle"
                fill={p.area === i ? "black" : "white"}
              >
                0{i + 1}
              </text>
            </g>
          ))}
        </svg>
        <div className="choices">
          {regions.map(([n, d, l, c], i) => (
            <button
              key={i}
              disabled={l > level(p)}
              aria-pressed={p.area === i}
              onClick={() => save({ area: i })}
            >
              <b style={{ color: c }}>
                0{i + 1}　{n}　
                {l > level(p) ? "Lv " + l : p.cleared.includes(i) ? "✓" : ""}
              </b>
              <span>{d}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
export function Basin() {
  const [p, set] = useState(load),
    [page, nav] = useState(""),
    [part, step] = useState(0),
    [stored, ok] = useState(true);
  const [run, start] = useState(() =>
    new URLSearchParams(location.search).get("demo") === "1"
      ? {
          s: new Run3D({
            ...defaults(),
            mute: p.mute,
            voice: p.voice,
            reduce: p.reduce,
            low: p.low,
          }),
          demo: true,
        }
      : null,
  );
  const sound = useRef<ReturnType<typeof audio>>(null);
  function init() {
    if (!sound.current) {
      try {
        sound.current = audio();
      } catch {}
    }
    sound.current?.resume();
    sound.current?.mute(p.mute);
  }
  useEffect(() => {
    window.addEventListener("pointerdown", init);
    window.addEventListener("keydown", init);
    return () => {
      window.removeEventListener("pointerdown", init);
      window.removeEventListener("keydown", init);
    };
  }, [p]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") nav("");
    };
    window.addEventListener("keydown", close);
    return () => {
      sound.current?.close();
      window.removeEventListener("keydown", close);
    };
  }, []);
  function save(change: Partial<Profile>) {
    const v = { ...p, ...change };
    set(v);
    if (run)
      Object.assign(run.s.profile, {
        mute: v.mute,
        voice: v.voice,
        reduce: v.reduce,
        low: v.low,
      });
    sound.current?.mute(v.mute);
    if (v.mute || !v.voice) window.speechSynthesis?.cancel();
    try {
      localStorage.setItem(saveKey, JSON.stringify(v));
      ok(true);
    } catch {
      ok(false);
    }
  }
  function launch(demo = false) {
    nav("");
    step(0);
    init();
    const config = demo
      ? {
          ...defaults(),
          mute: p.mute,
          voice: p.voice,
          reduce: p.reduce,
          low: p.low,
        }
      : p;
    if (!demo && !p.intro) save({ intro: true });
    start({ s: new Run3D(config), demo });
  }
  const speaker = (
    <button
      aria-label={p.mute ? "Unmute" : "Mute"}
      onClick={() => save({ mute: !p.mute })}
    >
      {p.mute ? <VolumeX /> : <Volume2 />}
    </button>
  );
  if (run)
    return (
      <Expedition
        key={run.s.uid}
        {...run}
        leave={() => start(null)}
        reset={() => launch(run.demo)}
        p={p}
        save={save}
        bus={sound}
        speaker={speaker}
      />
    );
  const story = [
    [
      "A storm is coming",
      "Windward Gate has five minutes to bring in 200 spice. Cross the courtyard and board Alpha.",
    ],
    [
      "The sand listens",
      "The faster you drill, the sooner the ground gives you away. Use the tremor forecast to decide when to leave.",
    ],
    [
      "Trust the instruments carefully",
      "Someone is changing the reports. Check the sensors in the field and the manifest when you get home.",
    ],
  ];
  return (
    <main className={"wgwind gate " + (p.reduce ? "still" : "")}>
      <div className="mast">
        <div className="sigil">
          <i />
          The spice &amp; sand protocol
        </div>
        <h1>
          ARRAKIS<span>COMMAND</span>
        </h1>
        <nav>
          <button
            className="wglaunch"
            onClick={() => {
              step(0);
              if (p.intro) launch();
              else nav("story");
            }}
          >
            Start expedition　
            <ArrowRight />
          </button>
          {(
            [
              ["World map", Map],
              ["Garage", Truck],
              ["Crew", Users],
              ["Field manual", BookOpen],
              ["Settings", Settings],
            ] as const
          ).map(([name, Icon]) => (
            <button key={name} onClick={() => nav(name)}>
              <Icon />
              {name}
            </button>
          ))}
        </nav>
      </div>
      <div className="wing topRight">
        <button className="demo" onClick={() => launch(true)}>
          Demo mode
        </button>
        {speaker}
      </div>
      <footer>
        {regions[p.area][0]} <i /> Level {level(p)} · {p.xp} XP · {p.credits} CR{" "}
        <i /> {rigs[p.rig].name} · {crew[p.crew][0]}{" "}
        {stored ? "" : " · Save unavailable"}
      </footer>
      {page && (
        <div
          className={
            "veil " +
            (page === "story" ? "story slide" + part : "") +
            " " +
            (["Garage", "World map", "Crew"].includes(page) ? "wide" : "")
          }
        >
          <section>
            {page === "story" ? (
              <>
                <small>Transmission　0{part + 1} / 03</small>
                <h2>{story[part][0]}</h2>
                <p>{story[part][1]}</p>
                <div className="row">
                  <button
                    className="wglaunch"
                    onClick={() => (part === 2 ? launch() : step(part + 1))}
                  >
                    {part === 2 ? "Enter gate" : "Next"}
                  </button>
                  <button onClick={() => launch()}>Skip intro</button>
                </div>
              </>
            ) : (
              <>
                {page === "World map" && <Regions p={p} save={save} />}
                {page === "Garage" && <Hangar p={p} save={save} />}
                {page === "Crew" && (
                  <>
                    <small>Select crew　/　One specialist per run</small>
                    <div className="crew">
                      {crew.map(([name, role, bio, perk, l], i) => (
                        <button
                          key={i}
                          disabled={l > level(p)}
                          aria-pressed={i === p.crew}
                          onClick={() => save({ crew: i })}
                        >
                          <div
                            style={{
                              backgroundPosition:
                                (i % 3) * 50 + "% " + (i > 2 ? 100 : 0) + "%",
                            }}
                          />
                          <b>{name}</b>
                          <small>{role}</small>
                          <span>{bio}</span>
                          <span>{perk}</span>
                          {l > level(p)
                            ? "Level " + l
                            : i === p.crew
                              ? "Equipped"
                              : "Select"}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {page === "Settings" && (
                  <>
                    <Options p={p} save={save} />
                    <p>
                      {stored
                        ? "Progress saves in this browser on this device."
                        : "Storage blocked. Progress lasts until you close the game."}
                    </p>
                    <button
                      onClick={() => {
                        step(0);
                        nav("story");
                      }}
                    >
                      Replay intro
                    </button>
                  </>
                )}
                {page === "Field manual" && <Manual />}
                <div className="row">
                  <button onClick={() => nav("")}>Back</button>
                  {page === "World map" && (
                    <button className="wglaunch" onClick={() => launch()}>
                      Start · {regions[p.area][0]}
                    </button>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
function Expedition({
  leave,
  reset,
  bus,
  s,
  demo,
  p,
  save,
  speaker,
}: Prefs & {
  leave: () => void;
  reset: () => void;
  bus: React.RefObject<ReturnType<typeof audio>>;
  s: Run3D;
  demo: boolean;
  speaker: React.ReactNode;
}) {
  const [, update] = useState(0),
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
    else if (s.panel === "help" || s.panel === "settings") s.open("pause");
    else if (s.panel === "replay") s.open(s.bank >= 200 ? "won" : "lost");
    else if (!["audit", "sensor", "won", "lost"].includes(s.panel))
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
      case "x":
        s.scan();
        break;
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
    s.cue = (k) => bus.current?.cue(k);
    s.voice = (msg) => {
      if (s.profile.mute || !s.profile.voice || !window.speechSynthesis) return;
      const u = new SpeechSynthesisUtterance(msg);
      u.lang = "en-US";
      u.rate = 1.07;
      u.volume = 0.76;
      const voices = speechSynthesis.getVoices();
      const local = voices.find(
        (v) => v.localService && v.lang.startsWith("en"),
      );
      if (local) u.voice = local;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    };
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

        return;
      }
      if (ev.repeat) return;
      if (s.panel === "play") {
        s.keys.add(k);
      }
      act(k);
    };
    let frame = 0,
      then = performance.now(),
      ui = 0,
      lastPanel = "",
      lastMsg = "";
    function run(t: number) {
      const delta = clamp((t - then) / 1000, 0.001, 0.85);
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
        bus.current?.tick(s);
        ui = t;
        lastPanel = s.panel;
        lastMsg = s.message;
      }
      frame = requestAnimationFrame(run);
    }
    const blur = () => {
      if (s.panel === "play") s.open("pause");

      bus.current?.tick(s);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", blur);
    frame = requestAnimationFrame(run);
    return () => {
      cancelAnimationFrame(frame);
      scene.dispose();
      bus.current?.silence();
      window.speechSynthesis?.cancel();
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", blur);
    };
  }, []);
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
  const win = s.bank >= 200,
    end = ["won", "lost"].includes(s.panel);
  const earned = reward(s);
  const paid = useRef(false);
  useEffect(() => {
    if (end && !paid.current && !demo) {
      paid.current = true;
      save(award(p, earned, win));
    }
  }, [end]);
  const ledger = useMemo(() => s.ledger, [s.records.length, s.panel]);
  const budget = useMemo(
    () => s.homeBudget,
    [Math.floor(s.age), s.worm !== null, s.ticks, s.policy],
  );
  const plan = useMemo(
    () => (s.near ? s.advice() : null),
    [s.near, s.bank, s.riding, s.fleet],
  );
  const forecast = s.predict(),
    d = s.destination,
    away = Math.round(dist(s, d)),
    risk = Math.round(s.heat);
  const heading = angle(bearing(s, d) - s.yaw);
  const guide =
    s.action === "Board harvester"
      ? "Press E to board and start the clock"
      : !s.started
        ? "Walk through the gate with WASD or press G. Drag to look around."
        : s.time > 270
          ? s.auto
            ? "X scans the sand · Watch the red areas on radar"
            : "Press M to compare routes or G to follow your target"
          : s.auto
            ? "Steer to take control"
            : s.riding
              ? "WASD to drive · Space to brake"
              : "WASD to walk · Drag to look";
  const target =
    s.action === "Board harvester"
      ? "Board " + s.callsign
      : s.mining
        ? "Drilling · " + s.fields[s.field].name
        : s.field >= 0 && s.cargo < s.cap
          ? "Extract spice"
          : d.name + " · " + away + " m";
  return (
    <main className={"wgwind wglive " + (p.reduce ? "still" : "")}>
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
      <div className={"vignette " + (s.seismic || s.pending ? "danger" : "")} />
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
          <div className="wgorders">
            <small>
              {demo ? "Demo · " : ""}
              {regions[s.profile.area][0]}
            </small>
            <strong>{s.bank} / 200 delivered</strong>
            <span>
              Harvesters {s.fleet}/3 · {s.callsign}
            </span>
          </div>
          <div className="wgcompass">
            <strong className={s.time < 45 ? "red" : ""}>
              {clock(s.time)}
            </strong>
            <div>
              <i
                style={{
                  left: clamp(50 + (heading * 50) / Math.PI, 1, 99) + "%",
                }}
              />
            </div>
            {target}
          </div>
          <div className="topRight wing">
            {speaker}
            <button aria-label="Pause" onClick={close}>
              <Pause />
            </button>
          </div>
          <button className="integrity" onClick={log}>
            L　Integrity {ledger.score}%{" "}
            <code>{s.records.at(-1)?.hash.slice(0, 10)}</code>
          </button>
          <div className="wgreadings">
            <div>{Math.ceil(s.water)} water</div>
            <div>
              {s.cargo} / {s.cap} spice
            </div>
            <progress max={s.cap} value={s.cargo} />
            <div>Vibration {risk}%</div>
            <progress max={100} value={risk} />
          </div>
          <div className="scope">
            <Radar s={s} />
            <strong>{Math.round(Math.abs(s.speed) * 3.6)} km/h</strong>
          </div>
          {s.worm ? (
            <div className="alert">
              <b>
                Worm sign · {Math.round(dist(s, s.worm))} m ·{" "}
                {s.decoy ? "Decoy active · " : ""}
                {s.worm.hp} {s.worm.hp === 1 ? "hit" : "hits"} left
              </b>
              <progress max={9} value={Math.min(9, s.eta)} />
              {s.decoy
                ? "Leave the decoy behind"
                : s.eta.toFixed(1) + " s to contact · Hold F to fire"}
            </div>
          ) : forecast && s.riding && s.cargo < s.cap ? (
            <div className="notice">
              If drilling · Worm in ~{forecast.steps} dig
              {forecast.steps === 1 ? "" : "s"} · {forecast.seconds.toFixed(1)}{" "}
              s · {forecast.confidence}% confidence
              <br />
              {s.digs} digs · {risk}% vibration → {forecast.risk}% after{" "}
              {forecast.digs} more
            </div>
          ) : s.age < s.until ? (
            <div className="notice">{s.message}</div>
          ) : null}
          <div className="controls">
            {s.mining && <progress max={s.digTime} value={s.drill} />}
            {s.riding && (
              <span>
                {s.storm
                  ? "Storm · heat offline for " + s.storm + " actions"
                  : s.near && plan
                    ? "Water for " +
                      Math.floor(s.water / plan.cost) +
                      " similar trip" +
                      (Math.floor(s.water / plan.cost) === 1 ? "" : "s") +
                      " · " +
                      plan.cost +
                      " per trip"
                    : budget.actions <= 0
                      ? "Return immediately"
                      : "Start back by action " +
                        (s.ticks + budget.actions) +
                        " if drilling · Now " +
                        s.ticks +
                        " · Reserve " +
                        budget.reserve +
                        " water"}
              </span>
            )}
            <span>{s.age < s.radioTime ? "Radio　/　" + s.radio : guide}</span>
            <div>
              {s.action &&
                !(
                  s.action === "Exit vehicle" &&
                  (s.auto || s.worm || Math.abs(s.speed) > 2)
                ) &&
                cmd("e", s.action, true)}
              {s.worm && s.riding && cmd("f", "Fire pulse", true)}
              {s.riding &&
                s.z >= 75 &&
                s.thumpers > 0 &&
                !s.decoy &&
                cmd("t", "Thumper ×" + s.thumpers)}
              {s.auto
                ? cmd("g", "Stop route")
                : !s.mining &&
                  away > 6 &&
                  (!s.riding || s.selected >= 0) &&
                  cmd(
                    "g",
                    s.riding ? "Follow route" : "Walk to rig",
                    !s.riding,
                  )}
              {s.riding && (
                <>
                  {cmd("m", "Routes")}
                  {!s.scanTime && cmd("x", "Scan")}
                  {!s.near &&
                    !(s.auto && s.selected < 0) &&
                    cmd("r", "Return", s.cargo === s.cap)}
                </>
              )}
            </div>
          </div>
          <div className="touch">
            {drive("a", <ChevronLeft />, "Left")}
            {drive("d", <ChevronRight />, "Right")}
            {drive("s", <ChevronDown />, "Reverse")}
            {drive("w", <ChevronUp />, "Forward")}
          </div>
        </>
      ) : (
        <div className={"veil wg" + s.panel}>
          <section>
            {s.panel === "pause" && (
              <>
                <small>
                  {regions[s.profile.area][0]}　/　{clock(s.time)}
                </small>
                <h2>Paused</h2>
                <button className="wglaunch" onClick={close}>
                  Resume
                </button>
                <button onClick={() => s.open("help")}>Field manual</button>
                <button onClick={() => s.open("settings")}>Settings</button>
                <button onClick={log}>Ledger</button>
                <button onClick={reset}>Restart expedition</button>
                <button onClick={leave}>Main menu</button>
              </>
            )}
            {s.panel === "settings" && (
              <>
                <Options p={p} save={save} />
                <button onClick={close}>Back</button>
              </>
            )}
            {s.panel === "help" && (
              <>
                <Manual />
                <button onClick={close}>Back</button>
              </>
            )}
            {s.panel === "map" && (
              <>
                <Plans s={s} follow={() => act("g")} />
                <button onClick={close}>Close map</button>
              </>
            )}
            {s.panel === "sensor" && (
              <>
                <small>Telemetry　/　{clock(s.time)}</small>
                <h2>Check the tremor</h2>
                <p>
                  Reference vibration <b>{s.expected}%</b> · Instrument reports{" "}
                  <b>{s.reported}%</b>
                </p>
                <p>
                  Accept readings within 4 percentage points. A wrong decision
                  costs 12 seconds.
                </p>
                <div className="row">
                  <button onClick={() => s.sensor(true)}>Accept</button>
                  <button onClick={() => s.sensor(false)}>Reject</button>
                </div>
              </>
            )}
            {["audit", "log"].includes(s.panel) && (
              <Ledger s={s} back={close} />
            )}
            {s.panel === "replay" && <Replay s={s} back={close} />}
            {end && (
              <>
                <small>Debrief　/　{regions[s.profile.area][0]}</small>
                <h2>
                  {win
                    ? "Mission complete"
                    : s.time <= 0
                      ? "Time expired"
                      : "Expedition lost"}
                </h2>
                <p>
                  {s.lost} {s.bank} spice delivered · {Math.ceil(s.water)} water
                  left · {clock(300 - s.time)} elapsed
                </p>
                <p>
                  <b>Prediction scorecard</b>
                  <br />
                  {s.hit} confirmed · {s.miss} false alarms{" "}
                  {s.pending ? "· 1 unresolved" : ""} ·{" "}
                  {s.hit + s.miss
                    ? Math.round((100 * s.hit) / (s.hit + s.miss)) +
                      "% precision"
                    : "No settled warnings"}
                  <br />A warning counts if a worm surfaces before its deadline.
                </p>
                <p>
                  {s.repelled + s.diverted} worms survived · {s.caught} checks
                  passed · {ledger.score}% integrity
                </p>
                <b>
                  {demo
                    ? "Demo · no rewards saved"
                    : "+" +
                      earned.xp +
                      " XP　+" +
                      earned.credits +
                      " credits　Level " +
                      level(p)}
                </b>
                <div className="row">
                  <button className="wglaunch" onClick={reset}>
                    Restart
                  </button>
                  <button onClick={() => s.open("replay")}>Replay</button>
                  <button onClick={log}>Ledger</button>
                  <button onClick={leave}>Menu</button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
