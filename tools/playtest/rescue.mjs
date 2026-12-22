// RESCUE in THE RAID ARENA's kit room: who comes home whatever happens, chosen
// by putting them up on the player's cap (`src/game/base/rescueShown.ts`).
//
//   node tools/playtest/rescue.mjs <test-mode build url> <out-dir> [after|before]
//        [--at=lone,second,third,twentieth,full] [--sizes=1280x720,portrait,small] [--hop]
//
// `--at` is the save it is stood at with: a partner alone, when there is no
// RESCUE yet - the glass is only a glass, and neither TEAM nor BAG has its
// board; the first friend there has ever been, whose first look at TEAM hangs
// it up, step by step, and never again; two friends who have
// not evolved; six with one that is too big; and six with THE SECOND LOCKER
// built, so two can be kept. `--sizes` is a window, or a phone of `phone.mjs`,
// which is then played by touch alone. `--hop` films a friend going up, step by
// step, and somebody too big sat up there, and nothing else. `before`
// photographs what the station opened on a build from before RESCUE, and holds
// nothing.
//
// It walks up to the station and opens it, and then: everything to press is on
// the screen, a fingertip big, over nobody else and with no word cut; one press
// puts a friend up and it is written down; another friend takes its place; a
// press on whoever is up there brings them down, and what heals in the bag is
// what is kept; somebody too big gets down again and nothing changes; a mouse
// carries one of them up; the arrows never leave them; TEAM and BAG are a press
// away and have a way back, with the X, the boards and the big button in the
// same place on all three; the way out is the hall, with the station still
// faced; and what was chosen is there again after a reload. Exits 1 on any
// failure, with a picture of each step.
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { FINGERTIP, SAVES, standInTheHall } from './hallScreens.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url = 'http://localhost:4173/', out = 'rescue-shots', which = 'after'] = args.filter((arg) => !arg.startsWith('--'));
const before = which === 'before';
const stages = (option('at') ?? 'lone,second,third,twentieth,full').split(',');
const sizes = (option('sizes') ?? '1280x720,portrait,small').split(',');
const hopping = args.includes('--hop');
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
  const { page, phone, name, frames, wait, real, base, shot, until, key, check, press, openBy, toTheStation, crossToTheButton } = await standInTheHall(browser, {
    // Menus are still in test mode unless they are asked to move.
    url: hopping || stage === 'second' ? `${url}${url.includes('?') ? '&' : '?'}menumotion` : url,
    out,
    stage,
    size,
    faults,
  });
  await shot('1-the-station');
  if ((stage === 'lone' || stage === 'second') && !before) {
    await theBoard();
    return;
  }
  await openBy('Space');
  if (before) {
    await wait(900);
    await shot('2-opened');
    return;
  }

  const settled = `Boolean(document.querySelector('.rescue-menu .kit-room .team-one'))`;
  const rescue = () => page.evaluate(`${GAME}.scene.getScene('rescue').describeForTest()`);
  const rests = async () => {
    await until(`!${GAME}.scene.getScene('rescue').describeForTest().moving`, 'everybody at rest');
    await real(200);
    await frames(3);
  };
  await until(settled, 'RESCUE');
  await real(450);
  await wait(300);
  await shot('2-opened');

  /** What is on whichever of the three is up: every button's box, and any word a box cuts. */
  const seen = () =>
    page.evaluate(`(() => {
      const root = document.querySelector('.is-kit');
      const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, wide: r.width, tall: r.height }; };
      const only = (selector) => { const el = root.querySelector(selector); return el ? box(el) : null; };
      return {
        ones: [...root.querySelectorAll('button.team-one')].map((el) => ({ id: el.dataset.mon, ...box(el) })),
        presses: [...root.querySelectorAll('button')].map((el) => ({ on: el.className + ' ' + (el.dataset.mon ?? ''), ...box(el) })),
        big: only('.kit-foot .kit-press:not(.is-quiet)'), close: only('.kit-close'), foot: only('.kit-foot'),
        left: only('.kit-board.is-left'), right: only('.kit-board.is-right'), you: only('[data-you]'),
        says: root.querySelector('.kit-foot .kit-press')?.textContent.trim(), name: root.querySelector('.kit-foot .kit-name')?.textContent, does: root.querySelector('.kit-foot .kit-does')?.textContent,
        pale: Boolean(root.querySelector('.team-pale')),
        focus: document.activeElement?.dataset?.mon ?? null,
        cut: [...root.querySelectorAll('.kit-sign, .kit-board span, .kit-press span, .kit-name, .kit-does')].filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0).map((el) => el.textContent),
        wide: innerWidth, high: innerHeight,
      };
    })()`);
  const middle = ({ x, y, wide, tall }) => [x + wide / 2, y + tall / 2];
  const over = (a, b) => a.x + a.wide > b.x + 0.5 && b.x + b.wide > a.x + 0.5 && a.y + a.tall > b.y + 0.5 && b.y + b.tall > a.y + 0.5;
  const fits = (at, when) => {
    const off = at.presses.filter(({ x, y, wide, tall }) => x < -1 || y < -1 || x + wide > at.wide + 1 || y + tall > at.high + 1);
    check(off.length === 0, `${when}: everything to press is on the screen${off.length ? `: not ${off.map(({ on }) => on)}` : ''}`);
    check(at.cut.length === 0, `${when}: no word is cut off${at.cut.length ? `: ${at.cut}` : ''}`);
    const crossed = at.ones.flatMap((a, index) => at.ones.slice(index + 1).filter((b) => over(a, b)).map((b) => `${a.id} and ${b.id}`));
    check(crossed.length === 0, `${when}: nobody's box is over anybody else's${crossed.length ? `: ${crossed}` : ''}`);
    if (phone) {
      const small = at.presses.filter(({ wide, tall }) => Math.min(wide, tall) < FINGERTIP - 0.5);
      check(small.length === 0, `${when}: and a fingertip big${small.length ? `: not ${small.map(({ on, wide, tall }) => `${on} ${Math.round(wide)}x${Math.round(tall)}`)}` : ''}`);
    }
  };
  const first = await rescue();
  const opened = await seen();
  console.log(`     ${JSON.stringify(first)}\n     ${opened.name} | ${opened.does} | ${opened.says}`);
  check(first.friends.find(({ partner }) => partner)?.safe === true, 'the partner is safe');
  check(first.friends.filter(({ onTheCap }) => onTheCap).length <= 1, 'at most one is on the cap');
  fits(opened, 'as it opens');

  /** Turns to one of them: a tap on it with a finger, and the cursor put on it at a keyboard. */
  const choose = async (id) => {
    const at = (await seen()).ones.find((each) => each.id === id);
    if (!at) throw new Error(`no ${id} to press`);
    if (phone) await press(...middle(at));
    else await page.evaluate(`document.querySelector('.kit-room [data-mon="${id}"]').focus()`);
    await frames(2);
    check((await rescue()).chosen === id, `the foot is about ${id}`);
  };
  /** And the one press for it: the big button, or ENTER. */
  const act = async () => {
    if (phone) await press(...middle((await seen()).big));
    else await key('Enter');
  };
  const kept = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.securePreference ?? null`);
  const riding = async () => (await rescue()).friends.find(({ onTheCap }) => onTheCap)?.id;

  if (hopping) {
    const inTheAir = (does) => page.evaluate(`document.getAnimations().forEach((each) => { if (each.effect?.target?.classList?.contains('kit-flying')) { ${does} } })`);
    // The hop is the page's own clock: it is stopped and set to each step.
    await choose(first.friends.find(({ safe, tooBig }) => !safe && !tooBig).id);
    await page.screenshot(`${out}/${name}-hop-00.png`);
    await page.keyDown('Enter');
    await inTheAir('each.pause();');
    for (let at = 1; at <= 9; at += 1) {
      await inTheAir(`each.currentTime = ${at} * 26;`);
      await page.screenshot(`${out}/${name}-hop-0${at}.png`);
    }
    await inTheAir('each.finish();');
    await page.keyUp('Enter');
    await rests();
    // Somebody too big sits up there for as long as the game's own clock is stopped, which is the driver's to move.
    const heavy = first.friends.find(({ tooBig }) => tooBig);
    if (heavy) {
      await choose(heavy.id);
      await act();
      await inTheAir('each.finish();');
      await until(`Boolean(document.querySelector('.kit-air .kit-flying'))`, `${heavy.who} up there`);
      await page.screenshot(`${out}/${name}-sat-there.png`);
    }
    return;
  }

  {
    const rider = await riding();
    const other = first.friends.find(({ id, safe, tooBig }) => id !== rider && !safe && !tooBig);
    check(first.friends.some(({ partner, safe }) => safe && !partner), `somebody is kept safe already (${rider ?? 'nobody on the cap'})`);
    if (other) {
      await choose(other.id);
      await shot('3-chosen');
      await act();
      await rests();
      await shot('4-somebody-else');
      const now = (await rescue()).friends.find(({ id }) => id === other.id);
      check(now.onTheCap || now.safe, `${other.who} is kept safe by one press`);
      check((await kept())?.pokemonIds?.includes(other.id) === true, 'and it is written down');
      fits(await seen(), 'with somebody else up');
    }
    const big = first.friends.find(({ tooBig }) => tooBig);
    if (big) {
      const was = JSON.stringify((await rescue()).friends);
      await choose(big.id);
      await act();
      await real(300);
      await shot('5-too-big');
      await rests();
      check(JSON.stringify((await rescue()).friends) === was, `${big.who} is too big and nothing changes`);
    }
    const up = await riding();
    if (up) {
      await choose(up);
      await act();
      await rests();
      check((await riding()) !== up, `${up} hops down`);
      const now = await rescue();
      check(stage === 'full' || now.bag.length > 0, `and what heals is kept instead (${now.bag})`);
      check(stage === 'full' || (await seen()).pale, 'with them pale up there, a press from it');
      await shot('6-down-again');
      fits(await seen(), 'with nobody up');
      if (phone) {
        await act();
      } else {
        // And up again by the mouse.
        const at = await seen();
        const [from, to] = [middle(at.ones.find(({ id }) => id === up)), [at.you.x + at.you.wide / 2, at.you.y + at.you.tall * 0.4]];
        const mouse = (type, [x, y], buttons) => page.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons, clickCount: 1 });
        await mouse('mousePressed', from, 1);
        for (let step = 1; step <= 6; step += 1) await mouse('mouseMoved', [from[0] + ((to[0] - from[0]) * step) / 6, from[1] + ((to[1] - from[1]) * step) / 6], 1);
        await shot('7-carried');
        await mouse('mouseReleased', to, 0);
      }
      await rests();
      check((await riding()) === up, `${up} is up there again`);
    }
    if (!phone) {
      const ids = new Set(first.friends.map(({ id }) => id).concat('the-bag'));
      for (const code of ['ArrowLeft', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowLeft']) {
        await key(code);
        const { focus } = await seen();
        if (!ids.has(focus)) check(false, `${code} left them for ${focus}`);
      }
      check(true, 'the arrows never leave them');
    }
  }

  // Round the other two and back, by their boards: nothing in the frame of the three moves.
  const frame = await seen();
  const round = [['[data-bag-open]', 'KeyB', 'things'], ['[data-team-open]', 'KeyP', 'team'], ['[data-rescue-open]', 'KeyH', 'rescue']];
  for (const [board, code, scene] of round) {
    if (phone) await press(...middle(await page.evaluate(`(() => { const r = document.querySelector('.is-kit ${board}').getBoundingClientRect(); return { x: r.left, y: r.top, wide: r.width, tall: r.height }; })()`)));
    else await key(code);
    await until(sceneIs(scene), scene);
    await until(`Boolean(document.querySelector('.is-kit .kit-room .kit-foot .kit-press'))`, `${scene} drawn`);
    await real(400);
    await wait(200);
    await shot(`8-${scene}`);
    const now = await seen();
    // The X and the big button stay under the thumb that pressed them, whichever of the three it goes to.
    for (const part of ['close', 'big']) {
      const [x, y] = middle(frame[part]);
      const here = now[part];
      const off = Math.max(here.x - x, x - here.x - here.wide, here.y - y, y - here.y - here.tall, 0);
      check(off === 0, `${scene}: the ${part} is under the same thumb${off ? ` (${JSON.stringify(frame[part])} is ${JSON.stringify(here)})` : ''}`);
    }
    // And but for a phone on its side, nothing in the frame of them moves by a pixel.
    if (size !== 'landscape') {
      for (const part of ['close', 'left', 'right', 'foot', 'big']) {
        const moved = Math.max(part === 'right' ? 0 : Math.abs(now[part].x - frame[part].x), Math.abs(now[part].y - frame[part].y), Math.abs(now[part].tall - frame[part].tall));
        check(moved <= 1.5, `${scene}: the ${part} is where RESCUE has it${moved > 1.5 ? ` (${JSON.stringify(frame[part])} is ${JSON.stringify(now[part])})` : ''}`);
      }
    }
    if (!phone) await crossToTheButton(scene);
  }
  await until(settled, 'RESCUE again');

  // Room to spare is filled for the next raid by whoever fits it, so there may be one more by then: never one fewer.
  const safeNow = async () => (await rescue()).friends.filter(({ safe }) => safe).map(({ who, onTheCap }) => `${who}${onTheCap ? ' on the cap' : ''}`);
  const chosen = await safeNow();
  if (phone) await press(...middle((await seen()).close));
  else await key('Escape');
  await until(`!${sceneIs('rescue')}`, 'the hall again');
  await wait(300);
  await shot('9-the-hall-again');
  check(await base('b.currentTile.x === 45 && b.currentTile.y === 66 && b.cameras.main.zoom === 1'), 'the way back is where they stood');

  await toTheStation();
  await openBy('Space');
  await until(settled, 'RESCUE after a reload');
  const after = await safeNow();
  check(chosen.every((each) => after.includes(each)), `and after a reload they are safe still (${chosen}; now ${after})`);

  /** RESCUE's board: not there with a partner alone, and hung up the first time there is somebody else. */
  async function theBoard() {
    const hung = () => page.evaluate(`Boolean(document.querySelector('.is-kit [data-rescue-open]'))`);
    const learnt = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.keysLearned.includes('rescue')`);
    const open = async (code, scene) => {
      await openBy(code);
      await until(`${sceneIs(scene)} && Boolean(document.querySelector('.is-kit .kit-foot .kit-press'))`, scene);
    };
    const shut = async (scene) => {
      await page.evaluate(`(${GAME}.scene.getScene('${scene}').close(), 0)`);
      await until(`!${sceneIs(scene)}`, 'the hall');
      await wait(300);
    };
    if (stage === 'lone') {
      await openBy('Space');
      await wait(900);
      check(!(await page.evaluate(sceneIs('rescue'))), 'the glass is only a glass');
      for (const [code, scene] of [['KeyP', 'team'], ['KeyB', 'things']]) {
        await open(code, scene);
        await real(450);
        await wait(300);
        await shot(`2-${scene}`);
        check(!(await hung()), `no RESCUE on ${scene}`);
        if (!phone) {
          await key('KeyH');
          await wait(300);
          check(await page.evaluate(sceneIs(scene)), `and H does nothing on ${scene}`);
        }
        await shut(scene);
      }
      check(!(await learnt()), 'and none is written down');
      return;
    }
    // The page's own clock: every step of it is stopped and set.
    const coming = (does) => page.evaluate(`(() => { const all = document.getAnimations().filter((each) => each.effect?.target?.closest?.('[data-rescue-open], .kit-house')); all.forEach((each) => { ${does} }); return all.length; })()`);
    await open('KeyP', 'team');
    check((await coming('each.pause();')) >= 3, 'the board and the little houses move');
    await wait(300);
    for (const [step, at] of [300, 452, 500, 540, 580, 650, 700, 760, 810, 970, 1160, 1200, 1260, 1340, 1600].entries()) {
      await coming(`each.currentTime = ${at};`);
      await page.screenshot(`${out}/${name}-hung-${String(step).padStart(2, '0')}.png`);
    }
    check(await learnt(), 'it is written down as it is seen');
    // Chosen while it is still coming down: the screen is drawn again and it is there to be pressed all the same.
    await key('KeyH');
    await until(sceneIs('rescue'), 'RESCUE, pressed as it came');
    await real(450);
    await wait(300);
    await shot('2-rescue');
    await page.evaluate(`(${GAME}.scene.getScene('rescue').close(), 0)`);
    await until(`!${sceneIs('rescue')}`, 'the hall');
    await wait(300);
    for (const [code, scene] of [['KeyP', 'team'], ['KeyB', 'things']]) {
      await open(code, scene);
      check((await hung()) && (await coming('')) === 0, `it hangs still on ${scene} from then on`);
      await real(450);
      await wait(300);
      await shot(`3-${scene}`);
      await shut(scene);
    }
    await openBy('Space');
    await until(sceneIs('rescue'), 'RESCUE, at the glass');
    check(true, 'and the glass opens it');
  }
}
