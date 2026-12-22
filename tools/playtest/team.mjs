// TEAM in THE RAID ARENA's kit room: whoever is coming on the bench, everybody
// else on the lawn, and one press to bring somebody along or leave them at home
// (`src/game/scenes/TeamScene.ts`).
//
//   node tools/playtest/team.mjs <test-mode build url> <out-dir> [after|before]
//        [--at=lone,third,twentieth,rich] [--sizes=1280x720,portrait,small] [--hop]
//
// `--at` is the save it is stood at with (`hallScreens.mjs`), `rich` being one
// with more at home than the lawn shows at once. `--sizes` is a window, or a
// phone of `phone.mjs`, which is then played by touch alone. `--hop` films
// somebody coming along, a picture a step; the build is asked with ?menumotion
// for it. `before` photographs the screen P opened on an older build, and holds
// nothing.
//
// It opens it, and then: everybody can be pressed, a fingertip big, on the
// screen, and nobody's box is over anybody else's; no word is cut off; one press
// brings somebody along, writes it down and moves nobody else at home; the next
// sends them back to their own place; L puts them first; with the bench full
// they are held up over who they would go in for, and go in for them; somebody
// fainted will not come and the foot says why; E brings them up close; the
// arrows never leave them; the lawn turns its pages; something out of the bag
// is given to one of them and taken back; BAG and RESCUE are a press away; at
// THE CHEST the garden is chosen; and it is all there after a reload. Exits 1
// on any failure, with a picture of each step.
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { FINGERTIP, SAVES, mon, standInTheHall } from './hallScreens.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url = 'http://localhost:4173/', out = 'team-shots', which = 'after'] = args.filter((arg) => !arg.startsWith('--'));
const before = which === 'before';
const stages = (option('at') ?? 'lone,third,twentieth,rich').split(',');
const sizes = (option('sizes') ?? '1280x720,portrait,small').split(',');
const hopping = args.includes('--hop');
mkdirSync(out, { recursive: true });

