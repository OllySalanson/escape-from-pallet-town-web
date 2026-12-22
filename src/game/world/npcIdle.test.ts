import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import {
  GIVE_WAY_MS,
  IDLE_STEP_MS,
  WATCH_REACH,
  advanceIdleFigures,
  facingTowards,
  giveWay,
  holdingStill,
  waitingBeside,
  watching,
  createIdleFigures,
  idleBeatTiles,
  idleFrames,
  idleHeldTiles,
  stepDirection,
  type IdleFigure,
} from './npcIdle';
import { WORLD_ENTITIES, type WorldEntity } from './npcs';

const townsperson = (overrides: Partial<WorldEntity> = {}): WorldEntity => ({
  id: 'walker',
  mapId: 'pallet-town',
  kind: 'npc',
  position: { x: 4, y: 4 },
  facing: 'down',
  dialogLines: ['Morning.'],
  idle: { roam: [{ x: 5, y: 4 }], glances: ['left'], beatMs: 1000 },
  ...overrides,
});

/** A figure standing exactly on its mark, with its next beat due now. */
const due = (entity: WorldEntity): IdleFigure[] =>
  createIdleFigures([entity], () => 0).map((figure) => ({ ...figure, untilBeatMs: 0 }));

const anywhere = () => true;

describe('an authored beat', () => {
  it('is the tile a person was placed on plus wherever they drift', () => {
    expect(idleBeatTiles(townsperson())).toEqual([
      { x: 4, y: 4 },
      { x: 5, y: 4 },
    ]);
  });

  it('is only the placed tile for anyone with no schedule', () => {
    expect(idleBeatTiles(townsperson({ idle: undefined }))).toEqual([{ x: 4, y: 4 }]);
  });

  it('names the single step between two tiles, and nothing further apart', () => {
    expect(stepDirection({ x: 4, y: 4 }, { x: 5, y: 4 })).toBe('right');
    expect(stepDirection({ x: 4, y: 4 }, { x: 4, y: 3 })).toBe('up');
    expect(stepDirection({ x: 4, y: 4 }, { x: 6, y: 4 })).toBeNull();
    expect(stepDirection({ x: 4, y: 4 }, { x: 5, y: 5 })).toBeNull();
  });
});

