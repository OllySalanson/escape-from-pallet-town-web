import type { WindowLight } from '../base/homeClock';
import { washFor } from '../base/harbourLight';
import { ink, unit } from '../homeward/homewardInks';
import { ragged } from './entrance';
import { underWash } from './inks';
import { EDGE_WAYS, shareTowards, wayFrom, type EdgeOver, type EdgePart } from './screenEdge';
import type { Screen, Spot } from './landPaint';

/**
 * Pieces of the ground shoved in over the edge of the screen: BRUNO's, over the raid
 * before you have seen him (`ui/HunterEdge.ts`). They are laid once for a screen, and
 * how far in each of them stands is all that changes. Phaser-free.
 */
interface Rock {
  /** Its middle on the edge of the screen, which way is in, and how wide and how deep in it is. */
  readonly x: number;
  readonly y: number;
  readonly inX: number;
  readonly inY: number;
  readonly wide: number;
  readonly deep: number;
  /** How far in its shoulders are, how wide its top is, of all of it, and how far to one side that is. */
  readonly shoulder: number;
  readonly top: number;
  readonly leans: number;
  readonly way: number;
}

/** Its line, its two darker faces and its two lighter. */
const STONE = Uint32Array.of(ink(48, 32, 24), ink(104, 72, 48), ink(152, 112, 72), ink(200, 160, 104), ink(240, 216, 168));
/** In front of the raid, so under only this much of its night: dark with the ground they came out of, and still what you see first. */
const NEARER = 0.6;
const STONES = new Map<WindowLight, Uint32Array>();
function stoneIn(light: WindowLight): Uint32Array {
  let stone = STONES.get(light);
  if (!stone) {
    const wash = washFor(light);
    stone = underWash({ width: STONE.length, height: 1, inks: STONE }, wash && { ...wash, alpha: wash.alpha * NEARER }).inks;
    STONES.set(light, stone);
  }
  return stone;
}
/** How far apart they are along an edge, and how deep the deepest is, of a screen's shorter side. */
const APART = 21;
const DEEPEST = 0.17;

let laidFor: { readonly screen: Screen; readonly rocks: readonly Rock[] } | null = null;
/** A screen's, laid the first time they are asked for: as a raid opens. */
export function rocksFor(screen: Screen): readonly Rock[] {
  if (laidFor?.screen.width !== screen.width || laidFor.screen.height !== screen.height) {
    laidFor = { screen: { width: screen.width, height: screen.height }, rocks: layRocks(screen) };
  }
  return laidFor.rocks;
}

function layRocks(screen: Screen): Rock[] {
  const { width, height } = screen;
  const deepest = Math.min(width, height) * DEEPEST;
  const rocks: Rock[] = [];
  const sides = [
    { long: width, at: (from: number) => ({ x: from, y: 0 }), inX: 0, inY: 1 },
    { long: height, at: (from: number) => ({ x: width - 1, y: from }), inX: -1, inY: 0 },
    { long: width, at: (from: number) => ({ x: from, y: height - 1 }), inX: 0, inY: -1 },
    { long: height, at: (from: number) => ({ x: 0, y: from }), inX: 1, inY: 0 },
  ];
  sides.forEach(({ long, at, inX, inY }, side) => {
    for (let from = 4, each = side * 17; from < long; from += APART * (0.7 + ragged(each * 5) * 0.6), each += 1) {
      // Biggest into the corners, as the frost is, so what is in the middle of a side is clear.
      const cornered = Math.abs(from / long - 0.5) * 2;
      const deep = deepest * (0.22 + cornered ** 2 * 0.36 + ragged(each * 3) ** 1.5 * 0.5);
      const { x, y } = at(from);
      rocks.push({ x, y, inX, inY, wide: 9 + ragged(each * 7) * 5 + deep * 0.18, deep, shoulder: 0.45 + ragged(each * 13) * 0.3, top: 0.2 + ragged(each * 19) * 0.3, leans: (ragged(each * 11) - 0.5) * 9, way: wayFrom(x - width / 2, y - height / 2) });
    }
  });
  // The small ones in front.
  return rocks.sort((a, b) => b.deep - a.deep);
}

/** Half of somebody, across and up, and a little over. */
const [ACROSS, HIGH] = [10, 14];
/** How far in a rock may stand with him there: it is down while he comes past, and up again behind him. */
function roomFor({ x, y }: Spot, { x: atX, y: atY, inX, inY, wide }: Rock): number {
  const [beside, past] = [Math.abs((x - atX) * inY) + Math.abs((y - atY) * inX), (x - atX) * inX + (y - atY) * inY];
  const [half, deep] = inX === 0 ? [ACROSS, HIGH] : [HIGH, ACROSS];
  return beside < wide + half && past > -deep ? Math.max(0, past - deep) : Infinity;
}

/** The rocks by themselves, on nothing, in the raid's own light, each as far in as the most that any of `parts` has it, and none of them in front of him. */
export function rocksAlone(inks: Uint32Array, screen: Screen, { light, walksOn }: EdgeOver, ...parts: readonly EdgePart[]): void {
  inks.fill(0);
  const share = Array.from({ length: EDGE_WAYS }, (_, way) => Math.max(...parts.map((part) => shareTowards(way, part))));
  const stone = stoneIn(light);
  for (const rock of rocksFor(screen)) {
    layRock(inks, screen, stone, rock, Math.round(Math.min(rock.deep * Math.min(1, share[rock.way]), walksOn ? roomFor(walksOn, rock) : Infinity)));
  }
}

/** One of them, its first `out` rows in from the edge being the last of it to come. */
function layRock(inks: Uint32Array, { width, height }: Screen, [LINE, DARK, MID, LIGHT, SHINE]: Uint32Array, { x, y, inX, inY, wide, deep, shoulder, top, leans }: Rock, out: number): void {
  if (out <= 1) {
    return;
  }
  const [overX, overY] = [Math.abs(inY), Math.abs(inX)];
  const reach = Math.ceil(wide + Math.abs(leans));
  // The light is from the top left, whichever side of the screen it stands on: so is its lit top, or its shaded one.
  const lit = inX < 0 || inY < 0;
  for (let into = 0; into < out; into += 1) {
    const up = (into + deep - out) / deep;
    // Straight up to its shoulders, and cut in from there to its top.
    const over = unit((up - shoulder) / (1 - shoulder));
    const half = wide * (up < shoulder ? 1 - (up / shoulder) * 0.18 : 0.82 + (top - 0.82) * over);
    const middle = leans * up;
    // Where its lit face turns to its shaded one, and where its top begins on each of them.
    const ridge = middle - half * 0.1 + (1 - up) * wide * 0.25;
    for (let along = -reach; along <= reach; along += 1) {
      const off = along - middle;
      const [px, py] = [Math.round(x + inX * into + overX * along), Math.round(y + inY * into + overY * along)];
      if (Math.abs(off) > half || px < 0 || py < 0 || px >= width || py >= height) {
        continue;
      }
      const face = along < ridge;
      const capped = up > shoulder + (face ? 0.04 : 0.12);
      const speck = ragged(along * 7 + into * 13) > 0.9;
      inks[py * width + px] =
        Math.abs(off) > half - 1.1 || into >= out - 1 ? LINE
        : face ? (capped ? (lit ? SHINE : MID) : speck ? MID : LIGHT)
        : capped ? (lit ? LIGHT : DARK) : speck ? DARK : lit || overY === 1 ? MID : DARK;
    }
  }
}
