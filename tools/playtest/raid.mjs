// One scripted raid, start to result screen, through real key events and real
// clicks: a fresh save, the first contract, its stop, the nearest open exit,
// the result screen and the lobby behind it.
// It is the measurement the test-mode numbers in README.md came from, and the
// check that a raid plays the same at ten frames a second as at sixty.
//
//   node tools/playtest/raid.mjs http://localhost:5173/ [--testmode] [--stepped] [--pixels]
//        [--window=logic|pixel|WxH | --phone=portrait|narrow|small|landscape] [--seed=N] [--shot=path.png] [--taps] [--avoid-watch] [--dry]
//        [--insertion=id] [--beaten=bossId,..] [--opened=gateId,..] [--completed=contractId,..]
//        [--hp=N] [--stash=itemId[:n],..] [--read=itemId,..] [--open=LABEL] [--arrange]
//        [--work=LABEL] [--exit=LABEL|job] [--via=x:y,x:y] [--through=x:y:dir,..] [--grab=itemId,.. [--carry-to=x:y]] [--fight]
//        [--progress=path.json] [--save-out=path.json] [--shot-dialogs] [--said] [--errands=id,..]
//        [--hunt=pieceId,..] [--skip-contract] [--shot-battles] [--attach=PORT [--fresh] [--stay]] [--lead=Name] [--rob=N [--held]]
//
// --stay (with --attach) stops on the result screen and leaves its tab open
// there, printing `stayed in tab <id>`: a driver that carries on from the
// result (`reattachPage`) - home with the thing, Oak's walk, the next raid -
// plays one save through several raids, as a player does, where a new tab
// would load the save in the hall and skip what a homecoming plays.
//
// --said prints every line a battle puts up, once it has finished typing.
//
// --shot-dialogs (with --shot) photographs every line of dialogue a step raised
// before the driver presses past it - the stake's "You found the MEDICINE BAG!",
// say, which is canvas text and so is only ever checked by eye. An ordinary
// find raises no line (it pops over the head and names itself in the corner,
// `world/loot.ts` `FIND_CHIP_MS`): the event log has it as a `found` event.
//
// --seed pins `crypto.getRandomValues` and `Math.random` in the page, so two
// runs roll the same raid and their event logs can be compared line for line.
// --insertion and the save flags beside it are deploy.mjs's; README.md has the
// rest, and how the two endings nobody chooses are reached with them.
import { writeFileSync } from 'node:fs';
import { LOGIC_WINDOW, PIXEL_WINDOW, attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';
import { GAME, deploy, deployOptions, sceneIs, walkIntoBase } from './deploy.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1];
const base = args.find((arg) => !arg.startsWith('--'));
if (!base) {
  throw new Error('usage: raid.mjs <dev server url> [--testmode] [--stepped] [--window=logic|pixel] [--seed=N]');
}
const stepped = flag('stepped');
const pixels = flag('pixels');
const testMode = flag('testmode') || stepped || pixels;
const seed = option('seed');
const url = new URL(base);
if (testMode) {
  url.searchParams.set('testmode', pixels ? 'pixels' : '1');
}

// A dev server reloads the page when anyone saves a file under src/, and the raid
// goes with it. Said here, because what it looks like otherwise is a driver bug.
const STATE = `(() => {
  const g = ${GAME};
  if (!g?.scene.getScene('world')?.runSession && !g?.scene.getScenes(true).some((s) => s.scene.key === 'extraction')) throw new Error('the raid is gone: the page was reloaded under the driver (a file saved under src/?)');
  const active = g.scene.getScenes(true).map((s) => s.scene.key);
  const out = { active, overlays: document.querySelectorAll('.menu-overlay').length };
  const w = g.scene.getScene('world');
  if (active.includes('world')) {
    out.world = {
      tile: w.currentTile, target: w.targetTile, dialog: w.dialogBox.visible,
      prompt: Boolean(w.trainerPrompt), map: w.currentMap.id,
      // The three states in which nothing is on screen to press through and the
      // world is about to change anyway: an authored beat is running (the
      // watch's mark and walk-up is one - see world/cutscenes.ts), the fight
      // it announces is still queued behind the last line of dialogue, and the
      // hand-over to the battle is a fade. A driver that reads "no dialogue,
      // not walking" as "nothing is happening" stops stepping in the middle of
      // all three - and a boss fight is exactly the thing that changes the
      // answer to the next question it asks the map, because winning one opens
      // a gate.
      pendingBattle: Boolean(w.pendingTrainerBattle || w.cutscene || w.isWarping),
      elapsedMs: w.runSession?.manager.snapshot().elapsedMs ?? null,
    };
  }
  const b = g.scene.getScene('battle');
  if (active.includes('battle')) {
    // The cursor is a text of its own beside the rows now (BattleScene's
    // seatRowsBesideCursor), so the driver puts it back in front of the row it
    // is on, as the screen shows it.
    const cursor = b.mode === 'make-room' ? b.selectedCommand - b.makeRoomPage * 6 : b.selectedCommand;
    out.battle = {
      mode: b.mode,
      commands: b.commandTexts.map((t, i) => (i === cursor ? '\u25b6 ' : '') + t.text),
      // The line on the battle's dialogue once it has finished typing, for --said.
      said: b.dialog?.isCurrentMessageComplete ? b.dialog.textObject?.text : undefined,
    };
  }
  return out;
})()`;

const SEEDED = (n) => `(() => {
  let a = ${Number(n)} >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = next;
  crypto.getRandomValues = (array) => { for (let i = 0; i < array.length; i += 1) array[i] = Math.floor(next() * 2 ** 32); return array; };
})();`;

// `--window=1920x950` as well as the two named ones, because the DOM screens
// are laid out against the browser window now (`src/game/display/menuStage.ts`)
// and the result screen at the end of a raid is one of them.
const sized = /^(\d+)x(\d+)$/.exec(option('window') ?? '');
// `--phone=portrait|narrow|small|landscape` plays the raid in a phone's shoes
// (`phone.mjs`): still by keys, but every picture is taken in touch play, the
// pad up, as a phone shows it.
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
if (option('phone') && !phone) throw new Error(`unknown phone ${option('phone')}`);
const windowSize = phone
  ? { width: phone.width, height: phone.height }
  : sized
    ? { width: Number(sized[1]), height: Number(sized[2]) }
    : option('window') === 'pixel' ? PIXEL_WINDOW : LOGIC_WINDOW;
// `--attach=PORT` drives a browser already running on that CDP port - one a
// machine's memory watchdog can see - rather than launching one of its own.
const attach = option('attach');
const browser = attach ? attachBrowser(Number(attach), { window: windowSize }) : await launchBrowser({ window: windowSize });
const stay = flag('stay');
if (stay && !attach) {
  throw new Error('--stay leaves its tab open for another driver, so it wants --attach=PORT');
}
let stayedIn = null;

// `--clock=night|dusk|day` puts the page in a time zone where it is eleven at
// night, seven in the evening or noon now, so the raid deploys as a night raid or a day raid by the
// player's own clock (`world/nightRaids.ts`) whenever the driver is run. The
// Etc zones are named the other way round from the offset they keep.
const hour = option('clock');
const ZONE_HOUR = { night: 23, dusk: 19, day: 12 };
const zoneFor = (hour) => {
  let offset = (hour - new Date().getUTCHours() + 24) % 24;
  if (offset > 14) offset -= 24;
  return offset === 0 ? 'Etc/UTC' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`;
};
const log = [];
const note = (line) => {
  log.push(line);
  console.log(line);
};

try {
  const started = Date.now();
  const page = await browser.openPage('about:blank');
  if (phone) {
    await emulateDevice(page, phone);
    // A key press takes a phone out of touch play; a touch before each picture puts it back.
    const screenshot = page.screenshot.bind(page);
    page.screenshot = async (...args) => {
      await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
      await sleep(150);
      return screenshot(...args);
    };
  }
  if (hour !== undefined) {
    if (!(hour in ZONE_HOUR)) throw new Error('--clock is night, dusk or day');
    const timezoneId = zoneFor(ZONE_HOUR[hour]);
    await page.send('Emulation.setTimezoneOverride', { timezoneId });
    note(`clock: ${hour}, in ${timezoneId}`);
  }
  // An exception the game throws is printed as it happens: a scene that dies
  // half built looks to the driver like a screen that never moves on.
  page.on('Runtime.exceptionThrown', ({ exceptionDetails }) =>
    note(`page error: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`),
  );
  await page.send('Runtime.enable');
  if (seed !== undefined) {
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: SEEDED(seed) });
  }
  // `--fresh` (with --attach) empties the game's storage first: an attached
  // browser keeps its saves between drivers, which is what a driver carrying a
  // save on wants and what a run of separate raids one after another does not.
  if (flag('fresh')) {
    await page.send('Storage.clearDataForOrigin', { origin: url.origin, storageTypes: 'local_storage' });
  }
  await page.send('Page.navigate', { url: url.href });
  // The last the world was seen of is the clock the raid ended on.
  let clockMs = null;
  const state = async () => { const s = await page.evaluate(STATE); clockMs = s.world?.elapsedMs ?? clockMs; return s; };

  // In stepped mode the loop is asleep and game time moves only when asked to:
  // `wait` is the one place that knows which of the two clocks is running.
  const frames = (ms) => Math.max(1, Math.ceil(ms / 100));
  const wait = stepped ? (ms) => page.evaluate(`${GAME}.stepFrames(${frames(ms)})`) : sleep;
  /** `page.waitFor`, for a game that only moves when it is stepped. */
  const until = async (expression, what = expression) => {
    for (let guard = 0; guard < 300; guard += 1) {
      if (await page.evaluate(expression)) {
        return;
      }
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  // --taps sends every press as a down and an up back to back: the press that
  // falls inside one frame, which the game must still see.
  const press = async (code, holdMs = flag('taps') ? 0 : 60) => {
    await page.keyDown(code);
    if (holdMs > 0) {
      await wait(holdMs);
    }
    await page.keyUp(code);
  };
  // By the words on the button, whatever case the lobby is lettered in this week.
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };

  await deploy(page, url.href, { press, click, until, wait, paused: stepped, ...deployOptions(args) });
  note(`renderer ${(await page.evaluate(`${GAME}.config.renderType`)) === 1 ? 'canvas' : 'webgl'}, test mode ${testMode}, stepped ${stepped}`);
  await wait(600);
  if (option('shot')) {
    await page.screenshot(option('shot').replace(/\.png$/, '-world.png'));
  }
  const cpuAtDeploy = browser.cpuSeconds?.() ?? 0;
  const raidStarted = Date.now();

  // `plan.loot` is where this raid's loot actually lies. A map's authored
  // position is only a fallback - `generateLoot` re-seats every piece every
  // raid - so the run plan is the only thing that can send a driver to a piece
  // of loot, which is why nothing here could check one until now.
  const plan = await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); const p = w.runSession.plan;
    return { seed: p.seed, map: w.currentMap.id, start: w.currentTile, contract: p.contract?.name ?? null, markers: (p.contract?.markers ?? []).map((m) => m.position),
      exits: p.extractionPoints.filter((e) => e.mapId === w.currentMap.id).map((e) => ({ label: e.label, position: e.position, opens: e.requirement?.poiId ?? null, open: (e.requirement?.kind ?? (e.unlockAtMs === 0 ? 'always' : 'elapsed')) === 'always' })),
      loot: (p.loot[w.currentMap.id] ?? []).map((l) => ({ id: l.id, itemId: l.itemId, quantity: l.quantity, position: l.position })),
      secrets: p.secrets ?? [], conditions: p.conditions ?? null, shimmer: p.shimmer ?? null, omen: p.omen ?? null }; })()`);
  note(`seed ${plan.seed}, ${plan.map} from ${plan.start.x},${plan.start.y}, contract ${plan.contract}, stops ${JSON.stringify(plan.markers)}`);
  // The vale's secrets this raid opened, and what it deployed under (`world/secrets.ts`).
  note(`conditions ${JSON.stringify(plan.conditions)}; secrets open ${JSON.stringify(plan.secrets)}`);
  // This raid's patch of shimmering grass (`world/shimmer.ts`), if it has one.
  note(`shimmer ${JSON.stringify(plan.shimmer)}`);
  // This raid's omen (`world/omens.ts`), if it has one: which bird, and when it crosses.
  note(`omen ${JSON.stringify(plan.omen)}`);

  // --avoid-watch plays the player the map is drawn for: one who reads the shaded
  // ground in front of a trainer and does not walk into it. Without it the driver
  // takes the shortest way, and on a map whose fast road is priced with a fight
  // nobody can run from, the shortest way is into that fight every time - which
  // measures the driver, not the map.
  const WATCHED = flag('avoid-watch')
    ? `(() => { const w = ${GAME}.scene.getScene('world'); const out = new Set();
        const step = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
        for (const t of w.trainerEncounters ?? []) { if (t.mapId !== w.currentMap.id || !t.sightRange || w.defeatedTrainerIds.has(t.trainer.id)) continue;
          const [dx, dy] = step[t.facing]; let x = t.position.x, y = t.position.y;
          for (let i = 0; i < t.sightRange; i += 1) { x += dx; y += dy; if (w.collisionData[y]?.[x] !== false) break; out.add(y * w.collisionData[0].length + x); } }
        return out; })()`
    : 'new Set()';
  // --dry keeps the driver's boots dry: no step into tall grass, whatever the
  // shorter way is, which is the walk THE LAPRAS DOLL waits for
  // (`world/secrets.ts`). A place only the grass reaches is then unreachable,
  // and said so.
  const SHUNNED = flag('dry')
    ? `(() => { const w = ${GAME}.scene.getScene('world'); const out = ${WATCHED}; const grass = w.currentMap.tallGrass; const W = w.collisionData[0].length;
        for (let y = 0; y < grass.length; y += 1) { const row = grass[y]; if (!row) continue; for (let x = 0; x < row.length; x += 1) { if (row[x] === true) out.add(y * W + x); } }
        return out; })()`
    : WATCHED;

  /** How far from the player, in steps, a route asks the whole of `isBlocked` rather than the ground and the barred exits. */
  const NEAR_EXACT = 24;
  /** The next key towards `goal` over the live collision, or a reason to stop. */
  const nextKey = (goal) => page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world');
    const c = w.collisionData, H = c.length, W = c[0].length, s = w.currentTile, id = (x, y) => y * W + x;
    const watched = ${SHUNNED};
    // The route is worked out again every step, so only what is near has to be
    // exact: \`isBlocked\` asks every figure, trainer and hunter on the map for
    // each tile, which across the vale held the page for a minute a step and
    // made a walk east take hours. Further off, the ground and the barred
    // exits, which never walk, are enough.
    const blocked = (x, y) => Math.abs(x - s.x) + Math.abs(y - s.y) <= ${NEAR_EXACT}
      ? w.isBlocked({ x, y })
      : c[y][x] || w.barredExitAt({ x, y }) !== undefined;
    if (s.x === ${goal.x} && s.y === ${goal.y}) return { arrived: true };
    // A doorway between a map's places - a cave mouth, the stair up to THE
    // HIGH MOOR - is a step from its tile that comes out somewhere else
    // (\`GridBounds.links\`, keyed tile * 4 + the way pressed, up down left
    // right). Walked as a plain grid, everything past one was "cannot be
    // walked to from here", which the board's jobs are not (the later-missions
    // hunt, 7 Dec 2026: a case at 158,46, 315 steps through a doorway).
    const links = w.currentMap.links;
    const prev = new Map([[id(s.x, s.y), null]]); const queue = [[s.x, s.y]];
    for (let head = 0; head < queue.length; head += 1) { const [x, y] = queue[head]; if (x === ${goal.x} && y === ${goal.y}) break;
      for (const [dx, dy, k, d] of [[0,-1,'ArrowUp',0],[0,1,'ArrowDown',1],[-1,0,'ArrowLeft',2],[1,0,'ArrowRight',3]]) { const through = links?.get(id(x, y) * 4 + d);
        const nx = through === undefined ? x + dx : through % W, ny = through === undefined ? y + dy : Math.floor(through / W);
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(id(nx, ny)) || watched.has(id(nx, ny)) || blocked(nx, ny)) continue;
        prev.set(id(nx, ny), [x, y, k]); queue.push([nx, ny]); } }
    let cur = [${goal.x}, ${goal.y}], key = null; if (!prev.has(id(cur[0], cur[1]))) return { unreachable: true };
    for (;;) { const p = prev.get(id(cur[0], cur[1])); if (!p) break; key = p[2]; cur = [p[0], p[1]]; } return { key }; })()`);

  let steps = 0;
  let dialogShots = 0;
  let walkingMs = 0;
  let ended = false;

  /** Whatever is in the way of walking: dialogue, a prompt, a battle, the result. */
  const seenCommands = new Set();
  /** Which way the cursor is walking the battle menu: right, down, left, up, turned each time it comes back to a command already seen. */
  let menuHeading = 0;
  let lastSaid = '';
  // --shot-battles (with --shot) photographs every fight at its first two
  // command menus - the field as the fight opened, and again a turn in - which
  // is the only way a fight's weather, plates and send-outs are seen.
  let battlesShot = 0;
  let menusThisBattle = 0;
  let lastMenuSaid = null;
  let dryMoveSteps = 0;
  const clearInterruptions = async () => {
    for (let guard = 0; guard < 600; guard += 1) {
      const s = await state();
      if (s.active.includes('extraction')) {
        ended = true;
        return;
      }
      if (!s.battle && menusThisBattle > 0) {
        menusThisBattle = 0;
        lastMenuSaid = null;
      }
      if (s.battle && flag('shot-battles') && option('shot') && s.battle.mode === 'main' && menusThisBattle < 2 && s.battle.said !== lastMenuSaid) {
        if (menusThisBattle === 0) battlesShot += 1;
        menusThisBattle += 1;
        lastMenuSaid = s.battle.said;
        await page.screenshot(option('shot').replace(/\.png$/, `-battle-${battlesShot}-${menusThisBattle}.png`));
      }
      if (s.battle) {
        if (flag('said') && s.battle.said && s.battle.said !== lastSaid) {
          lastSaid = s.battle.said;
          note(`battle says: ${lastSaid.replace(/\s+/g, ' ')}`);
        }
        // A level crossed mid-fight can offer a move against a full moveset,
        // and that question is a DOM overlay with no battle command behind it:
        // the driver would sit on the events mode for ever. Escape in a fight
        // is "do not learn", which is the answer a script has no business
        // giving any other way.
        if (s.overlays > 0) {
          note('move chooser: declining');
          await press('Escape');
          await wait(250);
          continue;
        }
        const selected = s.battle.commands.find((command) => command.startsWith('\u25b6')) ?? '';
        if (s.battle.mode === 'main') {
          // A level-5 starter does not win a raid by fighting everything in the
          // reeds. Leave a wild fight; a fight with no RUN on its menu is fought.
          // --fight stays in every one, which with --hp=1 is how a raid is lost.
          const wanted = !flag('fight') && s.battle.commands.some((command) => command.includes('RUN')) ? 'RUN' : 'FIGHT';
          if (!selected.includes(wanted)) {
            // Whatever shape the menu is this week: walk one way, and turn -
            // right, down, left, up - whenever that comes back round to a
            // command already seen. Turning only down went right along the top
            // row and down to its end, and never back left to a RUN in the
            // middle of the bottom row: FIGHT BALL POKéMON over ITEM RUN HEAL
            // left the cursor on HEAL for good (the phone hunt, 5 Dec 2026).
            if (seenCommands.has(selected)) menuHeading = (menuHeading + 1) % 4;
            const key = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'][menuHeading];
            seenCommands.add(selected);
            await press(key);
            await wait(100);
            continue;
          }
          seenCommands.clear();
          menuHeading = 0;
          note(`battle: ${selected.replace('\u25b6', '').trim()}`);
        }
        // A move with no PP left is drawn "--", and choosing it only says so
        // and asks again: a long fight's first move runs dry, and the driver
        // pressed it for ever. The list is a grid, so the cursor walks it -
        // right, down, left, up - until it is on a move that has some left.
        if (s.battle.mode === 'moves' && /--\s*$/.test(selected)) {
          await press(['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'][dryMoveSteps % 4]);
          dryMoveSteps += 1;
          await wait(100);
          continue;
        }
        await press('Space');
        await wait(300);
      } else if (s.world?.prompt) {
        // A ride that cannot carry the job in hand asks first, NO lit
        // (`wrongRidePrompt`). The driver left by the nearest ride before the
        // question was asked, and still does: YES, said in the log.
        const asked = await page.evaluate(`${GAME}.scene.getScene('world').trainerPrompt?.question.join(' ') ?? ''`);
        if (/can't carry|won't finish the job/.test(asked)) {
          note(`wrong ride: "${asked}" - YES`);
          await press('ArrowUp');
          await wait(100);
        } else {
          note('trainer prompt: backing away');
        }
        await press('Space');
        await wait(200);
      } else if (s.world?.dialog) {
        await press('Space');
        await wait(200);
      } else if (s.world?.pendingBattle) {
        await wait(150);
      } else if (s.world && !s.world.target) {
        return;
      } else {
        await wait(100);
      }
    }
    throw new Error(`interruption never cleared: ${JSON.stringify(await state())}`);
  };

  const walkTo = async (goal, what) => {
    if (ended) {
      return;
    }
    note(`walking to ${what} at ${goal.x},${goal.y}`);
    for (let guard = 0; guard < 400 && !ended; guard += 1) {
      await clearInterruptions();
      if (ended) {
        return;
      }
      const next = await nextKey(goal);
      if (next.arrived || next.unreachable) {
        note(next.arrived ? `reached ${what}` : `${what} unreachable`);
        // The last step may have walked into a watch, and the fight it starts
        // can open a gate: leave with the world settled, not mid-approach.
        await clearInterruptions();
        return;
      }
      // One step: the key goes down, and comes up once the game has taken it.
      const before = await state();
      await page.keyDown(next.key);
      for (let poll = 0; poll < 100; poll += 1) {
        await wait(stepped ? 100 : 15);
        const now = await state();
        if (!now.world || now.world.target || now.world.dialog || now.world.tile.x !== before.world.tile.x || now.world.tile.y !== before.world.tile.y) {
          break;
        }
      }
      await page.keyUp(next.key);
      let dialogShot = false;
      for (let poll = 0; poll < 100; poll += 1) {
        const now = await state();
        if (now.world?.dialog && !dialogShot && option('shot') && flag('shot-dialogs')) {
          dialogShot = true;
          dialogShots += 1;
          // A line types itself out, so the picture waits for the whole of it:
          // a fixed pause photographed "West road log" of "West road logged.".
          for (let typing = 0; typing < 200 && !(await page.evaluate(`${GAME}.scene.getScene('world').dialogBox.isCurrentMessageComplete`)); typing += 1) {
            await wait(stepped ? 100 : 30);
          }
          await page.screenshot(option('shot').replace(/\.png$/, `-dialog-${dialogShots}.png`));
        }
        if (!now.world || !now.world.target) {
          if (now.world && !now.world.dialog && before.world.elapsedMs !== null) {
            steps += 1;
            walkingMs += now.world.elapsedMs - before.world.elapsedMs;
          }
          break;
        }
        await wait(stepped ? 100 : 15);
      }
    }
  };

  // --read=itemId reads a disc to the first party Pokemon FireRed lets read it,
  // through the raid's own bag - which is the only place a machine is ever
  // used (`items/teaching.ts`, `BagScene.readMachine`). It is how the key to a
  // field-move door is put in a Pokemon's head in a driver run, and it is the
  // only thing that checks the disc end to end: the loadout packs it, the bag
  // spends it, and an HM comes out of the raid still in the pack.
  const readDisc = async (itemId) => {
    note(`reading ${itemId} in the bag`);
    // The raid opens on its briefing, and B under a dialogue box opens nothing.
    for (let line = 0; line < 12 && (await state()).world?.dialog; line += 1) {
      await press('Space');
      await wait(300);
    }
    await press('KeyB');
    await until(`document.querySelectorAll('.menu-overlay').length > 0`, 'the bag');
    await wait(200);
    // The row, then who reads it. Every pocket is on screen at once, so there
    // is no tab to find first: the row is a button a player clicks, found by
    // what it says, and pressing it is what asks who it is for.
    await until(
      `(() => { const r = [...document.querySelectorAll('[data-item]')].find((r) => r.innerText.toLowerCase().includes(${JSON.stringify(itemId.slice(0, 4))})); if (!r) return false; r.click(); return true; })()`,
      `a bag row for ${itemId}`,
    );
    await wait(150);
    // The first card the teaching screen lets be chosen: canon decides who may
    // read a disc, and the driver is not allowed to argue with it. Choosing a
    // card only marks it; the bar's TEACH is the press that reads the disc
    // (`ui/teachScreen.ts`).
    await until(
      `(() => { const card = document.querySelector('[data-pupil]:not([aria-disabled])'); if (!card) return false; card.click(); return true; })()`,
      `somebody who can read ${itemId}`,
    );
    // TEACH answers nothing within RELEASE_ARMING_MS (500ms) of the card being
    // chosen: that is the second half of a double-tap (`BagScene.askedAt`).
    await wait(600);
    await until(
      `(() => { const b = document.querySelector('[data-teach]:not([aria-disabled])'); if (!b) return false; b.click(); return true; })()`,
      'the TEACH button',
    );
    await wait(250);
    // A full moveset is a question, not a refusal: the disc queues the move and
    // the same chooser a level-up opens asks which of the four to give up
    // (`ui/MoveChooserOverlay.ts`). The driver gives up the first, which is the
    // only answer a script has any business giving - marked, then confirmed.
    if (await page.evaluate(`Boolean(document.querySelector('[data-forget]'))`)) {
      note(`move chooser: forgetting ${await page.evaluate(`document.querySelector('[data-forget]')?.innerText.split('\\n')[0] ?? ''`)}`);
      // The chooser ignores everything for `MOVE_CHOOSER_ARMING_MS` of *wall*
      // time, because it opens on the key that finished the last line and a
      // release would forget a move nobody chose. A stepped driver moves game
      // time and not wall time, so this waits on the clock the guard uses.
      for (let guard = 0; guard < 20; guard += 1) {
        await sleep(120);
        await page.evaluate(`document.querySelector('[data-forget-confirm]') ? document.querySelector('[data-forget-confirm]').click() : document.querySelector('[data-forget]')?.click()`);
        if (!(await page.evaluate(`Boolean(document.querySelector('[data-forget]'))`))) break;
      }
    }
    note(`bag says: ${await page.evaluate(`document.querySelector('.px-status-line')?.innerText ?? '(nothing)'`)}`);
    // Its own back button rather than the key that opened it: the chooser is an
    // overlay of its own on top of the bag, and the topmost overlay is the one
    // a key reaches (`ui/overlayKeyboard.ts`).
    await until(`(() => { const b = document.querySelector('[data-close]'); if (!b) return false; b.click(); return true; })()`, 'the bag to close');
    await until(`document.querySelectorAll('.menu-overlay').length === 0`, 'the world back');
    await wait(200);
    note(`party moves: ${await page.evaluate(`JSON.stringify(${GAME}.scene.getScene('world').party.pokemon.map((p) => p.moves.map((m) => m.base.name)))`)}`);
  };
  for (const itemId of (option('read') ?? '').split(',').filter(Boolean)) {
    await readDisc(itemId);
  }

  // --arrange lays the pack out by hand in the middle of the raid, with the
  // mouse, and reports what the save was left holding
  // when the raid ended. It is the only thing that plays the whole of the
  // promise a laid-out pack makes (`items/gridArrange.ts`): arranged in the
  // field, carried through every fight, and still that way next time.
  const arrangeInTheField = async () => {
    // The raid opens on its briefing, and the world reads no other key while a
    // box is up: the bag is one key away only once there is nothing to read.
    await clearInterruptions();
    note('arranging the pack');
    await press('KeyB');
    await until(`document.querySelectorAll('.menu-overlay').length > 0`, 'the bag');
    await wait(200);
    const layout = () =>
      page.evaluate(
        `[...document.querySelectorAll('[data-grid="pack"] [data-grid-piece]')].map((b) => b.dataset.gridPiece + '@' + b.style.gridColumn + '/' + b.style.gridRow).sort().join(' | ')`,
      );
    note(`pack as packed: ${await layout()}`);
    // The first piece in it, carried by a real mouse to the last free square.
    const carry = await page.evaluate(`(() => {
      const grid = document.querySelector('[data-grid="pack"]');
      const pieces = [...grid.querySelectorAll('[data-grid-piece]')].map((b) => b.getBoundingClientRect());
      const middle = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
      const free = [...grid.querySelectorAll('.px-grid-cells > i')].map((cell) => middle(cell.getBoundingClientRect())).filter((c) => !pieces.some((r) => c.x > r.left && c.x < r.right && c.y > r.top && c.y < r.bottom));
      return pieces.length && free.length ? { from: middle(pieces[0]), to: free.pop() } : null;
    })()`);
    if (!carry) {
      note('nothing in the pack to arrange');
      await press('KeyB');
      return;
    }
    const mouse = (type, at) => page.send('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'mouse' });
    await mouse('mousePressed', carry.from);
    await wait(80);
    await mouse('mouseMoved', { x: carry.from.x + 12, y: carry.from.y + 12 });
    await wait(80);
    await mouse('mouseMoved', carry.to);
    await wait(120);
    await mouse('mouseReleased', carry.to);
    await wait(200);
    note(`pack as arranged: ${await layout()}`);
    await press('KeyB');
    await until(`document.querySelectorAll('.menu-overlay').length === 0`, 'the world back');
    await wait(200);
    note(`the raid pack now holds ${await page.evaluate(`${GAME}.scene.getScene('world').bag.arrangement.items.length`)} seats`);
  };
  if (flag('arrange') && !ended) {
    await arrangeInTheField();
  }

  // --open=LABEL works a field-move door: the other way a gate opens, and the
  // only one that happens on a keypress in the middle of a raid rather than in
  // the hand-off out of a won fight. The driver walks to a tile beside it,
  // turns into it - movement turns in place against a blocked tile, which is
  // what makes a door faceable at all - and presses the interact key.
  const opening = option('open')?.toLowerCase().replace(/[-_]/g, ' ');
  if (opening && !ended) {
    const door = await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world');
      const g = w.currentMap.gates.find((g) => (g.fieldMove || g.night) && g.label.toLowerCase().includes(${JSON.stringify(opening)})); if (!g) return null;
      const beside = g.tiles.flatMap((t) => [[0,1,'ArrowUp'],[0,-1,'ArrowDown'],[1,0,'ArrowLeft'],[-1,0,'ArrowRight']]
        .map(([dx, dy, key]) => ({ x: t.x + dx, y: t.y + dy, key }))).filter((t) => !w.isBlocked(t));
      return { id: g.id, label: g.label, move: g.fieldMove ?? 'night', beside, shut: w.isBlocked(g.tiles[0]) }; })()`);
    if (!door) {
      throw new Error(`no field-move door or night track called ${opening} on this map`);
    }
    note(`${door.label} wants ${door.move.toUpperCase()}, and is ${door.shut ? 'shut' : 'already open'}`);
    for (const side of door.beside) {
      if ((await nextKey(side)).unreachable) {
        continue;
      }
      await walkTo(side, `the tile beside ${door.label}`);
      await press(side.key);
      await wait(200);
      // Turned into the door and not yet pressed: the caption says what it
      // wants, which is the whole of the instruction a player gets.
      if (option('shot')) {
        await page.screenshot(option('shot').replace(/\.png$/, `-${door.move}-shut.png`));
      }
      await press('Space');
      await wait(300);
      // Whatever the door said - the refusal is two lines and the opening three.
      for (let guard = 0; guard < 12; guard += 1) {
        const line = await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); return w.dialogBox.visible ? (w.dialogBox.textObject?.text ?? '') : null; })()`);
        if (line === null) break;
        if (line) note(`${door.label}: ${line}`);
        // The last line, whole: the refusal's second, or the promise that the
        // door stays open. Overwritten each time round, so what lands is the end.
        if (option('shot') && line) {
          await page.screenshot(option('shot').replace(/\.png$/, `-${door.move}-said.png`));
        }
        await press('Space');
        await wait(250);
      }
      break;
    }
    await clearInterruptions();
    const state = await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world');
      const g = w.currentMap.gates.find((g) => g.id === ${JSON.stringify(door.id)});
      return { shut: w.isBlocked(g.tiles[0]), saved: JSON.parse(localStorage.getItem('escape-from-pallet-town.save.v1'))?.raidProgress.openedGates ?? [] }; })()`);
    note(`${door.label} is now ${state.shut ? 'STILL SHUT' : 'OPEN'}; the save has ${JSON.stringify(state.saved)}`);
    if (option('shot')) {
      await page.screenshot(option('shot').replace(/\.png$/, `-${door.move}-open.png`));
    }
  }

  // --steps=a,b,.. plays a route through places walking cannot see, in order:
  // `walk:x:y` (the grid's own tiles), `into:x:y:Dir` (goes through the
  // doorway whose landing is that tile and stays on the far side),
  // `challenge:x:y:Dir` (walks to that tile, speaks to the trainer standing
  // the way Dir points and takes the challenge - the prompt opens on BACK
  // AWAY, so the cursor is moved to the fight first: how a keeper with no
  // watch is fought, Greystone Vale's Boatswain Cragg among them),
  // `read:x:y:Dir` (walks to that tile, faces Dir and presses the interact
  // key: a sign, a clue, a person; `read:x:y:Dir:N` reads on to its Nth line), `tide:S` (stands still until the raid's
  // tide reads S seconds, as a boat reads it), `clock:S` (until S seconds have
  // gone by on the raid's own clock, as a secret reads it), `glint:name` (until a
  // standing Pokemon about to be met shiny has its stars out, and a picture
  // of that frame), `still:S` (until
  // the player has stood S seconds with no step and no turn), `push:area:x:y:Dir` (walks behind the Strength boulder on that tile of an
  // area and pushes it once - `WorldScene.tryPushBoulder`, a floor switch
  // under it thrown by the game), `grab:itemId` (every piece of it this raid
  // laid), `shimmer` and `shimmer:in` (beside this raid's shimmering grass, and
  // into it; `shimmer:shiny` forces its shiny roll first, for a picture), `omen`
  // (stands until this raid's omen is half way across the screen), `radio` (the
  // O key: Oak's wireless, every key on it read out) and `shot:name`
  // (a picture, with --shot). It is how the Lost Garden is
  // walked: in behind the falls, the Falls Cave's boulders onto their switches,
  // out under the garden's cliff, the Miracle Seed, and the Gardener's Gate.
  const keyFor = (dir) => `Arrow${dir[0].toUpperCase()}${dir.slice(1)}`;
  const readsAt = new Map();
  const behindOf = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [1, 0], ArrowRight: [-1, 0] };
  for (const step of (option('steps') ?? '').split(',').filter(Boolean)) {
    if (ended) break;
    const [kind, ...parts] = step.split(':');
    if (kind === 'walk') {
      await walkTo({ x: Number(parts[0]), y: Number(parts[1]) }, `${parts[0]},${parts[1]}`);
    } else if (kind === 'into') {
      await walkTo({ x: Number(parts[0]), y: Number(parts[1]) }, `the doorway at ${parts[0]},${parts[1]}`);
      await press(keyFor(parts[2]));
      await wait(1200);
      await clearInterruptions();
      note(`through ${parts[0]},${parts[1]}: now in ${await page.evaluate(`${GAME}.scene.getScene('world').currentArea()?.name ?? 'outdoors'`)} at ${JSON.stringify(await page.evaluate(`${GAME}.scene.getScene('world').currentTile`))}`);
    } else if (kind === 'challenge') {
      await walkTo({ x: Number(parts[0]), y: Number(parts[1]) }, `the tile in front of the trainer at ${parts[0]},${parts[1]}`);
      await press(keyFor(parts[2]));
      await wait(200);
      await press('Space');
      await wait(400);
      await press('ArrowUp');
      await wait(200);
      await press('Space');
      await wait(400);
      await clearInterruptions();
      note(`challenged from ${parts[0]},${parts[1]}: trainers beaten ${JSON.stringify(await page.evaluate(`[...${GAME}.scene.getScene('world').defeatedTrainerIds]`))}`);
    } else if (kind === 'push') {
      const [area, x, y, dir] = parts;
      const key = keyFor(dir);
      // `outdoors` is the map's own ground, which no area id names.
      const origin = area === 'outdoors'
        ? { x: 0, y: 0 }
        : await page.evaluate(`${GAME}.scene.getScene('world').currentMap.areas.find((a) => a.id === ${JSON.stringify(area)}).rect`);
      const at = { x: origin.x + Number(x), y: origin.y + Number(y) };
      const [bx, by] = behindOf[key];
      await walkTo({ x: at.x + bx, y: at.y + by }, `behind the boulder at ${x},${y} of ${area}`);
      const moved = () => page.evaluate(`JSON.stringify(${GAME}.scene.getScene('world').runSession.bouldersMoved ?? {})`);
      const before = await moved();
      // One push: the key held just long enough for the game to take it, and
      // let go before it walks into the tile the boulder left.
      await page.keyDown(key);
      for (let poll = 0; poll < 40 && (await moved()) === before; poll += 1) await wait(stepped ? 100 : 15);
      await page.keyUp(key);
      await wait(400);
      await clearInterruptions();
      const thrown = await page.evaluate(`${GAME}.scene.getScene('world').runSession.switchesThrown ?? []`);
      note(`pushed the boulder at ${x},${y} ${dir}: ${(await moved()) === before ? 'IT DID NOT MOVE' : 'moved'}; switches thrown ${thrown.length}`);
    } else if (kind === 'grab') {
      for (const piece of plan.loot.filter((l) => l.itemId === parts[0])) {
        await walkTo(piece.position, `${piece.quantity}x ${piece.itemId}`);
      }
      note(`pack holds ${parts[0]}: ${await page.evaluate(`${GAME}.scene.getScene('world').bag.count(${JSON.stringify(parts[0])})`)}`);
    } else if (kind === 'read') {
      // `read:x:y:Dir`: walks to that tile, faces Dir and presses the interact
      // key - a sign, a clue, a person - and, with --shot, photographs the
      // first line (`read-x-y.png`) before the box is cleared.
      await walkTo({ x: Number(parts[0]), y: Number(parts[1]) }, `${parts[0]},${parts[1]}`);
      await press(keyFor(parts[2]));
      await wait(200);
      await press('Space');
      await wait(1500);
      // The line typed out to its end before it is photographed: on a loaded
      // machine a second and a half is half a sentence.
      for (let guard = 0; guard < 40 && !(await page.evaluate(`Boolean(${GAME}.scene.getScene('world')?.dialogBox?.isCurrentMessageComplete)`).catch(() => true)); guard += 1) {
        await wait(250);
      }
      // `read:x:y:Dir:N` reads on to the Nth line before the picture: a notice's
      // first line is its name, and what it says is under it.
      for (let line = 1; line < Number(parts[3] ?? 1); line += 1) {
        await press('Space');
        await wait(600);
        for (let guard = 0; guard < 40 && !(await page.evaluate(`Boolean(${GAME}.scene.getScene('world')?.dialogBox?.isCurrentMessageComplete)`).catch(() => true)); guard += 1) {
          await wait(250);
        }
      }
      // A tile read twice - a clue before its hour and after - keeps both pictures.
      const reads = (readsAt.get(`${parts[0]},${parts[1]}`) ?? 0) + 1;
      readsAt.set(`${parts[0]},${parts[1]}`, reads);
      if (option('shot')) await page.screenshot(option('shot').replace(/\.png$/, `-read-${parts[0]}-${parts[1]}${reads > 1 ? `-${reads}` : ''}.png`));
      note(`read at ${parts[0]},${parts[1]}: ${JSON.stringify(await page.evaluate(`${GAME}.scene.getScene('world').dialogBox?.textObject?.text ?? null`).catch(() => null))}`);
      await clearInterruptions();
    } else if (kind === 'tide' || kind === 'clock') {
      // `tide:S` stands still until the raid's tide reads S seconds
      // (`WorldScene.tideMs`: the elapsed clock plus the Pokemon Center's
      // shortfall), which is what a boat and a timed exit are read against;
      // `clock:S` until S seconds have gone by on the raid's own clock, which
      // is what a secret's stretch of the clock is read against - THE DROWNED
      // BELL rings only from a minute in until two. With no heal owed the two
      // are the same.
      const ms = Number(parts[0]) * 1000;
      const read = kind === 'tide'
        ? `${GAME}.scene.getScene('world').tideMs()`
        : `${GAME}.scene.getScene('world').runSession.manager.snapshot().elapsedMs`;
      while ((await page.evaluate(read)) < ms) {
        await wait(stepped ? 250 : 500);
        await clearInterruptions();
      }
      note(`${kind} at ${Math.round((await page.evaluate(read)) / 1000)}s`);
    } else if (kind === 'shimmer') {
      // `shimmer` walks to open ground beside this raid's patch of shimmering
      // grass (`world/shimmer.ts`), which is where it is photographed from;
      // `shimmer:in` steps into it, which is its Pokemon at once - run from
      // unless --fight, as every wild one is.
      if (!plan.shimmer) throw new Error('this raid has no shimmering grass');
      const { x, y } = plan.shimmer.position;
      if (parts[0] === 'in' || parts[0] === 'shiny') {
        // `shimmer:shiny` answers the one-in-fifty roll yes before stepping in,
        // for a picture of what a player sees one raid in fifty; nothing else
        // about the raid is touched, and the driver says it did it.
        if (parts[0] === 'shiny') {
          await page.evaluate(`${GAME}.scene.getScene('world').runSession.shinyRng = { next: () => 0 }`);
          note('shimmer: the shiny roll was forced by the driver');
        }
        await walkTo({ x, y }, `the shimmering grass at ${x},${y}`);
        note(`shimmer met: ${await page.evaluate(`${GAME}.scene.getScene('world')?.runSession?.shimmerMet === true || ${GAME}.scene.getScene('battle')?.runSession?.shimmerMet === true`)}`);
      } else {
        const beside = await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); return [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([dx, dy]) => ({ x: ${x} + dx, y: ${y} + dy })).find((tile) => !w.isBlocked(tile)) ?? null; })()`);
        if (!beside) throw new Error('nowhere to stand beside the shimmering grass');
        await walkTo(beside, `beside the shimmering grass at ${x},${y}`);
      }
    } else if (kind === 'omen') {
      // `omen` stands still until this raid's omen (`world/omens.ts`) is half
      // way across the screen, which is when it is photographed (`shot:name`
      // next). A raid with none says so and goes on.
      if (!plan.omen) {
        note('omen: this raid has none');
      } else {
        const elapsed = `${GAME}.scene.getScene('world').runSession.manager.snapshot().elapsedMs`;
        while ((await page.evaluate(elapsed)) < plan.omen.atMs + 1400) {
          await wait(100);
          await clearInterruptions();
        }
        note(`omen: ${plan.omen.speciesId} crossing at ${Math.round((await page.evaluate(elapsed)) / 1000)}s, seen ${await page.evaluate(`${GAME}.scene.getScene('world').runSession.omenSeen === true`)}`);
      }
    } else if (kind === 'glint') {
      // `glint:name` stands until a standing Pokemon about to be met shiny has
      // all its stars out (`WorldScene.figureGlints`, `base/shinyGlint.ts`)
      // and photographs that frame itself, with --shot (`-name.png`): all three
      // are out together for a tenth of a second, and a `shot` step after it
      // was a third of a second late. A raid with none, or a build from before
      // the stars, says so and is photographed as it stands.
      const out = `(() => { const g = ${GAME}.scene.getScene('world').figureGlints; return g === undefined ? -1 : g.length === 0 ? 0 : Math.max(...g.map((each) => each.glints.lit.length)); })()`;
      const first = await page.evaluate(out);
      if (first < 0) {
        note('glint: this build has no stars to wait for');
        await wait(1500);
      } else if (first === 0 && (await page.evaluate(`${GAME}.scene.getScene('world').figureGlints.length`)) === 0) {
        note('glint: nothing on this raid stands shiny');
      } else {
        for (let guard = 0; guard < 600 && (await page.evaluate(out)) < 3; guard += 1) {
          await wait(stepped ? 50 : 30);
        }
        note(`glint: ${await page.evaluate(out)} stars out`);
      }
      if (option('shot') && parts[0]) {
        await page.screenshot(option('shot').replace(/\.png$/, `-${parts[0]}.png`));
      }
    } else if (kind === 'still') {
      // `still:S` stands, with no step and no turn and nothing pressed, until
      // the game has counted S seconds of it (`WorldScene.stoodStillMs`): what
      // THE HERON THAT IS NOT waits for at the end of its boards.
      const ms = Number(parts[0]) * 1000;
      const stood = `${GAME}.scene.getScene('world').stoodStillMs`;
      while ((await page.evaluate(stood)) < ms) {
        await wait(stepped ? 250 : 500);
      }
      note(`stood still ${Math.round((await page.evaluate(stood)) / 1000)}s`);
    } else if (kind === 'shot') {
      if (option('shot')) {
        await wait(300);
        await page.screenshot(option('shot').replace(/\.png$/, `-${parts[0]}.png`));
      }
    } else if (kind === 'radio') {
      // `radio`: the O key, which brings Oak's wireless up: every key on it
      // is tuned to in turn and what he says of each noted, the first
      // photographed with --shot (`-radio.png`), then O again and back to the
      // raid. Nothing else being read, or the key does nothing.
      for (let line = 0; line < 12 && (await state()).world?.dialog; line += 1) {
        await press('Space');
        await wait(300);
      }
      await press('KeyO');
      await wait(2200);
      const tuned = () => page.evaluate(`${GAME}.scene.getScene('world').describeForTest().wireless`);
      const set = await tuned();
      if (option('shot')) await page.screenshot(option('shot').replace(/\.png$/, '-radio.png'));
      for (let key = 0; key < (set?.things.length ?? 0); key += 1) {
        const now = await tuned();
        note(`radio: ${now.name}: ${now.says}`);
        await press('ArrowRight');
        await wait(300);
      }
      if (!set) note('radio: nothing came up');
      await press('KeyO');
      await wait(600);
    } else {
      throw new Error(`no such step as ${kind}`);
    }
  }

  // --via=x:y,x:y walks through those tiles first, in order. It is how a walk
  // that is not to anything is checked - the way along a reveal, which the
  // Signal Fire once stood in, so the raid ended halfway across.
  for (const tile of (option('via') ?? '').split(',').filter(Boolean)) {
    const [x, y] = tile.split(':').map(Number);
    await walkTo({ x, y }, `waypoint ${x},${y}`);
    // With --shot, each waypoint is photographed as it is reached.
    if (option('shot')) {
      await wait(300);
      await page.screenshot(option('shot').replace(/\.png$/, `-via-${x}-${y}.png`));
    }
  }
  // --through=x:y:Dir,.. goes through the doorway whose landing is that tile -
  // a cave mouth, a building's door - by pressing Dir into it, notes the place
  // it came out in, and comes back out the way it went in (the far landing is
  // left by pressing back into its own doorway). Walking cannot do it: a link
  // is a press into a door, not a step onto a tile. A landing in an inside is
  // written `area@x:y:Dir`, the area's id and its own tiles. With --deep the
  // doors are a chain - each gone through from the place the last came out in,
  // the stairs down from a chapel's nave, say - and the way back is the chain
  // in reverse.
  const opposite = { ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp', ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' };
  const place = `(() => { const w = ${GAME}.scene.getScene('world'); const a = w.currentArea(); return { area: a?.name ?? 'outdoors', tile: w.currentTile }; })()`;
  const landing = async (spec) => {
    const [where, rest] = spec.includes('@') ? spec.split('@') : [undefined, spec];
    const [x, y, dir] = rest.split(':');
    const key = `Arrow${dir[0].toUpperCase()}${dir.slice(1)}`;
    if (where === undefined) return { x: Number(x), y: Number(y), key };
    const origin = await page.evaluate(`(() => { const a = ${GAME}.scene.getScene('world').currentMap.areas?.find((p) => p.id === ${JSON.stringify(where)}); return a ? { x: a.rect.x, y: a.rect.y } : null; })()`);
    if (!origin) throw new Error(`no area ${where} on this map`);
    return { x: origin.x + Number(x), y: origin.y + Number(y), key };
  };
  const goThrough = async (door) => {
    await walkTo({ x: door.x, y: door.y }, `the doorway at ${door.x},${door.y}`);
    await press(door.key);
    await wait(1200);
    await clearInterruptions();
    const inside = await page.evaluate(place);
    note(`through ${door.x},${door.y}: now in ${inside.area} at ${inside.tile.x},${inside.tile.y}`);
    if (option('shot')) {
      await page.screenshot(option('shot').replace(/\.png$/, `-through-${door.x}-${door.y}.png`));
    }
    return inside;
  };
  const comeBack = async (door) => {
    await press(opposite[door.key]);
    await wait(1200);
    await clearInterruptions();
    const back = await page.evaluate(place);
    note(`back out: now in ${back.area} at ${back.tile.x},${back.tile.y}`);
  };
  const doors = (option('through') ?? '').split(',').filter(Boolean);
  if (flag('deep')) {
    const chain = [];
    for (const spec of doors) {
      const door = await landing(spec);
      const inside = await goThrough(door);
      chain.push({ door, landedAt: inside.tile });
    }
    for (const { door, landedAt } of chain.reverse()) {
      await walkTo(landedAt, 'the landing the chain came in at');
      await comeBack(door);
    }
  } else {
    for (const spec of doors) {
      const door = await landing(spec);
      await goThrough(door);
      await comeBack(door);
    }
  }
  // --grab=itemId picks up every piece of that item this raid laid, wherever it
  // laid it. Loot is re-seated every raid, so a driver cannot be pointed at it
  // with --via: only the run plan knows where it is. It is how anything that is
  // found rather than packed - a material, a bundle of Pokedollars - is ever checked
  // from the pack it has to come home in.
  const grab = (option('grab') ?? '').split(',').filter(Boolean);
  const grabbed = plan.loot.filter((l) => grab.includes(l.itemId));
  if (grab.length > 0 && grabbed.length === 0) {
    note(`this raid laid no ${grab.join(' or ')}`);
  }
  for (const piece of grabbed) {
    if (option('shot') && !ended) {
      // A step or two short of it, so the picture is the thing still on the ground.
      const beside = await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world');
        return [[0,2],[0,-2],[2,0],[-2,0],[0,1],[0,-1],[1,0],[-1,0]].map(([dx, dy]) => ({ x: ${piece.position.x} + dx, y: ${piece.position.y} + dy })).find((t) => t.y >= 0 && t.x >= 0 && t.y < w.collisionData.length && t.x < w.collisionData[0].length && !w.isBlocked(t)) ?? null; })()`);
      if (beside) {
        await walkTo(beside, `the tile beside ${piece.itemId}`);
        await wait(400);
        await page.screenshot(option('shot').replace(/\.png$/, `-${piece.itemId}-ground.png`));
      }
    }
    await walkTo(piece.position, `${piece.quantity}x ${piece.itemId}`);
  }
  // Only once something was picked up: with nothing laid the raid is still on
  // its opening briefing, and B under a dialogue box opens no bag.
  if (grabbed.length > 0 && option('shot') && !ended) {
    // The pack as the player sees it once they have picked the thing up.
    await press('KeyB');
    await until(`document.querySelectorAll('.menu-overlay').length > 0`, 'the bag');
    await wait(400);
    await page.screenshot(option('shot').replace(/\.png$/, '-bag.png'));
    await press('Escape');
    await wait(300);
    // And the map with it in hand: the compass has turned to the way out, so
    // this is the road home as the needle says it - from where it was picked
    // up, or from --carry-to=x:y, a tile walked to first, such as the fork
    // where two roads home part.
    const carryTo = (option('carry-to') ?? '').split(':').map(Number);
    if (carryTo.length === 2 && carryTo.every(Number.isFinite)) {
      await walkTo({ x: carryTo[0], y: carryTo[1] }, `${carryTo.join(',')} with it in hand`);
    }
    await wait(400);
    await page.screenshot(option('shot').replace(/\.png$/, '-carried.png'));
  }
  if (grab.length > 0) {
    note(`seats the pack is still holding: ${ended ? 'n/a' : await page.evaluate(`${GAME}.scene.getScene('world').bag.arrangement.items.length`)}`);
  note(`pack now ${JSON.stringify(await page.evaluate(`${GAME}.scene.getScene('world').bag.toJSON()`))}`);
  }
  // --rob=N beats the N nearest trainers still standing - walked up to, faced
  // and spoken to, and fought (with --fight, or a level that wins) - and
  // searches the bag each one drops where they stood (`world/trainerBags.ts`),
  // taking the lot. It is the only way a dropped bag is played end to end.
  for (let robbed = 0; robbed < Number(option('rob') ?? 0) && !ended; robbed += 1) {
    const mark = await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world');
      const c = w.collisionData, H = c.length, W = c[0].length, s = w.currentTile, id = (x, y) => y * W + x;
      const steps = new Map([[id(s.x, s.y), 0]]); const queue = [[s.x, s.y]];
      for (let head = 0; head < queue.length; head += 1) { const [x, y] = queue[head];
        for (const [dx, dy] of [[0,-1],[0,1],[-1,0],[1,0]]) { const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || steps.has(id(nx, ny)) || w.isBlocked({ x: nx, y: ny })) continue;
          steps.set(id(nx, ny), steps.get(id(x, y)) + 1); queue.push([nx, ny]); } }
      const sides = [[0,1,'ArrowUp'],[0,-1,'ArrowDown'],[1,0,'ArrowLeft'],[-1,0,'ArrowRight']];
      const options = w.trainersForCurrentMap().filter((t) => t.bossId === undefined).flatMap((t) => sides
        .map(([dx, dy, key]) => ({ id: t.trainer.id, name: t.trainer.name, at: t.position, x: t.position.x + dx, y: t.position.y + dy, key, d: steps.get(id(t.position.x + dx, t.position.y + dy)) }))
        .filter((o) => o.d !== undefined));
      return options.sort((a, b) => a.d - b.d)[0] ?? null; })()`);
    if (!mark) {
      note('no trainer left to rob');
      break;
    }
    // Whether the trainer wears the mark of a bag worth the fight, and what it
    // looks like from a few steps off - the mark hides once you are beside them.
    note(`${mark.name} ${(await page.evaluate(`${GAME}.scene.getScene('world').trainerGlints.has(${JSON.stringify(mark.id)})`)) ? 'carries a bag worth the fight' : 'shows no mark'}`);
    if (option('shot')) {
      // Reachable from where the player is, three steps from the trainer as the crow walks.
      const offing = await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world');
        const c = w.collisionData, H = c.length, W = c[0].length, id = (x, y) => y * W + x, t = ${JSON.stringify(mark.at)}, s = w.currentTile;
        const steps = new Map([[id(s.x, s.y), 0]]); const queue = [[s.x, s.y]]; let best = null;
        for (let head = 0; head < queue.length; head += 1) { const [x, y] = queue[head]; const d = steps.get(id(x, y));
          if (Math.abs(x - t.x) + Math.abs(y - t.y) === 3 && (best === null || d < best.d)) best = { x, y, d };
          for (const [dx, dy] of [[0,-1],[0,1],[-1,0],[1,0]]) { const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H || steps.has(id(nx, ny)) || w.isBlocked({ x: nx, y: ny })) continue;
            steps.set(id(nx, ny), d + 1); queue.push([nx, ny]); } }
        return best && { x: best.x, y: best.y }; })()`);
      if (offing) {
        await walkTo(offing, `a few steps off ${mark.name}`);
        const there = await page.evaluate(`(() => { const s = ${GAME}.scene.getScene('world').currentTile; return s.x === ${offing.x} && s.y === ${offing.y}; })()`);
        if (there) {
          await page.screenshot(option('shot').replace(/\.png$/, `-bag-${robbed + 1}-before.png`));
        }
      }
    }
    await walkTo({ x: mark.x, y: mark.y }, `the tile beside ${mark.name}`);
    // A watch may have caught the player on the way, and that fight is the one
    // that counts; otherwise the trainer is faced and spoken to.
    if (!(await page.evaluate(`${GAME}.scene.getScene('world').defeatedTrainerIds.has(${JSON.stringify(mark.id)})`))) {
      await press(mark.key);
      await wait(200);
      await press('Space');
      await wait(400);
      // Spoken to, a trainer asks whether to fight: the answer here is yes,
      // whatever the prompt offers first (it may lead with backing away).
      const prompt = `${GAME}.scene.getScene('world').trainerPrompt`;
      for (let guard = 0; guard < 40 && !(await page.evaluate(`Boolean(${prompt})`)); guard += 1) {
        await press('Space');
        await wait(200);
      }
      for (let guard = 0; guard < 6 && (await page.evaluate(`${prompt}?.selected ?? 0`)) !== 0; guard += 1) {
        await press('ArrowUp');
        await wait(150);
      }
      if (await page.evaluate(`Boolean(${prompt})`)) {
        await press('Space');
        await wait(400);
      }
      await clearInterruptions();
    }
    const bag = await page.evaluate(`${GAME}.scene.getScene('world').runSession.trainerBags?.[${JSON.stringify(`bag:${mark.id}`)}] ?? null`);
    if (!bag) {
      note(`${mark.name}: ${await page.evaluate(`${GAME}.scene.getScene('world').defeatedTrainerIds.has(${JSON.stringify(mark.id)})`) ? 'beaten, and had no bag on them' : 'NOT beaten'}`);
      continue;
    }
    note(`${bag.label} dropped (${bag.best}): ${bag.reward.map((r) => `${r.quantity}x ${r.itemId}`).join(', ')}`);
    // Whether it can be seen: it falls into place, and a figure left mid-fall is a bag nobody finds.
    await wait(1000);
    note(`${bag.label} figure: ${JSON.stringify(await page.evaluate(`(() => { const s = ${GAME}.scene.getScene('world').poiSprites.get(${JSON.stringify(bag.id)});
      return s ? { alpha: s.alpha, y: s.y, tileY: ${bag.position.y}, visible: s.visible } : null; })()`))}`);
    if (option('shot')) {
      await page.screenshot(option('shot').replace(/\.png$/, `-bag-${robbed + 1}-dropped.png`));
    }
    const before = clockMs;
    const searching = `${GAME}.scene.getScene('world').search`;
    if (flag('held')) {
      // --held walks onto the bag as a player does: the arrow is held down
      // the whole way and still down a moment after the step lands, rather
      // than tapped once a tile. The search panel must still be open after.
      note(`walking to ${bag.label} at ${bag.position.x},${bag.position.y}, keys held`);
      let held = null;
      for (let guard = 0; guard < 400; guard += 1) {
        const next = await nextKey(bag.position);
        if (next.arrived || next.unreachable) {
          break;
        }
        if (next.key !== held) {
          if (held) {
            await page.keyUp(held);
          }
          held = next.key;
          await page.keyDown(held);
        }
        await wait(stepped ? 100 : 15);
      }
      await wait(stepped ? 400 : 300);
      if (held) {
        await page.keyUp(held);
      }
      await wait(200);
      if (option('shot')) {
        await page.screenshot(option('shot').replace(/\.png$/, `-bag-${robbed + 1}-held.png`));
      }
      note(`${bag.label} with the arrow held: search ${(await page.evaluate(`${searching} !== null`)) ? 'OPEN' : 'CLOSED'}, panel ${(await page.evaluate(`${GAME}.scene.getScene('world').searchPanel?.occupied ? 'shown' : 'not shown'`))}`);
    } else {
      await walkTo(bag.position, bag.label);
    }
    if (await page.evaluate(`${searching} !== null`)) {
      if (option('shot')) {
        await wait(900);
        await page.screenshot(option('shot').replace(/\.png$/, `-bag-${robbed + 1}-search.png`));
      }
      note(`${bag.label} caption while searched: ${JSON.stringify(await page.evaluate(`${GAME}.scene.getScene('world').worldLabels.map((l) => l.caption).filter((c) => c.includes(${JSON.stringify(bag.label)}))`))}`);
      await press('Space');
      for (let i = 0; i < 40 && (await page.evaluate(`${searching} !== null`)); i += 1) {
        await wait(200);
      }
    }
    await state();
    // What the map says about the bag now: nothing once it is empty, else how much is still in it.
    note(`${bag.label} caption now: ${JSON.stringify(await page.evaluate(`${GAME}.scene.getScene('world').worldLabels.map((l) => l.caption).filter((c) => c.includes(${JSON.stringify(bag.label)}))`))}`);
    note(`searched ${bag.label} in ${Math.round((clockMs - before) / 100) / 10}s of clock; pack ${JSON.stringify(await page.evaluate(`${GAME}.scene.getScene('world').bag.toJSON()`))}`);
  }
  if (option('rob') && !ended) {
    // Every bag the raid has seen dropped, the hunters' among them: a hunter
    // caught up with on the way is a fight the driver did not choose.
    const bags = await page.evaluate(`Object.entries(${GAME}.scene.getScene('world').runSession.trainerBags ?? {})
      .map(([id, b]) => b ? id + ': ' + b.label + ' at ' + b.position.x + ',' + b.position.y + ' (' + b.best + ') ' + b.reward.map((r) => r.quantity + 'x ' + r.itemId).join(', ') : id + ': none on them')`);
    note(`bags this raid:\n  ${bags.join('\n  ')}`);
  }
  // --skip-contract leaves the board's stops where they are: a raid sent for
  // one thing (`--grab=sea-chest`) goes straight out with it.
  for (const [index, marker] of args.includes('--skip-contract') ? [] : plan.markers.entries()) {
    await walkTo(marker, `contract stop ${index + 1}`);
  }
  // --work=LABEL works a landmark before leaving, which is the only way an exit
  // a landmark opens is ever left by. Stood on where it is ground, as the game
  // allows; faced from beside and worked with the interact key where it is not.
  const work = option('work')?.toLowerCase().replace(/[-_]/g, ' ');
  if (work && !ended) {
    const poi = await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world');
      const p = w.currentMap.pois.find((p) => p.label.toLowerCase().includes(${JSON.stringify(work)})); if (!p) return null;
      const beside = [[0,1,'ArrowUp'],[0,-1,'ArrowDown'],[1,0,'ArrowLeft'],[-1,0,'ArrowRight']].map(([dx, dy, key]) => ({ x: p.position.x + dx, y: p.position.y + dy, key })).filter((t) => !w.isBlocked(t));
      return { id: p.id, label: p.label, position: p.position, ground: !w.isBlocked(p.position), beside }; })()`);
    if (!poi) {
      throw new Error(`no landmark called ${work} on this map`);
    }
    if (poi.ground) {
      await walkTo(poi.position, poi.label);
    } else {
      // Whichever side can be walked to: the first is not always on this bank.
      for (const side of poi.beside) {
        if (!(await nextKey(side)).unreachable) {
          await walkTo(side, `the tile beside ${poi.label}`);
          await press(side.key);
          await wait(200);
          await press('Space');
          break;
        }
      }
    }
    await wait(300);
    await clearInterruptions();
    const worked = await page.evaluate(`${GAME}.scene.getScene('world').activatedPoiIds.has(${JSON.stringify(poi.id)})`);
    note(`${poi.label} ${worked ? 'worked' : 'NOT worked'}`);
    if (option('shot')) {
      await page.screenshot(option('shot').replace(/\.png$/, '-worked.png'));
    }
    // A cache is searched, not paid out (`world/cacheSearch.ts`): its pieces
    // come to light while the clock runs, and the interact key takes the lot.
    const searching = `${GAME}.scene.getScene('world').search`;
    if (!ended && (await page.evaluate(`${searching} !== null`))) {
      const pieces = await page.evaluate(`${searching}.pieces.length`);
      const left = () => page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); const s = w.search;
        return s ? s.pieces.length - (w.runSession.cachesSearched?.[s.poi.id]?.taken.length ?? 0) : 0; })()`);
      note(`searching ${poi.label}: ${pieces} piece(s)`);
      if (option('shot')) {
        await wait(900);
        await page.screenshot(option('shot').replace(/\.png$/, '-searching.png'));
      }
      const before = clockMs;
      // Long enough for the biggest cache in the game, a fifth of a second at a time.
      for (let i = 0; i < 30 && (await page.evaluate(`${searching} !== null`)); i += 1) {
        if (i === 25 && option('shot')) {
          await page.screenshot(option('shot').replace(/\.png$/, '-searched.png'));
        }
        await wait(200);
      }
      if (await page.evaluate(`${searching} !== null`)) {
        await press('Space');
        await wait(300);
      }
      await state();
      note(`search took ${Math.round((clockMs - before) / 100) / 10}s of clock; ${await left()} piece(s) left; pack ${JSON.stringify(await page.evaluate(`${GAME}.scene.getScene('world').bag.toJSON()`))}`);
    }
    // The exit it opens is open from now on, so the nearest-open rule may take it.
    plan.exits.forEach((e) => { e.open ||= worked && e.opens === poi.id; });
  }
  if (!ended) {
    // An exit that is open from the first second: the others are a wait or a
    // detour. Nearest by the walk, not by the crow - on a map of rivers and shut
    // gates an exit can be open by its own rule, ten tiles away in a straight
    // line, and on the far side of a door nobody has opened yet.
    const walked = await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world');
      const c = w.collisionData, H = c.length, W = c[0].length, s = w.currentTile, id = (x, y) => y * W + x;
      const watched = ${WATCHED};
      const steps = new Map([[id(s.x, s.y), 0]]); const queue = [[s.x, s.y]];
      for (let head = 0; head < queue.length; head += 1) { const [x, y] = queue[head];
        for (const [dx, dy] of [[0,-1],[0,1],[-1,0],[1,0]]) { const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || steps.has(id(nx, ny)) || watched.has(id(nx, ny)) || w.isBlocked({ x: nx, y: ny })) continue;
          steps.set(id(nx, ny), steps.get(id(x, y)) + 1); queue.push([nx, ny]); } }
      return ${JSON.stringify(plan.exits.map((e) => e.position))}.map((p) => steps.get(id(p.x, p.y)) ?? null); })()`);
    const reachable = plan.exits.map((e, index) => ({ ...e, d: walked[index] })).filter((e) => e.d !== null);
    // --exit=LABEL leaves by a named exit instead, open yet or not: the driver
    // stands beside it until the game says it is open, then steps on. It is how
    // a timed exit is checked at all - the nearest-open rule never chooses one,
    // which is how the Ferry Dock stayed walled off from the front door unseen.
    // --exit=job is the one ride the raid's job can be carried home on
    // (THE CASE's bike, the cordon ledger's WEST CULVERT): left by the nearest
    // open exit, a job with one never banks, and the result says it went unpaid.
    // A job that goes home by any ride (THREE POSTS, a delivery) leaves by the
    // nearest open one, as a plain run does: thrown, it left the raid in flight,
    // and the next round's CONTINUE went back into it rather than to the hall.
    const jobRide = option('exit') === 'job'
      ? await page.evaluate(`${GAME}.scene.getScene('world').runSession.plan?.contract?.requiredExitLabel ?? null`)
      : undefined;
    if (jobRide === null) {
      note("--exit=job: this raid's job goes home by any ride, so the nearest open one");
    }
    const named = jobRide === null ? undefined : (jobRide ?? option('exit'));
    const exit = named
      ? reachable.find((e) => e.label.toLowerCase() === named.toLowerCase().replace(/[-_]/g, ' '))
      : reachable.filter((e) => e.open).sort((a, b) => a.d - b.d)[0];
    if (!exit) {
      throw new Error(named
        ? `${named} cannot be walked to from here: ${JSON.stringify(plan.exits.map((e, index) => [e.label, walked[index]]))}`
        : 'no exit that is open from the first second can be walked to from here');
    }
    if (named) {
      const beside = await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world');
        return [[0,-1],[0,1],[-1,0],[1,0]].map(([dx, dy]) => ({ x: ${exit.position.x} + dx, y: ${exit.position.y} + dy })).find((t) => t.y >= 0 && t.x >= 0 && t.y < w.collisionData.length && t.x < w.collisionData[0].length && !w.isBlocked(t)) ?? null; })()`);
      await walkTo(beside, `the tile beside ${exit.label}`);
      if (!ended) {
        note(`waiting for ${exit.label} to open`);
      }
      for (let guard = 0; guard < 4000 && !ended; guard += 1) {
        await clearInterruptions();
        const open = await page.evaluate(`${GAME}.scene.getScene('world').worldLabels.some((l) => l.caption.startsWith(${JSON.stringify(exit.label)}) && /EXTRACT OPEN$/.test(l.caption))`);
        if (open || ended) break;
        await wait(500);
      }
    }
    await walkTo(exit.position, exit.label);
  }
  for (let guard = 0; guard < 100 && !ended; guard += 1) {
    await clearInterruptions();
    await wait(200);
  }

  // A defeat holds each of its beats for a key; every ending is then one report.
  for (let guard = 0; guard < 40 && ended && !(await page.evaluate(`Boolean(document.querySelector('[data-continue]'))`)); guard += 1) {
    await press('Space');
    await wait(500);
  }
  const clock = clockMs === null ? 'unknown' : `${Math.floor(clockMs / 60000)}:${String(Math.floor(clockMs / 1000) % 60).padStart(2, '0')}`;
  const report = await page.evaluate(`(document.querySelector('[data-continue]')?.closest('.menu-overlay') ?? document.querySelector('#app'))?.innerText.replace(/\\n+/g, ' | ').slice(0, 420)`);
  note(`result after ${clock} of raid: ${ended ? report : 'raid did not end'}`);
  // The footer is the screen's last word (what the base is like, what is still owed), and past the cut above.
  if (ended) note(`result footer: ${await page.evaluate(`document.querySelector('[data-continue]')?.closest('.menu-overlay')?.querySelector('.px-help')?.innerText ?? ''`)}`);
  const cpu = (browser.cpuSeconds?.() ?? 0) - cpuAtDeploy;
  const wall = (Date.now() - raidStarted) / 1000;
  console.log(JSON.stringify({
    testMode, stepped, steps,
    clockMsPerStep: steps ? Math.round(walkingMs / steps) : null,
    raidWallSeconds: Number(wall.toFixed(1)),
    raidCpuSeconds: Number(cpu.toFixed(2)),
    cpuPerWallSecond: Number((cpu / wall).toFixed(3)),
    totalWallSeconds: Number(((Date.now() - started) / 1000).toFixed(1)),
  }));
  if (option('shot')) {
    // A raid that got out opens on a stage that plays for three seconds, on the
    // wall clock whatever the loop is doing (`ExtractionScene.hookMoment`).
    // The loop's own clock counts its money, so a stepped loop is stepped through it too.
    // Six finds take longer than that, so the stage is then waited on until its
    // chest is shut (`is-stowed`; `is-still` with reduced motion), and a second more.
    if (ended) {
      const playing = Date.now();
      await wait(3500);
      await sleep(Math.max(0, 3500 - (Date.now() - playing)));
      const played = `(() => { const stage = document.querySelector('[data-moment-stage]'); return !stage || stage.classList.contains('is-stowed') || stage.classList.contains('is-still'); })()`;
      for (let guard = 0; guard < 30 && !(await page.evaluate(played)); guard += 1) await wait(200);
      await sleep(1300);
    }
    await page.screenshot(option('shot'));
  }
  if (ended && stay) {
    stayedIn = page;
    note(`stayed in tab ${page.targetId}`);
  } else if (ended) {
    // And home, which is where a second raid starts from: a raid puts the
    // player down on the base's own quay, so `base` is the scene and Oak's Lab
    // is a walk away.
    await click('Back to the Arena');
    await until(sceneIs('base'), 'the base');
    await wait(400);
    note(`home at ${await page.evaluate(`JSON.stringify(${GAME}.scene.getScene('base').currentTile)`)}`);
    // Who walks at heel once home (`base/partner.ts`): the starter by stash id,
    // or nobody once it is lost - which every raid ending can change.
    note(`partner: ${await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); const p = b.partner; const stash = b.savedGame.stash;
      return JSON.stringify({ partnerId: stash.partnerId(), vault: stash.listPokemon().map((s) => s.id + ':' + s.pokemon.base.id + ':' + s.pokemon.level),
        follower: p && p.place.out && p.sprite.visible ? { id: stash.partner()?.id ?? null, species: p.pokemon?.base.id, tile: p.place.tile, facing: p.place.facing } : null }); })()`)}`);
    // A save with few missions home (`--missions=N`) can have Oak's Lab still
    // under the portal's cloud, where nothing walks to its door: that is the
    // save, not a fault, so it is said and the walk is skipped.
    try {
      await walkIntoBase(page, 'oaks-lab', { press, until, wait });
    } catch (error) {
      if (option('missions') === undefined || !String(error?.message).includes('nothing walks to the oaks-lab')) throw error;
      note(`Oak's Lab is under the cloud with ${option('missions')} missions home: not walked into`);
    }
    await wait(400);
    // What the raid left in the record at base: the count, and the ground it
    // walked. `--progress=path.json` writes it out, which is how a screenshot
    // of the drop-in screen is taken against a survey a raid actually made.
    // The explorer run keeps a save of its own (`PLAYTEST_SAVE_KEY`), so a
    // raid deployed with --explorer is read back from that one.
    const saveKey = deployOptions(args).explorer ? 'escape-from-pallet-town.save.playtest.v1' : 'escape-from-pallet-town.save.v1';
    const progress = await page.evaluate(`JSON.parse(localStorage.getItem('${saveKey}')).raidProgress`);
    note(`recorded: ${JSON.stringify(progress.raidRecord)}, surveyed ${Object.keys(progress.surveyed ?? {}).join(', ') || 'nothing'}`);
    // What a pack laid out by hand left behind. The raid writes it on every
    // ending, so this is the last link in "it comes back the way you left it".
    note(`pack layout kept: ${JSON.stringify(progress.packArrangement?.items ?? [])}`);
    if (option('progress')) {
      writeFileSync(option('progress'), JSON.stringify(progress));
    }
    // --save-out=path.json keeps the whole save the raid banked, which is what
    // a load is checked against (a taught move, a held item, the stash).
    if (option('save-out')) {
      writeFileSync(option('save-out'), await page.evaluate(`localStorage.getItem('${saveKey}')`));
    }
    if (option('shot')) {
      await page.screenshot(option('shot').replace(/\.png$/, '-lobby.png'));
    }
  }
} finally {
  if (stayedIn) {
    // Its connection goes and the tab stays, on the result, for the next driver.
    await stayedIn.disconnect();
  } else {
    await browser.close();
  }
}
