import { unpackedUrl } from './assets/unpackedFiles';

/**
 * A URL for a file copied from `public/`: the picture already in memory if the
 * boot unpacked it from a pack (`assets/assetPacks.ts`), otherwise its address
 * beneath Vite's configured `base`.
 *
 * Phaser, DOM markup and CSS must all agree on this prefix when the game is
 * served from a subpath such as GitHub Pages.
 */
export function publicAssetUrl(relativePath: string): string {
  return unpackedUrl(relativePath) ?? publicFileUrl(relativePath);
}

/**
 * The address of a file copied from `public/`, beneath Vite's configured
 * `base`, never an unpacked copy: for what must be the file itself - a pack,
 * or a picture the stylesheet draws by its address.
 */
export function publicFileUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL;
  const path = relativePath.startsWith('/') ? relativePath.slice(1) : relativePath;
  return `${base}${path}`;
}
