import { afterEach, describe, expect, it, vi } from 'vitest';

vi.stubGlobal('requestAnimationFrame', () => 0);
// onKey asks what the focus is on; with no page, it is on nothing.
vi.stubGlobal('HTMLElement', class {});

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } },
  },
}));

import { Bag, type GridPacking } from '../items';
import { getSpeciesById, Pokemon, PokemonParty } from '../pokemon';
import { SaveManager } from '../save/SaveManager';
import { Stash } from '../stash';
import { ThingsScene } from './ThingsScene';
import { CHEST_ALL_PACKED } from '../ui/thingsView';

class MemoryStorage {
  private readonly values = new Map<string, string>();
  public getItem = (key: string): string | null => this.values.get(key) ?? null;
  public setItem = (key: string, value: string): void => void this.values.set(key, value);
  public removeItem = (key: string): void => void this.values.delete(key);
}

interface ThingsInternals {
  using: { kind: 'evolve'; itemId: string } | null;
  time: { now: number; delayedCall: ReturnType<typeof vi.fn> };
  overlay: { root: { innerHTML: string } };
  reload(): void;
  render(): void;
  useStoneOn(index: number): void;
  pressThing(itemId: string): void;
  choosePupil(index: number): void;
  teach(): void;
  onKey(event: Partial<KeyboardEvent>): void;
}

/** YOUR THINGS over a save holding one Pikachu (and whoever else is named) and a Thunder Stone. */
function thingsWithAStone(...others: readonly string[]): ThingsInternals {
  return thingsHolding({ 'thunder-stone': 1 }, 12, ...others);
}

/** YOUR THINGS over a save holding a Pikachu of `level`, whoever else is named (at level 20), and `items`. */
function thingsHolding(items: Record<string, number>, level: number, ...others: readonly string[]): ThingsInternals {
  return thingsOver(items, level, false, ...others);
}

/** As `thingsHolding`, with the Pikachu as the partner when `partner` says so: it then takes no room in the locker. */
function thingsOver(items: Record<string, number>, level: number, partner: boolean, ...others: readonly string[]): ThingsInternals {
  const stash = new Stash();
  for (const speciesId of others) {
    stash.addPokemon(new Pokemon(getSpeciesById(speciesId)!, 20));
  }
  stash.addPokemon(new Pokemon(getSpeciesById('pikachu')!, level), 'home-1');
  if (partner) {
    stash.adoptPartner('home-1');
  }
  for (const [itemId, quantity] of Object.entries(items)) {
    stash.addItem(itemId, quantity);
  }
  const saveManager = new SaveManager(new MemoryStorage());
  saveManager.save({ party: new PokemonParty([]), mapId: 'pallet-town', position: { x: 1, y: 1 }, items: [], bag: new Bag({}), stash });
  const scene = Object.create(ThingsScene.prototype) as ThingsInternals;
  const root = { innerHTML: '', dataset: {}, querySelector: () => null, querySelectorAll: () => [], addEventListener: () => undefined };
  Object.assign(scene as unknown as Record<string, unknown>, {
    saveManager,
    time: { now: 0, delayedCall: vi.fn() },
    overlay: {
      root,
      // The same screen drawn again keeps its panes' scroll (`MenuOverlay.redraw`); here there is none to keep.
      redraw: (markup: string) => {
        root.innerHTML = markup;
      },
      refocus: vi.fn(),
      moveCursor: () => false,
      remeasure: vi.fn(),
    },
    using: null,
  });
  scene.reload();
  return scene;
}

const key = (name: string, repeat = false): Partial<KeyboardEvent> => ({
  key: name,
  repeat,
  preventDefault: vi.fn(),
});

/**
 * The characters bug hunt (11 Nov 2026): a Thunder Stone used from YOUR THINGS
 * turned Pikachu into Raichu with only a status line, which the next press
 * wiped, so a player mashing through it never saw that anything had happened.
 * FireRed shows the evolution; so does this.
 */
