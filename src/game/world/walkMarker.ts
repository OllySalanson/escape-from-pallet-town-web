import type Phaser from 'phaser';
import type { GridPosition } from '../movement/gridMovement';
import { ensureTexture } from '../ui/paintedTexture';
import type { PaintedPicture } from './minimap';
import { TILE_SIZE } from '../worldMap';
import { atRow, FIGURE_BAND, TAP_REFUSED_DEPTH } from './depths';

/**
 * Where a tapped walk is going, shown with no words: a small white ring that
 * drops onto the tile tapped - big, then its own size - and breathes there
 * while the player walks to it, pops as they arrive, and is gone the moment
 * the walk is called off. A spot that cannot be reached gets a red cross that
 * shakes its head and fades, and nobody moves. Stardew Valley's phone port and
 * Animal Crossing: Pocket Camp both drop a mark where the finger was; this one
 * is drawn in FireRed's own whites and the navy of its floor arrows.
 *
 * What it shows at any moment is a pure function of how long since the tap
 * (`walkMarkerFrame`), so it is held by a test rather than by eye.
 */

type Inks = Readonly<Record<string, readonly [number, number, number]>>;

/** White, its lower rim a shade down (light from the top left), outlined in the navy of FireRed's floor arrows. */
const RING_INKS: Inks = { W: [248, 248, 248], S: [192, 200, 216], D: [56, 64, 88] };

/** The ring as it drops: wider than the tile, for a frame. */
const RING_DROP: readonly string[] = [
  '......DDDDDDDD......',
  '...DDDWWWWWWWWDDD...',
  '..DWWWWDDDDDDWWWWD..',
  '.DWWDDD......DDDWWD.',
  'DWWD............DWWD',
  'DWWD............DWWD',
  'DSSD............DSSD',
  '.DSSDDD......DDDSSD.',
  '..DSSSSDDDDDDSSSSD..',
  '...DDDSSSSSSSSDDD...',
  '......DDDDDDDD......',
];

/** The ring at rest: the tile's own width. */
const RING_FULL: readonly string[] = [
  '....DDDDDDDD....',
  '..DDWWWWWWWWDD..',
  '.DWWWDDDDDDWWWD.',
  'DWWDD......DDWWD',
  'DWWD........DWWD',
  'DSSDD......DDSSD',
  '.DSSSDDDDDDSSSD.',
  '..DDSSSSSSSSDD..',
  '....DDDDDDDD....',
];

/** The ring drawn in a breath, and as it pops. */
const RING_IN: readonly string[] = [
  '....DDDDDD....',
  '..DDWWWWWWDD..',
  '.DWWWDDDDWWWD.',
  'DWWDD....DDWWD',
  'DSSDD....DDSSD',
  '.DSSSDDDDSSSD.',
  '..DDSSSSSSDD..',
  '....DDDDDD....',
];

const RING_SMALL: readonly string[] = [
  '...DDDDDD...',
  '.DDWWWWWWDD.',
  'DWWWDDDDWWWD',
  'DWWD....DWWD',
  'DSSSDDDDSSSD',
  '.DDSSSSSSDD.',
  '...DDDDDD...',
];

/** No way there: the red of the dialogue box's arrow, outlined in its dark. */
const CROSS_INKS: Inks = { R: [232, 64, 48], D: [112, 24, 16] };
const CROSS: readonly string[] = [
  'DD.....DD',
  'DRD...DRD',
  '.DRD.DRD.',
  '..DRDRD..',
  '...DRD...',
  '..DRDRD..',
  '.DRD.DRD.',
  'DRD...DRD',
  'DD.....DD',
];

const ART = {
  'walk-marker-drop': [RING_DROP, RING_INKS],
  'walk-marker-full': [RING_FULL, RING_INKS],
  'walk-marker-in': [RING_IN, RING_INKS],
  'walk-marker-small': [RING_SMALL, RING_INKS],
  'walk-marker-cross': [CROSS, CROSS_INKS],
} as const satisfies Record<string, readonly [readonly string[], Inks]>;

export type WalkMarkerArt = keyof typeof ART;

/** How long each frame of the drop is up, how long a breath takes, and how long the pop and the cross last. */
export const DROP_FRAME_MS = 60;
export const BREATH_MS = 640;
export const POP_MS = 90;
export const CROSS_MS = 520;
/** The cross shakes its head a pixel each way, a frame each, then holds still. */
const SHAKE = [-1, 1, -1, 1, 0] as const;
const SHAKE_FRAME_MS = 50;
/** How far down its tile the ring's middle is: at the feet of whoever would stand there. */
const RING_MIDDLE_Y = 11;

export type WalkMarkerState = 'heading' | 'arrived' | 'refused' | 'gone';

export interface WalkMarkerFrame {
  readonly art: WalkMarkerArt;
  /** Across from where it stands, in whole pixels: the cross's shake. */
  readonly dx: number;
}

