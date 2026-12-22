import { ink, unit } from '../homeward/homewardInks';
import { GETS_THERE_MS, SETS_OFF_MS, drawn, groundBetween, jolt, layFoot, nameUp, ragged, type Entrance, type EntranceKit } from './entrance';
import { frostFor, layFrost } from './frost';
import type { Inked } from './inks';
import { eased, type GroundLaid, type LandFigure, type Spot } from './landPaint';

/**
 * LORELEI's ice: it runs along the ground from their feet to yours and bursts up
 * round you. The same picture is on the ground of the raid when it comes back
 * (`ui/LeftOnTheGround.ts`), melting between the two of you, so what the look showed
 * is what happened.
 *
 * All of it is worked out as the look opens, a pixel of the map at a time: what it is
 * there, and how far along the ice has come when it gets there. It is never in a
 * raid's night, which it shines in. Phaser-free.
 */

/** How far past you it spreads, in pixels of the map. */
const SPREADS = 30;
/** Room for its crystals round the edge of its picture. */
const MARGIN = 34;

const [EDGE, WHITE, PALE, MID] = [ink(255, 255, 255), ink(240, 252, 255), ink(200, 236, 255), ink(152, 208, 244)];
const COLOURS: Readonly<Record<string, number>> = { o: ink(32, 72, 136), b: ink(72, 136, 208), m: MID, p: PALE, w: EDGE };

const crystal = (rows: readonly string[]): Inked => drawn(rows, COLOURS);
/** Three of them, lit from the top left as everything on a map is. They stand on her ice in a fight as well (`feel/iceField.ts`). */
export const SMALL = crystal([
  '...o....',
  '..owo...',
  '..owpo..',
  'o.owpo..',
  'wowppo.o',
  'owowpowm',
  '.opwpmo.',
  '..oooo..',
]);
export const MIDDLING = crystal([
  '.....oo.....',
  '....owpo....',
  '....owpo....',
  '...owwpmo...',
  '.o.owwpmo.o.',
  'owoowwpmoowo',
  'owpowwpmowpo',
  'owpowwpmopmo',
  '.opwwppmwmo.',
  '..opwppmpo..',
  '...oooooo...',
]);
export const TALL = crystal([
  '.....oo......',
  '....owpo.....',
  '....owpo.....',
  '...owwpmo....',
  '...owwpmo....',
  '...owwpmo.oo.',
  '.o.owwpmoowpo',
  'owoowwpmoowpo',
  'owpowwpmowwmo',
  'owpowwpmowpmo',
  'owpowwpmowpmo',
  '.owpwwpmopmo.',
  '.owpwppmwpmo.',
  '..opwppmpmo..',
  '...ooooooo...',
]);

export interface Crystal extends Spot {
  readonly picture: Inked;
  /** How far the ice has come when it starts up out of the ground. */
  readonly from: number;
}

/** The ice between two spots, all of it. */
export interface IceRun {
  readonly picture: Inked;
  readonly left: number;
  readonly top: number;
  readonly when: Uint16Array;
  /** How far it is from them to you, and all the way to the far side of the ice round you. */
  readonly long: number;
  readonly whole: number;
  readonly crystals: readonly Crystal[];
}

/** The ice from their feet to yours, wherever the ground is `open`, asked a tile at a time: never up a wall or over water. */
export function layIce(them: Spot, you: Spot, open: (x: number, y: number) => boolean = () => true): IceRun {
  const { left, top, width, height, long, alongX, alongY, lies } = groundBetween(them, you, MARGIN, open);
  const inks = new Uint32Array(width * height);
  const when = new Uint16Array(width * height);
  for (let y = 0, at = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1, at += 1) {
      const [mapX, mapY] = [left + x, top + y];
      const along = (mapX - them.x) * alongX + (mapY - them.y) * alongY;
      const across = (mapY - them.y) * alongX - (mapX - them.x) * alongY;
      // A lane of it, wider the nearer it gets, ragged down both sides, coming to a point at their feet.
      const lane = along < -4 || along > long ? -1 : Math.min(5 + (along / long) * 6 + ragged(along / 4 + (across > 0 ? 17 : 0)) * 5, 2 + (along + 4) * 0.8) - Math.abs(across);
      // And a pool where you are standing, flatter than it is wide.
      const [fromX, fromY] = [mapX - you.x, (mapY - you.y + 3) * 1.3];
      const off = Math.abs(fromX) < SPREADS && Math.abs(fromY) < SPREADS ? Math.hypot(fromX, fromY) : SPREADS;
      const pool = off < SPREADS ? 18 + ragged(Math.atan2(fromY, fromX) * 10 + 32) * 9 - off : -1;
      const inside = Math.max(lane, pool);
      if (inside < 0 || !lies(mapX, mapY)) {
        continue;
      }
      // Split by two runs of cracks, with a darker pane between them here and there.
      const [one, two] = [mapX + mapY * 2, mapX * 2 - mapY + 8_192];
      const pane = (Math.floor(one / 31) * 5 + Math.floor(two / 43) * 7) % 4 === 0;
      inks[at] = inside < 1.5 || one % 31 === 0 || two % 43 === 0 ? WHITE : pane ? MID : PALE;
      when[at] = lane >= 0 ? Math.max(0, along) + ragged(across / 2 + 20) * 12 : long + Math.max(0, off - 4);
    }
  }
  const crystals: Crystal[] = [];
  const up = (x: number, y: number, picture: Inked, from: number): void => {
    if (lies(x, y - 1)) {
      crystals.push({ x: Math.round(x), y: Math.round(y), picture, from });
    }
  };
  // Up both sides of it, a pace apart, and clear of the two of you.
  for (let each = 0, along = 16; along < long - 16; each += 1, along += 11) {
    const side = (each % 2 === 0 ? 1 : -1) * (9 + ragged(each * 5) * 6 + (along / long) * 4);
    up(them.x + alongX * along - alongY * side, them.y + alongY * along + alongX * side, ragged(each * 3) < 0.4 ? MIDDLING : SMALL, along + 4);
  }
  // And all the way round you.
  [TALL, SMALL, MIDDLING, SMALL, TALL, MIDDLING, SMALL, MIDDLING, SMALL].forEach((picture, each, { length }) => {
    const turn = (each / length) * Math.PI * 2 + 0.35;
    up(you.x + Math.cos(turn) * 21, you.y - 2 + Math.sin(turn) * 14, picture, long + 2 + (each % 3) * 5);
  });
  return { picture: { width, height, inks }, left, top, when, long, whole: long + SPREADS, crystals };
}

