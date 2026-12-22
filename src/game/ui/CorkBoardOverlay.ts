import type Phaser from 'phaser';
import { corkBoardMarkup, type BoardSlip, type CorkBoard } from '../base/corkBoard';
import type { GridPosition } from '../movement/gridMovement';
import { paintMinimap, type Minimap } from '../world/minimap';
import type { WorldMapId } from '../worldMap';
import { corkOutOfSight, corkRestFor, outOfSightLabel, pinOnPicture, type CorkRow } from './corkRows';
import { MenuOverlay } from './MenuOverlay';
import { isOverlayDismissKey } from './overlayKeyboard';

/**
 * The room a slip's little map has, in game pixels, where the stylesheet says
 * none: the map is shrunk to fit it whole. The stylesheet gives a slip more on
 * a screen with the room for it (`--cork-map-w`, `--cork-map-h`).
 */
export const CORK_MAP_ROOM = { width: 46, height: 36 } as const;

/** The room the stylesheet gives a slip's map on this screen. */
function mapRoom(root: HTMLElement): { readonly width: number; readonly height: number } {
  const board = root.querySelector('.cork-board');
  const style = board ? getComputedStyle(board) : undefined;
  const read = (name: string, fallback: number): number => {
    const value = Number.parseInt(style?.getPropertyValue(name) ?? '', 10);
    return Number.isFinite(value) && value > 0 ? value : fallback;
  };
  return { width: read('--cork-map-w', CORK_MAP_ROOM.width), height: read('--cork-map-h', CORK_MAP_ROOM.height) };
}

/** A pin's colours on a slip's map: its ring, its head and the light on it. */
const PIN_INKS = {
  ring: '#2e2016',
  thing: ['#e03828', '#ffb0a0'],
  ride: ['#2e9d57', '#b8f0c8'],
} as const;

/**
 * The board and Oak's box hang in the middle of the screen, and a middle is
 * half a game pixel off wherever the room left over is odd: a pixel and a half
 * of screen at three to one, which draws every slip's edge soft. Each is moved
 * back onto the grid of game pixels, measured where the stylesheet put it.
 */
function snapToGamePixels(root: HTMLElement): void {
  const unit = Number.parseFloat(getComputedStyle(root).getPropertyValue('--u')) || 0;
  if (unit <= 0) {
    return;
  }
  const hung = [...root.querySelectorAll<HTMLElement>('.cork, .cork-talk')];
  hung.forEach((each) => { each.style.translate = ''; });
  const origin = root.getBoundingClientRect();
  const offsets = hung.map((each) => {
    const box = each.getBoundingClientRect();
    return { x: (box.left - origin.left) % unit, y: (box.top - origin.top) % unit };
  });
  hung.forEach((each, index) => {
    const { x, y } = offsets[index];
    each.style.translate = x > 0.01 || y > 0.01 ? `${-x}px ${-y}px` : '';
  });
}

function rowsOf(pane: HTMLElement): CorkRow[] {
  const rows = new Map<number, CorkRow>();
  for (const slip of pane.querySelectorAll<HTMLElement>('.cork-slip')) {
    const row = rows.get(slip.offsetTop);
    rows.set(slip.offsetTop, {
      top: slip.offsetTop,
      bottom: Math.max(row?.bottom ?? 0, slip.offsetTop + slip.offsetHeight),
      slips: (row?.slips ?? 0) + 1,
    });
  }
  return [...rows.values()].sort((a, b) => a.top - b.top);
}

const headOf = (pane: HTMLElement): number => Number.parseFloat(getComputedStyle(pane).paddingTop) || 0;

/**
 * A board with more pinned to it than its frame holds shows whole rows only: a
 * slip is half the board high, and cut through it was a line of torn paper
 * along the frame. The pane is cut to the rows that fit from the top, so the
 * board hugs them as it opens, and is given room under its last row so that
 * it can always rest with a row at its top.
 */
