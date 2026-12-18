import { it, expect } from "vitest";
import { append, check, tamper, type Entry } from "../src/ledger";
it("links SHA-256 records and locates a modified transaction", () => {
  const entries: Entry[] = [];
  append(entries, 0, "Launch", "Ready");
  append(entries, 10, "Move", "−1 water");
  append(entries, 20, "Delivery", "+40");
  expect(entries[2].previous).toBe(entries[1].hash);
  expect(entries[0].hash).toHaveLength(64);
  expect(check(entries).broken).toBe(0);
  tamper(entries);
  expect(check(entries).broken).toBe(2);
});
it("handles malformed records", () => {
  for (const bad of [null, [null], [{}], [{ id: 1, at: Infinity }]])
    expect(check(bad).reason).toMatch(/Malformed/);
});
