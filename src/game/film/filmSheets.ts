import type Phaser from 'phaser';
import { followerTextureKey, type FollowerSpeciesId } from '../base/partner';
import { iconTextureKey } from '../ui/icons';
import { characterDesignTextureKey, type CharacterDesignId } from '../world/characterDesigns';
import { PLANET_SCARECROWS_TEXTURE } from '../world/planetScarecrows';
import { PLANET_TUG_TEXTURE } from '../world/planetTug';
import type { FilmSheet } from './film';
import { blank, type Picture } from './pixels';

/** The pictures the game already holds, as a film paints from them. */

type Textures = Pick<Phaser.Textures.TextureManager, 'exists' | 'get'>;

function textureKeyOf(sheet: FilmSheet): string {
  switch (sheet.kind) {
    case 'icon':
      return iconTextureKey(sheet.name);
    case 'person':
      return characterDesignTextureKey(sheet.design as CharacterDesignId);
    case 'follower':
      return followerTextureKey(sheet.species as FollowerSpeciesId);
    case 'scarecrows':
      return PLANET_SCARECROWS_TEXTURE;
    case 'feed-sack':
      return PLANET_TUG_TEXTURE;
    case 'tiles':
    case 'player':
      return sheet.textureKey;
  }
}

/** Whether every picture a film wants is here. One that is still on its way is never waited for: the film is left out. */
export function filmIsReady(textures: Textures, needs: readonly FilmSheet[]): boolean {
  return needs.every((sheet) => textures.exists(textureKeyOf(sheet)));
}

/** Finds a film its pictures. Each is read off its texture once. */
export function filmSheets(textures: Textures): (sheet: FilmSheet) => Picture {
  const read = new Map<string, Picture>();
  return (sheet) => {
    const key = textureKeyOf(sheet);
    let picture = read.get(key);
    if (!picture) {
      picture = pixelsOf(textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement);
      read.set(key, picture);
    }
    return picture;
  };
}

function pixelsOf(image: HTMLImageElement | HTMLCanvasElement): Picture {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const picture = blank(canvas.width, canvas.height);
  picture.data.set(new Uint32Array(data.buffer));
  return picture;
}

/** Puts a painted picture among the game's textures. */
export function pictureTexture(textures: Phaser.Textures.TextureManager, key: string, picture: Picture): void {
  const texture = textures.createCanvas(key, picture.width, picture.height)!;
  texture.context.putImageData(new ImageData(new Uint8ClampedArray(picture.data.buffer as ArrayBuffer), picture.width, picture.height), 0, 0);
  texture.refresh();
}
