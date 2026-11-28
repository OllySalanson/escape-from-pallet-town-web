// Checks the controls bar under the game keeps every key's picture and word
// (`ui/controlsBar.ts`, `fit`) at the window sizes a player brings and with one
// to six Pokémon in the team, and photographs each.
//
//   node tools/playtest/barFit.mjs <test-mode build url> <out dir> [--sizes=WxH,...] [--shots]
//
// It takes the partner on the title's table and stands in the harbour yard. The
// team on the bar is the next raid's, and a new save has one, so it hands the
// bar's own question (`BaseScene.barTeam`) a team of N from the partner's
// species row; the bar draws them as it draws any team. It fails a size where
// a key word or picture is hidden, a tile runs past the bar, or the bar runs
// past the window.
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/?testmode=pixels', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const SIZES = (option('sizes') ?? '800x600,1024x768,1290x900,1280x800,1366x768,1920x1080,2560x1440')
  .split(',')
  .map((each) => each.split('x').map(Number));
const SPECIES = ['squirtle', 'pikachu', 'abra', 'pidgey', 'charmander', 'onix'];
const FRAME_MS = 1000 / 60;
mkdirSync(out, { recursive: true });

const browser = await launchBrowser({ window: { width: SIZES[0][0], height: SIZES[0][1] } });
const faults = [];
try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'));
  await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'));
  await page.evaluate(`${GAME}.pauseLoop()`);
  const step = (count = 1) => page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`);
  const wait = (ms) => step(Math.max(1, Math.round(ms / FRAME_MS)));
  const until = async (expression, what = expression) => {
    for (let tries = 0; tries < 400; tries += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`barFit: never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await step(2);
  };
  const BASE = `${GAME}.scene.getScene('base')`;
  await press('Space');
  await until(sceneIs('base'), 'the starter table');
  await until(`${BASE}?.takeStarterForDriver?.("squirtle") === true`);
  await wait(300);
  await until(`${sceneIs('base')} && ${BASE}.ready`, 'the harbour');
  await wait(600);
  await page.evaluate(`(() => { const base = ${BASE}; const own = base.barTeam.bind(base); const species = ${JSON.stringify(SPECIES)};
    window.__barTeamCount__ = 1;
    base.barTeam = () => { const lead = own()[0]; return species.slice(0, window.__barTeamCount__).map((id, i) => i === 0 ? lead : { name: id.toUpperCase(), base: { id }, currentHp: 20 - i * 3, maxHp: 20, isFainted: i === 5 }); };
  })()`);
  for (const [width, height] of SIZES) {
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    for (let count = 1; count <= 6; count += 1) {
      await page.evaluate(`window.__barTeamCount__ = ${count}`);
      // The bar asks every 200ms of real time, and a resize refits it.
      await new Promise((resolve) => setTimeout(resolve, 450));
      await wait(100);
      const seen = await page.evaluate(`(() => {
        const bar = document.querySelector('.controls-bar');
        if (!bar || bar.hidden) return { hidden: true };
        const box = bar.getBoundingClientRect();
        const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
        const tiles = [...bar.querySelectorAll('.cb-keys .cb-tile')];
        const lost = tiles.filter((t) => !shown(t.querySelector('.cb-word')) || (t.querySelector('.item-icon') && !shown(t.querySelector('.item-icon')))).map((t) => t.ariaLabel);
        const past = [...bar.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.bottom > box.bottom + 0.5; }).map((b) => b.ariaLabel);
        return { side: bar.dataset.side, classes: [...bar.classList].filter((c) => c.startsWith('is-')).join(' '), mons: bar.querySelectorAll('.cb-mon').length, lost, past, offWindow: box.bottom > innerHeight + 0.5, width: Math.round(box.width) };
      })()`);
      const line = `${width}x${height} team ${count}: ${JSON.stringify(seen)}`;
      console.log(line);
      if (!seen.hidden && (seen.lost.length || seen.past.length || seen.offWindow || seen.mons !== count)) faults.push(line);
      if (args.includes('--shots')) await page.screenshot(`${out}/bar-${width}x${height}-team${count}.png`);
    }
  }
} finally {
  await browser.close();
}
if (faults.length) {
  console.error(`barFit: ${faults.length} faults\n${faults.join('\n')}`);
  process.exit(1);
}
