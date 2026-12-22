/**
 * Where everything goes on a touch screen: the game, the menus, and the pad
 * (`ui/touchPad.ts`) that plays it, so a thumb never covers the game and the
 * game never sits under a thumb.
 *
 * A phone held upright is a Game Boy: the game across the top, the pad across
 * the bottom - the d-pad under the left thumb, OK and BACK under the right, the
 * screen's own keys (PACK, TEAM...) in a row above them, and SOUND, SETTINGS
 * and FEEDBACK in a bar over the game, with FULL SCREEN in the other top
 * corner. On its side it is a Game Boy Advance: the game in the middle, the
 * d-pad in the left-hand column and OK and BACK in the right, with the screen's
 * keys over the buttons, SOUND, SETTINGS and FEEDBACK over the d-pad, and FULL
 * SCREEN at the top of the buttons' column.
 *
 * Every number is CSS pixels. The game itself is still fitted by
 * `display/stage.ts`, only into `game` rather than the whole window, and the
 * menus by `display/menuStage.ts` into `menus`, which is the game's room and
 * the band between it and the screen's keys: a menu is free to cover the game
 * it was opened over, never the pad that works it.
 */
import { MENU_MIN_WIDTH } from './menuStage';
import { computeStage, onDevicePixel, type StageSize } from './stage';

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The parts of the screen a notch, a rounded corner or a home bar keeps. */
export interface SafeInsets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export const NO_INSETS: SafeInsets = { top: 0, right: 0, bottom: 0, left: 0 };

export interface TouchLayout {
  readonly orientation: 'portrait' | 'landscape';
  /** How big the pad is drawn: 1 as designed, less where a small screen needs the room, more where a tall one has it. */
  readonly padScale: number;
  /** The room the canvas is fitted in, and the box it is placed in. */
  readonly game: Rect;
  readonly canvas: Rect;
  /** The game screen fitted into `game`: `stage.zoom` is one game pixel in CSS pixels. */
  readonly stage: StageSize;
  /** The room the menu layer is fitted in. */
  readonly menus: Rect;
  /** The room it has while a screen has put the pad away (`wholePhone.ts`): all of it, under the page's own buttons upright. */
  readonly glass: Rect;
  /** The d-pad's square: the whole square answers a thumb, not only the cross. */
  readonly dpad: Rect;
  /** OK and BACK. */
  readonly buttons: Rect;
  /**
   * Where the screen's own keys stand: one tray across the phone upright, and
   * on its side two, one over each thumb, the keys shared between them.
   * A tray is the same size whatever stands in it, so the pad never jumps.
   */
  readonly trays: readonly Rect[];
  /** How many of the screen's keys a tray holds across one row, at most. */
  readonly trayColumns: number;
  /**
   * The rows the tray across an upright phone was given: two, or more where a
   * screen names more keys than two rows hold (YOUR THINGS' OUT, LOCK and its
   * pockets) and the phone has the room above them, or fewer in a fight on a
   * short phone (`LOW_STAGE_HEIGHT`). On its side, two.
   */
  readonly trayRows: number;
  /** SOUND, SETTINGS and FEEDBACK. */
  readonly system: Rect;
  /**
   * FULL SCREEN, one square the size of those, in the top corner across from
   * them: where the browser can put the page full screen or onto the phone's
   * home screen (`display/fullScreen.ts`), and null where it can do neither or
   * already has.
   */
  readonly fullScreen: Rect | null;
}

/** The pad as designed, before `padScale`. */
export const PAD = {
  /** The d-pad's square. Each arm is a third of it: 52px, past the 44px a fingertip asks. */
  dpad: 156,
  /** OK and BACK together, set on a slant as a Game Boy's are. */
  buttonsWidth: 172,
  buttonsHeight: 156,
  /** One of the screen's keys: past 44px, the least a fingertip asks. */
  chipHeight: 48,
  chipGap: 8,
  /** SOUND and FEEDBACK, each a square a fingertip wide. */
  systemSize: 44,
  /** The one gutter everything stands off the edges by. */
  margin: 16,
  gap: 16,
} as const;

/** The rows of keys the tray across an upright phone is laid out for unless a screen asks for more. */
export const TRAY_ROWS = 2;

/**
 * The game screen a fight needs for buttons a fingertip can hit (its panel at
 * `PANEL_GROW_MOST`, `scenes/battlePresentation.ts`). An upright phone with less
 * - 375x667, or any iPhone once its browser's bars are up - gives a fight the
 * rows of the tray it has no keys for, one at a time and only until it has this
 * much: the raid's keys are out of sight in a fight, and stood as a black gap
 * under buttons 20 pixels tall (the new-phone testers, 22 Dec 2026). The d-pad
 * and OK never move for it.
 */
export const LOW_STAGE_HEIGHT = 304;

