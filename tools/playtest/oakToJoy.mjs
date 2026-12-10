// Home from the first raid, Oak takes the player to Nurse Joy, and her bag
// brought home is what breathes the square's cloud away (`src/game/base/oakEscort.ts`),
// played as a new player meets it: a first raid with Charmander hurt, out by
// the first open exit and home to THE RAID ARENA; out at its door, Oak's one
// line - where they are going - and the yard theirs: Joy waiting by the
// floor arrow at the cloud's edge, down FOSSIL AVENUE to her on their own feet,
// Oak coming along and never ahead of them; Joy seeing her bag; the cloud going up
// the avenue into the pit, the square grey, then waking from where she stands;
// in behind her through her door, the bag handed over and set down on her
// counter, the team on her machine, the Leftovers; out to Oak waiting at her
// door, who says who wants a word; and back into her Center on the way, a door
// open as any is, and out to Oak waiting by the POLICEMAN by the floor arrow.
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
import { WAY_TILE, followTheWay } from './followTheWay.mjs';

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

    // --- 3. The yard theirs: Joy by the floor arrow, and Oak coming along ----
    await press('Space');
    await until(`${BASE}.walkingWithOak() !== null`, 'the yard theirs', 50);
    let at = await escort();
    check(at.oak !== null && at.open === 0, `out in the yard with Oak, the square still under cloud (${JSON.stringify(at)})`);
    check(await inBase(`!b.watchingABeat`), 'the yard is theirs: its lists live, nobody walking them');
    await shot('2-out-the-door', true);
    const way = await inBase(WAY_TILE);
    check(way?.x === 26 && way?.y === 34, `they walk to Joy themselves, the floor arrow on the tile before her (${JSON.stringify(way)})`);
    const trail = [];
    let steps = 0;
    let shots = 0;
    const walked = await followTheWay(page, {
      base: inBase,
      advance: async () => {
        await wait(50, 50);
        at = await escort();
        trail.push({ player: at.tile, oak: at.oak?.tile });
        steps += 1;
        if (steps === 14 || steps === 30) {
          shots += 1;
          await shot(`3-down-the-avenue-${shots}`, shots === 1);
        }
      },
    });
    check(walked.ended !== 'stuck', `down the avenue on their own keys (${walked.ended}, ${walked.keys} keys)`);
    if (walked.ended === 'stuck') {
      // What holds the way, term by term of the scene's own isBlocked, so a stuck walk says why.
      const why = await inBase(`(() => { const t = ${WAY_TILE}, e = b.escort; return {
        at: b.currentTile, facing: b.facing, stepping: b.targetTile, goal: t, spot: e?.spot ?? null, reached: e?.reached ?? null, from: e?.from ?? null,
        theirs: b.walkingWithOak() !== null, collision: b.collision[t.y]?.[t.x] ?? null, blocked: b.isBlocked(t),
        walkers: b.walkers.filter((w) => w.holds(t)).map((w) => ({ tile: w.tile, toward: w.toward, gone: w.gone })),
        life: b.harbourLife?.holds(t) ?? null, keeper: b.shoreKeeper?.mission.shore ?? null,
        oak: e?.oak ? { tile: e.oak.tile, toward: e.oak.toward, standing: e.oak.standing, held: e.oak.held } : null,
        partner: b.partner ? { tile: b.partner.standingTile?.() ?? null, out: b.partner.place?.out ?? null } : null,
        cloud: b.underCloud?.(t) ?? null,
      }; })()`);
      console.log(`     stuck: ${JSON.stringify(why)}`);
    }
    check(trail.every(({ player, oak }) => !oak || player.x !== oak.x || player.y !== oak.y), 'the player never stands where Oak is');
    // Down the avenue, nearer Joy than he is on every step: he comes along, and never leads.
    const toJoy = (tile) => Math.abs(tile.x - 26) + Math.abs(tile.y - 34);
    const led = trail.filter(({ player, oak }) => oak && toJoy(oak) < toJoy(player) - 1);
    check(led.length === 0, `Oak never a step ahead of them on the way (${led.length} of ${trail.length} steps: ${JSON.stringify(led.slice(0, 3))})`);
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
    // After her on their own feet, where the floor arrow points: her doorstep and in, then the tile before her counter.
    check(await inBase(`b.followingJoyIn !== null && b.yardWayMark !== null && !b.toJoysDoor`), 'they follow her on their own feet, the floor arrow on her doorstep');
    const inAfterHer = await followTheWay(page, { base: inBase, advance: () => wait(50, 50) });
    check(inAfterHer.ended !== 'stuck', `in after her on their own keys (${inAfterHer.ended}, ${inAfterHer.keys} keys)`);
    await until(`${BASE}.place.room?.room?.id === 'pokemon-centre'`, 'in through her door');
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

    // --- 7. The yard theirs on the way: back into her Center, and out to Oak waiting by the POLICEMAN ---
    await press('Space');
    await until(`${BASE}.walkingWithOak() !== null`, 'the walk on theirs', 50);
    // Her door is behind them: up into it, as a player who forgot something goes back.
    await page.keyDown('ArrowUp');
    for (let i = 0; i < 60 && (await page.evaluate(`${BASE}.place?.room?.room?.id ?? null`)) !== 'pokemon-centre'; i += 1) {
      await wait(100);
    }
    await page.keyUp('ArrowUp');
    check((await page.evaluate(`${BASE}.place?.room?.room?.id ?? null`)) === 'pokemon-centre', 'a door opens on the way: back into her Center');
    await until(`${BASE}.ready && ${BASE}.place.room`, 'in her Center again');
    await wait(600);
    await shot('13-back-in-her-center');
    await page.evaluate(`(() => { const b = ${BASE}; b.leaveRoom(b.place.room.room); })()`);
    await until(`${BASE}.ready && !${BASE}.place.room && ${BASE}.walkingWithOak() !== null`, 'out again, the walk on still theirs', 50);
    const back = await inBase(`({ oak: b.escort?.oak ? { tile: b.escort.oak.tile, standing: b.escort.oak.standing } : null, spot: b.escort?.spot ?? null, way: ${WAY_TILE} })`);
    const near = back.oak && back.spot ? Math.abs(back.oak.tile.x - back.spot.x) + Math.abs(back.oak.tile.y - back.spot.y) : -1;
    check(
      back.oak?.standing === true && near >= 1 && near <= 3 && back.way?.x === back.spot?.x && back.way?.y === back.spot?.y,
      `out again, Oak is waiting in his place by the POLICEMAN and the floor arrow is on theirs (${JSON.stringify(back)})`,
    );
    await wait(600);
    await shot('14-oak-waits-by-the-policeman', true);
    await followTheWay(page, { base: inBase, advance: () => wait(50, 50) });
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
