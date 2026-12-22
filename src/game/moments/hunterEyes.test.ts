import { describe, expect, it } from 'vitest';
import { HUNTER_ALERT_MS } from '../world/hunterPack';
import { LookPainter, heartBeats, lookCamera, lookMs, sideSeen, type LookKit, type Standing } from './hunterEyes';
import type { Inked } from './inks';
import { LandPainter } from './landPaint';
import { standLandUp, type LandSource, type StandingThing } from './landStanding';

const SCREEN = { width: 160, height: 90 };
const SIZE = 56;
const layer = (value: number) => ({ tiles: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => value)), flips: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => false)) }) as never;
const LAND = standLandUp(
  {
    outdoors: { x: 0, y: 0, width: SIZE, height: SIZE }, layers: { ground: layer(1), overlay: layer(-1), detail: layer(-1) },
    terrain: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => 'grass')), planted: [], underTheWood: 0xff204020,
  } as unknown as LandSource,
  0, 0, SIZE, SIZE, () => new Uint32Array(256).fill(0xff80c080),
);

const figure = (ink: number): Inked => ({ width: 16, height: 24, inks: new Uint32Array(384).fill(ink) });
const YOU = 0xff0000ff;
const HUNTER = 0xffff0000;
const standing = (x: number, y: number, ink: number): Standing => ({ foot: { x, y }, facing: 'up', from: () => figure(ink) });
const kit = (more: Partial<LookKit> = {}): LookKit => ({ screen: SCREEN, whole: true, land: LAND, sky: 'day', hunter: standing(328, 448, HUNTER), you: standing(440, 448, YOU), partner: null, others: [], ...more });
const MIDDLE = { x: 440, y: 440 };
const count = (inks: Uint32Array, ink: number): number => inks.filter((each) => each === ink).length;
const painted = (of: LookKit, ms: number): Uint32Array => {
  const inks = new Uint32Array(SCREEN.width * SCREEN.height);
  new LookPainter(of).paint(inks, ms, MIDDLE);
  return inks;
};

describe('through the hunter’s eyes', () => {
  it('is under three seconds, and shorter once it has been seen a few times', () => {
    expect(lookMs(true)).toBeLessThan(3_000);
    expect(lookMs(false)).toBeLessThan(lookMs(true));
    // Longer than their own beat before they run, which is why the raid waits for it.
    expect(lookMs(false)).toBeGreaterThan(HUNTER_ALERT_MS);
  });

  it('beats their heart once each time it is due, however long a frame is', () => {
    let beats = 0;
    for (let ms = 0; ms < lookMs(true); ms += 100) {
      beats += heartBeats(true, ms, ms + 100);
    }
    expect(beats).toBe(4);
    expect(heartBeats(true, 0, lookMs(true))).toBe(4);
  });

  it('comes down behind them with you in front of them, whichever way that is', () => {
    const painter = new LandPainter(SCREEN, LAND, 'day');
    for (const [dx, dy] of [[0, -96], [0, 96], [96, 0], [-96, 0], [80, 48]]) {
      const hunter = { x: 440, y: 440 };
      const you = { x: hunter.x + dx, y: hunter.y + dy };
      const { camera, down } = lookCamera(900, true, you, hunter, you, SCREEN);
      const [them, me] = [painter.seen(camera, hunter)!, painter.seen(camera, you)!];
      expect(down).toBe(1);
      expect(them.away).toBeLessThan(me.away);
      expect(them.scale).toBeGreaterThan(me.scale);
      expect(me.x).toBeGreaterThan(0);
      expect(me.x).toBeLessThan(SCREEN.width);
      expect(me.y).toBeLessThan(SCREEN.height);
    }
  });

  it('starts on the raid’s own map, everybody in their place', () => {
    const inks = painted(kit(), 0);
    // The player's own picture, whole, with its foot where the raid has it.
    expect(count(inks, YOU)).toBe(16 * 24);
    expect(inks[(45 + 8 - 1) * SCREEN.width + 80]).toBe(YOU);
    expect(inks[(45 + 8) * SCREEN.width + 80]).not.toBe(YOU);
  });

  it('sees you whole past anything that stands between', () => {
    const wall: Inked = { width: 16, height: 64, inks: new Uint32Array(1024).fill(0xff404040) };
    const things: StandingThing[] = [380, 396].map((x) => ({ picture: wall, x, y: 440, wide: 16, deep: 16 }));
    const clear = painted(kit(), 950);
    const walled = painted(kit({ land: { ...LAND, things } }), 950);
    expect(count(clear, YOU)).toBeGreaterThan(0);
    expect(count(walled, YOU)).toBe(count(clear, YOU));
  });

  it('knows which side of somebody it is looking at', () => {
    expect(sideSeen('right', Math.PI / 2)).toBe('up');
    expect(sideSeen('left', Math.PI / 2)).toBe('down');
    expect(sideSeen('down', 0)).toBe('down');
    expect(sideSeen('up', Math.PI)).toBe('down');
    expect(sideSeen('up', Math.PI / 2)).toBe('left');
  });
});
