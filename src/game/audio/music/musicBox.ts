import type { AudioTheme, MusicStyle } from '../AudioManager';
import { MusicPlayer } from './MusicPlayer';
import { makeSamplesHere, makeSamplesInWorker } from './sampleMaker';
import type { Tune } from './score';
import { gettingOutTune, losingTune } from './tunes/after';
import { fightTune } from './tunes/fight';
import { homePocket, homeStrings, TOWN_PIECES } from './tunes/home';
import { hunterFightTune } from './tunes/hunterFight';
import { raidTune } from './tunes/raid';
import { teamPlanetPocket, teamPlanetStrings } from './tunes/teamPlanet';
import { titleTune } from './tunes/title';

/**
 * Everything the music needs, as one part of the game that is fetched the
 * first time a tune is going to be heard and never before: with the music
 * switched off or turned down to nothing, a player downloads none of it.
 */

type Tunes = Readonly<Record<AudioTheme, () => Tune>>;

/** The end of the story: the harbour's tune from its first bar, and nobody in the town missing from it. */
function withEverybody(home: Tune): Tune {
  const everybody = home.layers({ home: TOWN_PIECES });
  return { ...home, id: `${home.id}-ending`, comesBack: 'at the top', layers: () => everybody };
}

/** What both have: nobody was asked to choose between two of these. */
const EITHER = {
  title: titleTune,
  raid: raidTune,
  fight: fightTune,
  hunterFight: hunterFightTune,
  gettingOut: gettingOutTune,
  losing: losingTune,
};

/**
 * Which tune is which moment's, in each of the two ways they were written. The
 * captain's letter (`BACKGROUND_MUSIC`, `../AudioManager.ts`) is the one that
 * is played; the other goes, with the tunes only it has, once he has said it.
 */
const TUNES: Readonly<Record<MusicStyle, Tunes>> = {
  A: {
    ...EITHER,
    robbery: () => teamPlanetPocket('robbery'),
    teamPlanet: () => teamPlanetPocket(),
    home: homePocket,
    ending: () => withEverybody(homePocket()),
  },
  B: {
    ...EITHER,
    robbery: () => teamPlanetStrings('robbery'),
    teamPlanet: () => teamPlanetStrings(),
    home: homeStrings,
    ending: () => withEverybody(homeStrings()),
  },
};

const written = new Map<string, Tune>();

/** The tune for a moment, written out the first time it is asked for. */
export function tuneFor(theme: AudioTheme, style: MusicStyle): Tune {
  const key = `${style}:${theme}`;
  let tune = written.get(key);
  if (!tune) {
    tune = TUNES[style][theme]();
    written.set(key, tune);
  }
  return tune;
}

export function createMusicPlayer(context: AudioContext, out: AudioNode): MusicPlayer {
  const makeSample =
    typeof Worker === 'undefined'
      ? makeSamplesHere()
      : makeSamplesInWorker(() => new Worker(new URL('./sampleWorker.ts', import.meta.url), { type: 'module' }));
  return new MusicPlayer(context, out, makeSample);
}
