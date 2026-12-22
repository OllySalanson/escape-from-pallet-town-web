import { ink, into, unit } from '../homeward/homewardInks';
import type { Screen } from './landPaint';

/**
 * Frost growing in over the picture from its edges, as it does on a window:
 * LORELEI's, over the look they get of you (`loreleiIce.ts`) and, by itself, over the
 * raid before you have seen them (`ui/HunterFrost.ts`).
 *
 * It is grown once for a screen, as a list of the pixels it covers in the order it
 * covers them, so painting it is a walk down as much of the list as there is yet
 * and never a look at the whole screen. Phaser-free.
 */
export interface Frost {
  readonly screen: Screen;
  /** Which pixels, the first to freeze first; how far into it each is, 0 to `FROST_WHOLE`; and how thick it is there. */
  readonly at: Uint32Array;
  readonly when: Uint8Array;
  readonly thick: Uint8Array;
  /** Which way from the middle the fern each is a part of grew in from, in `FROST_WAYS`ths of a turn, 0 to the right and going down. */
  readonly way: Uint8Array;
}

export const FROST_WHOLE = 240;
export const FROST_WAYS = 32;
/** How much of a screen's shorter side the longest of it reaches in over: what is in the middle is never covered. */
const REACH = 0.3;
/** How far apart it takes hold round the edge, in pixels, and how far apart its twigs are. */
const APART = 19;
const TWIGS = 5;
/** How deep the ice along the very edge is at the most. */
const RIM = 5;
/** A twig is this far off its stem, and a twig's own off that: six to a turn, as ice is. */
const SIXTH = Math.PI / 3;

const FRESH = ink(255, 255, 255);
const PALE = ink(208, 240, 255);
/** How much of the picture each thickness of it covers, in sixteenths. */
const COVERS = [0, 6, 10, 14];

/** The same frost every time, for a screen. */
function rolls(from: number): () => number {
  let held = from;
  return () => {
    held = (Math.imul(held, 48271) >>> 0) % 0x7fffffff;
    return held / 0x7fffffff;
  };
}

let grownFor: Frost | null = null;
/** A screen's frost, grown the first time it is asked for: as a raid opens, so nobody waits for it when it comes. */
export function frostFor(screen: Screen): Frost {
  if (grownFor?.screen.width !== screen.width || grownFor.screen.height !== screen.height) {
    grownFor = growFrost({ width: screen.width, height: screen.height });
  }
  return grownFor;
}

