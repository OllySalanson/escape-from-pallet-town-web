import { describe, expect, it } from 'vitest';
import { DIPPED_CLASS, DIP_MS, POPPING_CLASS, POP_MS, dipPhase, installPressDip } from './pressDip';

describe('a button under a press', () => {
  it('stays down while a pointer holds it, however long', () => {
    expect(dipPhase(0, 0, null)).toBe('down');
    expect(dipPhase(5_000, 0, null)).toBe('down');
  });

  it('is seen going down even by a tap over inside a frame, then pops up and rests', () => {
    expect(dipPhase(1, 0, 1)).toBe('down');
    expect(dipPhase(DIP_MS - 1, 0, 1)).toBe('down');
    expect(dipPhase(DIP_MS, 0, 1)).toBe('up');
    expect(dipPhase(DIP_MS + POP_MS, 0, 1)).toBe('rest');
  });

  it('comes up at once when a long press lets go', () => {
    expect(dipPhase(900, 0, 900)).toBe('up');
    expect(dipPhase(900 + POP_MS, 0, 900)).toBe('rest');
  });

  it('is over in well under a third of a second', () => {
    expect(DIP_MS + POP_MS).toBeLessThanOrEqual(200);
  });
});

/** As much of a page as the dip asks of one: buttons, the screen they are on, and frames turned by hand. */
class FakeScreen {
  public buttons: FakeButton[] = [];
  public isConnected = true;
  public readonly classes = new Set<string>();
  public readonly classList = { contains: (name: string) => this.classes.has(name) };
  public querySelectorAll(): FakeButton[] {
    return this.buttons;
  }
}

class FakeButton {
  public disabled = false;
  public isConnected = true;
  public shaken = 0;
  public readonly classes = new Set<string>();
  public readonly classList = {
    toggle: (name: string, on: boolean) => void (on ? this.classes.add(name) : this.classes.delete(name)),
  };
  public readonly dataset: Record<string, string>;
  private readonly screen: FakeScreen | null;
  private readonly kind: { readonly piece?: boolean; readonly refuses?: boolean; readonly scrolls?: boolean };
  public constructor(
    dataset: Record<string, string>,
    screen: FakeScreen | null = null,
    kind: { readonly piece?: boolean; readonly refuses?: boolean; readonly scrolls?: boolean } = {},
  ) {
    this.dataset = dataset;
    this.screen = screen;
    this.kind = kind;
    screen?.buttons.push(this);
  }
  public closest(selector: string): unknown {
    if (selector.startsWith('button')) {
      return this.kind.piece ? null : this;
    }
    return selector === '.menu-overlay' ? this.screen : this.kind.scrolls ? {} : null;
  }
  public matches(): boolean {
    return this.kind.refuses === true;
  }
}

function page(moves = true) {
  const handlers = new Map<string, (event: unknown) => void>();
  let frame: (() => void) | null = null;
  let now = 0;
  const stop = installPressDip({
    document: {
      addEventListener: (type: string, handler: unknown) => void handlers.set(type, handler as (event: unknown) => void),
      removeEventListener: (type: string) => void handlers.delete(type),
    } as unknown as Document,
    now: () => now,
    nextFrame: (callback) => {
      frame = callback;
    },
    moves: () => moves,
    refuse: (button) => {
      (button as unknown as FakeButton).shaken += 1;
    },
  });
  return {
    stop,
    handlers,
    down: (target: FakeButton, more: object = {}) => handlers.get('pointerdown')!({ target, pointerId: 1, pointerType: 'mouse', button: 0, ...more }),
    up: () => handlers.get('pointerup')!({ pointerId: 1 }),
    click: (target: FakeButton, detail = 0) => handlers.get('click')!({ target, detail }),
    /** Draws a frame `ms` later. */
    frame: (ms: number) => {
      now += ms;
      const due = frame;
      frame = null;
      due?.();
    },
  };
}

const look = (button: FakeButton): string =>
  button.classes.has(DIPPED_CLASS) ? 'down' : button.classes.has(POPPING_CLASS) ? 'up' : 'rest';

describe('every button on the page', () => {
  it('goes down under a mouse, holds, and pops up as it lets go', () => {
    const game = page();
    const button = new FakeButton({ close: '' });
    game.down(button);
    expect(look(button)).toBe('down');
    game.frame(400);
    expect(look(button)).toBe('down');
    game.up();
    game.click(button, 1);
    game.frame(16);
    expect(look(button)).toBe('up');
    game.frame(POP_MS);
    expect(look(button)).toBe('rest');
  });

  it('plays the whole dip for a key, which is a click with no pointer', () => {
    const game = page();
    const button = new FakeButton({ close: '' });
    game.click(button);
    expect(look(button)).toBe('down');
    game.frame(DIP_MS);
    expect(look(button)).toBe('up');
    game.frame(POP_MS);
    expect(look(button)).toBe('rest');
  });

  it('carries on in the control that took its place when the press redrew the screen', () => {
    const game = page();
    const screen = new FakeScreen();
    const pressed = new FakeButton({ item: 'potion', help: 'Give it.' }, screen);
    game.click(pressed);
    // The screen answers the press by drawing itself again.
    pressed.isConnected = false;
    screen.buttons = [];
    const other = new FakeButton({ item: 'antidote' }, screen);
    const heir = new FakeButton({ item: 'potion', help: 'None left.' }, screen);
    game.frame(16);
    expect(look(heir)).toBe('down');
    expect(look(other)).toBe('rest');
    game.frame(DIP_MS);
    expect(look(heir)).toBe('up');
    game.frame(POP_MS);
    expect(look(heir)).toBe('rest');
  });

  it('answers the next press at once, letting the last button go', () => {
    const game = page();
    const first = new FakeButton({ a: '1' });
    const second = new FakeButton({ b: '1' });
    game.click(first);
    game.click(second);
    expect(look(first)).toBe('rest');
    expect(look(second)).toBe('down');
  });

  it('is not a press while a finger may be scrolling the list: the tap plays as it lifts', () => {
    const game = page();
    const row = new FakeButton({ row: '1' }, null, { scrolls: true });
    game.down(row, { pointerType: 'touch' });
    expect(look(row)).toBe('rest');
    game.click(row, 1);
    expect(look(row)).toBe('down');
  });

  it('shakes no, and never dips, where the button refuses', () => {
    const game = page();
    const button = new FakeButton({ start: '' }, null, { refuses: true });
    game.down(button);
    expect(look(button)).toBe('rest');
    game.click(button, 1);
    game.frame(16);
    expect(look(button)).toBe('rest');
    expect(button.shaken).toBe(1);
  });

  it('leaves a piece of a pack, a right click and a dead button alone', () => {
    const game = page();
    const piece = new FakeButton({ gridPiece: 'x' }, null, { piece: true });
    game.down(piece);
    const button = new FakeButton({ close: '' });
    game.down(button, { button: 2 });
    const dead = new FakeButton({ go: '' });
    dead.disabled = true;
    game.down(dead);
    game.click(dead);
    expect([piece, button, dead].map(look)).toEqual(['rest', 'rest', 'rest']);
  });

  it('plays nothing where screens do not move, and nothing once taken off', () => {
    const still = page(false);
    const button = new FakeButton({ close: '' });
    still.down(button);
    still.click(button);
    expect(look(button)).toBe('rest');
    const game = page();
    game.down(button);
    game.stop();
    expect(look(button)).toBe('rest');
    expect(game.handlers.size).toBe(0);
  });
});
