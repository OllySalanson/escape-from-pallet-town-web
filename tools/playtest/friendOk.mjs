// One press of OK in a raid room never leaves it (two friends on their first night,
// 23 Dec 2026: the code worked, the big OK was pressed, and "You left the room.").
//
//   node tools/playtest/friendOk.mjs <pixels test-mode build url> <out dir> [--jo=portrait|small]
//
// SAM, on a laptop, makes a room and presses ENTER. JO, on a phone, types its code
// and puts a thumb on OK. Two tabs of one browser on the local stand-in, which share
// a save, as no raid is played. It fails if either press takes anybody out of the room.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, openFriendRoom, sceneIs, walkIntoBase } from './deploy.mjs';
import { continueGame, nameTab, page as harbour } from './friendTabs.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) throw new Error('usage: friendOk.mjs <pixels test-mode build url> <out dir> [--jo=portrait]');
const phone = args.find((arg) => arg.startsWith('--jo='))?.slice(5) ?? 'portrait';
mkdirSync(out, { recursive: true });
const LAPTOP = { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false, touch: false };

let failed = false;
const check = (ok, what) => {
  console.log(`${ok ? 'ok   ' : 'FAULT'} ${what}`);
  failed ||= !ok;
};

const browser = await launchBrowser({ window: { width: LAPTOP.width, height: LAPTOP.height } });
try {
  const open = async (name, device) => {
    const tab = await browser.openPage('about:blank', { init: nameTab(name) });
    await emulateDevice(tab, device);
    await tab.send('Page.navigate', { url: harbour(url) });
    await tab.waitFor(sceneIs('title'), { timeoutMs: 60_000, what: `${name}'s title` });
    return tab;
  };
  const press = async (tab, code) => {
    await tab.send('Page.bringToFront');
    await tab.tap(code);
    await sleep(220);
  };
  const toTheBoard = async (tab) => {
    await walkIntoBase(tab, 'raid-arena', { hallOnly: true, press: (code) => press(tab, code) });
    await openFriendRoom(tab, { press: (code) => press(tab, code) });
  };
  const members = (tab, code) => tab.evaluate(`(JSON.parse(localStorage.getItem('eptw-raid-rooms-local') ?? '{}')[${JSON.stringify(code)}]?.members ?? []).includes(sessionStorage.getItem('eptw-harbour-local-id'))`);
  const chosen = (tab) => tab.evaluate(`document.activeElement?.textContent.trim() ?? ''`);

  const sam = await open('SAM', LAPTOP);
  await press(sam, 'Space');
  await sam.waitFor(sceneIs('base'), { what: 'a new game' });
  await sam.waitFor(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, { what: 'the starters' });
  await sam.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`, { what: 'the save' });
  await toTheBoard(sam);
  await sam.waitFor(`(() => { const b = document.querySelector('[data-room-map]'); if (!b) return false; b.click(); return true; })()`, { what: 'a map to make a room on' });
  const code = await sam.waitFor(`document.querySelector('[data-room-code]')?.textContent.trim() || null`, { what: 'the code' });
  await sleep(400);
  await sam.screenshot(`${out}/1-sam-made-a-room.png`);

  const jo = await open('JO', DEVICES[phone]);
  await continueGame(jo, press);
  await toTheBoard(jo);
  // A finger puts the pad back after the keys that walked here: before the code, because
  // a finger on a blank part of the screen afterwards would take the cursor off its button.
  await jo.send('Page.bringToFront');
  await touchTap(jo, 6, 6);
  await sleep(400);
  // Typed where the finger is, and sent with the phone's own GO, as a person does it.
  await jo.evaluate(`(() => { const field = document.querySelector('[data-room-form] .px-field'); field.focus(); field.value = ${JSON.stringify(code)}; field.dispatchEvent(new Event('input', { bubbles: true })); field.form.requestSubmit(); })()`);
  await jo.waitFor(`document.querySelector('[data-room-friend]')?.textContent.includes('SAM')`, { what: 'SAM in the room' });
  await sleep(400);
  await jo.screenshot(`${out}/2-jo-is-in.png`);
  const ok = await jo.waitFor(`(() => { const box = document.querySelector('[data-key="Space"]')?.getBoundingClientRect(); return box?.width > 0 ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null; })()`, { what: 'the big OK' });
  // Twice while the screen is up: a first press may only put the cursor on its button.
  for (let presses = 0; presses < 2 && (await jo.evaluate(`document.querySelector('.friend-room, [data-room-form]') !== null`)); presses += 1) {
    console.log(`JO's OK is on "${(await chosen(jo)).slice(0, 40)}"`);
    await touchTap(jo, ok.x, ok.y);
    await sleep(1200);
  }
  await jo.screenshot(`${out}/3-jo-pressed-ok.png`);
  check(await members(jo, code), 'JO presses OK and is still in the room');

  await sam.send('Page.bringToFront');
  console.log(`SAM's ENTER is on "${await chosen(sam)}"`);
  await press(sam, 'Enter');
  await sleep(1500);
  await sam.screenshot(`${out}/4-sam-pressed-enter.png`);
  check(await members(sam, code), 'SAM presses ENTER and is still in the room');
} catch (error) {
  console.log(`FAULT ${error.stack}`);
  failed = true;
} finally {
  await browser.close();
}
if (failed) process.exitCode = 1;