describe('townsfolk keeping their own time', () => {
  it('takes only signs and people with a schedule, never a sign', () => {
    const figures = createIdleFigures(
      [townsperson(), townsperson({ id: 'post', kind: 'sign' }), townsperson({ id: 'still', idle: undefined })],
      () => 0.5,
    );

    expect(figures.map(({ id }) => id)).toEqual(['walker']);
  });

  /**
   * A map that has just been built must not fire every figure on the same
   * frame: a street of people all turning at once is a machine, not a place.
   */
  it('staggers the first beat across the people on the map', () => {
    const rolls = [0, 0.5, 1];
    let index = 0;
    const figures = createIdleFigures(
      [townsperson({ id: 'a' }), townsperson({ id: 'b' }), townsperson({ id: 'c' })],
      () => rolls[index++ % rolls.length],
    );

    expect(new Set(figures.map(({ untilBeatMs }) => untilBeatMs)).size).toBe(3);
    for (const figure of figures) {
      expect(figure.untilBeatMs).toBeGreaterThan(0);
      expect(figure.untilBeatMs).toBeLessThanOrEqual(1000);
    }
  });

  it('walks onto a beat tile and turns the way it went', () => {
    const figures = advanceIdleFigures(due(townsperson()), {
      deltaMs: 16,
      frozen: false,
      isTileFree: anywhere,
      random: () => 0,
    });

    expect(figures[0].position).toEqual({ x: 5, y: 4 });
    expect(figures[0].facing).toBe('right');
    expect(figures[0].walk).toEqual({ from: { x: 4, y: 4 }, elapsedMs: 0 });
  });

  /**
   * A stride is elapsed milliseconds, not a tween, so a 100ms test-mode frame
   * covers exactly as much of it as six 16ms ones - the rule `stepClock.ts`
   * holds the player's own walk to, and `cutscene.ts` its actors'.
   */
  it('walks a tile on elapsed time, at the same pace however the frames fall', () => {
    const step = (figures: IdleFigure[], deltaMs: number, ticks: number): IdleFigure[] => {
      let walked = figures;
      for (let tick = 0; tick < ticks; tick += 1) {
        walked = advanceIdleFigures(walked, { deltaMs, frozen: false, isTileFree: anywhere, random: () => 0 });
      }
      return walked;
    };
    const started = advanceIdleFigures(due(townsperson()), {
      deltaMs: 0.0001,
      frozen: false,
      isTileFree: anywhere,
      random: () => 0,
    });

    const coarse = idleFrames(step(started, 100, 1))[0];
    const fine = idleFrames(step(started, 100 / 6, 6))[0];
    expect(coarse.x).toBeCloseTo(fine.x, 6);
    expect(coarse.striding).toBe(true);
    // A third of the way across, so the figure is between its two tiles.
    expect(coarse.x).toBeCloseTo(4 + 100 / IDLE_STEP_MS, 6);

    // And it is over when the stride is, with the next beat counted from there.
    const landed = step(started, IDLE_STEP_MS, 1);
    expect(landed[0].walk).toBeNull();
    expect(landed[0].untilBeatMs).toBe(1000);
    expect(idleFrames(landed)[0]).toEqual({ id: 'walker', x: 5, y: 4, facing: 'right', striding: false });
  });

  /**
   * A figure owns both ends of its step until it is over: the player must never
   * be let through the tile it is crossing.
   */
  it('holds the tile it is leaving until the stride is done', () => {
    const walking = advanceIdleFigures(due(townsperson()), {
      deltaMs: 16,
      frozen: false,
      isTileFree: anywhere,
      random: () => 0,
    });

    expect(idleHeldTiles(walking[0])).toEqual([{ x: 5, y: 4 }, { x: 4, y: 4 }]);
    const landed = advanceIdleFigures(walking, {
      deltaMs: IDLE_STEP_MS,
      frozen: false,
      isTileFree: anywhere,
      random: () => 0,
    });
    expect(idleHeldTiles(landed[0])).toEqual([{ x: 5, y: 4 }]);
  });

  it('turns on the spot when the way is taken rather than forcing the step', () => {
    const figures = advanceIdleFigures(due(townsperson()), {
      deltaMs: 16,
      frozen: false,
      isTileFree: (tile: GridPosition) => !(tile.x === 5 && tile.y === 4),
      random: () => 0,
    });

    expect(figures[0].walk).toBeNull();
    expect(figures[0].position).toEqual({ x: 4, y: 4 });
    expect(figures[0].facing).toBe('left');
  });

  /**
   * A person who steps on every beat is a metronome. Steps and turns are drawn
   * from the same list, so a figure with one roam tile and two glances walks
   * one beat in three.
   */
  it('draws its walking and its looking about from the same list', () => {
    const rolls = [0, 0.5, 0.9];
    let index = 0;
    let figures = due(townsperson());
    const beats: string[] = [];
    for (let beat = 0; beat < rolls.length; beat += 1) {
      const advanced = advanceIdleFigures(figures, {
        deltaMs: 16,
        frozen: false,
        isTileFree: anywhere,
        random: () => rolls[index++ % rolls.length],
      });
      beats.push(advanced[0].walk ? 'stepped' : `turned ${advanced[0].facing}`);
      figures = advanced.map((figure) => ({ ...figure, walk: null, untilBeatMs: 0 }));
    }

    expect(beats.filter((beat) => beat === 'stepped').length).toBe(1);
    expect(beats.filter((beat) => beat.startsWith('turned')).length).toBe(2);
  });

  it('does nothing at all for a figure hemmed in with only one way to look', () => {
    const figures = advanceIdleFigures(
      due(townsperson({ idle: { roam: [{ x: 5, y: 4 }], beatMs: 1000 } })),
      { deltaMs: 16, frozen: false, isTileFree: () => false, random: () => 0 },
    );

    expect(figures[0].walk).toBeNull();
    expect(figures[0].position).toEqual({ x: 4, y: 4 });
    expect(figures[0].untilBeatMs).toBe(1000);
  });

  it('turns on the spot for anyone with nowhere to drift', () => {
    const figures = advanceIdleFigures(
      due(townsperson({ idle: { glances: ['up'], beatMs: 1000 } })),
      { deltaMs: 16, frozen: false, isTileFree: anywhere, random: () => 0 },
    );

    expect(figures[0].walk).toBeNull();
    expect(figures[0].facing).toBe('up');
  });

  /** A person who walked off mid-sentence leaves their own words in the air. */
  it('stops dead while there is something on screen to read', () => {
    const before = due(townsperson());

    const figures = advanceIdleFigures(before, {
      deltaMs: 5000,
      frozen: true,
      isTileFree: anywhere,
      random: () => 0,
    });

    expect(figures).toEqual(before);
  });

  it('counts a frame down rather than beating on every one of them', () => {
    const figures = advanceIdleFigures(createIdleFigures([townsperson()], () => 1), {
      deltaMs: 16,
      frozen: false,
      isTileFree: anywhere,
      random: () => 0,
    });

    expect(figures[0].walk).toBeNull();
    expect(figures[0].untilBeatMs).toBe(1000 - 16);
  });
});

