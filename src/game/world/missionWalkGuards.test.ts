import { describe, expect, it } from 'vitest';
import { BANK_MISSIONS } from '../base/bankMissions';
import { errandDistrict } from '../hub/errands';
import { outlevelsAFreshTeam } from '../objectives/standingBoard';
import { Pokemon } from '../pokemon';
import type { TrainerBattle } from '../pokemon/battle/battleEngine';
import { getSpeciesById } from '../pokemon/species';
import { frontDoorFor } from '../run/runGeneration';
import { getWorldMap } from '../worldMap';
import { compassStepCosts } from './compassRoute';
import { districtAt, weatherAt } from './districts';
import { FIRST_CATCH_LEVEL } from './firstCatch';
import { guardedTiles } from './guards';
import { stepDistances } from './mapStructure';
import { compassCosts, compassWalk, fightsOnWalk, grassOnWalk, ladderErrand, missionRaid, missionWalk, straightLandings, type MissionWalk, type WalkFight } from './missionWalk';
import { playerLinks } from './sailing';
import { cloudOver } from './valeCloud';
import { partyOf, trainerWinRate } from './trainerMeasure';
import { trainerStandsOn } from './trainerSight';

/**
 * A friend who plays the mission ladder straight - no grinding, one raid a
 * mission, following the compass to the thing and out - and fights what comes
 * at them rather than running, comes home from each mission's own walk
 * (`missionWalk.ts`). The mid-game look of 10 Dec 2026 lost the pack on
 * mission 8 to THE APPLE CART's level 9 DODUO, over one of two equally short
 * lanes from THE KITCHEN GARDEN to PICKERS' PATH, the WATERING CAN's way out;
 * the compass now leads round a guard above a fresh team's level wherever
 * there is a way round (`WorldScene.routeCosts`), and a gentle one it passes
 * is a fight the team wins.
 *
 * The team is the one a straight friend arrives with at its weakest: the
 * compass keeps to the road, so the first missions pay little experience and
 * the starter can still be at Oak's level 5 at mission 8
 * (`tools/missions/walks.mts`), with the first raid's PIDGEY and every Pokémon
 * a mission before it handed over. Fights are measured with no Potions, the
 * best hit every turn and the next in on a faint, as every guard is
 * (`guardsPlaced.test.ts`). A guard or a watching trainer on the walk is a
 * fight for certain, so the team must win it; tall grass is a chance at every
 * step, so the chance of losing the pack to it over the whole walk is what is
 * held. The ladder's first ten are held; what the later missions' walks ask is
 * the level curve's question, not this one.
 */

const STARTERS = ['bulbasaur', 'charmander', 'squirtle'] as const;
const FRESH_LEVEL = 5;
/** How often the team must win a guard or a trainer on the walk, at least: as a gentle guard is won by a fresh starter. */
const WINS = 0.8;
/**
 * The most a walk's tall grass may cost the pack: a raid in ten. Worked out
 * step by step - each step's rate times how often what it rolls beats the team
 * - it agrees with ladders of friends played over the same walks, fights and
 * all (`tools/missions/walks.mts`): a walk through TANGLEWOOD's twenty steps of
 * level 5-9 grass came out at 23-37% both ways.
 */
const GRASS_LOSSES = 0.1;
const MISSIONS = 10;
const SEEDS = [1, 2, 3].map((index) => Math.imul(index, 0x9e3779b1) >>> 0);

type Team = readonly (readonly [string, number])[];

/** The team a straight friend has on arriving at mission `number`, at its weakest. */
function teamFor(number: number, starter: string): Team {
  const gifts = BANK_MISSIONS.slice(0, number - 1).flatMap(({ errand }) =>
    (errand.reward.pokemon ?? []).map((gift) => [gift.speciesId, gift.level] as const),
  );
  return [[starter, FRESH_LEVEL], ...(number > 1 ? [['pidgey', FIRST_CATCH_LEVEL] as const] : []), ...gifts];
}

const said = (team: Team): string => team.map(([species, level]) => `${species} ${level}`).join(' + ');

