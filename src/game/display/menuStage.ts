/**
 * How the DOM screens are fitted into a browser window.
 *
 * **In the game's own screen** (the captain, 25 Nov 2026: menus "look stretched
 * full screen on a big screen while the game itself sits in a smaller window").
 * On an ordinary window a menu stands in exactly the canvas's box - the same
 * place and size on the glass, so it is never wider or taller than the game -
 * drawn as fine as it takes to keep the room every screen was laid out for
 * (`menuScaleFor`): at 1280x800 the world is 3x and the menus 2x, 600x360 game
 * pixels; at 1920x1080 the world 4x and the menus 3x, 532x320; at 2560x1440
 * the world 6x and the menus 4x. Every screen is drawn at that one pixel: there
 * is one text size for every menu at a given window size (the cynic's menu
 * teardown, 28 Nov 2026, row 3 - Olly's pick, replacing the 26 Nov `px-world`
 * mix, under which SETTINGS was drawn twice the size of HELP one click before). `canvasMenu` is that rule. What follows is the
 * rule it replaced, kept for the two cases the canvas box cannot serve: a touch
 * screen, whose room the pad hands out (`touchLayout.ts`), and a window where
 * the canvas runs under the FEEDBACK tab's strip.
 *
 * The older note, for that rule:
 *
 * The world view is small on purpose - that is the look - but the menus used to
 * be pinned to the same box: `#app` was sized to the canvas, the screens were
 * absolutely positioned inside it and measured themselves in `--px`, so a stash
 * on a 4K display got exactly the room a stash gets on a laptop, only magnified.
 * A list that did not fit became a scroll wheel in a small window, whatever the
 * display was capable of. The menus are therefore laid out here, against the
 * window, and the canvas keeps `display/stage.ts` to itself.
 *
 * A menu screen has the same two sizes the game screen does - how many game
 * pixels it holds and the whole-number multiple each is drawn at - and the same
 * rule: fractional scaling resamples the art and is never used. What differs is
 * which of the two the extra room is spent on.
 *
 * - **Room comes first.** The scale steps up only once the window could show a
 *   *generous* screen - `MENU_STEP_*`, well over the authored size - at the next
 *   multiple, and never past `MAX_MENU_SCALE`. The canvas takes the largest zoom
 *   that fits its own small composition, which is why a 4K display used to draw
 *   the stash at 6x with exactly the rows a laptop gets; here the same display
 *   spends the difference on rows and steps the type up once.
 * - `MENU_MAX_WIDTH` is how many game pixels a screen may hold across. It used
 *   to be 720 - about the measure of one comfortable row - because a body was
 *   one column and a row run across a metre of glass is unreadable. A
 *   collection is now laid out in columns (`ui/columnLayout.ts`), so the
 *   measure is the *column's* and the screen's width is free to be spent on
 *   more of them; what this number stops is a screen so wide that the panes
 *   beside a list are lost at the far edge of an ultrawide display.
 * - `MENU_INSET` keeps the backdrop showing all round, so a screen still reads
 *   as a screen with a frame rather than as a web page filling the browser.
 * - Height is deliberately uncapped. Rows are what a taller window buys, and a
 *   screen that stopped growing at some height would go back to hiding them.
 */
import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH, computeStage, onDevicePixel, phonePixelZoom, pixelRatio, type StageSize } from './stage';

export const MENU_MIN_WIDTH = 320;
export const MENU_MIN_HEIGHT = 240;
export const MENU_MAX_WIDTH = 1120;

/**
 * The screen a window must be able to hold at the next scale up before it is
 * drawn at that scale. Deliberately far larger than the authored minimum: the
 * step is what decides whether a big display buys rows or magnification, and
 * rows are what the screens were short of.
 */
export const MENU_STEP_WIDTH = 560;
export const MENU_STEP_HEIGHT = 360;

/** CSS pixels of window kept clear on every side, for the frame and its margin. */
export const MENU_INSET = 8;

/** Below 2x a desktop's pixels make the face hard to read. */
export const MIN_MENU_SCALE = 2;
/**
 * What a window gets that cannot hold the smallest screen at `MIN_MENU_SCALE`,
 * as the canvas does: in practice a phone, whose pixels are small. At 2x a panel
 * ran off its edge and took its DONE button with it.
 */
export const SMALL_WINDOW_MENU_SCALE = 1;
/** Above 4x a menu is magnified rather than roomier - see the note above. */
export const MAX_MENU_SCALE = 4;

