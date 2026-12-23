/**
 * The hall's walk on a key held against a stair of its curve, through the scene's
 * own question (`base/arenaWalk.ts` is what it asks). A tap only turns; a key held,
 * or a walk already going, goes on round; and no other room does it at all.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

import { BaseScene } from './BaseScene';
import { ARENA_KEEPER_TILE, ARENA_MAT, arenaCollision } from '../base/arenaHall';
import { GATEWAY } from '../base/railGate';
import { SLIDE_AFTER_MS } from '../base/arenaWalk';
import { PEEK_AFTER_MS } from '../base/hallCamera';
import { OAK_AT_THE_RAIL, RAIL_BALLS, ballTile } from '../base/starterTable';
import type { GridPosition } from '../movement/gridMovement';
import { STARTER_SPECIES } from '../stash';

const SOLID = arenaCollision();
/** On the rail, pressing right along a stair of the south-east curve, which goes on up and round. */
const AT_THE_STAIR: GridPosition = { x: 52, y: 55 };
const held = { up: false, down: false, left: false, right: true };
const nobody = { up: false, down: false, left: false, right: false };
const planned = { facing: 'right' as const, target: null };

const scene = (arena: unknown) =>
  ({
    arena,
    currentTile: AT_THE_STAIR,
    walkPlan: null,
    pressedAtStairMs: 0,
    place: { room: { room: { keeper: { position: ARENA_KEEPER_TILE } } } },
    rivalHere: null,
    leadersHere: [],
    walkers: [],
    leaderOn: (BaseScene.prototype as unknown as { leaderOn: unknown }).leaderOn,
    rivalOn: (BaseScene.prototype as unknown as { rivalOn: unknown }).rivalOn,
    isBlocked: (tile: GridPosition) => SOLID[tile.y]?.[tile.x] ?? true,
    personOn: (BaseScene.prototype as unknown as { personOn: unknown }).personOn,
  }) as unknown as { pressedAtStairMs: number };

const round = (self: unknown, input: typeof held, walkingOn: boolean, deltaMs: number) =>
  (
    BaseScene.prototype as unknown as {
      roundTheStair(this: unknown, p: typeof planned, i: typeof held, w: boolean, d: number): { side: string | null; waiting: boolean };
    }
  ).roundTheStair.call(self, planned, input, walkingOn, deltaMs);

describe("a key held against a stair of THE RAID ARENA's curve", () => {
  it('waits a moment from standing, so a tap only turns the player', () => {
    const self = scene({});
    expect(round(self, held, false, SLIDE_AFTER_MS - 1)).toEqual({ side: null, waiting: true });
  });

  it('goes on round once the key has been held', () => {
    const self = scene({});
    round(self, held, false, SLIDE_AFTER_MS - 1);
    expect(round(self, held, false, 1).side).not.toBeNull();
  });

  it('goes straight round when the walk is already going', () => {
    expect(round(scene({}), held, true, 0).side).not.toBeNull();
  });

  it('forgets the press when the key comes up', () => {
    const self = scene({});
    round(self, held, false, SLIDE_AFTER_MS - 1);
    expect(round(self, nobody, false, 1)).toEqual({ side: null, waiting: false });
    expect(self.pressedAtStairMs).toBe(0);
  });

  it('is only ever the hall: no other room goes round anything', () => {
    expect(round(scene(null), held, true, 1000)).toEqual({ side: null, waiting: false });
  });

  // Held behind Oak while he waited at the great doors, a player slid round him
  // and went up the hall beside him rather than behind him (the first-session
  // critic's tenth round, 10 Dec 2026).
  it('never goes round somebody walking there: the player stops behind them', () => {
    const ahead = { x: AT_THE_STAIR.x + 1, y: AT_THE_STAIR.y };
    const self = Object.assign(scene({}), {
      walkers: [{ holds: (tile: GridPosition) => tile.x === ahead.x && tile.y === ahead.y }],
      isBlocked: (tile: GridPosition) => (tile.x === ahead.x && tile.y === ahead.y) || (SOLID[tile.y]?.[tile.x] ?? true),
    });
    expect(round(self, held, true, 1000)).toEqual({ side: null, waiting: false });
  });
});

