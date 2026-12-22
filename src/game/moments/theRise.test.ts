import { describe, expect, it } from 'vitest';
import { heldIn } from './bagLeftBehind';
import type { Inked } from './inks';
import { standLandUp, type LandSource, type TileInks } from './landStanding';
import { KEEPS_ITS_COLOUR, RisePainter, riseTimes, type RiseKit } from './theRise';

const SCREEN = { width: 160, height: 90 };
const SIZE = 60;
const TILES: TileInks = (tile) => new Uint32Array(256).fill(0xff306030 | (tile << 16));
const layer = (value: (x: number, y: number) => number) =>
  ({ tiles: Array.from({ length: SIZE }, (_, y) => Array.from({ length: SIZE }, (__, x) => value(x, y))), flips: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => false)) }) as never;
const VALLEY: LandSource = {
  outdoors: { x: 0, y: 0, width: SIZE, height: SIZE },
  layers: { ground: layer((x, y) => (x + y) % 20), overlay: layer(() => -1), detail: layer(() => -1) },
  terrain: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => 'grass' as const)),
  planted: [],
  lattice: { tip: [60, 61], body: [62, 63], bodyEdge: [62, 63], baseEdge: [64, 65] } as never,
  underTheWood: 0xff204020,
  cloud: null,
};
const FOOT = { x: 30.5 * 16, y: 31 * 16 };
const [YOU, BAG, KEPT] = [0xff0000fe, 0xff00fefe, 0xfffe00fe];
/** The points of the bag's light (`bagLeftBehind.ts`). */
const PALE = 0xffb0f0ff;
const picture = (colour: number, width = 16, height = 32): Inked => ({ width, height, inks: new Uint32Array(width * height).fill(colour) });

function rise(more: Partial<RiseKit> = {}): RisePainter {
  return new RisePainter({
    screen: SCREEN, dark: false, greyed: 0, sky: 'day', cloud: picture(0xfff0f0f0, 64, 64), land: standLandUp(VALLEY, 6, 6, 48, 48, TILES),
    middle: { x: FOOT.x, y: FOOT.y - 8 }, you: { foot: FOOT, from: () => picture(YOU) }, partner: null, cap: null, kept: [], bag: picture(BAG, 10, 10), others: [], ...more,
  });
}

const painted = (painter: RisePainter, ms: number): Uint32Array => {
  const inks = new Uint32Array(SCREEN.width * SCREEN.height);
  painter.paint(inks, ms);
  return inks;
};
const count = (inks: Uint32Array, colour: number): number => inks.reduce((sum, each) => sum + (each === colour ? 1 : 0), 0);
const light = (colour: number): number => (colour & 255) + ((colour >> 8) & 255) + ((colour >> 16) & 255);

describe('the rise', () => {
  it('is no longer than the wait for the losing card always was', () => {
    // The flash and the shake of a lost fight, and the fade of a raid out of time and the black after it.
    expect(riseTimes(false).lasts).toBe(700);
    expect(riseTimes(true).lasts).toBe(1_000 + 400);
    for (const dark of [true, false]) {
      const { lasts, lifts, climbs, shuts } = riseTimes(dark);
      expect(Math.max(lifts[1], climbs[1], shuts[1])).toBeLessThanOrEqual(lasts);
    }
  });

  it('starts on the raid’s own map with them where they fell, and takes them out of sight', () => {
    const painter = rise();
    expect(painter.fellAt(0).x).toBeCloseTo(SCREEN.width / 2, 1);
    expect(painter.fellAt(0).y).toBeCloseTo(SCREEN.height / 2 + 8, 1);
    expect(count(painted(painter, 60), YOU)).toBe(16 * 32);
    expect(count(painted(painter, riseTimes(false).lifts[1]), YOU)).toBe(0);
  });

  it('leaves the bag where they fell, as big as it is however high they are, and ends with the cloud all round it', () => {
    const painter = rise();
    const { lasts } = riseTimes(false);
    const last = painted(painter, lasts);
    const { x, y } = painter.fellAt(lasts);
    expect(count(last, BAG)).toBe(10 * 10);
    expect(last[Math.round(y - 4) * SCREEN.width + Math.round(x)]).toBe(BAG);
    expect(last[0]).toBe(0xfff0f0f0);
    expect(last[SCREEN.width * SCREEN.height - 1]).toBe(0xfff0f0f0);
  });

  it('has no light in it with nothing left behind', () => {
    const { lasts } = riseTimes(false);
    const [bare, left] = [rise({ bag: null }), rise()].map((painter) => painted(painter, lasts));
    expect(count(bare, PALE)).toBe(0);
    expect(count(left, PALE)).toBeGreaterThan(0);
  });

  it('takes what THE LOCKER kept up with them', () => {
    const { lifts } = riseTimes(false);
    const during = painted(rise({ kept: [picture(KEPT, 12, 12)] }), lifts[0] + 160);
    expect(count(during, KEPT)).toBeGreaterThan(0);
  });

  it('keeps the grey the last seconds left, and they go up out of it in their own colours', () => {
    const grey = (colour: number): boolean => Math.max(colour & 255, (colour >> 8) & 255, (colour >> 16) & 255) - Math.min(colour & 255, (colour >> 8) & 255, (colour >> 16) & 255) < 12;
    const painter = rise({ dark: true, greyed: 15 });
    const first = painted(painter, 0);
    const { x, y } = painter.fellAt(0);
    const row = Math.round(y - 8) * SCREEN.width;
    expect(count(first, YOU)).toBe(16 * 32);
    expect(grey(first[row + Math.round(x) + 14])).toBe(false);
    expect(grey(first[row + Math.round(x) + KEEPS_ITS_COLOUR + 2])).toBe(true);
    expect(count(painted(painter, 500), YOU)).toBeGreaterThan(16 * 32);
  });

  it('goes dark for the clock, with the bag the one bright thing in it', () => {
    const { lasts } = riseTimes(true);
    const painter = rise({ dark: true });
    const last = painted(painter, lasts);
    const { x, y } = painter.fellAt(lasts);
    expect(light(last[SCREEN.width * SCREEN.height - 1])).toBeLessThan(200);
    expect(last[Math.round(y - 4) * SCREEN.width + Math.round(x)]).toBe(BAG);
    expect(count(last, PALE)).toBeGreaterThan(0);
  });
});

describe('the bag they left', () => {
  it('is where it lies while that is on the screen, and at the edge that is its way when it is not', () => {
    expect(heldIn({ x: 60, y: 40 }, SCREEN)).toEqual({ x: 60, y: 40 });
    expect(heldIn({ x: SCREEN.width / 2, y: 4_000 }, SCREEN)).toEqual({ x: SCREEN.width / 2, y: SCREEN.height - 16 });
    const { x, y } = heldIn({ x: 1e5, y: -1e5 }, SCREEN);
    expect(x).toBeGreaterThan(SCREEN.width / 2);
    expect(y).toBe(16);
  });
});
