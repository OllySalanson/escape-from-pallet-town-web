/**
 * The oldest thing in the game comes back to life, and it was two lines in a
 * box: "KABUTO woke up!" You had dug it out of the sand, carried it home past
 * everybody who wanted it, and gone on a raid while OAK's machine hummed. Then
 * nobody saw it.
 *
 * Now the lab goes dark, and there it is, in stone. Nothing moves. Then one
 * thing does: its eyes open, and they are the only colour there is. It blinks.
 * Cracks run out over it from there with light in them, the stone comes off it
 * a piece at a time, and it is alive.
 *
 * Any press goes straight to that, and the next one back to the lab. With less
 * motion asked for it is stone with its eyes open, and then it is awake: two
 * still pictures. Pure: `ui/FossilMoment.ts` draws it. `FOSSIL_WAKES` false is
 * the two lines.
 */
export const FOSSIL_WAKES: boolean = true;

/** A Pokemon's picture, across and down. */
const PIC = 64;
/** The dark is all the way down, and it stands there. */
const DARK_MS = 220;
/** Its eyes open. */
export const EYES_MS = 850;
const LID_MS = 130;
/** And it blinks. */
const BLINKS_MS = 1_330;
const BLINK_MS = 130;
/** The cracks set out from its eyes, and get to the ends of it. */
export const CRACKS_MS = 1_720;
const CRACKING_MS = 620;
/** The furthest any of it is from its eyes. */
const FURTHEST = 74;
/** The stone comes off, from its eyes outwards. */
export const FALLS_MS = 2_440;
const COMING_OFF_MS = 420;
const FALL_MS = 460;
export const FOSSIL_WAKES_MS = FALLS_MS + COMING_OFF_MS + FALL_MS;
/** Until light comes out of it there is hardly any on it. */
const DIM = 0.62;
/** With less motion: the stone with its eyes open, and then what it is. */
export const STILL_MS = 1_400;

/** A box on its picture: from the left and the top, and how big. */
export interface Eye {
  readonly x: number;
  readonly y: number;
  readonly wide: number;
  readonly high: number;
}

/** Where the eyes are on each picture a fossil has, read off the pictures: an OMANYTE's are as big as it can make them. */
export const FOSSIL_EYES: Readonly<Record<string, readonly Eye[]>> = {
  omanyte: [{ x: 22, y: 35, wide: 5, high: 5 }, { x: 31, y: 35, wide: 5, high: 5 }],
  kabuto: [{ x: 20, y: 30, wide: 5, high: 3 }, { x: 29, y: 30, wide: 5, high: 3 }],
  aerodactyl: [{ x: 22, y: 33, wide: 3, high: 3 }],
};

const held = (share: number): number => Math.max(0, Math.min(1, share));
const scattered = (index: number): number => {
  const roll = Math.sin((index + 1) * 91.7) * 24_634.6;
  return roll - Math.floor(roll);
};

/** Seven by seven, each somewhere in its own square, so no two pieces are the same and none is a sliver. */
const ACROSS = 7;
const MIDDLES = Array.from({ length: ACROSS ** 2 }, (_middle, index) => ({
  x: ((index % ACROSS) + 0.15 + 0.7 * scattered(index)) * (PIC / ACROSS),
  y: (Math.floor(index / ACROSS) + 0.15 + 0.7 * scattered(index + 100)) * (PIC / ACROSS),
}));
export const PIECES = MIDDLES.length;

/** Which piece of the stone a pixel of it is on. */
export function pieceOf(x: number, y: number): number {
  let [nearest, least] = [0, Number.POSITIVE_INFINITY];
  MIDDLES.forEach((middle, index) => {
    const away = (middle.x - x) ** 2 + (middle.y - y) ** 2;
    if (away < least) {
      [nearest, least] = [index, away];
    }
  });
  return nearest;
}

/** Whether a crack goes through it: the last pixel of a piece, on its right and its foot. */
export const isCrack = (x: number, y: number): boolean => pieceOf(x, y) !== pieceOf(x + 1, y) || pieceOf(x, y) !== pieceOf(x, y + 1);

/** How far a pixel is from the nearest of its eyes, up to `FURTHEST`. */
export function fromTheEyes(eyes: readonly Eye[], x: number, y: number): number {
  const away = eyes.map((eye) => Math.hypot(eye.x + eye.wide / 2 - x, eye.y + eye.high / 2 - y));
  return Math.min(FURTHEST, ...away);
}

export interface FossilNow {
  /** How dark the lab is, 0 to 1. */
  readonly dark: number;
  /** How far its eyes are open, 0 to 1. */
  readonly open: number;
  /** How far from its eyes the cracks have got. */
  readonly cracked: number;
  /** How far it has shaken to one side, in its own pixels. */
  readonly shake: number;
  /** How much light there is behind it. */
  readonly lit: number;
  /** How much of the dark is on the stone. None of it is ever on its eyes. */
  readonly dim: number;
}

/** It, `ms` after the machine is opened. */
export function fossilAt(ms: number, still = false): FossilNow {
  if (still) {
    return { dark: 1, open: 1, cracked: 0, shake: 0, lit: 0.3, dim: DIM };
  }
  const blink = ms >= BLINKS_MS && ms < BLINKS_MS + BLINK_MS;
  const cracking = held((ms - CRACKS_MS) / CRACKING_MS);
  const isShaking = cracking > 0 && ms < FALLS_MS + COMING_OFF_MS;
  return {
    dark: held(ms / DARK_MS),
    open: blink ? 0 : held((ms - EYES_MS) / LID_MS),
    // Slowly at first: one, and then all of them.
    cracked: cracking ** 1.7 * FURTHEST,
    shake: isShaking ? (Math.floor(ms / 45) % 2 === 0 ? 1 : -1) * (cracking > 0.6 ? 1 : Math.floor(ms / 180) % 2) : 0,
    lit: held((ms - EYES_MS) / 500) * 0.3 + cracking * 0.7,
    dim: DIM * (1 - cracking),
  };
}

/** How far a piece has fallen, in its picture's pixels, or null for one that is gone. `away` is how far it was from its eyes. */
export function pieceAt(ms: number, index: number, away: number): { readonly x: number; readonly y: number } | null {
  const since = ms - FALLS_MS - (away / FURTHEST) * COMING_OFF_MS;
  if (since <= 0) {
    return { x: 0, y: 0 };
  }
  if (since >= FALL_MS) {
    return null;
  }
  const share = since / FALL_MS;
  const side = MIDDLES[index].x / PIC - 0.5;
  // Off it with a kick, and then down.
  return { x: Math.round((side * 34 + (scattered(index + 7) - 0.5) * 14) * share), y: Math.round(-14 * share + 92 * share * share) };
}
