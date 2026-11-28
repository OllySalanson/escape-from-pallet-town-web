// One mouse rule on every menu (the captain, 28 Nov 2026): hovering shows what
// a thing is, press-drag-release is the only mouse way to move or give it, a
// release leaves nothing picked up, and a click on its own moves nothing. THE
// CHEST was first (`chestPokemon.mjs`); this plays the raid's screens with a
// real mouse - Chrome's own input layer, press, eight moves held, release.
//
//   node tools/playtest/menuDrag.mjs <test-mode build url> <out dir> [--port=CDP port] [--window=WxH] [--screens=pack,...]
//
//   pack  - the raid Pack's squares: a click picks nothing up, a drag moves a
//           piece, the click after a drag is not eaten (B1), a right-click
//           brings no browser menu, TIDY stands clear of the squares (B2), the
//           CARRIED list keeps a whole row above its MORE strip (B3), and the
//           keys still take, carry and put back.
//
// It plays a test-mode build at its own speed (`?testmode=pixels`), because
// the menus' arming times are game time and a paused loop never lets them pass.
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [base, outDir = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
if (!base) {
  throw new Error('usage: menuDrag.mjs <test-mode build url> <out dir> [--port=N] [--window=WxH] [--screens=pack]');
}
const size = /^(\d+)x(\d+)$/.exec(option('window') ?? '1280x800');
const window = { width: Number(size[1]), height: Number(size[2]) };
const screens = new Set((option('screens') ?? 'pack').split(','));
const url = new URL(base);
if (!url.searchParams.has('testmode')) url.searchParams.set('testmode', 'pixels');
mkdirSync(outDir, { recursive: true });

const port = option('port');
const browser = port ? attachBrowser(Number(port), { window }) : await launchBrowser({ window });
const faults = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) faults.push(what);
};
try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url: url.href });
  const wait = sleep;
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate('localStorage.clear()');
  await page.send('Page.navigate', { url: url.href });
  const until = async (expression, what = expression) => {
    for (let guard = 0; guard < 600; guard += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code, holdMs = 60) => {
    await page.keyDown(code);
    if (holdMs > 0) await wait(holdMs);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };
  const shot = async (name) => {
    await wait(250);
    const path = `${outDir}/${name}.png`;
    await page.screenshot(path);
    console.log(`  ${path}`);
  };
  const world = `${GAME}.scene.getScene('world')`;
  const centre = (selector) =>
    page.evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; })()`);
  const mouse = (type, at, button = 'left') =>
    page.send('Input.dispatchMouseEvent', {
      type,
      x: at.x,
      y: at.y,
      button: at.buttons === 0 ? 'none' : button,
      buttons: at.buttons ?? (type === 'mousePressed' || type === 'mouseMoved' ? (button === 'right' ? 2 : 1) : 0),
      clickCount: type === 'mouseMoved' ? 0 : 1,
    });
  const hover = async (at) => {
    await mouse('mouseMoved', { ...at, buttons: 0 });
    await wait(150);
  };
  const clickAt = async (at, button = 'left') => {
    await mouse('mouseMoved', { ...at, buttons: 0 });
    await mouse('mousePressed', at, button);
    await mouse('mouseReleased', at, button);
    await wait(250);
  };
  /** Presses at one point, carries in eight steps to another, lets go there. */
  const dragBetween = async (from, to) => {
    await mouse('mouseMoved', { ...from, buttons: 0 });
    await mouse('mousePressed', from);
    for (let i = 1; i <= 8; i += 1) {
      await mouse('mouseMoved', { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 });
      await wait(30);
    }
    await mouse('mouseReleased', to);
    await wait(300);
  };
  const carried = () => page.evaluate(`document.querySelectorAll('#screens .px-grid-ghost, #screens .is-carried').length`);

  await deploy(page, url.href, {
    press,
    click,
    until,
    wait,
    starter: 'Bulbasaur',
    team: ['pikachu:12', 'eevee:11'],
    // Seven kinds and a disc: the tiles take two rows, and a disc's card is the
    // longest under them, which is where the squeeze showed (B2, B3).
    stash: ['oran-berry:3', 'potion:3', 'fire-stone:1', 'leftovers:1', 'sitrus-berry:2', 'great-ball:2', 'tm09-bullet-seed:1'],
    pack: ['oran-berry:3', 'potion:3', 'fire-stone:1', 'leftovers:1', 'sitrus-berry:2', 'great-ball:2', 'tm09-bullet-seed:1'],
  });
  await until(sceneIs('world'), 'the world');
  for (let guard = 0; guard < 12; guard += 1) {
    if (!(await page.evaluate(`${world}.dialogBox.visible`))) break;
    await press('Space');
    await wait(250);
  }
  const openBag = async () => {
    await press('KeyB');
    await until(`Boolean(document.querySelector('.bag-menu [data-grid="pack"]'))`, 'the pack');
    await wait(400);
  };
  const closeBag = async () => {
    await press('Escape');
    await until(`!document.querySelector('.bag-menu')`, 'the pack to close');
    await wait(200);
  };

  if (screens.has('pack')) {
    await openBag();
    const grid = '.bag-menu [data-grid="pack"]';
    const layout = () =>
      page.evaluate(`[...document.querySelectorAll('${grid} [data-grid-piece]')].map((b) => b.dataset.gridPiece + '@' + b.style.gridColumn + '/' + b.style.gridRow).sort().join(' | ')`);
    const pieces = await page.evaluate(`[...document.querySelectorAll('${grid} [data-grid-piece]')].map((b) => b.dataset.gridPiece)`);
    check(pieces.length >= 2, `the pack holds ${pieces.length} pieces to move`);
    await shot('pack-01-open');
    // B2: TIDY stands under the squares, not over them.
    const overlap = await page.evaluate(`(() => {
      const tidy = document.querySelector('.bag-menu [data-tidy]')?.getBoundingClientRect();
      const cells = document.querySelector('${grid} .px-grid-cells')?.getBoundingClientRect();
      return tidy && cells ? Math.round(cells.bottom - tidy.top) : null;
    })()`);
    check(overlap !== null && overlap <= 0, `TIDY stands clear of the squares (overlap ${overlap}px)`);
    // B3: with the disc's longer card up, a whole row of tiles stands above the
    // MORE strip, and the strip counts only what is under it.
    // The cursor on the disc, its long card up, and the list wheeled back to the top.
    await page.evaluate(`document.querySelector('.bag-menu [data-item="tm09-bullet-seed"]')?.focus()`);
    await wait(300);
    // The screen keeps the cursor's tile in view, so the list cannot be left
    // scrolled to the top under it; what is checked is the room that made a
    // scroll there cut the row: one whole row and the strip must always fit.
    const room = await page.evaluate(`(() => {
      const pane = document.querySelector('.bag-menu .px-item-tiles');
      const tile = pane.querySelector('.px-item-tile').getBoundingClientRect().height;
      return { pane: pane.clientHeight, needs: Math.ceil(tile + (13 * tile) / 43) };
    })()`);
    check(room.pane >= room.needs, `with the disc's card up the list holds a row and its MORE strip (${room.pane}px of ${room.needs})`);
    const tiles = await page.evaluate(`(() => {
      const pane = document.querySelector('.bag-menu .px-item-tiles');
      const all = [...pane.querySelectorAll('.px-item-tile')];
      const box = pane.getBoundingClientRect();
      const unit = all[0].getBoundingClientRect().height / 43;
      const top = Math.min(...all.map((tile) => tile.getBoundingClientRect().top));
      const row = all.filter((tile) => Math.abs(tile.getBoundingClientRect().top - top) < 1);
      const fold = box.bottom - (pane.dataset.more ? 13 * unit : 0);
      const counts = row.map((tile) => tile.querySelector('.px-item-tile-count')?.getBoundingClientRect().bottom ?? 0);
      return { kinds: all.length, perRow: row.length, more: pane.dataset.more ?? '', cut: counts.filter((bottom) => bottom > fold + 0.5).length };
    })()`);
    await shot('pack-01b-disc-card');
    check(tiles.cut === 0, `the top row's counts all stand above the MORE strip (${tiles.cut} cut)`);
    const hidden = Number(/^(\d+) MORE/.exec(tiles.more)?.[1] ?? 0);
    check(hidden <= tiles.kinds - tiles.perRow, `MORE counts what is under it: "${tiles.more}" of ${tiles.kinds} kinds, ${tiles.perRow} a row`);

    // A click picks nothing up.
    const before = await layout();
    const first = await centre(`${grid} [data-grid-piece="${pieces[0]}"]`);
    await clickAt(first);
    check((await carried()) === 0, 'a click on a piece picks nothing up');
    await clickAt(first);
    check((await layout()) === before, 'two clicks moved nothing');

    // A drag to the last square moves the piece there, and nothing stays carried.
    const lastSquare = await page.evaluate(`(() => { const cells = [...document.querySelectorAll('${grid} .px-grid-cells > i')]; const r = cells[cells.length - 1].getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    const free = await page.evaluate(`${world}.bag.layout().cellsUsed < ${world}.bag.layout().cellsTotal`);
    check(free, 'the pack has a free square to drag into');
    const small = pieces.find((piece) => piece.includes('oran-berry')) ?? pieces[0];
    const smallAt = await centre(`${grid} [data-grid-piece="${small}"]`);
    await dragBetween(smallAt, lastSquare);
    const afterDrag = await layout();
    check(afterDrag !== before, `a drag moved ${small}`);
    check((await carried()) === 0, 'after the drag nothing is carried');
    await shot('pack-02-dragged');

    // B1: the click after a drag is not saved up and eaten - so the next drag still takes.
    const other = await centre(`${grid} [data-grid-piece="${pieces.find((piece) => piece !== small)}"]`);
    await clickAt(other);
    check((await carried()) === 0, 'the click after a drag picks nothing up either');
    await dragBetween(await centre(`${grid} [data-grid-piece="${small}"]`), smallAt);
    check((await layout()) !== afterDrag, 'a second drag moves the piece back');
    check((await carried()) === 0, 'and leaves nothing carried');

    // Let go off the pack: put back.
    const away = await centre('.bag-menu .px-title');
    const settled = await layout();
    await dragBetween(await centre(`${grid} [data-grid-piece="${small}"]`), away);
    check((await carried()) === 0, 'a drag let go off the pack leaves nothing carried');
    check((await layout()) === settled, 'and the piece is back where it was');

    // A right-click on the pack is the game's, not the browser's.
    const menuStopped = await page.evaluate(`(() => {
      const piece = document.querySelector('${grid} [data-grid-piece]');
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
      piece.dispatchEvent(event);
      return event.defaultPrevented;
    })()`);
    check(menuStopped, 'a right-click on the pack opens no browser menu');

    // The keyboard is as it was: ENTER takes, an arrow carries, ENTER puts down.
    await page.evaluate(`document.querySelector('${grid} [data-grid-piece="${small}"]').focus()`);
    await wait(150);
    const keyBefore = await layout();
    await press('Enter');
    await wait(200);
    check((await carried()) > 0, 'ENTER picks the piece up');
    await press('ArrowLeft');
    await wait(150);
    check((await carried()) > 0, 'an arrow carries it');
    await press('Escape');
    await wait(250);
    check((await carried()) === 0 && (await layout()) === keyBefore, 'ESC puts it back where it was');
    await shot('pack-03-after');
    await closeBag();
  }
} finally {
  await browser.close();
}
if (faults.length > 0) {
  console.log(`\n${faults.length} failed:\n${faults.map((fault) => `  - ${fault}`).join('\n')}`);
  process.exit(1);
}
console.log('\nall passed');