/** The least the pad is shrunk to make room for the smallest game screen beside it. */
export const MIN_PAD_SCALE = 0.75;
/** OK's disc across, as a share of the buttons' height (`ui/touchPad.ts` draws it). */
export const OK_DIAMETER_SHARE = 0.5;
/** BACK's disc across, as a share of the buttons' height. */
export const BACK_DIAMETER_SHARE = 0.38;
/** The least a fingertip asks of a button, in CSS pixels. */
export const FINGERTIP = 44;
/**
 * The least a phone on its side shrinks the pad to, below `MIN_PAD_SCALE`,
 * where the pad's columns and the smallest game screen do not otherwise fit
 * across it: OK is still a fingertip wide. A 320-wide phone on its side
 * (568x320) needs 0.61, and at 0.75 its OK and BACK ran 17 pixels off the
 * right of the glass and over the game (the phone hunt, 6 Dec 2026;
 * firstmate's pick A).
 */
export const LEAST_SIDEWAYS_PAD_SCALE = FINGERTIP / (PAD.buttonsHeight * OK_DIAMETER_SHARE);
/** The most a tall phone grows it: room under the thumbs is spent on bigger controls. */
export const MAX_PAD_SCALE = 1.2;

/** The narrowest the game's column may be on a phone held sideways: the smallest game screen at 1x. */
const MIN_GAME_WIDTH = 320;

const rect = (x: number, y: number, width: number, height: number): Rect => ({
  x,
  y,
  width: Math.max(0, width),
  height: Math.max(0, height),
});

/** The canvas's box once `stage.ts` has fitted the game into `room`, placed on device pixels, and its zoom. */
function placeCanvas(
  room: Rect,
  devicePixelRatio: number,
  lean: number,
  upright: boolean,
): { readonly box: Rect; readonly stage: StageSize } {
  const stage = computeStage(room.width, room.height, devicePixelRatio, upright);
  const width = stage.width * stage.zoom;
  const height = stage.height * stage.zoom;
  return {
    box: rect(
      onDevicePixel(room.x + Math.max(0, (room.width - width) / 2), devicePixelRatio),
      onDevicePixel(room.y + Math.max(0, (room.height - height) * lean), devicePixelRatio),
      width,
      height,
    ),
    stage,
  };
}

export function computeTouchLayout(
  viewportWidth: number,
  viewportHeight: number,
  devicePixelRatio = 1,
  insets: SafeInsets = NO_INSETS,
  /**
   * The rows of keys the screen up names, upright: more than `TRAY_ROWS` are
   * given where the phone has the room, and fewer where the game is short of it
   * (`LOW_STAGE_HEIGHT`).
   */
  trayRows = TRAY_ROWS,
  /** Whether there is a FULL SCREEN button to stand (`TouchLayout.fullScreen`). */
  fullScreenButton = false,
): TouchLayout {
  const width = Math.max(1, Math.floor(viewportWidth));
  const height = Math.max(1, Math.floor(viewportHeight));
  return width > height
    ? landscape(width, height, devicePixelRatio, insets, fullScreenButton)
    : portrait(width, height, devicePixelRatio, insets, Math.max(0, Math.floor(trayRows)), fullScreenButton);
}

/** The page's own buttons - SOUND, SETTINGS and FEEDBACK - side by side. */
export const SYSTEM_BUTTONS = 3;
function systemWidth(): number {
  return PAD.systemSize * SYSTEM_BUTTONS + PAD.chipGap * (SYSTEM_BUTTONS - 1);
}

