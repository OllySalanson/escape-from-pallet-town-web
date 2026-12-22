import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import { getIdleFrame } from '../playerFrames';
import { WorldScene } from './WorldScene';

/** A player facing up with the hat in their pack or not, and what the scene has them drawn as. */
function scene(carried: number) {
  const pack = { hats: carried };
  const drawn: number[] = [];
  const hops = { count: 0 };
  const world = Object.create(WorldScene.prototype) as object;
  Object.assign(world, {
    bag: { count: (itemId: string) => (itemId === 'sun-hat' ? pack.hats : 0) },
    dialogBox: { visible: false },
    toHoldUp: [],
    heldUp: null,
    facing: 'up',
    riding: false,
    reducedMotion: false,
    targetTile: null,
    trainerEncounters: [],
    defeatedTrainerIds: new Set(),
    partner: { hop: () => (hops.count += 1) },
    playerHeadMark: { setY: () => undefined },
    player: { y: 0, setTexture: (_key: string, frame: number) => drawn.push(frame) },
  });
  return { world: world as { settleTheHat(): void; wearsTheHat(): boolean; dialogBox: object; toHoldUp: object[]; heldUp: object | null }, pack, drawn, hops };
}

describe('the sun hat in a raid', () => {
  it('stays in the air until it has come down, and then they turn round in it', () => {
    const { world, drawn, hops } = scene(1);
    const shown = { landed: false };
    world.dialogBox = { visible: true };
    world.toHoldUp = [{ itemId: 'sun-hat' }];
    world.settleTheHat();
    world.toHoldUp = [];
    world.heldUp = { itemId: 'sun-hat', shown };
    world.settleTheHat();
    expect(drawn).toEqual([]);
    shown.landed = true;
    world.settleTheHat();
    world.settleTheHat();
    expect(drawn).toEqual([getIdleFrame('down')]);
    expect(hops.count).toBe(1);
  });

  it('is on for as long as it is carried, and off with whatever puts it down', () => {
    const { world, pack, drawn, hops } = scene(1);
    // Back from a fight, or a page loaded again: nothing is held up, and it is simply on.
    world.settleTheHat();
    expect(world.wearsTheHat()).toBe(true);
    pack.hats = 0;
    world.settleTheHat();
    expect(world.wearsTheHat()).toBe(false);
    expect(drawn).toEqual([getIdleFrame('up'), getIdleFrame('up')]);
    expect(hops.count).toBe(0);
  });

  it('is nobody else\'s business: a pack without it changes nothing', () => {
    const { world, drawn } = scene(0);
    world.settleTheHat();
    expect(drawn).toEqual([]);
  });
});
