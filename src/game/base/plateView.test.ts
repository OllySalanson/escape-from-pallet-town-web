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

  it('and up past what the phone has scrolled away', () => {
    const [stage] = STAGES['a phone on its side'];
    const plate = plateOnStage(PLATE, stage, plateView(PLATE, stage, { top: 60, bottom: 170 }));
    expect(plate.y).toBeGreaterThanOrEqual(60);
    expect(plate.y + plate.height).toBeLessThanOrEqual(170);
  });
});
