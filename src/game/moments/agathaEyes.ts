import { DITHER, ink, unit } from '../homeward/homewardInks';
import { ragged } from './entrance';
import type { Screen } from './landPaint';
import { EDGE_WAYS, shareTowards, wayFrom, type EdgeOver, type EdgePart } from './screenEdge';

/**
 * The dark coming in over the edge of the screen, with eyes in it: AGATHA's, over the
 * raid before you have seen her (`ui/HunterEdge.ts`). At each tap of her stick there is
 * more of it, and another few pairs open. Laid once for a screen. Phaser-free.
 */
interface Dark {
  readonly screen: Screen;
  /** Which pixels, how far in each is, 0 to `WHOLE`, and which way from the middle. */
  readonly at: Uint32Array;
  readonly deep: Uint8Array;
  readonly way: Uint8Array;
  readonly eyes: readonly { readonly x: number; readonly y: number; readonly way: number; readonly opens: number; readonly big: boolean }[];
}

const WHOLE = 200;
/** How far in it comes, of a screen's shorter side. */
const REACH = 0.15;
const APART = 58;
const BLACK = ink(24, 8, 40);
const [RED, GLINT] = [ink(240, 40, 64), ink(255, 216, 216)];
/** How dark it is, a step at a time from the inside of it out, and how far in each step is. */
const STEPS = [0, 52, 100, 148, 190];
const STEP = 26;
/** With this much of it there all of it is, but for its eyes, which are shut. */
export const EYES_SHUT = 11 / 12;

/** How far round her there is none of it, and how far off it is all there again. */
const [ROUND_HER, OPENS] = [15, 30];

/** The left one of a pair, as rows of letters; the other is its reflection. */
const BIG = ['r......', 'rrr....', 'rrrrr..', '.rrwwr.', '..rrwr.'];
const LITTLE = ['r...', 'rrr.', '.rwr'];

let laidFor: Dark | null = null;
export function darkFor(screen: Screen): Dark {
  if (laidFor?.screen.width !== screen.width || laidFor.screen.height !== screen.height) {
    laidFor = layDark({ width: screen.width, height: screen.height });
  }
  return laidFor;
}

function layDark(screen: Screen): Dark {
  const { width, height } = screen;
  const reach = Math.min(width, height) * REACH;
  const at: number[] = [];
  const deep: number[] = [];
  const way: number[] = [];
  // Nothing further in than this is ever in it.
  const inside = Math.ceil(reach * 2 + 8);
  for (let y = 0; y < height; y += 1) {
    const downY = Math.min(y, height - 1 - y);
    for (let x = 0; x < width; x += 1) {
      if (downY > inside && x === inside) {
        x = Math.max(x, width - inside);
      }
      const downX = Math.min(x, width - 1 - x);
      // Deeper into the corners, and never the same for long along a side.
      const off = Math.min(downX, downY) - Math.max(0, reach - Math.max(downX, downY) * 0.4) + Math.sin(x / 13 + y / 19) * 3 + Math.sin(x / 31 - y / 11) * 3;
      if (off < reach) {
        const speck = DITHER[(y & 3) * 4 + (x & 3)];
        at.push(y * width + x);
        deep.push(Math.min(255, Math.round(unit(off / reach) * WHOLE + speck * STEP)));
        // Told apart by which way it is a speck at a time, so there is no line where one way ends and the next begins.
        way.push((Math.floor((Math.atan2(y - height / 2, x - width / 2) / (Math.PI * 2)) * EDGE_WAYS + EDGE_WAYS + speck)) % EDGE_WAYS);
      }
    }
  }
  const eyes: Dark['eyes'][number][] = [];
  const round = 2 * (width + height);
  for (let from = 20, each = 0; from < round - 44; from += APART * (0.75 + ragged(each * 7) * 0.5), each += 1) {
    const inward = 9 + ragged(each * 11) * reach * 0.3;
    const [x, y] =
      from < width ? [from, inward]
      : from < width + height ? [width - 1 - inward, from - width]
      : from < width * 2 + height ? [width * 2 + height - from, height - 1 - inward]
      : [inward, round - from];
    const [eyeX, eyeY] = [Math.round(Math.max(14, Math.min(width - 15, x))), Math.round(Math.max(9, Math.min(height - 10, y)))];
    eyes.push({ x: eyeX, y: eyeY, way: wayFrom(eyeX - width / 2, eyeY - height / 2), opens: [0.28, 0.6, 0.9][each % 3], big: ragged(each * 5) > 0.45 });
  }
  return { screen, at: Uint32Array.from(at), deep: Uint8Array.from(deep), way: Uint8Array.from(way), eyes };
}

/** The dark and its eyes by themselves, on nothing, as much of it as the most that any of `parts` has, and open round her as she comes out of it. */
export function eyesAlone(inks: Uint32Array, screen: Screen, { walksOn }: Pick<EdgeOver, 'walksOn'>, ...parts: readonly EdgePart[]): void {
  inks.fill(0);
  const share = Array.from({ length: EDGE_WAYS }, (_, way) => Math.max(...parts.map((part) => shareTowards(way, part))));
  const { at, deep, way, eyes } = darkFor(screen);
  const colour = BLACK & 0xffffff;
  for (let each = 0; each < at.length; each += 1) {
    let step = Math.min(STEPS.length - 1, Math.floor((share[way[each]] * (WHOLE + STEP) - deep[each]) / STEP));
    if (walksOn && step > 0) {
      const [offX, offY] = [(at[each] % screen.width) - walksOn.x, Math.floor(at[each] / screen.width) - walksOn.y];
      if (Math.abs(offX) < OPENS && Math.abs(offY) < OPENS) {
        step = Math.min(step, Math.floor((Math.hypot(offX, offY) - ROUND_HER) / 3));
      }
    }
    if (step > 0) {
      inks[at[each]] = (colour | (STEPS[step] << 24)) >>> 0;
    }
  }
  const shut = parts[0].grown === EYES_SHUT;
  for (const { x, y, way: towards, opens, big } of eyes) {
    const hers = walksOn !== null && Math.abs(x - walksOn.x) < OPENS && Math.abs(y - walksOn.y) < ROUND_HER;
    if (Math.min(1, share[towards]) >= opens && !shut && !hers) {
      const rows = big ? BIG : LITTLE;
      rows.forEach((row, down) => [...row].forEach((letter, along) => {
        if (letter !== '.') {
          const [apart, line] = [row.length + 1 - along, (y + down) * screen.width];
          inks[line + x - apart] = inks[line + x + apart - 1] = letter === 'w' ? GLINT : RED;
        }
      }));
    }
  }
}
