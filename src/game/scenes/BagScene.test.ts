import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('requestAnimationFrame', () => 0);

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } },
  },
}));

import { audioManager } from '../audio/AudioManager';
import { Bag } from '../items';
import { getSpeciesById, Pokemon, PokemonParty } from '../pokemon';
import { BagScene, packKeys } from './BagScene';

interface BagInternals {
  usingItemId?: string;
  time: { now: number; delayedCall: ReturnType<typeof vi.fn> };
  menuOverlay: { root: { innerHTML: string } };
  giveTo(index: number): void;
  pressItem(itemId: string): void;
  choosePupil(index: number): void;
  teachPupil(): void;
  handleKey(event: Partial<KeyboardEvent>): void;
}

/**
 * The characters bug hunt (11 Nov 2026) found a stone used at home evolving
 * with only a status line the next press wiped; the raid's pack did the same.
 * Both now hold the evolution on screen until it has been seen.
 */
describe('a stone used from the raid pack', () => {
  it('holds the evolution on screen through the presses straight after it', () => {
    const pikachu = new Pokemon(getSpeciesById('pikachu')!, 12);
    const bag = new Bag({ 'thunder-stone': 1 });
    const scene = Object.create(BagScene.prototype) as BagInternals;
    Object.assign(scene as unknown as Record<string, unknown>, {
      bag,
      party: new PokemonParty([pikachu]),
      onItemUsed: vi.fn(),
      time: { now: 0, delayedCall: vi.fn() },
      menuOverlay: {
        root: { innerHTML: '', querySelector: () => ({}), querySelectorAll: () => [], addEventListener: () => undefined },
        refocus: vi.fn(),
        keepCursorIn: vi.fn(),
      },
    });
    scene.usingItemId = 'thunder-stone';

    scene.giveTo(0);

    expect(pikachu.base.id).toBe('raichu');
    expect(bag.count('thunder-stone')).toBe(0);
    const moment = scene.menuOverlay.root.innerHTML;
    expect(moment).toContain('data-evolve-moment');
    expect(moment).toContain('Congratulations! Your Pikachu evolved into Raichu!');
    scene.handleKey({ key: 'Enter', repeat: true, preventDefault: vi.fn() });
    scene.handleKey({ key: 'Enter', repeat: false, preventDefault: vi.fn() });
    expect(scene.menuOverlay.root.innerHTML).toContain('data-evolve-moment');
  });
});

/**
 * The playtest of PRs 490-508 (11 Nov 2026) found two quick ENTERs on a stone
 * at home evolving the first Pokémon on a list nobody saw; the raid pack's
 * recipient list is the same shape. The second press of a double-tap gives
 * nothing to anybody.
 */
describe('a double press in the raid pack', () => {
  function packWith(bag: Bag, ...party: Pokemon[]): BagInternals {
    const scene = Object.create(BagScene.prototype) as BagInternals;
    Object.assign(scene as unknown as Record<string, unknown>, {
      bag,
      party: new PokemonParty(party),
      onItemUsed: vi.fn(),
      time: { now: 0, delayedCall: vi.fn() },
      menuOverlay: {
        root: { innerHTML: '', querySelector: () => ({}), querySelectorAll: () => [], addEventListener: () => undefined },
        refocus: vi.fn(),
        keepCursorIn: vi.fn(),
        focus: vi.fn(),
      },
    });
    return scene;
  }

  it('opens the list of who it is for and evolves nobody on the second press', () => {
    const eevee = new Pokemon(getSpeciesById('eevee')!, 20);
    const pikachu = new Pokemon(getSpeciesById('pikachu')!, 20);
    const bag = new Bag({ 'thunder-stone': 1 });
    const scene = packWith(bag, eevee, pikachu);
    scene.time.now = 1_000;
    scene.pressItem('thunder-stone');
    scene.time.now = 1_080;
    scene.giveTo(0);

    expect(eevee.base.id).toBe('eevee');
    expect(bag.count('thunder-stone')).toBe(1);
    expect(scene.usingItemId).toBe('thunder-stone');

    scene.time.now = 1_600;
    scene.giveTo(1);
    expect(pikachu.base.id).toBe('raichu');
    expect(bag.count('thunder-stone')).toBe(0);
  });

  it('reads no disc on the press straight after the pupil was chosen', () => {
    const pikachu = new Pokemon(getSpeciesById('pikachu')!, 5);
    const bag = new Bag({ 'tm23-iron-tail': 1 });
    const scene = packWith(bag, pikachu);
    scene.time.now = 1_000;
    scene.pressItem('tm23-iron-tail');
    scene.time.now = 1_600;
    scene.choosePupil(0);
    scene.time.now = 1_680;
    scene.teachPupil();
    expect(bag.count('tm23-iron-tail')).toBe(1);

    scene.time.now = 2_200;
    scene.teachPupil();
    expect(bag.count('tm23-iron-tail')).toBe(0);
  });
});

