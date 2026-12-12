// Rosa's hunter fight from the 12 Dec 2026 usability test, staged and counted:
// a SQUIRTLE holding LEFTOVERS against LORELEI's SHELLDER, which knows only
// WITHDRAW, so it withdraws every turn. Presses ENTER through six turns and
// says how many presses and lines that took, and photographs the third turn's
// LEFTOVERS line (before) or the heal watched in its place, the gear's picture
// lifting off the plate (after).
//
//   node tools/playtest/hunterFightDrag.mjs <dev server url> <out dir> [--phone] [--plain]
//
// It needs the dev server, because it builds the battle out of the game's own
// modules (`import('/src/...')`) rather than walking to a hunter.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep, writeScreenshot } from './browser.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/', outDir = 'hunter-fight-drag'] = args.filter((arg) => !arg.startsWith('--'));
const phone = args.includes('--phone');
// `--plain` plays it on the plain URL, at the game's own speed, outside test mode.
const query = args.includes('--plain') ? '' : '?testmode=pixels';
const device = phone ? DEVICES.portrait : { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false, touch: false };
const GAME = 'window.__escapeFromPalletTownGame__';
const TURNS = 6;
mkdirSync(outDir, { recursive: true });

const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
try {
  const page = await browser.openPage(null);
  await emulateDevice(page, device);
  await page.send('Page.navigate', { url: `${url}${query}` });
  await page.waitFor(`${GAME}?.scene?.isActive('title')`, { timeoutMs: 90_000 });
  await page.evaluate(`(async () => {
    const { Pokemon, PokemonParty } = await import('/src/game/pokemon/index.ts');
    const { Move } = await import('/src/game/pokemon/Move.ts');
    const { MOVE_CATALOGUE } = await import('/src/game/pokemon/moveCatalogue.ts');
    const { getSpeciesById } = await import('/src/game/pokemon/species.ts');
    const squirtle = new Pokemon(getSpeciesById('squirtle'), 6);
    squirtle.moves.splice(0, squirtle.moves.length, new Move(MOVE_CATALOGUE.tackle));
    squirtle.heldItemId = 'leftovers';
    squirtle.currentHp = Math.floor(squirtle.maxHp / 2);
    const shellder = new Pokemon(getSpeciesById('shellder'), 5);
    shellder.moves.splice(0, shellder.moves.length, new Move(MOVE_CATALOGUE.withdraw));
    const trainer = { id: 'hunter-fight-drag', name: 'LORELEI', design: 'lorelei', party: [shellder], unitCount: 1 };
    ${GAME}.scene.getScene('title').scene.start('battle', { party: new PokemonParty([squirtle]), trainer, returnScene: 'title' });
  })()`);
  await page.waitFor(`${GAME}.scene.isActive('battle')`);
  const read = `(() => {
    const battle = ${GAME}.scene.getScene('battle');
    return {
      turns: (battle.fightTurns ?? []).length,
      text: battle.dialog.shownText,
      presenting: battle.isPresentingCombatEvents,
      // The gear's picture lifting off a plate: the heal, watched.
      lifting: [...battle.plates.values()].some((plate) =>
        plate.container.list.some((child) => child.texture?.key === 'icon-leftovers')),
    };
  })()`;
  const lines = [];
  let presses = 0;
  let shot = false;
  for (let tries = 0; tries < 2000; tries += 1) {
    const now = await page.evaluate(read);
    // A line is caught as it types: one that grows is the same line.
    if (now.text && now.text !== lines.at(-1)) {
      if (lines.length > 0 && now.text.startsWith(lines.at(-1))) {
        lines[lines.length - 1] = now.text;
      } else {
        lines.push(now.text);
      }
    }
    if (now.turns > TURNS && !now.presenting) {
      break;
    }
    // The third turn's heal: a line to read before, a beat to watch after.
    if (!shot && now.turns >= 4 && now.presenting) {
      const watched = now.text === '' && now.lifting;
      if (watched || now.text.includes('LEFTOVERS')) {
        await sleep(watched ? 60 : 400);
        writeScreenshot(join(outDir, `${phone ? 'phone' : 'laptop'}.png`), (await page.send('Page.captureScreenshot', { format: 'png' })).data);
        shot = true;
      }
    }
    if (now.text === '' && now.presenting) {
      await sleep(50);
      continue;
    }
    await page.tap('Enter');
    presses += 1;
    await sleep(160);
  }
  console.log(JSON.stringify({ device: phone ? 'phone' : 'laptop', turns: TURNS, presses, lines: lines.length, shot }, null, 1));
  console.log(lines.join('\n'));
} finally {
  await browser.close();
}
