import { describe, expect, it, vi } from 'vitest';

const refused = vi.hoisted(() => [] as unknown[]);
vi.mock('./menuMotion', () => ({ playRefusal: (element: unknown) => refused.push(element) }));

import { EMPTY_ARRANGEMENT, packContents } from '../items';
import { arrangeIntentFor, GridArranging, seatCovering } from './gridArranging';

const press = (key: string, modifiers: Partial<KeyboardEvent> = {}) =>
  ({ key, ctrlKey: false, metaKey: false, altKey: false, ...modifiers }) as KeyboardEvent;

describe('what a key means while a container is being arranged', () => {
  it('carries a held piece a square at a time', () => {
    expect(arrangeIntentFor(press('ArrowLeft'), true)).toEqual({ kind: 'move', dx: -1, dy: 0 });
    expect(arrangeIntentFor(press('ArrowRight'), true)).toEqual({ kind: 'move', dx: 1, dy: 0 });
    expect(arrangeIntentFor(press('ArrowUp'), true)).toEqual({ kind: 'move', dx: 0, dy: -1 });
    expect(arrangeIntentFor(press('ArrowDown'), true)).toEqual({ kind: 'move', dx: 0, dy: 1 });
  });

  it('leaves the arrow keys to the cursor when nothing is held', () => {
    expect(arrangeIntentFor(press('ArrowLeft'), false)).toBeNull();
  });

  it('turns a piece whether it is carried or only pointed at', () => {
    expect(arrangeIntentFor(press('r'), true)).toEqual({ kind: 'turn' });
    expect(arrangeIntentFor(press('R'), false)).toEqual({ kind: 'turn' });
  });

  it('puts a piece down with the key that picked it up, and back with Escape', () => {
    expect(arrangeIntentFor(press('Enter'), true)).toEqual({ kind: 'drop' });
    expect(arrangeIntentFor(press(' '), true)).toEqual({ kind: 'drop' });
    expect(arrangeIntentFor(press('Escape'), true)).toEqual({ kind: 'cancel' });
    // With nothing held those keys belong to the screen: ENTER activates the
    // control under the cursor and ESC goes back a step.
    expect(arrangeIntentFor(press('Enter'), false)).toBeNull();
    expect(arrangeIntentFor(press('Escape'), false)).toBeNull();
  });

  it('never reads a key a modifier makes the browser its own', () => {
    for (const modifier of ['ctrlKey', 'metaKey', 'altKey'] as const) {
      expect(arrangeIntentFor(press('r', { [modifier]: true }), true)).toBeNull();
      expect(arrangeIntentFor(press('ArrowLeft', { [modifier]: true }), true)).toBeNull();
    }
  });

  it('takes the piece the cursor is on out with DEL or Backspace, the twin of a right-click (the captain, 2026-10-29)', () => {
    expect(arrangeIntentFor(press('Delete'), false)).toEqual({ kind: 'remove' });
    expect(arrangeIntentFor(press('Backspace'), false)).toEqual({ kind: 'remove' });
    // A piece in the hand is put down or put back first.
    expect(arrangeIntentFor(press('Delete'), true)).toBeNull();
  });
});

/**
 * THE CHEST's mouse (the captain, 28 Nov 2026): hovering is the look, press,
 * drag and release the only move, and a click nothing. Driven through the
 * controller's own listeners on stand-in elements, as a browser would call them.
 */
