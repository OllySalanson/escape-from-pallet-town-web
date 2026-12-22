/**
 * How the fixed-resolution game screen is fitted into a browser window.
 *
 * The game is pixel art, so the only two honest knobs are how many logical
 * pixels the screen holds and what whole-number multiple each of them is drawn
 * at. Fractional scaling resamples the art and is never used here.
 *
 * The screen therefore has two sizes rather than one:
 *
 * - `BASE_STAGE_*` is the composition every scene is authored against and the
 *   smallest screen the game will ever present. Nothing may be laid out
 *   assuming more room than this.
 * - `MAX_STAGE_*` is how far the screen is allowed to grow on a large display.
 *   The extra room is world, not magnification: at 400x256 the overworld shows
 *   25x16 tiles instead of 20x15, which is why the raid HUD can sit in the
 *   corners instead of over the road ahead.
 *
 * The growth is deliberately bounded. Maps are 32 tiles wide, so an unbounded
 * screen would eventually show a whole map at once and the hunter - which
 * arrives `HUNTER_SPAWN_DISTANCE` tiles away - would stop being a thing you
 * discover. 25 columns keeps the camera scrolling on every authored map, and
 * an upright screen - a phone held upright - takes up to 30 tiles down
 * (`MAX_UPRIGHT_STAGE_HEIGHT`).
 */
export const BASE_STAGE_WIDTH = 320;
export const BASE_STAGE_HEIGHT = 240;
export const MAX_STAGE_WIDTH = 400;
export const MAX_STAGE_HEIGHT = 256;
/**
 * How tall the screen may grow in a room taller than it is wide - a phone held
 * upright: 30 tiles. Held to 256 there, the game was a strip across the top of
 * an upright phone with a band of nothing under it the height of the game
 * itself (first-hour critic, 3 Dec 2026, finding 2). Held to 400 - the 25
 * tiles `MAX_STAGE_WIDTH` sets across - a 412x915 phone still had 90 pixels of
 * nothing between the game and its keys (5 Dec 2026). 30 tiles is the room
 * the common tall phones leave over their pad, and the hunter, five tiles off
 * when it arrives, is still met inside the screen rather than seen coming.
 */
export const MAX_UPRIGHT_STAGE_HEIGHT = 480;


/**
 * A window that cannot hold the screen at 2x - in practice a phone, whose pixels
 * are small - gets 1x and the whole of the game. Handed 2x, the canvas was
 * squeezed to the window one axis at a time, which drew every figure thin. Only
 * a window too small for 1x goes under it (`underOnePixel`).
 */
export const MIN_STAGE_ZOOM = 1;
export const MAX_STAGE_ZOOM = 6;

