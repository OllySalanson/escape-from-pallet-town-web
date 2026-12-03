import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { POKEMON_ICON_ORDER, POKEMON_ICON_SHEET } from '../pokemon/generated/pokemonIcons';
import { decodePng } from '../testing/pngPixels';
import { ICON_FIGURE, MON_ICON_TICKS, monIconCell, monIconPace, pixelItemTile, pixelMonIcon, pixelMonTile, pixelPartySlot, pixelStack } from './monIcon';

describe('a Pokémon on a menu, as FireRed draws it', () => {
  it('flaps at FireRed’s pace for its health, and stands still fainted', () => {
    expect(monIconPace(20, 20)).toBe('full');
    expect(monIconPace(19, 20)).toBe('green');
    // 48 * 10 / 20 = 24 pixels: not above half, so yellow, as GetHPBarLevel has it.
    expect(monIconPace(10, 20)).toBe('yellow');
    // 4 of 20 is 9.6 pixels, 9 in whole numbers: not above 9, so red.
    expect(monIconPace(4, 20)).toBe('red');
    expect(monIconPace(5, 24)).toBe('yellow');
    expect(monIconPace(1, 300)).toBe('red');
    expect(monIconPace(0, 20)).toBe('still');
  });

  it('holds each frame for sMonIconAnims’ ticks: the healthier, the quicker', () => {
    expect(MON_ICON_TICKS).toEqual({ full: 6, green: 8, yellow: 14, red: 22 });
  });

  it('finds every species’ two frames on the sheet', () => {
    expect(monIconCell('bulbasaur')).toEqual({ column: 0, row: 0 });
    expect(monIconCell('ivysaur')).toEqual({ column: 2, row: 0 });
    expect(monIconCell('mew')).toEqual({ column: (150 * 2) % 16, row: Math.floor(300 / 16) });
    for (const species of POKEMON_ICON_ORDER) {
      const cell = monIconCell(species)!;
      // Both frames on one row, so the flap never wraps to the next.
      expect(cell.column + 1).toBeLessThan(POKEMON_ICON_SHEET.columns);
      expect(cell.row).toBeLessThan(POKEMON_ICON_SHEET.rows);
    }
    expect(monIconCell('missingno')).toBeUndefined();
  });

  it('is markup naming the Pokémon, placed on its frame, with its pace', () => {
    const html = pixelMonIcon({ name: 'MANKEY', currentHp: 3, maxHp: 25, base: { id: 'mankey' } });
    expect(html).toContain('aria-label="MANKEY"');
    expect(html).toContain('is-red');
    expect(html).toMatch(/--icon-col:\d+;--icon-row:\d+/);
  });
});

describe('a tile in a grid of things', () => {
  it('is a Pokémon over its level and a short bar, or what presses more', () => {
    const mankey = { name: 'MANKEY', level: 11, currentHp: 25, maxHp: 25, isFainted: false, base: { id: 'mankey' } };
    const tile = pixelMonTile(mankey, { attributes: 'data-fit="m"' });
    expect(tile).toMatch(/^<button class="px-mon-tile" data-fit="m">/);
    expect(tile).toContain('<span class="px-mon-level">Lv 11</span>');
    expect(tile).toContain('px-hp is-short');
    // A treatment's price stands where the level would.
    const hurt = pixelMonTile({ ...mankey, currentHp: 3 }, { attributes: '', line: '<span class="px-tag px-tag-risk">−0:45</span>' });
    expect(hurt).toContain('−0:45');
    expect(hurt).not.toContain('px-mon-level');
    expect(pixelMonTile({ ...mankey, currentHp: 0, isFainted: true }, { attributes: '' })).toContain('px-mon-tile is-fainted');
  });

  it('is an item twice its size with how many on its corner, named for a reader', () => {
    const tile = pixelItemTile({ id: 'potion', displayName: 'Potion' }, '×9', 'data-supply="potion"');
    expect(tile).toContain('aria-label="Potion ×9"');
    expect(tile).toContain('<span class="px-item-tile-count">×9</span>');
    expect(tile).toContain('data-supply="potion"');
  });
});

