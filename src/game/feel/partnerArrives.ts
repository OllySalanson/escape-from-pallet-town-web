import type { StarterSpeciesId } from '../stash';
import type { MoveBit } from './moveMotion';

/**
 * Your partner leaps at you. YES is the biggest press a new game has, and what it
 * got was a ball sixteen pixels across and a Pokemon standing where it landed.
 *
 * It has been stood on the rail looking at you (`feel/partnerWaits.ts`). Now the
 * hall goes dark and off it comes, the same picture from the same spot, up into
 * the middle of the screen as big as the screen will take it, in turning rays of
 * its own kind's light. It hangs there while the line that says it is yours is
 * read; read, it drops to its place at the player's heel and the lights come up.
 *
 * Each of the three has its own way of arriving, because they are three
 * characters and not one with three skins. CHARMANDER is the hot-head: it goes up
 * in a flare and comes down with a stamp that throws embers, and hops, keen to be
 * off. SQUIRTLE is the show-off: it goes up spinning on a spout, flips out of it
 * the right way up, looks round to see who saw, and it rains. BULBASAUR is the
 * gentle one: it goes up as a plant does, squat and then tall, with
 * leaves going round it, and sways.
 *
 * It takes no time of its own: the line goes up sooner than it did, and the drop
 * is over the next thing said. With less motion asked for there is none of it.
 * Pure: `ui/PartnerArrival.ts` draws it. `PARTNER_ARRIVES` false is the
 * Pokemon standing at the player's heel.
 */
export const PARTNER_ARRIVES: boolean = true;

/** When its line goes up, from YES: it is there to be looked at first. */
export const LINE_AFTER_MS = 300;
/** By when it has done its trick, and is hanging there to be looked at. */
export const SETTLED_MS = 950;
/** Down to the player's heel. */
export const GOES_DOWN_MS = 280;
/** White for this long at the end, where one picture is swapped for another. */
const LIT_MS = 170;
const DUSK = 0.72;
const RAYS_TURN_A_SECOND = 0.35;

/** Each partner's light: its rays, and the paler heart of them. */
export const ARRIVAL_INKS: Readonly<Record<StarterSpeciesId, { readonly ray: number; readonly heart: number }>> = {
  charmander: { ray: 0xff8a30, heart: 0xffe0a0 },
  squirtle: { ray: 0x4aa0f0, heart: 0xc8ecff },
  bulbasaur: { ray: 0x58c060, heart: 0xe0ffb8 },
};

