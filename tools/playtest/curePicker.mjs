// Photographs who the raid PACK's medicine is for (`scenes/BagScene.ts`): a
// party of three, the lead hurt, the second poisoned and the third fine. Then:
//
//   - ENTER on the Antidote: the poisoned one wears PSN and is the one lit,
//     the other two are dimmed, and the cursor opens on it;
//   - ENTER on the Potion: the hurt one is lit with its HP, the full ones dim.
//
// The captain, 3 Dec 2026, on a phone: "I just clicked on an antidote to use it
// when I was in my pack, but it didn't tell me which Pokemon was poisoned."
// `--device=portrait` is that phone (`phone.mjs`); the default is a 1280x800
// desktop window. `--before` drives a build from before the badge and only
// photographs (`docs/screens/cure-picker/`).
//
//   node tools/playtest/curePicker.mjs <test-mode build url> <out dir> [--device=desktop|portrait] [--before]
import { mkdirSync } from 'node:fs';
import { LOGIC_WINDOW, launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out) {
  throw new Error('usage: curePicker.mjs <test-mode build url> <out dir> [--device=desktop|portrait] [--before]');
}
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const deviceName = option('device') ?? 'desktop';
const device = DEVICES[deviceName];
const before = args.includes('--before');
mkdirSync(out, { recursive: true });

const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const SLOW_MS = 60_000;
const world = `${GAME}.scene.getScene('world')`;
const PANEL = '#screens .bag-menu';
const fail = (why) => {
  throw new Error(`curePicker: ${why}`);
};

const browser = await launchBrowser({ window: LOGIC_WINDOW });
try {
  const page = await browser.openPage('about:blank');
  await emulateDevice(page, device);
  await page.send('Page.navigate', { url: url.href });
  const until = (expression, what) => page.waitFor(expression, { what, timeoutMs: SLOW_MS });
  const press = async (code, settle = 300) => {
    await page.tap(code, 60);
    await sleep(settle);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button ${text}`,
    );
    await sleep(350);
  };
  const shot = (name) => page.screenshot(`${out}/${deviceName}-${name}${before ? '-before' : ''}.png`);

  await until(sceneIs('title'), 'the title');
  await page.evaluate(`localStorage.removeItem('${SAVE_KEY}')`);
  await page.send('Page.navigate', { url: url.href });
  await until(sceneIs('title'), 'the title');
  const kinds = ['potion:2', 'antidote:2'];
  await deploy(page, url.href, {
    press: (code) => press(code, 220),
    click,
    until,
    wait: sleep,
    starter: 'Charmander',
    level: '14',
    team: ['pikachu:15', 'geodude:13'],
    stash: kinds,
    pack: kinds,
  });
  await until(sceneIs('world'), 'the raid');
  await sleep(1500);
  for (let box = 0; box < 10 && (await page.evaluate(`${world}.dialogBox.visible`)); box += 1) {
    await press('Space', 500);
  }
  await page.evaluate(`(() => {
    const team = ${world}.party.pokemon;
    team[0].currentHp = Math.max(1, Math.floor(team[0].maxHp / 3));
    team[1].primaryStatus = 'poison';
  })()`);

  await press('KeyB', 900);
  await until(`Boolean(document.querySelector('${PANEL}'))`, 'the pack');

  const choose = async (itemId, what) => {
    await page.evaluate(`document.querySelector('${PANEL} [data-item="${itemId}"]').click()`);
    await sleep(400);
    await until(`Boolean(document.querySelector('${PANEL} [data-target]'))`, what);
    await sleep(300);
  };
  const slots = () =>
    page.evaluate(`JSON.stringify([...document.querySelectorAll('${PANEL} [data-target]')].map((slot) => ({
      who: slot.dataset.target,
      badge: slot.querySelector('.px-status')?.textContent ?? '',
      helps: slot.classList.contains('is-helped'),
      dim: slot.classList.contains('is-unhelped'),
      focused: document.activeElement === slot,
    })))`).then(JSON.parse);

  await choose('antidote', 'who the Antidote is for');
  await shot('antidote');
  const antidote = await slots();
  console.log(`antidote: ${JSON.stringify(antidote)}`);
  if (!before) {
    const poisoned = antidote.find((slot) => slot.who === '1');
    if (poisoned?.badge !== 'PSN') fail('the poisoned one wears no PSN');
    if (!poisoned.helps || !poisoned.focused) fail('the poisoned one is not lit and chosen');
    if (antidote.some((slot) => slot.who !== '1' && (!slot.dim || slot.badge))) fail('a well one is not dimmed, or wears a badge');
  }
  await press('Escape', 500);

  await choose('potion', 'who the Potion is for');
  await shot('potion');
  const potion = await slots();
  console.log(`potion: ${JSON.stringify(potion)}`);
  if (!before) {
    if (!potion[0]?.helps || potion.slice(1).some((slot) => !slot.dim)) fail('the Potion lights the wrong ones');
    if (potion[1]?.badge !== 'PSN') fail('the poisoned one lost its badge on the Potion list');
  }
  console.log(`curePicker: done${before ? ' (before)' : ', every check passed'}`);
} finally {
  await browser.close();
}
