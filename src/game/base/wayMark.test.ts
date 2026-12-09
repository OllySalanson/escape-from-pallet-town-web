import { describe, expect, it } from 'vitest';
import { chevronTowards, runnerChevrons } from './wayMark';

const VIEW = { left: 100, top: 200, width: 400, height: 256 };

describe('the way shown to a first raid', () => {
  it('stands over what it points at while that is on the screen, pointing down at it', () => {
    const at = chevronTowards({ x: 300, y: 320 }, VIEW, { x: 300, y: 330 }, 0);
    expect(at.angle).toBe(180);
    expect(at.x).toBe(200);
    expect(at.y).toBeLessThan(120);
  });

  it('stands at the edge of the screen pointing at it when it is off the screen', () => {
    const west = chevronTowards({ x: 0, y: 320 }, VIEW, { x: 300, y: 320 }, 0);
    expect(west.angle).toBe(270);
    expect(west.x).toBeLessThan(40);
    const east = chevronTowards({ x: 900, y: 320 }, VIEW, { x: 300, y: 320 }, 0);
    expect(east.angle).toBe(90);
    expect(east.x).toBeGreaterThan(VIEW.width - 40);
  });

  it('slides along the edge off a sign it would stand over, and stays put with none there (playtest 51, finding 12)', () => {
    const plain = chevronTowards({ x: 0, y: 320 }, VIEW, { x: 300, y: 320 }, 0);
    // THE DIG's sign, at the left edge of the screen at the player's height.
    const sign = { left: VIEW.left + 4, top: 300, width: 32, height: 32 };
    const clear = chevronTowards({ x: 0, y: 320 }, VIEW, { x: 300, y: 320 }, 0, [sign]);
    expect(clear.angle).toBe(plain.angle);
    expect(clear.x).toBe(plain.x);
    const top = clear.y + VIEW.top;
    expect(top + 11 <= sign.top || top - 11 >= sign.top + sign.height).toBe(true);
    expect(clear.y).toBeGreaterThanOrEqual(0);
    expect(clear.y).toBeLessThanOrEqual(VIEW.height);
    // A sign somewhere else on the screen moves nothing.
    expect(chevronTowards({ x: 0, y: 320 }, VIEW, { x: 300, y: 320 }, 0, [{ ...sign, left: VIEW.left + 200 }])).toEqual(plain);
  });

  it('slides along the edge off a caption seated there, so it never stands on its first letter', () => {
    // THE WAREHOUSES' caption as the harbour seated it: against the left edge
    // of the screen at the player's height, most of the way to the player.
    const caption = { left: VIEW.left + 18, top: 306, width: 176, height: 33 };
    for (let ms = 0; ms < 2000; ms += 37) {
      const at = chevronTowards({ x: 0, y: 320 }, VIEW, { x: 300, y: 320 }, ms, [caption]);
      const top = at.y + VIEW.top;
      expect(at.angle).toBe(270);
      expect(top + 11 <= caption.top || top - 11 >= caption.top + caption.height, `${ms}ms: at ${top}`).toBe(true);
      // Still beside the player's row: a caption's height away, not across the screen.
      expect(Math.abs(top - 320)).toBeLessThanOrEqual(caption.height + 11);
    }
  });

  it('does not hop along the edge and back with its bob, beside a caption it only just reaches', () => {
    // Two pixels past where it rests: covered at the top of the bob and clear at the bottom.
    const caption = { left: VIEW.left + 22 + 8 + 1, top: 306, width: 176, height: 33 };
    const heights = new Set<number>();
    const across = new Set<number>();
    for (let ms = 0; ms < 2000; ms += 17) {
      const at = chevronTowards({ x: 0, y: 320 }, VIEW, { x: 300, y: 320 }, ms, [caption]);
      heights.add(at.y);
      across.add(at.x);
    }
    expect(heights.size).toBe(1);
    // And it still bobs.
    expect(across.size).toBeGreaterThan(1);
  });

  it("stands on the spot at a keeper's feet, never on the keeper's face (the second session's look, 9 Dec 2026)", () => {
    // BROCK at the workshop's cloud, facing it, and the tile at his feet where
    // the player is to stand: the spot's top-left at 288,320, and BROCK's
    // figure head to feet on the tile above, as `BaseScene` hands it over.
    const spot = { x: 296, y: 320 };
    const brock = { left: 288, top: 298, width: 16, height: 23 };
    const player = { x: 296, y: 400 };
    const covers = (at: { readonly x: number; readonly y: number }, rect: typeof brock) =>
      at.x + VIEW.left + 11 > rect.left && at.x + VIEW.left - 11 < rect.left + rect.width && at.y + VIEW.top + 8 > rect.top && at.y + VIEW.top - 8 < rect.top + rect.height;
    // Over the spot as over a door, it stood on his face.
    expect(covers(chevronTowards(spot, VIEW, player, 0), brock)).toBe(true);
    for (let ms = 0; ms < 2000; ms += 23) {
      const at = chevronTowards(spot, VIEW, player, ms, [], [brock]);
      expect(covers(at, brock), `${ms}ms: at ${at.y + VIEW.top}`).toBe(false);
      // On the spot itself, over it and pointing down.
      expect(at.angle).toBe(180);
      expect(at.x + VIEW.left).toBe(spot.x);
      expect(at.y + VIEW.top).toBeGreaterThanOrEqual(spot.y);
      expect(at.y + VIEW.top).toBeLessThanOrEqual(spot.y + 16);
    }
    // Somebody beside the spot, not behind it, moves nothing.
    for (let ms = 0; ms < 2000; ms += 23) {
      expect(chevronTowards(spot, VIEW, player, ms, [], [{ ...brock, left: 256 }])).toEqual(chevronTowards(spot, VIEW, player, ms));
    }
  });

  it('stands on a spot beside a keeper, never a tile below it nor on their thought (the mid-game look, 9 Dec 2026)', () => {
    // The READER on THE GREEN, facing her cloud with the fountain on the tile
    // below her, is spoken to from the tile on her right: the spot's top-left
    // at 304,320, her figure head to feet on her own tile, the next column to
    // the left and the same row, and the LIBRARY BOOK she is thinking of over
    // her head, as `BaseScene` hands them over.
    const spot = { x: 312, y: 320 };
    const reader = { left: 288, top: 314, width: 16, height: 23 };
    const thought = { left: 291, top: 289, width: 20, height: 25 };
    const player = { x: 312, y: 400 };
    const covers = (at: { readonly x: number; readonly y: number }, rect: typeof reader) =>
      at.x + VIEW.left + 11 > rect.left && at.x + VIEW.left - 11 < rect.left + rect.width && at.y + VIEW.top + 8 > rect.top && at.y + VIEW.top - 8 < rect.top + rect.height;
    // Over the spot as over a door, it stood on her thought.
    expect(covers(chevronTowards(spot, VIEW, player, 0), thought)).toBe(true);
    for (let ms = 0; ms < 2000; ms += 23) {
      const at = chevronTowards(spot, VIEW, player, ms, [], [reader, thought]);
      expect(covers(at, thought), `${ms}ms: at ${at.y + VIEW.top}`).toBe(false);
      // On the spot itself, over it and pointing down: a tile below it, it
      // stood on the player waiting there, and they waited on.
      expect(at.angle).toBe(180);
      expect(at.x + VIEW.left).toBe(spot.x);
      expect(at.y + VIEW.top).toBeGreaterThanOrEqual(spot.y);
      expect(at.y + VIEW.top).toBeLessThanOrEqual(spot.y + 16);
    }
  });

  it('is always whole pixels and on the screen', () => {
    for (let ms = 0; ms < 2000; ms += 37) {
      const at = chevronTowards({ x: 0, y: 9000 }, VIEW, { x: 300, y: 320 }, ms);
      expect(Number.isInteger(at.x) && Number.isInteger(at.y)).toBe(true);
      expect(at.x).toBeGreaterThanOrEqual(0);
      expect(at.y).toBeLessThanOrEqual(VIEW.height);
    }
  });

  it('runs up the runner ahead of the player, to the rail and no further', () => {
    const rows = runnerChevrons(500, 1000, 850);
    expect(rows.length).toBeGreaterThan(0);
    for (const y of rows) {
      expect(y).toBeLessThan(1000);
      expect(y).toBeGreaterThanOrEqual(850);
    }
    // Later, the same ones are further up.
    const later = runnerChevrons(510, 1000, 850);
    expect(later[0]).toBeLessThan(rows[0]);
  });

  it('holds still for anybody who asked for less movement', () => {
    expect(runnerChevrons(500, 1000, 850, true)).toEqual(runnerChevrons(9000, 1000, 850, true));
  });
});
