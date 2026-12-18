import { defaults, type Profile } from "./progress";
import { Run3D } from "./sim";

export function directDemo(search: string, demoFile: boolean) {
  return demoFile || new URLSearchParams(search).get("demo") === "1";
}

// The menu, direct link, standalone demo and Restart share the same loadout.
export function expedition(profile: Profile, demo = false, guided = false) {
  const { mute, voice, reduce, low } = profile;
  const config = demo ? { ...defaults(), mute, voice, reduce, low } : profile;
  return {
    s: new Run3D(config, Math.random, demo ? "gate" : "approach"),
    demo,
    guided: !demo && guided,
  };
}
