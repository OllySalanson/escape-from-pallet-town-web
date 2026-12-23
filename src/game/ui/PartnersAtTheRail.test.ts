import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';

vi.mock('../base/arenaView', () => ({ FLAME_DEPTH: 2.55 }));
vi.mock('../audio/AudioManager', () => ({ audioManager: { play: vi.fn(), loadCries: vi.fn(() => Promise.resolve()) } }));

import { PartnersAtTheRail, standsOnTheRail } from './PartnersAtTheRail';
import { FLAME_DEPTH } from '../base/arenaView';
import { OPENS_MS } from '../feel/partnerWaits';

/** Something drawn, which keeps its depth and whether it is showing, and lets everything else go by. */
const drawn = () => {
  const thing: Record<string, unknown> = { depth: 0, visible: true };
  const self: unknown = new Proxy(thing, {
    get: (_, key) => {
      if (key === 'depth' || key === 'visible') {
        return thing[key];
      }
      return (value: unknown) => {
        if (key === 'setDepth') thing.depth = value;
        if (key === 'setVisible') thing.visible = value;
        return self;
      };
    },
  });
  return self as { depth: number; visible: boolean };
};

const rail = () => {
  const pictures: { depth: number; visible: boolean }[] = [];
  const add = () => {
    const picture = drawn();
    pictures.push(picture);
    return picture;
  };
  const scene = { add: { image: add, graphics: add }, textures: { exists: () => true } } as unknown as Phaser.Scene;
  return { three: new PartnersAtTheRail(scene, false, () => 2), pictures };
};

describe('the three on the rail', () => {
  it('stand in front of the posts of the gate and the fires on them', () => {
    const { three, pictures } = rail();
    three.update('bulbasaur', OPENS_MS);
    expect(pictures.length).toBeGreaterThan(0);
    for (const picture of pictures) {
      expect(picture.depth).toBeGreaterThan(FLAME_DEPTH);
    }
  });

  it('are out one at a time, and a thumb on the one that is out goes to it', () => {
    const { three } = rail();
    three.update('bulbasaur', OPENS_MS);
    expect(three.out).toBe('bulbasaur');
    expect(three.over(standsOnTheRail('bulbasaur', 2))).toBe('bulbasaur');
    three.update('squirtle', OPENS_MS);
    expect(three.out).toBe('squirtle');
    expect(three.inItsBall('charmander')).toBe(true);
    three.update(null, OPENS_MS);
    expect(three.over(standsOnTheRail('squirtle', 2))).toBeNull();
  });
});
