/**
 * What a friend meets on each mission's own walk, and the team they meet it with.
 *
 *   npx vite-node tools/missions/walks.mts -- [--friends=40] [--starter=charmander] [--from=4] [--to=10]
 *     [--potions=1] [--landing=nearest|front|<landing id>] [--talk] [--verbose] [--draw] [--seed=1]
 *
 * A friend plays the mission ladder straight: no grinding, no jobs, one raid a
 * mission, going again after a raid lost. Each raid lands at the way in the
 * save holds nearest the mission's place (`--landing=nearest`: the front door,
 * the STEPPING STONES mission 2 lands at and keeps, and any drop-in walked over
 * on an earlier mission), always at the front door (`--landing=front`, as the
 * saves of the mid-game look did before #1795 kept the STEPPING STONES), or at
 * one landing by id; a held mission with a landing of its own (`Errand.landsAt`)
 * lands there. The raid and its walk are `src/game/world/missionWalk.ts`: the
 * game's own `generateRunPlan` with the mission held, walked as the compass
 * leads to the thing and on to the nearest open way out.
 *
 * On the way the friend fights what comes at them, over the real engine: tall
 * grass rolled step by step on the raid's own tables (eased along the arrow
 * where the game eases it), every guard whose reach the walk crosses and every
 * trainer whose watch it crosses. The lead throws its best hit, the next comes
 * in on a faint, the pack's Potions (`--potions`) are drunk as
 * `trainerMeasure.ts` drinks them, HP carries from fight to fight within a raid
 * and is healed between raids, and every knockout's experience is paid by
 * FireRed's rule to whoever fought it and stands. A Pokémon that stands and
 * waits to be spoken to is listed when the walk passes beside it, and fought
 * only with `--talk`. The first raid's PIDGEY and each mission's Pokémon
 * (`ErrandReward.pokemon`) join the team as they are had.
 *
 * It prints, per mission: where the raids landed, how long the walk was, the
 * team on arrival (the commonest four), and every fight met on the walk with
 * its level, how often it was met and how often it was won. `--draw` draws the
 * first friend's walk of each mission as text. `docs/screens/mission-walk-guards/`
 * is what it said on 10 Dec 2026.
 */
import { Pokemon } from '../../src/game/pokemon';
import {
  createBattleState,
  createTrainerBattleState,
  engagedSlots,
  playerCombatants,
  replacePlayerPokemon,
  resolveEnemyTurn,
  resolveTurn,
  slotsOf,
  unitAt,
  type BattleState,
  type SlotRef,
  type TrainerBattle,
} from '../../src/game/pokemon/battle/battleEngine';
import type { WeatherId } from '../../src/game/pokemon/battle/weather';
import { experienceAwardForDefeat } from '../../src/game/pokemon/Pokemon';
import { getSpeciesById } from '../../src/game/pokemon/species';
import type { WildEncounterTable } from '../../src/game/pokemon/encounters';
import { getWorldMap, type WorldMapDefinition } from '../../src/game/worldMap';
import { availableInsertionIds, insertionsOn, requireInsertion, type RunInsertionId } from '../../src/game/run/runGeneration';
import { createSeededRng } from '../../src/game/run/rng';
import { errandDistrict } from '../../src/game/hub/errands';
import type { GridPosition } from '../../src/game/movement/gridMovement';
import { tableForStep } from '../../src/game/world/arrowRoutes';
import { bestPlayFor } from '../../src/game/world/bestPlay';
import { districtAt, weatherAt } from '../../src/game/world/districts';
import { FIRST_CATCH_LEVEL } from '../../src/game/world/firstCatch';
import { encounterTableAt, stepRolls } from '../../src/game/world/localEncounters';
import { stepDistances } from '../../src/game/world/mapStructure';
import { fightsOnWalk, isHeld, ladderErrand, missionWalk, type MissionWalk } from '../../src/game/world/missionWalk';
import { playerLinks } from '../../src/game/world/sailing';
import { cloudOver, VALE_CLOUD_MAP_ID } from '../../src/game/world/valeCloud';
import { rollEncounter } from '../../src/game/world/wildEncounters';

