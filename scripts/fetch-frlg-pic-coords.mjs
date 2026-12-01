// Reads where FireRed/LeafGreen stands each of Kanto's original 151 on the
// battlefield into `src/game/pokemon/generated/battlePicCoords.ts`.
//
//   node scripts/fetch-frlg-pic-coords.mjs
//
// A battle picture is a 64x64 frame with the Pokemon drawn somewhere inside it,
// and FireRed does not stand the frame on the ground: it moves each species
// down by its own `y_offset` - the empty rows under the drawing - so every
// front picture's feet land on one line on the foe's platform and every back
// picture's base on the top of the text box (`GetBattlerSpriteDefault_Y` in
// pret's `battle_gfx_sfx_util.c`). A Pokemon that flies or floats is then
// lifted off the foe's line by `gEnemyMonElevation`. Drawing every frame at
// one centre instead stood a Bulbasaur sixteen rows above its own platform.
//
// The three tables come from pret/pokefirered, pinned at the commit every other
// FireRed rule here is read from; nothing from pret is committed but these
// numbers. The sprites themselves are PokeAPI's rip of the same pictures
// (`scripts/fetch-pokemon-sprites.mjs`), so the offsets are the empty rows of
// the files the game draws.
//
// The fourth number is read off those files themselves: the front picture's
// empty rows over its head, which is how far a foe that flies or floats can be
// lifted before its head leaves the field. FireRed centres most pictures in
// their frames, but not all - Moltres has none over its head and six under its
// feet - so the room is measured rather than assumed.
import { readFile, writeFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const COMMIT = '037335f';
const BASE = `https://raw.githubusercontent.com/pret/pokefirered/${COMMIT}/src/data/pokemon_graphics`;
const out = join(here, '..', 'src', 'game', 'pokemon', 'generated', 'battlePicCoords.ts');

const species = JSON.parse(
  await readFile(join(here, '..', 'tools', 'species', 'frlg-species.json'), 'utf8'),
).species;

/** `nidoran-f` -> `SPECIES_NIDORAN_F`, `mr-mime` -> `SPECIES_MR_MIME`. */
const constantOf = (name) => `SPECIES_${name.toUpperCase().replace(/-/g, '_')}`;

const download = async (file) => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await fetch(`${BASE}/${file}`);
    if (response.ok) return response.text();
    await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
  }
  throw new Error(`could not fetch ${file}`);
};

/** Every `[SPECIES_X] = { ... .y_offset = n ... }` in a coordinates table. */
const offsetsIn = (text) => {
  const offsets = new Map();
  for (const match of text.matchAll(/\[(SPECIES_\w+)\]\s*=\s*\{[^}]*?\.y_offset\s*=\s*(\d+)/g)) {
    offsets.set(match[1], Number(match[2]));
  }
  return offsets;
};

const front = offsetsIn(await download('front_pic_coordinates.h'));
const back = offsetsIn(await download('back_pic_coordinates.h'));
const elevation = new Map(
  [...(await download('enemy_mon_elevation.h')).matchAll(/\[(SPECIES_\w+)\]\s*=\s*(\d+)/g)].map((m) => [m[1], Number(m[2])]),
);

/**
 * The empty rows over the drawing in one of the game's own battle pictures:
 * an indexed PNG, as every one of them is, whose transparent colours are the
 * ones its `tRNS` chunk clears.
 */
const emptyRowsOver = async (path) => {
  const file = await readFile(path);
  let width = 0;
  let height = 0;
  let depth = 0;
  let transparency = Buffer.alloc(0);
  const idat = [];
  for (let offset = 8; offset < file.length; ) {
    const length = file.readUInt32BE(offset);
    const type = file.toString('ascii', offset + 4, offset + 8);
    const body = file.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      depth = body[8];
      if (body[9] !== 3 || body[12] !== 0) throw new Error(`${path} is not an indexed, non-interlaced PNG`);
    } else if (type === 'tRNS') {
      transparency = body;
    } else if (type === 'IDAT') {
      idat.push(body);
    }
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = Math.ceil((width * depth) / 8);
  const step = Math.max(1, depth >> 3);
  let previous = new Uint8Array(stride);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const line = Uint8Array.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i += 1) {
      const a = i >= step ? line[i - step] : 0;
      const b = previous[i];
      const c = i >= step ? previous[i - step] : 0;
      const paeth = () => {
        const p = a + b - c;
        const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
        return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      };
      line[i] = (line[i] + [0, a, b, (a + b) >> 1, filter === 4 ? paeth() : 0][filter]) & 255;
    }
    for (let x = 0; x < width; x += 1) {
      const perByte = 8 / depth;
      const index = (line[Math.floor(x / perByte)] >> ((perByte - 1 - (x % perByte)) * depth)) & ((1 << depth) - 1);
      if ((index < transparency.length ? transparency[index] : 255) > 0) return y;
    }
    previous = line;
  }
  throw new Error(`${path} draws nothing`);
};

const pictures = join(here, '..', 'public', 'assets', 'pokemon', 'front');
const rows = await Promise.all(species.map(async ({ dexId, name }) => {
  const constant = constantOf(name);
  if (!front.has(constant) || !back.has(constant)) {
    throw new Error(`pret has no picture coordinates for ${constant}`);
  }
  const head = await emptyRowsOver(join(pictures, `${dexId}.png`));
  return `  ${dexId}: [${front.get(constant)}, ${back.get(constant)}, ${elevation.get(constant) ?? 0}, ${head}],`;
}));

await writeFile(
  out,
  `// Generated by scripts/fetch-frlg-pic-coords.mjs from pret/pokefirered ${COMMIT}
// (\`gMonFrontPicCoords\`, \`gMonBackPicCoords\`, \`gEnemyMonElevation\`), and the empty rows over
// each front picture in \`public/assets/pokemon/front/\`. Do not edit: re-run the script.

/**
 * Where FireRed stands each species in battle, by national dex number:
 * [front picture's empty rows under its feet, back picture's empty rows under
 * it, how far the foe's picture is lifted off its platform, front picture's
 * empty rows over its head].
 */
export const BATTLE_PIC_COORDS: Readonly<Record<number, readonly [number, number, number, number]>> = {
${rows.join('\n')}
};
`,
);
console.log(`wrote ${rows.length} species to ${out}`);
