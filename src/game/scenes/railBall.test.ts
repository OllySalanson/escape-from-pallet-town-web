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

import { FIRST_STANDING, RAIL_BALLS } from '../base/starterTable';
import type { StarterSpeciesId } from '../stash';
import { BaseScene } from './BaseScene';

/** The rail as the player stands and faces it: who is out, and which balls are still shut on it. */
function railFaced(facing: string, standing = { x: FIRST_STANDING.x, y: RAIL_BALLS.y + 1 }, over: Record<string, unknown> = {}) {
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  const shut = new Set<string>();
  const balls = new Map(
    (['bulbasaur', 'charmander', 'squirtle'] as const).map((id) => [id, { setVisible: (seen: boolean) => (seen ? shut.add(id) : shut.delete(id)) }] as const),
  );
  let out: StarterSpeciesId | null = null;
  Object.assign(scene, {
    railPartners: { update: (looked: StarterSpeciesId | null) => (out = looked), inItsBall: (id: string) => id !== out },
    dialogBox: { visible: false },
    targetTile: null,
    currentTile: standing,
    facing,
    askedBall: null,
    canTakeAPointer: () => true,
    pointedBall: null,
    railBalls: balls,
    ...over,
  });
  (scene as unknown as { settleRailPartners(deltaMs: number): void }).settleRailPartners(16);
  return { out: out as StarterSpeciesId | null, shut: [...shut] };
}

describe("the ball looked at on THE RAID ARENA's rail", () => {
  it('opens, and the other two stay shut', () => {
    expect(railFaced('up')).toEqual({ out: 'charmander', shut: ['bulbasaur', 'squirtle'] });
  });

  // A player who does not play games stood right under SQUIRTLE, turned along the
  // rail to Oak, and nothing came up for twelve seconds (22 Dec 2026).
  it('is the one stood in front of, whichever way the player is turned', () => {
    for (const facing of ['left', 'right', 'down']) {
      expect(railFaced(facing, { x: RAIL_BALLS.x + 2, y: RAIL_BALLS.y + 1 }).out).toBe('squirtle');
    }
  });

  it('shuts again once nothing is looked at', () => {
    expect(railFaced('up', { x: FIRST_STANDING.x, y: RAIL_BALLS.y + 2 })).toEqual({ out: null, shut: ['bulbasaur', 'charmander', 'squirtle'] });
    // And the moment the player steps off along the rail.
    expect(railFaced('left', undefined, { targetTile: { x: RAIL_BALLS.x, y: RAIL_BALLS.y + 1 } }).out).toBeNull();
  });

  it('stays open under its own question', () => {
    expect(railFaced('up', undefined, { askedBall: 'charmander', dialogBox: { visible: true }, canTakeAPointer: () => false }).out).toBe('charmander');
  });
});

describe('a finger on the rail', () => {
  const pointed = (tile: { x: number; y: number }, byTouch: boolean, over: StarterSpeciesId | null = null) => {
    const scene = BaseScene.prototype as unknown as { ballUnder: unknown; pointAtHall(this: object, pointer: object, byTouch: boolean): void };
    const walked: { tile: unknown; asked: unknown }[] = [];
    let asked: unknown = null;
    const stand = {
      choosing: true,
      somebodyIsDue: false,
      ballUnder: scene.ballUnder,
      canTakeAPointer: () => true,
      stillTappingThrough: () => false,
      tileUnder: () => tile,
      cameras: { main: { getWorldPoint: () => ({ x: 0, y: 0 }) } },
      railPartners: { over: () => over },
      askForBall: (ball: unknown) => (asked = ball),
      walkThen: ([to]: unknown[], _facing: unknown, then: () => void) => {
        then();
        walked.push({ tile: to, asked });
      },
    };
    scene.pointAtHall.call(stand, { x: 0, y: 0 }, byTouch);
    return walked;
  };

  it('is a press on the ball it lands on, or on whoever is out over it', () => {
    expect(pointed({ x: RAIL_BALLS.x, y: RAIL_BALLS.y }, false)).toEqual([{ tile: { x: RAIL_BALLS.x, y: RAIL_BALLS.y + 1 }, asked: 'bulbasaur' }]);
    // Its head, two tiles over its ball.
    expect(pointed({ x: RAIL_BALLS.x + 1, y: RAIL_BALLS.y - 3 }, false, 'charmander')).toEqual([{ tile: { x: RAIL_BALLS.x + 1, y: RAIL_BALLS.y + 1 }, asked: 'charmander' }]);
    // The next one's ball is that one's, though somebody stands over it.
    expect(pointed({ x: RAIL_BALLS.x + 2, y: RAIL_BALLS.y }, false, 'charmander')[0].asked).toBe('squirtle');
  });

  it('may land a tile off a ball, and a mouse may not', () => {
    const beside = { x: RAIL_BALLS.x + 2, y: RAIL_BALLS.y + 1 };
    expect(pointed(beside, true)[0].asked).toBe('squirtle');
    expect(pointed(beside, false)).toEqual([]);
    expect(pointed({ x: RAIL_BALLS.x + 1, y: RAIL_BALLS.y + 4 }, true)).toEqual([]);
  });
});
