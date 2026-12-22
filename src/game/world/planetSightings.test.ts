import { describe, expect, it } from 'vitest';
import { stepDistances } from './mapStructure';
import { compassCosts, compassWalk, ladderErrand, missionRaid, straightLandings } from './missionWalk';
import {
  DROP_LANDS_MS,
  dropHeight,
  dropShare,
  HELD_HEIGHT,
  HUNTER_SEEN_WITHIN,
  PASS_AGAIN_AFTER,
  PASS_LEAST_LEFT,
  PASS_SEEN_STEPS,
  passDue,
  PLANET_SIGHTINGS,
  planetSightingFor,
  type PlanetPass,
  RUN_AT_MS,
  RUN_STEP_MS,
  RUN_STEPS,
  runPast,
  RUNS_BEHIND,
  SEEN_WITHIN,
  seesAHunter,
  seesThePlayer,
  standsOutFrom,
  standsRound,
  SHOUT_AT_MS,
  WORDS_FOR_MS,
  wayOff,
} from './planetSightings';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { isTallGrassInMap } from '../worldMap';
import { frontDoorFor } from '../run/runGeneration';
import { getCharacterDesign } from './characterDesigns';

const open = (width: number, height: number): boolean[][] => Array.from({ length: height }, () => Array.from({ length: width }, () => false));
const nobody = (): boolean => false;
const apart = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

