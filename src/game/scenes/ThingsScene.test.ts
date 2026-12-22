import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('requestAnimationFrame', () => 0);
// onKey asks what the focus is on; with no page, it is on nothing.
vi.stubGlobal('HTMLElement', class {});

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } },
  },
}));

import { Bag, ITEMS, type GridPacking } from '../items';
import { getSpeciesById, Pokemon, PokemonParty } from '../pokemon';
import { SaveManager } from '../save/SaveManager';
import { Stash } from '../stash';
import { KitRoomStage } from '../ui/kitRoomStage';
import { ThingsScene } from './ThingsScene';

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

/** BAG over a save holding one Pikachu (and whoever else is named) and a Thunder Stone. */
function thingsWithAStone(...others: readonly string[]): ThingsInternals {
  return thingsHolding({ 'thunder-stone': 1 }, 12, ...others);
}

/** BAG over a save holding a Pikachu of `level`, whoever else is named (at level 20), and `items`. */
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
    // What the class's own fields start as: `Object.create` runs none of them.
    title: 'Bag',
    page: 0,
    roomFor: '',
    stage: new KitRoomStage(),
    atHome: false,
    landing: new Set<string>(),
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
 * The characters bug hunt (11 Nov 2026): a Thunder Stone used from BAG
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
    // the stone was used up (the AI-stank hunt, 8 Dec 2026).
    expect((scene as unknown as { handSaid?: string }).handSaid).toBeUndefined();
    expect(list).not.toContain('evolved into');
    expect(list).toContain('class="kit-room"');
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
    expect(moment).toContain('data-help="Back to your bag."');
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
 * BAG (Olly, 22 Dec 2026): the pack hung open and the chest under it, and one
 * press puts a thing in or back, written to the save as THE RAID ARENA's rack
 * writes it.
 */
