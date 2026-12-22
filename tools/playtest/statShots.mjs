// Photographs a species' stats where a player reads them: up close on TEAM (P
// anywhere in the harbour, then E on it).
//
//   node tools/playtest/statShots.mjs <url> <out dir> [--level=50] [--window=1920x1080] [pikachu dugtrio ...]
//
// A base stat moves the real stat by about one point per ten base points per
// ten levels, so a correction is invisible on a level-5 Pokemon; `--level`
// seeds them high enough to see it. Used for the base-stat audit
// (`docs/pokemon/stat-audit.md`): run it against a build either side of a
// stat change and the two pictures are the before and after. The window
// defaults to 1920x1080 because the pane stands its stats beside the vitals
// only once the screen is `wide` (`roomFor` in `columnLayout.ts`); at the
// 1200x768 pixel window they are a scroll below the pane's fold.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { SAVE_KEY, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/', out = 'shots', ...rest] = args.filter((arg) => !arg.startsWith('--'));
const level = Number(args.find((arg) => arg.startsWith('--level='))?.slice(8) ?? 50);
const [width, height] = (args.find((arg) => arg.startsWith('--window='))?.slice(9) ?? '1920x1080').split('x').map(Number);
const species = rest.length > 0 ? rest : ['pikachu', 'dugtrio', 'butterfree', 'jigglypuff'];
mkdirSync(out, { recursive: true });

const browser = await launchBrowser({ window: { width, height } });
try {
  const page = await browser.openPage(`${url}?testmode=pixels`);
  const press = async (code) => { await page.tap(code); await sleep(200); };
  await page.waitFor(sceneIs('title'));
  await press('Space');
  await page.waitFor(sceneIs('base'));
  await page.waitFor(
    `window.__escapeFromPalletTownGame__.scene.getScene('base')?.takeStarterForDriver?.("bulbasaur") === true`,
  );
  await page.waitFor(sceneIs('base'));
  await page.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`);
  // The seeded Pokemon go first, so the cursor reaches each with one Down.
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    const seed = save.stash.pokemon[0];
    const extra = ${JSON.stringify(species)}.map((speciesId, i) => ({ id: 'stat-' + i, pokemon: { ...seed.pokemon, speciesId, moves: ['Tackle'], level: ${level}, xp: ${level ** 3}, currentHp: 999 } }));
    save.stash.pokemon = [...extra, seed];
    // Heard already, so Nurse Joy's first words do not stand over the stats.
    save.raidProgress.firstWordsHeard = ['lab', 'loadout', 'check', 'center'];
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
  await page.waitFor(sceneIs('title'));
  await press('Space');
  await page.waitFor(sceneIs('base'));
  await page.waitFor(`(() => { const base = window.__escapeFromPalletTownGame__.scene.getScene('base'); return base.ready && !base.leaving; })()`);
  // The harbour's first words may still be up: BACK takes a box down, and P is asked again.
  for (let guard = 0; guard < 20 && !(await page.evaluate(sceneIs('team'))); guard += 1) {
    await press('Escape');
    await press('KeyP');
  }
  await page.waitFor(`${sceneIs('team')} && Boolean(document.querySelector('.team-one'))`);
  await sleep(600);
  for (const [index, id] of species.entries()) {
    await page.evaluate(`document.querySelector('[data-mon="stat-${index}"]')?.focus()`);
    await press('KeyE');
    await sleep(300);
    await page.screenshot(`${out}/${id}.png`);
    await press('KeyE');
    console.log(`${id}: ${out}/${id}.png`);
  }
} finally {
  await browser.close();
}
