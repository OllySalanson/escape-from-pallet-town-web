import { describe, expect, it } from 'vitest';
import { MENU_MIN_WIDTH } from './menuStage';
import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH } from './stage';
import { PANEL_GROW_MOST, battleDepth, rowButton } from '../scenes/battlePresentation';
import { FINGERTIP, LEAST_SIDEWAYS_PAD_SCALE, LOW_STAGE_HEIGHT, MAX_PAD_SCALE, MIN_PAD_SCALE, OK_DIAMETER_SHARE, PAD, TRAY_ROWS, computeTouchLayout, type Rect } from './touchLayout';

/** [css width, css height, devicePixelRatio] */
const PHONES: readonly (readonly [number, number, number])[] = [
  [412, 915, 2.625],
  [915, 412, 2.625],
  [915, 360, 2.625],
  // A 360x740 Android on its side, with Chrome's bar and without (the phone hunt, 6 Dec 2026).
  [740, 360, 3],
  [740, 304, 3],
  [390, 844, 3],
  [844, 390, 3],
  [375, 667, 2],
  [667, 375, 2],
  [360, 640, 3],
  // The narrowest phone held upright: an iPhone SE of 2016, or Android at its largest display size.
  [320, 568, 2],
  [640, 360, 3],
  // The narrowest phone on its side: an iPhone SE of 2016 (the phone hunt, 6 Dec 2026).
  [568, 320, 2],
  [820, 1180, 2],
  [1180, 820, 2],
  [1280, 800, 1],
];

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const inside = (inner: Rect, width: number, height: number): boolean =>
  inner.x >= 0 && inner.y >= 0 && inner.x + inner.width <= width + 1e-6 && inner.y + inner.height <= height + 1e-6;