function growFrost(screen: Screen): Frost {
  const { width, height } = screen;
  const roll = rolls(20_221);
  const reach = Math.min(width, height) * REACH;
  const when = new Uint8Array(width * height);
  const thick = new Uint8Array(width * height);
  const ways = new Uint8Array(width * height);
  let way = 0;
  const set = (x: number, y: number, grown: number, much: number): void => {
    const [px, py] = [Math.round(x), Math.round(y)];
    if (px < 0 || py < 0 || px >= width || py >= height) {
      return;
    }
    const at = py * width + px;
    if (much > thick[at]) {
      thick[at] = much;
      when[at] = Math.min(FROST_WHOLE - 1, Math.round((grown / (reach * 1.3)) * FROST_WHOLE));
      ways[at] = way;
    }
  };
  /** A spine of it, growing, with whatever grows off it as it goes. */
  const grow = (x: number, y: number, turn: number, long: number, grown: number, much: number, off?: (x: number, y: number, along: number) => void): void => {
    for (let along = 0; along <= long; along += 1) {
      const [px, py] = [x + Math.cos(turn) * along, y + Math.sin(turn) * along];
      set(px, py, grown + along, much);
      off?.(px, py, along);
    }
  };
  // A feather of it: twigs both sides, longest near the foot, each with twigs of its own.
  const fern = (x: number, y: number, turn: number, long: number, grown: number): void =>
    grow(x, y, turn, long, grown, 3, (px, py, along) => {
      if (along < 3 || (along - 3) % TWIGS !== 0) {
        return;
      }
      const twig = (long - along) * 0.42;
      for (const side of [-SIXTH, SIXTH]) {
        grow(px, py, turn + side, twig, grown + along, 2, (qx, qy, out) => {
          if (out > 2 && out % 4 === 0) {
            grow(qx, qy, turn, (twig - out) * 0.45, grown + along + out, 1);
          }
        });
      }
    });
  const wayTo = (x: number, y: number): number => {
    way = Math.round((Math.atan2(y - height / 2, x - width / 2) / (Math.PI * 2)) * FROST_WAYS + FROST_WAYS) % FROST_WAYS;
    return Math.atan2(height / 2 - y, width / 2 - x);
  };
  // Thickest in the corners, as it is on a window: a great one leaning in out of each, and one either side of it.
  for (const [x, y] of [[0, 0], [width - 1, 0], [width - 1, height - 1], [0, height - 1]]) {
    wayTo(x, y);
    const inward = Math.atan2(y === 0 ? 1 : -1, x === 0 ? 1 : -1);
    fern(x, y, inward, reach * 1.1, 0);
    fern(x, y, inward + 0.62, reach * 0.8, reach * 0.12);
    fern(x, y, inward - 0.62, reach * 0.8, reach * 0.12);
  }
  // Then along each side, in from the corners, smaller and smaller to the middle of it.
  for (const [along, across, inward, long] of [[1, 0, Math.PI / 2, width], [0, 1, Math.PI, height], [1, 0, -Math.PI / 2, width], [0, 1, 0, height]] as const) {
    for (let from = reach * 0.55; from < long - reach * 0.4; from += APART * (0.8 + roll() * 0.4)) {
      const x = along ? from : inward === 0 ? 0 : width - 1;
      const y = across ? from : inward > 0 ? 0 : height - 1;
      wayTo(x, y);
      const middling = Math.abs(from / long - 0.5) * 2;
      const lean = (from / long - 0.5) * 0.7 * (inward === Math.PI / 2 || inward === Math.PI ? 1 : -1);
      fern(x, y, inward + lean + (roll() - 0.5) * 0.25, reach * (0.24 + middling * 0.3 + roll() * 0.14), reach * (0.15 + roll() * 0.2));
    }
  }
  // And ice along the very edge of it all, for them to have grown out of: never the same depth
  // for long, and in from the corners, so it draws back to them as it goes.
  const deeps = Uint8Array.from({ length: Math.max(width, height) }, () => 0);
  for (let each = 0, deep = 3; each < deeps.length; each += 1) {
    deep = Math.max(1, Math.min(RIM, deep + Math.round((roll() - 0.5) * 2.6)));
    deeps[each] = deep;
  }
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const edge = Math.min(x, y, width - 1 - x, height - 1 - y);
      if (edge < RIM) {
        wayTo(x, y);
        const upright = edge === x || edge === width - 1 - x;
        const [along, long] = upright ? [y, height] : [x, width];
        if (edge < deeps[along]) {
          set(x, y, (Math.min(along, long - 1 - along) / long) * reach * 0.8 + edge * 2, edge < deeps[along] - 1 ? 3 : 1);
        }
      } else if (x < width - RIM) {
        x = width - RIM - 1;
      }
    }
  }
  // The first to freeze first: counted out, not sorted, since there are some tens of thousands of them.
  const starts = new Uint32Array(FROST_WHOLE + 1);
  thick.forEach((much, each) => {
    if (much > 0) {
      starts[when[each] + 1] += 1;
    }
  });
  for (let each = 1; each < starts.length; each += 1) {
    starts[each] += starts[each - 1];
  }
  const at = new Uint32Array(starts[FROST_WHOLE]);
  thick.forEach((much, each) => {
    if (much > 0) {
      at[starts[when[each]]] = each;
      starts[when[each]] += 1;
    }
  });
  return { screen, at, when: Uint8Array.from(at, (each) => when[each]), thick: Uint8Array.from(at, (each) => thick[each]), way: Uint8Array.from(at, (each) => ways[each]) };
}

/** Lays as much of it as has grown over a picture, 0 to 1. */
export function layFrost(inks: Uint32Array, { at, when, thick }: Frost, grown: number): void {
  const upTo = grown * FROST_WHOLE;
  for (let each = 0; each < at.length && when[each] < upTo; each += 1) {
    inks[at[each]] = into(inks[at[each]], when[each] > upTo - 12 ? FRESH : PALE, COVERS[thick[each]]);
  }
}

/** Some of a screen's frost: how much has grown, 0 to 1, thickest towards one of its ways and not at all on the far side, or as thick all round with none. */
export interface FrostGrown {
  readonly grown: number;
  readonly towards: number | null;
}

/** The same by itself, on nothing: the frost and how much of what is under it each pixel covers, as much as the most of `parts` has of it there. */
export function frostAlone(inks: Uint32Array, { at, when, thick, way }: Frost, ...parts: readonly FrostGrown[]): void {
  inks.fill(0);
  const upTo = Array.from({ length: FROST_WAYS }, (_, each) =>
    Math.max(
      ...parts.map(({ grown, towards }) => {
        const off = towards === null ? 0 : Math.abs(((each - towards + FROST_WAYS * 1.5) % FROST_WAYS) - FROST_WAYS / 2) / (FROST_WAYS / 2);
        return grown * FROST_WHOLE * unit(1.25 - off * 1.9);
      }),
    ),
  );
  const most = Math.max(...upTo);
  for (let each = 0; each < at.length && when[each] < most; each += 1) {
    if (when[each] < upTo[way[each]]) {
      const colour = when[each] > upTo[way[each]] - 12 ? FRESH : PALE;
      inks[at[each]] = ((colour & 0xffffff) | ((COVERS[thick[each]] * 16) << 24)) >>> 0;
    }
  }
}