/**
 * A Repel is sprayed straight from its row, as FireRed's is used from the bag:
 * there is nobody to choose. The raid says whether it took (`world/repel.ts`),
 * and only a spray that took spends one - a second press while it works is
 * refused and keeps the can.
 */
describe('a Repel sprayed from the raid pack', () => {
  function packWithRepel(spray: ReturnType<typeof vi.fn>): BagInternals & { bag: Bag } {
    const scene = Object.create(BagScene.prototype) as BagInternals & { bag: Bag };
    Object.assign(scene as unknown as Record<string, unknown>, {
      bag: new Bag({ repel: 2 }),
      party: new PokemonParty([new Pokemon(getSpeciesById('pikachu')!, 12)]),
      onItemUsed: vi.fn(),
      repel: { spray },
      time: { now: 0, delayedCall: vi.fn() },
      menuOverlay: {
        root: { innerHTML: '', querySelector: () => ({}), querySelectorAll: () => [], addEventListener: () => undefined },
        refocus: vi.fn(),
        keepCursorIn: vi.fn(),
        focus: vi.fn(),
      },
    });
    return scene;
  }

  it('sprays on the row’s own press, spends one, and says what it keeps away', () => {
    const spray = vi.fn(() => ({ used: true, message: 'Used the Repel.' }));
    const scene = packWithRepel(spray);

    scene.pressItem('repel');

    expect(spray).toHaveBeenCalledWith(expect.objectContaining({ id: 'repel' }));
    expect(scene.bag.count('repel')).toBe(1);
    expect(scene.menuOverlay.root.innerHTML).toContain('Used the Repel.');
    expect(scene.usingItemId).toBeUndefined();
  });

  it('keeps the can when the raid refuses it', () => {
    const scene = packWithRepel(vi.fn(() => ({ used: false, message: 'But the effects of a Repel lingered from earlier.' })));

    scene.pressItem('repel');

    expect(scene.bag.count('repel')).toBe(2);
    expect(scene.menuOverlay.root.innerHTML).toContain('But the effects of a Repel lingered from earlier.');
  });
});

/**
 * The phone hunt, 9 Dec 2026: the raid pack's help said "R turns it" on every
 * square, and a phone has no R - its pad offers a screen's letter keys off the
 * keys line, which named none. JOY's MEDICINE BAG (1x2) could be turned only
 * by TIDY, which throws the player's own layout away.
 */
