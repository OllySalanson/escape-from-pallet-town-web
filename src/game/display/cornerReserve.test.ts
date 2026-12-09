import { describe, expect, it } from 'vitest';
import { cornerInsetTop } from './cornerReserve';
import { computeMenuStage } from './menuStage';
import { cornerTaken, frameLayout, type FrameInput } from './stageFrame';

/** A window with no margin for SETTINGS and HELP, so they stand over the game's corner. */
const noMargin = (viewportWidth: number, viewportHeight: number, canvas: FrameInput['canvas'], unit: number): FrameInput => ({
  viewportWidth,
  viewportHeight,
  canvas,
  bar: null,
  unit,
  fullScreenButton: false,
  controlsButtons: true,
});

describe("the Raid Arena rim's card under SETTINGS and HELP (`cornerInsetTop`)", () => {
  // The first session's look, 9 Dec 2026: at 1200x768 the card's screen began
  // 18 pixels down, counted in the menus' pixel (2) where the buttons are drawn
  // in the game's (3) and reach 27, so its top line ran through both.
  it.each([
    ['1024x768', noMargin(1024, 768, { x: 2, y: 0, width: 1020, height: 768 }, 3)],
    ['1200x768', noMargin(1200, 768, { x: 2, y: 0, width: 1164, height: 768 }, 3)],
    ['1280x960', noMargin(1280, 960, { x: 0, y: 0, width: 1280, height: 960 }, 4)],
  ])('stands a game pixel clear of the buttons at %s, whatever the menus\' own pixel is', (_size, input) => {
    const layout = frameLayout(input);
    const help = layout.controls!.help;
    expect(layout.controlsOver).toBe(true);
    for (const layerTop of [0, 12]) {
      const top = layerTop + cornerInsetTop(cornerTaken(layout), input.canvas.y, input.unit, layerTop);
      expect(top).toBe(help.y + help.height + input.unit);
    }
  });

  it('is measured in the game\'s pixel where the menus\' differs, as it does at 1200x768', () => {
    expect(computeMenuStage(1200, 768, 1).scale).toBe(2);
    expect(cornerInsetTop(9, 0, 3, 0)).toBe(30);
  });

  it('is nothing where no buttons stand over the game, and never above the layer', () => {
    expect(cornerInsetTop(0, 0, 3, 0)).toBe(0);
    expect(cornerInsetTop(9, 0, 3, 40)).toBe(0);
  });
});