function portrait(width: number, height: number, ratio: number, insets: SafeInsets, wantedRows: number, fullScreenButton: boolean): TouchLayout {
  const left = insets.left + PAD.margin;
  const right = width - insets.right - PAD.margin;
  // The top bar: SOUND, SETTINGS and FEEDBACK, and the game straight under it, as a
  // Game Boy's screen sits at the top of its face.
  const systemTop = insets.top + PAD.margin / 2;
  const system = rect(right - systemWidth(), systemTop, systemWidth(), PAD.systemSize);
  // FULL SCREEN in the top left, across the bar from them: the one press a
  // phone wants once, apart from the three it may want any time.
  const fullScreen = fullScreenButton ? rect(left, systemTop, PAD.systemSize, PAD.systemSize) : null;
  const roomTop = systemTop + PAD.systemSize + PAD.margin / 2;
  const trayHeight = (scale: number, rows = TRAY_ROWS) => Math.round(PAD.chipHeight * Math.min(1, scale)) * rows + PAD.chipGap * Math.max(0, rows - 1);
  const padHeight = (scale: number) =>
    Math.round(Math.max(PAD.dpad, PAD.buttonsHeight) * scale) + PAD.gap + trayHeight(scale) + PAD.gap;
  const bottom = height - Math.max(PAD.margin, insets.bottom + PAD.margin / 2);
  const designed = PAD.dpad + PAD.buttonsWidth + PAD.gap;
  const byWidth = (right - left) / designed;
  // The game is fitted in the height the pad leaves at its designed size (or
  // as big as the phone's width allows it), and grows down into all of it:
  // an upright screen may be 30 tiles tall (`MAX_UPRIGHT_STAGE_HEIGHT`). Only
  // where that room cannot hold the smallest game screen is it fitted over the
  // smallest pad instead, and the pad is drawn smaller to make way. Then the
  // pad takes everything under the game.
  // The designed room is measured as `byHeight` below measures the pad, so
  // the pad it leaves is the designed one.
  const designedRoom = rect(
    0,
    roomTop,
    width,
    bottom - Math.max(PAD.dpad, PAD.buttonsHeight) * Math.min(1, byWidth) - PAD.gap * 3 - trayHeight(1) - roomTop,
  );
  const atDesign = placeCanvas(designedRoom, ratio, 0, true);
  const fits = atDesign.box.height <= designedRoom.height + 1e-6;
  let fitRoom = fits ? designedRoom : rect(0, roomTop, width, bottom - padHeight(MIN_PAD_SCALE) - roomTop);
  let canvas = fits ? atDesign : placeCanvas(fitRoom, ratio, 0, true);
  const under = canvas.box.y + canvas.box.height + PAD.gap;
  const byHeight = (bottom - under - PAD.gap - trayHeight(1) - PAD.gap) / Math.max(PAD.dpad, PAD.buttonsHeight);
  const padScale = Math.max(MIN_PAD_SCALE, Math.min(MAX_PAD_SCALE, byWidth, byHeight));
  const dpadSize = Math.round(PAD.dpad * padScale);
  const buttonsWidth = Math.round(PAD.buttonsWidth * padScale);
  const buttonsHeight = Math.round(PAD.buttonsHeight * padScale);
  const controlsTop = bottom - Math.max(dpadSize, buttonsHeight);
  const dpad = rect(left, bottom - dpadSize, dpadSize, dpadSize);
  const buttons = rect(right - buttonsWidth, bottom - buttonsHeight, buttonsWidth, buttonsHeight);
  // The game and the pad are sized for two rows whatever the screen names, so
  // neither moves when a screen with more keys opens; a row past two takes
  // the room over the tray, from the menu, and only where it stays clear of
  // the game - on a short phone the tray's keys are drawn smaller instead.
  const trayBottom = controlsTop - PAD.gap;
  const clearOfGame = canvas.box.y + canvas.box.height + PAD.gap / 2;
  let trayRows = Math.max(TRAY_ROWS, wantedRows);
  while (trayRows > TRAY_ROWS && trayBottom - trayHeight(padScale, trayRows) < clearOfGame) {
    trayRows -= 1;
  }
  while (trayRows > wantedRows && canvas.stage.height < LOW_STAGE_HEIGHT) {
    const foot = trayRows > 1 ? trayBottom - trayHeight(padScale, trayRows - 1) - PAD.gap : trayBottom;
    const taller = rect(0, roomTop, width, foot - roomTop);
    const placed = placeCanvas(taller, ratio, 0, true);
    // Never a bigger zoom: the height is for the buttons.
    if (placed.stage.zoom !== canvas.stage.zoom) {
      break;
    }
    fitRoom = taller;
    canvas = placed;
    trayRows -= 1;
  }
  const tray = rect(left, trayBottom - trayHeight(padScale, trayRows), right - left, trayHeight(padScale, trayRows));
  // The gutter gives way before a menu does: every screen is laid out for
  // `MENU_MIN_WIDTH` across, and on a 320-wide phone the gutter left it 304,
  // so every menu ran 8 pixels off the right and took its X with it (the
  // phone hunt, 6 Dec 2026).
  const menuGutter = Math.max(0, Math.min(PAD.margin - 8, Math.floor((width - insets.left - insets.right - MENU_MIN_WIDTH) / 2)));
  return {
    orientation: 'portrait',
    padScale,
    game: fitRoom,
    canvas: canvas.box,
    stage: canvas.stage,
    // A menu covers the game it was opened over, on the gutter everything else stands on.
    menus: rect(insets.left + menuGutter, roomTop, width - insets.left - insets.right - menuGutter * 2, tray.y - PAD.gap / 2 - roomTop),
    glass: rect(insets.left, roomTop, width - insets.left - insets.right, height - insets.bottom - roomTop),
    dpad,
    buttons,
    trays: [tray],
    trayColumns: 4,
    trayRows,
    system,
    fullScreen,
  };
}

