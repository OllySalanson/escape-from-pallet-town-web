// Two friends go again without a code being read out (`src/game/raidRoom/nextRoom.ts`;
// two friends on their first night, 23 Dec 2026: "Again?" "What's the code?" "It's a new one.").
//
//   node tools/playtest/goAgain.mjs <pixels test-mode build url> <out dir>
//        [--jo=portrait|small|..] [--sam=portrait|small|..] [--ends=home|lost] [--board] [--before]
//
// They raid together, JO's raid ends (`--ends`, home by default) and then SAM's.
// Each presses through what their own raid came to and walks to the pit. It
// fails unless both are in one new room there, with nothing typed, and going
// over the edge again they come down side by side. With `--board` JO waits on the
// starting blocks, and the new room's code comes in on them.
import { mkdirSync } from 'node:fs';
import { FRIEND_ROOM_CODE, GAME, openFriendRoom, sceneIs } from './deploy.mjs';
import { launchBrowser, sleep } from './browser.mjs';
import { LAPTOP, SEEN, W, over, samAndJoAtTheRim } from './samAndJo.mjs';

const args = process.argv.slice(2);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) throw new Error('usage: goAgain.mjs <pixels test-mode build url> <out dir> [--jo=portrait] [--sam=portrait] [--ends=home|lost] [--before]');
const option = (name, otherwise) => args.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1] ?? otherwise;
const samsPhone = option('sam', null);
const ends = option('ends', 'home');
const before = args.includes('--before');
const board = args.includes('--board');
mkdirSync(out, { recursive: true });

let faults = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok   ' : before ? 'was  ' : 'FAULT'} ${what}`);
  if (!ok && !before) faults += 1;
};
const CHIP = `(() => { const w = ${W}; return w?.sys.isActive() ? (w.friendChip() ?? []).filter((line) => !line.startsWith('[')).join(' / ') : ''; })()`;
const EDGE = `(() => { const edge = ${GAME}.scene.getScene('base')?.edge; const said = edge?.view?.describeForTest(); return said ? { place: said.place, friends: said.friends ?? [], room: said.room } : null; })()`;
/** A way out with a tile beside it, and one three steps off it. */
const WAY_OUT = `(() => { const w = ${W}; const grid = w.collisionData; const open = ({ x, y }) => grid[y]?.[x] === false || grid[y]?.[x] === 0;
  for (const { point } of w.extractionMarkers) {
    if (point.mapId !== w.currentMap.id || !w.isExtractionOpen(point)) continue;
    const from = point.position;
    for (const [dx, dy, key] of [[0, 1, 'ArrowUp'], [1, 0, 'ArrowLeft'], [-1, 0, 'ArrowRight'], [0, -1, 'ArrowDown']]) {
      const line = [1, 2, 3].map((n) => ({ x: from.x + dx * n, y: from.y + dy * n }));
      if (line.every(open)) return { key, beside: line[0], off: line[2] };
    }
  }
  return null; })()`;
const stand = ({ x, y }) => `(() => { const w = ${W}; const off = w.player.y - w.currentTile.y * 16; w.targetTile = null; w.currentTile = { x: ${x}, y: ${y} }; w.setPlayerPosition(${x} * 16, ${y} * 16 + off); return true; })()`;
const IN_THE_HALL = `(() => { const b = ${GAME}.scene.getScene('base'); return Boolean(b?.sys.isActive() && b.ready && !b.leaving && b.arena && b.room?.id === 'raid-arena'); })()`;

