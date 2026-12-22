// BILL'S shop: his goods stood on his counter, him behind it with the one looked
// at over his head, and the player's own green bag open in front of him for it
// to drop into (`src/game/scenes/BillScene.ts`).
//
//   node tools/playtest/billShop.mjs <test-mode build url> <out-dir> [after|before]
//        [--at=first,short,full] [--sizes=1280x720,portrait,small] [--moves]
//
// `--at` is the save it is stood at with: a new face with enough for a POTION;
// one with less money than anything costs; and somebody he deals with in
// everything, with parts for a trade, so his counter is as full as it ever is.
// `--sizes` is a window, or a phone of `phone.mjs`, which is then played by
// touch alone. `--moves` films a thing going up into his hands and down into
// the bag, step by step, and nothing else (the page must be opened with
// `menumotion`). `before` photographs his list on a build from before it was a
// counter, and holds nothing.
//
// It opens it from BILL'S LIST on the wall, and then: everything to press is on
// the screen, a fingertip big, over nothing else and with no word cut; each
// thing can be turned to, is in his hands, and the foot is about that one; what
// there is no money for spends nothing; BUY only holds it out, a double press
// buys nothing, PAY buys one and it is in the bag, and he holds out another;
// BACK spends nothing; a trade is asked twice too, takes its parts and is off
// the counter; and the way out is his room, where they stood. Exits 1 on any
// failure, with a picture of each step.
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { FINGERTIP, standInTheHall } from './hallScreens.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url = 'http://localhost:4173/', out = 'bill-shop-shots', which = 'after'] = args.filter((arg) => !arg.startsWith('--'));
const before = which === 'before';
const filming = args.includes('--moves');
const STAGES = {
  first: { items: { money: 320 }, save: { traderMoneySpent: 0 } },
  short: { items: { money: 60 }, save: { traderMoneySpent: 0 } },
  full: { items: { money: 1840, 'parts-crate': 3, 'cable-coil': 1, 'linen-roll': 1 }, save: { traderMoneySpent: 5200 } },
};
const stages = (option('at') ?? Object.keys(STAGES).join()).split(',');
const sizes = (option('sizes') ?? '1280x720,portrait,small').split(',');
/** Before BILL'S LIST, on the back wall of his room. */
const AT = { x: 12, y: 3 };
/** Longer than a second press is not listened to for (`RELEASE_ARMING_MS`). */
const LET_GO_MS = 560;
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
  const { items, save } = STAGES[stage];
  const { page, phone, frames, wait, real, base, shot, until, key, check, press, openBy, crossToTheButton } = await standInTheHall(browser, {
    url, out, stage: 'twentieth', name: stage, size, faults, items, at: AT, room: 'bills-cottage', save,
  });
  await shot('1-his-room');
  await openBy('Space');
  if (before) {
    await until(sceneIs('hub'), 'his list');
    await real(400);
    await wait(900);
    await shot('2-opened');
    await page.evaluate(`document.querySelector('[data-buy="potion"]')?.click()`);
    await wait(300);
    await shot('3-asked');
    return;
  }
  await until(`Boolean(document.querySelector('.bill-menu .kit-room .bill-held'))`, "BILL'S shop");
  await real(450);
  await wait(300);
  await shot('2-opened');

  const shop = () => page.evaluate(`${GAME}.scene.getScene('bill').describeForTest()`);
  const stored = () => page.evaluate(`(() => { const s = JSON.parse(localStorage.getItem('${SAVE_KEY}')); return { items: s.stash.items, barters: s.raidProgress.traderBarters ?? [], berth: s.traderBerthPaid ?? false }; })()`);
  /** What is on the screen: every button's box, and any word a box cuts. */
  const seen = () =>
    page.evaluate(`(() => {
      const root = document.querySelector('.is-kit');
      const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, wide: r.width, tall: r.height }; };
      const only = (selector) => { const el = root.querySelector(selector); return el ? box(el) : null; };
      const says = (selector) => root.querySelector(selector)?.textContent.trim() ?? '';
      return {
        goods: [...root.querySelectorAll('[data-good]')].map((el) => ({ id: el.dataset.good, lifted: el.classList.contains('is-lifted'), ...box(el) })),
        tags: [...root.querySelectorAll('.bill-good .price-tag')].map((el) => ({ says: el.textContent, ...box(el) })),
        presses: [...root.querySelectorAll('button')].map((el) => ({ on: el.className + ' ' + (el.dataset.good ?? ''), ...box(el) })),
        big: only('.kit-foot .kit-press:not(.is-quiet)'), quiet: only('.kit-foot .kit-press.is-quiet'), close: only('.kit-close'), foot: only('.kit-foot'), sign: only('.kit-sign'), money: only('.bill-money'),
        held: only('.bill-held .item-icon'), him: only('.bill-him'),
        parts: [...root.querySelectorAll('.works-floor .part-tag')].map((el) => ({ says: el.textContent.trim(), ...box(el) })),
        out: root.querySelector('.kit-room').classList.contains('is-held-out'),
        word: says('.kit-foot .kit-press:not(.is-quiet) span'), name: says('.kit-foot .kit-name'), does: says('.kit-foot .kit-does'), said: says('.kit-foot .px-status-line'), purse: says('[data-money-roll]'),
        cut: [...root.querySelectorAll('.kit-sign, .kit-press span, .kit-name, .kit-does, .part-tag, .price-tag, .bill-money')].filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0).map((el) => el.textContent),
        wide: innerWidth, high: innerHeight,
      };
    })()`);
  const middle = ({ x, y, wide, tall }) => [x + wide / 2, y + tall / 2];
  const over = (a, b) => a.x + a.wide > b.x + 0.5 && b.x + b.wide > a.x + 0.5 && a.y + a.tall > b.y + 0.5 && b.y + b.tall > a.y + 0.5;
  const pairs = (all) => all.flatMap((a, index) => all.slice(index + 1).filter((b) => over(a, b)).map((b) => `${a.id ?? a.says} and ${b.id ?? b.says}`));
  const fits = (at, when) => {
    const off = [...at.presses, ...at.parts, at.held, at.money].filter((each) => each && (each.x < -1 || each.y < -1 || each.x + each.wide > at.wide + 1 || each.y + each.tall > at.high + 1));
    check(off.length === 0, `${when}: everything is on the screen${off.length ? `: not ${off.map(({ on, says }) => on ?? says)}` : ''}`);
    check(at.cut.length === 0, `${when}: no word is cut off${at.cut.length ? `: ${at.cut}` : ''}`);
    const crossed = [...pairs(at.goods), ...pairs(at.tags)];
    check(crossed.length === 0, `${when}: nothing on the counter is over anything else${crossed.length ? `: ${crossed}` : ''}`);
    check(!over(at.sign, at.money) && !over(at.sign, at.close), `${when}: the sign is clear of the money and the X`);
    check([...at.parts, ...at.goods].every((each) => !over(each, at.foot)), `${when}: nothing is under the foot`);
    if (phone) {
      const small = at.presses.filter(({ wide, tall }) => Math.min(wide, tall) < FINGERTIP - 0.5);
      check(small.length === 0, `${when}: and a fingertip big${small.length ? `: not ${small.map(({ on, wide, tall }) => `${on} ${Math.round(wide)}x${Math.round(tall)}`)}` : ''}`);
    }
  };
  /** Turns to one of them: a tap on it, or the cursor put there. */
  const turnTo = async (id) => {
    if (phone) await press(...middle((await seen()).goods.find((each) => each.id === id)));
    else await page.evaluate(`document.querySelector('[data-good="${id}"]').focus()`);
    await frames(2);
  };
  const act = async () => {
    if (phone) await press(...middle((await seen()).big));
    else await key('Enter');
    await frames(1);
  };
  /** Whatever is on its way from his head to over the bag has got there. */
  const still = () => page.evaluate(`Promise.all((document.querySelector('.bill-menu')?.getAnimations({ subtree: true }) ?? []).map((each) => each.finished.catch(() => null))).then(() => true)`);
  const back = async () => {
    if (phone) await press(...middle((await seen()).quiet));
    else await key('Escape');
    await frames(1);
  };
  const same = async (was, what) => check(JSON.stringify(await stored()) === was, `${what}: nothing is spent`);

  if (filming) {
    const steps = async (what, times) => {
      await page.evaluate(`for (const each of document.querySelector('.bill-menu').getAnimations({ subtree: true })) each.pause();`);
      for (const [index, at] of times.entries()) {
        await page.evaluate(`for (const each of document.querySelector('.bill-menu').getAnimations({ subtree: true })) each.currentTime = ${at};`);
        await page.screenshot(`${out}/${stage}-${size}-${what}-0${index}.png`);
      }
      await page.evaluate(`for (const each of document.querySelector('.bill-menu').getAnimations({ subtree: true })) each.finish();`);
      await wait(700);
      await real(200);
    };
    await turnTo('potion');
    await steps('up', [0, 60, 120, 180, 240, 300]);
    await act();
    await wait(LET_GO_MS);
    await page.screenshot(`${out}/${stage}-${size}-out.png`);
    await act();
    await steps('down', [0, 60, 120, 180, 240, 300]);
    await page.screenshot(`${out}/${stage}-${size}-in.png`);
    return;
  }

  const first = await shop();
  const opening = await seen();
  console.log(`     on ${first.chosen}: ${opening.name} | ${opening.does} | ${opening.word} | ${opening.purse}; out: ${first.goods.map(({ id, price }) => `${id}${price ? ` ₽${price}` : ''}`).join(', ')}`);
  fits(opening, 'as it opens');
  check(opening.goods.length === { first: 2, short: 2, full: 8 }[stage], `his counter has what he will sell them on it (${opening.goods.length})`);

  // Every one of them, and what is said of it.
  for (const { id, price, share } of first.goods) {
    await turnTo(id);
    const now = await seen();
    check((await shop()).chosen === id && now.goods.filter(({ lifted }) => lifted).map((each) => each.id).join() === id, `${id} is in his hands once it is turned to, and its place is bare`);
    check(now.word === (price === undefined ? 'Trade' : 'Buy') && !now.out, `${id}: its press says ${now.word}`);
    check((now.parts.length > 0) === (price === undefined), `${id}: what he takes for it lies against the counter only where it is not money (${now.parts.map(({ says }) => says).join(', ') || 'none'})`);
    fits(now, id);
    if (price === undefined && share < 1) await shot('3-a-part-short');
  }

  if (!phone) {
    // The arrows alone reach every one, and never leave them.
    const reached = new Set();
    const along = (code) => Array(first.goods.length).fill(code);
    for (const code of ['ArrowUp', ...along('ArrowLeft'), ...along('ArrowRight'), 'ArrowDown', ...along('ArrowLeft'), ...along('ArrowRight')]) {
      await key(code);
      const focus = await page.evaluate('document.activeElement?.dataset?.good ?? null');
      if (focus === null) check(false, `${code} left his goods`);
      else reached.add(focus);
    }
    check(reached.size === first.goods.length, `the arrows reach every one (${[...reached].join(', ')})`);
    await crossToTheButton('his shop');
  }

  // What there is no money for: nothing happens, and nothing is spent.
  const dear = first.goods.find(({ share }) => share < 1);
  if (dear) {
    const was = JSON.stringify(await stored());
    await turnTo(dear.id);
    await act();
    await wait(LET_GO_MS);
    await act();
    await frames(4);
    await shot('4-cannot-yet');
    check(!(await seen()).out, `${dear.id} is not held out`);
    await same(was, `${dear.id} cannot be had yet`);
  }

  if (stage !== 'short') {
    const start = await stored();
    const was = JSON.stringify(start);
    await turnTo('potion');
    await shot('5-potion');
    await act();
    await still();
    const asked = await seen();
    await shot('6-held-out');
    check(asked.out && asked.word === 'Pay ₽120', `BUY has him hold it out, and the press is now "${asked.word}"`);
    fits(asked, 'held out');
    await same(was, 'held out');
    await act();
    await same(was, 'a double press');
    await back();
    check(!(await seen()).out && (await page.evaluate(sceneIs('bill'))), 'BACK has it over his head again, in his shop');
    await act();
    await wait(LET_GO_MS);
    await act();
    await wait(600);
    await still();
    const paid = await stored();
    check(paid.items.money === start.items.money - 120 && paid.items.potion === start.items.potion + 1, `PAY buys one (₽${start.items.money} to ₽${paid.items.money}, ${paid.items.potion} of them)`);
    const after = await seen();
    check(/^\d+ in your bag\.$/.test(after.said), `and it is in the bag: "${after.said}"`);
    check(after.purse === `₽${paid.items.money}`, `and the money in the corner is what is left (${after.purse})`);
    check(after.out === paid.items.money >= 120, 'and he is holding out another while there is the money for it');
    await shot('7-in-the-bag');
    if (after.out) await back();
  }

  let traded = false;
  if (stage === 'full') {
    const deal = first.goods.find(({ price, share }) => price === undefined && share >= 1);
    check(deal !== undefined, `there is a trade they can strike (${deal?.id})`);
    const was = JSON.stringify(await stored());
    await turnTo(deal.id);
    await act();
    await still();
    const asked = await seen();
    check(asked.out && asked.word === 'Hand over', `a trade is asked twice too ("${asked.word}")`);
    await same(was, 'a trade asked');
    await shot('8-a-trade');
    await wait(LET_GO_MS);
    await act();
    await wait(600);
    const now = await stored();
    traded = now.barters.includes(deal.id);
    check(traded && asked.parts.length > 0 && Object.entries(JSON.parse(was).items).some(([id, count]) => (now.items[id] ?? 0) < count), 'its parts are his');
    check((await seen()).goods.every(({ id }) => id !== deal.id), 'and it is off his counter');
    fits(await seen(), 'after a trade');
    await shot('9-traded');
  }

  if (phone) await press(...middle((await seen()).close));
  else await key('Escape');
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return !${sceneIs('bill')} && b.sys.isActive() && b.ready && !b.leaving; })()`, 'his room again');
  await wait(400);
  check(await base(`b.currentTile.x === ${AT.x} && b.currentTile.y === ${AT.y} && b.room?.id === 'bills-cottage'`), `the way back is where they stood${traded ? ', with the room drawn again' : ''}`);
  await shot('10-his-room-again');
}
