import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { HunterPack, createHunterPack, isTouching, type PackWorld } from './hunterPack';

const WIDTH = 60;
const HEIGHT = 9;

function met(player: GridPosition, hunterAt: GridPosition, solid: (tile: GridPosition) => boolean = () => false) {
  const ground = { id: 'patch', name: 'THE PATCH', rects: [{ x: 0, y: 0, width: WIDTH, height: HEIGHT }], post: hunterAt, route: [hunterAt] };
  const hunters = createHunterPack([ground], ['blue']);
  Object.assign(hunters[0], { mode: 'chase', position: hunterAt, lastSeen: player });
  const world: PackWorld = {
    width: WIDTH,
    height: HEIGHT,
    blocked: (index) => solid({ x: index % WIDTH, y: (index / WIDTH) | 0 }),
    opaque: () => false,
    player,
    heading: player,
    playerMoving: false,
    playerInGrass: false,
    playerHidden: false,
    samePlace: () => true,
    enraged: false,
  };
  return { pack: new HunterPack(hunters), hunter: hunters[0], world };
}

/** Handed what it asked for (`handItOver.ts`), a hunter runs off with it. */
describe('a hunter who has been paid', () => {
  const player = { x: 30, y: 4 };
  const beside = { x: 31, y: 4 };

  it('runs until it is off every screen, never through the player, and is gone for the raid', () => {
    const { pack, hunter, world } = met(player, beside);
    pack.paidOff(hunter, world);
    expect(hunter.mode).toBe('leaving');
    let farthest = 0;
    for (let ms = 0; ms < 5_000 && hunter.mode === 'leaving'; ms += 50) {
      expect(pack.advance(world, 50)).toEqual([]);
      expect(hunter.position).not.toEqual(player);
      farthest = Math.max(farthest, Math.abs(hunter.position.x - player.x));
    }
    expect(hunter.mode).toBe('beaten');
    expect(farthest).toBeGreaterThan(15);
  });

  it('stands for the beat it is given, and catches nobody it is still beside', () => {
    const { pack, hunter, world } = met(player, beside);
    pack.paidOff(hunter, world);
    hunter.timerMs = 580;
    expect(pack.advance(world, 500)).toEqual([]);
    expect(isTouching(hunter.position, player)).toBe(true);
    expect(hunter.mode).toBe('leaving');
  });

  it('is not sent again for anything the player picks up', () => {
    const { pack, hunter, world } = met(player, beside);
    pack.paidOff(hunter, world);
    expect(pack.comeFor(world, [{ x: 0, y: 4 }])).toEqual([]);
    expect(hunter.mode).toBe('leaving');
  });

  it('is simply gone with nowhere to run to', () => {
    const { pack, hunter, world } = met(player, beside, (tile) => Math.abs(tile.x - 30) > 3);
    pack.paidOff(hunter, world);
    expect(hunter.mode).toBe('beaten');
  });
});
