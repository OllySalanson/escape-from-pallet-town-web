// Pictures of switching in a double battle (PIKACHU and RATTATA out, PIDGEY and
// CATERPIE on the bench), at a desktop's size or a phone's, played by keys on the
// desktop and by touch on the phone. Every frame is taken on a paused loop.
//   node tools/playtest/doubleSwitchShots.mjs <dev url> <out dir> [--device=desktop|portrait|landscape] [--label=before]
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { launchBrowser, writeScreenshot } from './browser.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';
import { createHands, GAME } from './ai-player/game.mjs';

const [url, outDir, ...flags] = process.argv.slice(2);
const flag = (name) => flags.find((each) => each.startsWith(`--${name}=`))?.slice(name.length + 3);
const deviceName = flag('device') ?? 'desktop';
const device = DEVICES[deviceName];
const label = flag('label') ?? 'after';
mkdirSync(outDir, { recursive: true });
const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
try {
  const page = await browser.openPage(null);
  if (device.touch) await emulateDevice(page, device);
  await page.send('Page.navigate', { url: `${url}?testmode=pixels` });
  await page.waitFor(`${GAME}?.scene?.isActive('title')`, { timeoutMs: 90_000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await page.evaluate(`(async () => {
    const { Pokemon, PokemonParty } = await import('/src/game/pokemon/index.ts');
    const { getSpeciesById } = await import('/src/game/pokemon/species.ts');
    const { Bag, RAID_BAG_GRID } = await import('/src/game/items/index.ts');
    const make = (id, level) => new Pokemon(getSpeciesById(id), level);
    const party = [make('pikachu', 12), make('rattata', 10), make('pidgey', 11), make('caterpie', 9)];
    party[1].currentHp = 14;
    const bag = new Bag({ potion: 2 }, RAID_BAG_GRID);
    const trainer = { id: 'double-switch', name: 'MISTY', party: [make('staryu', 8), make('horsea', 8)], defeatText: 'Hm.', unitCount: 2 };
    ${GAME}.scene.getScene('title').scene.start('battle', { party: new PokemonParty(party), trainer, bag, returnScene: 'title' });
    return 0;
  })()`);
  const hands = createHands(page);
  // The entrance slides are on the scene's clock: step them right through.
  await hands.step(60);
  const look = async () => (await hands.settle(60)).scene.battle;
  const shot = async (name) => {
    await hands.step(12);
    // A line is typed out: wait for the whole of it.
    for (let i = 0; i < 40 && (await look()).message && !(await look()).message.complete; i += 1) await hands.step(3);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    const path = join(outDir, `${label}-${deviceName}-${name}.png`);
    writeScreenshot(path, data);
    console.log('shot', path);
  };
  /** OK on a row: a key on the desktop, a finger on the row on a phone. */
  const pick = async (pattern) => {
    const b = await look();
    const index = b.commands.findIndex((c) => pattern.test(c));
    if (index < 0) throw new Error(`no ${pattern} in ${JSON.stringify(b.commands)} (${b.mode})`);
    if (device.touch) {
      const point = await page.evaluate(`(() => { const sc = ${GAME}.scene.getScene('battle');
        const texts = sc.commandTexts.filter((t) => t.visible); const t = texts[${index}];
        const b = t.getBounds(); const cam = sc.cameras.main;
        const gx = (b.x + b.width / 2 - cam.worldView.x) * cam.zoom + cam.x;
        const gy = (b.y + b.height / 2 - cam.worldView.y) * cam.zoom + cam.y;
        const box = sc.game.canvas.getBoundingClientRect(); const sx = box.width / sc.scale.width, sy = box.height / sc.scale.height;
        return [box.left + gx * sx, box.top + gy * sy]; })()`);
      await hands.step(8);
      const before = JSON.stringify(await look());
      await touchTap(page, point[0], point[1], 80);
      await hands.step(3);
      if (JSON.stringify(await look()) === before) console.log('  the tap at', point, 'changed nothing');
      return;
    }
    await page.evaluate(`(() => { const sc = ${GAME}.scene.getScene('battle'); sc.selectedCommand = ${index}; sc.updateSelection(); return 0; })()`);
    await hands.beat();
    await hands.press('Space', 3);
  };
  for (let i = 0; i < 40 && (await look()).mode !== 'main'; i += 1) await hands.press('Space', 3);
  await shot('1-first-menu');
  // Whatever the first menu is, FIGHT for the left one so the right one is asked.
  await pick(/FIGHT/);
  await pick(/THUNDER|TACKLE|QUICK/);
  if ((await look()).mode === 'target') await pick(/./);
  await shot('2-the-right-one-asked');
  const now = await look();
  if (now.commands.some((c) => /POK/.test(c))) {
    await pick(/POK/);
    await shot('3-team-for-the-right-one');
    await pick(/PIDGEY/);
    for (let i = 0; i < 30; i += 1) {
      const b = await look();
      if (/come back!$/.test(b.message?.text ?? '')) {
        // The call back is a tween, and Phaser's tweens run on the wall clock:
        // let the loop run for it, then photograph the field it left.
        await page.evaluate(`${GAME}.resumeLoop()`);
        await new Promise((resolve) => setTimeout(resolve, 1200));
        await page.evaluate(`${GAME}.pauseLoop()`);
        await shot('4-come-back');
      }
      if (b.message?.text?.startsWith('Go!')) { await shot('5-go'); break; }
      if (b.mode === 'main') break;
      await hands.press('Space', 3);
    }
    for (let i = 0; i < 40 && (await look()).mode !== 'main'; i += 1) await hands.press('Space', 3);
    await shot('6-after-the-turn');
  }
} finally { await browser.close(); }
