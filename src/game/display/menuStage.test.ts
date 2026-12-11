import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  applyMenuStage,
  canvasMenu,
  placeCanvas,
  computeMenuStage,
  FEEDBACK_BOTTOM_MIN_HEIGHT,
  FEEDBACK_RIGHT_MIN_WIDTH,
  FEEDBACK_TAB_STRIP,
  feedbackTabEdge,
  gameCoverClip,
  gameInset,
  menuScaleFor,
  MENU_ROOM_HEIGHT,
  MENU_ROOM_WIDTH,
  MENU_LAYER_ID,
  MENU_MAX_WIDTH,
  MENU_MIN_HEIGHT,
  MENU_MIN_WIDTH,
  MIN_MENU_SCALE,
  SMALL_WINDOW_MENU_SCALE,
  menuLayer,
} from './menuStage';
import { computeStage } from './stage';

/** Every window a desktop browser is likely to be at, smallest first. */
const WINDOWS = [
  [640, 480],
  [800, 600],
  [1024, 640],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1600, 900],
  [1920, 950],
  [1920, 1080],
  [2560, 1330],
  [2560, 1440],
  [3440, 1400],
  [3840, 2000],
  [3840, 2160],
] as const;

function fakeLayer(): { style: Record<string, string> & { setProperty(name: string, value: string): void } } {
  const style = {
    setProperty(name: string, value: string) {
      (style as unknown as Record<string, string>)[name] = value;
    },
  } as Record<string, string> & { setProperty(name: string, value: string): void };
  return { style };
}

