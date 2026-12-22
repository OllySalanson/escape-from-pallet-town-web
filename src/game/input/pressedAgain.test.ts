import { describe, expect, it } from 'vitest';
import { AGAIN_MS, PressedAgain, STILL_TAPPING_MS } from './pressedAgain';

const MAT = 'pokemon-centre:7,9:up';

/** Somebody pressing every `every` ms on one spot, each answer a box they tap away in `readMs`: how many boxes they get. */
function boxesIn(ms: number, every: number, readMs = every): number {
  const again = new PressedAgain();
  let boxes = 0;
  let upUntil = -1;
  for (let now = 0; now < ms; now += every) {
    if (now <= upUntil) {
      again.stillUp(now);
      continue;
    }
    if (again.isFor(MAT, now)) continue;
    boxes += 1;
    again.answered(MAT);
    again.stillUp(now);
    upUntil = now + readMs;
  }
  return boxes;
}

describe('words just put away do not come straight back', () => {
  it('somebody tapping OK for a minute hears it once', () => {
    expect(boxesIn(60_000, 200)).toBe(1);
    expect(boxesIn(60_000, 400)).toBe(1);
  });

  it('somebody pressing it now and then is always answered in the end', () => {
    expect(boxesIn(60_000, 1_000)).toBeGreaterThan(8);
  });

  it('is only a wait: a moment later the same press is answered', () => {
    const again = new PressedAgain();
    again.answered(MAT);
    again.stillUp(1_000);
    expect(again.isFor(MAT, 1_400)).toBe(true);
    expect(again.isFor(MAT, 1_000 + AGAIN_MS + STILL_TAPPING_MS)).toBe(false);
  });

  it('a step, a turn or another room is asking for something else', () => {
    const again = new PressedAgain();
    again.answered(MAT);
    again.stillUp(1_000);
    expect(again.isFor('pokemon-centre:7,8:up', 1_100)).toBe(false);
    expect(again.isFor('pokemon-centre:7,9:left', 1_100)).toBe(false);
    again.forget();
    expect(again.isFor(MAT, 1_200)).toBe(false);
  });

  it('a clock started again waits for nothing', () => {
    const again = new PressedAgain();
    again.answered(MAT);
    again.stillUp(90_000);
    expect(again.isFor(MAT, 50)).toBe(false);
  });
});
