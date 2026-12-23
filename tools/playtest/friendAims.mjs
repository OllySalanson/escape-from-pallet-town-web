// Two friends whose raids start in different places come down together
// (`src/game/raidRoom/friendAims.ts`; two friends on their first night, 23 Dec
// 2026: JO by THE CROSSING for a key, SAM in MILLBROOK, 96 steps apart).
//
//   node tools/playtest/friendAims.mjs <pixels test-mode build url> <out dir>
//        [--jo=portrait|small|..] [--sam=portrait|small|..] [--before]
//
// SAM has the whole harbour and stands at the pit's edge; JO is out for THE
// BOLTHOLE KEY and comes in by code. It fails unless SAM's pit is on JO's way
// in with JO's name by its light, SAM can still choose another and is left on
// it, and going back both come down side by side. `--before` reports a build
// from before it.
import { mkdirSync } from 'node:fs';
import { GAME } from './deploy.mjs';
import { launchBrowser, sleep } from './browser.mjs';
import { LAPTOP, SEEN, W, over, samAndJoAtTheRim } from './samAndJo.mjs';

const args = process.argv.slice(2);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) throw new Error('usage: friendAims.mjs <pixels test-mode build url> <out dir> [--jo=portrait] [--sam=portrait] [--before]');
const option = (name, otherwise) => args.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1] ?? otherwise;
const samsPhone = option('sam', null);
const before = args.includes('--before');
mkdirSync(out, { recursive: true });

let faults = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok   ' : before ? 'was  ' : 'FAULT'} ${what}`);
  if (!ok && !before) faults += 1;
};
/** What the edge says of itself (`OverTheShoulderView.describeForTest`). */
const EDGE = `(() => { const edge = ${GAME}.scene.getScene('base')?.edge; const said = edge?.view?.describeForTest(); return said ? { place: said.place, ways: said.ways.length, friends: said.friends ?? [], room: said.room } : null; })()`;

const browser = await launchBrowser({ window: { width: LAPTOP.width, height: LAPTOP.height } });
try {
  const { sam, jo } = await samAndJoAtTheRim(browser, url, option('jo', 'portrait'), samsPhone, { inHand: 'bolthole-key' });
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
  await on(3000);
  const joSees = await jo.tab.evaluate(EDGE);
  const samSees = await sam.tab.evaluate(EDGE);
  console.log(`JO's edge: ${JSON.stringify(joSees)}\nSAM's edge: ${JSON.stringify(samSees)}`);
  check(samSees?.place === joSees?.place, `SAM opens on JO's way in (${samSees?.place}, and JO on ${joSees?.place})`);
  check(samSees?.friends.some(({ name, by }) => name === 'JO' && by === joSees?.place), "JO's name is by its light in SAM's pit");
  check(joSees?.friends.some(({ name }) => name === 'SAM'), "and SAM's in JO's");
  await picture('1-at-the-edge');

  if (!before) {
    await sam.front();
    await sam.press('ArrowLeft');
    await on(3000);
    const other = await sam.tab.evaluate(EDGE);
    console.log(`SAM turns: ${JSON.stringify(other)}`);
    check(other?.place !== joSees?.place && other?.friends.some(({ by }) => by === joSees?.place), 'SAM turns to another way in and is left on it, and JO is still by theirs');
    await picture('2-sam-turns');
    await sam.front();
    await sam.press('ArrowRight');
    await on(2500);
  }
  await over(jo);
  await over(sam);
  for (let guard = 0; guard < 300; guard += 1) {
    await on(100);
    if ((await sam.tab.evaluate(SEEN)).down && (await jo.tab.evaluate(SEEN)).down) break;
  }
  await on(3000);
  for (const who of [sam, jo]) {
    await who.front();
    for (let guard = 0; guard < 20 && (await who.tab.evaluate(`Boolean(${W}.dialogBox?.visible)`)); guard += 1) await who.press('Space');
  }
  await on(500);
  const [a, b] = [(await sam.tab.evaluate(SEEN)).me, (await jo.tab.evaluate(SEEN)).me];
  const apart = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  check(apart <= 4, `they come down ${apart} squares apart`);
  await picture('3-down');
} catch (error) {
  console.log(`FAULT ${error.stack}`);
  faults += 1;
} finally {
  await browser.close();
}
if (faults > 0) process.exitCode = 1;
