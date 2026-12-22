import { describe, expect, it } from 'vitest';
import { BEAM_ARC, BEAM_SWEEP_MS, beamAngle, harbourWash, lightsAreOn, lightsAreOnFor, lightUnder, washFor } from './harbourLight';
import { findPortholes, findWindows, windowPanes } from './litWindows';

const at = (hour: number): Date => new Date(2026, 9, 25, hour, 30);

describe('the harbour by the clock', () => {
  it('is daylight from seven until six, warm at dusk and deep blue at night, as the house window is', () => {
    expect(harbourWash(at(12))).toBeNull();
    expect(lightsAreOn(at(12))).toBe(false);
    const dusk = harbourWash(at(19));
    const night = harbourWash(at(23));
    expect(dusk && night).toBeTruthy();
    expect(dusk!.alpha).toBeLessThan(night!.alpha);
    // Night reads as night at a glance (wave 1's playtest found 0.42 a teal
    // dusk), and the ground still shows through it. Names and figures are drawn
    // over the wash (`harbourNight.ts`), so it never touches them.
    expect(night!.alpha).toBeGreaterThanOrEqual(0.55);
    expect(night!.alpha).toBeLessThanOrEqual(0.7);
    expect(lightsAreOn(at(19))).toBe(true);
    expect(lightsAreOn(at(2))).toBe(true);
    expect(harbourWash(at(6))).toEqual(dusk);
  });

  it('is the same wash and the same lights for a light named as for an hour, so a raid at night is the harbour at night', () => {
    expect(washFor('day')).toBeNull();
    expect(washFor('dusk')).toEqual(harbourWash(at(19)));
    expect(washFor('night')).toEqual(harbourWash(at(23)));
    expect(lightsAreOnFor('day')).toBe(false);
    expect(lightsAreOnFor('dusk')).toBe(true);
    expect(lightsAreOnFor('night')).toBe(true);
  });

  it('knows the light a wash is of, for a fight handed the wash alone', () => {
    for (const light of ['day', 'dusk', 'night'] as const) {
      expect(lightUnder(washFor(light))).toBe(light);
    }
    // A raid written down and read back hands over a copy.
    expect(lightUnder({ ...washFor('dusk')! })).toBe('dusk');
  });

  it('swings the harbour light across the bay and back, never past its arc', () => {
    for (let ms = 0; ms < BEAM_SWEEP_MS * 2; ms += 97) {
      const angle = beamAngle(ms);
      expect(angle).toBeGreaterThanOrEqual(BEAM_ARC.from - 1e-9);
      expect(angle).toBeLessThanOrEqual(BEAM_ARC.to + 1e-9);
    }
    expect(beamAngle(0)).toBeCloseTo(beamAngle(BEAM_SWEEP_MS));
    expect(beamAngle(BEAM_SWEEP_MS / 2)).toBeCloseTo(BEAM_ARC.from);
  });
});

/** A width x height RGBA picture filled with `fill`, with `paint` rectangles laid on it. */
function picture(
  width: number,
  height: number,
  fill: readonly number[],
  paint: readonly { x: number; y: number; w: number; h: number; rgb: readonly number[] }[],
): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) pixels.set([...fill, 255], i * 4);
  for (const { x, y, w, h, rgb } of paint) {
    for (let py = y; py < y + h; py += 1) for (let px = x; px < x + w; px += 1) pixels.set([...rgb, 255], (py * width + px) * 4);
  }
  return pixels;
}

const GLASS = [152, 208, 248];
const WALL = [200, 216, 232].map((value) => value - 60);
const DARK = [16, 16, 24];

