/**
 * What a foe's choice of move does to a fight, kind by kind.
 *
 *   npx vite-node tools/trainers/wastedTurns.mts [-- --fights=100 --each]
 *
 * Plays `--fights` of every kind of fight in the vale out over the real engine
 * (`trainerMeasure.ts`: the player throws its best hit, or LEECH SEED where that is
 * worth a turn, and never switches before a faint) and prints, for each kind: how often the player wins, how long the
 * fight is, and how many of the foe's turns were **wasted** - spent on a move
 * that did nothing ("won't go lower!", "doesn't affect") or on the same
 * makes-you-worse move twice running. Run it on both sides of a change to
 * `movesWorthATurn` and `drawMove` in `trainerAi.ts`. `--each` prints every fight of a kind.
 *
 * `docs/screens/no-wasted-turns/` is what it said on 22 Dec 2026.
 */
import { BLACK_BELTS, beltFoe, foeTrainer } from '../../src/game/arena/classes';
import { DOJO_REFERENCE_TEAMS } from '../../src/game/arena/arenaReferences';
import { Pokemon } from '../../src/game/pokemon';
import type { BattleEvent, TrainerBattle } from '../../src/game/pokemon/battle/battleEngine';
import type { WeatherId } from '../../src/game/pokemon/battle/weather';
import { MoveCategory, targetsTheOtherSide, type MoveBase } from '../../src/game/pokemon/MoveBase';
import { MOVE_CATALOGUE } from '../../src/game/pokemon/moveCatalogue';
import { getSpeciesById } from '../../src/game/pokemon/species';
import { districtsForMap, weatherAt } from '../../src/game/world/districts';
import { createHunterTrainer, DEFAULT_HUNTER_TUNING, hunterTiersFor } from '../../src/game/world/hunter';
import { GIOVANNI, HUNTER_RIVALS, type HunterRivalId } from '../../src/game/world/hunters';
import { trainersOn } from '../../src/game/world/mapTrainers';
import { partyOf, playTrainerBattle, type MeasuredParty } from '../../src/game/world/trainerMeasure';
import { trainersForContract } from '../../src/game/world/trainers';

const argument = (name: string, fallback: number): number =>
  Number(process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1] ?? fallback);
const FIGHTS = argument('fights', 100);
const EACH = process.argv.includes('--each');
const STARTERS = ['bulbasaur', 'charmander', 'squirtle'] as const;

interface Fight {
  readonly name: string;
  readonly party: MeasuredParty;
  readonly trainer: () => TrainerBattle;
  readonly weather?: WeatherId | null;
  readonly potions?: number;
}

const MOVES = new Map<string, MoveBase>(Object.values(MOVE_CATALOGUE).map((move) => [move.name, move]));
const makesYouWorse = (move: MoveBase | undefined): boolean =>
  move !== undefined && move.category === MoveCategory.Status && targetsTheOtherSide(move.target) && move.effects.weather === undefined;

/** The foe's moves in one turn's events, and which of them were wasted. */
const wastedIn = (events: readonly BattleEvent[], last: Map<string, string>): { moves: number; nothing: number; again: number } => {
  let moves = 0;
  let nothing = 0;
  let again = 0;
  events.forEach((event, index) => {
    if (event.type !== 'used-move' || event.user !== 'enemy') {
      return;
    }
    moves += 1;
    const after: BattleEvent[] = [];
    for (let next = index + 1; next < events.length && events[next].type !== 'used-move'; next += 1) {
      after.push(events[next]);
    }
    if (after.some((said) => said.type === 'stat-capped' || said.type === 'status-already' || said.type === 'heal-failed'
      || (said.type === 'effectiveness' && said.multiplier === 0))) {
      nothing += 1;
    } else if (makesYouWorse(MOVES.get(event.move)) && last.get(event.name) === event.move) {
      again += 1;
    }
    last.set(event.name, event.move);
  });
  return { moves, nothing, again };
};

const newcomers = (level: number): readonly MeasuredParty[] =>
  STARTERS.map((starter) => partyOf(`${starter} ${level}`, [starter, level]));
const TEAM = partyOf('a team of three', ['charmeleon', 16], ['pidgeotto', 18], ['pikachu', 14]);
const vale = trainersOn('greystone-vale');
const asRival = (rivalId: HunterRivalId, enraged: boolean) => (party: MeasuredParty) => (): TrainerBattle =>
  createHunterTrainer(hunterTiersFor(rivalId).at(-1)!.startsAtMs, enraged, { ...DEFAULT_HUNTER_TUNING, rivalId }, party.build());