describe('a stone used at home', () => {
  it('holds an evolution moment on screen that the press which used the stone cannot skip', () => {
    const scene = thingsWithAStone();
    scene.using = { kind: 'evolve', itemId: 'thunder-stone' };
    scene.useStoneOn(0);

    const moment = scene.overlay.root.innerHTML;
    expect(moment).toContain('data-evolve-moment');
    expect(moment).toContain('Congratulations! Your Pikachu evolved into Raichu!');
    // Both pictures are there: the one it was and the one it became.
    expect(moment).toContain('/25.png');
    expect(moment).toContain('/26.png');

    // The ENTER that used the stone, still coming, and another straight after.
    scene.onKey(key('Enter', true));
    scene.onKey(key('Enter'));
    expect(scene.overlay.root.innerHTML).toContain('data-evolve-moment');
  });

  it('ends on a key once it has been seen, and the list says nothing more', () => {
    const scene = thingsWithAStone();
    scene.using = { kind: 'evolve', itemId: 'thunder-stone' };
    scene.useStoneOn(0);

    scene.time.now = 5_000;
    scene.onKey(key('Enter'));

    const list = scene.overlay.root.innerHTML;
    expect(list).not.toContain('data-evolve-moment');
    // The moment was the saying. Said again on the card, in the description's
    // place under the cursor, it stood under the next thing in the chest once
    // the stone was used up (the AI-stank hunt, 8 Dec 2026). The strip under the
    // screen is its keys line alone (the cynic's row 18).
    expect((scene as unknown as { handSaid?: string }).handSaid).toBeUndefined();
    expect(list).not.toContain('evolved into');
    expect(list).toContain('class="px-help has-keys is-keys-only"');
  });
});

/**
 * The AI-stank hunt, 9 Dec 2026: a TM read at home said "PIKACHU learned IRON
 * TAIL!" on the card under the cursor, and with the TM used up, the card was
 * the next thing in the chest - a Great Ball. The raid pack plays the moment of
 * the move tried at a post; at home that moment is the saying, as a stone's is.
 */
describe('a disc read at home', () => {
  it('plays the teach moment, and the list after it says nothing more', () => {
    const scene = thingsHolding({ 'tm23-iron-tail': 1, 'great-ball': 2 }, 5);
    const timers: { remove: ReturnType<typeof vi.fn> }[] = [];
    scene.time.delayedCall = vi.fn(() => {
      const timer = { remove: vi.fn() };
      timers.push(timer);
      return timer;
    });
    scene.time.now = 1_000;
    scene.pressThing('tm23-iron-tail');
    scene.time.now = 1_600;
    scene.choosePupil(0);
    scene.time.now = 2_200;
    scene.teach();

    const moment = scene.overlay.root.innerHTML;
    expect(moment).toContain('teach-moment-words');
    expect(moment).toContain('PIKACHU learned IRON TAIL!');
    expect(moment).toContain('data-help="Back to your things."');
    expect(timers).toHaveLength(2);

    // The ENTER that read the disc, still coming up, does not skip it.
    scene.time.now = 2_300;
    scene.onKey(key('Enter'));
    expect(scene.overlay.root.innerHTML).toContain('teach-moment-words');

    scene.time.now = 3_000;
    scene.onKey(key('Enter'));
    const list = scene.overlay.root.innerHTML;
    expect(list).not.toContain('teach-moment-words');
    expect(list).not.toContain('learned IRON TAIL');
    expect((scene as unknown as { handSaid?: string }).handSaid).toBeUndefined();
    // Ended by a key, its own end and its sound are called off.
    for (const timer of timers) expect(timer.remove).toHaveBeenCalled();
  });
});

/**
 * The playtest of PRs 490-508 (11 Nov 2026): two quick ENTERs on THUNDER STONE
 * turned Eevee into Jolteon. The first opened USE THUNDER STONE ON with the
 * cursor on the first able Pokémon, and the second - the same double-tap -
 * landed on it, so the list was never seen and the stone was spent on whoever
 * happened to be first. Evolving cannot be undone, so the second press of a
 * double-tap gives nothing to anybody, as at the prize window and the Boutique.
 */
