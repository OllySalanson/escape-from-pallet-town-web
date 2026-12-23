import type Phaser from 'phaser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { washFor } from '../base/harbourLight';
import { drawTintsOnCanvas, tintSprites, tintedLayerDrawing } from './canvasTints';

type LayerDrawing = Parameters<typeof tintedLayerDrawing>[0];

/** Phaser's own canvas drawing of a tile layer, read straight out of Phaser rather than imitated. */
const { default: phasersDrawing } = await vi.importActual<{ default: LayerDrawing }>('phaser/src/tilemaps/TilemapLayerCanvasRenderer.js');

type Pixel = readonly [red: number, green: number, blue: number, alpha: number];
const NOTHING: Pixel = [0, 0, 0, 0];

/** A canvas a few pixels wide that really holds them: enough of the browser's to lay one picture on another. */
class SmallCanvas {
  public pixels: Pixel[] = [];
  private wide = 0;
  private high = 0;
  public readonly context = new SmallContext(this);

  public constructor(width = 0, height = 0) {
    this.wide = width;
    this.high = height;
    this.wipe();
  }

  public get width(): number {
    return this.wide;
  }

  public set width(width: number) {
    this.wide = width;
    this.wipe();
  }

  public get height(): number {
    return this.high;
  }

  public set height(height: number) {
    this.high = height;
    this.wipe();
  }

  public getContext(): SmallContext {
    return this.context;
  }

  private wipe(): void {
    this.pixels = Array.from({ length: this.wide * this.high }, () => NOTHING);
  }
}

class SmallContext {
  public globalCompositeOperation = 'source-over';
  public globalAlpha = 1;
  public fillStyle = '#000000';
  public imageSmoothingEnabled = false;
  private readonly canvas: SmallCanvas;
  private moved = { x: 0, y: 0 };
  private readonly kept: { x: number; y: number; alpha: number }[] = [];

  public constructor(canvas: SmallCanvas) {
    this.canvas = canvas;
  }

  public save(): void {
    this.kept.push({ ...this.moved, alpha: this.globalAlpha });
  }

  public restore(): void {
    const { x, y, alpha } = this.kept.pop()!;
    this.moved = { x, y };
    this.globalAlpha = alpha;
  }

  public translate(x: number, y: number): void {
    this.moved = { x: this.moved.x + x, y: this.moved.y + y };
  }

  /** Where the layer lies: these tests keep it at the corner. */
  public transform(): void {}
  public setTransform(): void {}

  /** Half a pixel over is a whole one more, and it is the picture's last again: as a browser lays it with no smoothing. */
  public drawImage(image: SmallCanvas, sx: number, sy: number, width: number, height: number, dx: number, dy: number, toWidth: number, toHeight: number): void {
    this.lay(Math.round(toWidth), Math.round(toHeight), dx, dy, (x, y) => image.pixels[(sy + Math.min(y, height - 1)) * image.width + sx + Math.min(x, width - 1)]);
  }

  public fillRect(x: number, y: number, width: number, height: number): void {
    const colour = parseInt(this.fillStyle.slice(1), 16);
    this.lay(width, height, x, y, () => [colour >> 16, (colour >> 8) & 0xff, colour & 0xff, 1]);
  }

  private lay(width: number, height: number, dx: number, dy: number, from: (x: number, y: number) => Pixel): void {
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const across = this.moved.x + dx + x;
        const down = this.moved.y + dy + y;
        if (across >= this.canvas.width || down >= this.canvas.height) {
          continue;
        }
        const at = down * this.canvas.width + across;
        this.canvas.pixels[at] = this.over(from(x, y), this.canvas.pixels[at]);
      }
    }
  }

  private over(source: Pixel, under: Pixel): Pixel {
    const alpha = source[3] * this.globalAlpha;
    const mixed = (blend: (channel: number, beneath: number) => number): Pixel => {
      const whole = alpha + under[3] * (1 - alpha);
      const channel = (i: 0 | 1 | 2): number =>
        whole === 0 ? 0 : Math.round((blend(source[i], under[i]) * alpha + under[i] * under[3] * (1 - alpha)) / whole);
      return [channel(0), channel(1), channel(2), whole];
    };
    switch (this.globalCompositeOperation) {
      case 'source-over':
        return mixed((channel) => channel);
      case 'multiply':
        return mixed((channel, beneath) => (under[3] === 0 ? channel : (channel * beneath) / 255));
      case 'source-in':
        return [source[0], source[1], source[2], alpha * under[3]];
      case 'destination-in':
        return [under[0], under[1], under[2], under[3] * alpha];
      default:
        throw new Error(`no ${this.globalCompositeOperation} here`);
    }
  }
}

