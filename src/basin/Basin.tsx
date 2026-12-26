import { useState, useRef, useEffect, useMemo } from "react";
import {
  LogOut,
  LogIn,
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
import { directDemo, expedition } from "./launch";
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
  reward,
  resetProgress,
  upgrade,
  type Profile,
} from "./progress";
import {
  cargoStatus,
  warningRate,
  confidenceText,
  confidenceNote,
} from "./telemetry";
import { HeartPulse } from "lucide-react";
import { Radar, Plans, Ledger, Replay, clock, WaterLine } from "./Intel";
import "./basin.css";
import "./step1.css";
import { Regions } from "./Cartography";
import { Guide, Manual, RadarKey } from "./FieldGuide";
import { coaching, commands, guideSeconds } from "./operations";
import {
  Compass,
  Timer,
  ShieldCheck,
  ShieldAlert,
  Droplet,
  Diamond,
  Activity,
} from "lucide-react";
import "./hud.css";
import "./expansion.css";
import "./readability.css";
import { Strategy, Report, Trace } from "./Strategy";

import { Access, ExitProfile } from "./Access";
import { guest, type Player } from "./profiles";
import { Manager, Badge } from "./Manager";
import { accountEvent, finishCampaign } from "./activity";

type Prefs = { p: Profile; save: (partial: Partial<Profile>) => void };
function Options({ p, save }: Prefs) {
  return (
    <>
      <h2>Settings</h2>
      <div className="qualitySelect" role="group" aria-label="Graphics quality">
        <span>Quality</span>
        {[false, true].map((low) => (
          <button
            key={String(low)}
            aria-pressed={p.low === low}
            onClick={() => save({ low })}
          >
            {p.low === low ? "✓ " : ""}
            {low ? "Low" : "High"}
          </button>
        ))}
      </div>
      {(
        [
          ["mute", "Mute all audio"],
          ["voice", "Spoken radio"],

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
function ResetSave({ p, save }: Prefs) {
  const [confirm, ask] = useState(false);
  return confirm ? (
    <div
      className="resetConfirm"
      role="group"
      aria-label="Confirm progress reset"
    >
      <p role="alert">
        Erase this profile’s progress? This clears XP, credits, vehicles,
        upgrades and completed regions. Your identity, log and preferences stay
        the same. This cannot be undone.
      </p>
      <div className="row">
        <button autoFocus onClick={() => ask(false)}>
          Cancel
        </button>
        <button
          className="destructive"
          onClick={() => {
            save(accountEvent({ ...p, ...resetProgress(p) }, "Campaign reset"));
            ask(false);
          }}
        >
          Erase progress
        </button>
      </div>
    </div>
  ) : (
    <button onClick={() => ask(true)}>Reset progress</button>
  );
}
function Hangar({ p, save }: Prefs) {
  const [rig, pick] = useState(p.rig),
    cfg = stats({ ...p, rig }),
    current = stats(p),
    price = p.owned.includes(rig) ? 0 : cfg.price;
  return (
    <>
      <small>
        Garage　/　{p.credits} credits　/　Level {level(p)}　/　
        {regions[p.area][0]}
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
          <div className="specs" aria-label="Vehicle comparison">
            <div>
              <span>Vehicle</span>
              <b>{current.name}</b>
              {rig !== p.rig && <b>{cfg.name}</b>}
            </div>
            {(
              [
                "Cargo",
                "Speed",
                "Noise",
                "Water per 100 m",
                "Drill cycle",
              ] as const
            ).map((label, i) => (
              <div key={label}>
                <span>{label}</span>
                {(rig === p.rig ? [cfg] : [current, cfg]).map((v) => (
                  <strong key={v.name}>
                    {
                      [
                        v.cap,
                        (v.speed * 3.6).toFixed(1) + " km/h",
                        Math.round(v.noise * 100) + "%",
                        ((100 * v.water) / 26).toFixed(2),
                        v.drillSeconds + " s",
                      ][i]
                    }
                  </strong>
                ))}
              </div>
            ))}
          </div>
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
            {level(p) < cfg.level
              ? "Locked · Level " + cfg.level
              : rig === p.rig
                ? "Equipped"
                : price
                  ? "Buy and equip · " + price + " CR"
                  : "Equip"}
          </button>
        </div>
        <div className="stack">
          <small>Fleet upgrades · {cfg.name}</small>
          {mods.map(([name, desc], i) => {
            const next = upgrade({ ...p, rig }, i);
            return (
              <button
                key={name}
                disabled={!next?.purchase}
                onClick={() => {
                  if (next?.purchase) save(next.purchase);
                }}
              >
                <b>
                  {name}　{p.up[i]}/3　{next ? next.cost + " CR" : "Max"}
                </b>
                {next ? (
                  <>
                    <span>{next.preview[0]}</span>
                    <span className="cost">{next.preview[1]}</span>
                  </>
                ) : (
                  <span>{desc}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
export function Basin() {
  const [active, enter] = useState<{ player: Player; demo: boolean } | null>(
    () =>
      directDemo(
        location.search,
        document.documentElement.hasAttribute("data-demo"),
      )
        ? { player: guest(), demo: true }
        : null,
  );
  const [signedOut, notice] = useState(false);
  const [deleted, removed] = useState(false);
  if (!active)
    return (
      <Access
        signedOut={signedOut}
        deleted={deleted}
        enter={(player, demo) => enter({ player, demo })}
      />
    );
  return (
    <Campaign
      {...active}
      exit={(wasDeleted = false) => {
        removed(wasDeleted);
        notice(!wasDeleted && !!active.player.name);
        enter(null);
      }}
    />
  );
}

function Campaign({
  player,
  demo,
  exit,
}: {
  player: Player;
  demo: boolean;
  exit: (wasDeleted?: boolean) => void;
}) {
  const [p, set] = useState(player.profile),
    [saving, pending] = useState(false),
    [page, nav] = useState(""),
    [part, step] = useState(0),
    [stored, ok] = useState(true);
  const [run, start] = useState(() => (demo ? expedition(p, true) : null));
  const revision = useRef(0);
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
    const version = ++revision.current;
    pending(true);
    function finish(success: boolean) {
      if (revision.current === version) {
        ok(success);
        pending(false);
      }
    }
    player.save(v).then(
      () => finish(true),
      () => finish(false),
    );
  }
  function launch(demo = false, guided = false) {
    nav("");
    step(0);
    init();
    if (!demo && !p.intro && (!guided || page === "story"))
      save({ intro: true });
    start(expedition(p, demo, guided));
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
        reset={() => launch(run.demo, run.guided)}
        p={p}
        save={save}
        bus={sound}
        speaker={speaker}
      />
    );
  if (page === "manager")
    return (
      <Manager
        player={player}
        p={p}
        stored={stored}
        update={(next) => {
          set(next);
          ok(true);
        }}
        back={() => nav("")}
        switchPlayer={() => (player.name ? nav("logout") : exit())}
        deleted={() => exit(true)}
      />
    );
  if (page === "logout" && player.name)
    return (
      <ExitProfile
        name={player.name}
        stored={stored}
        cancel={() => nav("")}
        leave={async () => {
          if (stored) {
            try {
              await player.save(accountEvent(p, "Logged out"));
            } catch {
              ok(false);
              return;
            }
          }
          exit();
        }}
      />
    );
  const guidedButton = (
    <button className="training" onClick={() => launch(false, true)}>
      <Compass />
      Guided start · {guideSeconds} s
    </button>
  );
  const story = [
    [
      "The last convoy",
      "The storm has cut off Windward Gate. The convoy needs 200 spice to power the pumps. Once you board Alpha, you have five minutes.",
    ],
    [
      "The sand listens",
      "The wells are nearly dry. Drilling sends vibrations through the dunes. Watch the forecast and keep enough water for the drive home.",
    ],
    [
      "A forged signal",
      "Someone has been altering the convoy records. Check the tremor readings on the way out and the cargo manifest on your return.",
    ],
  ];
  return (
    <main className={"wgwind gate " + (p.reduce ? "still" : "")}>
      <div className="mast" inert={!!page} aria-hidden={!!page}>
        <div className="sigil">
          <i />
          The spice &amp; sand protocol
        </div>
        <h1>
          ARRAKIS<span>COMMAND</span>
        </h1>
        <nav>
          <div className="startRow">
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
            {guidedButton}
          </div>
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
      <div className="wing topRight" inert={!!page} aria-hidden={!!page}>
        <button
          className="pilotAccess profileButton"
          disabled={saving}
          onClick={() => nav("manager")}
        >
          <Badge p={p} />
          Profile &amp; log
        </button>
        <button
          className="pilotAccess loginSwitch"
          disabled={saving}
          onClick={() => (player.name ? nav("logout") : exit())}
        >
          {player.name ? (
            <>
              <LogOut />
              Log out
            </>
          ) : (
            <>
              <LogIn />
              Log in
            </>
          )}
        </button>
        <button className="demo" onClick={() => launch(true)}>
          Demo mode
        </button>
        {speaker}
      </div>
      <footer>
        {p.displayName || player.name || "Guest"} <i /> {regions[p.area][0]}{" "}
        <i /> Level {level(p)} · {p.xp} XP · {p.credits} CR <i />{" "}
        {rigs[p.rig].name} · {crew[p.crew][0]}{" "}
        {stored ? "" : " · Save unavailable"}
      </footer>
      {page && (
        <div
          className={
            "veil " +
            (page === "story" ? "story slide" + part : "") +
            " " +
            (page === "World map"
              ? "worldView"
              : ["Garage", "Crew"].includes(page)
                ? "wide"
                : "")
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
                  {part === 2 ? (
                    guidedButton
                  ) : (
                    <button onClick={() => launch()}>Skip intro</button>
                  )}
                </div>
              </>
            ) : (
              <>
                {page === "World map" && <Regions p={p} save={save} />}
                {page === "Garage" && <Hangar p={p} save={save} />}
                {page === "Crew" && (
                  <>
                    <small>
                      Crew　/　Choose one specialist　/　Level {level(p)}
                    </small>
                    <div className="crew">
                      {crew.map(([name, role, bio, perk, l], i) => (
                        <button
                          key={i}
                          disabled={l > level(p)}
                          aria-pressed={i === p.crew}
                          onClick={() => save({ crew: i })}
                        >
                          <div
                            className={
                              i >= 5 ? "portrait specialists" : "portrait"
                            }
                            style={{
                              backgroundPosition:
                                ((i >= 5 ? i - 5 : i) % 3) * 50 +
                                "% " +
                                (i >= 3 && i < 5 ? 100 : 0) +
                                "%",
                            }}
                            role="img"
                            aria-label={name + " portrait"}
                          />
                          <header>
                            <b>{name}</b>
                            <small>{role}</small>
                            <em>
                              {l > level(p)
                                ? "Locked · Level " + l
                                : i === p.crew
                                  ? "✓ Equipped"
                                  : "Select"}
                            </em>
                          </header>
                          <span>{bio}</span>
                          <strong>{perk}</strong>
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
                        ? "Progress saves to this profile in this browser."
                        : "Save unavailable. Check storage or log in again."}
                    </p>
                    <button
                      onClick={() => {
                        step(0);
                        nav("story");
                      }}
                    >
                      Replay intro
                    </button>
                    <ResetSave p={p} save={save} />
                  </>
                )}
                {page === "Field manual" && <Manual />}
                <div className="row">
                  <button onClick={() => nav("")}>Back</button>
                  {page === "Field manual" && guidedButton}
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
  guided,
  p,
  save,
  speaker,
}: Prefs & {
  leave: () => void;
  reset: () => void;
  bus: React.RefObject<ReturnType<typeof audio>>;
  s: Run3D;
  demo: boolean;
  guided: boolean;
  speaker: React.ReactNode;
}) {
  const [slowPrompt, offerLow] = useState(false);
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
    else if (s.panel === "replay" || s.panel === "report")
      s.open(s.bank >= 200 ? "won" : "lost");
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
    if (
      s.riding &&
      k === "b" &&
      ["play", "map", "strategy"].includes(s.panel)
    ) {
      s.open(s.panel === "strategy" ? "play" : "strategy");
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
        if (s.riding) {
          hasPlanned.current = true;
          s.open("map");
        }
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
    s.stopHeart = () => bus.current?.stopHeart();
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
      // The standalone files must never hand a caption to a remote voice.
      if (!local && document.documentElement.hasAttribute("data-offline"))
        return;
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
      if (k === "f3" || k === "p") {
        ev.preventDefault();
        if (ev.type === "keydown" && !ev.repeat) {
          scene.meter.toggle();
          update((i) => i + 1);
        }
        return;
      }
      if (
        s.panel !== "play" &&
        ev.type === "keydown" &&
        k !== "escape" &&
        k !== "m" &&
        k !== "b"
      )
        return;
      if (
        k === " " &&
        ev.target instanceof HTMLButtonElement &&
        ev.target.matches(":focus-visible")
      )
        return;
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
      bus.current?.tick(s);
      if (s.panel === "play" || ui === 0) {
        try {
          scene.draw(delta);
        } catch (err) {
          console.error(err);
          error(true);
          bus.current?.silence();
          return;
        }
        if (scene.meter.sample(t, s.profile.low)) offerLow(true);
      } else if (lastPanel !== s.panel) scene.meter.reset();
      if (
        lastPanel !== s.panel ||
        lastMsg !== s.message ||
        (s.panel === "play" && t - ui >= 65) ||
        !ui
      ) {
        update((i) => i + 1);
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
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          e.stopPropagation();
          s.keys.add(k);
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") s.keys.delete(k);
      }}
      onBlur={() => s.keys.delete(k)}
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
      key={k}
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
  const [manual, showManual] = useState(false);
  const [help, assist] = useState(guided);
  const hasPlanned = useRef(false);
  const tip = help ? coaching(s, hasPlanned.current, manual) : null;
  const win = s.bank >= 200,
    end = ["won", "lost"].includes(s.panel);
  const earned = reward(s);
  const paid = useRef(false);
  useEffect(() => {
    if (end && !paid.current && !demo) {
      paid.current = true;
      save(finishCampaign(p, s));
    }
  }, [end]);
  const ledger = s.ledger;
  const budget = useMemo(
    () => s.homeBudget,
    [Math.floor(s.age), s.worm !== null, s.ticks, s.policy],
  );
  const status = cargoStatus(s.cargo, s.cap);
  const bpm = warningRate(s);
  const driveForecast = s.driveForecast;
  const forecast = s.predict(),
    d = s.destination,
    away = Math.round(dist(s, d)),
    risk = Math.round(s.heat);
  const heading = angle(bearing(s, d) - s.yaw);
  const guide =
    s.action === "Board harvester"
      ? "Press E to board and start the clock"
      : s.worm
        ? "Hold F to defend the rig or divert the worm with a thumper"
        : s.mining
          ? "Press E to stop drilling or R to return"
          : s.riding && s.selected < 0 && s.auto
            ? "Steer to take control"
            : s.action === "Unload spice"
              ? "Press E to deliver your cargo"
              : s.action === "Mine spice" && s.selected >= 0
                ? "Press E to start drilling"
                : s.riding && s.selected < 0 && s.cargo > 0 && !s.auto
                  ? "Press R to bring the load home"
                  : s.riding && s.cargo === s.cap
                    ? "Hold full · Press R to return"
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
        : s.action === "Mine spice" && !s.auto && s.selected >= 0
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
            <p>
              The browser could not draw the 3D scene. Check that canvas
              graphics are enabled and try again.
            </p>
            <button onClick={reset}>Try again</button>
            <button onClick={leave}>Main menu</button>
          </section>
        </div>
      ) : s.panel === "play" ? (
        <>
          {world.current?.meter.visible && (
            <output className="frameMeter" aria-live="off">
              {world.current.rendererName} · {p.low ? "Low" : "High"} ·{" "}
              {world.current.meter.fps
                ? world.current.meter.fps + " FPS"
                : "Measuring FPS…"}
            </output>
          )}
          {slowPrompt && !p.low && !s.worm && !s.pending && (
            <aside
              className="resolutionOffer"
              aria-label="Resolution suggestion"
            >
              <span>
                Below 24 FPS over 5 seconds. Switch to Low resolution?
              </span>
              <div>
                <button
                  onClick={() => {
                    offerLow(false);
                    save({ low: true });
                  }}
                >
                  Switch to Low
                </button>
                <button onClick={() => offerLow(false)}>Keep High</button>
              </div>
            </aside>
          )}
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
          {tip && <Guide hint={tip} skip={() => assist(false)} />}
          <div className="wgcompass">
            <strong
              className={"missionTime " + (s.time < 45 ? "red" : "")}
              role="timer"
              aria-label={"Storm in " + clock(s.time)}
            >
              <Timer aria-hidden="true" />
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
          <button
            className="integrity"
            title="Open mission ledger (L)"
            aria-keyshortcuts="l"
            onClick={log}
          >
            <span className={ledger.broken ? "red" : ""}>
              {ledger.broken ? <ShieldAlert /> : <ShieldCheck />} Ledger ·{" "}
              {ledger.score}% integrity
            </span>
            <code>Hash　{s.records.at(-1)?.hash.slice(0, 12)}</code>
          </button>
          <div className="wgreadings">
            <div>
              <Droplet />
              {Math.ceil(s.water)} water
            </div>
            <div className="cargoReadout" data-status={status}>
              <span>
                <Diamond />
                {s.cargo} / {s.cap} spice
              </span>
              {status !== "Loading" && <b>{status.toUpperCase()}</b>}
              <progress
                aria-label="Spice cargo"
                aria-valuetext={s.cargo + " of " + s.cap + " spice, " + status}
                max={s.cap}
                value={s.cargo}
              />
            </div>
            <div>
              <Activity />
              Vibration {risk}%
            </div>
            <progress aria-label="Vibration" max={100} value={risk} />
          </div>
          <div className="scope">
            <div className="radarDisplay">
              <Radar s={s} />
              <strong>{Math.round(Math.abs(s.speed) * 3.6)} km/h</strong>
            </div>
            <RadarKey />
          </div>
          {s.riding && (
            <aside className="supply">
              {s.orders && s.leg ? (
                <div className="waterLine">
                  <strong>
                    {s.leg.field < 0
                      ? "Return to depot"
                      : s.fields[s.leg.field].name +
                        " · " +
                        s.leg.cargo +
                        " spice"}
                  </strong>
                  <span>
                    {s.leg.field >= 0 &&
                      (s.leg.quiet ? "Quiet" : "Standard") + " drill · "}
                    {s.orders.reserve} reserve
                  </span>
                </div>
              ) : (
                <WaterLine s={s} />
              )}
              <button onClick={() => act("b")} aria-keyshortcuts="b">
                B · {s.orders ? "Review plan" : "Plan mission"} <ArrowRight />
              </button>
            </aside>
          )}
          {bpm > 0 && (
            <div className="pulseReadout">
              <HeartPulse aria-hidden="true" /> {bpm} BPM{" "}
              {p.mute ? "· Muted" : ""}
            </div>
          )}
          {s.worm ? (
            <div className="alert" data-imminent={s.eta <= 3}>
              <div
                className="timeRing"
                style={{
                  background:
                    "conic-gradient(#ffac6e " +
                    Math.min(100, (s.eta / 9) * 100) +
                    "%,#ffffff26 0)",
                }}
              >
                <strong>{s.eta <= 0 ? "NOW" : s.eta.toFixed(1) + "s"}</strong>
              </div>
              <b>
                Worm sign · {Math.round(dist(s, s.worm))} m ·{" "}
                {s.decoy ? "Decoy active · " : ""}
                {s.worm.hp} {s.worm.hp === 1 ? "hit" : "hits"} left
                {s.wormConfidence !== undefined && (
                  <span className="warningConfidence">
                    Forecast confidence {confidenceText(s.wormConfidence)}
                  </span>
                )}
              </b>
              <progress
                aria-label="Seconds to contact"
                max={9}
                value={Math.min(9, s.eta)}
              />
              {s.decoy
                ? "Leave the decoy behind"
                : dist(s, s.worm) > 105
                  ? "Pulse out of range · Close to 105 m"
                  : s.eta <= 0
                    ? "Contact · Fire now"
                    : "Contact in " + s.eta.toFixed(1) + " s · Hold F to fire"}
            </div>
          ) : driveForecast && s.pending && s.rollingWarning ? (
            <div className="notice" role="alert">
              Rising tremors · {driveForecast.earliest.toFixed(1)}–
              {driveForecast.latest.toFixed(1)} s if you keep driving
              <br />
              Brake to cool · {confidenceText(driveForecast.agreement)}{" "}
              confidence
              {!hasPlanned.current && (
                <span className="forecastNote">{confidenceNote}</span>
              )}
            </div>
          ) : forecast && s.riding && s.cargo < s.cap && s.selected >= 0 ? (
            <div className="notice">
              Rule-based · If drilling, worm in ~{forecast.steps} dig
              {forecast.steps === 1 ? "" : "s"} · {forecast.seconds.toFixed(1)}{" "}
              s · {confidenceText(forecast.agreement)} confidence
              <br />
              {s.digs} {s.digs === 1 ? "dig" : "digs"} · {risk}% vibration →{" "}
              {forecast.risk}% after {forecast.digs} more
              {!hasPlanned.current && (
                <span className="forecastNote">{confidenceNote}</span>
              )}
            </div>
          ) : s.age < s.until ? (
            <div className="notice">{s.message}</div>
          ) : null}
          <div className="controls">
            {s.mining && <progress max={s.digTime} value={s.drill} />}
            {s.riding && (
              <span>
                {s.storm
                  ? "Storm · heat offline for " +
                    s.storm +
                    (s.storm === 1 ? " action" : " actions")
                  : s.auto && s.selected < 0
                    ? "Returning to base · " + away + " m"
                    : s.near
                      ? s.auto
                        ? "Leaving the depot"
                        : manual
                          ? "WASD or arrows to drive · Space to brake"
                          : "B for mission plan · M for routes · G to drive"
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
            {(s.age < s.radioTime || (!tip && !s.worm)) && (
              <span>
                {s.age < s.radioTime ? "Radio　/　" + s.radio : guide}
              </span>
            )}
            <div>
              {commands(s).map(({ key, label, primary }) =>
                cmd(key, label, primary),
              )}
            </div>
          </div>
          <div
            className={
              "touch " +
              (manual && s.riding && !s.auto && !s.mining ? "drivePad" : "")
            }
          >
            {drive("a", <ChevronLeft />, "Left")}
            {drive("d", <ChevronRight />, "Right")}
            {drive("s", <ChevronDown />, "Reverse")}
            {manual &&
              s.riding &&
              !s.auto &&
              !s.mining &&
              drive(" ", "Brake", "Brake")}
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
                <div className="fpsShortcut">F3 or P · Toggle frame rate</div>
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
                <Plans
                  guided={!!tip}
                  s={s}
                  manual={() => showManual(true)}
                  follow={() => {
                    showManual(false);
                    act("g");
                  }}
                  close={close}
                />
              </>
            )}
            {s.panel === "strategy" && (
              <Strategy
                s={s}
                back={() => s.open("map")}
                follow={() => {
                  hasPlanned.current = true;
                  showManual(false);
                  world.current?.center();
                }}
              />
            )}
            {s.panel === "report" && <Report s={s} back={close} />}
            {s.panel === "sensor" && (
              <>
                <small>Telemetry　/　{clock(s.time)}</small>
                <h2>Check the tremor</h2>
                <div className="sensorPlot">
                  <Trace
                    samples={[...s.frames, { t: 300 - s.time, heat: s.heat }]}
                    end={300 - s.time}
                    contact={[]}
                    observed
                  />
                  <div className="legInfo">
                    Local sensor range · {Math.max(0, s.expected - 4)}–
                    {Math.min(100, s.expected + 4)}%
                  </div>
                </div>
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
                  {s.hit} confirmed · {s.miss}{" "}
                  {s.miss === 1 ? "false alarm" : "false alarms"}{" "}
                  {s.pending ? "· 1 unresolved" : ""} ·{" "}
                  {s.hit + s.miss
                    ? "Precision " + s.hit + "/" + (s.hit + s.miss)
                    : "No settled warnings"}
                  {s.lastConfidence !== undefined && (
                    <>
                      <br />
                      Last forecast confidence{" "}
                      {confidenceText(s.lastConfidence)}
                    </>
                  )}
                  <br />A warning counts if a worm surfaces before its deadline.
                </p>
                <p>
                  {s.repelled + s.diverted}{" "}
                  {s.repelled + s.diverted === 1 ? "worm" : "worms"} survived ·{" "}
                  {s.caught} {s.caught === 1 ? "check" : "checks"} passed ·{" "}
                  {ledger.score}% integrity
                </p>
                {world.current && world.current.meter.average !== null && (
                  <div className="fpsRecord">
                    {world.current.rendererName} · {world.current.meter.average}{" "}
                    FPS average while enabled
                  </div>
                )}
                {!demo && (
                  <div className="xpSummary" aria-label="XP breakdown">
                    {earned.breakdown.map(({ label, xp }) => (
                      <span key={label}>
                        {label} <b>+{xp} XP</b>
                      </span>
                    ))}
                  </div>
                )}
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
                  <button onClick={() => s.open("report")}>Run report</button>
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