/**
 * CSS pixels of window no menu is ever laid out under: the FEEDBACK tab's
 * strip (`feedback/feedbackDesk.ts`, 30 wide with its 2-pixel shadow). Before
 * it, every menu screen ran to within eight pixels of the window's edge and
 * the tab sat over its frame and the ends of its right-hand column.
 */
export const FEEDBACK_TAB_STRIP = 32;

/**
 * The FEEDBACK tab's length along its edge, in CSS pixels: its words,
 * "feedback plz", are 102 pixels of Orange Kid at 25px, and this keeps seven
 * at each end inside its border (it was 112 for FEEDBACK's 86). `style.css`
 * sizes it, centred on its edge; the tests that ask what it stands over draw it
 * from here.
 */
export const FEEDBACK_TAB_LENGTH = 120;

/**
 * The narrowest window the tab's strip fits beside the narrowest menu screen
 * in (`MENU_MIN_WIDTH` at `MIN_MENU_SCALE`, 640 CSS pixels): any narrower and a
 * menu runs under a tab on the right, and the tab sat over a list's counts and
 * prices - Bill's LOCKED, the stash's x5 - in a 640-wide window.
 */
export const FEEDBACK_RIGHT_MIN_WIDTH = MENU_MIN_WIDTH * MIN_MENU_SCALE + FEEDBACK_TAB_STRIP;
/** The same for a strip under the shortest menu screen (480 CSS pixels tall). */
export const FEEDBACK_BOTTOM_MIN_HEIGHT = MENU_MIN_HEIGHT * MIN_MENU_SCALE + FEEDBACK_TAB_STRIP;

/**
 * Which edge of the window the FEEDBACK tab stands on: the right, or the
 * bottom - of a phone held upright, and of any window too narrow to keep the
 * strip clear beside a menu that is tall enough to keep it clear underneath.
 * Exactly the stylesheet's `(max-width: 600px) and (orientation: portrait),
 * (max-width: 671px) and (min-height: 512px)`, so the strip kept clear and the
 * tab can never be on different edges. A window with room on neither edge
 * (640x480, the smallest screen at 2x) keeps the tab on the right.
 */
export function feedbackTabEdge(viewportWidth: number, viewportHeight: number): 'right' | 'bottom' {
  const uprightPhone = viewportWidth <= 600 && viewportHeight >= viewportWidth;
  // `<= ... - 1` rather than `<`, as `max-width: 671px` reads a fractional width.
  const noRoomBeside = viewportWidth <= FEEDBACK_RIGHT_MIN_WIDTH - 1 && viewportHeight >= FEEDBACK_BOTTOM_MIN_HEIGHT;
  return uprightPhone || noRoomBeside ? 'bottom' : 'right';
}

/** The window a menu may use: the whole of it, less the tab's strip on its edge. */
function menuRoom(viewportWidth: number, viewportHeight: number): { readonly width: number; readonly height: number } {
  const edge = feedbackTabEdge(viewportWidth, viewportHeight);
  return {
    width: Math.floor(viewportWidth) - (edge === 'right' ? FEEDBACK_TAB_STRIP : 0),
    height: Math.floor(viewportHeight) - (edge === 'bottom' ? FEEDBACK_TAB_STRIP : 0),
  };
}

