/**
 * A thing handed over is seen to go from one to the other. JOY said "Here -
 * LEFTOVERS for CHARMANDER to hold!" and nothing left her hands; a favour was
 * paid with five balls nobody saw.
 *
 * Now what you give goes out of your hands and into theirs, and what you are
 * given comes across to you and is held up over your head, shining, while the
 * line that says what it is is read, as a hero holds up what was in the chest.
 * Then it is put away. What is put on the partner goes to the partner, who hops
 * for it. And in a raid, what a mission sent you for is held up the same way as
 * you find it.
 *
 * It takes no time of its own: it is there beside the words, and goes when they
 * do. With less motion asked for it is simply over whoever has been given it.
 * Pure: `ui/HandedOver.ts` draws it. `HANDED_OVER` false is the words alone.
 */
export const HANDED_OVER: boolean = true;
/** What a race pays is held up as well, a trophy above all: false is LINNET's SILVER SHIELD going into the pack in a line of words. */
export const PRIZES_HELD_UP: boolean = true;

/** Out of one pair of hands and into the other's. */
export const ACROSS_MS = 380;
/** Between one of a few and the next. */
export const NEXT_ONE_MS = 80;
/** Put away, once it has been read about. */
export const PUT_AWAY_MS = 170;
/** No more than this many are drawn, however many there are. */
export const MOST_DRAWN = 5;
/** Over the head of whoever has it, from the middle of their hands: the player's, and a partner's, who is shorter. */
export const HELD_OVER_HEAD = 22;
export const HELD_OVER_PARTNER = 17;
/** How high it is thrown, and how far apart a few are held. */
const THROWN = 13;
const APART = 11;
const BURST_MS = 320;
const TWINKLE_MS = 900;

export interface Place {
  readonly x: number;
  readonly y: number;
}

export interface Glint extends Place {
  readonly size: number;
}

export interface HandedNow {
  /** One each, where its middle is, or null for one still in the giver's hands or already put away. */
  readonly things: readonly ({ readonly x: number; readonly y: number; readonly size: number } | null)[];
  readonly glints: readonly Glint[];
  /** The light behind what is held up: how far it reaches, how strong, and how far round it has turned, in radians. */
  readonly shine: (Place & { readonly reach: number; readonly strength: number; readonly turn: number }) | null;
}

export interface Handing {
  /** The middles of whoever's hands it leaves, and of whoever gets it. */
  readonly from: Place;
  readonly to: Place;
  /** Over their head, where it is held up; null for one that goes straight into their hands and is theirs. */
  readonly held: Place | null;
  readonly count: number;
}

/** What a thing does while it is held up, for one that does more than shine: worked out from `up`, how long since it was caught. */
export interface Doing {
  /** How far it has moved from where it is held. */
  readonly moves?: (up: number) => Place;
  /** How much of the light behind it is left, 1 to 0. */
  readonly lit?: (up: number) => number;
  /** When it comes to rest on whoever has it, and is theirs to wear: from then on it is not drawn here. */
  readonly landsAt?: number;
  /** Whether its own picture is put by, for what `draws` has in its place. */
  readonly hides?: (up: number, left: number) => boolean;
  /**
   * Anything drawn about it, `at` the middle of the thing where it is now, and
   * `behind` for what goes round the back of whoever has it. `left` is 1, and
   * runs down to 0 as it is put away.
   */
  readonly draws: (bit: DrawsBit, at: Place, up: number, left: number, behind: DrawsBit) => void;
}

export type DrawsBit = (x: number, y: number, width: number, height: number, ink: number, alpha: number) => void;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** When the first of them is caught, and the last. */
export const caughtAt = (): number => ACROSS_MS;
const allCaughtAt = (count: number): number => ACROSS_MS + (count - 1) * NEXT_ONE_MS;

