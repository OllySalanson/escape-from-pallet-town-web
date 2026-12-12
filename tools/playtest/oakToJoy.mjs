// Home from the first raid, Oak takes the player to Nurse Joy, and her bag
// brought home is what breathes the square's cloud away (`src/game/base/oakEscort.ts`),
// played as a new player meets it: a first raid with Charmander hurt, out by
// the first open exit and home to THE RAID ARENA; out at its door, Oak's one
// line - where they are going - and he walks them there (the captain, 12 Dec
// 2026: "Oak should just walk you. You shouldn't have control over the keys"):
// down FOSSIL AVENUE to Joy at the cloud's edge, a step behind him, every key
// mashed against the walk and none of it steering; Joy seeing her bag; the cloud
// going up the avenue into the pit, the square grey, then waking from where she
// stands; walked in behind her through her door, and up to her counter on their
// own feet, the bag handed over and set down on it, the team on her machine, the
// Leftovers; out to Oak waiting at her door, who says who wants a word, and walks
// them on to the POLICEMAN, keys mashed against that walk too.
// Fails on any of it, with a picture of each, and
// lays the main ones side by side as a strip.
//
// With --before it plays the same raid on a build from before Oak took anybody
// anywhere, and photographs coming home and walking out.
//
//   node tools/playtest/oakToJoy.mjs <test-mode build url> <out dir> [--port=N] [--before]
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { followTheWay } from './followTheWay.mjs';

