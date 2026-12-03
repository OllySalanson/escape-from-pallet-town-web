// Opens a fight with a hunter and photographs each of its opening lines, as a
// player reads them one press at a time.
//
//   node tools/playtest/hunterIntroShots.mjs <dev server url> <out dir> [--rival=blue] [--device=desktop|portrait] [--port=N] [--lines=3]
//
// A hunter stands on the field while they challenge, and slides off as they
// send their first Pokemon out (`BattleScene.standTrainerOnField`,
// `docs/screens/hunter-battle-art/`). The fight is built out of the game's own
// modules (`import('/src/...')`), the hunter's team as `createHunterTrainer`
// deals it at the start of a raid, so it needs the dev server; `--port` drives a
// browser something else started (this machine's watched one) instead of
// launching one. Each line is read on by a press - a tap on the screen on a
// phone, Enter on a desktop - and photographed once its slide has settled.
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const flag = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const [url = 'http://localhost:5173/', out = 'hunter-intro'] = args.filter((arg) => !arg.startsWith('--'));
const rival = flag('rival', 'blue');
const device = DEVICES[flag('device', 'desktop')];
const port = flag('port');
const lines = Number(flag('lines', 3));
const GAME = 'window.__escapeFromPalletTownGame__';
const window = { width: device.width, height: device.height };

mkdirSync(out, { recursive: true });
const browser = port ? attachBrowser(Number(port), { window }) : await launchBrowser({ window });
try {
  const page = await browser.openPage(`${url}?testmode=pixels`);
  await emulateDevice(page, device);
  await page.evaluate('location.reload()');
  await page.waitFor(`${GAME}?.scene?.isActive('title')`, { timeoutMs: 120_000 });
  await page.evaluate(`(async () => {
    const { Pokemon, PokemonParty } = await import('/src/game/pokemon/index.ts');
    const { getSpeciesById } = await import('/src/game/pokemon/species.ts');
    const { createHunterTrainer, DEFAULT_HUNTER_TUNING } = await import('/src/game/world/hunter.ts');
    const lead = new Pokemon(getSpeciesById('charmander'), 6);
    const trainer = createHunterTrainer(0, false, { ...DEFAULT_HUNTER_TUNING, rivalId: ${JSON.stringify(rival)} }, [{ level: 6, isFainted: false }]);
    ${GAME}.scene.getScene('title').scene.start('battle', { party: new PokemonParty([lead]), trainer, hunterBattle: true, returnScene: 'title' });
  })()`);
  await page.waitFor(`${GAME}.scene.isActive('battle')`, { timeoutMs: 60_000 });
  const canvas = await page.evaluate(`(() => { const box = document.querySelector('canvas').getBoundingClientRect(); return [box.left + box.width / 2, box.top + box.height / 2]; })()`);
  for (let line = 1; line <= lines; line += 1) {
    // Long enough for the line to type out and any slide on it to land.
    await sleep(2500);
    const said = await page.evaluate(`${GAME}.scene.getScene('battle').dialog?.typewriter?.currentMessage ?? ''`);
    await page.screenshot(join(out, `${rival}-line${line}.png`));
    console.log(`line ${line}: ${said}`);
    if (device.touch) {
      await touchTap(page, canvas[0], canvas[1]);
    } else {
      await page.tap('Enter');
    }
  }
} finally {
  await browser.close();
}
