import { THINGS_TAKEN } from '../base/planetHeist';
import type { FilmSetting, FilmSheet } from './film';
import { standFollower } from './figures';
import { blank, chance, drawn, type Picture } from './pixels';
import type { Riding } from './planetShip';

/** The small stuff off the streets, drawn a pixel at a time: whatever is not nailed down, and some that is. */
export const STREET_THINGS: readonly Picture[] = [
  drawn(['..kkk..', '.krrrk.', 'krwrrrk', 'kkkwkkk', 'kwwwwsk', '.kwwsk.', '..kkk..'], { k: '#1a1626', r: '#e83a34', w: '#fdfaf4', s: '#b9b4c6' }),
  drawn(['kkkkkkkkkk', 'kaaaaaaaak', 'kabbbbbbak', 'kabaabbbak', 'kabbaabbak', 'kabbbaabak', 'kabbbbbbak', 'kaaaaaaaak', 'kkkkkkkkkk'], { k: '#33201c', a: '#c98d50', b: '#8a5735' }),
  drawn(['.kkk.', 'kyyyk', 'kywyk', 'kyyyk', '.kkk.', '..k..', '..g..', '..k..', '..g..', '..k..', '.kkk.'], { k: '#262338', g: '#575273', y: '#ffd66a', w: '#fffbe0' }),
  drawn(['kk..........kk', 'krrrrrrrrrrrrk', '.krwwwwwwwwrk.', '..krrrrrrrrk..', '...kkkkkkkk...'], { k: '#331a24', r: '#5878c8', w: '#f6e0b8' }),
  drawn(['kkkkkkkkk', 'kwwwwwwwk', 'kwrrwrrwk', 'kwwwwwwwk', 'kkkkkkkkk', '...kkk...', '...kkk...'], { k: '#3a2620', w: '#ecc994', r: '#8b4a33' }),
  drawn(['....k....', '..ktwtk..', '.ktwwttk.', 'kttwwtttk', 'kkkkkkkkk', '....g....', '....g....', '....g....'], { k: '#1c2c34', t: '#40b8a0', w: '#fff4e4', g: '#8d87a4' }),
  drawn(['.kkkkk.', 'kabbbak', 'kkkkkkk', 'kabbbak', 'kabbbak', 'kkkkkkk', '.kaaak.'], { k: '#2c1a1a', a: '#a86a42', b: '#83502f' }),
];

/** The pictures of the six things that matter. */
export const RING_SHEETS: readonly FilmSheet[] = THINGS_TAKEN.map(({ icon }) => ({ kind: 'icon', name: icon }));

/**
 * The ring with the town on it: its six things that matter at the places the
 * hall's ship has them (`base/planetHeist.ts`), and the streets' small stuff
 * strewn between.
 */
export function ringLoad(sheet: FilmSetting['sheet'], scale: number, strewn: number): Riding[] {
  const things: Riding[] = RING_SHEETS.map((wanted, index) => ({ picture: sheet(wanted), place: index / RING_SHEETS.length, scale }));
  const small: Riding[] = Array.from({ length: strewn }, (_thing, index) => ({
    picture: STREET_THINGS[index % STREET_THINGS.length],
    place: (index + 0.5) / strewn + (chance(index, 61) - 0.5) * 0.04,
    scale: scale * (0.55 + chance(index, 62) * 0.35),
    off: (chance(index, 63) - 0.5) * 0.42,
  }));
  return [...small, ...things];
}

/** The little girl's PIKACHU as he rides the ring, looking out: across it from the pinched L, so he comes round the front. */
const PIKACHU_RIDES = 7 / 12;
export const PIKACHU_SHEET = { kind: 'follower', species: 'pikachu' } as const satisfies FilmSheet;
export function pikachuRiding(sheet: FilmSetting['sheet'], scale = 1): Riding {
  const held = blank(32, 32);
  standFollower(held, sheet(PIKACHU_SHEET), 16, 30, { shadow: false });
  return { picture: held, place: PIKACHU_RIDES, scale };
}
