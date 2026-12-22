import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { decodeRaidSnapshot, encodeRaidSnapshot } from '../run/raidSnapshot';
import { playerLinks } from './sailing';
import { catSeat } from './planetCat';
import { stepDistances } from './mapStructure';
import { compassCosts, compassWalkOver } from './compassRoute';
import { trainerApproachCutscene } from './cutscenes';
import { ladderErrand, missionRaid, straightLandings } from './missionWalk';
import { LEAVING_ORBIT, planetSightingFor } from './planetSightings';
import {
  PLANET_STANDOFFS,
  STANDOFF_SIGHT,
  isPlanetStandoff,
  planetStandoffFor,
  standoffApproach,
  standoffEncounter,
  standoffSeat,
  type StandoffGround,
} from './planetStandoff';
import { partyOf, trainerMeasure, type MeasuredParty } from './trainerMeasure';
import { trainerSightTiles, trainerStandsOn } from './trainerSight';

/** A field with walls where a `#` is, and grass where a `"` is. */
const field = (rows: readonly string[]): StandoffGround => {
  const at = ({ x, y }: GridPosition): string => rows[y]?.[x] ?? '#';
  return { open: (tile) => at(tile) !== '#', walked: (tile) => at(tile) !== '#', inGrass: (tile) => at(tile) === '"' };
};
/** Straight up a column, from its foot. */
const up = (x: number, from: number, to: number): GridPosition[] => Array.from({ length: from - to + 1 }, (_each, at) => ({ x, y: from - at }));

const brock = planetStandoffFor('brocks-crate')!;