describe('one press at the bag', () => {
  interface AtTheBag {
    packOne(itemId: string, at?: { x: number; y: number; rotated: boolean }): boolean;
    transfer(from: string, to: string, ref: unknown, x: number, y: number, rotated: boolean): boolean;
    dropAt(from: string, to: string, ref: unknown, x: number, y: number, rotated: boolean): { valid: boolean; x: number; y: number } | null;
    putOn(ref: unknown, cell: { x: number; y: number }): void;
    packingOf(name: string): GridPacking;
    stashContents(): Record<string, number>;
    hand: { owner: string; key: string } | undefined;
    atHome: boolean;
    page: number;
    room: unknown;
  }
  const bag = (scene: ThingsInternals) => scene as unknown as AtTheBag;
  const saved = (scene: ThingsInternals) => (scene as unknown as { saveManager: SaveManager }).saveManager.load()!;
  const packed = (scene: ThingsInternals, itemId: string): number => saved(scene).raidProgress.lastPackChosen?.[itemId] ?? 0;
  const squares = (scene: ThingsInternals) => bag(scene).packingOf('pack').placements.map(({ itemId, x, y }) => ({ itemId, x, y }));
  const place = (scene: ThingsInternals, itemId: string) => bag(scene).packingOf('stash').cargo.find((piece) => piece.cargoId === itemId);
  const ball = (index: number) => ({ kind: 'item', itemId: 'poke-ball', index });

  it('puts one of what the cursor is on in the bag, and writes it down', () => {
    const scene = thingsHolding({ 'poke-ball': 8, potion: 4 }, 10);
    const before = squares(scene);
    const was = packed(scene, 'poke-ball') || before.filter((one) => one.itemId === 'poke-ball').length;
    bag(scene).hand = { owner: 'stash', key: 'cargo:poke-ball' };
    scene.onKey(key('Enter'));
    expect(packed(scene, 'poke-ball')).toBe(was + 1);
    // Nothing that was in it has moved for it.
    expect(squares(scene)).toEqual(expect.arrayContaining(before));
    expect(squares(scene)).toHaveLength(before.length + 1);
  });

  it('puts it back on the next press on it in the bag, and nothing else moves', () => {
    const scene = thingsHolding({ 'poke-ball': 8, potion: 4 }, 10);
    const before = squares(scene);
    const middle = before.filter((one) => one.itemId === 'poke-ball')[1];
    const home = bag(scene).stashContents()['poke-ball'];
    bag(scene).hand = { owner: 'pack', key: 'item:1:poke-ball' };
    scene.onKey(key('Enter'));
    expect(bag(scene).stashContents()['poke-ball']).toBe(home + 1);
    expect(squares(scene)).toHaveLength(before.length - 1);
    expect(squares(scene)).toEqual(expect.arrayContaining(before.filter((one) => one !== middle)));
  });

  // The menus overhaul's last small fault: the chest laid itself again whenever a thing left it.
  it('keeps every thing in the chest in its place while all of it is in the bag', () => {
    const scene = thingsHolding({ 'poke-ball': 8, 'old-rod': 1, 'oran-berry': 2, repel: 1 }, 10);
    scene.render();
    const at = ['old-rod', 'repel', 'poke-ball'].map((itemId) => place(scene, itemId));
    expect(bag(scene).packOne('old-rod')).toBe(true);
    expect(place(scene, 'old-rod')).toBeUndefined();
    expect(scene.overlay.root.innerHTML).toMatch(/is-gone[^>]*data-grid-piece="cargo:old-rod"|data-grid-piece="cargo:old-rod"[^>]*is-gone/);
    expect([place(scene, 'repel'), place(scene, 'poke-ball')]).toEqual(at.slice(1));
  });

  it('says the bag is full, and changes nothing', () => {
    const scene = thingsHolding({ potion: 40 }, 10);
    while (bag(scene).packOne('potion'));
    const full = packed(scene, 'potion');
    expect(full).toBeGreaterThan(10);
    bag(scene).hand = { owner: 'stash', key: 'cargo:potion' };
    scene.onKey(key('Enter'));
    expect(packed(scene, 'potion')).toBe(full);
  });

  it('puts another pack on with the same press, and what it has no squares for goes back in the chest', () => {
    const scene = thingsHolding({ potion: 40, 'hauler-frame': 1, 'raid-pack': 1 }, 10);
    // The biggest there is goes on by itself.
    expect(bag(scene).packingOf('pack').size).toEqual({ width: 6, height: 5 });
    while (bag(scene).packOne('potion'));
    const big = packed(scene, 'potion');
    expect(bag(scene).packOne('raid-pack')).toBe(true);
    expect(packed(scene, 'potion')).toBeLessThan(big);
    expect(packed(scene, 'potion') + bag(scene).stashContents().potion).toBe(40);
    // And it is the one worn the next time the screen is opened, anywhere.
    scene.reload();
    expect(bag(scene).packingOf('pack').size).toEqual({ width: 6, height: 3 });
    expect(bag(scene).packOne('hauler-frame')).toBe(true);
    expect(saved(scene).raidProgress.packWorn).toBeUndefined();
  });

  // The menus overhaul, 22 Dec 2026, call 3: what never leaves home is not at the bag at all.
  it('shows what never goes on a raid at THE CHEST alone, and never packs it', () => {
    const scene = thingsHolding({ 'mooring-rope': 2, potion: 1 }, 10);
    expect(place(scene, 'mooring-rope')).toBeUndefined();
    bag(scene).atHome = true;
    expect(place(scene, 'mooring-rope')).toBeDefined();
    expect(bag(scene).packOne('mooring-rope')).toBe(false);
    expect(packed(scene, 'mooring-rope')).toBe(0);
  });

  it('seats a thing dragged in on the square it was let go on, and refuses one that is taken', () => {
    const scene = thingsHolding({ 'poke-ball': 8, 'old-rod': 1 }, 10);
    const rod = { kind: 'cargo', cargoId: 'old-rod' };
    expect(bag(scene).dropAt('stash', 'pack', rod, 4, 1, false)).toMatchObject({ valid: true, x: 4, y: 1 });
    expect(bag(scene).transfer('stash', 'pack', rod, 4, 1, false)).toBe(true);
    expect(squares(scene)).toContainEqual({ itemId: 'old-rod', x: 4, y: 1 });
    const was = packed(scene, 'poke-ball');
    expect(bag(scene).transfer('stash', 'pack', { kind: 'cargo', cargoId: 'poke-ball' }, 4, 1, false)).toBe(false);
    expect(packed(scene, 'poke-ball')).toBe(was);
  });

  it('takes a thing dragged out of the bag back to its own place, wherever in the chest it is let go', () => {
    const scene = thingsHolding({ 'poke-ball': 8, potion: 4, 'old-rod': 1 }, 10);
    const own = place(scene, 'poke-ball')!;
    const home = bag(scene).stashContents()['poke-ball'];
    const before = JSON.stringify(saved(scene).raidProgress);
    expect(bag(scene).dropAt('pack', 'stash', ball(0), 7, 1, false)).toMatchObject({ valid: true, x: own.x, y: own.y });
    expect(JSON.stringify(saved(scene).raidProgress)).toBe(before);
    expect(bag(scene).transfer('pack', 'stash', ball(0), 7, 1, false)).toBe(true);
    expect(bag(scene).stashContents()['poke-ball']).toBe(home + 1);
    expect(place(scene, 'poke-ball')).toMatchObject({ x: own.x, y: own.y });
  });

  it('puts what a finger chose on the empty square it taps next, out of the chest or across the bag', () => {
    const scene = thingsHolding({ 'poke-ball': 8 }, 10);
    bag(scene).putOn({ kind: 'cargo', cargoId: 'poke-ball' }, { x: 5, y: 2 });
    expect(squares(scene)).toContainEqual({ itemId: 'poke-ball', x: 5, y: 2 });
    const many = squares(scene).length;
    const last = bag(scene).packingOf('pack').placements.findIndex((one) => one.x === 5 && one.y === 2);
    bag(scene).putOn(ball(last), { x: 3, y: 2 });
    expect(squares(scene)).toHaveLength(many);
    expect(squares(scene)).toContainEqual({ itemId: 'poke-ball', x: 3, y: 2 });
    expect(squares(scene)).not.toContainEqual({ itemId: 'poke-ball', x: 5, y: 2 });
  });

  it('turns the page of a chest that holds more than it shows, and round to the first again', () => {
    const many = Object.values(ITEMS);
    const scene = thingsHolding(Object.fromEntries(many.map((item) => [item.id, 9])), 10);
    // At THE CHEST itself, which has what never leaves home in it as well.
    bag(scene).atHome = true;
    scene.render();
    const pieces = () => [...scene.overlay.root.innerHTML.matchAll(/data-grid-piece="cargo:([^"]+)"/g)].map(([, itemId]) => itemId);
    const seen = new Set<string>(pieces());
    expect(scene.overlay.root.innerHTML).toContain('data-chest-page');
    const first = pieces().join();
    const internals = scene as unknown as { turnPage(): void; pages: number; overlay: { focus?: unknown } };
    internals.overlay.focus = vi.fn();
    for (let turn = 1; turn < internals.pages; turn += 1) {
      internals.turnPage();
      for (const itemId of pieces()) {
        seen.add(itemId);
      }
    }
    // Money is in the purse, never in the chest.
    expect(many.map((item) => item.id).filter((itemId) => !seen.has(itemId))).toEqual(['money']);
    internals.turnPage();
    expect(pieces().join()).toBe(first);
  });
});

