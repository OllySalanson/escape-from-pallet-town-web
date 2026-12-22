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
import { TILE_SIZE } from '../worldMap';
import { atRow, FIGURE_BAND } from '../world/depths';
import { BaseScene, RAIL_BALL_LIFT } from './BaseScene';

/**
 * The fresh-player playtest of 2 Dec 2026: walking straight up the runner
 * faces the middle ball from the tile under it, and the marker over the
 * player's head stood on the very ball being chosen.
 */
function railFaced(facing: string, standing = { x: FIRST_STANDING.x, y: RAIL_BALLS.y + 1 }) {
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  const balls = new Map(
    (['bulbasaur', 'charmander', 'squirtle'] as const).map((id) => {
      const image = { y: 0, depth: 0, setY(y: number) { this.y = y; return this; }, setDepth(depth: number) { this.depth = depth; return this; } };
      return [id, image] as const;
    }),
  );
  Object.assign(scene, {
    starterPreview: { show: vi.fn() },
    dialogBox: { visible: false },
    targetTile: null,
    currentTile: standing,
    facing,
    askedBall: null,
    canTakeAPointer: () => true,
    pointedBall: null,
    railBalls: balls,
  });
  (scene as unknown as { settleStarterPreview(): void }).settleStarterPreview();
  return balls;
}

describe("the ball looked at on THE RAID ARENA's rail", () => {
  it('rises off its ledge and is drawn over whoever faces it from below', () => {
    const balls = railFaced('up');
    const middle = balls.get('charmander')!;
    expect(middle.y).toBe(RAIL_BALLS.y * TILE_SIZE - RAIL_BALL_LIFT);
    // Over a figure standing on the row below the rail.
    expect(middle.depth).toBeGreaterThan(atRow(FIGURE_BAND, RAIL_BALLS.y + 1));
    for (const other of ['bulbasaur', 'squirtle'] as const) {
      expect(balls.get(other)!.y).toBe(RAIL_BALLS.y * TILE_SIZE);
      expect(balls.get(other)!.depth).toBeLessThan(FIGURE_BAND);
    }
  });

  // A player who does not play games stood right under SQUIRTLE, turned along the
  // rail to Oak, and nothing came up for twelve seconds (22 Dec 2026).
  it('is the one stood in front of, whichever way the player is turned', () => {
    for (const facing of ['left', 'right', 'down']) {
      const balls = railFaced(facing, { x: RAIL_BALLS.x + 2, y: RAIL_BALLS.y + 1 });
      expect(balls.get('squirtle')!.y).toBe(RAIL_BALLS.y * TILE_SIZE - RAIL_BALL_LIFT);
      expect(balls.get('charmander')!.y).toBe(RAIL_BALLS.y * TILE_SIZE);
    }
  });

  it('sits back on its ledge once nothing is looked at', () => {
    const balls = railFaced('up', { x: FIRST_STANDING.x, y: RAIL_BALLS.y + 2 });
    for (const ball of balls.values()) {
      expect(ball.y).toBe(RAIL_BALLS.y * TILE_SIZE);
      expect(ball.depth).toBeLessThan(FIGURE_BAND);
    }
  });
});
