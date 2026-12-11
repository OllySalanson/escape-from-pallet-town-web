import { describe, expect, it } from 'vitest';
import {
  BASE_STAGE_HEIGHT,
  BASE_STAGE_WIDTH,
  MAX_STAGE_HEIGHT,
  MAX_STAGE_WIDTH,
  MAX_STAGE_ZOOM,
  MAX_UPRIGHT_STAGE_HEIGHT,
  MIN_STAGE_ZOOM,
  baseCompositionOffset,
  computeStage,
  fractionalRatioZoom,
  onDevicePixel,
  phonePixelZoom,
} from './stage';

const VIEWPORTS = [
  [640, 480],
  [800, 600],
  [1024, 700],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1600, 900],
  [1920, 1080],
  [2560, 1440],
  [3840, 2160],
] as const;

describe('fitting the game screen to a window', () => {
  it('always draws whole pixels', () => {
    for (const [width, height] of VIEWPORTS) {
      const stage = computeStage(width, height);
      expect(Number.isInteger(stage.zoom)).toBe(true);
      expect(stage.zoom).toBeGreaterThanOrEqual(MIN_STAGE_ZOOM);
      expect(stage.zoom).toBeLessThanOrEqual(MAX_STAGE_ZOOM);
    }
  });

  it('never asks a scene to compose into less than the authored screen', () => {
    for (const [width, height] of VIEWPORTS) {
      const stage = computeStage(width, height);
      expect(stage.width).toBeGreaterThanOrEqual(BASE_STAGE_WIDTH);
      expect(stage.height).toBeGreaterThanOrEqual(BASE_STAGE_HEIGHT);
      expect(stage.width).toBeLessThanOrEqual(MAX_STAGE_WIDTH);
      expect(stage.height).toBeLessThanOrEqual(MAX_STAGE_HEIGHT);
    }
  });

  it('fits inside the window at every size that can hold the base screen', () => {
    for (const [width, height] of VIEWPORTS) {
      const stage = computeStage(width, height);
      expect(stage.width * stage.zoom).toBeLessThanOrEqual(width);
      expect(stage.height * stage.zoom).toBeLessThanOrEqual(height);
    }
  });

  it('uses a large display instead of parking a small screen in the middle of it', () => {
    // The shipped behaviour before this: a 960x720 canvas whatever the window,
    // which is a third of a 1080p browser and an eighth of a 1440p one.
    const cases: readonly (readonly [number, number, number])[] = [
      [1440, 900, 0.6],
      [1920, 1080, 0.7],
      [2560, 1440, 0.9],
    ];
    for (const [width, height, minimumShare] of cases) {
      const stage = computeStage(width, height);
      const share = (stage.width * stage.zoom * stage.height * stage.zoom) / (width * height);
      expect(share).toBeGreaterThan(minimumShare);
      expect(stage.width * stage.zoom).toBeGreaterThan(960);
    }
  });

  it('fits a window too small for 2x whole, at 1x, so nothing has to squeeze the canvas', () => {
    for (const [width, height] of [[390, 844], [844, 390], [480, 320], [639, 480], [640, 479]]) {
      const stage = computeStage(width, height);
      expect(stage.zoom, `${width}x${height}`).toBe(MIN_STAGE_ZOOM);
      expect(stage.width * stage.zoom, `${width}x${height} width`).toBeLessThanOrEqual(width);
      expect(stage.height * stage.zoom, `${width}x${height} height`).toBeLessThanOrEqual(height);
    }
    expect(computeStage(640, 480)).toEqual({ width: BASE_STAGE_WIDTH, height: BASE_STAGE_HEIGHT, zoom: 2 });
  });

  it('centres the authored composition on whole pixels', () => {
    for (const [width, height] of VIEWPORTS) {
      const offset = baseCompositionOffset(computeStage(width, height));
      expect(Number.isInteger(offset.x)).toBe(true);
      expect(Number.isInteger(offset.y)).toBe(true);
      expect(offset.x).toBeGreaterThanOrEqual(0);
      expect(offset.y).toBeGreaterThanOrEqual(0);
    }
  });

  it('zooms a phone in its own pixels: whole device pixels, larger than 1x, and still inside the window', () => {
    // [css width, css height, devicePixelRatio, device pixels a game pixel]
    const phones: readonly (readonly [number, number, number, number])[] = [
      [412, 915, 2.625, 3],
      [915, 412, 2.625, 4],
      [390, 844, 3, 3],
      [844, 390, 3, 4],
      [375, 667, 2, 2],
      [360, 800, 3, 3],
    ];
    for (const [width, height, ratio, devicePerPixel] of phones) {
      const stage = computeStage(width, height, ratio);
      const label = `${width}x${height}@${ratio}`;
      expect(stage.zoom * ratio, label).toBeCloseTo(devicePerPixel, 9);
      expect(stage.zoom, label).toBeGreaterThanOrEqual(1);
      expect(stage.width * stage.zoom, label).toBeLessThanOrEqual(width + 1e-9);
      expect(stage.height * stage.zoom, label).toBeLessThanOrEqual(height + 1e-9);
      expect(stage.width, label).toBeGreaterThanOrEqual(BASE_STAGE_WIDTH);
      expect(stage.height, label).toBeGreaterThanOrEqual(BASE_STAGE_HEIGHT);
    }
  });

  it('leaves every window at a whole ratio, and every screen of ratio 1, exactly as it was', () => {
    for (const [width, height] of VIEWPORTS) {
      expect(computeStage(width, height, 2)).toEqual(computeStage(width, height));
      expect(computeStage(width, height, 3)).toEqual(computeStage(width, height));
    }
    expect(computeStage(390, 844, 1)).toEqual(computeStage(390, 844));
    expect(computeStage(1366, 643, 1)).toEqual({ width: 400, height: 256, zoom: 2 });
    expect(phonePixelZoom(400, 300, 1, 320, 240, 2)).toBeUndefined();
    expect(fractionalRatioZoom(1536, 730, 2, BASE_STAGE_WIDTH, BASE_STAGE_HEIGHT, MAX_STAGE_ZOOM)).toBeUndefined();
  });

  it('draws a window on a screen whose ratio is not whole in whole device pixels, as large as it fits', () => {
    // The laptop look, 10 Dec 2026: a 1920x1080 laptop at Windows' 125% leaves
    // a page of about 1536x730, where 3x in CSS pixels was 3.75 of the screen's
    // own - every fourth column of the art a pixel narrower - and is now 3.
    expect(computeStage(1536, 730, 1.25)).toEqual({ width: 400, height: 256, zoom: 2.4 });
    for (const [width, height] of VIEWPORTS) {
      for (const ratio of [1.25, 1.5, 1.75, 1.1, 0.9, 2.25]) {
        const label = `${width}x${height}@${ratio}`;
        const stage = computeStage(width, height, ratio);
        const devicePerPixel = stage.zoom * ratio;
        expect(devicePerPixel, label).toBeCloseTo(Math.round(devicePerPixel), 9);
        expect(stage.width * stage.zoom, label).toBeLessThanOrEqual(width + 1e-9);
        expect(stage.height * stage.zoom, label).toBeLessThanOrEqual(height + 1e-9);
        expect(stage.width, label).toBeGreaterThanOrEqual(BASE_STAGE_WIDTH);
        expect(stage.height, label).toBeGreaterThanOrEqual(BASE_STAGE_HEIGHT);
        // Never smaller than the CSS zoom it replaces, rounded down to whole device pixels.
        const css = computeStage(width, height);
        expect(Math.round(devicePerPixel), label).toBeGreaterThanOrEqual(Math.floor(css.zoom * ratio + 1e-9));
        expect(stage.zoom, label).toBeLessThanOrEqual(MAX_STAGE_ZOOM);
      }
    }
  });

  it('never draws a phone smaller than 1x to keep whole device pixels', () => {
    // 330 CSS pixels at 2.625 is 866 device pixels: two a game pixel would be
    // 0.76 CSS pixels, smaller than the 1x it had.
    expect(phonePixelZoom(330, 700, 2.625, 320, 240, 2)).toBeUndefined();
    expect(computeStage(330, 700, 2.625).zoom).toBe(1);
  });

  it('spends an upright phone\'s height on world, up to 30 tiles down', () => {
    // The room a 412x915 phone leaves the game over its pad (`touchLayout.ts`).
    const upright = computeStage(412, 610, 2.625);
    expect(upright).toEqual({ width: 360, height: MAX_UPRIGHT_STAGE_HEIGHT, zoom: 3 / 2.625 });
    expect(MAX_UPRIGHT_STAGE_HEIGHT).toBe(30 * 16);
    // A tall desktop window grows down too, and never past the same bound.
    expect(computeStage(700, 1000).height).toBe(MAX_UPRIGHT_STAGE_HEIGHT);
    expect(computeStage(700, 600).height).toBe(MAX_STAGE_HEIGHT);
    // On its side the phone keeps the bound it had.
    expect(computeStage(915, 412, 2.625).height).toBeLessThanOrEqual(MAX_STAGE_HEIGHT);
  });

  it('places a corner on a whole device pixel', () => {
    expect(onDevicePixel(10.3, 2.625) * 2.625).toBeCloseTo(27, 9);
    expect(onDevicePixel(7.5, 1)).toBe(7);
  });
});

