import { fromMouse } from './gridArranging';

/**
 * The one mouse rule on every menu (the captain, 28 Nov 2026), for screens of
 * cards, tiles and rows: hovering is the look, press, drag and release is the
 * only mouse way to move or give a thing, a release leaves nothing picked up,
 * and a click on its own moves nothing. THE CHEST's squares were first
 * (`gridArranging.ts`, `mouseDragOnly`); this is the same rule for everything
 * that is not a grid of squares, so every screen behaves the same.
 *
 * A screen marks what may be picked up with `data-drag-source="<kind>:<id>"`
 * and what may take something with `data-drop-target="<kind>:<id>"`, on the
 * markup it already draws, and answers two questions: whether a target takes a
 * source (`accepts`), and what letting go there does (`drop`) - the very
 * handler its ENTER path calls. This owns the rest, the same on every screen:
 *
 * - a mouse press arms nothing and takes no cursor; moving past
 *   `DRAG_SLOP_PX` picks the thing up;
 * - a ghost of its picture follows the pointer, the source stays drawn faded
 *   where it was (`is-drag-source`), every target that would take it is lit
 *   (`is-drag-target`), the one under the pointer strongest (`is-drag-over`),
 *   and one that would say no is greyed (`is-drag-refused`);
 * - let go on a target that takes it, the deed is done; on one that says no,
 *   the screen is told why (`refuse`); anywhere else - empty floor, off the
 *   screen, a cancelled pointer - it is put back (`miss`), and either way
 *   nothing is left carried;
 * - a mouse click or right-click on a source does nothing: its own `onclick`
 *   stays for ENTER, which the keyboard path presses.
 *
 * Touch and pen keep their own taps, because only a mouse is dragged here
 * (`fromMouse`), and the keyboard is never touched.
 */

/** On a screen's root while a thing is on the pointer: its look (`MenuOverlay`'s hover) stays on that thing. */
export const MENU_DRAGGING = 'is-menu-dragging';

/** How near a list's top or bottom a carried thing scrolls it, and how far a frame. */
const EDGE_PX = 32;
const EDGE_STEP_PX = 6;

/** How far a pointer must travel with the button down before a press is a drag (as `gridArranging.ts`). */
export const DRAG_SLOP_PX = 4;

/** A thing on screen in the helper's terms: what kind, which one, and the element that says so. */
export interface DragRef {
  readonly kind: string;
  readonly id: string;
  readonly element: HTMLElement;
}

/** What a target says to a source held over it: yes, or no and why. */
export type DropAnswer = { readonly ok: true } | { readonly ok: false; readonly why?: string };

export interface MenuDragHost {
  /**
   * A drag has begun. A screen whose targets are not drawn until a thing is
   * chosen (the raid pack's list of who an item is for) draws them now; the
   * ghost and the lit targets follow the redraw.
   */
  start?(source: DragRef): void;
  /** Whether `target` takes `source`, or null when it is no target for it at all. */
  accepts(source: DragRef, target: DragRef): DropAnswer | null;
  /** Let go over a target that takes it: the deed, exactly as ENTER does it. */
  drop(source: DragRef, target: DragRef): void;
  /** Let go over a target that said no: say why, and put the thing back. */
  refuse?(source: DragRef, target: DragRef, why: string | undefined): void;
  /** Let go over nothing, or the drag was cancelled: put the thing back. */
  miss?(source: DragRef): void;
}

const SOURCE = '[data-drag-source]';
const TARGET = '[data-drop-target]';

/** `kind:id` off one of the two attributes; the id may itself hold colons. */
export function parseDragRef(value: string | undefined, element: HTMLElement): DragRef | null {
  const split = value?.indexOf(':') ?? -1;
  if (!value || split <= 0) {
    return null;
  }
  return { kind: value.slice(0, split), id: value.slice(split + 1), element };
}

/** The attribute that makes an element something a mouse can pick up. */
export function dragSource(kind: string, id: string | number): string {
  return `data-drag-source="${escapeValue(`${kind}:${id}`)}"`;
}

/** The attribute that makes an element somewhere a carried thing can be let go. */
export function dropTarget(kind: string, id: string | number): string {
  return `data-drop-target="${escapeValue(`${kind}:${id}`)}"`;
}