describe('turning a thing in the raid pack', () => {
  function packOf(bag: Bag): BagInternals & { render(): void } {
    const scene = Object.create(BagScene.prototype) as BagInternals & { render(): void };
    Object.assign(scene as unknown as Record<string, unknown>, {
      bag,
      party: new PokemonParty([new Pokemon(getSpeciesById('squirtle')!, 5)]),
      onItemUsed: vi.fn(),
      time: { now: 0, delayedCall: vi.fn() },
      menuOverlay: {
        root: { innerHTML: '', querySelector: () => null, querySelectorAll: () => [], addEventListener: () => undefined },
        refocus: vi.fn(),
        keepCursorIn: vi.fn(),
        focus: vi.fn(),
      },
    });
    scene.render();
    return scene;
  }
  const keysLine = (html: string) => /data-keys="([^"]*)"/.exec(html)?.[1];
  const pieceHelp = (html: string, piece: string) => new RegExp(`data-grid-piece="${piece}"[^>]*data-help="([^"]*)"`).exec(html)?.[1];

  // The first-hour test, 12 Dec 2026: with JOY's MEDICINE BAG in a first
  // raid's pack the line named all five keys wherever the cursor was, and at
  // 1280x720 it ran past the panel's edge as "ESC ..." for four players of five.
  it('names R on the keys line, and so TURN on the pad, only on a thing that turns', () => {
    expect(packKeys({ drops: true, turns: false })).toBe('ARROWS move · ENTER use · X drop · ESC back');
    expect(packKeys({ drops: true, turns: true })).toBe('ARROWS move · ENTER use · R turn · ESC back');
    expect(packKeys({ drops: false, turns: true })).toBe('ARROWS move · ENTER use · R turn · ESC back');
    expect(packKeys({ drops: false, turns: false })).toBe('ARROWS move · ENTER use · ESC back');
  });

  it('never names more than one letter, so the line fits the side panel at 1280x720', () => {
    // 220 of the panel's units are the line's at every size (232 less 6 a side,
    // `style.css`); the five-key line took 229. A line is never longer than the
    // longest of these, measured whole in the window at 1280x720
    // (`tools/playtest/packKeysFit.mjs`).
    for (const drops of [false, true]) {
      for (const turns of [false, true]) {
        expect(packKeys({ drops, turns }).split(' · ')).toHaveLength(drops || turns ? 4 : 3);
      }
    }
  });

  it('names on a tile the letter its keys line names: R on a thing that turns, X on the rest', () => {
    const html = packOf(new Bag({ potion: 2, 'medicine-bag': 1 })).menuOverlay.root.innerHTML;
    const tileHelp = (item: string) => new RegExp(`data-item="${item}"[^>]*data-help="([^"]*)"`).exec(html)?.[1];
    expect(tileHelp('medicine-bag')).toMatch(/ R turns it\.$/);
    expect(tileHelp('potion')).toMatch(/ X drops one Potion\.$/);
  });

  it('draws the line with no letter keys before anything is under the cursor', () => {
    expect(keysLine(packOf(new Bag({ potion: 2, 'medicine-bag': 1 })).menuOverlay.root.innerHTML)).toBe('ARROWS move · ENTER use · ESC back');
  });

  it('says R turns it on a piece that turns, and not on a square', () => {
    const html = packOf(new Bag({ potion: 2, 'medicine-bag': 1 })).menuOverlay.root.innerHTML;
    expect(pieceHelp(html, 'item:0:medicine-bag')).toBe('ENTER picks this up and puts it down · arrows carry it · R turns it · ESC puts it back.');
    expect(pieceHelp(html, 'item:0:potion')).toBe('ENTER picks this up and puts it down · arrows carry it · ESC puts it back.');
  });
});

/**
 * The card under the raid pack's list answers for the thing the cursor is on,
 * and a piece in the squares is a thing too: with the MEDICINE BAG in hand
 * the card stayed on the Potion first in the list, and its DROP ONE (X) was a
 * dead key there (the phone hunt, 9 Dec 2026).
 */