describe('TEAM PLANET over what they took (the captain, 22 Dec 2026)', () => {
  it('is met on each of the first three missions, drawn as Team Planet and nobody else: who took it, what they want, and that somebody sent them', () => {
    expect([1, 2, 3].map((number) => planetSightingFor(ladderErrand(number).id)?.says)).toEqual([
      'LEAVING ORBIT!',
      'This town first. Next, the PLANET!',
      'Wait till THE BOSS hears!',
    ]);
    for (const { who } of PLANET_SIGHTINGS) {
      who.forEach((design) => expect(getCharacterDesign(design).description).toMatch(/Team Planet/));
    }
    expect(planetSightingFor(undefined)).toBeUndefined();
    expect(planetSightingFor('parcel-of-nobody')).toBeUndefined();
  });

  it('sees the player only once they are on the screen themselves, and near', () => {
    const laptop = { left: 0, top: 0, right: 24, bottom: 14 };
    const phone = { left: 6, top: 0, right: 18, bottom: 26 };
    const player = { x: 12, y: 7 };
    expect(seesThePlayer({ x: 12 + SEEN_WITHIN, y: 7 }, player, laptop)).toBe(true);
    expect(seesThePlayer({ x: 13 + SEEN_WITHIN, y: 7 }, player, laptop)).toBe(false);
    // At the very edge of an upright phone, not yet; a step nearer, yes.
    expect(seesThePlayer({ x: 18, y: 7 }, player, phone)).toBe(false);
    expect(seesThePlayer({ x: 16, y: 7 }, player, phone)).toBe(true);
    // Off the top of the screen, however near.
    expect(seesThePlayer({ x: 12, y: 0 }, { x: 12, y: 5 }, { left: 0, top: 0, right: 24, bottom: 14 })).toBe(false);
  });

  // "Is that one with them?" - a new player caught by LORELEI four times, 22 Dec 2026.
  it('sees a hunter from further off than the player, and only one the player can see too', () => {
    const laptop = { left: 0, top: 0, right: 24, bottom: 14 };
    const stand = { x: 12, y: 7 };
    expect(HUNTER_SEEN_WITHIN).toBeGreaterThan(SEEN_WITHIN);
    expect(seesAHunter(stand, { x: 12 + HUNTER_SEEN_WITHIN, y: 7 }, laptop)).toBe(true);
    expect(seesAHunter(stand, { x: 13 + HUNTER_SEEN_WITHIN, y: 7 }, { ...laptop, right: 40 })).toBe(false);
    // Near, and off the bottom of the screen: running from nobody.
    expect(seesAHunter(stand, { x: 12, y: 15 }, laptop)).toBe(false);
    expect(seesAHunter({ x: 12, y: 15 }, stand, laptop)).toBe(false);
  });

  it('runs from the hunter, and never through the player', () => {
    // One lane, the hunter at one end of it and the player four along the other way.
    const lane = [Array.from({ length: 40 }, () => false)];
    const [hunter, stand, player] = [{ x: 2, y: 0 }, { x: 10, y: 0 }, { x: 14, y: 0 }];
    const clear = wayOff(lane, stand, hunter, nobody);
    expect(clear.at(-1)!.x).toBe(10 + RUN_STEPS);
    const kept = wayOff(lane, stand, hunter, (tile) => tile.x === player.x);
    expect(kept.some(({ x }) => x >= player.x)).toBe(false);
  });

  it('drops it at once, with one bounce, and is away before anybody walking at them could be there', () => {
    expect(dropHeight(0)).toBe(HELD_HEIGHT);
    expect(dropHeight(DROP_LANDS_MS)).toBe(0);
    expect([0, DROP_LANDS_MS, RUN_AT_MS].map(dropShare)).toEqual([0, 1, 1]);
    expect(dropHeight(DROP_LANDS_MS + 80)).toBeGreaterThan(0);
    expect(dropHeight(RUN_AT_MS)).toBe(0);
    // A held key from the moment they look up, straight at them, never catches them on the thing.
    expect(RUN_AT_MS).toBeLessThan((SEEN_WITHIN - 1) * STEP_DURATION_MS + 100);
    expect(RUN_STEP_MS).toBeLessThan(STEP_DURATION_MS);
    // The shout is up before they go, and long enough to read.
    expect(SHOUT_AT_MS).toBeLessThan(RUN_AT_MS);
    expect(WORDS_FOR_MS).toBeGreaterThanOrEqual(1800);
  });

  it('runs a walk of neighbouring open tiles, away from the player and never past them', () => {
    const field = open(60, 60);
    const from = { x: 30, y: 30 };
    for (const player of [{ x: 25, y: 30 }, { x: 30, y: 36 }, { x: 34, y: 26 }]) {
      const path = wayOff(field, from, player, nobody);
      expect(path[0]).toEqual(from);
      expect(path).toHaveLength(RUN_STEPS + 1);
      path.slice(1).forEach((tile, index) => expect(Math.abs(tile.x - path[index].x) + Math.abs(tile.y - path[index].y)).toBe(1));
      expect(apart(path[path.length - 1], player)).toBeGreaterThan(apart(from, player) + 8);
      path.forEach((tile) => expect(apart(tile, player)).toBeGreaterThanOrEqual(apart(from, player) - 1));
    }
  });

  it('stands whoever holds it beside where it lies and never on it, so their face is seen and what they drop is', () => {
    const thing = { x: 15, y: 15 };
    const all = (): boolean => true;
    expect(standsRound(2, thing, all, () => false)).toEqual([{ x: 16, y: 15 }, { x: 14, y: 15 }]);
    expect(standsRound(1, thing, ({ x }) => x < 15, () => false)).toEqual([{ x: 14, y: 15 }]);
    expect(standsRound(2, thing, () => false, () => false)).toEqual([]);
    // In the tall grass only when there is nowhere clear to stand.
    expect(standsRound(2, thing, all, ({ x }) => x > 15)).toEqual([{ x: 14, y: 15 }, { x: 15, y: 14 }]);
    expect(standsRound(2, thing, all, all)).toHaveLength(2);
  });

  it('stands a pair out from what is guarded, side by side, on the way in to it, and out of its reach', () => {
    const field = open(30, 30);
    const thing = { x: 15, y: 15 };
    const [first, second] = standsOutFrom(thing, field, { x: 0, y: 15 }, () => true);
    expect(first.y).toBe(second.y);
    expect(Math.abs(first.x - second.x)).toBe(1);
    for (const stand of [first, second]) {
      const steps = Math.abs(stand.x - thing.x) + Math.abs(stand.y - thing.y);
      expect(stand.x).toBeLessThan(thing.x);
      expect(steps).toBeGreaterThanOrEqual(3);
      expect(steps).toBeLessThanOrEqual(6);
    }
    expect(standsOutFrom(thing, field, { x: 0, y: 15 }, () => false)).toEqual([]);
  });

  it("has room for the pair out from MEOWTH's hoard and round OAK's parcel, on the raids the game lays", () => {
    for (const number of [2, 3]) {
      const landing = ladderErrand(number).landsAt ?? frontDoorFor(ladderErrand(number).mapId)!.id;
      let raids = 0;
      for (let seed = 1; seed <= 24; seed += 1) {
        const raid = missionRaid(number, landing, seed);
        if (!raid) continue;
        raids += 1;
        const { collision, layers } = raid.map;
        const standsOn = ({ x, y }: { x: number; y: number }): boolean =>
          collision[y]?.[x] === false && (layers.canopy.tiles[y]?.[x] ?? -1) < 0 && (layers.brim.tiles[y]?.[x] ?? -1) < 0;
        const inGrass = (tile: { x: number; y: number }): boolean => isTallGrassInMap(raid.map, tile);
        expect(raid.lying, `mission ${number}, seed ${seed}`).toBe(number === 3);
        const stands = raid.lying
          ? standsRound(2, raid.thing, standsOn, inGrass)
          : standsOutFrom(raid.thing, collision, raid.landing.position, (tile) => standsOn(tile) && !inGrass(tile));
        expect(stands, `mission ${number}, seed ${seed}`).toHaveLength(2);
      }
      expect(raids).toBeGreaterThan(18);
    }
  });

  it('goes round what is in the way, and stands and fades with nowhere to go', () => {
    // A low field with a wall across it, and the one gap in the wall at the foot.
    const walled = open(30, 8);
    for (let y = 0; y < 7; y += 1) walled[y][12] = true;
    const path = wayOff(walled, { x: 10, y: 4 }, { x: 5, y: 4 }, nobody);
    expect(path.every(({ x, y }) => walled[y][x] === false)).toBe(true);
    expect(path.some(({ x }) => x > 12)).toBe(true);
    const shut = open(5, 5).map((row) => row.map(() => true));
    shut[2][2] = false;
    expect(wayOff(shut, { x: 2, y: 2 }, { x: 0, y: 2 }, nobody)).toEqual([{ x: 2, y: 2 }]);
  });

  it('runs past the player from a corner with no other way out, and never through them', () => {
    // Two rows, shut at the right-hand end, and the player stood in the way out.
    const lane = open(30, 4).map((row, y) => row.map((_, x) => y === 0 || y === 3 || x > 20));
    const path = wayOff(lane, { x: 19, y: 1 }, { x: 14, y: 1 }, nobody);
    expect(path.at(-1)!.x).toBeLessThan(14);
    expect(path).not.toContainEqual({ x: 14, y: 1 });
  });

  it('is off the screen, or near it, from wherever the first mission lays the bag and the way in to it', () => {
    let raids = 0;
    for (let seed = 1; seed <= 24; seed += 1) {
      const raid = missionRaid(1, ladderErrand(1).landsAt ?? frontDoorFor(ladderErrand(1).mapId)!.id, seed);
      if (!raid) continue;
      raids += 1;
      expect(raid.lying).toBe(true);
      const { collision } = raid.map;
      const [stand] = standsRound(1, raid.thing, ({ x, y }) => collision[y]?.[x] === false, () => false);
      // The walk from the landing to the bag, as far as where they look up.
      const left = stepDistances(collision, raid.thing);
      let player = raid.landing.position;
      while (Math.hypot(player.x - stand.x, player.y - stand.y) > SEEN_WITHIN) {
        const { x, y } = player;
        player = [{ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }].find((tile) => left[tile.y]?.[tile.x] === left[y][x] - 1)!;
      }
      expect(wayOff(collision, stand, player, nobody).length, `seed ${seed} from ${player.x},${player.y}`).toBeGreaterThan(10);
    }
    expect(raids).toBeGreaterThan(18);
  });
});

