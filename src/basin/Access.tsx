import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  LogOut,
  MapPin,
  Play,
  UserRound,
} from "lucide-react";
import { guest, enterProfile, savedCallsigns, type Player } from "./profiles";
import "./access.css";

export function Access({
  enter,
  signedOut = false,
  deleted = false,
}: {
  enter: (player: Player, demo: boolean) => void;
  signedOut?: boolean;
  deleted?: boolean;
}) {
  const [create, change] = useState(false);
  const [busy, wait] = useState(false);
  const [visible, reveal] = useState(false);
  const [error, showError] = useState("");
  const [notice, showNotice] = useState(signedOut || deleted);
  const [locals] = useState(savedCallsigns);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    showNotice(false);
    showError("");
    const password = String(form.get("password"));
    if (create && form.get("confirm") !== password) {
      showError("Passwords don’t match. Enter the same password twice.");
      return;
    }
    wait(true);
    try {
      const account = await enterProfile(
        String(form.get("callsign")),
        password,
        create,
      );
      enter(account, false);
    } catch (err) {
      showError(
        err instanceof Error && !(err instanceof DOMException)
          ? err.message
          : "Browser storage unavailable. Allow site data or play as Guest.",
      );
      wait(false);
    }
  }
  return (
    <main className="wgwind access">
      <header>
        <div className="sigil">
          <i /> Arrakis Command
        </div>
        <button disabled={busy} onClick={() => enter(guest(), true)}>
          <Play />
          Demo mode
        </button>
      </header>
      <section aria-labelledby="accessTitle">
        <small>The spice &amp; sand protocol</small>
        <h1 id="accessTitle">{create ? "New commander" : "Commander login"}</h1>
        <div className="accessTabs">
          {[false, true].map((mode) => (
            <button
              key={String(mode)}
              disabled={busy}
              aria-pressed={create === mode}
              onClick={() => {
                if (mode === create) return;
                change(mode);
                reveal(false);
                showError("");
                showNotice(false);
              }}
            >
              {mode ? "Create profile" : "Log in"}
            </button>
          ))}
        </div>
        {notice && (
          <p role="status">
            <CheckCircle2 />
            {deleted
              ? "Profile deleted from this browser."
              : "Logged out of this tab."}
          </p>
        )}
        <form key={String(create)} onSubmit={submit}>
          <label htmlFor="pilot">Callsign</label>
          <div className="accessInput">
            <UserRound />
            <input
              id="pilot"
              name="callsign"
              list={!create && locals.length ? "callsigns" : undefined}
              autoComplete="username"
              autoCapitalize="off"
              spellCheck={false}
              required
              minLength={3}
              maxLength={18}
              placeholder={create ? "Choose a callsign" : "Enter your callsign"}
              disabled={busy}
            />
          </div>
          {!create && (
            <datalist id="callsigns">
              {locals.map((id) => (
                <option key={id} value={id} />
              ))}
            </datalist>
          )}
          <label htmlFor="pass">Password</label>
          <div className="accessInput">
            <LockKeyhole />
            <input
              id="pass"
              name="password"
              type={visible ? "text" : "password"}
              autoComplete={create ? "new-password" : "current-password"}
              placeholder={
                create ? "At least 10 characters" : "Enter your password"
              }
              minLength={10}
              maxLength={128}
              required
              disabled={busy}
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => reveal(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </div>
          {create && (
            <>
              <label htmlFor="repeat">Confirm password</label>
              <div className="accessInput">
                <LockKeyhole />
                <input
                  id="repeat"
                  name="confirm"
                  autoComplete="new-password"
                  type={visible ? "text" : "password"}
                  required
                  disabled={busy}
                  placeholder="Repeat your password"
                  maxLength={128}
                />
              </div>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="wglaunch" disabled={busy}>
            {busy ? "Please wait…" : create ? "Create profile" : "Log in"}
            <ArrowRight />
          </button>
        </form>
        <button
          className="guestLink"
          disabled={busy}
          onClick={() => enter(guest(), false)}
        >
          Continue as Guest
        </button>
        <p className="accessNote">
          {create
            ? "New profiles start fresh in this browser. There’s no password recovery or cloud sync."
            : "Profiles stay in this browser. Use Guest for your original campaign save."}
        </p>
      </section>
      <div className="accessLocation">
        <MapPin />
        Windward Gate
      </div>
    </main>
  );
}

export function ExitProfile({
  name,
  stored,
  cancel,
  leave,
}: {
  name: string;
  stored: boolean;
  cancel: () => void;
  leave: () => void | Promise<void>;
}) {
  const [busy, wait] = useState(false);
  return (
    <main
      className="wgwind access"
      onKeyDown={(e) => {
        if (e.key === "Escape") cancel();
      }}
    >
      <header>
        <div className="sigil">
          <i />
          Arrakis Command
        </div>
      </header>
      <section className="exitProfile">
        <small>Commander · {name}</small>
        <h1>Log out?</h1>
        {stored ? (
          <p>Your campaign stays on this browser. Log in again to continue.</p>
        ) : (
          <p role="alert">
            The latest changes couldn’t be saved. Logging out will discard them.
          </p>
        )}
        <div className="row">
          <button autoFocus disabled={busy} onClick={cancel}>
            Cancel
          </button>
          <button
            className="wglaunch"
            disabled={busy}
            onClick={async () => {
              wait(true);
              try {
                await leave();
              } finally {
                wait(false);
              }
            }}
          >
            <LogOut />
            Log out
          </button>
        </div>
      </section>
    </main>
  );
}