describe('a double press on a stone or a disc at home', () => {
  const saved = (scene: ThingsInternals) => (scene as unknown as { saveManager: SaveManager }).saveManager;
  const species = (scene: ThingsInternals): string[] =>
    saved(scene).load()!.stash.listPokemon().map((one) => one.pokemon.base.id);
  const count = (scene: ThingsInternals, itemId: string): number => saved(scene).load()!.stash.itemCount(itemId);

  it('opens the list of who it is for and evolves nobody on the second press', () => {
    const scene = thingsWithAStone('eevee');
    scene.time.now = 1_000;
    scene.pressThing('thunder-stone');
    scene.time.now = 1_080;
    scene.useStoneOn(0);

    expect(species(scene).sort()).toEqual(['eevee', 'pikachu']);
    expect(count(scene, 'thunder-stone')).toBe(1);
    expect(scene.overlay.root.innerHTML).not.toContain('data-evolve-moment');
    expect(scene.using).toEqual({ kind: 'evolve', itemId: 'thunder-stone' });
  });

  it('uses the stone on a press made once the list has been seen', () => {
    const scene = thingsWithAStone('eevee');
    scene.time.now = 1_000;
    scene.pressThing('thunder-stone');
    scene.time.now = 1_600;
    scene.useStoneOn(0);

    expect(species(scene)).not.toEqual(expect.arrayContaining(['eevee', 'pikachu']));
    expect(count(scene, 'thunder-stone')).toBe(0);
    expect(scene.overlay.root.innerHTML).toContain('data-evolve-moment');
  });

  it('teaches nothing on the press straight after the pupil was chosen', () => {
    // A level-5 Pikachu has a free move slot, so TEACH teaches there and then.
    const scene = thingsHolding({ 'tm23-iron-tail': 1 }, 5);
    scene.time.now = 1_000;
    scene.pressThing('tm23-iron-tail');
    scene.time.now = 1_600;
    scene.choosePupil(0);
    scene.time.now = 1_680;
    scene.teach();
    expect(count(scene, 'tm23-iron-tail')).toBe(1);

    scene.time.now = 2_200;
    scene.teach();
    expect(count(scene, 'tm23-iron-tail')).toBe(0);
  });
});

/**
 * YOUR THINGS as the stash grid (the captain, 25 Nov 2026): a thing moved
 * from the stash into the pack is packed for the next raid, and back out is
 * unpacked, written to the save as the arena's rack writes it.
 */
