import type { BlowSize } from './hitStop';

/**
 * What a big blow looks like: the attacker draws back and throws itself at the
 * target, a sharp star bursts where it lands, and the target is thrown back and
 * comes home. `hitStop.ts` says which blows are big and stops the picture; this
 * is what there is to see in the stop, and what it lets go into.
 *
 * The stop alone was timid: the lunge was a scratch's own sixteen pixels, the
 * knock was ten and hidden in the blink, and nothing said where it had landed.
 *
 * Being hit hard is worse than hitting: the star is red and larger, the target
 * goes further, the screen shakes harder, and the field goes red for a moment:
 * one pulse, and never a second inside a second (`redAgain`).
 *
 * It comes in two sizes, so that the size says something: `hardest` is kept for
 * a blow that earned it (`blowSize`).
 *
 * It takes no longer than a small blow to land, and from landing to home again
 * is under a quarter of a second. A press lets go of the stop as it always did,
 * and nothing after it holds anybody up. Reduced motion has none of it.
 *
 * Pure: `BattleScene` moves the two of them and `HitBurst.ts` draws the star.
 * `BIG_HIT_BLOW` false is the stop, the shake and the old small knock.
 */
export const BIG_HIT_BLOW = true;

export interface BlowStrength {
  /** How far the attacker draws back, and then goes, in the fight's own pixels. */
  readonly backPx: number;
  readonly lungePx: number;
  readonly holdMs: number;
  readonly knockPx: number;
  /** The star's, in the pixels the Pokemon are drawn in. */
  readonly starPx: number;
  readonly shake: { readonly ms: number; readonly strength: number };
}

/** Picked by eye, from three strengths beside the old blow at real speed. */
export const BLOWS: Readonly<Record<Exclude<BlowSize, 'small'>, BlowStrength>> = {
  big: { backPx: 9, lungePx: 34, holdMs: 100, knockPx: 16, starPx: 18, shake: { ms: 130, strength: 0.01 } },
  hardest: { backPx: 13, lungePx: 48, holdMs: 105, knockPx: 24, starPx: 24, shake: { ms: 140, strength: 0.014 } },
};

/** How much more of it there is when the player's own Pokemon is the one hit. */
const HURT = { knock: 1.3, star: 1.25, shake: 1.5 } as const;

/** The blow as whoever is hit gets it. */
export function blowOn(target: 'player' | 'enemy', blow: BlowStrength): BlowStrength {
  if (target === 'enemy') {
    return blow;
  }
  return {
    ...blow,
    knockPx: Math.round(blow.knockPx * HURT.knock),
    starPx: Math.round(blow.starPx * HURT.star),
    shake: { ms: blow.shake.ms, strength: blow.shake.strength * HURT.shake },
  };
}

/** From letting go to standing home again. */
export const KNOCK_MS = 140;
/** How long the target is still white as it goes. */
export const KNOCK_WHITE_MS = 45;
/** How much of its knock the target has already had as the picture stops. */
export const SHOVED = 0.35;

/**
 * Where the attacker is `ms` after the move is named, as a share of its lunge:
 * less than nothing while it draws back. All the way out as the blow lands and a
 * frame either side of it, so the stop always finds it there whatever the frames.
 */
export function lungeShare(ms: number, landsMs: number, homeMs: number, blow: BlowStrength): number {
  const back = -blow.backPx / blow.lungePx;
  const drawnMs = landsMs * 0.45;
  const goesMs = landsMs * 0.74;
  const outMs = landsMs - 17;
  if (ms <= 0) {
    return 0;
  }
  if (ms < drawnMs) {
    return back * (1 - (1 - ms / drawnMs) ** 2);
  }
  if (ms < goesMs) {
    return back;
  }
  if (ms < outMs) {
    return back + (1 - back) * ((ms - goesMs) / (outMs - goesMs)) ** 2;
  }
  if (ms <= landsMs + 17) {
    return 1;
  }
  const home = Math.min(1, (ms - landsMs - 17) / (homeMs - 17));
  return (1 - home) ** 2;
}

