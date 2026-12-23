/**
 * The tape across a race's finish line, and whoever gets there first wearing
 * it: it comes off both posts round their chest, the ends whip past them, and it
 * trails off them for their next few steps and falls (`ui/FinishTape.ts` draws
 * it, `world/races.ts` is the race).
 *
 * It tells the race as well as ending it: still up as the line comes into view,
 * the player is winning; lying on the ground, the racer has been through.
 *
 * A run of points held a tape's length apart and pushed about in the open: `x`
 * and `y` on the ground in the map's own pixels, `h` how far above it. Stepped
 * in slices of its own, so a frame of 100ms leaves it where ten of 10ms do.
 * `FINISH_TAPE` false is the painted line alone, as it was.
 */
export const FINISH_TAPE = true;

export interface TapePoint {
  readonly x: number;
  readonly y: number;
  readonly h: number;
}

/** Somebody running: where their feet are on the ground, in the map's pixels. */
export interface Runner {
  readonly x: number;
  readonly y: number;
}

/** How high the tape is tied: a runner's chest. */
export const TIED_AT = 9;
/** Past this long after it falls off whoever broke it, it is lying still, whatever. */
export const TAPE_SETTLES_MS = 2200;
/** How far on from the line it stays on them. */
export const WORN_FOR_PX = 40;

const SLICE_MS = 1000 / 120;
const APART = 3;
/** How far from the middle of a runner their chest is. */
const CHEST = 6;
/** The middle of a runner this far past the posts has taken it off them. */
const GIVES = 4;
/** The little more of it there is, once it is off them. */
const SLACK = 1.12;
const FALLS = 260;
/** How quickly the air takes the speed off it: a ribbon, not a rope. */
const AIR_MS = 65;
const FLUTTER = 420;

interface Bead {
  x: number;
  y: number;
  h: number;
  vx: number;
  vy: number;
  vh: number;
}

export class TapeAcross {
  private readonly beads: Bead[] = [];
  /** How long each stretch of it is, from one point to the next. */
  private readonly apart: number[];
  private readonly post: { readonly x: number; readonly top: number; readonly bottom: number };
  private last: readonly Runner[] | undefined;
  private spareMs = 0;
  private ms = 0;
  private off = false;
  /** Which side of the posts whoever is at it came from. */
  private from = 0;
  /** Whose chest it is across, which point of it is held there, and on which side of them. */
  private worn: { readonly runner: number; readonly bead: number; readonly side: number; readonly at: Runner } | undefined;
  /** How long it has been off its posts and off everybody. */
  private looseMs = 0;

  /** Tied across `x`, from the post at `top` down the screen to the one at `bottom`. */
  constructor(x: number, top: number, bottom: number) {
    const count = Math.round((bottom - top) / APART) + 1;
    for (let i = 0; i < count; i += 1) {
      this.beads.push({ x, y: top + ((bottom - top) * i) / (count - 1), h: TIED_AT, vx: 0, vy: 0, vh: 0 });
    }
    // A shade longer than the way across, so it hangs and is never a ruled line.
    this.apart = this.beads.slice(1).map(() => ((bottom - top) / (count - 1)) * 1.02);
    this.post = { x, top, bottom };
  }

  public get points(): readonly TapePoint[] {
    return this.beads;
  }

  public get broken(): boolean {
    return this.off;
  }

  /** Which of the runners has it on, or undefined. */
  public get wornBy(): number | undefined {
    return this.worn?.runner;
  }

  /** On the ground and done moving: nothing of it changes again. */
  public get lying(): boolean {
    return this.looseMs >= TAPE_SETTLES_MS;
  }

