import { describe, expect, it } from 'vitest';
import type { Inked } from './inks';
import { standLandUp, type LandSource } from './landStanding';
import { wayTo } from './landPaint';
import { LegendPainter, birdDoes, legendLandsAt, legendMs, legendShadow, type LegendKit } from './legendLands';

const SCREEN = { width: 160, height: 90 };
const SIZE = 64;
const layer = (value: number) => ({ tiles: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => value)), flips: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => false)) }) as never;
const STONE = 0xff888888;
const landWith = (planted: unknown[]) => standLandUp(
  {
    outdoors: { x: 0, y: 0, width: SIZE, height: SIZE }, layers: { ground: layer(1), overlay: layer(-1), detail: layer(-1) },
    terrain: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => 'grass')), planted, underTheWood: 0xff204020,
  } as unknown as LandSource,
  0, 0, SIZE, SIZE, (tile) => new Uint32Array(256).fill(tile === 2 ? STONE : 0xff80c080),
);
const LAND = landWith([]);
const YOU = 0xff0000ff;
const BIRD = 0xffff00ff;
const you: Inked = { width: 16, height: 24, inks: new Uint32Array(384).fill(YOU) };
const picture: Inked = { width: 64, height: 64, inks: new Uint32Array(4_096).fill(BIRD) };
const FOOT = { x: 512, y: 520 };
const kit = (more: Partial<LegendKit> = {}): LegendKit => ({ screen: SCREEN, whole: true, land: LAND, sky: 'day', you: { foot: FOOT, facing: 'down', from: () => you }, partner: null, others: [], bird: 'moltres', picture, perch: { x: 512, y: 424 }, ...more });
const painted = (of: LegendKit, ms: number): Uint32Array => {
  const inks = new Uint32Array(SCREEN.width * SCREEN.height);
  new LegendPainter(of).paint(inks, ms, { x: 512, y: 512 });
  return inks;
};
const count = (inks: Uint32Array, ink: number): number => inks.filter((each) => each === ink).length;
/** Every way a perch can be from you. */
const PERCHES = [{ x: 512, y: 424 }, { x: 608, y: 520 }, { x: 512, y: 616 }, { x: 416, y: 520 }, { x: 580, y: 460 }];

describe('a legendary bird landing', () => {
  it('comes down once you are near and can see its perch, sooner if you have stopped', () => {
    const free = (): boolean => true;
    expect(birdDoes(8, false, free)).toBe('waits');
    expect(birdDoes(7, false, free)).toBe('lands');
    expect(birdDoes(7, true, free)).toBe('waits');
    expect(birdDoes(5, true, free)).toBe('lands');
  });

  it('is on its perch by the time you are next to it, whatever else is going on', () => {
    const busy = (): boolean => false;
    expect(birdDoes(5, false, busy)).toBe('waits');
    expect(birdDoes(3, true, busy)).toBe('stands');
    expect(birdDoes(1, false, busy)).toBe('stands');
  });

  it('is three seconds at the most, and shorter once it has been seen a few times', () => {
    expect(legendMs(true)).toBeLessThanOrEqual(3_000);
    expect(legendMs(false)).toBeLessThan(legendMs(true));
  });

  it('starts on the raid’s own map with an empty perch, and ends on it with the bird there', () => {
    for (const whole of [true, false]) {
      const first = painted(kit({ whole }), 0);
      expect(count(first, YOU)).toBe(16 * 24);
      expect(count(first, BIRD)).toBe(0);
      const last = painted(kit({ whole, perch: { x: 512, y: 488 } }), legendMs(whole));
      expect(count(last, YOU)).toBe(16 * 24);
      expect(last[(45 + 8 - 1) * SCREEN.width + 80]).toBe(YOU);
      // As big as the map has it, but for what of it is behind you: which is none of it here.
      expect(count(last, BIRD)).toBeGreaterThan(500);
      expect(count(last, BIRD)).toBeLessThanOrEqual(32 * 32);
    }
  });

  it('turns to its perch whichever way that is, with you in front of it and the bird beyond', () => {
    for (const perch of PERCHES) {
      const inks = painted(kit({ perch }), legendLandsAt(true) + 340);
      expect(count(inks, BIRD)).toBeGreaterThan(1_000);
      expect(count(inks, YOU)).toBeGreaterThan(200);
    }
  });

  it('leaves a stone in front of its perch where it is all the way down', () => {
    const land = landWith([{ x: 31, y: 29, prop: { width: 1, height: 2, cells: [{ tile: 2, solid: true }, { tile: 2, solid: true }] } }]);
    for (let ms = 0; ms < legendMs(true); ms += 60) {
      // Its ink is lit and darkened with everything else, so it is looked for as what is not there without it.
      const [on, off] = [painted(kit({ land }), ms), painted(kit(), ms)];
      expect(on.filter((each, at) => each !== off[at]).length, `${ms}ms`).toBeGreaterThan(40);
    }
  });

  it('faces you at it', () => {
    for (const [perch, facing] of [[PERCHES[0], 'up'], [PERCHES[1], 'right'], [PERCHES[2], 'down'], [PERCHES[3], 'left']] as const) {
      const yaw = wayTo(FOOT, perch);
      const seen: string[] = [];
      painted(kit({ perch, you: { foot: FOOT, facing: 'down', from: (side) => { seen.push(side); return you; } } }), 1_500);
      // From behind, whichever way it is.
      expect(seen, `${facing} at ${yaw}`).toEqual(['up']);
    }
  });

  it('casts its shadow over you on the way, and none once it is down', () => {
    for (const perch of PERCHES) {
      const over = Array.from({ length: 60 }, (_, step) => legendShadow(step * 25, true, FOOT, perch)!).some((shadow) => Math.hypot(shadow.x - FOOT.x, shadow.y - FOOT.y) < shadow.wide);
      expect(over).toBe(true);
    }
    expect(legendShadow(legendLandsAt(true), true, FOOT, PERCHES[0])).toBeNull();
  });
});
