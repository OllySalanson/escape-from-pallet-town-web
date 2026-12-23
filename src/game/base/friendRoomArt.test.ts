import { describe, expect, it } from 'vitest';
import { BLOCK, BLOCK_TALL, friendBlocks, onBlock, paintBlock, type BlockLook, type FriendBlocks } from './friendRoomArt';
import { FINGERTIP } from './roomMeasures';

const ROOMS: readonly (readonly [string, number, number, number, number, boolean])[] = [
  ['a laptop', 1280, 720, 1, 3, false],
  ['a big screen', 1920, 1080, 1, 5, false],
  ['an old one', 1024, 768, 1, 3, false],
  ['a small window', 800, 600, 1, 2, false],
  ['a phone', 412, 915, 2.625, 2, true],
  ['a small phone', 375, 667, 2, 2, true],
  ['the narrowest phone', 320, 568, 2, 2, true],
  ['a phone on its side', 667, 375, 2, 2, true],
];
const room = ([, width, height, ratio, world, touch]: (typeof ROOMS)[number]): FriendBlocks => friendBlocks({ width, height, ratio, world, touch, blocks: 4 });

describe.each(ROOMS)('the starting blocks on %s', (...as) => {
  const it_ = room(as);
  const touch = as[5];

  it('are all on the glass in one row, with a name over whoever is on one, and clear of the foot', () => {
    for (const { x, y } of it_.blocks) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + BLOCK.wide).toBeLessThanOrEqual(it_.width);
      expect(y - 46).toBeGreaterThanOrEqual(0);
      expect(y + BLOCK_TALL).toBeLessThan(it_.foot.y);
      expect(y).toBe(it_.blocks[0].y);
    }
    expect(it_.you.y).toBeLessThan(it_.foot.y);
  });

  it('are drawn on whole pixels of the glass', () => {
    const device = it_.unit * as[3];
    expect(device).toBeCloseTo(Math.round(device), 5);
    for (const { x, y } of [...it_.blocks, it_.you, it_.partner, it_.light]) {
      expect([x, y].every(Number.isInteger)).toBe(true);
    }
  });

  it('are each a fingertip across, and so is the foot', () => {
    if (touch) {
      expect(BLOCK.wide * it_.unit).toBeGreaterThanOrEqual(FINGERTIP);
      expect(it_.foot.height * it_.unit).toBeGreaterThanOrEqual(FINGERTIP);
    }
  });
});

describe('a phone with its keyboard up', () => {
  it('still shows every block: they stand in the top half', () => {
    for (const as of ROOMS.filter(([, width, height, , , touch]) => touch && height > width)) {
      const one = room(as);
      expect((one.blocks[0].y + BLOCK_TALL) * one.unit).toBeLessThan(as[2] / 2);
    }
  });
});

describe('a block', () => {
  const drawn = (look: Partial<BlockLook>): readonly string[] => {
    const seen = new Map<number, string>();
    paintBlock((x, y, colour) => {
      expect(x >= 0 && x < BLOCK.wide && y >= 0 && y < BLOCK_TALL).toBe(true);
      seen.set(y * BLOCK.wide + x, colour.map(Math.round).join());
    }, { lettered: false, taken: false, gone: false, ...look });
    return Array.from({ length: BLOCK.wide * BLOCK_TALL }, (_, at) => seen.get(at) ?? '');
  };

  it('is the same from either side: it is somebody in the middle of it that is looked at', () => {
    for (const look of [{}, { lettered: true }, { lettered: true, taken: true }, { lettered: true, struck: true }]) {
      const pixels = drawn(look);
      for (let y = 0; y < BLOCK_TALL; y += 1) {
        const row = pixels.slice(y * BLOCK.wide, (y + 1) * BLOCK.wide);
        expect(row).toEqual([...row].reverse());
      }
    }
  });

  it('looks like what it is: empty, lettered, somebody’s, just landed on, and open where somebody has jumped', () => {
    const looks = [{}, { lettered: true }, { lettered: true, taken: true }, { lettered: true, taken: true, struck: true }, { lettered: true, taken: true, gone: true }];
    expect(new Set(looks.map((look) => drawn(look).join('|'))).size).toBe(looks.length);
  });

  it('has the light in an open one breathe', () => {
    const open = { lettered: true, taken: true, gone: true };
    expect(drawn({ ...open, breath: 0 })).not.toEqual(drawn({ ...open, breath: 2 }));
  });

  it('holds two side by side, or one in the middle, with their feet on the top of it', () => {
    const at = { x: 100, y: 60 };
    const two = onBlock(at, true);
    for (const { x, y } of [two.one, two.other, onBlock(at, false).one]) {
      expect(x).toBeGreaterThan(at.x + 6);
      expect(x).toBeLessThan(at.x + BLOCK.wide - 6);
      expect(y).toBeGreaterThan(at.y);
      expect(y).toBeLessThan(at.y + BLOCK.top);
    }
    expect(two.other.x - two.one.x).toBeGreaterThanOrEqual(14);
    expect(onBlock(at, false).one.x).toBe(at.x + BLOCK.wide / 2);
  });
});
