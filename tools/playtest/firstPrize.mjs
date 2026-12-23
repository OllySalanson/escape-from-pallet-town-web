// What a new save's first raid lays past the mission's thing, and whether the
// next raid has it in hand (`OPENING_STAKE`, `src/game/world/raidStake.ts`): a
// first raid with JOY's MEDICINE BAG lifted and the ride called, the prize
// glinting past it, taken, the raid walked out of, and the second raid's pack.
// Prints what the pack held each time it was packed.
//
//   node tools/playtest/firstPrize.mjs <pixels test-mode build url> <out dir> <name> [--phone=portrait|small]
//
// The player is stood beside each thing and steps on to it, so no walk is
// played here: `firstRaid.mjs --catch --greedy` walks the whole raid.
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out, name] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !out || !name) throw new Error('usage: firstPrize.mjs <url> <out dir> <name> [--phone=portrait|small]');
const phoneName = args.find((arg) => arg.startsWith('--phone='))?.slice('--phone='.length);
const phone = phoneName ? DEVICES[phoneName] : undefined;
if (phoneName && !phone) throw new Error(`no phone called ${phoneName}: ${Object.keys(DEVICES).join(', ')}`);
mkdirSync(out, { recursive: true });
const W = `${GAME}.scene.getScene('world')`;
const B = `${GAME}.scene.getScene('battle')`;

