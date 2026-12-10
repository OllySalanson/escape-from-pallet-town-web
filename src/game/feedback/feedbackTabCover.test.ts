import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH } from '../display/stage';
import { frameLayout } from '../display/stageFrame';
import { FEEDBACK_BOTTOM_MIN_HEIGHT, FEEDBACK_RIGHT_MIN_WIDTH, FEEDBACK_TAB_LENGTH, FEEDBACK_TAB_STRIP } from '../display/menuStage';
import { statusPlateLayout } from '../scenes/battlePresentation';
import { FIGHT_ON_SCREEN, markFightOnScreen, tabOverGame } from './feedbackTabCover';

const GAME = { width: 400, height: 256 };
const CANVAS = { left: 0, top: 0, width: 1200, height: 768 };

describe('the FEEDBACK tab over the game', () => {
  it('is the strip of the screen it covers, in game pixels, rounded outward', () => {
    expect(tabOverGame({ left: 1170, top: 328, width: 30, height: 112 }, CANVAS, GAME)).toEqual({
      x: 390,
      y: 109,
      width: 10,
      height: 38,
    });
  });

  it('is only the part over the canvas when the canvas is centred in a wider window', () => {
    const centred = { left: 100, top: 0, width: 1200, height: 768 };
    expect(tabOverGame({ left: 1290, top: 328, width: 30, height: 112 }, centred, GAME)).toEqual({
      x: 396,
      y: 109,
      width: 4,
      height: 38,
    });
  });

  it('covers nothing when it stands in the margin beside the canvas, or is not drawn', () => {
    const narrow = { left: 0, top: 0, width: 1200, height: 768 };
    expect(tabOverGame({ left: 1250, top: 328, width: 30, height: 112 }, narrow, GAME)).toBeNull();
    expect(tabOverGame(null, CANVAS, GAME)).toBeNull();
    expect(tabOverGame({ left: 0, top: 0, width: 0, height: 0 }, CANVAS, GAME)).toBeNull();
  });
});

describe('the FEEDBACK tab over a fight', () => {
  // 640x480: the game at 2x fills the window, and the tab stands on its right edge.
  const zoom = 2;
  const width = BASE_STAGE_WIDTH * zoom;
  const height = BASE_STAGE_HEIGHT * zoom;
  const css = readFileSync(new URL('../../style.css', import.meta.url), 'utf8');
  const fightRule = new RegExp(
    `@media \\(min-width: ${width}px\\) and \\(max-width: ${FEEDBACK_RIGHT_MIN_WIDTH - 1}px\\) and \\(min-height: ${height}px\\) and \\(max-height: ${FEEDBACK_BOTTOM_MIN_HEIGHT - 1}px\\) \\{\\s*body\\.${FIGHT_ON_SCREEN} \\.feedback-tab \\{\\s*top: (\\d+)px;`,
  );
  const canvas = { left: 0, top: 0, width, height };
  const game = { width: BASE_STAGE_WIDTH, height: BASE_STAGE_HEIGHT };
  const tabAt = (top: number) => tabOverGame({ left: width - FEEDBACK_TAB_STRIP, top, width: FEEDBACK_TAB_STRIP, height: FEEDBACK_TAB_LENGTH }, canvas, game)!;
  const meets = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  const plate = statusPlateLayout('player', 0, 1);

  it('stood on the player\'s HP plate half way down the edge', () => {
    expect(css).toMatch(new RegExp(`\\.feedback-tab \\{[^}]*top: calc\\(50% - ${FEEDBACK_TAB_LENGTH / 2}px\\);[^}]*height: ${FEEDBACK_TAB_LENGTH}px;`));
    expect(meets(tabAt(height / 2 - FEEDBACK_TAB_LENGTH / 2), plate)).toBe(true);
  });

  it('hangs a game pixel under SETTINGS and HELP in a fight, clear of the plate', () => {
    const top = Number(fightRule.exec(css)?.[1]);
    const { controls, controlsOver, unit } = frameLayout({
      viewportWidth: width,
      viewportHeight: height,
      canvas: { x: 0, y: 0, width, height },
      bar: null,
      unit: zoom,
      fullScreenButton: true,
      controlsButtons: true,
    });
    expect(controlsOver).toBe(true);
    expect(top).toBe(controls!.help.y + controls!.help.height + unit);
    expect(meets(tabAt(top), plate)).toBe(false);
  });

  it('marks the page for as long as the fight runs', () => {
    const classes = new Set<string>();
    const page = { body: { classList: { add: (name: string) => void classes.add(name), remove: (name: string) => void classes.delete(name) } } };
    const unmark = markFightOnScreen(page);
    expect([...classes]).toEqual([FIGHT_ON_SCREEN]);
    unmark();
    expect(classes.size).toBe(0);
  });
});
