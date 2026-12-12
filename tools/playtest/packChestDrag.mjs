// One drag across YOUR THINGS (the captain, 12 Dec 2026): a thing carried from
// the raid pack over the chest, or from the chest over the pack, stands on the
// squares it would land on there - gold where it goes, red where it will not -
// and lands on the square it was let go on, never the whole container lit and
// the thing dropped in somewhere. The chest keeps one pile a kind, so:
//
//   join   - a Poké Ball from the pack let go on the chest's Poké Balls joins
//            the pile where it stands, its ghost showing the pile's new count;
//   move   - one let go on a free square of the chest brings the pile there;
//   refuse - one let go on another kind of thing in the chest is red, shakes,
//            and stays in the pack;
//   pack   - a Poké Ball from the chest let go on a chosen free square of the
//            pack stands on that square, and on a taken one is refused;
//   keys   - ENTER on a thing in the chest still packs it.
//
// Each drag is photographed held over its square and again once let go. With
// --device=portrait it is a phone held upright, and every drag is a finger's.
//
//   node tools/playtest/packChestDrag.mjs <test-mode build url> <out dir> [--window=WxH] [--device=portrait] [--port=CDP port] [--live]
//
// It steps a paused loop, so it wants a test-mode build (`?testmode=pixels`
// for pictures worth judging; `tools/playtest/README.md`, "Memory"). With
// --live it plays a plain build at real speed instead, the loop running, and
// gives the save no name, because a plain build's harbour is everybody's.
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, PIXEL_WINDOW, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/?testmode=pixels', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const device = option('device') ? DEVICES[option('device')] : undefined;
if (option('device') && !device) throw new Error(`packChestDrag: no device ${option('device')}`);
const sized = /^(\d+)x(\d+)$/.exec(option('window') ?? '');
const WINDOW = device ? { width: device.width, height: device.height } : sized ? { width: Number(sized[1]), height: Number(sized[2]) } : PIXEL_WINDOW;
const FINGER = Boolean(device?.touch);
const FRAME_MS = 1000 / 60;
const LIVE = args.includes('--live');
mkdirSync(out, { recursive: true });

const faults = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) faults.push(what);
};

