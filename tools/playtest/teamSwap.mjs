// YOUR TEAM with six going and one more in THE CHEST, played as the captain
// played it (1 Dec 2026: a KOFFING caught on a raid, healed, and dragged onto
// the team, where it said "The team is full." and nothing moved). A new game
// is given six more Pokémon beside its partner - seven in all, the first six
// going - and then, with a real mouse, a real finger or the keyboard:
//
//   - the one in the chest dragged onto one standing takes its place, and the
//     one it took the place of goes into the chest where it lay;
//   - dragged onto the lead's place it leads;
//   - held over the stage's floor with six going, the stage is greyed solid,
//     never see-through to the harbour behind it;
//   - ENTER on one in the chest takes it in hand, and ENTER on one standing
//     swaps them; ESC puts it down again;
//   - on a phone a tap on one in the chest and a tap on one standing do the
//     same;
//   - every little picture in the title's pill sits whole inside it.
//
//   node tools/playtest/teamSwap.mjs <test-mode build url> <out dir> [--device=desktop|landscape|portrait] [--before]
//
// `--before` photographs and reports what happens without failing, for a
// build from before the change. It plays a test-mode build at its own speed
// (`?testmode=pixels`), because the menus' arming times are game time.
import { mkdirSync } from 'node:fs';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [base, outDir = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
if (!base) {
  throw new Error('usage: teamSwap.mjs <test-mode build url> <out dir> [--device=desktop|landscape|portrait] [--before]');
}
const deviceName = option('device') ?? 'desktop';
const device = DEVICES[deviceName];
if (!device) {
  throw new Error(`unknown device ${deviceName}`);
}
const before = args.includes('--before');
const url = new URL(base);
if (!url.searchParams.has('testmode')) url.searchParams.set('testmode', 'pixels');
mkdirSync(outDir, { recursive: true });

const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
const faults = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : before ? 'saw ' : 'FAIL'} ${what}`);
  if (!ok && !before) faults.push(what);
};
try {
  const page = await browser.openPage('about:blank');
  if (device.touch) await emulateDevice(page, device);
  const wait = sleep;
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
  const shot = async (name) => {
    await wait(250);
    const path = `${outDir}/${deviceName}-${name}.png`;
    await page.screenshot(path);
    console.log(`  ${path}`);
  };
  const mouse = (type, at) =>
    page.send('Input.dispatchMouseEvent', {
      type,
      x: at.x,
      y: at.y,
      button: at.buttons === 0 ? 'none' : 'left',
      buttons: at.buttons ?? (type === 'mouseReleased' ? 0 : 1),
      clickCount: type === 'mouseMoved' ? 0 : 1,
    });
  const centre = (selector) =>
    page.evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; })()`);
  /** Press on one thing, carry it in eight moves to a point, photograph it held there, and let go. */
  const carry = async (fromSelector, to, picture) => {
    const from = await centre(fromSelector);
    if (!from || !to) throw new Error(`nothing at ${from ? 'the target' : fromSelector}`);
    await mouse('mouseMoved', { ...from, buttons: 0 });
    await mouse('mousePressed', from);
    for (let i = 1; i <= 8; i += 1) {
      await mouse('mouseMoved', { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 });
      await wait(30);
    }
    const held = await page.evaluate(`(() => {
      const stage = document.querySelector('#screens .team-menu .team-stage');
      const under = document.elementFromPoint(${to.x}, ${to.y})?.closest('[data-drop-target]');
      return { stage: stage ? getComputedStyle(stage).opacity : null, stageClass: stage?.className ?? '', under: under?.className ?? '' };
    })()`);
    if (picture) await shot(picture);
    await mouse('mouseReleased', to);
    await wait(500);
    await mouse('mouseMoved', { x: 4, y: 4, buttons: 0 });
    return held;
  };
  const status = () => page.evaluate(`document.querySelector('#screens .team-menu .px-status-line')?.textContent ?? ''`);

  const BASE = `${GAME}.scene.getScene('base')`;
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await press('Space');
  await until(sceneIs('base'), 'the starter table');
  await until(`${BASE}?.takeStarterForDriver?.("bulbasaur") === true`, 'the starter');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
  // The captain's team: six going, a KOFFING at level 14 caught and healed, in the chest.
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    const partner = save.stash.pokemon[0];
    const more = [['pidgey', 7], ['spearow', 9], ['zubat', 10], ['drowzee', 4], ['doduo', 9], ['koffing', 14]].map(([speciesId, level]) => ({
      id: speciesId + '-81',
      pokemon: { ...partner.pokemon, speciesId, level, currentHp: 999, xp: level * level * level, moves: ['Tackle'], nickname: null, heldItemId: null, primaryStatus: null },
    }));
    save.stash.pokemon = [...save.stash.pokemon, ...more];
    save.raidProgress = { ...(save.raidProgress ?? {}), lastBench: save.stash.pokemon.slice(0, 6).map((stored) => stored.id) };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await press('Space');
  await until(`${sceneIs('base')} && ${BASE}.ready`, 'the harbour');
  await wait(600);

  const menu = '#screens .team-menu';
  await page.evaluate(`${BASE}.openTeam()`);
  await until(`Boolean(document.querySelector('${menu} [data-member]'))`, 'YOUR TEAM');
  await wait(600);
  const team = async () => (await page.evaluate(`${GAME}.scene.getScene('team').teamIds.join(',')`)).split(',').filter(Boolean);
  const chestOrder = () => page.evaluate(`[...document.querySelectorAll('${menu} [data-drag-source^="box:"]')].map((tile) => tile.dataset.member)`);
  await shot('opened');

  // The title's pill: each little picture inside it, none cut.
  const pill = await page.evaluate(`(() => {
    const aside = document.querySelector('${menu} .px-title-aside')?.getBoundingClientRect();
    return [...document.querySelectorAll('${menu} .px-title-aside .px-mon-icon')].map((icon) => {
      const r = icon.getBoundingClientRect();
      return { top: r.top - aside.top, bottom: aside.bottom - r.bottom };
    });
  })()`);
  check(pill.length === 6 && pill.every((each) => each.top >= -0.5 && each.bottom >= -0.5), `the pill's six pictures sit inside it (${pill.map((each) => `${each.top.toFixed(1)}/${each.bottom.toFixed(1)}`).join(' ')})`);

  let order = await team();
  check(order.length === 6 && !order.includes('koffing-81'), `six going, KOFFING in the chest (${order})`);
  const koffingAt = (await chestOrder()).indexOf('koffing-81');

  if (device.touch) {
    // A finger drag first: only a mouse is dragged on a menu (`ui/menuDrag.ts`),
    // so a finger carried from KOFFING to the fourth must move nobody - and
    // must not be taken as a tap on either.
    const tile = await centre(`${menu} [data-member="koffing-81"]`);
    const far = await centre(`${menu} [data-member="${order[3]}"]`);
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [tile] });
    for (let i = 1; i <= 8; i += 1) {
      await page.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: tile.x + ((far.x - tile.x) * i) / 8, y: tile.y + ((far.y - tile.y) * i) / 8 }] });
      await wait(30);
    }
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await wait(400);
    check((await team()).join() === order.join(), `a finger dragged from KOFFING to the fourth moves nobody (${await team()})`);
    console.log(`  status after the finger drag: ${await status()}`);
    // A finger: a tap on KOFFING, then a tap on the fourth standing.
    await touchTap(page, tile.x, tile.y);
    await wait(400);
    await shot('tap-koffing');
    console.log(`  status after the tap: ${await status()}`);
    const fourth = order[3];
    const stand = await centre(`${menu} [data-member="${fourth}"]`);
    await touchTap(page, stand.x, stand.y);
    await wait(500);
    await shot('tap-stand');
    const now = await team();
    check(now[3] === 'koffing-81' && !now.includes(fourth), `a tap on KOFFING and a tap on the fourth swaps them (${order} -> ${now})`);
    check((await chestOrder()).indexOf(fourth) === koffingAt, `the fourth lies in the chest where KOFFING lay (${await chestOrder()})`);
  } else mouse: {
    // A mouse: KOFFING carried onto the fourth standing.
    const fourth = order[3];
    const target = await centre(`${menu} [data-drop-target="stand:${fourth}"]`);
    const held = await carry(`${menu} [data-drag-source="box:koffing-81"]`, target, 'drag-koffing-over-fourth');
    console.log(`  held over the fourth: ${held.under}`);
    let now = await team();
    console.log(`  status after the drop: ${await status()}`);
    check(now[3] === 'koffing-81' && !now.includes(fourth) && now.length === 6, `KOFFING dragged onto the fourth takes its place (${order} -> ${now})`);
    check((await chestOrder()).indexOf(fourth) === koffingAt, `and the fourth lies in the chest where KOFFING lay (${await chestOrder()})`);
    await shot('after-drag-swap');
    if (before) {
      // What ENTER on KOFFING does on a build from before the change.
      await page.evaluate(`document.querySelector('${menu} [data-member="koffing-81"]').focus()`);
      await wait(150);
      await press('Enter');
      await wait(400);
      console.log(`  status after ENTER on KOFFING: ${await status()} (team ${await team()})`);
      await shot('enter-koffing');
      break mouse;
    }

    // Onto the lead's place: it leads.
    order = now;
    const lead = order[0];
    await carry(`${menu} [data-drag-source="box:${fourth}"]`, await centre(`${menu} [data-drop-target="stand:${lead}"]`));
    now = await team();
    check(now[0] === fourth && !now.includes(lead), `dragged onto the lead's place it leads (${order} -> ${now})`);
    console.log(`  status: ${await status()}`);

    // Over the stage's floor with six going: greyed, and solid.
    order = now;
    const box = await page.evaluate(`(() => { const r = document.querySelector('${menu} .team-cards')?.getBoundingClientRect() ?? document.querySelector('${menu} .team-stage').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + 4 }; })()`);
    const floor = await carry(`${menu} [data-drag-source="box:${lead}"]`, box, 'drag-over-full-floor');
    check(floor.stage === '1', `the stage is never see-through while one is held over it (opacity ${floor.stage})`);
    check((await team()).join() === order.join(), 'and let go on the floor, nobody moves');

    // The keyboard: ENTER on one in the chest, then ENTER on one standing.
    await page.evaluate(`document.querySelector('${menu} [data-member="${lead}"]').focus()`);
    await wait(150);
    await press('Enter');
    await wait(400);
    await shot('enter-in-hand');
    console.log(`  status after ENTER in the chest: ${await status()}`);
    const focused = await page.evaluate(`document.activeElement?.closest('[data-member]')?.dataset.member ?? null`);
    check(order.includes(focused ?? ''), `ENTER in the chest puts the cursor on the team (${focused})`);
    // ESC puts it down, and the screen stays open.
    await press('Escape');
    await wait(400);
    check(await page.evaluate(`Boolean(document.querySelector('${menu}'))`), 'ESC with one in hand puts it down rather than closing');
    await page.evaluate(`document.querySelector('${menu} [data-member="${lead}"]').focus()`);
    await wait(150);
    await press('Enter');
    await wait(400);
    await press('ArrowRight');
    await wait(200);
    const swapWith = await page.evaluate(`document.activeElement?.closest('[data-member]')?.dataset.member ?? null`);
    await press('Enter');
    await wait(500);
    now = await team();
    check(now.includes(lead) && !now.includes(swapWith) && now.length === 6, `ENTER on one standing swaps it with the one in hand (${order} -> ${now}, out ${swapWith})`);
    await shot('enter-swapped');
  }
  const saved = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.lastBench ?? []`);
  check(saved.join(',') === (await team()).join(','), `the team is the bench the save holds (${saved})`);
  await press('Escape');
  await wait(400);
} finally {
  await browser.close();
}
if (faults.length > 0) {
  console.error(`${faults.length} fault(s)`);
  process.exit(1);
}
console.log(before ? 'reported' : 'all checks passed');
