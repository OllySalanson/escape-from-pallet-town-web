import type Phaser from 'phaser';
import { GAME_FONT } from './gameFont';

/**
 * Big words made out of the game's own face, as the title's logo is: a word is
 * set in Orange Kid by `pixelText.ts` (so every pixel is whole), cut out as a
 * mask, and then stamped again in other colours round and under itself for
 * the edge, the rim and the depth. Nothing is scaled, so a forty-pixel word is
 * as crisp as a twelve-pixel one. The title (`TitleScene`) and THE RAID
 * ARENA's trailer (`ArenaIntroScene`) both letter with it.
 */

/**
 * One word set by the game itself, as a mask: every inked pixel opaque and
 * every other clear, cropped to its ink.
 */
export function letteringMask(scene: Phaser.Scene, text: string, fontSize: string): HTMLCanvasElement {
  const words = scene.make.text({ x: 0, y: 0, text, style: { fontFamily: GAME_FONT, fontSize, color: '#ffffff' } }, false);
  words.updateText();
  const source = words.canvas;
  const context = source.getContext('2d', { willReadFrequently: true })!;
  const data = context.getImageData(0, 0, source.width, source.height);
  let top = source.height;
  let bottom = -1;
  let left = source.width;
  let right = -1;
  for (let y = 0; y < source.height; y += 1) {
    for (let x = 0; x < source.width; x += 1) {
      const at = (y * source.width + x) * 4 + 3;
      const on = data.data[at] >= 128;
      data.data[at] = on ? 255 : 0;
      if (on) {
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
    }
  }
  const mask = document.createElement('canvas');
  mask.width = Math.max(1, right - left + 1);
  mask.height = Math.max(1, bottom - top + 1);
  mask.getContext('2d')!.putImageData(data, -left, -top);
  words.destroy();
  return mask;
}

/** The mask in one colour. */
export function tintedMask(mask: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const tinted = document.createElement('canvas');
  tinted.width = mask.width;
  tinted.height = mask.height;
  const context = tinted.getContext('2d')!;
  context.drawImage(mask, 0, 0);
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = color;
  context.fillRect(0, 0, mask.width, mask.height);
  return tinted;
}

/**
 * Stamps `mask` at every offset within `reach` (a rounded square, its
 * corners left off) and `drop` further down - which is how a one-colour
 * outline and the depth under it are drawn out of the letters themselves.
 */
export function stampMask(
  context: CanvasRenderingContext2D,
  mask: HTMLCanvasElement,
  color: string,
  x: number,
  y: number,
  reach: number,
  drop: number,
): void {
  const ink = tintedMask(mask, color);
  for (let dy = -reach; dy <= reach + drop; dy += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const cornerY = dy < -reach + 1 ? -reach : dy > reach + drop - 1 ? reach : 0;
      if (reach > 0 && Math.abs(dx) === reach && Math.abs(cornerY) === reach) {
        continue;
      }
      context.drawImage(ink, x + dx, y + dy);
    }
  }
}

/** Alarm red, for what can be lost. */
/** What is safe, stamped in the green a way out is drawn in. */
export const SAFE_LETTERING = { fill: ['#f0fff0', '#a8f0b8', '#58c878', '#289050'], rim: '#0c4024', depth: '#062014', edge: '#0a0a14' };
export const FIRE_LETTERING = { fill: ['#fff8c8', '#ffd048', '#f88828', '#d83818'], rim: '#701010', depth: '#380808', edge: '#0a0a14' };

export interface StampedWordStyle {
  readonly fontSize: string;
  /** The fill, top to bottom, in equal bands. */
  readonly fill: readonly string[];
  readonly rim: string;
  readonly depth: string;
  readonly edge: string;
  /** How many pixels the word stands up off what is under it. */
  readonly depthPx: number;
}

/**
 * A stamped word on a canvas of its own: an edge round everything, the rim
 * inside it, the depth below, and the banded fill.
 */
function stampedWordCanvas(scene: Phaser.Scene, text: string, style: StampedWordStyle): HTMLCanvasElement {
  const word = letteringMask(scene, text, style.fontSize);
  const pad = 3;
  const canvas = document.createElement('canvas');
  canvas.width = word.width + pad * 2;
  canvas.height = word.height + style.depthPx + pad * 2;
  const context = canvas.getContext('2d')!;
  stampMask(context, word, style.edge, pad, pad, 2, style.depthPx);
  stampMask(context, word, style.depth, pad, pad, 1, style.depthPx - 1);
  stampMask(context, word, style.rim, pad, pad, 1, 0);
  const fill = document.createElement('canvas');
  fill.width = word.width;
  fill.height = word.height;
  const fillContext = fill.getContext('2d')!;
  style.fill.forEach((color, index) => {
    const from = Math.round((word.height * index) / style.fill.length);
    const to = Math.round((word.height * (index + 1)) / style.fill.length);
    fillContext.fillStyle = color;
    fillContext.fillRect(0, from, word.width, to - from);
  });
  fillContext.globalCompositeOperation = 'destination-in';
  fillContext.drawImage(word, 0, 0);
  context.drawImage(fill, pad, pad);
  return canvas;
}