describe('the menu screens are laid out against the window', () => {
  it('stands in the game\'s own screen: the canvas\'s box on the glass, never across the page (the captain, 25 Nov 2026)', () => {
    for (const [width, height] of [[1280, 800], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440], [3840, 2160]]) {
      const canvas = computeStage(width, height);
      const menu = computeMenuStage(width, height);
      const layer = fakeLayer();
      applyMenuStage(layer as unknown as HTMLElement, width, height);
      const canvasLeft = Math.floor((width - canvas.width * canvas.zoom) / 2);
      const canvasTop = Math.floor((height - canvas.height * canvas.zoom) / 2);
      const label = `${width}x${height}`;
      // Inside the canvas's box, and filling it to within one game pixel.
      expect(Number.parseFloat(layer.style.left), label).toBeGreaterThanOrEqual(canvasLeft);
      expect(Number.parseFloat(layer.style.top), label).toBeGreaterThanOrEqual(canvasTop);
      expect(Number.parseFloat(layer.style.left) + menu.width * menu.scale, label).toBeLessThanOrEqual(canvasLeft + canvas.width * canvas.zoom);
      expect(Number.parseFloat(layer.style.top) + menu.height * menu.scale, label).toBeLessThanOrEqual(canvasTop + canvas.height * canvas.zoom);
      expect(canvas.width * canvas.zoom - menu.width * menu.scale, label).toBeLessThan(menu.scale * 2);
      // As fine as it takes to keep the room a screen was laid out for, never
      // coarser than the world and never under 2x.
      expect(menu.scale, label).toBe(menuScaleFor(canvas.zoom, canvas.width * canvas.zoom, canvas.height * canvas.zoom));
      expect(menu.scale, label).toBeLessThanOrEqual(canvas.zoom);
      expect(menu.width, label).toBeGreaterThanOrEqual(MENU_ROOM_WIDTH);
      expect(menu.height, label).toBeGreaterThanOrEqual(MENU_ROOM_HEIGHT);
    }
  });

  it('keeps the room the screens were laid out for, at a laptop and on a big desktop', () => {
    // At the world's own zoom a menu had 400x256 game pixels, and the bench
    // showed none of its box (25 Nov 2026).
    expect(computeMenuStage(1280, 800)).toEqual({ width: 600, height: 384, scale: 2 });
    // A step up on a big screen (the cynic's row 3): at 2x 1920x1080's menus
    // had letters half the world's, a small grid floating in an empty field.
    expect(computeMenuStage(1920, 1080)).toEqual({ width: 532, height: 340, scale: 3 });
    // Under the controls bar 1920x1080's game box is 1600x960, which holds it at 3x too.
    expect(menuScaleFor(4, 1600, 960)).toBe(3);
    expect(computeMenuStage(2560, 1440)).toEqual({ width: 600, height: 360, scale: 4 });
    expect(menuScaleFor(2, 800, 600)).toBe(2);
    expect(menuScaleFor(1, 400, 300)).toBe(1);
  });

  it('never resamples: a whole scale, a whole box, and whole placement', () => {
    for (const [width, height] of WINDOWS) {
      const stage = computeMenuStage(width, height);
      expect(Number.isInteger(stage.scale), `${width}x${height} scale`).toBe(true);
      expect(stage.scale).toBeGreaterThanOrEqual(MIN_MENU_SCALE);
      expect(Number.isInteger(stage.width) && Number.isInteger(stage.height)).toBe(true);

      const layer = fakeLayer();
      applyMenuStage(layer as unknown as HTMLElement, width, height);
      expect(layer.style['--px']).toBe(`${stage.scale}px`);
      expect(layer.style['--zoom']).toBe(`${stage.scale}`);
      // A screen standing on half a pixel is a screen the browser blurs, frame,
      // glyphs and all.
      for (const edge of ['left', 'top'] as const) {
        expect(Number.isInteger(Number.parseFloat(layer.style[edge])), `${width}x${height} ${edge}`).toBe(true);
      }
    }
  });

  it('holds the authored floor and the measure ceiling at every window', () => {
    for (const [width, height] of WINDOWS) {
      const stage = computeMenuStage(width, height);
      // Nothing is ever laid out in less room than every screen is authored for.
      expect(stage.width).toBeGreaterThanOrEqual(MENU_MIN_WIDTH);
      expect(stage.height).toBeGreaterThanOrEqual(MENU_MIN_HEIGHT);
      // And no screen is ever run across a metre of glass. A *row* is now a
      // column wide rather than a screen wide - see `ui/columnLayout.ts` - so
      // this is the ceiling on how far a pane at one edge can be from the pane
      // at the other, not on the measure of a line.
      expect(stage.width).toBeLessThanOrEqual(MENU_MAX_WIDTH);
      expect(stage.width * stage.scale, `${width}x${height} width`).toBeLessThanOrEqual(width);
      expect(stage.height * stage.scale, `${width}x${height} height`).toBeLessThanOrEqual(height);
    }
  });

  it('keeps a phone inside its window, so a panel and its DONE button are on the screen', () => {
    for (const [width, height] of [[390, 844], [844, 390], [360, 640], [640, 360]]) {
      const stage = computeMenuStage(width, height);
      const layer = fakeLayer();
      applyMenuStage(layer as unknown as HTMLElement, width, height);
      expect(stage.scale, `${width}x${height}`).toBe(SMALL_WINDOW_MENU_SCALE);
      expect(Number.parseFloat(layer.style.left) + stage.width, `${width}x${height} across`).toBeLessThanOrEqual(width);
      expect(Number.parseFloat(layer.style.top) + stage.height, `${width}x${height} down`).toBeLessThanOrEqual(height);
    }
    // The smallest window that holds the smallest screen is drawn as it always was.
    expect(computeMenuStage(640, 480)).toEqual({ width: MENU_MIN_WIDTH, height: MENU_MIN_HEIGHT, scale: MIN_MENU_SCALE });
  });

  it('draws a phone\'s menus in whole device pixels, inside the window and inside the tab\'s strip', () => {
    for (const [width, height, ratio] of [[412, 915, 2.625], [915, 412, 2.625], [390, 844, 3], [844, 390, 3], [375, 667, 2]]) {
      const label = `${width}x${height}@${ratio}`;
      const stage = computeMenuStage(width, height, ratio);
      const layer = fakeLayer();
      applyMenuStage(layer as unknown as HTMLElement, width, height, ratio);
      expect(Number.isInteger(Math.round(stage.scale * ratio * 1e9) / 1e9), label).toBe(true);
      expect(stage.scale, label).toBeGreaterThanOrEqual(SMALL_WINDOW_MENU_SCALE);
      expect(stage.width, label).toBeGreaterThanOrEqual(MENU_MIN_WIDTH);
      expect(stage.height, label).toBeGreaterThanOrEqual(MENU_MIN_HEIGHT);
      const left = Number.parseFloat(layer.style.left);
      const top = Number.parseFloat(layer.style.top);
      expect(Number.isInteger(Math.round(left * ratio * 1e6) / 1e6), `${label} left`).toBe(true);
      expect(left + stage.width * stage.scale, `${label} across`).toBeLessThanOrEqual(width + 1e-9);
      expect(top + stage.height * stage.scale, `${label} down`).toBeLessThanOrEqual(height + 1e-9);
    }
    // A screen of ratio 1 is drawn as it was.
    expect(computeMenuStage(390, 844, 1)).toEqual(computeMenuStage(390, 844));
  });

  it('draws a laptop at 125% in whole device pixels, never under 2x, inside the window', () => {
    // The laptop look, 10 Dec 2026: 2x in CSS pixels was 2.5 of the screen's own
    // there. The menus take the world's own three, in an 800x600 window's room.
    expect(computeMenuStage(1536, 730, 1.25)).toEqual({ width: 400, height: 256, scale: 2.4 });
    expect(menuScaleFor(3, 1200, 768, 1)).toBe(2);
    expect(menuScaleFor(2.4, 960, 614.4, 1.25)).toBeCloseTo(2.4, 9);
    for (const [width, height] of WINDOWS) {
      for (const ratio of [1.25, 1.5, 1.75]) {
        const label = `${width}x${height}@${ratio}`;
        const stage = computeMenuStage(width, height, ratio);
        const layer = fakeLayer();
        applyMenuStage(layer as unknown as HTMLElement, width, height, ratio);
        expect(Number.isInteger(Math.round(stage.scale * ratio * 1e9) / 1e9), label).toBe(true);
        expect(stage.width, label).toBeGreaterThanOrEqual(MENU_MIN_WIDTH);
        expect(stage.height, label).toBeGreaterThanOrEqual(MENU_MIN_HEIGHT);
        const left = Number.parseFloat(layer.style.left);
        const top = Number.parseFloat(layer.style.top);
        expect(Number.isInteger(Math.round(left * ratio * 1e6) / 1e6), `${label} left`).toBe(true);
        expect(Number.isInteger(Math.round(top * ratio * 1e6) / 1e6), `${label} top`).toBe(true);
        expect(left + stage.width * stage.scale, `${label} across`).toBeLessThanOrEqual(width + 1e-9);
        expect(top + stage.height * stage.scale, `${label} down`).toBeLessThanOrEqual(height + 1e-9);
      }
    }
  });

  it('survives a resize by being a pure function of the window', () => {
    const first = computeMenuStage(1920, 950);
    const resized = computeMenuStage(2560, 1330);
    expect(computeMenuStage(1920, 950)).toEqual(first);
    expect(resized).not.toEqual(first);
  });

  it('puts the layer on the body once, beside the canvas rather than inside it', () => {
    const appended: unknown[] = [];
    const elements: Record<string, unknown>[] = [];
    const host = {
      getElementById: (id: string) =>
        (elements.find((element) => element.id === id) as unknown as HTMLElement | undefined) ?? null,
      createElement: () => {
        const element = {} as Record<string, unknown>;
        elements.push(element);
        return element;
      },
      body: { append: (element: unknown) => appended.push(element) },
    } as unknown as Document;

    const first = menuLayer(host);
    const again = menuLayer(host);

    expect(first.id).toBe(MENU_LAYER_ID);
    expect(again).toBe(first);
    expect(appended).toEqual([first]);
  });

  it('never lays a screen out under the FEEDBACK tab, on whichever edge it stands', () => {
    for (const [width, height] of [[1280, 800], [1920, 1080], [1366, 768], [3840, 2160], [800, 600], [390, 844], [600, 900], [844, 390]]) {
      const stage = computeMenuStage(width, height);
      const layer = fakeLayer();
      applyMenuStage(layer as unknown as HTMLElement, width, height);
      const left = Number.parseFloat(layer.style.left);
      const top = Number.parseFloat(layer.style.top);
      const edge = feedbackTabEdge(width, height);
      // A phone narrower than the smallest screen is the one place a menu
      // cannot fit beside anything; it may only reach the strip on the far side.
      if (edge === 'right' && stage.width * stage.scale <= width - FEEDBACK_TAB_STRIP) {
        expect(left + stage.width * stage.scale, `${width}x${height}`).toBeLessThanOrEqual(width - FEEDBACK_TAB_STRIP);
      }
      if (edge === 'bottom' && stage.height * stage.scale <= height - FEEDBACK_TAB_STRIP) {
        expect(top + stage.height * stage.scale, `${width}x${height}`).toBeLessThanOrEqual(height - FEEDBACK_TAB_STRIP);
      }
    }
  });

  it('moves the tab under a menu that has no room beside it but room beneath', () => {
    // A 650-wide window holds the smallest screen (640 at 2x) and not the strip
    // beside it: on the right, the tab sat over Bill's prices and the stash's
    // counts. Wherever either edge has room for the strip, a menu is never under it.
    for (let width = 600; width <= 720; width += 1) {
      for (const height of [480, 511, 512, 600, 700, 900]) {
        const stage = computeMenuStage(width, height);
        const menuWidth = stage.width * stage.scale;
        const menuHeight = stage.height * stage.scale;
        // Room for the smallest screen there is, not for this one: a menu grows
        // into whatever the window has, strip included, until the strip is kept.
        const roomBeside = MENU_MIN_WIDTH * MIN_MENU_SCALE <= width - FEEDBACK_TAB_STRIP;
        const roomBeneath = MENU_MIN_HEIGHT * MIN_MENU_SCALE <= height - FEEDBACK_TAB_STRIP;
        if (!roomBeside && !roomBeneath) continue;
        const layer = fakeLayer();
        applyMenuStage(layer as unknown as HTMLElement, width, height);
        const right = Number.parseFloat(layer.style.left) + menuWidth;
        const bottom = Number.parseFloat(layer.style.top) + menuHeight;
        if (feedbackTabEdge(width, height) === 'right') {
          expect(right, `${width}x${height}`).toBeLessThanOrEqual(width - FEEDBACK_TAB_STRIP);
        } else {
          expect(bottom, `${width}x${height}`).toBeLessThanOrEqual(height - FEEDBACK_TAB_STRIP);
        }
      }
    }
    expect(feedbackTabEdge(650, 700)).toBe('bottom');
    expect(feedbackTabEdge(672, 700)).toBe('right');
    // Room on neither edge: the tab stays where it always stood.
    expect(feedbackTabEdge(640, 480)).toBe('right');
  });

  it('keeps the strip on the edge the stylesheet puts the tab on', () => {
    const css = readFileSync(new URL('../../style.css', import.meta.url), 'utf8');
    expect(css).toContain(
      `@media (max-width: 600px) and (orientation: portrait), (max-width: ${FEEDBACK_RIGHT_MIN_WIDTH - 1}px) and (min-height: ${FEEDBACK_BOTTOM_MIN_HEIGHT}px) {\n  .feedback-tab {`,
    );
    expect(feedbackTabEdge(600, 900)).toBe('bottom');
    expect(feedbackTabEdge(500, 400)).toBe('right');
    expect(feedbackTabEdge(FEEDBACK_RIGHT_MIN_WIDTH - 1, FEEDBACK_BOTTOM_MIN_HEIGHT)).toBe('bottom');
    expect(feedbackTabEdge(FEEDBACK_RIGHT_MIN_WIDTH - 1, FEEDBACK_BOTTOM_MIN_HEIGHT - 1)).toBe('right');
    expect(feedbackTabEdge(FEEDBACK_RIGHT_MIN_WIDTH - 0.5, 900)).toBe('right');
    expect(feedbackTabEdge(FEEDBACK_RIGHT_MIN_WIDTH, 900)).toBe('right');
    // The tab is 30 wide with a 2-pixel shadow: the strip holds both.
    expect(css).toMatch(/\.feedback-tab \{[^}]*width: 30px;[^}]*box-shadow: 2px 0 0/);
    expect(FEEDBACK_TAB_STRIP).toBe(32);
  });
});