describe('laying a touch screen out round the pad', () => {
  it.each(PHONES)('never puts a thumb over the game, or anything off the screen, at %ix%i', (width, height, ratio) => {
    const layout = computeTouchLayout(width, height, ratio);
    const controls = [layout.dpad, layout.buttons, ...layout.trays, layout.system];
    for (const box of [layout.canvas, ...controls]) {
      expect(inside(box, width, height), JSON.stringify(box)).toBe(true);
    }
    for (const box of controls) {
      expect(overlaps(box, layout.canvas), JSON.stringify(box)).toBe(false);
    }
    expect(overlaps(layout.dpad, layout.buttons)).toBe(false);
    for (const tray of layout.trays) {
      expect(overlaps(tray, layout.buttons)).toBe(false);
      expect(overlaps(tray, layout.dpad)).toBe(false);
      expect(overlaps(tray, layout.system)).toBe(false);
      // Room for at least one row of the screen's keys.
      expect(tray.height).toBeGreaterThanOrEqual(48 * MIN_PAD_SCALE);
    }
  });

  it.each(PHONES)('gives the game at least its smallest screen, and the menus room clear of the pad, at %ix%i', (width, height, ratio) => {
    const layout = computeTouchLayout(width, height, ratio);
    expect(layout.stage.width).toBeGreaterThanOrEqual(BASE_STAGE_WIDTH);
    expect(layout.stage.height).toBeGreaterThanOrEqual(BASE_STAGE_HEIGHT);
    expect(layout.canvas.width).toBeCloseTo(layout.stage.width * layout.stage.zoom, 6);
    for (const control of [layout.dpad, layout.buttons, ...layout.trays]) {
      expect(overlaps(layout.menus, control), JSON.stringify(control)).toBe(false);
    }
    expect(layout.padScale).toBeGreaterThanOrEqual(layout.orientation === 'landscape' ? LEAST_SIDEWAYS_PAD_SCALE : MIN_PAD_SCALE);
    expect(layout.padScale).toBeLessThanOrEqual(MAX_PAD_SCALE);
    // OK is always a fingertip wide.
    expect(layout.buttons.height * OK_DIAMETER_SHARE).toBeGreaterThanOrEqual(FINGERTIP - 1e-6);
  });

  it('shrinks the pad under its floor on its side only where the columns would not otherwise fit', () => {
    for (const [width, height, ratio] of PHONES) {
      const layout = computeTouchLayout(width, height, ratio);
      if (layout.padScale < MIN_PAD_SCALE) {
        expect([width, height]).toEqual([568, 320]);
      }
    }
    expect(computeTouchLayout(568, 320, 2).padScale).toBeLessThan(MIN_PAD_SCALE);
    expect(PAD.buttonsHeight * LEAST_SIDEWAYS_PAD_SCALE * OK_DIAMETER_SHARE).toBeCloseTo(FINGERTIP, 6);
  });

  it.each(PHONES)('gives a menu the width every screen is laid out for, inside the window, at %ix%i', (width, height, ratio) => {
    const { menus } = computeTouchLayout(width, height, ratio);
    expect(menus.width).toBeGreaterThanOrEqual(MENU_MIN_WIDTH);
    expect(inside(menus, width, height), JSON.stringify(menus)).toBe(true);
  });

  it('places the canvas on whole device pixels', () => {
    for (const [width, height, ratio] of PHONES) {
      const { canvas } = computeTouchLayout(width, height, ratio);
      expect(Math.abs(canvas.x * ratio - Math.round(canvas.x * ratio))).toBeLessThan(1e-6);
      expect(Math.abs(canvas.y * ratio - Math.round(canvas.y * ratio))).toBeLessThan(1e-6);
    }
  });

  it('is a Game Boy upright and a Game Boy Advance on its side', () => {
    const upright = computeTouchLayout(412, 915, 2.625);
    expect(upright.orientation).toBe('portrait');
    expect(upright.dpad.y).toBeGreaterThan(upright.canvas.y + upright.canvas.height);
    expect(upright.dpad.x).toBeLessThan(upright.buttons.x);
    // The game straight under the top bar, never floating mid-screen.
    expect(upright.canvas.y).toBeLessThanOrEqual(upright.system.y + upright.system.height + 16);
    const sideways = computeTouchLayout(915, 412, 2.625);
    expect(sideways.orientation).toBe('landscape');
    expect(sideways.dpad.x + sideways.dpad.width).toBeLessThanOrEqual(sideways.canvas.x);
    expect(sideways.buttons.x).toBeGreaterThanOrEqual(sideways.canvas.x + sideways.canvas.width);
  });

  it.each(PHONES.filter(([width, height]) => width > height))('leaves each tray on its side two rows of keys as big as the pad at %ix%i', (width, height, ratio) => {
    // At 740x330 the pad stood at full size and left its trays 66px, and
    // THE CHEST's eight keys were slivers no word fitted (the phone hunt, 6 Dec 2026).
    const layout = computeTouchLayout(width, height, ratio);
    const key = Math.round(PAD.chipHeight * Math.min(1, layout.padScale));
    for (const tray of layout.trays) {
      expect(tray.height).toBeGreaterThanOrEqual(key * 2 + PAD.chipGap - 1);
    }
  });

  it('keeps every control a fingertip wide: a d-pad arm and the screen\'s keys at 44px or near it', () => {
    for (const [width, height, ratio] of PHONES) {
      const layout = computeTouchLayout(width, height, ratio);
      // Under the floor only on a phone too narrow on its side for both columns, where OK alone is held to a fingertip.
      expect(layout.dpad.width / 3).toBeGreaterThanOrEqual(44 * Math.min(MIN_PAD_SCALE, layout.padScale) - 0.5);
      expect(layout.buttons.height).toBeGreaterThanOrEqual(layout.padScale < MIN_PAD_SCALE ? FINGERTIP / OK_DIAMETER_SHARE : 100);
    }
  });

  it('keeps the pad clear of a notch and a home bar', () => {
    const insets = { top: 47, right: 0, bottom: 34, left: 0 };
    const layout = computeTouchLayout(390, 844, 3, insets);
    expect(layout.system.y).toBeGreaterThanOrEqual(insets.top);
    expect(layout.dpad.y + layout.dpad.height).toBeLessThanOrEqual(844 - insets.bottom);
    const sideways = computeTouchLayout(844, 390, 3, { top: 0, right: 47, bottom: 21, left: 47 });
    expect(sideways.dpad.x).toBeGreaterThanOrEqual(47);
    expect(sideways.buttons.x + sideways.buttons.width).toBeLessThanOrEqual(844 - 47);
  });

  it.each(PHONES)('gives a screen with more keys another row upright, above the tray and clear of the game, at %ix%i', (width, height, ratio) => {
    // YOUR THINGS names eleven keys with the harbour's; two rows of four held
    // eight, and the third row was drawn under the d-pad.
    const two = computeTouchLayout(width, height, ratio);
    const three = computeTouchLayout(width, height, ratio, undefined, 3);
    // Nothing the thumbs or the eyes have learned moves.
    expect(three.canvas).toEqual(two.canvas);
    expect(three.dpad).toEqual(two.dpad);
    expect(three.buttons).toEqual(two.buttons);
    expect(three.padScale).toBe(two.padScale);
    if (two.orientation === 'landscape') {
      expect(three.trayRows).toBe(2);
      return;
    }
    const tray = three.trays[0];
    expect(tray.y + tray.height).toBe(two.trays[0].y + two.trays[0].height);
    expect(overlaps(tray, three.canvas)).toBe(false);
    expect(overlaps(three.menus, tray)).toBe(false);
    if (three.trayRows === 3) {
      expect(tray.height).toBeGreaterThan(two.trays[0].height);
    } else {
      // A short phone has no room over the tray: it keeps two rows, and the
      // pad draws the keys smaller (`chipHeightIn`).
      expect(three.trayRows).toBe(2);
      expect(tray).toEqual(two.trays[0]);
    }
  });

  it.each(PHONES)('stands FULL SCREEN in the top corner across from the other three, clear of everything, at %ix%i', (width, height, ratio) => {
    const without = computeTouchLayout(width, height, ratio);
    const layout = computeTouchLayout(width, height, ratio, undefined, undefined, true);
    expect(without.fullScreen).toBeNull();
    const button = layout.fullScreen;
    expect(button).not.toBeNull();
    if (!button) {
      return;
    }
    expect(inside(button, width, height)).toBe(true);
    for (const box of [layout.canvas, layout.dpad, layout.buttons, layout.system, ...layout.trays]) {
      expect(overlaps(button, box), JSON.stringify(box)).toBe(false);
    }
    // The same square as SOUND's, level with it, at the other side.
    expect(button.width).toBe(layout.system.height);
    expect(button.height).toBe(layout.system.height);
    expect(button.y).toBe(layout.system.y);
    if (layout.orientation === 'portrait') {
      expect(button.x + button.width).toBeLessThan(layout.system.x);
    } else {
      expect(button.x).toBeGreaterThanOrEqual(layout.canvas.x + layout.canvas.width);
      // The keys over the buttons start level with the keys over the d-pad.
      expect(layout.trays[1].y).toBe(layout.trays[0].y);
    }
    // Nothing the thumbs or the eyes have learned moves for it.
    expect(layout.canvas).toEqual(without.canvas);
    expect(layout.dpad).toEqual(without.dpad);
    expect(layout.buttons).toEqual(without.buttons);
    expect(layout.system).toEqual(without.system);
    expect(layout.trays[0]).toEqual(without.trays[0]);
  });

  it('spends a tall phone\'s room on the game, not on a third row of keys', () => {
    // The 90px a third row stood in was the band under the game (5 Dec 2026):
    // a screen naming more than two rows draws its keys smaller (`chipHeightIn`).
    expect(computeTouchLayout(412, 915, 2.625, undefined, 3).trayRows).toBe(2);
    expect(computeTouchLayout(412, 915, 2.625, undefined, 1).trayRows).toBe(2);
  });

  it('grows the game down an upright phone rather than leaving a band under it', () => {
    // Held to 256 game pixels down, a 412x915 phone drew the game 292px tall
    // with 255px of nothing between it and the keys (first-hour critic, 3 Dec 2026).
    const layout = computeTouchLayout(412, 915, 2.625);
    // Held to 400, it still left 90px (5 Dec 2026): now the game runs down to
    // the gutter every phone has over its keys.
    expect(layout.stage.height).toBeGreaterThan(400);
    expect(layout.canvas.height).toBeGreaterThan(520);
    expect(layout.trays[0].y - (layout.canvas.y + layout.canvas.height)).toBeLessThanOrEqual(PAD.gap * 2);
  });

  it.each([
    [375, 667, 2],
    [360, 640, 3],
  ] as const)('never shrinks the pad below its design to grow the game, at %ix%i', (width, height, ratio) => {
    const layout = computeTouchLayout(width, height, ratio);
    const byWidth = (width - PAD.margin * 2) / (PAD.dpad + PAD.buttonsWidth + PAD.gap);
    expect(layout.padScale).toBeCloseTo(Math.min(1, byWidth), 6);
    expect(layout.stage.height).toBeGreaterThan(BASE_STAGE_HEIGHT);
  });
});

