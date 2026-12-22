import { keycapMarkup, keysLineMarkup } from './keycaps';
import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { GridPosition } from '../movement/gridMovement';
import { formatRaidClock } from '../run/raidClock';
import {
  CHART_CELLS,
  CHART_PAN_TILES,
  CLOSE_TILE_GAME_PIXELS,
  chartLight,
  fogChart,
  placeChart,
  type ChartPicture,
  type ChartRect,
  type ChartZoom,
} from '../world/chart';
import { getWorldMap, worldMapName, type WorldMapId } from '../worldMap';
import type { MapLayers } from '../world/tiles';
import type { TileSource } from '../world/tileset/catalogue';
import type { PurseMark } from '../world/purses';
import { chartSheetsFor } from './chartSheets';
import { packChart, paintPacked, type PackedChart } from '../world/chartPainting';
import { REVEAL_TOTAL_MS, revealFrame } from '../world/chartReveal';
import { iconUrl } from './icons';
import { CLOCK_RUNNING } from './pixelUi';
import { MenuOverlay } from './MenuOverlay';
import { isOverlayDismissKey } from './overlayKeyboard';
import { CHART_ZOOM_KEY, RAID_KEY_LETTERS, keyHint } from '../input/keyBindings';

/**
 * THE MAP, on M, anywhere: the whole of the place a raid goes to, drawn from
 * its own tiles, in colour wherever the player has stood and fog everywhere
 * else (`world/chart.ts` is the picture, `world/trodden.ts` the steps). The
 * captain's pick of 25 Nov 2026, in place of a map on THE RAID ARENA's wall.
 *
 * It fills the game's screen. In a raid the world goes on under it - the raid
 * clock runs, as the captain asked, and the hunter keeps walking - so the clock
 * is drawn on it, ticking, and anything the world raises closes it
 * (`WorldScene.updateRaid`). At home nothing is running, and the harbour waits
 * under it - but the map is still the raid's, never the harbour's (the captain,
 * 26 Nov 2026: "we just want the map of the raid"; `BaseScene.openMap`).
 */
/**
 * THE MAP's keys line, along its foot as every screen keeps one (the navigation
 * audit's rule 9; THE MAP named only its Z, in its bar, and never how to leave
 * it - newcomer bug hunt, 6 Dec 2026): the arrows where they pan, Z named by
 * what it will show next, as the bar's Z is, and ESC.
 */
export function chartKeysLine(zoom: ChartZoom, canZoom: boolean): string {
  if (!canZoom) {
    return 'ESC back';
  }
  return zoom === 'close' ? `ARROWS move · ${CHART_ZOOM_KEY} whole · ESC back` : `${CHART_ZOOM_KEY} closer · ESC back`;
}

/**
 * The raid clock on THE MAP's bar, saying in words that it is still running:
 * the pack and the team say CLOCK STOPPED, and the map is the screen over a
 * raid that does not stop it.
 */
export function chartClockMarkup(clockMs: number): string {
  return `<p class="chart-clock"><span class="chart-clock-note">${CLOCK_RUNNING}</span><img src="${iconUrl('raid-clock')}" alt=""><span data-chart-clock>${formatRaidClock(clockMs)}</span></p>`;
}

export interface MapScreenView {
  /** The raid map it is of (`chartOfMap`). */
  readonly subject: ChartSubject;
  /** Whether a tile of the map is known: stood on, in any raid. */
  readonly isKnown: (tile: GridPosition) => boolean;
  /** Where the player is on the chart, when they are on this map at all. */
  readonly standing: GridPosition | null;
  /** The raid clock, in a raid. */
  readonly clockMs?: number;
  /**
   * A place coming up out of the fog (`world/chartReveal.ts`): the map opens on
   * the whole place as it was without it, the square flashes and fills in, its
   * name goes up with a jingle, and the map goes away by itself.
   */
  readonly reveal?: {
    readonly name: string;
    readonly rect: ChartRect;
    /** What was known before the place was filled in. */
    readonly wasKnown: (tile: GridPosition) => boolean;
  };
  /** Trainers the player has walked beside who would still pay their prize (`world/purses.ts`), each marked with a coin. */
  readonly purses?: readonly PurseMark[];
  /**
   * Where the raid's compass points (`WorldScene.raidWay`), pinned: gold to the
   * job, the stake or the gym, green to the way out. The compass already says
   * which way it is, so the pin gives away no lane through the fog - only where
   * the needle ends. Without it THE MAP was fog and a red dot the moment Oak
   * named WESTWARD ROAD (the menus hunt, 2 Dec 2026). Off the close view it
   * stands at the frame's edge, on the line towards it.
   */
  readonly goal?: { readonly tile: GridPosition; readonly out: boolean } | null;
  /**
   * Where the bag of what the last raid lost lies, while there is anything in
   * it (`run/lostHaul.ts`): the player knows where they fell, so it is no more
   * of a secret than the goal, and is held at the close view's edge as the goal
   * is. The losing card showed ₽32 lying WHERE YOU FELL, and nothing on the one
   * raid it waits said where that was (a newcomer, 22 Dec 2026).
   */
  readonly lost?: GridPosition | null;
}

