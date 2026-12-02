// Fails if THE CHEST's Pokémon card is cut at any window size, played on keys
// or by touch (`docs/screens/chest-card-wide-touch/`). A new game is given five
// more Pokémon, the four-move PIKACHU among them, and THE CHEST's POKéMON tab
// is opened; then one browser is resized through every size, and at each the
// game is played once on the keyboard and once by a finger on the glass -
// touch play hands the window's sides to the pad, so the screen's box shrinks
// with no window resize at all (the chest card hunt, 2 Dec 2026). At each it
// photographs the screen and asks the card on show whether anything in it
// stands past its edge, and whether the pad's SOUND, SETTINGS and FEEDBACK
// icons fit their squares.
//
//   node tools/playtest/chestCardFit.mjs <test-mode build url> <out dir> [--port=CDP port]
//     [--sizes=1280x800,1920x1080,...] [--modes=keys,touch] [--right=N]
//
// `--right=1` moves the cursor onto PIKACHU first, whose four moves take the
// most rows. It steps a paused loop, so it wants a test-mode build
// (`?testmode=pixels`; `tools/playtest/README.md`, "Memory").
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/?testmode=pixels', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const SIZES = (option('sizes') ?? '1280x800,1366x768,1600x900,1920x1080,2560x1080,2560x1440,1024x768,800x600')
  .split(',')
  .map((size) => size.split('x').map(Number));
const MODES = (option('modes') ?? 'keys,touch').split(',');
const RIGHT = Number(option('right') ?? 0);
const FRAME_MS = 1000 / 60;
mkdirSync(out, { recursive: true });

const fail = (why) => {
  throw new Error(`chestCardFit: ${why}`);
};

const [width, height] = SIZES[0];
const port = option('port');
const browser = port ? attachBrowser(Number(port), { window: { width, height } }) : await launchBrowser({ window: { width, height } });
const faults = [];
try {
  const page = await browser.openPage('about:blank');
  const resize = (w, h) => page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await resize(width, height);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000 });
  await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  const step = (count = 1) => page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`);
  const wait = (ms) => step(Math.max(1, Math.round(ms / FRAME_MS)));
  const until = async (expression, what = expression) => {
    for (let tries = 0; tries < 400; tries += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    fail(`never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await step(3);
  };
  const base = `${GAME}.scene.getScene('base')`;
  const baseReady = `${sceneIs('base')} && ${base}.ready`;

  await press('Space');
  await until(sceneIs('base'), 'the starter table');
  await until(`${base}?.takeStarterForDriver?.("charmander") === true`);
  await wait(300);
  await until(baseReady, 'the harbour');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    const partner = save.stash.pokemon[0];
    partner.pokemon.heldItemId = 'leftovers';
    const kinds = [['pikachu', 14], ['machop', 15], ['growlithe', 16], ['psyduck', 13], ['gastly', 13]];
    const stored = kinds.map(([speciesId, level], index) => ({ id: speciesId + '-' + (90 + index), pokemon: { ...partner.pokemon, speciesId, level, currentHp: 999, xp: level * level * level, moves: ['Tackle', 'Growl', 'Quick Attack', 'Thunder Shock'], nickname: null, heldItemId: null, primaryStatus: null } }));
    save.stash.pokemon = [partner, ...stored];
    save.stash.items = { ...(save.stash.items ?? {}), 'oran-berry': 2, 'thunder-stone': 1 };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  // At THE CHEST: SPACE, then P for the POKéMON tab.
  await page.evaluate(`void ${base}.scene.start('base', { room: 'bolthole', at: { x: 12, y: 6 }, facing: 'up' })`);
  await until(baseReady, 'the front room');
  await wait(400);
  await press('Escape');
  await wait(200);
  await press('Space');
  await until(`${sceneIs('things')} && Boolean(document.querySelector('#screens [data-chest-tab="pokemon"]'))`, 'the chest');
  await wait(300);
  await press('KeyP');
  await until(`Boolean(document.querySelector('#screens .chest-card:not([hidden])'))`, "the POKéMON tab's card");
  await wait(400);
  for (let i = 0; i < RIGHT; i += 1) await press('ArrowRight');

  for (const [w, h] of SIZES) {
    for (const mode of MODES) {
      await resize(w, h);
      await wait(300);
      // A finger anywhere starts touch play; a key nothing answers stops it.
      if (mode === 'touch') {
        await touchTap(page, 2, 2, 60);
      } else {
        await press('Delete');
      }
      await wait(500);
      const seen = await page.evaluate(`(() => {
        const card = document.querySelector('#screens .chest-card:not([hidden])');
        const box = card.getBoundingClientRect();
        const past = [...card.querySelectorAll('*')]
          .filter((node) => { const r = node.getBoundingClientRect(); return r.width > 0 && (r.right > box.right + 0.5 || r.bottom > box.bottom + 0.5); })
          .map((node) => node.className || node.tagName);
        const icons = [...document.querySelectorAll('.touch-pad:not([hidden]) .tp-icon')]
          .filter((icon) => { const square = icon.getBoundingClientRect(); const art = icon.querySelector('svg')?.getBoundingClientRect(); return art && (art.width > square.width + 0.5 || art.height > square.height + 0.5); })
          .map((icon) => icon.getAttribute('aria-label') ?? icon.className);
        return {
          who: card.dataset.shownBy,
          touch: document.body.classList.contains('touch-play'),
          room: document.querySelector('#screens .pixel-ui')?.dataset.room ?? null,
          crowded: card.hasAttribute('data-crowded'),
          overflow: card.scrollHeight - card.clientHeight,
          past: past.slice(0, 4),
          icons,
        };
      })()`);
      console.log(`${w}x${h} ${mode}: ${JSON.stringify(seen)}`);
      await page.screenshot(`${out}/${w}x${h}-${mode}.png`);
      if (seen.touch !== (mode === 'touch')) faults.push(`${w}x${h} ${mode}: touch play is ${seen.touch ? 'on' : 'off'}`);
      if (seen.past.length > 0 || seen.overflow > 0) faults.push(`${w}x${h} ${mode}: ${seen.who}'s card is cut (${seen.past.join(', ') || `${seen.overflow}px over`})`);
      if (seen.icons.length > 0) faults.push(`${w}x${h} ${mode}: the pad's icons spill out of their squares (${seen.icons.join(', ')})`);
    }
  }
} finally {
  await browser.close();
}
if (faults.length > 0) {
  fail(`\n  ${faults.join('\n  ')}`);
}
console.log('chestCardFit: the card is whole at every size, on keys and by touch');
