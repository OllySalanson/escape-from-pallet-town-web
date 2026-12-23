// One press of OK in a raid room never leaves it (two friends on their first night,
// 23 Dec 2026: the code worked, the big OK was pressed, and "You left the room.").
//
//   node tools/playtest/friendOk.mjs <pixels test-mode build url> <out dir> [--jo=portrait|small]
//
// SAM, on a laptop, makes a room and presses ENTER, alone in it and again with JO in.
// JO, on a phone, types its code and puts a thumb where OK was, and then on the big
// button, which is what there is to press since the room became a place
// (`docs/screens/friend-blocks/`) and a phone's pad is put away for it. Two tabs of
// one browser on the local stand-in, which share a save, as no raid is played. It
// fails if any one press takes anybody out of the room, if LEAVE is ever the first
// button or a green one, or if LET'S GO goes anywhere but the pit.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { FRIEND_ROOM_CODE, FRIEND_ROOM_UP, GAME, SAVE_KEY, openFriendRoom, sceneIs, walkIntoBase } from './deploy.mjs';
import { continueGame, nameTab, page as harbour } from './friendTabs.mjs';
import { DEVICES, centreOf, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) throw new Error('usage: friendOk.mjs <pixels test-mode build url> <out dir> [--jo=portrait]');
const phone = args.find((arg) => arg.startsWith('--jo='))?.slice(5) ?? 'portrait';
mkdirSync(out, { recursive: true });
const LAPTOP = { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false, touch: false };

let failed = false;
let jo = null;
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
  const toTheBoard = async (tab, opens = () => press(tab, 'Space')) => {
    await walkIntoBase(tab, 'raid-arena', { hallOnly: true, press: (code) => press(tab, code) });
    await openFriendRoom(tab, { press: (code) => (code === 'Space' ? opens() : press(tab, code)) });
  };
  const members = (tab, code) => tab.evaluate(`(JSON.parse(localStorage.getItem('eptw-raid-rooms-local') ?? '{}')[${JSON.stringify(code)}]?.members ?? []).includes(sessionStorage.getItem('eptw-harbour-local-id'))`);
  /** The buttons along the foot from the left, a green one in stars: the green one is what ENTER does. */
  const foot = (tab) => tab.evaluate(`[...document.querySelectorAll('.friend-room .kit-press')].map((button) => { const word = button.querySelector('span').textContent.trim(); return button.classList.contains('is-quiet') ? word : '*' + word + '*'; }).join(' ')`);
  /** LET'S GO is at the rail, looking over the edge of the pit. */
  const atTheRail = (tab, who) => tab.waitFor(`!(${FRIEND_ROOM_UP}) && Boolean(${GAME}.scene.getScene('base').edge)`, { timeoutMs: 60_000, what: `${who} at the rail` });

  const sam = await open('SAM', LAPTOP);
  await press(sam, 'Space');
  await sam.waitFor(sceneIs('base'), { what: 'a new game' });
  await sam.waitFor(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, { what: 'the starters' });
  await sam.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`, { what: 'the save' });
  await toTheBoard(sam);
  await press(sam, 'Space');
  const code = await sam.waitFor(FRIEND_ROOM_CODE, { what: 'the code' });
  await sleep(700);
  await sam.screenshot(`${out}/1-sam-made-a-room.png`);
  check((await foot(sam)) === "*LET'S GO* LEAVE", `alone in the room, SAM's buttons are ${await foot(sam)}`);
  await press(sam, 'Enter');
  await atTheRail(sam, 'SAM');
  check(await members(sam, code), 'SAM presses ENTER, alone in the room, and still has it');
  await press(sam, 'Escape');
  await sleep(600);
  await openFriendRoom(sam, { press: (key) => press(sam, key) });
  check((await sam.waitFor(FRIEND_ROOM_CODE, { what: 'the code again' })) === code, 'and it is there on the blocks to go back to');

  jo = await open('JO', DEVICES[phone]);
  await continueGame(jo, press);
  // Up to the board on the keys, and then by hand, as JO has no keys: a finger puts the
  // pad back, and the big OK on it is what opens the board JO is stood at.
  let ok = null;
  const thumb = async () => {
    await touchTap(jo, 6, 6);
    await sleep(400);
    ok = await jo.waitFor(`(() => { const box = document.querySelector('[data-key="Space"]')?.getBoundingClientRect(); return box?.width > 0 ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null; })()`, { what: 'the big OK' });
    await touchTap(jo, ok.x, ok.y);
  };
  await toTheBoard(jo, thumb);
  await sleep(400);
  // Typed where the finger is, as a person does it; the fourth letter sends it.
  await touchTap(jo, ...(await centreOf(jo, '.friend-line')));
  await sleep(200);
  for (const letter of code) {
    await jo.send('Input.insertText', { text: letter.toLowerCase() });
    await sleep(90);
  }
  await jo.waitFor(`[...document.querySelectorAll('.friend-room .friend-name')].some((name) => name.textContent === 'SAM')`, { what: 'SAM in the room' });
  await sleep(700);
  await jo.screenshot(`${out}/2-jo-is-in.png`);
  check((await foot(jo)) === "*LET'S GO* LEAVE", `just in, JO's buttons are ${await foot(jo)}`);
  await touchTap(jo, ok.x, ok.y);
  await sleep(1200);
  check(await members(jo, code), 'JO presses where the big OK was and is still in the room');
  if (await jo.evaluate(FRIEND_ROOM_UP)) {
    await touchTap(jo, ...(await centreOf(jo, '.friend-room .kit-press')));
  }
  await atTheRail(jo, 'JO');
  await sleep(900);
  await jo.screenshot(`${out}/3-jo-pressed-lets-go.png`);
  check(await members(jo, code), 'JO presses the big button, comes to the pit and is still in the room');

  await sam.send('Page.bringToFront');
  await sam.waitFor(`[...document.querySelectorAll('.friend-room .friend-name')].some((name) => name.textContent === 'JO')`, { what: 'JO in the room' });
  check((await foot(sam)) === "*LET'S GO* LEAVE", `with JO in, SAM's buttons are ${await foot(sam)}`);
  await press(sam, 'Enter');
  await atTheRail(sam, 'SAM');
  await sleep(900);
  await sam.screenshot(`${out}/4-sam-pressed-enter.png`);
  check(await members(sam, code), 'SAM presses ENTER and is still in the room');
} catch (error) {
  console.log(`FAULT ${error.stack}`);
  failed = true;
  await jo?.screenshot(`${out}/jo-when-it-stopped.png`).catch(() => {});
  console.log(await jo?.evaluate(`JSON.stringify(window.__escapeFromPalletTownGame__.scene.getScene('base').describeForTest?.() ?? null)`).catch(() => ''));
} finally {
  await browser.close();
}
if (failed) process.exitCode = 1;
