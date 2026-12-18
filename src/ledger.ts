type Meta = {
  mission: string;
  seed: number;
  water: number;
  cargo: number;
  delivered: number;
  fleet: number;
  gear: string;
} | null;
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
export type Entry = {
  version: 2;
  meta: Meta;
  id: number;
  at: number;
  kind: string;
  message: string;
  previous: string;
  hash: string;
};
const genesis = "0".repeat(64);
function digest(e: Omit<Entry, "hash">) {
  return bytesToHex(
    sha256(
      utf8ToBytes(
        JSON.stringify([
          e.version,
          e.meta,
          e.id,
          e.at,
          e.kind,
          e.message,
          e.previous,
        ]),
      ),
    ),
  );
}
export function append(
  entries: Entry[],
  at: number,
  kind: string,
  message: string,
  meta: Meta = null,
) {
  const body = {
    version: 2 as const,
    meta,
    id: entries.length + 1,
    at,
    kind,
    message,
    previous: entries.at(-1)?.hash ?? genesis,
  };
  entries.push({ ...body, hash: digest(body) });
}
export function check(entries: unknown) {
  if (!Array.isArray(entries)) return { broken: 1, reason: "Malformed ledger" };
  let prev = genesis,
    time = 0;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (
      !e ||
      typeof e !== "object" ||
      e.version !== 2 ||
      (e.meta !== null &&
        (!e.meta ||
          typeof e.meta.mission !== "string" ||
          typeof e.meta.gear !== "string" ||
          Object.keys(e.meta).length !== 7 ||
          !["seed", "water", "cargo", "delivered", "fleet"].every(
            (k) => Number.isInteger(e.meta[k]) && e.meta[k] >= 0,
          ))) ||
      e.id !== i + 1 ||
      !Number.isFinite(e.at) ||
      e.at < time ||
      ["message", "kind", "previous", "hash"].some(
        (k) => typeof e[k] !== "string" || !e[k],
      )
    )
      return { broken: i + 1, reason: "Malformed entry" };
    if (prev !== e.previous || digest(e) !== e.hash)
      return { broken: i + 1, reason: "Hash mismatch" };
    prev = e.hash;
    time = e.at;
  }
  return { broken: 0, reason: "Chain verified" };
}
export function tamper(entries: Entry[]) {
  if (entries.length < 2 || check(entries).broken) return;
  const e = entries.slice(0, -1).find((e) => e.kind === "Move") ?? entries[0];
  e.message =
    e.kind === "Move"
      ? e.message.replace("−1 water", "−9 water")
      : e.message + " • edited";
}
