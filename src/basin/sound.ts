import { Run3D } from "./sim";
export function audio() {
  const C = window.AudioContext;
  if (!C) return null;
  const ctx = new C(),
    bus = ctx.createGain();
  bus.gain.value = 0.33;
  bus.connect(ctx.destination);
  const engine = ctx.createOscillator(),
    sound = ctx.createGain();
  engine.type = "triangle";
  engine.connect(sound);
  sound.connect(bus);
  sound.gain.value = 0;
  engine.start();
  function note(f: number, end: number, d: number, v: number, delay = 0) {
    const t = ctx.currentTime + delay,
      o = ctx.createOscillator(),
      gain = ctx.createGain();
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(end, t + d);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(v, t + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(gain);
    gain.connect(bus);
    o.start();
    o.stop(t + d);
  }
  let pulse = 0;
  return {
    resume() {
      if (ctx.state === "suspended") void ctx.resume();
    },
    silence() {
      pulse = 0;
      sound.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    },
    mute(b: boolean) {
      bus.gain.setTargetAtTime(b ? 0 : 0.33, ctx.currentTime, 0.03);
    },
    cue(kind: string) {
      if (kind === "pulse") {
        note(340, 33, 0.7, 0.85);
        note(81, 32, 0.8, 0.95);
      } else if (kind === "clear") {
        note(293, 587, 0.6, 0.38);
        note(440, 880, 0.8, 0.25);
      } else if (kind === "alarm") {
        note(134, 43, 1.5, 1);
        note(225, 110, 1, 0.45);
      } else note(160, 63, 0.32, 0.7);
    },
    tick(s: Run3D) {
      engine.frequency.setTargetAtTime(
        35 + Math.abs(s.speed) * 2 + (s.mining ? 31 : 0),
        ctx.currentTime,
        0.09,
      );
      sound.gain.setTargetAtTime(
        s.panel === "play" && s.riding ? 0.135 + Math.abs(s.speed) * 0.006 : 0,
        ctx.currentTime,
        0.1,
      );
      if (s.panel === "play" && s.age > pulse) {
        if (s.worm || s.pending) {
          note(99, 43, 0.45, 0.65);
          note(56, 23, 0.81, 0.65, 0.13);
        } else if (!s.riding && Math.abs(s.speed) > 1) note(98, 38, 0.17, 0.37);
        else if (s.time < 35) note(640, 320, 0.08, 0.15);
        pulse =
          s.age +
          (s.worm
            ? Math.min(0.9, 0.23 + s.eta * 0.08)
            : s.pending
              ? 0.7
              : !s.riding
                ? 0.33
                : 1);
      }
    },
    close() {
      void ctx.close();
    },
  };
}
