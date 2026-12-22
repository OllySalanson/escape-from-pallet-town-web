// Three raids running past the same Pokemon by the road (`src/game/world/stayingAway.ts`):
// beaten on the first, it is away on the second, and back for the third. Each raid
// is a real one on the same save - down from THE RAID ARENA's rim, out by a way out,
// the game closed and opened again - and each is photographed from the same spot.
//
//   node tools/playtest/roadsideAway.mjs <pixels test-mode build url> <out dir>
//        [--species=psyduck] [--at=162,171] [--insertion=greystone-vale-stepping-stones]
//        [--starter=Squirtle] [--level=20] [--phone=portrait|small] [--before]
//
// Stepped throughout. It is stood beside the Pokemon and beside the way out rather
// than walked there. `--before` is an older build, looked at and not judged.
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [url, outDir] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !outDir) throw new Error('usage: roadsideAway.mjs <pixels test-mode build url> <out dir> [--species=ID] [--at=X,Y] [--insertion=ID] [--starter=NAME] [--level=N] [--phone=portrait|small] [--before]');
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const species = option('species', 'psyduck');
const [atX, atY] = option('at', '162,171').split(',').map(Number);
const insertion = option('insertion', 'greystone-vale-stepping-stones');
const device = DEVICES[option('phone', '')];
const window = device ? { width: device.width, height: device.height } : { width: 1280, height: 720 };
mkdirSync(outDir, { recursive: true });