/** A map's picture in colour and the same under fog, painted once a page: a map does not change while a page is open. */
interface PaintedChart {
  readonly colour: ChartPicture;
  readonly fogged: ChartPicture;
}

/**
 * What THE MAP is of: a place's tile layers, the sheets they are drawn from, the
 * part of it shown, and its name. It is always a raid's map (`chartOfMap`):
 * the one being raided, or at home the one the next raid lands on.
 */
export interface ChartSubject {
  /** What its picture is kept under while the page is open: a place drawn differently is a different key. */
  readonly key: string;
  readonly name: string;
  readonly layers: MapLayers;
  readonly sources: readonly TileSource[];
  readonly rect: ChartRect;
}

/** A raid's map as THE MAP shows it: the outdoors of a map of several places, else all of it. */
export function chartOfMap(mapId: WorldMapId): ChartSubject {
  const map = getWorldMap(mapId);
  return {
    key: `map:${mapId}`,
    name: worldMapName(mapId),
    layers: map.layers,
    sources: map.tileset.sources,
    rect: map.areas?.[0]?.rect ?? { x: 0, y: 0, width: map.width, height: map.height },
  };
}

const painted = new Map<string, Promise<PaintedChart>>();

function paintedChart(subject: ChartSubject): Promise<PaintedChart> {
  const held = painted.get(subject.key);
  if (held) {
    return held;
  }
  const painting = chartSheetsFor(subject.sources).then((sheets) => {
    const height = subject.layers.ground.tiles.length;
    const width = subject.layers.ground.tiles.reduce((widest, row) => Math.max(widest, row.length), 0);
    const { packed, transfer } = packChart(subject.layers, { width, height }, subject.rect, sheets);
    return paintOffThread(packed, transfer);
  });
  painting.catch(() => painted.delete(subject.key));
  painted.set(subject.key, painting);
  return painting;
}

/**
 * Paints a place's pictures in a worker of its own (`chartWorker.ts`), so the
 * page goes on drawing meanwhile; where there are no workers - the tests - it
 * paints them here.
 */
function paintOffThread(packed: PackedChart, transfer: ArrayBuffer[]): Promise<PaintedChart> {
  if (typeof Worker === 'undefined') {
    return Promise.resolve(paintPacked(packed));
  }
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./chartWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<PaintedChart>) => {
      worker.terminate();
      resolve(event.data);
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(`THE MAP could not be painted: ${event.message}`));
    };
    worker.postMessage(packed, transfer);
  });
}

/**
 * Starts painting a raid map's chart as the raid begins, so the first M of the
 * raid opens on a picture already made rather than waiting a third of a second
 * for it. Painted once a page, as an opening would.
 */
export function warmChart(mapId: WorldMapId): void {
  void paintedChart(chartOfMap(mapId)).catch(() => undefined);
}

export class MapScreen {
  private readonly overlay: MenuOverlay;
  private readonly rect: ChartRect;
  private readonly canvas: HTMLCanvasElement;
  private readonly frame: HTMLElement;
  private readonly here: HTMLElement | null;
  private readonly zoomTag: HTMLElement;
  private readonly keys: HTMLElement;
  private readonly clock: HTMLElement | null;
  private readonly resize: ResizeObserver | null;
  private readonly standing: GridPosition | null;
  /** The coins on the chart, each beside the trainer it marks. */
  private readonly purses: readonly { readonly mark: PurseMark; readonly element: HTMLElement }[];
  /** The bag where they fell (`MapScreenView.lost`), and over it the compass's goal (`MapScreenView.goal`), pinned. */
  private readonly pins: readonly { readonly tile: GridPosition; readonly element: HTMLElement }[];
  /** The picture as seen this opening, colour and fog together, ready to draw from. */
  private source: HTMLCanvasElement | null = null;
  /** For a place coming up: the map as it was, and when the moment began. */
  private before: HTMLCanvasElement | null = null;
  private readonly reveal: MapScreenView['reveal'];
  private revealStart: number | null = null;
  private revealFrameId: number | undefined;
  private cheered = false;
  private readonly edge: HTMLElement | null;
  private readonly cheer: HTMLElement | null;
  private zoom: ChartZoom;
  /** The tile the close view is centred on, moved by the arrows. */
  private centre: GridPosition;
  private closed = false;
  /** How many tiles of the map are in colour, once it is drawn: for a playtest to read. */
  public knownTiles: number | null = null;

