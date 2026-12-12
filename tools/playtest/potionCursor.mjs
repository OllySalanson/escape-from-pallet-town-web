// USE POTION ON keeps the cursor on the Pokémon cards (the usability
// test of 12 Dec 2026: Down left the cards for the pack's squares, and ENTER
// there picked up a Great Ball, so a hurt PIDGEY was never healed).
//
// Opens the pack with a hurt Pokémon, chooses the Potion, then checks: the
// cursor starts on a card, every arrow keeps it on the cards, and Leo's own
// path - Down, then ENTER - heals the hurt one. A screenshot at each step.
// On a phone (`--device=portrait`) the same is played on the touch pad: the
// Potion tapped twice (a look, then a use), the pad's cross and its OK.
//
//   node tools/playtest/potionCursor.mjs <test-mode url> <out dir> [--window=WxH] [--device=portrait]
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, centreOf, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [width, height] = (option('window') ?? '1280x720').split('x').map(Number);
mkdirSync(out, { recursive: true });

const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const SLOW_MS = 60_000;
const deviceName = option('device');
const device = deviceName ? DEVICES[deviceName] : undefined;
const browser = await launchBrowser({ window: device ? { width: device.width, height: device.height } : { width, height } });
const page = await browser.openPage(device ? 'about:blank' : url.href);
if (device) {
  await emulateDevice(page, device);
  await page.send('Page.navigate', { url: url.href });
}
const world = `${GAME}.scene.getScene('world')`;
const PANEL = '#screens .bag-menu';

const press = async (code, settle = 300) => {
  await page.tap(code, 60);
  await sleep(settle);
};
const until = (expression, what) => page.waitFor(expression, { what, timeoutMs: SLOW_MS });
const click = async (text) => {
  await until(
    `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
    `button ${text}`,
  );
  await sleep(350);
};
const shot = (name) => page.screenshot(`${out}/${deviceName ?? `${width}x${height}`}-${name}.png`);
const touch = async (selector, settle = 400) => {
  const at = await centreOf(page, selector);
  if (!at) throw new Error(`potionCursor: nothing to touch at ${selector}`);
  await touchTap(page, at[0], at[1]);
  await sleep(settle);
};
/** A key on the keyboard, or on a phone the touch pad's own: an edge of its cross, or OK. */
const key = async (code, settle = 300) => {
  if (!device) return press(code, settle);
  if (code === 'Enter') return touch('.touch-pad [data-key="Space"]', settle);
  const box = await page.evaluate(`(() => { const b = document.querySelector('.touch-pad .tp-dpad').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; })()`);
  const [x, y, w, h] = box;
  const edge = { ArrowUp: [0.5, 0.15], ArrowDown: [0.5, 0.85], ArrowLeft: [0.15, 0.5], ArrowRight: [0.85, 0.5] }[code];
  await touchTap(page, x + w * edge[0], y + h * edge[1]);
  await sleep(settle);
};
const here = () =>
  page.evaluate(
    `(() => { const a = document.activeElement; if (!a) return ''; if (a.dataset.target) return 'card-' + a.dataset.target; if (a.closest('[data-grid]')) return 'grid:' + (a.dataset.item ?? a.dataset.gridPiece ?? '?'); return a.dataset.item ?? a.tagName; })()`,
  );
const faults = [];

try {
  await page.waitFor(sceneIs('title'), { timeoutMs: SLOW_MS });
  await page.evaluate(`localStorage.removeItem('${SAVE_KEY}')`);
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: SLOW_MS });
  const kinds = ['potion:2', 'poke-ball:3', 'great-ball:1'];
  await deploy(page, url.href, {
    press: (code) => press(code, 220),
    click,
    until,
    wait: sleep,
    starter: 'Charmander',
    level: '5',
    team: ['pidgey:2'],
    stash: kinds,
    pack: kinds,
  });
  await until(sceneIs('world'), 'the raid');
  await sleep(1500);
  for (let box = 0; box < 10 && (await page.evaluate(`${world}.dialogBox.visible`)); box += 1) {
    await press('Space', 500);
  }
  await page.evaluate(`(() => { ${world}.party.pokemon[1].currentHp = 7; })()`);
  await press('KeyB', 900);
  await until(`Boolean(document.querySelector('${PANEL}'))`, 'the pack');
  if (device) {
    // A tap on the thing under the cursor uses it; anywhere else it is a look first.
    await touch(`${PANEL} .raid-pockets [data-item="potion"]`, 600);
    if (!(await page.evaluate(`Boolean(document.querySelector('${PANEL} [data-target]'))`))) {
      await touch(`${PANEL} .raid-pockets [data-item="potion"]`, 600);
    }
  } else {
    await page.evaluate(`document.querySelector('${PANEL} .raid-pockets [data-item="potion"]').focus()`);
    await sleep(200);
    await press('Enter', 600);
  }
  await until(`Boolean(document.querySelector('${PANEL} [data-target]'))`, 'who the Potion is for');
  await sleep(300);
  const start = await here();
  console.log(`cursor after ENTER on the Potion: ${start}`);
  if (!start.startsWith('card-')) faults.push(`the cursor started on ${start}, not a card`);
  await shot('01-use-potion-on');
  for (const arrow of ['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
    await key(arrow, 200);
    const at = await here();
    console.log(`${arrow}: ${at}`);
    if (!at.startsWith('card-')) faults.push(`${arrow} took the cursor to ${at}`);
  }
  await shot('02-after-arrows');
  // Leo's own path: on the hurt one, Down, then ENTER.
  await key('ArrowRight', 200);
  await key('ArrowDown', 200);
  console.log(`down from the hurt one: ${await here()}`);
  await shot('03-down-then-enter');
  await key('Enter', 700);
  const hp = await page.evaluate(`${world}.party.pokemon[1].currentHp`);
  console.log(`PIDGEY HP after ENTER: ${hp}`);
  if (hp <= 7) faults.push('ENTER on PIDGEY did not heal it');
  await shot('04-healed');
  console.log(faults.length ? `potionCursor: FAULTS\n- ${faults.join('\n- ')}` : 'potionCursor: every check passed');
} finally {
  await browser.close();
}