function hangRows(root: HTMLElement): void {
  const cork = root.querySelector<HTMLElement>('.cork:not(.is-bare)');
  const pane = cork?.querySelector<HTMLElement>('.cork-pinned');
  if (!cork || !pane) {
    return;
  }
  cork.classList.remove('is-long');
  pane.style.height = '';
  pane.style.paddingBottom = '';
  if (pane.scrollHeight > pane.clientHeight + 1) {
    cork.classList.add('is-long');
    const rows = rowsOf(pane);
    const head = headOf(pane);
    const whole = rows.filter((row) => row.bottom <= pane.clientHeight);
    // A window too short for one row scrolls as it likes: there is no whole row to keep.
    if (whole.length > 0) {
      const room = whole[whole.length - 1].bottom;
      pane.style.height = `${room}px`;
      const last = rows[rows.length - 1];
      const rest = corkRestFor(rows, rows.length - 1, 0, room, head);
      pane.style.paddingBottom = `${Math.max(0, rest + room - last.bottom)}px`;
    }
  }
  const focused = document.activeElement instanceof HTMLElement ? document.activeElement.closest<HTMLElement>('.cork-slip') : null;
  if (focused && pane.contains(focused)) {
    showRowOf(pane, focused);
  }
  markOutOfSight(cork, pane);
}

/** Scrolls the cork by whole rows until the slip's row shows. */
function showRowOf(pane: HTMLElement, slip: HTMLElement): void {
  const rows = rowsOf(pane);
  const rest = corkRestFor(rows, rows.findIndex((row) => row.top === slip.offsetTop), pane.scrollTop, pane.clientHeight, headOf(pane));
  if (Math.abs(rest - pane.scrollTop) > 0.5) {
    pane.scrollTop = rest;
  }
}

/** Draws the cork's foot up over the first row that does not fit, and writes the count on it. */
function markOutOfSight(cork: HTMLElement, pane: HTMLElement): void {
  const foot = cork.querySelector<HTMLElement>('[data-cork-foot]');
  if (!foot) {
    return;
  }
  const { above, below, fold } = corkOutOfSight(rowsOf(pane), pane.scrollTop, pane.clientHeight);
  foot.textContent = outOfSightLabel(above, below);
  const reach = fold === undefined ? 0 : pane.getBoundingClientRect().top + fold;
  foot.style.height = '';
  if (fold !== undefined) {
    foot.style.height = `${foot.getBoundingClientRect().bottom - reach}px`;
  }
}

/** Oak's line about the slip the cursor is on. */
function lineShown(talk: HTMLElement | null): HTMLElement | null {
  return talk?.querySelector<HTMLElement>('.cork-says:not([hidden])') ?? null;
}

/** Whether there is more of a line than shows. */
const hasMore = (line: HTMLElement): boolean => line.scrollLeft + line.clientWidth < line.scrollWidth - 1;

/**
 * On a phone Oak talks in the letters everybody on a map does, two rows at a
 * time, each two a column beside the last (`.cork-talk` in `style.css`), so a
 * long rumour is read as his talk in his lab is: OK turns to the next two rows,
 * and past the last it starts again.
 * Anywhere else the whole of it shows and there is nothing to turn. Returns
 * whether it turned.
 */
function turnTheTalk(talk: HTMLElement | null): boolean {
  const line = lineShown(talk);
  if (!talk || !line || line.scrollWidth <= line.clientWidth + 1) {
    return false;
  }
  // By the column's own width: a phone's is a fraction of a pixel, and `clientWidth` is a whole number.
  const wide = line.getBoundingClientRect().width || line.clientWidth;
  line.scrollLeft = hasMore(line) ? (Math.round(line.scrollLeft / wide) + 1) * wide : 0;
  markMoreTalk(talk);
  return true;
}

/** Shows the mark that says OK has more to turn to. */
function markMoreTalk(talk: HTMLElement | null): void {
  const line = lineShown(talk);
  const mark = talk?.querySelector<HTMLElement>('.cork-more');
  if (line && mark) {
    mark.hidden = !hasMore(line);
  }
}

function paintSlipMap(canvas: HTMLCanvasElement, picture: Minimap, slip: BoardSlip, unit: number, key: string): void {
  const context = canvas.getContext('2d');
  if (!context) {
    return;
  }
  const painted = paintMinimap(picture, 1);
  canvas.width = painted.width;
  canvas.height = painted.height;
  context.putImageData(new ImageData(painted.data, painted.width, painted.height), 0, 0);
  const pin = (tile: GridPosition, [head, light]: readonly [string, string]): void => {
    const { x, y } = pinOnPicture(picture, tile);
    context.fillStyle = PIN_INKS.ring;
    context.fillRect(x - 2, y - 2, 5, 5);
    context.fillStyle = head;
    context.fillRect(x - 1, y - 1, 3, 3);
    context.fillStyle = light;
    context.fillRect(x - 1, y - 1, 1, 1);
  };
  // The ride first, so a thing that lies beside it is the pin on top.
  if (slip.ride) {
    pin(slip.ride.at, PIN_INKS.ride);
  }
  for (const tile of slip.pins) {
    pin(tile, PIN_INKS.thing);
  }
  // On whole game pixels, as every picture on a screen is.
  canvas.style.width = `${painted.width * unit}px`;
  canvas.style.height = `${painted.height * unit}px`;
  canvas.dataset.painted = key;
}

