// BROCK'S WORKSHOP: his slate with every machine on it in chalk, and the one
// looked at between the player and him, filling with its colours as its parts
// come in (`src/game/base/workshopShown.ts`).
//
//   node tools/playtest/workshop.mjs <test-mode build url> <out-dir> [after|before]
//        [--at=first,nothing,partway,ready,standing,all] [--sizes=1280x720,portrait,small] [--knocks]
//
// `--at` is the save it is stood at with: nobody has ever seen it, and his
// slate is clean but for the one he means; no part put by; some of four of them;
// the parts of RESCUE I; three machines standing and the BEACON's parts put by;
// and all seven standing. `--sizes` is a window, or a phone of `phone.mjs`,
// which is then played by touch alone. `--knocks` films BROCK coming over to a
// machine and knocking its parts in, step by step, and nothing else. `before` photographs what his plans
// opened on a build from before it was a room, and holds nothing.
//
// It opens it from his plans on the wall, and then: everything to press is on
// the screen, a fingertip big, over no other machine and with no word cut; each
// of the seven can be turned to, and the foot is about that one; one he cannot
// build goes nowhere and spends nothing; one he can goes out into the yard,
// spends nothing until it is put down, and with BACK is come back to; put down,
// it hangs in its colours and MOVE is the press for it; the way out is his room;
// and the X and the big button are where BAG has them. Exits 1 on any failure,
// with a picture of each step.
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { FINGERTIP, standInTheHall } from './hallScreens.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url = 'http://localhost:4173/', out = 'workshop-shots', which = 'after'] = args.filter((arg) => !arg.startsWith('--'));
const before = which === 'before';
const knocking = args.includes('--knocks');
const ALL = ['radio-mast', 'beacon', 'secure-locker-1', 'secure-locker-2', 'recovery-bay-1', 'recovery-bay-2', 'quarantine-ward'];
const STAGES = {
  first: { items: {}, built: [], unseen: true },
  nothing: { items: {}, built: [] },
  partway: { items: { 'radio-valve': 2, 'parts-crate': 1, 'linen-roll': 2, 'lamp-oil': 1 }, built: [] },
  ready: { items: { 'parts-crate': 5, 'radio-valve': 1 }, built: [] },
  standing: { items: { 'lamp-oil': 4, 'cable-coil': 3, 'mooring-rope': 1 }, built: ['radio-mast', 'secure-locker-1', 'recovery-bay-1'] },
  all: { items: {}, built: ALL },
};
const stages = (option('at') ?? Object.keys(STAGES).join()).split(',');
const sizes = (option('sizes') ?? '1280x720,portrait,small').split(',');
/** Before his plans, on the back wall of his room. */
const AT = { x: 9, y: 2 };
mkdirSync(out, { recursive: true });

const faults = [];
const browser = await launchBrowser({ window: { width: 1280, height: 720 } });
try {
  for (const stage of stages) {
    for (const size of sizes) {
      await play(stage, size).catch((error) => {
        console.log(`FAIL ${stage}-${size}: ${error.message}`);
        faults.push(`${stage}-${size}: ${error.message}`);
      });
    }
  }
} finally {
  await browser.close();
}
console.log(faults.length === 0 ? 'all as it should be' : `${faults.length} faults:\n${faults.join('\n')}`);
process.exitCode = faults.length === 0 || before ? 0 : 1;