describe('which windows light', () => {
  it('finds a window-sized pane of glass, and reads a glint across it as the same window', () => {
    const pixels = picture(40, 30, WALL, [
      { x: 5, y: 5, w: 9, h: 6, rgb: GLASS },
      { x: 9, y: 5, w: 1, h: 6, rgb: [240, 240, 248] },
    ]);
    expect(findWindows(pixels, 40, 30)).toEqual([{ x: 5, y: 5, width: 9, height: 6 }]);
  });

  it('leaves a roof drawn in the same blue, and flowers smaller than a pane, dark', () => {
    const pixels = picture(80, 40, WALL, [
      { x: 0, y: 0, w: 70, h: 20, rgb: GLASS },
      { x: 5, y: 30, w: 4, h: 4, rgb: GLASS },
    ]);
    expect(findWindows(pixels, 80, 40)).toEqual([]);
  });

  it('reads a row of panes too narrow to be windows as one window of several, and lights only its panes', () => {
    // FireRed's three-pane window, on the terraced houses and THE BOUTIQUE:
    // panes four pixels wide, a white bar two wide between each.
    const pixels = picture(40, 30, WALL, [
      { x: 5, y: 5, w: 16, h: 7, rgb: [240, 240, 248] },
      { x: 5, y: 5, w: 4, h: 7, rgb: GLASS },
      { x: 11, y: 5, w: 4, h: 7, rgb: GLASS },
      { x: 17, y: 5, w: 4, h: 7, rgb: GLASS },
    ]);
    const [window, ...others] = findWindows(pixels, 40, 30);
    expect(others).toEqual([]);
    expect(window).toMatchObject({ x: 5, y: 5, width: 16, height: 7 });
    // The bars stay dark when it lights.
    expect(windowPanes(window)).toEqual([
      { x: 5, y: 5, width: 4, height: 7 },
      { x: 11, y: 5, width: 4, height: 7 },
      { x: 17, y: 5, width: 4, height: 7 },
    ]);
  });

  it('keeps a pair of glass doors two, and a row of blue flowers dark', () => {
    const doors = picture(40, 30, WALL, [
      { x: 5, y: 5, w: 6, h: 12, rgb: GLASS },
      { x: 13, y: 5, w: 6, h: 12, rgb: GLASS },
    ]);
    expect(findWindows(doors, 40, 30)).toEqual([
      { x: 5, y: 5, width: 6, height: 12 },
      { x: 13, y: 5, width: 6, height: 12 },
    ]);
    const flowers = picture(40, 30, WALL, [
      { x: 5, y: 5, w: 4, h: 4, rgb: GLASS },
      { x: 11, y: 5, w: 4, h: 4, rgb: GLASS },
      { x: 17, y: 5, w: 4, h: 4, rgb: GLASS },
    ]);
    expect(findWindows(flowers, 40, 30)).toEqual([]);
  });

  it('never lets a door and the step under it take in a window they are not near', () => {
    // The terraced house: its door's glass touches a pale step, and the box
    // round the two reaches the first pane of its window, which neither does.
    const pixels = picture(64, 64, WALL, [
      { x: 18, y: 50, w: 13, h: 7, rgb: GLASS },
      { x: 32, y: 58, w: 5, h: 3, rgb: GLASS },
      { x: 36, y: 47, w: 4, h: 7, rgb: GLASS },
      { x: 42, y: 47, w: 4, h: 7, rgb: GLASS },
      { x: 48, y: 47, w: 4, h: 7, rgb: GLASS },
    ]);
    expect(findWindows(pixels, 64, 64)).toMatchObject([{ x: 36, y: 47, width: 16, height: 7 }]);
  });

  it('finds a ship\'s portholes along its hull, and not the line round its edge', () => {
    const pixels = picture(40, 20, [208, 208, 232], [
      { x: 0, y: 0, w: 40, h: 1, rgb: DARK },
      { x: 5, y: 10, w: 2, h: 2, rgb: DARK },
      { x: 10, y: 10, w: 3, h: 2, rgb: DARK },
    ]);
    expect(findPortholes(pixels, 40, 20)).toEqual([
      { x: 5, y: 10, width: 2, height: 2 },
      { x: 10, y: 10, width: 3, height: 2 },
    ]);
  });
});
