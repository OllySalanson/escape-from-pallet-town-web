import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The bug this suite exists for was only ever visible in a browser, because it
 * was not in any one layer: `WorldScene` captures O, P, B, K, SPACE and ENTER on
 * Phaser's *game-level* KeyboardManager, that manager `preventDefault()`s every
 * captured key for the life of the game, and the overlay's own window listener
 * ran after it and dropped the event as already handled. The player was told
 * "[O] FIELD GUIDE" on the first frame of the first raid, pressed O, and then
 * could only get out with the mouse.
 *
 * So these tests reproduce the layering rather than a rendered pane: a window
 * that dispatches capture-phase listeners before bubble-phase ones, a stand-in
 * for Phaser's KeyboardManager registered first and in the bubble phase exactly
 * as Phaser registers it, and the real `MenuOverlay` on top of both.
 */

vi.mock('phaser', () => ({
  default: {
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } },
  },
}));

type Listener = (event: KeyboardEvent) => void;

interface FakeKeyInit {
  readonly key: string;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
  readonly target?: unknown;
  readonly repeat?: boolean;
}

class FakeKeyEvent {
  public readonly key: string;
  public readonly ctrlKey: boolean;
  public readonly metaKey: boolean;
  public readonly altKey: boolean;
  public readonly target: unknown;
  public readonly repeat: boolean;
  public defaultPrevented = false;
  public propagationStopped = false;

  public constructor(init: FakeKeyInit) {
    this.key = init.key;
    this.ctrlKey = init.ctrlKey ?? false;
    this.metaKey = init.metaKey ?? false;
    this.altKey = init.altKey ?? false;
    this.target = init.target ?? { tagName: 'BODY' };
    this.repeat = init.repeat ?? false;
  }

  public preventDefault(): void {
    this.defaultPrevented = true;
  }

  public stopPropagation(): void {
    this.propagationStopped = true;
  }
}

/**
 * A window is two stops on an event's path - once on the way down, once on the
 * way back up - so stopping propagation from a capture-phase listener is what
 * keeps a bubble-phase listener on the same window from ever running. That is
 * the whole mechanism the fix relies on, so the fake models it rather than
 * treating every listener as a flat list.
 */
class FakeWindow {
  private readonly capturing: Listener[] = [];
  private readonly bubbling: Listener[] = [];

  public addEventListener(type: string, listener: Listener, useCapture?: boolean): void {
    if (type !== 'keydown') {
      return;
    }
    (useCapture ? this.capturing : this.bubbling).push(listener);
  }

  public removeEventListener(type: string, listener: Listener, useCapture?: boolean): void {
    if (type !== 'keydown') {
      return;
    }
    const listeners = useCapture ? this.capturing : this.bubbling;
    const index = listeners.indexOf(listener);
    if (index >= 0) {
      listeners.splice(index, 1);
    }
  }

  public press(init: FakeKeyInit | string): FakeKeyEvent {
    const event = new FakeKeyEvent(typeof init === 'string' ? { key: init } : init);
    for (const listener of [...this.capturing]) {
      listener(event as unknown as KeyboardEvent);
    }
    if (!event.propagationStopped) {
      for (const listener of [...this.bubbling]) {
        listener(event as unknown as KeyboardEvent);
      }
    }
    return event;
  }
}

/** Enough element for `MenuOverlay` to build and tear down its root. */
class FakeElement {
  public id = '';
  public className = '';
  public readonly attributes = new Map<string, string>();
  public readonly children: unknown[] = [];
  public readonly appended: unknown[] = [];
  public removed = false;
  /** The box, in CSS pixels, as a test sets it: the browser's layout. */
  public clientWidth = 0;
  public clientHeight = 0;
  public readonly dataset: Record<string, string> = {};
  public readonly classList = { contains: () => false };
  public setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
  public toggleAttribute(name: string, on: boolean): void {
    if (on) {
      this.attributes.set(name, '');
    } else {
      this.attributes.delete(name);
    }
  }
  public querySelectorAll(): unknown[] {
    return [];
  }
  public addEventListener(): void {}
  public removeEventListener(): void {}
  public append(child: unknown): void {
    this.children.push(child);
    this.appended.push(child);
  }
  public remove(): void {
    this.removed = true;
  }
}

/**
 * Stands in for Phaser's game-level KeyboardManager: it listens on the window in
 * the bubble phase, it is registered at boot so it is registered first, and it
 * calls `preventDefault()` on every key some scene has captured - whether or not
 * that scene is the one on screen. `Escape` is in the set because `BattleScene`
 * does `addKey(ESC)`, and `addKey` captures by default.
 */
