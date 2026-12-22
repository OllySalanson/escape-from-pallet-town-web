import { describe, expect, it } from 'vitest';
import { FRESH_SEARCH, pieceSearchMs, SEARCH_OPEN_MS, type SearchPiece } from '../world/cacheSearch';
import { LIGHT_MS, THING_RISE_PX, lightLeaking, lightRisen, rareBeingSearched } from './rareLight';

const potion: SearchPiece = { itemId: 'potion', squares: 1 };
const rare: SearchPiece = { itemId: 'lockpick', squares: 1, find: 'rare' };
const at = (searchedMs: number) => ({ ...FRESH_SEARCH, searchedMs });

describe('the light a rare find comes up in', () => {
  it('leaks out only while the rare thing itself is being searched for', () => {
    const pieces = [potion, rare, potion];
    const before = SEARCH_OPEN_MS + pieceSearchMs(potion);
    expect(rareBeingSearched(at(before - 10), pieces)).toBeNull();
    expect(rareBeingSearched(at(before + pieceSearchMs(rare) / 2), pieces)).toEqual({ tier: 'rare', share: 0.5 });
    expect(rareBeingSearched(at(before + pieceSearchMs(rare) + 10), pieces)).toBeNull();
    expect(rareBeingSearched(at(0), [potion])).toBeNull();
    // The lid's own wait is not the thing's.
    expect(rareBeingSearched(at(SEARCH_OPEN_MS / 2), [rare])).toBeNull();
    // An uncommon find is an everyday thing here.
    expect(rareBeingSearched(at(SEARCH_OPEN_MS + 100), [{ ...rare, find: 'uncommon' }])).toBeNull();
  });

  it('grows, draws in and holds, over a world that dims', () => {
    expect(lightLeaking(0.1).beam).toBeNull();
    const [early, late, held] = [lightLeaking(0.25), lightLeaking(0.6), lightLeaking(0.9)];
    expect(late.beam!.height).toBeGreaterThan(early.beam!.height);
    expect(held.beam!.height).toBeLessThan(late.beam!.height);
    expect(lightLeaking(0.99)).toEqual(held);
    expect(held.dusk).toBeGreaterThan(early.dusk);
    expect([early, late, held].every(({ thing }) => thing === null)).toBe(true);
  });

  it('bursts wide with the thing up in it, and is gone inside a second', () => {
    for (const tier of ['rare', 'treasure'] as const) {
      expect(lightRisen(100, tier)!.beam!.half).toBeGreaterThan(5);
      expect(lightRisen(300, tier)!.thing).toEqual({ rise: THING_RISE_PX, alpha: 1 });
      // Dim for as long as the beam stands, and light again as it closes.
      expect(lightRisen(300, tier)!.dusk).toBe(lightLeaking(0.9).dusk);
      expect(lightRisen(LIGHT_MS[tier] - 1, tier)!.dusk).toBeLessThan(0.01);
      expect(lightRisen(300, tier)!.specks.length).toBeGreaterThan(1);
      expect(lightRisen(LIGHT_MS[tier] - 20, tier)!.beam!.half).toBeLessThan(3);
      expect(lightRisen(LIGHT_MS[tier], tier)).toBeNull();
      expect(LIGHT_MS[tier]).toBeLessThan(1000);
    }
    expect(lightRisen(120, 'treasure')!.beam!.half).toBeGreaterThan(lightRisen(120, 'rare')!.beam!.half);
  });
});
