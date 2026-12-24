import { BASE_DOORS } from '../base/doors';
import { starsRound } from '../world/planetHat';
import type { FilmSetting } from './film';
import { exclaim, standFollower, stepping } from './figures';
import { bar, chance, glow, ink, layTurned, lerp, share, wash, type Picture } from './pixels';
import { TILE } from './tiles';

/**
 * The COIN CASE comes home: THE GAME CORNER's lights come on, its door goes, and out over
 * the street comes what was in it. TEAM PLANET's MEOWTH is sat there to see it. They had
 * that case all night, and "They never even opened it", as the ATTENDANT has just said. It
 * takes a moment to go in, and then it goes over backwards. No time of its own (`homecoming.ts`).
 */

const MEOWTH_SHEET = { kind: 'follower', species: 'meowth' } as const;

/** The door goes, it is seen, and over it goes. */
const DOOR_GOES = 2960;
const SEEN = 3340;
const OVER = 3650;
const KEELS_FOR = 150;
export const JACKPOT_GOES_IN = [2990, 3330] as const;

const STEP = BASE_DOORS.find(({ id }) => id === 'game-corner')!.returnTo;
const DOOR = { x: STEP.x * TILE + TILE / 2, y: STEP.y * TILE - 5 };
const SITS = { x: DOOR.x + 58, y: DOOR.y + 32 };
export const JACKPOT_LOOKS_AT = { x: DOOR.x + 14, y: DOOR.y + 14 };

const LINE = ink('#7c5410');
const SHADE = ink('#c89020');
const GOLD = ink('#f8d030');
const SHINE = ink('#fff4a8');
const LAMP = ink('#ffb83c');
const DUST = ink('#e8dcc0');
const SHADOW = ink('#140c22');
const COINS = 72;

/** A coin on its edge, as far round as it is; `x`, `y` is its middle. */
function coin(to: Picture, x: number, y: number, turn: number): void {
  const half = [3, 2, 1, 2][turn & 3];
  const [cx, cy] = [Math.round(x), Math.round(y)];
  bar(to, cx - half, cy - 2, half * 2, 5, LINE);
  bar(to, cx - half + 1, cy - 3, Math.max(1, half * 2 - 2), 7, LINE);
  if (half > 1) {
    bar(to, cx - half + 1, cy - 2, half * 2 - 2, 5, GOLD);
    bar(to, cx - half + 1, cy - 2, 1, 4, SHINE);
    bar(to, cx + half - 2, cy, 1, 3, SHADE);
  } else {
    bar(to, cx - 1, cy - 2, 1, 5, SHINE);
  }
}

/** And lying where it fell. */
function flat(to: Picture, x: number, y: number, glints: boolean): void {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  bar(to, cx - 2, cy - 2, 5, 4, LINE);
  bar(to, cx - 3, cy - 1, 7, 2, LINE);
  bar(to, cx - 2, cy - 1, 5, 1, glints ? SHINE : GOLD);
  bar(to, cx - 2, cy, 5, 1, SHADE);
  bar(to, cx - 1, cy - 1, glints ? 3 : 1, 1, SHINE);
}

interface Thrown {
  readonly at: number;
  readonly across: number;
  readonly up: number;
  readonly floor: number;
}
const FALLS = 1 / 1500;
/** Out of the door for as long as the film has left, most of them at once, and none on the ground round MEOWTH: gold on gold, it was lost in them. */
const THROWN: readonly Thrown[] = Array.from({ length: COINS }, (_coin, index) => ({
  at: DOOR_GOES + chance(index, 121) ** 1.6 * 900,
  across: (chance(index, 122) * 2 - 1) * 0.13,
  up: 0.13 + chance(index, 123) * 0.13,
  floor: DOOR.y + 8 + chance(index, 124) * 50,
})).filter((each) => {
  const { x, y } = flown(each, Infinity)!;
  return Math.abs(x - SITS.x - 5) > 26 || y < SITS.y - 22 || y > SITS.y + 8;
});

/** Where a coin has got to: down to the street, up off it once, and still. */
function flown({ at, across, up, floor }: Thrown, ms: number): { readonly x: number; readonly y: number; readonly lies: boolean } | null {
  const age = ms - at;
  if (age < 0) {
    return null;
  }
  const rise = floor - (DOOR.y - 8);
  // Up at `up`, and down again to the street: the later root of the fall.
  const lands = (up + Math.sqrt(up * up + 4 * FALLS * rise)) / (2 * FALLS);
  if (age < lands) {
    return { x: DOOR.x + across * age, y: DOOR.y - 8 - up * age + FALLS * age * age, lies: false };
  }
  const bounces = up * 0.45;
  const again = Math.min(age - lands, bounces / FALLS);
  return { x: DOOR.x + across * (lands + again * 0.6), y: floor - bounces * again + FALLS * again * again, lies: age - lands >= bounces / FALLS };
}