const port = option('port');
const browser = port ? attachBrowser(Number(port), { window: WINDOW }) : await launchBrowser({ window: WINDOW });
try {
  const page = await browser.openPage('about:blank');
  if (device) await emulateDevice(page, device);
  if (LIVE) {
    // A tab behind another gets no frames, and a live loop runs on frames.
    await page.send('Page.bringToFront');
    await page.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  }
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  // A plain build is the live project: its harbour is everybody's, so a driven
  // save there is never given a name (`tools/playtest/README.md`, --live).
  await page.evaluate(LIVE ? 'localStorage.clear()' : `localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  if (!LIVE) await page.evaluate(`${GAME}.pauseLoop()`);
  const step = (count = 1) => (LIVE ? sleep(count * FRAME_MS) : page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`));
  const wait = (ms) => step(Math.max(1, Math.round(ms / FRAME_MS)));
  const until = async (expression, what = expression) => {
    for (let tries = 0; tries < 400; tries += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`packChestDrag: never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await step(2);
  };
  const shoot = async (name) => {
    await wait(100);
    const path = `${out}/${name}.png`;
    await page.screenshot(path);
    console.log(`     ${path}`);
  };
  const baseReady = `${sceneIs('base')} && ${GAME}.scene.getScene('base').ready`;
  const things = `${GAME}.scene.getScene('things')`;
  const thingsUp = `${sceneIs('things')} && Boolean(document.querySelector('#screens .things-menu'))`;

  // At real speed the title may still be arming when the first press comes.
  for (let tries = 0; tries < 20 && !(await page.evaluate(sceneIs('base'))); tries += 1) {
    await press(LIVE ? 'Enter' : 'Space');
    await wait(500);
  }
  await until(sceneIs('base'), 'the starter table');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.("charmander") === true`);
  await wait(300);
  await until(baseReady, 'the harbour');
  // A few raids' worth at home: Poké Balls enough for a pile in the chest
  // after the pack has taken its three, and an Old Rod to be the other kind.
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.stash.items = { ...(save.stash.items ?? {}), potion: 4, 'poke-ball': 8, 'great-ball': 2, 'old-rod': 1, 'super-potion': 1 };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  await page.evaluate(`void ${GAME}.scene.getScene('base').scene.start('base', {})`);
  await until(baseReady, 'the harbour again');
  // The first key after a scene is started again by hand is spent on nothing.
  await press('Escape');
  await wait(300);
  await press('KeyB');
  await until(thingsUp, 'YOUR THINGS');
  await wait(400);
  if (FINGER) {
    // A phone's first touch turns the pad on; tapping the screen's own heading does nothing else.
    const heading = await page.evaluate(`(() => { const r = document.querySelector('#screens .things-menu .px-title')?.getBoundingClientRect(); return r ? { x: r.left + 4, y: r.top + r.height / 2 } : null; })()`);
    if (heading) {
      await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [heading] });
      await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await wait(300);
    }
  }
  await shoot('00-open');

  /** A container's pieces as the scene holds them. */
  const packing = (name) =>
    page.evaluate(`(() => { const p = ${things}.arranging.host.packing(${JSON.stringify(name)}); return { size: p.size, placements: p.placements, cargo: p.cargo }; })()`);
  const homeCount = (itemId) => page.evaluate(`${things}.stashContents()[${JSON.stringify(itemId)}] ?? 0`);
  /** The middle of a square of a container, in CSS pixels, scrolled into view. */
  const squareAt = (grid, x, y) =>
    page.evaluate(`(() => {
      const grid = document.querySelector('#screens .things-menu [data-grid="${grid}"]');
      const cols = Number(grid.dataset.gridCols);
      const cell = grid.querySelectorAll('.px-grid-cells > i')[${y} * cols + ${x}];
      cell.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const r = cell.getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    })()`);
  const mouse = (type, at) =>
    page.send('Input.dispatchMouseEvent', {
      type,
      x: at.x,
      y: at.y,
      button: type === 'mouseMoved' && !at.held ? 'none' : 'left',
      buttons: type === 'mouseReleased' || (type === 'mouseMoved' && !at.held) ? 0 : 1,
      clickCount: type === 'mouseMoved' ? 0 : 1,
    });
  const touch = (type, at) =>
    page.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: at.x, y: at.y }] });
  /** Presses on `from`, carries it to `to` in eight steps, and holds it there. */
  const carry = async (from, to) => {
    if (FINGER) {
      await touch('touchStart', from);
    } else {
      await mouse('mouseMoved', from);
      await mouse('mousePressed', from);
    }
    for (let i = 1; i <= 8; i += 1) {
      const at = { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8, held: true };
      await (FINGER ? touch('touchMove', at) : mouse('mouseMoved', at));
    }
    // A finger's moves reach the page on its next frame, not as they are sent.
    await page.evaluate('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))');
    await step(2);
  };
  const letGo = async (at) => {
    await (FINGER ? touch('touchEnd', at) : mouse('mouseReleased', at));
    await wait(300);
  };
  /** What a held piece is drawing over the other container. */
  const ghostThere = async () => {
    const seen = await ghostRead();
    check(!String(seen.lit ?? '').startsWith('ghosts:'), `one ghost at a time (${seen.lit ?? 1})`);
    return seen;
  };
  const ghostRead = () =>
    page.evaluate(`(() => {
      const all = document.querySelectorAll('#screens .things-menu .px-grid-ghost.is-foreign');
      const ghost = all[all.length - 1];
      if (all.length > 1) return { ghost: null, lit: 'ghosts: ' + all.length };
      const lit = document.querySelector('#screens .things-menu .px-grid.is-drop-target');
      return { ghost: ghost ? { bad: ghost.classList.contains('is-bad'), column: ghost.style.gridColumn.replace(/ /g, ''), row: ghost.style.gridRow.replace(/ /g, ''), count: ghost.querySelector('b')?.textContent ?? '' } : null, lit: lit?.dataset.grid ?? null };
    })()`);
  const free = (layout, width = 1, height = 1) => {
    const taken = (x, y) => [...layout.placements, ...layout.cargo].some((p) => x >= p.x && x < p.x + p.width && y >= p.y && y < p.y + p.height);
    for (let y = layout.size.height - height; y >= 0; y -= 1) {
      for (let x = layout.size.width - width; x >= 0; x -= 1) {
        let clear = true;
        for (let dy = 0; dy < height; dy += 1) for (let dx = 0; dx < width; dx += 1) clear &&= !taken(x + dx, y + dy);
        if (clear) return { x, y };
      }
    }
    return null;
  };
  const ballInPack = async () => (await packing('pack')).placements.findLast((p) => p.itemId === 'poke-ball');
  const pileInChest = async (itemId = 'poke-ball') => (await packing('stash')).cargo.find((p) => p.cargoId === itemId);

  // join: a Poké Ball from the pack onto the chest's Poké Balls.
  {
    const ball = await ballInPack();
    const pile = await pileInChest();
    check(Boolean(ball && pile), 'a Poké Ball in the pack and a pile of them in the chest');
    const home = await homeCount('poke-ball');
    const from = await squareAt('pack', ball.x, ball.y);
    const to = await squareAt('stash', pile.x, pile.y);
    await carry(from, to);
    const seen = await ghostThere();
    check(seen.lit !== 'stash', `held over the chest, the chest is not lit whole (${seen.lit ?? 'none'})`);
    check(seen.ghost !== null && !seen.ghost.bad, 'a gold ghost stands on the pile');
    check(seen.ghost?.count?.includes(String(home + 1)) === true, `and shows the pile's new count (${seen.ghost?.count} for ${home + 1})`);
    await shoot('01-join-held');
    await letGo(to);
    const after = await pileInChest();
    check((await homeCount('poke-ball')) === home + 1, `let go, the chest holds ${home + 1} Poké Balls (${await homeCount('poke-ball')})`);
    check(after?.x === pile.x && after?.y === pile.y, `in one pile, where it stood (${after?.x},${after?.y})`);
    await shoot('02-join-landed');
  }

  // move: a Poké Ball from the pack onto a free square of the chest.
  {
    const ball = await ballInPack();
    const chest = await packing('stash');
    const spot = free(chest);
    const home = await homeCount('poke-ball');
    await carry(await squareAt('pack', ball.x, ball.y), await squareAt('stash', spot.x, spot.y));
    const seen = await ghostThere();
    check(seen.ghost !== null && !seen.ghost.bad && seen.ghost.column.startsWith(`${spot.x + 1}/`), `on a free chest square (${spot.x},${spot.y}), the gold ghost stands there (${JSON.stringify(seen.ghost)})`);
    check(seen.ghost?.count?.includes(String(home + 1)) === true, `with the count the pile will have (${seen.ghost?.count})`);
    const leaving = await page.evaluate(`Boolean(document.querySelector('#screens .things-menu [data-grid="stash"] .px-grid-block.is-leaving'))`);
    check(leaving, 'and the old pile stands back, leaving');
    await shoot('03-move-held');
    await letGo(await squareAt('stash', spot.x, spot.y));
    const after = await pileInChest();
    check(after?.x === spot.x && after?.y === spot.y, `let go, the one pile is on that square (${after?.x},${after?.y})`);
    check((await homeCount('poke-ball')) === home + 1, 'holding one more');
    await shoot('04-move-landed');
  }

  // refuse: a Poké Ball from the pack onto the chest's Old Rod.
  {
    const ball = await ballInPack();
    const rod = await pileInChest('old-rod');
    const packed = (await packing('pack')).placements.filter((p) => p.itemId === 'poke-ball').length;
    await carry(await squareAt('pack', ball.x, ball.y), await squareAt('stash', rod.x, rod.y));
    const seen = await ghostThere();
    check(seen.ghost?.bad === true, 'over the Old Rod, the ghost is red');
    const card = await page.evaluate(`document.querySelector('#screens .things-menu .things-hand')?.textContent ?? ''`);
    check(/pok[eé] ball/i.test(card), `the card under it names the Poké Ball in hand, not what the drag crossed (${card.trim().slice(0, 24)})`);
    await shoot('05-refuse-held');
    await letGo(await squareAt('stash', rod.x, rod.y));
    const after = (await packing('pack')).placements.filter((p) => p.itemId === 'poke-ball').length;
    if (FINGER) {
      // A finger's refused piece stays in hand, as in the pack: put it back.
      await press('Escape');
      await wait(200);
    }
    check(after === packed, `let go there, it stays in the pack (${after} of ${packed})`);
    await shoot('06-refuse-after');
  }

  // pack: a Poké Ball from the chest onto a chosen free square of the pack.
  {
    const pile = await pileInChest();
    const pack = await packing('pack');
    const spot = free(pack);
    check(spot !== null, `the pack has a free square (${spot?.x},${spot?.y})`);
    const before = pack.placements.filter((p) => p.itemId === 'poke-ball').length;
    await carry(await squareAt('stash', pile.x, pile.y), await squareAt('pack', spot.x, spot.y));
    const seen = await ghostThere();
    check(seen.lit !== 'pack', 'held over the pack, the pack is not lit whole');
    check(seen.ghost !== null && !seen.ghost.bad && seen.ghost.column.startsWith(`${spot.x + 1}/`), `a gold ghost stands on the chosen square (${JSON.stringify(seen.ghost)})`);
    await shoot('07-pack-held');
    await letGo(await squareAt('pack', spot.x, spot.y));
    const after = await packing('pack');
    check(after.placements.filter((p) => p.itemId === 'poke-ball').length === before + 1, 'let go, the pack holds one more Poké Ball');
    check(after.placements.some((p) => p.itemId === 'poke-ball' && p.x === spot.x && p.y === spot.y), `on that square (${spot.x},${spot.y})`);
    await shoot('08-pack-landed');

    // And onto a square already taken: red, and nothing packed.
    const taken = after.placements.find((p) => p.itemId === 'potion') ?? after.placements[0];
    const now = after.placements.length;
    const pileNow = await pileInChest();
    await carry(await squareAt('stash', pileNow.x, pileNow.y), await squareAt('pack', taken.x, taken.y));
    check((await ghostThere()).ghost?.bad === true, `over the pack's ${taken.itemId}, the ghost is red`);
    await shoot('09-pack-taken-held');
    await letGo(await squareAt('pack', taken.x, taken.y));
    if (FINGER) {
      await press('Escape');
      await wait(200);
    }
    check((await packing('pack')).placements.length === now, 'let go there, nothing is packed');
  }

  // keys: ENTER on the chest's Great Balls still packs one.
  {
    const before = (await packing('pack')).placements.filter((p) => p.itemId === 'great-ball').length;
    await page.evaluate(`document.querySelector('#screens .things-menu [data-grid-piece="cargo:great-ball"]')?.focus()`);
    await press('Enter');
    await wait(300);
    const after = (await packing('pack')).placements.filter((p) => p.itemId === 'great-ball').length;
    check(after === before + 1, `ENTER on the chest's Great Balls packs one (${before} to ${after})`);
  }
} finally {
  await browser.close();
}
if (faults.length > 0) {
  console.log(`\n${faults.length} fault(s)`);
  process.exitCode = 1;
}