  /** Everybody running at it, where they have got to `deltaMs` on. True on the step that breaks it. */
  public step(deltaMs: number, runners: readonly Runner[]): boolean {
    if (this.lying || deltaMs <= 0) {
      return false;
    }
    const was = this.last?.length === runners.length ? this.last : runners;
    this.last = runners.map(({ x, y }) => ({ x, y }));
    const whole = !this.off;
    const total = this.spareMs + deltaMs;
    const slices = Math.floor(total / SLICE_MS);
    for (let slice = 1; slice <= slices; slice += 1) {
      const at = Math.min(1, Math.max(0, (slice * SLICE_MS - this.spareMs) / deltaMs));
      this.slice(runners.map((now, i) => ({ x: was[i].x + (now.x - was[i].x) * at, y: was[i].y + (now.y - was[i].y) * at })));
    }
    this.spareMs = total - slices * SLICE_MS;
    return this.off && whole;
  }

  /** Whoever is over the line has it, whichever way they came at it. */
  public takenBy(runner: number): boolean {
    if (this.off || !this.last?.[runner]) {
      return false;
    }
    this.goesWith(runner, this.last);
    return true;
  }

  /** As it lies after somebody has been through it from `from` to `to`, a step ago or an hour. */
  public runThrough(from: Runner, to: Runner): void {
    this.last = [from];
    this.step(150, [to]);
    this.fallsAtOnce([to]);
  }

  /** Off everybody and on the ground, with nothing seen of the way down. */
  public fallsAtOnce(runners: readonly Runner[]): void {
    this.off = true;
    this.worn = undefined;
    while (!this.lying) {
      this.step(100, runners);
    }
  }

  private slice(runners: readonly Runner[]): void {
    const s = SLICE_MS / 1000;
    this.ms += SLICE_MS;
    if (this.off && !this.worn) {
      this.looseMs += SLICE_MS;
    }
    const slowed = Math.exp(-SLICE_MS / AIR_MS);
    const before = this.beads.map(({ x, y, h }) => ({ x, y, h }));
    this.beads.forEach((bead, i) => {
      const lands = bead.h <= 0 && this.off;
      const slow = lands ? 0.7 : slowed;
      // A breath of wind while it is tied, and a flutter all the way down.
      const waves = lands ? 0 : Math.sin(this.ms / (this.off ? 46 : 260) + i * 0.8) * (this.off ? FLUTTER : 26);
      bead.vx = (bead.vx + waves * s) * slow;
      bead.vy *= slow;
      bead.vh = (bead.vh - FALLS * s) * slow;
      bead.x += bead.vx * s;
      bead.y += bead.vy * s;
      bead.h += bead.vh * s;
    });
    this.runOut(runners);
    for (let pass = 0; pass < 10; pass += 1) {
      this.holdTogether();
      for (const runner of runners) {
        this.pushAside(runner);
      }
      this.hold(runners);
    }
    this.beads.forEach((bead, i) => {
      bead.h = Math.max(0, bead.h);
      bead.vx = (bead.x - before[i].x) / s;
      bead.vy = (bead.y - before[i].y) / s;
      bead.vh = (bead.h - before[i].h) / s;
    });
    this.comesOff(runners);
  }

  /** More of it off the posts as somebody runs into it, so that it bends round them and is not pulled short. */
  private runOut(runners: readonly Runner[]): void {
    if (this.off) {
      return;
    }
    const { x: postX, top, bottom } = this.post;
    const into = this.intoIt(runners);
    if (!into) {
      this.from = 0;
      return;
    }
    this.from ||= Math.sign(into.x - postX) || 1;
    const front = into.x - this.from * CHEST;
    if ((postX - front) * this.from <= 0) {
      return;
    }
    const middle = this.nearest(({ y }) => Math.abs(y - into.y));
    const over = Math.hypot(front - postX, into.y - top) / Math.max(1, middle);
    const under = Math.hypot(front - postX, bottom - into.y) / Math.max(1, this.beads.length - 1 - middle);
    this.apart.forEach((apart, i) => {
      this.apart[i] = Math.max(apart, i < middle ? over : under);
    });
  }

  private nearest(far: (bead: Bead) => number): number {
    const each = this.beads.map(far);
    return each.indexOf(Math.min(...each));
  }

