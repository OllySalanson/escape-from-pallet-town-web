import type { Tune } from '../../src/game/audio/music/score';
import { gettingOutTune, losingTune } from '../../src/game/audio/music/tunes/after';
import { fightTune } from '../../src/game/audio/music/tunes/fight';
import { homePocket, homeStrings } from '../../src/game/audio/music/tunes/home';
import { hunterFightTune } from '../../src/game/audio/music/tunes/hunterFight';
import { raidTune } from '../../src/game/audio/music/tunes/raid';
import { teamPlanetPocket, teamPlanetStrings } from '../../src/game/audio/music/tunes/teamPlanet';
import { titleTune } from '../../src/game/audio/music/tunes/title';

/** Every tune at every state worth measuring, and which of its parts carry the melody. */
export const ALL: readonly { id: string; make: () => Tune; melody: readonly string[]; state: Record<string, number> }[] = [
  { id: 'team-planet-a', make: teamPlanetPocket, melody: ['tune', 'tiptoe'], state: {} },
  { id: 'team-planet-b', make: teamPlanetStrings, melody: ['tune', 'tiptoe'], state: {} },
  { id: 'team-planet-b-robbery', make: () => teamPlanetStrings('robbery'), melody: ['tune', 'tiptoe'], state: {} },
  { id: 'home-a-0', make: homePocket, melody: ['tune'], state: { home: 0 } },
  { id: 'home-a-7', make: homePocket, melody: ['tune'], state: { home: 7 } },
  { id: 'home-a-14', make: homePocket, melody: ['tune'], state: { home: 14 } },
  { id: 'home-b-0', make: homeStrings, melody: ['tune'], state: { home: 0 } },
  { id: 'home-b-7', make: homeStrings, melody: ['tune'], state: { home: 7 } },
  { id: 'home-b-14', make: homeStrings, melody: ['tune'], state: { home: 14 } },
  { id: 'title', make: titleTune, melody: ['tune', 'tune on horn'], state: {} },
  { id: 'raid-start', make: raidTune, melody: ['breath'], state: { clock: 0, hunter: 0 } },
  { id: 'raid-end', make: raidTune, melody: ['breath'], state: { clock: 0.975, hunter: 0 } },
  { id: 'raid-over', make: raidTune, melody: ['breath'], state: { clock: 1, hunter: 0.5 } },
  { id: 'raid-hunted', make: raidTune, melody: ['breath'], state: { clock: 0.3, hunter: 1 } },
  { id: 'raid-planet', make: raidTune, melody: ['breath'], state: { clock: 0.2, hunter: 0, planet: 1 } },
  { id: 'raid-carry', make: raidTune, melody: ['breath'], state: { clock: 0.3, carry: 1 } },
  { id: 'raid-run', make: raidTune, melody: ['breath'], state: { clock: 0.3, hunter: 0.5, carry: 1 } },
  { id: 'raid-both', make: raidTune, melody: ['breath'], state: { clock: 0.975, hunter: 1 } },
  { id: 'fight', make: fightTune, melody: ['tune', 'tune on flute', 'tune low'], state: {} },
  { id: 'hunter-fight', make: hunterFightTune, melody: ['tune', 'tune breathing'], state: {} },
  { id: 'getting-out', make: gettingOutTune, melody: ['tune'], state: {} },
  { id: 'losing', make: losingTune, melody: ['tune'], state: {} },
];