const LEAF: Pixel = [160, 224, 64, 1];
const TILE = 2;

/** A sheet of one tile, its last pixel empty as the corner of a crown is. */
const sheet = (): SmallCanvas => {
  const canvas = new SmallCanvas(TILE, TILE);
  canvas.pixels = [LEAF, LEAF, LEAF, NOTHING];
  return canvas;
};

interface Laid {
  readonly tint?: number;
  readonly tintFill?: boolean;
  readonly alpha?: number;
}

/** A layer of that tile, one for each of `laid` along a row, as far as Phaser's drawing looks at it. */
const layerOf = (art: SmallCanvas, laid: readonly Laid[]) => {
  const tileset = { image: { getSourceImage: () => art }, tileWidth: TILE, tileHeight: TILE, tileOffset: { x: 0, y: 0 }, getTileTextureCoordinates: () => ({ x: 0, y: 0 }) };
  const tiles = laid.map(({ tint = 0xffffff, tintFill = false, alpha = 1 }, x) => ({ index: 1, pixelX: x * TILE, pixelY: 0, rotation: 0, flipX: false, flipY: false, tint, tintFill, alpha }));
  return { cull: () => tiles, gidMap: [undefined, tileset], alpha: 1, x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, scrollFactorX: 1, scrollFactorY: 1 };
};

const camera = {
  alpha: 1,
  scrollX: 0,
  scrollY: 0,
  matrix: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 },
};

/** What is on the screen once each layer has been drawn on it, over the dark ground a night has already been laid on. */
const seen = (drawing: LayerDrawing, layers: readonly ReturnType<typeof layerOf>[], width: number): Pixel[] => {
  const screen = new SmallCanvas(width, TILE);
  for (const layer of layers) {
    drawing({ currentContext: screen.context, antialias: false } as never, layer as never, camera as never, undefined);
  }
  return screen.pixels;
};

