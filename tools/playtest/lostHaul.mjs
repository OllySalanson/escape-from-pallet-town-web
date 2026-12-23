// A lost haul kept one raid (`src/game/run/lostHaul.ts`), played as a player
// meets it: a first raid with Joy's medicine bag in hand and the team on 1 HP,
// the bag picked up, the raid lost to the first raid's hunter, the haul in the
// save where the player fell and glowing in the pit, the next raid jumped into
// from the hall with the bag of the player's own things lying where they fell
// and nothing laid twice, the bag pinned on THE MAP, and the medicine bag taken
// back out of it. Fails on any of it, with a picture of each.
//
//   node tools/playtest/lostHaul.mjs <test-mode build url> <out dir> [--seed=5] [--port=N] [--window=WxH] [--phone=portrait|small]
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, jumpIn, openHallPanel, sceneIs, walkIntoBase } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [base, outDir] = args.filter((arg) => !arg.startsWith('--'));
const port = args.find((arg) => arg.startsWith('--port='))?.slice('--port='.length);
if (!base || !outDir) {
  throw new Error('usage: lostHaul.mjs <test-mode build url> <out dir> [--port=N]');
}
mkdirSync(outDir, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
const [width, height] = (option('window') ?? `${PIXEL_WINDOW.width}x${PIXEL_WINDOW.height}`).split('x').map(Number);
const size = { window: phone ? { width: phone.width, height: phone.height } : { width, height } };
const browser = port ? attachBrowser(Number(port), size) : await launchBrowser(size);
const WORLD = `${GAME}.scene.getScene('world')`;
const DESCRIBE = `${GAME}.describe()`;
const HAUL_BAG = 'bag:lost-haul';
const page = await browser.openPage('about:blank');
if (phone) await emulateDevice(page, phone);
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};
try {
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 400; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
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
  const shot = async (name) => {
    // Keys put the touch pad away: a finger brings it back for the picture.
    if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
    await page.screenshot(`${outDir}/${name}.png`);
    console.log(`     ${outDir}/${name}.png`);
  };
  const saved = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress`);
  const readThrough = async () => {
    for (let i = 0; i < 60; i += 1) {
      const busy = await page.evaluate(`(() => { const w = ${DESCRIBE}.scene.world; return Boolean(w && (w.dialogue || w.choice || w.busy)); })()`);
      if (!busy) return;
      await press('Space');
      await wait(300);
    }
  };
  /** What Oak says, and where the compass is sending the player as he says it: a picture of him saying it and of the screen after, and the way itself. */
  const compassNow = () => page.evaluate(`(() => { const way = ${WORLD}.raidWay(); return { cue: way.cue ?? null, out: way.mark?.out ?? null }; })()`);
  const saidAndShown = async (name, says) => {
    let way = null;
    for (let i = 0; i < 12; i += 1) {
      const box = await page.evaluate(`${WORLD}.dialogBox.visible ? ${WORLD}.dialogBox.shownText : null`);
      if (box === null) break;
      await wait(1500);
      if (says.test((await page.evaluate(`${WORLD}.dialogBox.shownText`)) ?? '')) {
        way = await compassNow();
        await shot(`${name}-said`);
      }
      await press('Space');
      await wait(300);
    }
    // The needle has gone round and settled.
    await wait(900);
    await shot(`${name}-shown`);
    way ??= await compassNow();
    console.log(`     ${name}: ${JSON.stringify(way)}`);
    return way;
  };
  /** Walks to a tile over the scene's own collision, stepping on to it: looked at again each step, because TEAM PLANET's own beat may take the lane. */
  const stepTo = async (target) => {
    for (let guard = 0; guard < 400; guard += 1) {
      const next = await page.evaluate(`(() => {
        const w = ${WORLD}; if (w.cutscene || w.targetTile) return { wait: true };
        const from = w.currentTile; const t = ${JSON.stringify(target)};
        const key = (p) => p.x + ',' + p.y; const ways = [['ArrowUp',0,-1],['ArrowDown',0,1],['ArrowLeft',-1,0],['ArrowRight',1,0]];
        const seen = new Map([[key(from), null]]); const queue = [from];
        while (queue.length) { const at = queue.shift();
          if (at.x === t.x && at.y === t.y) { let first = null; let k = key(at); while (seen.get(k)) { const [c, p] = seen.get(k); first = c; k = p; } return first ? { key: first } : { there: true }; }
          for (const [code, dx, dy] of ways) { const n = { x: at.x + dx, y: at.y + dy }; if (seen.has(key(n)) || (w.isBlocked(n) && !(n.x === t.x && n.y === t.y))) continue; seen.set(key(n), [code, key(at)]); queue.push(n); } }
        return null; })()`);
      if (!next) throw new Error(`no way to ${JSON.stringify(target)}`);
      if (next.there) return;
      if (next.key) await press(next.key);
      await wait(260);
      // Stood on it, what is said there is the caller's to read.
      const at = await page.evaluate(`${WORLD}.currentTile`);
      if (at.x === target.x && at.y === target.y) return;
      if (await page.evaluate(`Boolean(${DESCRIBE}.scene.world?.dialogue)`)) await readThrough();
      if (await page.evaluate(`${GAME}.scene.isActive('battle')`)) throw new Error('a fight on the way');
    }
    throw new Error(`never got to ${JSON.stringify(target)}`);
  };

  // --- 1. The first raid: pick it up, then go down -------------------------
  // The same raid every time: a raid's seed is one 32-bit number out of the browser (`HubScene.startRun`).
  await page.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `{ const real = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (into) => { real(into); if (into instanceof Uint32Array && into.length === 1) into[0] = ${Number(option('seed') ?? 5)}; return into; }; }`,
  });
  await page.send('Page.navigate', { url: url.toString() });
  // A new save as a player has it, every mission still to come: both raids are out for MISSION 1.
  await deploy(page, url.toString(), { press, click, until, wait, paused: true, missions: 0, errands: ['medicine-bag'], hp: 1 });
  await until(sceneIs('world'), 'the raid');
  await wait(1500);
  await readThrough();
  const thing = await page.evaluate(`(() => { const at = ${WORLD}.guidedMissionWhere(); return at ? { x: at.x, y: at.y } : null; })()`);
  check(thing !== null, "Joy's medicine bag lies in the raid");
  await stepTo(thing);
  await wait(300);
  // Straight past the PIDGEY, the catch still owed: the compass is on the ride Oak has just called, not back on it.
  check((await saidAndShown('0-the-ride-called', /coming to/)).out === true, 'the compass is on the ride Oak has just called');
  await readThrough();
  check(await page.evaluate(`${WORLD}.bag.count('medicine-bag') === 1`), 'it is picked up');
  // Standing there, the raid is lost one way or the other: the first raid's
  // hunter catches the team on 1 HP, or the clock runs out and its enrage
  // does. A fight can be over between one look and the next.
  const resultUp = `Boolean(document.querySelector('[data-continue]'))`;
  const fellAt = await page.evaluate(`${WORLD}.currentTile`);
  let fought = false;
  for (let i = 0; i < 160 && !(await page.evaluate(resultUp)); i += 1) {
    if (await page.evaluate(`${GAME}.scene.isActive('battle')`)) {
      fought = true;
      // Lost for certain: one HP left, and nobody across from it who can be beaten.
      await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('battle'); if (b.mode === 'main' && b.state) b.state = { ...b.state, player: { ...b.state.player, currentHp: Math.min(1, b.state.player.currentHp) }, enemy: { ...b.state.enemy, currentHp: b.state.enemy.pokemon.maxHp } }; return true; })()`);
      // FIGHT, wherever the fight has put its cursor: on ITEM, SPACE drank the Potion in THE LOCKER, and what was found came home in its square (`rescuedFromLostRaid`).
      if (await page.evaluate(`${GAME}.scene.getScene('battle').mode === 'main'`)) {
        await press('ArrowUp');
        await press('ArrowLeft');
      }
      await press('Space');
      await wait(400);
      continue;
    }
    if (await page.evaluate(`Boolean(${DESCRIBE}.scene.world?.dialogue)`)) {
      await press('Space');
    }
    await wait(5000);
  }
  console.log(`     lost ${fought ? 'in a fight' : 'to the clock'}`);
  // A press or two through the last of the fight's lines; the card itself takes none.
  for (let i = 0; i < 40 && !(await page.evaluate(resultUp)); i += 1) {
    await press('Space');
    await wait(500);
  }
  check(await page.evaluate(resultUp), 'the raid is lost, and the result is up');
  const lost = (await saved()).lostHaul;
  console.log('     the haul:', JSON.stringify(lost), 'fallen at', JSON.stringify(fellAt));
  console.log('     at base:', JSON.stringify(await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).stash.items`)));
  check(
    lost?.items?.some((piece) => piece.itemId === 'medicine-bag') && Math.abs(lost.position.x - fellAt.x) + Math.abs(lost.position.y - fellAt.y) <= 1,
    'what it found waits where the player fell',
  );
  check(!(lost?.items ?? []).some((piece) => piece.itemId === 'potion' || piece.itemId === 'poke-ball'), 'and nothing it was packed with');
  await shot('1-result');

  // --- 2. Home: the pit ------------------------------------------------------
  // The card takes no press for its first moment (`INPUT_LOCK_MS`), so it is pressed until it goes, as a player would.
  await until(`(() => { document.querySelector('[data-continue]')?.click(); return ${GAME}.scene.isActive('base') && ${GAME}.scene.getScene('base').ready; })()`, 'the hall');
  await wait(1500);
  await readThrough();
  check((await saved()).lostHaul?.items?.length > 0, 'home, it is still waiting');
  // At the rail, looking down into the pit: the sparkle on the cross it fell by.
  for (let i = 0; i < 4; i += 1) {
    await press('ArrowUp');
    await wait(300);
  }
  await readThrough();
  await wait(1200);
  check(await page.evaluate(`typeof ${GAME}.scene.getScene('base').arena?.haulMark === 'function' && Boolean(${GAME}.scene.getScene('base').arena.haulMark())`), 'and glows in the pit where the raid fell');
  // Where the sparkle is on the picture: the floor's own pixel, through the camera, at the page's scale.
  const glowAt = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); const a = b.arena; const mark = a?.haulMark?.(); if (!mark) return null;
    const p = a.floorPixelOf(mark); const cam = b.cameras.main; const canvas = b.game.canvas; const k = canvas.getBoundingClientRect().width / b.scale.width;
    return { x: Math.round((a.floor.x + p.x - cam.worldView.x) * cam.zoom * k), y: Math.round((a.floor.y + p.y - cam.worldView.y) * cam.zoom * k), shown: a.haulGlow.visible }; })()`);
  console.log('     the sparkle on the picture:', JSON.stringify(glowAt));
  await shot('2-the-pit');
  // The partner came home fainted: seen to by Joy, as a player would, which a
  // driver does by writing it down (the loader holds HP to the most it can be).
  // And put back on the bench, which a raid lost leaves empty.
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); for (const stored of save.stash.pokemon) { stored.pokemon.currentHp = 999; stored.pokemon.primaryStatus = null; } save.raidProgress.lastBench = save.stash.pokemon.map((stored) => stored.id).slice(0, 1); localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);

  // Through the hall's telescope the whole vale is in view, the sparkle with it.
  // Looked through on the way to the next raid: home from this one, the pit
  // plays it back and Oak walks the fainted partner out to Joy (`BaseScene.walkToJoy`),
  // so the hall is left before anything in it can be walked to.
  const throughTheTelescope = async () => {
    const stance = await page.evaluate(`(() => { const t = ${GAME}.scene.getScene('base').arenaTelescopes?.[1]; return t ? { ...t.stance } : null; })()`);
    if (stance) {
      for (let guard = 0; guard < 80; guard += 1) {
        // A press meant for a box can land on the bench or the rack after it: out of their screens first, as openHallPanel does.
        if ((await page.evaluate(sceneIs('team'))) || (await page.evaluate(sceneIs('things'))) || (await page.evaluate(sceneIs('hub')))) {
          await press('Escape');
          await wait(300);
          continue;
        }
        const move = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); if (!b.ready || b.targetTile) return { wait: true };
          if (b.dialogBox.visible) return { key: 'Space' };
          const goal = ${JSON.stringify(stance)}; const s = b.currentTile; if (s.x === goal.x && s.y === goal.y) return { there: true };
          const key = (x, y) => x + ',' + y; const prev = new Map([[key(s.x, s.y), null]]); const queue = [[s.x, s.y]]; let found = false;
          while (queue.length) { const [x, y] = queue.shift(); if (x === goal.x && y === goal.y) { found = true; break; }
            for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
              // The stance itself may read as blocked - the partner stands on it - and is walked to all the same, as arenaTelescope.mjs does.
              if (prev.has(key(nx, ny)) || (!(nx === goal.x && ny === goal.y) && b.isBlocked({ x: nx, y: ny }))) continue; prev.set(key(nx, ny), [x, y, k]); queue.push([nx, ny]); } }
          if (!found) return { unreachable: true };
          let cur = [goal.x, goal.y], first = null; for (;;) { const p = prev.get(key(cur[0], cur[1])); if (!p) break; first = p[2]; cur = [p[0], p[1]]; }
          return { key: first }; })()`);
        if (move?.unreachable) throw new Error(`nothing walks to the telescope at ${JSON.stringify(stance)}`);
        if (move?.there) break;
        if (move?.key) await press(move.key);
        await wait(250);
      }
      await press('Space');
      await until(`${GAME}.scene.getScene('base').telescope?.isOpen === true`, 'the glass');
      await wait(1500);
      const inGlass = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); const r = b.telescope.rules.mapRect(); const mark = b.arena.haulMark?.(); const map = b.arena.frameValue;
        const k = b.game.canvas.getBoundingClientRect().width / b.scale.width; if (!mark || !map) return null;
        return { x: Math.round((r.left + ((mark.x + 0.5) / map.width) * (r.right - r.left)) * k), y: Math.round((r.top + ((mark.y + 0.5) / map.height) * (r.bottom - r.top)) * k) }; })()`);
      console.log('     the sparkle through the glass:', JSON.stringify(inGlass));
      await shot('2b-through-the-telescope');
      await press('Escape');
      await wait(800);
    }
  };

  // --- 3. The next raid: the bag where they fell ---------------------------
  // Read from the save again, as a player coming back to the game has it: the
  // hall keeps the copy it opened on, from before the team was seen to.
  await page.send('Page.reload', {});
  await page.waitFor(`${GAME}?.scene.isActive('title')`, { timeoutMs: 90_000, what: 'the title' });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await wait(600);
  await press('Space');
  await until(`${GAME}.scene.isActive('base') && ${GAME}.scene.getScene('base').ready`, 'the harbour');
  await readThrough();
  try {
    // The hall and no further: the bench is the other side of the great doors, shut on a first mission.
    await walkIntoBase(page, 'raid-arena', { press, until, wait, hallOnly: true });
    await throughTheTelescope();
    // Over their shoulder at the pit's edge, before the jump: the bag stands on the vale where it lies.
    await openHallPanel(page, 'rim', { press, until, wait });
    await wait(2500);
    await shot('2c-the-edge');
    await jumpIn(page, { press, until, wait });
  } catch (error) {
    await shot('3-the-jump-refused');
    console.log('     on screen:', JSON.stringify(await page.evaluate(`(document.querySelector('#screens') ?? document.body).innerText.slice(0, 600)`)));
    console.log('     scenes:', JSON.stringify(await page.evaluate(`${GAME}.scene.getScenes(true).map((each) => each.sys.settings.key)`)));
    console.log('     stored:', JSON.stringify(await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); return { team: save.stash.pokemon.map((stored) => [stored.id, stored.pokemon.speciesId, stored.pokemon.currentHp]), bench: save.raidProgress.lastBench, inFlight: Boolean(save.raidInFlight) }; })()`)));
    console.log('     the rim:', JSON.stringify(await page.evaluate(`(() => { const hub = ${GAME}.scene.getScene('hub'); return { picked: hub.flow?.selectedPokemonIds, held: hub.stash?.listPokemon().map((each) => [each.id, each.pokemon.currentHp, each.pokemon.isFainted]) }; })()`)));
    throw error;
  }
  await wait(1500);
  const landed = await saidAndShown('3-landed', /YOUR THINGS|PIDGEY/);
  check(/MEDICINE BAG/.test(landed.cue ?? ''), 'the compass is on the things Oak has just named');
  await readThrough();
  check((await saved()).lostHaul === undefined, 'the next raid takes it off the save');
  const bag = await page.evaluate(`(() => { const b = ${WORLD}.runSession.trainerBags?.['${HAUL_BAG}']; return b ? { x: b.position.x, y: b.position.y, label: b.label } : null; })()`);
  console.log('     the bag:', JSON.stringify(bag));
  check(bag !== null && Math.abs(bag.x - lost.position.x) <= 2 && Math.abs(bag.y - lost.position.y) <= 2, 'and lays it in a bag where the player fell');
  if (bag === null) {
    throw new Error('no bag of the player’s own on the map');
  }
  const twice = await page.evaluate(`${WORLD}.lootForCurrentMap().filter((each) => each.itemId === 'medicine-bag').length`);
  check(twice === 0, 'with the medicine bag not laid again in its own place');
  // THE MAP, on M: the bag is on it, so the one raid it waits can be spent going back for it.
  // It is painted off the page's own thread the first time, so what is waited for is the player's mark and not a time.
  const openTheMap = async () => {
    await press('KeyM');
    for (let tries = 0; tries < 120 && !(await page.evaluate(`Boolean(document.querySelector('.chart-screen [data-chart-here]:not([hidden])'))`)); tries += 1) {
      await new Promise((wake) => setTimeout(wake, 250));
      await wait(100);
    }
  };
  await openTheMap();
  const pinned = `Boolean(document.querySelector('.chart-screen .chart-lost:not([hidden])'))`;
  check(await page.evaluate(pinned), 'THE MAP shows where the bag lies');
  await shot('3a-the-map');
  await press('Escape');
  await wait(400);
  await stepTo(bag);
  await wait(400);
  // Walked on to, a bag opens; stood beside (a figure on it, say), it is faced and asked for.
  const stood = await page.evaluate(`(() => { const w = ${WORLD}; return { at: w.currentTile, search: w.search ? w.search.kind : null }; })()`);
  if (!stood.search && (stood.at.x !== bag.x || stood.at.y !== bag.y)) {
    const toward = bag.y > stood.at.y ? 'ArrowDown' : bag.y < stood.at.y ? 'ArrowUp' : bag.x > stood.at.x ? 'ArrowRight' : 'ArrowLeft';
    await press(toward);
    await wait(300);
  }
  console.log('     at the bag:', JSON.stringify(await page.evaluate(`(() => { const w = ${WORLD}; return { at: w.currentTile, facing: w.facing, blocked: w.isBlocked(${JSON.stringify({ x: bag.x, y: bag.y })}), search: w.search ? w.search.kind : null }; })()`)));
  await shot('3-the-bag-opened');
  for (let i = 0; i < 8 && !(await page.evaluate(`${WORLD}.bag.count('medicine-bag') === 1`)); i += 1) {
    await press('Space');
    await wait(700);
    console.log('     space:', JSON.stringify(await page.evaluate(`(() => { const w = ${WORLD}; return { search: w.search ? w.search.kind : null, said: w.dialogBox?.visible ? w.dialogBox.textObject?.text : null, count: w.bag.count('medicine-bag') }; })()`)));
  }
  await readThrough();
  check(await page.evaluate(`${WORLD}.bag.count('medicine-bag') === 1`), 'and the medicine bag is taken back out of it');
  check(await page.evaluate(`${WORLD}.runSession.onAir === true`), 'which puts the raid on air');
  await shot('4-back-in-the-pack');
  // SPACE takes each as it is found: the pin stands until the last of them is out.
  await until(`${WORLD}.poisHere().filter((each) => each.id === '${HAUL_BAG}').every((each) => ${WORLD}.piecesLeftIn(each) === 0)`, 'the bag emptied');
  await readThrough();
  await openTheMap();
  check(!(await page.evaluate(pinned)), 'and the bag, empty, is off THE MAP');
  await shot('5-the-map-after');
} finally {
  await browser.close();
}
if (failures.length > 0) {
  console.log(`${failures.length} failed`);
  process.exit(1);
}