/**
 * The phones bug hunt, 12 Dec 2026 (F1): a newcomer lost a first raid, the
 * card flew what was kept safe - their Potions - into THE CHEST, and this
 * screen opened on "The chest is empty." with the Potions laid into the next
 * raid's pack by the default (`DeploymentFlow.packMedicine`). Everything the
 * card sends home is at home: in the chest, or packed out of it with its place
 * there still kept.
 */
describe('what a lost raid sent home', () => {
  it('has its place in the chest, however much of it is packed already', () => {
    const home = { potion: 2, 'poke-ball': 2 };
    const scene = thingsOver({ ...home, satchel: 1 }, 5, true);
    scene.render();
    const html = scene.overlay.root.innerHTML;
    const chest = (scene as unknown as { stashContents(): Record<string, number> }).stashContents();
    for (const [itemId, quantity] of Object.entries(home)) {
      const inBag = new Set(html.match(new RegExp(`data-grid-piece="item:\\d+:${itemId}"`, 'g')) ?? []).size;
      expect((chest[itemId] ?? 0) + inBag, itemId).toBe(quantity);
      expect(html).toContain(`data-grid-piece="cargo:${itemId}"`);
    }
  });
});

describe('from BAG to TEAM and RESCUE', () => {
  const leaving = (scene: ThingsInternals, asks: Record<string, unknown>) => {
    const stop = vi.fn();
    Object.assign(scene as unknown as Record<string, unknown>, { ...asks, scene: { stop, isPaused: () => false, resume: vi.fn() } });
    return stop;
  };

  it('P closes the screen and asks the harbour for TEAM', () => {
    const scene = thingsHolding({ potion: 1 }, 10);
    const toTeam = vi.fn();
    const stop = leaving(scene, { toTeam });
    scene.onKey(key('p'));
    expect(toTeam).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('U on a piece of gear opens TEAM with it in hand', () => {
    // Missions first-hour playtest, 6 Dec 2026: JOY's LEFTOVERS, the first
    // mission's reward, could only be packed from here.
    const scene = thingsHolding({ leftovers: 1 }, 10);
    const toTeam = vi.fn();
    const stop = leaving(scene, { toTeam });
    scene.pressThing('leftovers');
    expect(toTeam).toHaveBeenCalledWith('leftovers');
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('U on a piece of gear says where it is given where nobody asked for TEAM', () => {
    const scene = thingsHolding({ leftovers: 1 }, 10);
    const stop = leaving(scene, { render: vi.fn() });
    scene.pressThing('leftovers');
    expect(stop).not.toHaveBeenCalled();
    expect((scene as unknown as { status: string }).status).toContain('Give it to one of your Pokémon');
  });

  it('P does nothing where nobody asked for TEAM', () => {
    const scene = thingsHolding({ potion: 1 }, 10);
    const stop = leaving(scene, {});
    scene.onKey(key('p'));
    expect(stop).not.toHaveBeenCalled();
  });

  it('hangs RESCUE\'s board only where RESCUE is, and it goes there', () => {
    const scene = thingsHolding({ potion: 1 }, 10);
    scene.render();
    expect(scene.overlay.root.innerHTML).not.toContain('data-rescue-open');
    const toRescue = vi.fn();
    const stop = leaving(scene, { toRescue });
    scene.render();
    expect(scene.overlay.root.innerHTML).toContain('data-rescue-open');
    (scene as unknown as { goToRescue(): void }).goToRescue();
    expect(toRescue).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalledTimes(1);
  });
});

/**
 * FEEDBACK, on F, pauses the screen and stands over its right. A chest beside
 * it went on saying POKé BALL for the pack's Poké Ball under the cursor that
 * nobody could see (the 10 Dec playtest, fault 5).
 */
describe('BAG with a screen opened over it', () => {
  const covered = (owner: string) => {
    const scene = thingsHolding({ 'poke-ball': 3 }, 10);
    const foot = { innerHTML: '<b>POKÉ BALL</b>' };
    Object.assign(scene.overlay.root, { querySelector: (selector: string) => (selector === '[data-hand-card]' ? foot : null) });
    Object.assign(scene as unknown as Record<string, unknown>, { hand: { owner, key: 'cargo:poke-ball' }, drawnScreen: 'bag' });
    return { scene: scene as unknown as { onCovered(): void; onUncovered(): void }, foot };
  };

  it('says nothing of a thing in the bag, which the screen over it hides, and answers for it again after', () => {
    const { scene, foot } = covered('pack');
    scene.onCovered();
    expect(foot.innerHTML).toBe('');
    scene.onUncovered();
    expect(foot.innerHTML).toContain('POKé BALL');
  });

  it('goes on answering for a thing in the chest, which can still be seen', () => {
    const { scene, foot } = covered('stash');
    scene.onCovered();
    expect(foot.innerHTML).toBe('<b>POKÉ BALL</b>');
  });
});
