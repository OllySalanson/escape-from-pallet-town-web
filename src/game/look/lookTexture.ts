/**
 * A look made into something Phaser can draw: one sprite sheet per look,
 * composed the first time it is asked for (`composeLook`) and kept for the
 * page, laid out exactly as `character.png` is - seventeen frames wide - so
 * every frame index the player is drawn with means the same frame on either.
 * Its walk cycle is registered beside it under `getWalkAnimationKey`. A pack on
 * the figure's back (`wornPack.ts`) is part of the sheet, so it is one more
 * texture for each look and pack that is ever worn and costs a frame nothing.
 *
 * The classic look with no pack is `character.png` itself and is never composed. So is any
 * look asked for where nothing can be composed - no wearables sheet loaded, or
 * no canvas (a scene under test) - because a figure in the classic clothes is
 * always better than no figure.
 */
import type Phaser from 'phaser';
import {
  CHARACTER_FRAME_HEIGHT,
  CHARACTER_FRAME_WIDTH,
  CHARACTER_HEAD_PIXEL_Y,
  CHARACTER_SHEET_COLUMNS,
  getWalkAnimationKey,
  getWalkFrames,
} from '../playerFrames';
import type { Direction } from '../movement/gridMovement';
import { isPackId } from '../items/packs';
import { BIKE_FRAME_RATE, BIKE_FRAME_SIZE, BIKE_HEAD_DROP, BIKE_SHEET_COLUMNS, BIKE_TEXTURE } from '../world/bicycle';
import { SHARED_CHARACTER_TEXTURE } from '../world/characterPresentation';
import { composeLook, PIECE_HEIGHT, PIECE_WIDTH, type Pixels } from './composeLook';
import { lookKey, type PlayerLook } from './look';
import { honourArts, honoursKey, orderedHonours } from './gymHonours';
import { SUN_HAT_ART } from './sunHat';
import { dressIn, packArt, type WornArt } from './wornPack';

export const WEARABLES_TEXTURE = 'wearables';
export const WEARABLES_ASSET_PATH = 'assets/wearables.png';

const DIRECTIONS: readonly Direction[] = ['down', 'right', 'up', 'left'];
const WALK_FRAME_RATE = 10;

/**
 * The texture a look is drawn from, with `pack` on its back if it is one and the
 * gym `honours` it wears (`gymHonours.ts`), composing it the first time. `inTheHat` is
 * the little girl's sun hat on top of all of it (`feel/hatWorn.ts`). A figure that cannot
 * be composed is drawn in the classic clothes with nothing on its back, which is
 * always better than no figure.
 */
export function lookTexture(
  scene: Phaser.Scene,
  look: PlayerLook,
  pack?: string | null,
  honours: readonly string[] = [],
  inTheHat = false,
): string {
  const worn = wornOn(pack, honours, inTheHat);
  if (!look && worn.length === 0) {
    return SHARED_CHARACTER_TEXTURE;
  }
  const key = `look:${lookKey(look)}${wornKey(pack, honours, inTheHat)}`;
  const textures = scene.textures as Phaser.Textures.TextureManager | undefined;
  if (!textures || typeof textures.exists !== 'function') {
    return SHARED_CHARACTER_TEXTURE;
  }
  if (textures.exists(key)) {
    return key;
  }
  const pixels = look ? dressedPixels(textures, look, worn, key) : classicPixels(textures, worn, key);
  if (!pixels || !addSheet(textures, key, pixels, PIECE_WIDTH, CHARACTER_FRAME_WIDTH * CHARACTER_SHEET_COLUMNS, PIECE_HEIGHT, CHARACTER_FRAME_WIDTH, CHARACTER_FRAME_HEIGHT)) {
    return SHARED_CHARACTER_TEXTURE;
  }
  registerWalk(scene, key, getWalkFrames, WALK_FRAME_RATE);
  return key;
}

/**
 * The Bicycle's rider, with `pack` on their back if it is one: on the Bicycle the
 * figure is FireRed's own, but what they carry is still theirs. Its pedalling is
 * under `getWalkAnimationKey(direction, texture)`, as on the rider with no pack.
 */
