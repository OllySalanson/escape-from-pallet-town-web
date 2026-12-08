import { describe, expect, it } from 'vitest';
import {
  BATTLE_WIPE_MS,
  WIPE_FLASHES,
  WIPE_FLASH_MS,
  WIPE_WHITE,
  battleWipeFor,
  wipeFarthest,
  wipeFlashAlpha,
  wipeRing,
  wipeSquare,
} from './battleWipe';
import { HUNTER_GLOW_INK } from './hunterWarning';

const TILE = 16;
/** A screen of 25 by 16 tiles with the player at its middle, as a 400x256 stage has. */
const view = { left: 0, top: 0, right: 24, bottom: 15 };
const player = { x: 12, y: 8 };
const farthest = wipeFarthest(player, view);

/** Every tile on that screen, with its square this far in. */
function squaresAt(elapsedMs: number, closesIn: boolean): { x: number; y: number; side: number }[] {
  const wipe = { closesIn, flashInk: WIPE_WHITE };
  const tiles: { x: number; y: number; side: number }[] = [];
  for (let y = view.top; y <= view.bottom; y += 1) {
    for (let x = view.left; x <= view.right; x += 1) {
      tiles.push({ x, y, side: wipeSquare(elapsedMs, wipeRing(wipe, x - player.x, y - player.y, farthest), farthest, TILE) });
    }
  }
  return tiles;
}

describe('the world going to pieces into a fight', () => {
  it('reads which way it goes and its colour off the fight', () => {
    expect(battleWipeFor({ wild: {} })).toEqual({ closesIn: false, flashInk: WIPE_WHITE });
    expect(battleWipeFor({ wild: { guard: 'hoard-meowth' } })).toEqual({ closesIn: true, flashInk: WIPE_WHITE });
    expect(battleWipeFor({ trainer: {}, hunterBattle: false })).toEqual({ closesIn: true, flashInk: WIPE_WHITE });
    expect(battleWipeFor({ trainer: {}, hunterBattle: true })).toEqual({ closesIn: true, flashInk: HUNTER_GLOW_INK });
  });

  it('flashes twice and no more, under three flashes a second, and is clear between and after', () => {
    const peaks: number[] = [];
    let rising = false;
    let last = 0;
    for (let ms = 0; ms <= 1000; ms += 1) {
      const alpha = wipeFlashAlpha(ms);
      expect(alpha).toBeGreaterThanOrEqual(0);
      expect(alpha).toBeLessThan(1);
      if (alpha < last && rising) peaks.push(ms);
      rising = alpha > last || (rising && alpha === last);
      last = alpha;
    }
    expect(peaks).toHaveLength(WIPE_FLASHES);
    expect(WIPE_FLASHES).toBeLessThan(3);
    expect(wipeFlashAlpha(0)).toBe(0);
    expect(wipeFlashAlpha(WIPE_FLASH_MS)).toBe(0);
    expect(wipeFlashAlpha(WIPE_FLASHES * WIPE_FLASH_MS)).toBe(0);
    // Stepped, as a palette fade is: a handful of strengths, never a smooth ramp.
    const strengths = new Set(Array.from({ length: WIPE_FLASH_MS * WIPE_FLASHES }, (_, ms) => wipeFlashAlpha(ms)));
    expect(strengths.size).toBeLessThanOrEqual(4);
  });

  it('leaves the world whole through the flashes, and every tile black once it is over', () => {
    for (const closesIn of [false, true]) {
      expect(squaresAt(WIPE_FLASHES * WIPE_FLASH_MS, closesIn).every((tile) => tile.side === 0)).toBe(true);
      expect(squaresAt(BATTLE_WIPE_MS, closesIn).every((tile) => tile.side === TILE)).toBe(true);
    }
  });

  it('grows each square in whole-pixel steps, centred in its tile, and never shrinks one', () => {
    const before = new Map<string, number>();
    for (let ms = 0; ms <= BATTLE_WIPE_MS; ms += 7) {
      for (const tile of squaresAt(ms, false)) {
        expect([0, 4, 8, 12, 16]).toContain(tile.side);
        // An even side in an even tile leaves a whole-pixel inset each side.
        expect((TILE - tile.side) % 2).toBe(0);
        const key = `${tile.x},${tile.y}`;
        expect(tile.side).toBeGreaterThanOrEqual(before.get(key) ?? 0);
        before.set(key, tile.side);
      }
    }
  });

  it("bursts out from the player's feet for a wild Pokemon, and closes in on them for a trainer", () => {
    const firstTo = (closesIn: boolean) => {
      for (let ms = 0; ms <= BATTLE_WIPE_MS; ms += 1) {
        const going = squaresAt(ms, closesIn).filter((tile) => tile.side > 0);
        if (going.length > 0) return going;
      }
      return [];
    };
    expect(firstTo(false)).toEqual([{ x: player.x, y: player.y, side: 4 }]);
    // Closing in, the first to go are the corners farthest from the player.
    const first = firstTo(true);
    expect(first.map(({ x, y }) => `${x},${y}`)).toEqual(['0,0', '24,0']);
    expect(first.every(({ x, y }) => Math.hypot(x - player.x, y - player.y) === farthest)).toBe(true);
    // The player's own tile is the last left standing when it closes in, and the first gone when it bursts.
    const wholeAt = (closesIn: boolean) => {
      const when = new Map<string, number>();
      for (let ms = 0; ms <= BATTLE_WIPE_MS; ms += 1) {
        for (const tile of squaresAt(ms, closesIn)) {
          if (tile.side === TILE && !when.has(`${tile.x},${tile.y}`)) when.set(`${tile.x},${tile.y}`, ms);
        }
      }
      return when;
    };
    const closing = wholeAt(true);
    expect(closing.get(`${player.x},${player.y}`)).toBe(Math.max(...closing.values()));
    const bursting = wholeAt(false);
    expect(bursting.get(`${player.x},${player.y}`)).toBe(Math.min(...bursting.values()));
  });

  it('is over in under a second, the flashes a third of it', () => {
    expect(BATTLE_WIPE_MS).toBeLessThan(1000);
    expect(WIPE_FLASHES * WIPE_FLASH_MS).toBeLessThan(BATTLE_WIPE_MS / 3);
  });
});
