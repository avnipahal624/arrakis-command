import { it, expect } from "vitest";
import { renderToStaticMarkup as render } from "react-dom/server";
import { openProfile } from "../src/basin/profiles";
import { saveKey } from "../src/basin/progress";
import { Access, ExitProfile } from "../src/basin/Access";

const password = "local-test-only";
function local() {
  const values = new Map<string, string>([
    [saveKey, "original guest campaign"],
  ]);
  return {
    values,
    getItem(key: string) {
      return values.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      values.set(key, value);
    },
  };
}
it("keeps guest and named campaign saves separate across re-login and serializes writes", async () => {
  const db = local();
  const a = await openProfile("Orion", password, true, db);
  const b = await openProfile("Dawn", password, true, db);
  await Promise.all([
    a.save({ ...a.profile, xp: 8 }),
    a.save({ ...a.profile, xp: 95, mute: true }),
  ]);
  const again = await openProfile(" ORION ", password, false, db);
  expect(again.name).toBe("Orion");
  expect(again.profile).toMatchObject({ xp: 95, mute: true });
  expect((await openProfile("Dawn", password, false, db)).profile).toEqual(
    b.profile,
  );
  expect(db.getItem(saveKey)).toBe("original guest campaign");
  for (const row of db.values.values()) {
    expect(row).not.toContain(password);
    expect(row).not.toContain('"xp"');
  }
}, 30000);
it("rejects incorrect credentials and duplicate callsigns without overwriting progress", async () => {
  const db = local();
  await openProfile("Orion", password, true, db);
  const before = Array.from(db.values);
  await expect(openProfile("orion", password, true, db)).rejects.toThrow(
    "already exists",
  );
  await expect(
    openProfile("Orion", "wrong-password", false, db),
  ).rejects.toThrow("Check");
  await expect(openProfile("Nebula", password, false, db)).rejects.toThrow(
    "Check",
  );
  expect(Array.from(db.values)).toEqual(before);
}, 30000);
it("protects newer saves from stale sessions and fails closed on corrupt data", async () => {
  const db = local();
  const a = await openProfile("Orion", password, true, db);
  const old = await openProfile("orion", password, false, db);
  await a.save({ ...a.profile, xp: 900 });
  await expect(old.save(old.profile)).rejects.toThrow("another tab");
  db.setItem("pulse.profile.v1.orion", "invalid");
  await expect(openProfile("Orion", password, false, db)).rejects.toThrow(
    "Check",
  );
}, 30000);
it("validates player input and reports unavailable storage", async () => {
  const db = local();
  for (const name of ["Guest", "a", "dawn!", "two words"])
    await expect(openProfile(name, password, true, db)).rejects.toThrow(
      "reserved",
    );
  await expect(openProfile("Dawn", "123", true, db)).rejects.toThrow(
    "password",
  );
  await expect(
    openProfile("Dawn", password, true, {
      ...db,
      setItem() {
        throw Error("storage blocked");
      },
    }),
  ).rejects.toThrow("storage blocked");
}, 30000);
it("offers a masked login, guest and demo, and discloses unsaved changes before logout", () => {
  const noop = () => {};
  const page = render(<Access enter={noop} signedOut />);
  for (const label of [
    "Logged out",
    "Continue as Guest",
    "Create profile",
    "Demo mode",
    'type="password"',
  ])
    expect(page).toContain(label);
  const out = render(
    <ExitProfile name="Orion" stored={false} cancel={noop} leave={noop} />,
  );
  expect(out).toContain("discard");
  expect(out).toContain("Cancel");
});