export function bikeTexture(scene: Phaser.Scene, pack?: string | null, honours: readonly string[] = [], inTheHat = false): string {
  const worn = wornOn(pack, honours, inTheHat);
  if (worn.length === 0) {
    return BIKE_TEXTURE;
  }
  const key = `${BIKE_TEXTURE}${wornKey(pack, honours, inTheHat)}`;
  const textures = scene.textures as Phaser.Textures.TextureManager | undefined;
  if (!textures || typeof textures.exists !== 'function') {
    return BIKE_TEXTURE;
  }
  if (textures.exists(key)) {
    return key;
  }
  const sheet = sheetPixels(textures, BIKE_TEXTURE);
  const side = BIKE_FRAME_SIZE * BIKE_SHEET_COLUMNS;
  if (!sheet || sheet.width !== side) {
    return BIKE_TEXTURE;
  }
  const pixels = dressIn({ width: side, under: sheet.data }, 'rider', worn);
  if (inTheHat) {
    headRows.set(key, firstDrawnRow(dressIn({ width: side, under: sheet.data }, 'rider', [SUN_HAT_ART]), side, BIKE_FRAME_SIZE));
  }
  if (!addSheet(textures, key, pixels, side, side, side, BIKE_FRAME_SIZE, BIKE_FRAME_SIZE)) {
    return BIKE_TEXTURE;
  }
  registerWalk(scene, key, (direction) => getWalkFrames(direction, BIKE_SHEET_COLUMNS), BIKE_FRAME_RATE);
  return key;
}

/**
 * Everything worn over the figure, in the order it is drawn: the pack, then the
 * gym honours (`gymHonours.ts`), so a neckerchief's collar shows over a pack's top
 * rather than vanishing under it from behind. The sun hat goes on last, over a band.
 */
function wornOn(pack: string | null | undefined, honours: readonly string[], inTheHat: boolean): readonly WornArt[] {
  return [...(isPackId(pack) ? [packArt(pack)] : []), ...honourArts(honours), ...(inTheHat ? [SUN_HAT_ART] : [])];
}

/** The part of a texture key that says what is worn over the look: `#pack`, `~honours` and `^hat`. */
function wornKey(pack: string | null | undefined, honours: readonly string[], inTheHat: boolean): string {
  const shown = honoursKey(orderedHonours(honours));
  return `${isPackId(pack) ? `#${pack}` : ''}${shown ? `~${shown}` : ''}${inTheHat ? '^hat' : ''}`;
}

function dressedPixels(
  textures: Phaser.Textures.TextureManager,
  look: NonNullable<PlayerLook>,
  worn: readonly WornArt[],
  key: string,
): Uint8ClampedArray | null {
  const atlas = wearablesAtlas(textures);
  if (!atlas) {
    return null;
  }
  const { under, head } = composeLook(atlas, look, 'layers');
  headRows.set(key, firstDrawnRow(worn.includes(SUN_HAT_ART) ? dressIn({ width: PIECE_WIDTH, under, head }, 'firered', [SUN_HAT_ART]) : head));
  if (worn.length > 0) {
    return dressIn({ width: PIECE_WIDTH, under, head }, 'firered', worn);
  }
  for (let at = 0; at < under.length; at += 4) {
    if (head[at + 3]) {
      under.set(head.subarray(at, at + 4), at);
    }
  }
  return under;
}

/** The classic figure's walking frames with what is worn on: the first four columns of `character.png`. */
function classicPixels(textures: Phaser.Textures.TextureManager, worn: readonly WornArt[], key: string): Uint8ClampedArray | null {
  const sheet = sheetPixels(textures, SHARED_CHARACTER_TEXTURE);
  if (!sheet) {
    return null;
  }
  const under = new Uint8ClampedArray(PIECE_WIDTH * PIECE_HEIGHT * 4);
  for (let y = 0; y < PIECE_HEIGHT; y += 1) {
    under.set(sheet.data.subarray(y * sheet.width * 4, (y * sheet.width + PIECE_WIDTH) * 4), y * PIECE_WIDTH * 4);
  }
  if (worn.includes(SUN_HAT_ART)) {
    headRows.set(key, firstDrawnRow(dressIn({ width: PIECE_WIDTH, under }, 'classic', [SUN_HAT_ART])));
  }
  return dressIn({ width: PIECE_WIDTH, under }, 'classic', worn);
}

