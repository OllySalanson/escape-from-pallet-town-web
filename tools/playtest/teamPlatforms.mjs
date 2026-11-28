// Photographs YOUR TEAM (`ui/teamView.ts`) with one to six Pokémon going, in
// several windows, and asks the stage of each one what a player would see:
//
//   - every one going stands on its own platform, centred on it, with its
//     plate (name, level, health) under it, and the plate shown;
//   - no two platforms, pictures or plates overlap;
//   - the card for the one under the cursor covers none of them;
//   - all of it is inside the stage.
//
//   node tools/playtest/teamPlatforms.mjs <test-mode build url> <out dir> [--port=N] [--windows=1213x869,800x600] [--counts=1,4]
//
// It prints every fault it finds and exits non-zero if there were any, after
// photographing every window and count (`<out>/<W>x<H>-<n>.png`). It steps a
// paused loop, so it wants a test-mode build (`?testmode=pixels` for pictures
// worth judging; `tools/playtest/README.md`, "Memory").
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/?testmode=pixels', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const WINDOWS = (option('windows') ?? '800x600,1024x768,1213x869,1280x800,1440x900,1920x1080')
  .split(',')
  .map((size) => size.split('x').map(Number))
  .map(([width, height]) => ({ width, height }));
const COUNTS = (option('counts') ?? '1,2,3,4,5,6').split(',').map(Number);
const FRAME_MS = 1000 / 60;
mkdirSync(out, { recursive: true });

// Six with long and short names, the partner (its rosette widens the lead's plate) first.
const SPECIES = ['squirtle', 'pikachu', 'drowzee', 'doduo', 'charmander', 'nidoran-m'];