describe('the townsfolk the game ships', () => {
  const beats = WORLD_ENTITIES.filter((entity) => entity.idle !== undefined);

  it('gives a beat only to townsfolk, never to a sign', () => {
    expect(beats.every((entity) => entity.kind === 'npc')).toBe(true);
    expect(beats.length).toBeGreaterThan(0);
  });

  /**
   * Two neighbours on the same interval march in step, and a street of people
   * moving together reads as a machine.
   */
  it('gives every person on a map an interval of their own', () => {
    const byMap = new Map<string, number[]>();
    for (const entity of beats) {
      byMap.set(entity.mapId, [...(byMap.get(entity.mapId) ?? []), entity.idle!.beatMs]);
    }
    for (const [mapId, intervals] of byMap) {
      expect(`${mapId}: ${new Set(intervals).size} of ${intervals.length}`).toBe(
        `${mapId}: ${intervals.length} of ${intervals.length}`,
      );
    }
  });
});

describe('a townsperson walked into', () => {
  // Mill Square by the fountain (the fresh-phone hunt, 2 Dec 2026, finding 3):
  // a man on his home tile beside the player, his beat a tile north and south.
  const man = townsperson({ position: { x: 88, y: 162 }, facing: 'up', idle: { roam: [{ x: 88, y: 161 }, { x: 88, y: 163 }], glances: ['up'], beatMs: 1900 } });
  const standing = (): IdleFigure[] => createIdleFigures([man], () => 0.5).map((figure) => ({ ...figure, untilBeatMs: 1900 }));
  const frames = (figures: IdleFigure[], ms: number): IdleFigure[] => {
    let now = figures;
    for (let at = 0; at < ms; at += 100) {
      now = advanceIdleFigures(now, { deltaMs: 100, frozen: false, isTileFree: anywhere, random: () => 0.99 });
    }
    return now;
  };

  it('steps aside along their beat in a moment, rather than turning on the spot for as long as they like', () => {
    const bumped = giveWay(standing(), { x: 88, y: 162 }, anywhere, () => 0);
    expect(bumped[0].untilBeatMs).toBeLessThanOrEqual(GIVE_WAY_MS);
    // random 0.99 would have been a turn on an ordinary beat: this one is a step.
    const after = frames(bumped, GIVE_WAY_MS + IDLE_STEP_MS);
    expect(after[0].position).not.toEqual({ x: 88, y: 162 });
    expect(after[0].walk).toBeNull();
  });

  it('only steps to a tile that is free', () => {
    const north = { x: 88, y: 161 };
    const bumped = giveWay(standing(), { x: 88, y: 162 }, (tile) => tile.y !== north.y, () => 0);
    expect(bumped[0].stepAsideTo).toEqual({ x: 88, y: 163 });
  });

  it('is left alone with nowhere of their beat to go, or when somebody else was walked into', () => {
    expect(giveWay(standing(), { x: 88, y: 162 }, () => false, () => 0)[0]).toEqual(standing()[0]);
    expect(giveWay(standing(), { x: 89, y: 162 }, anywhere, () => 0)[0]).toEqual(standing()[0]);
  });
});

