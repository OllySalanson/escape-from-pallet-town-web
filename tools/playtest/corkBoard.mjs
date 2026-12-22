// Walks up to Oak's cork board and looks at it: every job and favour a slip
// with a picture on it, a rumour a torn scrap, and one line of Oak's under the
// board about the slip the cursor is on. Fails a board that is read out in the
// dialogue box, a slip with no map painted, a slip or a line cut off by the
// screen, a line of more than two rows (on a phone, one OK does not turn), and a board that does not give the
// harbour back when it is put away.
//
//   node tools/playtest/corkBoard.mjs <test-mode build url> <out dir> [--port=N]
//        [--window=1280x800] [--phone=portrait|landscape|small] [--before] [--live] [--rail]
//        [--raids=N] [--banked=N] [--told=stakes] [--errands=id,..] [--heard=id,..] [--stash=itemId[:n],..]
//
// The save is seeded as `deploy.mjs` seeds one: `--raids=4 --told=stakes` is a
// board with THREE POSTS on it, `--errands=brocks-crate` a favour in hand,
// `--heard=board-long-shadow` a rumour, `--stash=brocks-crate` its thing home.
// `--rail` is a save whose lab is still under the harbour's cloud, where Oak
// shows his board from THE RAID ARENA's rail. `--before` reads a board that is
// still read out, counts its boxes and judges nothing. `--live` plays it on a
// plain URL at real speed with nothing stepped.
//
// `docs/screens/cork-board/` is made with it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [base, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name, fallback) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const list = (name) => (option(name) ? option(name).split(',') : []);
if (!base || !out) throw new Error('usage: corkBoard.mjs <url> <out dir> [--raids=N] [--told=stakes] [--errands=id,..] [--heard=id,..] [--rail] [--phone=portrait] [--before]');
mkdirSync(out, { recursive: true });
const [width, height] = option('window', '1280x800').split('x').map(Number);
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
const before = args.includes('--before');
const live = args.includes('--live');
const rail = args.includes('--rail');
const url = new URL(base);
if (!live) url.searchParams.set('testmode', 'pixels');
const browser = option('port') ? attachBrowser(Number(option('port')), { window: { width, height } }) : await launchBrowser({ window: { width, height } });
const faults = [];
const JARGON = /survey|stake|dispatch|outpost|resupply|sealed|\bcache\b|contract/i;

