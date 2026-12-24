import { DAY_CARE_KEEPER, FEED_SACK_FOOT, FEED_SACK_FRAME, FEED_SACK_STANDS, PEN_RESIDENTS, munching } from '../base/dayCarePen';
import { PLANET_TUG_CELL } from '../world/planetTug';
import type { FilmSetting } from './film';
import { standFollower, standPerson, stepping, type Facing } from './figures';
import { bar, chance, clamp, easeOut, ink, lay, layTurned, lerp, share, smooth, wash, type Picture } from './pixels';
import { TILE } from './tiles';

/**
 * The FEED SACK comes home: the DAY-CARE MAN heaves it over his fence as the light comes
 * down on his pen, it bursts, and the two he keeps are at it before the dust is down.
 * DIGLETT goes under the grass to get there. It is what he has just said ("The little
 * ones will eat tonight"), seen, and it takes no time of its own (`homecoming.ts`).
 */

export const FEED_SACK_SHEET = { kind: 'feed-sack' } as const;
const KEEPER_SHEET = { kind: 'person', design: DAY_CARE_KEEPER.design } as const;
const DIGLETT_SHEET = { kind: 'follower', species: 'diglett' } as const;
const ODDISH_SHEET = { kind: 'follower', species: 'oddish' } as const;
export const SACK_HOME_SHEETS = [FEED_SACK_SHEET, KEEPER_SHEET, DIGLETT_SHEET, ODDISH_SHEET] as const;

/** It leaves his hands, it is down, and they have got to it. */
const HEAVED = 2870;
const DOWN = 3170;
const DIVES_FOR = 80;
const THERE = DOWN + 330;
/** The camera goes in on the pen as they run, to twice the size: on a phone the two of them are no bigger than a letter. */
const GOES_IN = [DOWN + 20, THERE + 10] as const;
const LOOKS_AT = { x: FEED_SACK_FOOT.x - 12, y: FEED_SACK_FOOT.y + 6 };

const CELL = PLANET_TUG_CELL;
const cellOf = (frame: number) => ({ x: frame * CELL, y: 0, width: CELL, height: CELL });
const HIS_FEET = { x: DAY_CARE_KEEPER.position.x * TILE + TILE / 2, y: (DAY_CARE_KEEPER.position.y + 1) * TILE - 4 };
/** The middle of the sack, over his head, and as it comes down. */
const IN_HIS_HANDS = { x: HIS_FEET.x + 1, y: HIS_FEET.y - 33 };
const COMES_DOWN_AT = { x: FEED_SACK_FOOT.x, y: FEED_SACK_FOOT.y - 9 };
const THROWN_HIGH = 34;

const SHADOW = ink('#140c22');
const FEED = ['#c08818', '#f8d030', '#f8e8b0'].map(ink);
const SOIL = ['#4c3020', '#70482c', '#a07048'].map(ink);
const DUST = ink('#e8dcc0');
const MOUNDS = 14;

/** The DIGLETT's picture down to its hole, and the hole. */
const HOLE_FROM = 25;
const FOLLOWER_CELL = 32;
const FOLLOWER_FEET = 30;
const FACING_ROW: Readonly<Record<Facing, number>> = { down: 0, up: 1, left: 2, right: 3 };

/** Where one of them eats, by its feet. */
const eats = (species: 'diglett' | 'oddish') => {
  const { home, facing } = PEN_RESIDENTS.find((each) => each.species === species)!;
  return { x: home.x * TILE + TILE / 2, y: (home.y + 1) * TILE - 1, facing, towards: facing === 'left' ? -1 : 1 };
};
/** And where they were waiting for it, at the front of the pen. */
const WAITS = { oddish: { x: FEED_SACK_FOOT.x - 13, y: FEED_SACK_FOOT.y + 28 }, diglett: { x: FEED_SACK_FOOT.x + 14, y: FEED_SACK_FOOT.y + 28 } } as const;

/**
 * Drawn with `left`, `top` of the harbour at the picture's corner. `lit` is whether the
 * light has got as far as a spot of the harbour, and `dark` what everything is until it has.
 */