/**
 * The ODDISH in MILLBROOK's garden hopped between its spots, so SPACE often met
 * empty grass (a non-gamer's playtest, 22 Dec 2026).
 */
describe('ground a beat keeps off: the tiles round a player’s own things', () => {
  // Carter, "Mind your backs!", outside the shed in THE CROSSING: his post and two tiles along.
  const porter = townsperson({
    id: 'carter',
    position: { x: 137, y: 157 },
    facing: 'right',
    idle: { roam: [{ x: 138, y: 157 }, { x: 139, y: 157 }], glances: ['down'], beatMs: 1000 },
  });
  const things = { x: 137, y: 156 };
  const beside = (tile: GridPosition): boolean => Math.max(Math.abs(tile.x - things.x), Math.abs(tile.y - things.y)) <= 1;
  /** Every tile he stood on, second by second, whatever the dice say. */
  const stood = (figures: IdleFigure[], roll: number, keepsOff?: (tile: GridPosition) => boolean): number[] => {
    let now = figures;
    const tiles: number[] = [];
    for (let ms = 0; ms < 60_000; ms += 100) {
      now = advanceIdleFigures(now, { deltaMs: 100, frozen: false, isTileFree: anywhere, random: () => roll, keepsOff });
      tiles.push(now[0].position.x);
    }
    return tiles;
  };

  it('is walked off along the beat, and not stopped on again', () => {
    for (const roll of [0, 0.4, 0.99]) {
      expect(stood(due(porter), roll, beside).slice(30).every((x) => x === 139)).toBe(true);
    }
    // With nothing lying there he keeps his whole beat.
    expect(new Set(stood(due(porter), 0)).size).toBeGreaterThan(1);
  });

  it('is where somebody with nowhere else to stand is left, looking about', () => {
    const post = townsperson({ position: { x: 137, y: 157 }, idle: { roam: [{ x: 138, y: 157 }], glances: ['left'], beatMs: 1000 } });
    const [after] = advanceIdleFigures(due(post), { deltaMs: 16, frozen: false, isTileFree: anywhere, random: () => 0, keepsOff: beside });
    expect(after.position).toEqual({ x: 137, y: 157 });
    expect(after.facing).toBe('left');
  });
});

describe('a standing Pokemon the player has walked up to', () => {
  const oddish = townsperson({ id: 'garden-oddish', pokemon: 'oddish', facing: 'down', idle: { roam: [{ x: 4, y: 5 }], beatMs: 1000 } });
  const beside = { x: 3, y: 4 };
  const frame = (figures: IdleFigure[], ids: readonly string[]): IdleFigure[] =>
    waitingBeside(figures, advanceIdleFigures(figures, { deltaMs: 100, frozen: false, isTileFree: anywhere, random: () => 0 }), ids, beside);

  it('stands still and looks at them for as long as they are beside it', () => {
    let figures = due(oddish);
    for (let at = 0; at < 100; at += 1) figures = frame(figures, ['garden-oddish']);
    expect(figures[0]).toMatchObject({ position: { x: 4, y: 4 }, facing: 'left', walk: null });
  });

  it('is back on its beat when they walk off', () => {
    expect(frame(frame(due(oddish), ['garden-oddish']), [])[0].walk).not.toBeNull();
  });

  it('still steps aside once it is told to', () => {
    let figures = giveWay(due(oddish), { x: 4, y: 4 }, anywhere, () => 0);
    for (let at = 0; at < 10; at += 1) figures = frame(figures, ['garden-oddish']);
    expect(figures[0]).toMatchObject({ position: { x: 4, y: 5 }, walk: null });
  });
});

