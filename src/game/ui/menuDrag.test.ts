import { describe, expect, it } from 'vitest';
import { dragSource, dropTarget, MenuDrag, parseDragRef, type DragRef, type DropAnswer } from './menuDrag';

/**
 * The one mouse rule, held against plain objects: there is no DOM in this
 * suite, so an element is faked down to what the helper asks of one.
 */
type Listener = (event: Record<string, unknown>) => void;

class Listening {
  private readonly listeners = new Map<string, Listener[]>();
  public addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  public removeEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, (this.listeners.get(type) ?? []).filter((each) => each !== listener));
  }
  public fire(type: string, event: Record<string, unknown>): void {
    (this.listeners.get(type) ?? []).forEach((listener) => listener(event));
  }
  public heard(type: string): number {
    return this.listeners.get(type)?.length ?? 0;
  }
}

class FakeElement {
  public readonly dataset: Record<string, string>;
  public readonly classList: { add(...n: string[]): void; remove(...n: string[]): void; toggle(n: string, on: boolean): void; contains(n: string): boolean };
  public readonly style: Record<string, string> = {};
  public isConnected = true;
  private readonly classes = new Set<string>();
  public readonly box = { left: 0, top: 0, width: 10, height: 10 };
  public constructor(dataset: Record<string, string> = {}) {
    this.dataset = dataset;
    const classes = this.classes;
    this.classList = {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)),
      contains: (name) => classes.has(name),
    };
  }
  public closest(selector: string): FakeElement | null {
    if (selector === '[data-drag-source]') return this.dataset.dragSource ? this : null;
    if (selector === '[data-drop-target]') return this.dataset.dropTarget ? this : null;
    return null;
  }
  public querySelector(): null {
    return null;
  }
  public getBoundingClientRect() {
    return this.box;
  }
  public cloneNode(): FakeElement {
    return Object.assign(new FakeElement({ ...this.dataset }), { removeAttribute: () => undefined });
  }
  public removeAttribute(): void {}
  public remove(): void {
    this.isConnected = false;
  }
  public get ownerDocument() {
    return fakeDocument;
  }
}

const windowListeners = new Listening();
let underPointer: FakeElement[] = [];
const fakeDocument = {
  defaultView: windowListeners,
  elementsFromPoint: () => underPointer,
  createElement: () => {
    const ghost = new FakeElement();
    return Object.assign(ghost, { className: '', setAttribute: () => undefined, append: () => undefined });
  },
};

function screen(answer: (source: DragRef, target: DragRef) => DropAnswer | null = () => ({ ok: true })) {
  const potion = new FakeElement({ dragSource: 'item:potion' });
  const pikachu = new FakeElement({ dropTarget: 'mon:0' });
  const eevee = new FakeElement({ dropTarget: 'mon:1' });
  const floor = new FakeElement();
  const elements = [potion, pikachu, eevee, floor];
  const root = Object.assign(new Listening(), {
    classList: new FakeElement().classList,
    ownerDocument: fakeDocument,
    contains: (element: FakeElement) => elements.includes(element),
    append: (element: FakeElement) => (element.isConnected = true),
    querySelectorAll: (selector: string) =>
      selector === '[data-drag-source]'
        ? [potion]
        : selector === '[data-drop-target]'
          ? [pikachu, eevee]
          : elements.filter((element) => selector.split(', ').some((name) => element.classList.contains(name.slice(1)))),
  });
  const deeds: string[] = [];
  const drag = new MenuDrag({
    start: (source) => deeds.push(`start ${source.id}`),
    accepts: answer,
    drop: (source, target) => deeds.push(`drop ${source.id} on ${target.id}`),
    refuse: (source, target, why) => deeds.push(`refuse ${source.id} on ${target.id}: ${why}`),
    miss: (source) => deeds.push(`miss ${source.id}`),
  });
  drag.attach(root as unknown as HTMLElement);
  const mouse = (target: FakeElement, x = 0, y = 0, extra: Record<string, unknown> = {}) => ({
    button: 0,
    pointerType: 'mouse',
    clientX: x,
    clientY: y,
    target,
    preventDefault: () => undefined,
    stopPropagation: () => undefined,
    ...extra,
  });
  /** Press on `from`, move with the button down, let go over `over`. */
  const dragTo = (from: FakeElement, over: FakeElement[], moves = [20]) => {
    root.fire('pointerdown', mouse(from));
    for (const x of moves) {
      underPointer = over;
      windowListeners.fire('pointermove', mouse(over[0] ?? floor, x, 0));
    }
    windowListeners.fire('pointerup', mouse(over[0] ?? floor, moves.at(-1) ?? 0, 0));
  };
  return { drag, root, potion, pikachu, eevee, floor, deeds, mouse, dragTo };
}

