import { it, expect } from "vitest";
import { renderToStaticMarkup as render } from "react-dom/server";
import {
  accountEvent,
  finishCampaign,
  historyLimit,
  historyFor,
} from "../src/basin/activity";
import { openProfile, enterProfile } from "../src/basin/profiles";
import { defaults, type Profile, reward } from "../src/basin/progress";
import { Manager, ActivityLog } from "../src/basin/Manager";
import { playPlan } from "./planRun";
import { Run3D } from "../src/basin/sim";

function fixture() {
  const db = new Map<string, string>();
  return {
    db,
    getItem: (key: string) => db.get(key) ?? null,
    setItem: (key: string, value: string) => {
      db.set(key, value);
    },
    removeItem: (key: string) => {
      db.delete(key);
    },
  };
}
const first = "fixture-secret-a",
  second = "fixture-secret-b";
it("shows only recent events, newest first, without changing the original profile", () => {
  let p: Profile = defaults();
  for (let i = 0; i < 75; i++) p = accountEvent(p, "Logged in");
  const updated = accountEvent(p, "Logged out");
  expect(updated.activity).toHaveLength(historyLimit);
  expect(updated.activity![0].event).toBe("Logged out");
  expect(p.activity![0].event).toBe("Logged in");
  expect(historyFor(updated, "Expeditions")).toEqual([]);
  expect(historyFor(updated, "Account")).toEqual(updated.activity);
});
it("records one full campaign with rewards and its actual forecast results", () => {
  const s = playPlan();
  const p = finishCampaign(accountEvent(defaults(), "Logged in"), s);
  expect(p.xp).toEqual(reward(s).xp);
  expect(p.cleared).toEqual([0]);
  expect(historyFor(p, "All")).toHaveLength(2);
  expect(historyFor(p, "Expeditions")[0]).toMatchObject({
    event: "Expedition",
    result: {
      won: true,
      spice: 200,
      water: s.water,
      xp: p.xp,
      hits: s.hit,
      forgeries: s.forgeries,
    },
  });
  expect(historyFor(p, "Account")).toHaveLength(1);
  expect(render(<ActivityLog p={p} />)).toContain("200 spice delivered");
}, 30000);
it("records loss reason without awarding region completion", () => {
  const s = new Run3D();
  s.lose("Water reserves exhausted.");
  const p = finishCampaign(defaults(), s);
  expect(p.cleared).toEqual([]);
  expect(render(<ActivityLog p={p} />)).toContain("Water reserves exhausted.");
});
it("keeps identity and encrypted activity across password rotation and sign-in", async () => {
  const store = fixture();
  const a = await enterProfile("Altair", first, true, store);
  const p = accountEvent(
    { ...a.profile, displayName: "Test Pilot", badge: 2, xp: 234 },
    "Profile updated",
  );
  await a.save(p);
  await expect(a.changePassword!("incorrect", second, p)).rejects.toThrow(
    "Check",
  );
  await a.changePassword!(first, second, accountEvent(p, "Password changed"));
  await expect(openProfile("Altair", first, false, store)).rejects.toThrow(
    "Check",
  );
  const reloaded = await openProfile("Altair", second, false, store);
  await a.save(accountEvent(reloaded.profile, "Logged out"));
  const logged = await enterProfile("Altair", second, false, store);
  expect(logged.profile).toMatchObject({
    badge: 2,
    xp: 234,
    displayName: "Test Pilot",
  });
  expect(logged.profile.activity?.map((x) => x.event)).toEqual([
    "Logged in",
    "Logged out",
    "Password changed",
    "Profile updated",
    "Profile created",
  ]);
  for (const value of store.db.values())
    for (const word of ["Test Pilot", first, second, "Logged in"])
      expect(value).not.toContain(word);
}, 30000);
it("requires password and callsign for deletion, isolates saves and prevents stale resurrection", async () => {
  const store = fixture();
  const a = await openProfile("Altair", first, true, store);
  const stale = await openProfile("Altair", first, false, store);
  await openProfile("Core", second, true, store);
  await expect(a.remove!(first, "Core")).rejects.toThrow("callsign");
  await expect(a.remove!("wrong", "Altair")).rejects.toThrow("Check");
  expect(store.db.size).toBe(2);
  await a.remove!(first, "Altair");
  expect(store.db.size).toBe(1);
  await expect(a.save(a.profile)).rejects.toThrow();
  await expect(stale.save(stale.profile)).rejects.toThrow();
  await expect(openProfile("Altair", first, false, store)).rejects.toThrow();
  expect((await openProfile("Core", second, false, store)).name).toBe("Core");
}, 30000);
it("keeps the original password usable if storage rejects a password change", async () => {
  const store = fixture();
  const a = await openProfile("Stellar", first, true, store);
  const save = store.setItem;
  store.setItem = () => {
    throw Error("quota");
  };
  await expect(a.changePassword!(first, second, a.profile)).rejects.toThrow(
    "quota",
  );
  store.setItem = save;
  await a.save({ ...a.profile, xp: 89 });
  expect((await openProfile("Stellar", first, false, store)).profile.xp).toBe(
    89,
  );
}, 30000);
it("offers Guest the log without account mutation controls", () => {
  const p = defaults(),
    noop = () => {};
  const markup = render(
    <Manager
      player={{ profile: p, name: null, save: async () => {} }}
      p={p}
      back={noop}
      update={noop}
      stored
      switchPlayer={noop}
      deleted={noop}
    />,
  );
  expect(markup).toContain("Activity log");
  expect(markup).not.toContain("Security");
  expect(markup).toContain("Shared guest profile");
});
