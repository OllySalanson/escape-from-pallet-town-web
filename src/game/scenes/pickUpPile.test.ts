import { describe, expect, it, vi } from 'vitest';

interface StubKey {
  justDown: boolean;
  isDown: boolean;
}

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: (key: StubKey) => key?.justDown === true } },
  },
}));

vi.mock('../audio/AudioManager', () => ({
  audioManager: new Proxy({}, { get: () => vi.fn() }),
}));

import { KeyPresses } from '../input/KeyPresses';
import { PressLatch } from '../input/pressLatch';
import { resetTouchPlay, setTouchPlay } from '../input/touchPlay';
import type { GridPosition } from '../movement/gridMovement';
import { RunPhase } from '../run/RunManager';
import { SEARCH_TAP_WORDS } from '../world/cacheSearch';
import { PILE_TITLE } from '../world/groundPile';
import type { WorldLoot } from '../world/loot';
import { SpentPresses } from '../world/spentPresses';
import type { BagFinds } from './BagScene';
import { WorldScene } from './WorldScene';

const AT = { x: 40, y: 30 };
const GREAT_BALL = { id: 'laid-great-ball', itemId: 'great-ball', quantity: 1, position: AT } as WorldLoot;
const POKE_BALL = { id: 'dropped/0-poke-ball', itemId: 'poke-ball', quantity: 1, position: AT } as WorldLoot;

interface Driven {
  search: { readonly kind: 'cache' | 'pile'; said: string | null } | null;
  searchShutAt: GridPosition | null;
  putDownAt: GridPosition | undefined;
  searchReopensUnderfoot(): boolean;
  openSearchUnderfoot(asked?: boolean): boolean;
  handleSearchInput(): boolean;
  searchForTest(search: NonNullable<Driven['search']>): { readonly title: string; readonly rows: readonly string[]; readonly footer: readonly string[] };
  listenForSearchDrag(): void;
  findsUnderThePack(): BagFinds;
}

/**
 * The captain's pile, 1 Dec 2026: a Great Ball the full pack refused, and the
 * Poke Ball put down from the pack to make room for it, on the tile the player
 * stands on. `room` is how many more things the pack takes.
 */
function standingOnThePile(room: number, pieces: readonly WorldLoot[] = [GREAT_BALL, POKE_BALL]) {
  const collected = new Set<string>();
  const taken: string[] = [];
  const key = (): StubKey => ({ justDown: false, isDown: false });
  const controls = {
    up: key(), down: key(), left: key(), right: key(),
    w: key(), a: key(), s: key(), d: key(),
    interact: [key()],
    back: key(),
    phrases: [key(), key(), key(), key(), key(), key()],
  };
  let left = room;
  const flashEnds = vi.fn();
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    controls,
    keyPresses: new KeyPresses(() => 0),
    spentPresses: new SpentPresses(),
    directionPresses: new PressLatch(),
    game: { loop: { frame: 0 } },
    talkOpenMs: 0,
    currentMap: { id: 'greystone-vale', pois: [] },
    currentTile: { ...AT },
    collectedLootIds: collected,
    activatedPoiIds: new Set<string>(),
    completedContracts: [],
    search: null,
    searchShutAt: null,
    runSession: { manager: { phase: RunPhase.InRun }, plan: {} },
    lootForCurrentMap: () => pieces,
    poisHere: () => [],
    collectLootHere: (loot: WorldLoot) => {
      if (left === 0) {
        return [`No room for ${loot.itemId}.`];
      }
      left -= 1;
      collected.add(loot.id);
      taken.push(loot.itemId);
      return [`You found ${loot.itemId}!`];
    },
    renderSearch: vi.fn(),
    interrupt: vi.fn(),
    cameras: { main: { flash: vi.fn(), flashEffect: { alpha: 1, reset: flashEnds } } },
    dialogBox: { visible: false },
    scene: { isActive: () => true },
  });
  const driven = scene as unknown as Driven;
  const press = (stub: StubKey) => {
    stub.justDown = true;
    driven.handleSearchInput();
    stub.justDown = false;
  };
  return { flashEnds, scene: driven, controls, press, taken };
}

