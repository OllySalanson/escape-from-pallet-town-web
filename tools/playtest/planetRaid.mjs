// What every driver of a mission TEAM PLANET turn up on shares: the raid out for
// that mission, the same one every time for a `seed`, on paused and stepped
// frames with real keys; a walk to a tile as somebody with eyes takes it; and
// reading what is said, and fighting what fights, on the way.
//
//   const raid = await planetRaid({ url, out, mission: 6, seed: 5, phone: 'small' });
//   try { await raid.walkTo(raid.goal); await raid.shoot('had'); } finally { await raid.close(); }
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { deploy, GAME, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

export const FRAME_MS = 1000 / 60;
/** How many tiles from where it is going a walk is still drawn a frame at a time. */
const FAR_OFF = 12;
export const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
export const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/** The command line every one of them takes: the build, where the pictures go, and `--name=value`s. */
export function planetArgs(usage) {
  const args = process.argv.slice(2);
  const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  const list = (name) => (option(name) ?? '').split(',').filter(Boolean);
  const [url, out = 'planet'] = args.filter((arg) => !arg.startsWith('--'));
  if (!url) {
    console.error(`usage: ${usage}`);
    process.exit(2);
  }
  return { option, flag: (name) => args.includes(`--${name}`), raid: { url, out, logic: args.includes('--logic'), still: args.includes('--still'), seed: option('seed'), level: Number(option('level') ?? '5'), window: option('window'), phone: option('phone'), team: list('team'), resting: list('resting'), lead: option('lead') } };
}

/** @param {{url: string, out: string, mission: number, seed?: string|number, level?: number, window?: string, phone?: string, logic?: boolean, still?: boolean, owned?: number[], team?: string[], resting?: string[], lead?: string, supplies?: string[]}} options `team` and `lead` go on the raid and `resting` stay at home, as `deploy.mjs` has them, and `supplies` go in the bag (`great-ball:8`); `reached` are the landings they have come down on before, and `owned` are the Pokédex numbers the save has caught: with none, a raid's first-catch lesson comes before its way home; `logic` draws nothing in colour and takes no pictures; `still` is a player who asks for less motion */
export async function planetRaid({ url, out, mission, seed, level = 5, window: size = '1280x720', phone: phoneName, logic = false, still = false, owned, team = [], resting = [], lead, supplies = [], reached = [] }) {
  const phone = phoneName ? DEVICES[phoneName] : undefined;
  const [width, height] = phone ? [phone.width, phone.height] : size.split('x').map(Number);
  mkdirSync(out, { recursive: true });
  const browser = await launchBrowser({ window: { width, height } });
  try {
    const page = await browser.openPage('about:blank');
    if (phone) await emulateDevice(page, phone);
    if (still) await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const frames = (count) => page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`);
    const wait = (ms) => frames(Math.max(1, Math.round(ms / FRAME_MS)));
    const press = async (code) => {
      await page.keyDown(code);
      await wait(60);
      await page.keyUp(code);
    };
    const until = async (expression, what = expression) => {
      for (let guard = 0; guard < 600; guard += 1) {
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
    const world = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('world'); return ${expression}; })()`);
    const battle = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('battle'); return ${expression}; })()`);
    const shoot = async (name) => {
      if (logic) return;
      if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
      await page.screenshot(join(out, `${name}.png`));
    };
    const address = new URL(url);
    address.searchParams.set('testmode', logic ? '1' : 'pixels');
    if (seed !== undefined) {
      // A raid's seed is one 32-bit number out of the browser (`HubScene.startRun`).
      await page.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `{ const real = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (into) => { real(into); if (into instanceof Uint32Array && into.length === 1) into[0] = ${Number(seed)}; return into; }; }`,
      });
    }
    await page.send('Page.navigate', { url: address.href });
    await deploy(page, address.href, { press, click, until, wait, paused: true, missions: mission - 1, raids: mission - 1, level, team, resting, stash: supplies, pack: supplies, reached, ...(lead ? { lead } : {}), ...(owned ? { owned } : {}) });
    await until(`${sceneIs('world')} && !${GAME}.scene.getScene('world').arrival`, 'the raid');
    const goal = await world(`(() => { const at = b.guidedMissionWhere(); return at ? { x: at.x, y: at.y } : null; })()`);
    if (!goal) throw new Error('the raid is out for nothing');
    let held = null;
    const hold = async (next) => {
      if (held === next) return;
      if (held) await page.keyUp(KEY[held]);
      held = next;
      if (next) await page.keyDown(KEY[next]);
    };
    /**
     * One look at the raid, and the next step towards `to` as somebody with eyes
     * takes it: round whatever stands in the way, round the tall grass while there
     * is another way, and never over `keepOff`. The walk is worked out once and
     * kept until something is stood in it.
     */
    const look = (to, keepOff = []) =>
      world(`(() => {
        if (!b.sys.isActive()) return { fight: true };
        const at = b.currentTile, key = (x, y) => x + ',' + y;
        // The way on is from the tile the step under way ends at: a key still down there is one step past the corner.
        const from = b.targetTile ?? at;
        const seen = { at: { x: at.x, y: at.y }, away: Math.hypot(at.x - ${to.x}, at.y - ${to.y}), box: b.dialogBox.visible ? b.dialogBox.shownText : null, scene: Boolean(b.cutscene), theirs: b.pendingTrainerBattle?.trainer.id.startsWith('planet-') === true, ran: b.runSession.planetSeen === true, clock: b.runSession.manager.snapshot().remainingMs };
        if (from.x === ${to.x} && from.y === ${to.y}) return { ...seen, way: null };
        const steps = ${JSON.stringify(STEP)};
        const shut = (x, y) => b.collisionData[y]?.[x] !== false || b.isBlocked({ x, y });
        const known = window.standoffWalk?.to === '${to.x},${to.y}' ? window.standoffWalk.ways : null;
        const next = known?.get(key(from.x, from.y));
        if (next && !shut(from.x + steps[next][0], from.y + steps[next][1])) return { ...seen, way: next };
        // Grown from where it is going, dearest last, so every tile of it knows its own next step.
        const off = new Set(${JSON.stringify(keepOff)}), ways = new Map([['${to.x},${to.y}', null]]), done = new Set(), rings = [[[${to.x}, ${to.y}]]];
        for (let cost = 0; cost < rings.length; cost += 1) {
          for (const [x, y] of rings[cost] ?? []) {
            if (done.has(key(x, y))) continue;
            done.add(key(x, y));
            const price = b.currentMap.tallGrass?.[y]?.[x] ? 12 : 1;
            for (const [name, [dx, dy]] of Object.entries(steps)) {
              const before = [x - dx, y - dy], id = key(...before);
              if (done.has(id) || off.has(id) || (shut(...before) && !(before[0] === from.x && before[1] === from.y))) continue;
              const best = ways.get(id + '$') ?? Infinity;
              if (cost + price >= best) continue;
              ways.set(id + '$', cost + price);
              ways.set(id, name);
              (rings[cost + price] ??= []).push(before);
            }
          }
        }
        window.standoffWalk = { to: '${to.x},${to.y}', ways };
        const way = ways.get(key(from.x, from.y)) ?? null;
        return { ...seen, way, stuck: way === null };
      })()`);
    const readOn = async () => {
      await hold(null);
      for (let guard = 0; guard < 20 && (await page.evaluate(`${sceneIs('world')} && ${GAME}.scene.getScene('world').dialogBox.visible`)); guard += 1) {
        for (let typing = 0; typing < 40 && (await world('b.dialogBox.isCurrentMessageComplete === false')); typing += 1) await wait(50);
        console.log(`the raid says: ${await world('b.dialogBox.shownText')}`);
        await press('Space');
        await wait(100);
      }
    };
    /** Fights with whichever move hits hardest, or until nothing is left standing, reading everything on the way. */
    const fight = async (lose, theirs = true) => {
      await hold(null);
      await until(`${sceneIs('battle')} && Boolean(${GAME}.scene.getScene('battle').state)`, 'the fight');
      await wait(900);
      if (theirs) await shoot('fight-1-challenge');
      else console.log('somebody else on the way fights the player');
      let said = '';
      let beaten = false;
      let shown = !theirs;
      for (let guard = 0; guard < 900 && (await page.evaluate(sceneIs('battle'))); guard += 1) {
        const now = await battle(`({ mode: b.mode, text: b.dialog.visible ? b.dialog.shownText ?? '' : '', whole: b.dialog.isCurrentMessageComplete !== false, outcome: b.state.outcome })`);
        if (now.whole && now.text && now.text !== said) {
          said = now.text;
          console.log(`  ${said.replaceAll('\n', ' ')}`);
        }
        if (now.mode === 'main' && !shown) {
          shown = true;
          await shoot('fight-2-meowth');
        }
        if (!beaten && now.outcome === 'victory' && /our (only|NEW) .*MEOWTH/i.test(now.text)) {
          beaten = true;
          await wait(900);
          await shoot('fight-3-beaten');
        }
        // One HP left, and a MEOWTH there is no getting through, until it is over.
        if (lose && now.mode === 'main') await battle('(b.state = { ...b.state, player: { ...b.state.player, currentHp: Math.min(1, b.state.player.currentHp) }, enemy: { ...b.state.enemy, currentHp: b.state.enemy.pokemon.maxHp } }) && true');
        if (now.mode === 'moves') {
          const { at, best } = await battle(`(() => { const moves = b.describeForTest().moves.map((move) => (move.pp > 0 ? move.power ?? 0 : -1));
            return { at: b.selectedCommand, best: moves.indexOf(Math.max(...moves)) }; })()`);
          if (at !== best) {
            await press(at % 2 === best % 2 ? (best > at ? 'ArrowDown' : 'ArrowUp') : best % 2 ? 'ArrowRight' : 'ArrowLeft');
            await wait(110);
            continue;
          }
        }
        await press('Space');
        await wait(110);
      }
      if (!theirs) {
        // Lost on the way there, which is the raid over and nothing to do with TEAM PLANET.
        if (/^Your [^]*fainted/.test(said) || (await page.evaluate(sceneIs('hub')))) throw new Error('the fight on the way was lost: try another --seed or a higher --level');
        await until(sceneIs('world'), 'the raid again');
        await wait(400);
      }
    };

    /** Walks there, reading and fighting whatever stops it, and calls `each` with every look on the way. Returns the last look. */
    const walkTo = async (to, { keepOff = [], near = 0, each = async () => {} } = {}) => {
      let now = await look(to, keepOff);
      let [stoodAt, stoodFor] = ['', 0];
      for (let guard = 0; guard < 4000 && !(now.away <= near); guard += 1) {
        // A key held through a screen opening over the raid (the map, at a shrine) is spent, and has to be let go of and pressed again.
        const tile = now.at ? `${now.at.x},${now.at.y}` : '';
        stoodFor = tile && tile === stoodAt ? stoodFor + 1 : 0;
        stoodAt = tile;
        if (stoodFor === 20) {
          stoodFor = 0;
          await hold(null);
          await frames(2);
        }
        if (now.fight) await fight(false, false);
        // Somebody else's scene may have the lane to itself for a moment.
        if (now.stuck && !now.scene) throw new Error(`there is no way to ${to.x},${to.y}`);
        if (now.box) await readOn();
        else await hold(now.fight ? null : (now.way ?? null));
        // A long way off there is nothing to look at yet, and drawing it is what a walk costs: the same time in one frame.
        if (now.away > near + FAR_OFF) await page.evaluate(`${GAME}.stepFrames(1, ${FRAME_MS * 3})`);
        else await frames(3);
        now = await look(to, keepOff);
        if (guard % 400 === 399 && now.at) console.log(`still on the way: at ${now.at.x},${now.at.y}, ${Math.round(now.away)} tiles off, going ${now.way ?? 'nowhere'}${now.box ? ', reading' : ''}${now.scene ? ', watching' : ''}`);
        await each(now);
      }
      await hold(null);
      return now;
    };
    /** Closes the page and opens it again, as a player's own browser would, and goes on with the raid. */
    const reload = async () => {
      await page.send('Page.navigate', { url: 'about:blank' });
      await page.send('Page.navigate', { url: address.href });
      await new Promise((resolve) => setTimeout(resolve, 6000));
      await page.evaluate(`${GAME}.pauseLoop?.()`);
      for (let guard = 0; guard < 80 && !(await page.evaluate(sceneIs('world'))); guard += 1) {
        await press('Space');
        await wait(300);
      }
      await until(`${sceneIs('world')} && !${GAME}.scene.getScene('world').arrival`, 'the raid again');
      await wait(600);
    };
    /**
     * As a player's own machine plays it, nothing stepped: the raid's `view` of TEAM
     * PLANET from it starting to play to it being over, how long that takes and what
     * drawing it costs. The loop is stopped again after.
     */
    const atRealSpeed = async (view) => {
      const run = await page.evaluate(`new Promise((done) => {
        const b = ${GAME}.scene.getScene('world'), show = b.${view}, real = show.update.bind(show), costs = [], gaps = [];
        show.update = (...all) => { const from = performance.now(); real(...all); if (show.playing) costs.push(performance.now() - from); };
        const asked = performance.now();
        let last = asked, began = show.playing ? asked : 0;
        const each = (now) => {
          if (show.playing) began ||= now;
          if (began) gaps.push(now - last);
          last = now;
          if ((!began || show.playing) && now - asked < 25000) requestAnimationFrame(each);
          else { ${GAME}.pauseLoop(); costs.sort((a, c) => a - c); gaps.sort((a, c) => a - c); done({ tookMs: Math.round(now - began), over: began > 0 && !show.playing, frames: gaps.length, usualGapMs: +(gaps[gaps.length >> 1] ?? 0).toFixed(1), usualCostMs: +(costs[costs.length >> 1] ?? 0).toFixed(2), dearestCostMs: +(costs.at(-1) ?? 0).toFixed(2) }); }
        };
        ${GAME}.resumeLoop();
        requestAnimationFrame(each);
      })`);
      console.log(`at real speed: ${JSON.stringify(run)}`);
      return run;
    };
    return { page, goal, frames, wait, press, until, world, battle, shoot, look, hold, readOn, fight, walkTo, reload, atRealSpeed, close: () => browser.close() };
  } catch (error) {
    await browser.close();
    throw error;
  }
}
