// Whoever is there answers, and nobody who is not (`docs/screens/somebody-answers/`):
// things a player pressed, closed or picked up, each from a save that has got that far.
//
//   node tools/playtest/somebodyAnswers.mjs <pixels test-mode build url> <out dir>
//        [--window=1280x720 | --phone=portrait|small] [--only=cloud,thanks,rod,gym,joy,job,bag] [--before]
//
// cloud   MISSION 10, and OK pressed at the DAY-CARE MAN through the cloud from both sides of him.
// thanks  closed on a thank you, and CONTINUE: the DOCK WORKER's bell, and OAK's own parcel.
// rod     water faced with no rod in the pack, theirs at home and then with none at all.
// gym     every mission home, the gym picked through the telescope, and the edge.
// joy     everybody fainted, JOY told NOT NOW, and the edge.
// job     MISSION 6, OAK's board read in his lab, and the edge (`docs/screens/the-job-oak-gave/`).
// bag     MISSION 11, and the FEED SACK walked onto with every square of the bag full.
//
// `--before` pictures a build from before it and checks nothing.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { GAME, MISSION_LADDER, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
if (!url || !out) throw new Error('usage: somebodyAnswers.mjs <url> <out dir> [--window=1280x720 | --phone=portrait|small] [--only=cloud,thanks,rod,gym,joy,job,bag] [--before]');
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
if (option('phone') && !phone) throw new Error(`no phone called ${option('phone')}`);
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? '1280x720').split('x').map(Number);
const before = args.includes('--before');
const only = option('only')?.split(',');
mkdirSync(out, { recursive: true });

const B = `${GAME}.scene.getScene('base')`;
const W = `${GAME}.scene.getScene('world')`;
const faults = [];
const check = (what, ok, seen = '') => {
  console.log(`${before ? 'was ' : ok ? 'ok  ' : 'FAIL'} ${what}${seen === '' ? '' : ` (${JSON.stringify(seen)})`}`);
  if (!ok && !before) faults.push(what);
};