describe('two or more things on one tile', () => {
  it('opens the search panel on the pile, each piece a row with its own picture and key, rather than picking it up', () => {
    const { scene, taken } = standingOnThePile(1);

    expect(scene.openSearchUnderfoot()).toBe(true);

    expect(scene.search?.kind).toBe('pile');
    const view = scene.searchForTest(scene.search!);
    expect(view.title).toBe(PILE_TITLE);
    expect(view.rows).toEqual(['[1] GREAT BALL', '[2] POKÉ BALL']);
    expect(taken).toEqual([]);
  });

  it('takes the piece its number names, and says in the panel why the next will not go in', () => {
    const { scene, controls, press, taken } = standingOnThePile(1);
    scene.openSearchUnderfoot();

    press(controls.phrases[0]);
    expect(taken).toEqual(['great-ball']);
    expect(scene.searchForTest(scene.search!).rows).toEqual(['GREAT BALL - TAKEN', '[2] POKÉ BALL']);

    press(controls.interact[0]);
    expect(taken).toEqual(['great-ball']);
    expect(scene.search?.said).toContain('NO ROOM FOR POKÉ BALL');
  });

  it('closes once everything in it has been taken', () => {
    const { scene, controls, press, taken } = standingOnThePile(2);
    scene.openSearchUnderfoot();
    press(controls.interact[0]);
    expect(taken).toEqual(['great-ball', 'poke-ball']);
    expect(scene.search).toBeNull();
  });

  it('does not open itself on what the player has just put down there, until it is asked for or come back to', () => {
    const POTION = { id: 'dropped/1-potion', itemId: 'potion', quantity: 1, position: AT } as WorldLoot;
    const { scene } = standingOnThePile(1, [POKE_BALL, POTION]);
    scene.putDownAt = { ...AT };
    expect(scene.searchReopensUnderfoot()).toBe(false);
    expect(scene.openSearchUnderfoot()).toBe(false);
    expect(scene.search).toBeNull();
    // SPACE asks for it.
    expect(scene.openSearchUnderfoot(true)).toBe(true);

    // Put down somewhere else since: this is a pile come back to.
    const back = standingOnThePile(1, [POKE_BALL, POTION]);
    back.scene.putDownAt = { x: AT.x + 1, y: AT.y };
    expect(back.scene.openSearchUnderfoot()).toBe(true);
  });

  it('still opens on a find the player has not taken, whatever they put down beside it', () => {
    const { scene } = standingOnThePile(1);
    scene.putDownAt = { ...AT };
    expect(scene.openSearchUnderfoot()).toBe(true);
  });

  it('leaves one piece on its own to the step, as it always was', () => {
    const { scene } = standingOnThePile(1, [GREAT_BALL]);
    expect(scene.openSearchUnderfoot()).toBe(false);
    expect(scene.search).toBeNull();
  });

  it('does not open under a player walking on through, nor again where a step away was refused until they ask', () => {
    const { scene, controls } = standingOnThePile(1);
    controls.left.isDown = true;
    expect(scene.openSearchUnderfoot()).toBe(false);
    controls.left.isDown = false;

    scene.searchShutAt = { ...AT };
    expect(scene.openSearchUnderfoot()).toBe(false);
    expect(scene.openSearchUnderfoot(true)).toBe(true);
  });
});

/**
 * The pack put down on a tile has in front of it whatever lies there, whether
 * or not a search was opened first (Olly, 22 Dec 2026): what was put down out
 * of it is seen to lie there, and one press has it back.
 */
