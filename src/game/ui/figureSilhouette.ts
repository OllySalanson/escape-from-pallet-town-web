import type Phaser from 'phaser';
import { overlaps, type Rect } from './labelPlacement';

/**
 * Somebody on the map as the raid's corner sees them: the box they are drawn
 * in on the screen, and which of its pixels are them rather than the clear
 * around them. The compass is drawn round a person standing under it, never
 * over them (`RaidHud.placeCompass`): Rosa's dial was drawn across a
 * townsperson on her phone (usability test, 12 Dec 2026).
 */
export interface Silhouette {
  /** Where the figure is drawn, in screen pixels. */
  readonly rect: Rect;
  /** Whether the screen pixel at `x`, `y` is the figure's own ink. */
  opaqueAt(x: number, y: number): boolean;
}

/**
 * Whether any figure's ink is in a rectangle of the screen: a pixel of the
 * instrument drawn there would be drawn over somebody.
 */
export function silhouettesCover(silhouettes: readonly Silhouette[], rect: Rect): boolean {
  for (const silhouette of silhouettes) {
    if (!overlaps(silhouette.rect, rect)) {
      continue;
    }
    const left = Math.max(Math.floor(rect.x), Math.floor(silhouette.rect.x));
    const top = Math.max(Math.floor(rect.y), Math.floor(silhouette.rect.y));
    const right = Math.min(Math.ceil(rect.x + rect.width), Math.ceil(silhouette.rect.x + silhouette.rect.width));
    const bottom = Math.min(Math.ceil(rect.y + rect.height), Math.ceil(silhouette.rect.y + silhouette.rect.height));
    for (let y = top; y < bottom; y += 1) {
      for (let x = left; x < right; x += 1) {
        if (silhouette.opaqueAt(x, y)) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * A figure's silhouette from what it is drawn from: `alpha` holds the frame's
 * own pixels, a row at a time, and the figure is drawn at `rect` (its frame
 * stretched to fill it, mirrored when `flipX`).
 */
export function silhouetteFromMask(rect: Rect, mask: FrameMask, flipX = false): Silhouette {
  const scaleX = rect.width / mask.width;
  const scaleY = rect.height / mask.height;
  return {
    rect,
    opaqueAt(x: number, y: number): boolean {
      const column = Math.floor((x + 0.5 - rect.x) / scaleX);
      const row = Math.floor((y + 0.5 - rect.y) / scaleY);
      if (column < 0 || row < 0 || column >= mask.width || row >= mask.height) {
        return false;
      }
      return mask.opaque[row * mask.width + (flipX ? mask.width - 1 - column : column)] === 1;
    },
  };
}

/** Which pixels of a frame are ink: 1 where it is, row by row. */
export interface FrameMask {
  readonly width: number;
  readonly height: number;
  readonly opaque: Uint8Array;
}

/** Read once a frame, the first time a figure drawn from it stands under the corner. */
const masks = new Map<string, FrameMask | null>();

function frameMask(frame: Phaser.Textures.Frame): FrameMask | null {
  const key = `${frame.texture.key}#${String(frame.name)}`;
  const known = masks.get(key);
  if (known !== undefined) {
    return known;
  }
  let mask: FrameMask | null = null;
  const image = frame.source.image as CanvasImageSource | undefined;
  const width = frame.cutWidth;
  const height = frame.cutHeight;
  if (image && width > 0 && height > 0 && typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    try {
      if (context) {
        context.drawImage(image, frame.cutX, frame.cutY, width, height, 0, 0, width, height);
        const data = context.getImageData(0, 0, width, height).data;
        const opaque = new Uint8Array(width * height);
        for (let index = 0; index < opaque.length; index += 1) {
          opaque[index] = data[index * 4 + 3] > 0 ? 1 : 0;
        }
        mask = { width, height, opaque };
      }
    } catch {
      // A sheet that cannot be read back is taken as solid, its whole box.
      mask = null;
    }
  }
  masks.set(key, mask);
  return mask;
}

/** How many clear rows a frame has over its first inked one: where a figure's head starts, whatever its frame's size. */
export function inkTop(frame: Phaser.Textures.Frame): number {
  const mask = frameMask(frame);
  const first = mask?.opaque.indexOf(1) ?? -1;
  return mask && first >= 0 ? Math.floor(first / mask.width) : 0;
}

/**
 * The silhouette of a sprite on the screen, as `view` shows it: null when it
 * is not drawn, or its frame cannot be read. `near` is the part of the screen
 * worth asking about, so a figure nowhere near the corner reads nothing.
 */
export function spriteSilhouette(
  sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image | undefined,
  view: Phaser.Geom.Rectangle,
  near: readonly Rect[],
  /** How many screen pixels a world pixel is drawn: 2 in a small room (`display/roomZoom.ts`). */
  zoom = 1,
): Silhouette | null {
  if (!sprite?.visible || sprite.alpha <= 0) {
    return null;
  }
  const bounds = sprite.getBounds();
  const rect = { x: (bounds.x - view.x) * zoom, y: (bounds.y - view.y) * zoom, width: bounds.width * zoom, height: bounds.height * zoom };
  if (!near.some((each) => overlaps(each, rect))) {
    return null;
  }
  const mask = frameMask(sprite.frame);
  return mask ? silhouetteFromMask(rect, mask, sprite.flipX) : { rect, opaqueAt: () => true };
}
