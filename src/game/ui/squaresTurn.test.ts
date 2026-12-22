import { describe, expect, it } from 'vitest';

import { itemRefAt, pieceRefKey, type GridPacking } from '../items';
import { ghostClass, pixelGrid } from './pixelUi';

// The captain, 12 Dec 2026: "when I rotate the pickaxe, it does rotate to two
// squares side by side instead of on top of one another, but the image stays
// upright instead of rotating with the squares".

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
