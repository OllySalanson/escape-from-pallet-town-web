import { describe, expect, it } from 'vitest';
import { BANK_MISSIONS } from '../base/bankMissions';
import { THINGS_THAT_DO, type Doing } from './whatItDoes';

const HELD = { x: 200, y: 100 };
const GROUND = { x: 200, y: 132 };

const drawn = ({ draws, moves }: Doing, up: number, left = 1): readonly { readonly x: number; readonly y: number; readonly width: number; readonly height: number }[] => {
  const bits: { x: number; y: number; width: number; height: number }[] = [];
  const by = moves?.(up) ?? { x: 0, y: 0 };
  draws((x, y, width, height) => bits.push({ x, y, width, height }), { x: HELD.x + by.x, y: HELD.y + by.y }, GROUND, up, left);
  return bits;
};

describe('what a mission sends you for', () => {
  it('does what it does, for each of the seven from the watering can on', () => {
    const things = BANK_MISSIONS.slice(7).map(({ errand }) => errand.itemId);
    expect(Object.keys(THINGS_THAT_DO).sort()).toEqual([...things].sort());
  });

  it('is on whole pixels, close about whoever has it, and never more than a phone can draw', () => {
    for (const [name, doing] of Object.entries(THINGS_THAT_DO)) {
      let most = 0;
      for (let up = 1; up < 4_000; up += 45) {
        const bits = drawn(doing!, up);
        most = Math.max(most, bits.length);
        for (const { x, y, width, height } of bits) {
          expect([x, y, width, height].every(Number.isInteger) && width > 0 && height > 0, name).toBe(true);
          expect(Math.abs(x - HELD.x), name).toBeLessThan(48);
          expect(y > HELD.y - 48 && y < GROUND.y + 14, name).toBe(true);
        }
      }
      expect(most, name).toBeGreaterThan(5);
      expect(most, name).toBeLessThan(220);
    }
  });

  it('has nothing left of it once it is put away', () => {
    for (const [name, doing] of Object.entries(THINGS_THAT_DO)) {
      expect(drawn(doing!, 1_500, 0), name).toEqual([]);
    }
  });

  it('leaves the hat on their head, and the bell where it was', () => {
    const hat = THINGS_THAT_DO['sun-hat']!.moves!;
    expect(hat(0)).toEqual({ x: 0, y: 0 });
    expect(hat(2_000)).toEqual({ x: 0, y: 11 });
    expect(hat(30_000)).toEqual({ x: 0, y: 11 });
    expect(THINGS_THAT_DO['ships-bell']!.moves!(30_000)).toEqual({ x: 0, y: 0 });
  });
});
