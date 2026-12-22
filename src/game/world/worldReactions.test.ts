import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { CRATE_LANDS_MS, CRATE_OPEN_MS, PICK_TURNS_MS, REACTION_MS, WANTED_SHOWN_MS, type CratePose } from '../ui/reactions';
import { BERRY_TREE_LEAVES } from './berries';
import { WorldReactions } from './worldReactions';

/** Everything the reactions drew, and whether it was taken away again. */
function onAMap(still = false) {
  const drawn: { kind: string; x: number; y: number; visible: boolean; gone: boolean; rects: number }[] = [];
  const thing = (kind: string, x = 0, y = 0) => {
    const each = { kind, x, y, visible: true, gone: false, rects: 0 };
    drawn.push(each);
    const chain: Record<string, unknown> = {
      setPosition: (toX: number, toY: number) => Object.assign(each, { x: toX, y: toY }) && chain,
      setVisible: (visible: boolean) => Object.assign(each, { visible }) && chain,
      clear: () => Object.assign(each, { rects: 0 }) && chain,
      fillRect: () => Object.assign(each, { rects: each.rects + 1 }) && chain,
      destroy: () => Object.assign(each, { gone: true }),
    };
    for (const name of ['setDepth', 'setOrigin', 'setCrop', 'fillStyle']) {
      chain[name] = () => chain;
    }
    return chain;
  };
  const scene = {
    add: { graphics: () => thing('graphics'), image: (x: number, y: number, key: string) => thing(key, x, y) },
  } as unknown as Phaser.Scene;
  return { drawn, reactions: new WorldReactions(scene, () => still) };
}

const OVER = { x: 100, y: 60, row: 4 };

describe('a thing that will not open', () => {
  it('rattles about its own place, comes to rest on it, and the picture over it goes', () => {
    const { drawn, reactions } = onAMap();
    const crate = { x: 72, y: 40 };
    const stood = new Set<number>();
    reactions.refuse('crate', [crate], 'lockpick', OVER);
    stood.add(crate.x);
    for (let at = 0; at < WANTED_SHOWN_MS; at += 16) {
      reactions.update(16);
      stood.add(crate.x);
    }
    expect(stood).toEqual(new Set([71, 72, 73]));
    expect(crate.x).toBe(72);
    expect(drawn.length).toBeGreaterThan(0);
    expect(drawn.every((each) => each.gone)).toBe(true);
  });

  it('stands a frame of a sheet in the middle of the card, as an icon is', () => {
    const { drawn, reactions } = onAMap(true);
    reactions.refuse('icon', [], 'lockpick', OVER);
    reactions.refuse('bird', [], { texture: 'partner-pidgey', frame: 0, art: { x: 9, y: 16, width: 13, height: 14 } }, OVER);
    const [icon, bird] = drawn.filter((each) => each.kind !== 'graphics');
    // The icon's sixteen pixels and the bird's thirteen by fourteen, round the one middle.
    expect(Math.abs(bird.x + 9 + 13 / 2 - (icon.x + 8))).toBeLessThanOrEqual(0.5);
    expect(Math.abs(bird.y + 16 + 14 / 2 - (icon.y + 8))).toBeLessThanOrEqual(0.5);
  });

  it('answers the press on the very frame it is made', () => {
    const { reactions } = onAMap();
    const crate = { x: 72, y: 40 };
    reactions.refuse('crate', [crate], 'lockpick', OVER);
    expect(crate.x).not.toBe(72);
  });

  it('pressed again and again, never creeps off its place or leaves two pictures up', () => {
    const { drawn, reactions } = onAMap();
    const crate = { x: 72, y: 40 };
    for (let press = 0; press < 9; press += 1) {
      reactions.refuse('crate', [crate], 'lockpick', OVER);
      reactions.update(50);
      expect(Math.abs(crate.x - 72)).toBeLessThanOrEqual(1);
      expect(drawn.filter((each) => each.kind !== 'graphics' && !each.gone)).toHaveLength(1);
    }
    reactions.clear();
    expect(crate.x).toBe(72);
    expect(drawn.every((each) => each.gone)).toBe(true);
  });

  it('says it is answering for as long as it is, and once that it is over', () => {
    const { reactions } = onAMap();
    const said: boolean[] = [];
    reactions.refuse('crate', [{ x: 72, y: 40 }], 'lockpick', OVER, (now) => said.push(now));
    for (let at = 0; at < WANTED_SHOWN_MS + 100; at += 50) {
      reactions.update(50);
    }
    expect(said.at(-1)).toBe(false);
    expect(said.slice(0, -1).every(Boolean)).toBe(true);
    expect(said.length).toBe(WANTED_SHOWN_MS / 50 + 1);
  });

  it('rattles a door drawn in several pieces as one', () => {
    const { reactions } = onAMap();
    const door = [{ x: 8, y: 8 }, { x: 24, y: 8 }, { x: 8, y: 24 }];
    reactions.refuse('door', door, 'card-key', OVER);
    for (let at = 0; at < REACTION_MS; at += 33) {
      const shifts = door.map((piece, index) => piece.x - [8, 24, 8][index]);
      expect(new Set(shifts).size).toBe(1);
      reactions.update(33);
    }
  });

  it('stands still under reduced motion, with the picture still up', () => {
    const { drawn, reactions } = onAMap(true);
    const crate = { x: 72, y: 40 };
    reactions.refuse('crate', [crate], 'lockpick', OVER);
    const at = { ...drawn.find((each) => each.kind !== 'graphics')! };
    for (let since = 0; since < WANTED_SHOWN_MS - 50; since += 50) {
      reactions.update(50);
      expect(crate.x).toBe(72);
      expect(drawn.find((each) => each.kind !== 'graphics')).toEqual(at);
    }
  });
});

