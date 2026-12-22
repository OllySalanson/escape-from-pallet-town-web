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
import { GAME, MISSION_LADDER, SAVE_KEY, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url = 'http://localhost:4173/', out = 'rescue-shots', which = 'after'] = args.filter((arg) => !arg.startsWith('--'));
const before = which === 'before';
const stages = (option('at') ?? 'lone,third,twentieth,full').split(',');
const sizes = (option('sizes') ?? '1280x720,portrait,small').split(',');
const FRAME_MS = 1000 / 60;
const FINGERTIP = 44;
mkdirSync(out, { recursive: true });

const mon = (id, speciesId, level, hp = 9999) => ({ id, pokemon: { speciesId, level, currentHp: hp, xp: 0, moves: [], pendingMoves: [], primaryStatus: null, heldItemId: null } });
const SAVES = {
  lone: { raids: 2, missions: 2, team: [] },
  third: { raids: 2, missions: 2, team: [mon('t-pidgey', 'pidgey', 6), mon('t-meowth', 'meowth', 6)] },
  twentieth: { raids: 19, missions: 10, team: [mon('t-pidgeotto', 'pidgeotto', 22), mon('t-meowth', 'meowth', 19), mon('t-pikachu', 'pikachu', 21), mon('t-geodude', 'geodude', 20), mon('t-oddish', 'oddish', 17)] },
  full: { raids: 19, missions: 10, built: ['secure-locker-1', 'secure-locker-2'], team: [mon('t-onix', 'onix', 22), mon('t-meowth', 'meowth', 19), mon('t-gyarados', 'gyarados', 24), mon('t-geodude', 'geodude', 20), mon('t-ivysaur', 'ivysaur', 20)] },
};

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
  const phone = DEVICES[size] ? { ...DEVICES[size], deviceScaleFactor: 2 } : null;
  const [width, height] = phone ? [phone.width, phone.height] : size.split('x').map(Number);
  const name = `${stage}-${size}`;
  const check = (ok, what) => {
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${what}`);
    if (!ok) faults.push(`${name}: ${what}`);
  };
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  else await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  // One o'clock, whatever hour the machine is at: the vale through the arch is in the hour's light.
  const shift = ((13 - new Date().getHours() + 24) % 24) * 3600000;
  await page.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => { const D = Date; const shift = ${shift}; class F extends D { constructor(...a) { if (a.length === 0) { super(D.now() + shift); } else { super(...a); } } static now() { return D.now() + shift; } } window.Date = F; })()`,
  });
  const frames = (count) => page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`);
  const wait = (ms) => frames(Math.max(1, Math.round(ms / FRAME_MS)));
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  const shot = async (what) => {
    // A driver's key takes a phone out of touch play; a finger puts it back, as the phone would show it.
    if (phone) {
      await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
      await frames(2);
    }
    await page.screenshot(`${out}/${name}-${what}.png`);
  };
  const until = async (expression, what) => {
    for (let tries = 0; tries < 600; tries += 1) {
      if (await page.evaluate(expression)) return;
      await frames(3);
    }
    await page.screenshot(`${out}/${name}-stuck.png`);
    throw new Error(`never saw ${what}`);
  };
  const key = async (code) => {
    await page.keyDown(code);
    await frames(2);
    await page.keyUp(code);
    await frames(1);
  };
  const load = async () => {
    await page.send('Page.navigate', { url });
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
  };
  /** Stood at the station, facing it, with nothing left to be said. */
  const toTheStation = async () => {
    await load();
    await wait(600);
    await key('Space');
    await until(`${sceneIs('base')} && ${GAME}.scene.getScene('base').ready`, 'the harbour');
    await page.evaluate(`(${GAME}.scene.getScene('base').scene.restart({ room: 'raid-arena', at: { x: 45, y: 66 }, facing: 'up' }), 0)`);
    await frames(4);
    const free = `(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && !b.boxQuestion && !b.dialogBox?.visible; })()`;
    for (let guard = 0; guard < 120 && !(await page.evaluate(free)); guard += 1) {
      if (await base('b.dialogBox?.visible === true')) await key('Space');
      await wait(100);
    }
    await wait(600);
  };

  // A new game each time: the browser is the last one's too.
  await load();
  await page.evaluate('localStorage.clear()');
  await load();
  await wait(600);
  await key('Space');
  await until(sceneIs('base'), 'the harbour');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('squirtle') === true`, 'the starter');
  await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress;
    const { raids, missions, team, built } = ${JSON.stringify(SAVES[stage])};
    const ladder = ${JSON.stringify(MISSION_LADDER)};
    p.cloudEarned = missions; p.cloudLifted = missions;
    p.errands = [...(p.errands ?? []).filter((e) => !ladder.slice(0, missions).includes(e.id)), ...ladder.slice(0, missions).map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 1 })), { id: ladder[missions], status: 'started', found: 0, lossesHeard: 0 }];
    p.raidRecord = { 'greystone-vale': { deployed: raids, extracted: raids, wiped: 0 } };
    p.firstContractExtracted = true;
    p.pokedexOwned = [7, 16, 52];
    p.firstWordsHeard = [...new Set([...(p.firstWordsHeard ?? []), 'replay', 'rail', 'benchCatch', 'stakes'])];
    p.keysLearned = [...new Set([...(p.keysLearned ?? []), 'walk', 'rail'])];
    if (built) p.workshopUpgrades = [...new Set([...(p.workshopUpgrades ?? []), ...built])];
    Object.assign(save.stash.items, { potion: 5, 'poke-ball': 6, antidote: 2, 'oran-berry': 2 });
    const partner = save.stash.pokemon[0];
    for (const each of team) { save.stash.pokemon.push(each); save.stash.boxes?.[0]?.pokemonIds.push(each.id); }
    p.lastBench = [partner.id, ...team.map((each) => each.id)];
    p.benchKnown = p.lastBench;
    p.benchRaids = raids;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await toTheStation();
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
    const point = { x: Math.round(canvas.x + (target.x + target.width / 2) * canvas.by), y: Math.round(canvas.y + (target.y + target.height / 2) * canvas.by) };
    if (phone) {
      await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await frames(2);
      await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
      await frames(2);
      await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
    }
    await frames(1);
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