/** Drawn with `left`, `top` of the harbour at the picture's corner, over the place with its lights coming on. */
export function jackpot(sheet: FilmSetting['sheet'], { dark, evening }: { readonly dark: string; readonly evening: string }): (to: Picture, ms: number, left: number, top: number, lit: (x: number, y: number) => boolean) => void {
  const tinted = (colour: string, amount: number): Picture => {
    const from = sheet(MEOWTH_SHEET);
    const picture = { ...from, data: from.data.slice() };
    wash(picture, colour, amount);
    return picture;
  };
  const [inTheDark, inTheLight] = [tinted(dark, 1), tinted(evening, 0.3)];

  return (to, ms, left, top, lit) => {
    const [dx, dy] = [DOOR.x - left, DOOR.y - top];
    const since = ms - DOOR_GOES;
    if (since > 0) {
      // What is inside, down the step and over the street.
      const flickers = 0.85 + 0.15 * Math.sin(ms / 45);
      glow(to, dx, dy - 8, 26, SHINE, Math.min(1.1, since / 60) * flickers);
      glow(to, dx, dy + 14, 58, LAMP, Math.min(0.9, since / 160) * flickers);
    }
    const coins = THROWN.map((each) => ({ ...each, now: flown(each, ms) })).filter((each) => each.now !== null).sort((a, b) => a.floor - b.floor);
    const drawCoins = (nearer: boolean): void => {
      for (const { now, floor, at } of coins) {
        if (floor > SITS.y !== nearer) {
          continue;
        }
        const { x, y, lies } = now!;
        if (lies) {
          flat(to, x - left, floor - top, Math.floor((ms + at * 7) / 130) % 9 === 0);
        } else {
          coin(to, x - left, y - top - 3, Math.floor((ms + at) / 45));
        }
      }
    };
    drawCoins(false);

    const [mx, my] = [SITS.x - left, SITS.y - top];
    const cat = lit(SITS.x, SITS.y) ? inTheLight : inTheDark;
    if (ms < OVER) {
      const jumps = ms >= SEEN && ms < SEEN + 120 ? Math.round(Math.sin(share(ms, SEEN, SEEN + 120) * Math.PI) * 6) : 0;
      // Its feet go under it for a moment before the rest of it does.
      const shakes = ms > OVER - 140 ? (Math.floor(ms / 35) % 2) : 0;
      standFollower(to, cat, mx + shakes, my, { facing: 'left', step: ms < SEEN ? stepping(ms, 220) : 0, up: jumps });
      if (ms >= SEEN + 20) {
        exclaim(to, mx, my - 24 - jumps);
      }
    } else {
      // Backwards off its feet, and down on its back with them in the air.
      const over = share(ms, OVER, OVER + KEELS_FOR);
      bar(to, mx - 6, my, 16, 1, SHADOW);
      layTurned(to, cat, mx + lerp(0, 6, over), my - lerp(14, 1, over) - Math.sin(over * Math.PI) * 8, 1, over * Math.PI, { cut: { x: 32, y: 64, width: 32, height: 32 } });
      const puffs = ms - OVER - KEELS_FOR;
      if (puffs >= 0 && puffs < 220) {
        for (const side of [-1, 1]) {
          const size = Math.round((1 - puffs / 220) * 4);
          bar(to, Math.round(mx + 4 + side * (11 + puffs * 0.05)), my - size, size, size, DUST);
        }
      }
      if (puffs >= 0) {
        // Its head is at the far end of it now.
        for (const { x, y, behind } of starsRound(ms)) {
          const [sx, sy] = [Math.round(mx + 14 + x), Math.round(my - 13 + y)];
          bar(to, sx - 2, sy - 1, 5, 3, LINE);
          bar(to, sx - 1, sy - 2, 3, 5, LINE);
          bar(to, sx - 1, sy, 3, 1, behind ? SHADE : GOLD);
          bar(to, sx, sy - 1, 1, 3, behind ? SHADE : GOLD);
        }
      }
    }
    drawCoins(true);
  };
}
