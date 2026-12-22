import { describe, expect, it } from 'vitest';
import { FROST_WHOLE, frostAlone, frostFor, layFrost } from './frost';
import { EDGE_WAYS } from './screenEdge';

const SCREENS = [{ width: 400, height: 240 }, { width: 360, height: 464 }, { width: 320, height: 240 }];
const alpha = (ink: number): number => ink >>> 24;

describe('frost on the picture', () => {
  it.each(SCREENS)('keeps to the edges of a $width by $height screen, and is all round it', (screen) => {
    const { at, when } = frostFor(screen);
    const { width, height } = screen;
    const sides = { left: 0, right: 0, top: 0, bottom: 0 };
    let nearMiddle = 0;
    at.forEach((pixel) => {
      const [x, y] = [pixel % width, Math.floor(pixel / width)];
      if (Math.abs(x - width / 2) < width * 0.2 && Math.abs(y - height / 2) < height * 0.2) {
        nearMiddle += 1;
      }
      sides.left += x < 12 ? 1 : 0;
      sides.right += x >= width - 12 ? 1 : 0;
      sides.top += y < 12 ? 1 : 0;
      sides.bottom += y >= height - 12 ? 1 : 0;
    });
    expect(nearMiddle).toBe(0);
    Object.values(sides).forEach((side) => expect(side).toBeGreaterThan(400));
    // The first to freeze is first, which is what painting it a step at a time counts on.
    expect(when.every((each, index) => index === 0 || when[index - 1] <= each)).toBe(true);
    expect(when[when.length - 1]).toBeLessThan(FROST_WHOLE);
  });

  it('is grown once for a screen, and again for another', () => {
    const first = frostFor(SCREENS[0]);
    expect(frostFor({ ...SCREENS[0] })).toBe(first);
    expect(frostFor(SCREENS[1])).not.toBe(first);
  });

  it('grows over what is under it, a little and then all', () => {
    const frost = frostFor(SCREENS[0]);
    const covered = (grown: number): number => {
      const inks = new Uint32Array(400 * 240).fill(0xff000000);
      layFrost(inks, frost, grown);
      return inks.reduce((sum, ink) => sum + (ink === 0xff000000 ? 0 : 1), 0);
    };
    expect(covered(0)).toBe(0);
    expect(covered(0.5)).toBeGreaterThan(0);
    expect(covered(1)).toBe(frost.at.length);
    expect(covered(0.5)).toBeLessThan(covered(1));
  });

  it('comes in thickest from the side they are on, and not at all from the other', () => {
    const frost = frostFor(SCREENS[0]);
    const inks = new Uint32Array(400 * 240);
    frostAlone(inks, frost, { grown: 1, towards: 0 });
    let [right, left] = [0, 0];
    inks.forEach((ink, at) => {
      if (alpha(ink) > 0) {
        if (at % 400 >= 360) right += 1;
        if (at % 400 < 40) left += 1;
      }
    });
    expect(right).toBeGreaterThan(1_000);
    expect(left).toBe(0);
    frostAlone(inks, frost, { grown: 1, towards: EDGE_WAYS / 2 });
    expect(alpha(inks[120 * 400 + 1])).toBeGreaterThan(0);
    expect(alpha(inks[120 * 400 + 398])).toBe(0);
  });

  it('is never less than was there when more of it comes', () => {
    const frost = frostFor(SCREENS[0]);
    const [side, both] = [new Uint32Array(400 * 240), new Uint32Array(400 * 240)];
    frostAlone(side, frost, { grown: 1, towards: 0 });
    frostAlone(both, frost, { grown: 0.25, towards: null }, { grown: 1, towards: 0 });
    side.forEach((ink, at) => {
      if (ink !== 0 && both[at] === 0) throw new Error(`gone at ${at % 400},${Math.floor(at / 400)}`);
    });
    expect(both.filter((ink) => ink !== 0).length).toBeGreaterThan(side.filter((ink) => ink !== 0).length);
  });
});
