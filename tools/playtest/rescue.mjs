// RESCUE in THE RAID ARENA's kit room: who comes home whatever happens, chosen
// by putting them up on the player's cap (`src/game/base/rescueShown.ts`).
//
//   node tools/playtest/rescue.mjs <test-mode build url> <out-dir> [after|before]
//        [--at=lone,third,twentieth,full] [--sizes=1280x720,portrait,small] [--hop]
//
// `--at` is the save it is stood at with: a partner alone; two friends who have
// not evolved; six with one that is too big; and six with THE SECOND LOCKER
// built, so two can be kept. `--sizes` is a window, or a phone of `phone.mjs`,
// which is then played by touch alone. `--hop` films a friend going up, a
// picture every other frame. `before` photographs what the station opened on a
// build from before RESCUE, and holds nothing.
//
// It walks up to the station and opens it, and then: everything a finger can
// press is a fingertip big and on the screen; one press puts a friend up and it
// is written down; another friend takes its place; a press on whoever is up
// there brings them down, and what heals in the bag is what is kept; somebody
// too big slides off and nothing changes; TEAM and BAG open and come back to it;
// the way back is the hall, with the station still faced; and what was chosen is
// there again after a reload. Exits 1 on any failure, with a picture of each step.
import { mkdirSync } from 'node:fs';
import { launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, sceneIs } from './deploy.mjs';
import { FINGERTIP, SAVES, standInTheHall } from './hallScreens.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url = 'http://localhost:4173/', out = 'rescue-shots', which = 'after'] = args.filter((arg) => !arg.startsWith('--'));
const before = which === 'before';
const stages = (option('at') ?? 'lone,third,twentieth,full').split(',');
const sizes = (option('sizes') ?? '1280x720,portrait,small').split(',');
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
  const { page, phone, name, frames, wait, base, shot, until, key, check, press, toTheStation } = await standInTheHall(browser, { url, out, stage, size, faults });
  await shot('1-the-station');
  await key('Space');
  if (before) {
    await wait(900);
    await shot('2-opened');
    return;
  }

  const rescue = () => page.evaluate(`${GAME}.describe().base?.rescue ?? ${GAME}.scene.getScene('base').rescue?.describeForTest() ?? null`);
  const still = `(() => { const r = ${GAME}.scene.getScene('base').rescue?.describeForTest(); return Boolean(r?.ready) && !r.moving; })()`;
  await until(still, 'RESCUE');
  await wait(400);
  await shot('2-opened');
  const first = await rescue();
  console.log(`     ${JSON.stringify({ ...first, targets: first.targets.length })}`);
  check(first.friends.find(({ partner }) => partner)?.safe === true, 'the partner is safe');
  check(first.friends.filter(({ onTheCap }) => onTheCap).length <= 1, 'at most one is on the cap');

  const canvas = await page.evaluate(`(() => { const box = ${GAME}.canvas.getBoundingClientRect(); return { x: box.left, y: box.top, by: box.width / ${GAME}.scale.width, wide: box.width, tall: box.height }; })()`);
  const places = first.targets.map(({ on, x, y, width: wide, height: tall }) => ({ on, x: canvas.x + x * canvas.by, y: canvas.y + y * canvas.by, wide: wide * canvas.by, tall: tall * canvas.by }));
  const off = places.filter(({ x, y, wide, tall }) => x + wide / 2 < canvas.x || x + wide / 2 > canvas.x + canvas.wide || y + tall / 2 < canvas.y || y + tall / 2 > canvas.y + canvas.tall);
  check(off.length === 0, `everything to press is on the screen${off.length ? `: not ${off.map(({ on }) => on)}` : ''}`);
  if (phone) {
    const small = places.filter(({ wide, tall }) => Math.min(wide, tall) < FINGERTIP - 0.5);
    check(small.length === 0, `and a fingertip big${small.length ? `: not ${small.map(({ on, wide, tall }) => `${on} ${Math.round(wide)}x${Math.round(tall)}`)}` : ''}`);
  }

  const tapOn = async (on) => {
    const target = (await rescue()).targets.findLast((each) => each.on === on);
    if (!target) throw new Error(`nothing to press for ${on}`);
    await press(canvas.x + (target.x + target.width / 2) * canvas.by, canvas.y + (target.y + target.height / 2) * canvas.by);
  };
  /** Presses one of them: straight on it with a finger, and with the arrows and SPACE at a keyboard. */
  const pressOn = async (id, species) => {
    if (phone) {
      await tapOn(id);
      return;
    }
    for (let step = 0; step < 9 && (await rescue()).chosen !== species; step += 1) await key('ArrowRight');
    check((await rescue()).chosen === species, `the arrows reach ${species}`);
    await key('Space');
  };
  const rests = async () => {
    await until(still, 'everybody at rest');
    await wait(300);
  };
  const kept = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.securePreference ?? null`);

  if (stage === 'lone') {
    check(Array.isArray(first.bag) && first.bag.length > 0, `with nobody else going, what heals is what is kept (${first.bag})`);
  } else {
    const team = SAVES[stage].team.map(({ id, pokemon }) => ({ id, who: pokemon.speciesId }));
    const rider = first.friends.find(({ onTheCap }) => onTheCap)?.who;
    const other = team.find(({ who }) => who !== rider && !first.friends.find((each) => each.who === who).tooBig && !first.friends.find((each) => each.who === who).safe);
    check(first.friends.some(({ partner, safe }) => safe && !partner), `somebody is kept safe already (${rider ?? 'nobody on the cap'})`);
    if (other) {
      if (args.includes('--hop')) {
        await pressOn(other.id, other.who);
        for (let at = 0; at < 18; at += 1) {
          await page.screenshot(`${out}/${name}-hop-${String(at).padStart(2, '0')}.png`);
          await frames(2);
        }
      } else {
        await pressOn(other.id, other.who);
        await wait(180);
        await shot('3-on-the-way-up');
      }
      await rests();
      await shot('4-somebody-else');
      const now = await rescue();
      check(now.friends.find(({ onTheCap }) => onTheCap)?.who === other.who || now.friends.find(({ who }) => who === other.who)?.safe, `${other.who} is kept safe by one press`);
      check((await kept())?.pokemonIds?.includes(other.id) === true, 'and it is written down');
    }
    const big = first.friends.find(({ tooBig }) => tooBig);
    if (big) {
      const was = JSON.stringify((await rescue()).friends);
      await pressOn(team.find(({ who }) => who === big.who).id, big.who);
      await wait(560);
      await shot('5-too-big');
      await rests();
      check(JSON.stringify((await rescue()).friends) === was, `${big.who} is too big and nothing changes`);
    }
    const up = (await rescue()).friends.find(({ onTheCap }) => onTheCap)?.who;
    if (up) {
      await pressOn(team.find(({ who }) => who === up).id, up);
      await rests();
      await shot('6-down-again');
      const now = await rescue();
      check(!now.friends.some(({ who, onTheCap }) => who === up && onTheCap), `${up} hops down`);
      check(stage === 'full' || (Array.isArray(now.bag) && now.bag.length > 0), `and what heals is kept instead (${now.bag})`);
      await pressOn(team.find(({ who }) => who === up).id, up);
      await rests();
    }
  }

  // Over to the other two and back to it.
  for (const [on, code, scene] of [['team', 'KeyP', 'team'], ['things', 'KeyB', 'things']]) {
    if (phone) await tapOn(on);
    else await key(code);
    await until(sceneIs(scene), `${on} open`);
    await wait(400);
    await key('Escape');
    await until(`!${sceneIs(scene)}`, `${on} shut`);
    await until(still, `RESCUE again after ${on}`);
  }
  check(true, 'TEAM and BAG open and come back to it');
  // Room to spare is filled for the next raid by whoever fits it, so there may be one more by then: never one fewer.
  const safeNow = async () => (await rescue()).friends.filter(({ safe }) => safe).map(({ who, onTheCap }) => `${who}${onTheCap ? ' on the cap' : ''}`);
  const chosen = await safeNow();
  if (phone) await tapOn('back');
  else await key('Escape');
  await until(`${GAME}.scene.getScene('base').rescue === null`, 'the hall again');
  await wait(300);
  await shot('7-the-hall-again');
  check(await base('b.currentTile.x === 45 && b.currentTile.y === 66 && b.cameras.main.zoom === 1'), 'the way back is where they stood');

  await toTheStation();
  await key('Space');
  await until(still, 'RESCUE after a reload');
  const after = await safeNow();
  check(chosen.every((each) => after.includes(each)), `and after a reload they are safe still (${chosen}; now ${after})`);
}