export function sackHome(
  sheet: FilmSetting['sheet'],
  { dark, evening }: { readonly dark: string; readonly evening: string },
): (to: Picture, ms: number, left: number, top: number, lit: (x: number, y: number) => boolean) => void {
  const inBoth = (from: Picture): { readonly dark: Picture; readonly lit: Picture } => {
    const tinted = (colour: string, amount: number): Picture => {
      const picture = { ...from, data: from.data.slice() };
      wash(picture, colour, amount);
      return picture;
    };
    // Whoever it is about has more of the light on them than the grass has: a dark ODDISH is lost on it.
    return { dark: tinted(dark, 1), lit: tinted(evening, 0.3) };
  };
  const [sack, keeper, diglett, oddish] = SACK_HOME_SHEETS.map((each) => inBoth(sheet(each)));
  const [moleEats, weedEats] = [eats('diglett'), eats('oddish')];

  return (to, ms, left, top, lit) => {
    const seen = (both: { readonly dark: Picture; readonly lit: Picture }, x: number, y: number): Picture => (lit(x, y) ? both.lit : both.dark);
    const since = ms - DOWN;

    // --- him, with it over his head, and then his hands empty
    const [hx, hy] = [HIS_FEET.x - left, HIS_FEET.y - top];
    const heaves = ms >= HEAVED && ms < HEAVED + 140 ? 3 : 0;
    standPerson(to, seen(keeper, HIS_FEET.x, HIS_FEET.y), hx, hy, { facing: 'right', up: heaves });

    /** The DIGLETT, this much of it out of the ground, and the ring of what it came up through. */
    const mole = (x: number, y: number, facing: Facing, out: number, step: number): void => {
      const picture = seen(diglett, x + left, y + top);
      const from = { x: (step % 2) * FOLLOWER_CELL, y: FACING_ROW[facing] * FOLLOWER_CELL };
      const sunk = Math.round((1 - out) * 14);
      if (HOLE_FROM + 1 - sunk > 0) {
        lay(to, picture, x - FOLLOWER_CELL / 2, y - FOLLOWER_FEET + sunk, { cut: { ...from, width: FOLLOWER_CELL, height: HOLE_FROM + 1 - sunk } });
      }
      lay(to, picture, x - FOLLOWER_CELL / 2, y - FOLLOWER_FEET + HOLE_FROM, { cut: { x: from.x, y: from.y + HOLE_FROM, width: FOLLOWER_CELL, height: FOLLOWER_CELL - HOLE_FROM } });
    };

    // --- the sack: over the fence, down, and open
    if (since < 60) {
      const gone = share(ms, HEAVED, DOWN);
      const [x, y] = [lerp(IN_HIS_HANDS.x, COMES_DOWN_AT.x, gone) - left, lerp(IN_HIS_HANDS.y, COMES_DOWN_AT.y, gone) - Math.sin(gone * Math.PI) * THROWN_HIGH - top];
      if (gone > 0 && gone < 1) {
        const ground = Math.round(lerp(HIS_FEET.y, FEED_SACK_FOOT.y, gone) - top);
        bar(to, Math.round(x) - 8, ground - 1, 16, 2, SHADOW);
      }
      const weighs = gone === 0 ? Math.round(share(ms, HEAVED - 110, HEAVED - 20) * 3) : 0;
      layTurned(to, seen(sack, x + left, FEED_SACK_FOOT.y), x, y + weighs + (since >= 0 ? 2 : 0), 1, gone * Math.PI * 2, { cut: cellOf(0) });
    } else {
      const settles = since < 160 ? 3 - Math.round(easeOut(share(since, 60, 160)) * 3) : 0;
      lay(to, seen(sack, FEED_SACK_FOOT.x, FEED_SACK_FOOT.y), FEED_SACK_FOOT.x - FEED_SACK_STANDS.x - left, FEED_SACK_FOOT.y - FEED_SACK_STANDS.y - top - settles, { cut: cellOf(FEED_SACK_FRAME) });
    }

    // --- the two of them: beside themselves, off, and at it
    const eating = ms - THERE;
    if (since < 0) {
      const facing = ms < HEAVED + 130 ? 'left' : 'up';
      const hops = (who: number): number => Math.round(4 * Math.abs(Math.sin(ms / 85 + who)));
      standFollower(to, seen(oddish, WAITS.oddish.x, WAITS.oddish.y), WAITS.oddish.x - left, WAITS.oddish.y - top, { facing, step: stepping(ms, 80), up: hops(0) });
      mole(WAITS.diglett.x - left, WAITS.diglett.y - top, facing, 1 - hops(1) * 0.08, stepping(ms, 80));
    } else {
      const runs = share(since, 60, THERE - DOWN);
      const [ox, oy] = [Math.round(lerp(WAITS.oddish.x, weedEats.x, runs) - left), Math.round(lerp(WAITS.oddish.y, weedEats.y, runs) - top)];
      if (runs < 1) {
        // It jumps out of its skin, and then it runs.
        const up = runs === 0 ? Math.round(Math.sin(share(since, 0, 60) * Math.PI) * 6) : Math.round(5 * Math.abs(Math.sin(runs * Math.PI * 2)));
        standFollower(to, seen(oddish, ox + left, oy + top), ox, oy, { facing: 'up', step: stepping(ms, 50), up });
      } else {
        const { towards, down } = munching(eating);
        standFollower(to, seen(oddish, ox + left, oy + top), ox + towards * weedEats.towards, oy + down, { facing: weedEats.facing, step: stepping(ms, 160) });
      }
      // Under it goes, and the grass goes up in a ridge with it at the front.
      const ridge = Array.from({ length: MOUNDS }, (_mound, mound) => {
        const along = mound / MOUNDS;
        const came = since - lerp(DIVES_FOR, THERE - DOWN - 50, along);
        const stray = Math.round(chance(mound, 65) * 2) - 1;
        return { came, stray, x: Math.round(lerp(WAITS.diglett.x, moleEats.x, along) - left), y: Math.round(lerp(WAITS.diglett.y, moleEats.y, along) - top), high: came < 60 ? 2 : 0 };
      }).filter(({ came }) => came >= 0 && came < 420);
      for (const { x, y, stray, high, came } of ridge) {
        const thins = came > 320 ? 2 : 0;
        bar(to, x - 3 + stray + thins, y - 1 - high, 6 - thins, 3 + high, SOIL[0]);
      }
      for (const { x, y, stray, high, came } of ridge) {
        bar(to, x - 2 + stray, y - 1 - high, came > 320 ? 2 : 4, 2 + high, SOIL[1]);
      }
      for (const [mound, { x, y, stray, high }] of ridge.entries()) {
        if (mound % 2 === 0) {
          bar(to, x - 2 + stray + (mound % 4), y - 1 - high, 2, 1, SOIL[2]);
        }
      }
      if (since < DIVES_FOR) {
        mole(WAITS.diglett.x - left, WAITS.diglett.y - top, 'up', 1 - since / DIVES_FOR, 0);
      } else if (ms >= THERE - 60) {
        const out = easeOut(share(ms, THERE - 60, THERE + 20));
        const { towards, down } = munching(eating + 210);
        const nods = out === 1 ? { x: towards * moleEats.towards, y: down } : { x: 0, y: 0 };
        mole(moleEats.x - left + nods.x, moleEats.y - top + nods.y, moleEats.facing, out, stepping(ms, 160));
      }
    }

    // --- what comes out of the sack as it lands, and out of the sides of their mouths
    const flies = (index: number, age: number, lasts: number, fromX: number, fromY: number, speed: number, lean: number, floor: number): void => {
      if (age < 0 || age > lasts) {
        return;
      }
      const across = (chance(index, 61) * 2 - 1 + lean) * speed;
      const x = fromX + across * age;
      const y = Math.min(floor, fromY - (0.09 + chance(index, 62) * 0.1) * age + (age * age) / 2600);
      const size = chance(index, 63) > 0.6 ? 2 : 1;
      bar(to, Math.round(x - left), Math.round(y - top), size, size, FEED[Math.floor(chance(index, 64) * 3)]);
    };
    for (let index = 0; index < 34; index += 1) {
      flies(index, since - 30, 520, FEED_SACK_FOOT.x, FEED_SACK_FOOT.y - 12, 0.1, 0, FEED_SACK_FOOT.y + 1 + (index % 4));
    }
    if (since >= 0 && since < 260) {
      for (const side of [-1, 1]) {
        for (let puff = 0; puff < 3; puff += 1) {
          const size = Math.round((1 - since / 260) * (5 - puff));
          bar(to, Math.round(FEED_SACK_FOOT.x + side * (12 + puff * 3 + since * 0.07) - left - size / 2), Math.round(FEED_SACK_FOOT.y - puff * 2 - since * 0.02 - top - size / 2), size, size, DUST);
        }
      }
    }
    if (eating > 0) {
      for (const [who, { x, y, towards }] of [weedEats, moleEats].entries()) {
        for (let bite = Math.max(0, Math.floor(eating / 120) - 3); bite <= Math.floor(eating / 120); bite += 1) {
          flies(100 + bite * 2 + who, eating - bite * 120, 300, x + towards * 8, y - 6, 0.05, -towards * 0.4, y + 1);
        }
      }
    }
  };
}

/** The camera going in on the pen, `ms` into the film: the picture as it is painted, drawn again nearer. */
export function nearThePen(to: Picture, ms: number, left: number, top: number): void {
  const near = smooth(share(ms, ...GOES_IN));
  if (near === 0) {
    return;
  }
  const { width, height } = to;
  const from = to.data.slice();
  const [across, down] = [width * (1 - near / 2), height * (1 - near / 2)];
  const x0 = clamp(Math.round(near * (LOOKS_AT.x - left - width / 4)), 0, width - across);
  const y0 = clamp(Math.round(near * (LOOKS_AT.y - top - height / 4)), 0, height - down);
  const columns = Int32Array.from({ length: width }, (_column, x) => Math.floor(x0 + ((x + 0.5) * across) / width));
  for (let y = 0, at = 0; y < height; y += 1) {
    const row = Math.floor(y0 + ((y + 0.5) * down) / height) * width;
    for (let x = 0; x < width; x += 1, at += 1) {
      to.data[at] = from[row + columns[x]];
    }
  }
}