export interface Speck {
  /** From the middle of it, as shares of how far the rays reach. */
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

/** How it stands: everything here is in its own pixels, or a share of its own size. */
interface Pose {
  /** How far it is from the rail to the middle of the screen, 0 to 1. */
  readonly along: number;
  /** Off that line: to the right of it, and over it. */
  readonly x: number;
  readonly up: number;
  /** How big, as a share of its biggest, and how that is stretched. */
  readonly size: number;
  readonly wide: number;
  readonly tall: number;
  /** Quarter turns round, and whether it is looking the other way. */
  readonly turns: number;
  readonly flip: boolean;
}

export interface ArrivalNow extends Pose {
  /** How dark the hall is, 0 to 1. */
  readonly dusk: number;
  readonly lit: boolean;
  /** How far the rays reach, 0 to 1, and how far round they have turned, in radians. */
  readonly rays: number;
  readonly turn: number;
  readonly specks: readonly Speck[];
  /** Its own kind's pictures, from the middle of it in its own pixels, wherever it has got to. */
  readonly bits: readonly MoveBit[];
}

interface Way {
  /** `grown` is how far it has got, 0 to 1, from the size it stood on the rail to its biggest. */
  readonly pose: (ms: number) => Partial<Omit<Pose, 'size'>> & { readonly along: number; readonly grown: number };
  readonly bits: (ms: number) => readonly MoveBit[];
  /** When it comes down hard enough to shake the hall, if it does. */
  readonly stampsAt?: number;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const between = (ms: number, from: number, long: number): number => clamp01((ms - from) / long);
const easeOut = (share: number): number => 1 - (1 - share) ** 3;
/** Up and down again over `long`, `high` at the top of it. */
const hop = (ms: number, from: number, long: number, high: number): number =>
  ms > from && ms < from + long ? Math.round(high * Math.sin((Math.PI * (ms - from)) / long)) : 0;
/** A few of something, forever, one after another: each `share` through its own life. */
function drifting(ms: number, from: number, count: number, life: number, each: (share: number, index: number) => MoveBit): readonly MoveBit[] {
  return Array.from({ length: count }, (_one, index) => ({ since: ms - from - (index * life) / count, index }))
    .filter(({ since }) => since >= 0)
    .map(({ since, index }) => each((since % life) / life, index));
}

const STAMP_MS = 340;
const LEAP = 15;

const WAYS: Readonly<Record<StarterSpeciesId, Way>> = {
  charmander: {
    stampsAt: STAMP_MS,
    pose: (ms) => {
      const rise = between(ms, 0, 210);
      const down = between(ms, 210, STAMP_MS - 210);
      const flat = ms >= STAMP_MS ? 1 - between(ms, STAMP_MS, 130) : 0;
      return {
        along: easeOut(rise),
        // Over the top of it, and down on both feet.
        up: Math.round(ms < 210 ? LEAP * easeOut(rise) : LEAP * (1 - down * down)) + hop(ms, 480, 170, 8) + hop(ms, 650, 130, 5),
        grown: easeOut(rise),
        wide: 1 + 0.2 * flat,
        tall: 1 - 0.2 * flat,
      };
    },
    bits: (ms) => {
      const bits: MoveBit[] = [];
      // A ring of fire at its feet, up with it and out by the time it has finished.
      const fire = ms < 760 ? Math.min(between(ms, 40, 140), 1 - between(ms, 560, 200)) : 0;
      if (fire > 0) {
        for (const [index, x] of [-27, -15, 16, 28].entries()) {
          bits.push({ art: fire < 0.5 ? 'ember' : 'flame', frame: fire < 0.5 ? 0 : Math.floor(ms / 90 + index) % 2, x, y: 20 - Math.round(fire * 4) - (index % 2) * 3 });
        }
      }
      const thrown = between(ms, STAMP_MS, 460);
      if (thrown > 0 && thrown < 1) {
        for (let index = 0; index < 8; index += 1) {
          const way = (index - 3.5) / 3.5;
          bits.push({ art: 'ember', frame: 0, x: Math.round(way * (14 + 30 * easeOut(thrown))), y: Math.round(18 - Math.sin(Math.PI * thrown) * (16 + (index % 3) * 9) + thrown * 10) });
        }
      }
      return [
        ...bits,
        ...drifting(ms, 800, 4, 1500, (share, index) => ({ art: 'ember', frame: 0, x: [-26, 20, -12, 31][index] + Math.round(Math.sin(share * 7 + index) * 3), y: Math.round(22 - share * 52) })),
      ];
    },
  },
  squirtle: {
    pose: (ms) => {
      const rise = between(ms, 0, 320);
      const flat = ms >= 320 ? 1 - between(ms, 320, 140) : 0;
      return {
        along: easeOut(rise),
        up: hop(ms, 240, 220, 7) + hop(ms, 520, 260, 10),
        grown: easeOut(rise),
        // Out of the spin the right way up, long and then itself.
        wide: 1 - 0.12 * flat,
        tall: 1 + 0.12 * flat,
        turns: ms < 320 ? Math.floor(ms / 40) % 4 : 0,
        // A look round, to see who saw that.
        flip: ms >= 590 && ms < 720,
      };
    },
    bits: (ms) => {
      const bits: MoveBit[] = [];
      const spout = ms < 420 ? 1 - between(ms, 300, 120) : 0;
      if (spout > 0) {
        for (let index = 0; index < 9; index += 1) {
          const share = (ms / 260 + index / 9) % 1;
          bits.push({ art: index % 3 === 0 ? 'bubbleBig' : index % 3 === 1 ? 'drop' : 'bubble', frame: 0, x: Math.round(Math.sin(index * 2.4 + ms / 60) * (5 + 9 * share)), y: Math.round(16 + 30 * (1 - share) * spout) });
        }
      }
      // Shaken off as it lands the right way up: each drop its own time, its own way.
      for (let index = 0; index < 12; index += 1) {
        const flown = (ms - 300 - ((index * 5) % 12) * 16) / 430;
        if (flown > 0 && flown < 1) {
          const side = index % 2 ? 1 : -1;
          const [out, high] = [16 + ((index * 7) % 5) * 5, 20 + ((index * 3) % 4) * 6];
          bits.push({ art: index % 4 === 0 ? 'bubbleSmall' : 'drop', frame: 0, x: side * Math.round(12 + out * flown), y: Math.round(-6 - 4 * high * flown * (1 - flown) + 30 * flown * flown) });
        }
      }
      return [
        ...bits,
        ...drifting(ms, 780, 4, 1900, (share, index) => ({
          art: share > 0.93 ? 'pop' : index % 2 ? 'bubble' : 'bubbleSmall',
          frame: 0,
          x: [-28, 24, -17, 32][index] + Math.round(Math.sin(share * 6 + index) * 3),
          y: Math.round(22 - share * 48),
        })),
      ];
    },
  },
  bulbasaur: {
    pose: (ms) => {
      const rise = between(ms, 0, 340);
      // Squat, then tall, then a little squat again, and then itself.
      const bends = ms < 150 ? 0.34 * (1 - ms / 150) - 0.16 * (ms / 150) : ms < 330 ? -0.16 + 0.24 * ((ms - 150) / 180) : 0.08 * (1 - between(ms, 330, 130));
      return {
        along: easeOut(rise),
        x: ms > 500 && ms < SETTLED_MS ? Math.round(3 * Math.sin(((ms - 500) / (SETTLED_MS - 500)) * Math.PI * 4)) : 0,
        grown: easeOut(rise),
        wide: 1 + bends,
        tall: 1 - bends,
      };
    },
    bits: (ms) => {
      const bits: MoveBit[] = [];
      const ring = between(ms, 60, 700);
      if (ring > 0 && ring < 1) {
        for (let index = 0; index < 8; index += 1) {
          const angle = (index / 8) * Math.PI * 2 + ms / 170;
          const far = 38 * easeOut(clamp01(ring * 1.8)) * (1 + Math.max(0, ring - 0.75));
          bits.push({ art: index % 2 ? 'leafFlat' : 'leaf', frame: 0, x: Math.round(Math.cos(angle) * far), y: Math.round(Math.sin(angle) * far * 0.62 + 2), flipX: Math.cos(angle) < 0, flipY: Math.sin(angle) > 0 });
        }
      }
      return [
        ...bits,
        ...drifting(ms, 760, 4, 2300, (share, index) => ({
          art: Math.floor(share * 8 + index) % 2 ? 'leafFlat' : 'leaf',
          frame: 0,
          x: [-30, 25, -20, 33][index] + Math.round(Math.sin(share * 9 + index) * 5),
          y: Math.round(-32 + share * 60),
          flipX: Math.sin(share * 9 + index) > 0,
        })),
      ];
    },
  },
};

/** When it comes down hard enough to be felt, or null where it lands softly. */
export const stampsAt = (who: StarterSpeciesId): number | null => WAYS[who].stampsAt ?? null;

function comingUp(who: StarterSpeciesId, ms: number, stood: number): ArrivalNow {
  const way = WAYS[who];
  const { grown, ...pose } = way.pose(ms);
  return {
    x: 0,
    up: 0,
    wide: 1,
    tall: 1,
    turns: 0,
    flip: false,
    ...pose,
    size: stood + (1 - stood) * grown,
    dusk: DUSK * clamp01(ms / 140),
    lit: false,
    rays: clamp01((ms - 60) / 260),
    turn: (ms / 1000) * RAYS_TURN_A_SECOND,
    specks: specksAt(ms),
    bits: way.bits(ms),
  };
}

const BURST = 14;
const BURST_MS = 460;

/** What flies off as it leaps. */
function specksAt(ms: number): readonly Speck[] {
  const share = ms / BURST_MS;
  if (share >= 1) {
    return [];
  }
  const out = 1 - (1 - share) ** 2;
  return Array.from({ length: BURST }, (_each, index) => {
    const angle = (index / BURST) * Math.PI * 2 + 0.2;
    const far = (index % 2 ? 0.75 : 1) * (0.2 + 0.8 * out);
    return { x: Math.cos(angle) * far, y: Math.sin(angle) * far, size: share < 0.5 ? 3 : 2 };
  });
}

/**
 * Everything `ms` after YES, for one that `stood` on the rail at that share of
 * its biggest; `sentDownAt` is when its line was read, if it has been. Null once
 * it is at the player's heel.
 */
export function arrivalAt(who: StarterSpeciesId, ms: number, stood: number, sentDownAt: number | null = null): ArrivalNow | null {
  if (sentDownAt === null) {
    return comingUp(who, ms, stood);
  }
  const since = ms - sentDownAt;
  if (since >= GOES_DOWN_MS) {
    return null;
  }
  // From wherever it had got to, for a line read before it was all the way up.
  const was = comingUp(who, sentDownAt, stood);
  const share = clamp01(since / GOES_DOWN_MS);
  const left = 1 - share * share;
  return {
    ...was,
    dusk: was.dusk * (1 - share),
    along: was.along * left,
    x: Math.round(was.x * left),
    up: Math.round(was.up * left),
    size: 0.16 + (was.size - 0.16) * left,
    wide: 1,
    tall: 1,
    turns: 0,
    flip: false,
    lit: since > GOES_DOWN_MS - LIT_MS,
    rays: was.rays * clamp01(1 - share * 2),
    specks: [],
    bits: [],
  };
}

/** How many times its own size its picture is drawn at its biggest, in a space this big: whole, so its pixels are square when it hangs there. */
export function arrivalScale(width: number, height: number): number {
  return Math.max(1, Math.min(4, Math.floor(Math.min(width / 80, height / 72))));
}
