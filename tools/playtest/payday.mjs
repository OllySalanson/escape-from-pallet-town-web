// The veteran's payday, and four small things of theirs (22 Dec 2026), each in
// the real game and stepped:
//
//   node tools/playtest/payday.mjs <url of a test-mode build> <out dir>
//        [--part=payday|pile|meowth|name|title]  (all of them without it)
//        [--phone=portrait|small | --window=WxH] [--seed=7]
//
// payday  mission 12, the pack too full for the prize: SORE LOSER RUFUS is
//         beaten, the whole prize is said, then one line for what is on the
//         ground, with room already left for the belt he hands over.
// pile    two things put down out of the pack do not open as ON THE GROUND on
//         their own; SPACE still opens them.
// meowth  mission 2's MEOWTH opens its fight as TEAM PLANET's.
// name    five seconds over a nickname cost the raid's clock nothing.
// title   JOY's bag home and not yet given back: the title says MISSION 1.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) {
  console.error('usage: payday.mjs <test-mode build url> <out dir> [--part=payday|pile|meowth|name|title] [--phone=portrait|small | --window=WxH] [--seed=7]');
  process.exit(2);
}
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? '1280x720').split('x').map(Number);
const parts = option('part') ? [option('part')] : ['title', 'pile', 'name', 'payday', 'meowth'];
mkdirSync(out, { recursive: true });