const args = process.argv.slice(2);
const [base, outDir] = args.filter((arg) => !arg.startsWith('--'));
const port = args.find((arg) => arg.startsWith('--port='))?.slice('--port='.length);
const before = args.includes('--before');
if (!base || !outDir) {
  throw new Error('usage: oakToJoy.mjs <test-mode build url> <out dir> [--port=N] [--before]');
}
mkdirSync(outDir, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const browser = port ? attachBrowser(Number(port), { window: PIXEL_WINDOW }) : await launchBrowser({ window: PIXEL_WINDOW });
const WORLD = `${GAME}.scene.getScene('world')`;
const BASE = `${GAME}.scene.getScene('base')`;
const DESCRIBE = `${GAME}.describe()`;
const page = await browser.openPage('about:blank');
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};
const strip = [];
try {
  const wait = (ms, frameMs = 100) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / frameMs))}, ${frameMs})`);
  const until = async (expression, what = expression, frameMs = 100) => {
    for (let i = 0; i < 600; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(frameMs, frameMs);
    }
    const scenes = await page.evaluate(`${GAME}.scene.getScenes(true).map((s) => s.scene.key).join(', ')`);
    await page.screenshot(join(outDir, 'never-saw.png'));
    throw new Error(`never saw ${what} (scenes: ${scenes}; ${join(outDir, 'never-saw.png')})`);
  };
  const press = async (code) => {
    await page.keyDown(code);
    await wait(60);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
    await wait(350);
  };
  const shot = async (name, inStrip = false) => {
    const path = join(outDir, `${name}.png`);
    await page.screenshot(path);
    console.log(`     ${path}`);
    if (inStrip) strip.push(path);
  };
  const saved = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}'))`);
  const box = () => page.evaluate(`${BASE}.dialogBox.visible ? ${BASE}.dialogBox.textObject.text : ''`);
  const readThrough = async () => {
    for (let i = 0; i < 60; i += 1) {
      const busy = await page.evaluate(`(() => { const w = ${DESCRIBE}.scene.world; return Boolean(w && (w.dialogue || w.choice || w.busy)); })()`);
      if (!busy) return;
      await press('Space');
      await wait(300);
    }
  };
  /** The line on screen once it has finished typing, after waiting for one to come up. */
  const nextLine = async (what) => {
    await until(`${BASE}.dialogBox.visible`, what);
    await wait(2500);
    return box();
  };
  const escort = () =>
    page.evaluate(`(() => { const b = ${BASE}; const e = b.escort; return {
      phase: e?.phase ?? null, tile: b.currentTile, facing: b.facing, room: b.place.room?.room?.id ?? null,
      oak: e?.oak ? { tile: e.oak.tile, standing: e.oak.standing, gone: e.oak.gone } : null,
      walkers: b.walkers.length, open: b.cloudOpen, frozen: b.cloud?.frozen ?? false, busy: b.cloud?.busy ?? false,
    }; })()`);

  // --- 1. A first raid, Charmander hurt, out by the first open exit ----------
  await page.send('Page.navigate', { url: url.toString() });
  // A new player: nothing left on this origin from a run before.
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate('localStorage.clear()');
  await page.send('Page.reload', {});
  await deploy(page, url.toString(), { press, click, until, wait, paused: true, starter: 'Charmander', hp: 7 });
  await until(sceneIs('world'), 'the raid');
  // The harbour as a new player left it: every bank still under the cloud.
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); delete save.raidProgress.cloudEarned; delete save.raidProgress.cloudLifted; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await wait(1500);
  await readThrough();
  const out = await page.evaluate(`(() => { const w = ${WORLD}; const point = w.extractionPointsForCurrentMap().find((p) => w.isExtractionOpen(p)); if (!point) return null; w.extractThrough(point); return point.label; })()`);
  check(out !== null, `out of the raid by ${out}`);
  await until(`Boolean(document.querySelector('[data-continue]'))`, 'the result');
  // Her MEDICINE BAG came home in the pack, which is what earns the square
  // (`withMissionPiecesEarned`): only a mission brought home lifts cloud.
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    const p = save.raidProgress;
    p.errands = (p.errands ?? []).filter((e) => e.id !== 'medicine-bag');
    p.errands.push({ id: 'medicine-bag', status: 'started', found: 1, lossesHeard: 0 });
    p.cloudEarned = 1;
    delete p.cloudLifted;
    save.stash.items['medicine-bag'] = 1;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  const home = await saved();
  check(home.raidProgress.cloudEarned === 1 && !home.raidProgress.cloudLifted, 'the bag home earns the square, and nobody has watched it go yet');

  // --- 2. Home: the hall says its piece, and out at the door Oak says his one line ---
  // The card has to have arrived before it takes a press, as a player's would.
  await wait(2000);
  await press('Enter');
  await until(`${GAME}.scene.isActive('base') && ${BASE}.ready`, 'the hall');
  if (before) {
    for (let i = 0; i < 12; i += 1) {
      const line = await box();
      if (line) {
        await wait(2500);
        await shot(`before-${i + 1}-said`);
        await press('Space');
      }
      await wait(1500);
    }
    await shot('before-hall');
    await page.evaluate(`(() => { const b = ${BASE}; b.leaveRoom(b.place.room.room); })()`);
    await until(`${GAME}.scene.isActive('base') && ${BASE}.ready && !${BASE}.place.room`, 'the yard');
    for (const [ms, name] of [[900, 'before-out-the-door'], [2200, 'before-the-breath'], [3000, 'before-grey']]) {
      await wait(ms);
      await shot(name);
    }
  } else {
    const inBase = (expression) => page.evaluate(`(() => { const b = ${BASE}; return ${expression}; })()`);
    // Walked by Oak (or in after Joy) until \`done\`: an arrow held against the walk every
    // frame, and any step that was not onto the next tile of the trail is kept as steered.
    const WALKED = `(() => { const b = ${BASE}; const trail = b.onOaksWalk?.()?.trail ?? b.toJoysDoor?.trail ?? null;
      return { room: b.place.room?.room?.id ?? null, tile: { ...b.currentTile }, to: b.targetTile ? { ...b.targetTile } : null, next: trail?.[0] ? { ...trail[0] } : null, oak: b.escort?.oak?.tile ?? null }; })()`;
    const AGAINST = ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'];
    const beWalked = async (what, done, each = async () => {}) => {
      const steered = [];
      const trail = [];
      for (let frame = 0; frame < 1200; frame += 1) {
        if (await page.evaluate(done)) return { steered, trail, there: true };
        const was = await page.evaluate(WALKED);
        // Held only while there is walk left: once the trail is walked, a key is theirs again.
        const key = was.next || was.to ? AGAINST[frame % AGAINST.length] : null;
        if (key) await page.keyDown(key);
        await wait(50, 50);
        if (key) await page.keyUp(key);
        const now = await page.evaluate(WALKED);
        const moved = now.to ?? now.tile;
        // Through a door the tiles are another room's: the walk ended in it.
        if (now.room === was.room && ![was.to ?? was.tile, was.next].some((tile) => tile && tile.x === moved.x && tile.y === moved.y)) steered.push({ key, was, now });
        trail.push({ player: now.tile, oak: now.oak });
        await each(frame);
      }
      return { steered, trail, there: false, what };
    };
    let said = '';
    for (let i = 0; i < 40 && !said.includes('to JOY!'); i += 1) {
      said = await nextLine('something said home');
      if (!said.includes('to JOY!')) {
        await press('Space');
      }
    }
    await shot('1-oak-at-the-door', true);
    check(/^OAK: "Let's get CHARMANDER to JOY!"$/.test(said), `Oak says where they are going (${said})`);
    check(await inBase(`!b.place.room && b.escort?.oak != null`), 'he says it out at THE RAID ARENA\'s door, beside them, not at the rail');

    // --- 3. Walked to Joy, every key mashed against it ------------------------
    await press('Space');
    await until(`Boolean(${BASE}.onOaksWalk()?.trail)`, 'Oak walking them', 50);
    let at = await escort();
    check(at.oak !== null && at.open === 0, `out in the yard with Oak, the square still under cloud (${JSON.stringify(at)})`);
    check(await inBase(`b.watchingABeat && b.walkingWithOak() === null && !(b.yardWayMark?.spot.x === b.escort.spot?.x && b.yardWayMark?.spot.y === b.escort.spot?.y)`), 'Oak walks them: no floor arrow where they are going, nothing of theirs to steer');
    await shot('2-out-the-door', true);
    let shots = 0;
    const toJoy = await beWalked('to Joy', `${BASE}.escort?.phase !== 'walking'`, async (frame) => {
      if (frame === 14 || frame === 30) {
        shots += 1;
        await shot(`3-down-the-avenue-${shots}`, shots === 1);
      }
    });
    check(toJoy.there, `walked down the avenue to her (${toJoy.trail.length} frames)`);
    check(toJoy.steered.length === 0, `no key steered them off his walk (${JSON.stringify(toJoy.steered.slice(0, 3))})`);
    check(toJoy.trail.every(({ player, oak }) => !oak || player.x !== oak.x || player.y !== oak.y), 'the player never stands where Oak is');
    await until(`${BASE}.escort?.phase !== 'walking'`, 'Oak beside them before her', 50);
    at = await escort();
    check(at.phase === 'talking' && at.tile.x === 26 && at.tile.y === 34 && at.facing === 'down', `at Joy, before her (${JSON.stringify(at)})`);
    const partner = await page.evaluate(`${BASE}.partner?.place.tile ?? null`);
    check(
      at.oak?.standing && at.oak.tile.y === 34 && partner?.y === 34 && Math.abs(partner.x - 26) === 1 && at.oak.tile.x - partner.x === partner.x - 26,
      `in a line before her: the player, CHARMANDER at their heel, and Oak (${JSON.stringify({ oak: at.oak, partner })})`,
    );

    // --- 4. Joy sees her bag, and the cloud goes ------------------------------
    const hurt = JSON.stringify(await page.evaluate(`${BASE}.saveManager.load().stash.listPokemon().map((stored) => [stored.pokemon.currentHp, stored.pokemon.maxHp])`));
    const sees = await nextLine('Joy seeing her bag');
    await shot('4-joy-sees-her-bag', true);
    check(sees === 'JOY: "Oh, thank you - my MEDICINE BAG!"', `Joy sees her bag on the road (${sees})`);
    await press('Space');
    await until(`${BASE}.cloud?.busy === true`, 'the breath');
    await wait(1300);
    await shot('5-the-breath', true);
    await until(`${BASE}.cloud?.frozen === true`, 'the grey square');
    await shot('6-grey');
    await until(`${BASE}.escort?.phase === 'flash' && ${BASE}.cloud?.frozen === false`, 'the flash from Joy');
    await wait(300);
    await shot('7-the-flash', true);
    check((await saved()).raidProgress.cloudLifted === 1, 'the save has watched the square go');

    // --- 5. In behind her, to her counter --------------------------------------
    const come = await nextLine('Joy taking them in');
    check(come === 'JOY: "Come with me!"', `she takes them in (${come})`);
    await press('Space');
    await wait(1200);
    await shot('8-behind-her', true);
    // Walked in after her, keys mashed against it, and then the tile before her counter on their own feet.
    check(await inBase(`b.followingJoyIn !== null && b.toJoysDoor?.oak != null && !b.toJoysDoor.trail.some((tile) => b.yardWayMark?.spot.x === tile.x && b.yardWayMark?.spot.y === tile.y)`), 'she walks them in after her: no floor arrow on her doorstep');
    const inAfterHer = await beWalked('in after her', `${BASE}.place.room?.room?.id === 'pokemon-centre'`);
    check(inAfterHer.there && inAfterHer.steered.length === 0, `walked in after her, no key steering it (${JSON.stringify(inAfterHer.steered.slice(0, 3))})`);
    await until(`${BASE}.ready && ${BASE}.joysBagWaits === true`, 'her counter shown');
    check(await inBase(`b.yardWayMark !== null && !b.atJoysCounter`), 'inside, they walk up to her counter themselves, shown it by the floor arrow');
    await followTheWay(page, { base: inBase, advance: () => wait(50, 50) });
    const handed = await nextLine('the bag handed over');
    check(handed === 'You handed over the MEDICINE BAG.', `at her counter, the bag is handed over (${handed})`);
    check((await saved()).raidProgress.errands?.find((errand) => errand.id === 'medicine-bag')?.status === 'completed', 'and the favour is done');
    await press('Space');
    await wait(900);
    await shot('9-the-bag-on-her-counter', true);
    const takes = await nextLine('Joy taking them for her machine');
    check(/^JOY: "I'll take (CHARMANDER|your Pokémon) for a moment\."$/.test(takes), `she takes them for her machine (${takes})`);
    await press('Space');
    await wait(1200);
    await shot('10-on-her-machine', true);
    const done = await nextLine('Joy saying it is done');
    const healed = await page.evaluate(`${BASE}.saveManager.load().stash.listPokemon().map((stored) => [stored.pokemon.currentHp, stored.pokemon.maxHp])`);
    check(healed.every(([hp, max]) => hp === max), `the team is healed, for nothing (${JSON.stringify(healed)}, home on ${hurt})`);
    check(done === 'JOY: "We\'ve restored your Pokémon to full health."', `as FireRed's Joy says it (${done})`);
    const given = [];
    for (let i = 0; i < 4 && (await box()); i += 1) {
      await press('Space');
      await wait(2500);
      const line = await box();
      if (line) given.push(line);
    }
    await shot('11-leftovers', true);
    // Put on the partner as she hands them back (`ErrandReward.putOnThePartner`), else into the vault.
    const onThePartner = given.some((line) => /^JOY: "Here - LEFTOVERS for .+ to hold!"$/.test(line));
    const held = await page.evaluate(`${BASE}.saveManager.load().stash.listPokemon().some((stored) => stored.pokemon.heldItemId === 'leftovers')`);
    check((onThePartner && held) || given.includes('You received LEFTOVERS.'), `and she gives them the Leftovers (${JSON.stringify(given)}${onThePartner ? `, held: ${held}` : ''})`);

    // --- 6. Out to Oak, who walks them on ---------------------------------------
    await until(`!${BASE}.dialogBox.visible && !${BASE}.atJoysCounter`, 'the player their own again');
    await page.evaluate(`(() => { const b = ${BASE}; b.leaveRoom(b.place.room.room); })()`);
    const on = await nextLine('Oak at her door');
    await shot('12-oak-at-her-door', true);
    check(on === 'OAK: "The POLICEMAN wants a word. This way!"', `Oak waited at her door, and walks them on (${on})`);

    // --- 7. Walked on to the POLICEMAN, every key mashed against it ---------
    await press('Space');
    await until(`Boolean(${BASE}.onOaksWalk()?.trail)`, 'the walk on', 50);
    let shotOn = false;
    const toHim = await beWalked('on to the POLICEMAN', `${BASE}.escort?.phase !== 'walking'`, async (frame) => {
      if (frame === 20 && !shotOn) {
        shotOn = true;
        await shot('13-walked-on', true);
      }
    });
    check(toHim.there && toHim.steered.length === 0, `walked on to the POLICEMAN, no key steering it (${JSON.stringify(toHim.steered.slice(0, 3))})`);
    await shot('14-at-the-policeman', true);
    const asks = await nextLine('the POLICEMAN');
    check(/^POLICEMAN: /.test(asks), `and there, the POLICEMAN says what he wants (${asks})`);
  }
} finally {
  await browser.close();
}
if (strip.length > 0) {
  // Eight pictures side by side, four to a row, at half size: the clip as one picture.
  const made = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      ...strip.flatMap((path) => ['-i', path]),
      '-filter_complex',
      `${strip.map((_, index) => `[${index}]scale=iw/2:ih/2:flags=neighbor[s${index}]`).join(';')};${strip.map((_, index) => `[s${index}]`).join('')}xstack=inputs=${strip.length}:layout=${strip
        .map((_, index) => {
          const across = index % 4 === 0 ? '0' : Array.from({ length: index % 4 }, () => 'w0').join('+');
          const down = index < 4 ? '0' : Array.from({ length: Math.floor(index / 4) }, () => 'h0').join('+');
          return `${across}_${down}`;
        })
        .join('|')}:fill=black`,
      join(outDir, 'strip.png'),
    ],
    { stdio: 'inherit' },
  );
  console.log(made.status === 0 ? `     ${join(outDir, 'strip.png')}` : 'the strip was not made');
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