const arg = (name: string, fallback: string): string =>
  process.argv.find((each) => each.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const FRIENDS = Number(arg('friends', '40'));
const STARTER = arg('starter', 'charmander');
const FROM = Number(arg('from', '4'));
const TO = Number(arg('to', '10'));
const POTIONS = Number(arg('potions', '1'));
const LANDING = arg('landing', 'nearest');
const SEED = Number(arg('seed', '1'));
const TALK = process.argv.includes('--talk');
const VERBOSE = process.argv.includes('--verbose');
const DRAW = process.argv.includes('--draw');

// ---------------------------------------------------------------- fighting

const POTION_HP = 20;
const DRINK_BELOW = 0.42;
const DRINK_WORTH = 0.45;

/**
 * One fight, the party carrying the HP it came with and leaving with what it
 * has left, and each knockout's experience paid to whoever fought it and was
 * standing at the end of it (FireRed's `Cmd_getexp`, shared). True if won.
 */
function fight(party: readonly Pokemon[], enemies: readonly Pokemon[], trainer: TrainerBattle | undefined, weather: WeatherId | null, pack: { potions: number }, seed: number): boolean {
  const rng = createSeededRng(seed);
  const random = (): number => rng.next();
  const order = party.filter((pokemon) => !pokemon.isFainted);
  if (order.length === 0) {
    return false;
  }
  let state: BattleState = trainer ? createTrainerBattleState(order[0], trainer, weather, null) : createBattleState(order[0], enemies[0], weather);
  const sentOut = new Set<Pokemon>([order[0]]);
  const benched = (): readonly Pokemon[] => order.filter((pokemon) => !sentOut.has(pokemon));
  state = { ...state, playerParty: benched() };
  const foughtBy = new Map<number, Set<Pokemon>>();
  const note = (): void => {
    const index = state.enemyPartyIndex ?? 0;
    foughtBy.set(index, (foughtBy.get(index) ?? new Set<Pokemon>()).add(state.player.pokemon));
  };
  note();
  let enemyIndex = state.enemyPartyIndex ?? 0;
  const standing = (pokemon: Pokemon): boolean => (playerCombatants(state).find((each) => each.pokemon === pokemon)?.currentHp ?? 0) > 0;
  const award = (index: number): void => {
    const enemy = trainer ? trainer.party[index] : enemies[index];
    const fought = [...(foughtBy.get(index) ?? [])].filter(standing);
    for (const pokemon of fought) {
      pokemon.gainExperience(experienceAwardForDefeat(enemy, { participants: fought.length, trainer: trainer !== undefined }));
    }
  };
  const writeBack = (): void => {
    const out = new Map(playerCombatants(state).map((combatant) => [combatant.pokemon, combatant.currentHp]));
    for (const pokemon of sentOut) {
      pokemon.currentHp = out.get(pokemon) ?? 0;
    }
  };
  for (let turn = 0; turn < 400 && state.outcome === 'active'; turn += 1) {
    const before = state;
    const lead = unitAt(state, { side: 'player', slot: 0 } as SlotRef);
    const max = lead?.pokemon.maxHp ?? 1;
    if (pack.potions > 0 && lead && lead.currentHp / max <= DRINK_BELOW && Math.min(POTION_HP, max - lead.currentHp) >= max * DRINK_WORTH) {
      pack.potions -= 1;
      state = { ...state, player: { ...lead, currentHp: Math.min(max, lead.currentHp + POTION_HP) } };
      state = resolveEnemyTurn(state, random).state;
    } else {
      const choices = engagedSlots(state, 'player').map((ref) => ({ slot: ref.slot, ...bestPlayFor(state, ref) }));
      state = resolveTurn(state, choices, random).state;
    }
    if ((state.enemyPartyIndex ?? 0) !== enemyIndex) {
      award(enemyIndex);
      enemyIndex = state.enemyPartyIndex ?? 0;
      note();
    }
    for (const ref of slotsOf(state, 'player')) {
      const combatant = unitAt(state, ref);
      const next = order.find((pokemon) => !sentOut.has(pokemon) && !pokemon.isFainted);
      if (!combatant || combatant.currentHp > 0 || state.outcome === 'victory' || !next) {
        continue;
      }
      sentOut.add(next);
      state = replacePlayerPokemon({ ...state, playerParty: benched() }, next, ref.slot).state;
      state = { ...state, playerParty: benched() };
      note();
    }
    if (state.outcome === 'defeat' || state === before) {
      writeBack();
      return false;
    }
  }
  if (state.outcome === 'victory') {
    award(enemyIndex);
  }
  writeBack();
  return state.outcome === 'victory';
}

// ---------------------------------------------------------------- choosing a landing, drawing a walk

/** The landing the save holds nearest the mission's place, by walking steps to its nearest tile. */
function nearestLanding(map: WorldMapDefinition, offered: readonly RunInsertionId[], number: number): RunInsertionId {
  const district = errandDistrict(ladderErrand(number));
  const place = (district?.areas ?? []).flatMap((area) =>
    Array.from({ length: area.width * area.height }, (_, index) => ({ x: area.x + (index % area.width), y: area.y + Math.floor(index / area.width) })),
  ).filter((tile) => !map.collision[tile.y]?.[tile.x] && districtAt(map.id, tile)?.id === district?.id);
  const reach = (id: RunInsertionId): number => {
    const steps = stepDistances(map.collision, requireInsertion(id).position, new Set(), playerLinks(map));
    return Math.min(...place.map((tile) => steps[tile.y][tile.x]).filter((each) => each >= 0));
  };
  return [...offered].sort((a, b) => reach(a) - reach(b))[0];
}

function draw(walk: MissionWalk): void {
  const { map } = walk;
  const xs = walk.tiles.map((tile) => tile.x);
  const ys = walk.tiles.map((tile) => tile.y);
  const [x0, x1, y0, y1] = [Math.min(...xs) - 3, Math.max(...xs) + 3, Math.min(...ys) - 3, Math.max(...ys) + 3];
  const key = (tile: GridPosition): string => `${tile.x},${tile.y}`;
  const walked = new Set(walk.tiles.map(key));
  const marks = new Map<string, string>();
  for (const entity of map.entities) {
    marks.set(key(entity.position), entity.guards ? 'G' : entity.pokemon && entity.wildLevel !== undefined ? 'P' : 'o');
  }
  for (const trainer of walk.plan.trainers.filter((each) => each.mapId === map.id)) {
    marks.set(key(trainer.position), 'T');
  }
  marks.set(key(walk.landing.position), 'L');
  marks.set(key(walk.thing), '$');
  marks.set(key(walk.exit.position), 'X');
  console.log(`  ${walk.landing.id} -> ${walk.thing.x},${walk.thing.y} -> ${walk.exit.label}; x ${x0}..${x1}, y ${y0}..${y1}; * walked, , grass, G guard, P a Pokémon that waits, T trainer, o anybody else`);
  for (let y = y0; y <= y1; y += 1) {
    let row = `${String(y).padStart(5)} `;
    for (let x = x0; x <= x1; x += 1) {
      row += marks.get(`${x},${y}`) ?? (walked.has(`${x},${y}`) ? '*' : map.collision[y]?.[x] ? '#' : map.tallGrass[y]?.[x] ? ',' : '.');
    }
    console.log(row);
  }
}

// ---------------------------------------------------------------- the ladder

interface MissionTally {
  readonly arrival: string[];
  readonly landing: Map<string, number>;
  readonly steps: number[];
  readonly met: Map<string, { count: number; won: number; fought: number }>;
  lost: number;
}

const tallies = new Map<number, MissionTally>();
const tallyFor = (mission: number): MissionTally => {
  const known = tallies.get(mission);
  if (known) {
    return known;
  }
  const tally: MissionTally = { arrival: [], landing: new Map(), steps: [], met: new Map(), lost: 0 };
  tallies.set(mission, tally);
  return tally;
};
const bump = <K>(map: Map<K, number>, key: K): void => {
  map.set(key, (map.get(key) ?? 0) + 1);
};
const teamSaid = (party: readonly Pokemon[]): string => party.map((pokemon) => `${pokemon.base.name.toUpperCase()} ${pokemon.level}`).join(', ');
const said = (pokemon: { readonly base: { readonly name: string }; readonly level: number }): string => `${pokemon.base.name.toUpperCase()} Lv ${pokemon.level}`;

for (let friend = 0; friend < FRIENDS; friend += 1) {
  const party: Pokemon[] = [new Pokemon(getSpeciesById(STARTER)!, 5)];
  const reached = new Set<string>();
  const rng = createSeededRng((SEED * 7919 + friend * 104_729) >>> 0);
  let tries = 0;
  for (let mission = 1; mission <= TO; mission += 1) {
    const errand = ladderErrand(mission);
    const map = getWorldMap(errand.mapId, errand.mapId === VALE_CLOUD_MAP_ID ? [...cloudOver(mission - 1)] : []);
    const offered = availableInsertionIds({
      unlockedInsertions: [],
      reachedInsertions: [...reached],
      completedContracts: [],
      defeatedBosses: [],
      cloudEarned: mission - 1,
    }).filter((id) => requireInsertion(id).mapId === errand.mapId);
    const landing: RunInsertionId =
      (isHeld(mission) ? errand.landsAt : undefined) ??
      (LANDING === 'front' ? offered[0] : LANDING === 'nearest' ? nearestLanding(map, offered, mission) : (LANDING as RunInsertionId));
    reached.add(landing);
    const walk = missionWalk(mission, landing, rng.int(1, 2 ** 31 - 2));
    if (!walk) {
      console.log(`mission ${mission}: no walk from ${landing}`);
      break;
    }
    const tally = tallyFor(mission);
    // Healed between raids.
    for (const pokemon of party) {
      pokemon.currentHp = pokemon.maxHp;
      pokemon.primaryStatus = null;
    }
    tally.arrival.push(teamSaid(party));
    bump(tally.landing, landing);
    tally.steps.push(walk.tiles.length);
    if (VERBOSE) {
      console.log(`  friend ${friend} mission ${mission}: ${landing} -> ${errand.id} at ${walk.thing.x},${walk.thing.y} -> ${walk.exit.label} (${walk.tiles.length} steps)`);
    }
    if (DRAW && friend === 0 && mission >= FROM) {
      draw(walk);
    }
    for (const insertion of insertionsOn(errand.mapId)) {
      if (walk.tiles.some((tile) => tile.x === insertion.position.x && tile.y === insertion.position.y)) {
        reached.add(insertion.id);
      }
    }

    const fights = new Map(fightsOnWalk(walk).map((each) => [`${each.at.x},${each.at.y}`, each]));
    const standing = map.entities.filter((entity) => entity.pokemon && entity.wildLevel !== undefined && !entity.guards && !entity.secret);
    const spoken = new Set<string>();
    const pack = { potions: POTIONS };
    const battleRng = createSeededRng((walk.plan.seed ^ 0x9e3779b9) >>> 0);
    let lost = false;
    const meet = (what: string, enemies: readonly Pokemon[], trainer: TrainerBattle | undefined, tile: GridPosition, fought = true): void => {
      const entry = tally.met.get(what) ?? { count: 0, won: 0, fought: 0 };
      entry.count += 1;
      tally.met.set(what, entry);
      if (!fought) {
        return;
      }
      entry.fought += 1;
      if (fight(party, enemies, trainer, weatherAt(map.id, tile), pack, battleRng.int(1, 2 ** 30))) {
        entry.won += 1;
      } else {
        lost = true;
      }
    };
    for (const tile of walk.tiles) {
      const comes = fights.get(`${tile.x},${tile.y}`);
      if (comes?.guard) {
        const guard = new Pokemon(getSpeciesById(comes.guard.pokemon!)!, comes.guard.wildLevel!);
        const why = comes.guard.guards ? `guard ${said(guard)} at ${comes.guard.guards.name.toUpperCase()}` : `in the way ${said(guard)}`;
        spoken.add(comes.guard.id);
        meet(`${why} (${comes.guard.position.x},${comes.guard.position.y})`, [guard], undefined, tile);
      }
      if (comes?.trainer && !lost) {
        const { trainer } = comes.trainer;
        const fresh: TrainerBattle = { ...trainer, party: trainer.party.map((pokemon) => new Pokemon(pokemon.base, pokemon.level)) };
        meet(`trainer ${trainer.name} (${trainer.party.map(said).join(' + ')})`, fresh.party, fresh, tile);
      }
      for (const entity of standing) {
        if (!lost && !spoken.has(entity.id) && Math.abs(entity.position.x - tile.x) + Math.abs(entity.position.y - tile.y) === 1) {
          spoken.add(entity.id);
          const waiting = new Pokemon(getSpeciesById(entity.pokemon!)!, entity.wildLevel!);
          meet(`beside ${said(waiting)} (${entity.position.x},${entity.position.y}), waits to be spoken to`, [waiting], undefined, tile, TALK);
        }
      }
      if (lost) {
        break;
      }
      if (!stepRolls(map, tile)) {
        continue;
      }
      const table = encounterTableAt(map.id, tile, walk.plan.encounters[map.id], walk.plan.districtEncounters);
      const rolled = table && rollEncounter(tableForStep(table, map.id, tile, true) as WildEncounterTable, () => battleRng.next());
      if (rolled) {
        const wild = new Pokemon(getSpeciesById(rolled.speciesId)!, rolled.level);
        meet(`grass ${said(wild)} (${districtAt(map.id, tile)?.name ?? '?'})`, [wild], undefined, tile);
        if (lost) {
          break;
        }
      }
    }
    if (lost) {
      // Lost the pack: the same mission again next raid, with what was learned on the way.
      tally.lost += 1;
      tries += 1;
      if (tries > 12) {
        console.log(`friend ${friend} gave up on mission ${mission}`);
        break;
      }
      mission -= 1;
      continue;
    }
    tries = 0;
    if (mission === 1) {
      party.push(new Pokemon(getSpeciesById('pidgey')!, FIRST_CATCH_LEVEL));
    }
    for (const gift of errand.reward.pokemon ?? []) {
      party.push(new Pokemon(getSpeciesById(gift.speciesId)!, gift.level));
    }
  }
}

// ---------------------------------------------------------------- report

const spread = (values: readonly number[]): string => {
  const sorted = [...values].sort((a, b) => a - b);
  const pick = (share: number): number => sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))];
  return sorted.length === 0 ? '-' : `${pick(0.1)}/${pick(0.5)}/${pick(0.9)}`;
};

