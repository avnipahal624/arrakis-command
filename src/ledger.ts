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

export function inspect(entries: Entry[]) {
  let total = 0,
    banked = 0,
    previous = genesis;
  let trusted: Meta = null;
  const rows = entries.map((e, i) => {
    const computed = digest(e),
      m = e.meta;
    if (e.kind === "Extract")
      total += Number(e.message.match(/^\+(\d+)/)?.[1] || 0);
    let reason = "";
    if (m) {
      if (m.delivered > total || m.delivered + m.cargo > total)
        reason = "More spice claimed than mined";
      else if (m.delivered < banked) reason = "Delivered spice decreased";
      else if (e.kind === "Weighbridge" && parseInt(e.message) !== m.cargo)
        reason = "Scale exceeds measured cargo";
      else if (e.kind === "Water" && parseInt(e.message) !== m.water)
        reason = "Water balance disagrees with reserve";
      else if (
        e.kind === "Move" &&
        (!e.message.endsWith("−1 water") ||
          m.water > (entries[i - 1]?.meta?.water ?? Infinity))
      )
        reason = "Impossible water debit";
      else if (e.kind === "Delivery" && m.delivered <= banked)
        reason = "Repeated deposit";
      // A valid digest alone does not prove that a transaction is possible.
      // Only compare adjacent trusted snapshots to avoid cascading accusations.
      if (!reason && trusted) {
        if (m.water > trusted.water)
          reason = "Water increased without a refill";
        else if (m.delivered !== trusted.delivered && e.kind !== "Delivery")
          reason = "Deposit outside the weighbridge";
        else if (
          e.kind === "Delivery" &&
          (m.cargo !== 0 || m.delivered - trusted.delivered !== trusted.cargo)
        )
          reason = "Deposit disagrees with prior hold";
        else if (
          e.kind === "Extract" &&
          (m.cargo <= trusted.cargo ||
            m.cargo - trusted.cargo !==
              Number(e.message.match(/^\+(\d+)/)?.[1]))
        )
          reason = "Extraction disagrees with hold change";
        else if (
          e.kind === "Loss" &&
          (m.cargo !== 0 || m.fleet !== trusted.fleet - 1)
        )
          reason = "Inconsistent harvester loss";
        else if (
          !["Delivery", "Loss", "Extract"].includes(e.kind) &&
          m.cargo !== trusted.cargo
        )
          reason = "Cargo changed outside a transfer";
        else if (e.kind !== "Loss" && m.fleet !== trusted.fleet)
          reason = "Unexpected fleet change";
      }
      if (!reason && computed === e.hash) banked = m.delivered;
    }
    const valid =
      !reason &&
      e.previous === previous &&
      computed === e.hash &&
      e.id === i + 1;
    if (!valid && !reason)
      reason =
        computed !== e.hash
          ? "Hash mismatch"
          : e.previous !== previous
            ? "Broken hash link"
            : "Entry out of order";
    trusted = valid ? m : null;
    previous = e.hash;
    return { e, computed, reason, valid };
  });
  const invalid = rows.filter((r) => !r.valid);
  return {
    rows,
    broken: invalid[0]?.e.id ?? 0,
    score: invalid.length
      ? Math.min(99, Math.floor(100 * (1 - invalid.length / entries.length)))
      : 100,
  };
}
