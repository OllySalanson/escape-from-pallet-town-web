// Cuts every glyph of the game's lettering the way a desktop browser cuts it,
// and writes the cut into `src/game/ui/generated/orangeKidGlyphs.json`, which
// the game ships so every browser - a phone above all - stamps the same letters.
//
//   node tools/pixelText/bakeGlyphs.mjs [--check]
//
// `src/game/ui/bakedGlyphs.ts` says why. It starts the game's own Vite dev
// server and one headless Chromium (`tools/playtest/browser.mjs`), imports
// `ui/pixelText.ts` into a page with the game's faces loaded, and asks
// `cutGlyphOnThisHost` for every size, pass and character - the same code that
// cut them at run time before. `--check` writes nothing and fails if the file
// is not what this browser cuts.
//
// Run it after a change to how a glyph is cut (`inkMask`, the threshold, the
// nudges), judged glyph by glyph with `tools/playtest/glyphSheet.mjs` first, or
// after a scene sets text at a size `BAKED_SIZES` lacks. The file is generated:
// never edit or hand-merge it; run this again.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { launchBrowser } from '../playtest/browser.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = fileURLToPath(new URL('../../src/game/ui/generated/orangeKidGlyphs.json', import.meta.url));
const check = process.argv.includes('--check');

/**
 * Every character the game may draw on a canvas: printable ASCII, the letters
 * a player's map may use (`world/mapText.ts`), and the signs and arrows the
 * game's own lines use - of which only those Orange Kid (and the Pokedollar
 * face joined to it) draws are shipped. A character missing is cut at run time.
 */
const EXTRA_SIGNS = '×₽▼▶▲◀▸→←↑↓−♂♀✓';
/** Which characters come from the face drawn here, as the stylesheet says it. */
const SIGNS_RANGE = /orange-kid-signs[^}]*unicode-range: ([^;]+);/.exec(readFileSync(`${root}src/style.css`, 'utf8'))[1];

const server = await createServer({ root, logLevel: 'error', server: { port: 0, strictPort: false, hmr: false } });
await server.listen();
const url = server.resolvedUrls.local[0];
let file;
try {
  const browser = await launchBrowser();
  try {
    // Any page of the dev server's origin will do; this one is plain text and loads no game.
    const page = await browser.openPage(`${url}src/game/ui/screenType.ts`);
    file = await page.evaluate(`(async () => {
      // The faces as style.css declares them: Orange Kid, and the signs and figures drawn here joined to it.
      for (const [source, range] of [['/assets/battle/orange-kid.woff2', undefined], ['/assets/battle/orange-kid-signs.otf', ${JSON.stringify(SIGNS_RANGE)}]]) {
        const face = new FontFace('Orange Kid', 'url(' + source + ')', range ? { unicodeRange: range } : {});
        document.fonts.add(await face.load());
      }
      await document.fonts.ready;
      const { cutGlyphOnThisHost } = await import('/src/game/ui/pixelText.ts');
      const baked = await import('/src/game/ui/bakedGlyphs.ts');
      const { GAME_FONT } = await import('/src/game/ui/gameFont.ts');
      const { MAP_TEXT_EXTRA } = await import('/src/game/world/mapText.ts');
      const chars = [];
      for (let code = 32; code < 127; code += 1) chars.push(String.fromCharCode(code));
      for (const char of [...MAP_TEXT_EXTRA, ...${JSON.stringify(EXTRA_SIGNS)}]) if (!chars.includes(char)) chars.push(char);
      // Only what the game's own faces draw is shipped. A character they lack
      // comes from whatever font the system falls back to, which is not ours to
      // ship and differs on every machine anyway; it is left to be cut at run
      // time, as everything was before. A character the faces have is drawn the
      // same whichever fallback is named after them, and one they lack is not.
      const look = (char, fallback) => {
        const canvas = document.createElement('canvas');
        canvas.width = 80;
        canvas.height = 80;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.font = '48px "Orange Kid", ' + fallback;
        context.fillText(char, 10, 60);
        return context.getImageData(0, 0, 80, 80).data.join();
      };
      const ours = chars.filter((char) => char === ' ' || look(char, 'serif') === look(char, 'monospace'));
      chars.length = 0;
      chars.push(...ours);
      const glyphs = {};
      for (const size of baked.BAKED_SIZES) {
        const font = size + 'px ' + GAME_FONT;
        const passes = [['fill', 0]];
        for (const width of baked.BAKED_STROKES[size] ?? []) passes.push(['stroke', width]);
        for (const [pass, width] of passes) {
          const set = {};
          for (const char of chars) set[char] = baked.toRecord(cutGlyphOnThisHost(font, char, pass, width));
          glyphs[baked.bakedKey(size, pass, width)] = set;
        }
      }
      return { font: GAME_FONT, glyphs };
    })()`);
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}

// One glyph a line, so a change to the cut reads as a diff of the glyphs it moved.
const lines = ['{', `  "font": ${JSON.stringify(file.font)},`, '  "glyphs": {'];
const sets = Object.entries(file.glyphs);
sets.forEach(([key, set], setIndex) => {
  lines.push(`    ${JSON.stringify(key)}: {`);
  const entries = Object.entries(set);
  entries.forEach(([char, record], index) => {
    lines.push(`      ${JSON.stringify(char)}: ${JSON.stringify(record)}${index < entries.length - 1 ? ',' : ''}`);
  });
  lines.push(`    }${setIndex < sets.length - 1 ? ',' : ''}`);
});
lines.push('  }', '}', '');
const text = lines.join('\n');

if (check) {
  if (readFileSync(out, 'utf8') !== text) {
    console.error(`${out} is not what this browser cuts: run node tools/pixelText/bakeGlyphs.mjs`);
    process.exit(1);
  }
  console.log('the shipped glyphs are what this browser cuts');
} else {
  writeFileSync(out, text);
  const missing = [...EXTRA_SIGNS].filter((char) => !(char in sets[0][1]));
  console.log(`wrote ${sets.length} sets of ${Object.keys(sets[0][1]).length} glyphs to ${out} (${text.length} bytes)`);
  console.log(`left to the system's own fonts: ${missing.join(' ') || 'nothing'}`);
}
