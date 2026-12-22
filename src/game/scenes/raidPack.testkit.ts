import { vi } from 'vitest';
import type { Bag, ItemId } from '../items';
import { PokemonParty, type Pokemon } from '../pokemon';
import { MarkupRoot, type MarkupElement } from '../ui/markupRoot.testkit';
import { BagScene, type BagFinds, type BagSceneData } from './BagScene';

/** The parts of the raid's pack these tests drive, which are private to it. */
export interface RaidPack {
  usingItemId?: string;
  time: { now: number };
  looking: boolean;
  readonly close: ReturnType<typeof vi.fn>;
  handleKey(event: Partial<KeyboardEvent>): void;
  dropAnswer(source: { kind: string; id: string }, target: { kind: string; id: string }): { ok: boolean } | null;
  letGoOver(ref: { kind: 'item'; itemId: string; index: number }, over: MarkupElement): boolean;
}

export interface OpenPack {
  readonly scene: RaidPack;
  readonly root: MarkupRoot;
  readonly used: ReturnType<typeof vi.fn>;
  readonly dropped: ReturnType<typeof vi.fn>;
  /** Where the keys may go, as it was last told. */
  readonly scope: () => unknown;
  /** The words along the foot. */
  readonly foot: () => string;
  /** What the cursor is on: its own attribute, as `item:potion`, `member:1`, `take:2`. */
  readonly cursor: () => string;
  /** A key pressed, `ms` after the last thing that happened. */
  readonly press: (key: string, ms?: number) => void;
  /** The cursor taken to a control by the arrows. */
  readonly goTo: (selector: string) => void;
  /** A finger's tap on a control. */
  /** A finger's tap, or with a `detail` of 0 a press with no hand behind it. */
  readonly tap: (selector: string, ms?: number, detail?: number) => void;
}

/** The raid's pack, put down open and drawn, with nothing pressed yet. */
export function openPack(bag: Bag, team: readonly Pokemon[], more: Partial<BagSceneData> & { readonly finds?: BagFinds } = {}): OpenPack {
  const root = new MarkupRoot();
  const scene = Object.create(BagScene.prototype) as RaidPack & {
    init(data: BagSceneData): void;
    render(prefer?: readonly string[]): void;
    opensOn(): readonly string[];
    lookedAt(target: unknown): void;
    tapped(event: unknown): void;
    pressedAt?: unknown;
    hand?: { kind: string };
  };
  const used = vi.fn();
  const dropped = vi.fn();
  let on: MarkupElement | null = null;
  const focus = (...selectors: string[]): void => {
    for (const selector of selectors) {
      const element = root.querySelector(selector);
      if (element) {
        on = element;
        scene.lookedAt(element);
        return;
      }
    }
  };
  const keepCursorIn = vi.fn();
  Object.assign(scene as object, {
    close: vi.fn(),
    time: { now: 10_000, delayedCall: vi.fn(() => ({ remove: vi.fn() })) },
    scene: { stop: vi.fn(), resume: vi.fn() },
    menuOverlay: { root, focus, refocus: focus, keepCursorIn, moveCursor: () => false },
  });
  scene.init({ bag, party: new PokemonParty([...team]), onItemUsed: used, onItemDropped: dropped, ...more });
  scene.render(scene.opensOn());
  const attribute = (element: MarkupElement | null): string =>
    element?.dataset.item !== undefined ? `item:${element.dataset.item}` : element?.dataset.member !== undefined ? `member:${element.dataset.member}` : element?.dataset.take !== undefined ? `take:${element.dataset.take}` : (element?.dataset.gridPiece ?? '');
  return {
    scene,
    root,
    used,
    dropped,
    scope: () => keepCursorIn.mock.lastCall?.[0] as unknown,
    foot: () =>
      (root.querySelector('[data-hand-card]')?.innerHTML ?? '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim(),
    cursor: () => attribute(on),
    press: (key, ms = 600) => {
      scene.time.now += ms;
      scene.handleKey({ key, repeat: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault: vi.fn() });
    },
    goTo: (selector) => focus(selector),
    tap: (selector, ms = 600, detail = 1) => {
      scene.time.now += ms;
      const target = root.querySelector(selector);
      if (!target) {
        throw new Error(`nothing to tap at ${selector}`);
      }
      let stopped = false;
      scene.tapped({ target, detail, clientX: 0, clientY: 0, preventDefault: vi.fn(), stopPropagation: () => void (stopped = true) });
      if (!stopped) {
        target.onclick?.();
      }
    },
  };
}

/** Things lying in front of the bag, that go in while `take` says so. */
export function lying(things: readonly { readonly row: number; readonly itemId: ItemId; readonly quantity: number }[], take: BagFinds['take'] = () => 'refused', title = "MEOWTH'S HOARD"): BagFinds {
  return { title, left: () => things, take };
}
