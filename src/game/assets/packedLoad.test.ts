import { afterEach, describe, expect, it } from 'vitest';
import { encodePack } from './assetPacks';
import { PackedLoad, type PackingLoader } from './packedLoad';
import { forgetUnpacked, unpackedDataUrl } from './unpackedFiles';
import { publicAssetUrl, publicFileUrl } from '../publicAssetUrl';

const PACKS = [{ name: 'icons', folder: 'assets/icons/' }];
const PACK_FILES = new Map([['icons', 'assets/packs/icons-0123456789.pack']]);

class FakeLoader implements PackingLoader {
  readonly calls: [string, string, string][] = [];
  readonly removed: string[] = [];
  readonly cacheManager = { binary: { remove: (key: string) => this.removed.push(key) } };
  private listeners = new Map<string, (...args: never[]) => void>();
  image(key: string, url: string): void {
    this.calls.push(['image', key, url]);
  }
  spritesheet(key: string, url: string): void {
    this.calls.push(['spritesheet', key, url]);
  }
  binary(key: string, url: string): void {
    this.calls.push(['binary', key, url]);
  }
  on(event: string, listener: (...args: never[]) => void): void {
    this.listeners.set(event, listener);
  }
  emit(event: string, ...args: unknown[]): void {
    (this.listeners.get(event) as ((...args: unknown[]) => void) | undefined)?.(...args);
  }
}

function pack(files: Record<string, number[]>): ArrayBuffer {
  const bytes = encodePack(Object.entries(files).map(([path, data]) => ({ path, bytes: new Uint8Array(data) })));
  return bytes.slice().buffer;
}

afterEach(() => forgetUnpacked());

describe('a packed load', () => {
  it('fetches a folder once and loads each of its pictures from it, as the same key', () => {
    const loader = new FakeLoader();
    const load = new PackedLoad(loader, PACK_FILES, PACKS);
    load.image('icon-potion', 'assets/icons/potion.png');
    load.spritesheet('icon-ball', 'assets/icons/ball.png', { frameWidth: 16 });
    load.image('town', 'assets/town.png');
    expect(loader.calls).toEqual([
      ['binary', 'asset-pack:icons', publicFileUrl('assets/packs/icons-0123456789.pack')],
      ['image', 'town', publicFileUrl('assets/town.png')],
    ]);

    loader.emit('filecomplete', 'asset-pack:icons', 'binary', pack({ 'assets/icons/potion.png': [1, 2], 'assets/icons/ball.png': [3] }));
    expect(loader.calls.slice(2)).toEqual([
      ['image', 'icon-potion', unpackedDataUrl('assets/icons/potion.png')],
      ['spritesheet', 'icon-ball', unpackedDataUrl('assets/icons/ball.png')],
    ]);
    expect(unpackedDataUrl('assets/icons/potion.png')).toBe('data:image/png;base64,AQI=');
    // The pack itself is not kept twice.
    expect(loader.removed).toEqual(['asset-pack:icons']);
    // And a menu asking for the picture is handed it from memory.
    expect(publicAssetUrl('assets/icons/potion.png')).toMatch(/^blob:/);
  });

  it('sends the pictures to their own files when the pack cannot be had', () => {
    const loader = new FakeLoader();
    const load = new PackedLoad(loader, PACK_FILES, PACKS);
    load.image('icon-potion', 'assets/icons/potion.png');
    loader.emit('loaderror', { key: 'asset-pack:icons' });
    expect(loader.calls.at(-1)).toEqual(['image', 'icon-potion', publicFileUrl('assets/icons/potion.png')]);
  });

  it('sends the pictures to their own files when the pack is broken, or lacks one', () => {
    const loader = new FakeLoader();
    const load = new PackedLoad(loader, PACK_FILES, PACKS);
    load.image('icon-potion', 'assets/icons/potion.png');
    loader.emit('filecomplete', 'asset-pack:icons', 'binary', new TextEncoder().encode('<!doctype html>').buffer);
    expect(loader.calls.at(-1)).toEqual(['image', 'icon-potion', publicFileUrl('assets/icons/potion.png')]);

    const other = new FakeLoader();
    const second = new PackedLoad(other, PACK_FILES, PACKS);
    second.image('icon-new', 'assets/icons/new.png');
    other.emit('filecomplete', 'asset-pack:icons', 'binary', pack({ 'assets/icons/old.png': [1] }));
    expect(other.calls.at(-1)).toEqual(['image', 'icon-new', publicFileUrl('assets/icons/new.png')]);
  });

  it('loads every file on its own where the build made no packs', () => {
    const loader = new FakeLoader();
    const load = new PackedLoad(loader, new Map(), PACKS);
    load.image('icon-potion', 'assets/icons/potion.png');
    expect(loader.calls).toEqual([['image', 'icon-potion', publicFileUrl('assets/icons/potion.png')]]);
  });

  it('fills its bar with each picture one share, a pack\'s moving with its download', () => {
    const loader = new FakeLoader();
    const load = new PackedLoad(loader, PACK_FILES, PACKS);
    load.image('town', 'assets/town.png');
    load.image('a', 'assets/icons/a.png');
    load.image('b', 'assets/icons/b.png');
    load.image('c', 'assets/icons/c.png');
    expect(load.progress()).toBe(0);
    loader.emit('filecomplete', 'town', 'image', {});
    expect(load.progress()).toBe(0.25);
    loader.emit('fileprogress', { key: 'asset-pack:icons' }, 0.5);
    expect(load.progress()).toBe(0.25 + 0.75 * 0.5);
    loader.emit('filecomplete', 'asset-pack:icons', 'binary', pack({ 'assets/icons/a.png': [1], 'assets/icons/b.png': [2], 'assets/icons/c.png': [3] }));
    for (const key of ['a', 'b', 'c']) loader.emit('filecomplete', key, 'image', {});
    expect(load.progress()).toBe(1);
  });
});