function escapeValue(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

interface Pressed {
  readonly key: string;
  readonly kind: string;
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

export class MenuDrag {
  private readonly host: MenuDragHost;
  private root: HTMLElement | undefined;
  private pressed: Pressed | undefined;
  private carried: DragRef | undefined;
  private ghost: HTMLElement | undefined;
  /** Where the pointer last was during a drag, and the frame scrolling a list under it, if one is. */
  private pointer: { readonly x: number; readonly y: number } | undefined;
  private scrollFrame = 0;
  private readonly onWindowMove = (event: PointerEvent): void => this.moved(event);
  private readonly onWindowUp = (event: PointerEvent): void => this.released(event);
  private readonly onWindowCancel = (): void => this.cancel();

  public constructor(host: MenuDragHost) {
    this.host = host;
  }

  /** Whether a thing is on the pointer now. */
  public get dragging(): boolean {
    return this.carried !== undefined;
  }

  /**
   * Listens on a screen's root once. The listeners sit on the root, not on its
   * markup, so a screen that redraws by `innerHTML` needs no wiring again.
   */
  public attach(root: HTMLElement): void {
    if (this.root === root) {
      return;
    }
    this.root = root;
    root.addEventListener('pointerdown', (event) => this.pressedOn(event));
    // Capture, so a mouse's click on a source never reaches the source's own
    // `onclick` - which stays the keyboard's, pressed by ENTER.
    root.addEventListener('click', (event) => this.clicked(event), true);
    root.addEventListener('contextmenu', (event) => {
      if ((event.target as HTMLElement | null)?.closest?.(SOURCE)) {
        event.preventDefault();
        event.stopPropagation();
      }
    });
  }

  /**
   * The screen has been drawn again under a drag: the ghost is put back on it
   * and the targets lit afresh, from the new markup.
   */
  public refresh(): void {
    const root = this.root;
    const carried = this.carried;
    if (!root || !carried) {
      return;
    }
    const element = this.findSource(carried.kind, carried.id) ?? carried.element;
    this.carried = { ...carried, element };
    if (this.ghost && !this.ghost.isConnected) {
      root.append(this.ghost);
    }
    this.light(undefined);
  }

  /** Ends a drag and says nothing: the screen is closing, and nothing on it may answer. */
  public forget(): void {
    this.finish();
  }

  /** Ends a drag with nothing done, as a miss: the screen changed under it. */
  public cancel(): void {
    const carried = this.carried;
    this.finish();
    if (carried) {
      this.host.miss?.(carried);
    }
  }

  private pressedOn(event: PointerEvent): void {
    if (event.button !== 0 || !fromMouse(event)) {
      return;
    }
    const element = (event.target as HTMLElement | null)?.closest?.<HTMLElement>(SOURCE);
    const ref = element ? parseDragRef(element.dataset.dragSource, element) : null;
    if (!element || !ref) {
      return;
    }
    // A mouse's press takes neither the cursor nor the browser's own picture
    // drag: hovering is the look, and only moving it carries anything.
    event.preventDefault();
    this.pressed = { key: element.dataset.dragSource!, kind: ref.kind, id: ref.id, x: event.clientX, y: event.clientY };
    const view = element.ownerDocument.defaultView;
    view?.addEventListener('pointermove', this.onWindowMove);
    view?.addEventListener('pointerup', this.onWindowUp);
    view?.addEventListener('pointercancel', this.onWindowCancel);
    view?.addEventListener('blur', this.onWindowCancel);
  }

  private moved(event: PointerEvent): void {
    const pressed = this.pressed;
    if (!pressed) {
      return;
    }
    if (!this.carried) {
      if (Math.abs(event.clientX - pressed.x) <= DRAG_SLOP_PX && Math.abs(event.clientY - pressed.y) <= DRAG_SLOP_PX) {
        return;
      }
      const element = this.findSource(pressed.kind, pressed.id);
      if (!element) {
        this.finish();
        return;
      }
      this.carried = { kind: pressed.kind, id: pressed.id, element };
      this.ghost = this.makeGhost(element);
      this.root?.classList.add('is-carrying', MENU_DRAGGING);
      this.host.start?.(this.carried);
      this.refresh();
    }
    if (this.ghost) {
      this.ghost.style.left = `${event.clientX}px`;
      this.ghost.style.top = `${event.clientY}px`;
    }
    this.pointer = { x: event.clientX, y: event.clientY };
    this.light(this.targetAt(event.clientX, event.clientY));
    this.scrollAtTheEdge();
  }

  /**
   * Held near the top or bottom of a list that scrolls, the list scrolls under
   * the thing carried, a few pixels a frame, as the yard does at the edge of
   * the view (`BaseScene.edgeScrollPlacing`): at 800x600 the rentals' six were
   * below the fold and YOUR THREE above it, and a disc's pupils ran on below
   * the panel, so no drag could reach the place it was going.
   */
  private scrollAtTheEdge(): void {
    if (this.scrollFrame !== 0 || !this.carried) {
      return;
    }
    const view = this.root?.ownerDocument.defaultView;
    const step = (): void => {
      this.scrollFrame = 0;
      const at = this.pointer;
      const pane = at && this.carried ? this.scrollingPaneAt(at.x, at.y) : undefined;
      if (!at || !pane) {
        return;
      }
      const box = pane.getBoundingClientRect();
      const edge = Math.min(EDGE_PX, box.height / 4);
      const by = at.y < box.top + edge ? -EDGE_STEP_PX : at.y > box.bottom - edge ? EDGE_STEP_PX : 0;
      if (by === 0) {
        return;
      }
      const was = pane.scrollTop;
      pane.scrollTop += by;
      if (pane.scrollTop === was) {
        return;
      }
      this.light(this.targetAt(at.x, at.y));
      this.scrollFrame = view?.requestAnimationFrame?.(step) ?? 0;
    };
    this.scrollFrame = view?.requestAnimationFrame?.(step) ?? 0;
  }

  /** The list under a point that has more to scroll, if there is one inside this screen. */
  private scrollingPaneAt(x: number, y: number): HTMLElement | undefined {
    const view = this.root?.ownerDocument.defaultView;
    const top = this.root?.ownerDocument.elementFromPoint(x, y) as HTMLElement | null;
    for (let node = top; node && this.root?.contains(node); node = node.parentElement) {
      if (node.scrollHeight > node.clientHeight + 1 && /auto|scroll/.test(view?.getComputedStyle(node).overflowY ?? '')) {
        return node;
      }
    }
    return undefined;
  }

  private released(event: PointerEvent): void {
    const carried = this.carried;
    const target = carried ? this.targetAt(event.clientX, event.clientY) : undefined;
    this.finish();
    if (!carried) {
      return;
    }
    const answer = target ? this.host.accepts(carried, target) : null;
    if (target && answer?.ok === true) {
      this.host.drop(carried, target);
    } else if (target && answer?.ok === false) {
      this.host.refuse?.(carried, target, answer.why);
    } else {
      this.host.miss?.(carried);
    }
  }

  private clicked(event: MouseEvent): void {
    if (!fromMouse(event)) {
      return;
    }
    if ((event.target as HTMLElement | null)?.closest?.(SOURCE)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  /** Nothing carried, nothing lit, nothing listening past the root. */
  private finish(): void {
    const view = this.root?.ownerDocument.defaultView;
    if (this.scrollFrame !== 0) {
      view?.cancelAnimationFrame?.(this.scrollFrame);
      this.scrollFrame = 0;
    }
    this.pointer = undefined;
    view?.removeEventListener('pointermove', this.onWindowMove);
    view?.removeEventListener('pointerup', this.onWindowUp);
    view?.removeEventListener('pointercancel', this.onWindowCancel);
    view?.removeEventListener('blur', this.onWindowCancel);
    this.pressed = undefined;
    this.carried = undefined;
    this.ghost?.remove();
    this.ghost = undefined;
    this.root?.classList.remove('is-carrying', MENU_DRAGGING);
    this.root?.querySelectorAll('.is-drag-source, .is-drag-target, .is-drag-over, .is-drag-refused').forEach((node) => {
      node.classList.remove('is-drag-source', 'is-drag-target', 'is-drag-over', 'is-drag-refused');
    });
  }

  private findSource(kind: string, id: string): HTMLElement | undefined {
    const key = `${kind}:${id}`;
    return [...(this.root?.querySelectorAll<HTMLElement>(SOURCE) ?? [])].find((node) => node.dataset.dragSource === key);
  }

  /** The target under the pointer, if it is one: the ghost takes no pointer, so it never hides one. */
  private targetAt(x: number, y: number): DragRef | undefined {
    const document = this.root?.ownerDocument;
    for (const node of document?.elementsFromPoint(x, y) ?? []) {
      const element = (node as HTMLElement).closest?.<HTMLElement>(TARGET);
      if (element && this.root?.contains(element)) {
        return parseDragRef(element.dataset.dropTarget, element) ?? undefined;
      }
    }
    return undefined;
  }

  /** Lights every target by what it would say, and the one under the pointer strongest. */
  private light(over: DragRef | undefined): void {
    const carried = this.carried;
    const root = this.root;
    if (!carried || !root) {
      return;
    }
    carried.element.classList.add('is-drag-source');
    root.querySelectorAll<HTMLElement>(TARGET).forEach((element) => {
      const target = parseDragRef(element.dataset.dropTarget, element);
      const answer = target ? this.host.accepts(carried, target) : null;
      element.classList.toggle('is-drag-target', answer?.ok === true);
      element.classList.toggle('is-drag-refused', answer?.ok === false);
      element.classList.toggle('is-drag-over', answer?.ok === true && over?.element === element);
    });
  }

  /** The thing's own picture, as big as it is drawn, on the pointer. */
  private makeGhost(element: HTMLElement): HTMLElement {
    const ghost = element.ownerDocument.createElement('div');
    ghost.className = 'menu-drag-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    const picture = element.querySelector<HTMLElement>('img, .item-icon, .px-mon-icon') ?? element;
    const box = picture.getBoundingClientRect();
    const copy = picture.cloneNode(true) as HTMLElement;
    copy.removeAttribute('id');
    copy.removeAttribute('data-drag-source');
    copy.removeAttribute('data-drop-target');
    copy.style.width = `${box.width}px`;
    copy.style.height = `${box.height}px`;
    ghost.append(copy);
    return ghost;
  }
}
