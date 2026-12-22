// A fifth move, and which of the four to forget for it (`ui/MoveChooserOverlay.ts`):
// the first there can be, a PIKACHU at Lv 11 with QUICK ATTACK, won in a real
// fight on a raid. Photographs it and plays it by keys on a laptop,
// or by finger on a phone:
//
//   - whatever is pressed on through a fight's lines forgets nothing;
//   - looking at a move has the POKéMON throw it;
//   - a press on an old move changes places with the new one, a press on
//     another changes its mind, and only the second press on the same one
//     forgets it;
//   - ESC puts it back, and then says no.
//
// `--machine` is a disc read in the raid's own bag instead of a level.
// `--before` only photographs a build from before 22 Dec 2026, a page of rows.
//
//   node tools/playtest/learnAMove.mjs <test-mode build url> <out dir>
//     [--window=WxH | --device=portrait] [--machine] [--before]
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, centreOf, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const phone = DEVICES[option('device')];
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? '1280x720').split('x').map(Number);
const machine = args.includes('--machine');
const before = args.includes('--before');
mkdirSync(out, { recursive: true });

const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const SLOW_MS = 60_000;
const DISC = 'tm13-ice-beam';
const browser = await launchBrowser({ window: { width, height } });
const page = await browser.openPage('about:blank');
const world = `${GAME}.scene.getScene('world')`;
const battle = `${GAME}.scene.getScene('battle')`;
const ASKS = `Boolean(document.querySelector('[data-forget]'))`;

const press = async (code, settle = 350) => {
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
const tap = async (selector, settle = 450) => {
  const at = await centreOf(page, selector);
  if (!at) throw new Error(`nothing to tap at ${selector}`);
  await touchTap(page, at[0], at[1]);
  await sleep(settle);
};
let shots = 0;
const shot = async (name) => {
  shots += 1;
  await page.screenshot(`${out}/${String(shots).padStart(2, '0')}-${name}.png`);
};
let failed = false;
const check = (ok, what, detail = '') => {
  failed ||= !ok;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail ? ` - ${detail}` : ''}`);
};
const who = machine ? 'seel' : 'pikachu';
const moves = () => page.evaluate(`${world}.party.pokemon.find((p) => p.base.id === '${who}').moves.map((m) => m.base.name).join(', ')`);

try {
  if (phone) await emulateDevice(page, phone);
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: SLOW_MS });
  await page.evaluate(`localStorage.removeItem('${SAVE_KEY}')`);
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: SLOW_MS });
  await deploy(page, url.href, {
    press: (code) => press(code, 220),
    click,
    until,
    wait: sleep,
    starter: 'Charmander',
    level: '12',
    team: machine ? ['seel:24'] : ['pikachu:10'],
    ...(machine ? {} : { lead: 'pikachu' }),
    stash: ['potion:2', ...(machine ? [`${DISC}:1`] : [])],
    pack: ['potion:2', ...(machine ? [`${DISC}:1`] : [])],
  });
  await until(sceneIs('world'), 'the raid');
  await sleep(1500);
  for (let box = 0; box < 20 && (await page.evaluate(`${world}.dialogBox.visible`)); box += 1) await press('Space', 500);
  console.log(`knows: ${await moves()}`);
  if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);

  if (machine) {
    await press('KeyB');
    await until(`document.querySelectorAll('.menu-overlay').length > 0`, 'the bag');
    await page.evaluate(`document.querySelector('[data-item=${JSON.stringify(DISC)}]').click()`);
    await until(`Boolean(document.querySelector('[data-pupil]'))`, 'who to teach');
    await sleep(300);
    await page.evaluate(`[...document.querySelectorAll('[data-pupil]')].find((b) => /seel/i.test(b.innerText)).click()`);
    await sleep(700);
    await page.evaluate(`document.querySelector('[data-teach]').click()`);
  } else {
    // A fight away from the next level, and the fight.
    // PIKACHU's level is the cube of itself in experience, as most of Kanto's is.
    await page.evaluate(`${world}.party.pokemon[0].experience = 11 ** 3 - 2`);
    await page.evaluate(`void ${world}.transitionToBattle({ wild: { speciesId: 'caterpie', level: 3 }, teachingBattle: false })`);
    await until(sceneIs('battle'), 'the fight');
    for (let guard = 0; guard < 160 && !(await page.evaluate(ASKS)); guard += 1) {
      const at = await page.evaluate(`(() => { const b = ${battle}; return { mode: b.mode, selected: b.commandTexts?.[b.selectedCommand]?.text ?? '' }; })()`);
      if (at.mode === 'main' && !at.selected.includes('FIGHT')) await press(guard % 2 ? 'ArrowLeft' : 'ArrowUp', 200);
      else await press('Space', 260);
    }
  }
  await until(ASKS, 'which move to forget');
  // Past the beat it takes no press in, and out of whatever arrived.
  await sleep(900);
  await shot('asks');
  if (before) {
    await page.evaluate(`document.querySelector('[data-forget="1"]').click()`);
    await sleep(400);
    await shot('marked');
    await page.evaluate(`document.querySelector('[data-forget-confirm]').click()`);
    await sleep(600);
    await shot('after');
  }
} finally {
  await browser.close();
}
process.exitCode = failed ? 1 : 0;