  private intoIt(runners: readonly Runner[]): Runner | undefined {
    const { x: postX, top, bottom } = this.post;
    return runners.find(({ x, y }) => Math.abs(x - postX) <= CHEST * 2 && y > top && y < bottom + CHEST);
  }

  /** Off the posts once somebody is through them, and off that somebody a few steps on. */
  private comesOff(runners: readonly Runner[]): void {
    if (!this.off) {
      const into = this.intoIt(runners);
      if (into && this.from !== 0 && (this.post.x - into.x) * this.from >= GIVES) {
        this.goesWith(runners.indexOf(into), runners);
      }
      return;
    }
    const wearer = this.worn && runners[this.worn.runner];
    if (this.worn && (!wearer || Math.hypot(wearer.x - this.worn.at.x, wearer.y - this.worn.at.y) > WORN_FOR_PX)) {
      this.worn = undefined;
    }
  }

  private goesWith(runner: number, runners: readonly Runner[]): void {
    const at = runners[runner];
    const bead = this.nearest(({ y }) => Math.abs(y - at.y));
    this.off = true;
    this.apart.forEach((apart, i) => (this.apart[i] = apart * SLACK));
    this.worn = { runner, bead, side: -(this.from || 1), at: { x: at.x, y: at.y } };
  }

  /** Each point a tape's length from the next: never further, and as near as it likes. */
  private holdTogether(): void {
    for (let i = 1; i < this.beads.length; i += 1) {
      const a = this.beads[i - 1];
      const b = this.beads[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dh = b.h - a.h;
      const far = Math.hypot(dx, dy, dh);
      const apart = this.apart[i - 1];
      if (far <= apart) {
        continue;
      }
      const pull = (far - apart) / far / 2;
      a.x += dx * pull;
      a.y += dy * pull;
      a.h += dh * pull;
      b.x -= dx * pull;
      b.y -= dy * pull;
      b.h -= dh * pull;
    }
  }

  /** Round the front of whoever is running at it, and never through them. */
  private pushAside({ x, y }: Runner): void {
    for (const bead of this.beads) {
      const dx = bead.x - x;
      const dy = bead.y - y;
      const far = Math.hypot(dx, dy);
      if (bead.h <= 1 || far >= CHEST) {
        continue;
      }
      const out = far < 0.01 ? 0 : CHEST / far;
      bead.x = x + dx * out;
      bead.y = y + dy * out;
    }
  }

  /** By its two ends while it is up, and by the middle of it while somebody has it on. */
  private hold(runners: readonly Runner[]): void {
    if (this.worn) {
      const { x, y } = runners[this.worn.runner];
      Object.assign(this.beads[this.worn.bead], { x: x + this.worn.side * CHEST, y, h: TIED_AT });
    } else if (!this.off) {
      const { x, top, bottom } = this.post;
      Object.assign(this.beads[0], { x, y: top, h: TIED_AT });
      Object.assign(this.beads[this.beads.length - 1], { x, y: bottom, h: TIED_AT });
    }
  }
}

/** One pixel of the tape as it is seen: lying on the ground, or behind or in front of whoever is nearest. */
export interface TapePixel {
  readonly x: number;
  readonly y: number;
  readonly on: 'ground' | 'behind' | 'front';
}

/** Every whole pixel the tape crosses, each once, for feet standing at `feetY`. */
export function tapePixels(points: readonly TapePoint[], feetY: number): TapePixel[] {
  const seen = new Set<number>();
  const pixels: TapePixel[] = [];
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - b.h - a.y + a.h)) * 1.5));
    for (let step = 0; step <= steps; step += 1) {
      const t = step / steps;
      const h = a.h + (b.h - a.h) * t;
      const ground = a.y + (b.y - a.y) * t;
      const x = Math.floor(a.x + (b.x - a.x) * t);
      const y = Math.floor(ground - h);
      const key = y * 65536 + x;
      if (!seen.has(key)) {
        seen.add(key);
        pixels.push({ x, y, on: h < 0.5 ? 'ground' : ground < feetY - 1 ? 'behind' : 'front' });
      }
    }
  }
  return pixels;
}