describe('packing from YOUR THINGS', () => {
  interface Packing {
    packOne(itemId: string, at?: { x: number; y: number; rotated: boolean }): boolean;
    transfer(from: string, to: string, ref: unknown, x: number, y: number, rotated: boolean): boolean;
    takeOut(ref: { kind: 'item'; itemId: string; index: number }): void;
    stashContents(): Record<string, number>;
  }
  const packing = (scene: ThingsInternals) => scene as unknown as Packing;
  const saved = (scene: ThingsInternals) => (scene as unknown as { saveManager: SaveManager }).saveManager.load()!;

  it('packs one stack on ENTER and writes it to the save, out of what the stash shows', () => {
    const scene = thingsHolding({ 'poke-ball': 4 }, 10);
    const before = packing(scene).stashContents()['poke-ball'] ?? 0;
    expect(packing(scene).packOne('poke-ball')).toBe(true);
    const packed = saved(scene).raidProgress.lastPackChosen?.['poke-ball'] ?? 0;
    expect(packed).toBeGreaterThan(0);
    expect(packing(scene).stashContents()['poke-ball'] ?? 0).toBe(4 - packed);
    expect(before).toBeGreaterThanOrEqual(packing(scene).stashContents()['poke-ball'] ?? 0);
  });

  it('seats a thing dragged into the pack where it was let go', () => {
    // A rod, which nothing packs by itself the way medicine and balls are.
    const scene = thingsHolding({ 'old-rod': 1 }, 10);
    expect(packing(scene).transfer('stash', 'pack', { kind: 'cargo', cargoId: 'old-rod' }, 3, 1, false)).toBe(true);
    const seats = saved(scene).raidProgress.packArrangement?.items ?? [];
    expect(seats).toContainEqual(expect.objectContaining({ itemId: 'old-rod', x: 3, y: 1 }));
  });

  /** Where a kind stands in the chest as the screen would draw it now. */
  const pileOf = (scene: ThingsInternals, itemId: string) =>
    (scene as unknown as { packingOf(name: string): GridPacking }).packingOf('stash').cargo.find((piece) => piece.cargoId === itemId);
  const packHolds = (scene: ThingsInternals, itemId: string, x: number, y: number) =>
    (scene as unknown as { packingOf(name: string): GridPacking })
      .packingOf('pack')
      .placements.some((piece) => piece.itemId === itemId && piece.x === x && piece.y === y);
  const ballRef = { kind: 'item', itemId: 'poke-ball', index: 0 };

  it('a Poké Ball let go on the chest\'s Poké Balls joins the pile where it stands', () => {
    const scene = thingsHolding({ 'poke-ball': 8, potion: 4 }, 10);
    expect(packing(scene).packOne('poke-ball')).toBe(true);
    const pile = pileOf(scene, 'poke-ball')!;
    const home = packing(scene).stashContents()['poke-ball'];
    expect(packing(scene).transfer('pack', 'stash', ballRef, pile.x, pile.y, false)).toBe(true);
    expect(packing(scene).stashContents()['poke-ball']).toBe(home + 1);
    expect(pileOf(scene, 'poke-ball')).toMatchObject({ x: pile.x, y: pile.y });
  });

  it('a Poké Ball let go on a free square of the chest brings the pile there, one pile still', () => {
    const scene = thingsHolding({ 'poke-ball': 8, potion: 4 }, 10);
    expect(packing(scene).packOne('poke-ball')).toBe(true);
    const home = packing(scene).stashContents()['poke-ball'];
    expect(pileOf(scene, 'poke-ball')).not.toMatchObject({ x: 5, y: 3 });
    expect(packing(scene).transfer('pack', 'stash', ballRef, 5, 3, false)).toBe(true);
    expect(packing(scene).stashContents()['poke-ball']).toBe(home + 1);
    expect(pileOf(scene, 'poke-ball')).toMatchObject({ x: 5, y: 3 });
    const seats = saved(scene).raidProgress.stashArrangement?.cargo ?? [];
    expect(seats.filter((seat) => seat.cargoId === 'poke-ball')).toHaveLength(1);
  });

  it('a Poké Ball let go on the chest\'s Old Rod is refused, and stays in the pack', () => {
    const scene = thingsHolding({ 'poke-ball': 8, 'old-rod': 1 }, 10);
    expect(packing(scene).packOne('poke-ball')).toBe(true);
    const packed = saved(scene).raidProgress.lastPackChosen?.['poke-ball'] ?? 0;
    const rod = pileOf(scene, 'old-rod')!;
    expect(packing(scene).transfer('pack', 'stash', ballRef, rod.x, rod.y, false)).toBe(false);
    expect(saved(scene).raidProgress.lastPackChosen?.['poke-ball'] ?? 0).toBe(packed);
  });

  it('a Poké Ball from the chest stands on the pack square it was let go on, and is refused on one already taken', () => {
    const scene = thingsHolding({ 'poke-ball': 8 }, 10);
    expect(packing(scene).transfer('stash', 'pack', { kind: 'cargo', cargoId: 'poke-ball' }, 4, 2, false)).toBe(true);
    expect(packHolds(scene, 'poke-ball', 4, 2)).toBe(true);
    const packed = saved(scene).raidProgress.lastPackChosen?.['poke-ball'] ?? 0;
    expect(packing(scene).transfer('stash', 'pack', { kind: 'cargo', cargoId: 'poke-ball' }, 4, 2, false)).toBe(false);
    expect(saved(scene).raidProgress.lastPackChosen?.['poke-ball'] ?? 0).toBe(packed);
  });

  it('nothing already in the pack moves for a thing dragged into it', () => {
    const scene = thingsHolding({ 'poke-ball': 8, 'old-rod': 1 }, 10);
    expect(packing(scene).transfer('stash', 'pack', { kind: 'cargo', cargoId: 'poke-ball' }, 5, 2, false)).toBe(true);
    expect(packing(scene).transfer('stash', 'pack', { kind: 'cargo', cargoId: 'old-rod' }, 0, 1, false)).toBe(true);
    expect(packHolds(scene, 'poke-ball', 5, 2)).toBe(true);
    expect(packHolds(scene, 'old-rod', 0, 1)).toBe(true);
  });

  it('empties only the square a Poké Ball was dragged out of the pack from: nothing else in it moves', () => {
    const scene = thingsHolding({ 'poke-ball': 8, potion: 4 }, 10);
    const layout = () => (scene as unknown as { packingOf(name: string): GridPacking }).packingOf('pack').placements;
    const before = layout();
    const balls = before.filter((piece) => piece.itemId === 'poke-ball');
    // The middle one of the three the pack took.
    const middle = balls[1];
    expect(packing(scene).transfer('pack', 'stash', { kind: 'item', itemId: 'poke-ball', index: 1 }, 7, 3, false)).toBe(true);
    const after = layout();
    expect(after).toHaveLength(before.length - 1);
    expect(after.some((piece) => piece.x === middle.x && piece.y === middle.y)).toBe(false);
    for (const piece of before.filter((one) => one !== middle)) {
      expect(after).toContainEqual(expect.objectContaining({ itemId: piece.itemId, x: piece.x, y: piece.y }));
    }
  });

  it('answers where a carried thing would land without changing anything', () => {
    const scene = thingsHolding({ 'poke-ball': 8, potion: 4 }, 10);
    expect(packing(scene).packOne('poke-ball')).toBe(true);
    const answers = scene as unknown as { dropAt(...args: unknown[]): { valid: boolean; leaving?: unknown } | null };
    const drop = { call: (_scene: unknown, ...args: unknown[]) => answers.dropAt(...args) };
    const before = JSON.stringify(saved(scene).raidProgress);
    const pile = pileOf(scene, 'poke-ball')!;
    expect(drop.call(scene, 'pack', 'stash', ballRef, pile.x, pile.y, false)).toMatchObject({ valid: true });
    expect(drop.call(scene, 'pack', 'stash', ballRef, 7, 3, false)).toMatchObject({ valid: true, leaving: { cargoId: 'poke-ball' } });
    expect(drop.call(scene, 'stash', 'pack', { kind: 'cargo', cargoId: 'mooring-rope' }, 0, 0, false)).toMatchObject({ valid: false });
    expect(JSON.stringify(saved(scene).raidProgress)).toBe(before);
  });

  it('takes one back out to the stash', () => {
    const scene = thingsHolding({ 'poke-ball': 1 }, 10);
    packing(scene).packOne('poke-ball');
    packing(scene).takeOut({ kind: 'item', itemId: 'poke-ball', index: 0 });
    expect(saved(scene).raidProgress.lastPackChosen?.['poke-ball'] ?? 0).toBe(0);
    expect(packing(scene).stashContents()['poke-ball']).toBe(1);
  });

  it('refuses to pack what never goes on a raid, and packs none of it', () => {
    const scene = thingsHolding({ 'mooring-rope': 2 }, 10);
    expect(packing(scene).packOne('mooring-rope')).toBe(false);
    expect(saved(scene).raidProgress.lastPackChosen?.['mooring-rope'] ?? 0).toBe(0);
  });
});

