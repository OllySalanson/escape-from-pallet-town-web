import { readFile, readdir, stat } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { battleTexturesFor } from '../pokemon/battleTextures';
import { pokemonSpritePath } from '../pokemon/pokemonSprites';
import { SPECIES_BY_ID } from '../pokemon/species';
import { decodePng } from '../testing/pngPixels';

const SPRITE_ROOT = new URL('../../../public/assets/pokemon/', import.meta.url);
// The shiny rip sits beside the ordinary one and is held to the same rules.
const SIDES = ['front', 'back', 'shiny/front', 'shiny/back'] as const;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Reads the IHDR dimensions, which is the only thing a renderer needs to size a texture. */
const readPngSize = (bytes: Buffer): { width: number; height: number } => {
  expect(bytes.subarray(0, 8)).toEqual(PNG_SIGNATURE);
  expect(bytes.subarray(12, 16).toString('ascii')).toBe('IHDR');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
};

describe('Pokemon sprite assets', () => {
  it('gives every species a front and back PNG with usable intrinsic dimensions', async () => {
    for (const species of Object.values(SPECIES_BY_ID)) {
      for (const side of SIDES) {
        const path = new URL(`${side}/${species.dexId}.png`, SPRITE_ROOT);
        const bytes = await readFile(path).catch(() => null);

        expect(bytes, `${species.name} is missing ${side}/${species.dexId}.png`).not.toBeNull();
        const { width, height } = readPngSize(bytes!);
        // Squirtle shipped as an SVG with a viewBox but no width or height. It
        // rasterised to 150x150 and, drawn at scale 1.55, covered the battle
        // screen as a dark block. Bounding the size catches that class of art.
        expect(width, `${species.name} ${side} width`).toBeGreaterThan(0);
        expect(height, `${species.name} ${side} height`).toBeGreaterThan(0);
        expect(width, `${species.name} ${side} width`).toBeLessThanOrEqual(64);
        expect(height, `${species.name} ${side} height`).toBeLessThanOrEqual(64);
      }
    }
  });

  it('keeps every sprite directory free of formats the loader does not request', async () => {
    for (const side of SIDES) {
      const entries = await readdir(new URL(side, SPRITE_ROOT));

      expect(entries.filter((entry) => !entry.endsWith('.png'))).toEqual([]);
      expect(entries.sort()).toEqual(
        Object.values(SPECIES_BY_ID)
          .map((species) => `${species.dexId}.png`)
          .sort(),
      );
    }
  });

  it('loads sprites by dex id with no per-species file-format exception', async () => {
    const source = await readFile(new URL('./BootScene.ts', import.meta.url), 'utf8');

    expect(source).toContain('for (const side of [\'front\', \'back\'] as const)');
    expect(source).toContain(
      'this.load.image(pokemonTextureKey(side, species.dexId), publicAssetUrl(pokemonSpritePath(side, species.dexId)))',
    );
    expect(source).not.toMatch(/dexId === \d/);
    expect(source).not.toContain('svg');
  });

  // The captain's LORELEI fight (1 Dec 2026): SHELLDER was a black square with
  // a green line across it, Phaser's missing texture. Every picture a fight can
  // ask for - each side of every species, in either colours - is a file there.
  it('has a file for every battle picture any fight can ask for', async () => {
    const missing: string[] = [];
    for (const species of Object.values(SPECIES_BY_ID)) {
      for (const shiny of [false, true]) {
        for (const { path } of battleTexturesFor([{ shiny, base: species }])) {
          if (!(await stat(new URL(`../../../public/${path}`, import.meta.url)).catch(() => null))) {
            missing.push(`${species.name}: ${path}`);
          }
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('draws menu portraits from the same PNGs, so no screen requests a deleted file', async () => {
    // Every DOM screen draws a species through `pixelPortrait` now; the older
    // rounded avatar the in-raid screens used went with those screens.
    const source = await readFile(new URL('../ui/pixelUi.ts', import.meta.url), 'utf8');

    expect(source).toContain("publicAssetUrl(pokemonSpritePath('front', dexId, shiny))");
    expect(pokemonSpritePath('front', 7)).toBe('assets/pokemon/front/7.png');
    expect(pokemonSpritePath('front', 7, true)).toBe('assets/pokemon/shiny/front/7.png');
    expect(source).not.toMatch(/dexId === \d/);
    expect(source).not.toContain('svg');
  });

  it("holds no stray mark the rip put on a picture, as Eevee's red plus was", async () => {
    // A 3x3 plus of pure red on Eevee's muzzle in every fight, from PokeAPI's
    // rip (the fresh-phone hunt, 2 Dec 2026, finding 6), mended by
    // `scripts/repaint-pokemon-sprites.mjs`, which every fetch now runs.
    for (const side of ['front', 'shiny/front']) {
      const eevee = decodePng(await readFile(new URL(`${side}/133.png`, SPRITE_ROOT)));
      for (const [x, y] of [[22, 31], [21, 32], [22, 32], [23, 32], [22, 33]]) {
        expect(eevee.at(x, y), `${side} at ${x},${y}`).toEqual(eevee.at(24, 32));
      }
    }
  });
});
