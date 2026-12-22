// The press that starts a film never ends it. On the title of a browser with no
// game in it, presses NEW GAME twice - by mouse, by finger and by SPACE, so
// many milliseconds apart - and looks for the film still playing a second in;
// then presses once at two seconds and looks for it gone. SPACE held down from
// the title all the way is one more, and that never ends it.
//
//   node tools/film/doublePress.mjs http://127.0.0.1:4738/ [--gaps=80,200,500]
//
// It needs a build or a dev server on a plain address: test mode has no films.
import { launchBrowser, sleep } from '../playtest/browser.mjs';
import { DEVICES, emulateDevice, touchTap } from '../playtest/phone.mjs';

const [url, ...rest] = process.argv.slice(2);
if (!url) throw new Error('usage: doublePress.mjs <url> [--gaps=80,200,500]');
const gaps = (rest.find((arg) => arg.startsWith('--gaps='))?.slice(7) ?? '80,200,500').split(',').map(Number);
const GAME = 'window.__escapeFromPalletTownGame__';
/** The title, with everything a film wants already down. */
const ready = `${GAME}?.scene.isActive('title') && typeof ${GAME}.scene.getScene('film')?.describeForTest === 'function' && ${GAME}.scene.getScene('base')?.standIn !== true`;
/** How far in the film is, or nothing once it is over. */
const at = `(${GAME}.scene.isActive('film') ? ${GAME}.scene.getScene('film').describeForTest().ms : null)`;
/** The middle of NEW GAME on the page. */
const newGame = `(() => {
  const words = ${GAME}.scene.getScene('title').children.list.find((each) => each.text === 'NEW GAME');
  const box = ${GAME}.canvas.getBoundingClientRect();
  return [box.left + (words.x * box.width) / ${GAME}.scale.width, box.top + (words.y * box.height) / ${GAME}.scale.height];
})()`;

const failed = [];
async function pressEach(window, device, cases) {
  const browser = await launchBrowser({ window });
  try {
    const page = await browser.openPage(null);
    if (device) await emulateDevice(page, device);
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: 'localStorage.clear();' });
    const mouse = (type, [x, y]) => page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    const space = (type, autoRepeat = false) => page.send('Input.dispatchKeyEvent', { type, code: 'Space', key: ' ', windowsVirtualKeyCode: 32, autoRepeat });
    const press = {
      mouse: async (spot) => {
        await mouse('mousePressed', spot);
        await sleep(20);
        await mouse('mouseReleased', spot);
      },
      finger: ([x, y]) => touchTap(page, x, y, 20),
      SPACE: () => page.tap('Space', 20),
    };
    for (const { by, gap } of cases) {
      await page.send('Page.navigate', { url });
      await sleep(300);
      await page.waitFor(ready, { what: 'the title', timeoutMs: 60_000 });
      await sleep(400);
      const spot = await page.evaluate(newGame);
      const began = Date.now();
      let repeating = null;
      if (gap === null) {
        await space('rawKeyDown');
        repeating = setInterval(() => void space('rawKeyDown', true).catch(() => undefined), 60);
      } else {
        await press[by](spot);
        await sleep(Math.max(0, gap - (Date.now() - began)));
        await press[by](spot);
      }
      await page.waitFor(`${at} !== null`, { what: 'the film', timeoutMs: 5_000, pollMs: 15 }).catch(() => undefined);
      await sleep(1_000);
      const shown = await page.evaluate(at);
      let ok = shown !== null;
      let answer = ok ? `still showing at ${shown}ms` : `over ${Date.now() - began}ms after the first press`;
      if (ok) {
        await page.waitFor(`(${at} ?? 9e9) >= 2000`, { what: 'two seconds in', timeoutMs: 8_000, pollMs: 15 });
        if (gap !== null) await press[by](spot);
        await sleep(300);
        const left = await page.evaluate(at);
        ok = gap === null ? left !== null : left === null;
        answer += gap === null ? `, and ${ok ? `still there at ${left}ms` : 'gone by two seconds'}` : `, and one press at two seconds ${ok ? 'skips it' : 'does nothing'}`;
      }
      if (repeating) {
        clearInterval(repeating);
        await space('keyUp');
      }
      const name = gap === null ? `${by} held down` : `${by}, twice, ${gap}ms apart`;
      if (!ok) failed.push(name);
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${answer}`);
    }
  } finally {
    await browser.close();
  }
}

await pressEach({ width: 1280, height: 720 }, null, [...['mouse', 'SPACE'].flatMap((by) => gaps.map((gap) => ({ by, gap }))), { by: 'SPACE', gap: null }]);
const { portrait } = DEVICES;
await pressEach({ width: portrait.width, height: portrait.height }, portrait, gaps.map((gap) => ({ by: 'finger', gap })));
process.exitCode = failed.length > 0 ? 1 : 0;
