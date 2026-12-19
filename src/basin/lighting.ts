import { clamp } from "./sim";

// Fog, skylight, sunlit sand and shadows share one palette per expedition.
type RGB = [number, number, number];
type Grade = { fog: RGB; sky: RGB; sand: RGB; shade: RGB; far: number };
export const grades: Grade[] = [
  {
    fog: [243, 195, 143],
    sky: [37, 53, 63],
    sand: [235, 186, 128],
    shade: [97, 68, 57],
    far: 312,
  },
  {
    fog: [255, 169, 95],
    sky: [72, 40, 35],
    sand: [242, 148, 69],
    shade: [102, 50, 42],
    far: 260,
  },
  {
    fog: [218, 203, 174],
    sky: [42, 59, 57],
    sand: [214, 184, 137],
    shade: [73, 77, 72],
    far: 290,
  },
  {
    fog: [180, 201, 220],
    sky: [19, 37, 62],
    sand: [180, 191, 195],
    shade: [55, 66, 91],
    far: 314,
  },
  {
    fog: [245, 237, 218],
    sky: [55, 88, 105],
    sand: [255, 246, 219],
    shade: [114, 130, 144],
    far: 275,
  },
  {
    fog: [189, 146, 119],
    sky: [28, 26, 42],
    sand: [210, 149, 98],
    shade: [67, 47, 60],
    far: 195,
  },
  {
    fog: [222, 174, 150],
    sky: [48, 40, 61],
    sand: [203, 141, 113],
    shade: [84, 64, 84],
    far: 287,
  },
  {
    fog: [236, 195, 149],
    sky: [28, 59, 62],
    sand: [216, 154, 89],
    shade: [84, 71, 54],
    far: 328,
  },
  {
    fog: [209, 128, 97],
    sky: [52, 30, 44],
    sand: [220, 121, 75],
    shade: [76, 43, 53],
    far: 235,
  },
];
export function ease(n: number) {
  const x = clamp(n, 0, 1);
  return x * x * (3 - 2 * x);
}
export function breach(t: number, eta: number, reduce: boolean) {
  const rise = ease((t - 0.64) / 0.85);
  const close = 1 - clamp(eta / 8, 0, 1);
  return {
    rise,
    wall: ease((t - 0.22) / 0.62) * (1 - 0.52 * rise),
    swell: 1 - 0.76 * rise,
    impact: reduce
      ? 0
      : Math.exp(-(((t - 1.18) / 0.26) ** 2)) * 0.48 + 0.18 * close * close,
    rumble: 0.16 + 0.34 * close + 0.19 * rise,
  };
}
export function treadAlpha(seconds: number) {
  return 0.48 * (1 - ease((seconds - 1) / 5));
}
export function spin(rpm: number, on: boolean, dt: number) {
  return (
    rpm +
    ((on ? 19 : 0) - rpm) * (1 - Math.exp(-Math.max(0, dt) * (on ? 3.6 : 5)))
  );
}
// Real animation-frame intervals, excluding menus and pauses.
export class FrameCounter {
  private start: number | null = null;
  private last = 0;
  private frames = 0;
  private recordedFrames = 0;
  private recordedMs = 0;
  private offered = false;
  fps = 0;
  constructor(public visible = false) {}
  toggle() {
    this.visible = !this.visible;
    this.recordedFrames = this.recordedMs = 0;
  }
  get average() {
    if (!this.visible || !this.recordedMs) return null;
    return Math.round((10000 * this.recordedFrames) / this.recordedMs) / 10;
  }
  // A pause, resize or resolution change ends the current sampling window.
  reset() {
    this.start = null;
    this.frames = 0;
    this.fps = 0;
  }
  sample(ms: number, low = false) {
    if (this.start === null) {
      this.last = this.start = ms;
      return false;
    }
    if (this.visible) {
      this.recordedFrames++;
      this.recordedMs += ms - this.last;
    }
    this.last = ms;
    this.frames++;
    const elapsed = ms - this.start;
    if (elapsed < 5000) return false;
    const rate = (1000 * this.frames) / elapsed;
    this.fps = Math.round(rate * 10) / 10;
    this.start = ms;
    this.frames = 0;
    if (low || this.offered || rate >= 24) return false;
    this.offered = true;
    return true;
  }
}
