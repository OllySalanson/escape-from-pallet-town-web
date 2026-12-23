import { dithered } from './arenaHall';
import { mixed, paintLitGround, shadeUnder, type GroundTile, type LitGround, type Put, type Rgb } from './roomGround';
import { FINGERTIP, type Box, type Feet } from './roomMeasures';

/**
 * RAID WITH A FRIEND (Olly, 22 Dec 2026: "a place with somebody in it"): four
 * starting blocks in a row, as there are at the deep end, with a letter of the
 * room's code on the front of each. A room is four players and a code is four
 * letters, so everybody who types it steps up on a letter of their own. It was
 * a list of maps and a box to type in.
 *
 * `friendBlocks` is where everything is and `paintBlock` is what one looks
 * like, a game pixel to the pixel (`ui/friendBlocks.ts` says them). Phaser-free.
 */

/** How big a block is: across, the top that is stood on, and the front with the letter on it. */
export const BLOCK = { wide: 40, top: 14, front: 24 } as const;
export const BLOCK_TALL = BLOCK.top + BLOCK.front;

export interface FriendBlocksAsk {
  /** The room there is, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Device pixels to a CSS pixel, so a game pixel is a whole number of them. */
  readonly ratio: number;
  /** How big the game draws one of its pixels, in CSS pixels. */
  readonly world: number;
  readonly touch: boolean;
  /** One to a place in the room. */
  readonly blocks: number;
}

/** Everything but `unit` is in game pixels. */
export interface FriendBlocks extends LitGround {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  /** The top left corner of each, from the left. */
  readonly blocks: readonly Feet[];
  /** You and your partner on the ground in front of them, before there is a room. */
  readonly you: Feet;
  readonly partner: Feet;
  readonly foot: Box;
  readonly stackedFoot: boolean;
}

/** Between two blocks: as far as there is room for. */
const GAPS: readonly number[] = [12, 8, 4];
/** Over a block: somebody stood on it, and two lines of names, one over the other's shoulder. */
const OVER = 48;
/** You, in front of the blocks with your back to us. */
const YOU_FRONT = 30;
const EDGE = 5;
const SAID = 28;

function fitted(ask: FriendBlocksAsk, unit: number): FriendBlocks | null {
  const [width, height] = [Math.floor(ask.width / unit / 2) * 2, Math.floor(ask.height / unit)];
  const stackedFoot = ask.touch && width < 260;
  const said = Math.max(SAID, ask.touch ? Math.ceil(FINGERTIP / unit - 0.01) + 4 : 0);
  const foot: Box = { x: EDGE, y: height - said - 3, width: width - EDGE * 2, height: said };
  const across = (gap: number): number => ask.blocks * BLOCK.wide + (ask.blocks - 1) * gap;
  const gap = GAPS.find((each) => across(each) + EDGE * 2 <= width);
  const slack = foot.y - 4 - (OVER + BLOCK_TALL + YOU_FRONT);
  if (gap === undefined || slack < 0) {
    return null;
  }
  const [middle, wide] = [width / 2, across(gap)];
  // A phone's own keyboard comes up over the bottom half of it, so there they stand in the top one.
  const top = OVER + Math.floor(slack * (stackedFoot ? 0.3 : 0.5));
  const front = top + BLOCK_TALL + YOU_FRONT;
  return {
    unit, width, height, foot, stackedFoot, whole: ask.touch,
    blocks: Array.from({ length: ask.blocks }, (_, at) => ({ x: middle - wide / 2 + at * (BLOCK.wide + gap), y: top })),
    you: { x: middle - 11, y: front },
    partner: { x: middle + 14, y: front },
    light: { x: middle - wide / 2 - 26, y: top - 30, width: wide + 52, height: 30 + BLOCK_TALL + YOU_FRONT + 6 },
  };
}

/** Where everything stands, at the biggest whole pixel it all fits at. */
export function friendBlocks(ask: FriendBlocksAsk): FriendBlocks {
  const most = Math.max(1, Math.round((ask.touch ? Math.ceil(2 * ask.ratio - 0.01) / ask.ratio : Math.max(1, ask.world)) * ask.ratio));
  for (let device = most; device >= 1; device -= 1) {
    const room = fitted(ask, device / ask.ratio);
    if (room) {
      return room;
    }
  }
  // A window smaller than any the game is played in still has all of it.
  const room = fitted({ ...ask, width: 480, height: 270, touch: false }, 1);
  if (!room) {
    throw new Error('There is no room for the blocks at any size.');
  }
  return { ...room, unit: Math.max(0.25, Math.min(ask.width / 480, ask.height / 270)) };
}