console.log(`\n${FRIENDS} friends, starter ${STARTER}, ${POTIONS} Potion${POTIONS === 1 ? '' : 's'} a raid, landing ${LANDING}${TALK ? ', speaking to every Pokémon beside the walk' : ''}\n`);
for (let mission = FROM; mission <= TO; mission += 1) {
  const tally = tallies.get(mission);
  if (!tally) {
    continue;
  }
  const errand = ladderErrand(mission);
  const teams = new Map<string, number>();
  tally.arrival.forEach((team) => bump(teams, team));
  console.log(`MISSION ${mission}: ${errand.id} (${errand.place}): ${tally.arrival.length} raids, ${tally.lost} lost the pack`);
  console.log(`  lands at ${[...tally.landing].map(([id, n]) => `${id} x${n}`).join(', ')}; walk ${spread(tally.steps)} steps (10th/50th/90th)`);
  console.log(`  team on arrival: ${[...teams].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([team, n]) => `${team} x${n}`).join(' | ')}`);
  for (const [what, entry] of [...tally.met].sort((a, b) => b[1].count - a[1].count)) {
    const won = entry.fought > 0 ? `  won ${Math.round((entry.won / entry.fought) * 100)}%` : '';
    console.log(`    ${what.padEnd(78)} met ${String(entry.count).padStart(3)}${won}`);
  }
}
