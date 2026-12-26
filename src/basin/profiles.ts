import { accountEvent } from "./activity";
import { defaults, load, saveKey, type Profile } from "./progress";

type Store = Pick<Storage, "getItem" | "setItem"> &
  Partial<Pick<Storage, "removeItem">>;
const prefix = "pulse.profile.v1.";
export function savedCallsigns() {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(prefix))
      .map((k) => k.slice(prefix.length))
      .filter((k) => /^[a-z0-9_-]{3,18}$/.test(k))
      .sort();
  } catch {
    return [];
  }
}
function checkPassword(password: string) {
  if (password.length < 10 || password.length > 128 || !password.trim())
    throw Error("Use a password of 10–128 characters.");
}

export type Player = {
  name: string | null;
  changePassword?: (current: string, next: string, p: Profile) => Promise<void>;
  remove?: (password: string, confirmation: string) => Promise<void>;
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
  function queue(operation: () => Promise<void>) {
    const write = tail.then(operation);
    tail = write.catch(() => {});
    return write;
  }
  function unchanged() {
    if (!active || store.getItem(slot) !== previous)
      throw Error("Profile changed in another tab. Log in again.");
  }
  let active = true;
  async function write(
    bytes: Uint8Array<ArrayBuffer>,
    using: CryptoKey,
    seed: string,
  ) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: encoder.encode(slot) },
      using,
      bytes,
    );
    const row: RecordV1 = {
      salt: seed,
      iv: pack(iv),
      data: pack(new Uint8Array(data)),
    };
    const value = JSON.stringify(row);
    unchanged();
    store.setItem(slot, value);
    previous = value;
  }
  const encode = (p: Profile) =>
    encoder.encode(JSON.stringify({ name, profile: p }));
  const save = (next: Profile) => {
    const bytes = encode(next);
    return queue(() => write(bytes, key, salt));
  };
  async function confirm(password: string) {
    unchanged();
    if (!previous) throw Error(invalid);
    await decrypt(previous, password, slot);
    unchanged();
  }
  function changePassword(current: string, next: string, p: Profile) {
    return queue(async () => {
      checkPassword(next);
      if (current === next) throw Error("Choose a different password.");
      await confirm(current);
      const seed = pack(crypto.getRandomValues(new Uint8Array(16)));
      const replacement = await unlockKey(next, seed);
      await write(encode(p), replacement, seed);
      // Only replace the live key once the new save was written.
      key = replacement;
      salt = seed;
    });
  }
  function remove(password: string, confirmation: string) {
    return queue(async () => {
      if (confirmation.trim().toLowerCase() !== name.toLowerCase())
        throw Error("Enter your callsign to confirm deletion.");
      if (!store.removeItem) throw Error("Storage unavailable.");
      await confirm(password);
      unchanged();
      store.removeItem(slot);
      active = false;
    });
  }
  return { name, profile, save, changePassword, remove };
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
  checkPassword(password);
  if (!globalThis.crypto?.subtle)
    throw Error(
      "This browser cannot unlock local profiles here. Use HTTPS or play as Guest.",
    );
  const slot = prefix + name.toLowerCase();
  const raw = store.getItem(slot);
  if (create) {
    if (raw !== null)
      throw Error(
        "That callsign already exists here. Log in or choose another.",
      );
    const salt = pack(crypto.getRandomValues(new Uint8Array(16)));
    const key = await unlockKey(password, salt);
    const profile = accountEvent(defaults(), "Profile created");
    profile.reduce = !!globalThis.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const player = session(name, profile, store, slot, key, salt, null);
    await player.save(profile);
    return player;
  }
  if (!raw) throw Error(invalid);
  const { saved, key, salt } = await decrypt(raw, password, slot);
  return session(
    saved.name,
    { ...defaults(), ...saved.profile },
    store,
    slot,
    key,
    salt,
    raw,
  );
}

async function decrypt(raw: string, password: string, slot: string) {
  try {
    const { salt, iv, data }: RecordV1 = JSON.parse(raw);
    const key = await unlockKey(password, salt);
    const clear = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: unpack(iv), additionalData: encoder.encode(slot) },
      key,
      unpack(data),
    );
    const saved = JSON.parse(new TextDecoder().decode(clear));
    return { saved, key, salt };
  } catch {
    throw Error(invalid);
  }
}

export async function enterProfile(
  callsign: string,
  password: string,
  create: boolean,
  store: Store = localStorage,
) {
  const account = await openProfile(callsign, password, create, store);
  if (!create) {
    account.profile = accountEvent(account.profile, "Logged in");
    await account.save(account.profile);
  }
  return account;
}
