// YOUR TEAM's chest strip and its stage order, played with a real mouse
// (`scenes/TeamScene.ts`, `ui/teamView.ts`, `ui/chestList.ts`): a new game is
// given five more Pokémon beside its partner, six in all, so all six can go
// and THE CHEST be left empty. Then:
//
//   - one to six are taken by ENTER, and IN THE CHEST is the same height at
//     every count - with six going too, when its empty room is a drop target
//     that says what it is for (the captain, 29 Nov 2026: with six out the
//     chest went really small, and it was unclear where they go back);
//   - with six going, one on the stage dragged onto another stands in that
//     one's place and moves the others along, the lead dragged down the line
//     leads no longer, and one dragged onto the empty chest goes home;
//   - one in the chest dragged onto a stand on the stage goes in that place,
//     not at the end, and onto the stage's floor still goes at the end.
//
//   node tools/playtest/teamChest.mjs <test-mode build url> <out dir> [--port=CDP port] [--window=WxH] [--hall] [--before]
//
// `--hall` opens it at THE RAID ARENA's bench, on the hall's own choices,
// rather than on P in the yard. `--before` only photographs and measures,
// for a build from before the change.
//
// It plays a test-mode build at its own speed (`?testmode=pixels`), because
// the menus' arming times are game time and a paused loop never lets them pass.
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs, walkIntoBase } from './deploy.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [base, outDir = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
if (!base) {
  throw new Error('usage: teamChest.mjs <test-mode build url> <out dir> [--port=N] [--window=WxH] [--hall] [--before]');
}
const size = /^(\d+)x(\d+)$/.exec(option('window') ?? '1280x800');
const window = { width: Number(size[1]), height: Number(size[2]) };
const hall = args.includes('--hall');
const before = args.includes('--before');
const tag = `${window.width}x${window.height}${hall ? '-hall' : ''}`;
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
    const path = `${outDir}/${tag}-${name}.png`;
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
  /** Press on one thing, carry it in eight moves onto another, read what that is lit as, and let go. */
  const offer = async (fromSelector, toSelector, picture) => {
    const from = await centre(fromSelector);
    const to = await centre(toSelector);
    if (!from || !to) throw new Error(`nothing at ${from ? toSelector : fromSelector}`);
    await mouse('mouseMoved', { ...from, buttons: 0 });
    await mouse('mousePressed', from);
    for (let i = 1; i <= 8; i += 1) {
      await mouse('mouseMoved', { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 });
      await wait(30);
    }
    const lit = await page.evaluate(`document.querySelector(${JSON.stringify(toSelector)})?.className ?? ''`);
    if (picture) await shot(picture);
    await mouse('mouseReleased', to);
    await wait(500);
    await mouse('mouseMoved', { x: 4, y: 4, buttons: 0 });
    return lit;
  };

  const BASE = `${GAME}.scene.getScene('base')`;
  const baseReady = `${sceneIs('base')} && ${BASE}.ready`;
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  // A plain build asks a new player's name first; test mode never asks.
  await page.evaluate(`localStorage.clear(); localStorage.setItem('escape-from-pallet-town.player.name', 'PIP')`);
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await press('Space');
  await until(sceneIs('base'), 'the starter table');
  await until(`${BASE}?.takeStarterForDriver?.("bulbasaur") === true`, 'the starter');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    const partner = save.stash.pokemon[0];
    const more = [['pidgey', 7], ['spearow', 9], ['squirtle', 8], ['mankey', 6], ['oddish', 5]].map(([speciesId, level]) => ({
      id: speciesId + '-81',
      pokemon: { ...partner.pokemon, speciesId, level, currentHp: 999, xp: level * level * level, moves: ['Tackle'], nickname: null, heldItemId: null, primaryStatus: null },
    }));
    save.stash.pokemon = [...save.stash.pokemon, ...more];
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  await page.send('Page.navigate', { url: url.href });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await press('Space');
  await until(baseReady, 'the harbour');
  await wait(600);

  const menu = '#screens .team-menu';
  if (hall) {
    await press('Escape');
    await wait(300);
    // Into the hall and up to its bench, which is this screen on the hall's own choices.
    await walkIntoBase(page, 'raid-arena', { press, until, wait });
  } else {
    await page.evaluate(`${BASE}.openTeam()`);
  }
  await until(`Boolean(document.querySelector('${menu} [data-member]'))`, 'YOUR TEAM');
  await wait(600);
  const team = async () => (await page.evaluate(`${GAME}.scene.getScene('team').teamIds.join(',')`)).split(',').filter(Boolean);
  const chest = () =>
    page.evaluate(`(() => {
      const boxes = document.querySelector('${menu} .team-boxes')?.getBoundingClientRect();
      const pane = document.querySelector('${menu} .team-boxes .px-mon-tiles')?.getBoundingClientRect();
      return { boxes: Math.round(boxes?.height ?? 0), pane: Math.round(pane?.height ?? 0) };
    })()`);

  // One to six going, by ENTER; the strip measured at each.
  const heights = [];
  for (;;) {
    const going = (await team()).length;
    heights.push({ going, ...(await chest()) });
    await shot(`going-${going}`);
    if (going >= 6) break;
    const next = await page.evaluate(`document.querySelector('${menu} [data-drag-source^="box:"]:not([aria-disabled])')?.dataset.member ?? null`);
    if (!next) break;
    await page.evaluate(`document.querySelector('${menu} [data-member="${next}"]').focus()`);
    await wait(150);
    await press('Enter');
    await wait(450);
  }
  console.log(heights.map((each) => `${each.going} going: chest ${each.boxes}px, list ${each.pane}px`).join('\n'));
  check(heights.at(-1)?.going === 6, `all six go (${heights.at(-1)?.going})`);
  const tall = heights.map((each) => each.boxes);
  check(Math.max(...tall) - Math.min(...tall) <= 1, `IN THE CHEST keeps one height from one going to six (${tall.join(', ')})`);

  if (!before) {
    const room = `${menu} .team-boxes [data-drop-target="chest:all"].team-chest-room, ${menu} .team-boxes .team-chest-room`;
    check(Boolean(await page.evaluate(`document.querySelector(${JSON.stringify(room)})`)), 'with six going the chest shows its empty room');

    // Reorder on the stage, six going.
    let order = await team();
    const fourth = order[3];
    await offer(`${menu} [data-drag-source="stand:${fourth}"]`, `${menu} [data-drop-target="stand:${order[1]}"]`, 'drag-fourth-to-second');
    let now = await team();
    check(now[1] === fourth && now.length === 6, `the fourth dragged onto the second stands second (${order} -> ${now})`);
    check(now[0] === order[0], `and the lead still leads (${now[0]})`);
    order = now;
    await offer(`${menu} [data-drag-source="stand:${order[0]}"]`, `${menu} [data-drop-target="stand:${order[5]}"]`);
    now = await team();
    check(now[5] === order[0] && now[0] === order[1], `the lead dragged onto the sixth stands sixth, the second leads (${order} -> ${now})`);
    order = now;
    await offer(`${menu} [data-drag-source="stand:${order[2]}"]`, `${menu} [data-drop-target="stand:${order[0]}"]`);
    now = await team();
    check(now[0] === order[2], `the third dragged onto the lead leads (${order} -> ${now})`);
    order = now;

    // Back to the chest's empty room, and a chest Pokémon onto a place on the stage.
    const leaving = order[4];
    const lit = await offer(`${menu} [data-drag-source="stand:${leaving}"]`, room, 'drag-to-empty-chest');
    now = await team();
    check(/is-drag-target/.test(lit) && !now.includes(leaving) && now.length === 5, `one dragged onto the empty chest goes home (${now})`);
    const fivePane = await chest();
    check(Math.abs(fivePane.boxes - tall[0]) <= 1, `and the chest is the height it was (${fivePane.boxes} against ${tall[0]})`);
    order = now;
    await offer(`${menu} [data-drag-source="box:${leaving}"]`, `${menu} [data-drop-target="stand:${order[1]}"]`, 'drag-chest-to-second');
    now = await team();
    check(now[1] === leaving && now.length === 6, `dragged from the chest onto the second, it stands second (${order} -> ${now})`);
    // The floor still takes one at the end.
    await offer(`${menu} [data-drag-source="stand:${now[3]}"]`, room);
    order = await team();
    const back = now[3];
    await offer(`${menu} [data-drag-source="box:${back}"]`, `${menu} .team-cards`);
    now = await team();
    check(now.at(-1) === back && now.length === 6, `dragged onto the stage's floor, it goes at the end (${order} -> ${now})`);
    // ENTER and L as they were.
    await page.evaluate(`document.querySelector('${menu} [data-member="${now[2]}"]').focus()`);
    await wait(150);
    await press('KeyL');
    await wait(400);
    check((await team())[0] === now[2], `L still puts one in front (${await team()})`);
    const saved = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.lastBench ?? []`);
    check(saved.join(',') === (await team()).join(','), `the order is the bench the save holds (${saved})`);
    await shot('after-reorder');
  }
  await press('Escape');
  await wait(400);
} finally {
  await browser.close();
}
if (faults.length > 0) {
  console.error(`${faults.length} fault(s)`);
  process.exit(1);
}
console.log('all checks passed');