const WORLD = `${GAME}.scene.getScene('world')`;
const browser = await launchBrowser({ window });
const failures = [];
try {
  const page = await browser.openPage('about:blank');
  if (device) await emulateDevice(page, device);
  // By daylight, whatever hour it is here: at noon in whichever zone has it.
  const offset = ((12 - new Date().getUTCHours() + 36) % 24) - 12;
  await page.send('Emulation.setTimezoneOverride', { timezoneId: `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}` });
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let tries = 0; tries < 400; tries += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    await page.screenshot(`${outDir}/stopped.png`);
    throw new Error(`never saw ${what}, with ${JSON.stringify(await page.evaluate(`(() => { const g = ${GAME}; return { scenes: g.scene.getScenes(true).map((s) => s.scene.key), box: g.scene.getScene('base')?.dialogBox?.visible ? g.scene.getScene('base').dialogBox.textObject.text : null, title: g.scene.getScene('title')?.choice ?? null }; })()`))} up`);
  };
  const press = async (code, holdMs = 60) => {
    await page.keyDown(code);
    await wait(holdMs);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };
  const clearLines = async () => {
    for (let tries = 0; tries < 60 && (await page.evaluate(`${WORLD}.dialogBox.visible || Boolean(${WORLD}.cutscene)`)); tries += 1) {
      await press('Space');
      await wait(300);
    }
  };
  /** Stood on a tile, facing a way, with the partner put by. */
  const stand = (tile, facing) =>
    page.evaluate(`(() => { const w = ${WORLD}; const t = ${JSON.stringify(tile)}; const dy = w.player.y - w.currentTile.y * 16;
      w.targetTile = null; w.currentTile = { ...t }; w.setPlayerPosition(t.x * 16, t.y * 16 + dy); w.facing = ${JSON.stringify(facing)};
      w.partner?.tuckIn?.(); w.cameras.main.centerOn(w.player.x + 8, w.player.y + 16); })()`);
  const picture = async (name) => {
    // A key takes a phone out of touch play; a touch puts it back, as the phone would show it.
    if (device) await page.evaluate(`void window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
    await wait(400);
    await page.screenshot(`${outDir}/${name}.png`);
  };
  const open = async () => {
    await page.send('Page.navigate', { url });
    await page.waitFor(`document.readyState === 'complete'`);
  };

  await open();
  await page.evaluate('localStorage.clear()');
  await open();
  const driver = { press, click, until, wait, paused: true, insertion };
  let spot = null;
  for (const raid of [1, 2, 3]) {
    if (raid === 1) await deploy(page, url, { ...driver, starter: option('starter', 'Squirtle'), level: Number(option('level', '20')), missions: 6, raids: 8, owned: [16] });
    else await deploy(page, url, { ...driver, carryOn: true });
    await until(sceneIs('world'), 'the raid');
    await wait(600);
    await clearLines();
    const there = await page.evaluate(`(() => { const w = ${WORLD}; const e = w.currentMap.entities.find((each) => each.pokemon === ${JSON.stringify(species)} && Math.abs(each.position.x - ${atX}) + Math.abs(each.position.y - ${atY}) <= 3);
      if (!e) return null; const f = w.idleFigureOf(e.id)?.position ?? e.position;
      const beside = [[0, 1, 'up'], [-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down']].find(([dx, dy]) => !w.isBlocked({ x: f.x + dx, y: f.y + dy }));
      // For the picture, off to one side, so nobody stands in front of it.
      const aside = [[1, 1], [2, 0], [-1, 1], [-2, 0], [1, -1]].find(([dx, dy]) => !w.isBlocked({ x: f.x + dx, y: f.y + dy })) ?? beside;
      return { id: e.id, stands: !w.wasMet(e), aside: { x: f.x + aside[0], y: f.y + aside[1] }, stand: { x: f.x + beside[0], y: f.y + beside[1] }, face: beside[2] }; })()`);
    if (!there) throw new Error(`no ${species} by ${atX},${atY}`);
    spot ??= there;
    // Where it stands now, if it has moved a tile on its beat; where it stood, if it is away.
    const from = there.stands ? there : spot;
    await stand(from.aside, 'up');
    await wait(300);
    const away = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.stayingAway ?? []`);
    console.log(`raid ${raid}: ${species} ${there.stands ? 'is there' : 'is away'} (the save keeps ${JSON.stringify(away)})`);
    await picture(`raid-${raid}`);
    if (there.stands !== (raid !== 2)) failures.push(`raid ${raid}: it ${there.stands ? 'is there' : 'is away'}`);
    if (raid === 1) {
      await stand(from.stand, from.face);
      await wait(300);
      await press('Space');
      for (let tries = 0; tries < 60 && !(await page.evaluate(sceneIs('battle'))); tries += 1) {
        if (await page.evaluate(`${WORLD}.dialogBox.visible`)) await press('Space');
        await wait(200);
      }
      if (!(await page.evaluate(sceneIs('battle')))) throw new Error('it never fought');
      // The first thing on every menu is the way to win it: FIGHT, and the first move.
      for (let tries = 0; tries < 400 && (await page.evaluate(sceneIs('battle'))); tries += 1) {
        await press('Space');
        await wait(200);
      }
      await until(sceneIs('world'), 'the world after the fight');
      await wait(600);
      await clearLines();
      const met = await page.evaluate(`(${WORLD}.runSession.pokemonMet ?? []).includes(${JSON.stringify(there.id)})`);
      console.log(`raid 1: beaten, ${met}`);
      if (!met) throw new Error('it was not beaten');
    }
    // Out, by the nearest way that is open.
    const out = await page.evaluate(`(() => { const w = ${WORLD}; const { label, position } = w.nearestExitCue();
      const beside = [[0, 1, 'ArrowUp', 'up'], [-1, 0, 'ArrowRight', 'right'], [1, 0, 'ArrowLeft', 'left'], [0, -1, 'ArrowDown', 'down']].find(([dx, dy]) => !w.isBlocked({ x: position.x + dx, y: position.y + dy }));
      return { label, stand: { x: position.x + beside[0], y: position.y + beside[1] }, key: beside[2], face: beside[3] }; })()`);
    await stand(out.stand, out.face);
    await wait(300);
    await clearLines();
    await press(out.key, 200);
    await until(sceneIs('extraction'), 'the way out');
    // Through its report and home: a page closed on the report comes back to it.
    for (let tries = 0; tries < 60 && !(await page.evaluate(sceneIs('base'))); tries += 1) {
      await press('Space');
      await wait(400);
    }
    await until(sceneIs('base'), 'home');
    console.log(`raid ${raid}: out by ${out.label}`);
    await open();
  }
} finally {
  await browser.close();
}
if (failures.length > 0) console.log(failures.join('\n'));
process.exit(failures.length > 0 && !args.includes('--before') ? 1 : 0);