/** A part of the window handed to the menus, in CSS pixels. */
export interface MenuRoom {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface MenuStage {
  /** Logical screen width in game pixels. */
  readonly width: number;
  /** Logical screen height in game pixels. */
  readonly height: number;
  /** Whole-number multiple each game pixel is drawn at. */
  readonly scale: number;
}

/**
 * The room a menu in the canvas's box keeps, in game pixels: about a laptop's
 * (1280x800 at 2x, 600x360). 1920x1080's box, 1600x960 under the controls
 * bar, holds it at 3x (532x320), so a big screen's menus are a step bigger
 * rather than a small grid floating in an empty field; 1280x800's 1200x720
 * does not hold it at 3x (400x240), so a laptop keeps its rows. At 560x384 a
 * 1920x1080 window was drawn at 2x, with letters half the world's (row 3).
 */
export const MENU_ROOM_WIDTH = 520;
export const MENU_ROOM_HEIGHT = 320;

/**
 * The menus' scale in the canvas's box: the largest whole multiple, no bigger
 * than the world's zoom, at which the box still holds a `MENU_ROOM_WIDTH` x
 * `MENU_ROOM_HEIGHT` screen - the room every screen is laid out for - and never
 * under 2x, where the face is hard to read. A phone's fractional zoom (whole
 * device pixels) is the world's own. On a screen whose ratio is not whole - a
 * laptop at 125% - the same rule is counted in whole device pixels, and never
 * under 2x is the least whole number of them at or over two CSS pixels: at 125%,
 * three, where 2x was 2.5 of them and drew the face in uneven columns.
 */

export function menuScaleFor(zoom: number, boxWidth: number, boxHeight: number, devicePixelRatio = 1): number {
  const ratio = pixelRatio(devicePixelRatio);
  if (zoom <= MIN_MENU_SCALE) {
    return zoom;
  }
  if (!Number.isInteger(ratio)) {
    const world = Math.round(zoom * ratio);
    const roomy = Math.min(Math.floor((boxWidth * ratio) / MENU_ROOM_WIDTH), Math.floor((boxHeight * ratio) / MENU_ROOM_HEIGHT));
    return clamp(roomy, Math.min(world, Math.ceil(MIN_MENU_SCALE * ratio - 1e-9)), world) / ratio;
  }
  if (!Number.isInteger(zoom)) {
    return zoom;
  }
  const roomy = Math.min(Math.floor(boxWidth / MENU_ROOM_WIDTH), Math.floor(boxHeight / MENU_ROOM_HEIGHT));
  return clamp(roomy, MIN_MENU_SCALE, zoom);
}

/**
 * Where the game's canvas stands on a window with no touch pad: centred, as it
 * always was, unless centred it runs under the FEEDBACK tab's strip and the
 * window less the strip holds it at the same zoom - then it is laid out in that
 * room instead, a few game pixels narrower or shorter and centred in it. Under
 * the strip, the tab sat over the game's edge and the menus, which keep clear
 * of it, stood in a narrower box than the game: at 1213x869 a 34-pixel strip
 * of live world showed beside every side panel, and at 800x600 the tab covered
 * the harbour (the cynic's menu teardown, 28 Nov 2026, row 7). A window that
 * would lose a zoom step keeps the game centred under the tab, as before.
 */
export function placeCanvas(
  viewportWidth: number,
  viewportHeight: number,
  devicePixelRatio = 1,
): { readonly stage: StageSize; readonly left: number; readonly top: number } {
  // A window too small for the game at 1x has it drawn smaller (`underOnePixel` in stage.ts).
  const centred = computeStage(viewportWidth, viewportHeight, devicePixelRatio, viewportHeight > viewportWidth, true);
  const at = (stage: StageSize, width: number, height: number) => ({
    stage,
    left: Math.max(0, onDevicePixel((width - stage.width * stage.zoom) / 2, devicePixelRatio)),
    top: Math.max(0, onDevicePixel((height - stage.height * stage.zoom) / 2, devicePixelRatio)),
  });
  const placed = at(centred, viewportWidth, viewportHeight);
  const room = menuRoom(viewportWidth, viewportHeight);
  const underTab =
    placed.left + centred.width * centred.zoom > room.width || placed.top + centred.height * centred.zoom > room.height;
  // A phone's fractional zoom stays where it is; a desk screen whose ratio is
  // not whole is zoomed in its own pixels too, and steps clear as any desk
  // window does.
  const phone = phonePixelZoom(viewportWidth, viewportHeight, devicePixelRatio, BASE_STAGE_WIDTH, BASE_STAGE_HEIGHT, 2) !== undefined;
  if (!underTab || (!Number.isInteger(centred.zoom) && phone)) {
    return placed;
  }
  const clear = computeStage(room.width, room.height, devicePixelRatio, room.height > room.width, true);
  return clear.zoom === centred.zoom ? at(clear, room.width, room.height) : placed;
}

/**
 * The menu as the canvas's own box, or null where that box runs under the
 * FEEDBACK tab's strip and the window's room rule must keep it clear.
 */
export function canvasMenu(
  viewportWidth: number,
  viewportHeight: number,
  devicePixelRatio = 1,
): { readonly stage: MenuStage; readonly left: number; readonly top: number } | null {
  // Placed exactly as `stageScaler.applyStage` places the canvas.
  const { stage: canvas, left, top } = placeCanvas(viewportWidth, viewportHeight, devicePixelRatio);
  const across = canvas.width * canvas.zoom;
  const down = canvas.height * canvas.zoom;
  const room = menuRoom(viewportWidth, viewportHeight);
  if (left + across > room.width || top + down > room.height) {
    return null;
  }
  const scale = menuScaleFor(canvas.zoom, across, down, devicePixelRatio);
  const stage = {
    width: Math.max(MENU_MIN_WIDTH, toEven(across / scale)),
    height: Math.max(MENU_MIN_HEIGHT, toEven(down / scale)),
    scale,
  };
  // Centred in the box on whole pixels, for the even-sizing remainder.
  return {
    stage,
    left: left + Math.max(0, onDevicePixel((across - stage.width * scale) / 2, devicePixelRatio)),
    top: top + Math.max(0, onDevicePixel((down - stage.height * scale) / 2, devicePixelRatio)),
  };
}

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

/** Even sizes keep a centred composition on whole pixels. */
const toEven = (value: number): number => Math.floor(value / 2) * 2;

/**
 * Picks the menu's pixel scale and how many game pixels it then holds.
 *
 * The scale is the largest whole multiple the window could show a generous
 * `MENU_STEP_WIDTH` x `MENU_STEP_HEIGHT` screen at, clamped into the readable
 * band; everything the window has left over becomes logical pixels.
 */
export function computeMenuStage(
  viewportWidth: number,
  viewportHeight: number,
  devicePixelRatio = 1,
  given?: MenuRoom,
): MenuStage {
  const framed = given ? null : canvasMenu(viewportWidth, viewportHeight, devicePixelRatio);
  if (framed) {
    return framed.stage;
  }
  // On a touch screen the room is the pad's to hand out (`touchLayout.ts`),
  // and the FEEDBACK tab is the pad's pill rather than a strip on an edge.
  const room = given ?? menuRoom(viewportWidth, viewportHeight);
  const usableWidth = Math.max(1, room.width - MENU_INSET * 2);
  const usableHeight = Math.max(1, room.height - MENU_INSET * 2);
  const across = given ? given.width : viewportWidth;
  const down = given ? given.height : viewportHeight;
  const holdsSmallestScreen = across >= MENU_MIN_WIDTH * MIN_MENU_SCALE && down >= MENU_MIN_HEIGHT * MIN_MENU_SCALE;
  // A phone: whole device pixels a game pixel, as the canvas is drawn there
  // (`phonePixelZoom` in stage.ts says why), so the menus are as crisp as the
  // world under them and as large as the screen can hold the smallest one.
  const devicePixels = holdsSmallestScreen
    ? undefined
    : phonePixelZoom(usableWidth, usableHeight, devicePixelRatio, MENU_MIN_WIDTH, MENU_MIN_HEIGHT, Infinity);
  if (devicePixels !== undefined) {
    return {
      width: clamp(toEven(devicePixels.deviceWidth / devicePixels.devicePerPixel), MENU_MIN_WIDTH, MENU_MAX_WIDTH),
      height: Math.max(MENU_MIN_HEIGHT, toEven(devicePixels.deviceHeight / devicePixels.devicePerPixel)),
      scale: devicePixels.zoom,
    };
  }
  // A screen whose ratio is not whole counts the same steps in its own pixels
  // (`fractionalRatioZoom` in stage.ts says why), between the least whole
  // number of them at or over 2x and the most at or under 4x - and never more
  // than the window holds the smallest screen at, which at 640x480 and 125% is
  // two of them where 2x would be 2.5.
  const ratio = pixelRatio(devicePixelRatio);
  const holds = Math.max(1, Math.min(Math.floor((across * ratio) / MENU_MIN_WIDTH), Math.floor((down * ratio) / MENU_MIN_HEIGHT)));
  const scale = !holdsSmallestScreen
    ? SMALL_WINDOW_MENU_SCALE
    : Number.isInteger(ratio)
      ? clamp(
          Math.min(
            Math.floor(usableWidth / MENU_STEP_WIDTH),
            Math.floor(usableHeight / MENU_STEP_HEIGHT),
          ),
          MIN_MENU_SCALE,
          MAX_MENU_SCALE,
        )
      : Math.min(
          holds,
          clamp(
            Math.min(
              Math.floor((usableWidth * ratio) / MENU_STEP_WIDTH),
              Math.floor((usableHeight * ratio) / MENU_STEP_HEIGHT),
            ),
            Math.ceil(MIN_MENU_SCALE * ratio - 1e-9),
            Math.floor(MAX_MENU_SCALE * ratio + 1e-9),
          ),
        ) / ratio;

  return {
    width: clamp(toEven(usableWidth / scale), MENU_MIN_WIDTH, MENU_MAX_WIDTH),
    height: Math.max(MENU_MIN_HEIGHT, toEven(usableHeight / scale)),
    scale,
  };
}

/**
 * Sizes and places the layer the DOM screens live in, on whole pixels.
 *
 * Nothing here touches the canvas or the element it sits in: the two boxes are
 * independent, which is the whole point of the split. A screen still measures
 * everything in `--px` - it is the same pixel-ui stylesheet - so the only thing
 * that changed for a screen is how much of it there is.
 */
export function applyMenuStage(
  layer: HTMLElement | null,
  viewportWidth: number,
  viewportHeight: number,
  devicePixelRatio = 1,
  given?: MenuRoom,
): MenuStage {
  const stage = computeMenuStage(viewportWidth, viewportHeight, devicePixelRatio, given);
  if (layer) {
    const width = stage.width * stage.scale;
    const height = stage.height * stage.scale;
    layer.style.width = `${width}px`;
    layer.style.height = `${height}px`;
    layer.style.position = 'fixed';
    // Floored, never centred by the page: the room left over is odd as often as
    // it is even, and half of an odd number stands every one-pixel border on a
    // half pixel, which the browser resolves by blurring all of it.
    const framed = given ? null : canvasMenu(viewportWidth, viewportHeight, devicePixelRatio);
    const room = given ?? { x: 0, y: 0, ...menuRoom(viewportWidth, viewportHeight) };
    layer.style.left = `${framed ? framed.left : room.x + Math.max(0, onDevicePixel((room.width - width) / 2, devicePixelRatio))}px`;
    layer.style.top = `${framed ? framed.top : room.y + Math.max(0, onDevicePixel((room.height - height) / 2, devicePixelRatio))}px`;
    // One game pixel, in CSS pixels: `--u` on a pixel-ui screen, and the unit
    // every border, gap and glyph on it is a whole multiple of.
    layer.style.setProperty('--px', `${stage.scale}px`);
    // The same number without its unit, for the one thing a length cannot do:
    // scale a sprite of unknown size by exactly the scale, with no resampling.
    layer.style.setProperty('--zoom', `${stage.scale}`);
  }
  return stage;
}

/** CSS pixels of the ink line drawn round the menu layer (`#screens:not(:empty)`). */
export const MENU_FRAME = 2;

/**
 * How far a whole screen's dark cover reaches past the menu layer: over the
 * game, and no further (the captain, 28 Nov 2026: the pattern round the game
 * went black whenever a menu came up). A screen hides the game all round it -
 * a sliver of the harbour left at the layer's edge, where the canvas runs past
 * the layer, reads as a screen cut short - so the cover is the layer's
 * `box-shadow` spread, clipped here to the game's box (and never inside the
 * layer's own ink line), and the frame round the game (`stageFrame.ts`) stays
 * patterned and undimmed outside it. On a side where the game does run past
 * the layer (round the touch pad, a window the FEEDBACK tab's strip cuts into)
 * the cover takes the frame's ring there too, `ring` CSS pixels of it, or the
 * ring stood alone a sliver away from the screen's edge as a stray line. A
 * `clip-path: inset()` relative to the layer: each side negative.
 */
export function gameCoverClip(layer: MenuRoom, game: MenuRoom, ring = 0): string {
  const reach = (past: number) => `${-(past > 0 ? past + ring : MENU_FRAME)}px`;
  const top = reach(layer.y - game.y);
  const right = reach(game.x + game.width - (layer.x + layer.width));
  const bottom = reach(game.y + game.height - (layer.y + layer.height));
  const left = reach(layer.x - game.x);
  return `inset(${top} ${right} ${bottom} ${left})`;
}

/**
 * How far the menu layer runs past the game on each side, in CSS pixels: none
 * where the game reaches the layer's edge or beyond. Round the touch pad the
 * layer is taller than the game, and a screen meant to stand over the game -
 * the Raid Arena rim's card down its side - stands in by this much, or it hung
 * past the game's frame top and bottom on a phone held sideways (the visual
 * hunt, 6 Dec 2026). Written as `--game-inset-top` and the rest on the layer.
 */
export function gameInset(layer: MenuRoom, game: MenuRoom): { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number } {
  return {
    top: Math.max(0, game.y - layer.y),
    right: Math.max(0, layer.x + layer.width - (game.x + game.width)),
    bottom: Math.max(0, layer.y + layer.height - (game.y + game.height)),
    left: Math.max(0, game.x - layer.x),
  };
}

/** The id of the element every DOM screen is appended to. */
export const MENU_LAYER_ID = 'screens';

/**
 * The menu layer, created on first use. It is a sibling of `#app` rather than a
 * child of it so that it is not bounded by the canvas box - a child could not
 * escape one, `container-type` on `#app` making it the containing block even for
 * a fixed position.
 */
export function menuLayer(host: Document = document): HTMLElement {
  const existing = host.getElementById(MENU_LAYER_ID);
  if (existing) {
    return existing;
  }
  const layer = host.createElement('div');
  layer.id = MENU_LAYER_ID;
  host.body.append(layer);
  return layer;
}
