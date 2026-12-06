import { describe, expect, it } from 'vitest';
import { moveHeld, PINCH_STEP, takeHold } from './twoFingers';

describe('two fingers on the map maker', () => {
  const hold = takeHold({ x: 100, y: 200 }, { x: 200, y: 200 }, 300, 400);

  it('moves the map with the point between them, the way the fingers go', () => {
    // Both fingers 30 right and 50 down: the map follows them, so the window scrolls back.
    expect(moveHeld(hold, { x: 130, y: 250 }, { x: 230, y: 250 })).toEqual({ left: 270, top: 350, zoom: 0 });
  });

  it('holds the map still while the fingers only turn about their middle', () => {
    expect(moveHeld(hold, { x: 150, y: 150 }, { x: 150, y: 250 })).toEqual({ left: 300, top: 400, zoom: 0 });
  });

  it('steps closer once they spread far enough, and further once they close', () => {
    const wide = 100 * PINCH_STEP;
    expect(moveHeld(hold, { x: 150 - wide / 2, y: 200 }, { x: 150 + wide / 2, y: 200 }).zoom).toBe(1);
    expect(moveHeld(hold, { x: 150 - wide / 2 + 2, y: 200 }, { x: 150 + wide / 2 - 2, y: 200 }).zoom).toBe(0);
    const narrow = 100 / PINCH_STEP - 1;
    expect(moveHeld(hold, { x: 150 - narrow / 2, y: 200 }, { x: 150 + narrow / 2, y: 200 }).zoom).toBe(-1);
  });

  it('takes hold of two fingers put down on the same spot without dividing by nothing', () => {
    const same = takeHold({ x: 50, y: 50 }, { x: 50, y: 50 }, 0, 0);
    expect(same.spread).toBe(1);
    expect(moveHeld(same, { x: 50, y: 50 }, { x: 50, y: 50 }).zoom).toBe(0);
  });
});