try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url: url.href });
  const wait = live ? (ms) => new Promise((done) => setTimeout(done, ms)) : (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 900; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    await page.screenshot(`${out}/never-saw.png`);
    throw new Error(`never saw ${what} (${out}/never-saw.png)`);
  };
  const press = async (code, after = 200) => {
    await page.keyDown(code);
    await wait(60);
    await page.keyUp(code);
    await wait(after);
  };
  const scene = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  const title = async () => {
    await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
    if (!live) await page.evaluate(`${GAME}.pauseLoop()`);
  };

  // A new save with its partner taken, then written as the save asked for.
  await title();
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);
  await page.send('Page.reload', {});
  await title();
  await press('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('bulbasaur') === true`, 'the partner');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
  await wait(600);
  const raids = Number(option('raids', '1'));
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress;
    // --raids=0 is a save that has yet to jump: nothing is pinned up for it.
    if (${raids} > 0) { p.raidRecord = { ...(p.raidRecord ?? {}), 'greystone-vale': { deployed: ${raids}, extracted: ${raids}, wiped: 0 } }; p.firstContractExtracted = true; }
    if (${option('banked') !== undefined}) p.standingContractsBanked = ${Number(option('banked', '0'))};
    p.firstWordsHeard = [...new Set([...(p.firstWordsHeard ?? []), ...${JSON.stringify(list('told'))}])];
    for (const id of ${JSON.stringify(list('errands'))}) p.errands = [...(p.errands ?? []).filter((e) => e.id !== id), { id, status: 'started', found: 0, lossesHeard: 0, told: true }];
    if (${list('heard').length > 0}) p.rumoursHeard = [...new Set([...(p.rumoursHeard ?? []), ...${JSON.stringify(list('heard'))}])];
    for (const entry of ${JSON.stringify(list('stash'))}) { const [itemId, count = '1'] = entry.split(':'); save.stash.items[itemId] = Number(count); }
    // His lab under the cloud still, and the square's mission handed over: he
    // keeps to the rail, and with nothing to remind anybody of he shows his board.
    if (${rail}) { p.cloudEarned = 0; p.cloudLifted = 0; p.errands = [...(p.errands ?? []).filter((e) => e.id !== 'medicine-bag'), { id: 'medicine-bag', status: 'completed', found: 1, lossesHeard: 0 }]; }
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  const room = rail ? 'raid-arena' : 'oaks-lab';
  await scene(`(b.goTo({ savedGame: b.saveManager.load(), room: '${room}' }, 'interiorEnter'), true)`);
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && b.room?.id === '${room}'; })()`, room);
  await wait(900);
  if (phone) {
    await emulateDevice(page, phone);
    await wait(600);
    await touchTap(page, 4, 4);
    await wait(600);
  }
  const padTap = async (selector, at = [0.5, 0.5]) => {
    const spot = await page.evaluate(`(() => { const e = document.querySelector('.touch-pad:not([hidden]) ${selector}'); if (!e) return null; const r = e.getBoundingClientRect(); return r.width === 0 ? null : [r.left + r.width * ${at[0]}, r.top + r.height * ${at[1]}]; })()`);
    if (!spot) throw new Error(`the touch pad has no ${selector} to press`);
    await touchTap(page, spot[0], spot[1]);
  };
  const ok = async () => {
    await (phone ? padTap('.tp-ok') : press('Space', 0));
    await wait(400);
  };
  /** Any words on the way in that are not the board's (a welcome home, a favour asked): read past. */
  const boxUp = () => scene('Boolean(b.dialogBox?.visible) || b.boxQuestion !== null');
  const boxText = () => scene(`b.dialogBox?.visible ? b.dialogBox.textObject.text.replace(/\\s+/g, ' ').trim() : ''`);
  const readPast = async () => {
    const said = [];
    for (let i = 0; i < 40 && (await boxUp()); i += 1) {
      if (await scene('b.boxQuestion !== null')) {
        await scene('(b.boxQuestion.answer(false), true)');
        await wait(300);
        continue;
      }
      for (let typing = 0; typing < 60 && !(await scene('Boolean(b.dialogBox?.isCurrentMessageComplete)')); typing += 1) await wait(100);
      const line = await boxText();
      if (line) said.push(line);
      await ok();
    }
    return said;
  };
  await readPast();

  // Up to it: the board on the lab's wall, or Oak at the rail.
  const use = await scene(`(() => { const thing = b.place.room.things.find((each) => each.reads === 'board'); return thing ? { ...(b.usedFrom(thing).use ?? {}), note: thing.note, name: thing.name } : null; })()`);
  if (!use?.stand) throw new Error(`nothing in ${room} shows the board: ${await scene(`JSON.stringify(b.place.room.things.map((each) => [each.name, each.reads ?? null, (each.lines ?? [])[0] ?? null]))`)}`);
  for (let guard = 0; guard < 120; guard += 1) {
    const key = await scene(`(() => { const goal = ${JSON.stringify(use.stand)}; const s = b.currentTile; if (b.targetTile) return 'wait'; if (s.x === goal.x && s.y === goal.y) return 'there';
      const c = b.collision, H = c.length, W = c[0].length, id = (x, y) => y * W + x;
      const prev = new Map([[id(s.x, s.y), null]]); const queue = [[s.x, s.y]]; let found = null;
      while (queue.length) { const [x, y] = queue.shift(); if (x === goal.x && y === goal.y) { found = [x, y]; break; }
        for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(id(nx, ny)) || b.isBlocked({ x: nx, y: ny })) continue;
          prev.set(id(nx, ny), [x, y, k]); queue.push([nx, ny]); } }
      if (!found) return null; let cur = found, key = null;
      for (;;) { const p = prev.get(id(cur[0], cur[1])); if (!p) break; key = p[2]; cur = [p[0], p[1]]; }
      return key; })()`);
    if (key === 'there') break;
    if (key && key !== 'wait') await press(key, 170);
    else await wait(100);
  }
  const facing = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[use.face];
  if ((await scene('b.facing')) !== use.face) await press(facing, 300);
  await wait(500);
  await page.screenshot(`${out}/wall.png`);

  const boardUp = () => page.evaluate(`document.querySelector('.cork-menu') !== null`);
  await ok();
  // Whatever is said before the board is looked at (or, before this change, the board itself).
  const said = [];
  let firstBox = true;
  for (let i = 0; i < 40 && !(await boardUp()) && (await boxUp()); i += 1) {
    for (let typing = 0; typing < 60 && !(await scene('Boolean(b.dialogBox?.isCurrentMessageComplete)')); typing += 1) await wait(100);
    if (firstBox) await page.screenshot(`${out}/said.png`);
    firstBox = false;
    const line = await boxText();
    if (line) said.push(line);
    await ok();
  }
  const log = { window: phone ? option('phone') : `${width}x${height}`, from: use.name, wall: use.note, said };

  if (before) {
    console.log(JSON.stringify({ ...log, boxes: said.length }, null, 2));
    writeFileSync(`${out}/said.json`, JSON.stringify({ ...log, boxes: said.length }, null, 2));
  } else {
    await until(`document.querySelector('.cork-menu') !== null`, 'the board up close');
    await wait(700);
    const read = () => page.evaluate(`(() => {
      const root = document.querySelector('.cork-menu'); const screen = root.querySelector('.px-screen').getBoundingClientRect();
      const cork = root.querySelector('.cork').getBoundingClientRect();
      const says = [...root.querySelectorAll('.cork-says')].find((each) => !each.hidden);
      const line = says?.querySelector('.px-wrap');
      const unit = Number.parseFloat(getComputedStyle(root).getPropertyValue('--u'));
      const rows = line ? Math.round([...line.getClientRects()].reduce((high, column) => high + column.height, 0) / parseFloat(getComputedStyle(line).lineHeight)) : 0;
      const more = root.querySelector('.cork-more'); const at = says?.scrollLeft ?? 0;
      const box = root.querySelector('.cork-talk').getBoundingClientRect();
      return { unit, title: root.querySelector('.px-title h1').innerText.replace(/\\s+/g, ' ').trim(),
        focus: document.activeElement?.dataset?.shows ?? document.activeElement?.className ?? null,
        says: line?.innerText.replace(/\\s+/g, ' ').trim() ?? '', rows, more: Boolean(more && !more.hidden), at, boxHigh: Math.round(box.height / unit),
        saysCut: says ? box.bottom > root.querySelector('.px-help').getBoundingClientRect().top + 0.5 || says.getBoundingClientRect().bottom > box.bottom + 0.5 || (line?.scrollWidth ?? 0) > (line?.clientWidth ?? 0) + 1 : true,
        slips: [...root.querySelectorAll('.cork-slip')].map((slip) => { const r = slip.getBoundingClientRect(); const map = slip.querySelector('canvas.cork-map'); const name = slip.querySelector('.cork-name');
          return { id: slip.dataset.shows, row: slip.offsetTop, left: slip.offsetLeft, label: slip.getAttribute('aria-label'), favour: slip.classList.contains('is-favour'), scrap: slip.classList.contains('cork-scrap'),
            ride: slip.querySelector('.cork-ride')?.innerText ?? null, pay: slip.querySelectorAll('.cork-pay-thing').length,
            map: map ? { painted: map.dataset.painted ?? null, width: map.width, height: map.height, shown: Math.round(map.getBoundingClientRect().width) } : null,
            offScreen: r.left < screen.left - 0.5 || r.right > screen.right + 0.5, offCork: r.left < cork.left - 0.5 || r.right > cork.right + 0.5,
            nameCut: name.scrollWidth > name.clientWidth + 1, whole: [r.left - screen.left, r.top - screen.top, r.width, r.height].every((n) => Math.abs(n - Math.round(n / unit) * unit) * devicePixelRatio < 0.5) }; }) };
    })()`);
    // `whole` is within half a device pixel of the grid of game pixels: a phone's game pixel is a
    // fraction of a CSS pixel, and lengths the browser adds up in sixty-fourths drift by less than that.
    const first = await read();
    await page.screenshot(`${out}/board.png`);
    const seen = [{ focus: first.focus, says: first.says, rows: first.rows, boxHigh: first.boxHigh }];
    if (await boxUp()) faults.push('a dialogue box is up under the board');
    if (said.some((line) => /Reward:|pinned up/i.test(line))) faults.push(`the board was read out: ${said.join(' | ')}`);
    // Across every slip and scrap, by the arrows: Oak's line follows the cursor.
    const move = async (toward) => {
      await (phone ? padTap('.tp-dpad', { right: [0.85, 0.5], left: [0.15, 0.5], down: [0.5, 0.85], up: [0.5, 0.15] }[toward]) : press({ right: 'ArrowRight', left: 'ArrowLeft', down: 'ArrowDown', up: 'ArrowUp' }[toward], 0));
      await wait(300);
    };
    // Row by row, left to right, as the slips are laid out: every one is reached by the arrows alone.
    const rows = [...new Set(first.slips.map((slip) => slip.row))].sort((a, b) => a - b).map((top) => first.slips.filter((slip) => slip.row === top).sort((a, b) => a.left - b.left));
    const look = async (slip) => {
      const now = await read();
      if (now.focus !== slip.id) {
        faults.push(`the arrows do not reach ${slip.id} (the cursor is on ${now.focus})`);
        return false;
      }
      if (!seen.some((each) => each.focus === now.focus)) {
        seen.push({ focus: now.focus, says: now.says, rows: now.rows, boxHigh: now.boxHigh });
        if (seen.length <= 6) await page.screenshot(`${out}/board-${seen.length}.png`);
      }
      if (now.saysCut) faults.push(`Oak's line about ${now.focus} is cut off`);
      // On a phone he talks two rows at a time: OK turns to the next two, and past the last to the first again.
      if (phone && now.rows > 2) {
        if (!now.more) faults.push(`nothing says there is more of Oak's line about ${now.focus}`);
        let pages = 1;
        for (let turned = now; turned.more && pages < 9; pages += 1) {
          await ok();
          const next = await read();
          if (next.at <= turned.at) faults.push(`OK does not turn Oak's line about ${now.focus}`);
          if (pages === 1) await page.screenshot(`${out}/board-${seen.length}-turned.png`);
          turned = next;
        }
        if (pages < Math.ceil(now.rows / 2)) faults.push(`Oak's line about ${now.focus} is ${now.rows} rows and turned ${pages - 1} times`);
        await ok();
        if ((await read()).at > 0) faults.push(`Oak's line about ${now.focus} does not start again`);
      }
      const shown = await page.evaluate(`(() => { const root = document.querySelector('.cork-menu'); const slip = root.querySelector('[data-shows="${slip.id}"]').getBoundingClientRect(); const pane = root.querySelector('.cork-pinned').getBoundingClientRect(); return slip.top >= pane.top - 0.5 && slip.bottom <= pane.bottom + 0.5; })()`);
      if (!shown) faults.push(`${slip.id} is under the cursor and not whole on the cork`);
      // A slip the cork has scrolled past, or one still under MORE, shows none of itself: no torn feet along the top, no pins along the foot.
      const cutThrough = await page.evaluate(`(() => {
        const root = document.querySelector('.cork-menu'); const pane = root.querySelector('.cork-pinned'); const box = pane.getBoundingClientRect();
        const unit = parseFloat(getComputedStyle(root).getPropertyValue('--u'));
        const under = root.querySelector('.cork.is-long [data-cork-foot]');
        const top = box.top; const foot = under ? Math.min(box.bottom, under.getBoundingClientRect().top) : box.bottom;
        return [...pane.querySelectorAll('.cork-slip')].flatMap((slip) => {
          const r = slip.getBoundingClientRect(); const head = r.top + unit; const feet = r.bottom - unit * 2;
          return head < top - 0.5 && feet > top + 0.5 ? [slip.dataset.shows + ' shows ' + Math.round(feet - top) + 'px under the top edge'] : head < foot - 0.5 && feet > foot + 0.5 ? [slip.dataset.shows + ' shows ' + Math.round(foot - head) + 'px over the foot'] : [];
        }).slice(0, 2);
      })()`);
      for (const cut of cutThrough) if (!faults.includes(cut)) faults.push(cut);
      const rest = await page.evaluate(`(() => { const pane = document.querySelector('.cork-menu .cork-pinned'); const head = parseFloat(getComputedStyle(pane).paddingTop); return pane.scrollTop < 1 || [...pane.querySelectorAll('.cork-slip')].some((slip) => Math.abs(slip.offsetTop - head - pane.scrollTop) < 0.6) ? null : pane.scrollTop; })()`);
      if (rest !== null && !faults.some((fault) => fault.startsWith('the cork rests'))) faults.push(`the cork rests at ${rest}px, which is no row's top`);
      return true;
    };
    walk: for (const [at, row] of rows.entries()) {
      for (const [across, slip] of row.entries()) {
        if (!(await look(slip))) break walk;
        if (across < row.length - 1) await move('right');
      }
      if (at < rows.length - 1) {
        await move('down');
        // Down lands on whichever slip is nearest below: along to the row's first.
        for (let i = 0; i < rows[at + 1].length && (await read()).focus !== rows[at + 1][0].id; i += 1) await move('left');
      }
    }
    Object.assign(log, { title: first.title, unit: first.unit, slips: first.slips, seen });
    if (first.slips.length === 0 && !/Nothing pinned up/.test(first.says)) faults.push('a bare board says nothing');
    for (const slip of first.slips) {
      if (JARGON.test(slip.label)) faults.push(`${slip.id} says "${slip.label}"`);
      if (slip.offScreen || slip.offCork) faults.push(`${slip.id} is cut off by the ${slip.offScreen ? 'screen' : 'cork'}`);
      if (slip.nameCut) faults.push(`${slip.id}'s name is cut off`);
      if (!slip.whole) faults.push(`${slip.id} does not sit on whole game pixels`);
      if (slip.map && (!slip.map.painted || slip.map.width < 8 || Math.abs(slip.map.shown - slip.map.width * first.unit) > 1)) faults.push(`${slip.id}'s map is not painted at its size (${JSON.stringify(slip.map)})`);
      if (!slip.scrap && slip.pay === 0) faults.push(`${slip.id} shows nothing it pays`);
    }
    if (first.saysCut) faults.push("Oak's line is cut off");
    for (const each of seen) {
      // A job or a favour is two rows at most; a rumour is said as it was heard, in three. A phone's turn instead.
      const most = phone ? 6 : each.focus?.startsWith('scrap-') ? 3 : 2;
      if (each.rows > most) faults.push(`Oak's line about ${each.focus} runs to ${each.rows} rows: "${each.says}"`);
      if (each.boxHigh !== first.boxHigh) faults.push(`Oak's box changed height on ${each.focus}: the board moved`);
      if (!each.says) faults.push(`Oak says nothing about ${each.focus}`);
    }
    if (seen.length !== first.slips.length && first.slips.length > 0) faults.push(`the cursor reached ${seen.length} of ${first.slips.length} slips`);
    const counted = /^(\d+) notices?/.exec(use.note ?? '')?.[1];
    const work = first.slips.filter((slip) => !slip.scrap).length;
    if (!rail && counted !== undefined && Number(counted) !== work && said.length === 0) faults.push(`the wall counts ${counted} notices and the board has ${work} slips`);

    // Put away, the harbour is given back: the next press is a step.
    if (phone) {
      const cross = await page.evaluate(`(() => { const r = document.querySelector('.cork-menu [data-cork-close]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
      await touchTap(page, cross[0], cross[1]);
    } else {
      await press('Escape', 0);
    }
    await wait(500);
    if (await boardUp()) faults.push('the board did not go away');
    const stoodAt = await scene('({ ...b.currentTile })');
    const away = { up: 'down', down: 'up', left: 'right', right: 'left' }[use.face];
    for (let i = 0; i < 3; i += 1) {
      await (phone ? padTap('.tp-dpad', { right: [0.85, 0.5], left: [0.15, 0.5], down: [0.5, 0.85], up: [0.5, 0.15] }[away]) : press({ up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[away], 0));
      await wait(400);
    }
    const nowAt = await scene('({ ...b.currentTile })');
    if (stoodAt.x === nowAt.x && stoodAt.y === nowAt.y) faults.push('the harbour did not come back: a press after the board moved nobody');
    await page.screenshot(`${out}/after.png`);
    writeFileSync(`${out}/said.json`, JSON.stringify({ ...log, faults }, null, 2));
    console.log(JSON.stringify({ ...log, faults }, null, 2));
  }
  if (faults.length > 0) process.exitCode = 1;
} finally {
  await browser.close();
}