describe('the one mouse rule on a menu of cards', () => {
  it('reads kind and id off the attributes it writes, an id with colons kept whole', () => {
    expect(dragSource('item', 'tm09')).toBe('data-drag-source="item:tm09"');
    expect(dropTarget('mon', 2)).toBe('data-drop-target="mon:2"');
    const element = new FakeElement() as unknown as HTMLElement;
    expect(parseDragRef('cargo:a:b', element)).toMatchObject({ kind: 'cargo', id: 'a:b' });
    expect(parseDragRef('nokind', element)).toBeNull();
  });

  it('does the deed when a thing is dragged onto a target that takes it, and leaves nothing carried', () => {
    const { drag, potion, pikachu, deeds, dragTo } = screen();
    dragTo(potion, [pikachu]);
    expect(deeds).toEqual(['start potion', 'drop potion on 0']);
    expect(drag.dragging).toBe(false);
    expect(potion.classList.contains('is-drag-source')).toBe(false);
    expect(pikachu.classList.contains('is-drag-target')).toBe(false);
  });

  it('lights what would take it, the one under the pointer strongest, and greys what would not', () => {
    const { root, potion, pikachu, eevee, mouse } = screen((_source, target) =>
      target.id === '1' ? { ok: false, why: 'Eevee is at full health.' } : { ok: true },
    );
    root.fire('pointerdown', mouse(potion));
    underPointer = [pikachu];
    windowListeners.fire('pointermove', mouse(pikachu, 20, 0));
    expect(potion.classList.contains('is-drag-source')).toBe(true);
    expect(pikachu.classList.contains('is-drag-target')).toBe(true);
    expect(pikachu.classList.contains('is-drag-over')).toBe(true);
    expect(eevee.classList.contains('is-drag-refused')).toBe(true);
    expect(eevee.classList.contains('is-drag-target')).toBe(false);
  });

  it('says why when let go on a target that says no, and does nothing', () => {
    const { potion, eevee, deeds, dragTo } = screen((_source, target) =>
      target.id === '1' ? { ok: false, why: 'Eevee is at full health.' } : { ok: true },
    );
    dragTo(potion, [eevee]);
    expect(deeds).toEqual(['start potion', 'refuse potion on 1: Eevee is at full health.']);
  });

  it('puts the thing back when it is let go over nothing', () => {
    const { drag, potion, floor, deeds, dragTo } = screen();
    dragTo(potion, [floor]);
    expect(deeds).toEqual(['start potion', 'miss potion']);
    expect(drag.dragging).toBe(false);
  });

  it('picks nothing up for a press that does not move past the slop, and swallows the click after', () => {
    const { root, potion, deeds, mouse } = screen();
    root.fire('pointerdown', mouse(potion));
    windowListeners.fire('pointermove', mouse(potion, 3, 3));
    windowListeners.fire('pointerup', mouse(potion, 3, 3));
    let stopped = false;
    root.fire('click', mouse(potion, 3, 3, { stopPropagation: () => (stopped = true) }));
    expect(deeds).toEqual([]);
    expect(stopped).toBe(true);
  });

  it('leaves the keyboard and touch alone: an ENTER click and a tap reach the button', () => {
    const { root, potion, deeds, mouse } = screen();
    let stopped = 0;
    root.fire('click', mouse(potion, 0, 0, { pointerType: '', stopPropagation: () => (stopped += 1) }));
    root.fire('pointerdown', mouse(potion, 0, 0, { pointerType: 'touch' }));
    windowListeners.fire('pointermove', mouse(potion, 40, 0, { pointerType: 'touch' }));
    root.fire('click', mouse(potion, 0, 0, { pointerType: 'touch', stopPropagation: () => (stopped += 1) }));
    expect(stopped).toBe(0);
    expect(deeds).toEqual([]);
  });

  it('stops listening past the screen once the drag is over', () => {
    const { potion, pikachu, dragTo } = screen();
    dragTo(potion, [pikachu]);
    expect(windowListeners.heard('pointermove')).toBe(0);
    expect(windowListeners.heard('pointerup')).toBe(0);
  });

  it('counts a cancelled drag as a miss', () => {
    const { drag, root, potion, pikachu, deeds, mouse } = screen();
    root.fire('pointerdown', mouse(potion));
    underPointer = [pikachu];
    windowListeners.fire('pointermove', mouse(pikachu, 20, 0));
    drag.cancel();
    expect(deeds).toEqual(['start potion', 'miss potion']);
    expect(drag.dragging).toBe(false);
  });
});
