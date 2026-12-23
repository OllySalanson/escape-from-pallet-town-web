import { describe, expect, it } from 'vitest';
import { BEAM_ARC, BEAM_SWEEP_MS, beamAngle, harbourWash, lightsAreOn, lightsAreOnFor, lightUnder, tintInLight, washBlend, washedStrength, washFor, type HarbourWash } from './harbourLight';
import { findPortholes, findWindows, windowPanes } from './litWindows';

const at = (hour: number): Date => new Date(2026, 9, 25, hour, 30);

describe('the harbour by the clock', () => {
  it('is daylight from seven until six, a soft purple at dusk and deep blue at night, as the house window is', () => {
    expect(harbourWash(at(12))).toBeNull();
    expect(lightsAreOn(at(12))).toBe(false);
    const dusk = harbourWash(at(19));
    const night = harbourWash(at(23));
    expect(dusk && night).toBeTruthy();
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

  /** How light a colour is to the eye under a wash, of 255. */
  const seen = (colour: number, wash: HarbourWash | null): number =>
    [[16, 0.3], [8, 0.59], [0, 0.11]].reduce((sum, [shift, share]) => sum + share * (wash ? washedStrength((colour >> shift) & 0xff, wash, shift) : (colour >> shift) & 0xff), 0);
  const GROUND = { paving: 0xd8d8e0, grass: 0x70c8a0, sand: 0xe0c078 };

  it('is evening at a glance at dusk, and nowhere near as dark as the night', () => {
    const [dusk, night] = [washFor('dusk'), washFor('night')];
    for (const [name, colour] of Object.entries(GROUND)) {
      expect(seen(colour, dusk), name).toBeLessThan(seen(colour, null) * 0.8);
      expect(seen(colour, dusk), name).toBeGreaterThan(seen(colour, null) * 0.65);
      expect(seen(colour, dusk), name).toBeGreaterThan(seen(colour, night) * 1.5);
    }
    // White stone goes purple, and grass is still grass.
    const at = (colour: number): number[] => [16, 8, 0].map((shift) => washedStrength((colour >> shift) & 0xff, dusk!, shift));
    const [red, green, blue] = at(0xffffff);
    expect(red).toBeGreaterThan(blue);
    expect(blue).toBeGreaterThan(green);
    // As much blue as red, or near it: a hunter's look is red, and is seen on this stone.
    expect(blue / red).toBeGreaterThan(0.9);
    expect(at(GROUND.grass)[1]).toBeGreaterThan(at(GROUND.grass)[0]);
  });

  it('is a light at dusk, which darkens nothing already black, and a film of colour at night', () => {
    const [dusk, night] = [washFor('dusk')!, washFor('night')!];
    expect([washBlend(dusk), washBlend(night)]).toEqual(['MULTIPLY', 'NORMAL']);
    expect([washedStrength(0, dusk, 16), washedStrength(255, dusk, 16)]).toEqual([0, (dusk.colour >> 16) & 0xff]);
    expect(washedStrength(0, night, 0)).toBeGreaterThan(0);
    // A tree top is drawn in the light itself: the colour the ground beside it is laid under.
    expect(tintInLight(0xffffff, dusk)).toBe(dusk.colour);
    expect(tintInLight(0x000000, dusk)).toBe(0);
    // Half of it, as the stones BRUNO throws up are nearer and have less of it on them.
    expect(washedStrength(200, { ...dusk, alpha: 0.5 }, 8)).toBeCloseTo(100 + (100 * ((dusk.colour >> 8) & 0xff)) / 255);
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