describe('a key held along the rail to a new partner', () => {
  const at = (x: number, facing: 'right' | 'up') => {
    const solid = [...STARTER_SPECIES.map(({ id }) => ballTile(id)), OAK_AT_THE_RAIL];
    const self = Object.assign(scene({}), {
      choosing: true,
      currentTile: { x, y: RAIL_BALLS.y + 1 },
      place: { room: { room: {}, people: [{ tile: OAK_AT_THE_RAIL }] } },
      isBlocked: (tile: GridPosition) => solid.some((each) => each.x === tile.x && each.y === tile.y),
    });
    return (
      BaseScene.prototype as unknown as { roundTheStair(this: unknown, p: object, i: object, w: boolean, d: number): { side: string | null } }
    ).roundTheStair.call(self, { facing, target: null }, { ...nobody, [facing]: true }, true, 1000).side;
  };

  it('stops in front of the last of them, and not a step back round OAK', () => {
    expect(at(RAIL_BALLS.x + 2, 'right')).toBeNull();
  });

  it('stops in front of whichever it was held up to', () => {
    for (const { id } of STARTER_SPECIES) {
      expect(at(ballTile(id).x, 'up')).toBeNull();
    }
  });
});

/** At the head of the runner, stood in the open gate: the pit straight ahead, up. */
const AT_THE_RAIL: GridPosition = { x: ARENA_MAT.x, y: GATEWAY.y };
const up = { up: true, down: false, left: false, right: false };
const facingUp = { facing: 'up' as const, target: null };

const lean = (self: unknown, input: typeof up, walkingOn: boolean, heldMs: number, decision = facingUp) =>
  (
    BaseScene.prototype as unknown as {
      leanOverTheRail(this: unknown, p: typeof facingUp, i: typeof up, w: boolean, h: number): boolean;
    }
  ).leanOverTheRail.call(self, decision, input, walkingOn, heldMs);

const atTheRail = (arena: unknown = {}) =>
  ({ ...(scene(arena) as object), currentTile: AT_THE_RAIL, peekPressMs: 0, peeking: false, leaningOver: false }) as unknown as {
    peekPressMs: number;
    peeking: boolean;
    leaningOver: boolean;
  };

describe("leaning over THE RAID ARENA's fence", () => {
  it('is the key towards the pit, from standing at the rail: the view goes out at once, and the figure leans once it is held', () => {
    const self = atTheRail();
    expect(lean(self, up, false, PEEK_AFTER_MS - 1)).toBe(true);
    expect(self).toMatchObject({ peeking: true, leaningOver: false, peekPressMs: PEEK_AFTER_MS - 1 });
    expect(lean(self, up, false, PEEK_AFTER_MS)).toBe(true);
    expect(self).toMatchObject({ peeking: true, leaningOver: true });
  });

  it('is never a step walked on into the fence: that still goes round a curve', () => {
    const self = atTheRail();
    expect(lean(self, up, true, 1000)).toBe(false);
    expect(self.peeking).toBe(false);
  });

  it('is no other key, and nowhere but the hall', () => {
    expect(lean(atTheRail(), held, false, 1000, { facing: 'right' as never, target: null })).toBe(false);
    expect(lean(atTheRail(null), up, false, 1000)).toBe(false);
    // On the stair of the south-east curve the key that walks round is not the one that leans over.
    const stair = { ...(scene({}) as object), peekPressMs: 0, peeking: false, leaningOver: false };
    expect(lean(stair, held, false, 1000, { facing: 'right' as never, target: null })).toBe(false);
  });

  it('is not a key that takes a step', () => {
    expect(lean(atTheRail(), up, false, 1000, { facing: 'up', target: { x: AT_THE_RAIL.x, y: AT_THE_RAIL.y - 1 } as never })).toBe(false);
  });
});