/** Where two on one block have their feet: whoever plays, and whoever is at their heel. Somebody on their own has the middle. */
export function onBlock({ x, y }: Feet, withSomebody: boolean): { readonly one: Feet; readonly other: Feet } {
  return withSomebody ? { one: { x: x + 12, y: y + 10 }, other: { x: x + 28, y: y + 11 } } : { one: { x: x + BLOCK.wide / 2, y: y + 10 }, other: { x: x + 28, y: y + 11 } };
}

/** The ground with the light on it, and the shade the blocks and the two of you cast. */
export function paintFriendGround(into: Uint8ClampedArray, room: FriendBlocks, tile: GroundTile | undefined): void {
  paintLitGround(into, room, tile);
  room.blocks.forEach(({ x, y }) => shadeUnder(into, room, { x: x + BLOCK.wide / 2, y: y + BLOCK_TALL + 1 }, BLOCK.wide / 2 + 4));
}

/** How a block is: nobody's letter, a letter, somebody's, or theirs who has jumped already. */
export interface BlockLook {
  readonly lettered: boolean;
  readonly taken: boolean;
  /** Whoever stood here is on the raid: the top is open, and there is light down it. */
  readonly gone: boolean;
  /** How far up the light has got, 0 to 3. */
  readonly breath?: number;
  /** Somebody has this moment come down on it. */
  readonly struck?: boolean;
}

const INK: Rgb = [38, 32, 40];
const WHITE: Rgb = [255, 255, 255];
const STONE: Rgb = [176, 170, 178];
const STONE_DARK: Rgb = [112, 104, 122];
const PLATE: Rgb = [70, 63, 78];
const CREAM: Rgb = [240, 232, 208];
const GOLD: Rgb = [240, 196, 84];
const LIT: Rgb = [255, 226, 138];
const GOLD_DARK: Rgb = [176, 124, 44];
const DOWN_IT: readonly Rgb[] = [[60, 34, 58], [132, 66, 52], [214, 132, 58], [252, 220, 130]];

/** A block, off its own top left corner. */
export function paintBlock(put: Put, { lettered, taken, gone, breath = 0, struck = false }: BlockLook): void {
  const { wide, top, front } = BLOCK;
  const tall = top + front;
  const [rim, rimDark] = taken ? [GOLD, GOLD_DARK] : [mixed(STONE, WHITE, 0.3), STONE_DARK];
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      const side = Math.min(x, wide - 1 - x);
      // Its corners are off, front and back.
      if ((y === 0 && side < 2) || (y === 1 && side < 1) || (y === tall - 1 && side < 1)) {
        continue;
      }
      if (y === 0 || side === 0 || y === tall - 1 || (y === 1 && side === 1)) {
        put(x, y, INK);
        continue;
      }
      if (y < top) {
        put(x, y, onTop(x, y));
      } else {
        put(x, y, onFront(side, y - top));
      }
    }
  }

  function onTop(x: number, y: number): Rgb {
    const side = Math.min(x, wide - 1 - x);
    // Stood on it and gone: a hole as wide as a jump, with the pit's light coming up it.
    const out = ((x + 0.5 - wide / 2) / 15) ** 2 + ((y + 0.5 - top / 2) / 4.6) ** 2;
    if (gone && out <= 1) {
      const level = Math.max(0, Math.min(DOWN_IT.length - 1.001, (1 - out) * 2.6 + breath * 0.3 + (y / top) * 0.7));
      return out > 0.8 ? INK : DOWN_IT[Math.floor(level) + (dithered(level - Math.floor(level), x, y) ? 1 : 0)];
    }
    if (y === top - 1) {
      return rim;
    }
    if (y === 1 || side === 1) {
      return mixed(STONE, WHITE, 0.4);
    }
    // Ribbed, for a foot to push off from.
    return y % 3 === 0 && side > 4 ? mixed(STONE, INK, 0.16) : STONE;
  }

  function onFront(side: number, y: number): Rgb {
    if (y === 0) {
      return rimDark;
    }
    if (side < 4 || y < 3 || y > front - 4) {
      return side === 1 ? mixed(STONE_DARK, WHITE, 0.16) : y > front - 4 ? mixed(STONE_DARK, INK, 0.3) : STONE_DARK;
    }
    if (side === 4 || y === 3 || y === front - 4) {
      return taken ? GOLD : INK;
    }
    if (struck) {
      return y === 4 ? WHITE : LIT;
    }
    return lettered ? (y === 4 ? WHITE : y === front - 5 ? mixed(CREAM, INK, 0.2) : CREAM) : y === 4 ? mixed(PLATE, INK, 0.5) : PLATE;
  }
}
