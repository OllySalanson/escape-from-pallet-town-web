// BROCK'S WORKSHOP: his slate with every machine on it in chalk, and the one
// looked at between the player and him, filling with its colours as its parts
// come in (`src/game/base/workshopShown.ts`).
//
//   node tools/playtest/workshop.mjs <test-mode build url> <out-dir> [after|before]
//        [--at=first,nothing,partway,ready,standing,all] [--sizes=1280x720,portrait,small] [--knocks]
//
// `--at` is the save it is stood at with: nobody has ever seen it, and his crate
// is opened there and then, with his slate clean but for the one it is all of; no part put by; some of four of them;
// the parts of RESCUE I; three machines standing and the BEACON's parts put by;
// and all seven standing. `--sizes` is a window, or a phone of `phone.mjs`,
// which is then played by touch alone. `--knocks` films BROCK coming over to a
// machine and knocking its parts in, step by step, and nothing else. `before` photographs what his plans
// opened on a build from before it was a room, and holds nothing.
//
// It opens it from his plans on the wall, and then: everything to press is on
// the screen, a fingertip big, over no other machine and with no word cut; each
// of the seven can be turned to, and the foot is about that one; one he cannot
// build goes nowhere and spends nothing, and the part it is short of jumps; one he can goes out into the yard,
// spends nothing until it is put down, and with BACK is come back to; put down,
// it hangs in its colours and MOVE is the press for it; the way out is his room;
// the X and, on a laptop, the big button are where BAG has them; and a phone's
// OK and BACK stay on the glass, over nothing, and work. The first of all is
// built by one press and stands with no other, once: his crate is never full twice.
// Exits 1 on any failure, with a picture of each step.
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
  nothing: { items: {}, built: [], opened: true },
  partway: { items: { 'radio-valve': 2, 'parts-crate': 1, 'linen-roll': 2, 'lamp-oil': 1 }, built: [], opened: true },
  ready: { items: { 'parts-crate': 5, 'radio-valve': 1 }, built: [], opened: true },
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
  const { items, built, unseen = false, opened: crateOpened = false } = STAGES[stage];
  const { page, phone, frames, wait, real, base, shot, until, key, check, press, openBy, crossToTheButton } = await standInTheHall(browser, {
    url, out, stage: 'twentieth', name: stage, size, faults, items, at: AT, room: 'brocks-workshop', save: { workshopUpgrades: built, workshopShown: !unseen, ...(crateOpened ? { brocksCrateOpened: true } : {}) },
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
  const inTheYard = `(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && b.placing !== null; })()`;
  const saidOutThere = `(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && b.dialogBox?.visible; })()`;
  /** Back before his plans, with nothing being said. */
  const toHisRoom = async () => {
    await page.evaluate(`(${GAME}.scene.getScene('base').scene.restart({ room: 'brocks-workshop', at: ${JSON.stringify(AT)}, facing: 'up' }), 0)`);
    await frames(6);
    await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && !b.dialogBox?.visible; })()`, 'his room');
    await wait(500);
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
        // A phone's OK and BACK, kept on the glass with his slate open.
        discs: [...document.querySelectorAll('.touch-pad .tp-buttons [data-key]')].filter((el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== 'hidden').map((el) => ({ on: el.dataset.key, ...box(el) })),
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
      check(at.discs.length === 2, `${when}: OK and BACK are on the glass (${at.discs.map(({ on }) => on)})`);
      const beneath = [...at.presses, ...at.parts].filter((each) => at.discs.some((disc) => over(each, disc)));
      check(beneath.length === 0, `${when}: with nothing under them${beneath.length ? `: ${beneath.map(({ on, says }) => on ?? says)}` : ''}`);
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
    check(first.machines.find(({ id }) => id === 'secure-locker-1').state === 'ready' && opening.says === 'Build', `his crate has every part of it (${opening.says})`);
    check(opening.parts.length > 0 && !(await page.evaluate(`Boolean(document.querySelector('.works-floor .part-tag.is-short'))`)), `and they are all in (${opening.parts.map(({ says }) => says).join(', ')})`);
    // OK on the pad, or ENTER: the press a newcomer has.
    await openBy(phone ? 'Space' : 'Enter');
    await until(inTheYard, 'the yard, with it');
    await wait(450);
    await shot('3-where-it-goes');
    await until(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.workshopUpgrades.includes('secure-locker-1')`, 'it built, with nothing else pressed');
    await until(saidOutThere, 'what is said of it');
    await wait(900);
    await shot('4-it-stands');
    check(((await stored()).items['parts-crate'] ?? 0) === 0, `its parts are spent, and there is no more in his crate (${JSON.stringify((await stored()).items)})`);
    await toHisRoom();
    await openBy('Space');
    await opened('his workshop the second time');
    check((await seen()).hung.length === 7, 'the next time, all seven are up there');
    check(((await stored()).items['parts-crate'] ?? 0) === 0, 'and his crate is not full again');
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
    // OK and ENTER are the same press as BUILD: on a phone the pad's, for the button has been pressed on every other one.
    // Screens hold still in test mode unless the address asks (`screensMove`): asked for this one press, and what moves is held at the top of its jump.
    await page.evaluate(`(() => { const to = new URL(location.href); to.searchParams.set('menumotion', ''); history.replaceState(null, '', to);
      const animate = Element.prototype.animate; window.__moved = []; window.__still = () => { Element.prototype.animate = animate; window.__moved.forEach(({ move }) => move.cancel()); to.searchParams.delete('menumotion'); history.replaceState(null, '', to); };
      Element.prototype.animate = function (...how) { const move = animate.apply(this, how); move.pause(); move.currentTime = 140; window.__moved.push({ what: this.className + ' ' + this.textContent.trim(), move }); return move; }; })()`);
    if (phone) await openBy('Space');
    else await act();
    const jumping = await page.evaluate(`window.__moved.map(({ what }) => what).filter((what) => /part-tag|works-machine|^ *$/.test(what))`);
    check(jumping.length > 0 && (cannot.state !== 'short' || jumping.every((each) => each.includes('is-short'))), `${cannot.id}: what it is short of jumps (${jumping.join(', ') || 'nothing'})`);
    await shot('4-cannot-yet');
    await page.evaluate('window.__still()');
    check(await page.evaluate(sceneIs('workshop')), `${cannot.id} cannot be built yet, and nobody goes anywhere`);
    check(JSON.stringify(await stored()) === was, 'and nothing is spent');
  }

  // One he can: out in the yard, back again with nothing spent, and out once more to put it down.
  const can = first.machines.find(({ state }) => state === 'ready');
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
    await until(saidOutThere, 'what is said of it');
    await wait(600);
    await shot('7-put-down');
    const now = await stored();
    check(Object.keys(JSON.parse(was).items).some((itemId) => (now.items[itemId] ?? 0) < JSON.parse(was).items[itemId]), `its parts are spent as it is put down (${JSON.stringify(now.items)})`);
    // Back to his plans: it hangs there in its colours, and can be moved.
    await toHisRoom();
    await openBy('Space');
    await opened('his workshop, with it built');
    await turnTo(can.id);
    check((await seen()).says === 'Move', `${can.id} stands, and can be moved`);
    await shot('8-built');
  }

  // The way out, and BAG's X and big button over the same spot.
  const frame = await seen();
  await openBy('Escape');
  await until(`!${sceneIs('workshop')}`, 'his room again');
  await wait(300);
  check(await base(`b.currentTile.x === ${AT.x} && b.currentTile.y === ${AT.y} && b.room?.id === 'brocks-workshop'`), 'the way back is where they stood');
  await shot('9-his-room-again');
  await page.evaluate(`(${GAME}.scene.getScene('base').openThings(), 0)`);
  await until(`${sceneIs('things')} && Boolean(document.querySelector('.is-kit .kit-room .kit-foot .kit-press'))`, 'BAG');
  await real(400);
  await wait(200);
  const bag = await seen();
  // A phone's foot is beside OK and BACK, which BAG has no room for: the X alone is the same.
  for (const part of phone ? ['close'] : ['close', 'foot', 'big']) {
    // A button is as wide as its word, so it is where it begins that has to stay.
    const side = ({ x }) => x;
    const moved = Math.max(Math.abs(side(bag[part]) - side(frame[part])), Math.abs(bag[part].y - frame[part].y), Math.abs(bag[part].tall - frame[part].tall));
    check(moved <= 1.5, `the ${part} is where BAG has it${moved > 1.5 ? ` (${JSON.stringify(frame[part])} is ${JSON.stringify(bag[part])})` : ''}`);
  }
}
