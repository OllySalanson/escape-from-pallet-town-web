// Plays a filmed game's sound again (`firstRaid.mjs --film`), through the game's own
// player in a browser, faster than it can be listened to: the same play heard with
// one set of tunes, with the other, and with none.
//
//   node tools/music/soundtrack.mjs <soundtrack.json> <out dir> [--styles=A,B,off] [--gain=<times>]
//
// Writes <style>.wav for each, all of them made louder by the same amount (as far as the
// loudest of them will go, unless --gain says), and timeline.json: which tune was on when.
import { mkdirSync, openSync, closeSync, readFileSync, writeFileSync, writeSync } from 'node:fs';
import { createServer } from 'vite';
import { launchBrowser } from '../playtest/browser.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [from, out] = args.filter((arg) => !arg.startsWith('--'));
if (!from || !out) {
  console.error('usage: soundtrack.mjs <soundtrack.json> <out dir> [--styles=A,B,off] [--gain=<times>]');
  process.exit(2);
}
mkdirSync(out, { recursive: true });
const played = readFileSync(from, 'utf8');
const LOUDEST = 0.8;
const PIECE = 44100 * 10;

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const { port } = server.httpServer.address();
const browser = await launchBrowser({ window: { width: 400, height: 300 } });
try {
  // Each on a page of its own, side by side: a play is about as long to work out as a third of it is to hear.
  const pages = await Promise.all((option('styles') ?? 'A,B').split(',').map(async (style) => {
    const page = await browser.openPage(`http://127.0.0.1:${port}/tools/music/soundtrack.html`);
    await page.waitFor(`typeof window.soundtrack === 'object'`, { what: 'the player', timeoutMs: 60_000 });
    // A page is not heard until it has been pressed.
    await page.tap('Space');
    const began = Date.now();
    const heard = await page.evaluate(`window.soundtrack.render(${played}, ${JSON.stringify(style)})`);
    console.log(`${style}: ${(heard.frames / heard.rate).toFixed(1)}s worked out in ${((Date.now() - began) / 1000).toFixed(1)}s, loudest ${(20 * Math.log10(heard.peak)).toFixed(1)}dB`);
    return { style, page, heard };
  }));
  const gain = Number(option('gain') ?? LOUDEST / Math.max(...pages.map(({ heard }) => heard.peak)));
  for (const { style, page, heard } of pages) {
    const file = openSync(`${out}/${style}.wav`, 'w');
    const bytes = heard.frames * 4;
    const head = Buffer.alloc(44);
    head.write('RIFF', 0);
    head.writeUInt32LE(36 + bytes, 4);
    head.write('WAVEfmt ', 8);
    head.writeUInt32LE(16, 16);
    head.writeUInt16LE(1, 20);
    head.writeUInt16LE(2, 22);
    head.writeUInt32LE(heard.rate, 24);
    head.writeUInt32LE(heard.rate * 4, 28);
    head.writeUInt16LE(4, 32);
    head.writeUInt16LE(16, 34);
    head.write('data', 36);
    head.writeUInt32LE(bytes, 40);
    writeSync(file, head);
    for (let frame = 0; frame < heard.frames; frame += PIECE) {
      writeSync(file, Buffer.from(await page.evaluate(`window.soundtrack.piece(${frame}, ${PIECE}, ${gain})`), 'base64'));
    }
    closeSync(file);
  }
  writeFileSync(`${out}/timeline.json`, `${JSON.stringify({ gain, timelines: Object.fromEntries(pages.map(({ style, heard }) => [style, heard.timeline])) }, null, 2)}\n`);
} finally {
  await browser.close();
  await server.close();
}