describe('a container a mouse only drags', () => {
  const SQUARE = 10;
  type Listener = (event: object) => void;
  const listening = () => {
    const on = new Map<string, Listener[]>();
    return {
      on,
      addEventListener: (type: string, listener: Listener) => on.set(type, [...(on.get(type) ?? []), listener]),
      fire: (type: string, event: object) => (on.get(type) ?? []).forEach((listener) => listener(event)),
    };
  };
  const setUp = (pointerType: string) => {
    let packing = packContents({}, { width: 4, height: 4 }, [
      { cargoId: 'a', name: 'A', width: 1, height: 1 },
      { cargoId: 'b', name: 'B', width: 1, height: 1 },
    ], EMPTY_ARRANGEMENT);
    const commits: unknown[] = [];
    const focused: string[] = [];
    const squares = Array.from({ length: 16 }, (_square, index) => ({
      getBoundingClientRect: () => ({ left: (index % 4) * SQUARE, top: Math.floor(index / 4) * SQUARE, width: SQUARE, height: SQUARE }),
    }));
    const grid = {
      ...listening(),
      dataset: { grid: 'stash', gridCols: '4', gridRows: '4' },
      querySelectorAll: () => squares,
      querySelector: () => null,
      classList: { add: () => undefined, remove: () => undefined, contains: () => false },
    };
    const root = { ...listening(), querySelectorAll: () => [grid] };
    const arranging = new GridArranging({
      packing: () => packing,
      commit: (_name, arrangement) => {
        commits.push(arrangement);
        packing = packContents({}, packing.size, [
          { cargoId: 'a', name: 'A', width: 1, height: 1 },
          { cargoId: 'b', name: 'B', width: 1, height: 1 },
        ], arrangement);
      },
      redraw: () => undefined,
      sound: () => undefined,
      remove: () => true,
      mouseDragOnly: true,
    });
    arranging.attach(root as unknown as ParentNode);
    const at = (x: number, y: number) => ({
      button: 0,
      pointerType,
      clientX: x * SQUARE + 5,
      clientY: y * SQUARE + 5,
      detail: 1,
      target: { closest: () => ({ focus: () => focused.push('piece'), dataset: {} }) },
      preventDefault: () => undefined,
    });
    const placed = (id: string) => packing.cargo.find((piece) => piece.cargoId === id);
    return { arranging, grid, root, at, commits, focused, placed };
  };

  it('does nothing for a mouse click: nothing picked up, the cursor left where it was', () => {
    const { arranging, grid, root, at, commits, focused } = setUp('mouse');
    grid.fire('pointerdown', at(0, 0));
    grid.fire('pointerup', at(0, 0));
    root.fire('pointerup', at(0, 0));
    grid.fire('click', at(0, 0));
    expect(arranging.held).toBeUndefined();
    expect(commits).toEqual([]);
    expect(focused).toEqual([]);
  });

  it('moves a thing by press, drag and release, and leaves nothing carried', () => {
    const { arranging, grid, root, at, placed } = setUp('mouse');
    const from = placed('a')!;
    grid.fire('pointerdown', at(from.x, from.y));
    grid.fire('pointermove', at(2, 3));
    grid.fire('pointerup', at(2, 3));
    root.fire('pointerup', at(2, 3));
    grid.fire('click', at(2, 3));
    expect(arranging.held).toBeUndefined();
    expect(placed('a')).toMatchObject({ x: 2, y: 3 });
  });

  it('puts a thing back where it was when it is let go where nothing fits', () => {
    const { arranging, grid, at, commits, placed } = setUp('mouse');
    const a = placed('a')!;
    const b = placed('b')!;
    grid.fire('pointerdown', at(a.x, a.y));
    grid.fire('pointermove', at(b.x, b.y));
    grid.fire('pointerup', at(b.x, b.y));
    expect(arranging.held).toBeUndefined();
    expect(commits).toEqual([]);
    expect(placed('a')).toMatchObject({ x: a.x, y: a.y });
  });

  it('puts a thing back when the drag is let go off every container', () => {
    const { arranging, grid, root, at, commits } = setUp('mouse');
    grid.fire('pointerdown', at(0, 0));
    grid.fire('pointermove', at(2, 2));
    root.fire('pointerup', at(9, 9));
    expect(arranging.held).toBeUndefined();
    expect(commits).toEqual([]);
  });

  it('turns the piece being dragged a quarter a wheel notch, and leaves the wheel alone with nothing carried', () => {
    const { arranging, grid, root, at, placed } = setUp('mouse');
    let prevented = 0;
    const notch = { deltaY: 100, preventDefault: () => (prevented += 1) };
    root.fire('wheel', notch);
    expect(prevented).toBe(0);
    const from = placed('a')!;
    grid.fire('pointerdown', at(from.x, from.y));
    grid.fire('pointermove', at(2, 3));
    root.fire('wheel', notch);
    expect(arranging.held?.rotated).toBe(true);
    root.fire('wheel', { ...notch, deltaY: -100 });
    expect(arranging.held?.rotated).toBe(false);
    expect(prevented).toBe(2);
  });

  it('takes nothing out on a right-click', () => {
    let removed = 0;
    const { grid, at } = setUp('mouse');
    const arranging = new GridArranging({
      packing: () => null,
      commit: () => undefined,
      redraw: () => undefined,
      sound: () => undefined,
      remove: () => (removed += 1) > 0,
      mouseDragOnly: true,
    });
    arranging.attach({ addEventListener: () => undefined, querySelectorAll: () => [grid] } as unknown as ParentNode);
    grid.fire('contextmenu', at(0, 0));
    expect(removed).toBe(0);
  });

  it('keeps the browser menu off a container a mouse only drags, even one nothing is taken out of', () => {
    const { grid, at } = setUp('mouse');
    const arranging = new GridArranging({
      packing: () => null,
      commit: () => undefined,
      redraw: () => undefined,
      sound: () => undefined,
      mouseDragOnly: true,
    });
    arranging.attach({ addEventListener: () => undefined, querySelectorAll: () => [grid] } as unknown as ParentNode);
    let prevented = false;
    grid.fire('contextmenu', { ...at(0, 0), preventDefault: () => (prevented = true) });
    expect(prevented).toBe(true);
  });

  it('never eats the tap after a touch drag whose drop sent no click (the menu audit B1)', () => {
    const { arranging, grid, at, placed } = setUp('touch');
    const from = placed('a')!;
    grid.fire('pointerdown', at(from.x, from.y));
    grid.fire('pointermove', at(2, 3));
    grid.fire('pointerup', at(2, 3));
    // The drop redrew the grid, so the browser sent no click for that release.
    expect(placed('a')).toMatchObject({ x: 2, y: 3 });
    const b = placed('b')!;
    grid.fire('pointerdown', at(b.x, b.y));
    grid.fire('pointerup', at(b.x, b.y));
    grid.fire('click', at(b.x, b.y));
    expect(arranging.held).toBeDefined();
  });

  it('puts a piece in hand down on the square a finger taps, not back where it was picked up', () => {
    // The phone hunt, 9 Dec 2026: a finger has no hover to bring the ghost
    // under it, so the second tap put the MEDICINE BAG back where it stood.
    const { arranging, grid, at, placed, commits } = setUp('touch');
    const tap = (x: number, y: number) => ['pointerdown', 'pointerup', 'click'].forEach((type) => grid.fire(type, at(x, y)));
    const a = placed('a')!;
    tap(a.x, a.y);
    expect(arranging.held).toBeDefined();
    tap(3, 3);
    expect(arranging.held).toBeUndefined();
    expect(placed('a')).toMatchObject({ x: 3, y: 3 });
    expect(commits).toHaveLength(1);
  });

  it('puts it on the square under the finger, though the browser gives the tap to the piece beside it', () => {
    // Only the pieces are buttons, so the browser moves a tap that lands near
    // one on to it: the press is where the finger is, and the click is not.
    const { arranging, grid, at, focused, placed } = setUp('touch');
    const a = placed('a')!;
    const b = placed('b')!;
    ['pointerdown', 'pointerup', 'click'].forEach((type) => grid.fire(type, at(a.x, a.y)));
    const beside = { x: b.x + 1, y: b.y };
    grid.fire('pointerdown', at(beside.x, beside.y));
    grid.fire('pointerup', at(beside.x, beside.y));
    grid.fire('click', at(b.x, b.y));
    expect(arranging.held).toBeUndefined();
    expect(placed('a')).toMatchObject(beside);
    expect(placed('b')).toMatchObject({ x: b.x, y: b.y });
    // The cursor went to the piece picked up, and never to its neighbour.
    expect(focused).toEqual(['piece']);
  });

  it('keeps a piece in hand, over the square tapped, where something already stands', () => {
    const { arranging, grid, at, placed } = setUp('touch');
    const tap = (x: number, y: number) => ['pointerdown', 'pointerup', 'click'].forEach((type) => grid.fire(type, at(x, y)));
    const a = placed('a')!;
    const b = placed('b')!;
    tap(a.x, a.y);
    tap(b.x, b.y);
    expect(arranging.held).toMatchObject({ x: b.x, y: b.y });
    expect(placed('a')).toMatchObject({ x: a.x, y: a.y });
  });

  it('keeps a touch tap as it was: the tap picks the thing up and moves the cursor to it', () => {
    const { arranging, grid, at, focused } = setUp('touch');
    grid.fire('pointerdown', at(0, 0));
    grid.fire('pointerup', at(0, 0));
    grid.fire('click', at(0, 0));
    expect(focused).toEqual(['piece']);
    expect(arranging.held).toBeDefined();
  });
});