describe("the raid pack's card for a piece in the squares", () => {
  class StandIn {
    public readonly dataset: Record<string, string>;
    public constructor(dataset: Record<string, string>) {
      this.dataset = dataset;
    }
    public closest(selector: string): StandIn | null {
      return selector === '[data-grid-piece][data-shows]' ? this : null;
    }
  }

  function packOf(bag: Bag, held = false): BagInternals & { render(): void; onItemDropped: ReturnType<typeof vi.fn> } {
    const scene = Object.create(BagScene.prototype) as BagInternals & { render(): void; onItemDropped: ReturnType<typeof vi.fn> };
    Object.assign(scene as unknown as Record<string, unknown>, {
      bag,
      party: new PokemonParty([new Pokemon(getSpeciesById('squirtle')!, 5)]),
      onItemUsed: vi.fn(),
      onItemDropped: vi.fn(),
      time: { now: 0, delayedCall: vi.fn() },
      arrangingValue: { held: held ? { owner: 'pack', ref: { kind: 'item', itemId: 'potion', index: 0 } } : undefined, handleKey: () => false, ghostFor: () => undefined, attach: () => undefined },
      menuOverlay: {
        root: { innerHTML: '', querySelector: () => null, querySelectorAll: () => [], addEventListener: () => undefined, contains: () => true },
        refocus: vi.fn(),
        keepCursorIn: vi.fn(),
        focus: vi.fn(),
        moveCursor: () => false,
      },
    });
    scene.render();
    return scene;
  }
  const pressX = (scene: BagInternals, on: StandIn) => {
    vi.stubGlobal('HTMLElement', StandIn);
    vi.stubGlobal('document', { activeElement: on });
    try {
      scene.handleKey({ key: 'x', repeat: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault: vi.fn() });
    } finally {
      vi.unstubAllGlobals();
      vi.stubGlobal('requestAnimationFrame', () => 0);
    }
  };

  it('is the card of the kind a piece is, which the cursor on it shows', () => {
    const html = packOf(new Bag({ potion: 2, 'medicine-bag': 1 })).menuOverlay.root.innerHTML;
    expect(/data-grid-piece="item:0:medicine-bag"[^>]*data-shows="medicine-bag"/.test(html)).toBe(true);
    expect(/data-grid-piece="item:0:potion"[^>]*data-shows="potion"/.test(html)).toBe(true);
    expect(html).toContain('data-shown-by="medicine-bag"');
  });

  it('drops one of the piece the cursor is on with X, as its card says', () => {
    const bag = new Bag({ potion: 2, 'medicine-bag': 1 });
    const scene = packOf(bag);
    pressX(scene, new StandIn({ gridPiece: 'item:0:potion', shows: 'potion' }));
    expect(bag.count('potion')).toBe(1);
    expect(scene.onItemDropped).toHaveBeenCalledWith('potion', 1);
  });

  it('drops nothing while a piece is in the hand, and says so', () => {
    const played = vi.spyOn(audioManager, 'play').mockImplementation(() => false);
    const bag = new Bag({ potion: 2, 'medicine-bag': 1 });
    const scene = packOf(bag, true);
    pressX(scene, new StandIn({ gridPiece: 'item:0:medicine-bag', shows: 'medicine-bag' }));
    expect(bag.count('medicine-bag')).toBe(1);
    expect(bag.count('potion')).toBe(2);
    expect(scene.onItemDropped).not.toHaveBeenCalled();
    expect(played).toHaveBeenCalledWith('denied');
    played.mockRestore();
  });
});

/**
 * The usability test of 12 Dec 2026: on USE POTION ON, Leo pressed Down from
 * PIDGEY's card, the cursor went into the pack's squares, and ENTER there
 * picked up a Great Ball. Three tries, and PIDGEY was left at 7/13. While the
 * pack asks who gets an item, the keys walk the cards and nothing else.
 */
describe('the cursor while the pack asks who gets an item', () => {
  function packWith(bag: Bag, ...party: Pokemon[]): BagInternals & { menuOverlay: { keepCursorIn: ReturnType<typeof vi.fn> } } {
    const scene = Object.create(BagScene.prototype) as BagInternals & { menuOverlay: { keepCursorIn: ReturnType<typeof vi.fn> } };
    Object.assign(scene as unknown as Record<string, unknown>, {
      bag,
      party: new PokemonParty(party),
      onItemUsed: vi.fn(),
      time: { now: 0, delayedCall: vi.fn() },
      menuOverlay: {
        root: { innerHTML: '', querySelector: () => null, querySelectorAll: () => [], addEventListener: () => undefined },
        refocus: vi.fn(),
        focus: vi.fn(),
        keepCursorIn: vi.fn(),
      },
    });
    return scene;
  }
  const lastScope = (scene: { menuOverlay: { keepCursorIn: ReturnType<typeof vi.fn> } }): unknown => scene.menuOverlay.keepCursorIn.mock.lastCall?.[0] as unknown;

  it('keeps the keys on the cards for a Potion, and lets them go again on the way back', () => {
    const charmander = new Pokemon(getSpeciesById('charmander')!, 5);
    const pidgey = new Pokemon(getSpeciesById('pidgey')!, 2);
    pidgey.currentHp = 7;
    const scene = packWith(new Bag({ potion: 2, 'great-ball': 1 }), charmander, pidgey);

    scene.pressItem('potion');
    expect(scene.menuOverlay.root.innerHTML).toContain('data-target="1"');
    expect(lastScope(scene)).toBe('[data-target]');

    (scene as unknown as { stopUsing(): void }).stopUsing();
    expect(scene.usingItemId).toBeUndefined();
    expect(lastScope(scene)).toBeNull();
  });

  it('leaves the teaching screen, which has no pack beside it, to its own cursor', () => {
    const scene = packWith(new Bag({ 'tm23-iron-tail': 1 }), new Pokemon(getSpeciesById('pikachu')!, 5));
    scene.pressItem('tm23-iron-tail');
    expect(lastScope(scene)).toBeNull();
  });
});

