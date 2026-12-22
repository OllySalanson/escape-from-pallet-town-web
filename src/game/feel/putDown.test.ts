import { describe, expect, it } from 'vitest';
import { MOST_PUT_DOWN, allDownMs, putDownAt, putDownMs } from './putDown';

const [pack, ground] = [{ x: 60, y: 150 }, { x: 128, y: 166 }];
const at = (ms: number, count: number) => putDownAt(ms, count, pack, ground);

describe('what is put down to make room for a catch', () => {
  it('comes out of the pack one after another and is all on the ground, side by side, before the ball follows', () => {
    expect(at(0, 2)).toEqual([{ ...pack, alpha: 1 }, null]);
    const down = at(allDownMs(2) + 200, 2);
    expect(down).toEqual([{ ...ground, alpha: 1 }, { x: ground.x + 12, y: ground.y, alpha: 1 }]);
    // Short enough that nobody waits for it.
    expect(allDownMs(MOST_PUT_DOWN)).toBeLessThan(500);
  });

  it('goes up and over, never through the ground, on whole pixels', () => {
    for (let ms = 0; ms <= putDownMs(3); ms += 10) {
      for (const piece of at(ms, 3)) {
        if (!piece) continue;
        expect(Number.isInteger(piece.x) && Number.isInteger(piece.y)).toBe(true);
        expect(piece.y).toBeLessThanOrEqual(ground.y);
      }
    }
    expect(at(130, 1)[0]!.y).toBeLessThan(pack.y);
  });

  it('lies there long enough to be looked at, and is gone at the end', () => {
    expect(at(allDownMs(1) + 1_000, 1)[0]!.alpha).toBe(1);
    expect(at(putDownMs(1), 1)[0]!.alpha).toBe(0);
  });

  it('draws a few however many there are', () => {
    expect(at(0, 17)).toHaveLength(MOST_PUT_DOWN);
    expect(allDownMs(17)).toBe(allDownMs(MOST_PUT_DOWN));
  });
});
