import { useState, useEffect, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRightLeft,
  Compass,
  Eclipse,
  Mountain,
  Wind,
  Fingerprint,
  History,
  KeyRound,
  ShieldCheck,
  CircleCheck,
  CircleX,
  Trash2,
  ChevronDown,
  Download,
  Truck,
  Users,
  MapPin,
} from "lucide-react";
import { type Profile, regions, rigs, crew, level } from "./progress";
import { type Player } from "./profiles";
import {
  accountEvent,
  historyFor,
  historyLimit,
  filters,
  type Activity,
} from "./activity";
import { clock } from "./Intel";
import "./manager.css";

const insignia = [
  ["Eclipse", Eclipse],
  ["Ridge", Mountain],
  ["Compass", Compass],
  ["Wind", Wind],
] as const;
export function Badge({ p }: { p: Profile }) {
  const [label, Icon] = insignia[p.badge ?? 0] ?? insignia[0];
  return <Icon aria-label={label} />;
}
function Entry({ item }: { item: Activity }) {
  const date = new Date(item.at);
  const stamp = (
    <time dateTime={date.toISOString()}>
      {date.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })}
    </time>
  );
  if (item.event !== "Expedition")
    return (
      <li className="eventLine">
        <ShieldCheck />
        <b>{item.event}</b>
        {stamp}
      </li>
    );
  const r = item.result;
  return (
    <li>
      <details>
        <summary className="eventLine">
          {r.won ? <CircleCheck /> : <CircleX className="failed" />}
          <b>
            {r.won ? "Won" : "Lost"} · {regions[r.area][0]}
          </b>
          {stamp}
          <ChevronDown />
        </summary>
        <div className="outcome">
          {r.cause && <div>{r.cause}</div>}
          <div>
            {rigs[r.rig].name} · {crew[r.crew][0]} · {clock(r.seconds)} elapsed
          </div>
          <div>
            {r.spice} spice delivered · {r.water.toFixed(1)} water left · +
            {r.xp} XP · +{r.credits} CR
          </div>
          <div>
            {r.hits} confirmed {r.hits === 1 ? "warning" : "warnings"} ·{" "}
            {r.alarms} false {r.alarms === 1 ? "alarm" : "alarms"} ·{" "}
            {r.forgeries} {r.forgeries === 1 ? "forgery" : "forgeries"} caught
          </div>
        </div>
      </details>
    </li>
  );
}
function exportLog(rows: Activity[]) {
  const file = new Blob(
    [
      JSON.stringify(
        rows.map((row) =>
          row.event === "Expedition"
            ? {
                ...row,
                region: regions[row.result.area][0],
                vehicle: rigs[row.result.rig].name,
                crew: crew[row.result.crew][0],
              }
            : row,
        ),
        null,
        2,
      ),
    ],
    { type: "application/json" },
  );
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "Arrakis-activity.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function ActivityLog({ p }: { p: Profile }) {
  const [filter, select] = useState<(typeof filters)[number]>("All");
  const rows = historyFor(p, filter);
  return (
    <div className="logBook">
      <div className="logFilters">
        {filters.map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => select(f)}>
            {f}
          </button>
        ))}
      </div>
      <p>
        Latest {historyLimit} events on this browser. Expand a result for
        details.
      </p>
      {rows.length ? (
        <ol key={filter}>
          {rows.map((item, i) => (
            <Entry key={item.at + "-" + i} item={item} />
          ))}
        </ol>
      ) : (
        <p className="emptyLog">
          {filter === "Account"
            ? "No account changes recorded."
            : "Finish a campaign expedition to record a result. Demo runs are excluded."}
        </p>
      )}
      {!!rows.length && (
        <button onClick={() => exportLog(rows)}>
          <Download />
          Export visible events · JSON
        </button>
      )}
    </div>
  );
}

