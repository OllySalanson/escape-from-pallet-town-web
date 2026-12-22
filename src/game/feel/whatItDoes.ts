import type { Place } from './handedOver';

/**
 * What you went all that way for does what it does. The later missions send you
 * for a watering can, a book, a sack of feed, a bell, a champion's belt, a case
 * of coins and a sun hat, and all seven were found alike: up over your head in
 * a gold light, the same half second seven times.
 *
 * Now the can waters the ground and flowers come up beside you. The book's
 * pages get out and have to come back in. The sack has a hole in it. The bell
 * swings and rings. Paper comes down for the belt. The coins jump out of their
 * case and drop back into it. And the hat comes down on to your head.
 *
 * It is there beside the words and takes no time of its own, as the holding up
 * does (`feel/handedOver.ts`), and it is all put away with it. With less motion
 * asked for there is none of it. Pure: `ui/HandedOver.ts` draws it.
 * `WHAT_IT_DOES` false is seven things held up alike.
 */
export const WHAT_IT_DOES: boolean = true;

export type DrawsBit = (x: number, y: number, width: number, height: number, ink: number, alpha?: number) => void;

export interface Doing {
  /** How far the thing itself has moved from where it is held, `up` ms after it was caught. */
  readonly moves?: (up: number) => Place;
  /** Everything about it: `held` is the middle of the thing where it is now, `ground` between the holder's feet, and `left` 1 going to 0 as it is put away. */
  readonly draws: (bit: DrawsBit, held: Place, ground: Place, up: number, left: number) => void;
  readonly sound?: 'pageTurn' | 'coinPlink' | 'bellRung';
}

const EDGE = 0x241c2c;
const STILL: Place = { x: 0, y: 0 };
const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** A number of its own for each of a few, the same every time. */
const own = (index: number, salt: number): number => {
  const turned = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return turned - Math.floor(turned);
};

// -- the watering can --------------------------------------------------------

const POURS_FROM_MS = 180;
const POURS_FOR_MS = 1_150;
const DROP_MS = 300;
const DROP_EVERY_MS = 22;
/** The end of its spout, from its middle. */
const SPOUT: Place = { x: 8, y: -3 };

/** Beside them, from between their feet, and when each comes up. */
const FLOWERS = [
  { x: 13, y: 0, at: 520, petal: 0xf86878, heart: 0xffe070 },
  { x: 20, y: 3, at: 660, petal: 0xffffff, heart: 0xf8b830 },
  { x: 18, y: -5, at: 800, petal: 0xf8c840, heart: 0xd86820 },
  { x: 27, y: -1, at: 940, petal: 0xc890f8, heart: 0xffe070 },
  { x: 25, y: 5, at: 1_080, petal: 0xf890b8, heart: 0xffe070 },
] as const;

function waters(bit: DrawsBit, held: Place, ground: Place, up: number, left: number): void {
  for (const { x, y, at, petal, heart } of FLOWERS) {
    flower(bit, ground.x + x, ground.y + y, clamp01((up - at) / 260) * left, petal, heart);
  }
  for (let from = POURS_FROM_MS, index = 0; from < POURS_FROM_MS + POURS_FOR_MS; from += DROP_EVERY_MS, index += 1) {
    const share = (up - from) / DROP_MS;
    if (share < 0 || share > 1.35 || left < 1) {
      continue;
    }
    const lands = { x: ground.x + 11 + own(index, 1) * 19, y: ground.y - 5 + own(index, 2) * 10 };
    if (share <= 1) {
      const start = { x: held.x + SPOUT.x, y: held.y + SPOUT.y };
      const x = Math.round(start.x + (lands.x - start.x) * share);
      const y = Math.round(start.y - 6 * share + (lands.y - start.y + 6) * share * share);
      bit(x, y, 2, 3, 0x3880d8);
      bit(x, y, 1, 2, 0xd8f4ff);
    } else {
      // Where it lands it goes out sideways, two pixels of it.
      const out = share < 1.18 ? 1 : 2;
      bit(Math.round(lands.x) - out, Math.round(lands.y), 1, 1, 0xb0e4ff);
      bit(Math.round(lands.x) + out, Math.round(lands.y), 1, 1, 0xb0e4ff);
    }
  }
}

/** A shoot, a stalk and then the flower on it. */
function flower(bit: DrawsBit, x: number, y: number, grown: number, petal: number, heart: number): void {
  if (grown <= 0) {
    return;
  }
  const tall = Math.max(1, Math.round(5 * Math.min(1, grown * 1.6)));
  bit(x, y - tall, 1, tall, 0x287838);
  if (grown > 0.4) {
    bit(x - 1, y - 2, 1, 1, 0x48a848);
    bit(x + 1, y - 3, 1, 1, 0x48a848);
  }
  if (grown < 0.65) {
    return;
  }
  const top = y - tall - 2;
  const wide = grown < 0.85 ? 1 : 2;
  bit(x - wide - 1, top - 1, wide * 2 + 3, 3, EDGE);
  bit(x - 1, top - wide - 1, 3, wide * 2 + 3, EDGE);
  bit(x - wide, top, wide * 2 + 1, 1, petal);
  bit(x, top - wide, 1, wide * 2 + 1, petal);
  if (wide === 2) {
    bit(x - 1, top - 1, 3, 3, petal);
  }
  bit(x, top, 1, 1, heart);
}

