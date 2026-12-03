import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

/** The figure, as what it was asked to be: who, where, and with what greeting. */
vi.mock('../base/partnerFigure', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  PartnerFigure: class {
    public readonly pokemon: unknown;
    public readonly place: unknown;
    public readonly greeting: unknown;
    public shone = false;
    public constructor(_scene: unknown, _host: unknown, who: { pokemon: unknown }, place: unknown, options: { greeting?: unknown } = {}) {
      this.pokemon = who.pokemon;
      this.place = place;
      this.greeting = options.greeting ?? null;
    }
    public healed(): void {
      this.shone = true;
    }
  },
}));

import { BaseScene } from './BaseScene';
import { BULBASAUR, PokemonParty } from '../pokemon';
import { Bag } from '../items';
import { DEFAULT_RAID_PROGRESS, SaveManager, type StorageLike } from '../save/SaveManager';
import { createStartingStash } from '../stash';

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

/** A save whose partner is Bulbasaur, knocked out or not. */
function saved(fainted: boolean): SaveManager {
  const manager = new SaveManager(new MemoryStorage());
  const stash = createStartingStash(BULBASAUR);
  if (fainted) {
    stash.partner()!.pokemon.currentHp = 0;
  }
  manager.save({ party: new PokemonParty(), mapId: 'pallet-town', position: { x: 6, y: 8 }, bag: new Bag(), stash, raidProgress: { ...DEFAULT_RAID_PROGRESS } });
  return manager;
}

interface Stand {
  savedGame: ReturnType<SaveManager['load']>;
  partner: { readonly pokemon: unknown; readonly place: { readonly tile: unknown }; readonly greeting: unknown; shone: boolean } | null;
  readonly [key: string]: unknown;
}

/** The harbour's own partner methods, on a stand-in for the scene. */
function harbour(manager: SaveManager): { stand: Stand; arrive: () => void; frame: () => void } {
  const scene = BaseScene.prototype as unknown as Record<string, (this: Stand, ...args: unknown[]) => void>;
  const stand: Stand = {
    savedGame: manager.load(),
    partner: null,
    leaving: false,
    jump: null,
    currentTile: { x: 10, y: 10 },
    facing: 'down',
    partnerCanStand: () => true,
    partnerHost: () => ({}),
  };
  return {
    stand,
    arrive: () => scene.createPartner.call(stand, { arrival: 'raid' }),
    frame: () => scene.partnerOutOfItsBall.call(stand),
  };
}

/**
 * The first-hour playtest of 3 Dec 2026: home from a wipe, the partner walked
 * about the rim green and bright with the whole team fainted. Fainted, it is in
 * its ball, as a raid's fainted partner is, and it comes out once it is healed.
 */
describe("the harbour's partner, fainted", () => {
  it('is in its ball, home from a wipe, and stays in it while it is fainted', () => {
    const { stand, arrive, frame } = harbour(saved(true));
    arrive();
    expect(stand.partner).toBeNull();
    frame();
    expect(stand.partner).toBeNull();
  });

  it('comes out beside the player, happy, the frame it is healed', () => {
    const manager = saved(true);
    const { stand, arrive, frame } = harbour(manager);
    arrive();
    const game = manager.load()!;
    game.stash.partner()!.pokemon.heal(999);
    manager.save(game);
    stand.savedGame = manager.load();
    frame();
    expect(stand.partner?.pokemon).toBe(stand.savedGame!.stash.partner()!.pokemon);
    expect(stand.partner?.greeting).toBe('happy');
    // At their side, where a counter in front of them cannot hide it.
    expect(stand.partner?.place.tile).toEqual({ x: 11, y: 10 });
  });

  it('walks at the heel as ever when it came home on its feet', () => {
    const { stand, arrive } = harbour(saved(false));
    arrive();
    expect(stand.partner).not.toBeNull();
  });
});
