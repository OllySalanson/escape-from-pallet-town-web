// Where a beaten hunter's bag lands (`WorldScene.hunterBagTile`): a save is
// deployed, the pack's nearest hunter is set beside the player to catch them,
// the fight is won on FIGHT and the first move (each of the hunter's Pokémon
// left one hit from fainting: the fight is not what is looked at), and the
// bag is photographed as it falls. The fresh-player playtest (2 Dec 2026)
// found it laid on the hunter's own tile, touching the player, read as
// dropped on the player's feet.
//
//   node tools/playtest/hunterBag.mjs <test-mode build url> <out dir> [--port=N] [--before] [--from=up|down|left|right]
//
// Stepped. `--from` is the side the hunter catches the player from (default:
// the first open one). With --before it photographs and prints without asserting.
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, deploy, deployOptions, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
if (!base || !out) throw new Error('usage: hunterBag.mjs <test-mode build url> <out dir> [--port=N] [--before]');
mkdirSync(out, { recursive: true });
const before = args.includes('--before');
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const window = { width: 1280, height: 800 };
const browser = option('port') ? attachBrowser(Number(option('port')), { window }) : await launchBrowser({ window });
const world = `${GAME}.scene.getScene('world')`;
const battle = `${GAME}.scene.getScene('battle')`;
let failed = false;

try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url: url.href });
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 900; i += 1) {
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
    await until(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`, `button "${text}"`);
    await wait(350);
  };
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);
  await page.send('Page.reload', {});
  await deploy(page, url.href, { press, click, until, wait, paused: true, ...deployOptions(args), raids: option('raids', '3') });
  await until(sceneIs('world'), 'the raid');
  for (let i = 0; i < 12 && (await page.evaluate(`${world}.dialogBox.visible`)); i += 1) {
    await press('Space');
    await wait(250);
  }
  // The pack out at once, and the nearest hunter beside the player, after them.
  await page.evaluate(`(() => { const w = ${world}; const s = w.runSession; s.plan = { ...s.plan, hunter: { ...s.plan.hunter, spawnDelayMs: 0 } }; s.stepsTaken = 99; })()`);
  await wait(400);
  const sides = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const order = option('from') ? [sides[option('from')]] : Object.values(sides);
  const caught = await page.evaluate(`(() => {
    const w = ${world}; const pack = w.runSession.hunterPacks.get(w.currentMap.id);
    const h = [...pack.hunters].sort((a, b) => Math.hypot(a.position.x - w.currentTile.x, a.position.y - w.currentTile.y) - Math.hypot(b.position.x - w.currentTile.x, b.position.y - w.currentTile.y))[0];
    for (const [dx, dy] of ${JSON.stringify(order)}) {
      const t = { x: w.currentTile.x + dx, y: w.currentTile.y + dy };
      if (w.isBlocked(t)) continue;
      Object.assign(h, { mode: 'chase', position: t, next: null, lastSeen: { ...w.currentTile } });
      return { id: h.id, name: h.rivalId, at: t, player: { ...w.currentTile } };
    }
    return null;
  })()`);
  if (!caught) throw new Error('no open side for the hunter to catch the player from');
  console.log(`caught by ${caught.name} from ${JSON.stringify(caught.at)}, the player on ${JSON.stringify(caught.player)}`);
  for (let i = 0; i < 80 && !(await page.evaluate(sceneIs('battle'))); i += 1) {
    if (await page.evaluate(`${world}.dialogBox.visible`)) await press('Space');
    await wait(200);
  }
  await until(sceneIs('battle'), 'the hunter fight');
  // FIGHT, the first move, and every line read on, until the fight is over.
  // The fight is not what is being looked at: whoever the hunter sends out is
  // left one hit from fainting, so it is won the same way every time.
  for (let i = 0; i < 400 && (await page.evaluate(sceneIs('battle'))); i += 1) {
    await page.evaluate(`(() => { const b = ${battle}; if (b.mode === 'main' && b.state?.enemy && b.state.enemy.currentHp > 1) b.state.enemy.currentHp = 1; })()`);
    await press('Space');
    await wait(200);
  }
  await until(`${GAME}.scene.isActive('world') && !${world}.isWarping`, 'back in the raid');
  for (let i = 0; i < 20 && (await page.evaluate(`${world}.dialogBox.visible`)); i += 1) {
    await press('Space');
    await wait(250);
  }
  await wait(1500);
  const where = await page.evaluate(`(() => { const w = ${world}; const bag = Object.values(w.runSession.trainerBags ?? {}).find((b) => b && b.id.includes(${JSON.stringify(caught.id)})); return { player: w.currentTile, bag: bag?.position ?? null }; })()`);
  console.log(`the bag lies on ${JSON.stringify(where.bag)}, the player on ${JSON.stringify(where.player)}`);
  await page.screenshot(`${out}/${before ? 'before' : 'after'}-hunter-bag.png`);
  if (!before && where.bag) {
    const away = Math.abs(where.bag.x - where.player.x) + Math.abs(where.bag.y - where.player.y);
    const ok = away >= 2;
    console.log(`${ok ? 'ok  ' : 'FAIL'} the bag lies a step beyond the hunter, not touching the player (${away} steps)`);
    failed = !ok;
  }
} finally {
  await browser.close();
}
if (failed) process.exit(1);