// -- the library book --------------------------------------------------------

const PAGES = 7;
const PAGE_OUT_MS = 1_250;
/** Its sides as it turns over in the air. */
const PAGE_WIDE = [4, 3, 1, 3] as const;

function losesItsPages(bit: DrawsBit, held: Place, _ground: Place, up: number, left: number): void {
  for (let index = 0; index < PAGES; index += 1) {
    const share = (up - 160 - index * 55) / PAGE_OUT_MS;
    if (share <= 0 || share >= 1 || left < 1) {
      continue;
    }
    // Out in a fan, hanging there, and back between the covers.
    const angle = -Math.PI * (0.06 + (0.88 * index) / (PAGES - 1));
    const out = Math.sin(Math.PI * Math.min(1, share * 1.04)) ** 0.8 * (18 + own(index, 3) * 8);
    const sways = Math.sin(share * Math.PI * 5 + index) * 2;
    const x = Math.round(held.x + Math.cos(angle) * out * 1.25 + sways);
    const y = Math.round(held.y - 2 + Math.sin(angle) * out);
    const wide = PAGE_WIDE[Math.floor(share * 14 + index) % PAGE_WIDE.length];
    bit(x - Math.floor(wide / 2) - 1, y - 3, wide + 2, 7, EDGE);
    bit(x - Math.floor(wide / 2), y - 2, wide, 5, 0xfffcf0);
    if (wide >= 3) {
      bit(x - 1, y - 1, 2, 1, 0xb0a898);
      bit(x - 1, y + 1, 2, 1, 0xb0a898);
    }
  }
}

// -- the sack of feed --------------------------------------------------------

const GRAINS = 26;
const GRAIN_FALLS_MS = 420;
const GRAIN_EVERY_MS = 42;
const GRAIN_INKS = [0xf8d860, 0xe8b038, 0xfff0a8] as const;

function leaksGrain(bit: DrawsBit, held: Place, ground: Place, up: number, left: number): void {
  for (let index = 0; index < GRAINS; index += 1) {
    const since = up - 180 - index * GRAIN_EVERY_MS;
    if (since < 0) {
      continue;
    }
    // Out of the bottom corner nearest its side, clear of the face of whoever is under it.
    const side = index % 3 === 0 ? -1 : 1;
    const lands = { x: ground.x + side * (9 + own(index, 4) * 7), y: ground.y - 3 + own(index, 5) * 6 };
    const start = { x: held.x + side * 6, y: held.y + 5 };
    const share = Math.min(1, since / GRAIN_FALLS_MS);
    const hops = clamp01((since - GRAIN_FALLS_MS) / 200);
    const x = start.x + (lands.x - start.x) * share + side * 3 * hops;
    const y = start.y + (lands.y - start.y) * share * share - 4 * Math.sin(Math.PI * hops);
    if (left < 1 && own(index, 6) > left) {
      continue;
    }
    const [across, down] = [Math.round(x), Math.round(y)];
    bit(across, down + 1, 2, 1, 0x906018);
    bit(across, down, 2, 1, GRAIN_INKS[index % GRAIN_INKS.length]);
  }
}

// -- the ship's bell ---------------------------------------------------------

const SWING_MS = 520;
const SWINGS = 3;
const RING_MS = 620;

/** Which way it has swung, dying away: a pixel or two is all a hand's breadth of bell needs. */
function swings(up: number): Place {
  const share = up / (SWING_MS * SWINGS);
  return share <= 0 || share >= 1 ? STILL : { x: Math.round(Math.sin((up / SWING_MS) * Math.PI * 2) * 4 * (1 - share)), y: 0 };
}

function rings(bit: DrawsBit, held: Place, _ground: Place, up: number, left: number): void {
  for (let stroke = 0; stroke < SWINGS * 2; stroke += 1) {
    // A ring off whichever side it has just swung to.
    const side = stroke % 2 === 0 ? 1 : -1;
    const share = (up - SWING_MS * (0.25 + stroke / 2)) / RING_MS;
    if (share <= 0 || share >= 1 || left === 0) {
      continue;
    }
    const strength = (1 - share) * (1 - stroke / (SWINGS * 2 + 2)) * left;
    const reach = 11 + 15 * (1 - (1 - share) ** 2);
    for (let step = -4; step <= 4; step += 1) {
      const angle = step * 0.17;
      const x = Math.round(held.x + side * Math.cos(angle) * reach);
      const y = Math.round(held.y + Math.sin(angle) * reach);
      bit(x - (side > 0 ? 1 : 0), y, 2, 2, 0x906018, strength);
      bit(x, y, 1, 2, 0xfff0a0, strength);
    }
  }
}

// -- the champion's belt -----------------------------------------------------

const PAPERS = 44;
const PAPER_INKS = [0xf85858, 0xf8d030, 0x58a8f8, 0x78d870, 0xf890c8, 0xffffff] as const;