const KANTO = ['caterpie', 'butterfree', 'weedle', 'rattata', 'raticate', 'spearow', 'ekans', 'sandshrew', 'nidoran-f', 'clefairy', 'vulpix', 'jigglypuff', 'zubat', 'paras', 'venonat', 'diglett', 'psyduck', 'mankey', 'growlithe', 'poliwag', 'abra', 'machop', 'bellsprout', 'tentacool', 'ponyta', 'slowpoke', 'magnemite', 'doduo', 'seel', 'shellder', 'gastly', 'krabby', 'voltorb', 'cubone', 'koffing', 'horsea', 'goldeen', 'staryu', 'magikarp', 'eevee', 'snorlax', 'dratini', 'onix', 'gyarados', 'lapras'];
const AT_HOME = {
  lone: [],
  third: [mon('h-caterpie', 'caterpie', 4), mon('h-spearow', 'spearow', 7), mon('h-rattata', 'rattata', 5, 6), mon('h-geodude', 'geodude', 8, 0)],
  twentieth: [
    mon('h-growlithe', 'growlithe', 21), mon('h-onix', 'onix', 22, 30), mon('h-butterfree', 'butterfree', 18, 9999, 'leftovers'), mon('h-psyduck', 'psyduck', 16), mon('h-gastly', 'gastly', 19),
    mon('h-magikarp', 'magikarp', 9), mon('h-zubat', 'zubat', 14, 0), mon('h-clefairy', 'clefairy', 12), mon('h-krabby', 'krabby', 17), mon('h-eevee', 'eevee', 20), mon('h-snorlax', 'snorlax', 25),
  ],
  rich: KANTO.map((speciesId, index) => mon(`h-${speciesId}`, speciesId, 30 - (index % 24))),
};
const ITEMS = { leftovers: 1, charcoal: 1, 'quick-claw': 1 };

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
  const asked = hopping ? `${url}${url.includes('?') ? '&' : '?'}menumotion` : url;
  const hall = await standInTheHall(browser, { url: asked, out, stage: SAVES[stage] ? stage : 'twentieth', size, faults, items: ITEMS, name: stage, home: AT_HOME[stage] });
  const { page, phone, frames, wait, shot, until, key, check, press, toTheStation } = hall;
  const real = (ms) => page.evaluate(`new Promise((done) => setTimeout(done, ${ms}))`);
  // A driver's key takes a phone out of touch play, and a finger on the pad's own key puts it back.
  const openBy = async (code) => {
    if (!phone) {
      await key(code);
      return;
    }
    const chipAt = () => page.evaluate(`(() => { const el = [...document.querySelectorAll('.touch-pad [data-key="${code}"]')].find((each) => each.offsetParent !== null); const r = el?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`);
    let chip = null;
    for (let still = 0, guard = 0; still < 3 && guard < 40; guard += 1) {
      const now = await chipAt();
      still = now && String(now) === String(chip) ? still + 1 : 0;
      chip = now;
      await real(80);
      await frames(1);
    }
    if (!chip) throw new Error(`no ${code} on the pad`);
    await press(...chip);
    await frames(3);
  };
  await openBy('KeyP');
  if (before) {
    await until(sceneIs('team'), 'the old screen');
    await wait(900);
    await shot('2-opened');
    return;
  }
  const settled = `Boolean(document.querySelector('.kit-room .team-one'))`;
  await until(settled, 'TEAM');
  await real(450);
  await wait(300);
  await shot('2-opened');

  const seen = () =>
    page.evaluate(`(() => {
      const root = document.querySelector('.is-kit');
      const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, wide: r.width, tall: r.height }; };
      const ones = (kind) => [...root.querySelectorAll('.team-one.' + kind)].map((el) => ({ id: el.dataset.mon, ...box(el), holds: Boolean(el.querySelector('.team-holds')), garden: Boolean(el.querySelector('.team-flower')), off: el.classList.contains('is-fainted') }));
      return {
        bench: ones('is-coming'), home: ones('is-home'),
        focus: document.activeElement?.dataset?.mon ?? document.activeElement?.className ?? null,
        chosen: root.querySelector('.is-looked-at')?.dataset.mon ?? null,
        name: root.querySelector('.kit-foot .kit-name')?.textContent ?? null,
        does: root.querySelector('.kit-foot .kit-does')?.textContent ?? null,
        press: [...root.querySelectorAll('.kit-foot .kit-press')].map((el) => ({ deed: el.dataset.hand ?? null, says: el.textContent.trim(), ...box(el) })),
        presses: [...root.querySelectorAll('button')].map((el) => ({ on: el.className + ' ' + (el.dataset.mon ?? ''), ...box(el) })),
        foot: box(root.querySelector('.kit-foot')),
        cut: [...root.querySelectorAll('.kit-sign, .kit-board span, .kit-press span, .kit-name, .team-how')].filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0).map((el) => el.textContent),
        does2: (() => { const el = root.querySelector('.kit-foot .kit-does'); return el ? el.scrollHeight - el.clientHeight : 0; })(),
        hand: Boolean(root.querySelector('.team-hand')),
        pale: (() => { const seat = root.querySelector('.team-pale')?.closest('[data-seat]'); return seat ? Number(seat.dataset.seat) : null; })(),
        look: root.querySelector('.team-look-card') ? { ...box(root.querySelector('.team-look-card')), name: root.querySelector('.team-look-card .kit-name').textContent, press: [...root.querySelectorAll('.team-look-card .kit-press')].map((el) => ({ deed: el.dataset.lookDeed, ...box(el) })) } : null,
        more: Boolean(root.querySelector('[data-lawn-page]')),
        wide: innerWidth, high: innerHeight,
      };
    })()`);
  const bench = () => page.evaluate(`JSON.stringify(JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.lastBench)`);
  const middle = ({ x, y, wide, tall }) => [x + wide / 2, y + tall / 2];
  const over = (a, b) => a.x + a.wide > b.x + 0.5 && b.x + b.wide > a.x + 0.5 && a.y + a.tall > b.y + 0.5 && b.y + b.tall > a.y + 0.5;
  const fits = (at, when) => {
    const off = at.presses.filter(({ x, y, wide, tall }) => x < -1 || y < -1 || x + wide > at.wide + 1 || y + tall > at.high + 1);
    check(off.length === 0, `${when}: everything to press is on the screen${off.length ? `: not ${off.map(({ on }) => on)}` : ''}`);
    check(at.cut.length === 0, `${when}: no word is cut off${at.cut.length ? `: ${at.cut}` : ''}`);
    check(at.does2 <= 1, `${when}: what is said of them is all there (${at.does})`);
    const all = [...at.bench, ...at.home, ...at.press];
    const crossed = all.flatMap((a, index) => all.slice(index + 1).filter((b) => over(a, b)).map((b) => `${a.id ?? a.deed} and ${b.id ?? b.deed}`));
    check(crossed.length === 0, `${when}: nobody's box is over anybody else's${crossed.length ? `: ${crossed}` : ''}`);
    const outOfFoot = at.press.filter(({ y, tall }) => y < at.foot.y - 1 || y + tall > at.foot.y + at.foot.tall + 1);
    check(outOfFoot.length === 0, `${when}: the presses are in the foot${outOfFoot.length ? `: not ${outOfFoot.map(({ deed }) => deed)}` : ''}`);
    if (phone) {
      const small = at.presses.filter(({ wide, tall }) => Math.min(wide, tall) < FINGERTIP - 0.5);
      check(small.length === 0, `${when}: and a fingertip big${small.length ? `: not ${small.map(({ on, wide, tall }) => `${on} ${Math.round(wide)}x${Math.round(tall)}`)}` : ''}`);
    }
  };
  const rest = async () => {
    await real(400);
    await frames(2);
  };
  const choose = async (id) => {
    const there = (now) => [...now.bench, ...now.home].find((each) => each.id === id);
    if (phone) await press(...middle(there(await seen())));
    else await page.evaluate(`document.querySelector('[data-mon="${id}"]')?.focus()`);
    await frames(2);
  };
  /** A press the foot has, by its button with a finger and by its key at a keyboard. */
  const deed = async (what, code) => {
    if (phone) {
      const button = (await seen()).press.find((each) => each.deed === what);
      if (!button) {
        check(false, `the foot has ${what} (${(await seen()).press.map(({ says }) => says)})`);
        return;
      }
      await press(...middle(button));
    } else {
      await key(code);
    }
    await rest();
  };
  const same = (one, other) => one && other && Math.abs(one.x - other.x) < 0.6 && Math.abs(one.y - other.y) < 0.6;

  let now = await seen();
  console.log(`     ${now.bench.length} coming, ${now.home.length} at home; ${now.name}: ${now.does} [${now.press.map(({ says }) => says)}]`);
  fits(now, 'opened');
  const next = now.bench.length < 6 ? now.home.find(({ off }) => !off) : undefined;
  check(now.chosen === (next ?? now.bench[0])?.id, `it opens on the next who could come, or on whoever fights first (${now.chosen})`);
  check(now.pale === (next ? now.bench.length : null), `and they sit pale on the next place (${now.pale})`);

  if (stage === 'lone') {
    await deed('act', 'Enter');
    await shot('3-the-last-one');
    now = await seen();
    fits(now, 'the last one');
    check(now.bench.length === 1 && /Somebody has to go/.test(now.does ?? ''), `the last one stays (${now.does})`);
    await deed('look', 'KeyE');
    await shot('4-up-close');
    return;
  }

  if (hopping) {
    const goes = now.home.find(({ off }) => !off);
    if (now.bench.length === 6) await choose(now.bench[5].id).then(() => deed('act', 'Enter'));
    await page.evaluate(`document.querySelector('[data-mon="${goes.id}"]')?.focus()`);
    await frames(1);
    await page.screenshot(`${out}/${stage}-${size}-hop-00.png`);
    // The hop is the page's own clock: it is stopped and set to each step.
    await page.keyDown('Enter');
    await page.evaluate(`document.getAnimations().forEach((each) => each.pause())`);
    for (let at = 1; at <= 9; at += 1) {
      await page.evaluate(`document.getAnimations().forEach((each) => { if (each.effect?.target?.classList?.contains('kit-flying')) each.currentTime = ${at} * 26; })`);
      await page.screenshot(`${out}/${stage}-${size}-hop-0${at}.png`);
    }
    await page.evaluate(`document.getAnimations().forEach((each) => { try { each.finish(); } catch { each.play(); } })`);
    await page.keyUp('Enter');
    return;
  }

  // With the bench full, one of them goes home first; then somebody comes along, and nobody else moves.
  const full = now.bench.length === 6;
  if (full) {
    const goes = now.home.find(({ off }) => !off);
    const last = now.bench[5].id;
    await choose(goes.id);
    await shot('3-chosen');
    await deed('act', 'Enter');
    await shot('4-held-up');
    now = await seen();
    fits(now, 'held up');
    check(now.hand && now.chosen === last, `with the bench full they are held up over who they would go in for (${now.chosen})`);
    await deed('act', 'Enter');
    await shot('5-swapped');
    now = await seen();
    check(now.bench[5]?.id === goes.id && now.home.some(({ id }) => id === last), 'and go in for them, in their place');
    check((await bench()).includes(goes.id), 'and it is written down');
    await choose(now.bench[5].id);
    await deed('act', 'Enter');
    now = await seen();
    check(now.bench.length === 5, 'one of six goes home');
  }
  const goes = now.home.find(({ off }) => !off);
  const was = now;
  await choose(goes.id);
  if (!full) await shot('3-chosen');
  await deed('act', 'Enter');
  if (!full) await shot('4-came-along');
  now = await seen();
  fits(now, 'somebody came along');
  check(now.bench.at(-1)?.id === goes.id && now.bench.length === was.bench.length + 1, `one press and they are on the bench (${now.bench.map(({ id }) => id)})`);
  check(was.home.filter(({ id }) => id !== goes.id).every((each) => same(each, now.home.find(({ id }) => id === each.id))), 'and nobody else at home moved');
  check(JSON.parse(await bench()).at(-1) === goes.id, 'and it is written down');
  check(now.chosen !== goes.id || now.bench.length === 6 || !now.home.some(({ off }) => !off), `and the cursor goes on to the next of them (${now.chosen})`);
  await choose(goes.id);
  await deed('first', 'KeyL');
  await shot('6-goes-first');
  now = await seen();
  check(now.bench[0]?.id === goes.id && JSON.parse(await bench())[0] === goes.id, 'one more and they go first');
  await deed('act', 'Enter');
  now = await seen();
  check(same(now.home.find(({ id }) => id === goes.id), goes), 'and the next sends them home to their own place');

  // Somebody fainted.
  const hurt = now.home.find(({ off }) => off);
  if (hurt) {
    await choose(hurt.id);
    await deed('act', 'Enter');
    await shot('7-fainted');
    now = await seen();
    fits(now, 'fainted');
    check(now.home.some(({ id }) => id === hurt.id) && /JOY|Joy/.test(now.does ?? ''), `somebody fainted will not come, and the foot says why (${now.does})`);
  }

  // Up close.
  await choose(now.bench[1].id);
  await deed('look', 'KeyE');
  await shot('8-up-close');
  now = await seen();
  check(now.look !== null && now.look.x >= 0 && now.look.y >= 0 && now.look.x + now.look.wide <= now.wide && now.look.y + now.look.tall <= now.high, `up close is all on the screen (${JSON.stringify(now.look)})`);
  if (phone) await press(...middle(now.presses.find(({ on }) => on.startsWith('kit-close'))));
  else await key('KeyE');
  await frames(2);
  check((await seen()).look === null && (await page.evaluate(sceneIs('team'))), 'and the X takes them back rather than leaving');

  if (!phone) {
    let strayed = null;
    for (const code of ['ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp']) {
      await key(code);
      const at = await seen();
      if (![...at.bench, ...at.home].some(({ id }) => id === at.focus) && !/kit-more/.test(at.focus ?? '')) strayed ??= `${code} to ${at.focus}`;
    }
    check(strayed === null, `the arrows never leave them${strayed ? `: ${strayed}` : ''}`);
    // A mouse carries: off the bench onto the lawn, and back onto the gold place.
    now = await seen();
    const carried = now.bench.at(-1);
    const mouse = (type, [x, y], buttons = 1) => page.send('Input.dispatchMouseEvent', { type, x: Math.round(x), y: Math.round(y), button: 'left', buttons, clickCount: 1 });
    const carry = async (from, to, picture) => {
      await mouse('mouseMoved', from, 0);
      await mouse('mousePressed', from);
      for (let step = 1; step <= 6; step += 1) {
        await mouse('mouseMoved', [from[0] + ((to[0] - from[0]) * step) / 6, from[1] + ((to[1] - from[1]) * step) / 6]);
        await frames(1);
      }
      if (picture) await shot(picture);
      await mouse('mouseReleased', to, 0);
      await rest();
    };
    await carry(middle(carried), [now.foot.x + 60, now.foot.y - 14], '9-carried');
    now = await seen();
    check(now.home.some(({ id }) => id === carried.id), 'let go on the lawn, they stay home');
    await carry(middle(now.home.find(({ id }) => id === carried.id)), middle(now.bench[0]));
    now = await seen();
    check(now.bench[0]?.id === carried.id, 'and let go on the gold place, they go first');
    await key('KeyP');
    await until(`!${sceneIs('team')}`, 'the hall');
    await wait(300);
    await openBy('KeyP');
    await until(settled, 'TEAM again');
  }

  now = await seen();
  if (now.more) {
    const first = now.home.map(({ id }) => id).join();
    await press(...middle(now.presses.find(({ on }) => on.startsWith('kit-more'))));
    await frames(2);
    await shot('10-the-next-page');
    now = await seen();
    fits(now, 'the next page');
    check(now.home.map(({ id }) => id).join() !== first, 'the lawn turns its page');
  }

  // Something out of the bag for one of them.
  const board = async (selector) => press(...middle(await page.evaluate(`(() => { const r = document.querySelector('${selector}').getBoundingClientRect(); return { x: r.left, y: r.top, wide: r.width, tall: r.height }; })()`)));
  const kept = await bench();
  await board('[data-bag-open]');
  await until(`Boolean(document.querySelector('.kit-room .bag-chest .px-grid-block'))`, 'BAG');
  await wait(300);
  await page.evaluate(`document.querySelector('[data-grid-piece="cargo:charcoal"]')?.focus()`);
  await frames(2);
  if (phone) {
    const give = await page.evaluate(`(() => { const r = document.querySelector('.kit-press[data-hand="use"]')?.getBoundingClientRect(); return r ? { x: r.left, y: r.top, wide: r.width, tall: r.height } : null; })()`);
    if (!give) throw new Error('no GIVE in the bag');
    await press(...middle(give));
  } else {
    await key('KeyU');
  }
  await until(settled, 'TEAM with something to give');
  await rest();
  now = await seen();
  await choose(now.bench[1].id);
  await shot('11-giving');
  now = await seen();
  if (!phone) {
    fits(now, 'giving');
    check(now.hand && now.press[0]?.says.includes('GIVE') === true || /give/i.test(now.press[0]?.says ?? ''), `it is held up over them (${now.press.map(({ says }) => says)})`);
    await deed('act', 'Enter');
  }
  await rest();
  await shot('12-given');
  now = await seen();
  check(now.bench[1].holds, 'and they have it');
  await deed('look', 'KeyE');
  await shot('13-holding');
  if (phone) await press(...middle((await seen()).look.press.find((each) => each.deed === 'take')));
  else await key('KeyT');
  await rest();
  check(!(await seen()).bench[1].holds, 'and it is taken back');
  if ((await seen()).look) {
    await board('[data-close]');
    await frames(2);
  }

  await board('[data-rescue-open]');
  await until(`Boolean(${GAME}.scene.getScene('base').rescue?.describeForTest()?.ready)`, 'RESCUE');
  await wait(300);
  await shot('14-rescue');
  check(true, 'BAG and RESCUE are a press away');

  await toTheStation();
  await openBy('KeyP');
  await until(settled, 'TEAM after a reload');
  now = await seen();
  check(JSON.stringify(now.bench.map(({ id }) => id)) === kept, 'and the bench is as it was left after a reload');

  // Come to from THE CHEST at home, who walks about its garden is chosen here.
  await page.evaluate(`(${GAME}.scene.getScene('team').close(), 0)`);
  await until(`!${sceneIs('team')}`, 'the hall');
  await wait(300);
  await page.evaluate(`(${GAME}.scene.getScene('base').openTeam({ chest: true }), 0)`);
  await until(settled, 'TEAM at THE CHEST');
  await rest();
  now = await seen();
  const out_ = now.home.find(({ garden }) => garden) ?? now.home[0];
  await choose(out_.id);
  await shot('15-at-the-chest');
  now = await seen();
  fits(now, 'at the chest');
  await deed('garden', 'KeyG');
  const after = (await seen()).home.find(({ id }) => id === out_.id);
  check(after.garden !== out_.garden, `the garden is chosen here (${out_.id})`);
}
