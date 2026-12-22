import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.stubGlobal('requestAnimationFrame', () => 0);
vi.stubGlobal('CSS', { escape: (value: string) => value });
vi.stubGlobal('HTMLElement', class {});

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy', PAUSE: 'pause', RESUME: 'resume' } },
    BlendModes: {},
    Math: {},
  },
}));
const play = vi.fn<(sound: string) => void>();
vi.mock('../audio/AudioManager', () => ({ audioManager: { play: (sound: string): void => play(sound) } }));

import type { TraderCounter } from '../hub/trader';
import { CURRENCY_ITEM_ID } from '../items';
import { Stash } from '../stash';
import { RELEASE_ARMING_MS } from '../ui/spatialFocus';
import { BillScene, type BillSceneData } from './BillScene';

interface BillInternals {
  chosen: string;
  said: string | undefined;
  readonly heldOut: boolean;
  init(data: BillSceneData): void;
  render(): void;
  onKey(event: Partial<KeyboardEvent>): void;
  readonly time: { now: number };
  readonly scene: { readonly stop: ReturnType<typeof vi.fn>; readonly resume: ReturnType<typeof vi.fn> };
}

/** His shop open on this much money, with `deal` what he and the save do about it. */
function shopWith(stock: Readonly<Record<string, number>>, more: Partial<BillSceneData> = {}) {
  const stash = new Stash();
  Object.entries(stock).forEach(([itemId, count]) => stash.addItem(itemId, count));
  const counter = (): TraderCounter => ({
    stash,
    progress: { completedContracts: [], standingContractsBanked: 0, defeatedBosses: [], traderMoneySpent: 1_000_000, traderBarters: struck },
    rationUsed: 0,
    berthPaid: false,
  });
  const struck: string[] = [];
  const strikes: BillSceneData['deal'] = (good, gives) => {
    if (good.kind === 'stock') {
      stash.removeItem(CURRENCY_ITEM_ID, 120);
    } else if (good.kind === 'barter') {
      struck.push(good.barterId);
    }
    if (gives) {
      stash.addItem(gives.itemId, gives.quantity);
    }
    return { ok: true, message: '', ...(gives ? { inBag: stash.itemCount(gives.itemId) } : {}) };
  };
  const deal = vi.fn<BillSceneData['deal']>(more.deal ?? strikes);
  const scene = Object.create(BillScene.prototype) as BillInternals;
  const root = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  const later: (() => void)[] = [];
  Object.assign(scene as unknown as Record<string, unknown>, {
    events: { on: vi.fn(), once: vi.fn(), off: vi.fn() },
    textures: { exists: () => false },
    time: { now: 10_000, delayedCall: (_ms: number, run: () => void) => later.push(run) },
    scene: { stop: vi.fn(), resume: vi.fn(), isPaused: () => true },
  });
  scene.init({ pausedBase: true, counter, ...more, deal });
  Object.assign(scene as unknown as Record<string, unknown>, {
    overlay: { root, redraw: (html: string) => void (root.innerHTML = html), refocus: vi.fn(), moveCursor: () => false },
  });
  scene.render();
  return { scene, stash, deal };
}
const press = (scene: BillInternals, key: string, after = 0, repeat = false): void => {
  scene.time.now += after;
  scene.onKey({ key, repeat, preventDefault: vi.fn() });
};
const LATER = RELEASE_ARMING_MS;

beforeEach(() => play.mockClear());

describe("BILL'S shop", () => {
  it('opens on the first thing there is the money for, else on the first there is', () => {
    expect(shopWith({ [CURRENCY_ITEM_ID]: 90 }).scene.chosen).toBe('poke-ball');
    expect(shopWith({}).scene.chosen).toBe('poke-ball');
  });

  it('buys nothing on one press, nor on a double press', () => {
    const { scene, deal } = shopWith({ [CURRENCY_ITEM_ID]: 500 });
    press(scene, 'Enter');
    expect(scene.heldOut).toBe(true);
    press(scene, 'Enter', 120);
    press(scene, 'Enter', 120, true);
    press(scene, ' ', LATER - 241);
    expect(deal).not.toHaveBeenCalled();
    press(scene, 'Enter', 1);
    expect(deal).toHaveBeenCalledOnce();
  });

  it('holds out another at once, so the next press that is not a double one buys it too', () => {
    const { scene, deal } = shopWith({ [CURRENCY_ITEM_ID]: 120 * 3 });
    press(scene, 'Enter');
    press(scene, 'Enter', LATER);
    expect(scene.said).toBe('1 in your bag.');
    press(scene, 'Enter', 100);
    expect(deal).toHaveBeenCalledTimes(1);
    press(scene, 'Enter', LATER);
    expect([deal.mock.calls.length, scene.said, scene.heldOut]).toEqual([2, '2 in your bag.', true]);
  });

  it('is back over his head once the money is gone, and the next press only shakes', () => {
    const { scene, deal } = shopWith({ [CURRENCY_ITEM_ID]: 120 });
    press(scene, 'Enter');
    press(scene, 'Enter', LATER);
    expect(scene.heldOut).toBe(false);
    press(scene, 'Enter', LATER);
    press(scene, 'Enter', LATER);
    expect(deal).toHaveBeenCalledOnce();
    expect(play).toHaveBeenLastCalledWith('denied');
  });

  it('is told no by the save where another window has spent the money, and keeps what there is', () => {
    const { scene, stash, deal } = shopWith({ [CURRENCY_ITEM_ID]: 200 });
    press(scene, 'Enter');
    stash.removeItem(CURRENCY_ITEM_ID, 200);
    press(scene, 'Enter', LATER);
    expect(deal).not.toHaveBeenCalled();
    expect(scene.heldOut).toBe(false);
  });

  it('says why where the deal is off, and that it is in THE CHEST where the bag had no room', () => {
    const off = shopWith({ [CURRENCY_ITEM_ID]: 500 }, { deal: () => ({ ok: false, message: "It wouldn't save." }) });
    press(off.scene, 'Enter');
    press(off.scene, 'Enter', LATER);
    expect([off.scene.said, off.scene.heldOut]).toEqual(["It wouldn't save.", false]);

    const full = shopWith({ [CURRENCY_ITEM_ID]: 500 }, { deal: () => ({ ok: true, message: '', inBag: null }) });
    press(full.scene, 'Enter');
    press(full.scene, 'Enter', LATER);
    expect(full.scene.said).toBe('No room in your bag. It is in THE CHEST.');
  });

  it('has a trade off the counter once it is struck, and goes on to what is next to where it was', () => {
    const { scene, deal } = shopWith({ 'linen-roll': 1, 'parts-crate': 9 });
    scene.chosen = 'barter-hm01';
    press(scene, 'Enter');
    press(scene, 'Enter', LATER);
    expect(deal.mock.calls[0]).toEqual([{ kind: 'barter', barterId: 'barter-hm01' }, { itemId: 'hm01-cut', quantity: 1 }]);
    expect(scene.chosen).not.toBe('barter-hm01');
    expect(scene.heldOut).toBe(false);
  });

  it('is taken back by ESC with nothing paid, and shut by the next one', () => {
    const { scene, deal } = shopWith({ [CURRENCY_ITEM_ID]: 500 });
    press(scene, 'Enter');
    press(scene, 'Escape');
    expect(scene.heldOut).toBe(false);
    expect(scene.scene.stop).not.toHaveBeenCalled();
    press(scene, 'Escape');
    expect(scene.scene.stop).toHaveBeenCalledOnce();
    expect(scene.scene.resume).toHaveBeenCalledWith('base');
    expect(deal).not.toHaveBeenCalled();
  });
});
