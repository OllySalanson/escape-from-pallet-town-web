// What a friend says, as big on JO's phone as anybody else's words, and the big
// OK with the SAY list open (two friends on their first night, 23 Dec 2026).
//
//   node tools/playtest/friendWords.mjs <pixels test-mode build url> <out dir> [--jo=portrait|small|..] [--before]
//
// SAM on a laptop says OVER HERE! with T and 1; JO on a phone opens SAY and
// presses OK. It fails unless JO reads SAM's words, name and corner no smaller
// than the clock, and SAM hears JO. `--before` reports a build from before it.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { LAPTOP, SEEN, W, over, samAndJoAtTheRim } from './samAndJo.mjs';

const args = process.argv.slice(2);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) throw new Error('usage: friendWords.mjs <pixels test-mode build url> <out dir> [--jo=portrait] [--before]');
const phone = args.find((arg) => arg.startsWith('--jo='))?.slice(5) ?? 'portrait';
const before = args.includes('--before');
mkdirSync(out, { recursive: true });

let faults = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok   ' : before ? 'was  ' : 'FAULT'} ${what}`);
  if (!ok && !before) faults += 1;
};
/** The friend's words on this screen, and how tall a line of each is drawn against the clock's. */
const WORDS = `(() => { const w = ${W}; const hud = w.raidHud ?? Object.values(w).find((v) => v?.friendText && v?.clockText);
  const tall = (text, zoom = 1) => text?.visible ? Math.round((text.height / Math.max(1, text.text.split('\\n').length)) * text.scaleY * zoom) : null;
  const zoom = w.cameras.main.zoom; const drawn = [...(w.friendFigures?.drawn?.values() ?? [])][0];
  return { chip: hud?.friendText?.visible ? hud.friendText.text.split('\\n') : null, chipTall: tall(hud?.friendText), clockTall: tall(hud?.clockText),
    name: drawn?.name.visible ? drawn.name.text : null, nameTall: tall(drawn?.name, zoom), bubble: drawn?.bubble ? drawn.bubble.text.text : null, bubbleTall: drawn?.bubble ? tall(drawn.bubble.text, zoom) : null }; })()`;

const browser = await launchBrowser({ window: { width: LAPTOP.width, height: LAPTOP.height } });
try {
  const { sam, jo } = await samAndJoAtTheRim(browser, url, phone);
  const on = async (ms) => {
    for (let spent = 0; spent < ms; spent += 100) {
      await sam.step(1, 100);
      await jo.step(1, 100);
      await sleep(20);
    }
  };
  const picture = async (name) => {
    for (const each of [sam, jo]) {
      await each.front();
      await each.tab.screenshot(`${out}/${name}-${each.name.toLowerCase()}.png`);
    }
  };
  const readOn = async (who) => {
    await who.front();
    for (let guard = 0; guard < 20 && (await who.tab.evaluate(`Boolean(${W}.dialogBox?.visible)`)); guard += 1) await who.press('Space');
  };
  await over(sam);
  await over(jo);
  for (let guard = 0; guard < 300; guard += 1) {
    await on(100);
    if ((await sam.tab.evaluate(SEEN)).down && (await jo.tab.evaluate(SEEN)).down) break;
  }
  await on(6000);
  await readOn(sam);
  await readOn(jo);
  // The phone in JO's hands is played by thumb; the keys this driver presses had turned it into a keyboard's.
  const thumb = async () => {
    await jo.front();
    await jo.tab.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 6, y: 6 }] });
    await jo.tab.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await on(300);
  };
  await thumb();
  const still = await jo.tab.evaluate(WORDS);
  console.log(`JO reads: ${JSON.stringify(still)}`);
  check(still.nameTall >= still.clockTall - 4, `SAM's name is as tall as the clock's line (${still.nameTall} of ${still.clockTall})`);
  check(still.chipTall >= still.clockTall - 4, `so are the words in the corner (${still.chipTall})`);
  check(!still.chip?.some((line) => line.startsWith('[')), 'no key is named to a thumb');
  await picture('1-together');

  await sam.front();
  await sam.press('KeyT');
  await sam.wait(200);
  await sam.press('Digit1');
  await on(400);
  const heard = await jo.tab.evaluate(WORDS);
  console.log(`JO hears: ${JSON.stringify(heard)}`);
  check(heard.bubble === 'OVER HERE!' && heard.bubbleTall >= heard.clockTall - 4, "SAM's OVER HERE! is in a bubble over their head, as big as anybody's");
  check(heard.chip?.includes('SAM: OVER HERE!') === true, 'and in the corner');
  await picture('2-sam-says');
  await on(6000);

  // JO: SAY, and the big OK.
  const button = async (selector) => {
    const at = await jo.tab.evaluate(`(() => { const b = ${selector}; if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    if (!at) throw new Error(`no ${selector} on JO's phone`);
    await jo.front();
    await jo.tab.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    await jo.step(1, 100);
    await sleep(60);
    await jo.tab.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await jo.step(1, 100);
  };
  const called = (word) => `[...document.querySelectorAll('button')].find((b) => b.offsetParent && b.textContent.trim().toUpperCase() === '${word}')`;
  await button(called('SAY'));
  await on(400);
  await picture('3-jo-opens-say');
  await button(`document.querySelector('.tp-ok')`);
  await on(500);
  const back = await sam.tab.evaluate(WORDS);
  console.log(`SAM hears: ${JSON.stringify(back)}`);
  check(back.bubble === 'OVER HERE!', 'JO presses the big OK with SAY open, and SAM hears OVER HERE!');
  await picture('4-jo-pressed-ok');
} catch (error) {
  console.log(`FAULT ${error.stack}`);
  faults += 1;
} finally {
  await browser.close();
}
if (faults > 0) process.exitCode = 1;