describe('a game drawn with no WebGL', () => {
  beforeEach(() => vi.stubGlobal('document', { createElement: () => new SmallCanvas() }));
  afterEach(() => vi.unstubAllGlobals());

  // 22 Dec 2026: the top half of every tree in MILLBROOK stood in daylight at night.
  it('lays the night on the top of a tree', () => {
    const wash = washFor('night')!;
    const art = sheet();
    const crown = layerOf(art, [{}]);
    const night = layerOf(art, [{ tint: wash.colour, tintFill: true, alpha: wash.alpha }]);
    const dark = [16, 8, 0].map((shift, i) => Math.round(((wash.colour >> shift) & 0xff) * wash.alpha + LEAF[i] * (1 - wash.alpha)));

    const [leaf, , , corner] = seen(tintedLayerDrawing(phasersDrawing), [crown, night], TILE);
    expect(leaf.slice(0, 3)).toEqual(dark);
    expect(corner, 'the empty corner of a crown stays empty').toEqual(NOTHING);
    // Phaser's own leaves the leaf as bright as by day.
    expect(seen(phasersDrawing, [crown, night], TILE)[0]).toEqual(LEAF);
  });

  it('draws each tile of a layer in its own tint, and one with none as it is', () => {
    const [plain, , halved, , filled] = seen(
      tintedLayerDrawing(phasersDrawing),
      [layerOf(sheet(), [{}, { tint: 0x808080 }, { tint: 0x000000, tintFill: true }])],
      TILE * 3,
    );
    expect(plain).toEqual(LEAF);
    expect(halved).toEqual([80, 112, 32, 1]);
    expect(filled).toEqual([0, 0, 0, 1]);
  });

  it('leaves the layer and the screen as Phaser had them', () => {
    const layer = layerOf(sheet(), [{ tint: 0x808080 }]);
    const { cull } = layer;
    const screen = new SmallCanvas(TILE, TILE);
    tintedLayerDrawing(phasersDrawing)({ currentContext: screen.context } as never, layer as never, camera as never, undefined);
    expect(layer.cull).toBe(cull);
    expect(Object.hasOwn(screen.context, 'drawImage')).toBe(false);
  });

  it('flashes a picture white, from the picture as it is at that moment', () => {
    const screen = new SmallCanvas(TILE, TILE);
    const art = sheet();
    const renderer = {
      currentContext: screen.context as never,
      batchSprite: ({ alpha }: { alpha: number; tintTopLeft: number; tintFill: boolean }) => {
        screen.context.globalAlpha = alpha;
        screen.context.drawImage(art, 0, 0, TILE, TILE, 0, 0, TILE, TILE);
      },
    };
    tintSprites(renderer as unknown as Parameters<typeof tintSprites>[0]);
    renderer.batchSprite({ alpha: 1, tintTopLeft: 0xffffff, tintFill: false });
    expect(screen.pixels[0]).toEqual(LEAF);
    renderer.batchSprite({ alpha: 1, tintTopLeft: 0xffffff, tintFill: true });
    expect(screen.pixels[0]).toEqual([255, 255, 255, 1]);
    expect(screen.pixels[3]).toEqual(NOTHING);
    art.pixels[3] = LEAF;
    renderer.batchSprite({ alpha: 1, tintTopLeft: 0xffffff, tintFill: true });
    expect(screen.pixels[3]).toEqual([255, 255, 255, 1]);
  });

  // Phaser draws a picture half a pixel too big, and the portal's cloud is laid in pieces.
  it('lays the night once along the line where two pictures meet', () => {
    const wash = washFor('night')!;
    const screen = new SmallCanvas(TILE * 2, TILE);
    const art = new SmallCanvas(TILE, TILE);
    art.pixels = art.pixels.map(() => LEAF);
    const renderer = {
      currentContext: screen.context as never,
      batchSprite: ({ x, alpha }: { x: number; alpha: number; tintTopLeft: number; tintFill: boolean }) => {
        screen.context.globalAlpha = alpha;
        screen.context.drawImage(art, 0, 0, TILE, TILE, x, 0, TILE + 0.5, TILE + 0.5);
      },
    };
    tintSprites(renderer as unknown as Parameters<typeof tintSprites>[0]);
    for (const x of [0, TILE]) {
      renderer.batchSprite({ x, alpha: 1, tintTopLeft: 0xffffff, tintFill: false });
    }
    for (const x of [0, TILE]) {
      renderer.batchSprite({ x, alpha: wash.alpha, tintTopLeft: wash.colour, tintFill: true });
    }
    expect(screen.pixels[0]).not.toEqual(LEAF);
    expect(screen.pixels).toEqual(screen.pixels.map(() => screen.pixels[0]));
  });

  it('is only for a plain canvas: WebGL draws its own', () => {
    const batchSprite = vi.fn();
    const renderCanvas = vi.fn();
    const layerClass = { prototype: { renderCanvas } } as unknown as typeof Phaser.Tilemaps.TilemapLayer;
    const game = (type: number) => ({ renderer: { type, batchSprite } }) as unknown as Phaser.Game;
    const webgl = game(2);
    drawTintsOnCanvas(webgl, layerClass);
    expect((webgl.renderer as unknown as { batchSprite: unknown }).batchSprite).toBe(batchSprite);
    expect(layerClass.prototype).toEqual({ renderCanvas });
    drawTintsOnCanvas(game(1), layerClass);
    const drawing = (layerClass.prototype as unknown as { renderCanvas: unknown }).renderCanvas;
    expect(drawing).not.toBe(renderCanvas);
    // A game mounted again finds the class already taught.
    drawTintsOnCanvas(game(1), layerClass);
    expect((layerClass.prototype as unknown as { renderCanvas: unknown }).renderCanvas).toBe(drawing);
  });
});
