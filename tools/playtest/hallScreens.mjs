// What the three screens the player gets ready on - TEAM, BAG and RESCUE - are
// stood at with: a save, a window or a phone, and the kit room of THE RAID
// ARENA's hall. `rescue.mjs`, `bag.mjs` and `team.mjs` each open one of them from here, and
// `workshop.mjs` BROCK'S WORKSHOP from his room.
import { GAME, MISSION_LADDER, SAVE_KEY, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

export const FRAME_MS = 1000 / 60;
/** The least a thing to press may be across under a finger, in CSS pixels. */
export const FINGERTIP = 44;

export const mon = (id, speciesId, level, hp = 9999, heldItemId = null) => ({ id, pokemon: { speciesId, level, currentHp: hp, xp: 0, moves: [], pendingMoves: [], primaryStatus: null, heldItemId } });
/** A partner alone; the first friend there has ever been; two friends who have not evolved; six with one that is too big; six with THE SECOND LOCKER built. */
export const SAVES = {
  lone: { raids: 2, missions: 2, team: [] },
  second: { raids: 2, missions: 2, team: [mon('t-pidgey', 'pidgey', 6)], arrives: true },
  third: { raids: 2, missions: 2, team: [mon('t-pidgey', 'pidgey', 6), mon('t-meowth', 'meowth', 6)] },
  twentieth: { raids: 19, missions: 10, team: [mon('t-pidgeotto', 'pidgeotto', 22), mon('t-meowth', 'meowth', 19), mon('t-pikachu', 'pikachu', 21), mon('t-geodude', 'geodude', 20), mon('t-oddish', 'oddish', 17)] },
  full: { raids: 19, missions: 10, built: ['secure-locker-1', 'secure-locker-2'], team: [mon('t-onix', 'onix', 22), mon('t-meowth', 'meowth', 19), mon('t-gyarados', 'gyarados', 24), mon('t-geodude', 'geodude', 20), mon('t-ivysaur', 'ivysaur', 20)] },
};

/**
 * A new page with a new game in it, the save of `stage` put in, stood in the
 * kit room with nothing left to be said - and the hands to play it with. The
 * loop is paused: everything moves by `frames`. `at` is the tile to stand on,
 * RESCUE's station unless it says otherwise, `room` the room it is in, and `home`
 * is who is kept besides the team.
 */
export async function standInTheHall(browser, { url, out, stage, size, faults, items = {}, name: called = stage, at = { x: 45, y: 66 }, room = 'raid-arena', save = {}, home = [], hour = 13 }) {
  const phone = DEVICES[size] ? { ...DEVICES[size], deviceScaleFactor: 2 } : null;
  const [width, height] = phone ? [phone.width, phone.height] : size.split('x').map(Number);
  const name = `${called}-${size}`;
  const check = (ok, what) => {
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${what}`);
    if (!ok) faults.push(`${name}: ${what}`);
  };
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  else await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  // One o'clock unless it is asked for, whatever hour the machine is at: the vale through the arch is in the hour's light.
  const shift = ((hour - new Date().getHours() + 24) % 24) * 3600000;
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
    await page.evaluate(`(${GAME}.scene.getScene('base').scene.restart({ room: '${room}', at: ${JSON.stringify(at)}, facing: 'up' }), 0)`);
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
    const { raids, missions, team, built, arrives } = ${JSON.stringify(SAVES[stage])};
    const ladder = ${JSON.stringify(MISSION_LADDER)};
    p.cloudEarned = missions; p.cloudLifted = missions;
    p.errands = [...(p.errands ?? []).filter((e) => !ladder.slice(0, missions).includes(e.id)), ...ladder.slice(0, missions).map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 1 })), { id: ladder[missions], status: 'started', found: 0, lossesHeard: 0, told: true }];
    p.raidRecord = { 'greystone-vale': { deployed: raids, extracted: raids, wiped: 0 } };
    p.firstContractExtracted = true;
    p.pokedexOwned = [7, 16, 52];
    p.firstWordsHeard = [...new Set([...(p.firstWordsHeard ?? []), 'replay', 'rail', 'benchCatch', 'stakes'])];
    p.keysLearned = [...new Set([...(p.keysLearned ?? []), 'walk', 'rail', ...(team.length > 0 && !arrives ? ['rescue'] : [])])];
    if (built) p.workshopUpgrades = [...new Set([...(p.workshopUpgrades ?? []), ...built])];
    Object.assign(save.stash.items, { potion: 5, 'poke-ball': 6, antidote: 2, 'oran-berry': 2, ...${JSON.stringify(items)} });
    Object.assign(p, ${JSON.stringify(save)});
    const partner = save.stash.pokemon[0];
    for (const each of [...team, ...${JSON.stringify(home)}]) { save.stash.pokemon.push(each); save.stash.boxes?.[0]?.pokemonIds.push(each.id); }
    p.lastBench = [partner.id, ...team.map((each) => each.id)];
    p.benchKnown = p.lastBench;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await toTheStation();
  const press = async (x, y) => {
    const point = { x: Math.round(x), y: Math.round(y) };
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
  const real = (ms) => page.evaluate(`new Promise((done) => setTimeout(done, ${ms}))`);
  /** Opens something by its key - on a phone by a finger on the pad's own, because a driver's key takes a phone out of touch play. */
  const openBy = async (code) => {
    if (!phone) {
      await key(code);
      return;
    }
    const at = () => page.evaluate(`(() => { const el = [...document.querySelectorAll('.touch-pad [data-key="${code}"]')].find((each) => each.offsetParent !== null); const r = el?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`);
    // The pad lays itself out again as a screen gives the phone back: pressed once it has come to rest.
    let chip = null;
    for (let still = 0, guard = 0; still < 3 && guard < 40; guard += 1) {
      const now = await at();
      still = now && String(now) === String(chip) ? still + 1 : 0;
      chip = now;
      await real(80);
      await frames(1);
    }
    if (!chip) throw new Error(`no ${code} on the pad`);
    await press(...chip);
    await frames(3);
  };
  /**
   * A mouse that rests on one thing in the room and then goes to the big button
   * over whatever is between: it has to be about the same thing when it gets
   * there. From whichever of them has the most between it and the button.
   */
  const crossToTheButton = async (screen) => {
    const way = await page.evaluate(`(() => {
      const middle = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
      const room = document.querySelector('.is-kit .kit-room');
      const to = middle(room.querySelector('.kit-foot .kit-press'));
      const all = [...room.querySelectorAll('[data-shows], [data-focus], button')].filter((el) => !el.closest('.kit-foot, .kit-close') && el.getBoundingClientRect().width > 0);
      const at = ({ x, y }) => all.find((el) => el === document.elementFromPoint(x, y)?.closest('[data-shows], [data-focus], button'));
      return all.filter((el) => at(middle(el)) === el).map((el) => {
        const from = middle(el);
        const points = Array.from({ length: 14 }, (_, step) => ({ x: from.x + ((to.x - from.x) * (step + 1)) / 14, y: from.y + ((to.y - from.y) * (step + 1)) / 14 }));
        return { from, points, crossed: new Set(points.map(at).filter((each) => each && each !== el)).size };
      }).sort((a, b) => b.crossed - a.crossed)[0] ?? null;
    })()`);
    if (!way || way.crossed === 0) {
      check(true, `${screen}: nothing lies between a thing and the big button`);
      return;
    }
    const about = () => page.evaluate(`document.querySelector('.is-kit .kit-foot').textContent.trim()`);
    const move = ({ x, y }) => page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.round(x), y: Math.round(y) });
    await move(way.from);
    await real(400);
    await frames(2);
    const rested = await about();
    for (const point of way.points) await move(point);
    await real(400);
    await frames(2);
    const arrived = await about();
    check(arrived === rested, `${screen}: a mouse crosses ${way.crossed} on its way to the big button, which is still about ${rested}${arrived === rested ? '' : ` (${arrived})`}`);
  };
  return { page, phone, name, frames, wait, real, base, shot, until, key, check, press, openBy, toTheStation, crossToTheButton };
}
