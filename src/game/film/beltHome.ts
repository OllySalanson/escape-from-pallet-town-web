import { BELT_HOOK } from '../base/championBelt';
import type { FilmSetting } from './film';
import { standPerson } from './figures';
import { bar, chance, glow, ink, lay, layTurned, share, wash, type Picture } from './pixels';

/**
 * The CHAMPION BELT comes home: the light comes down on THE BATTLE ARENA, and its black
 * belts have the player off their feet and up in the air: once, twice and so nearly there,
 * and the third time right past the hook over the door, with the belt left on it. "Put it back on its hook,
 * champ!", as the RECEPTIONIST has just said. No time of its own (`homecoming.ts`).
 */

const BLACK_BELT_SHEET = { kind: 'person', design: 'black-belt' } as const;
export const BELT_SHEET = { kind: 'icon', name: 'champion-belt' } as const;
export const BELT_HOME_SHEETS = [BLACK_BELT_SHEET, BELT_SHEET] as const;

/** Each time they go up: from when, for how long and how high. The second is just short of the hook, and the third is over it. */
const THROWS = [
  { at: 2880, for: 290, high: 11 },
  { at: 3230, for: 350, high: 21 },
  { at: 3650, for: 470, high: 47 },
  { at: 4180, for: 330, high: 22 },
] as const;
export const BELT_GOES_IN = [2960, 3380] as const;

/** Where they are caught, on their back across four pairs of hands. */
const CAUGHT = { x: BELT_HOOK.x, y: BELT_HOOK.y + 38 };
/** How far over their middle they hold the belt. */
const HELD_UP = 12;
/** On the third way up, as what they are holding goes by the hook. */
const HUNG_AT = THROWS[2].at + (THROWS[2].for * (1 - Math.sqrt(1 - (CAUGHT.y - BELT_HOOK.y - HELD_UP) / THROWS[2].high))) / 2;
export const BELT_LOOKS_AT = { x: BELT_HOOK.x, y: BELT_HOOK.y + 20 };
/** The ones behind face out of the picture and are drawn first; the two in front have their backs to it. */
const CATCHERS = [
  { x: -13, y: 8, facing: 'right' },
  { x: 13, y: 8, facing: 'left' },
  { x: -10, y: 24, facing: 'up' },
  { x: 10, y: 24, facing: 'up' },
] as const;

const SHINE = ink('#fff4a8');
const GOLD = ink('#f8d030');
const SHADOW = ink('#140c22');
const RAYS = 12;

/** How far up they are, and how far round. */
function thrown(ms: number): { readonly up: number; readonly turn: number; readonly going: number } {
  const now = THROWS.findIndex((each) => ms >= each.at && ms < each.at + each.for);
  if (now < 0) {
    return { up: 0, turn: 0, going: -1 };
  }
  const { at, for: lasts, high } = THROWS[now];
  const along = (ms - at) / lasts;
  // Right round once their hands are free of it.
  return { up: Math.round(4 * high * along * (1 - along)), turn: now === 2 ? share(along, 0.25, 0.95) * Math.PI * 2 : 0, going: now };
}

/** Drawn with `left`, `top` of the harbour at the picture's corner, over the place with its lights coming on. */
export function beltHome(sheet: FilmSetting['sheet'], player: string, { dark, evening }: { readonly dark: string; readonly evening: string }): (to: Picture, ms: number, left: number, top: number, lit: (x: number, y: number) => boolean) => void {
  const tinted = (from: Picture, colour: string, amount: number): Picture => {
    const picture = { ...from, data: from.data.slice() };
    wash(picture, colour, amount);
    return picture;
  };
  const [champion, blackBelt] = [sheet({ kind: 'player', textureKey: player }), sheet(BLACK_BELT_SHEET)];
  const night = [tinted(champion, dark, 1), tinted(blackBelt, dark, 1)] as const;
  const day = [tinted(champion, evening, 0.25), tinted(blackBelt, evening, 0.4)] as const;
  const belt = sheet(BELT_SHEET);

  return (to, ms, left, top, lit) => {
    const [you, them] = lit(CAUGHT.x, CAUGHT.y) ? day : night;
    const [hx, hy] = [BELT_HOOK.x - left, BELT_HOOK.y - top];
    const since = ms - HUNG_AT;
    if (since >= 0) {
      glow(to, hx, hy, 30, GOLD, Math.min(1, since / 60) * (0.75 + 0.25 * Math.sin(ms / 70)));
      lay(to, belt, hx - 8, hy - 8);
      const flies = share(since, 0, 260);
      if (flies < 1) {
        for (let ray = 0; ray < RAYS; ray += 1) {
          const angle = (ray / RAYS) * Math.PI * 2 + chance(ray, 141) * 0.3;
          const out = 11 + flies * (20 + chance(ray, 142) * 16);
          bar(to, Math.round(hx + Math.cos(angle) * out), Math.round(hy + Math.sin(angle) * out * 0.8), 2, 2, ray % 2 === 0 ? SHINE : GOLD);
        }
      }
    }

    const { up, turn, going } = thrown(ms);
    const [px, py] = [CAUGHT.x - left, CAUGHT.y - top];
    const hands = going < 0 ? 0 : Math.max(0, 5 - Math.round(up / 3));
    const stands = (nearer: boolean): void => {
      CATCHERS.forEach(({ x, y, facing }, index) => {
        if ((facing === 'up') === nearer) {
          // Up on their toes as they throw, and hopping while they wait.
          const hops = going < 0 ? 0 : Math.max(hands, Math.round(Math.abs(Math.sin((ms + index * 60) / 95)) * 3));
          standPerson(to, them, px + x, py + y, { facing, up: hops, step: up > 8 ? 1 + (index % 2) * 2 : 0 });
        }
      });
    };
    bar(to, px - 7, py + 14, 14, 2, SHADOW);
    stands(false);
    // On their back, head to the left, and what they are holding on top of them.
    layTurned(to, you, px, py - up, 1, -Math.PI / 2 - turn, { cut: { x: 0, y: 0, width: 16, height: 32 } });
    if (since < 0) {
      lay(to, belt, px - 8, py - up - HELD_UP - 8);
    }
    stands(true);
  };
}