function landscape(width: number, height: number, ratio: number, insets: SafeInsets, fullScreenButton: boolean): TouchLayout {
  const designedColumn = Math.max(PAD.dpad, PAD.buttonsWidth) + PAD.margin * 2;
  const sideInsets = Math.max(insets.left, insets.right);
  // The game's column must hold the smallest game screen; the pad shrinks before it does.
  const roomForColumns = (width - MIN_GAME_WIDTH) / 2 - sideInsets;
  // And the columns' height must hold the d-pad (or OK and BACK), the system
  // row over it and two rows of the screen's keys between, each key as big as
  // the pad: on a short phone on its side the pad stood at full size and left
  // its trays the scraps - 66px at 740x330, where THE CHEST's eight keys were
  // slivers no word fitted (the phone hunt, 6 Dec 2026).
  const columnHeight = height - Math.max(PAD.margin * 1.5, insets.bottom + PAD.margin) - (insets.top + PAD.margin) - PAD.systemSize - PAD.chipGap - PAD.gap;
  const byHeight = (columnHeight - PAD.chipGap * (TRAY_ROWS - 1)) / (Math.max(PAD.dpad, PAD.buttonsHeight) + PAD.chipHeight * TRAY_ROWS);
  // Only the width may take it under its floor: a phone too narrow for both
  // columns beside the game at the least pad otherwise has none.
  const byColumns = roomForColumns / designedColumn;
  const floor = Math.max(LEAST_SIDEWAYS_PAD_SCALE, Math.min(MIN_PAD_SCALE, byColumns));
  const padScale = Math.max(floor, Math.min(1, byColumns, byHeight));
  const column = Math.round(designedColumn * padScale) + sideInsets;
  const game = rect(column, insets.top, width - column * 2, height - insets.top - insets.bottom);
  const placed = placeCanvas(game, ratio, 0.5, false);
  const canvas = placed.box;
  // The columns take whatever the game left them.
  const leftColumn = rect(insets.left, 0, canvas.x - insets.left, height);
  const rightStart = canvas.x + canvas.width;
  const rightColumn = rect(rightStart, 0, width - insets.right - rightStart, height);
  const dpadSize = Math.round(PAD.dpad * padScale);
  const buttonsWidth = Math.round(PAD.buttonsWidth * padScale);
  const buttonsHeight = Math.round(PAD.buttonsHeight * padScale);
  // Further off the foot than upright: a phone on its side is held by its ends.
  const bottom = height - Math.max(PAD.margin * 1.5, insets.bottom + PAD.margin);
  const top = insets.top + PAD.margin;
  const centredIn = (column: Rect, size: number) => column.x + (column.width - size) / 2;
  const dpad = rect(centredIn(leftColumn, dpadSize), bottom - dpadSize, dpadSize, dpadSize);
  const buttons = rect(centredIn(rightColumn, buttonsWidth), bottom - buttonsHeight, buttonsWidth, buttonsHeight);
  const inset = (column: Rect): { readonly x: number; readonly width: number } => ({
    x: column.x + PAD.margin,
    width: column.width - PAD.margin * 2,
  });
  const leftInner = inset(leftColumn);
  const rightInner = inset(rightColumn);
  // As big as the portrait bar's, or as big as three fit in the column beside
  // the game on a small phone on its side.
  const systemSize = Math.min(PAD.systemSize, Math.floor((leftInner.width - PAD.chipGap * (SYSTEM_BUTTONS - 1)) / SYSTEM_BUTTONS));
  const system = rect(leftInner.x, top, systemSize * SYSTEM_BUTTONS + PAD.chipGap * (SYSTEM_BUTTONS - 1), systemSize);
  const leftTrayTop = system.y + system.height + PAD.chipGap;
  // FULL SCREEN at the top of the buttons' column, mirroring the three at the
  // top of the d-pad's, and the keys over the buttons start level with the
  // keys over the d-pad under it.
  const fullScreen = fullScreenButton
    ? rect(rightInner.x + rightInner.width - systemSize, top, systemSize, systemSize)
    : null;
  const rightTrayTop = fullScreen ? leftTrayTop : top;
  return {
    orientation: 'landscape',
    padScale,
    game,
    canvas,
    stage: placed.stage,
    // The column the game stands in, the whole height: a menu may cover the
    // game, and the pad's columns either side stay clear to work it.
    menus: rect(canvas.x, 0, canvas.width, height),
    glass: rect(insets.left, insets.top, width - insets.left - insets.right, height - insets.top - insets.bottom),
    dpad,
    buttons,
    trays: [
      rect(leftInner.x, leftTrayTop, leftInner.width, dpad.y - PAD.gap - leftTrayTop),
      rect(rightInner.x, rightTrayTop, rightInner.width, buttons.y - PAD.gap - rightTrayTop),
    ],
    trayColumns: 2,
    trayRows: TRAY_ROWS,
    system,
    fullScreen,
  };
}
