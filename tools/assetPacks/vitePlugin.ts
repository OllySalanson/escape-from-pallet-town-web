// Builds the asset packs (`src/game/assets/assetPacks.ts`): each packed folder
// under public/ as one file of its PNGs' own bytes, named by a hash of them.
//
// - `vite build` emits them under dist/assets/packs/.
// - `vite` (the dev server) serves them from the folders as they stand, so an
//   edited picture is in the next load's pack.
// - Either way the page is told the packs' addresses through
//   `import.meta.env.VITE_ASSET_PACKS`, which the boot reads; tests have none
//   and load every file on its own.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { ASSET_PACKS, PACK_FOLDER, encodePack, packFileName, type AssetPack } from '../../src/game/assets/assetPacks.ts';

interface BuiltPack {
  readonly name: string;
  readonly fileName: string;
  readonly bytes: Uint8Array;
}

/** One pack, from its folder as it stands: every `.png` directly in it, by name. */
export function buildPack(publicDir: string, pack: AssetPack): BuiltPack {
  const folder = join(publicDir, pack.folder);
  const files = readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.png'))
    .map((entry) => entry.name)
    .sort()
    .map((name) => ({ path: `${pack.folder}${name}`, bytes: new Uint8Array(readFileSync(join(folder, name))) }));
  const bytes = encodePack(files);
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 10);
  return { name: pack.name, fileName: packFileName(pack.name, hash), bytes };
}

export function assetPacks(publicDir = 'public'): Plugin {
  let built: BuiltPack[] = [];
  return {
    name: 'eptw-asset-packs',
    config() {
      built = ASSET_PACKS.map((pack) => buildPack(publicDir, pack));
      const files = Object.fromEntries(built.map((pack) => [pack.name, pack.fileName]));
      return { define: { 'import.meta.env.VITE_ASSET_PACKS': JSON.stringify(JSON.stringify(files)) } };
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = (request.url ?? '').split('?')[0];
        const match = new RegExp(`^/${PACK_FOLDER}([a-z-]+)-[0-9a-f]+\\.pack$`).exec(path);
        const pack = match ? ASSET_PACKS.find((each) => each.name === match[1]) : undefined;
        if (!pack) {
          next();
          return;
        }
        // Built afresh, so a picture edited since the server started is in it.
        const { bytes } = buildPack(publicDir, pack);
        response.setHeader('Content-Type', 'application/octet-stream');
        response.setHeader('Content-Length', String(bytes.length));
        response.setHeader('Cache-Control', 'no-cache');
        response.end(Buffer.from(bytes));
      });
    },
    generateBundle() {
      for (const pack of built) {
        this.emitFile({ type: 'asset', fileName: pack.fileName, source: pack.bytes });
      }
    },
  };
}