/** Every kind and level the vale's tall grass holds, once each. */
const inTheGrass = new Map(
  districtsForMap('greystone-vale').flatMap((district) =>
    (district.encounters?.entries ?? []).map((entry) => [`${entry.speciesId} ${entry.maxLevel}`, entry] as const),
  ),
);
const wild: Fight[] = [...inTheGrass].flatMap(([name, entry]) =>
  newcomers(8).map((party) => ({
    name,
    party,
    trainer: () => ({ id: 'wild', name: 'WILD', party: [new Pokemon(getSpeciesById(entry.speciesId)!, entry.maxLevel)] }),
  })),
);
const roadside = (contract: string | undefined, level: number, potions: number): Fight[] =>
  trainersForContract(vale.filter((each) => each.bossId === undefined && each.trainer.ai === undefined), contract).flatMap((each) =>
    newcomers(level).map((party) => ({
      name: each.trainer.name,
      party,
      trainer: () => each.trainer,
      weather: weatherAt(each.mapId, each.position),
      potions,
    })),
  );
const hunters = (enraged: boolean): Fight[] =>
  HUNTER_RIVALS.flatMap((rival) =>
    [...newcomers(10), TEAM].map((party) => ({ name: rival.name, party, trainer: asRival(rival.id, enraged)(party) })),
  );
/** A starter and two catches made before a gym, at the foes' own level: the teams a gym is a real fight for. */
const gymTeams = (level: number): readonly MeasuredParty[] =>
  STARTERS.map((starter) => partyOf(`${starter}, pikachu, psyduck ${level}`, [starter, level], ['pikachu', level], ['psyduck', level]));
const gyms: Fight[] = vale
  .filter((each) => each.trainer.ai === 'gym')
  .flatMap((each) =>
    gymTeams(Math.max(...each.trainer.party.map((pokemon) => pokemon.level))).map((party) => ({
      name: each.trainer.name,
      party,
      trainer: () => each.trainer,
      weather: weatherAt(each.mapId, each.position),
    })),
  );
const belts: Fight[] = BLACK_BELTS.flatMap((belt) =>
  DOJO_REFERENCE_TEAMS.map((party) => ({ name: belt.name, party, trainer: () => foeTrainer(beltFoe(belt), 3) })),
);

const KINDS: readonly (readonly [string, readonly Fight[]])[] = [
  ['Wild, tall grass, a starter at 8', wild],
  ['Roadside trainers, first job, a starter at 5', roadside('standing-0-greystone-vale', 5, 3)],
  ['Roadside trainers after that, a starter at 8', roadside(undefined, 8, 3)],
  ['Rivals, their best rung', hunters(false)],
  ['Rivals once the clock has run out', hunters(true)],
  ['GIOVANNI', [...newcomers(10), TEAM].map((party) => ({ name: 'GIOVANNI', party, trainer: asRival(GIOVANNI.id, false)(party) }))],
  ['MISTY, KOGA and their trainers', gyms],
  ["THE BATTLE ARENA's black belts", belts],
];

console.log(`${'kind'.padEnd(48)}${'fights'.padStart(8)}${'won'.padStart(6)}${'turns'.padStart(7)}${'longest'.padStart(9)}${'did nothing'.padStart(13)}${'same again'.padStart(12)}`);
for (const [kind, fights] of KINDS) {
  const total = { fights: 0, won: 0, turns: 0, longest: 0, moves: 0, nothing: 0, again: 0 };
  const rows: string[] = [];
  const line = (name: string, sum: typeof total): string =>
    `${name.padEnd(48)}${String(sum.fights).padStart(8)}${`${Math.round((sum.won / sum.fights) * 100)}%`.padStart(6)}${(sum.turns / sum.fights).toFixed(1).padStart(7)}${String(sum.longest).padStart(9)}${`${((sum.nothing / sum.moves) * 100).toFixed(1)}%`.padStart(13)}${`${((sum.again / sum.moves) * 100).toFixed(1)}%`.padStart(12)}`;
  for (const fight of fights) {
    const own = { fights: 0, won: 0, turns: 0, longest: 0, moves: 0, nothing: 0, again: 0 };
    for (let round = 0; round < FIGHTS; round += 1) {
      const last = new Map<string, string>();
      const result = playTrainerBattle(fight.party.build(), fight.trainer(), 0x51ede + round * 7919, fight.weather ?? null, fight.potions ?? 0, fight.party.plan,
        (_before, events) => {
          const wasted = wastedIn(events, last);
          own.moves += wasted.moves;
          own.nothing += wasted.nothing;
          own.again += wasted.again;
        });
      own.fights += 1;
      own.won += result.won ? 1 : 0;
      own.turns += result.turns;
      own.longest = Math.max(own.longest, result.turns);
    }
    rows.push(line(`   ${fight.name} v ${fight.party.name}`, own));
    for (const key of ['fights', 'won', 'turns', 'moves', 'nothing', 'again'] as const) {
      total[key] += own[key];
    }
    total.longest = Math.max(total.longest, own.longest);
  }
  if (fights.length > 0) {
    console.log(line(kind, total));
    if (EACH) {
      console.log(rows.join('\n'));
    }
  }
}
