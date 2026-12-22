import { describe, expect, it } from 'vitest';
import { TRADER_CURRENCY_ITEM_ID } from '../hub/trader';
import { Bag } from '../items';
import { CHARMANDER, PokemonParty } from '../pokemon';
import { DEFAULT_RAID_PROGRESS, SaveManager, type StorageLike } from '../save/SaveManager';
import { createStartingStash } from '../stash';
import { inTheBag, packWhatWasBought } from './boughtIntoBag';

class MemoryStorage implements StorageLike {
  private readonly values = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
  public removeItem(key: string): void {
    this.values.delete(key);
  }
}

/** A save with these in THE CHEST besides what everybody starts with. */
function saved(more: Readonly<Record<string, number>>): SaveManager {
  const stash = createStartingStash(CHARMANDER);
  Object.entries(more).forEach(([itemId, count]) => stash.addItem(itemId, count));
  const saves = new SaveManager(new MemoryStorage());
  saves.save({
    party: new PokemonParty(),
    mapId: 'pallet-town',
    position: { x: 6, y: 8 },
    bag: new Bag(),
    stash,
    starterSpeciesId: 'charmander',
    raidProgress: { ...DEFAULT_RAID_PROGRESS },
  });
  return saves;
}

/** One bought as his counter has it bought, and whether it went in. */
function buys(saves: SaveManager, itemId: string): boolean {
  const before = inTheBag(saves.load()!, itemId);
  expect(saves.buyTraderStock(itemId)).toMatchObject({ ok: true, saved: true });
  return packWhatWasBought(saves, itemId, 1, before);
}

describe("what BILL lets go of over the player's bag", () => {
  it('is in the bag, one more each time, though the default would have packed no more of them', () => {
    const saves = saved({ [TRADER_CURRENCY_ITEM_ID]: 5000 });
    for (let bought = 0; bought < 6; bought += 1) {
      const before = inTheBag(saves.load()!, 'potion');
      expect(buys(saves, 'potion')).toBe(true);
      expect(inTheBag(saves.load()!, 'potion')).toBe(before + 1);
    }
  });

  it('is in THE CHEST where the bag has no room, and nothing in the bag has moved', () => {
    const saves = saved({ [TRADER_CURRENCY_ITEM_ID]: 20000 });
    let went = true;
    for (let bought = 0; went && bought < 100; bought += 1) {
      went = buys(saves, 'potion');
    }
    expect(went).toBe(false);
    const full = saves.load()!;
    expect(full.stash.itemCount('potion')).toBeGreaterThan(inTheBag(full, 'potion'));
    const balls = inTheBag(full, 'poke-ball');
    expect(buys(saves, 'poke-ball')).toBe(false);
    expect(inTheBag(saves.load()!, 'poke-ball')).toBe(balls);
  });
});
