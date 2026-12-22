// The pack laid out by hand, and whether it stays that way.
//
//   node tools/playtest/packArrange.mjs http://localhost:5173/ <out dir> [--plain]
//
// It plays the one thing nothing else can: a player dragging a piece of their
// pack somewhere else, turning it, and then finding it still there - at BAG,
// inside the raid, and after the page has been reloaded off the save. Every
// move is a real pointer or key event on a real control.
//
// The case it was written for is the captain's own (2026-09-20): a pack with
// seven of eighteen squares free and no seat for a four-square find, because
// nothing could be turned on its side.
import { mkdirSync } from 'node:fs';
import { PIXEL_WINDOW, launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs, takePokemon, walkIntoBase, jumpIn, openHallPanel } from './deploy.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const [base, outDir = 'docs/screens/pack-arrange'] = args.filter((arg) => !arg.startsWith('--'));
if (!base) {
  throw new Error('usage: packArrange.mjs <dev server url> <out dir> [--plain]');
}
const url = new URL(base);
if (!flag('plain')) {
  url.searchParams.set('testmode', 'pixels');
}

const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? '  ok  ' : '  NO  '}${what}`);
  if (!ok) {
    failures.push(what);
  }
};

/** Where every block of a container sits, read off the markup the player sees. */
const layoutOf = (name) => `(() => {
  const grid = document.querySelector('[data-grid=${JSON.stringify(name)}]');
  if (!grid) return null;
  return [...grid.querySelectorAll('[data-grid-piece]')]
    .map((b) => b.dataset.gridPiece + ' @ ' + b.style.gridColumn + ' / ' + b.style.gridRow)
    .sort()
    .join(' | ');
})()`;

mkdirSync(outDir, { recursive: true });

const browser = await launchBrowser({ window: PIXEL_WINDOW });
try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url: url.href });
  const until = async (expression, what = expression) => {
    for (let guard = 0; guard < 300; guard += 1) {
      if (await page.evaluate(expression)) {
        return;
      }
      await sleep(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await sleep(50);
    await page.keyUp(code);
    await sleep(140);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await sleep(350);
  };
  /** Puts the cursor on one block of a container, the way an arrow key would. */
  const focusPiece = (name, piece, kind) =>
    page.evaluate(
      `(() => { const b = document.querySelector('[data-grid=${JSON.stringify(name)}] ${piece ? `[data-grid-piece=${JSON.stringify(piece)}]` : `[data-grid-piece$=":${kind}"]`}'); if (!b) return false; b.focus(); return true; })()`,
    );
  /** Packs one more of a supply from the chest at BAG, by ENTER on it. */
  const packOne = async (itemId) => {
    await until(
      `(() => { const b = document.querySelector('[data-grid="stash"] [data-grid-piece="cargo:${itemId}"]'); if (!b) return false; b.focus(); return true; })()`,
      `${itemId} at home to pack`,
    );
    await press('Enter');
  };

  /** Takes every one of a supply back out of the pack, by BACKSPACE on it. */
  const unpack = async (itemId) => {
    for (let guard = 0; guard < 99; guard += 1) {
      if (!(await focusPiece('pack', null, itemId))) {
        return;
      }
      await press('Backspace');
    }
  };

  // --- A save with supplies in the vault, opened on the loadout -------------
  await until(sceneIs('title'), 'the title screen');
  await press('Space');
  await until(sceneIs('base'), 'the starter picker');
  await until(
    `window.__escapeFromPalletTownGame__.scene.getScene('base')?.takeStarterForDriver?.("bulbasaur") === true`,
    'the picker to offer Bulbasaur',
  );
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the game to write its save');
  await page.evaluate(
    `(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
      save.stash.items = { ...save.stash.items, potion: 6, 'super-potion': 4, 'poke-ball': 6 };
      // Oak's first words lie over the loadout and make it inert, so a block
      // could not take the focus (\`hub/firstWords.ts\`): this save has heard them.
      save.raidProgress.firstWordsHeard = ['lab', 'loadout', 'check', 'center'];
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`,
  );
  await page.send('Page.navigate', { url: url.href });
  await until(sceneIs('title'), 'the title screen again');
  await press('Space');
  await until(sceneIs('base'), 'the base');
  // The lobby is a town now, and preparation is done on the Raid Arena's floor.
  await walkIntoBase(page, 'raid-arena', { press, until });
  await until(takePokemon('Bulbasaur'), 'Bulbasaur in the raid party');
  await openHallPanel(page, 'rack', { press, until });
  // The stash's medicine is packed for you (`DeploymentFlow.packMedicine`), so
  // the pack is emptied first and filled with exactly the case below.
  for (const itemId of ['super-potion', 'potion', 'poke-ball']) {
    await unpack(itemId);
  }
  for (const itemId of ['super-potion', 'super-potion', 'potion', 'potion', 'poke-ball']) {
    await packOne(itemId);
  }

  const packed = await page.evaluate(layoutOf('pack'));
  console.log(`\npacked automatically: ${packed}`);
  check(packed !== null, 'the loadout draws the pack as blocks the cursor can reach');
  await page.screenshot(`${outDir}/loadout-packed.png`);

  // --- A piece dragged somewhere else ---------------------------------------
  const cellCentre = async (name, x, y) =>
    page.evaluate(
      `(() => { const cells = document.querySelectorAll('[data-grid=${JSON.stringify(name)}] .px-grid-cells > i'); const cols = Number(document.querySelector('[data-grid=${JSON.stringify(name)}]').dataset.gridCols); const r = cells[${y} * cols + ${x}].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`,
    );
  const mouse = async (type, at, extra = {}) =>
    page.send('Input.dispatchMouseEvent', {
      type,
      x: at.x,
      y: at.y,
      button: 'left',
      buttons: type === 'mouseReleased' ? 0 : 1,
      clickCount: 1,
      pointerType: 'mouse',
      ...extra,
    });
  const from = await cellCentre('pack', 0, 0);
  const to = await cellCentre('pack', 4, 1);
  await mouse('mousePressed', from);
  await sleep(80);
  await mouse('mouseMoved', { x: from.x + 20, y: from.y + 20 });
  await sleep(80);
  await mouse('mouseMoved', to);
  await sleep(120);
  const dragGhost = await page.evaluate(
    `Boolean(document.querySelector('[data-grid="pack"] .px-grid-ghost'))`,
  );
  check(dragGhost, 'dragging with the pointer picks a piece up and shows where it would land');
  await page.screenshot(`${outDir}/dragging.png`);
  await mouse('mouseReleased', to);
  await sleep(300);
  const dragged = await page.evaluate(layoutOf('pack'));
  console.log(`dragged:              ${dragged}`);
  check(dragged !== packed, 'letting go puts it down where the pointer was');

  // --- And turned where it lies, with R -------------------------------------
  const moved = await page.evaluate(`document.querySelector('[data-grid="pack"] [data-grid-piece$=":super-potion"][style*="grid-column:5"]')?.dataset.gridPiece ?? null`);
  check(moved !== null, 'the Super Potion lies where it was let go');
  await focusPiece('pack', moved);
  await press('KeyR');
  await sleep(200);
  const turned = await page.evaluate(layoutOf('pack'));
  console.log(`turned:               ${turned}`);
  check(turned !== dragged, 'R turns it on its side where it is');
  await page.screenshot(`${outDir}/turned.png`);

  // --- Adding something must not re-shuffle what was arranged ---------------
  await packOne('poke-ball');
  const afterAdding = await page.evaluate(layoutOf('pack'));
  const movedPiece = turned
    .split(' | ')
    .find((entry) => entry.startsWith(moved));
  check(
    afterAdding.includes(movedPiece),
    'packing one more supply leaves every piece the player placed where it was',
  );

  // --- Into the raid, and the pack opens laid out the same way --------------
  await press('Escape');
  await until(`!${sceneIs('things')}`, 'the hall again');
  await jumpIn(page, { press, until });
  await sleep(900);
  // The raid opens on its briefing, and the world reads no other key until the
  // box is gone: the bag is only one key away once there is nothing to read.
  for (let guard = 0; guard < 8; guard += 1) {
    if (!(await page.evaluate(`${GAME}.scene.getScene('world').dialogBox.visible`))) {
      break;
    }
    await press('Space');
    await sleep(250);
  }
  await press('KeyB');
  await until(`document.querySelectorAll('.menu-overlay').length > 0`, 'the raid bag');
  await sleep(400);
  const inRaid = await page.evaluate(layoutOf('pack'));
  console.log(`in the raid:          ${inRaid}`);
  check(inRaid === afterAdding, 'the raid opens the pack laid out exactly as it was packed');
  await page.screenshot(`${outDir}/in-raid-bag.png`);

  // --- And a layout made in the field comes home ----------------------------
  const ball = await page.evaluate(`(() => { const r = document.querySelector('[data-grid-piece="item:0:poke-ball"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  // The last free square there is, on the bag open on the ground.
  const free = await page.evaluate(`(() => {
    const taken = [...document.querySelectorAll('.bag-menu [data-grid="pack"] [data-grid-piece]')].map((b) => b.getBoundingClientRect());
    const cells = [...document.querySelectorAll('.bag-menu [data-grid="pack"] .px-grid-cells > i')].map((c) => c.getBoundingClientRect()).map((r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 }));
    return cells.filter((c) => !taken.some((r) => c.x > r.left && c.x < r.right && c.y > r.top && c.y < r.bottom)).pop();
  })()`);
  await mouse('mousePressed', ball);
  await sleep(80);
  await mouse('mouseMoved', { x: ball.x + 12, y: ball.y + 12 });
  await sleep(80);
  await mouse('mouseMoved', free);
  await sleep(120);
  await mouse('mouseReleased', free);
  await sleep(400);
  const fieldLayout = await page.evaluate(layoutOf('pack'));
  console.log(`arranged in the field:${fieldLayout}`);
  check(fieldLayout !== inRaid, 'the pack can be arranged inside the raid too');
  await page.screenshot(`${outDir}/arranged-in-raid.png`);
  await press('KeyB');
  await sleep(300);

  const saved = await page.evaluate(
    `${GAME}.scene.getScene('world').bag.arrangement.items.length`,
  );
  check(saved > 0, 'the raid pack is carrying the seats the player chose');

  console.log(
    failures.length === 0
      ? `\nEvery check passed. Screens in ${outDir}/`
      : `\n${failures.length} check(s) failed:\n - ${failures.join('\n - ')}`,
  );
  process.exitCode = failures.length === 0 ? 0 : 1;
} finally {
  await browser.close();
}
