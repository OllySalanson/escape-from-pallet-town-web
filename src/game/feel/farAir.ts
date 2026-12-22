import { createSeededRng } from '../run/rng';
import type { FarPlace } from '../world/farPlaces';

/**
 * Each far place has air of its own. An island of ice and a volcano were a
 * boat's ride and a whole raid away, and both of them began as Millbrook does:
 * green grass and a strip of sand.
 *
 * Now it is snowing on Frostreef. Ash comes down on Ember Isle and sparks go up
 * through it; petals blow over the Lost Garden; mist lies on the Moor Chapel's
 * track with small blue lights in it; and over Stormcrown, where it already
 * rains, the sky goes white and rumbles. It comes on as you come near, so the
 * first flake is met on the boat.
 *
 * It hangs in the world, not on the glass: walk, and you walk through it. It
 * costs no time, hides nothing and changes no fight. With less motion asked for
 * it hangs still, as the rain does.
 *
 * Pure, and with no memory: where everything is follows from the time alone, so
 * nothing is kept from frame to frame. `ui/FarAir.ts` draws it. `FAR_AIR` false
 * is a far place with the vale's own air.
 */
export const FAR_AIR: boolean = true;

/** How long a place's air takes to come on, and to clear. */
export const AIR_COMES_MS = 1_600;
export const AIR_CLEARS_MS = 900;