/**
 * Oak's cork board up close (`base/corkBoard.ts`): walked up to in his lab, or
 * shown by Oak at THE RAID ARENA's rail while the lab is under the cloud. The
 * arrows move from slip to slip and Oak's line under the board follows; ESC,
 * BACK or the cross puts it away. Nothing on it is chosen.
 *
 * `picture` is the map of a place as this save knows it, shrunk to fit the
 * room it is given: the caller holds the save and the maps, this holds neither.
 */
export function openCorkBoard(
  scene: Phaser.Scene,
  board: CorkBoard,
  picture: (mapId: WorldMapId, room: { readonly width: number; readonly height: number }) => Minimap | undefined,
  onClose: () => void,
  place?: string,
): MenuOverlay {
  let closed = false;
  const close = (): void => {
    if (closed) {
      return;
    }
    closed = true;
    overlay.destroy();
    onClose();
  };
  const overlay: MenuOverlay = new MenuOverlay(scene, 'cork-menu pixel-ui wood-floor', (event) => {
    if (isOverlayDismissKey(event)) {
      event.preventDefault();
      close();
      return;
    }
    if (overlay.moveCursor(event.key)) {
      event.preventDefault();
      return;
    }
    if ((event.key === ' ' || event.key === 'Enter') && turnTheTalk(talkOf())) {
      event.preventDefault();
    }
  });
  const talkOf = (): HTMLElement | null => overlay.root.querySelector<HTMLElement>('.cork-talk');
  overlay.root.setAttribute('aria-label', "Professor Oak's board");
  // A map is painted once the screen knows how big a game pixel is and how
  // much room a slip has, and again only if either changes.
  const pictures = new Map<string, Minimap | undefined>();
  let said: string | undefined;
  overlay.onMeasure = (unit) => {
    const room = mapRoom(overlay.root);
    const key = `${unit}:${room.width}x${room.height}`;
    for (const canvas of overlay.root.querySelectorAll<HTMLCanvasElement>('canvas[data-cork-map]')) {
      const slip = board.slips.find((each) => each.id === canvas.dataset.corkMap);
      if (!slip || canvas.dataset.painted === key) {
        continue;
      }
      const cached = `${slip.mapId}:${room.width}x${room.height}`;
      if (!pictures.has(cached)) {
        pictures.set(cached, picture(slip.mapId, room));
      }
      const map = pictures.get(cached);
      if (map) {
        paintSlipMap(canvas, map, slip, unit, key);
      }
    }
  };
  overlay.onLaidOut = () => {
    hangRows(overlay.root);
    snapToGamePixels(overlay.root);
    // The cursor on another slip shows another line, from its first row.
    const line = lineShown(talkOf());
    if (line && line.dataset.shownBy !== said) {
      said = line.dataset.shownBy;
      line.scrollLeft = 0;
    }
    markMoreTalk(talkOf());
  };
  overlay.root.innerHTML = corkBoardMarkup(board, place);
  const cork = overlay.root.querySelector<HTMLElement>('.cork');
  const pane = cork?.querySelector<HTMLElement>('.cork-pinned');
  if (cork && pane) {
    // The cursor brings its own row into view, whole; a wheel or a finger moves the cork a row at a time.
    pane.addEventListener('focusin', (event) => {
      const slip = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('.cork-slip') : null;
      if (slip) {
        showRowOf(pane, slip);
        markOutOfSight(cork, pane);
      }
    });
    pane.addEventListener('scroll', () => markOutOfSight(cork, pane));
  }
  // A finger on what he says turns it, as one on the box he talks in out on a map does.
  talkOf()?.addEventListener('click', () => turnTheTalk(talkOf()));
  overlay.root.querySelector<HTMLButtonElement>('[data-cork-close]')!.onclick = close;
  overlay.refocus('[data-cursor-start]', '[data-cork-close]');
  return overlay;
}