/**
 * A finger is held by the square it pressed (the browser's implicit pointer
 * capture for touch), so every move of its drag comes to the container it
 * started in, wherever it is. A drag from the chest to the pack on a phone came
 * to the chest all the way, and the thing was put down at the chest's edge
 * (the phone hunt, 7 Dec 2026). Driven as the browser drives it: the events
 * come to the chest, and the page says what is under the finger.
 */
describe('a finger carried from one container to another', () => {
  const SQUARE = 10;
  type Listener = (event: object) => void;
  const container = (name: string, left: number) => {
    const on = new Map<string, Listener[]>();
    const squares = Array.from({ length: 16 }, (_square, index) => ({
      getBoundingClientRect: () => ({ left: left + (index % 4) * SQUARE, top: Math.floor(index / 4) * SQUARE, width: SQUARE, height: SQUARE }),
    }));
    return {
      dataset: { grid: name, gridCols: '4', gridRows: '4' },
      addEventListener: (type: string, listener: Listener) => on.set(type, [...(on.get(type) ?? []), listener]),
      fire: (type: string, event: object) => (on.get(type) ?? []).forEach((listener) => listener(event)),
      querySelectorAll: () => squares,
      querySelector: () => null,
      classList: { add: () => undefined, remove: () => undefined, contains: () => false },
    };
  };

  it('lets go over the pack into the pack, though every move came to the chest', () => {
    const stash = container('stash', 0);
    const pack = container('pack', 100);
    const packing = packContents({}, { width: 4, height: 4 }, [{ cargoId: 'a', name: 'A', width: 1, height: 1 }], EMPTY_ARRANGEMENT);
    const moved: unknown[] = [];
    const arranging = new GridArranging({
      packing: (name) => (name === 'stash' ? packing : packContents({}, { width: 4, height: 4 }, [], EMPTY_ARRANGEMENT)),
      commit: () => undefined,
      redraw: () => undefined,
      sound: () => undefined,
      transfer: (from, to, ref, x, y) => moved.push({ from, to, ref, x, y }) > 0,
      mouseDragOnly: true,
    });
    arranging.attach({ addEventListener: () => undefined, querySelectorAll: () => [stash, pack] } as unknown as ParentNode);
    const finger = (clientX: number, clientY: number) => ({
      button: 0,
      pointerType: 'touch',
      clientX,
      clientY,
      detail: 1,
      target: {
        closest: () => ({ focus: () => undefined, dataset: {} }),
        ownerDocument: { elementFromPoint: (x: number) => ({ closest: () => (x >= 100 ? pack : x < 40 ? stash : null) }) },
      },
      preventDefault: () => undefined,
    });
    const a = packing.cargo.find((piece) => piece.cargoId === 'a')!;
    stash.fire('pointerdown', finger(a.x * SQUARE + 5, a.y * SQUARE + 5));
    // The first move past the slop is already over the pack: the piece taken is still the chest's.
    stash.fire('pointermove', finger(125, 15));
    stash.fire('pointermove', finger(135, 25));
    stash.fire('pointerup', finger(135, 25));
    expect(moved).toEqual([{ from: 'stash', to: 'pack', ref: { kind: 'cargo', cargoId: 'a' }, x: 3, y: 2 }]);
    expect(arranging.held).toBeUndefined();
  });

  it('still moves a piece about the container it started in', () => {
    const stash = container('stash', 0);
    const pack = container('pack', 100);
    let packing = packContents({}, { width: 4, height: 4 }, [{ cargoId: 'a', name: 'A', width: 1, height: 1 }], EMPTY_ARRANGEMENT);
    const moved: unknown[] = [];
    const arranging = new GridArranging({
      packing: (name) => (name === 'stash' ? packing : null),
      commit: (_name, arrangement) => {
        packing = packContents({}, packing.size, [{ cargoId: 'a', name: 'A', width: 1, height: 1 }], arrangement);
      },
      redraw: () => undefined,
      sound: () => undefined,
      transfer: (from, to) => moved.push({ from, to }) > 0,
      mouseDragOnly: true,
    });
    arranging.attach({ addEventListener: () => undefined, querySelectorAll: () => [stash, pack] } as unknown as ParentNode);
    const finger = (clientX: number, clientY: number) => ({
      button: 0,
      pointerType: 'touch',
      clientX,
      clientY,
      detail: 1,
      target: {
        closest: () => ({ focus: () => undefined, dataset: {} }),
        ownerDocument: { elementFromPoint: (x: number) => ({ closest: () => (x < 40 ? stash : null) }) },
      },
      preventDefault: () => undefined,
    });
    stash.fire('pointerdown', finger(5, 5));
    stash.fire('pointermove', finger(25, 25));
    stash.fire('pointerup', finger(25, 25));
    expect(moved).toEqual([]);
    expect(packing.cargo.find((piece) => piece.cargoId === 'a')).toMatchObject({ x: 2, y: 2 });
  });
});