/**
 * The pack is opened over a cache or a pile to make room for something in it,
 * and its panel stood over the list of what that was: "The pack opens on top of
 * the list you are making room for" (a player of many hours, 22 Dec 2026).
 */
describe('the pack opened over what it is making room for', () => {
  interface Finding extends BagInternals {
    render(): void;
    takeFind(row: number): void;
    dropOne(itemId: string): void;
    dropAnswer(source: { kind: string; id: string }, target: { kind: string; id: string }): unknown;
    status?: string;
    close: ReturnType<typeof vi.fn>;
  }

  function packOver(bag: Bag, take: (row: number) => 'taken' | 'refused' | 'over', left: () => readonly { row: number; itemId: 'potion' | 'poke-ball'; quantity: number }[]): Finding {
    const partner = new Pokemon(getSpeciesById('squirtle')!, 8);
    const scene = Object.create(BagScene.prototype) as Finding;
    Object.assign(scene as unknown as Record<string, unknown>, {
      bag,
      party: new PokemonParty([partner]),
      partner,
      finds: { title: "MEOWTH'S HOARD", left, take },
      onItemUsed: vi.fn(),
      close: vi.fn(),
      time: { now: 0, delayedCall: vi.fn() },
      menuOverlay: {
        root: { innerHTML: '', querySelector: () => ({}), querySelectorAll: () => [], addEventListener: () => undefined },
        refocus: vi.fn(),
        keepCursorIn: vi.fn(),
      },
    });
    return scene;
  }
  const tile = (html: string): string => /<button class="px-item-tile[^>]*data-take="2"[^>]*>/.exec(html)?.[0] ?? '';

  it('draws what is left beside the squares, dark until it would go in', () => {
    // A pack of two squares, and both of them full.
    const bag = new Bag({ antidote: 2 }, { columns: 2, rows: 1 });
    const scene = packOver(bag, () => 'refused', () => [{ row: 2, itemId: 'poke-ball', quantity: 3 }]);
    scene.render();

    expect(scene.menuOverlay.root.innerHTML).toContain("MEOWTH'S HOARD");
    expect(scene.menuOverlay.root.innerHTML).toContain('×3');
    expect(scene.menuOverlay.root.innerHTML).not.toContain('pack-partner');
    expect(tile(scene.menuOverlay.root.innerHTML)).toContain('no-room');
    expect(scene.dropAnswer({ kind: 'find', id: '2' }, { kind: 'pack', id: 'squares' })).toMatchObject({ ok: false });

    scene.dropOne('antidote');
    expect(tile(scene.menuOverlay.root.innerHTML)).not.toBe('');
    expect(tile(scene.menuOverlay.root.innerHTML)).not.toContain('no-room');
    expect(scene.dropAnswer({ kind: 'find', id: '2' }, { kind: 'pack', id: 'squares' })).toEqual({ ok: true });
  });

  it('takes one there and stays open, and is the partner’s again once nothing is left', () => {
    let left = 1;
    const scene = packOver(
      new Bag(),
      () => {
        left -= 1;
        return 'taken';
      },
      () => (left > 0 ? [{ row: 2, itemId: 'potion', quantity: left }] : []),
    );
    scene.render();
    scene.takeFind(2);

    expect(scene.close).not.toHaveBeenCalled();
    expect(scene.menuOverlay.root.innerHTML).not.toContain("MEOWTH'S HOARD");
    expect(scene.menuOverlay.root.innerHTML).toContain('pack-partner');
  });

  it('says so when it will not go in, and shuts when the world has the last word', () => {
    let answer: 'refused' | 'over' = 'refused';
    const scene = packOver(new Bag(), () => answer, () => [{ row: 2, itemId: 'potion', quantity: 1 }]);
    scene.render();
    scene.takeFind(2);
    expect(scene.menuOverlay.root.innerHTML).toContain('No room for the Potion yet.');
    expect(scene.close).not.toHaveBeenCalled();

    answer = 'over';
    scene.takeFind(2);
    expect(scene.close).toHaveBeenCalledOnce();
  });

  it('names ENTER for what it does there', () => {
    expect(packKeys({ drops: false, turns: false, takes: true })).toBe('ARROWS move · ENTER take · ESC back');
  });
});