class FakePhaserKeyboard {
  public readonly seen: string[] = [];
  private readonly captures = new Set(['o', 'p', 'b', 'k', ' ', 'Enter', 'Escape']);

  public attach(target: FakeWindow): void {
    target.addEventListener('keydown', (event) => {
      if (event.defaultPrevented) {
        return;
      }
      if (this.captures.has(event.key)) {
        event.preventDefault();
      }
      this.seen.push(event.key);
    });
  }
}

let fakeWindow: FakeWindow;
let phaser: FakePhaserKeyboard;
let body: FakeElement;

beforeEach(() => {
  fakeWindow = new FakeWindow();
  body = new FakeElement();
  phaser = new FakePhaserKeyboard();
  // Registered before any overlay exists, as Phaser's is registered at boot.
  phaser.attach(fakeWindow);
  Object.defineProperty(globalThis, 'window', { configurable: true, value: fakeWindow });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement: () => new FakeElement(),
      // Every screen is appended to the menu layer, which is made on the body
      // the first time one is opened and then found by its id - see
      // `display/menuStage.ts`. Two screens therefore share one layer here as
      // they do in a browser.
      getElementById: (id: string) => body.children.find((child) => (child as FakeElement).id === id) ?? null,
      body,
    },
  });
});

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'window');
  Reflect.deleteProperty(globalThis, 'document');
});

const { MenuOverlay } = await import('./MenuOverlay');
const { isOverlayDismissKey, overlayKeyboardDepth } = await import('./overlayKeyboard');

function openOverlay(): { keys: string[]; root: unknown; destroy: () => void } {
  const keys: string[] = [];
  const scene = { events: { once: () => {}, off: () => {} } } as never;
  const overlay = new MenuOverlay(scene, 'test-menu', (event) => keys.push(event.key));
  return { keys, root: overlay.root, destroy: () => overlay.destroy() };
}

