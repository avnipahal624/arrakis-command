import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Clock3,
  ShieldCheck,
  Activity,
  Diamond,
  House,
  Waves,
  Navigation2,
} from "lucide-react";
import type { coaching } from "./operations";

export function Manual() {
  return (
    <>
      <div className="bookHeading">
        <h2>Field manual</h2>
        <small>Windward Gate　/　Field operations</small>
      </div>
      <div className="bookLayout">
        <div className="inputDiagram">
          <div className="steeringKeys">
            <div className="wasd" aria-label="Movement keys">
              <kbd>
                W<ArrowUp />
              </kbd>
              <kbd>
                A<ArrowLeft />
              </kbd>
              <kbd>
                S<ArrowDown />
              </kbd>
              <kbd>
                D<ArrowRight />
              </kbd>
            </div>
            <div>
              <b>Walk or drive</b>
              <br />
              Use WASD or the arrow keys.
              <br />
              Drag to look. Press C to recenter.
            </div>
          </div>
          <div className="bindings">
            {[
              ["E", "Board, exit or drill"],
              ["Space", "Brake"],
              ["G", "Follow or stop"],
              ["M", "Route desk"],
              ["B", "Plan mission"],
              ["X", "Scan terrain"],
              ["R", "Return to base"],
              ["F", "Hold to fire"],
              ["T", "Drop thumper"],
              ["L", "Mission ledger"],
              ["Esc", "Pause or resume"],
            ].map(([k, label]) => (
              <div key={k}>
                <kbd>{k}</kbd>
                {label}
              </div>
            ))}
          </div>
        </div>
        <div className="rules">
          <div>
            <Clock3 />
            <div>
              <b>01　Deliver 200 spice</b>
              <p>
                Boarding starts the five-minute clock. Each dig costs 2 water.
                Save enough to return. Only delivered spice counts.
              </p>
            </div>
          </div>
          <div>
            <Activity />
            <div>
              <b>02　Watch vibration</b>
              <p>
                Driving and drilling raise vibration. Near 65%, expect a worm.
                Hold F for three hits or drop a thumper and move more than 14 m
                from it.
              </p>
            </div>
          </div>
          <div>
            <ShieldCheck />
            <div>
              <b>03　Check the records</b>
              <p>
                Reject sensor readings more than 4 percentage points off. At the
                depot, reject the manifest entry with mismatched hashes.
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
export function Guide({
  hint,
  skip,
}: {
  hint: NonNullable<ReturnType<typeof coaching>>;
  skip: () => void;
}) {
  return (
    <aside className="coach" aria-label="Guided start">
      <header>
        Guided start · {hint.left}s
        <button onClick={skip} aria-label="Skip guide">
          Skip
        </button>
      </header>
      <div role="status">
        <strong>{hint.title}</strong>
        <p>{hint.body}</p>
      </div>
    </aside>
  );
}
export function RadarKey() {
  return (
    <div className="radarKey" aria-label="Minimap legend" role="group">
      <span>
        <Diamond />
        Field
      </span>
      <span>
        <House />
        Base
      </span>
      <span>
        <i className="stoneKey" />
        Rock
      </span>
      <span>
        <i className="wallKey" />
        Castle wall
      </span>
      <span>
        <Navigation2 />
        You
      </span>
      <span>
        <Waves />
        Worm zone
      </span>
    </div>
  );
}