const browser = option('port') ? attachBrowser(Number(option('port')), { window: WINDOWS[0] }) : await launchBrowser({ window: WINDOWS[0] });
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
    await page.screenshot(`${out}/stuck.png`);
    throw new Error(`teamPlatforms: never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await step(2);
  };
  const BASE = `${GAME}.scene.getScene('base')`;
  const baseReady = `${sceneIs('base')} && ${BASE}.ready`;
  const PANEL = '#screens .team-menu';
  const teamUp = `${sceneIs('team')} && Boolean(document.querySelector('${PANEL} [data-member]'))`;

  await press('Space');
  await until(sceneIs('base'), 'the starter table');
  await until(`${BASE}?.takeStarterForDriver?.("squirtle") === true`);
  await wait(300);
  await until(baseReady, 'the harbour');

  // What the stage shows, in CSS pixels: each stand's platform, picture and
  // plate, the card, and the stage itself.
  const MEASURE = `JSON.stringify((() => {
    const panel = document.querySelector('${PANEL}');
    const box = (node) => { if (!node) return null; const r = node.getBoundingClientRect(); const s = getComputedStyle(node); return r.width > 0 && s.display !== 'none' && s.visibility !== 'hidden' ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
    const line = panel.querySelector('.team-line');
    const stage = panel.querySelector('.team-stage');
    const field = getComputedStyle(stage).display === 'contents' ? line : stage;
    const card = [...panel.querySelectorAll('.team-card')].find((c) => !c.hidden);
    return {
      field: box(field),
      card: box(card),
      unit: Number.parseFloat(getComputedStyle(panel.querySelector('.pixel-ui') ?? panel).getPropertyValue('--u')) || 0,
      stands: [...panel.querySelectorAll('.team-stand')].map((stand) => ({
        name: stand.querySelector('.team-plate-name')?.textContent ?? '?',
        platform: box(stand.querySelector('.team-mound, .team-platform')),
        picture: box(stand.querySelector('.px-portrait img')),
        plate: box(stand.querySelector('.team-plate')),
      })),
    };
  })())`;

  const overlaps = (a, b) => a && b && a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
  const inside = (a, b) => a.l >= b.l - 0.5 && a.r <= b.r + 0.5 && a.t >= b.t - 0.5 && a.b <= b.b + 0.5;
  const middle = (a) => (a.l + a.r) / 2;

  for (const window of WINDOWS) {
    await page.send('Emulation.setDeviceMetricsOverride', { ...window, deviceScaleFactor: 1, mobile: false });
    for (const count of COUNTS) {
      const label = `${window.width}x${window.height} with ${count}`;
      await page.evaluate(`(() => {
        const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
        const partner = save.stash.pokemon[0];
        const extra = ${JSON.stringify(SPECIES.slice(1))}.map((speciesId, i) => ({ id: 'seeded-' + i, pokemon: { ...partner.pokemon, speciesId, nickname: null, moves: ['Tackle', 'Growl'], level: 9 + i, xp: 0, currentHp: 999 } }));
        save.stash.pokemon = [partner, ...extra];
        save.stash.boxes = [{ name: 'Box 1', pokemonIds: [partner.id, ...extra.map((p) => p.id)] }];
        save.raidProgress.lastBench = [partner.id, ...extra.map((p) => p.id)].slice(0, ${count});
        localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
      })()`);
      await page.evaluate(`void ${BASE}.scene.start('base', {})`);
      await until(baseReady, 'the harbour again');
      await press('Escape');
      await wait(300);
      await page.evaluate(`${BASE}.openTeam()`);
      await until(teamUp, 'YOUR TEAM');
      // The cursor on the last one going, so its card is the one up and its plate is lit.
      await page.evaluate(`[...document.querySelectorAll('${PANEL} .team-stand')].at(-1)?.focus()`);
      await wait(400);
      await page.screenshot(`${out}/${window.width}x${window.height}-${count}.png`);
      const seen = JSON.parse(await page.evaluate(MEASURE));
      const fault = (why) => faults.push(`${label}: ${why}`);
      if (seen.stands.length !== count) fault(`${seen.stands.length} stand on the stage`);
      seen.stands.forEach((stand, index) => {
        const { name, platform, picture, plate } = stand;
        if (!platform) fault(`${name} has no platform`);
        if (!picture) fault(`${name} has no picture`);
        if (!plate) fault(`${name} has no plate`);
        if (!platform || !picture || !plate) return;
        if (Math.abs(middle(picture) - middle(platform)) > seen.unit + 0.5) fault(`${name} stands ${Math.round(middle(picture) - middle(platform))}px off its platform's middle`);
        if (Math.abs(middle(plate) - middle(platform)) > seen.unit + 0.5) fault(`${name}'s plate is ${Math.round(middle(plate) - middle(platform))}px off its platform's middle`);
        if (plate.t < (platform.t + platform.b) / 2) fault(`${name}'s plate is not under its platform`);
        for (const [what, part] of [['platform', platform], ['picture', picture], ['plate', plate]]) {
          if (!inside(part, seen.field)) fault(`${name}'s ${what} goes out of the stage`);
          if (overlaps(part, seen.card)) fault(`the card covers ${name}'s ${what}`);
        }
        seen.stands.slice(index + 1).forEach((other) => {
          for (const what of ['platform', 'picture', 'plate']) {
            if (overlaps(stand[what], other[what])) fault(`${name}'s ${what} overlaps ${other.name}'s`);
          }
        });
      });
      if (count === COUNTS[0]) console.log(`${label}: unit ${seen.unit}px, stage ${Math.round((seen.field.r - seen.field.l) / seen.unit)}x${Math.round((seen.field.b - seen.field.t) / seen.unit)} game pixels`);
      // Pointing at one lights its plate and draws no frame round its cell (bug B4).
      const [x, y] = JSON.parse(await page.evaluate(`JSON.stringify((() => { const r = document.querySelector('${PANEL} .team-stand .px-portrait').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })())`));
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await step(2);
      const framed = await page.evaluate(`[...document.querySelectorAll('${PANEL} .team-stand:hover')].map((stand) => getComputedStyle(stand).boxShadow).filter((shadow) => shadow !== 'none').length`);
      if (framed) fault('a frame is drawn round the cell under the pointer');
      console.log(`${label}: ${faults.filter((each) => each.startsWith(`${label}:`)).length ? 'FAULTS' : 'whole'}`);
      await press('Escape');
      await wait(300);
    }
  }
} finally {
  await browser.close();
}
for (const each of faults) console.log(`  ${each}`);
console.log(faults.length ? `teamPlatforms: ${faults.length} faults` : 'teamPlatforms: every window and count is whole');
process.exitCode = faults.length ? 1 : 0;
