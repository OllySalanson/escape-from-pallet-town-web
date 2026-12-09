import type { Direction, GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import type { PaintedPicture } from './minimap';

/**
 * The marks a raid paints on the ground itself - a trainer's watched lane and
 * the chevrons on a ledge's brow - as pictures painted once, a tile each.
 *
 * They were Phaser Graphics drawn a pixel at a time, one rect for every pixel
 * of hatching and chevron, and a Graphics draws every one of its rects again
 * on every frame, wherever the camera is. On Greystone Vale that was 39,000
 * rects a frame for marks almost all of which were off the screen, a third of
 * what drawing a frame of a raid cost on a phone at a quarter of a laptop's
 * speed (the phone hunt, 9 Dec 2026; `docs/screens/ground-marks-painted/`). A
 * picture is drawn as one quad, and tiles that look alike share one picture.
 */
export interface GroundMark {
  /** The texture the picture is kept under: the same key, the same picture. */
  readonly key: string;
  readonly paint: () => PaintedPicture;
}

/**
 * The chevrons painted on a ledge's brow, in the ledge caption's own stone.
 *
 * A caption cannot be relied on to teach this one: a name speaks only once the
 * player has walked up to the thing, which on a brow is the tile they are
 * standing on, and in a wood there is often no sky for it to sit in. Map art
 * has neither problem - the drop-in point's landing pad is the same answer to
 * the same question - and a mark on the ground is what a player reads as
 * "something happens here" without being told.
 */
const LEDGE_MARK_TINT = 0xd6e4f0;
const LEDGE_MARK_SHADE = 0x1c2733;

/** How the ground a trainer is watching is shaded. */
export const WATCH_TINT = 0xf87171;
export const WATCH_FILL_ALPHA = 0.16;
const WATCH_EDGE_ALPHA = 0.42;
/**
 * A pale red over a sand road is a change of hue with almost no change of
 * light, so for red-green and colour-blind players the watch was not there at
 * all (playtest 40, finding 1). The shading therefore also carries a shape:
 * diagonal hatching and a border in dark ink, which read in any vision. The
 * hatch runs across tile joins (it is laid on map pixels, not per tile), so a
 * watched lane is one striped strip.
 */
const WATCH_INK = 0x171717;
const WATCH_HATCH_ALPHA = 0.34;
const WATCH_INK_EDGE_ALPHA = 0.6;
const WATCH_HATCH_SPACING = 6;

/**
 * One tile of ground art, laid rect by rect as a Graphics lays it on the
 * screen - each rect over what is under it - and put into bytes once at the end.
 */
class TilePicture {
  /** Colour times coverage, per channel: what laying one thing over another adds up. */
  private readonly colour = new Float64Array(TILE_SIZE * TILE_SIZE * 3);
  private readonly coverage = new Float64Array(TILE_SIZE * TILE_SIZE);

  public lay(x: number, y: number, width: number, height: number, ink: number, alpha: number): void {
    const rgb = [(ink >> 16) & 0xff, (ink >> 8) & 0xff, ink & 0xff];
    for (let row = y; row < y + height; row += 1) {
      for (let column = x; column < x + width; column += 1) {
        const at = row * TILE_SIZE + column;
        for (let channel = 0; channel < 3; channel += 1) {
          this.colour[at * 3 + channel] = rgb[channel] * alpha + this.colour[at * 3 + channel] * (1 - alpha);
        }
        this.coverage[at] = alpha + this.coverage[at] * (1 - alpha);
      }
    }
  }

  public picture(): PaintedPicture {
    const data = new Uint8ClampedArray(TILE_SIZE * TILE_SIZE * 4);
    for (let at = 0; at < TILE_SIZE * TILE_SIZE; at += 1) {
      const coverage = this.coverage[at];
      if (coverage === 0) {
        continue;
      }
      for (let channel = 0; channel < 3; channel += 1) {
        data[at * 4 + channel] = Math.round(this.colour[at * 3 + channel] / coverage);
      }
      data[at * 4 + 3] = Math.round(coverage * 255);
    }
    return { width: TILE_SIZE, height: TILE_SIZE, data };
  }
}

/**
 * One tile of a watched lane - a trainer's watch, or a guard's reach, which
 * are the same promise (step here and you are fought) and drawn the same -
 * with its edge drawn only where the watch stops, so three watched tiles read
 * as one lane the trainer is looking down.
 */
export function watchTileMark(tile: GridPosition, watched: ReadonlySet<string>): GroundMark {
  // The hatch is laid on map pixels, so where it starts in a tile is all that
  // tells one tile's stripes from another's.
  const phase = ((tile.x + tile.y) * TILE_SIZE) % WATCH_HATCH_SPACING;
  const edges = {
    top: !watched.has(`${tile.x},${tile.y - 1}`),
    bottom: !watched.has(`${tile.x},${tile.y + 1}`),
    left: !watched.has(`${tile.x - 1},${tile.y}`),
    right: !watched.has(`${tile.x + 1},${tile.y}`),
  };
  const sides = Object.values(edges)
    .map((edge) => (edge ? '1' : '0'))
    .join('');
  return { key: `watch-shading:${phase}:${sides}`, paint: () => paintWatchTile(phase, edges) };
}

function paintWatchTile(
  phase: number,
  edges: { readonly top: boolean; readonly bottom: boolean; readonly left: boolean; readonly right: boolean },
): PaintedPicture {
  const tile = new TilePicture();
  tile.lay(0, 0, TILE_SIZE, TILE_SIZE, WATCH_TINT, WATCH_FILL_ALPHA);
  for (let row = 0; row < TILE_SIZE; row += 1) {
    // One ink pixel a row, stepping along the diagonal from map pixel 0, so
    // neighbouring tiles continue each other's stripes.
    const first = (WATCH_HATCH_SPACING - ((phase + row) % WATCH_HATCH_SPACING)) % WATCH_HATCH_SPACING;
    for (let column = first; column < TILE_SIZE; column += WATCH_HATCH_SPACING) {
      tile.lay(column, row, 1, 1, WATCH_INK, WATCH_HATCH_ALPHA);
    }
  }
  const sides: Array<readonly [number, number, number, number]> = [];
  if (edges.top) {
    sides.push([0, 0, TILE_SIZE, 1]);
  }
  if (edges.bottom) {
    sides.push([0, TILE_SIZE - 1, TILE_SIZE, 1]);
  }
  if (edges.left) {
    sides.push([0, 0, 1, TILE_SIZE]);
  }
  if (edges.right) {
    sides.push([TILE_SIZE - 1, 0, 1, TILE_SIZE]);
  }
  // The red edge over a dark one: the colour still says "red", and the ink
  // under it is what says "edge" to anyone who cannot see red.
  for (const [ink, alpha] of [
    [WATCH_INK, WATCH_INK_EDGE_ALPHA],
    [WATCH_TINT, WATCH_EDGE_ALPHA],
  ] as const) {
    for (const [x, y, width, height] of sides) {
      tile.lay(x, y, width, height, ink, alpha);
    }
  }
  return tile.picture();
}

/**
 * Two chevrons on a ledge's brow, pointing the way the drop goes, painted a
 * pixel at a time so they stay as crisp as the art they lie on. The dark row
 * under each one is what keeps it readable on grass, which is the only ground
 * a brow has been drawn on so far.
 */
export function ledgeMark(drop: Direction): GroundMark {
  return { key: `ledge-mark:${drop}`, paint: () => paintLedgeMark(drop) };
}

function paintLedgeMark(drop: Direction): PaintedPicture {
  // Tile-local pixels of a shallow V pointing down, drawn twice; every other
  // direction is the same V turned.
  const turn = (x: number, y: number): [number, number] =>
    drop === 'down'
      ? [x, y]
      : drop === 'up'
        ? [x, TILE_SIZE - 1 - y]
        : drop === 'right'
          ? [y, x]
          : [TILE_SIZE - 1 - y, x];
  const tile = new TilePicture();
  for (const shade of [true, false]) {
    for (const top of [6, 10]) {
      for (let step = 0; step < 4; step += 1) {
        for (const x of [4 + step, 11 - step]) {
          const [px, py] = turn(x, top + step + (shade ? 1 : 0));
          tile.lay(px, py, 1, 1, shade ? LEDGE_MARK_SHADE : LEDGE_MARK_TINT, shade ? 0.5 : 1);
        }
      }
    }
  }
  return tile.picture();
}