describe('a stack of a thing', () => {
  it('draws one icon a piece, the taken ones lit, and says the rest past ten', () => {
    const potion = { id: 'potion', displayName: 'Potion' };
    const html = pixelStack(potion, 3, 9);
    expect(html.match(/px-stack-one/g)).toHaveLength(9);
    expect(html.match(/px-stack-one is-taken/g)).toHaveLength(3);
    expect(html).toContain('aria-label="3 of 9 Potion"');
    const many = pixelStack(potion, 12, 14);
    expect(many.match(/px-stack-one/g)).toHaveLength(10);
    expect(many.match(/is-taken/g)).toHaveLength(10);
    expect(many).toContain('<small class="px-stack-more">+4</small>');
    expect(pixelStack(potion, 0, 0)).not.toContain('px-stack-one');
  });
});

describe('a figure shown by its own rows, where a whole frame has no room (the captain, 1 Dec 2026)', () => {
  const sheet = decodePng(readFileSync(new URL(`../../../public/${POKEMON_ICON_SHEET.imagePath}`, import.meta.url)));
  /** The rows of a species' two frames that hold any of its figure. */
  const figureRows = (index: number): { readonly top: number; readonly bottom: number } => {
    let top = Infinity;
    let bottom = -Infinity;
    for (let frame = index * POKEMON_ICON_SHEET.framesPerSpecies; frame < (index + 1) * POKEMON_ICON_SHEET.framesPerSpecies; frame += 1) {
      const left = (frame % POKEMON_ICON_SHEET.columns) * 32;
      const high = Math.floor(frame / POKEMON_ICON_SHEET.columns) * 32;
      for (let y = 0; y < 32; y += 1) {
        for (let x = 0; x < 32; x += 1) {
          if (sheet.at(left + x, high + y)[3] > 0) {
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
          }
        }
      }
    }
    return { top, bottom };
  };

  it.each(POKEMON_ICON_ORDER.map((species, index) => [species, index] as const))('shows every row of %s, both frames, feet and all', (_species, index) => {
    const { top, bottom } = figureRows(index);
    expect(top).toBeGreaterThanOrEqual(ICON_FIGURE.top);
    expect(bottom).toBeLessThan(ICON_FIGURE.top + ICON_FIGURE.rows);
  });

  it('is asked for by YOUR TEAM\'s pill, and only there', () => {
    const koffing = { name: 'KOFFING', currentHp: 10, maxHp: 10, base: { id: 'koffing' } };
    expect(pixelMonIcon(koffing, { figure: true })).toContain(`--icon-top:${ICON_FIGURE.top};--icon-rows:${ICON_FIGURE.rows}`);
    expect(pixelMonIcon(koffing)).not.toContain('--icon-rows');
  });
});

describe('a party slot wears its status where the level stands, as FireRed\'s party does', () => {
  const slot = (primaryStatus: 'poison' | null, isFainted = false, helps?: boolean) =>
    pixelPartySlot(
      { name: 'Pikachu', currentHp: isFainted ? 0 : 20, maxHp: 35, base: { id: 'pikachu' }, level: 15, shiny: false, isFainted, heldItemId: null, primaryStatus },
      { attributes: '', helps },
    );

  it('shows PSN on purple in place of the level, and the level when well', () => {
    expect(slot('poison')).toContain('<span class="px-status" style="--status:#8858a8">PSN</span>');
    expect(slot('poison')).not.toContain('px-mon-level');
    expect(slot(null)).toContain('px-mon-level');
    expect(slot(null)).not.toContain('px-status');
    expect(slot(null, true)).toContain('>FNT</span>');
  });

  it('is lit or dimmed only when an item is being given', () => {
    expect(slot(null, false, true)).toContain('is-helped');
    expect(slot(null, false, false)).toContain('is-unhelped');
    expect(slot(null)).not.toMatch(/is-(un)?helped/);
  });
});