describe('TEAM PLANET running by with the parcel, so mission 3 is a chase (a newcomer, 22 Dec 2026: "That was just a walk")', () => {
  type Tile = { readonly x: number; readonly y: number };
  /** Half of what a laptop, a tall phone and a small one show, in tiles. */
  const SCREENS = { laptop: { across: 12, down: 7 }, 'tall phone': { across: 6, down: 13 }, 'small phone': { across: 6, down: 7 } } as const;
  const viewFrom = ({ x, y }: Tile, { across, down }: { across: number; down: number }): { left: number; right: number; top: number; bottom: number } => ({
    left: x - across,
    right: x + across,
    top: y - down,
    bottom: y + down,
  });
  const shows = ({ x, y }: Tile, view: ReturnType<typeof viewFrom>): boolean => x >= view.left && x <= view.right && y - 1 >= view.top && y <= view.bottom;
  /** What is wrong with a run by, to a player who keeps walking `ahead` and to one who stands where they are. */
  const faults = ({ path }: PlanetPass, ahead: readonly Tile[], screen: { across: number; down: number }, open: (tile: Tile) => boolean): string[] => {
    const found: string[] = [];
    const walking = (step: number): Tile => ahead[Math.min(ahead.length - 1, Math.floor((step * RUN_STEP_MS) / STEP_DURATION_MS))];
    if ([path[0], path[RUNS_BEHIND]].some((tile) => shows(tile, viewFrom(ahead[0], screen)))) found.push('starts in plain sight');
    if (path.some((tile) => !open(tile))) found.push('through a wall');
    if (path.slice(1).some((tile, index) => Math.abs(tile.x - path[index].x) + Math.abs(tile.y - path[index].y) !== 1)) found.push('jumps');
    let seen = 0;
    for (let step = 0; step + RUNS_BEHIND < path.length; step += 1) {
      const [other, first] = [path[step], path[step + RUNS_BEHIND]];
      if ([walking(step), ahead[0]].some((at) => Math.min(apart(first, at), apart(other, at)) < 2)) found.push(`through the player at step ${step}`);
      if (apart(first, other) < 1) found.push(`through each other at step ${step}`);
      seen += shows(first, viewFrom(walking(step), screen)) ? 1 : 0;
    }
    if (seen < PASS_SEEN_STEPS) found.push(`seen for ${seen} steps`);
    return found;
  };

  it('is due once the player has set off, and once more a good way on, and never near where they are met over it', () => {
    const parcel = planetSightingFor('oaks-parcel')!;
    expect(passDue(parcel, { taken: 0, left: 160, passed: [] })).toBeUndefined();
    expect(passDue(parcel, { taken: 6, left: 154, passed: [] })).toBe('That kid again! RUN!');
    expect(passDue(parcel, { taken: 40, left: 154 - PASS_AGAIN_AFTER + 1, passed: [154] })).toBeUndefined();
    expect(passDue(parcel, { taken: 70, left: 154 - PASS_AGAIN_AFTER, passed: [154] })).toBe('Still behind us?!');
    expect(passDue(parcel, { taken: 200, left: PASS_LEAST_LEFT, passed: [220, 154] })).toBeUndefined();
    // With no walk to it from here, or it nearly in sight.
    expect(passDue(parcel, { taken: 6, left: -1, passed: [] })).toBeUndefined();
    expect(passDue(parcel, { taken: 6, left: PASS_LEAST_LEFT - 1, passed: [] })).toBeUndefined();
    // The first two missions are as they were: over the thing, and not before.
    for (const number of [1, 2]) {
      expect(passDue(planetSightingFor(ladderErrand(number).id)!, { taken: 6, left: 154, passed: [] })).toBeUndefined();
    }
  });

  it('comes in from off the screen, out onto the road ahead, and is gone up it', () => {
    const field = open(90, 90);
    const ahead = Array.from({ length: 70 }, (_, step) => ({ x: 45, y: 80 - step }));
    for (const screen of Object.values(SCREENS)) {
      const pass = runPast(field, ahead, viewFrom(ahead[0], screen), nobody, nobody)!;
      expect(faults(pass, ahead, screen, () => true)).toEqual([]);
      expect(ahead).toContainEqual(pass.path[pass.joins]);
      expect(pass.path.at(-1)!.y).toBeLessThan(ahead[0].y - 30);
    }
    // Shut in a lane with no side to come from, or with somebody stood in the road: not from here.
    const lane = field.map((row) => row.map((_, x) => x !== 45));
    const laptop = viewFrom(ahead[0], SCREENS.laptop);
    expect(runPast(lane, ahead, laptop, nobody, nobody)).toBeUndefined();
    expect(runPast(field, ahead, laptop, ({ x, y }) => x === 45 && y === 78, nobody)).toBeUndefined();
  });

  it.each(straightLandings(3))('has a way by within a few steps of %s, on every screen and every raid', (landing) => {
    const missing: string[] = [];
    let raids = 0;
    for (let seed = 1; seed <= 8; seed += 1) {
      const raid = missionRaid(3, landing, seed);
      if (!raid) continue;
      raids += 1;
      const { collision, layers } = raid.map;
      const walk = [raid.landing.position, ...compassWalk(raid.map, collision, raid.landing.position, raid.thing, compassCosts(raid.map))!];
      const under = ({ x, y }: Tile): boolean => (layers.canopy.tiles[y]?.[x] ?? -1) >= 0 || (layers.brim.tiles[y]?.[x] ?? -1) >= 0;
      for (const [name, screen] of Object.entries(SCREENS)) {
        const step = [4, 5, 6, 7, 8].find((from) => runPast(collision, walk.slice(from), viewFrom(walk[from], screen), nobody, under));
        const pass = step === undefined ? undefined : runPast(collision, walk.slice(step), viewFrom(walk[step], screen), nobody, under);
        const wrong = pass ? faults(pass, walk.slice(step), screen, ({ x, y }) => collision[y][x] === false) : ['no way by'];
        missing.push(...wrong.map((fault) => `seed ${seed}, ${name}: ${fault}`));
      }
    }
    expect(raids).toBeGreaterThan(5);
    expect(missing).toEqual([]);
  });
});