/** As much of it as there is with the ice this far along, on the ground. */
export const iceOnGround = ({ picture, left, top, when }: IceRun, upTo: number): GroundLaid => ({ picture, left, top, when, upTo, edge: EDGE, edgeDeep: 4 });

/** How much further the ice goes while a crystal comes up. */
const COMES_UP = 14;

/** The crystals there are by then, each as far up out of the ground as it is. */
export const crystalsUp = ({ crystals }: IceRun, upTo: number): LandFigure[] =>
  crystals.flatMap(({ x, y, picture, from }) => {
    const rows = Math.ceil(picture.height * unit((upTo - from) / COMES_UP));
    return rows <= 0 ? [] : [{ x, y, picture: rows === picture.height ? picture : { width: picture.width, height: rows, inks: picture.inks.subarray(0, rows * picture.width) } }];
  });

/** What is left of it on the ground with this much of it gone, 0 to 1, over the whole of its own picture: the ice in bits, and its crystals sinking back. */
export function iceLeft(inks: Uint32Array, { picture, left, top, crystals }: IceRun, gone: number): void {
  const { width, height, inks: laid } = picture;
  for (let y = 0, at = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1, at += 1) {
      inks[at] = laid[at] !== 0 && ragged((x >> 1) * 7 + (y >> 1) * 13) >= gone ? laid[at] : 0;
    }
  }
  for (const { x, y, picture: each } of [...crystals].sort((a, b) => a.y - b.y)) {
    layFoot(inks, width, each, x - left, y - top, Math.ceil(each.height * (1 - unit(gone * 1.6))));
  }
}

/** How far the ice has come, this far into the look. */
const iceBy = ({ long, whole }: Pick<IceRun, 'long' | 'whole'>, ms: number): number =>
  ms < SETS_OFF_MS ? -1 : ms < GETS_THERE_MS ? eased(ms, SETS_OFF_MS, GETS_THERE_MS) * long : long + unit((ms - GETS_THERE_MS) / 170) * (whole - long);

/** LORELEI's way in: ice along the ground, bursting up round you, and their frost round the edge of the picture. */
export function loreleiEntrance(kit: EntranceKit): Entrance {
  const ice = layIce(kit.hunter, kit.you, kit.open);
  const frost = frostFor(kit.screen);
  return {
    ground: (ms) => iceOnGround(ice, iceBy(ice, ms)),
    standing: (ms) => crystalsUp(ice, iceBy(ice, ms)),
    // Shivering.
    you: (ms) => ({ aside: ms > GETS_THERE_MS ? Math.floor(ms / 60) % 2 : 0, lift: 0 }),
    over: (inks, ms) => {
      layFrost(inks, frost, eased(ms, SETS_OFF_MS, GETS_THERE_MS + 120));
      nameUp(inks, kit, ms);
      jolt(inks, kit.screen.width, ms - GETS_THERE_MS);
    },
    sounds: [[SETS_OFF_MS, 'loreleiIce'], [GETS_THERE_MS, 'loreleiNear']],
    left: { x: ice.left, y: ice.top, width: ice.picture.width, height: ice.picture.height, shines: true, paint: (inks, gone) => iceLeft(inks, ice, gone) },
  };
}
