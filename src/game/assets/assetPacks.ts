/**
 * The game's small pictures, shipped a folder to a file.
 *
 * The captain, 3 Dec 2026, on a phone: "I have to load it a few times to get
 * the bar to go all the way". The boot asked for some seven hundred pictures
 * one request each - every Pokemon front and back, every follower, every icon,
 * every figure - and on a phone's network it is the asking, not the bytes,
 * that costs: half a megabyte in all, but each request a round trip, and
 * Phaser asks an Android phone's six at a time. Measured as GitHub Pages serves
 * the game, that was 21 seconds of loading bar on 4G and 70 on slow 4G
 * (`tools/playtest/phoneLoad.mjs`, `docs/screens/phone-load/`).
 *
 * So each folder below is also built into one pack: its PNGs' own bytes back to
 * back, unchanged, behind an index of names and lengths. The boot fetches the
 * pack, hands each picture out of it in memory, and Phaser loads every
 * texture from that exactly as it loaded the file before - same bytes, same
 * key, same image - so nothing that draws one can tell (`packedLoad.ts`). The
 * files themselves are still published beside the packs, for a pack that does
 * not arrive and for anything that asks for one by its address.
 *
 * Built by the Vite plugin in `tools/assetPacks/vitePlugin.ts`, which names
 * each pack by a hash of its bytes, so a changed picture is a new pack.
 */

/** A folder of pictures shipped as one pack. */
export interface AssetPack {
  /** The pack's name, and the start of its file name. */
  readonly name: string;
  /** The folder under `public/`, ending in `/`: every `.png` directly inside it is in the pack. */
  readonly folder: string;
}

/** The folders the boot loads every picture of. Subfolders (a follower's shiny colours) are not packed. */
export const ASSET_PACKS: readonly AssetPack[] = [
  { name: 'pokemon-front', folder: 'assets/pokemon/front/' },
  { name: 'pokemon-back', folder: 'assets/pokemon/back/' },
  { name: 'followers', folder: 'assets/followers/' },
  { name: 'icons', folder: 'assets/icons/' },
  { name: 'characters', folder: 'assets/characters/' },
  { name: 'trainers', folder: 'assets/trainers/' },
  { name: 'harbour-pokemon', folder: 'assets/harbour-pokemon/' },
];

/** The pack a public file is shipped in, if any: a `.png` directly inside one of the folders. */
export function packFor(path: string, packs: readonly AssetPack[] = ASSET_PACKS): AssetPack | undefined {
  const relative = path.startsWith('/') ? path.slice(1) : path;
  return packs.find((pack) => {
    if (!relative.startsWith(pack.folder) || !relative.endsWith('.png')) {
      return false;
    }
    return !relative.slice(pack.folder.length).includes('/');
  });
}

/** Where a built pack is served from, under the site's base. */
export const PACK_FOLDER = 'assets/packs/';

/** A pack's file name: its name and a hash of its bytes, so a changed picture is a new address. */
export function packFileName(name: string, hash: string): string {
  return `${PACK_FOLDER}${name}-${hash}.pack`;
}

/** The first eight bytes of every pack, and the format's version. */
const MAGIC = 'EPTWPAK1';

/** One file in a pack: its path under `public/` and its bytes. */
export interface PackedFile {
  readonly path: string;
  readonly bytes: Uint8Array;
}

/**
 * A pack: `EPTWPAK1`, the index's length as a little-endian 32-bit number, the
 * index as UTF-8 JSON (`[[path, length], ...]`), then each file's bytes in the
 * index's order.
 */
export function encodePack(files: readonly PackedFile[]): Uint8Array {
  const index = new TextEncoder().encode(JSON.stringify(files.map((file) => [file.path, file.bytes.length])));
  const total = MAGIC.length + 4 + index.length + files.reduce((sum, file) => sum + file.bytes.length, 0);
  const pack = new Uint8Array(total);
  pack.set(new TextEncoder().encode(MAGIC), 0);
  new DataView(pack.buffer).setUint32(MAGIC.length, index.length, true);
  pack.set(index, MAGIC.length + 4);
  let at = MAGIC.length + 4 + index.length;
  for (const file of files) {
    pack.set(file.bytes, at);
    at += file.bytes.length;
  }
  return pack;
}

/** A pack's files by path, each a view of the pack's own bytes. Throws on anything that is not a whole pack. */
export function decodePack(buffer: ArrayBuffer): Map<string, Uint8Array> {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < MAGIC.length + 4 || new TextDecoder().decode(bytes.subarray(0, MAGIC.length)) !== MAGIC) {
    throw new Error('not an asset pack');
  }
  const indexLength = new DataView(buffer).getUint32(MAGIC.length, true);
  const start = MAGIC.length + 4;
  const index = JSON.parse(new TextDecoder().decode(bytes.subarray(start, start + indexLength))) as unknown;
  if (!Array.isArray(index)) {
    throw new Error('asset pack index is not a list');
  }
  const files = new Map<string, Uint8Array>();
  let at = start + indexLength;
  for (const entry of index) {
    if (!Array.isArray(entry) || typeof entry[0] !== 'string' || !Number.isInteger(entry[1]) || entry[1] < 0) {
      throw new Error('asset pack index entry is malformed');
    }
    const [path, length] = entry as [string, number];
    if (at + length > bytes.length) {
      throw new Error(`asset pack is cut short at ${path}`);
    }
    files.set(path, bytes.subarray(at, at + length));
    at += length;
  }
  if (at !== bytes.length) {
    throw new Error('asset pack has bytes past its last file');
  }
  return files;
}

/** The built packs' addresses by name, as the build hands them to the page (`VITE_ASSET_PACKS`); none in tests. */
export function builtPackFiles(value: unknown): ReadonlyMap<string, string> {
  if (typeof value !== 'string' || value === '') {
    return new Map();
  }
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!parsed || typeof parsed !== 'object') {
      return new Map();
    }
    return new Map(Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  } catch {
    return new Map();
  }
}
