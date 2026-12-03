/**
 * The pictures the boot has taken out of a pack (`assetPacks.ts`), held in
 * memory for the life of the page.
 *
 * `publicAssetUrl` answers with one of these for a file that has been
 * unpacked, so a menu's `<img>` and a later scene's loader are handed the
 * picture already in memory, never a second download of the same bytes.
 *
 * A `blob:` address is made only when something asks for one, and kept:
 * making one is a round trip to the browser's own process, which for every
 * picture of the boot at once was a second of a phone's time
 * (`tools/playtest/phoneLoad.mjs`). The boot's loader takes `data:` addresses
 * instead (`unpackedDataUrl`), which the page decodes on its own.
 */
const unpacked = new Map<string, Uint8Array>();
const blobUrls = new Map<string, string>();

const TYPES: Readonly<Record<string, string>> = { png: 'image/png' };

function relative(path: string): string {
  return path.startsWith('/') ? path.slice(1) : path;
}

function typeOf(path: string): string {
  return TYPES[path.slice(path.lastIndexOf('.') + 1)] ?? 'application/octet-stream';
}

/** Holds each file of a decoded pack, keyed by its path under `public/`. */
export function holdUnpacked(files: ReadonlyMap<string, Uint8Array>): void {
  for (const [path, bytes] of files) {
    if (!unpacked.has(path)) {
      unpacked.set(path, bytes);
    }
  }
}

/** Whether a file has been unpacked. */
export function isUnpacked(path: string): boolean {
  return unpacked.has(relative(path));
}

/** A `blob:` URL for an unpacked file, made the first time it is asked for. */
export function unpackedUrl(path: string): string | undefined {
  const key = relative(path);
  const known = blobUrls.get(key);
  if (known !== undefined) {
    return known;
  }
  const bytes = unpacked.get(key);
  if (!bytes || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function' || typeof Blob === 'undefined') {
    return undefined;
  }
  const url = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: typeOf(key) }));
  blobUrls.set(key, url);
  return url;
}

/** A `data:` URL of an unpacked file, made afresh: for a loader that takes the picture once. */
export function unpackedDataUrl(path: string): string | undefined {
  const key = relative(path);
  const bytes = unpacked.get(key);
  return bytes ? `data:${typeOf(key)};base64,${base64(bytes)}` : undefined;
}

/** Base64 of some bytes: the browser's own where it has one, else a chunk at a time so no call is handed too many arguments. */
export function base64(bytes: Uint8Array): string {
  const native = (bytes as Uint8Array & { toBase64?: () => string }).toBase64;
  if (typeof native === 'function') {
    return native.call(bytes);
  }
  let text = '';
  for (let at = 0; at < bytes.length; at += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  }
  return btoa(text);
}

/** Forgets every unpacked file, for tests. */
export function forgetUnpacked(): void {
  for (const url of blobUrls.values()) {
    URL.revokeObjectURL?.(url);
  }
  blobUrls.clear();
  unpacked.clear();
}
