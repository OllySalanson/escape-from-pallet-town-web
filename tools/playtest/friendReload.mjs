// A phone reloads in the middle of a raid with a friend, and comes back to them
// (`src/game/raidRoom/backInRoom.ts`; two friends on their first night, 23 Dec
// 2026: CONTINUE put JO back on the right tile with nobody there and no way to
// say anything, and neither of them was told).
//
//   node tools/playtest/friendReload.mjs <pixels test-mode build url> <out dir> [--jo=portrait|small|..]
//
// SAM on a laptop and JO on a phone (`samAndJo.mjs`) come down together. JO's
// page is reloaded and CONTINUE pressed, three times: standing on the map, in
// the middle of a fight, and once SAM has gone for good. It fails unless each
// time JO is back in the room and told how it stands, and SAM sees JO there
// before JO has taken a step.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';
import { LAPTOP, SEEN, W, over, samAndJoAtTheRim } from './samAndJo.mjs';

const args = process.argv.slice(2);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) throw new Error('usage: friendReload.mjs <pixels test-mode build url> <out dir> [--jo=portrait]');
const phone = args.find((arg) => arg.startsWith('--jo='))?.slice(5) ?? 'portrait';
mkdirSync(out, { recursive: true });

let faults = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok   ' : 'FAULT'} ${what}`);
  if (!ok) faults += 1;
};
const CHIP = `(() => { const w = ${W}; return w?.sys.isActive() ? (w.friendChip() ?? []).join(' / ') : ''; })()`;

const browser = await launchBrowser({ window: { width: LAPTOP.width, height: LAPTOP.height } });
try {
  const { sam, jo } = await samAndJoAtTheRim(browser, url, phone);
  const picture = async (name, who = [sam, jo]) => {
    for (const each of who) {
      await each.front();
      await each.tab.screenshot(`${out}/${name}-${each.name.toLowerCase()}.png`);
    }
  };
  /** Both games on by this much, a word between them being real time and a stepped game's not. Every line either chip says is kept. */
  const said = { SAM: [], JO: [] };
  const on = async (ms, who = [sam, jo]) => {
    for (let spent = 0; spent < ms; spent += 100) {
      for (const each of who) {
        await each.step(1, 100);
        const chip = await each.tab.evaluate(CHIP);
        if (chip && chip !== said[each.name].at(-1)) said[each.name].push(chip);
      }
      await sleep(20);
    }
  };
  const seen = async () => ({ SAM: await sam.tab.evaluate(SEEN), JO: await jo.tab.evaluate(SEEN) });
  /** JO's page goes and comes back: CONTINUE, and on to wherever the raid was. */
  const reload = async (into, watching = [sam]) => {
    said.SAM.length = 0;
    said.JO.length = 0;
    await jo.tab.send('Page.reload', {});
    await sleep(500);
    await jo.title();
    // Long enough for the other page to have noticed: the stand-in forgets a tab after four seconds.
    for (let spent = 0; spent < 6000 && watching.length > 0; spent += 200) {
      await on(100, watching);
      await sleep(180);
    }
    await jo.front();
    for (let guard = 0; guard < 60 && !(await jo.tab.evaluate(sceneIs(into))); guard += 1) {
      await jo.press('Space');
      await jo.wait(200);
    }
    if (!(await jo.tab.evaluate(sceneIs(into)))) throw new Error(`JO never came back into the ${into}`);
  };
  const beside = (state) => state.SAM.friend?.inView === true && state.JO.friend?.inView === true;

  await over(sam);
  await over(jo);
  for (let guard = 0; guard < 300; guard += 1) {
    await on(100);
    const state = await seen();
    if (state.SAM.down && state.JO.down) break;
  }
  await on(3000);
  check(beside(await seen()), 'they come down together, each in the other picture');
  await picture('1-together');

  await reload('world');
  await on(600);
  await picture('2-jo-is-back');
  await on(3000);
  let state = await seen();
  await picture('3-a-moment-later');
  console.log(`SAM was told: ${said.SAM.join(' | ')}`);
  console.log(`JO was told: ${said.JO.join(' | ')}`);
  check(state.JO.friend?.inView === true, 'reloaded on the map: JO sees SAM again');
  check(state.SAM.friend?.inView === true, 'and SAM sees JO, who has not taken a step');
  check(said.JO.some((line) => line.includes('SAM')), 'JO is told SAM is there');
  check(said.SAM.some((line) => line.includes('JO IS BACK')), 'SAM is told JO is back');

  // In a fight, met as the grass meets one.
  for (let guard = 0; guard < 20 && (await jo.tab.evaluate(`${W}.dialogBox.visible`)); guard += 1) await jo.press('Space');
  await jo.tab.evaluate(`${W}.transitionToBattle({ wild: { speciesId: 'rattata', level: 3, shiny: false }, teachingBattle: false })`);
  await jo.until(sceneIs('battle'), 'the fight');
  await on(2000);
  await reload('battle');
  await on(4000);
  await picture('4-back-in-the-fight');
  console.log(`SAM was told: ${said.SAM.join(' | ')}`);
  state = await seen();
  check(state.SAM.friend?.inView === true, 'reloaded in a fight: SAM sees JO where they fight');
  check((await sam.tab.evaluate(CHIP)).includes('JO IN A FIGHT'), 'and is told JO is in one');
  for (let guard = 0; guard < 120 && !(await jo.tab.evaluate(`${W}.sys.isActive()`)); guard += 1) {
    // Out by RUN: the last of the four, whichever way the cursor starts.
    const chosen = await jo.tab.evaluate(`(() => { const b = ${GAME}.scene.getScene('battle'); return b?.sys.isActive() && b.mode === 'main' ? b.commandTexts[b.selectedCommand].text : null; })()`);
    if (chosen && !chosen.includes('RUN')) await jo.press(guard % 2 ? 'ArrowDown' : 'ArrowRight');
    else await jo.press('Space');
    await on(200);
  }
  await on(3000);
  state = await seen();
  check(beside(state), 'the fight over, each sees the other');
  await picture('5-the-fight-is-over');

  // SAM shuts the game for good while JO's page is going.
  await sam.tab.send('Page.navigate', { url: 'about:blank' });
  await sleep(5000);
  await reload('world', []);
  await on(1500, [jo]);
  await picture('6-looking', [jo]);
  await on(11_000, [jo]);
  await picture('7-sam-has-gone', [jo]);
  console.log(`JO was told: ${said.JO.join(' | ')}`);
  check(said.JO.some((line) => line.includes('SAM HAS GONE')), 'SAM gone for good: JO is told so');
} catch (error) {
  console.log(`FAULT ${error.stack}`);
  faults += 1;
} finally {
  await browser.close();
}
if (faults > 0) process.exitCode = 1;
