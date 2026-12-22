// Somebody tapping OK through whatever is said, and going on tapping (two new
// players, 22 Dec 2026): on JOY's mat she said hello again fourteen times, and
// with nothing in front of them their partner went on for twenty boxes. Taps
// OK five times a second in both places, and counts the boxes that come up.
// Then stops, waits a moment and presses once more, which must be answered.
//
//   node tools/playtest/pressedAgain.mjs <test-mode build url> <out dir> [--only=joy|partner] [--phone=portrait|small]
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, WHOLE_HARBOUR, sceneIs, walkIntoBase } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
if (!base || !out) throw new Error('usage: pressedAgain.mjs <test-mode build url> <out dir> [--only=joy|partner] [--phone=portrait|small]');
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
if (option('phone') && !phone) throw new Error(`unknown phone ${option('phone')}`);
mkdirSync(out, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const BASE = `${GAME}.scene.getScene('base')`;
const places = ['joy', 'partner'].filter((place) => !option('only') || option('only') === place);
/** The most boxes a minute of it may bring up: she says hello, asks, and says they are well; the partner says one thing. */
const MOST = { joy: 4, partner: 1 };
const browser = await launchBrowser({ window: phone ? { width: phone.width, height: phone.height } : { width: 1280, height: 720 } });
let failed = 0;
try {
  for (const place of places) {
    const page = await browser.openPage('about:blank');
    if (phone) await emulateDevice(page, phone);
    let clock = 0;
    const wait = (ms) => {
      const frames = Math.max(1, Math.ceil(ms / 100));
      clock += frames * 100;
      return page.evaluate(`${GAME}.stepFrames(${frames})`);
    };
    const until = async (expression, what = expression) => {
      for (let i = 0; i < 600; i += 1) {
        if (await page.evaluate(expression)) return;
        await wait(100);
      }
      throw new Error(`${place}: never saw ${what}`);
    };
    const press = async (code) => {
      await page.keyDown(code);
      await wait(60);
      await page.keyUp(code);
    };
    const title = async () => {
      await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
      await page.evaluate(`${GAME}.pauseLoop()`);
    };
    const words = () =>
      page.evaluate(`(() => { const b = ${BASE}; const q = b.boxQuestion; const said = q ? (q.prompt?.questionLines ?? []).join(' ') : b.dialogBox?.visible ? b.dialogBox.textObject.text : ''; return String(said).replace(/\\s*\\n\\s*/g, ' '); })()`);
    const tapFor = async (ms) => {
      const boxes = [];
      let last = '';
      for (const from = clock; clock - from < ms; ) {
        await press('Space');
        await wait(100);
        const now = await words();
        // A box types itself a letter at a time, and is one box.
        if (now && last && (now.startsWith(last) || last.startsWith(now))) {
          if (now.length > last.length) boxes[boxes.length - 1] = now;
        } else if (now) boxes.push(now);
        last = now;
      }
      return boxes;
    };
    const picture = async (name) => {
      // Keys put the touch pad away: a finger brings it back for the picture.
      if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
      await page.screenshot(`${out}/${place}-${name}.png`);
    };

    // JOY's is a save one mission in, in her room. The partner answers out in the
    // harbour alone, so theirs has every mission done and nobody waiting to speak.
    await page.send('Page.navigate', { url: url.href });
    await title();
    await page.evaluate('localStorage.clear()');
    await page.send('Page.reload', {});
    await title();
    await press('Space');
    await until(sceneIs('base'), 'the harbour');
    await until(`${BASE}?.takeStarterForDriver?.('charmander') === true`, 'the picker');
    await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
    await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress; p.cloudEarned = 1; p.cloudLifted = 1; p.firstContractExtracted = true;
      p.raidRecord = { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } }; p.errands = [{ id: 'medicine-bag', status: 'completed', found: 1, lossesHeard: 1 }];
      if (${place !== 'joy'}) save.raidProgress = ${WHOLE_HARBOUR}(p);
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
    await page.send('Page.navigate', { url: url.href });
    await title();
    for (let i = 0; i < 20 && !(await page.evaluate(sceneIs('base'))); i += 1) {
      await press('Space');
      await wait(1500);
    }
    await until(`${BASE}.ready === true`, 'the yard');
    await wait(800);
    const quiet = async () => {
      for (let i = 0; i < 80 && (await words()); i += 1) {
        await press('Space');
        await wait(300);
      }
    };
    await quiet();
    if (place === 'joy') {
      await walkIntoBase(page, 'pokemon-centre', { press, until, wait });
      await wait(600);
      await quiet();
    } else {
      // Out in the open, and on a few steps, so nothing is in front and the partner is behind.
      await page.evaluate(`void ${BASE}.scene.start('base', { at: { x: 42, y: 39 }, facing: 'down' })`);
      await wait(1500);
      await until(`${BASE}.ready === true && !${BASE}.place.room`, 'the harbour');
      await quiet();
      const way = await page.evaluate(`(() => { const b = ${BASE}; const free = (dx, dy) => [1, 2, 3, 4, 5].every((n) => !b.isBlocked({ x: b.currentTile.x + dx * n, y: b.currentTile.y + dy * n })); return free(1, 0) ? 'ArrowRight' : free(-1, 0) ? 'ArrowLeft' : free(0, -1) ? 'ArrowUp' : 'ArrowDown'; })()`);
      for (let step = 0; step < 3; step += 1) {
        await press(way);
        await wait(400);
      }
      await quiet();
      const off = await page.evaluate(`(() => { const b = ${BASE}; const p = b.partner?.standingTile(); return p ? Math.abs(p.x - b.currentTile.x) + Math.abs(p.y - b.currentTile.y) : null; })()`);
      if (off !== 1) throw new Error(`the partner is not beside them: ${off}`);
    }
    await wait(4000);

    const boxes = await tapFor(60_000);
    await picture('after-a-minute');
    const fine = boxes.length >= 1 && boxes.length <= MOST[place];
    console.log(`${fine ? 'ok  ' : 'FAIL'} ${place}: a minute of OK brought up ${boxes.length} boxes: ${boxes.slice(0, 6).join(' / ')}${boxes.length > 6 ? ' / ..' : ''}`);
    await quiet();
    await wait(3500);
    await press('Space');
    await wait(700);
    const answered = await words();
    await picture('pressed-once-more');
    console.log(`${answered ? 'ok  ' : 'FAIL'} ${place}: a moment later OK is answered: ${answered || 'nothing'}`);
    failed += (fine ? 0 : 1) + (answered ? 0 : 1);
    await page.close();
  }
} finally {
  await browser.close();
}
process.exitCode = failed ? 1 : 0;
