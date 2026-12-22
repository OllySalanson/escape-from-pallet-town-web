// A thing turned is drawn turned, and THE CHEST's bottom row stays drawn (the
// captain, 12 Dec 2026: "when I rotate the pickaxe, it does rotate to two
// squares side by side ... but the image stays upright", and "if I drag
// something to the bottom row of squares, the bottom row of squares disappear
// until I scroll down one ... But then when I scroll up, they disappear again").
//
//   node tools/playtest/turnAndBottomRow.mjs <test-mode build url> <out dir> [--window=WxH | --device=portrait] [--port=CDP port] [--raid] [--strip]
//
// YOUR THINGS (the default):
//   turn     - the Pickaxe out of the chest, carried over the raid pack and
//              turned there: its ghost stays over the pack, two squares side by
//              side, the Pickaxe in it lying down; let go, it lies down in the pack;
//   chest    - the Old Rod turned where it stands in the chest lies down there;
//   bottom   - the Old Rod let go on the chest's bottom row grows the chest a
//              row, and every square inside the chest's pane is still drawn -
//              nothing is laid over a row of them - scrolled down one and back;
//   edge     - a Poké Ball from the pack held at the chest's foot scrolls the
//              chest a little each frame with its ghost on the square under the
//              pointer, and let go there it lands there, the chest left where
//              it was scrolled to. With --strip, a frame of it every few frames.
// With --raid, the raid's own pack instead: a Pickaxe carried and turned there
// has the Pickaxe lying down in its ghost.
//
// With --device=portrait it is a phone held upright: things are picked up and
// moved by finger, and the pad's TURN turns them.
//
// It steps a paused loop, so it wants a test-mode build (`?testmode=pixels`;
// `tools/playtest/README.md`, "Memory").
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, PIXEL_WINDOW, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/?testmode=pixels', out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const device = option('device') ? DEVICES[option('device')] : undefined;
if (option('device') && !device) throw new Error(`turnAndBottomRow: no device ${option('device')}`);
const sized = /^(\d+)x(\d+)$/.exec(option('window') ?? '');
const WINDOW = device ? { width: device.width, height: device.height } : sized ? { width: Number(sized[1]), height: Number(sized[2]) } : PIXEL_WINDOW;
const FINGER = Boolean(device?.touch);
const RAID = args.includes('--raid');
const STRIP = args.includes('--strip');
const FRAME_MS = 1000 / 60;
mkdirSync(out, { recursive: true });

const faults = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) faults.push(what);
};

/** A quarter turn, as the browser computes an icon's transform: `matrix(0, s, -s, 0, 0, 0)`. */
const LYING = /^matrix\(0, [\d.]+, -[\d.]+, 0, 0, 0\)$/;