describe('a crate opened', () => {
  const FOOT = { x: 72, y: 46, row: 2 };
  const open = (options: { still?: boolean; pick?: boolean; frame?: number } = {}) => {
    const { drawn, reactions } = onAMap(options.still);
    const poses: (CratePose & { at: number })[] = [];
    const landed = vi.fn();
    let at = 0;
    reactions.openCrate(
      'crate',
      { foot: FOOT, pose: (pose) => poses.push({ ...pose, at }), ...(options.pick ? { pick: { icon: 'lockpick', at: FOOT } } : {}) },
      landed,
    );
    for (; at < 1_500; ) {
      at += options.frame ?? 16;
      reactions.update(options.frame ?? 16);
    }
    return { drawn, poses, landed };
  };

  it('hops with its lid coming up, and lands open before the panel comes', () => {
    const { poses, landed, drawn } = open();
    expect(poses[0]).toMatchObject({ lid: 'shut' });
    expect(poses[0].rise).toBeGreaterThan(0);
    expect([...new Set(poses.map((pose) => pose.lid))]).toEqual(['shut', 'ajar', 'open']);
    const down = poses.find((pose) => pose.rise === 0)!;
    expect(down).toMatchObject({ lid: 'open' });
    expect(down.at).toBeLessThanOrEqual(CRATE_OPEN_MS);
    expect(poses.at(-1)).toMatchObject({ rise: 0, lid: 'open' });
    expect(landed).toHaveBeenCalledTimes(1);
    expect(drawn.every((each) => each.gone)).toBe(true);
  });

  it('ends open and on the ground on a frame of any length, and is heard to land once', () => {
    for (const frame of [7, 33, 100, 400]) {
      const { poses, landed } = open({ frame });
      expect(poses.at(-1)).toMatchObject({ rise: 0, lid: 'open' });
      // A frame longer than the whole of it never draws the landing.
      expect(landed.mock.calls.length).toBeLessThanOrEqual(1);
      if (frame <= 100) expect(landed).toHaveBeenCalledTimes(1);
    }
  });

  it('keeps its lid shut until the pick has turned in the lock', () => {
    const { poses } = open({ pick: true });
    expect(poses.filter((pose) => pose.at < PICK_TURNS_MS).every((pose) => pose.lid === 'shut' && pose.rise === 0)).toBe(true);
    expect(poses.find((pose) => pose.lid === 'open')!.at).toBeLessThanOrEqual(PICK_TURNS_MS + CRATE_LANDS_MS);
  });

  it('is simply open under reduced motion', () => {
    const { poses } = open({ still: true });
    expect(poses.every((pose) => pose.lid === 'open' && pose.rise === 0)).toBe(true);
  });
});

describe('a tree picked', () => {
  it('shakes on its trunk, drops its leaves, and stands where it stood', () => {
    const { drawn, reactions } = onAMap();
    const tree = { x: 40, y: 64 };
    let leaves = 0;
    reactions.shakeTree('tree', tree, OVER, BERRY_TREE_LEAVES.oran);
    for (let at = 0; at < 600; at += 16) {
      leaves = Math.max(leaves, drawn[0].gone ? 0 : drawn[0].rects);
      expect(Math.abs(tree.x - 40)).toBeLessThanOrEqual(1);
      reactions.update(16);
    }
    expect(leaves).toBeGreaterThanOrEqual(3);
    expect(tree.x).toBe(40);
    expect(drawn.every((each) => each.gone)).toBe(true);
  });
});