/**
 * R on a piece the cursor rests on. A piece as wide as it is tall is the same
 * either way round, and was told "No room to turn it there. Pick it up and
 * move it first." - words about a problem it did not have (the phone hunt,
 * 9 Dec 2026, once the raid pack's TURN was on the pad). It shakes where it
 * stands, as a refusal does, and says nothing.
 */
describe('R on a piece the cursor is on', () => {
  class StandIn {
    public readonly dataset: Record<string, string>;
    public constructor(dataset: Record<string, string>) {
      this.dataset = dataset;
    }
    public closest(): StandIn {
      return this;
    }
  }

  it('turns one that is longer one way, and only refuses one as wide as it is tall', () => {
    vi.stubGlobal('HTMLElement', StandIn);
    try {
      const pieces = [
        { cargoId: 'long', name: 'L', width: 1, height: 2 },
        { cargoId: 'square', name: 'S', width: 1, height: 1 },
      ];
      let packing = packContents({}, { width: 4, height: 4 }, pieces, EMPTY_ARRANGEMENT);
      refused.length = 0;
      const sounds: string[] = [];
      const arranging = new GridArranging({
        packing: () => packing,
        commit: (_name, arrangement) => {
          packing = packContents({}, packing.size, pieces, arrangement);
        },
        redraw: () => undefined,
        sound: (kind) => sounds.push(kind),
      });
      const on = (cargoId: string) => new StandIn({ gridPiece: `cargo:${cargoId}`, gridOwner: 'pack' }) as unknown as Element;

      const square = on('square');
      expect(arranging.handleKey(press('r'), square)).toBe(true);
      expect(sounds).toEqual(['refused']);
      expect(refused).toEqual([square]);

      const long = packing.cargo.find((piece) => piece.cargoId === 'long')!;
      expect([long.width, long.height]).toEqual([1, 2]);
      expect(arranging.handleKey(press('r'), on('long'))).toBe(true);
      const turned = packing.cargo.find((piece) => piece.cargoId === 'long')!;
      expect([turned.width, turned.height]).toEqual([2, 1]);
      expect(sounds).toEqual(['refused', 'place']);
      expect(refused).toHaveLength(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

/**
 * A piece put down where something already stands stays in hand, its red
 * ghost shaken where it is, with the denied sound: two lines of words were
 * written for this and for a turn with no room, and a redraw straight after
 * wiped each before it was drawn (the phone hunt, 9 Dec 2026).
 */
describe('a piece put down where it will not go', () => {
  it('shakes the ghost, keeps the piece in hand and draws nothing again', () => {
    refused.length = 0;
    const pieces = [
      { cargoId: 'a', name: 'A', width: 1, height: 1 },
      { cargoId: 'b', name: 'B', width: 1, height: 1 },
    ];
    const packing = packContents({}, { width: 4, height: 4 }, pieces, EMPTY_ARRANGEMENT);
    const ghost = { style: {}, classList: { toggle: () => undefined } };
    const grid = {
      dataset: { grid: 'pack', gridCols: '4', gridRows: '4' },
      addEventListener: () => undefined,
      querySelectorAll: () => [],
      querySelector: (selector: string) => (selector.includes('px-grid-ghost') ? ghost : null),
    };
    const sounds: string[] = [];
    let redraws = 0;
    let commits = 0;
    const arranging = new GridArranging({
      packing: () => packing,
      commit: () => (commits += 1),
      redraw: () => (redraws += 1),
      sound: (kind) => sounds.push(kind),
    });
    arranging.attach({ addEventListener: () => undefined, querySelectorAll: () => [grid] } as unknown as ParentNode);
    const a = packing.cargo.find((piece) => piece.cargoId === 'a')!;
    const b = packing.cargo.find((piece) => piece.cargoId === 'b')!;
    // Picked up by the cursor's ENTER, carried onto B by the arrows.
    const click = { detail: 0, target: { closest: () => ({ dataset: { gridPiece: 'cargo:a' } }) } };
    (arranging as unknown as { onClick(grid: unknown, event: unknown): void }).onClick(grid, click);
    expect(arranging.held).toMatchObject({ x: a.x, y: a.y });
    arranging.handleKey(press(b.x > a.x ? 'ArrowRight' : 'ArrowDown'), null);
    expect(arranging.held).toMatchObject({ x: b.x, y: b.y });
    redraws = 0;

    arranging.handleKey(press('Enter'), null);

    expect(arranging.held).toMatchObject({ x: b.x, y: b.y });
    expect(sounds.at(-1)).toBe('refused');
    expect(refused).toEqual([ghost]);
    expect(redraws).toBe(0);
    expect(commits).toBe(0);
  });
});

/**
 * One drag across YOUR THINGS (the captain, 12 Dec 2026): over the other
 * container the carried piece is a ghost on the squares it would land on there
 * - the container's own answer, gold or red - never the whole container lit;
 * let go on a red one it is refused as a square in its own container is.
 */
describe('a piece carried over another container', () => {
  const SQUARE = 10;
  type Listener = (event: object) => void;
  interface Stand {
    className: string;
    style: Record<string, string>;
    innerHTML: string;
    removed: boolean;
  }
  const made: Stand[] = [];
  const doc = {
    createElement: () => {
      const element: Stand & {
        setAttribute(): void;
        remove(): void;
        isConnected: boolean;
        classList: { add(): void; remove(): void; toggle(name: string, on: boolean): void };
      } = {
        className: '',
        style: {},
        innerHTML: '',
        removed: false,
        isConnected: true,
        setAttribute: () => undefined,
        remove: () => {
          element.removed = true;
          element.isConnected = false;
        },
        classList: {
          add: () => undefined,
          remove: () => undefined,
          toggle: (name: string, on: boolean) => {
            const names = element.className.split(' ').filter((each) => each && each !== name);
            element.className = (on ? [...names, name] : names).join(' ');
          },
        },
      };
      made.push(element);
      return element;
    },
  };
  const container = (name: string, left: number) => {
    const on = new Map<string, Listener[]>();
    const lit = new Set<string>();
    const squares = Array.from({ length: 16 }, (_square, index) => ({
      getBoundingClientRect: () => ({ left: left + (index % 4) * SQUARE, top: Math.floor(index / 4) * SQUARE, width: SQUARE, height: SQUARE }),
    }));
    // What is drawn into the container's blocks: its own ghost, once a drag takes the piece.
    const drawn: Stand[] = [];
    const layer = { append: (element: Stand) => drawn.push(element) };
    return {
      lit,
      isConnected: true,
      ownerDocument: doc,
      dataset: { grid: name, gridCols: '4', gridRows: '4' },
      addEventListener: (type: string, listener: Listener) => on.set(type, [...(on.get(type) ?? []), listener]),
      fire: (type: string, event: object) => (on.get(type) ?? []).forEach((listener) => listener(event)),
      querySelectorAll: () => squares,
      querySelector: (selector: string) =>
        selector.includes('blocks')
          ? layer
          : selector.includes('ghost')
            ? (drawn.find((element) => !element.removed && !element.className.includes('is-foreign')) ?? null)
            : null,
      classList: { add: (c: string) => lit.add(c), remove: (c: string) => lit.delete(c), contains: (c: string) => c === 'px-grid' },
    };
  };
  const mouseAt = (stash: object, pack: object) => (clientX: number, clientY: number) => ({
    button: 0,
    pointerType: 'mouse',
    clientX,
    clientY,
    detail: 1,
    target: {
      closest: () => null,
      ownerDocument: { elementFromPoint: (x: number) => ({ closest: () => (x >= 100 ? pack : x < 40 ? stash : null) }) },
    },
    preventDefault: () => undefined,
  });
  const setUp = (valid: (x: number, y: number) => boolean) => {
    made.length = 0;
    const stash = container('stash', 0);
    const pack = container('pack', 100);
    const packing = packContents({}, { width: 4, height: 4 }, [{ cargoId: 'a', name: 'A', width: 1, height: 1 }], EMPTY_ARRANGEMENT);
    const moved: unknown[] = [];
    const sounds: string[] = [];
    const redraws: number[] = [];
    const arranging = new GridArranging({
      packing: (name) => (name === 'stash' ? packing : packContents({}, { width: 4, height: 4 }, [], EMPTY_ARRANGEMENT)),
      commit: () => undefined,
      redraw: () => redraws.push(1),
      sound: (kind) => sounds.push(kind),
      transfer: (from, to, ref, x, y) => moved.push({ from, to, ref, x, y }) > 0,
      dropAt: (_from, _to, _ref, x, y, rotated) => ({
        x,
        y,
        width: 1,
        height: 1,
        valid: valid(x, y),
        body: '<i>a</i>',
        ...(rotated ? { className: 'is-turned' } : {}),
      }),
      mouseDragOnly: true,
    });
    arranging.attach({ addEventListener: () => undefined, querySelectorAll: () => [stash, pack] } as unknown as ParentNode);
    return { stash, pack, moved, sounds, redraws, arranging, mouse: mouseAt(stash, pack) };
  };

  it('stands a ghost on the square under the pointer there, and never lights the whole container', () => {
    const { stash, pack, moved, mouse } = setUp(() => true);
    stash.fire('pointerdown', mouse(5, 5));
    stash.fire('pointermove', mouse(125, 15));
    pack.fire('pointermove', mouse(125, 15));
    const ghost = made.at(-1)!;
    expect(ghost.className).toContain('is-foreign');
    expect(ghost.className).not.toContain('is-bad');
    expect(ghost.style.gridColumn).toBe('3/span 1');
    expect(ghost.style.gridRow).toBe('2/span 1');
    expect(ghost.innerHTML).toBe('<i>a</i>');
    expect(pack.lit.has('is-drop-target')).toBe(false);
    pack.fire('pointerup', mouse(125, 15));
    expect(moved).toEqual([{ from: 'stash', to: 'pack', ref: { kind: 'cargo', cargoId: 'a' }, x: 2, y: 1 }]);
    expect(ghost.removed).toBe(true);
  });

  it('moves the ghost square by square, and takes the old one down', () => {
    const { stash, pack, mouse } = setUp(() => true);
    stash.fire('pointerdown', mouse(5, 5));
    pack.fire('pointermove', mouse(105, 5));
    const first = made.at(-1)!;
    pack.fire('pointermove', mouse(107, 7));
    expect(made.at(-1)).toBe(first);
    pack.fire('pointermove', mouse(135, 35));
    expect(first.removed).toBe(true);
    expect(made.at(-1)!.style.gridColumn).toBe('4/span 1');
  });

  it('turns the piece where it is held over the other container: its ghost there lies down, and nothing is drawn again', () => {
    const { stash, pack, redraws, arranging, mouse } = setUp(() => true);
    stash.fire('pointerdown', mouse(5, 5));
    pack.fire('pointermove', mouse(125, 15));
    const upright = made.at(-1)!;
    expect(upright.className).not.toContain('is-turned');
    arranging.handleKey(press('r'), null);
    expect(arranging.held?.rotated).toBe(true);
    // Rebuilt, the screen took the ghost over the pack down and stood the piece back over the chest.
    expect(redraws).toEqual([]);
    expect(upright.removed).toBe(true);
    const turned = made.at(-1)!;
    expect(turned.className).toContain('is-foreign');
    expect(turned.className).toContain('is-turned');
    expect(turned.removed).toBe(false);
    // Still on the square under the pointer.
    expect(turned.style.gridColumn).toBe('3/span 1');
    expect(turned.style.gridRow).toBe('2/span 1');
    expect(made.filter((element) => element.className.includes('is-foreign') && !element.removed)).toHaveLength(1);
    // The ghost at home, hidden while it is away, is turned with it for when it comes back.
    expect(made[0].className).toContain('is-turned');
  });

  it('refuses a square that will not take it: red, the denied sound, nothing moved, and back where it was', () => {
    const { stash, pack, moved, sounds, arranging, mouse } = setUp((x) => x !== 3);
    stash.fire('pointerdown', mouse(5, 5));
    pack.fire('pointermove', mouse(135, 5));
    expect(made.at(-1)!.className).toContain('is-bad');
    pack.fire('pointerup', mouse(135, 5));
    expect(moved).toEqual([]);
    expect(sounds).toContain('refused');
    expect(arranging.held).toBeUndefined();
  });
});

describe('a press on a container', () => {
  it('is pressing from the press until it is let go or taken back', () => {
    type Listener = (event: object) => void;
    const on = new Map<string, Listener[]>();
    const squares = Array.from({ length: 4 }, (_square, index) => ({
      getBoundingClientRect: () => ({ left: (index % 2) * 10, top: Math.floor(index / 2) * 10, width: 10, height: 10 }),
    }));
    const grid = {
      dataset: { grid: 'stash', gridCols: '2', gridRows: '2' },
      addEventListener: (type: string, listener: Listener) => on.set(type, [...(on.get(type) ?? []), listener]),
      querySelectorAll: () => squares,
      querySelector: () => null,
      classList: { add: () => undefined, remove: () => undefined, contains: () => false },
    };
    const fire = (type: string, event: object) => (on.get(type) ?? []).forEach((listener) => listener(event));
    const arranging = new GridArranging({
      packing: () => packContents({}, { width: 2, height: 2 }, [{ cargoId: 'a', name: 'A', width: 1, height: 1 }], EMPTY_ARRANGEMENT),
      commit: () => undefined,
      redraw: () => undefined,
      sound: () => undefined,
      mouseDragOnly: true,
    });
    arranging.attach({ addEventListener: () => undefined, querySelectorAll: () => [grid] } as unknown as ParentNode);
    const press = { button: 0, pointerType: 'touch', clientX: 5, clientY: 5, target: { closest: () => null }, preventDefault: () => undefined };
    expect(arranging.pressing).toBe(false);
    fire('pointerdown', press);
    expect(arranging.pressing).toBe(true);
    fire('pointerup', press);
    expect(arranging.pressing).toBe(false);
    fire('pointerdown', press);
    fire('pointercancel', press);
    expect(arranging.pressing).toBe(false);
  });
});

/** One tap on a square puts the thing looked at there, on the bag's screens at home and on a raid. */
describe('a piece stood over the square that was tapped', () => {
  const pieces = [
    { cargoId: 'long', name: 'L', width: 1, height: 2 },
    { cargoId: 'wall', name: 'W', width: 4, height: 1 },
  ];
  const packing = packContents({}, { width: 4, height: 4 }, pieces, { items: [], cargo: [{ cargoId: 'long', x: 0, y: 0, rotated: false }, { cargoId: 'wall', x: 0, y: 3, rotated: false }] });
  const seat = (x: number, y: number) => seatCovering(packing, { kind: 'cargo', cargoId: 'long' }, { x, y })?.cargo.find(({ cargoId }) => cargoId === 'long');

  it('covers it with its own first square, or with another where that one has no room', () => {
    expect(seat(2, 1)).toMatchObject({ x: 2, y: 1 });
    // One square up from the wall there is no room under it for the second half.
    expect(seat(2, 2)).toMatchObject({ x: 2, y: 1 });
  });

  it('goes nowhere over a square that is taken', () => {
    expect(seat(1, 3)).toBeUndefined();
  });
});

/** On a raid a thing dragged out of the bag can be let go over somebody, or over the ground. */
describe('a piece held over what is no container', () => {
  it('asks the screen what is there, and lands there where the screen takes it', () => {
    const packing = packContents({}, { width: 4, height: 4 }, [{ cargoId: 'a', name: 'A', width: 1, height: 1 }], EMPTY_ARRANGEMENT);
    const [over, dropped]: unknown[][] = [[], []];
    let takes = true;
    const sounds: string[] = [];
    const arranging = new GridArranging({
      packing: () => packing,
      commit: () => undefined,
      redraw: () => undefined,
      sound: (kind) => sounds.push(kind),
      mouseDragOnly: true,
      overElsewhere: (_ref, element) => over.push(element),
      letGoElsewhere: (_ref, element) => {
        dropped.push(element);
        return takes;
      },
    });
    const somebody = { closest: () => null };
    const inside = arranging as unknown as { heldPiece?: unknown; dragging: boolean; mousePress: boolean; elsewhereUnder(event: unknown): unknown; onReleasedElsewhere(event: unknown): void };
    inside.elsewhereUnder = () => somebody;
    const drag = (): void => {
      Object.assign(inside, { heldPiece: { owner: 'pack', ref: { kind: 'cargo', cargoId: 'a' }, x: 0, y: 0, rotated: false }, dragging: true, mousePress: true });
      inside.onReleasedElsewhere({ pointerType: 'mouse', clientX: 0, clientY: 0 });
    };
    drag();
    expect(dropped).toEqual([somebody]);
    expect(arranging.held).toBeUndefined();
    expect(sounds).toEqual([]);
    takes = false;
    drag();
    // Nobody wanted it: it is back where it was.
    expect(arranging.held).toBeUndefined();
    expect(sounds).toEqual(['refused']);
  });
});
