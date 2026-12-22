import type { Film, FilmPainter } from './film';
import { HARBOUR_SHEETS, HARBOUR_SHOT_MS, HARBOUR_WORDS, openHarbourShot } from './harbourShot';
import { RING_SHEETS } from './loot';
import { blank } from './pixels';
import type { Riding } from './planetShip';
import { NAME_MS, openShipShot, POWER_MS } from './shipShot';
import { openTitleShot, PINCHED_AT, pinchedLetter, TITLE_SHEETS, TITLE_SHOT_MS, TITLE_WORDS } from './titleShot';

/** What the opening film is told: how long the title had been up, so the town goes on drifting from where it was. */
export interface RobberyTold {
  readonly titleMs: number;
}

/** Whose cry it is. */
const PIKACHU = 25;
/** The ship's own shot comes in part way down, out of the black the title went to. */
const SHIP_FROM = 480;
const SHIP_MS = 2000;
const HARBOUR_FROM = TITLE_SHOT_MS + SHIP_MS;
/** The first of the two is down. */
const LANDS_AT = 2020;
/** Once the bubble is up, and before the ship moves. */
const REHEARSED_FROM = 4000;

export const ROBBERY: Film<RobberyTold> = {
  id: 'robbery',
  lengthMs: HARBOUR_FROM + HARBOUR_SHOT_MS,
  needs: [...TITLE_SHEETS, ...RING_SHEETS, ...HARBOUR_SHEETS],
  sounds: [
    { atMs: 200, effect: 'planetLooms' },
    { atMs: 1620, effect: 'planetHums' },
    // They land, one and two; up goes the A, off goes the L, and in goes the N.
    { atMs: LANDS_AT, effect: 'landThud' },
    { atMs: 2220, effect: 'landThud' },
    { atMs: 2660, effect: 'ledgeHop' },
    { atMs: 3060, effect: 'spin' },
    { atMs: 3180, effect: 'planetHums' },
    { atMs: 3560, effect: 'landThud' },
    { atMs: 3860, effect: 'textAdvance' },
    // And at us, and there it is with the whole sky behind it.
    { atMs: 4700, effect: 'planetLooms' },
    { atMs: 5020, effect: 'diveRush' },
    { atMs: TITLE_SHOT_MS + POWER_MS - SHIP_FROM, effect: 'planetLights' },
    { atMs: TITLE_SHOT_MS + NAME_MS - SHIP_FROM, effect: 'planetName' },
    { atMs: HARBOUR_FROM + 160, effect: 'planetBeam' },
    { atMs: HARBOUR_FROM + 620, effect: 'planetBeam' },
    { atMs: HARBOUR_FROM + 860, effect: 'cry', species: PIKACHU },
    { atMs: HARBOUR_FROM + 1500, effect: 'planetBeam' },
    { atMs: HARBOUR_FROM + 2250, effect: 'planetLooms' },
    { atMs: HARBOUR_FROM + 2700, effect: 'cloudBreath' },
    { atMs: HARBOUR_FROM + 4200, effect: 'diveWind' },
    { atMs: HARBOUR_FROM + 5080, effect: 'firework' },
  ],
  // The title's own tune is still going. The first of them lands on it.
  music: () => [{ atMs: LANDS_AT, theme: 'robbery' }],
  words: [...TITLE_WORDS, 'TEAM PLANET', ...HARBOUR_WORDS],
  endsIn: 'picture',
  still: { atMs: 4400, holdMs: 2600 },
  open: (setting, told): FilmPainter => {
    const pinched: Riding = { picture: pinchedLetter(), place: PINCHED_AT, scale: 1 };
    const title = openTitleShot(setting, told?.titleMs ?? 20_000);
    const ship = openShipShot(setting, [pinched]);
    const harbour = openHarbourShot(setting, [pinched]);
    // The first frame of a shot costs a phone several of the ones after it, so
    // each is painted once out of sight while the title has nothing to do but be read.
    const unseen = blank(setting.width, setting.height);
    const rehearsals = [() => ship(unseen, SHIP_FROM), () => harbour.paint(unseen, 0), () => ship(unseen, SHIP_FROM + SHIP_MS - 1), () => harbour.paint(unseen, HARBOUR_SHOT_MS / 2)];
    return (screen, ms) => {
      harbour.prepare();
      if (ms > REHEARSED_FROM && ms < TITLE_SHOT_MS) {
        rehearsals.shift()?.();
      }
      if (ms < TITLE_SHOT_MS) {
        title(screen, ms);
      } else if (ms < HARBOUR_FROM) {
        ship(screen, ms - TITLE_SHOT_MS + SHIP_FROM);
      } else {
        harbour.paint(screen, ms - HARBOUR_FROM);
      }
    };
  },
};