describe('the game is drawn whole under every screen', () => {
  it('keeps the menu layer a hair short of opaque, so the browser never skips a strip of the game under it', () => {
    // Fully opaque, Chromium placed what a screen's own layers covered in the
    // wrong place and never drew the game there: a see-through hole under
    // FAVOURS and a band above THE POKéDEX's grid (fresh-player playtest, 2 Dec 2026).
    const css = readFileSync(new URL('../../style.css', import.meta.url), 'utf8');
    const rule = /#screens,\s*\.screens-leaving \{\s*opacity: ([\d.]+);/.exec(css);
    expect(rule).not.toBeNull();
    const opacity = Number(rule![1]);
    expect(opacity).toBeLessThan(1);
    // Less than one step of any 8-bit colour.
    expect((1 - opacity) * 255).toBeLessThan(1);
  });
});

describe('one text size for every menu at a given window size (the cynic\'s row 3)', () => {
  it('has no screen drawn in the world\'s own pixel: the `px-world` rule is gone from the stylesheet and every screen', () => {
    const stylesheet = readFileSync(new URL('../../style.css', import.meta.url), 'utf8');
    expect(stylesheet).not.toMatch(/\.px-world\b/);
    expect(stylesheet).not.toContain('--world-px');
    for (const file of ['../scenes/ControlsScene.ts', '../scenes/PokedexScene.ts', '../scenes/ExtractionScene.ts', '../ui/chestPokemonView.ts']) {
      const source = readFileSync(new URL(file, import.meta.url), 'utf8');
      expect(source, file).not.toMatch(/['"]px-world['"]|class="[^"]*px-world/);
    }
  });

  it('gives the layer one pixel and nothing beside it', () => {
    const layer = fakeLayer();
    applyMenuStage(layer as unknown as HTMLElement, 1280, 800);
    expect(layer.style['--px']).toBe('2px');
    expect(layer.style['--world-px']).toBeUndefined();
  });
});

describe('a whole screen covers the game and not the frame round it', () => {
  it('stops at the layer\'s ink line where the layer is the game\'s own box', () => {
    const box = { x: 160, y: 0, width: 1600, height: 960 };
    expect(gameCoverClip(box, box)).toBe('inset(-2px -2px -2px -2px)');
  });

  it('reaches only as far as the game runs past the layer, and its ring there', () => {
    // The canvas under the FEEDBACK tab's strip, the layer kept clear of it.
    const layer = { x: 8, y: 8, width: 584, height: 384 };
    const game = { x: 0, y: 0, width: 640, height: 400 };
    expect(gameCoverClip(layer, game)).toBe('inset(-8px -48px -8px -8px)');
    expect(gameCoverClip(layer, game, 3)).toBe('inset(-11px -51px -11px -11px)');
    expect(gameCoverClip(layer, { x: 8, y: 0, width: 584, height: 392 }, 3)).toBe('inset(-11px -2px -2px -2px)');
  });

  it('never cuts into a layer wider than the game, as round the touch pad', () => {
    const layer = { x: 400, y: 10, width: 1200, height: 880 };
    const game = { x: 480, y: 50, width: 1040, height: 820 };
    expect(gameCoverClip(layer, game)).toBe('inset(-2px -2px -2px -2px)');
  });

  it('is what the stylesheet clips a whole screen\'s cover with', () => {
    const stylesheet = readFileSync(new URL('../../style.css', import.meta.url), 'utf8');
    const rule = /#screens:has\(> \.menu-overlay:not\(\[data-layout='side'\]\):not\(\.arena-panel\)\) \{([^}]*)\}/.exec(stylesheet)?.[1] ?? '';
    expect(rule).toContain('200vmax');
    expect(rule).toContain('clip-path: var(--game-cover, none);');
  });

  it('is had by every whole screen, THE MAP too, and not only a pixel-ui one', () => {
    // THE MAP (`ui/MapScreen.ts`) and a lost raid's line-up are not pixel-ui
    // screens: asked for one, a phone on its side showed the harbour in a
    // sliver either side of THE MAP (the phone hunt, 9 Dec 2026).
    const stylesheet = readFileSync(new URL('../../style.css', import.meta.url), 'utf8');
    const covers = [...stylesheet.matchAll(/#screens:has\(([^{]*)\) \{[^}]*200vmax[^}]*\}/g)].map((match) => match[1]);
    expect(covers).toEqual(["> .menu-overlay:not([data-layout='side']):not(.arena-panel)"]);
  });
});

describe("the game keeps clear of the FEEDBACK tab's strip when that costs no zoom (the cynic's menu teardown, row 7)", () => {
  it.each([
    [800, 600],
    [1213, 869],
    [1280, 800],
    [1920, 1080],
  ])('at %ix%i the game is not under the strip, at the zoom it had, and the menus stand in its box', (width, height) => {
    const { stage, left, top } = placeCanvas(width, height);
    expect(stage.zoom).toBe(computeStage(width, height).zoom);
    // The tab is on the right at every one of these.
    expect(feedbackTabEdge(width, height)).toBe('right');
    expect(left + stage.width * stage.zoom).toBeLessThanOrEqual(width - FEEDBACK_TAB_STRIP);
    expect(top + stage.height * stage.zoom).toBeLessThanOrEqual(height);
    // So the menus are laid out in the canvas's own box rather than the window's.
    expect(canvasMenu(width, height)).not.toBeNull();
  });

  it('leaves a window that has room either side of a centred game exactly as it was', () => {
    const centred = computeStage(1280, 800);
    expect(placeCanvas(1280, 800)).toEqual({ stage: centred, left: (1280 - centred.width * centred.zoom) / 2, top: (800 - centred.height * centred.zoom) / 2 });
  });

  it('keeps a game centred under the tab rather than drop a zoom step', () => {
    // 960 wide holds 3x; 928 does not.
    const { stage, left } = placeCanvas(960, 720);
    expect(stage.zoom).toBe(3);
    expect(left).toBe(0);
  });
});

describe('how far the menu layer runs past the game', () => {
  // A phone held sideways (915x360): the layer round the touch pad is taller
  // than the game, and the rim's card down the side stands inside the game.
  it('is the layer beyond the game on each side, and none where the game reaches past it', () => {
    const layer = { x: 237, y: 8, width: 441, height: 343 };
    const game = { x: 229, y: 34, width: 457, height: 293 };
    expect(gameInset(layer, game)).toEqual({ top: 26, right: 0, bottom: 24, left: 0 });
  });

  it('is nothing where the layer is the game\'s own box', () => {
    const box = { x: 160, y: 0, width: 1600, height: 960 };
    expect(gameInset(box, box)).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });
});

describe('the game in a window too small for it at 1x (the 10 Dec playtest, fault 7)', () => {
  it('is placed whole inside a 300x700 window', () => {
    const { stage, left, top } = placeCanvas(300, 700);
    expect(stage.zoom).toBeLessThan(1);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(left + stage.width * stage.zoom).toBeLessThanOrEqual(300);
    expect(top + stage.height * stage.zoom).toBeLessThanOrEqual(700);
  });
});
