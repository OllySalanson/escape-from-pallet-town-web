import { describe, expect, it } from 'vitest';
import { plateOver } from './namePlate';
import { plateOnStage, plateView } from './plateView';

const DOORWAY = { x: 37, y: 34 };
const PLATE = plateOver(DOORWAY);
/** The bottom of the tile the player stands on, under the door. */
const FEET = (DOORWAY.y + 2) * 16;

/** The stage of each window, and the row of it the box starts on. */
const STAGES = {
  laptop: [{ width: 480, height: 270 }, 200],
  'a tall phone': [{ width: 412, height: 480 }, 396],
  'a small phone': [{ width: 374, height: 282 }, 196],
  'a phone on its side': [{ width: 520, height: 390 }, 306],
} as const;

describe('the view in close on the plate', () => {
  it.each(Object.entries(STAGES))('has all of the plate in it, and whoever is stood under it, on %s', (_window, [stage, bottom]) => {
    const view = plateView(PLATE, stage, { top: 0, bottom });
    const plate = plateOnStage(PLATE, stage, view);
    expect(Number.isInteger(view.zoom)).toBe(true);
    expect(view.zoom).toBeGreaterThanOrEqual(2);
    expect(plate.x).toBeGreaterThan(0);
    expect(plate.x + plate.width).toBeLessThan(stage.width);
    expect(plate.y).toBeGreaterThan(0);
    expect((FEET - view.middle.y) * view.zoom + stage.height / 2).toBeLessThanOrEqual(bottom);
  });

  it("goes up out of the way of a phone's own keyboard", () => {
    const [stage] = STAGES['a phone on its side'];
    // A keyboard over more than half of it, and the box on top of that.
    const clear = { top: 0, bottom: 110 };
    const view = plateView(PLATE, stage, clear);
    const plate = plateOnStage(PLATE, stage, view);
    expect(plate.y).toBeGreaterThanOrEqual(clear.top);
    expect(plate.y + plate.height).toBeLessThanOrEqual(clear.bottom);
    expect(view.zoom).toBe(plateView(PLATE, stage, { top: 0, bottom: 306 }).zoom);
  });

  it('and between the two buttons when there is room for nothing under it', () => {
    // 800x315 with 200 of it keyboard: 76 rows of the picture, and LATER and OK either side.
    const stage = { width: 352, height: 227 };
    const clear = { top: 0, bottom: 76, across: 170 };
    const view = plateView(PLATE, stage, clear);
    const plate = plateOnStage(PLATE, stage, view);
    expect(view.zoom).toBe(2);
    expect(plate.width).toBeLessThanOrEqual(clear.across);
    expect(Math.abs(plate.x + plate.width / 2 - stage.width / 2)).toBeLessThanOrEqual(view.zoom);
    expect(Math.abs(plate.y + plate.height / 2 - 38)).toBeLessThanOrEqual(view.zoom);
  });

  it.each(Object.entries(STAGES))('is where the camera can be, which scrolls by whole pixels, on %s', (_window, [stage, bottom]) => {
    const { middle } = plateView(PLATE, stage, { top: 0, bottom });
    expect(middle.x - stage.width / 2).toBe(Math.round(middle.x - stage.width / 2));
    expect(middle.y - stage.height / 2).toBe(Math.round(middle.y - stage.height / 2));
  });

  it('and up past what the phone has scrolled away', () => {
    const [stage] = STAGES['a phone on its side'];
    const plate = plateOnStage(PLATE, stage, plateView(PLATE, stage, { top: 60, bottom: 170 }));
    expect(plate.y).toBeGreaterThanOrEqual(60);
    expect(plate.y + plate.height).toBeLessThanOrEqual(170);
  });
});
