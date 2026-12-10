import { describe, expect, it } from 'vitest';
import { computeTouchLayout } from '../display/touchLayout';
import { CANOPY_BAND, CAPTION_BAND, FIGURE_BAND } from '../world/depths';
import { WASH_DEPTH } from './harbourNight';
import { drawnByTheScreen, harbourZoom, screenRectOnWorld, UPRIGHT_ZOOM, worldRectOnScreen } from './harbourZoom';

const ROOM = { hall: false };
const YARD = { hall: false };
const HALL = { hall: true };

describe('the harbour on a phone held upright', () => {
  it('is drawn twice over in a window taller than wide, rooms and yard alike, but never the hall', () => {
    for (const [width, height] of [
      [390, 844],
      [412, 915],
      [360, 740],
      [375, 667],
    ] as const) {
      expect(harbourZoom({ width, height }, ROOM)).toBe(UPRIGHT_ZOOM);
      expect(harbourZoom({ width, height }, YARD)).toBe(UPRIGHT_ZOOM);
      expect(harbourZoom({ width, height }, HALL)).toBe(1);
    }
  });

  it('asks the window, not the game screen: an SE held upright has a screen wider than tall over its pad', () => {
    const se = { width: 375, height: 667 };
    const { stage } = computeTouchLayout(se.width, se.height, 2, { top: 0, right: 0, bottom: 0, left: 0 });
    expect(stage.width).toBeGreaterThan(stage.height);
    expect(harbourZoom(se, YARD)).toBe(UPRIGHT_ZOOM);
  });

  it('is drawn as it always was on a desktop window and on a phone on its side, rooms and yard alike', () => {
    for (const [width, height] of [
      [1280, 720],
      [1366, 768],
      [800, 600],
      [844, 390],
      [740, 360],
      [667, 375],
    ] as const) {
      expect(harbourZoom({ width, height }, ROOM)).toBe(1);
      expect(harbourZoom({ width, height }, YARD)).toBe(1);
    }
  });

  it("draws what is fixed over the world at the screen's size, and leaves the night's wash under the captions to the world", () => {
    // The hint and a dialogue box: fixed, over the world.
    expect(drawnByTheScreen({ scrollFactorX: 0, scrollFactorY: 0, depth: CANOPY_BAND + 0.2 })).toBe(true);
    expect(drawnByTheScreen({ scrollFactorX: 0, scrollFactorY: 0, depth: 1000 })).toBe(true);
    // The night's wash: fixed, but under the captions and the figures.
    expect(WASH_DEPTH).toBeLessThan(CAPTION_BAND);
    expect(drawnByTheScreen({ scrollFactorX: 0, scrollFactorY: 0, depth: WASH_DEPTH })).toBe(false);
    // A figure, a caption, and anything with no scroll factor of its own.
    expect(drawnByTheScreen({ scrollFactorX: 1, scrollFactorY: 1, depth: FIGURE_BAND })).toBe(false);
    expect(drawnByTheScreen({ scrollFactorX: 1, scrollFactorY: 1, depth: CAPTION_BAND })).toBe(false);
    expect(drawnByTheScreen({})).toBe(false);
  });

  it('turns the screen into the world and back, whatever the zoom', () => {
    const view = { left: 40, top: 16 };
    const box = { x: 8, y: 300, width: 224, height: 48 };
    expect(screenRectOnWorld(box, view, 1)).toEqual({ x: 48, y: 316, width: 224, height: 48 });
    const onWorld = screenRectOnWorld(box, view, 2);
    expect(onWorld).toEqual({ x: 44, y: 166, width: 112, height: 24 });
    expect(worldRectOnScreen(onWorld, view, 2)).toEqual(box);
    expect(worldRectOnScreen({ x: 56, y: 32, width: 16, height: 16 }, view, 2)).toEqual({ x: 32, y: 32, width: 32, height: 32 });
  });
});