/** Where the target is through its knock (0 to 1), as a share of how far it goes: out at once, and eased home. */
export function knockShare(through: number): number {
  if (through <= 0) {
    return SHOVED;
  }
  if (through >= 1) {
    return 0;
  }
  const out = 0.25;
  if (through < out) {
    return SHOVED + (1 - SHOVED) * (1 - (1 - through / out) ** 2);
  }
  const home = (through - out) / (1 - out);
  return 1 - home * home * (3 - 2 * home);
}

export type StarInk = 'heart' | 'light' | 'edge' | 'line';

/** Its colours, from the middle out: a hit, and a hit taken. */
export const STAR_INKS: Readonly<Record<'hit' | 'hurt', Readonly<Record<StarInk, string>>>> = {
  hit: { heart: '#ffffff', light: '#f8e868', edge: '#f89830', line: '#803010' },
  hurt: { heart: '#ffffff', light: '#f8b070', edge: '#e83830', line: '#600818' },
};

/** Its points: uneven, because even ones are a snowflake. Each is how far out it reaches, going round. */
const POINTS = [1, 0.62, 0.9, 0.7, 1, 0.58, 0.86, 0.66, 0.96, 0.6] as const;
const NOTCH = 0.4;

/** The star's frames: whole while the picture is stopped, then burst open, then only its points flying off. */
export const STAR_FRAMES = [
  { size: 1, hollow: 0 },
  { size: 1.18, hollow: 0.5 },
  { size: 1.36, hollow: 0.86 },
] as const;
const FRAME_ENDS_MS = [0, 45, 100] as const;

/** Which frame is up, this long after the picture is let go; null once it is gone. */
export function starFrame(sinceMs: number): number | null {
  const frame = FRAME_ENDS_MS.findIndex((end) => sinceMs <= end);
  return frame < 0 ? null : frame;
}

/** How far out the star reaches that way, 0 to 1. */
function reach(angle: number): number {
  const turn = ((angle / (Math.PI * 2)) % 1 + 1) % 1;
  const at = turn * POINTS.length;
  const point = Math.floor(at);
  const between = at - point;
  // From one point down to the notch, and up to the next.
  return between < 0.5
    ? POINTS[point] + (NOTCH - POINTS[point]) * between * 2
    : NOTCH + (POINTS[(point + 1) % POINTS.length] - NOTCH) * (between - 0.5) * 2;
}

/** What is at a pixel of a frame, from the star's middle; null for nothing. */
export function starInkAt(x: number, y: number, frame: number, radius: number): StarInk | null {
  const { size, hollow } = STAR_FRAMES[frame];
  const far = Math.hypot(x, y);
  const inside = (px: number, py: number): number => {
    const out = Math.hypot(px, py);
    return out < hollow * radius ? Number.POSITIVE_INFINITY : out / Math.max(1, reach(Math.atan2(py, px) - 0.3) * size * radius);
  };
  const share = inside(x, y);
  if (share <= 1) {
    return far < radius * 0.26 || share < 0.46 ? 'heart' : share < 0.72 ? 'light' : 'edge';
  }
  // One dark pixel round the whole of it.
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inside(x + dx, y + dy) <= 1) ? 'line' : null;
}

/** How long the red rests before it may come again: a flash that repeats is a flicker, and nobody is shown one. */
const RED_REST_MS = 1_000;

/** Whether the field may go red now, the last time having been at `lastMs`. */
export function redAgain(nowMs: number, lastMs: number | undefined): boolean {
  return lastMs === undefined || nowMs - lastMs >= RED_REST_MS;
}

/** How red the field is, this long after the player's own Pokemon is let go. */
export function hurtRed(sinceMs: number): number {
  return sinceMs < 0 || sinceMs >= KNOCK_MS ? 0 : (Math.round(6 * (1 - sinceMs / KNOCK_MS)) / 16);
}