let failed = false;
const promise = (kept, what) => {
  console.log(`${kept ? 'PASS' : 'FAIL'}: ${what}`);
  failed ||= !kept;
};
const browser = await launchBrowser({ window: { width, height } });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  await page.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `{ const real = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (into) => { real(into); if (into instanceof Uint32Array && into.length === 1) into[0] = ${Number(option('seed') ?? 7)}; return into; }; }`,
  });
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 50))}, 50)`);
  const press = async (code) => {
    await page.keyDown(code);
    await wait(60);
    await page.keyUp(code);
  };
  const until = async (expression, what = expression) => {
    for (let tries = 0; tries < 600; tries += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };
  const shoot = async (name) => {
    if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
    await page.screenshot(join(out, `${name}.png`));
  };
  const world = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('world'); return ${expression}; })()`);
  const fresh = async () => {
    await page.send('Page.navigate', { url });
    await page.waitFor(`document.readyState === 'complete'`);
    await page.evaluate('localStorage.clear()');
    await page.send('Page.navigate', { url });
    await page.waitFor(`document.readyState === 'complete'`);
  };
  /** Reads every box on the map to its end, and answers what each said. */
  const readOn = async (onLine = async () => {}) => {
    const said = [];
    for (let guard = 0; guard < 40 && (await page.evaluate(sceneIs('world'))) && (await world('b.dialogBox.visible')); guard += 1) {
      for (let typing = 0; typing < 60 && (await world('b.dialogBox.isCurrentMessageComplete === false')); typing += 1) await wait(50);
      const text = (await world('b.dialogBox.shownText')).replaceAll('\n', ' ');
      said.push(text);
      console.log(`the raid says: ${text}`);
      await onLine(text);
      await press('Space');
      await wait(200);
    }
    return said;
  };
  const raid = async (missions, level) => {
    await fresh();
    await deploy(page, url, { press, click, until, wait, paused: true, missions, raids: missions, level });
    await until(`${sceneIs('world')} && !${GAME}.scene.getScene('world').arrival`, 'the raid');
    await wait(600);
    await readOn();
  };
  /** Stands the player on a tile, facing a way. */
  const standAt = async (tile, facing) => {
    await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); const t = ${JSON.stringify(tile)}; const dy = w.player.y - w.currentTile.y * 16;
      w.targetTile = null; w.currentTile = { x: t.x, y: t.y }; w.setPlayerPosition(t.x * 16, t.y * 16 + dy); w.facing = ${JSON.stringify(facing)};
      w.partner?.tuckIn?.(); w.cameras.main.centerOn(w.player.x + 8, w.player.y + 16); })()`);
    await wait(100);
  };

  if (parts.includes('title')) {
    await raid(1, 6);
    // Home, with JOY's bag in the chest and not yet in her hands.
    await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress;
      delete save.raidInFlight; p.cloudEarned = 1; p.cloudLifted = 0;
      p.errands = [{ id: 'medicine-bag', status: 'started', found: 1, lossesHeard: 0 }];
      save.stash.items = { ...(save.stash.items ?? {}), 'medicine-bag': 1 };
      window.name = JSON.stringify(save); })()`);
    const saved = await page.evaluate('window.name');
    await fresh();
    await page.evaluate(`localStorage.setItem('${SAVE_KEY}', ${JSON.stringify(saved)})`);
    await page.send('Page.navigate', { url });
    await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
    await wait(2500);
    const summary = await page.evaluate(`document.body.innerText.match(/MISSION \\d+/)?.[0] ?? JSON.stringify(${GAME}.describe?.()).match(/MISSION \\d+/i)?.[0] ?? null`);
    console.log(`the title says: ${summary}`);
    promise(summary === 'MISSION 1', `JOY's bag still in hand, and the title says MISSION 1 (${summary})`);
    await shoot('title');
  }

  if (parts.includes('pile')) {
    await raid(3, 12);
    // Out of the pack by its own way down (`BagScene`'s onItemDropped), one of each.
    await world(`(() => { for (const id of ['potion', 'poke-ball']) { if (b.bag.count(id) === 0) b.bag.add(id, 1); b.bag.remove(id, 1); b.putDownHere(id, 1); } return true; })()`);
    await wait(1200);
    await shoot('pile-put-down');
    promise((await world('b.search')) === null, 'what was put down stays down, and nothing opens over it');
    if ((await world('b.search')) === null) {
      await press('Space');
      await wait(500);
      promise((await world('b.search?.kind ?? null')) === 'pile', 'SPACE opens it');
      await shoot('pile-asked-for');
    }
  }

  if (parts.includes('payday')) {
    await raid(11, 30);
    const him = await world(`(() => { const piece = b.lootForCurrentMap().find((each) => each.heldBy); if (!piece) return null;
      const at = piece.position; const stands = [[0, 1, 'up'], [-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down']].find(([dx, dy]) => !b.isBlocked({ x: at.x + dx, y: at.y + dy }));
      return { x: at.x, y: at.y, stand: { x: at.x + stands[0], y: at.y + stands[1] }, face: stands[2] }; })()`);
    if (!him) throw new Error('nobody holds the belt on this seed: try another');
    // POTIONs until the prize will not all go in, as a pack late in a raid is.
    const room = await world(`(() => { while (b.bag.wouldTakeFind('money', 1600) && b.bag.add('potion', 1)) {} let most = 0; while (b.bag.wouldTakeFind('money', most + 50)) most += 50; return most; })()`);
    console.log(`the pack has room for ${room} of the prize`);
    await standAt(him.stand, him.face);
    await press('Space');
    await wait(600);
    for (let guard = 0; guard < 60 && !(await page.evaluate(sceneIs('battle'))); guard += 1) {
      if (await world('b.dialogBox.visible')) await readOn();
      else if (await world('Boolean(b.trainerPrompt)')) {
        // It stands on BACK AWAY.
        const chosen = await page.evaluate(`${GAME}.describe().scene.world.choice?.selected ?? null`);
        await press(chosen === 0 ? 'Space' : 'ArrowUp');
      }
      await wait(200);
    }
    if (!(await page.evaluate(sceneIs('battle')))) {
      await shoot('payday-0-no-fight');
      console.log(`no fight: ${await page.evaluate(`JSON.stringify(${GAME}.describe()).slice(0, 1500)`)}`);
      console.log(`him: ${JSON.stringify(him)}, stood at ${JSON.stringify(await world('({ at: b.currentTile, facing: b.facing, them: b.trainersForCurrentMap().filter((each) => Math.abs(each.position.x - b.currentTile.x) + Math.abs(each.position.y - b.currentTile.y) < 4).map((each) => ({ id: each.trainer.id, at: each.position })) })'))}`);
    }
    await until(`${sceneIs('battle')} && Boolean(${GAME}.scene.getScene('battle').state)`, 'the fight');
    const fight = [];
    for (let guard = 0; guard < 900 && (await page.evaluate(sceneIs('battle'))); guard += 1) {
      const now = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('battle'); return { text: b.dialog.visible ? b.dialog.shownText ?? '' : '', whole: b.dialog.isCurrentMessageComplete !== false }; })()`);
      const text = now.text.replaceAll('\n', ' ');
      if (now.whole && text && text !== fight.at(-1)) {
        fight.push(text);
        console.log(`the fight says: ${text}`);
        if (/for winning/.test(text)) await shoot('payday-1-the-prize');
        if (/on the ground/.test(text)) await shoot('payday-2-the-ground');
      }
      await press('Space');
      await wait(150);
    }
    await until(sceneIs('world'), 'the raid again');
    await wait(900);
    let boxes = 0;
    const after = await readOn(async () => shoot(`payday-3-back-${(boxes += 1)}`));
    const won = await world(`({ pack: b.bag.count('money'), belt: b.bag.count('champion-belt'), ground: (b.runSession.droppedOnTheGround?.[b.currentMap.id] ?? []).filter((each) => each.itemId === 'money').reduce((sum, each) => sum + each.quantity, 0) })`);
    console.log(`after it: ${JSON.stringify(won)}`);
    const paid = Number(fight.find((line) => /for winning/.test(line))?.match(/₽(\d+)/)?.[1]);
    const ground = fight.filter((line) => /on the ground/.test(line));
    promise(paid === won.pack + won.ground, `the prize said is the prize won (${paid}: ${won.pack} in the pack, ${won.ground} on the ground)`);
    promise(ground.length === 1 && ground[0] === `₽${won.ground} is on the ground. No room!`, `one line for what is on the ground (${JSON.stringify(ground)})`);
    promise(won.belt === 1 && !after.some((line) => /put down/i.test(line)), 'the belt goes in, and nothing more is put down for it');
    await shoot('payday-4-over');
  }

  if (parts.includes('name')) {
    await raid(3, 12);
    // A catch whose question a closed tab cut off is asked about on the map, after a line (`WorldScene`, a raid taken up).
    await world(`(() => { b.pendingGiftNickname = b.party.pokemon[0]; b.interrupt(['Back in the raid.']); return true; })()`);
    await wait(200);
    await readOn();
    await until(`Boolean(${GAME}.scene.getScene('world').trainerPrompt)`, 'the question');
    const clock = () => world('b.runSession.manager.snapshot().elapsedMs');
    const asked = await clock();
    await wait(5_000);
    const waited = (await clock()) - asked;
    await shoot('name-asked');
    promise(waited === 0, `five seconds over the question cost the raid nothing (${waited}ms)`);
    await press('ArrowDown');
    await press('Space');
    await wait(1_000);
    promise((await clock()) > asked, 'and the clock runs on once it is answered');
  }

  if (parts.includes('meowth')) {
    await raid(1, 6);
    const guard = await world(`(() => { const each = b.guardsHere().find((one) => one.species === 'meowth' && one.guards.poiId === b.runSession.plan.guidedMission?.cache); if (!each) return null;
      const at = each.position; const stands = [[0, 1, 'up'], [-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down']].filter(([dx, dy]) => !b.isBlocked({ x: at.x + dx, y: at.y + dy }));
      return stands.length === 0 ? null : { stand: { x: at.x + stands[0][0], y: at.y + stands[0][1] }, face: stands[0][2] }; })()`);
    if (!guard) throw new Error('no MEOWTH guards the key on this seed: try another');
    await standAt(guard.stand, guard.face);
    if (!(await world('Boolean(b.pendingWildBattle)'))) await press('Space');
    let opened = null;
    for (let tries = 0; tries < 200 && !opened; tries += 1) {
      if (await page.evaluate(sceneIs('battle'))) {
        const now = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('battle'); return b.dialog?.visible && b.dialog.isCurrentMessageComplete !== false ? b.dialog.shownText : null; })()`);
        if (now) opened = now.replaceAll('\n', ' ');
      } else if (await world('b.dialogBox.visible')) await readOn();
      await wait(100);
    }
    console.log(`the fight opens: ${opened}`);
    promise(opened === "TEAM PLANET's MEOWTH appeared!", `it says whose MEOWTH it is (${JSON.stringify(opened)})`);
    await shoot('meowth');
  }
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