const browser = await launchBrowser({ window: { width: LAPTOP.width, height: LAPTOP.height } });
try {
  const { sam, jo, code, toTheRim } = await samAndJoAtTheRim(browser, url, option('jo', 'portrait'), samsPhone);
  const on = async (ms) => {
    for (let spent = 0; spent < ms; spent += 100) {
      await sam.step(1, 100);
      await jo.step(1, 100);
      await sleep(20);
    }
  };
  const picture = async (name, who = [sam, jo]) => {
    for (const each of who) {
      if (each === jo || samsPhone) await each.thumb();
      await each.front();
      await each.tab.screenshot(`${out}/${name}-${each.name.toLowerCase()}.png`);
    }
  };
  const readOn = async (who) => {
    await who.front();
    for (let guard = 0; guard < 20 && (await who.tab.evaluate(`Boolean(${W}.dialogBox?.visible)`)); guard += 1) await who.press('Space');
  };
  const downTogether = async () => {
    await over(sam);
    await over(jo);
    for (let guard = 0; guard < 300; guard += 1) {
      await on(100);
      if ((await sam.tab.evaluate(SEEN)).down && (await jo.tab.evaluate(SEEN)).down) break;
    }
    await on(4000);
    await readOn(sam);
    await readOn(jo);
    const [a, b] = [(await sam.tab.evaluate(SEEN)).me, (await jo.tab.evaluate(SEEN)).me];
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  };
  /** Out by a way home, or beaten by the clock. */
  const end = async (who, how, way) => {
    await who.front();
    if (how === 'home') {
      await who.tab.evaluate(stand(way.beside));
      await on(600);
      await readOn(who);
      await who.press(way.key);
    } else {
      await who.tab.evaluate(`${W}.resolveExpiredRun('timer')`);
    }
  };
  /** Through whatever their own raid came to, as somebody who does not read does it, to the hall. */
  const homeToTheHall = async (who) => {
    for (let guard = 0; guard < 400 && !(await who.tab.evaluate(IN_THE_HALL)); guard += 1) {
      await who.front();
      await who.press('Space');
      await on(300);
    }
    if (!(await who.tab.evaluate(IN_THE_HALL))) throw new Error(`${who.name} never got back to the hall: ${await who.tab.evaluate(`JSON.stringify(${GAME}.scene.getScenes(true).map((s) => s.sys.settings.key))`)}`);
    await on(1500);
  };

  check((await downTogether()) <= 4, 'they come down together');
  const way = await sam.tab.evaluate(WAY_OUT);
  if (!way) throw new Error('no way out with room beside it');
  await sam.tab.evaluate(stand(way.off));
  await on(500);
  await end(jo, ends, way);
  await homeToTheHall(jo);
  await on(4000);
  const said = await sam.tab.evaluate(CHIP);
  check(said === 'JO IS HOME', `SAM is still down there, and sees that JO is home (${said})`);
  await picture('1-jo-is-home', [sam]);

  if (board) {
    await jo.front();
    await openFriendRoom(jo.tab, { press: jo.press, settle: jo.wait });
    check((await jo.until(FRIEND_ROOM_CODE, 'the code on the blocks')) === code, 'JO waits on the blocks, with the code they raided by on them');
    await picture('1b-jo-waits', [jo]);
  }
  await end(sam, 'home', way);
  await homeToTheHall(sam);
  if (board) {
    await on(4000);
    const next = await jo.tab.evaluate(FRIEND_ROOM_CODE);
    check(Boolean(next) && next !== code, `the new room's code has come in on JO's blocks (${next})`);
    check((await jo.tab.evaluate(`document.querySelectorAll('.friend-room .friend-name').length`)) === 2, 'and both of them are on one');
    await picture('1c-the-next-room', [jo]);
  }
  for (const who of [sam, jo]) {
    if (!(await who.tab.evaluate(`${sceneIs('base')} && Boolean(${EDGE})`))) await toTheRim(who);
  }
  await on(4000);
  const [samSees, joSees] = [await sam.tab.evaluate(EDGE), await jo.tab.evaluate(EDGE)];
  console.log(`first room ${code}\nSAM's edge: ${JSON.stringify(samSees)}\nJO's edge: ${JSON.stringify(joSees)}`);
  check(Boolean(samSees?.room) && samSees.room === joSees?.room, `back at the pit they are still in one room (${samSees?.room}, ${joSees?.room})`);
  check(Boolean(samSees?.room) && samSees.room !== `ROOM ${code}`, 'and it is a new one, with ground nobody has picked over');
  check(samSees?.friends?.some(({ name }) => name === 'JO') === true && joSees?.friends?.some(({ name }) => name === 'SAM') === true, "each with the other's name by its light");
  await picture('2-one-more-go');
  if (!before) {
    check((await downTogether()) <= 4, 'and they come down together again, with nothing typed');
    await picture('3-down-again');
  }
} catch (error) {
  console.log(`FAULT ${error.stack}`);
  faults += 1;
} finally {
  await browser.close();
}
if (faults > 0) process.exitCode = 1;