async function play(stage, size) {
  const { items, built, unseen = false } = STAGES[stage];
  const { page, phone, frames, wait, real, base, shot, until, key, check, press, openBy, crossToTheButton } = await standInTheHall(browser, {
    url, out, stage: 'twentieth', name: stage, size, faults, items, at: AT, room: 'brocks-workshop', save: { workshopUpgrades: built, workshopShown: !unseen },
  });
  await shot('1-his-room');
  await openBy('Space');
  if (before) {
    await until(sceneIs('hub'), 'his workshop');
    await real(400);
    await wait(900);
    await shot('2-opened');
    return;
  }
  const settled = `Boolean(document.querySelector('.workshop-menu .kit-room .works-machine'))`;
  const opened = async (what) => {
    await until(settled, what);
    await real(450);
    await wait(300);
  };
  await opened("BROCK'S WORKSHOP");
  await shot('2-opened');

  const workshop = () => page.evaluate(`${GAME}.scene.getScene('workshop').describeForTest()`);
  const stored = () => page.evaluate(`(() => { const s = JSON.parse(localStorage.getItem('${SAVE_KEY}')); return { built: s.raidProgress.workshopUpgrades ?? [], places: s.raidProgress.fixturePlaces ?? {}, items: s.stash.items }; })()`);
  /** What is on the screen: every button's box, and any word a box cuts. */
  const seen = () =>
    page.evaluate(`(() => {
      const root = document.querySelector('.is-kit');
      const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, wide: r.width, tall: r.height }; };
      const only = (selector) => { const el = root.querySelector(selector); return el ? box(el) : null; };
      return {
        hung: [...root.querySelectorAll('[data-machine]')].map((el) => ({ id: el.dataset.machine, ...box(el) })),
        presses: [...root.querySelectorAll('button')].map((el) => ({ on: el.className + ' ' + (el.dataset.machine ?? ''), ...box(el) })),
        big: only('.kit-foot .kit-press:not(.is-quiet)'), close: only('.kit-close'), foot: only('.kit-foot'), sign: only('.kit-sign'),
        near: only('.works-machine'), parts: [...root.querySelectorAll('.works-floor .part-tag')].map((el) => ({ says: el.textContent.trim(), ...box(el) })),
        // The middle of them, below the head: the picture BROCK is in has room round him for his hammer.
        who: [...root.querySelectorAll('.works-who')].map((el) => { const { x, y, wide, tall } = box(el); const u = tall / 96; return { x: x + wide / 2 - 9 * u, y: y + tall * 0.6, wide: 18 * u, tall: tall * 0.36 }; }),
        says: root.querySelector('.kit-foot .kit-press span')?.textContent.trim(), name: root.querySelector('.kit-foot .kit-name')?.textContent, does: root.querySelector('.kit-foot .kit-does')?.textContent,
        cut: [...root.querySelectorAll('.kit-sign, .kit-press span, .kit-name, .kit-does, .part-tag')].filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0).map((el) => el.textContent),
        wide: innerWidth, high: innerHeight,
      };
    })()`);
  const middle = ({ x, y, wide, tall }) => [x + wide / 2, y + tall / 2];
  const over = (a, b) => a.x + a.wide > b.x + 0.5 && b.x + b.wide > a.x + 0.5 && a.y + a.tall > b.y + 0.5 && b.y + b.tall > a.y + 0.5;
  const fits = (at, when) => {
    const off = [...at.presses, ...at.parts].filter(({ x, y, wide, tall }) => x < -1 || y < -1 || x + wide > at.wide + 1 || y + tall > at.high + 1);
    check(off.length === 0, `${when}: everything is on the screen${off.length ? `: not ${off.map(({ on, says }) => on ?? says)}` : ''}`);
    check(at.cut.length === 0, `${when}: no word is cut off${at.cut.length ? `: ${at.cut}` : ''}`);
    const crossed = at.hung.flatMap((a, index) => at.hung.slice(index + 1).filter((b) => over(a, b)).map((b) => `${a.id} and ${b.id}`));
    check(crossed.length === 0, `${when}: no machine is over another${crossed.length ? `: ${crossed}` : ''}`);
    const underFoot = [...at.parts, at.near, ...at.who].filter((each) => over(each, at.foot));
    check(underFoot.length === 0, `${when}: nothing on the floor is under the foot`);
    const onSomebody = at.parts.filter((part) => at.who.some((who) => over(part, who)));
    check(onSomebody.length === 0, `${when}: no part lies over anybody${onSomebody.length ? `: ${onSomebody.map(({ says }) => says)}` : ''}`);
    if (phone) {
      const small = at.presses.filter(({ wide, tall }) => Math.min(wide, tall) < FINGERTIP - 0.5);
      check(small.length === 0, `${when}: and a fingertip big${small.length ? `: not ${small.map(({ on, wide, tall }) => `${on} ${Math.round(wide)}x${Math.round(tall)}`)}` : ''}`);
    }
  };
  /** Turns to one of them: a tap on it, or the arrows to it. */
  const turnTo = async (id) => {
    if (phone) {
      await press(...middle((await seen()).hung.find((each) => each.id === id)));
    } else {
      await page.evaluate(`document.querySelector('[data-machine="${id}"]').focus()`);
    }
    await frames(2);
  };
  const act = async () => {
    if (phone) await press(...middle((await seen()).big));
    else await key('Enter');
  };

  if (knocking) {
    // From the widest to the next with a part in it: the page's own clock is stopped and set to each step.
    await turnTo('quarantine-ward');
    await real(1100);
    await page.screenshot(`${out}/${stage}-${size}-knock-00.png`);
    const to = (await workshop()).machines.find(({ share, state }) => share > 0 && state !== 'built').id;
    await page.evaluate(`document.querySelector('[data-machine="${to}"]').focus(); for (const each of document.querySelector('.works-now').getAnimations({ subtree: true })) each.pause();`);
    for (const [index, at] of [0, 90, 200, 330, 420, 500, 660, 800, 960].entries()) {
      await page.evaluate(`for (const each of document.querySelector('.works-now').getAnimations({ subtree: true })) each.currentTime = ${at};`);
      await page.screenshot(`${out}/${stage}-${size}-knock-0${index + 1}.png`);
    }
    return;
  }

  const first = await workshop();
  const opening = await seen();
  console.log(`     on ${first.chosen}: ${opening.name} | ${opening.does} | ${opening.says}`);
  fits(opening, 'as it opens');
  if (unseen) {
    check(opening.hung.length === 1 && opening.hung[0].id === 'secure-locker-1', `the first time there is only the one he means (${opening.hung.map(({ id }) => id)})`);
    check(await page.evaluate(`getComputedStyle(document.querySelector('[data-machine]')).opacity === '0' && !document.querySelector('[data-mark]')`), 'and nothing on his slate behind it');
    await act();
    await frames(4);
    check(await page.evaluate(sceneIs('workshop')), 'it cannot be built yet, and nobody goes anywhere');
    if (phone) await press(...middle(opening.close));
    else await key('Escape');
    await until(`${sceneIs('base')} && !${sceneIs('workshop')}`, 'his room again');
    await wait(600);
    await openBy('Space');
    await opened('his workshop the second time');
    check((await seen()).hung.length === 7, 'the next time, all seven are up there');
    await shot('3-the-next-time');
    return;
  }
  const wanted = { nothing: 'secure-locker-1', ready: 'secure-locker-1', standing: 'beacon' }[stage];
  if (wanted) check(first.chosen === wanted, `it opens on ${wanted} (${first.chosen})`);

  // Every one of the seven, and what is said of it.
  for (const { id, state } of first.machines) {
    await turnTo(id);
    const now = await seen();
    const { chosen } = await workshop();
    check(chosen === id, `${id} is between them once it is turned to`);
    const says = { built: /^(Move|Built)$/, ready: /^Build$/, short: /^Build$/, waits: /^After / }[state];
    check(says.test(now.says), `${id} is ${state}, and its press says ${now.says}`);
    check((now.parts.length > 0) === (state === 'short' || state === 'ready'), `${id}: its parts are at its foot only while there is something to build it with (${now.parts.map((part) => part.says).join(', ') || 'none'})`);
    fits(now, id);
    if (stage === 'partway' || stage === 'standing') await shot(`3-${id}`);
  }

  if (!phone) {
    // The arrows alone reach all seven, and never leave them.
    const reached = new Set();
    const steps = ['ArrowUp', 'ArrowUp', ...Array(8).fill('ArrowLeft'), ...Array(8).fill('ArrowRight'), 'ArrowDown', ...Array(8).fill('ArrowLeft'), ...Array(8).fill('ArrowRight'), 'ArrowDown', ...Array(8).fill('ArrowLeft'), ...Array(8).fill('ArrowRight'), 'ArrowUp', 'ArrowUp'];
    for (const code of steps) {
      await key(code);
      const focus = await page.evaluate('document.activeElement?.dataset?.machine ?? null');
      if (focus === null) check(false, `${code} left the machines`);
      else reached.add(focus);
    }
    check(reached.size === 7, `the arrows reach all seven (${[...reached].join(', ')})`);
    await crossToTheButton('workshop');
  }

  // One he cannot build: nothing happens, and nothing is spent.
  const cannot = first.machines.find(({ state }) => state === 'short') ?? first.machines.find(({ state }) => state === 'waits');
  if (cannot) {
    const was = JSON.stringify(await stored());
    await turnTo(cannot.id);
    await act();
    await frames(4);
    await shot('4-cannot-yet');
    check(await page.evaluate(sceneIs('workshop')), `${cannot.id} cannot be built yet, and nobody goes anywhere`);
    check(JSON.stringify(await stored()) === was, 'and nothing is spent');
  }

  // One he can: out in the yard, back again with nothing spent, and out once more to put it down.
  const can = first.machines.find(({ state }) => state === 'ready');
  const inTheYard = `(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && b.placing !== null; })()`;
  const thumb = phone ? 'Space' : 'Enter';
  if (can) {
    const was = JSON.stringify(await stored());
    await turnTo(can.id);
    await shot('5-ready');
    await act();
    await until(inTheYard, `the yard, with ${can.id}`);
    await wait(600);
    await shot('6-in-the-yard');
    check(JSON.stringify(await stored()) === was, 'out in the yard with it, and nothing is spent yet');
    await openBy('Escape');
    await opened('his workshop again');
    check((await workshop()).chosen === can.id, 'BACK is his workshop, on the same machine');
    check(JSON.stringify(await stored()) === was, 'with nothing spent');
    await act();
    await until(inTheYard, 'the yard again');
    await wait(500);
    await openBy(thumb);
    await until(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.workshopUpgrades.includes('${can.id}')`, `${can.id} built`);
    await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && b.dialogBox?.visible; })()`, 'what is said of it');
    await wait(600);
    await shot('7-put-down');
    const now = await stored();
    check(Object.keys(JSON.parse(was).items).some((itemId) => (now.items[itemId] ?? 0) < JSON.parse(was).items[itemId]), `its parts are spent as it is put down (${JSON.stringify(now.items)})`);
    // Back to his plans: it hangs there in its colours, and can be moved.
    await page.evaluate(`(${GAME}.scene.getScene('base').scene.restart({ room: 'brocks-workshop', at: ${JSON.stringify(AT)}, facing: 'up' }), 0)`);
    await frames(6);
    await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && !b.dialogBox?.visible; })()`, 'his room');
    await wait(500);
    await openBy('Space');
    await opened('his workshop, with it built');
    await turnTo(can.id);
    check((await seen()).says === 'Move', `${can.id} stands, and can be moved`);
    await shot('8-built');
  }

  // The way out, and BAG's X and big button over the same spot.
  const frame = await seen();
  if (phone) await press(...middle(frame.close));
  else await key('Escape');
  await until(`!${sceneIs('workshop')}`, 'his room again');
  await wait(300);
  check(await base(`b.currentTile.x === ${AT.x} && b.currentTile.y === ${AT.y} && b.room?.id === 'brocks-workshop'`), 'the way back is where they stood');
  await shot('9-his-room-again');
  await page.evaluate(`(${GAME}.scene.getScene('base').openThings(), 0)`);
  await until(`${sceneIs('things')} && Boolean(document.querySelector('.is-kit .kit-room .kit-foot .kit-press'))`, 'BAG');
  await real(400);
  await wait(200);
  const bag = await seen();
  // On its side a phone has room for him and the machine only at a smaller pixel than BAG's, and the X alone is the same.
  for (const part of size === 'landscape' ? ['close'] : ['close', 'foot', 'big']) {
    // A laptop's button is as wide as its word, so there it is where it begins that has to stay.
    const side = ({ x, wide }) => (phone ? x + wide : x);
    const moved = Math.max(Math.abs(side(bag[part]) - side(frame[part])), Math.abs(bag[part].y - frame[part].y), Math.abs(bag[part].tall - frame[part].tall));
    check(moved <= 1.5, `the ${part} is where BAG has it${moved > 1.5 ? ` (${JSON.stringify(frame[part])} is ${JSON.stringify(bag[part])})` : ''}`);
  }
}
