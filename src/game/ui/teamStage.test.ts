import { describe, expect, it } from 'vitest';
import {
  CELL_GAP,
  PLATFORM_ART_SQUEEZED,
  PLATFORM_ART_WIDTH,
  ROW_GAP,
  SPRITE_ART,
  planTeamStage,
  rowHeight,
  rowsOf,
  type TeamStageRoom,
} from './teamStage';

/**
 * YOUR TEAM's field, in game pixels, as the screen measured it at u = 2 in
 * each window (`tools/playtest/teamPlatforms.mjs`, 28 Nov 2026): the stage
 * less the card's side and the field's own padding.
 */
const FIELDS: Record<string, { width: number; height: number }> = {
  '800x600': { width: 200, height: 204 },
  '1024x768': { width: 300, height: 199 },
  '1213x869': { width: 394, height: 209 },
  '1280x800': { width: 412, height: 183 },
  '1440x900': { width: 412, height: 207 },
  '1920x1080': { width: 612, height: 303 },
};
/** Plates as wide as the screen draws them: the lead (the partner, with its rosette and LEAD) first, CHARMANDER the longest name. */
const PLATES = {
  full: [139, 93, 105, 87, 110, 101],
  level: [112, 66, 78, 60, 83, 74],
  name: [56, 40, 46, 38, 64, 51],
};
const room = (size: string, unit = 2): TeamStageRoom => ({ ...FIELDS[size], unit, plates: PLATES });

describe('YOUR TEAM stage', () => {
  it('splits a team into rows as evenly as can be, the shorter ones at the back', () => {
    expect(rowsOf(4, 2)).toEqual([2, 2]);
    expect(rowsOf(5, 2)).toEqual([2, 3]);
    expect(rowsOf(5, 3)).toEqual([1, 2, 2]);
    expect(rowsOf(6, 2)).toEqual([3, 3]);
  });

  // The captain's own window, 28 Nov 2026, and the five the brief named.
  describe.each(Object.keys(FIELDS))('in a %s window', (size) => {
    it.each([1, 2, 3, 4, 5, 6])('gives each of %i its own cell, platform and plate inside the field', (count) => {
      const { width, height, unit } = room(size);
      const plan = planTeamStage(count, room(size));
      expect(plan.fits).toBe(true);
      expect(plan.rows.reduce((sum, across) => sum + across, 0)).toBe(count);
      const columns = Math.max(...plan.rows);
      // The cells side by side, with their gaps, are no wider than the field; the rows no taller.
      expect(columns * plan.cellWidth + (columns - 1) * CELL_GAP * unit).toBeLessThanOrEqual(width * unit);
      expect(plan.rows.length * rowHeight(plan.zoom / unit) + (plan.rows.length - 1) * ROW_GAP).toBeLessThanOrEqual(height);
      // A whole number of screen pixels to the sprite's, and its platform and sprite inside its cell.
      expect(Number.isInteger(plan.zoom)).toBe(true);
      expect(SPRITE_ART * plan.zoom).toBeLessThanOrEqual(plan.cellWidth);
      expect(plan.platformArt * plan.zoom).toBeLessThanOrEqual(plan.cellWidth);
      expect(plan.platformArt).toBeGreaterThanOrEqual(PLATFORM_ART_SQUEEZED);
      expect(plan.platformArt).toBeLessThan(PLATFORM_ART_WIDTH);
      expect(plan.platformArt % 2).toBe(0);
      // Every plate as wide as it says, inside its cell (a cut one is cut to it).
      if (plan.plates !== 'cut') {
        expect(Math.max(...PLATES[plan.plates].slice(0, count)) * unit).toBeLessThanOrEqual(plan.cellWidth);
      }
      // Never drawn smaller than the art's own size.
      expect(plan.zoom).toBeGreaterThanOrEqual(unit);
    });
  });

  it('stands one alone as big as in a fight, on the platform whole where it fits', () => {
    const plan = planTeamStage(1, room('1213x869'));
    expect(plan.zoom).toBe(4);
    expect(plan.platformArt).toBe(PLATFORM_ART_WIDTH - 1);
    expect(plan.plates).toBe('full');
  });

  it("stands the captain's four in two rows of two, every plate whole, in his window", () => {
    const plan = planTeamStage(4, room('1213x869'));
    expect(plan.rows).toEqual([2, 2]);
    expect(plan.plates).toBe('full');
  });

  it('stands six at the art size in 800x600, three abreast on platforms as wide as they are, a name under each', () => {
    const plan = planTeamStage(6, room('800x600'));
    expect(plan.zoom).toBe(2);
    expect(plan.rows).toEqual([3, 3]);
    // Squeezed, and every name still whole in a cell of 64.
    expect(plan.plates).toBe('cut');
    expect(plan.platformArt).toBe(PLATFORM_ART_SQUEEZED);
    expect(Math.max(...PLATES.name) * 2).toBeLessThanOrEqual(plan.cellWidth);
  });

  it('squeezes a name it cannot fit rather than draw the team smaller than its art', () => {
    const long = { full: [200, 200], level: [180, 180], name: [80, 80] };
    const plan = planTeamStage(6, { ...FIELDS['800x600'], unit: 2, plates: { full: [...long.full, ...long.full, ...long.full], level: [...long.level, ...long.level, ...long.level], name: [...long.name, ...long.name, ...long.name] } });
    expect(plan.zoom).toBe(2);
    expect(plan.plates).toBe('cut');
  });

  it('keeps the sprite crisp at any game pixel: three screen pixels to one', () => {
    const plan = planTeamStage(2, { width: 412, height: 207, unit: 3, plates: PLATES });
    expect(plan.fits).toBe(true);
    expect(Number.isInteger(plan.zoom)).toBe(true);
    expect(plan.zoom).toBeLessThanOrEqual(6);
  });
});