/**
 * The phones bug hunt, 12 Dec 2026 (F1): a newcomer lost a first raid, the
 * card flew what THE LOCKER held - their Potions - into THE CHEST, and YOUR
 * THINGS opened on "The chest is empty." with the Potions laid into the next
 * raid's pack by the default (`DeploymentFlow.packMedicine`). Everything the
 * card sends home is at home: in the chest, or packed out of it, and the chest
 * says which.
 */
describe('what a lost raid sent home, in YOUR THINGS', () => {
  it('shows every thing the card flew into THE CHEST, and never calls the chest empty while it is packed', () => {
    // The save the hunt read back after the loss: the locker's Potions, the Poké Balls Oak's kit left, and the Satchel.
    const home = { potion: 2, 'poke-ball': 2 };
    const scene = thingsOver({ ...home, satchel: 1 }, 5, true);
    scene.render();
    const html = scene.overlay.root.innerHTML;
    const stash = (scene as unknown as { stashContents(): Record<string, number> }).stashContents();
    // The next raid's pack, one block a thing (`item:<n>:<id>`), drawn before the locker's own squares.
    const pack = html.slice(html.indexOf('data-grid="pack"'), html.indexOf('data-grid="locker"'));
    for (const [itemId, quantity] of Object.entries(home)) {
      const packed = new Set(pack.match(new RegExp(`data-grid-piece="item:\\d+:${itemId}"`, 'g')) ?? []).size;
      expect((stash[itemId] ?? 0) + packed, itemId).toBe(quantity);
    }
    expect(html).not.toContain('The chest is empty.');
    if (Object.keys(stash).length === 0) {
      expect(html).toContain(`things-empty">${CHEST_ALL_PACKED}</p>`);
    }
  });
});