/**
 * The 10 Dec playtest, fault 7: a window 300 wide held a canvas 320 wide, its
 * box 20 pixels off the side and the picture squeezed across but not down.
 */
describe('a window too small for the game at 1x', () => {
  it.each([
    [300, 700, 1],
    [300, 700, 2],
    [240, 200, 1],
    [400, 200, 1],
    [319, 239, 1],
  ])('draws the whole game inside a %ix%i window at ratio %i, the same size both ways', (width, height, ratio) => {
    const stage = computeStage(width, height, ratio, height > width, true);
    expect(stage.zoom).toBeLessThan(1);
    expect(stage.width).toBeGreaterThanOrEqual(BASE_STAGE_WIDTH);
    expect(stage.height).toBeGreaterThanOrEqual(BASE_STAGE_HEIGHT);
    expect(stage.width * stage.zoom).toBeLessThanOrEqual(width);
    expect(stage.height * stage.zoom).toBeLessThanOrEqual(height);
  });

  it('fills the window it can, rather than shrinking further than it has to', () => {
    // 300 wide: a game pixel is 300/320 of a CSS pixel, and the upright room below grows the screen down.
    expect(computeStage(300, 700, 1, true, true)).toEqual({ width: 320, height: 480, zoom: 300 / 320 });
  });

  it('leaves every window that holds 1x as it was', () => {
    for (const [width, height] of [[320, 240], [400, 256], [640, 480], [1280, 800]] as const) {
      expect(computeStage(width, height, 1, height > width, true)).toEqual(computeStage(width, height, 1));
    }
  });

  it('is asked for only by the desk: a room round the touch pad a pixel short stays at 1x', () => {
    expect(computeStage(319, 256, 2, false).zoom).toBe(1);
  });
});
