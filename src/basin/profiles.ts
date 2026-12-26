import { defaults, load, saveKey, type Profile } from "./progress";

type Store = Pick<Storage, "getItem" | "setItem">;
export type Player = {
  name: string | null;
  profile: Profile;
  save: (profile: Profile) => Promise<void>;
};

export function guest(): Player {
  return {
    name: null,
    profile: load(),
    async save(profile) {
      localStorage.setItem(saveKey, JSON.stringify(profile));
    },
  };
}

const encoder = new TextEncoder();
const pack = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const unpack = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
type RecordV1 = { salt: string; iv: string; data: string };
const invalid = "Check your callsign and password on this browser.";

async function unlockKey(password: string, salt: string) {
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: unpack(salt), iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

// Keep only the non-exportable key in the save closure. Serialize writes so
// a slow encryption cannot replace a more recent campaign checkpoint.
function session(
  name: string,
  profile: Profile,
  store: Store,
  slot: string,
  key: CryptoKey,
  salt: string,
  previous: string | null,
): Player {
  let tail = Promise.resolve();
  const save = (next: Profile) => {
    const bytes = encoder.encode(JSON.stringify({ name, profile: next }));
    const write = tail.then(async () => {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const data = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv, additionalData: encoder.encode(slot) },
        key,
        bytes,
      );
      const row: RecordV1 = {
        salt,
        iv: pack(iv),
        data: pack(new Uint8Array(data)),
      };
      const value = JSON.stringify(row);
      if (store.getItem(slot) !== previous)
        throw Error("Profile changed in another tab. Log in again.");
      store.setItem(slot, value);
      previous = value;
    });
    tail = write.catch(() => {});
    return write;
  };
  return { name, profile, save };
}

export async function openProfile(
  callsign: string,
  password: string,
  create: boolean,
  store: Store = localStorage,
): Promise<Player> {
  const name = callsign.trim();
  if (!/^[a-z0-9_-]{3,18}$/i.test(name) || name.toLowerCase() === "guest")
    throw Error(
      "Use 3–18 letters, numbers, underscores or dashes. Guest is reserved.",
    );
  if (password.length < 10 || password.length > 128 || !password.trim())
    throw Error("Use a password of 10–128 characters.");
  if (!globalThis.crypto?.subtle)
    throw Error(
      "This browser cannot unlock local profiles here. Use HTTPS or play as Guest.",
    );
  const slot = "pulse.profile.v1." + name.toLowerCase();
  const raw = store.getItem(slot);
  if (create) {
    if (raw !== null)
      throw Error(
        "That callsign already exists here. Log in or choose another.",
      );
    const salt = pack(crypto.getRandomValues(new Uint8Array(16)));
    const key = await unlockKey(password, salt);
    const profile = defaults();
    profile.reduce = !!globalThis.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const player = session(name, profile, store, slot, key, salt, null);
    await player.save(profile);
    return player;
  }
  if (!raw) throw Error(invalid);
  try {
    const { salt, iv, data }: RecordV1 = JSON.parse(raw);
    const key = await unlockKey(password, salt);
    const clear = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: unpack(iv), additionalData: encoder.encode(slot) },
      key,
      unpack(data),
    );
    const saved = JSON.parse(new TextDecoder().decode(clear));
    return session(
      saved.name,
      { ...defaults(), ...saved.profile },
      store,
      slot,
      key,
      salt,
      raw,
    );
  } catch {
    throw Error(invalid);
  }
}