const port = option('port');
const browser = port ? attachBrowser(Number(port), { window: WINDOW }) : await launchBrowser({ window: WINDOW });
try {
  const page = await browser.openPage('about:blank');
  if (device) await emulateDevice(page, device);
  await page.send('Page.bringToFront');
  const step = (count = 1) => page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`);
  const wait = (ms) => step(Math.max(1, Math.round(ms / FRAME_MS)));
  const until = async (expression, what = expression) => {
    for (let tries = 0; tries < 400; tries += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`turnAndBottomRow: never saw ${what}`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await step(1);
    await page.keyUp(code);
    await step(2);
  };
  /** The browser's own frames, which the drag's edge scroll runs on - not the game's. */
  const frames = (count) =>
    page.evaluate(`new Promise((done) => { let n = ${count}; const next = () => (--n <= 0 ? done(true) : requestAnimationFrame(next)); requestAnimationFrame(next); })`);
  const shoot = async (name) => {
    await frames(2);
    const path = `${out}/${name}.png`;
    await page.screenshot(path);
    console.log(`     ${path}`);
  };
  /** Where the finger holding a drag is, while one is down. */
  let finger = null;
  const touch = (type, at) => {
    finger = type === 'touchEnd' ? null : { x: at.x, y: at.y, id: 0 };
    return page.send('Input.dispatchTouchEvent', { type, touchPoints: finger ? [finger] : [] });
  };
  const mouse = (type, at) =>
    page.send('Input.dispatchMouseEvent', {
      type,
      x: at.x,
      y: at.y,
      button: type === 'mouseMoved' && !at.held ? 'none' : 'left',
      buttons: type === 'mouseReleased' || (type === 'mouseMoved' && !at.held) ? 0 : 1,
      clickCount: type === 'mouseMoved' ? 0 : 1,
    });
  const tap = async (at) => {
    if (FINGER) {
      await touch('touchStart', at);
      await touch('touchEnd', at);
    } else {
      await mouse('mouseMoved', at);
      await mouse('mousePressed', at);
      await mouse('mouseReleased', at);
    }
    await frames(2);
    await step(2);
  };
  /** Presses on `from` and carries it to `to` in eight steps, held there. */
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
    await frames(2);
    await step(2);
  };
  const moveHeld = async (to) => {
    await (FINGER ? touch('touchMove', to) : mouse('mouseMoved', { ...to, held: true }));
    await frames(2);
  };
  const letGo = async (at) => {
    await (FINGER ? touch('touchEnd', at) : mouse('mouseReleased', at));
    await frames(2);
    await wait(300);
  };
  /**
   * R on a keyboard; on a phone, a tap on TURN - the pad's, or the card's under
   * YOUR THINGS - with a second finger, so a drag the first is holding goes on.
   */
  const turn = async () => {
    if (!FINGER) {
      await press('KeyR');
      return;
    }
    const at = await page.evaluate(`(() => {
      const key = [...document.querySelectorAll('.touch-pad .tp-chip:not(.is-away):not(.is-spare)')].find((chip) => chip.textContent.trim() === 'TURN' && chip.getBoundingClientRect().width > 0)
        ?? document.querySelector('#screens [data-hand="turn"]');
      if (!key) return null;
      const r = key.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    if (!at) throw new Error('turnAndBottomRow: no TURN on the pad or the card');
    const held = finger ? [finger] : [];
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [...held, { x: at.x, y: at.y, id: 1 }] });
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: held });
    await frames(2);
    await step(2);
  };
  const root = RAID ? `document` : `document.querySelector('#screens .things-menu')`;
  /** The middle of a square of a container, in CSS pixels, as it stands (never scrolled to). */
  const squareAt = (grid, x, y) =>
    page.evaluate(`(() => {
      const grid = ${root}.querySelector('[data-grid="${grid}"]');
      const cols = Number(grid.dataset.gridCols);
      const r = grid.querySelectorAll('.px-grid-cells > i')[${y} * cols + ${x}].getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    })()`);
  /** How an icon is drawn in each place the piece is: its block, its ghost at home, its ghost over the other container. */
  const drawn = (key) =>
    page.evaluate(`(() => {
      const of = (el) => (el ? { classes: el.className, transform: el.querySelector('.item-icon') ? getComputedStyle(el.querySelector('.item-icon')).transform : null, shown: getComputedStyle(el).display !== 'none', area: el.style.gridArea || (el.style.gridColumn + ' ' + el.style.gridRow) } : null);
      const ghosts = [...${root}.querySelectorAll('.px-grid-ghost')];
      return {
        block: of(${root}.querySelector('[data-grid-piece="${key}"]:not(.is-carried)')),
        home: of(ghosts.find((g) => !g.classList.contains('is-foreign'))),
        foreign: of(ghosts.find((g) => g.classList.contains('is-foreign'))),
        ghosts: ghosts.filter((g) => getComputedStyle(g).display !== 'none').length,
      };
    })()`);

  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`${GAME}.pauseLoop()`);

  if (RAID) {
    const click = async (text) => {
      await until(
        `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
        `button "${text}"`,
      );
      await wait(350);
    };
    await deploy(page, url, { press, click, until, wait, paused: true, stash: ['pickaxe:1', 'potion:3'], pack: ['pickaxe:1', 'potion:2'] });
    await until(sceneIs('world'), 'the raid');
    await wait(600);
    for (let guard = 0; guard < 20 && (await page.evaluate(`${GAME}.scene.getScene('world').dialogBox.visible`)); guard += 1) {
      await press('Space');
      await wait(300);
    }
    if (FINGER) {
      // The pad's PACK, as a phone opens it.
      const pack = await page.evaluate(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'PACK' && b.offsetParent !== null); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
      if (pack) await tap(pack);
      else await press('KeyB');
    } else {
      await press('KeyB');
    }
    await until(`Boolean(document.querySelector('[data-grid="pack"]'))`, 'the raid pack');
    await wait(300);
    await shoot('raid-00-open');
    const layout = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('world').bag.layout(); return { size: b.size, placements: b.placements }; })()`);
    const pick = layout.placements.find((p) => p.itemId === 'pickaxe');
    const key = `item:pickaxe:${layout.placements.filter((p) => p.itemId === 'pickaxe').indexOf(pick)}`;
    const blockKey = await page.evaluate(`document.querySelector('[data-grid="pack"] [data-describes="item:pickaxe"]')?.dataset.gridPiece`);
    // A free pair of squares side by side, for the Pickaxe turned.
    const taken = (x, y) => layout.placements.some((p) => p !== pick && x >= p.x && x < p.x + p.width && y >= p.y && y < p.y + p.height);
    let spot = null;
    for (let y = layout.size.height - 1; y >= 0 && !spot; y -= 1) for (let x = layout.size.width - 2; x >= 0 && !spot; x -= 1) if (!taken(x, y) && !taken(x + 1, y)) spot = { x, y };
    check(Boolean(pick && spot && blockKey), `a Pickaxe in the pack (${blockKey ?? key}) and two free squares side by side (${JSON.stringify(spot)})`);
    if (FINGER) {
      await tap(await squareAt('pack', pick.x, pick.y));
    } else {
      await carry(await squareAt('pack', pick.x, pick.y), await squareAt('pack', spot.x, spot.y));
    }
    check(await page.evaluate(`Boolean(${GAME}.scene.getScene('bag').arranging?.held)`), 'the Pickaxe is in hand');
    await turn();
    const seen = await drawn(blockKey);
    check(/is-turned/.test(seen.home?.classes ?? ''), `turned in hand, its ghost is turned (${seen.home?.classes})`);
    check(LYING.test(seen.home?.transform ?? ''), `and the Pickaxe in the ghost lies down with it (${seen.home?.transform})`);
    await shoot('raid-01-turned-in-hand');
    if (FINGER) {
      await tap(await squareAt('pack', spot.x, spot.y));
    } else {
      await letGo(await squareAt('pack', spot.x, spot.y));
    }
    const landed = await page.evaluate(`${GAME}.scene.getScene('world').bag.layout().placements.find((p) => p.itemId === 'pickaxe')`);
    check(landed?.rotated === true && landed.x === spot.x && landed.y === spot.y, `let go, it lies in the pack where it was put (${JSON.stringify(landed)})`);
    const after = await drawn(await page.evaluate(`document.querySelector('[data-grid="pack"] [data-describes="item:pickaxe"]')?.dataset.gridPiece`));
    check(LYING.test(after.block?.transform ?? ''), `and is drawn lying there (${after.block?.transform})`);
    await shoot('raid-02-landed');
  } else {
    for (let tries = 0; tries < 20 && !(await page.evaluate(sceneIs('base'))); tries += 1) {
      await press('Space');
      await wait(500);
    }
    await until(sceneIs('base'), 'the starter table');
    await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.("charmander") === true`);
    await wait(300);
    const baseReady = `${sceneIs('base')} && ${GAME}.scene.getScene('base').ready`;
    await until(baseReady, 'the harbour');
    // Enough kinds at home that the chest is filled to its last row or near it.
    await page.evaluate(`(() => {
      const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
      save.stash.items = { ...(save.stash.items ?? {}), potion: 4, 'poke-ball': 8, 'great-ball': 2, 'old-rod': 1, 'super-potion': 1, pickaxe: 1, repel: 3, 'parts-crate': 2, 'radio-valve': 3, 'cable-coil': 2, 'lamp-oil': 2, 'mooring-rope': 2, 'linen-roll': 2, antidote: 2, 'good-rod': 1, 'thunder-stone': 1, 'fire-stone': 1, 'water-stone': 1, 'leaf-stone': 1, 'moon-stone': 1, 'oran-berry': 3, lockpick: 2, leftovers: 1, charcoal: 1 };
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    })()`);
    await page.evaluate(`void ${GAME}.scene.getScene('base').scene.start('base', {})`);
    await until(baseReady, 'the harbour again');
    await press('Escape');
    await wait(300);
    await press('KeyB');
    await until(`${sceneIs('things')} && Boolean(document.querySelector('#screens .things-menu'))`, 'YOUR THINGS');
    await wait(400);
    if (FINGER) {
      // A phone's first touch turns the pad on; the screen's own heading does nothing else.
      const heading = await page.evaluate(`(() => { const r = document.querySelector('#screens .things-menu .px-title')?.getBoundingClientRect(); return r ? { x: r.left + 4, y: r.top + r.height / 2 } : null; })()`);
      if (heading) await tap(heading);
      await wait(300);
    }
    await shoot('00-open');
    const things = `${GAME}.scene.getScene('things')`;
    const packing = (name) => page.evaluate(`(() => { const p = ${things}.arranging.host.packing(${JSON.stringify(name)}); return { size: p.size, placements: p.placements, cargo: p.cargo }; })()`);
    const free = (layout, width, height, fromBottom = true) => {
      const taken = (x, y) => [...layout.placements, ...layout.cargo].some((p) => x >= p.x && x < p.x + p.width && y >= p.y && y < p.y + p.height);
      const rows = [...Array(layout.size.height - height + 1).keys()];
      for (const y of fromBottom ? rows.reverse() : rows) {
        for (let x = 0; x <= layout.size.width - width; x += 1) {
          let clear = true;
          for (let dy = 0; dy < height; dy += 1) for (let dx = 0; dx < width; dx += 1) clear &&= !taken(x + dx, y + dy);
          if (clear) return { x, y };
        }
      }
      return null;
    };

    // turn: the Pickaxe out of the chest, over the pack, turned there. A
    // finger picks it up with a tap, turns it with TURN and taps the square
    // it goes on, as a phone is played: there is no hovering over the pack.
    {
      const pickaxe = (await packing('stash')).cargo.find((p) => p.cargoId === 'pickaxe');
      const spot = free(await packing('pack'), 2, 1);
      check(Boolean(pickaxe && spot), `a Pickaxe in the chest and two free pack squares side by side (${JSON.stringify(spot)})`);
      if (FINGER) {
        await tap(await squareAt('stash', pickaxe.x, pickaxe.y));
        check(await page.evaluate(`Boolean(${things}.arranging.held)`), 'tapped, the Pickaxe is in hand');
        await turn();
        const seen = await drawn('cargo:pickaxe');
        check(/is-turned/.test(seen.home?.classes ?? '') && LYING.test(seen.home?.transform ?? ''), `TURN, and its ghost is two squares side by side, the Pickaxe lying down in them (${seen.home?.area}, ${seen.home?.transform})`);
        await shoot('01-turned-in-hand');
        await tap(await squareAt('pack', spot.x, spot.y));
      } else {
        await carry(await squareAt('stash', pickaxe.x, pickaxe.y), await squareAt('pack', spot.x, spot.y));
        const held = await drawn('cargo:pickaxe');
        check(held.foreign !== null && !/is-turned/.test(held.foreign.classes), `over the pack, its ghost stands there upright (${held.foreign?.classes})`);
        await turn();
        const seen = await drawn('cargo:pickaxe');
        check(seen.foreign !== null && seen.ghosts === 1, `turned there, its ghost is still over the pack, and only there (${seen.ghosts} drawn)`);
        check(/is-turned/.test(seen.foreign?.classes ?? '') && LYING.test(seen.foreign?.transform ?? ''), `two squares side by side, the Pickaxe lying down in them (${seen.foreign?.area}, ${seen.foreign?.transform})`);
        await shoot('01-turned-over-pack');
        await letGo(await squareAt('pack', spot.x, spot.y));
      }
      const landed = (await packing('pack')).placements.find((p) => p.itemId === 'pickaxe');
      check(landed?.rotated === true, `let go, it lies in the pack (${JSON.stringify(landed)})`);
      const there = await page.evaluate(`(() => { const icon = ${root}.querySelector('[data-grid="pack"] [data-describes="item:pickaxe"] .item-icon'); return icon ? getComputedStyle(icon).transform : null; })()`);
      check(LYING.test(there ?? ''), `and is drawn lying there (${there})`);
      await shoot('02-turned-landed');
    }

    // chest: the Old Rod turned where it stands in the chest.
    {
      const rod = (await packing('stash')).cargo.find((p) => p.cargoId === 'old-rod');
      // Room beside it to lie down in: the chest turns a thing about its top-left.
      await page.evaluate(`${root}.querySelector('[data-grid-piece="cargo:old-rod"]').focus()`);
      // A mouse rests on it too, as a player's does: the card answers for what
      // the mouse rests on, and it was left on the Pickaxe just put in the pack.
      if (!FINGER) await mouse('mouseMoved', await squareAt('stash', rod.x, rod.y));
      await frames(2);
      if (FINGER) {
        await turn();
      } else {
        await press('KeyR');
      }
      await wait(200);
      const now = (await packing('stash')).cargo.find((p) => p.cargoId === 'old-rod');
      const seen = await drawn('cargo:old-rod');
      if (now?.rotated) {
        check(/is-turned/.test(seen.block?.classes ?? '') && LYING.test(seen.block?.transform ?? ''), `turned where it stands in the chest, the Old Rod lies down there (${seen.block?.transform})`);
        await shoot('03-rod-turned-in-chest');
        // Back upright, for the rows below.
        await page.evaluate(`${root}.querySelector('[data-grid-piece="cargo:old-rod"]').focus()`);
        if (FINGER) await turn();
        else await press('KeyR');
        await wait(200);
      } else {
        check(false, `the Old Rod at ${rod?.x},${rod?.y} had room to turn in the chest`);
      }
    }

    /** Whether every square of the chest inside its pane can be seen: nothing laid over one. */
    const chestDrawn = () =>
      page.evaluate(`(() => {
        const pane = ${root}.querySelector('.things-stash-scroll');
        const grid = pane.querySelector('[data-grid="stash"]');
        const box = pane.getBoundingClientRect();
        const cells = [...grid.querySelectorAll('.px-grid-cells > i')];
        const covered = [];
        cells.forEach((cell, index) => {
          const r = cell.getBoundingClientRect();
          // The middle of each square the pane shows, whole or cut by its edge.
          const y = Math.max(box.top + 1, Math.min(box.bottom - 1, r.top + r.height / 2));
          if (r.bottom <= box.top || r.top >= box.bottom) return;
          const hit = document.elementFromPoint(r.left + r.width / 2, y);
          if (!hit || !grid.contains(hit)) covered.push(index + ':' + (hit ? hit.className || hit.tagName : 'nothing'));
        });
        return {
          covered,
          paneHeight: pane.clientHeight,
          scrollTop: pane.scrollTop,
          scrollable: pane.scrollHeight - pane.clientHeight,
          rows: Number(grid.dataset.gridRows),
          masked: pane.hasAttribute('data-above') || pane.hasAttribute('data-more'),
          more: pane.parentElement.getAttribute('data-squares-more'),
        };
      })()`);

    // bottom: the Old Rod let go on the chest's bottom row.
    {
      const chest = await packing('stash');
      const rod = chest.cargo.find((p) => p.cargoId === 'old-rod');
      const rows = chest.size.height;
      const bottom = { x: free(chest, 1, 2)?.x ?? 0, y: rows - 2 };
      check(rod !== undefined, `the Old Rod in the chest, ${rows} rows of it`);
      await carry(await squareAt('stash', rod.x, rod.y), await squareAt('stash', bottom.x, bottom.y + 1));
      await shoot('04-rod-held-at-the-foot');
      await letGo(await squareAt('stash', bottom.x, bottom.y + 1));
      const landed = (await packing('stash')).cargo.find((p) => p.cargoId === 'old-rod');
      check(landed?.y === rows - 2, `let go on the bottom row, it stands there (row ${landed?.y} of ${rows})`);
      const grown = await chestDrawn();
      check(grown.rows > rows, `the chest grew a row under it (${rows} to ${grown.rows})`);
      check(grown.covered.length === 0 && !grown.masked, `every square the chest's pane shows is drawn, none laid over (${grown.covered.join(' ') || 'none'})`);
      const rodBox = await page.evaluate(`(() => { const r = ${root}.querySelector('[data-grid-piece="cargo:old-rod"]').getBoundingClientRect(); const p = ${root}.querySelector('.things-stash-scroll').getBoundingClientRect(); return { top: r.top - p.top, bottom: p.bottom - r.bottom }; })()`);
      check(rodBox.bottom >= -1, `the Old Rod just let go is drawn whole (${JSON.stringify(rodBox)})`);
      await shoot('05-rod-landed-at-the-foot');
      // Scrolled down one row and back, by the wheel with nothing in hand.
      const pane = await page.evaluate(`(() => { const r = ${root}.querySelector('.things-stash-scroll').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()`);
      const pitch = await page.evaluate(`(() => { const c = ${root}.querySelectorAll('[data-grid="stash"] .px-grid-cells > i'); const cols = Number(${root}.querySelector('[data-grid="stash"]').dataset.gridCols); return c[cols].getBoundingClientRect().top - c[0].getBoundingClientRect().top; })()`);
      if (FINGER) {
        await page.evaluate(`${root}.querySelector('.things-stash-scroll').scrollBy(0, ${pitch})`);
      } else {
        await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: pane.x, y: pane.y, deltaX: 0, deltaY: pitch });
      }
      await frames(10);
      const down = await chestDrawn();
      check(down.scrollTop > 0 && down.covered.length === 0 && !down.masked, `scrolled down (${down.scrollTop}px), every square shown is drawn (${down.covered.join(' ') || 'none'})`);
      check(down.paneHeight === grown.paneHeight, `and the pane is the same height (${grown.paneHeight} then ${down.paneHeight})`);
      await shoot('06-scrolled-down');
      if (FINGER) {
        await page.evaluate(`${root}.querySelector('.things-stash-scroll').scrollBy(0, ${-pitch})`);
      } else {
        await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: pane.x, y: pane.y, deltaX: 0, deltaY: -pitch });
      }
      await frames(10);
      const up = await chestDrawn();
      check(up.covered.length === 0 && !up.masked && up.paneHeight === grown.paneHeight, `scrolled back up (${up.scrollTop}px), still every square drawn (${up.covered.join(' ') || 'none'})`);
      await shoot('07-scrolled-back-up');
    }

    // edge: a Poké Ball from the pack held at the chest's foot. The parts
    // crates go to the chest's foot first, so there is further to scroll.
    {
      const crate = (await packing('stash')).cargo.find((p) => p.cargoId === 'parts-crate');
      const chest = await packing('stash');
      const room = free(chest, 2, 2);
      await carry(await squareAt('stash', crate.x, crate.y), await squareAt('stash', room.x, room.y));
      await letGo(await squareAt('stash', room.x, room.y));
      const moved = (await packing('stash')).cargo.find((p) => p.cargoId === 'parts-crate');
      check(moved?.y === room.y, `the parts crates moved down to row ${room.y} (${moved?.y}), the chest ${(await packing('stash')).size.height} rows`);
      await page.evaluate(`${root}.querySelector('.things-stash-scroll').scrollTop = 0`);
      await frames(4);
      const ball = (await packing('pack')).placements.findLast((p) => p.itemId === 'poke-ball');
      const box = await page.evaluate(`(() => { const r = ${root}.querySelector('.things-stash-scroll').getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; })()`);
      const atFoot = { x: Math.round(box.left + (box.right - box.left) * 0.45), y: Math.round(box.bottom - 6) };
      // Carried into the middle of the chest first, then down to its foot.
      await carry(await squareAt('pack', ball.x, ball.y), { x: atFoot.x, y: Math.round((box.top + box.bottom) / 2) });
      // Every frame the browser draws, the chest's scroll, recorded in the page:
      // a picture taken meanwhile stalls this driver, never the page's frames.
      await page.evaluate(`(() => {
        const pane = ${root}.querySelector('.things-stash-scroll');
        window.__edgeTops = [pane.scrollTop];
        const record = () => { window.__edgeTops.push(pane.scrollTop); if (window.__edgeTops.length < 600) requestAnimationFrame(record); };
        requestAnimationFrame(record);
      })()`);
      await moveHeld({ ...atFoot, held: true });
      for (let i = 0; i < 48; i += 1) {
        await frames(1);
        const now = await chestDrawn();
        if (STRIP) await shoot(`08-edge-${String(i).padStart(2, '0')}`);
        if (now.scrollTop >= now.scrollable) break;
      }
      const tops = await page.evaluate('window.__edgeTops');
      const steps = tops.slice(1).map((top, i) => top - tops[i]);
      const square = await page.evaluate(`${root}.querySelector('[data-grid="stash"] .px-grid-cells > i').getBoundingClientRect().height`);
      check(tops[tops.length - 1] > tops[0], `held at the chest's foot, the chest scrolls down by itself (${tops[0]} to ${tops[tops.length - 1]}px)`);
      check(steps.every((d) => d >= 0 && d <= square / 2), `a little at a time, never a jump (largest step ${Math.max(...steps).toFixed(1)}px of a ${square}px square)`);
      const final = await chestDrawn();
      check(final.covered.length === 0 && !final.masked, `every square drawn while it scrolls (${final.covered.join(' ') || 'none'})`);
      const under = await page.evaluate(`(() => {
        const grid = ${root}.querySelector('[data-grid="stash"]');
        const cols = Number(grid.dataset.gridCols);
        const cells = grid.querySelectorAll('.px-grid-cells > i');
        const first = cells[0].getBoundingClientRect();
        const px = cells[1].getBoundingClientRect().left - first.left;
        const py = cells[cols].getBoundingClientRect().top - first.top;
        return { x: Math.floor((${atFoot.x} - first.left) / px), y: Math.min(Number(grid.dataset.gridRows) - 1, Math.floor((${atFoot.y} - first.top) / py)) };
      })()`);
      const ghost = await page.evaluate(`(() => { const g = ${root}.querySelector('.px-grid-ghost.is-foreign'); return g ? g.style.gridRow.replace(/ /g, '') : null; })()`);
      check(ghost?.startsWith(`${under.y + 1}/`) === true, `its ghost on the square under the pointer (row ${under.y + 1}: ${ghost})`);
      await shoot('09-edge-scrolled');
      const scrolledTo = final.scrollTop;
      await letGo(atFoot);
      const pile = (await packing('stash')).cargo.find((p) => p.cargoId === 'poke-ball');
      check(pile?.y === under.y, `let go, the Poké Balls are on that row (${pile?.x},${pile?.y})`);
      const kept = await chestDrawn();
      check(Math.abs(kept.scrollTop - scrolledTo) <= square, `and the chest stays where it was scrolled to (${scrolledTo} then ${kept.scrollTop})`);
      await shoot('10-edge-landed');
    }
  }
} finally {
  await browser.close();
}
await sleep(0);
if (faults.length > 0) {
  console.log(`\n${faults.length} fault(s)`);
  process.exitCode = 1;
}