describe('what lies in front of the pack', () => {
  const lying = (finds: BagFinds): readonly string[] => finds.left().map(({ itemId, quantity }) => `${itemId} ${quantity}`);
  const potion = (id: number): WorldLoot => ({ id: `dropped/${id}-potion`, itemId: 'potion', quantity: 1, position: AT });

  it('is everything on the tile, a row to a kind, taken a kind at a time', () => {
    const { scene, taken, flashEnds } = standingOnThePile(3, [potion(1), POKE_BALL, potion(2)]);
    const finds = scene.findsUnderThePack();
    expect(finds.title).toBe(PILE_TITLE);
    expect(lying(finds)).toEqual(['potion 2', 'poke-ball 1']);
    const [potions, balls] = finds.left();
    expect(finds.take(potions.row)).toBe('taken');
    expect(taken).toEqual(['potion', 'potion']);
    // The raid is stopped behind the bag, so the gold of a pick-up would lie over it until it goes on.
    expect(flashEnds).toHaveBeenCalledOnce();
    // The last thing had back is no reason to shut the bag.
    expect(finds.take(balls.row)).toBe('taken');
    expect(lying(finds)).toEqual([]);
  });

  it('is refused where there is no room, and a kind keeps its row', () => {
    const { scene } = standingOnThePile(0, [potion(1), POKE_BALL]);
    const finds = scene.findsUnderThePack();
    const [, ball] = finds.left();
    expect(finds.take(ball.row)).toBe('refused');
    expect(finds.left()[1]).toEqual(ball);
  });

  it('is listed once where a search of the pile is open already', () => {
    const { scene } = standingOnThePile(2);
    scene.openSearchUnderfoot();
    expect(lying(scene.findsUnderThePack())).toEqual(['great-ball 1', 'poke-ball 1']);
  });
});

describe('a search played by touch', () => {
  /** The canvas the panel is drawn on, 3 CSS pixels to a game pixel, and the row a tap lands on. */
  function tapping(scene: Driven, row: { index: number; itemId: string } | undefined) {
    const listeners = new Map<string, (event: unknown) => void>();
    Object.assign(scene as object, {
      game: { loop: { frame: 0 }, canvas: { addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, listener), removeEventListener: vi.fn(), getBoundingClientRect: () => ({ left: 0, top: 0, width: 720, height: 480 }) } },
      scale: { width: 240, height: 160 },
      events: { once: vi.fn(), off: vi.fn() },
      searchPanel: { rowAt: () => row },
    });
    scene.listenForSearchDrag();
    return (pointerType: 'touch' | 'mouse') =>
      listeners.get('pointerdown')!({ button: 0, pointerType, clientX: 600, clientY: 400, preventDefault: vi.fn() });
  }

  it('takes the row a finger taps, which a number key cannot be pressed for on a phone', () => {
    const { scene, taken } = standingOnThePile(1);
    scene.openSearchUnderfoot();
    const tap = tapping(scene, { index: 0, itemId: 'great-ball' });

    tap('touch');

    expect(taken).toEqual(['great-ball']);
  });

  it('leaves a mouse click to the drag on to the PACK tile, as the captain asked of the mouse', () => {
    // A press on a row with the mouse starts following the pointer, on the page.
    vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
    try {
      const { scene, taken } = standingOnThePile(1);
      scene.openSearchUnderfoot();
      tapping(scene, { index: 0, itemId: 'great-ball' })('mouse');
      expect(taken).toEqual([]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('says to tap a row, not to press its number', () => {
    resetTouchPlay();
    const { scene } = standingOnThePile(1);
    scene.openSearchUnderfoot();
    expect(scene.searchForTest(scene.search!).footer).toContain('[1-2] take · [SPACE] take all');
    setTouchPlay(true);
    try {
      expect(scene.searchForTest(scene.search!).footer).toContain(`${SEARCH_TAP_WORDS} · [SPACE] take all`);
    } finally {
      resetTouchPlay();
    }
  });
});