describe("TEAM PLANET stood between the player and what they took (Olly, 22 Dec 2026: 'start implementing Team Planet')", () => {
  it('is fought from BROCK’S crate on, the fourth mission, and says in few words who it is', () => {
    expect(PLANET_STANDOFFS[0].errandId).toBe(ladderErrand(4).id);
    expect(PLANET_STANDOFFS[1]).toMatchObject({ errandId: ladderErrand(7).id, disguise: 'granny' });
    for (const { errandId, says } of PLANET_STANDOFFS) {
      expect(says.join(' ')).toMatch(/VENUS.*PLUTO/);
      expect(says.length).toBeLessThanOrEqual(2);
      // Met without room to stand in the way, they are met as they were before, and shout what they always shout.
      expect(planetSightingFor(errandId)?.says).toBe(LEAVING_ORBIT);
    }
  });

  it('stands them side by side on the walk, looking back down it, a few steps short of the thing', () => {
    const seat = standoffSeat(up(4, 12, 1), field(Array.from({ length: 14 }, () => '.........')))!;
    expect(seat.lead).toEqual({ x: 4, y: 4 });
    expect(seat.facing).toBe('down');
    expect(Math.abs(seat.alongside.x - 4)).toBe(1);
    expect(seat.alongside.y).toBe(4);
  });

  it('never shuts a lane: in one two wide they would fill, they stand back where it opens out', () => {
    const rows = ['.........', '.........', '.........', '###..####', '###..####', '###..####', '###..####', '###..####', '.........', '.........', '.........', '.........'];
    const seat = standoffSeat(up(3, 11, 0), field(rows))!;
    expect(rows[seat.lead.y]).toBe('.........');
    // And with nowhere but the lane, nowhere: they are met over the thing and run instead.
    expect(standoffSeat(up(3, 11, 0), field(Array.from({ length: 12 }, () => '###..####')))).toBeUndefined();
  });

  it('stands them out of the tall grass where it can, so they are seen whole', () => {
    const rows = Array.from({ length: 14 }, (_each, y) => (y >= 3 && y <= 4 ? '"""""""""' : '.........'));
    expect(field(rows).inGrass(standoffSeat(up(4, 12, 1), field(rows))!.lead)).toBe(false);
  });

  it('stands them in a row across the screen for a disguise, whichever way they look', () => {
    const open = field(Array.from({ length: 14 }, () => '..............'));
    const along = (from: number, to: number): GridPosition[] => Array.from({ length: Math.abs(to - from) + 1 }, (_each, at) => ({ x: from + Math.sign(to - from) * at, y: 6 }));
    for (const [walk, facing, behind] of [[along(12, 1), 'right', -1], [along(1, 12), 'left', 1]] as const) {
      const row = standoffSeat(walk, open, true)!;
      expect(row.facing).toBe(facing);
      expect(row.alongside).toEqual({ x: row.lead.x + behind, y: row.lead.y });
    }
    expect(standoffSeat(up(4, 12, 1), open, true)!.alongside.y).toBe(standoffSeat(up(4, 12, 1), open, true)!.lead.y);
  });

  const seat = { lead: { x: 5, y: 5 }, alongside: { x: 4, y: 5 }, facing: 'down' } as const;
  const pair = standoffEncounter(brock, 'greystone-vale', seat);
  const nothing = (): boolean => false;

  it('has each of them watch the ground ahead, and both of them come at whoever is seen', () => {
    expect(trainerSightTiles(pair, nothing)).toHaveLength(2 * STANDOFF_SIGHT);
    expect(standoffApproach(pair, { x: 5, y: 8 }, nothing)).toEqual({
      caughtBy: 0,
      walks: [[{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 5, y: 7 }], [{ x: 4, y: 5 }, { x: 4, y: 6 }, { x: 4, y: 7 }]],
    });
    // Seen by him, it is he who comes up to them.
    const seenByHim = standoffApproach(pair, { x: 4, y: 7 }, nothing);
    expect(seenByHim.caughtBy).toBe(1);
    expect(seenByHim.walks[1].at(-1)).toEqual({ x: 4, y: 6 });
    // The other stops at anything in the way, and neither moves for somebody who walked up and spoke.
    expect(standoffApproach(pair, { x: 5, y: 8 }, ({ x, y }) => x === 4 && y === 7).walks[1]).toHaveLength(2);
    expect(standoffApproach(pair, { x: 6, y: 5 }, nothing).walks).toEqual([[seat.lead], [seat.alongside]]);
  });

  it('walks the two of them up together, inside what a beat may take of the player’s time', () => {
    const { walks } = standoffApproach(pair, { x: 5, y: 8 }, nothing);
    const [from, ...path] = walks[0];
    const [otherFrom, ...otherPath] = walks[1];
    // Building it checks it (`checkCutscene`): the cap on what is timed, and who may be moved.
    const beat = trainerApproachCutscene('her', from, 'down', { x: 5, y: 8 }, brock.says, { from, path, facing: 'down' }, { id: 'him', from: otherFrom, path: otherPath });
    expect(Object.keys(beat.actors)).toEqual(expect.arrayContaining(['her', 'him']));
    expect(beat.actions.filter((action) => action.kind === 'move')).toHaveLength(2);
  });

  it('is written down with the raid and comes back the same pair', () => {
    const back = decodeRaidSnapshot(encodeRaidSnapshot({ pair })) as { pair: typeof pair };
    expect(isPlanetStandoff(back.pair)).toBe(true);
    expect(trainerStandsOn(back.pair)).toEqual([seat.lead, seat.alongside]);
    expect(back.pair.trainer.beatenPic).toBe('planet-pair-beaten');
  });

  it('puts MEOWTH beside the thing, never under it and out of the grass if it can be', () => {
    const ground = field(['.....', '.".#.', '.....']);
    expect(catSeat({ x: 2, y: 1 }, ground.open, ground.inGrass)).toEqual({ x: 2, y: 0 });
    expect(catSeat({ x: 3, y: 0 }, ground.open, ground.inGrass)).toEqual({ x: 2, y: 0 });
  });

  // The least anybody could come with, on whichever mission: a first partner, never trained.
  it.each(PLANET_STANDOFFS.map((standoff) => [standoff.errandId, standoff] as const))('for %s, is beaten by any starter: whole, near enough always; with half its health gone and one Potion, always', (_errandId, standoff) => {
    const { trainer } = standoffEncounter(standoff, 'greystone-vale', seat);
    for (const starter of ['bulbasaur', 'charmander', 'squirtle']) {
      const whole = partyOf(starter, [starter, 5]);
      const tired: MeasuredParty = {
        ...whole,
        build: () => {
          const party = whole.build();
          party.forEach((pokemon) => (pokemon.currentHp = Math.ceil(pokemon.maxHp / 2)));
          return party;
        },
      };
      expect(trainerMeasure(whole, trainer, 200, 0x7011, null, 0).winRate, starter).toBeGreaterThan(0.98);
      expect(trainerMeasure(tired, trainer, 200, 0x7011, null, 0).winRate, `${starter}, tired`).toBeGreaterThan(0.85);
      expect(trainerMeasure(tired, trainer, 200, 0x7011, null, 1).winRate, `${starter}, tired, a Potion`).toBeGreaterThan(0.98);
    }
  });

  it.each([4, 7])('is in the way on the raids the game lays for mission %i, seen by whoever follows the compass, and on nothing that was there', (mission) => {
    const faults: string[] = [];
    let raids = 0;
    let stood = 0;
    for (const landing of straightLandings(mission)) {
      for (let seed = 1; seed <= 6; seed += 1) {
        const raid = missionRaid(mission, landing, seed);
        if (!raid) {
          continue;
        }
        raids += 1;
        const { map, plan, thing } = raid;
        const them = plan.trainers.find(isPlanetStandoff);
        if (!them) {
          continue;
        }
        stood += 1;
        const where = `${landing} ${seed}`;
        const key = (tile: GridPosition): string => `${tile.x},${tile.y}`;
        const walk = compassWalkOver(map.collision, map.width, raid.landing.position, thing, compassCosts(map, plan.shimmer?.position), playerLinks(map))!;
        const looks = new Set(trainerSightTiles(them, (tile) => map.collision[tile.y]?.[tile.x] !== false).map(key));
        if (!walk.some((tile) => looks.has(key(tile)))) faults.push(`${where}: the compass's walk never meets them`);
        const taken = new Set([
          ...(plan.loot[map.id] ?? []).map((piece) => key(piece.position)),
          ...map.entities.map((entity) => key(entity.position)),
          ...plan.trainers.filter((trainer) => trainer !== them && trainer.mapId === map.id).map((trainer) => key(trainer.position)),
        ]);
        // And nobody has to be seen by them: there is a way by, and hardly a longer one.
        const others = plan.trainers.filter((trainer) => trainer !== them && trainer.mapId === map.id).flatMap(trainerStandsOn);
        const shut = [...map.entities.map((entity) => entity.position), ...others, ...trainerStandsOn(them)].map(key);
        const [straight, unseen] = [shut, [...shut, ...looks]].map((off) => stepDistances(map.collision, raid.landing.position, new Set(off))[thing.y][thing.x]);
        if (unseen < 0 || unseen - straight > 12) faults.push(`${where}: ${unseen} steps unseen, ${straight} seen`);
        for (const tile of trainerStandsOn(them)) {
          if (taken.has(key(tile))) faults.push(`${where}: stood on something at ${key(tile)}`);
          if (map.collision[tile.y][tile.x]) faults.push(`${where}: stood in a wall at ${key(tile)}`);
        }
      }
    }
    expect(faults).toEqual([]);
    expect(raids).toBeGreaterThan(8);
    expect(stood / raids).toBeGreaterThan(0.9);
  }, 60_000);

  it('is on no raid out for anything else', () => {
    for (const number of [3, 5, 6, 8]) {
      const raid = missionRaid(number, straightLandings(number)[0], 1);
      expect(raid?.plan.trainers.some(isPlanetStandoff), `mission ${number}`).toBe(false);
    }
  });
});