describe('locking from YOUR THINGS', () => {
  interface Locking {
    lock(itemId: string, more: boolean): boolean;
    transfer(from: string, to: string, ref: unknown, x: number, y: number, rotated: boolean): boolean;
    flow: { secureQuantity(itemId: string): number; itemQuantity(itemId: string): number };
    status: string | undefined;
  }
  const locking = (scene: ThingsInternals) => scene as unknown as Locking;
  const saved = (scene: ThingsInternals) => (scene as unknown as { saveManager: SaveManager }).saveManager.load()!;

  it('lets go of a Potion it kept, remembers that, and opens that way next time', () => {
    // The partner is going alone, so the locker has kept the packed medicine by itself.
    const scene = thingsOver({ potion: 3 }, 10, true);
    expect(locking(scene).flow.secureQuantity('potion')).toBe(3);
    expect(locking(scene).lock('potion', false)).toBe(true);
    expect(locking(scene).flow.secureQuantity('potion')).toBe(2);
    expect(saved(scene).raidProgress.securePreference?.items).toContainEqual({ itemId: 'potion', quantity: 2 });
    scene.reload();
    expect(locking(scene).flow.secureQuantity('potion')).toBe(2);
    expect(locking(scene).lock('potion', true)).toBe(true);
    expect(locking(scene).flow.secureQuantity('potion')).toBe(3);
  });

  it('unlocks a block dragged out of the locker, and locks one dragged onto it', () => {
    const scene = thingsOver({ potion: 3 }, 10, true);
    const ref = { kind: 'item', itemId: 'potion', index: 0 };
    expect(locking(scene).transfer('locker', 'pack', ref, 0, 0, false)).toBe(true);
    expect(locking(scene).flow.secureQuantity('potion')).toBe(2);
    expect(locking(scene).transfer('pack', 'locker', ref, 0, 0, false)).toBe(true);
    expect(locking(scene).flow.secureQuantity('potion')).toBe(3);
  });

  it('keeps the Pokémon chosen on the team strip, and opens with it kept next time', () => {
    // The partner and two more: both at level 20, and the locker would keep the Pidgey by itself.
    const scene = thingsOver({}, 10, true, 'pidgey', 'rattata');
    const saves = (scene as unknown as { saveManager: SaveManager }).saveManager;
    const ids = saves.load()!.stash.listPokemon().map((one) => one.id);
    const rattata = saves.load()!.stash.listPokemon().find((one) => one.pokemon.base.id === 'rattata')!.id;
    saves.chooseBench(ids);
    scene.reload();
    const flow = (scene as unknown as { flow: { securesPokemon(id: string): boolean } }).flow;
    expect(flow.securesPokemon(rattata)).toBe(false);
    (scene as unknown as { lockPokemon(id: string): void }).lockPokemon(rattata);
    expect(flow.securesPokemon(rattata)).toBe(true);
    expect(saved(scene).raidProgress.securePreference?.pokemonIds).toEqual([rattata]);
    scene.reload();
    expect((scene as unknown as { flow: { securesPokemon(id: string): boolean } }).flow.securesPokemon(rattata)).toBe(true);
  });

  // The usability re-test, 15 Dec 2026: the team is drawn only while one of
  // it is at risk, so the one the locker keeps is let go from its own squares.
  it('lets go of the Pokémon the locker keeps on L or BKSP on its own squares, which draws the team again', () => {
    const scene = thingsOver({}, 10, true, 'pidgey');
    const saves = (scene as unknown as { saveManager: SaveManager }).saveManager;
    saves.chooseBench(saves.load()!.stash.listPokemon().map((one) => one.id));
    scene.reload();
    scene.render();
    const flow = (scene as unknown as { flow: { securedPokemon: readonly { id: string }[]; securesPokemon(id: string): boolean } }).flow;
    const pidgey = flow.securedPokemon[0].id;
    expect(scene.overlay.root.innerHTML).not.toContain('things-team');
    expect(scene.overlay.root.innerHTML).toContain(`data-grid-piece="cargo:${pidgey}"`);
    const piece = { closest: () => null, classList: { contains: () => false }, dataset: { gridOwner: 'locker', gridPiece: `cargo:${pidgey}` } };
    (scene as unknown as { toggleLock(piece: unknown): void }).toggleLock(piece);
    expect(flow.securesPokemon(pidgey)).toBe(false);
    expect(scene.overlay.root.innerHTML).toContain('things-team');
    // BKSP on it, the arranging's take-out, likewise.
    (scene as unknown as { lockPokemon(id: string): void }).lockPokemon(pidgey);
    expect(flow.securesPokemon(pidgey)).toBe(true);
    const host = (scene as unknown as { arranging: { host: { remove(name: string, ref: unknown): boolean } } }).arranging.host;
    expect(host.remove('locker', { kind: 'cargo', cargoId: pidgey })).toBe(true);
    expect(flow.securesPokemon(pidgey)).toBe(false);
  });

  it('never puts the partner in the locker', () => {
    const scene = thingsOver({}, 10, true);
    (scene as unknown as { lockPokemon(id: string): void }).lockPokemon('home-1');
    expect(saved(scene).raidProgress.securePreference?.pokemonIds ?? []).toEqual([]);
  });

  it('keeps room in the locker for a find dragged onto it from home', () => {
    const scene = thingsOver({ 'mooring-rope': 1 }, 10, true);
    expect(locking(scene).transfer('stash', 'locker', { kind: 'cargo', cargoId: 'mooring-rope' }, 0, 0, false)).toBe(true);
    expect(locking(scene).flow.secureQuantity('mooring-rope')).toBeGreaterThan(0);
  });

  it('keeps room for a find nobody has at home yet, money included, from ROOM FOR A FIND', () => {
    const scene = thingsOver({}, 10, true);
    const internals = scene as unknown as { keepRoomFor(itemId: string, more: boolean): void; findRows(): { itemId: string; kept: number }[] };
    expect(internals.findRows().map((row) => row.itemId)).toEqual(expect.arrayContaining(['parts-crate', 'money']));
    internals.keepRoomFor('money', true);
    expect(locking(scene).flow.secureQuantity('money')).toBeGreaterThan(0);
    expect(internals.findRows().find((row) => row.itemId === 'money')?.kept).toBe(1);
    internals.keepRoomFor('money', false);
    expect(locking(scene).flow.secureQuantity('money')).toBe(0);
  });

  it('says so when the locker is full, and keeps no more', () => {
    const scene = thingsOver({ potion: 8 }, 10, true);
    expect(locking(scene).flow.secureQuantity('potion')).toBe(4);
    expect(locking(scene).lock('potion', true)).toBe(false);
    expect(locking(scene).flow.secureQuantity('potion')).toBe(4);
    expect(scene.overlay.root.innerHTML).toMatch(/locker|room/i);
  });
});