function opponent(fight: WalkFight): { readonly name: string; readonly battle: TrainerBattle } {
  if (fight.trainer) {
    const { trainer } = fight.trainer;
    return {
      name: `${trainer.name} (${trainer.party.map((pokemon) => `${pokemon.base.name} Lv ${pokemon.level}`).join(', ')})`,
      battle: trainer,
    };
  }
  const guard = fight.guard!;
  const pokemon = new Pokemon(getSpeciesById(guard.pokemon!)!, guard.wildLevel!);
  return {
    name: `${guard.pokemon!.toUpperCase()} Lv ${guard.wildLevel} ${guard.guards ? `guarding ${guard.guards.name}` : 'standing in the way'}`,
    battle: { id: guard.id, name: guard.pokemon!, party: [pokemon] },
  };
}

/** How often `team` loses to one wild `speciesId` at `level`, asked once. */
const wildLosses = new Map<string, number>();
function lossTo(team: Team, speciesId: string, level: number): number {
  const key = `${said(team)} | ${speciesId} ${level}`;
  let losses = wildLosses.get(key);
  if (losses === undefined) {
    const wild = { id: `wild-${speciesId}`, name: speciesId, party: [new Pokemon(getSpeciesById(speciesId)!, level)] };
    losses = 1 - trainerWinRate(partyOf(team[0][0], ...team), wild, 100);
    wildLosses.set(key, losses);
  }
  return losses;
}

/** The chance the walk's tall grass takes the pack: at each step, its rate times how often what it rolls wins. */
function grassLosses(walk: MissionWalk, team: Team): number {
  let home = 1;
  for (const { table } of grassOnWalk(walk)) {
    const weights = table.entries.reduce((sum, entry) => sum + entry.weight, 0);
    const losing = table.entries.reduce((sum, entry) => {
      const levels = Array.from({ length: entry.maxLevel - entry.minLevel + 1 }, (_, index) => entry.minLevel + index);
      const mean = levels.reduce((each, level) => each + lossTo(team, entry.speciesId, level), 0) / levels.length;
      return sum + (entry.weight / weights) * mean;
    }, 0);
    home *= 1 - table.stepEncounterRate * losing;
  }
  return 1 - home;
}

describe('the ladder’s own walks', () => {
  it.each(Array.from({ length: MISSIONS }, (_, index) => index + 1))(
    'mission %i asks nothing of a straight friend that their team loses',
    (number) => {
      const errand = ladderErrand(number);
      const faults = new Set<string>();
      let walked = 0;
      for (const landing of straightLandings(number)) {
        for (const seed of SEEDS) {
          const walk = missionWalk(number, landing, seed);
          expect(walk, `${errand.id} from ${landing}, seed ${seed}`).toBeDefined();
          walked += 1;
          for (const starter of STARTERS) {
            const team = teamFor(number, starter);
            for (const fight of fightsOnWalk(walk!)) {
              const { name, battle } = opponent(fight);
              const won = trainerWinRate(partyOf(starter, ...team), battle, 200, 0x51ede, weatherAt(walk!.map.id, fight.at));
              if (won < WINS) {
                faults.add(`${errand.id} from ${landing}: ${name} at ${fight.at.x},${fight.at.y} beats ${said(team)} ${Math.round((1 - won) * 100)}% of the time`);
              }
            }
            const lost = grassLosses(walk!, team);
            if (lost > GRASS_LOSSES) {
              const places = [...new Set(grassOnWalk(walk!).map((step) => step.place))].join(', ');
              faults.add(`${errand.id} from ${landing}: the tall grass of ${places} takes ${said(team)}'s pack ${Math.round(lost * 100)}% of raids`);
            }
          }
        }
      }
      expect(walked).toBeGreaterThan(0);
      expect([...faults]).toEqual([]);
    },
  );

  // The compass leads mission 8's walk out a row north of THE APPLE CART's
  // DODUO, and the lane under it is as short: a friend who takes that one, as
  // the mid-game look did, meets it there, so it is a fight their team wins.
  it.each(STARTERS)('THE APPLE CART’s DODUO, a row off mission 8’s way out, is beaten by a %s’s team', (starter) => {
    const vale = getWorldMap(ladderErrand(8).mapId);
    const doduo = vale.entities.find((entity) => entity.guards?.name === 'Apple Cart');
    expect(doduo?.pokemon).toBe('doduo');
    const team = teamFor(8, starter);
    const battle = { id: doduo!.id, name: 'doduo', party: [new Pokemon(getSpeciesById('doduo')!, doduo!.wildLevel!)] };
    expect(trainerWinRate(partyOf(starter, ...team), battle, 200, 0x51ede, weatherAt(vale.id, doduo!.position))).toBeGreaterThanOrEqual(WINS);
  });

  // The VENONAT waits to be spoken to, so the compass never walks into it, but
  // it stands in PINE HOLLOW, where mission 6's OLD AMBER lies anywhere: the
  // mid-game look met it there and lost the pack to it at Lv 9.
  it.each(STARTERS)('PINE HOLLOW’s VENONAT, where mission 6’s thing lies, is beaten by a %s’s team', (starter) => {
    const errand = ladderErrand(6);
    const vale = getWorldMap(errand.mapId);
    const venonat = vale.entities.filter((entity) => entity.pokemon === 'venonat' && districtAt(vale.id, entity.position)?.name === errand.place);
    expect(venonat).toHaveLength(1);
    const team = teamFor(6, starter);
    const battle = { id: venonat[0].id, name: 'venonat', party: [new Pokemon(getSpeciesById('venonat')!, venonat[0].wildLevel!)] };
    expect(trainerWinRate(partyOf(starter, ...team), battle, 200, 0x51ede, weatherAt(vale.id, venonat[0].position))).toBeGreaterThanOrEqual(WINS);
  });
});

