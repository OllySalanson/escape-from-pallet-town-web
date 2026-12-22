import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { getWorldMap } from '../worldMap';
import { isBlockedAt } from './mapStructure';
import { advanceIdleFigures, createIdleFigures, giveWay, GIVE_WAY_MS, IDLE_STEP_MS } from './npcIdle';

/**
 * Pat, in the 12 Dec 2026 usability test: walking down MILLBROOK green, the
 * player was held against the tree by NAN BIRCH, who stands in the one gap
 * between the tree and the bench and never moved. Walked into, she steps aside
 * onto the tree's foot, and the gap is the player's.
 */
describe('NAN BIRCH on MILLBROOK green', () => {
  const map = getWorldMap('greystone-vale');
  const nan = map.entities.find((entity) => entity.dialogLines[0] === 'Sit down, you look terrible.');
  const key = (tile: GridPosition): string => `${tile.x},${tile.y}`;

  it('stands in the gap between the tree and the bench', () => {
    expect(nan).toBeDefined();
    const { x, y } = nan!.position;
    // The tree beside the tile she stands below, and the bench beside her.
    expect(isBlockedAt(map.collision, x - 1, y - 1)).toBe(true);
    expect(isBlockedAt(map.collision, x + 1, y)).toBe(true);
  });

  it('steps aside when the player walks into her from above, and leaves them the gap', () => {
    const player = { x: nan!.position.x, y: nan!.position.y - 1 };
    let figures = createIdleFigures([nan!], () => 0.5).map((figure) => ({ ...figure, untilBeatMs: 60_000 }));
    const held = (): Set<string> => new Set(figures.map((figure) => key(figure.position)));
    const isTileFree = (tile: GridPosition): boolean =>
      !isBlockedAt(map.collision, tile.x, tile.y) && key(tile) !== key(player) && !held().has(key(tile));

    figures = giveWay(figures, nan!.position, isTileFree, () => 0.5);
    figures = advanceIdleFigures(figures, { deltaMs: GIVE_WAY_MS, frozen: false, isTileFree, random: () => 0.5 });
    figures = advanceIdleFigures(figures, { deltaMs: IDLE_STEP_MS, frozen: false, isTileFree, random: () => 0.5 });

    expect(figures[0].walk).toBeNull();
    expect(key(figures[0].position)).not.toBe(key(nan!.position));
    expect(isTileFree(nan!.position)).toBe(true);
  });
});