/**
 * What the marker shows `elapsedMs` into `state`, or null for nothing. Heading:
 * the drop, then a breath in and out. Arrived: one pop, then gone. Refused: the
 * cross, shaking, then gone. For anybody who asked for less movement there is
 * no drop, no breath and no shake.
 */
export function walkMarkerFrame(state: WalkMarkerState, elapsedMs: number, still = false): WalkMarkerFrame | null {
  switch (state) {
    case 'heading': {
      if (still) {
        return { art: 'walk-marker-full', dx: 0 };
      }
      if (elapsedMs < DROP_FRAME_MS) {
        return { art: 'walk-marker-drop', dx: 0 };
      }
      const breath = (elapsedMs - DROP_FRAME_MS) % BREATH_MS;
      return { art: breath < BREATH_MS / 2 ? 'walk-marker-full' : 'walk-marker-in', dx: 0 };
    }
    case 'arrived':
      return elapsedMs < POP_MS && !still ? { art: 'walk-marker-small', dx: 0 } : null;
    case 'refused': {
      if (elapsedMs >= CROSS_MS) {
        return null;
      }
      const shake = still ? 0 : (SHAKE[Math.floor(elapsedMs / SHAKE_FRAME_MS)] ?? 0);
      return { art: 'walk-marker-cross', dx: shake };
    }
    case 'gone':
      return null;
  }
}

/** The marker on the ground: one image, moved to whichever tile was tapped last. */
export class WalkMarker {
  private readonly image: Phaser.GameObjects.Image;
  private state: WalkMarkerState = 'gone';
  private elapsedMs = 0;
  private tile: GridPosition = { x: 0, y: 0 };
  /** For anybody who asked for less movement: no drop, no breath, no shake. */
  private readonly still: boolean;

  public constructor(scene: Phaser.Scene, still: boolean) {
    this.still = still;
    for (const [key, [rows, inks]] of Object.entries(ART)) {
      ensureTexture(scene, key, () => paint(rows, inks));
    }
    this.image = scene.add.image(0, 0, 'walk-marker-full').setOrigin(0, 0).setVisible(false);
  }

  /** The tile it stands on while it is up, and what it is doing there, as a driver reads it. */
  public describe(): { readonly state: WalkMarkerState; readonly tile: GridPosition } | null {
    return this.state === 'gone' ? null : { state: this.state, tile: { ...this.tile } };
  }

  /** Whether it is marking a walk under way. */
  public get heading(): boolean {
    return this.state === 'heading';
  }

  /** A walk is under way to this tile. */
  public headFor(tile: GridPosition): void {
    this.set('heading', tile);
  }

  /** The walk got there. */
  public arrive(): void {
    if (this.state === 'heading') {
      this.set('arrived', this.tile);
    }
  }

  /** Nobody can get to this tile. */
  public refuse(tile: GridPosition): void {
    this.set('refused', tile);
  }

  /** The walk was called off: gone at once, as the player's attention went elsewhere. */
  public clear(): void {
    if (this.state === 'heading') {
      this.set('gone', this.tile);
    }
  }

  public update(deltaMs: number): void {
    if (this.state === 'gone') {
      return;
    }
    this.elapsedMs += deltaMs;
    this.draw();
  }

  public destroy(): void {
    this.image.destroy();
  }

  private set(state: WalkMarkerState, tile: GridPosition): void {
    this.state = state;
    this.tile = { ...tile };
    this.elapsedMs = 0;
    this.draw();
  }

  private draw(): void {
    const frame = walkMarkerFrame(this.state, this.elapsedMs, this.still);
    if (!frame) {
      this.state = 'gone';
      this.image.setVisible(false);
      return;
    }
    const [rows] = ART[frame.art];
    const width = rows[0].length;
    const height = rows.length;
    // Round where a figure's feet would be on the tile, in whole pixels.
    const left = this.tile.x * TILE_SIZE + Math.floor((TILE_SIZE - width) / 2) + frame.dx;
    const top = this.tile.y * TILE_SIZE + RING_MIDDLE_Y - Math.floor(height / 2);
    this.image
      .setTexture(frame.art)
      .setPosition(left, top)
      // The ring under anybody standing on that row and over the ground and the
      // night's wash; the cross over whatever solid thing was tapped.
      .setDepth(frame.art === 'walk-marker-cross' ? TAP_REFUSED_DEPTH : atRow(FIGURE_BAND, this.tile.y) - 0.0005)
      .setVisible(true);
  }
}

function paint(rows: readonly string[], inks: Inks): PaintedPicture {
  const width = rows[0].length;
  const height = rows.length;
  const data = new Uint8ClampedArray(width * height * 4);
  rows.forEach((row, y) =>
    [...row].forEach((cell, x) => {
      const ink = inks[cell];
      if (ink) {
        data.set([...ink, 255], (y * width + x) * 4);
      }
    }),
  );
  return { width, height, data };
}