/** Raids generated for each mission and landing in the sweep below. */
const LAID = 60;

describe('a mission’s thing', () => {
  // BROCK'S CRATE could lie beside THE POWDER STORE, in a pocket shut by a
  // trainer in its mouth and the level 11 ONIX's reach, and where it lay in
  // the open the compass could still lead into that reach with a way round it
  // open: one mission 4 raid in twenty to forty had a fresh team fight the
  // ONIX, and lose (the mid-game look, 10 Dec 2026). Everybody standing about
  // is a wall to the first question, as they are to a player, who steps round
  // them; the second is the compass's own walk there and out, which leaves a
  // gentle guard on the road (HIVE ROW's WEEDLE Lv 4, there to teach the rule),
  // so a fight with one is held to the bar every fight on a walk is.
  it.each(Array.from({ length: MISSIONS }, (_, index) => index + 1).filter((number) => ladderErrand(number).keptIn === undefined))(
    'mission %i is laid where its landing walks to it past no guard, and the compass walks it there and out past none above a fresh team’s level',
    (number) => {
      const errand = ladderErrand(number);
      const behind: string[] = [];
      const gentleWins = new Map<string, number>();
      let laid = 0;
      for (const landing of straightLandings(number)) {
        for (let index = 1; index <= LAID; index += 1) {
          const seed = Math.imul(index, 0x9e3779b1) >>> 0;
          const walk = missionWalk(number, landing, seed);
          if (!walk) {
            // Not laid this raid, or laid where no walk reaches it.
            const raid = missionRaid(number, landing, seed);
            if (raid) {
              behind.push(`${errand.id} from ${landing}: laid at ${raid.thing.x},${raid.thing.y}, where no walk reaches it`);
            }
            continue;
          }
          laid += 1;
          const { map, plan, thing } = walk;
          const walls = [
            ...guardedTiles(map.entities, (tile) => map.collision[tile.y]?.[tile.x] !== false),
            ...map.entities.map((entity) => entity.position),
            ...plan.trainers.filter((trainer) => trainer.mapId === map.id).flatMap(trainerStandsOn),
          ];
          const reach = stepDistances(map.collision, walk.landing.position, new Set(walls.map((tile) => `${tile.x},${tile.y}`)), playerLinks(map));
          if ((reach[thing.y]?.[thing.x] ?? -1) < 0) {
            behind.push(`${errand.id} from ${landing}: laid at ${thing.x},${thing.y}, past a guard`);
          }
          for (const fight of fightsOnWalk(walk).filter((each) => each.guard?.guards !== undefined)) {
            const guard = fight.guard!;
            if (outlevelsAFreshTeam(guard.wildLevel)) {
              behind.push(`${errand.id} from ${landing}: laid at ${thing.x},${thing.y}, the compass walks into ${guard.pokemon!.toUpperCase()}'s reach at ${fight.at.x},${fight.at.y}`);
              continue;
            }
            const weather = weatherAt(map.id, fight.at);
            for (const starter of STARTERS) {
              const asked = `${guard.id} ${weather} ${starter}`;
              if (gentleWins.has(asked)) {
                continue;
              }
              const team = teamFor(number, starter);
              const { name, battle } = opponent(fight);
              const won = trainerWinRate(partyOf(starter, ...team), battle, 200, 0x51ede, weather);
              gentleWins.set(asked, won);
              if (won < WINS) {
                behind.push(`${errand.id} from ${landing}: ${name} at ${fight.at.x},${fight.at.y} beats ${said(team)} ${Math.round((1 - won) * 100)}% of the time`);
              }
            }
          }
        }
      }
      expect(laid).toBeGreaterThan(0);
      expect(behind).toEqual([]);
    },
  );

  // A roll in twenty to forty, so asked of the place itself rather than of
  // whichever raids the sweep lays: BROCK'S CRATE in the open north of THE
  // POWDER STORE, walked to from the vale's front door.
  it('is walked to round THE POWDER STORE’s ONIX, where the walk priced by grass alone went through its reach', () => {
    const vale = getWorldMap(ladderErrand(4).mapId, [...cloudOver(3)]);
    const onix = vale.entities.find((entity) => entity.guards?.name === 'Powder Store');
    expect(onix?.pokemon).toBe('onix');
    const reach = new Set(guardedTiles([onix!], (tile) => vale.collision[tile.y]?.[tile.x] !== false).map((tile) => `${tile.x},${tile.y}`));
    const solid = vale.collision.map((row) => [...row]);
    for (const entity of vale.entities) {
      solid[entity.position.y][entity.position.x] = true;
    }
    const door = frontDoorFor(vale.id)!.position;
    const crate = { x: 185, y: 76 };
    const crosses = (walk: readonly { x: number; y: number }[] | undefined): boolean => walk!.some((tile) => reach.has(`${tile.x},${tile.y}`));
    expect(crosses(compassWalk(vale, solid, door, crate, compassStepCosts(vale.tallGrass, vale.width)))).toBe(true);
    expect(crosses(compassWalk(vale, solid, door, crate, compassCosts(vale)))).toBe(false);
  });
});

describe('what stands where the first six missions go', () => {
  // A METAPOD beside PINE HOLLOW's south trail, on the way to mission 6's OLD
  // AMBER, was half a minute of one button at something that only knows HARDEN.
  it.each([1, 2, 3, 4, 5, 6])('can all hit back, on mission %i', (number) => {
    const errand = ladderErrand(number);
    const vale = getWorldMap(errand.mapId, [...cloudOver(number - 1)]);
    const place = errandDistrict(errand);
    expect(place, `${errand.id} lies in a place on the map`).toBeDefined();
    const harmless = vale.entities
      .filter((entity) => entity.pokemon !== undefined && entity.wildLevel !== undefined)
      .filter(({ position }) => place!.areas.some((area) => position.x >= area.x && position.y >= area.y && position.x < area.x + area.width && position.y < area.y + area.height))
      .filter((entity) => new Pokemon(getSpeciesById(entity.pokemon!)!, entity.wildLevel!).moves.every((move) => move.base.power === 0))
      .map((entity) => `${entity.pokemon} at ${entity.position.x},${entity.position.y}`);
    expect(harmless).toEqual([]);
  });
});