describe('where a screen asks for the cursor', () => {
  it('honours only the newest request, so an older one cannot move it back', () => {
    const cancelled: number[] = [];
    let frames = 0;
    vi.stubGlobal('requestAnimationFrame', () => (frames += 1));
    vi.stubGlobal('cancelAnimationFrame', (frame: number) => cancelled.push(frame));
    const scene = { events: { once: () => {}, off: () => {} } } as never;
    const overlay = new MenuOverlay(scene, 'test-menu', () => {});
    try {
      overlay.focus('[data-a]');
      overlay.refocus('[data-b]');
      expect(cancelled).toEqual([1]);

      // And nothing is left waiting on a screen that has gone.
      overlay.destroy();
      expect(cancelled).toEqual([1, 2]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

/**
 * The chest card hunt (2 Dec 2026): on a wide window played by touch, THE
 * CHEST's Pokémon card was squeezed to a third of its numbers. Touch play hands
 * the window's sides to the pad, so the screen's box shrank from 600 game
 * pixels across to 392 - but the window did not resize, and a screen measured
 * only at a window resize kept the layout it had opened in.
 */
describe('a screen measured again when its own box changes', () => {
  it('lays out afresh when touch play takes the window\'s sides, which is no window resize', () => {
    let watch: (() => void) | undefined;
    const watched: unknown[] = [];
    let disconnected = false;
    vi.stubGlobal('ResizeObserver', class {
      public constructor(callback: () => void) {
        watch = callback;
      }
      public observe(target: unknown): void {
        watched.push(target);
      }
      public disconnect(): void {
        disconnected = true;
      }
    });
    vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: (name: string) => (name === '--u' ? '2' : '') }));
    const scene = { events: { once: () => {}, off: () => {} } } as never;
    const overlay = new MenuOverlay(scene, 'test-menu', () => {});
    try {
      const root = overlay.root as unknown as FakeElement;
      expect(watched).toEqual([root]);
      // The room is what the screen's own measure (THE CHEST's places) is read
      // in, so it is settled before that measure is asked for.
      const roomsMeasuredIn: string[] = [];
      overlay.onMeasure = () => roomsMeasuredIn.push(root.dataset.room);

      // 1280x800 played on keys: 600 game pixels across at 2x.
      root.clientWidth = 1200;
      root.clientHeight = 720;
      overlay.layout();
      expect(root.dataset.room).toBe('narrow');

      // A finger on the glass: the pad takes the sides, and only the box knows.
      root.clientWidth = 784;
      root.clientHeight = 784;
      watch?.();
      expect(root.dataset.room).toBe('tight');
      expect(roomsMeasuredIn).toEqual(['narrow', 'tight']);

      // The watch's own first call, or one for a box that is the same, measures nothing again.
      watch?.();
      expect(roomsMeasuredIn).toHaveLength(2);

      overlay.destroy();
      expect(disconnected).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('an open overlay owns the keyboard', () => {
  it('is appended to the menu layer, not to the box the canvas is sized to', () => {
    // A screen laid out inside `#app` could only ever be as big as the world
    // view - see `display/menuStage.ts`. The layer is made on the body the
    // first time a screen is opened, and every screen goes into it.
    const overlay = openOverlay();

    expect(body.children).toHaveLength(1);
    const layer = body.children[0] as FakeElement;
    expect(layer.id).toBe('screens');
    expect(layer.children).toContain(overlay.root);
    overlay.destroy();
  });

  it('receives the key that opened it and the Escape that should close it', () => {
    const overlay = openOverlay();

    fakeWindow.press('o');
    fakeWindow.press('Escape');

    expect(overlay.keys).toEqual(['o', 'Escape']);
    overlay.destroy();
  });

  it('keeps the world underneath from acting on those keys', () => {
    const overlay = openOverlay();

    for (const key of ['o', 'p', 'b', 'ArrowUp', ' ']) {
      fakeWindow.press(key);
    }

    expect(phaser.seen).toEqual([]);
    overlay.destroy();
  });

  it('leaves the browser default intact so the mouse Close button still works from the keyboard', () => {
    const overlay = openOverlay();

    // Nothing underneath preventDefaults SPACE any more, so a focused button is
    // still activated by the browser itself.
    expect(fakeWindow.press(' ').defaultPrevented).toBe(false);
    overlay.destroy();
  });

  it('hands the keyboard back to the game once every overlay is gone', () => {
    const overlay = openOverlay();
    overlay.destroy();

    fakeWindow.press('o');

    expect(overlay.keys).toEqual([]);
    expect(phaser.seen).toEqual(['o']);
    expect(overlayKeyboardDepth()).toBe(0);
  });

  it('gives the key to the topmost overlay only, and to the one below it once that closes', () => {
    const lower = openOverlay();
    const upper = openOverlay();

    fakeWindow.press('o');
    upper.destroy();
    fakeWindow.press('Escape');

    expect(upper.keys).toEqual(['o']);
    expect(lower.keys).toEqual(['Escape']);
    lower.destroy();
  });

  it('leaves a key typed into a text field to the field, and still to nothing below', () => {
    const overlay = openOverlay();

    fakeWindow.press({ key: 'b', target: { tagName: 'TEXTAREA' } });
    fakeWindow.press({ key: 'p', target: { tagName: 'INPUT' } });

    expect(overlay.keys).toEqual([]);
    expect(phaser.seen).toEqual([]);
    overlay.destroy();
  });

  it('hands it W, A, S and D as the arrows, as walking and every answer box take them', () => {
    // The navigation audit (25 Nov 2026): they did nothing in any panel.
    const overlay = openOverlay();

    for (const key of ['w', 'a', 's', 'd', 'W', 'D']) {
      fakeWindow.press(key);
    }

    expect(overlay.keys).toEqual(['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowRight']);
    overlay.destroy();
  });

  it('keeps W, A, S and D letters in a text field, and the browser\'s with Ctrl', () => {
    const typed: string[] = [];
    const scene = { events: { once: () => {}, off: () => {} } } as never;
    const overlay = new MenuOverlay(scene, 'test-menu', (event) => {
      typed.push(event.key);
      event.preventDefault();
    });

    fakeWindow.press({ key: 'd', target: { tagName: 'INPUT' } });
    const withCtrl = fakeWindow.press({ key: 'd', ctrlKey: true });
    const plain = fakeWindow.press('d');

    expect(typed).toEqual(['d', 'ArrowRight']);
    // A screen that takes the arrow keeps it from the browser, through the stand-in.
    expect(plain.defaultPrevented).toBe(true);
    expect(withCtrl.defaultPrevented).toBe(true);
    overlay.destroy();
  });

  it('hands it Backspace as BACK, as Escape, so every panel goes back on either', () => {
    // The navigation audit (25 Nov 2026): Backspace closed YOUR THINGS, YOUR
    // TEAM and the Pokédex and did nothing on the favours or the hall's panels.
    const overlay = openOverlay();

    fakeWindow.press('Backspace');

    expect(overlay.keys).toEqual(['Escape']);
    overlay.destroy();
  });

  it('leaves Backspace a delete where it was one: in a text field, on a pack piece, and on a screen that keeps it', () => {
    const typed: string[] = [];
    const scene = { events: { once: () => {}, off: () => {} } } as never;
    const overlay = new MenuOverlay(scene, 'test-menu', (event) => typed.push(event.key));

    fakeWindow.press({ key: 'Backspace', target: { tagName: 'INPUT' } });
    fakeWindow.press({ key: 'Backspace', target: { tagName: 'BUTTON', closest: (selector: string) => (selector === '[data-grid-piece]' ? {} : null) } });
    overlay.ownKeys = new Set(['Backspace']);
    fakeWindow.press('Backspace');

    // The field is its own (nothing reaches the screen); the piece and the map maker get Backspace.
    expect(typed).toEqual(['Backspace', 'Backspace']);
    overlay.destroy();
  });

  it('hands it Tab out of a text field, so the highlight stays in the panel', () => {
    // The navigation audit (25 Nov 2026): Tab from YOUR TEAM's FIND box walked
    // the focus out of the panel into the page, and the highlight was gone.
    const overlay = openOverlay();

    fakeWindow.press({ key: 'Tab', target: { tagName: 'INPUT' } });
    fakeWindow.press({ key: 'Tab', ctrlKey: true, target: { tagName: 'INPUT' } });

    expect(overlay.keys).toEqual(['Tab']);
    overlay.destroy();
  });

  it('takes a held Enter or Space as one press: the repeats work nothing, on screen or in the browser', () => {
    // Playtest 26 #7: Enter held on `Review & deploy` ran through the final
    // check into the raid, and held on a Potion drank the pack. The browser
    // works the focused button on every repeated keydown, so a repeat must be
    // stopped before it, not only kept from the screen.
    const overlay = openOverlay();

    const first = fakeWindow.press('Enter');
    const repeats = [1, 2, 3].map(() => fakeWindow.press({ key: 'Enter', repeat: true }));
    fakeWindow.press(' ');
    const spaceRepeat = fakeWindow.press({ key: ' ', repeat: true });

    expect(overlay.keys).toEqual(['Enter', ' ']);
    expect(first.defaultPrevented).toBe(false);
    expect(repeats.every((event) => event.defaultPrevented)).toBe(true);
    expect(spaceRepeat.defaultPrevented).toBe(true);
    expect(phaser.seen).toEqual([]);
    overlay.destroy();
  });

  it('presses the focused button on Space, as on Enter, and once however long it is held', () => {
    // Playtest 44 #1: Space never pressed a menu button. Chromium works a
    // button with Space on the keyup, and Phaser preventDefaults the keyup of
    // every key it captures, SPACE among them - so the press is made here, on
    // the keydown, with the browser's own keyup activation switched off.
    const overlay = openOverlay();
    let clicks = 0;
    const button = { tagName: 'BUTTON', click: () => (clicks += 1) };

    const press = fakeWindow.press({ key: ' ', target: button });
    const repeats = [1, 2, 3].map(() => fakeWindow.press({ key: ' ', repeat: true, target: button }));

    expect(clicks).toBe(1);
    expect(press.defaultPrevented).toBe(true);
    expect(repeats.every((event) => event.defaultPrevented)).toBe(true);
    expect(overlay.keys).toEqual([' ']);
    expect(phaser.seen).toEqual([]);
    overlay.destroy();
  });

  it('leaves Space to a screen that took it, and to anything that is not a button', () => {
    const scene = { events: { once: () => {}, off: () => {} } } as never;
    const overlay = new MenuOverlay(scene, 'test-menu', (event) => event.preventDefault());
    let clicks = 0;
    const button = { tagName: 'BUTTON', click: () => (clicks += 1) };

    fakeWindow.press({ key: ' ', target: button });
    overlay.destroy();
    const plain = openOverlay();
    const onBody = fakeWindow.press(' ');
    const withCtrl = fakeWindow.press({ key: ' ', ctrlKey: true, target: button });

    expect(clicks).toBe(0);
    expect(onBody.defaultPrevented).toBe(false);
    expect(withCtrl.defaultPrevented).toBe(false);
    plain.destroy();
  });

  it('still repeats every other key, so a held arrow walks a list', () => {
    const overlay = openOverlay();

    fakeWindow.press('ArrowDown');
    const held = fakeWindow.press({ key: 'ArrowDown', repeat: true });

    expect(overlay.keys).toEqual(['ArrowDown', 'ArrowDown']);
    expect(held.defaultPrevented).toBe(false);
    overlay.destroy();
  });

  it('leaves a held Space in a text field to type its row of spaces', () => {
    const overlay = openOverlay();

    const held = fakeWindow.press({ key: ' ', repeat: true, target: { tagName: 'INPUT' } });

    expect(held.defaultPrevented).toBe(false);
    overlay.destroy();
  });

  it('keeps a held Enter in a text field from submitting its form', () => {
    // The naming screen opens on the Enter that answered YES to a nickname,
    // and the field takes the focus: held a moment longer, its repeats
    // submitted the form and the Pokemon went unnamed. No listener on the
    // field can stop them, because the key never reaches the field.
    const overlay = openOverlay();
    const field = { tagName: 'INPUT' };

    const first = fakeWindow.press({ key: 'Enter', target: field });
    const repeats = [1, 2, 3].map(() => fakeWindow.press({ key: 'Enter', repeat: true, target: field }));

    expect(first.defaultPrevented).toBe(false);
    expect(repeats.every((event) => event.defaultPrevented)).toBe(true);
    expect(overlay.keys).toEqual([]);
    overlay.destroy();
  });

  it('releases once however many times a scene tears the overlay down', () => {
    const overlay = openOverlay();
    overlay.destroy();
    overlay.destroy();

    expect(overlayKeyboardDepth()).toBe(0);
  });

  // Phaser keeps one scene for a key all session, and a scene is shut down far
  // more often than it is destroyed: a DESTROY handler left on it kept every
  // screen it had shown, markup and all, and a raid a round left 260 nodes.
  it('leaves nothing of itself on the scene, which outlives it', () => {
    const handlers = new Map<string, Set<() => void>>();
    const events = {
      once: (event: string, handler: () => void) => handlers.set(event, (handlers.get(event) ?? new Set()).add(handler)),
      off: (event: string, handler: () => void) => handlers.get(event)?.delete(handler),
    };
    const held = () => [...handlers.values()].reduce((sum, set) => sum + set.size, 0);
    for (let open = 0; open < 3; open += 1) {
      const overlay = new MenuOverlay({ events } as never, 'test-menu', () => {});
      expect(held()).toBe(2);
      overlay.destroy();
      expect(held()).toBe(0);
    }
  });
});

describe('what closes an overlay', () => {
  const press = (key: string, modifier?: 'ctrl' | 'meta' | 'alt'): KeyboardEvent =>
    new FakeKeyEvent({
      key,
      ctrlKey: modifier === 'ctrl',
      metaKey: modifier === 'meta',
      altKey: modifier === 'alt',
    }) as unknown as KeyboardEvent;

  it('accepts Escape and the key that opened it, in either case', () => {
    expect(isOverlayDismissKey(press('Escape'), 'o')).toBe(true);
    expect(isOverlayDismissKey(press('o'), 'o')).toBe(true);
    expect(isOverlayDismissKey(press('O'), 'o')).toBe(true);
    expect(isOverlayDismissKey(press('Backspace'), 'p', 'Backspace')).toBe(true);
  });

  it('leaves a modified key to the browser, and ignores every other key', () => {
    expect(isOverlayDismissKey(press('o', 'ctrl'), 'o')).toBe(false);
    expect(isOverlayDismissKey(press('b', 'meta'), 'b')).toBe(false);
    expect(isOverlayDismissKey(press('Escape', 'alt'), 'o')).toBe(false);
    expect(isOverlayDismissKey(press('x'), 'o')).toBe(false);
  });
});

describe('every mid-raid overlay closes on the key the HUD says opened it', () => {
  it.each([
    ['PartyScene', "isOverlayDismissKey(event, 'p')"],
    ['BagScene', "isOverlayDismissKey(event, 'b')"],
  ])('%s', async (scene, expected) => {
    const source = await readFile(new URL(`../scenes/${scene}.ts`, import.meta.url), 'utf8');
    expect(source).toContain(expected);
  });

  it('routes the result screen through the same ownership rather than its own window listener', async () => {
    const source = await readFile(new URL('../scenes/ExtractionScene.ts', import.meta.url), 'utf8');
    expect(source).toContain("new MenuOverlay(this, 'extraction-menu', (event) => this.handleKey(event))");
    expect(source).not.toContain("window.addEventListener('keydown'");
  });
});