/** Everything `ms` after it left their hands; `readAt` is when its line was read, if it has been. Null once it is put away. */
export function handedAt({ from, to, held, count }: Handing, ms: number, readAt: number | null, still = false): HandedNow | null {
  const goesAt = held === null ? null : readAt;
  if (still) {
    return held === null || goesAt !== null ? null : { things: spread(held, count), glints: [], shine: null };
  }
  if (held === null ? ms >= allCaughtAt(count) + PUT_AWAY_MS : goesAt !== null && ms >= goesAt + PUT_AWAY_MS) {
    return null;
  }
  const rests = held === null ? Array.from({ length: count }, () => to) : spread(held, count);
  const things = rests.map((rest, index) => {
    const since = ms - index * NEXT_ONE_MS;
    if (since < 0) {
      return null;
    }
    const share = clamp01(since / ACROSS_MS);
    // Away slowly and in quickly, up over the way between.
    const over = share * share * (3 - 2 * share);
    const at = {
      x: from.x + (rest.x - from.x) * over,
      y: from.y + (rest.y - from.y) * over - THROWN * 4 * share * (1 - share) + rides(since - ACROSS_MS),
    };
    const goes = goesAt === null ? (held === null ? clamp01((since - ACROSS_MS) / PUT_AWAY_MS) : 0) : clamp01((ms - goesAt) / PUT_AWAY_MS);
    return {
      x: Math.round(at.x + (to.x - at.x) * goes * goes),
      y: Math.round(at.y + (to.y - at.y) * goes * goes),
      size: Math.min(0.5 + since / 160, 1) * (1 - 0.75 * goes),
    };
  });
  if (held === null) {
    return { things, glints: [], shine: null };
  }
  const up = ms - ACROSS_MS;
  const strength = goesAt === null ? clamp01(up / 160) : clamp01((goesAt - ACROSS_MS) / 160) * (1 - clamp01((ms - goesAt) / PUT_AWAY_MS));
  return {
    things,
    glints: goesAt === null ? glintsAt(held, count, up) : [],
    // Further out for a moment as it is caught, and then steady.
    shine: strength > 0 ? { ...held, reach: Math.round(wideOf(count) + 5 + (up < 260 ? 5 * Math.sin((Math.PI * up) / 260) : 0)), strength, turn: up / 1600 } : null,
  };
}

/** It weighs something: down a little into the hands as it is caught, and then it rides there, a pixel up and down. */
function rides(since: number): number {
  if (since <= 0) {
    return 0;
  }
  return since < 140 ? 3 * Math.sin((Math.PI * since) / 140) : -(Math.floor((since - 140) / 420) % 2);
}

/** Half the width of all of them held side by side. */
const wideOf = (count: number): number => 11 + ((count - 1) * APART) / 2;

function spread(held: Place, count: number): readonly { readonly x: number; readonly y: number; readonly size: number }[] {
  return Array.from({ length: count }, (_each, index) => ({ x: Math.round(held.x + (index - (count - 1) / 2) * APART), y: held.y, size: 1 }));
}

/** Out all round as it is caught, and then one at a time about it for as long as it is up there. */
function glintsAt(held: Place, count: number, since: number): readonly Glint[] {
  if (since < 0) {
    return [];
  }
  const wide = wideOf(count);
  if (since < BURST_MS) {
    const out = 1 - (1 - since / BURST_MS) ** 2;
    return Array.from({ length: 8 }, (_each, index) => {
      const angle = (index / 8) * Math.PI * 2 + 0.4;
      return { x: Math.round(held.x + Math.cos(angle) * (wide - 3 + 9 * out)), y: Math.round(held.y + Math.sin(angle) * (8 + 9 * out)), size: since < BURST_MS * 0.45 ? 3 : 2 };
    });
  }
  const turn = Math.floor((since - BURST_MS) / TWINKLE_MS);
  const share = ((since - BURST_MS) % TWINKLE_MS) / TWINKLE_MS;
  const [across, down] = ([[0.9, -7], [-0.8, -5], [0.4, -10], [-1, 4]] as const)[turn % 4];
  return share < 0.45 ? [{ x: Math.round(held.x + across * wide), y: held.y + down, size: share < 0.12 || share > 0.33 ? 2 : 3 }] : [];
}