  private readonly onClose: () => void;

  public constructor(scene: Phaser.Scene, view: MapScreenView, onClose: () => void) {
    this.onClose = onClose;
    this.rect = view.subject.rect;
    this.standing = view.standing;
    this.reveal = view.reveal;
    // Somewhere on the map, it opens close round where they stand: a walk is a
    // road at that size, and a hair's width with the whole vale on screen. A
    // place coming up is seen whole, with the vale round it.
    this.zoom = view.standing && !view.reveal ? 'close' : 'whole';
    this.centre = view.standing ?? { x: this.rect.x + Math.floor(this.rect.width / 2), y: this.rect.y + Math.floor(this.rect.height / 2) };
    this.overlay = new MenuOverlay(scene, 'chart-screen', (event) => this.onKey(event));
    this.overlay.root.setAttribute('aria-label', `Map of ${view.subject.name}`);
    this.overlay.root.innerHTML = `
      <div class="chart-bar">
        <h2 class="chart-name">${view.subject.name.toUpperCase()}</h2>
        <button type="button" class="chart-zoom" data-chart-zoom${view.reveal ? ' hidden' : ''}></button>
        ${view.clockMs === undefined ? '' : chartClockMarkup(view.clockMs)}
        <button type="button" class="chart-close" data-chart-close aria-label="Close the map"></button>
      </div>
      <div class="chart-frame" data-chart-frame>
        <canvas class="chart-canvas" data-chart-canvas></canvas>
        ${view.standing ? '<span class="chart-here" data-chart-here hidden></span>' : ''}
        ${
          view.reveal
            ? `<span class="chart-reveal-edge" data-chart-edge hidden></span><span class="chart-reveal-cheer" data-chart-cheer hidden><span class="chart-reveal-name">${view.reveal.name}</span>${'<i></i>'.repeat(8)}</span>`
            : ''
        }
      </div>
      <p class="chart-keys" data-chart-keys></p>`;
    const frameOf = this.overlay.root.querySelector<HTMLElement>('[data-chart-frame]')!;
    const inChart = (tile: GridPosition): boolean =>
      tile.x >= this.rect.x && tile.y >= this.rect.y && tile.x < this.rect.x + this.rect.width && tile.y < this.rect.y + this.rect.height;
    this.purses = (view.purses ?? []).filter((mark) => inChart(mark.tile)).map((mark) => {
      const element = document.createElement('span');
      element.className = 'chart-purse';
      element.hidden = true;
      element.setAttribute('role', 'img');
      element.setAttribute('aria-label', `${mark.name} still pays`);
      element.title = `${mark.name} still pays`;
      // Under the player's own mark, which is drawn last so it is never hidden.
      frameOf.insertBefore(element, frameOf.querySelector('[data-chart-here]'));
      return { mark, element };
    });
    // Over the coins, under the player's own mark.
    const pin = (tile: GridPosition, className: string, said: string): { tile: GridPosition; element: HTMLElement } => {
      const element = document.createElement('span');
      element.className = className;
      element.hidden = true;
      element.setAttribute('role', 'img');
      element.setAttribute('aria-label', said);
      frameOf.insertBefore(element, frameOf.querySelector('[data-chart-here]'));
      return { tile, element };
    };
    const { goal, lost } = view;
    this.pins = [
      ...(lost && inChart(lost) ? [pin(lost, 'chart-lost', 'Your things, where you fell')] : []),
      ...(goal && inChart(goal.tile) ? [pin(goal.tile, `chart-goal${goal.out ? ' is-out' : ''}`, goal.out ? 'The way out' : 'Where the raid is going')] : []),
    ];
    this.canvas = this.overlay.root.querySelector<HTMLCanvasElement>('[data-chart-canvas]')!;
    this.frame = this.overlay.root.querySelector<HTMLElement>('[data-chart-frame]')!;
    this.here = this.overlay.root.querySelector<HTMLElement>('[data-chart-here]');
    this.zoomTag = this.overlay.root.querySelector<HTMLElement>('[data-chart-zoom]')!;
    this.zoomTag.onclick = () => this.toggleZoom();
    this.keys = this.overlay.root.querySelector<HTMLElement>('[data-chart-keys]')!;
    this.clock = this.overlay.root.querySelector<HTMLElement>('[data-chart-clock]');
    this.edge = this.overlay.root.querySelector<HTMLElement>('[data-chart-edge]');
    this.cheer = this.overlay.root.querySelector<HTMLElement>('[data-chart-cheer]');
    this.overlay.root.querySelector<HTMLButtonElement>('[data-chart-close]')!.onclick = () => this.close();
    this.nameZoom();
    this.resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.draw());
    this.resize?.observe(this.frame);
    audioManager.play('menuOpen');
    paintedChart(view.subject).then(
      ({ colour, fogged }) => {
        if (this.closed) {
          return;
        }
        const light = chartLight(this.rect, view.isKnown);
        this.knownTiles = light.filter((each) => each === 'known').length;
        this.source = toCanvas(fogChart(colour, fogged, this.rect, light));
        if (view.reveal) {
          this.before = toCanvas(fogChart(colour, fogged, this.rect, chartLight(this.rect, view.reveal.wasKnown)));
          this.revealStart = performance.now();
          this.playReveal();
          return;
        }
        this.draw();
      },
      () => {
        // A sheet that would not load leaves the frame dark rather than the game stuck behind it.
        this.knownTiles = 0;
      },
    );
  }

  public get isOpen(): boolean {
    return !this.closed;
  }

  /** Which view is up: for a playtest to read. */
  public get zoomed(): ChartZoom {
    return this.zoom;
  }

  /** The clock, as the raid has it this frame. */
  public setClock(remainingMs: number): void {
    if (this.clock) {
      const text = formatRaidClock(remainingMs);
      if (this.clock.textContent !== text) {
        this.clock.textContent = text;
      }
    }
  }

  /** Whether a place is still coming up: for a playtest to read. */
  public get revealing(): boolean {
    return this.reveal !== undefined && !this.closed && (this.revealStart === null || performance.now() - this.revealStart < REVEAL_TOTAL_MS);
  }

  public close(): void {
    if (this.closed) {
      return;
    }
    this.closed = true;
    if (this.revealFrameId !== undefined) {
      cancelAnimationFrame(this.revealFrameId);
    }
    this.resize?.disconnect();
    this.overlay.destroy();
    this.source = null;
    audioManager.play('menuClose');
    this.onClose();
  }

  private onKey(event: KeyboardEvent): void {
    if (this.reveal) {
      // A place coming up is watched, not driven: a key once the name is up
      // goes on, and ESC goes on at any moment, the place already filled in.
      if (event.key === 'Escape' || (this.cheered && (event.key === ' ' || event.key === 'Enter' || event.key.toLowerCase() === RAID_KEY_LETTERS.map.toLowerCase()))) {
        event.preventDefault();
        this.close();
      }
      return;
    }
    if (isOverlayDismissKey(event, RAID_KEY_LETTERS.map)) {
      event.preventDefault();
      this.close();
      return;
    }
    const key = event.key.toLowerCase();
    if (key === CHART_ZOOM_KEY.toLowerCase()) {
      event.preventDefault();
      // Nothing to change on a place that is only ever seen whole.
      if (!this.zoomTag.hidden) {
        this.toggleZoom();
      }
      return;
    }
    const step = PAN_KEYS[key];
    if (step && this.zoom === 'close' && !this.zoomTag.hidden) {
      event.preventDefault();
      this.centre = {
        x: Math.min(this.rect.x + this.rect.width - 1, Math.max(this.rect.x, this.centre.x + step[0] * CHART_PAN_TILES)),
        y: Math.min(this.rect.y + this.rect.height - 1, Math.max(this.rect.y, this.centre.y + step[1] * CHART_PAN_TILES)),
      };
      this.draw();
    }
  }

  private toggleZoom(): void {
    this.zoom = this.zoom === 'close' ? 'whole' : 'close';
    if (this.zoom === 'close' && this.standing) {
      this.centre = this.standing;
    }
    audioManager.play('select');
    this.nameZoom();
    this.draw();
  }

  /** The zoom key, named by what it will show next, as every key the game names is. */
  private nameZoom(): void {
    this.zoomTag.innerHTML = keycapMarkup(keyHint(CHART_ZOOM_KEY, this.zoom === 'close' ? 'WHOLE' : 'CLOSER'));
    this.nameKeys();
  }

  /**
   * The keys line, for what the map can do as it is now. It carries the line
   * it was written from (`data-keys`), as every screen's keys line does
   * (`pixelScreen`), so the touch pad says it whole and offers its Z on the
   * tray: without it a phone read "closer · BACK back", Z's word with no key
   * to press and the pad's BACK said twice (the phone hunt, 6 Dec 2026).
   */
  private nameKeys(): void {
    const line = chartKeysLine(this.zoom, !this.zoomTag.hidden);
    if (this.keys.dataset.keys === line) {
      return;
    }
    this.keys.dataset.keys = line;
    this.keys.innerHTML = keysLineMarkup(line);
  }

  /** Where a rectangle of the map is in the frame, in device pixels. */
  private squareOnScreen(rect: ChartRect, place: { readonly tilePixels: number; readonly left: number; readonly top: number }): { x: number; y: number; width: number; height: number } {
    return {
      x: place.left + (rect.x - this.rect.x) * place.tilePixels,
      y: place.top + (rect.y - this.rect.y) * place.tilePixels,
      width: rect.width * place.tilePixels,
      height: rect.height * place.tilePixels,
    };
  }

  /** One frame of a place coming up, and the next asked for until it is over. */
  private playReveal(): void {
    if (this.closed || this.revealStart === null) {
      return;
    }
    const frame = revealFrame(performance.now() - this.revealStart);
    this.draw(frame.risen);
    if (this.edge) {
      this.edge.hidden = !frame.edge || frame.cheer;
    }
    if (frame.cheer && !this.cheered) {
      this.cheered = true;
      if (this.cheer) {
        this.cheer.hidden = false;
      }
      audioManager.play('placeFilledIn');
    }
    if (frame.done) {
      this.close();
      return;
    }
    this.revealFrameId = requestAnimationFrame(() => this.playReveal());
  }

  /** The picture at the size the frame is now, in the screen's own pixels: for a place coming up, `risen` of it come up. */
  private draw(risen = 1): void {
    const source = this.source;
    if (!source || this.closed) {
      return;
    }
    if (this.reveal && this.revealStart !== null && risen === 1 && !this.cheered) {
      // A resize mid-moment redraws the frame the moment is on.
      risen = revealFrame(performance.now() - this.revealStart).risen;
    }
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(this.frame.clientWidth * ratio));
    const height = Math.max(1, Math.round(this.frame.clientHeight * ratio));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    const context = this.canvas.getContext('2d');
    if (!context) {
      return;
    }
    // A game pixel in device pixels: close up, a tile is four of them, whole.
    const unit = Number.parseFloat(getComputedStyle(this.overlay.root).getPropertyValue('--u')) || 2;
    const cellPixels = Math.max(1, Math.round((unit * ratio * CLOSE_TILE_GAME_PIXELS) / CHART_CELLS));
    // A place small enough to fit whole at least as big as close up - a small
    // player map - is only ever shown whole, and Z has nothing to change.
    const whole = placeChart(this.rect, { width, height }, 'whole', this.centre, cellPixels);
    const fitsWhole = whole.tilePixels >= cellPixels * CHART_CELLS;
    this.zoomTag.hidden = Boolean(this.reveal) || fitsWhole;
    this.nameKeys();
    const place = this.reveal
      ? placeChart(this.rect, { width, height }, 'close', revealCentre(this.reveal.rect), revealCellPixels(this.reveal.rect, height))
      : fitsWhole
        ? placeChart(
            this.rect,
            { width, height },
            'close',
            { x: this.rect.x + Math.floor(this.rect.width / 2), y: this.rect.y + Math.floor(this.rect.height / 2) },
            Math.floor(whole.tilePixels / CHART_CELLS),
          )
        : placeChart(this.rect, { width, height }, this.zoom, this.centre, cellPixels);
    // Close up the cells are drawn whole and sharp; the whole place is shrunk
    // smoothly, because a quarter-tile is finer than the screen has pixels for
    // and a nearest pick would drop one-tile lanes.
    // Only the whole of a place too big for the frame is shrunk, smoothly; every
    // other view is a whole number of device pixels a cell, and drawn sharp.
    context.imageSmoothingEnabled = !this.reveal && !fitsWhole && this.zoom === 'whole';
    context.imageSmoothingQuality = 'high';
    context.clearRect(0, 0, width, height);
    const drawn = { width: this.rect.width * place.tilePixels, height: this.rect.height * place.tilePixels };
    const reveal = this.reveal;
    if (reveal && this.before && risen < 1) {
      context.drawImage(this.before, place.left, place.top, drawn.width, drawn.height);
      // The colour comes up from the middle of the square to its corners.
      const square = this.squareOnScreen(reveal.rect, place);
      if (risen > 0) {
        context.save();
        context.beginPath();
        context.arc(square.x + square.width / 2, square.y + square.height / 2, (Math.hypot(square.width, square.height) / 2) * risen, 0, Math.PI * 2);
        context.clip();
        context.drawImage(source, place.left, place.top, drawn.width, drawn.height);
        context.restore();
      }
    } else {
      context.drawImage(source, place.left, place.top, drawn.width, drawn.height);
    }
    if (reveal) {
      const square = this.squareOnScreen(reveal.rect, place);
      for (const element of [this.edge, this.cheer]) {
        if (element) {
          element.style.left = `${square.x / ratio}px`;
          element.style.top = `${square.y / ratio}px`;
          element.style.width = `${square.width / ratio}px`;
          element.style.height = `${square.height / ratio}px`;
        }
      }
    }
    for (const { mark, element } of this.purses) {
      element.hidden = false;
      element.style.left = `${(place.left + (mark.tile.x - this.rect.x + 0.5) * place.tilePixels) / ratio}px`;
      element.style.top = `${(place.top + (mark.tile.y - this.rect.y + 0.5) * place.tilePixels) / ratio}px`;
    }
    for (const { tile, element } of this.pins) {
      // Off the close view, it is held at the frame's edge on the line from
      // the middle towards it, a pin's width in, so the way is still shown.
      const atX = (place.left + (tile.x - this.rect.x + 0.5) * place.tilePixels) / ratio;
      const atY = (place.top + (tile.y - this.rect.y + 0.5) * place.tilePixels) / ratio;
      const across = width / ratio;
      const down = height / ratio;
      const inset = unit * 6;
      const [midX, midY] = [across / 2, down / 2];
      const reach = Math.max(
        1,
        Math.abs(atX - midX) / Math.max(1, midX - inset),
        Math.abs(atY - midY) / Math.max(1, midY - inset),
      );
      element.hidden = false;
      element.classList.toggle('is-edge', reach > 1);
      element.style.left = `${Math.round(midX + (atX - midX) / reach)}px`;
      element.style.top = `${Math.round(midY + (atY - midY) / reach)}px`;
    }
    if (this.here && this.standing) {
      this.here.hidden = false;
      this.here.style.left = `${(place.left + (this.standing.x - this.rect.x + 0.5) * place.tilePixels) / ratio}px`;
      this.here.style.top = `${(place.top + (this.standing.y - this.rect.y + 0.5) * place.tilePixels) / ratio}px`;
    }
  }
}

/** The middle of a place coming up: the moment is framed on it. */
function revealCentre(rect: ChartRect): GridPosition {
  return { x: rect.x + Math.floor(rect.width / 2), y: rect.y + Math.floor(rect.height / 2) };
}

/**
 * How close a place coming up is drawn: as many whole device pixels a cell as
 * leave it about half the frame high, so it is the thing on screen and the fog
 * all round it says where in the vale it is.
 */
function revealCellPixels(rect: ChartRect, frameHeight: number): number {
  return Math.max(1, Math.floor((frameHeight * 0.55) / (rect.height * CHART_CELLS)));
}

/** A picture as a canvas to draw from. */
function toCanvas(picture: ChartPicture): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = picture.width;
  canvas.height = picture.height;
  canvas.getContext('2d')?.putImageData(new ImageData(picture.data, picture.width, picture.height), 0, 0);
  return canvas;
}

/** The arrows and W, A, S and D pan the close view, as they walk everywhere else. */
const PAN_KEYS: Readonly<Record<string, readonly [number, number]>> = {
  arrowup: [0, -1],
  arrowdown: [0, 1],
  arrowleft: [-1, 0],
  arrowright: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
};
