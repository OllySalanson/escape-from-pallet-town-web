// Photographs the team on the controls bar at base just home from a raid that
// left two of a team of three fainted (`base/arenaKit.ts`, `teamOnTheBar`): the
// captain came home with the Soul Badge on 1 Dec 2026 and the bar showed one of
// his team until Nurse Joy healed the rest.
//
//   npx vite-node tools/playtest/barFainted.mts -- <test-mode build url> <out dir> [--devices=desktop,narrow,portrait]
//
// It takes the partner on the title's table, then writes the save as a raid
// would have left it - PIDGEY and PIKACHU added, the team of three recorded at
// the door, the partner and PIDGEY fainted - through the game's own
// `SaveManager`, and reloads into the harbour yard on each device. It prints
// what each icon on the bar is and photographs the bar and the window.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep, writeScreenshot } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';
import { PIKACHU, PIDGEY, Pokemon } from '../../src/game/pokemon';
import { SAVE_KEY, SaveManager, type StorageLike } from '../../src/game/save/SaveManager';

const args = process.argv.slice(2).filter((arg) => arg !== '--');
const option = (name: string): string | undefined => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) {
  throw new Error('usage: barFainted.mts <test-mode build url> <out dir> [--devices=desktop,portrait]');
}
const devices = (option('devices') ?? 'desktop,narrow,portrait').split(',');
/** The phone's width in a window with no touch, where the bar stands under the game; a touch phone has the touch pad instead. */
const WINDOWS = { ...DEVICES, narrow: { width: 412, height: 915, deviceScaleFactor: 1, mobile: false, touch: false } };
mkdirSync(out, { recursive: true });
const BASE = `${GAME}.scene.getScene('base')`;

/** The save as a raid that fainted two of three would have left it. */
function homeWithTwoFainted(saved: string): string {
  const values = new Map<string, string>([[SAVE_KEY, saved]]);
  const storage: StorageLike = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  };
  const saves = new SaveManager(storage);
  const game = saves.load();
  if (!game) throw new Error('barFainted: the new save did not load');
  game.stash.addPokemon(new Pokemon(PIDGEY, 14), 'pidgey-1');
  game.stash.addPokemon(new Pokemon(PIKACHU, 15), 'pikachu-1');
  saves.save(game);
  const ids = game.stash.listPokemon().map((stored) => stored.id);
  saves.recordBench(ids);
  const home = saves.load()!;
  for (const id of [ids[0], 'pidgey-1']) {
    home.stash.listPokemon().find((stored) => stored.id === id)!.pokemon.currentHp = 0;
  }
  saves.save(home);
  return values.get(SAVE_KEY)!;
}

const browser = await launchBrowser({ window: { width: 1280, height: 800 } });
try {
  const page = await browser.openPage('about:blank');
  const until = async (expression: string, what = expression): Promise<void> => {
    for (let tries = 0; tries < 600; tries += 1) {
      if (await page.evaluate(expression)) return;
      await sleep(100);
    }
    throw new Error(`barFainted: never saw ${what}`);
  };
  const press = async (code: string): Promise<void> => {
    await page.keyDown(code);
    await sleep(60);
    await page.keyUp(code);
  };
  await page.send('Page.navigate', { url });
  await until(sceneIs('title'), 'the title');
  await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  await page.send('Page.navigate', { url });
  await until(sceneIs('title'), 'the title');
  await press('Space');
  await until(`${sceneIs('base')} && ${BASE}?.takeStarterForDriver?.("squirtle") === true`, 'the starter table');
  await until(`${sceneIs('base')} && ${BASE}.ready`, 'the harbour');
  await sleep(1000);
  const saved = (await page.evaluate(`localStorage.getItem(${JSON.stringify(SAVE_KEY)})`)) as string;
  const home = homeWithTwoFainted(saved);

  for (const name of devices) {
    const device = WINDOWS[name as keyof typeof WINDOWS];
    // A desktop has no touch to emulate, and Chromium refuses none.
    if (device.touch) {
      await emulateDevice(page, device);
    } else {
      await page.send('Emulation.setDeviceMetricsOverride', { width: device.width, height: device.height, deviceScaleFactor: 1, mobile: false });
    }
    await page.send('Page.navigate', { url });
    await until(sceneIs('title'), 'the title');
    await page.evaluate(`localStorage.setItem(${JSON.stringify(SAVE_KEY)}, ${JSON.stringify(home)})`);
    await page.send('Page.navigate', { url });
    await until(sceneIs('title'), 'the title');
    await press('Space');
    await until(`${sceneIs('base')} && ${BASE}.ready`, 'the harbour');
    // The bar asks the scenes every 200ms of real time.
    await sleep(2500);
    const seen = await page.evaluate(`(() => {
      const bar = document.querySelector('.controls-bar');
      if (!bar || bar.hidden || !bar.getClientRects().length) return { bar: 'not shown' };
      const box = bar.getBoundingClientRect();
      return {
        bar: [Math.round(box.left), Math.round(box.top), Math.round(box.width), Math.round(box.height)],
        team: [...bar.querySelectorAll('.cb-mon')].map((mon) => ({
          name: mon.title,
          tone: mon.className.replace('cb-mon ', ''),
          pace: mon.querySelector('.px-mon-icon')?.className.replace('px-mon-icon ', ''),
          health: mon.querySelector('.cb-hp i')?.style.width,
        })),
      };
    })()`);
    console.log(`${name}: ${JSON.stringify(seen)}`);
    const shot = (await page.send('Page.captureScreenshot', { format: 'png' })) as { data: string };
    writeScreenshot(join(out, `${name}.png`), shot.data);
  }
} finally {
  await browser.close();
}