const browser = await launchBrowser({ window: phone ? { width: phone.width, height: phone.height } : { width: 1280, height: 720 } });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  // Midday wherever this is run, so the clock is the plain one: no NIGHT or DAWN beside it.
  const ahead = 12 - new Date().getUTCHours();
  await page.send('Emulation.setTimezoneOverride', { timezoneId: `Etc/GMT${ahead > 0 ? '-' : '+'}${Math.abs(ahead)}` });
  const wait = (ms, frame = 100) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / frame))}, ${frame})`);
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
  const shot = async (what) => {
    // A key press takes a phone out of touch play; a touch puts it back, as the phone would show it.
    if (phone) {
      await touchTap(page, 2, 2);
      await wait(100);
    }
    await page.screenshot(`${out}/${name}-${what}.png`);
  };
  const busy = `${W}.dialogBox.visible || Boolean(${W}.cutscene) || Boolean(${W}.arrival) || Boolean(${W}.rideGlance)`;
  /** Whoever catches the player is beaten: a first raid is chased the moment the bag is lifted. */
  const fightThrough = async () => {
    if (!(await page.evaluate(sceneIs('battle')))) return;
    console.log('caught by a hunter, and fighting it out');
    for (let i = 0; i < 400 && (await page.evaluate(sceneIs('battle'))); i += 1) {
      await page.evaluate(`(() => { const b = ${B}; if (b?.state?.enemy?.currentHp > 1) b.state = { ...b.state, enemy: { ...b.state.enemy, currentHp: 1 } }; })()`);
      await press('Space');
      await wait(300);
    }
    await until(sceneIs('world'), 'the raid after the fight');
  };
  const readThrough = async () => {
    for (let quiet = 0, i = 0; i < 160 && quiet < 4; i += 1) {
      await fightThrough();
      if (await page.evaluate(busy)) {
        quiet = 0;
        const line = await page.evaluate(`${W}.dialogBox.visible ? ${W}.dialogBox.textObject.text.replace(/\\s*\\n\\s*/g, ' ') : ''`);
        if (line) lines.add(line);
        await press('Space');
      } else quiet += 1;
      await wait(300);
    }
  };
  const lines = new Set();
  const pack = () => page.evaluate(`Object.fromEntries(['potion', 'super-potion', 'poke-ball', 'medicine-bag', 'money'].map((id) => [id, ${W}.bag.count(id)]).filter(([, held]) => held > 0))`);
  const bank = () => page.evaluate(`(() => { const s = JSON.parse(localStorage.getItem('${SAVE_KEY}')); return { money: s.stash.money ?? null, potions: s.stash.items?.potion ?? 0 }; })()`);
  const BESIDE = [[0, 1, 'ArrowUp'], [-1, 0, 'ArrowRight'], [1, 0, 'ArrowLeft'], [0, -1, 'ArrowDown']];
  /** A few steps off, so the thing is seen and not stood on. */
  const A_FEW_STEPS_OFF = [[-3, 1, 'ArrowRight'], [3, 1, 'ArrowLeft'], [-3, 0, 'ArrowRight'], [3, 0, 'ArrowLeft'], [-2, 2, 'ArrowUp'], [2, 2, 'ArrowUp'], [0, 3, 'ArrowUp'], [-3, -1, 'ArrowRight'], [3, -1, 'ArrowLeft']];
  /** Stands the player on the first free tile of `ways` from `at`, and says the key that steps on to it. */
  const standBeside = (at, ways = BESIDE) =>
    page.evaluate(`(() => { const w = ${W}; const at = ${JSON.stringify(at)}; const off = w.player.y - w.currentTile.y * 16;
      for (const [dx, dy, key] of ${JSON.stringify(ways)}) {
        const t = { x: at.x + dx, y: at.y + dy };
        if (w.isBlocked(t)) continue;
        w.currentTile = t; w.targetTile = null; w.setPlayerPosition(t.x * 16, t.y * 16 + off);
        w.partner?.standAt?.({ tile: t, facing: 'up', out: false }); w.cameras.main.centerOn(w.player.x, w.player.y);
        return key;
      }
      return null; })()`);
  const piece = (test) => page.evaluate(`(() => { const p = (${W}.runSession.plan.loot[${W}.currentMap.id] ?? []).find((each) => ${test}); return p ? { id: p.id, itemId: p.itemId, quantity: p.quantity, ...p.position } : null; })()`);
  const take = async (thing) => {
    const key = await standBeside(thing);
    if (!key) throw new Error(`nowhere to stand beside ${JSON.stringify(thing)}`);
    await wait(300);
    for (let i = 0; i < 24 && !(await page.evaluate(`${W}.collectedLootIds.has(${JSON.stringify(thing.id)})`)); i += 1) {
      await fightThrough();
      if (await page.evaluate(`${W}.dialogBox?.visible === true`)) await press('Space');
      else await press(key);
      await wait(300);
    }
    if (!(await page.evaluate(`${W}.collectedLootIds.has(${JSON.stringify(thing.id)})`))) throw new Error(`never picked up the ${thing.itemId}`);
  };

  await page.send('Page.navigate', { url: base });
  await page.waitFor(`typeof localStorage !== 'undefined' && document.readyState === 'complete'`, { timeoutMs: 120_000 });
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url: base });
  await page.waitFor(`document.readyState === 'complete'`, { timeoutMs: 120_000 });
  // No mission home yet, so the cloud is over the vale and the ride waits for the bag, as on a new player's own first raid.
  await deploy(page, base, { press, click, until, wait, paused: true, missions: 0, errands: ['medicine-bag'] });
  await until(sceneIs('world'), 'the raid');
  await readThrough();
  console.log('raid 1 packed:', JSON.stringify(await pack()));
  // The mission's own piece: the map may lay another by the same name.
  const bag = await piece(`each.id === 'errand-medicine-bag'`);
  const stake = await piece(`each.id.endsWith('/stake')`);
  console.log('the bag:', JSON.stringify(bag), 'past it lies:', JSON.stringify(stake));
  if (!bag || !stake) throw new Error('no bag, or nothing laid past it');
  console.log('squares from the bag to it:', Math.abs(bag.x - stake.x) + Math.abs(bag.y - stake.y));
  await take(bag);
  await readThrough();
  console.log('lifted it:', JSON.stringify(await pack()), 'ride called:', await page.evaluate(`${W}.runSession.missionRideCalled === true`));
  await until(`${W}.runSession.missionRideCalled === true`, 'the ride called', 100);
  await readThrough();
  await standBeside(stake, A_FEW_STEPS_OFF);
  await wait(900);
  await shot('glints');
  await take(stake);
  await wait(400);
  const said = await page.evaluate(`${W}.dialogBox.visible ? ${W}.dialogBox.shownText : null`);
  console.log('taking it says:', JSON.stringify(said));
  await wait(900);
  await shot('taken');
  await readThrough();

  // Out, by the way out that is open.
  const exit = await page.evaluate(`(() => { const at = ${W}.nearestExitCue()?.position; return at ? { id: 'exit', x: at.x, y: at.y } : null; })()`);
  const key = await standBeside(exit);
  for (let i = 0; i < 40 && !(await page.evaluate(sceneIs('extraction'))); i += 1) {
    await fightThrough();
    if (await page.evaluate(`${W}.dialogBox?.visible === true`)) await press('Space');
    else await press(key);
    await wait(300);
  }
  await until(sceneIs('extraction'), 'the result');
  await wait(7000);
  await shot('home');
  console.log('at base:', JSON.stringify(await bank()));

  // Off the card and home, as a player goes: a page closed on it comes back to it (`run/resultKept.ts`).
  for (let i = 0; i < 40 && !(await page.evaluate(sceneIs('base'))); i += 1) {
    await press('Space');
    await wait(500);
  }
  await until(sceneIs('base'), 'the hall');

  // On again: the second raid, with whatever packed itself.
  await page.evaluate(`(() => { const s = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = s.raidProgress;
    p.errands = p.errands.map((each) => each.id === 'medicine-bag' ? { ...each, status: 'completed' } : each); p.cloudEarned = 1; p.cloudLifted = 1;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(s)); })()`);
  await page.send('Page.navigate', { url: base });
  await page.waitFor(`document.readyState === 'complete'`, { timeoutMs: 120_000 });
  await deploy(page, base, { press, click, until, wait, paused: true, carryOn: true });
  await until(sceneIs('world'), 'the second raid');
  await readThrough();
  console.log('raid 2 packed:', JSON.stringify(await pack()), 'and lays:', JSON.stringify(await piece(`each.id.endsWith('/stake')`)));
  await press('KeyB');
  await wait(1500);
  await shot('next-pack');
  for (const line of lines) console.log('  said:', line);
} finally {
  await browser.close();
}
