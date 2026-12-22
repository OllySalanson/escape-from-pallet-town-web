import { DEFAULT_RAID_PROGRESS } from '../save/SaveManager';
import { SHARED_CHARACTER_TEXTURE } from '../world/characterPresentation';
import { CALL_MS, CALL_SHEETS, CALL_SOUNDS, CALL_WORDS, openCurtainCall, type CallTold } from './curtainCall';
import type { Film, FilmPainter } from './film';
import { openOrbitShot, ORBIT_SHOT_MS, ORBIT_SOUNDS, ORBIT_WORDS } from './orbitShot';
import { HITS, HOMES, openSignShot, SIGN_SHEETS, SIGN_SHOT_MS, SIGN_SOUNDS, SIGN_WORDS } from './signShot';

/**
 * THE ENDING: the last thing taken has come home and been handed over, and
 * there is no ring left on the ship. How TEAM PLANET lose, PALLET TOWN with its
 * own name back, everybody in it, and where TEAM PLANET are now. It is the one
 * film that is let run on (`Film.finale`): a story fourteen raids long has
 * earned its credits, and any key still ends them.
 */

export type EndingTold = CallTold;

const CALL_FROM = SIGN_SHOT_MS;
const ORBIT_FROM = CALL_FROM + CALL_MS;

export const ENDING: Film<EndingTold> = {
  id: 'ending',
  finale: true,
  lengthMs: ORBIT_FROM + ORBIT_SHOT_MS,
  needs: [...SIGN_SHEETS, ...CALL_SHEETS],
  sounds: [
    ...SIGN_SOUNDS,
    ...CALL_SOUNDS.map((sound) => ({ ...sound, atMs: CALL_FROM + sound.atMs })),
    ...ORBIT_SOUNDS.map((sound) => ({ ...sound, atMs: ORBIT_FROM + sound.atMs })),
  ],
  // Theirs until the letter hits them. Then nothing, and the harbour's from its first bar as the name is whole again.
  music: () => [
    { atMs: 0, theme: 'teamPlanet' },
    { atMs: HITS, theme: null },
    { atMs: HOMES[0], theme: 'ending' },
  ],
  words: [...SIGN_WORDS, ...CALL_WORDS, ...ORBIT_WORDS],
  endsIn: 'black',
  still: { atMs: CALL_FROM + CALL_MS - 700, holdMs: 3600 },
  open: (setting, told): FilmPainter => {
    const sign = openSignShot(setting);
    const call = openCurtainCall(setting, told ?? { progress: DEFAULT_RAID_PROGRESS, player: SHARED_CHARACTER_TEXTURE, name: null, partner: null });
    const orbit = openOrbitShot(setting);
    return (screen, ms) => {
      if (ms < CALL_FROM) {
        call.prepare();
        sign(screen, ms);
      } else if (ms < ORBIT_FROM) {
        orbit.prepare();
        call.paint(screen, ms - CALL_FROM);
      } else {
        orbit.paint(screen, ms - ORBIT_FROM);
      }
    };
  },
};
