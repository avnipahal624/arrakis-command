import { breach } from "./lighting";
import { warningRate } from "./telemetry";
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
  // One permanently connected heartbeat voice. Cancelling the gain envelope
  // silences both beats, including the second half of a scheduled pair.
  const heart = ctx.createOscillator(),
    volume = ctx.createGain();
  heart.type = "sine";
  heart.connect(volume);
  volume.connect(bus);
  volume.gain.value = 0;
  heart.start();
  let muted = false,
    lastBeat = -Infinity,
    pulse = 0;
  const tremor = ctx.createOscillator(),
    rumble = ctx.createGain();
  tremor.type = "triangle";
  tremor.connect(rumble);
  rumble.connect(bus);
  rumble.gain.value = 0;
  tremor.start();
  function stopHeart() {
    if (lastBeat === -Infinity) return;
    rumble.gain.setValueAtTime(0, ctx.currentTime);
    volume.gain.cancelScheduledValues(ctx.currentTime);
    volume.gain.setValueAtTime(0, ctx.currentTime);
    heart.frequency.cancelScheduledValues(ctx.currentTime);
    lastBeat = -Infinity;
  }
  function heartbeat(rate: number) {
    if (!rate || muted) {
      stopHeart();
      return;
    }
    const t = ctx.currentTime;
    if (t - lastBeat < 60 / rate) return;
    lastBeat = t;
    for (const [delay, level] of [
      [0, 0.85],
      [0.15, 0.51],
    ]) {
      const now = t + delay;
      heart.frequency.setValueAtTime(98, now);
      heart.frequency.exponentialRampToValueAtTime(40, now + 0.12);
      volume.gain.setValueAtTime(0.001, now);
      volume.gain.exponentialRampToValueAtTime(level, now + 0.014);
      volume.gain.exponentialRampToValueAtTime(0.001, now + 0.133);
      volume.gain.setValueAtTime(0, now + 0.14);
    }
  }
  return {
    resume() {
      if (ctx.state === "suspended") void ctx.resume();
    },
    stopHeart,
    silence() {
      stopHeart();
      pulse = 0;
      sound.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    },
    mute(b: boolean) {
      muted = b;
      if (b) stopHeart();
      bus.gain.setValueAtTime(b ? 0 : 0.33, ctx.currentTime);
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
      const rate = warningRate(s);
      heartbeat(rate);
      if (s.worm && rate && !muted) {
        const { rumble: level } = breach(s.worm.age, s.eta, s.profile.reduce);
        tremor.frequency.setTargetAtTime(
          44 + 7 * Math.sin(s.worm.age * 5) + 4 * Math.sin(s.worm.age * 13),
          ctx.currentTime,
          0.04,
        );
        rumble.gain.setTargetAtTime(level, ctx.currentTime, 0.055);
      }
      if (!rate && s.panel === "play" && s.age > pulse) {
        if (!s.riding && Math.abs(s.speed) > 1) note(98, 38, 0.17, 0.37);
        else if (s.time < 35) note(640, 320, 0.08, 0.15);
        pulse = s.age + (!s.riding ? 0.33 : 1);
      }
    },
    close() {
      void ctx.close();
    },
  };
}
