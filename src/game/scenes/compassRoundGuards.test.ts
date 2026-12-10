import { describe, expect, it, vi } from 'vitest';
import { NEAR_JOB_TOP_WILD_LEVEL } from '../objectives/standingBoard';
import { GRASS_STEP_COST, SHIMMER_STEP_COST } from '../world/compassRoute';
import { stepCostAt, type StepCosts } from '../world/mapStructure';
import { WorldScene } from './WorldScene';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

interface Priced {
  routeCosts(): StepCosts;
  runSession: { pokemonMet: string[] };
}

/**
 * The compass leads round a guard above a fresh team's level wherever there
 * is a way round (`WorldScene.routeCosts`): priced by grass alone, it led mission 4's team
 * into THE POWDER STORE's level 11 ONIX, and its walk ahead took mission 8's
 * WATERING CAN out under THE APPLE CART's DODUO with a lane as short a row
 * north (the mid-game look, 10 Dec 2026). A gentle guard, at or below a fresh
 * team's level, is left on the road. The real scene's pricing, on a field of
 * seven by seven with a guard in the middle and tall grass in one corner.
 */
function fieldWithAGuard(pokemon = 'doduo', wildLevel = 7): Priced {
  const size = 7;
  const collision = Array.from({ length: size }, () => Array.from({ length: size }, () => false));
  const tallGrass = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => x === 0 && y === 0));
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentMap: {
      id: 'field',
      collision,
      tallGrass,
      entities: [{ id: 'guard', position: { x: 3, y: 3 }, pokemon, wildLevel, guards: { poiId: 'guarded', key: 'guarded', name: 'Guarded' } }],
    },
    collisionData: collision,
    runSession: { pokemonMet: [] },
    routeFields: new Map(),
  });
  return scene as unknown as Priced;
}

describe('the compass prices the ground of a standing guard above a fresh team’s level as it prices the shimmering patch', () => {
  it('puts the guard’s tile and its reach out of the way, and nothing else', () => {
    const scene = fieldWithAGuard();
    const costs = scene.routeCosts();
    for (const tile of [
      { x: 3, y: 3 },
      { x: 2, y: 2 },
      { x: 4, y: 3 },
      { x: 4, y: 4 },
    ]) {
      expect(stepCostAt(costs, tile.x, tile.y), `${tile.x},${tile.y}`).toBe(SHIMMER_STEP_COST);
    }
    expect(stepCostAt(costs, 5, 3)).toBe(1);
    expect(stepCostAt(costs, 0, 0)).toBe(GRASS_STEP_COST);
  });

  it.each([4, NEAR_JOB_TOP_WILD_LEVEL])('leaves a gentle WEEDLE at level %i on the road, to be met', (level) => {
    const costs = fieldWithAGuard('weedle', level).routeCosts();
    for (const tile of [
      { x: 3, y: 3 },
      { x: 2, y: 2 },
      { x: 4, y: 3 },
      { x: 4, y: 4 },
    ]) {
      expect(stepCostAt(costs, tile.x, tile.y), `${tile.x},${tile.y}`).toBe(1);
    }
    expect(stepCostAt(costs, 0, 0)).toBe(GRASS_STEP_COST);
  });

  it('prices its ground plainly again once it has been met', () => {
    const scene = fieldWithAGuard();
    expect(stepCostAt(scene.routeCosts(), 2, 3)).toBe(SHIMMER_STEP_COST);
    scene.runSession.pokemonMet.push('guard');
    expect(stepCostAt(scene.routeCosts(), 2, 3)).toBe(1);
  });
});
