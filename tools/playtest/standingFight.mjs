// Walks up to a Pokemon standing in the vale and presses SPACE, as a new player
// on a phone did to THE WIDE WATER's FARFETCH'D (22 Dec 2026): "Farf farf!" was
// all it ever said, three steps from a PSYDUCK that fought. It cries, and then it
// fights, with a ball to throw (`world/aloneInTheWild.test.ts`).
//
//   node tools/playtest/standingFight.mjs <url of a test-mode build> <out dir>
//        [--species=farfetchd] [--at=164,171] [--level=3] [--insertion=greystone-vale-stepping-stones]
//        [--phone=portrait|small | --window=WxH]
//
// Stepped throughout. It is stood beside the Pokemon rather than walked there.
import { mkdirSync } from 'node:fs';
import { launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [base, outDir] = args.filter((arg) => !arg.startsWith('--'));
if (!base || !outDir) throw new Error('usage: standingFight.mjs <url of a test-mode build> <out dir> [--species=ID] [--at=X,Y] [--level=N] [--insertion=ID] [--phone=NAME | --window=WxH]');
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const species = option('species', 'farfetchd');
/** The level it should be met at. */
const metAt = Number(option('level', '3'));
const [atX, atY] = option('at', '164,171').split(',').map(Number);
const device = DEVICES[option('phone', '')];
const sized = option('window', '')?.split('x').map(Number);
const window = device ? { width: device.width, height: device.height } : sized.length === 2 ? { width: sized[0], height: sized[1] } : PIXEL_WINDOW;
mkdirSync(outDir, { recursive: true });

const WORLD = `${GAME}.scene.getScene('world')`;
const browser = await launchBrowser({ window });
let failed = false;
const promise = (kept, what) => {
  console.log(`${kept ? 'PASS' : 'FAIL'}: ${what}`);
  failed ||= !kept;
};
try {
  const page = await browser.openPage('about:blank');
  if (device) await emulateDevice(page, device);
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let tries = 0; tries < 300; tries += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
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
  const line = () => page.evaluate(`(() => { const box = ${WORLD}.dialogBox; return box?.visible ? { text: box.textObject.text, done: box.isCurrentMessageComplete } : null; })()`);
  const clearLines = async () => {
    for (let tries = 0; tries < 40 && (await line()) !== null; tries += 1) {
      await press('Space');
      await wait(300);
    }
  };
  await page.send('Page.navigate', { url: base });
  await page.waitFor(`document.readyState === 'complete'`);
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url: base });
  await page.waitFor(`document.readyState === 'complete'`);
  await deploy(page, base, { press, click, until, wait, paused: true, insertion: option('insertion', 'greystone-vale-stepping-stones'), starter: 'Squirtle', level: 9, pack: ['poke-ball:5'] });
  await until(sceneIs('world'), 'the raid');
  await wait(600);
  await clearLines();

  const figure = await page.evaluate(`(() => { const w = ${WORLD}; const e = w.currentMap.entities.find((each) => each.pokemon === ${JSON.stringify(species)} && Math.abs(each.position.x - ${atX}) + Math.abs(each.position.y - ${atY}) <= 2);
    if (!e) return null; const f = w.idleFigureOf(e.id)?.position ?? e.position;
    const beside = [[0, 1, 'up'], [-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down']].find(([dx, dy]) => !w.isBlocked({ x: f.x + dx, y: f.y + dy }));
    return beside ? { id: e.id, x: f.x, y: f.y, stand: { x: f.x + beside[0], y: f.y + beside[1] }, face: beside[2] } : null; })()`);
  if (!figure) throw new Error(`no ${species} by ${atX},${atY} with room beside it`);
  await page.evaluate(`(() => { const w = ${WORLD}; const t = ${JSON.stringify(figure.stand)}; const dy = w.player.y - w.currentTile.y * 16;
    w.targetTile = null; w.currentTile = { ...t }; w.setPlayerPosition(t.x * 16, t.y * 16 + dy); w.facing = ${JSON.stringify(figure.face)};
    w.partner?.tuckIn?.(); w.cameras.main.centerOn(w.player.x + 8, w.player.y + 16); })()`);
  await wait(300);
  await page.screenshot(`${outDir}/1-beside-it.png`);
  await press('Space');
  for (let tries = 0; tries < 40 && !(await line())?.done; tries += 1) await wait(100);
  const cry = (await line())?.text ?? null;
  console.log(`it says: ${JSON.stringify(cry)}`);
  await page.screenshot(`${outDir}/2-its-cry.png`);
  await clearLines();
  for (let tries = 0; tries < 30 && !(await page.evaluate(sceneIs('battle'))); tries += 1) await wait(100);
  const fought = await page.evaluate(sceneIs('battle'));
  promise(fought, 'after its cry, it fights');
  if (!fought) {
    await page.screenshot(`${outDir}/3-the-fight.png`);
  } else {
    const battle = () => page.evaluate(`${GAME}.describe().scene.battle ?? null`);
    for (let tries = 0; tries < 80; tries += 1) {
      const view = await battle();
      if (view?.mode === 'main' && view.commands?.length > 0) break;
      if (view?.message?.complete) await press('Space');
      await wait(300);
    }
    const foe = await page.evaluate(`(() => { const s = ${GAME}.scene.getScene('battle').state; return { name: s.enemy.pokemon.name, level: s.enemy.pokemon.level, trainer: Boolean(s.trainer) }; })()`);
    console.log(`the fight: ${JSON.stringify(foe)}, ${JSON.stringify((await battle())?.commands)}`);
    promise(foe.level === metAt && !foe.trainer, `a wild one at level ${metAt}, which a ball can be thrown at: ${foe.name} Lv ${foe.level}`);
    await page.screenshot(`${outDir}/3-the-fight.png`);
  }
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
