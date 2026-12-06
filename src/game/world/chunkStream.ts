import { chunkKey, type LayerChunk } from './layerChunks';

/**
 * A raid map's tile layers, made as the camera comes to them rather than all at
 * once.
 *
 * The world is built again after every fight, and Greystone Vale's chunked
 * layers were some 150 small layers and 610 thousand `Tile` objects, made in
 * one frame for the dozen chunks a window can show: coming back from a fight
 * froze the screen for a second and more (6 Dec 2026, `frameSurvey.mjs
 * --only=switches`). A chunk is queued here instead, with the function that
 * makes it, and made when it is needed: at once if it is on screen, or a piece
 * a frame while the camera is near it, so it is there before it is seen.
 *
 * A place's layers are made in the order they were queued - the ground before
 * what stands on it, the crowns before their brims - because two layers in one
 * band are drawn in the order they were made.
 */

/** A rectangle of the map, in tiles. */
export interface TileRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface Queued {
  readonly chunk: LayerChunk;
  readonly make: () => void;
}

export class ChunkStream {
  /** What is still to be made, by place, each place's layers in the order they were queued. */
  private readonly places = new Map<string, Queued[]>();

  /** Queues one layer's chunk, with what makes it. */
  public add(chunk: LayerChunk, make: () => void): void {
    const key = chunkKey(chunk.x, chunk.y);
    const place = this.places.get(key);
    if (place) {
      place.push({ chunk, make });
    } else {
      this.places.set(key, [{ chunk, make }]);
    }
  }

  /** How many layers' chunks are still to be made. */
  public get waiting(): number {
    let count = 0;
    for (const place of this.places.values()) {
      count += place.length;
    }
    return count;
  }

  /**
   * Makes every chunk that meets `seen`, whatever it costs, and then up to
   * `spare` of those that meet `near`, nearest to `seen` first. Says how many
   * it made.
   */
  public pump(seen: TileRect, near: TileRect, spare: number): number {
    if (this.places.size === 0) {
      return 0;
    }
    let made = 0;
    for (const [key, place] of this.places) {
      if (meets(place[0].chunk, seen)) {
        made += place.length;
        this.places.delete(key);
        place.forEach(({ make }) => make());
      }
    }
    if (spare <= 0) {
      return made;
    }
    const centre = { x: seen.x + seen.width / 2, y: seen.y + seen.height / 2 };
    const coming = [...this.places]
      .filter(([, place]) => meets(place[0].chunk, near))
      .sort(([, a], [, b]) => distance(a[0].chunk, centre) - distance(b[0].chunk, centre));
    let left = spare;
    for (const [key, place] of coming) {
      while (left > 0 && place.length > 0) {
        place.shift()!.make();
        made += 1;
        left -= 1;
      }
      if (place.length === 0) {
        this.places.delete(key);
      }
      if (left === 0) {
        break;
      }
    }
    return made;
  }

  /** Forgets everything still queued: the map it was for has gone. */
  public clear(): void {
    this.places.clear();
  }
}

function meets(chunk: LayerChunk, rect: TileRect): boolean {
  return (
    chunk.x < rect.x + rect.width &&
    chunk.x + chunk.width > rect.x &&
    chunk.y < rect.y + rect.height &&
    chunk.y + chunk.height > rect.y
  );
}

function distance(chunk: LayerChunk, point: { readonly x: number; readonly y: number }): number {
  return Math.hypot(chunk.x + chunk.width / 2 - point.x, chunk.y + chunk.height / 2 - point.y);
}
