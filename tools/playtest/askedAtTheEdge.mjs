// "TAKE EEVEE?" at the pit's edge: whoever is being asked about has to be in the
// picture the question is asked with, on the plate the answer puts them on.
//
//   node tools/playtest/askedAtTheEdge.mjs <test-mode build url> <out dir> [--device=laptop|portrait|small] [--first]
//
// A save with a CHARMANDER, a PIDGEY and a full pack, and an EEVEE at base that has
// never been on a raid, walks up to the gate and looks down. SAFE has to have EEVEE
// first while the cursor is on TAKE EEVEE, and AT HOME while it is on NOT NOW.
//
// `--first` is the first time anybody is ever offered: one Pokémon, a PIDGEY
// caught last raid, and OAK's one line of why before the question, which has to
// say two of what ("Bring two" was a riddle to somebody new, 22 Dec 2026).
import { join } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const deviceName = args.find((arg) => arg.startsWith('--device='))?.slice('--device='.length) ?? 'laptop';
const device = deviceName === 'laptop' ? null : DEVICES[deviceName];
const first = args.includes('--first');
if (!base || !out || device === undefined) {
  throw new Error('usage: askedAtTheEdge.mjs <url> <out dir> [--device=laptop|portrait|small] [--first]');
}
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const HALL = `${GAME}.scene.getScene('base')`;

let failures = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${what}`);
  failures += ok ? 0 : 1;
};

const browser = await launchBrowser({ window: device ?? { width: 1280, height: 720 } });
try {
  const page = await browser.openPage('about:blank');
  if (device) {
    await emulateDevice(page, device);
  }
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { what: 'the title' });
  await page.tap('Space', 60);
  await page.waitFor(`${HALL}?.takeStarterForDriver?.('charmander') === true`, { what: 'the starter off the table' });
  await page.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`, { what: 'the save' });
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    const mon = (speciesId, level) => ({ speciesId, level, currentHp: 18, xp: level ** 3, moves: ['Tackle'], primaryStatus: null });
    save.stash.pokemon.push({ id: 'pidgey-1', pokemon: mon('pidgey', 6) });
    if (${first}) {
      Object.assign(save.raidProgress, {
        raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } },
        firstContractExtracted: true,
        firstWordsHeard: ['lab'],
        keysLearned: ['walk', 'look', 'rail'],
      });
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
      return;
    }
    save.stash.pokemon.push({ id: 'eevee-1', pokemon: mon('eevee', 5) });
    Object.assign(save.stash.items, { 'raid-pack': 1, 'poke-ball': 10, potion: 5, antidote: 2, 'linen-roll': 2, 'parts-crate': 1 });
    Object.assign(save.raidProgress, {
      raidRecord: { 'greystone-vale': { deployed: 5, extracted: 5, wiped: 0 } },
      firstContractExtracted: true,
      rivalWentIn: true,
      firstWordsHeard: ['lab', 'benchCatch'],
      benchKnown: [save.stash.pokemon[0].id, 'pidgey-1'],
      keysLearned: ['walk', 'look', 'rail'],
    });
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  await page.send('Page.reload', {});
  await sleep(1500);
  await page.waitFor(sceneIs('title'), { what: 'the title again' });
  await page.evaluate(`void ${GAME}.scene.getScene('title').scene.start('base', { room: 'raid-arena', throughDoor: true })`);
  await page.waitFor(`${sceneIs('base')} && ${HALL}.ready && !${HALL}.leaving`, { what: 'the hall' });
  // Up the carpet to the gate, reading whatever is said on the way, until something is asked.
  let why = '';
  for (let steps = 0; steps < 120 && !(await page.evaluate(`Boolean(${HALL}.boxQuestion)`)); steps += 1) {
    if (await page.evaluate(`${HALL}.dialogBox.visible`)) {
      if (first && !why && (await page.evaluate(`${HALL}.dialogBox.textObject.text.includes('Bring')`))) {
        // The whole of the line, typed out, with the touch pad there on a phone.
        await sleep(2500);
        if (device) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
        await sleep(300);
        why = await page.evaluate(`${HALL}.dialogBox.textObject.text.replace(/\\s*\\n\\s*/g, ' ')`);
        await page.screenshot(join(out, `${deviceName}-first.png`));
      }
      await page.tap('Space', 60);
    } else if (await page.evaluate(`Boolean(${HALL}.edge)`)) {
      break;
    } else {
      await page.tap('ArrowUp', 60);
    }
    await sleep(200);
  }
  if (first) {
    console.log(`  ${why}`);
    check(/two POK/i.test(why), 'OAK says two of what');
    check(await page.evaluate(`Boolean(${HALL}.boxQuestion)`), 'and then they are asked');
  } else {
    const asked = () => page.evaluate(`(() => { const p = ${HALL}.boxQuestion?.prompt; return p ? { on: p.highlighted, picture: p.question.join(' ') } : null; })()`);
    const plate = (picture, word) => picture?.split(' · ').find((each) => each.startsWith(`${word}: `))?.slice(word.length + 2) ?? '';
    // Everything packed on to its plate.
    await sleep(3000);
    const take = await asked();
    console.log(`  ${JSON.stringify(take)}`);
    if (device) {
      await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
      await sleep(400);
    }
    await page.screenshot(join(out, `${deviceName}-take.png`));
    check(take?.on === 'TAKE EEVEE', 'EEVEE is asked about');
    check(plate(take?.picture, 'SAFE').startsWith('EEVEE'), 'on TAKE EEVEE they are the first thing SAFE');
    await page.tap('ArrowDown', 60);
    await sleep(500);
    const leave = await asked();
    console.log(`  ${JSON.stringify(leave)}`);
    if (device) {
      await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
      await sleep(400);
    }
    await page.screenshot(join(out, `${deviceName}-not-now.png`));
    check(leave?.on === 'NOT NOW', 'the cursor goes on to NOT NOW');
    check(plate(leave?.picture, 'AT HOME').startsWith('EEVEE') && !plate(leave?.picture, 'SAFE').includes('EEVEE'), 'and there they are AT HOME, and not SAFE as well');
  }
} finally {
  await browser.close();
}
console.log(failures === 0 ? '\nAll of it held.' : `\n${failures} failed.`);
process.exitCode = failures === 0 ? 0 : 1;
