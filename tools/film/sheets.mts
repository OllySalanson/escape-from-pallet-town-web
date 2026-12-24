/** The game's own sheets read straight off the disc for drawing a film with no browser, and what is drawn written down. */
import { readPng, writePng } from '../tileset/tileSheet.mjs';
import type { FilmSheet } from '../../src/game/film/film';
import { blank, type Picture } from '../../src/game/film/pixels';
import { composeLook, PIECE_HEIGHT, PIECE_WIDTH, type Pixels } from '../../src/game/look/composeLook';
import type { PlayerLook } from '../../src/game/look/look';
import { TILE_SOURCES } from '../../src/game/world/tileset/sheets';

const FILES: Record<Exclude<FilmSheet['kind'], 'tiles'>, (sheet: never) => string> = {
  // Whatever a player has on is made while the game runs: here they are in what everybody starts in.
  player: () => 'character.png',
  icon: ({ name }: { name: string }) => `icons/${name}.png`,
  person: ({ design }: { design: string }) => `characters/${design}.png`,
  follower: ({ species }: { species: string }) => `followers/${species}.png`,
  scarecrows: () => 'planet-scarecrows.png',
  'feed-sack': () => 'planet-tug.png',
};
const read = new Map<string, Picture>();

/** A film's `sheet`: any of its pictures, from `public/`. */
export function sheet(wanted: FilmSheet): Picture {
  const path = wanted.kind === 'tiles' ? TILE_SOURCES.find(({ textureKey }) => textureKey === wanted.textureKey)!.imagePath : `assets/${FILES[wanted.kind](wanted as never)}`;
  const known = read.get(path);
  if (known) return known;
  const { width: w, height: h, data } = readPng(`public/${path}`) as { width: number; height: number; data: Uint8Array };
  const picture = blank(w, h);
  const bytes = new Uint8Array(picture.data.buffer);
  for (let at = 0; at < w * h; at += 1) {
    if (data[at * 4 + 3] >= 128) {
      bytes.set(data.subarray(at * 4, at * 4 + 3), at * 4);
      bytes[at * 4 + 3] = 255;
    }
  }
  read.set(path, picture);
  return picture;
}

/** The player's own sheet in a look, as the game puts one together. */
export function dressed(look: PlayerLook): Picture {
  const picture = blank(PIECE_WIDTH, PIECE_HEIGHT);
  new Uint8Array(picture.data.buffer).set(composeLook(readPng('public/assets/wearables.png') as Pixels, look));
  return picture;
}

/** A picture `times` over. */
export function bigger(picture: Picture, times: number): Picture {
  const big = blank(picture.width * times, picture.height * times);
  for (let y = 0; y < big.height; y += 1) {
    for (let x = 0; x < big.width; x += 1) {
      big.data[y * big.width + x] = picture.data[Math.floor(y / times) * picture.width + Math.floor(x / times)];
    }
  }
  return big;
}

export function save(path: string, picture: Picture, times = 1): void {
  const big = bigger(picture, times);
  writePng(path, { width: big.width, height: big.height, data: Buffer.from(big.data.buffer) });
}
