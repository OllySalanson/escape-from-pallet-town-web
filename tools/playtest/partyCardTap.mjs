// A Potion's target in a fight chosen by a tap on the Pokémon's card, as Amira
// chose it (usability test, 15 Dec 2026): three thumbs on CHARMANDER's card at
// 5 HP against BLUE, ITEM then POTION, and nothing happened, because only the
// name - a strip a few pixels high - took the pointer.
//
// Deploys a new save with CHARMANDER and a PIDGEY, both hurt, starts a wild
// fight, opens ITEM and chooses the POTION, then touches CHARMANDER's card on
// its picture, clear of the name, with a real touch (or a mouse click in a
// window), and reports whether the Potion was used on it. Exits 1 if not.
//
//   node tools/playtest/partyCardTap.mjs <test-mode build url> <out dir> [--device=portrait|window]
//
// `--device=window` is a 1280x720 laptop window clicked with the mouse; any
// other name is a `phone.mjs` device, touched.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out) throw new Error('usage: partyCardTap.mjs <test-mode build url> <out dir> [--device=portrait|window]');
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const deviceName = option('device') ?? 'portrait';
const device = deviceName === 'window' ? null : DEVICES[deviceName];
if (deviceName !== 'window' && !device) throw new Error(`unknown device ${deviceName}`);
mkdirSync(out, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const SLOW_MS = 60_000;
const WORLD = `${GAME}.scene.getScene('world')`;
const BATTLE = `${GAME}.scene.getScene('battle')`;
/** Where on a card the thumb lands: on the Pokémon's picture, in the card's own pixels (`PARTY_SLOT_PARTS.icon`). */
const ON_THE_PICTURE = { x: 20, y: 30 };

const browser = await launchBrowser({ window: device ? { width: device.width, height: device.height } : { width: 1280, height: 720 } });
const page = await browser.openPage(device ? null : url.href);
if (device) {
  await emulateDevice(page, device);
  await page.send('Page.navigate', { url: url.href });
}
const press = async (code, settle = 300) => {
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
const shot = (name) => page.screenshot(join(out, `${deviceName}-${name}.png`));
const read = () =>
  page.evaluate(`(() => { const b = ${BATTLE}; return { mode: b.mode, item: b.pendingItem?.id ?? b.pendingItem?.itemId ?? null, hp: b.party.pokemon.map((p) => p.currentHp), line: b.dialog?.visible ? b.dialog.shownText.replace(/\\s+/g, ' ').trim() : null }; })()`);
/** The row whose words start with `word`, chosen as OK on it chooses it: only the card's touch is what is tried. */
const choose = (word) =>
  page.evaluate(`(() => { const b = ${BATTLE}; const at = b.describeForTest().commands.findIndex((c) => c.toUpperCase().startsWith(${JSON.stringify(word)})); if (at < 0) return false; b.selectedCommand = at; b.updateSelection(); b.confirm(false); return true; })()`);
/** Where a point of a party card is on the page, and where its name is. */
const onCard = (index, point) =>
  page.evaluate(`(() => {
    const b = ${BATTLE};
    const slot = b.partySlotRects[${index}];
    const name = b.commandTexts[${index}];
    const matrix = name.parentContainer.getWorldTransformMatrix();
    const at = matrix.transformPoint(slot.x + ${point.x}, slot.y + ${point.y});
    const cam = b.cameras.main;
    const canvas = ${GAME}.canvas.getBoundingClientRect();
    const scale = canvas.width / ${GAME}.scale.width;
    const page = (x, y) => ({ x: canvas.left + (x - cam.scrollX) * cam.zoom * scale, y: canvas.top + (y - cam.scrollY) * cam.zoom * scale });
    const bounds = name.getBounds();
    return { tap: page(at.x, at.y), name: { ...page(bounds.left, bounds.top), bottom: page(bounds.right, bounds.bottom).y, right: page(bounds.right, bounds.bottom).x } };
  })()`);

let failed = false;
try {
  await page.waitFor(sceneIs('title'), { timeoutMs: SLOW_MS });
  await page.evaluate(`localStorage.removeItem('${SAVE_KEY}')`);
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: SLOW_MS });
  const kinds = ['potion:2', 'poke-ball:3'];
  await deploy(page, url.href, {
    press: (code) => press(code, 220),
    click,
    until,
    wait: sleep,
    starter: 'Charmander',
    level: '5',
    team: ['pidgey:2'],
    stash: kinds,
    pack: kinds,
  });
  await until(sceneIs('world'), 'the raid');
  await sleep(1500);
  for (let box = 0; box < 10 && (await page.evaluate(`${WORLD}.dialogBox.visible`)); box += 1) {
    await press('Space', 500);
  }
  // CHARMANDER at 5 HP, as Amira's was, and PIDGEY hurt beside it.
  await page.evaluate(`(() => { const party = ${WORLD}.party.pokemon; party[0].currentHp = 5; party[1].currentHp = 7; })()`);
  await page.evaluate(`${WORLD}.transitionToBattle({ wild: { speciesId: 'rattata', level: 2, shiny: false }, teachingBattle: false })`);
  await until(sceneIs('battle'), 'the battle');
  await sleep(1200);
  for (let k = 0; k < 30 && (await read()).mode !== 'main'; k += 1) {
    await press('Space', 500);
  }
  if ((await read()).mode !== 'main') throw new Error('never reached the commands');
  // The panel takes no press for a moment after it comes up (`RELEASE_ARMING_MS`).
  await sleep(800);
  if (device) {
    // Keys put a phone out of touch play: a touch at the top of the page puts it back, and its pad up.
    await touchTap(page, device.width / 2, 4);
    await sleep(1200);
  }
  await choose('ITEM');
  await sleep(800);
  await until(`${BATTLE}.mode === 'items'`, 'the bag');
  await choose('POTION');
  await sleep(800);
  const chosen = await read();
  console.log(`the potion chosen: ${JSON.stringify(chosen)}`);
  if (chosen.mode !== 'party') throw new Error('POTION did not open the party');
  const card = await onCard(0, ON_THE_PICTURE);
  console.log(`CHARMANDER's card touched at ${JSON.stringify(card.tap)}, its name drawn ${JSON.stringify(card.name)}`);
  if (card.tap.y >= card.name.y && card.tap.y <= card.name.bottom && card.tap.x >= card.name.x && card.tap.x <= card.name.right) {
    throw new Error('the touch would land on the name, not the card');
  }
  await shot('1-potion-on-whom');
  if (device) {
    await touchTap(page, card.tap.x, card.tap.y);
  } else {
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: card.tap.x, y: card.tap.y });
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: card.tap.x, y: card.tap.y, button: 'left', clickCount: 1 });
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: card.tap.x, y: card.tap.y, button: 'left', clickCount: 1 });
  }
  await sleep(1000);
  const after = await read();
  console.log(`after the touch on the card: ${JSON.stringify(after)}`);
  await shot('2-after-the-touch');
  const healed = after.hp[0] > chosen.hp[0] || /CHARMANDER's HP was restored/i.test(after.line ?? '');
  console.log(healed ? 'ok: the Potion went to CHARMANDER' : 'FAULT: the touch on the card did nothing');
  failed = !healed;
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
