import type Phaser from 'phaser';

/**
 * Tints for a browser with no WebGL.
 *
 * Phaser draws the game with a plain canvas where a browser gives it no WebGL
 * (graphics switched off in its settings, or a card it does not trust), and its
 * canvas drawing leaves every tint out. A raid's night is laid on the tree tops
 * as a copy of each filled with the dark (`WorldScene`, `canopy-night`): left
 * unfilled, the copy was the tree again in daylight, the brightest thing in a
 * dark town. So was a cloud, a flag and a lamp's head, and nothing caught or
 * evolving ever flashed white.
 *
 * Phaser's own drawing is kept: while a tinted thing is drawn, the picture it is
 * drawn from is changed for one in the tint's colours.
 */

/** What a tint asks for: every pixel multiplied by the colour, or filled with it. */
interface Tint {
  readonly colour: number;
  readonly fill: boolean;
}

const WHITE = 0xffffff;

/** The one thing asked of a canvas here: a cut of a picture, and where it goes. */
interface Drawing {
  drawImage: (image: CanvasImageSource, x: number, y: number, width: number, height: number, toX: number, toY: number, toWidth: number, toHeight: number) => void;
}
type Bounds = readonly [x: number, y: number, width: number, height: number];

/** Paints one cut of a picture in a tint, on a canvas of that cut alone. */
function paintTinted(canvas: HTMLCanvasElement, image: CanvasImageSource, [x, y, width, height]: Bounds, { colour, fill }: Tint): void {
  // Setting its size wipes it.
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    return;
  }
  const lay = (): void => context.drawImage(image, x, y, width, height, 0, 0, width, height);
  lay();
  context.globalCompositeOperation = fill ? 'source-in' : 'multiply';
  context.fillStyle = `#${colour.toString(16).padStart(6, '0')}`;
  context.fillRect(0, 0, width, height);
  if (!fill) {
    // The colour went over the empty pixels too: keep it where there is a picture.
    context.globalCompositeOperation = 'destination-in';
    lay();
  }
  context.globalCompositeOperation = 'source-over';
}

/**
 * Runs `draw` with every picture it draws taken from `tinted` instead.
 *
 * Each covers its own pixels and no more. Phaser draws a picture half a pixel
 * too big, so that no gap shows between two: harmless to a solid one, but where
 * two pieces of the portal's cloud met, a line of it had the night laid on twice.
 */
function drawnFrom(context: Drawing, tinted: (image: CanvasImageSource, cut: Bounds) => HTMLCanvasElement, draw: () => void): void {
  const own = Object.getOwnPropertyDescriptor(context, 'drawImage');
  const { drawImage } = context;
  context.drawImage = (image, x, y, width, height, toX, toY, toWidth, toHeight) => {
    drawImage.call(context, tinted(image, [x, y, width, height]), 0, 0, width, height, toX, toY, Math.floor(toWidth), Math.floor(toHeight));
  };
  try {
    draw();
  } finally {
    if (own) {
      Object.defineProperty(context, 'drawImage', own);
    } else {
      delete (context as Partial<Drawing>).drawImage;
    }
  }
}

type CanvasLayer = Phaser.Tilemaps.TilemapLayer & {
  renderCanvas: (renderer: { currentContext: Drawing }, layer: CanvasLayer, camera: Phaser.Cameras.Scene2D.Camera, parent?: unknown) => void;
};

/** Phaser's canvas drawing of a tile layer, a tint at a time: no two tiles of a layer lie on each other, so the order is nothing. */
export function tintedLayerDrawing(draw: CanvasLayer['renderCanvas']): CanvasLayer['renderCanvas'] {
  // A sheet's art never changes, so a tile is painted in a tint once.
  const painted = new WeakMap<object, Map<string, HTMLCanvasElement>>();
  return (renderer, layer, camera, parent) => {
    const tiles = layer.cull(camera);
    if (!tiles.some((tile) => tile.tintFill || tile.tint !== WHITE)) {
      draw(renderer, layer, camera, parent);
      return;
    }
    // A colour to fill with is kept below nothing, so the two sorts of tint never meet.
    const groups = new Map<number, Phaser.Tilemaps.Tile[]>();
    for (const tile of tiles) {
      const ink = tile.tintFill ? -1 - tile.tint : tile.tint;
      const group = groups.get(ink);
      if (group) {
        group.push(tile);
      } else {
        groups.set(ink, [tile]);
      }
    }
    const own = Object.getOwnPropertyDescriptor(layer, 'cull');
    try {
      for (const [ink, group] of groups) {
        layer.cull = () => group;
        if (ink === WHITE) {
          draw(renderer, layer, camera, parent);
          continue;
        }
        const tint: Tint = ink < 0 ? { colour: -1 - ink, fill: true } : { colour: ink, fill: false };
        const tinted = (image: CanvasImageSource, cut: Bounds): HTMLCanvasElement => {
          const known = painted.get(image) ?? new Map<string, HTMLCanvasElement>();
          painted.set(image, known);
          const key = `${ink} ${cut.join(' ')}`;
          let canvas = known.get(key);
          if (!canvas) {
            canvas = document.createElement('canvas');
            paintTinted(canvas, image, cut, tint);
            known.set(key, canvas);
          }
          return canvas;
        };
        drawnFrom(renderer.currentContext, tinted, () => draw(renderer, layer, camera, parent));
      }
    } finally {
      if (own) {
        Object.defineProperty(layer, 'cull', own);
      } else {
        delete (layer as Partial<CanvasLayer>).cull;
      }
    }
  };
}

type Tinted = Partial<Phaser.GameObjects.Components.Tint>;
interface SpriteDrawer {
  currentContext: Drawing;
  batchSprite: (sprite: Tinted, ...rest: unknown[]) => void;
}

/** Phaser's canvas drawing of a sprite, a picture or a line of text. Their art can change under them, so nothing painted is kept. */
export function tintSprites(renderer: SpriteDrawer): void {
  const draw = renderer.batchSprite.bind(renderer);
  let canvas: HTMLCanvasElement | null = null;
  renderer.batchSprite = (sprite, ...rest) => {
    const colour = sprite.tintTopLeft ?? WHITE;
    const fill = sprite.tintFill ?? false;
    if (!fill && colour === WHITE) {
      draw(sprite, ...rest);
      return;
    }
    const scratch = (canvas ??= document.createElement('canvas'));
    drawnFrom(
      renderer.currentContext,
      (image, cut) => {
        paintTinted(scratch, image, cut, { colour, fill });
        return scratch;
      },
      () => draw(sprite, ...rest),
    );
  };
}

/** Phaser's `Phaser.CANVAS`, which this file reads without loading Phaser. */
const CANVAS_RENDERER = 1;
const taught = new WeakSet<object>();

/** Teaches a game that is drawn with a plain canvas to draw its tints. One drawn with WebGL is left as it is. */
export function drawTintsOnCanvas(game: Phaser.Game, layerClass: typeof Phaser.Tilemaps.TilemapLayer): void {
  if (game.renderer.type !== CANVAS_RENDERER) {
    return;
  }
  tintSprites(game.renderer as unknown as SpriteDrawer);
  const drawing = layerClass.prototype as unknown as CanvasLayer;
  // The class outlives a game that is mounted again.
  if (!taught.has(drawing)) {
    taught.add(drawing);
    drawing.renderCanvas = tintedLayerDrawing(drawing.renderCanvas);
  }
}
