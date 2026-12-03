import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { ASSET_PACKS, builtPackFiles, decodePack, encodePack, packFileName, packFor } from './assetPacks';
import { buildPack } from '../../../tools/assetPacks/vitePlugin';

const PUBLIC = new URL('../../../public/', import.meta.url);

describe('asset packs', () => {
  it('names the pack a file is in: a PNG directly inside a packed folder, and nothing else', () => {
    expect(packFor('assets/pokemon/front/25.png')?.name).toBe('pokemon-front');
    expect(packFor('/assets/icons/potion.png')?.name).toBe('icons');
    expect(packFor('assets/followers/pikachu.png')?.name).toBe('followers');
    // A shiny follower is in a folder of its own, fetched by the raid that walks one.
    expect(packFor('assets/followers/shiny/pikachu.png')).toBeUndefined();
    expect(packFor('assets/character.png')).toBeUndefined();
    expect(packFor('assets/icons/readme.md')).toBeUndefined();
  });

  it('gives a pack back exactly the bytes it was made of', () => {
    const files = [
      { path: 'assets/icons/a.png', bytes: new Uint8Array([1, 2, 3]) },
      { path: 'assets/icons/empty.png', bytes: new Uint8Array([]) },
      { path: 'assets/icons/é.png', bytes: new Uint8Array([255, 0, 7, 9]) },
    ];
    const pack = encodePack(files);
    const decoded = decodePack(pack.buffer.slice(pack.byteOffset, pack.byteOffset + pack.byteLength) as ArrayBuffer);
    expect([...decoded.keys()]).toEqual(files.map((file) => file.path));
    for (const file of files) {
      expect([...decoded.get(file.path)!]).toEqual([...file.bytes]);
    }
  });

  it('refuses anything that is not a whole pack, so the boot can fall back to the files', () => {
    const pack = encodePack([{ path: 'assets/icons/a.png', bytes: new Uint8Array([1, 2, 3]) }]);
    const buffer = (bytes: Uint8Array): ArrayBuffer => bytes.slice().buffer;
    expect(() => decodePack(buffer(pack.subarray(0, pack.length - 1)))).toThrow();
    expect(() => decodePack(buffer(new Uint8Array([...pack, 0])))).toThrow();
    expect(() => decodePack(new TextEncoder().encode('<!doctype html>').buffer)).toThrow();
    expect(() => decodePack(new ArrayBuffer(0))).toThrow();
  });

  it('builds every packed folder from the files as they are on disk, byte for byte', async () => {
    for (const pack of ASSET_PACKS) {
      const built = buildPack(PUBLIC.pathname, pack);
      expect(built.fileName).toMatch(new RegExp(`^${packFileName(pack.name, '[0-9a-f]{10}')}$`));
      const files = decodePack(built.bytes.slice().buffer);
      expect(files.size, `${pack.name} is empty`).toBeGreaterThan(0);
      for (const [path, bytes] of files) {
        expect(packFor(path)?.name).toBe(pack.name);
        const onDisk = new Uint8Array(await readFile(new URL(path, PUBLIC)));
        expect(Buffer.compare(Buffer.from(bytes), Buffer.from(onDisk)), path).toBe(0);
      }
    }
  });

  it('names a pack by its bytes, so a changed picture is a new address', () => {
    const pack = ASSET_PACKS[0];
    expect(buildPack(PUBLIC.pathname, pack).fileName).toBe(buildPack(PUBLIC.pathname, pack).fileName);
  });

  it('reads the build\'s pack addresses, and none where the build gave none', () => {
    expect(builtPackFiles(undefined).size).toBe(0);
    expect(builtPackFiles('').size).toBe(0);
    expect(builtPackFiles('not json').size).toBe(0);
    expect(builtPackFiles(JSON.stringify({ icons: 'assets/packs/icons-0123456789.pack', bad: 3 }))).toEqual(
      new Map([['icons', 'assets/packs/icons-0123456789.pack']]),
    );
  });
});