function paperComesDown(bit: DrawsBit, held: Place, ground: Place, up: number, left: number): void {
  for (let index = 0; index < PAPERS; index += 1) {
    const since = up - 60 - own(index, 7) * 520;
    if (since < 0 || (left < 1 && own(index, 8) > left)) {
      continue;
    }
    // Thrown up from either side of them, and then down as paper comes down.
    const side = index % 2 === 0 ? -1 : 1;
    const throwMs = 260;
    const thrown = Math.min(1, since / throwMs);
    const rises = 14 + own(index, 9) * 22;
    const lands = ground.y - 3 + own(index, 10) * 8;
    const pace = (26 + own(index, 11) * 16) / 1_000;
    const landsAt = throwMs + (lands - (held.y + 6 - rises)) / pace;
    const inTheAir = Math.min(since, landsAt);
    const y = held.y + 6 - rises * (1 - (1 - thrown) ** 2) + Math.max(0, inTheAir - throwMs) * pace;
    const x = held.x + side * (3 + thrown * (5 + own(index, 12) * 21)) + Math.sin(inTheAir / 170 + index) * 2;
    const flat = since >= landsAt || Math.floor(since / 90 + index) % 2 === 0;
    bit(Math.round(x), Math.round(y), flat ? 3 : 2, flat ? 2 : 3, PAPER_INKS[Math.floor(own(index, 15) * PAPER_INKS.length)]);
  }
  // And a gleam that goes across the plate of it, now and then.
  const gleam = (up % 1_700) / 260;
  if (gleam < 1 && left > 0) {
    const x = Math.round(held.x - 5 + gleam * 8);
    bit(x, held.y - 4, 1, 7, 0xffffff, 0.9 * left);
    bit(x + 1, held.y - 4, 1, 7, 0xffffff, 0.45 * left);
  }
}

// -- the case of coins -------------------------------------------------------

const COINS = 9;
const COIN_MS = 620;
const COIN_WIDE = [5, 3, 1, 3] as const;

function coinsJump(bit: DrawsBit, held: Place, _ground: Place, up: number, left: number): void {
  for (let index = 0; index < COINS; index += 1) {
    const share = (up - 140 - index * 85) / COIN_MS;
    if (share <= 0 || share >= 1 || left < 1) {
      continue;
    }
    // Up out of the top of it, and back in where it came from.
    const leans = (index % 2 === 0 ? 1 : -1) * (3 + own(index, 13) * 13);
    const x = Math.round(held.x + leans * Math.sin(Math.PI * share));
    const y = Math.round(held.y - 5 - (18 + own(index, 14) * 12) * 4 * share * (1 - share));
    const wide = COIN_WIDE[Math.floor(share * 12 + index) % COIN_WIDE.length];
    const half = Math.floor(wide / 2);
    bit(x - half - 1, y - 2, wide + 2, 5, 0x7c4c10);
    bit(x - half, y - 3, wide, 7, 0x7c4c10);
    bit(x - half, y - 2, wide, 5, 0xf8c030);
    bit(x - half, y - 2, 1, 4, 0xfff4b0);
  }
}

// -- the sun hat -------------------------------------------------------------

const HAT_WAITS_MS = 320;
const HAT_FALLS_MS = 900;
/** From over their head to on it, brim and all. */
const ON_TO_THEIR_HEAD = 11;

/** Down as a leaf comes down, from side to side, and on. */
function comesDownOnThem(up: number): Place {
  const share = clamp01((up - HAT_WAITS_MS) / HAT_FALLS_MS);
  const settles = up - HAT_WAITS_MS - HAT_FALLS_MS;
  const gives = settles > 0 && settles < 110 ? 1 : 0;
  return { x: Math.round(Math.sin(share * Math.PI * 3) * 6 * (1 - share)), y: Math.round(ON_TO_THEIR_HEAD * share * share) + gives };
}

function straws(bit: DrawsBit, held: Place, _ground: Place, up: number, left: number): void {
  const since = up - HAT_WAITS_MS - HAT_FALLS_MS;
  if (since < 0 || since > 420 || left < 1) {
    return;
  }
  // On: a puff of straw out from under the brim, both ways.
  const share = since / 420;
  for (const side of [-1, 1]) {
    for (let index = 0; index < 3; index += 1) {
      const out = 8 + (1 - (1 - share) ** 2) * (5 + index * 4);
      bit(Math.round(held.x + side * out), Math.round(held.y + 2 - index * 2 + share * share * 7), 2, 1, index === 1 ? 0xfff0a8 : 0xe8c060, 1 - share);
    }
  }
}

/** What each does, by the thing. Anything else is held up and shines, and that is all. */
export const THINGS_THAT_DO: Readonly<Record<string, Doing | undefined>> = {
  'watering-can': { draws: waters },
  'library-book': { draws: losesItsPages, sound: 'pageTurn' },
  'feed-sack': { draws: leaksGrain },
  'ships-bell': { moves: swings, draws: rings, sound: 'bellRung' },
  'champion-belt': { draws: paperComesDown },
  'coin-case': { draws: coinsJump, sound: 'coinPlink' },
  'sun-hat': { moves: comesDownOnThem, draws: straws },
};
