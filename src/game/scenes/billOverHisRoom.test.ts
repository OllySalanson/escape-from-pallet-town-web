import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update', RESUME: 'resume' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));
vi.mock('../audio/AudioManager', () => ({ audioManager: { play: vi.fn() } }));
const shop = vi.hoisted(() => ({ open: true }));
vi.mock('../base/billGoods', async (load) => ({ ...(await load<typeof BillGoods>()), billIsOpen: () => shop.open }));

import type * as BillGoods from '../base/billGoods';
import { inTheBag } from '../base/boughtIntoBag';
import { roomNamed } from '../base/rooms';
import { moneyHeld } from '../hub/trader';
import { Bag, CURRENCY_ITEM_ID } from '../items';
import { CHARMANDER, PokemonParty } from '../pokemon';
import { DEFAULT_RAID_PROGRESS, SaveManager, type StorageLike } from '../save/SaveManager';
import { createStartingStash } from '../stash';
import { BaseScene } from './BaseScene';
import type { BillSceneData } from './BillScene';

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

/** Stood in BILL'S room on a save of their own, with his shop opened over it. */
function inHisRoom(stock: Readonly<Record<string, number>>) {
  const stash = createStartingStash(CHARMANDER);
  Object.entries(stock).forEach(([itemId, count]) => stash.addItem(itemId, count));
  const saveManager = new SaveManager(new MemoryStorage());
  saveManager.save({
    party: new PokemonParty(),
    mapId: 'pallet-town',
    position: { x: 6, y: 8 },
    bag: new Bag(),
    stash,
    starterSpeciesId: 'charmander',
    raidProgress: { ...DEFAULT_RAID_PROGRESS, traderMoneySpent: 1_000_000 },
  });
  const resumed: (() => void)[] = [];
  const launched: { readonly key: string; readonly data: BillSceneData }[] = [];
  const [pause, goTo, favour, openHub] = [vi.fn(), vi.fn(), vi.fn(), vi.fn()];
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  Object.assign(scene, {
    leaving: false,
    savedGame: saveManager.load(),
    saveManager,
    place: { room: { room: roomNamed('bills-cottage') } },
    currentTile: { x: 5, y: 9 },
    facing: 'up',
    player: { stop: vi.fn() },
    showHint: vi.fn(),
    events: { once: (_event: string, then: () => void) => resumed.push(then) },
    input: { keyboard: { resetKeys: vi.fn() } },
    spentPresses: { spendHeld: vi.fn() },
    directionKeys: () => [],
    scene: { pause, launch: (key: string, data: BillSceneData) => launched.push({ key, data }) },
    goTo,
    openHub,
    favourOwedIn: () => favour,
  });
  (scene.openBillsShop as () => void).call(scene);
  return { ...launched[0], scene, launched, pause, goTo, favour, openHub, saveManager, closes: () => resumed.splice(0).forEach((then) => then()) };
}
const POTION = { itemId: 'potion', quantity: 1 } as const;

describe("BILL'S shop, over his room", () => {
  it('waits under it, with the pack the player wears on his counter', () => {
    const { key, data, pause, openHub } = inHisRoom({});
    expect(key).toBe('bill');
    expect(pause).toHaveBeenCalledOnce();
    expect(openHub).not.toHaveBeenCalled();
    expect(data).toMatchObject({ pausedBase: true, pack: 'raid-pack' });
  });

  it('has the money, and what was bought is in the bag', () => {
    const { data, saveManager } = inHisRoom({ [CURRENCY_ITEM_ID]: 500 });
    const before = saveManager.load()!;
    const had = inTheBag(before, 'potion');
    expect(data.deal({ kind: 'stock', itemId: 'potion' }, POTION)).toMatchObject({ ok: true, inBag: had + 1 });
    const after = saveManager.load()!;
    expect(moneyHeld(after.stash)).toBe(moneyHeld(before.stash) - 120);
    expect(inTheBag(after, 'potion')).toBe(had + 1);
    expect(moneyHeld(data.counter().stash)).toBe(moneyHeld(after.stash));
  });

  it('changes nothing for a deal he will not do', () => {
    const { data, saveManager } = inHisRoom({});
    const before = JSON.stringify(saveManager.load()!.stash.listItems());
    expect(data.deal({ kind: 'berth' }, undefined).ok).toBe(false);
    expect(JSON.stringify(saveManager.load()!.stash.listItems())).toBe(before);
  });

  it('can be shut without a word: his list opens nothing, and he asks nobody to see it', () => {
    shop.open = false;
    try {
      const { scene, launched, pause } = inHisRoom({ [CURRENCY_ITEM_ID]: 500 });
      expect(launched).toEqual([]);
      expect(pause).not.toHaveBeenCalled();
      const [askInBox, sayFavourIfAny] = [vi.fn(), vi.fn()];
      Object.assign(scene, { askInBox, sayFavourIfAny, hearRumour: () => undefined });
      (scene.billOffersHisList as (room: unknown, about: unknown) => void).call(scene, roomNamed('bills-cottage'), []);
      expect(askInBox).not.toHaveBeenCalled();
      expect(sayFavourIfAny).toHaveBeenCalledOnce();
    } finally {
      shop.open = true;
    }
  });

  it('put away after a purchase, or nothing, lets him say what he has to, and the room stands as it was', () => {
    const { data, closes, favour, goTo } = inHisRoom({ [CURRENCY_ITEM_ID]: 500 });
    data.deal({ kind: 'stock', itemId: 'potion' }, POTION);
    expect(favour).not.toHaveBeenCalled();
    closes();
    expect(favour).toHaveBeenCalledOnce();
    expect(goTo).not.toHaveBeenCalled();
  });

  it('put away after a trade, has the room drawn again with it off the shelf, and the player where they stood', () => {
    const { data, closes, favour, goTo } = inHisRoom({ 'linen-roll': 1, 'parts-crate': 1 });
    expect(data.deal({ kind: 'barter', barterId: 'barter-hm01' }, { itemId: 'hm01-cut', quantity: 1 }).ok).toBe(true);
    closes();
    expect(goTo).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ room: 'bills-cottage', at: { x: 5, y: 9 }, facing: 'up' }), 'confirm');
    expect(favour).not.toHaveBeenCalled();
  });
});