/**
 * The new-phone testers, 22 Dec 2026: at 375x667 a fight's move and ball
 * buttons were 20 pixels tall, with a black gap under them where the raid's
 * keys had stood. An iPhone with its browser's bars up is as short (390x664).
 */
describe('a fight on a short phone', () => {
  const UPRIGHT = [
    ...PHONES.filter(([width, height]) => height > width),
    // Browsers with their bars up: Safari on an iPhone 14 and an SE, Chrome on two Androids.
    [390, 664, 3],
    [375, 553, 2],
    [360, 592, 3],
    [412, 732, 2.625],
  ] as const;

  it.each(UPRIGHT)('has buttons a fingertip can hit at %ix%i, and moves nothing under the thumbs', (width, height, ratio) => {
    const raid = computeTouchLayout(width, height, ratio);
    const fight = computeTouchLayout(width, height, ratio, undefined, 0);
    const { grow } = battleDepth(fight.stage);
    expect(rowButton(0, grow).height * fight.stage.zoom).toBeGreaterThanOrEqual(40);

    expect(fight.dpad).toEqual(raid.dpad);
    expect(fight.buttons).toEqual(raid.buttons);
    expect(fight.system).toEqual(raid.system);
    expect(fight.stage.zoom).toBe(raid.stage.zoom);
    for (const control of [fight.dpad, fight.buttons, ...fight.trays]) {
      expect(overlaps(control, fight.canvas), JSON.stringify(control)).toBe(false);
      expect(overlaps(control, fight.menus), JSON.stringify(control)).toBe(false);
    }
  });

  it('takes no more of the tray than its buttons need, and nothing where they had the room', () => {
    expect(battleDepth({ width: 360, height: LOW_STAGE_HEIGHT }).grow).toBe(PANEL_GROW_MOST);
    expect(battleDepth({ width: 360, height: LOW_STAGE_HEIGHT - 2 }).grow).toBeLessThan(PANEL_GROW_MOST);
    expect(computeTouchLayout(375, 667, 2, undefined, 0).trayRows).toBe(1);
    expect(computeTouchLayout(390, 844, 3, undefined, 0)).toEqual(computeTouchLayout(390, 844, 3));
    // A raid's own keys want both rows, on any phone.
    expect(computeTouchLayout(375, 667, 2).trayRows).toBe(TRAY_ROWS);
  });

  it('keeps the rows the party and the bag have keys for while they are up over it', () => {
    expect(computeTouchLayout(375, 553, 2, undefined, 0).trayRows).toBe(0);
    expect(computeTouchLayout(375, 553, 2, undefined, 1).trayRows).toBe(1);
  });
});
