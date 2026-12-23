import { dithered } from './arenaHall';
import { FINGERTIP, SAID, type Box } from './bagRoomArt';
import { paintLitGround, type GroundTile } from './packDownArt';

/**
 * Everybody who has asked you for something, come up round you (Olly, 22 Dec
 * 2026): whoever is still waiting right in front of you with the thing they
 * lost over their head, and everybody you have brought something home for in a
 * horseshoe behind them. One nurse on the first day, and the whole harbour by
 * the last. It was a page of rows.
 *
 * What is painted here is the ground you are on and the shade under each of
 * you; `favourRoom` is where everybody stands, and they are buttons laid over
 * it (`ui/favourRoom.ts`). They are the size they are out there. Phaser-free.
 */

export interface FavourRoomAsk {
  /** The room there is, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Device pixels to a CSS pixel, so a game pixel is a whole number of them. */
  readonly ratio: number;
  /** How big the game draws one of its pixels, in CSS pixels. */
  readonly world: number;
  /** Played by finger: everybody is a fingertip across. */
  readonly touch: boolean;
  /** How many still want something of you, or have it to be given. */
  readonly asking: number;
  /** And how many have had it. */
  readonly helped: number;
}

/** Where somebody has their feet. */
export interface Feet {
  readonly x: number;
  readonly y: number;
}

/** Everything but `unit` is in game pixels. */
export interface FavourRoom {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  /** In the order they are given in: whoever wants something first. */
  readonly asking: readonly Feet[];
  readonly helped: readonly Feet[];
  readonly you: Feet;
  readonly partner: Feet;
  /** All that is lit. */
  readonly light: Box;
  readonly foot: Box;
  readonly stackedFoot: boolean;
  /** The ground goes from edge to edge, with nothing of the place round it. */
  readonly whole: boolean;
}

/** What they are thinking of, over their heads: how big, and how far over their feet the middle of it is. */
export const THOUGHT = 30;
export const THOUGHT_UP = 43;
/** What shines out round it. */
const SHINE = 6;
/** Somebody who has their thing back holds it up when they are looked at: this much over their head. */
export const HELD = 17;
/** Somebody, and the air to the next of them. */
const APART = 23;
const HALF_WIDE = 8;
const TALL = 21;
/** Two who are waiting stand far enough apart for what is over each. */
const ASKING_APART = 40;
/** The nearest a crowd of them comes on a narrow phone: what they are thinking of side by side, and still a fingertip each. */
const ASKING_CLOSE = 32;
/** How far behind one row the next stands: a wide screen's looks out between them, and a tall one's is clear of what is held up in front of it while there is the height. */
const ROW = 26;
const ROWS: readonly number[] = [40, 33, ROW];
/** You, in front of them all with your back to us. */
const YOU_FRONT = 32;
const EDGE = 5;
/** Three lines on an upright phone, and what they give for it under them. */
const WORDS_OVER = SAID.over + 26;

const reachOf = (asking: number, apart: number): number => Math.max(0, asking - 1) * (apart / 2);

/** How far apart whoever is waiting may stand, by twos: as they like it first, and nearer only to have everybody on the glass. */
const APARTS: readonly number[] = Array.from({ length: (ASKING_APART - ASKING_CLOSE) / 2 + 1 }, (_one, nearer) => ASKING_APART - nearer * 2);

/** Beside whoever is waiting: out from them, and round towards you. */
function beside(reach: number, place: number): Feet {
  return { x: reach + 26 + place * APART, y: Math.round(place * place * 1.6) - 2 };
}

/**
 * Both sides of them on a wide screen: three out each way, then three behind
 * those, and so on out. The row behind starts clear of what is over a head.
 */
function horseshoe(reach: number, helped: number): readonly Feet[] {
  const order: Feet[] = [];
  for (let step = 0; order.length < Math.ceil(helped / 2); step += 1) {
    const [turn, at] = step < 6 ? [step < 3 ? 0 : 1, step % 3] : [step % 2, 3 + Math.floor((step - 6) / 2)];
    const place = beside(reach, at);
    order.push(turn === 0 ? place : { x: place.x + 11, y: place.y - ROW });
  }
  return Array.from({ length: helped }, (_one, at) => ({ x: (at % 2 ? 1 : -1) * order[at >> 1].x, y: order[at >> 1].y }));
}

/** Over them on a tall one: as many beside them as there is room for, and the rest in rows behind, the outer ones nearer. */
function gathered(reach: number, helped: number, width: number, back: number): readonly Feet[] {
  const half = width / 2 - HALF_WIDE - 2;
  const wings = Array.from({ length: 4 }, (_wing, at) => beside(reach, at)).filter(({ x }) => x <= half);
  const near = Array.from({ length: Math.min(helped, wings.length * 2) }, (_one, at): Feet => ({ x: (at % 2 ? 1 : -1) * wings[at >> 1].x, y: wings[at >> 1].y }));
  const rest = helped - near.length;
  const most = Math.floor((width - 6) / APART);
  const rows = Math.ceil(rest / most);
  const behind = Array.from({ length: rows }, (_row, row) => {
    const here = Math.floor(rest / rows) + (row < rest % rows ? 1 : 0);
    return Array.from({ length: here }, (_one, at): Feet => {
      const across = (at - (here - 1) / 2) * APART;
      return { x: Math.round(across), y: -(THOUGHT_UP + THOUGHT / 2 + SHINE + 4) - row * back + Math.round((across / APART) ** 2 * 0.7) - 6 };
    });
  }).flat();
  return [...near, ...behind];
}

