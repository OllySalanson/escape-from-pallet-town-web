import { vi } from 'vitest';
import type Phaser from 'phaser';
import type { Rect } from './labelPlacement';

/**
 * A scene with just enough of Phaser for the HUD: graphics that record the
 * windows they are asked to fill, where they land on the screen at the scale
 * each is drawn at, and text that reports a size for its lines. `zoom` is the
 * stage's, in CSS pixels a game pixel: a phone's is 1.
 */
export function stubScene(width: number, zoom?: number) {
  const fills: (Rect & { alpha: number; colour: number })[] = [];
  const texts: {
    visible: boolean;
    lines: string[];
    alpha: number;
    x: number;
    y: number;
    scale: number;
    /** The outline round the words, as Phaser's `TextStyle` keeps it. */
    stroke: string;
    strokeThickness: number;
    lineSpacing: number;
    /** How many times the words were set again for a new outline or spacing: each is a redraw. */
    restyled: number;
  }[] = [];
  const makeGraphics = () => {
    let fillAlpha = 1;
    let fillColour = 0;
    let scale = 1;
    const graphics = {
      setScrollFactor: vi.fn(() => graphics),
      setDepth: vi.fn(() => graphics),
      setScale: vi.fn((value: number) => {
        scale = value;
        return graphics;
      }),
      // Every graphics is cleared at the top of a render, before any is drawn.
      clear: vi.fn(() => {
        fills.length = 0;
        return graphics;
      }),
      fillStyle: vi.fn((colour: number, alpha: number = 1) => {
        fillAlpha = alpha;
        fillColour = colour;
        return graphics;
      }),
      fillRect: vi.fn((x: number, y: number, w: number, h: number) => {
        fills.push({ x: x * scale, y: y * scale, width: w * scale, height: h * scale, alpha: fillAlpha, colour: fillColour });
        return graphics;
      }),
      destroy: vi.fn(),
    };
    return graphics;
  };
  const makeText = () => {
    const record = { visible: true, lines: [] as string[], alpha: 1, x: 0, y: 0, scale: 1, stroke: '#000000', strokeThickness: 0, lineSpacing: 1, restyled: 0 };
    texts.push(record);
    const text = {
      // Phaser adds an outline's width to every line's width and height (`GetTextSize`).
      get width() {
        return Math.max(0, ...record.lines.map((line) => line.length * 5 + record.strokeThickness));
      },
      get height() {
        const lines = record.lines.length;
        return lines * (12 + record.strokeThickness) + (record.lineSpacing - 1) * Math.max(0, lines - 1);
      },
      style: {
        get stroke() {
          return record.stroke;
        },
        get strokeThickness() {
          return record.strokeThickness;
        },
      },
      setStroke: vi.fn((stroke: string, thickness: number) => {
        record.stroke = stroke;
        record.strokeThickness = thickness;
        record.restyled += 1;
        return text;
      }),
      setLineSpacing: vi.fn((spacing: number) => {
        record.lineSpacing = spacing;
        record.restyled += 1;
        return text;
      }),
      get visible() {
        return record.visible;
      },
      text: '',
      setScrollFactor: vi.fn(() => text),
      setDepth: vi.fn(() => text),
      setVisible: vi.fn((visible: boolean) => {
        record.visible = visible;
        return text;
      }),
      setColor: vi.fn(() => text),
      setText: vi.fn((lines: string[]) => {
        record.lines = lines;
        return text;
      }),
      setPosition: vi.fn((x: number, y: number) => {
        record.x = x;
        record.y = y;
        return text;
      }),
      setScale: vi.fn((scale: number) => {
        record.scale = scale;
        return text;
      }),
      setAlpha: vi.fn((alpha: number) => {
        record.alpha = alpha;
        return text;
      }),
      getWrappedText: () => record.lines,
      destroy: vi.fn(),
    };
    return text;
  };
  const images: {
    visible: boolean;
    texture: string;
    frame?: string | number;
    x: number;
    y: number;
    scale: number;
    alpha: number;
    crop?: { x: number; y: number; width: number; height: number };
  }[] = [];
  const makeImage = () => {
    const record: (typeof images)[number] = { visible: true, texture: '', x: 0, y: 0, scale: 1, alpha: 1 };
    images.push(record);
    const image = {
      setOrigin: vi.fn(() => image),
      setScrollFactor: vi.fn(() => image),
      setDepth: vi.fn(() => image),
      setDisplaySize: vi.fn(() => image),
      setScale: vi.fn((scale: number) => {
        record.scale = scale;
        return image;
      }),
      setCrop: vi.fn((x: number, y: number, cropWidth: number, cropHeight: number) => {
        record.crop = { x, y, width: cropWidth, height: cropHeight };
        return image;
      }),
      setAlpha: vi.fn((alpha: number) => {
        record.alpha = alpha;
        return image;
      }),
      setPosition: vi.fn((x: number, y: number) => {
        record.x = x;
        record.y = y;
        return image;
      }),
      setTexture: vi.fn((key: string, frame?: string | number) => {
        record.texture = key;
        record.frame = frame;
        return image;
      }),
      setVisible: vi.fn((visible: boolean) => {
        record.visible = visible;
        return image;
      }),
      destroy: vi.fn(),
    };
    return image;
  };
  const scene = {
    scale: { width, zoom },
    add: { graphics: makeGraphics, text: makeText, image: makeImage },
    textures: { exists: () => true },
  };
  return { scene: scene as unknown as Phaser.Scene, fills, texts, images };
}
