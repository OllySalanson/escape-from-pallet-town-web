// Walks through the door of each keeper's room and holds that the room says its
// name on FireRed's map-name board on the way in, as the harbour says its own
// (`BaseScene`, `base/placeNameSign.ts`; the cynic's row 31: a small room stood
// in a black field with nothing to say where you were). It photographs each
// room with its board up, and fails loudly when one says nothing.
//
//   node tools/playtest/roomName.mjs <test-mode build url> <out dir> [--window=1280x800] [--port=CDP port]
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [width, height] = (option('window') ?? '1280x800').split('x').map(Number);
const ROOMS = ['oaks-lab', 'pokemon-centre', 'brocks-workshop', 'bills-cottage'];
mkdirSync(out, { recursive: true });

const browser = option('port') ? attachBrowser(Number(option('port')), { window: { width, height } }) : await launchBrowser({ window: { width, height } });
try {
  const address = `${url}?testmode=pixels`;
  const page = await browser.openPage(address);
  const press = async (code) => {
    await page.tap(code);
    await sleep(220);
  };
  await page.waitFor(sceneIs('title'));
  // From nothing: a browser it attached to keeps the last run's save.
  if (await page.evaluate(`localStorage.length > 0`)) {
    await page.evaluate(`localStorage.clear()`);
    await page.send('Page.navigate', { url: address });
    await page.waitFor(sceneIs('title'));
  }
  await press('Space');
  await page.waitFor(sceneIs('base'));
  await page.waitFor(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.("bulbasaur") === true`);
  await page.waitFor(`${sceneIs('base')} && ${GAME}.scene.getScene('base').room === null`, { what: 'the yard' });
  await sleep(600);

  for (const id of ROOMS) {
    // Walk to the door and through it, by the shortest way the yard allows.
    const door = await page.evaluate(`${GAME}.scene.getScene('base').doors.find((d) => d.id === ${JSON.stringify(id)}).tiles`);
    for (let guard = 0; guard < 240; guard += 1) {
      if (await page.evaluate(`${GAME}.scene.getScene('base').room?.id === ${JSON.stringify(id)}`)) break;
      const key = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); if (!b.sys.isActive() || b.leaving || b.room) return null;
        const goals = ${JSON.stringify(door)}; const c = b.collision, H = c.length, W = c[0].length, s = b.currentTile, idx = (x, y) => y * W + x;
        const at = (x, y) => goals.some((g) => g.x === x && g.y === y);
        const prev = new Map([[idx(s.x, s.y), null]]); const q = [[s.x, s.y]]; let found = null;
        while (q.length) { const [x, y] = q.shift(); if (at(x, y)) { found = [x, y]; break; }
          for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(idx(nx, ny)) || (!at(nx, ny) && b.isBlocked({ x: nx, y: ny }))) continue;
            prev.set(idx(nx, ny), [x, y, k]); q.push([nx, ny]); } }
        if (!found) return null;
        let cur = found, key = null; for (;;) { const p = prev.get(idx(cur[0], cur[1])); if (!p) break; key = p[2]; cur = [p[0], p[1]]; } return key; })()`);
      if (key) await press(key);
      else await sleep(150);
    }
    if (!(await page.evaluate(`${GAME}.scene.getScene('base').room?.id === ${JSON.stringify(id)}`))) {
      await page.screenshot(`${out}/${id}-not-reached.png`);
      const where = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return JSON.stringify({ active: b.sys.isActive(), room: b.room?.id ?? null, tile: b.currentTile, hint: b.momentLine, scenes: ${GAME}.scene.getScenes(true).map((s) => s.scene.key) }); })()`);
      throw new Error(`roomName: never got into ${id}: ${where}`);
    }
    await sleep(400);
    const board = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); const sign = b.placeSign; return { said: sign && sign.rect() ? sign.text.text : null, named: b.room.name.toUpperCase() }; })()`);
    await page.screenshot(`${out}/${id}.png`);
    console.log(`${id}: the board says ${JSON.stringify(board.said)}`);
    if (board.said !== board.named) throw new Error(`roomName: walking into ${id} the board says ${JSON.stringify(board.said)}, not ${board.named}`);
    // Back out to the yard, down off the mat.
    for (let guard = 0; guard < 20; guard += 1) {
      if (await page.evaluate(`${GAME}.scene.getScene('base').sys.isActive() && ${GAME}.scene.getScene('base').room === null`)) break;
      await press('ArrowDown');
    }
    await page.waitFor(`${sceneIs('base')} && ${GAME}.scene.getScene('base').room === null`, { what: `the yard after ${id}` });
    await sleep(400);
  }
  console.log('roomName: every room says its name on the way in');
} finally {
  await browser.close();
}