export interface StageSize {
  /** Logical screen width in game pixels. */
  readonly width: number;
  /** Logical screen height in game pixels. */
  readonly height: number;
  /** Whole-number multiple each game pixel is drawn at. */
  readonly zoom: number;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

/** Even sizes keep a centred 320x240 composition on whole pixels. */
const toEven = (value: number): number => Math.floor(value / 2) * 2;

/**
 * Picks the largest whole-number zoom the window can hold at the base size,
 * then spends whatever is left over on logical pixels rather than on margin.
 *
 * A window that can only hold 1x - a phone - is zoomed in the screen's own
 * pixels instead (`phonePixelZoom`), because there one CSS pixel is 2.625 or 3
 * of them: 1x drew every game pixel two device pixels wide and the next three,
 * and smaller than the screen could have held it. So is any window on a screen
 * whose ratio is not whole (`fractionalRatioZoom`).
 */
export function computeStage(
  viewportWidth: number,
  viewportHeight: number,
  devicePixelRatio = 1,
  /**
   * Whether the screen is held upright, which lets it grow to
   * `MAX_UPRIGHT_STAGE_HEIGHT`. A window taller than wide is; so is the room an
   * upright phone leaves over its pad (`touchLayout.ts`), which on a short phone
   * is a little wider than tall and would otherwise be held to 256.
   */
  upright = viewportHeight > viewportWidth,
  /**
   * Whether a window too small for the base screen at 1x has the game drawn
   * under 1x to fit it (`underOnePixel`). The desk's window does: there is
   * nothing else to give. The touch layout does not: it lays its own room out
   * round the pad, shrinking the pad for the game, and a room a pixel short of
   * 320 there (667x375 on its side) is better at 1x than resampled.
   */
  fitUnderOnePixel = false,
): StageSize {
  const usableWidth = Math.max(1, Math.floor(viewportWidth));
  const usableHeight = Math.max(1, Math.floor(viewportHeight));
  const maxHeight = upright ? MAX_UPRIGHT_STAGE_HEIGHT : MAX_STAGE_HEIGHT;
  const devicePixels = phonePixelZoom(
    viewportWidth,
    viewportHeight,
    devicePixelRatio,
    BASE_STAGE_WIDTH,
    BASE_STAGE_HEIGHT,
    2,
  );
  // A screen whose ratio is not whole - a laptop at Windows' 125% - is zoomed
  // in its own pixels too, whatever it holds (`fractionalRatioZoom`).
  const wholeDevice =
    devicePixels ?? fractionalRatioZoom(viewportWidth, viewportHeight, devicePixelRatio, BASE_STAGE_WIDTH, BASE_STAGE_HEIGHT, MAX_STAGE_ZOOM);
  if (wholeDevice !== undefined) {
    return {
      width: clamp(toEven(wholeDevice.deviceWidth / wholeDevice.devicePerPixel), BASE_STAGE_WIDTH, MAX_STAGE_WIDTH),
      height: clamp(toEven(wholeDevice.deviceHeight / wholeDevice.devicePerPixel), BASE_STAGE_HEIGHT, maxHeight),
      zoom: wholeDevice.zoom,
    };
  }
  if (fitUnderOnePixel && (usableWidth < BASE_STAGE_WIDTH || usableHeight < BASE_STAGE_HEIGHT)) {
    return underOnePixel(usableWidth, usableHeight, maxHeight);
  }
  const zoom = clamp(
    Math.min(
      Math.floor(usableWidth / BASE_STAGE_WIDTH),
      Math.floor(usableHeight / BASE_STAGE_HEIGHT),
    ),
    MIN_STAGE_ZOOM,
    MAX_STAGE_ZOOM,
  );

  return {
    width: clamp(toEven(usableWidth / zoom), BASE_STAGE_WIDTH, MAX_STAGE_WIDTH),
    height: clamp(toEven(usableHeight / zoom), BASE_STAGE_HEIGHT, maxHeight),
    zoom,
  };
}

/**
 * A window that cannot hold even the base screen at 1x - under 320 CSS pixels
 * across or 240 down - draws a game pixel smaller than a CSS pixel, the same
 * amount both ways, and as big as the window holds. Held to 1x, the canvas was
 * 320 wide in a 300-pixel window: its box ran 20 pixels off the side, and the
 * stylesheet's `max-width` squeezed the picture into the window across but not
 * down, so every figure was drawn thin (the 10 Dec playtest, fault 7). Nothing
 * whole is left under 1x worth the name - whole device pixels on a screen of
 * ratio 2 would draw it at half the window - so the art is resampled here,
 * and only here: soft but whole beats cut off or stretched.
 */
function underOnePixel(usableWidth: number, usableHeight: number, maxHeight: number): StageSize {
  const zoom = Math.min(usableWidth / BASE_STAGE_WIDTH, usableHeight / BASE_STAGE_HEIGHT);
  return {
    width: clamp(toEven(usableWidth / zoom), BASE_STAGE_WIDTH, MAX_STAGE_WIDTH),
    height: clamp(toEven(usableHeight / zoom), BASE_STAGE_HEIGHT, maxHeight),
    zoom,
  };
}

/**
 * The top-left of the authored `BASE_STAGE_WIDTH` x `BASE_STAGE_HEIGHT` box
 * inside a grown screen. Scenes composed at the base size centre themselves
 * with this instead of being re-authored for every window.
 */
export function baseCompositionOffset(stage: StageSize): { readonly x: number; readonly y: number } {
  return {
    x: Math.round((stage.width - BASE_STAGE_WIDTH) / 2),
    y: Math.round((stage.height - BASE_STAGE_HEIGHT) / 2),
  };
}

/** A zoom in device pixels: how many of the screen's own pixels one game pixel takes, and that in CSS pixels. */
export interface DevicePixelZoom {
  /** Whole device pixels per game pixel. */
  readonly devicePerPixel: number;
  /** The same in CSS pixels: `devicePerPixel / devicePixelRatio`, rarely a whole number. */
  readonly zoom: number;
  /** The room in device pixels. */
  readonly deviceWidth: number;
  readonly deviceHeight: number;
}

/**
 * The zoom for a high-density screen too small for `cssZoomFloor` CSS pixels a
 * game pixel: the most whole *device* pixels a game pixel can take while the
 * smallest screen (`minWidth` x `minHeight`) still fits. Undefined where CSS
 * pixels already serve - a desktop, a screen of ratio 1, a window that holds
 * the floor - or where whole device pixels would draw smaller than one CSS
 * pixel does, which is the old 1x and the larger of the two.
 */
export function phonePixelZoom(
  viewportWidth: number,
  viewportHeight: number,
  devicePixelRatio: number,
  minWidth: number,
  minHeight: number,
  cssZoomFloor: number,
): DevicePixelZoom | undefined {
  const ratio = pixelRatio(devicePixelRatio);
  if (ratio <= 1 || (viewportWidth >= minWidth * cssZoomFloor && viewportHeight >= minHeight * cssZoomFloor)) {
    return undefined;
  }
  return wholeDevicePixels(viewportWidth, viewportHeight, ratio, minWidth, minHeight);
}

/**
 * The zoom for a screen whose pixel ratio is not a whole number - a laptop at
 * Windows' 125% or 150%, or a page the browser is zoomed in or out on - in a
 * window of any size: the most whole device pixels a game pixel can take while
 * `minWidth` x `minHeight` still fits, held to `maxCssZoom` CSS pixels.
 * Undefined at a whole ratio, where every whole CSS zoom is whole device pixels
 * too. Counted in CSS pixels, 3x at 125% was 3.75 of the screen's own: every
 * fourth column of the art a pixel narrower than the rest, shimmering as the
 * camera scrolled, and the menus' 2x was 2.5 (the laptop look, 10 Dec 2026).
 */
export function fractionalRatioZoom(
  viewportWidth: number,
  viewportHeight: number,
  devicePixelRatio: number,
  minWidth: number,
  minHeight: number,
  maxCssZoom: number,
): DevicePixelZoom | undefined {
  const ratio = pixelRatio(devicePixelRatio);
  if (Number.isInteger(ratio)) {
    return undefined;
  }
  const whole = wholeDevicePixels(viewportWidth, viewportHeight, ratio, minWidth, minHeight);
  if (whole === undefined) {
    return undefined;
  }
  const devicePerPixel = Math.min(whole.devicePerPixel, Math.max(1, Math.floor(maxCssZoom * ratio + 1e-9)));
  return { ...whole, devicePerPixel, zoom: devicePerPixel / ratio };
}

/** A pixel ratio the browser reported, or 1 where it reported none worth the name. */
export function pixelRatio(devicePixelRatio: number): number {
  return Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
}

/** The most whole device pixels a game pixel can take while `minWidth` x `minHeight` fits; undefined under one CSS pixel. */
function wholeDevicePixels(
  viewportWidth: number,
  viewportHeight: number,
  ratio: number,
  minWidth: number,
  minHeight: number,
): DevicePixelZoom | undefined {
  const deviceWidth = Math.floor(viewportWidth * ratio);
  const deviceHeight = Math.floor(viewportHeight * ratio);
  const devicePerPixel = Math.min(Math.floor(deviceWidth / minWidth), Math.floor(deviceHeight / minHeight));
  if (devicePerPixel < ratio) {
    return undefined;
  }
  return { devicePerPixel, zoom: devicePerPixel / ratio, deviceWidth, deviceHeight };
}

/** A CSS length that falls on a whole device pixel, at or before `cssPixels`. */
export function onDevicePixel(cssPixels: number, devicePixelRatio = 1): number {
  const ratio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.floor(cssPixels * ratio) / ratio;
}