/** Puts pixels on a canvas of `canvasWidth` by `height` and hands it to Phaser as a sprite sheet. */
export function addSheet(
  textures: Phaser.Textures.TextureManager,
  key: string,
  pixels: Uint8ClampedArray,
  width: number,
  canvasWidth: number,
  height: number,
  frameWidth: number,
  frameHeight: number,
): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    return false;
  }
  const image = context.createImageData(width, height);
  image.data.set(pixels);
  context.putImageData(image, 0, 0);
  textures.addSpriteSheet(key, canvas as unknown as HTMLImageElement, { frameWidth, frameHeight });
  return true;
}

/** Where each composed look's head starts, by texture: a cap stands taller than a crop, and the sun hat than either. */
const headRows = new Map<string, number>();

/** The first row the standing frame facing down draws anything on. */
function firstDrawnRow(pixels: Uint8ClampedArray, width = PIECE_WIDTH, frameWidth = CHARACTER_FRAME_WIDTH): number {
  for (let y = 0; y < CHARACTER_FRAME_HEIGHT; y += 1) {
    for (let x = 0; x < frameWidth; x += 1) {
      if (pixels[(y * width + x) * 4 + 3]) return y;
    }
  }
  return CHARACTER_HEAD_PIXEL_Y;
}

/**
 * How many pixels lower than the classic figure's a look's head starts: what
 * anything placed over the player's head - the chevron that marks them, a
 * name plate, a wave - is lowered by, so it sits on this head and not on air
 * where a taller one would be. Nought for the classic figure.
 */
export function lookHeadDrop(texture: string): number {
  return (headRows.get(texture) ?? CHARACTER_HEAD_PIXEL_Y) - CHARACTER_HEAD_PIXEL_Y;
}

/** The same for the Bicycle's rider, whose head is lower to begin with. */
export function bikeHeadDrop(texture: string): number {
  return (headRows.get(texture) ?? CHARACTER_HEAD_PIXEL_Y + BIKE_HEAD_DROP) - CHARACTER_HEAD_PIXEL_Y;
}

/** The walk cycle's key for a figure drawn from `texture`, the classic one included. */
export function lookWalkKey(texture: string, direction: Direction): string {
  return texture === SHARED_CHARACTER_TEXTURE
    ? getWalkAnimationKey(direction)
    : getWalkAnimationKey(direction, texture);
}

function registerWalk(
  scene: Phaser.Scene,
  key: string,
  framesFor: (direction: Direction) => number[],
  frameRate: number,
): void {
  const anims = scene.anims as Phaser.Animations.AnimationManager | undefined;
  if (!anims || typeof anims.create !== 'function') {
    return;
  }
  for (const direction of DIRECTIONS) {
    const walk = getWalkAnimationKey(direction, key);
    if (anims.exists(walk)) continue;
    anims.create({
      key: walk,
      frames: anims.generateFrameNumbers(key, { frames: framesFor(direction) }),
      frameRate,
      repeat: -1,
    });
  }
}

/** A loaded sheet's pixels, read once: a canvas read is the one dear thing here, and sheets do not change. */
const sheetCache = new Map<string, Pixels>();

export function sheetPixels(textures: Phaser.Textures.TextureManager, key: string): Pixels | null {
  const held = sheetCache.get(key);
  if (held) {
    return held;
  }
  if (!textures.exists(key) || typeof textures.get !== 'function' || typeof document === 'undefined') {
    return null;
  }
  const source = textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const context = canvas.getContext('2d');
  if (!context) {
    return null;
  }
  context.drawImage(source, 0, 0);
  const { data } = context.getImageData(0, 0, source.width, source.height);
  const pixels = { width: source.width, height: source.height, data };
  sheetCache.set(key, pixels);
  return pixels;
}

/** The wearables sheet's pixels, read once from the loaded texture. */
export function wearablesAtlas(textures: Phaser.Textures.TextureManager): Pixels | null {
  return sheetPixels(textures, WEARABLES_TEXTURE);
}
