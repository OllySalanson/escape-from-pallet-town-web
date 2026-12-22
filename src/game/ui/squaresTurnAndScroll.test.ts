import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } },
  },
}));

import { itemRefAt, pieceRefKey, type GridPacking } from '../items';
import { markSquaresPane } from './MenuOverlay';
import { ghostClass, pixelGrid } from './pixelUi';

// The captain, 12 Dec 2026: "when I rotate the pickaxe, it does rotate to two
// squares side by side instead of on top of one another, but the image stays
// upright instead of rotating with the squares" - and THE CHEST's bottom row
// vanished under the MORE strip once a thing was let go on it.

const icon = (itemId: string): string => `<span class="item-icon">${itemId}</span>`;

/** A pack two squares wide holding a Pickaxe standing up in its first column, and a chest's Old Rod. */
const packing = (rodTurned: boolean): GridPacking => ({
  size: { width: 3, height: 3 },
  placements: [{ itemId: 'pickaxe', quantity: 1, width: 1, height: 2, x: 0, y: 0, rotated: false }],
  cargo: [
    rodTurned
      ? { cargoId: 'old-rod', name: 'Old Rod', width: 2, height: 1, x: 1, y: 2, rotated: true }
      : { cargoId: 'old-rod', name: 'Old Rod', width: 1, height: 2, x: 2, y: 0, rotated: false },
  ],
  overflow: [],
  cargoOverflow: [],
  cellsUsed: 4,
  cellsTotal: 9,
});

/** The ghost's opening tag and what is inside it. */
const ghostOf = (markup: string) => /<span class="(px-grid-ghost[^"]*)"[^>]*>(.*?)<\/span><\/div><\/div>$/.exec(markup);

describe('a piece turned is drawn turned', () => {
  const pickaxe = pieceRefKey(itemRefAt(packing(false), 0));

  it('draws the piece in hand in its ghost, lying down with it when it is carried turned', () => {
    const markup = pixelGrid(packing(false), icon, {
      arrange: { name: 'pack', ghost: { key: pickaxe, x: 1, y: 0, width: 2, height: 1, valid: true, rotated: true } },
    });
    const ghost = ghostOf(markup);
    expect(ghost?.[1]).toBe('px-grid-ghost is-turned');
    expect(ghost?.[2]).toBe(icon('pickaxe'));
  });

  it('draws it upright in a ghost carried the way it stands, and red where it would not go', () => {
    const markup = pixelGrid(packing(false), icon, {
      arrange: { name: 'pack', ghost: { key: pickaxe, x: 2, y: 0, width: 1, height: 2, valid: false, rotated: false } },
    });
    expect(ghostOf(markup)?.[1]).toBe('px-grid-ghost is-bad');
    expect(ghostOf(markup)?.[2]).toBe(icon('pickaxe'));
  });

  it("draws a chest's thing lying on its side as lying down, as the pack's are", () => {
    const body = (piece: { readonly cargoId: string }) => icon(piece.cargoId);
    const turned = pixelGrid(packing(true), icon, { cargoBody: body });
    const upright = pixelGrid(packing(false), icon, { cargoBody: body });
    expect(turned).toMatch(/class="px-grid-block is-cargo is-turned"[^>]*>.*old-rod/);
    expect(upright).not.toMatch(/is-cargo[^"]*is-turned/);
  });

  it('dresses a big thing\'s ghost as its block is dressed', () => {
    expect(ghostClass({ valid: true, rotated: true, big: true })).toBe('px-grid-ghost is-big is-turned');
    expect(ghostClass({ valid: false, rotated: false, big: false })).toBe('px-grid-ghost is-bad');
  });
});

describe("THE CHEST's squares keep every row drawn", () => {
  /** A pane of squares in its window, as far as `markSquaresPane` reads and writes them. */
  const pane = (sizes: { scrollHeight: number; clientHeight: number; scrollTop: number }, entryBottoms: number[] = []) => {
    const attributes = new Map<string, string>([
      ['data-more', '3 MORE'],
      ['data-above', ''],
    ]);
    const window = new Map<string, string>();
    const styles = new Map<string, string>([['--more-cover', '40px']]);
    const element = {
      ...sizes,
      hasAttribute: (name: string) => attributes.has(name),
      removeAttribute: (name: string) => attributes.delete(name),
      style: { removeProperty: (name: string) => styles.delete(name) },
      parentElement: { setAttribute: (name: string, value: string) => window.set(name, value) },
      getBoundingClientRect: () => ({ top: 0, bottom: sizes.clientHeight }),
      querySelectorAll: () => entryBottoms.map((bottom) => ({ getBoundingClientRect: () => ({ bottom }) })),
    };
    return { element: element as unknown as HTMLElement, attributes, window, styles };
  };

  it('lays nothing over the squares: no strip raised over a row, no row hidden at the top', () => {
    const { element, attributes, styles } = pane({ scrollHeight: 500, clientHeight: 300, scrollTop: 40 }, [100, 350]);
    markSquaresPane(element, 2);
    expect(attributes.has('data-more')).toBe(false);
    expect(attributes.has('data-above')).toBe(false);
    expect(styles.has('--more-cover')).toBe(false);
  });

  it('says how much is below on the strip under the pane', () => {
    const { element, window } = pane({ scrollHeight: 500, clientHeight: 300, scrollTop: 0 }, [100, 290, 350, 420]);
    markSquaresPane(element, 2);
    expect(window.get('data-squares-more')).toBe('2 MORE');
  });

  it('keeps the strip, blank, when nothing is below - scrolled to the foot or fitting whole - so the pane is one height', () => {
    const atFoot = pane({ scrollHeight: 500, clientHeight: 300, scrollTop: 200 }, [480]);
    markSquaresPane(atFoot.element, 2);
    expect(atFoot.window.get('data-squares-more')).toBe('');
    const fits = pane({ scrollHeight: 300, clientHeight: 300, scrollTop: 0 });
    markSquaresPane(fits.element, 2);
    expect(fits.window.get('data-squares-more')).toBe('');
  });
});