function addCanvasTexture(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement): { readonly width: number; readonly height: number } {
  if (scene.textures.exists(key)) {
    scene.textures.remove(key);
  }
  scene.textures.addCanvas(key, canvas);
  return { width: canvas.width, height: canvas.height };
}

/**
 * A whole stamped word as a texture, under `key`: an edge round everything,
 * the rim inside it, the depth below, and the banded fill. Hands back its
 * size; made again if the key is already taken, so a name can change.
 */
export function stampedWord(
  scene: Phaser.Scene,
  key: string,
  text: string,
  style: StampedWordStyle,
): { readonly width: number; readonly height: number } {
  return addCanvasTexture(scene, key, stampedWordCanvas(scene, text, style));
}

/** One picture in a stamped row: a frame of a loaded texture, drawn a whole number of times over, and the count stamped after it. */
export interface StampedPicture {
  readonly texture: string;
  readonly frame?: string | number;
  /** How many times over it is drawn: always whole, so its pixels stay square. */
  readonly scale: number;
  /** Stamped in the row's lettering after it ("×3"), when there is more than one. */
  readonly count?: string;
}

/** A texture frame drawn `scale` times over and cropped to its ink, so its edge is drawn round what is there. */
function pictureCanvas(scene: Phaser.Scene, picture: StampedPicture): HTMLCanvasElement {
  const frame = scene.textures.getFrame(picture.texture, picture.frame);
  const drawn = document.createElement('canvas');
  drawn.width = frame.cutWidth * picture.scale;
  drawn.height = frame.cutHeight * picture.scale;
  const context = drawn.getContext('2d', { willReadFrequently: true })!;
  context.imageSmoothingEnabled = false;
  context.drawImage(
    frame.source.image as CanvasImageSource,
    frame.cutX,
    frame.cutY,
    frame.cutWidth,
    frame.cutHeight,
    0,
    0,
    drawn.width,
    drawn.height,
  );
  const data = context.getImageData(0, 0, drawn.width, drawn.height).data;
  let top = drawn.height;
  let bottom = -1;
  let left = drawn.width;
  let right = -1;
  for (let y = 0; y < drawn.height; y += 1) {
    for (let x = 0; x < drawn.width; x += 1) {
      if (data[(y * drawn.width + x) * 4 + 3] >= 128) {
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
    }
  }
  const cropped = document.createElement('canvas');
  cropped.width = Math.max(1, right - left + 1);
  cropped.height = Math.max(1, bottom - top + 1);
  cropped.getContext('2d')!.drawImage(drawn, -left, -top);
  return cropped;
}

/** Between two things in a stamped row, and between a picture and its count. */
const ROW_GAP = 6;
const COUNT_GAP = 3;

/**
 * A row of pictures as one stamped texture, under `key`: each picture with
 * the lettering's dark edge round it and its depth under it, so it stands off
 * whatever is behind it as the words do, and its count stamped after it in
 * the row's lettering. Everything stands on one line, its feet level. Hands
 * back its size; made again if the key is already taken.
 */
export function stampedPictures(
  scene: Phaser.Scene,
  key: string,
  pictures: readonly StampedPicture[],
  style: StampedWordStyle,
  /** Stamped at the row's end, in its lettering: how many things were left off ("+2"). */
  tail?: string,
): { readonly width: number; readonly height: number } {
  const pad = 3;
  const parts: { readonly canvas: HTMLCanvasElement; readonly gapBefore: number }[] = [];
  pictures.forEach((picture, index) => {
    const art = pictureCanvas(scene, picture);
    const stamped = document.createElement('canvas');
    stamped.width = art.width + pad * 2;
    stamped.height = art.height + style.depthPx + pad * 2;
    const context = stamped.getContext('2d')!;
    stampMask(context, art, style.edge, pad, pad, 2, style.depthPx);
    context.drawImage(art, pad, pad);
    parts.push({ canvas: stamped, gapBefore: index === 0 ? 0 : ROW_GAP });
    if (picture.count) {
      parts.push({ canvas: stampedWordCanvas(scene, picture.count, style), gapBefore: COUNT_GAP - pad * 2 });
    }
  });
  if (tail) {
    parts.push({ canvas: stampedWordCanvas(scene, tail, style), gapBefore: ROW_GAP });
  }
  const height = Math.max(1, ...parts.map(({ canvas }) => canvas.height));
  const width = Math.max(1, parts.reduce((total, { canvas, gapBefore }) => total + gapBefore + canvas.width, 0));
  const row = document.createElement('canvas');
  row.width = width;
  row.height = height;
  const context = row.getContext('2d')!;
  let x = 0;
  for (const { canvas, gapBefore } of parts) {
    x += gapBefore;
    context.drawImage(canvas, x, height - canvas.height);
    x += canvas.width;
  }
  return addCanvasTexture(scene, key, row);
}
