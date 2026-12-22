import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { PlanetCat } from './planetCat';

const sceneOf = () => {
  const sprite = { x: 0, y: 0, visible: true } as Record<string, unknown>;
  for (const set of ['setOrigin', 'setFrame', 'setDepth', 'setAlpha', 'setTexture']) {
    sprite[set] = () => sprite;
  }
  sprite.setPosition = (x: number, y: number) => Object.assign(sprite, { x, y });
  sprite.setVisible = (visible: boolean) => Object.assign(sprite, { visible });
  return { add: { sprite: () => sprite } } as unknown as ConstructorParameters<typeof PlanetCat>[0];
};
const SAT: GridPosition = { x: 5, y: 5 };
const anywhere = (): boolean => true;

describe('MEOWTH in the way', () => {
  it('hops out from under whoever comes at it, and never onto anybody', () => {
    const cat = new PlanetCat(sceneOf(), SAT, 'down');
    // The player is on their way past below, with their partner about to be where it sits.
    const [player, partner] = [{ x: 5, y: 6 }, SAT];
    expect(cat.makeWay([player, null, partner], anywhere)).toBe(true);
    expect(cat.walking).toBe(true);
    const from = cat.sprite.x;
    cat.update(1000);
    expect(cat.walking).toBe(false);
    expect(cat.tile).toEqual({ x: 4, y: 5 });
    expect(cat.sprite.x).toBe(from - TILE_SIZE);
  });

  it('sits where it is for anybody who is only near, and where there is nowhere to hop to', () => {
    const cat = new PlanetCat(sceneOf(), SAT, 'down');
    expect(cat.makeWay([{ x: 4, y: 5 }, undefined], anywhere)).toBe(false);
    expect(cat.makeWay([SAT], () => false)).toBe(true);
    expect(cat.walking).toBe(false);
    expect(cat.tile).toEqual(SAT);
  });
});
