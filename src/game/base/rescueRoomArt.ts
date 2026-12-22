import { FINGERTIP, SAID, type Box } from './bagRoomArt';
import type { WindowLight } from './homeClock';
import { kitRoom, paintKitRoom, type KitRoom } from './kitRoomArt';
import { FLOOR_MIDDLE, paintTheVale, shoulderCamera } from './overTheShoulder';
import { UNDERFOOT, type Stand } from './teamRoomArt';

/**
 * RESCUE (Olly, 22 Dec 2026: "do it on the cap"): the player in front of the
 * arch to the pit with whoever is on their cap, and everybody else who is going
 * stood round them. One thing to read again: who is up there.
 *
 * `rescueRoom` is where they all stand on whatever screen it is asked to fill,
 * and `paintRescueRoom` paints the kit room behind them with the vale through
 * the arch. It is the third room of BAG and TEAM (`bagRoomArt.ts`,
 * `teamRoomArt.ts`): the rail, the X, the boards and the foot are where they are
 * there. Phaser-free.
 */

export interface RescueRoomAsk {
  /** The room there is, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Device pixels to a CSS pixel, so a game pixel is a whole number of them. */
  readonly ratio: number;
  /** How big the game draws one of its pixels, in CSS pixels: nobody is drawn bigger than in the harbour. */
  readonly world: number;
  /** Played by finger: everybody is a fingertip across. */
  readonly touch: boolean;
  /** How many are going, the partner with them. */
  readonly friends: number;
}

/** Everything but `unit` is in game pixels. */
export interface RescueRoom {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  /** The wall, the arch, the runner and the fires, and the rows the player and their bag stand on. */
  readonly kit: KitRoom;
  /** Where each of them stands on the floor, the partner first. */
  readonly stands: readonly Stand[];
  /** How wide the box is that a press on one of them is in. */
  readonly wide: number;
  readonly foot: Box;
  readonly stackedFoot: boolean;
}

/** The player is drawn three times the harbour's size (`ui/fineFigure.ts`): the top of their hair is this far over their feet. */
export const HAIR = 72;
/** Room for the tallest who can sit on top of it, a SNORLAX, under the red sign. */
const RIDER = 50;
const SIGN_FOOT = 22;
/** From one row of them to the next: roomy, then as close as a small phone has them. */
const ROWS = [50, 44, 38] as const;
const ROW_MOST = 60;
/** From the player to the nearest of them, and from the edge of the screen to the last. */
const NEAREST = { least: 50, most: 60 } as const;
const FROM_EDGE = 28;
const MOST_APART = 56;
const EDGE = 5;

function fitted(ask: RescueRoomAsk, unit: number, between: number): RescueRoom | null {
  const width = Math.floor(ask.width / unit / 2) * 2;
  const height = Math.floor(ask.height / unit);
  const tip = ask.touch ? Math.ceil(FINGERTIP / unit - 0.01) : 17;
  const stackedFoot = ask.touch && width < 260;
  const over = ask.touch ? Math.max(tip, 22) + 6 : 31;
  const said = stackedFoot ? SAID.over + tip + 3 : Math.max(SAID.beside, ask.touch ? tip : 0);
  const foot: Box = { x: EDGE, y: height - said - 3, width: width - EDGE * 2, height: said };
  const floor = foot.y - 4;

  // How many of them go in a row on each side of the player, and how many rows that takes.
  const deep = Math.max(1, Math.ceil(ask.friends / 2));
  const reach = width / 2 - FROM_EDGE;
  const least = Math.max(41, tip + 4);
  const across = Math.min(deep, 1 + Math.floor((reach - NEAREST.least) / least));
  if (across < 1) {
    return null;
  }
  const rows = Math.ceil(deep / across);
  const inFront = (rows - 1) * between;
  const kit = kitRoom(width, height, over, height - floor, inFront);
  if (kit.stood - HAIR - RIDER < SIGN_FOOT) {
    return null;
  }

  const room = Math.min(MOST_APART, across > 1 ? (reach - NEAREST.least) / (across - 1) : MOST_APART);
  const nearest = Math.max(NEAREST.least, Math.min(NEAREST.most, reach - room * (across - 1)));
  const step = rows > 1 ? Math.min(ROW_MOST, (kit.front - kit.stood) / (rows - 1)) : 0;
  const stands = Array.from({ length: ask.friends }, (_, order): Stand => {
    const out = Math.floor(order / 2);
    const [column, row] = [out % across, Math.floor(out / across)];
    // Those furthest out stand a little nearer the front, so they are round the player and not in a line.
    const forward = across > 1 ? (column / (across - 1)) * 14 : 0;
    return {
      x: Math.round(width / 2 + (order % 2 === 0 ? -1 : 1) * (nearest + room * column)),
      y: Math.round(kit.stood + 3 + row * step + forward),
      tall: rows > 1 ? between - UNDERFOOT : 54,
    };
  });
  const wide = Math.floor(Math.min(room, (nearest - 22) * 2) / 2) * 2 - 2;
  return { unit, width, height, kit, stands, wide, foot, stackedFoot };
}

/** The biggest whole number of the screen's own pixels that everybody fits round the player at. */
export function rescueRoom(ask: RescueRoomAsk): RescueRoom {
  const most = Math.max(1, Math.round((ask.touch ? Math.ceil(2 * ask.ratio - 0.01) / ask.ratio : Math.max(1, ask.world)) * ask.ratio));
  for (let device = most; device >= 1; device -= 1) {
    for (const row of ROWS) {
      const room = fitted(ask, device / ask.ratio, row);
      if (room) {
        return room;
      }
    }
  }
  // A window smaller than any the game is played in still gets a room rather than nothing.
  const room = fitted({ ...ask, width: 400, height: 240, touch: false }, 1, ROWS[0]);
  if (!room) {
    throw new Error('RESCUE has no room at any size.');
  }
  return { ...room, unit: Math.max(0.25, Math.min(ask.width / 400, ask.height / 240)) };
}

/** Where whoever is on the cap stands: `seat` is how far over the player's feet their own hair or hat takes them. */
export function onTheCap({ kit }: RescueRoom, seat = HAIR): Stand {
  return { x: kit.middle, y: kit.stood - seat, tall: RIDER };
}

/** The bag, on the runner in front of them. */
export function bagStands({ kit }: RescueRoom): Stand {
  return { x: kit.middle, y: kit.front, tall: 42 };
}

interface Ground {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

/** The sea, for as long as the pit's floor has not been painted yet. */
const SEA: Ground = { width: 1, height: 1, data: new Uint8ClampedArray([72, 128, 192, 255]) };

/** The vale through the arch, and the room round it. */
export function paintRescueRoom(into: Uint8ClampedArray, { width, kit }: RescueRoom, ground: Ground | null, sky: WindowLight): void {
  // From high over the middle of it, as the edge of the pit has it: the ground runs away to a row part-way up the arch.
  const { top } = kit.arch;
  const horizon = top + Math.round((kit.wallFoot - top) * 0.44);
  const camera = { ...shoulderCamera(FLOOR_MIDDLE, 1, 0, { width, height: Math.round(horizon / 0.17) }), horizon };
  paintTheVale(into, { width, height: kit.wallFoot }, ground ?? SEA, camera, sky);
  paintKitRoom(into, kit);
}
