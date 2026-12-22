// A Pokemon caught on a raid that is then lost (`src/game/run/catchKeptSafe.ts`),
// played as Tilly's was: a new save's first raid, a wild PIDGEY caught with a
// ball in the real fight, the raid lost, and the card that says what came home.
// Prints what THE LOCKER held at the door, after the catch and on the card, and
// what the save has at base afterwards; photographs the card.
//
//   node tools/playtest/catchKeptSafe.mjs <pixels test-mode build url> <out dir> <name> [--phone=portrait|small] [--before]
//
// `--before` plays a build from before the rule and expects the PIDGEY gone.
// The raid is lost to whatever finds the player first, or to the clock.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out, name] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out || !name) throw new Error('usage: catchKeptSafe.mjs <url> <out dir> <name> [--phone=portrait|small] [--before]');
const before = args.includes('--before');
const phoneName = args.find((arg) => arg.startsWith('--phone='))?.slice('--phone='.length);
const phone = phoneName ? DEVICES[phoneName] : undefined;
if (phoneName && !phone) throw new Error(`no phone called ${phoneName}: ${Object.keys(DEVICES).join(', ')}`);
mkdirSync(out, { recursive: true });
const WORLD = `${GAME}.scene.getScene('world')`;
const BATTLE = `${GAME}.scene.getScene('battle')`;
const faults = [];
const expect = (what, ok) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) faults.push(what);
};

const browser = await launchBrowser({ window: phone ? { width: phone.width, height: phone.height } : { width: 1280, height: 720 } });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression, tries = 600) => {
    for (let i = 0; i < tries; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    await page.screenshot(`${out}/${name}-never-saw.png`);
    throw new Error(`never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await wait(60);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };
  const locker = () =>
    page.evaluate(`(() => { const slot = ${WORLD}.runSession.manager.snapshot().secureSlot ?? {};
      return { pokemon: (slot.pokemon ?? []).map((p) => p.name), items: (slot.items ?? []).map((i) => i.itemId + ' x' + i.quantity) }; })()`);
  const readThrough = async () => {
    for (let i = 0; i < 60 && (await page.evaluate(`${WORLD}.dialogBox.visible || Boolean(${WORLD}.cutscene) || Boolean(${WORLD}.arrival)`)); i += 1) {
      await press('Space');
      await wait(300);
    }
  };

  await page.send('Page.navigate', { url: base });
  await page.waitFor(`typeof localStorage !== 'undefined' && document.readyState === 'complete'`, { timeoutMs: 120_000 });
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url: base });
  await page.waitFor(`document.readyState === 'complete'`, { timeoutMs: 120_000 });
  // No mission home yet, so the raid and the card are a new player's own.
  await deploy(page, base, { press, click, until, wait, paused: true, missions: 0, errands: ['medicine-bag'] });
  await until(sceneIs('world'), 'the raid');
  await readThrough();
  console.log('at the door:', JSON.stringify(await locker()));

  // The PIDGEY, in the real fight: worn down to its last point, and the dice kept low while the ball shakes.
  await page.evaluate(`${WORLD}.transitionToBattle({ wild: { speciesId: 'pidgey', level: 3, shiny: false }, teachingBattle: false })`);
  await until(sceneIs('battle'), 'the fight');
  await until(`${BATTLE}?.state?.enemy !== undefined`, 'the wild PIDGEY');
  await page.evaluate(`(() => { const b = ${BATTLE}; b.state = { ...b.state, enemy: { ...b.state.enemy, currentHp: 1 } }; })()`);
  for (let guard = 0; guard < 300 && !(await page.evaluate(sceneIs('world'))); guard += 1) {
    const mode = await page.evaluate(`${BATTLE}?.mode`);
    if (mode === 'main' && (await page.evaluate(`${BATTLE}.state.outcome`)) === 'active') {
      // By the keys, which a phone's menu answers as a laptop's does.
      const onBall = `${BATTLE}.commandTexts[${BATTLE}.selectedCommand]?.text.includes('BALL') === true`;
      for (let turn = 0; turn < 4 && !(await page.evaluate(onBall)); turn += 1) {
        await press('ArrowRight');
        await wait(100);
      }
      if (await page.evaluate(onBall)) await press('Space');
      await wait(400);
      if ((await page.evaluate(`${BATTLE}.mode`)) === 'balls') await press('Enter');
    } else if (mode === 'nickname') {
      await press('ArrowDown');
      await press('Space');
    } else await press('Space');
    await wait(300);
  }
  await until(sceneIs('world'), 'the raid after the catch');
  await readThrough();
  const caught = await page.evaluate(`(${WORLD}.runSession.manager.snapshot().caughtPokemon ?? []).map((p) => p.name)`);
  console.log('caught:', JSON.stringify(caught), 'in the locker now:', JSON.stringify(await locker()));
  if (caught.length === 0) throw new Error('the PIDGEY got away: run it again');

  // Lost: stood still until something, or the clock, ends it.
  const resultUp = `Boolean(document.querySelector('.extraction-menu'))`;
  for (let i = 0; i < 500 && !(await page.evaluate(resultUp)); i += 1) {
    if (await page.evaluate(sceneIs('battle'))) {
      // Whoever found them wins: the team on its last point, and the first move each turn.
      await page.evaluate(`(() => { const b = ${BATTLE}; if (b?.state?.player && b.state.player.currentHp > 1) b.state = { ...b.state, player: { ...b.state.player, currentHp: 1 } }; })()`);
      await press('Space');
      await wait(300);
    } else {
      if (await page.evaluate(`Boolean(${WORLD}.dialogBox?.visible)`)) await press('Space');
      await wait(2000);
    }
  }
  await until(resultUp, 'the lost raid');
  // The card plays on the page's own clock as well as the game's: both are given their time.
  await wait(3000);
  await sleep(4000);
  if (phone) {
    await touchTap(page, 2, 2);
    await wait(300);
    await sleep(700);
  }
  await page.screenshot(`${out}/${name}.png`);
  const report = JSON.parse(await page.evaluate(`JSON.stringify((() => { const r = ${GAME}.scene.getScene('extraction').report; return { outcome: r.outcome, home: r.secured.pokemon.map((p) => p.name), items: r.secured.items.map((i) => i.itemId + ' x' + i.quantity), lost: (r.lost?.pokemon ?? []).map((p) => p.name) }; })())`));
  console.log('the card:', JSON.stringify(report));
  const atBase = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).stash.pokemon.map((each) => (each.pokemon.baseId ?? each.pokemon.speciesId ?? '?') + ' on ' + each.pokemon.currentHp + ' HP')`);
  console.log('at base:', JSON.stringify(atBase));
  expect(before ? 'before: the PIDGEY is gone' : 'the PIDGEY came home', report.home.includes('Pidgey') !== before);
  expect(before ? 'before: one Pokemon at base' : 'and is at base, saved', atBase.length === (before ? 1 : 2));
  console.log(faults.length === 0 ? 'ok' : `${faults.length} not as it should be`);
} finally {
  await browser.close();
}
if (faults.length > 0) process.exit(1);