describe('the first raid\'s Pidgey to catch (the fresh-phone hunt, 2 Dec 2026, finding 21)', () => {
  const pidgey = townsperson({ id: 'square-pidgey', pokemon: 'pidgey', idle: { roam: [{ x: 5, y: 4 }], beatMs: 1000 } });
  const step = (figures: IdleFigure[]): IdleFigure[] =>
    advanceIdleFigures(figures, { deltaMs: 100, frozen: false, isTileFree: anywhere, random: () => 0 });

  it('stands where the compass points, however long the player takes to walk up', () => {
    let figures = due(pidgey);
    for (let frame = 0; frame < 100; frame += 1) {
      figures = holdingStill(figures, step(figures), 'square-pidgey');
    }
    expect(figures[0].position).toEqual({ x: 4, y: 4 });
    expect(figures[0].walk).toBeNull();
  });

  it('finishes a step it was already taking, so it is never left between two tiles', () => {
    let figures = step(due(pidgey));
    expect(figures[0].walk).not.toBeNull();
    for (let frame = 0; frame < 20; frame += 1) {
      figures = holdingStill(figures, step(figures), 'square-pidgey');
    }
    expect(figures[0].walk).toBeNull();
  });

  it('lets every other figure keep its beat', () => {
    const figures = due(pidgey);
    expect(holdingStill(figures, step(figures), undefined)[0].walk).not.toBeNull();
  });
});

/**
 * The Gym Guide at THE RAID ARENA's door wears no "!": while he has a word on
 * the raid just had he turns to watch the player go by (`base/gymGuide.ts`).
 */
describe('a townsperson watching the player go by', () => {
  const guide = townsperson({ id: 'gym-guide', facing: 'right', idle: { roam: [{ x: 4, y: 5 }], glances: ['up', 'down'], beatMs: 1000 } });
  const step = (figures: IdleFigure[]): IdleFigure[] =>
    advanceIdleFigures(figures, { deltaMs: 100, frozen: false, isTileFree: anywhere, random: () => 0 });

  it('looks along whichever way the player is further off, and sideways on a tie', () => {
    const at = { x: 4, y: 4 };
    expect(facingTowards(at, { x: 9, y: 3 })).toBe('right');
    expect(facingTowards(at, { x: 1, y: 6 })).toBe('left');
    expect(facingTowards(at, { x: 5, y: 8 })).toBe('down');
    expect(facingTowards(at, { x: 3, y: 0 })).toBe('up');
    expect(facingTowards(at, { x: 6, y: 6 })).toBe('right');
    expect(facingTowards(at, at)).toBeUndefined();
  });

  it('stands where he is and turns to follow the player as they pass', () => {
    let figures = due(guide);
    for (const [player, facing] of [
      [{ x: 9, y: 3 }, 'right'],
      [{ x: 5, y: 7 }, 'down'],
      [{ x: 1, y: 5 }, 'left'],
    ] as const) {
      for (let frame = 0; frame < 30; frame += 1) {
        figures = watching(figures, step(figures), 'gym-guide', player);
      }
      expect(figures[0].position).toEqual({ x: 4, y: 4 });
      expect(figures[0].walk).toBeNull();
      expect(figures[0].facing).toBe(facing);
    }
  });

  it('keeps his beat while the player is out of reach, and finishes a step before he looks', () => {
    const far = { x: 4 + WATCH_REACH.across + 1, y: 4 };
    const figures = due(guide);
    expect(watching(figures, step(figures), 'gym-guide', far)).toEqual(step(figures));
    let stepping = step(due(guide));
    expect(stepping[0].walk).not.toBeNull();
    // Stepping down onto his roam tile, with the player behind him.
    expect(stepping[0].facing).toBe('down');
    for (let frame = 0; frame < 20; frame += 1) {
      stepping = watching(stepping, step(stepping), 'gym-guide', { x: 4, y: 1 });
    }
    expect(stepping[0].position).toEqual({ x: 4, y: 5 });
    expect(stepping[0].walk).toBeNull();
    expect(stepping[0].facing).toBe('up');
  });
});
