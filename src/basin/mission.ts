import { type Run3D } from "./sim";
import { inspect } from "../ledger";

export function accounting(s: Run3D) {
  const records = inspect(s.records);
  const extracted = s.records.reduce(
    (n, r) =>
      n +
      (r.kind === "Extract"
        ? Number(r.message.match(/^\+(\d+)/)?.[1] ?? 0)
        : 0),
    0,
  );
  const lost = s.records.reduce(
    (n, r, i) =>
      n + (r.kind === "Loss" ? (s.records[i - 1]?.meta?.cargo ?? 0) : 0),
    0,
  );
  const driving = s.distanceDriven / s.interval;
  const defense = s.pulses * s.config.pulseCost;
  const drilling = s.digs * 2;
  const spent = s.config.tank - s.water;
  const difference = extracted - lost - s.bank - s.cargo;
  const error = s.timingErrors.length
    ? s.timingErrors.reduce((a, b) => a + b, 0) / s.timingErrors.length
    : null;
  return {
    extracted,
    lost,
    difference,
    driving,
    drilling,
    defense,
    spent,
    error,
    balanced:
      difference === 0 &&
      !records.broken &&
      Math.abs(Math.min(s.config.tank, driving + defense + drilling) - spent) <
        0.001,
    missed: s.breaches - s.hit,
    integrity: records.score,
  };
}

export function evidence(s: Run3D) {
  return {
    format: "arrakis-expedition-v1",
    note: "Local integrity demonstration. Rule-based projections. Times in seconds, ledger timestamps in milliseconds.",
    region: s.records[0]?.meta?.mission,
    vehicle: s.config.name,
    outcome:
      s.panel === "lost" || s.lost
        ? "lost"
        : s.bank >= 200
          ? "won"
          : "in progress",
    elapsed: 300 - s.time,
    water: s.water,
    delivered: s.bank,
    cargo: s.cargo,
    balance: accounting(s),
    trips: s.receipts,
    warnings: {
      confirmed: s.hit,
      falseAlarms: s.miss,
      unsettled: Number(!!s.pending),
      timingErrors: s.timingErrors,
    },
    incidents: s.incidents,
    ledger: s.records,
    samples: s.frames.map(({ t, x, z, heat, cargo, water, bank, msg }) => ({
      t,
      x,
      z,
      heat,
      cargo,
      water,
      bank,
      msg,
    })),
  };
}
export function downloadReport(s: Run3D) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(evidence(s), null, 2)], {
      type: "application/json",
    }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "Arrakis-expedition.json";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
