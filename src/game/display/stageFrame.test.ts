import { describe, expect, it } from 'vitest';
import { BELT_BUTTON, frameLayout, RING, type FrameInput } from './stageFrame';

const window = (overrides: Partial<FrameInput>): FrameInput => ({
  viewportWidth: 1920,
  viewportHeight: 1080,
  canvas: { x: 160, y: 0, width: 1600, height: 960 },
  bar: { x: 160, y: 968, width: 1600, height: 108 },
  unit: 4,
  fullScreenButton: false,
  ...overrides,
});

describe('the frame round the game', () => {
  it('rings the game and the bar under it as one screen', () => {
    const layout = frameLayout(window({}));
    expect(layout.screen).toEqual({ x: 160, y: 0, width: 1600, height: 1076 });
  });

  it('counts its lattice from the game\'s corner, so the dots sit on the game\'s grid', () => {
    expect(frameLayout(window({})).origin).toEqual({ x: 160, y: 0 });
  });

  it('runs the belt through both margins at the game\'s middle, on its grid, with a button centred in each', () => {
    const { belt, unit } = frameLayout(window({}));
    expect(belt).not.toBeNull();
    expect((belt!.y + unit) % unit).toBe(0);
    expect(belt!.y).toBe(476);
    const [left, right] = belt!.buttons;
    expect(left.width).toBe(BELT_BUTTON * 4);
    // Centred in the 148 pixels left of the ring, and in the right less the FEEDBACK tab's strip.
    expect(left.x + left.width / 2).toBeCloseTo((160 - RING * 4) / 2, -1);
    expect(right.x).toBeGreaterThan(1760 + RING * 4);
    expect(right.x + right.width).toBeLessThan(1920 - 32);
  });

  it('gives a thin margin only the ring: no belt, no studs', () => {
    const layout = frameLayout(window({ viewportWidth: 1280, viewportHeight: 800, canvas: { x: 40, y: 0, width: 1200, height: 720 }, bar: null, unit: 3 }));
    expect(layout.belt).toBeNull();
    expect(layout.studs).toEqual([]);
  });

  it('studs the ring\'s corners only where there is room for them all round', () => {
    const roomy = frameLayout(window({ viewportHeight: 1200, canvas: { x: 160, y: 60, width: 1600, height: 960 }, bar: null }));
    expect(roomy.studs).toHaveLength(4);
    expect(frameLayout(window({})).studs).toEqual([]);
  });

  it('keeps the belt\'s left button clear of a controls bar stood up beside the game', () => {
    const column = { x: 224, y: 0, width: 288, height: 1440 };
    const { belt } = frameLayout(window({ viewportWidth: 3440, viewportHeight: 1440, canvas: { x: 520, y: 0, width: 2400, height: 1440 }, bar: null, column, unit: 6 }));
    const [left] = belt!.buttons;
    expect(left.x + left.width).toBeLessThanOrEqual(column.x);
    expect(left.x).toBeGreaterThanOrEqual(0);
  });

  it('draws no ornament round the touch pad', () => {
    const layout = frameLayout(window({ ornaments: false, viewportHeight: 1200, canvas: { x: 160, y: 60, width: 1600, height: 960 }, bar: null }));
    expect(layout.belt).toBeNull();
    expect(layout.studs).toEqual([]);
  });

  it('holds the FULL SCREEN button top right, clear of the ring and the window, when asked and there is room', () => {
    const { button } = frameLayout(window({ viewportWidth: 2560, viewportHeight: 1440, canvas: { x: 80, y: 0, width: 2400, height: 1440 }, bar: null, unit: 6, fullScreenButton: true }));
    expect(button).not.toBeNull();
    expect(button!.x).toBeGreaterThanOrEqual(2480 + RING * 6);
    expect(button!.x + button!.width).toBeLessThanOrEqual(2560);
    expect(button!.width).toBeGreaterThanOrEqual(32);
    expect(button!.width % 6).toBe(0);
  });

  it('never squeezes the button into a margin too thin for it', () => {
    const { button } = frameLayout(window({ viewportWidth: 1216, viewportHeight: 720, canvas: { x: 8, y: 0, width: 1200, height: 720 }, bar: null, unit: 3, fullScreenButton: true }));
    expect(button).toBeNull();
  });

  // At 1280x720 and 1366x768 the controls bar has no room, and these were the
  // only way to SETTINGS and HELP: a desktop player there could reach neither.
  it.each([
    ['1280x720', 1280, 720, { x: 40, y: 0, width: 1200, height: 720 }],
    ['1366x768', 1366, 768, { x: 83, y: 0, width: 1200, height: 768 }],
    ['2560x1440', 2560, 1440, { x: 80, y: 0, width: 2400, height: 1440 }],
  ])('stands SETTINGS and HELP under FULL SCREEN at %s, above the FEEDBACK tab', (_, viewportWidth, viewportHeight, canvas) => {
    const unit = canvas.height / 240 === 6 ? 6 : 3;
    const { button, controls } = frameLayout(window({ viewportWidth, viewportHeight, canvas, bar: null, unit, fullScreenButton: true, controlsButtons: true }));
    expect(button).not.toBeNull();
    expect(controls).not.toBeNull();
    const column = [button!, controls!.settings, controls!.help];
    for (const [index, box] of column.entries()) {
      expect(box.x).toBeGreaterThanOrEqual(canvas.x + canvas.width + RING * unit);
      expect(box.x + box.width).toBeLessThanOrEqual(viewportWidth);
      expect(box.width).toBeGreaterThanOrEqual(24);
      expect(box.width % unit).toBe(0);
      if (index > 0) {
        expect(box.x).toBe(column[0].x);
        expect(box.y).toBe(column[index - 1].y + box.height + unit);
      }
    }
    // The tab stands at the middle of the right edge, 112 pixels tall.
    expect(controls!.help.y + controls!.help.height).toBeLessThanOrEqual(viewportHeight / 2 - 56);
  });

  // At 915x412 the game stands at 1x, 400x256 in the middle of the window,
  // with 250 pixels of margin each side and no controls bar.
  it('stands the column in a 1x window, big enough to hit, from the window\'s top when the game is stood lower', () => {
    const canvas = { x: 257, y: 78, width: 400, height: 256 };
    const { button, controls } = frameLayout(window({ viewportWidth: 915, viewportHeight: 412, canvas, bar: null, unit: 1, fullScreenButton: true, controlsButtons: true }));
    expect(button).not.toBeNull();
    expect(controls).not.toBeNull();
    for (const box of [button!, controls!.settings, controls!.help]) {
      expect(box.width).toBeGreaterThanOrEqual(24);
      expect(box.x).toBeGreaterThanOrEqual(canvas.x + canvas.width + RING);
      expect(box.x + box.width).toBeLessThanOrEqual(915);
    }
    expect(button!.y).toBeLessThan(canvas.y);
    expect(controls!.help.y + controls!.help.height).toBeLessThanOrEqual(412 / 2 - 56);
  });

  it('holds SETTINGS and HELP at the top where the browser has no full screen', () => {
    const { button, controls } = frameLayout(window({ viewportWidth: 1366, viewportHeight: 768, canvas: { x: 83, y: 0, width: 1200, height: 768 }, bar: null, unit: 3, controlsButtons: true }));
    expect(button).toBeNull();
    expect(controls!.settings.y).toBe(3);
  });

  // A narrow browser window held with a mouse: the game fills the width at 1x
  // with no margin beside it, and 180 pixels over it.
  it('stands the buttons in a row over the game\'s top-right corner where there is no margin beside it', () => {
    const canvas = { x: 0, y: 180, width: 390, height: 480 };
    const { button, controls } = frameLayout(window({ viewportWidth: 390, viewportHeight: 844, canvas, bar: null, unit: 1, fullScreenButton: true, controlsButtons: true }));
    const row = [button!, controls!.settings, controls!.help];
    for (const box of row) {
      expect(box.width).toBeGreaterThanOrEqual(24);
      expect(box.x).toBeGreaterThanOrEqual(1);
      expect(box.x + box.width).toBeLessThanOrEqual(389);
      expect(box.y + box.height).toBe(canvas.y - RING - 1);
    }
    expect(row.map((box) => box.x)).toEqual([...row.map((box) => box.x)].sort((a, b) => a - b));
    expect(controls!.help.x + controls!.help.width).toBe(389);
    expect(controls!.settings.x + controls!.settings.width).toBe(controls!.help.x - 1);
  });

  it('has no SETTINGS or HELP where there is no margin for them', () => {
    const { controls } = frameLayout(window({ viewportWidth: 1216, viewportHeight: 720, canvas: { x: 8, y: 0, width: 1200, height: 720 }, bar: null, unit: 3, controlsButtons: true }));
    expect(controls).toBeNull();
    expect(frameLayout(window({})).controls).toBeNull();
  });

  it('has no button when not asked: the bar holds the tile', () => {
    expect(frameLayout(window({ fullScreenButton: false })).button).toBeNull();
  });
});