function fitted(ask: FavourRoomAsk, unit: number): FavourRoom | null {
  const width = Math.floor(ask.width / unit / 2) * 2;
  const height = Math.floor(ask.height / unit);
  const tip = ask.touch ? Math.ceil(FINGERTIP / unit - 0.01) : 0;
  const stackedFoot = ask.touch && width < 260;
  const said = stackedFoot ? WORDS_OVER : SAID.beside;
  const foot: Box = { x: EDGE, y: height - said - 3, width: width - EDGE * 2, height: said };
  const crowdAt = (apart: number, back = ROW): readonly Feet[] => {
    const out = reachOf(ask.asking, apart);
    return stackedFoot ? gathered(out, ask.helped, width, back) : horseshoe(out, ask.helped);
  };
  const acrossAt = (apart: number): number => Math.max(reachOf(ask.asking, apart) + THOUGHT / 2 + 1, ...crowdAt(apart).map(({ x }) => Math.abs(x) + HALF_WIDE));
  const apart = APARTS.find((each) => acrossAt(each) <= width / 2);
  if (apart === undefined) {
    return null;
  }
  const waiting = reachOf(ask.asking, apart);
  // All of it from the ground whoever is waiting stands on: the highest, and the lowest.
  const topOf = (crowd: readonly Feet[]): number => Math.min(-(THOUGHT_UP + THOUGHT / 2 + SHINE), ...crowd.map(({ y }) => y - TALL - HELD));
  const bottom = YOU_FRONT + 4;
  const slackOf = (crowd: readonly Feet[]): number => foot.y - 3 - (bottom - topOf(crowd)) - 2;
  const crowd = ROWS.map((back) => crowdAt(apart, back)).find((each) => slackOf(each) >= 0);
  if (!crowd || tip > APART) {
    return null;
  }
  const top = topOf(crowd);
  const slack = slackOf(crowd);
  const middle = width / 2;
  const ground = 2 + Math.floor(slack / 2) - top;
  const at = ({ x, y }: Feet): Feet => ({ x: middle + x, y: ground + y });
  const lit = Math.max(78, acrossAt(apart) + 26);
  return {
    unit, width, height, foot, stackedFoot, whole: ask.touch,
    asking: Array.from({ length: ask.asking }, (_one, one) => at({ x: one * apart - waiting, y: 0 })),
    helped: crowd.map(at),
    you: at({ x: -11, y: YOU_FRONT }),
    partner: at({ x: 13, y: YOU_FRONT }),
    light: { x: middle - lit, y: ground + top - 2, width: lit * 2, height: bottom - top + 2 },
  };
}

/** Where everybody stands, at the biggest whole pixel they all fit at. */
export function favourRoom(ask: FavourRoomAsk): FavourRoom {
  const most = Math.max(1, Math.round((ask.touch ? Math.ceil(2 * ask.ratio - 0.01) / ask.ratio : Math.max(1, ask.world)) * ask.ratio));
  for (let device = most; device >= 1; device -= 1) {
    const room = fitted(ask, device / ask.ratio);
    if (room) {
      return room;
    }
  }
  // A window smaller than any the game is played in still has them all in it.
  const room = fitted({ ...ask, width: 480, height: 270, touch: false }, 1);
  if (!room) {
    throw new Error('There is no room for everybody at any size.');
  }
  return { ...room, unit: Math.max(0.25, Math.min(ask.width / 480, ask.height / 270)) };
}

/** The ground, and the shade under each of them: four bytes a pixel. */
export function paintFavourRoom(into: Uint8ClampedArray, room: FavourRoom, tile?: GroundTile, withPartner = true): void {
  paintLitGround(into, room, tile);
  const shaded = (feet: Feet, wide: number): void => {
    for (let y = -2; y <= 2; y += 1) {
      for (let x = -wide; x <= wide; x += 1) {
        const [px, py] = [Math.round(feet.x) + x, Math.round(feet.y) - 1 + y];
        const out = (x / wide) ** 2 + (y / 2.4) ** 2;
        if (px < 0 || py < 0 || px >= room.width || py >= room.height || out > 1 || (out > 0.75 && !dithered(0.5, px, py))) {
          continue;
        }
        const at = (py * room.width + px) * 4;
        into[at] *= 0.6;
        into[at + 1] *= 0.58;
        into[at + 2] *= 0.66;
      }
    }
  };
  [...room.asking, ...room.helped, room.you].forEach((feet) => shaded(feet, 7));
  if (withPartner) {
    shaded(room.partner, 8);
  }
}

/**
 * Who an arrow goes to from one of them: the nearest that way, somebody a
 * little further straight on before somebody nearer off to the side.
 */
export function nextOne(everybody: readonly Feet[], from: number, key: string): number | undefined {
  const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
  if (!way) {
    return undefined;
  }
  const [wx, wy] = way;
  let best: { readonly at: number; readonly far: number } | undefined;
  everybody.forEach(({ x, y }, at) => {
    const [dx, dy] = [x - everybody[from].x, y - everybody[from].y];
    const along = dx * wx + dy * wy;
    const aside = Math.abs(dx * wy) + Math.abs(dy * wx);
    // Up and down is a row away; left and right is anybody that side, on whichever row.
    if (at === from || along <= (wy === 0 ? 0 : 10)) {
      return;
    }
    const far = along + aside * (wy === 0 ? 1.2 : 1.6);
    if (!best || far < best.far) {
      best = { at, far };
    }
  });
  return best?.at;
}