/** The part of the world on screen. */
export interface AirView {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** One run of pixels of it, in the world. */
export type DrawsFleck = (x: number, y: number, width: number, height: number, ink: number, alpha: number) => void;

interface Kind {
  /** One to about this many pixels of the view. */
  readonly pixelsEach: number;
  /** How wide the widest of them is, which is how far off the view's edge it goes round. */
  readonly long: number;
  /** Pixels a second, and by how much more the quickest of them goes. */
  readonly drift: { readonly x: number; readonly y: number; readonly spread: number };
  /** How far it swings from side to side, and how long a swing takes. */
  readonly sway: { readonly by: number; readonly ms: number };
  /** Drawn at a place, `turn` 0 to 1 round its own swing and `which` 0 to 1 for this one alone. */
  readonly draws: (at: DrawsFleck, x: number, y: number, turn: number, which: number) => void;
}

interface Air {
  /** What the light is like, laid over the whole view. */
  readonly wash: { readonly ink: number; readonly alpha: number };
  readonly kinds: readonly Kind[];
}

const PETALS = [0xf8b8d0, 0xfff0f4, 0xf890b0] as const;

export const AIRS: Readonly<Record<FarPlace, Air>> = {
  frostreef: {
    wash: { ink: 0xd4e8ff, alpha: 0.24 },
    kinds: [
      // Far off, small and slow; and near, a flake with arms.
      { pixelsEach: 1_400, long: 1, drift: { x: -7, y: 18, spread: 0.5 }, sway: { by: 5, ms: 3_400 }, draws: (at, x, y) => at(x, y, 1, 1, 0xffffff, 0.9) },
      { pixelsEach: 2_300, long: 2, drift: { x: -10, y: 28, spread: 0.4 }, sway: { by: 7, ms: 2_900 }, draws: (at, x, y) => at(x, y, 2, 2, 0xffffff, 0.95) },
      {
        pixelsEach: 6_500,
        long: 3,
        drift: { x: -14, y: 40, spread: 0.3 },
        sway: { by: 9, ms: 2_500 },
        draws: (at, x, y) => {
          at(x, y + 1, 3, 1, 0xffffff, 1);
          at(x + 1, y, 1, 3, 0xffffff, 1);
        },
      },
    ],
  },
  'ember-isle': {
    wash: { ink: 0x50200c, alpha: 0.2 },
    kinds: [
      { pixelsEach: 1_700, long: 2, drift: { x: 9, y: 15, spread: 0.6 }, sway: { by: 6, ms: 4_200 }, draws: (at, x, y, _turn, which) => at(x, y, which < 0.5 ? 2 : 1, 1, which < 0.3 ? 0xc8c0b8 : 0x6c645e, 0.85) },
      {
        // A spark, going up, and brighter and duller as it goes.
        pixelsEach: 3_200,
        long: 4,
        drift: { x: 6, y: -34, spread: 0.7 },
        sway: { by: 5, ms: 1_300 },
        draws: (at, x, y, turn, which) => {
          const lit = Math.sin(turn * Math.PI * 2) > -0.4;
          at(x, y, which < 0.35 ? 2 : 1, which < 0.35 ? 2 : 1, lit ? 0xffc850 : 0xe85820, lit ? 1 : 0.8);
          if (lit) {
            at(x - 1, y - 1, which < 0.35 ? 4 : 3, which < 0.35 ? 4 : 3, 0xf87828, 0.28);
          }
        },
      },
    ],
  },
  'lost-garden': {
    wash: { ink: 0xffe6a0, alpha: 0.12 },
    kinds: [
      {
        // A petal, turning over as it falls: flat, then edge on.
        pixelsEach: 2_900,
        long: 4,
        drift: { x: -24, y: 15, spread: 0.5 },
        sway: { by: 9, ms: 2_400 },
        draws: (at, x, y, turn, which) => {
          const ink = PETALS[Math.floor(which * PETALS.length) % PETALS.length];
          const side = Math.floor(turn * 4) % 4;
          at(x, y, side === 1 ? 1 : 3, side === 3 ? 1 : 2, ink, 1);
          if (side === 0 || side === 2) {
            at(x + (side === 0 ? 1 : 0), y - 1, 2, 1, ink, 1);
          }
        },
      },
      // Pollen in the light, there and not there.
      { pixelsEach: 3_400, long: 1, drift: { x: -4, y: -3, spread: 0.8 }, sway: { by: 4, ms: 5_200 }, draws: (at, x, y, turn) => at(x, y, 1, 1, 0xfff6b0, 0.25 + 0.65 * Math.abs(Math.sin(turn * Math.PI))) },
    ],
  },
  'moor-chapel': {
    wash: { ink: 0x283058, alpha: 0.2 },
    kinds: [
      {
        // A bank of mist: long and low, thinner at its edges.
        pixelsEach: 9_500,
        long: 130,
        drift: { x: 7, y: 0, spread: 0.7 },
        sway: { by: 3, ms: 6_500 },
        draws: (at, x, y, _turn, which) => {
          const long = 60 + Math.round(which * 70);
          at(x, y, long, 2, 0xe0e8f8, 0.16);
          at(x + 9, y + 2, long - 14, 3, 0xe0e8f8, 0.23);
          at(x + 20, y + 5, long - 44, 2, 0xe0e8f8, 0.15);
        },
      },
      {
        // A small blue light with nobody carrying it.
        pixelsEach: 26_000,
        long: 11,
        drift: { x: -5, y: -4, spread: 0.6 },
        sway: { by: 10, ms: 3_800 },
        draws: (at, x, y, turn) => {
          const tall = Math.floor(turn * 12) % 2;
          at(x - 4, y - 3, 11, 11, 0x5898f8, 0.12);
          at(x - 2, y - 1, 7, 7, 0x70b0f8, 0.22);
          at(x, y, 3, 4, 0x90d0ff, 1);
          at(x + 1, y - 1 - tall, 1, 1 + tall, 0x90d0ff, 1);
          at(x + 1, y + 1, 1, 2, 0xffffff, 1);
        },
      },
    ],
  },
  // Its rain is the weather's own (`ui/rainOverlay.ts`); what it had none of is the storm.
  stormcrown: { wash: { ink: 0x182038, alpha: 0.14 }, kinds: [] },
};

/** How far past the view's edges everything goes before it comes round again. */
const EDGE = 12;

interface Fleck {
  readonly across: number;
  readonly down: number;
  readonly pace: number;
  readonly turn: number;
  readonly which: number;
}

/** The same ones every time: enough for the biggest window there is, and never made twice. */
const FLECKS: readonly Fleck[] = (() => {
  const rng = createSeededRng(22);
  return Array.from({ length: 1_600 }, () => ({ across: rng.next(), down: rng.next(), pace: rng.next(), turn: rng.next(), which: rng.next() }));
})();

const wrapped = (at: number, round: number): number => ((at % round) + round) % round;

/**
 * Everything in a place's air over `view`, `ms` in: `amount` 0 to 1 is how much
 * of it has come on, and `gust` how far, in pixels, a gust has carried it along.
 */
export function drawAir(place: FarPlace, ms: number, view: AirView, amount: number, gust: number, at: DrawsFleck): void {
  const { wash, kinds } = AIRS[place];
  if (amount <= 0) {
    return;
  }
  at(view.x, view.y, view.width, view.height, wash.ink, wash.alpha * amount);
  const high = view.height + EDGE * 2;
  let first = 0;
  for (const { pixelsEach, long, drift, sway, draws } of kinds) {
    const wide = view.width + long + EDGE * 2;
    // Counted over all they go round in, or the most of them are never on screen.
    const all = Math.min(FLECKS.length - first, Math.round((wide * high) / pixelsEach));
    const many = Math.round(all * Math.min(1, amount));
    for (let index = 0; index < many; index += 1) {
      const { across, down, pace, turn, which } = FLECKS[first + index];
      const speed = (1 + drift.spread * pace) * (ms / 1_000);
      const round = wrapped(ms / sway.ms + turn, 1);
      const x = across * wide + drift.x * speed + gust * (1 + pace) + sway.by * Math.sin(round * Math.PI * 2);
      const y = down * high + drift.y * speed;
      // Left where it is in the world as the view goes by, and round again from the far side.
      draws(at, Math.round(view.x - long - EDGE + wrapped(x - view.x, wide)), Math.round(view.y - EDGE + wrapped(y - view.y, high)), round, which);
    }
    first += all;
  }
}

/** One sheet of lightning, behind the cloud: up at once, down slowly, and only ever the one. */
const FLASH_MS = 420;
const FLASH_ALPHA = 0.34;
/** One in every so long, and how far behind the light the thunder is. */
const FLASH_EVERY_MS = 17_000;
/** The first, soon after coming under it. */
export const THUNDER_FLASH_AT_MS = 1_400;
export const THUNDER_AFTER_MS = 700;

/** Where in its own seventeen seconds each comes, so no two waits are the same. */
const FLASHES = [THUNDER_FLASH_AT_MS, 9_000, 4_200, 13_000, 6_400] as const;

/** How white the sky over Stormcrown is, `ms` after coming under it, and which flash that is, so its thunder is heard once. */
export function lightning(ms: number): { readonly alpha: number; readonly flash: number } {
  const flash = Math.floor(ms / FLASH_EVERY_MS);
  const starts = FLASHES[flash % FLASHES.length];
  const into = ms - flash * FLASH_EVERY_MS - starts;
  if (into < 0 || into >= FLASH_MS) {
    return { alpha: 0, flash: into < 0 ? flash - 1 : flash };
  }
  return { alpha: FLASH_ALPHA * (into < 60 ? into / 60 : (1 - (into - 60) / (FLASH_MS - 60)) ** 2), flash };
}