describe('from YOUR THINGS to YOUR TEAM', () => {
  it('P closes the screen and asks the harbour for YOUR TEAM', () => {
    const scene = thingsHolding({ potion: 1 }, 10);
    const openTeam = vi.fn();
    const stop = vi.fn();
    Object.assign(scene as unknown as Record<string, unknown>, {
      toTeam: openTeam,
      scene: { stop, isPaused: () => false, resume: vi.fn() },
    });
    scene.onKey(key('p'));
    expect(openTeam).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('U on a piece of gear opens the POKÉMON tab with it in hand', () => {
    // Missions first-hour playtest, 6 Dec 2026: JOY's LEFTOVERS, the first
    // mission's reward, could only be packed from here.
    const scene = thingsHolding({ leftovers: 1 }, 10);
    const openTeam = vi.fn();
    const stop = vi.fn();
    Object.assign(scene as unknown as Record<string, unknown>, {
      toTeam: openTeam,
      scene: { stop, isPaused: () => false, resume: vi.fn() },
    });
    scene.pressThing('leftovers');
    expect(openTeam).toHaveBeenCalledWith('leftovers');
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('U on a piece of gear says where it is given where nobody asked for YOUR TEAM', () => {
    const scene = thingsHolding({ leftovers: 1 }, 10);
    const stop = vi.fn();
    // The status is the card's to say as it is drawn: held here undrawn, to be read.
    Object.assign(scene as unknown as Record<string, unknown>, { scene: { stop, isPaused: () => false, resume: vi.fn() }, render: vi.fn() });
    scene.pressThing('leftovers');
    expect(stop).not.toHaveBeenCalled();
    expect((scene as unknown as { status: string }).status).toBe('Leftovers: Give it to one of your Pokémon on the POKÉMON tab (P).');
  });

  it('P does nothing where nobody asked for YOUR TEAM', () => {
    const scene = thingsHolding({ potion: 1 }, 10);
    const stop = vi.fn();
    Object.assign(scene as unknown as Record<string, unknown>, { scene: { stop, isPaused: () => false, resume: vi.fn() } });
    scene.onKey(key('p'));
    expect(stop).not.toHaveBeenCalled();
  });
});

/**
 * FEEDBACK, on F, pauses YOUR THINGS and stands down its right, over the team,
 * the pack and the locker. An empty chest beside it went on saying POKé BALL,
 * 1 square, for the pack's Poké Ball under the cursor that nobody could see
 * (the 10 Dec playtest, fault 5).
 */
describe('YOUR THINGS with a screen opened over it', () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'document');
  });
  interface Covering {
    onCovered(): void;
    onUncovered(): void;
    showHand(piece: unknown): void;
  }
  const piece = (inChest: boolean) => {
    const self: { closest(selector: string): unknown } = {
      closest: (selector) => (selector === '.things-stash' ? (inChest ? {} : null) : self),
    };
    return self;
  };
  const covered = (focused: unknown) => {
    const scene = thingsHolding({ 'poke-ball': 3 }, 10);
    const card = { innerHTML: '<b>POKÉ BALL</b>' };
    Object.assign(scene.overlay.root, {
      querySelector: (selector: string) => (selector === '[data-hand-card]' ? card : null),
      contains: () => true,
    });
    Object.defineProperty(globalThis, 'document', { value: { activeElement: focused }, configurable: true, writable: true });
    return { scene: scene as unknown as Covering, card };
  };

  it('says nothing of a thing in the pack, which the screen over it hides', () => {
    const { scene, card } = covered(piece(false));
    scene.onCovered();
    expect(card.innerHTML).toBe('');
  });

  it('goes on answering for a thing in the chest, which can still be seen', () => {
    const { scene, card } = covered(piece(true));
    scene.onCovered();
    expect(card.innerHTML).toBe('<b>POKÉ BALL</b>');
  });

  it('answers for the thing under the cursor again once it is uncovered', () => {
    const focused = piece(false);
    const { scene } = covered(focused);
    const shown = vi.fn();
    scene.showHand = shown;
    scene.onCovered();
    scene.onUncovered();
    expect(shown).toHaveBeenCalledWith(focused);
  });
});
