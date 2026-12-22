import { describe, expect, it } from 'vitest';
import { RING_CHUNKS } from '../film/planetShip';
import type { Inked } from './inks';
import { standLandUp, type LandSource } from './landStanding';
import { ShipPainter, shipComesAt, shipMs, shipShadow, type ShipKit } from './shipOver';

const SCREEN = { width: 160, height: 90 };
const SIZE = 64;
const layer = (value: number) => ({ tiles: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => value)), flips: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => false)) }) as never;
const LAND = standLandUp(
  {
    outdoors: { x: 0, y: 0, width: SIZE, height: SIZE }, layers: { ground: layer(1), overlay: layer(-1), detail: layer(-1) },
    terrain: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => 'grass')), planted: [], underTheWood: 0xff204020,
  } as unknown as LandSource,
  0, 0, SIZE, SIZE, () => new Uint32Array(256).fill(0xff80c080),
);
const YOU = 0xff0000ff;
const you: Inked = { width: 16, height: 24, inks: new Uint32Array(384).fill(YOU) };
const FOOT = { x: 512, y: 520 };
const kit = (more: Partial<ShipKit> = {}): ShipKit => ({ screen: SCREEN, whole: true, land: LAND, sky: 'day', you: { foot: FOOT, facing: 'down', from: () => you }, partner: null, others: [], riding: [], home: 3, ...more });
const painted = (of: ShipKit, ms: number): Uint32Array => {
  const inks = new Uint32Array(SCREEN.width * SCREEN.height);
  new ShipPainter(of).paint(inks, ms, { x: 512, y: 512 });
  return inks;
};
const count = (inks: Uint32Array, ink: number): number => inks.filter((each) => each === ink).length;

describe('TEAM PLANET’s ship over a raid', () => {
  it('comes about one raid in five', () => {
    const raids = Array.from({ length: 4_000 }, (_, seed) => shipComesAt(seed * 7_919, 12, 3)).filter((at) => at !== null);
    expect(raids.length / 4_000).toBeGreaterThan(0.17);
    expect(raids.length / 4_000).toBeLessThan(0.23);
    // Never as they land, and with most of the clock still to come.
    expect(Math.min(...raids)).toBeGreaterThanOrEqual(40_000);
    expect(Math.max(...raids)).toBeLessThanOrEqual(130_000);
  });

  it('never comes on a save’s first raids, nor once everything is home', () => {
    const ever = (raid: number, home: number): boolean => Array.from({ length: 400 }, (_, seed) => shipComesAt(seed * 7_919, raid, home)).some((at) => at !== null);
    expect(ever(1, 0)).toBe(false);
    expect(ever(3, 0)).toBe(false);
    expect(ever(4, 0)).toBe(true);
    expect(ever(40, RING_CHUNKS - 1)).toBe(true);
    expect(ever(40, RING_CHUNKS)).toBe(false);
  });

  it('leaves the sky to a legendary bird’s shadow first', () => {
    const seeds = Array.from({ length: 400 }, (_, seed) => seed * 7_919).filter((seed) => shipComesAt(seed, 12, 3) !== null);
    for (const seed of seeds) {
      expect(shipComesAt(seed, 12, 3, 90_000)).toBeGreaterThan(90_000 + 20_000);
      expect(shipComesAt(seed, 12, 3, 90_000)).toBeGreaterThanOrEqual(shipComesAt(seed, 12, 3)!);
    }
  });

  it('is the same for a raid taken up again', () => {
    expect(shipComesAt(1_234, 8, 2)).toBe(shipComesAt(1_234, 8, 2));
  });

  it('is three seconds at the most, and shorter once it has been seen a few times', () => {
    expect(shipMs(true)).toBeLessThanOrEqual(3_000);
    expect(shipMs(false)).toBeLessThan(shipMs(true));
  });

  it('starts and ends on the raid’s own map, with you where you stand', () => {
    for (const whole of [true, false]) {
      for (const ms of [0, shipMs(whole)]) {
        const inks = painted(kit({ whole }), ms);
        expect(count(inks, YOU)).toBe(16 * 24);
        expect(inks[(45 + 8 - 1) * SCREEN.width + 80]).toBe(YOU);
        expect(inks[(45 + 8) * SCREEN.width + 80]).not.toBe(YOU);
      }
    }
  });

  it('casts its shadow over you on the way', () => {
    const over = Array.from({ length: 30 }, (_, step) => shipShadow(step * 100, true, FOOT)).map(({ x, y, wide, deep, shape }) => shape((FOOT.x - x) / wide, (FOOT.y - y) / deep));
    expect(over[0]).toBe(false);
    expect(over).toContain(true);
    expect(over.at(-1)).toBe(false);
  });

  it('has less of its ring for every place that has come home', () => {
    const sky = (home: number): Uint32Array => painted(kit({ home }), 1_500);
    const [all, few] = [sky(0), sky(RING_CHUNKS - 1)];
    expect(all.some((ink, at) => ink !== few[at])).toBe(true);
  });
});