const pages = [
  ["Profile", Fingerprint],
  ["Activity log", History],
  ["Security", KeyRound],
] as const;
type Page = (typeof pages)[number][0];
type Props = {
  p: Profile;
  player: Player;
  stored: boolean;
  update: (next: Profile) => void;
  back: () => void;
  switchPlayer: () => void;
  deleted: () => void;
};
export function Manager({
  p,
  player,
  stored,
  update,
  back,
  switchPlayer,
  deleted,
}: Props) {
  const [page, tab] = useState<Page>("Profile");
  const [badge, pick] = useState(p.badge ?? 0);
  const [draft, edit] = useState(p.displayName ?? "");
  const [busy, wait] = useState(false);
  const [removing, remove] = useState(false);
  const [error, warn] = useState("");
  const [notice, notify] = useState("");
  const id = player.name ?? "Guest";
  useEffect(() => {
    function close(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (!busy) {
        if (removing) {
          remove(false);
          warn("");
        } else back();
      }
    }
    window.addEventListener("keydown", close, true);
    return () => window.removeEventListener("keydown", close, true);
  }, [busy, removing, back]);
  function go(next: Page) {
    tab(next);
    warn("");
    notify("");
    remove(false);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    wait(true);
    warn("");
    notify("");
    try {
      if (page === "Profile") {
        const displayName = draft.trim();
        const next = accountEvent(
          { ...p, displayName, badge },
          "Profile updated",
        );
        await player.save(next);
        update(next);
        edit(displayName);
        notify("Profile saved.");
      } else if (removing && player.remove) {
        await player.remove(
          String(data.get("current")),
          String(data.get("confirmation")),
        );
        deleted();
      } else if (player.changePassword) {
        if (data.get("next") !== data.get("repeat"))
          throw Error("The new passwords don’t match.");
        const next = accountEvent(p, "Password changed");
        await player.changePassword(
          String(data.get("current")),
          String(data.get("next")),
          next,
        );
        update(next);
        form.reset();
        notify("Password changed.");
      }
    } catch (err) {
      warn(
        err instanceof Error && !(err instanceof DOMException)
          ? err.message
          : "Couldn’t save changes. Check browser storage.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <main className="wgwind manager">
      <header>
        <div className="sigil">
          <i />
          Profile manager
        </div>
        <button autoFocus disabled={busy} onClick={back}>
          <ArrowLeft />
          Main menu
        </button>
      </header>
      <div className="accountBody">
        <aside>
          <div className="insignia">
            <Badge p={p} />
          </div>
          <h1>{p.displayName || id}</h1>
          <small>{player.name ? "@" + id : "Shared guest profile"}</small>
          <div className="rankLine">
            Level {level(p)} <span>{p.xp} XP</span>
          </div>
          <progress aria-label="Level progress" value={p.xp % 150} max={150} />
          <p>
            {p.credits} CR · {p.cleared.length} / {regions.length} regions
            cleared
          </p>
          <ul>
            <li>
              <MapPin />
              {regions[p.area][0]}
            </li>
            <li>
              <Truck />
              {rigs[p.rig].name}
            </li>
            <li>
              <Users />
              {crew[p.crew][0]}
            </li>
          </ul>
          <button disabled={busy} onClick={switchPlayer}>
            <ArrowRightLeft />
            {player.name ? "Switch profile" : "Log in or create profile"}
          </button>
        </aside>
        <section>
          <nav>
            {pages.map(([name, Icon]) =>
              name === "Security" && !player.name ? null : (
                <button
                  key={name}
                  disabled={busy}
                  aria-pressed={page === name}
                  onClick={() => go(name)}
                >
                  <Icon />
                  {name}
                </button>
              ),
            )}
          </nav>
          {!stored && (
            <p role="alert">
              Changes haven’t been saved. Check storage or log in again.
            </p>
          )}
          {page === "Activity log" ? (
            <ActivityLog p={p} />
          ) : (
            <form key={page + String(removing)} onSubmit={submit}>
              {page === "Profile" ? (
                <>
                  <h2>Commander identity</h2>
                  <label>
                    Display name
                    <input
                      maxLength={24}
                      value={draft}
                      disabled={busy}
                      placeholder={id}
                      onChange={(e) => {
                        edit(e.target.value);
                        notify("");
                      }}
                    />
                  </label>
                  <p>
                    {player.name
                      ? "Your login callsign stays " + id + "."
                      : "Guest progress is shared by anyone using this browser."}
                  </p>
                  <fieldset disabled={busy}>
                    <legend>Insignia</legend>
                    <div>
                      {insignia.map(([name, Icon], i) => (
                        <button
                          key={name}
                          type="button"
                          aria-pressed={badge === i}
                          onClick={() => {
                            pick(i);
                            notify("");
                          }}
                        >
                          <Icon />
                          {name}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </>
              ) : (
                <>
                  <h2>{removing ? "Delete profile" : "Change password"}</h2>
                  <input
                    type="hidden"
                    name="username"
                    autoComplete="username"
                    value={id}
                  />
                  {removing && (
                    <>
                      <p role="alert">
                        Permanently erase {id}, all campaign progress and the
                        activity log from this browser. This cannot be undone.
                      </p>
                      <label>
                        Type {id} to confirm
                        <input
                          name="confirmation"
                          autoComplete="off"
                          disabled={busy}
                          required
                        />
                      </label>
                    </>
                  )}
                  <label>
                    Current password
                    <input
                      name="current"
                      type="password"
                      autoComplete="current-password"
                      required
                      disabled={busy}
                    />
                  </label>
                  {!removing && (
                    <>
                      <label>
                        New password
                        <input
                          type="password"
                          name="next"
                          autoComplete="new-password"
                          required
                          minLength={10}
                          maxLength={128}
                          placeholder="10–128 characters"
                          disabled={busy}
                        />
                      </label>
                      <label>
                        Confirm new password
                        <input
                          name="repeat"
                          autoComplete="new-password"
                          type="password"
                          required
                          disabled={busy}
                        />
                      </label>
                    </>
                  )}
                </>
              )}
              {error && <p role="alert">{error}</p>}
              {notice && <p role="status">{notice}</p>}
              <div className="managerActions">
                <button
                  type="submit"
                  className={"wglaunch" + (removing ? " erase" : "")}
                  disabled={
                    busy ||
                    (page === "Profile" &&
                      draft.trim() === (p.displayName ?? "") &&
                      badge === (p.badge ?? 0))
                  }
                >
                  {busy
                    ? "Saving…"
                    : page === "Profile"
                      ? "Save profile"
                      : removing
                        ? "Permanently delete"
                        : "Change password"}
                </button>
                {page === "Security" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      remove(!removing);
                      warn("");
                      notify("");
                    }}
                  >
                    {removing ? (
                      "Cancel"
                    ) : (
                      <>
                        <Trash2 />
                        Delete profile
                      </>
                    )}
                  </button>
                )}
              </div>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