const browser = await launchBrowser({ window: { width, height } });
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.round(ms / 50))}, 50)`);
  const until = async (expression, what = expression, tries = 600) => {
    for (let each = 0; each < tries; each += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    await page.screenshot(join(out, 'never-saw.png'));
    throw new Error(`never saw ${what}`);
  };
  /** On a phone, pressed as its pad presses (`input/syntheticKeys.ts`): a real key takes the game out of touch play. */
  const key = (type, code) => {
    const keyCode = { ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, Space: 32, Escape: 27, KeyB: 66 }[code];
    return page.evaluate(`(() => { const event = new KeyboardEvent('${type}', { code: '${code}', key: '${code === 'Space' ? ' ' : code.replace('KeyB', 'b')}', bubbles: true, cancelable: true });
      Object.defineProperty(event, 'keyCode', { value: ${keyCode} }); (document.activeElement ?? document.body).dispatchEvent(event); return true; })()`);
  };
  const press = async (code) => {
    await (phone ? key('keydown', code) : page.keyDown(code));
    await wait(50);
    await (phone ? key('keyup', code) : page.keyUp(code));
    await wait(50);
  };
  const shot = async (name) => {
    await page.screenshot(join(out, `${name}.png`));
  };
  const title = async () => {
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120_000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
  };
  /** A page with this storage and no other: what is open writes itself down as it goes, so it goes first. */
  const open = async (storage) => {
    await page.send('Page.navigate', { url: 'about:blank' });
    const { identifier } = await page.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `if (location.protocol.startsWith('http')) { localStorage.clear(); for (const [key, value] of Object.entries(${JSON.stringify(storage)})) localStorage.setItem(key, value); }`,
    });
    await page.send('Page.navigate', { url });
    await title();
    await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  };
  const box = () => page.evaluate(`(() => { const each = ${sceneIs('world')} ? ${W} : ${B}; return each?.dialogBox?.visible ? each.describeForTest().dialogue?.text ?? '' : null; })()`);
  /** Who the box is drawn over: the player, and whoever has come to them. */
  const covered = () => page.evaluate(`(() => { const b = ${B}, camera = b.cameras.main, box = b.dialogBox; if (!box.visible) return [];
    const foot = box.y + box.heightPx;
    return [['the player', b.player], ...b.walkers.map((each) => ['whoever came', each.sprite ?? each.figure])].flatMap(([who, sprite]) => {
      const at = sprite?.getBounds?.(); if (!at) return [];
      const top = (at.y + 8 - camera.worldView.top) * camera.zoom, bottom = (at.bottom - camera.worldView.top) * camera.zoom;
      return top < foot && bottom > box.y ? [who] : []; }); })()`);
  const asked = () => page.evaluate(`${B}.describeForTest().choice?.question ?? null`);
  const ready = `${sceneIs('base')} && ${B}.ready && !${B}.leaving`;
  const settled = `${ready} && !${B}.dialogBox.visible && !${B}.escort && !${B}.toJoysDoor && !${B}.missionStamp && !${B}.targetTile`;

  /** On foot to a tile of the yard or the hall, reading past anything said on the way. */
  const walkTo = async (goal, what) => {
    for (let guard = 0; guard < 1500; guard += 1) {
      if (await page.evaluate(sceneIs('arenaIntro'))) {
        await press('Escape');
        continue;
      }
      const key = await page.evaluate(`(() => { const b = ${B}; if (!(${ready}) || b.targetTile) return null;
        if (b.dialogBox.visible) return 'Space';
        const goals = ${typeof goal === 'string' ? goal : JSON.stringify([goal])}, c = b.collision, H = c.length, W = c[0].length, s = b.currentTile;
        const at = (x, y) => goals.some((t) => t.x === x && t.y === y);
        if (at(s.x, s.y)) return 'there';
        const prev = new Map([[s.y * W + s.x, null]]); const queue = [[s.x, s.y]];
        for (let head = 0; head < queue.length; head += 1) { const [x, y] = queue[head];
          if (at(x, y)) { let cur = [x, y], key = null; for (;;) { const p = prev.get(cur[1] * W + cur[0]); if (!p) return key; key = p[2]; cur = p; } }
          for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(ny * W + nx) || (!at(nx, ny) && b.isBlocked({ x: nx, y: ny }))) continue;
            prev.set(ny * W + nx, [x, y, k]); queue.push([nx, ny]); } }
        return null; })()`);
      if (key === 'there') return;
      if (key) await press(key);
      await wait(100);
    }
    await page.screenshot(join(out, 'never-got.png'));
    throw new Error(`never got to ${what}`);
  };
  const intoTheHall = async () => {
    for (let guard = 0; guard < 60 && !(await page.evaluate(`${ready} && ${B}.room?.id === 'raid-arena'`)); guard += 1) {
      await walkTo(`(${B}.room ? [${B}.currentTile] : ${B}.doors.find((each) => each.id === 'raid-arena').tiles)`, "THE RAID ARENA's door");
      await wait(300);
    }
    await wait(400);
  };

  // One new game, written down as the game writes it, and every save here made from that.
  await open({ 'escape-from-pallet-town.player.name': 'PIP' });
  await press('Space');
  await until(`${B}?.takeStarterForDriver?.('charmander') === true`, 'the starter table');
  await wait(1000);
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
  const first = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}'))`);
  /** That save with this many missions home and the next one asked for, and anything else changed. */
  const saved = (home, change = () => undefined) => {
    const save = structuredClone(first);
    const progress = save.raidProgress;
    progress.errands = MISSION_LADDER.slice(0, home + 1).map((id, index) => (index < home ? { id, status: 'completed', found: 1, lossesHeard: 1 } : { id, status: 'started', found: 0, lossesHeard: 0, told: true }));
    progress.cloudEarned = home;
    progress.cloudLifted = home;
    progress.pokedexOwned = [4, 16];
    progress.raidRecord = { 'greystone-vale': { deployed: home + 1, extracted: home + 1, wiped: 0 } };
    progress.arenaTaleTold = 10;
    progress.workshopShown = true;
    progress.filmsSeen = ['robbery', 'boss', 'turn'];
    progress.firstWordsHeard = ['lab', 'stakes', 'replay', 'freeToExplore'];
    change(save);
    return { [SAVE_KEY]: JSON.stringify(save), 'escape-from-pallet-town.player.name': 'PIP' };
  };
  const comeBackTo = async (storage) => {
    await open(storage);
    await press('Space');
    await until(ready, 'the harbour');
    await wait(1200);
  };
  const untilFree = async () => {
    for (let guard = 0; guard < 400 && !(await page.evaluate(settled)); guard += 1) {
      if ((await box()) !== null) await press('Space');
      await wait(150);
    }
    await until(settled, 'the player left to themselves');
  };

  const SCENES = {
    async cloud() {
      const at = MISSION_LADDER.indexOf('library-book');
      await comeBackTo(saved(at));
      await untilFree();
      for (const [name, tile, key] of [['side', { x: 44, y: 35 }, 'ArrowRight'], ['below', { x: 45, y: 36 }, 'ArrowUp']]) {
        const reached = await page.evaluate(`!${B}.isBlocked(${JSON.stringify(tile)})`);
        if (!reached) {
          console.log(`     ${tile.x},${tile.y} is under the cloud itself`);
          continue;
        }
        await walkTo(tile, 'the edge of the cloud by THE DAY-CARE');
        await press(key);
        await wait(400);
        console.log(`     the line under them: ${JSON.stringify(await page.evaluate(`${B}.describeForTest().hint ?? null`))}`);
        await press('Space');
        await wait(700);
        const said = (await box()) ?? (await asked());
        await shot(`cloud-${name}`);
        check(`nobody answers out of the cloud, from ${name}`, said === null, said ?? 'nothing');
        for (let guard = 0; guard < 12 && ((await box()) !== null || (await asked()) !== null); guard += 1) await press('Escape');
        await wait(300);
      }
    },
    async thanks() {
      const oaks = `(${B}.walkers ?? []).filter((one) => !one.gone && /prof-oak/.test(one.sprite?.texture?.key ?? '')).length`;
      for (const id of ['ships-bell', 'oaks-parcel']) {
        const at = MISSION_LADDER.indexOf(id);
        const save = saved(at + 1, ({ raidProgress }) => {
          raidProgress.giftUntold = { errand: id, as: 'held' };
          raidProgress.errands[at + 1] = { id: MISSION_LADDER[at + 1], status: 'started', found: 0, lossesHeard: 0 };
        });
        await comeBackTo(save);
        const said = await box();
        const beside = await page.evaluate(`(() => { const b = ${B}, w = b.walkers.find((one) => !one.gone); return w ? { steps: Math.abs(w.tile.x - b.currentTile.x) + Math.abs(w.tile.y - b.currentTile.y), who: w.sprite?.texture?.key ?? null } : null; })()`);
        await wait(600);
        await shot(`thanks-${id}`);
        check(`${id}: whoever says it is beside them`, beside?.steps === 1, { said, beside });
        let most = 0;
        for (let guard = 0; guard < 14; guard += 1) {
          most = Math.max(most, await page.evaluate(oaks));
          if ((await box()) !== null) await press('Space');
          await wait(250);
          if (guard === 4) await shot(`thanks-${id}-after`);
        }
        check(`${id}: never two of OAK`, most <= 1, most);
        const left = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.giftUntold ?? null`);
        check(`${id}: told once, and never again`, left === null);
      }
    },
    async rod() {
      await open({ 'escape-from-pallet-town.player.name': 'PIP' });
      await deploy(page, url, { press, until, wait, click: async () => undefined, paused: true, raids: 7, missions: 6, level: 16, starter: 'Charmander', stash: ['good-rod'] });
      await until(sceneIs('world'), 'the raid');
      const clear = async () => {
        await wait(900);
        for (let guard = 0; guard < 14 && (await box()) !== null; guard += 1) {
          await press('Space');
          await wait(200);
        }
      };
      await clear();
      const bank = await page.evaluate(`(() => { const w = ${W}, map = w.currentMap, c = w.collisionData, here = w.currentTile;
        const water = (x, y) => map.terrain[y]?.[x] === 'water' && c[y]?.[x] === true;
        const free = (x, y) => c[y]?.[x] === false && !map.tallGrass[y]?.[x];
        let best = null;
        for (let y = 0; y < map.height; y += 1) for (let x = 0; x < map.width; x += 1) {
          if (!free(x, y) || !free(x - 1, y) || ![1, 2, 3].every((step) => water(x + step, y)) || !water(x + 4, y + 1)) continue;
          const away = Math.abs(x - here.x) + Math.abs(y - here.y);
          if (!best || away < best.away) best = { x, y, away };
        }
        const { returnLocation, ...rest } = w.raidCarriage();
        w.scene.start('world', { ...rest, returnLocation: { mapId: map.id, position: { x: best.x, y: best.y }, facing: 'right' } });
        return best; })()`);
      console.log(`     at the water, ${bank.x},${bank.y}`);
      await until(sceneIs('world'), 'the raid again');
      await clear();
      for (const [name, words] of [['at-home', 'YOUR GOOD ROD IS AT HOME'], ['none', 'BILL TRADES RODS']]) {
        if (name === 'none') {
          await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); delete save.stash.items['good-rod']; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); return true; })()`);
          await wait(4000);
        }
        await press('Space');
        await wait(250);
        const said = await box();
        const corner = await page.evaluate(`${W}.lastFind?.words ?? null`);
        await shot(`rod-${name}`);
        check(`the water, their rod ${name}`, said === null && corner === words, said ?? corner);
        await clear();
      }
    },
    async job() {
      await comeBackTo(saved(4, ({ raidProgress }) => {
        raidProgress.firstWordsHeard = ['lab', 'replay', 'freeToExplore', 'oaksBoard'];
      }));
      await untilFree();
      for (let guard = 0; guard < 60 && !(await page.evaluate(`${ready} && ${B}.place.room?.room.id === 'oaks-lab'`)); guard += 1) {
        await walkTo(`(${B}.place.room ? [${B}.currentTile] : ${B}.doors.find((each) => each.id === 'oaks-lab').tiles)`, "OAK's door");
        await wait(300);
      }
      await untilFree();
      await walkTo({ x: 12, y: 2 }, "OAK's board");
      await press('ArrowUp');
      await press('Space');
      await wait(900);
      let given = '';
      for (let guard = 0; guard < 12 && (await box()) !== null; guard += 1) {
        const said = await box();
        if (/THREE POSTS/.test(said)) {
          given = said;
          await shot('job-given');
        }
        await press('Space');
        await wait(900);
      }
      console.log(`     at the board: ${JSON.stringify(given)}`);
      await shot('job-on-the-board');
      await press('Escape');
      await wait(300);
      await page.evaluate(`(() => { const b = ${B}; b.leaveRoom(b.place.room.room); return true; })()`);
      await wait(1500);
      await untilFree();
      await intoTheHall();
      await untilFree();
      await walkTo(`${B}.arenaRim`, 'the rail');
      await press('Space');
      await until(`${B}.edge?.describeForTest().ready === true`, 'the edge');
      await wait(600);
      const goal = await page.evaluate(`${B}.edge.describeForTest().goal`);
      await shot('job-at-the-edge');
      check('the job OAK has just given is what the pit offers', goal?.name === 'THREE POSTS', goal);
    },
    async bag() {
      await open({ 'escape-from-pallet-town.player.name': 'PIP' });
      await deploy(page, url, { press, until, wait, click: async () => undefined, paused: true, raids: 11, missions: 9, level: 30, starter: 'Charmander' });
      await until(sceneIs('world'), 'the raid');
      const clear = async () => {
        await wait(900);
        for (let guard = 0; guard < 14 && (await box()) !== null; guard += 1) {
          await press('Space');
          await wait(200);
        }
      };
      await clear();
      // Every square full, as the player's was, and the raid taken up again a step from the sack.
      const FULL = { 'poke-ball': 3, 'super-potion': 1, potion: 1, antidote: 1, 'oran-berry': 3, 'pecha-berry': 2 };
      const start = await page.evaluate(`(() => { const w = ${W}, map = w.currentMap, sack = (w.runSession.plan.loot[map.id] ?? []).find((each) => each.itemId === 'feed-sack')?.position;
        if (!sack) return null;
        for (const [id, count] of Object.entries(w.bag.toJSON())) w.bag.remove(id, count);
        // The SATCHEL's twelve squares, which is what theirs had.
        w.bag.capacity = { width: 4, height: 3 };
        for (const [id, count] of Object.entries(${JSON.stringify(FULL)})) w.bag.add(id, count);
        const [dx, dy, facing, key] = [[0, 1, 'up', 'ArrowUp'], [0, -1, 'down', 'ArrowDown'], [-1, 0, 'right', 'ArrowRight'], [1, 0, 'left', 'ArrowLeft']].find(([x, y]) => !w.isBlocked({ x: sack.x + x, y: sack.y + y })) ?? [];
        if (key === undefined) return null;
        const { returnLocation, ...rest } = w.raidCarriage();
        w.scene.start('world', { ...rest, returnLocation: { mapId: map.id, position: { x: sack.x + dx, y: sack.y + dy }, facing } });
        return { sack, key }; })()`);
      if (!start) throw new Error('no FEED SACK to walk onto');
      await until(sceneIs('world'), 'the raid again');
      await clear();
      const held = () => page.evaluate(`${W}.bag.toJSON()`);
      const had = await held();
      console.log(`     the bag: ${JSON.stringify(had)}`);
      if (await page.evaluate(`${W}.bag.room('potion') > 0 || ${W}.bag.wouldTakeFind('feed-sack', 1)`)) throw new Error('the bag is not full, so this would show nothing');
      await press('KeyB');
      await wait(900);
      await shot('bag-full');
      await press('Escape');
      await wait(600);
      await press(start.key);
      for (let guard = 0; guard < 40 && !/FEED SACK/.test((await box()) ?? ''); guard += 1) await wait(100);
      // Read to its end, a page at a time: a wide box gives the sack a page to itself, and what went down the next.
      const pages = [];
      for (let guard = 0; guard < 8 && (await box()) !== null; guard += 1) {
        await until(`${W}.dialogBox.isCurrentMessageComplete`, 'the end of a page');
        pages.push(await page.evaluate(`${W}.dialogBox.boxText`));
        if (/You put down/.test(pages.at(-1))) await shot('bag-the-sack');
        await press('Space');
        await wait(200);
      }
      const said = pages.join(' ');
      console.log(`     it says: ${JSON.stringify(said)}`);
      await clear();
      await press('KeyB');
      await wait(900);
      await shot('bag-after');
      const left = await held();
      const berries = (bag) => (bag['oran-berry'] ?? 0) + (bag['pecha-berry'] ?? 0);
      const kept = Object.entries(had).filter(([id]) => !id.endsWith('-berry')).every(([id, count]) => (left[id] ?? 0) === count);
      check('it says what went down', /You put down 3 ORAN BERRIES and the PECHA BERRY/.test(said.replaceAll('\n', ' ')), said);
      check('four berries went down for the sack, and nothing else', left['feed-sack'] === 1 && berries(had) - berries(left) === 4 && kept, left);
    },
    async gym() {
      await comeBackTo(saved(MISSION_LADDER.length, ({ raidProgress }) => {
        raidProgress.errands = raidProgress.errands.slice(0, MISSION_LADDER.length);
        raidProgress.firstWordsHeard = ['lab', 'stakes', 'replay', 'freeToExplore', 'harbourAwake', 'firstGym'];
      }));
      await untilFree();
      await intoTheHall();
      const pit = async (name) => {
        await until(`${B}.edge?.describeForTest().ready === true`, 'the edge');
        await wait(600);
        const goal = await page.evaluate(`${B}.edge.describeForTest().goal`);
        await shot(`gym-${name}`);
        return goal;
      };
      await walkTo(`${B}.arenaRim`, 'the rail');
      await press('Space');
      const straight = await pit('straight-to-the-edge');
      check('shown the gym, the pit says the gym', straight?.name === 'CERULEAN GYM', straight);
      await press('Escape');
      await until(`!${B}.edge`, 'the hall again');
      await wait(400);
      await walkTo(`${B}.arenaTelescopes.filter((each) => each.side === 'east').map((each) => each.stance)`, 'the telescope');
      await press('Space');
      await until(`${B}.telescope?.isOpen === true`, 'the glass');
      await wait(400);
      // The badge under the cursor, as an arrow held brings it there.
      await page.evaluate(`(() => { const t = ${B}.telescope; t.view.swingTo({ x: t.gym.door.x * t.source.scale + t.source.scale / 2, y: t.gym.door.y * t.source.scale + t.source.scale / 2 }); return true; })()`);
      for (let guard = 0; guard < 80 && (await page.evaluate(`${B}.telescope.rules.isSwinging`)); guard += 1) await wait(50);
      await wait(900);
      await shot('gym-in-the-glass');
      await press('Space');
      await wait(900);
      await shot('gym-way-in');
      await press('Space');
      const picked = await pit('picked');
      check('picked through the glass, the pit says the gym', picked?.name === 'CERULEAN GYM', picked);
    },
    async joy() {
      await comeBackTo(saved(8, (save) => {
        for (const each of save.stash.pokemon) each.pokemon.currentHp = 0;
      }));
      // OAK walks them to her, and she asks.
      for (let guard = 0; guard < 900 && (await asked()) === null; guard += 1) {
        if ((await box()) !== null) await press('Space');
        else if (await page.evaluate(`${settled} && ${B}.place.room?.room.id === 'pokemon-centre'`)) await press('ArrowUp');
        await wait(150);
      }
      console.log(`     JOY: ${JSON.stringify(await asked())}`);
      await shot('joy-asks');
      await press('Escape');
      await untilFree();
      await page.evaluate(`(() => { const b = ${B}; b.leaveRoom(b.place.room.room); return true; })()`);
      await wait(1500);
      await untilFree();
      await intoTheHall();
      await untilFree();
      await walkTo(`${B}.arenaRim`, 'the rail');
      await press('Space');
      await wait(700);
      console.log(`     at the edge: ${JSON.stringify(await box())}`);
      await shot('joy-edge-1');
      const refused = (await box()) ?? '';
      check('nobody says a plain no', !/Nobody can jump/.test(refused), refused);
      const hidden = await covered();
      check('the words are not over the player', hidden.length === 0, hidden);
      await press('Space');
      await wait(700);
      await shot('joy-edge-2');
      if (before) return;
      for (let guard = 0; guard < 100 && !/needs JOY first/.test((await box()) ?? ''); guard += 1) await wait(100);
      await wait(600);
      check('OAK is beside them to say it', /needs JOY first/.test((await box()) ?? ''), await box());
      await shot('joy-edge-3');
      const under = await covered();
      check('and the words are over neither of them', under.length === 0, under);
      await press('Space');
      await press('Space');
      await until(`${ready} && !${B}.place.room`, 'the yard');
      await wait(900);
      await shot('joy-walked-out');
      for (let guard = 0; guard < 900 && (await asked()) === null; guard += 1) {
        if ((await box()) !== null) await press('Space');
        await wait(150);
      }
      check('and she asks again', (await asked()) !== null, await asked());
      await shot('joy-asks-again');
    },
  };

  for (const [name, play] of Object.entries(SCENES)) {
    if (only && !only.includes(name)) continue;
    console.log(`== ${name}`);
    try {
      await play();
    } catch (error) {
      faults.push(`${name}: ${error.message}`);
      console.log(`FAIL ${name}: ${error.message}`);
      await page.screenshot(join(out, `${name}-stopped.png`));
    }
  }
} finally {
  await browser.close();
}
if (faults.length > 0) {
  console.error(`${faults.length} not as it should be:\n${faults.join('\n')}`);
  process.exitCode = 1;
}
