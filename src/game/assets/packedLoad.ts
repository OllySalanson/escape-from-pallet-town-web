import { ASSET_PACKS, decodePack, packFor, type AssetPack } from './assetPacks';
import { holdUnpacked, isUnpacked, unpackedDataUrl } from './unpackedFiles';
import { publicFileUrl } from '../publicAssetUrl';

/** The loader key a pack is fetched under. */
const PACK_KEY_PREFIX = 'asset-pack:';

/** The parts of Phaser's `LoaderPlugin` a packed load uses. */
export interface PackingLoader {
  image(key: string, url: string): unknown;
  spritesheet(key: string, url: string, frameConfig: { frameWidth: number; frameHeight?: number }): unknown;
  binary(key: string, url: string): unknown;
  on(event: string, listener: (...args: never[]) => void): unknown;
  readonly cacheManager: { readonly binary: { remove(key: string): unknown } };
}

type FrameConfig = { frameWidth: number; frameHeight?: number };

type Picture =
  | { readonly kind: 'image'; readonly key: string; readonly path: string }
  | { readonly kind: 'spritesheet'; readonly key: string; readonly path: string; readonly frameConfig: FrameConfig };

/**
 * The boot's loads, with every picture that is in a pack (`assetPacks.ts`)
 * taken from the pack: one request for a folder rather than one a picture.
 *
 * A packed picture waits for its pack, which is fetched the first time one is
 * asked for; when the pack comes, each of its pictures is unpacked to a
 * `data:` URL and loaded from it, as Phaser would have loaded the file - same
 * bytes, same key. A pack that cannot be had (gone in a publish, or broken)
 * sends its pictures to their own files instead, so the worst a pack can do is
 * what the boot did without one. A picture in no pack, or a build with no
 * packs (the tests), is loaded straight from its file.
 */
export class PackedLoad {
  private readonly waiting = new Map<string, Picture[]>();
  private readonly packPercent = new Map<string, number>();
  private total = 0;
  private finished = 0;

  private readonly loader: PackingLoader;
  private readonly packFiles: ReadonlyMap<string, string>;
  private readonly packs: readonly AssetPack[];

  public constructor(loader: PackingLoader, packFiles: ReadonlyMap<string, string>, packs: readonly AssetPack[] = ASSET_PACKS) {
    this.loader = loader;
    this.packFiles = packFiles;
    this.packs = packs;
    loader.on('filecomplete', (key: string, type: string, data: unknown) => {
      const name = packName(key);
      if (name === undefined) {
        this.finished += 1;
        return;
      }
      if (type === 'binary' && data instanceof ArrayBuffer) {
        try {
          holdUnpacked(decodePack(data));
        } catch {
          // A broken pack: its pictures come from their own files.
        }
      }
      loader.cacheManager.binary.remove(key);
      this.release(name);
    });
    loader.on('loaderror', (file: { key: string }) => {
      const name = packName(file.key);
      if (name === undefined) {
        this.finished += 1;
        return;
      }
      this.release(name);
    });
    loader.on('fileprogress', (file: { key: string }, percent: number) => {
      const name = packName(file.key);
      if (name !== undefined) {
        this.packPercent.set(name, percent);
      }
    });
  }

  public image(key: string, path: string): void {
    this.add({ kind: 'image', key, path });
  }

  public spritesheet(key: string, path: string, frameConfig: FrameConfig): void {
    this.add({ kind: 'spritesheet', key, path, frameConfig });
  }

  /**
   * How far the boot has got, 0 to 1: each picture one share whether it comes
   * on its own or in a pack, and a pack's pictures moving with the pack's own
   * download. It can step back a little as a pack's pictures are unpacked, so
   * whoever draws it holds the furthest it has been.
   */
  public progress(): number {
    if (this.total === 0) {
      return 0;
    }
    let packed = 0;
    for (const [name, pictures] of this.waiting) {
      packed += pictures.length * (this.packPercent.get(name) ?? 0);
    }
    return Math.min(1, (this.finished + packed) / this.total);
  }

  private add(picture: Picture): void {
    this.total += 1;
    const pack = packFor(picture.path, this.packs);
    const file = pack ? this.packFiles.get(pack.name) : undefined;
    if (!pack || !file || isUnpacked(picture.path)) {
      this.load(picture);
      return;
    }
    let pictures = this.waiting.get(pack.name);
    if (!pictures) {
      pictures = [];
      this.waiting.set(pack.name, pictures);
      this.loader.binary(`${PACK_KEY_PREFIX}${pack.name}`, publicFileUrl(file));
    }
    pictures.push(picture);
  }

  /** Loads a pack's pictures, from the pack if it was unpacked and from their own files if not. */
  private release(name: string): void {
    const pictures = this.waiting.get(name) ?? [];
    this.waiting.delete(name);
    this.packPercent.delete(name);
    pictures.forEach((picture) => this.load(picture));
  }

  private load(picture: Picture): void {
    // An unpacked picture is handed over as a `data:` address, which Phaser
    // puts straight into an image, as it does any `data:` address: no request,
    // and nothing for the browser's own process to do (`unpackedFiles.ts`).
    const url = unpackedDataUrl(picture.path) ?? publicFileUrl(picture.path);
    if (picture.kind === 'image') {
      this.loader.image(picture.key, url);
    } else {
      this.loader.spritesheet(picture.key, url, picture.frameConfig);
    }
  }
}

function packName(key: string): string | undefined {
  return key.startsWith(PACK_KEY_PREFIX) ? key.slice(PACK_KEY_PREFIX.length) : undefined;
}
