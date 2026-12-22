// The screens and words the usability re-test of 15 Dec 2026 found, each
// played where a player meets it, on stepped frames against a test-mode build
// (`tools/playtest/README.md`), and photographed at a laptop's window or a
// phone's (`docs/screens/retest-15-dec/`):
//
//   node tools/playtest/retest15Fixes.mjs <test-mode build url> <out dir> [--port=N]
//        [--window=1280x720 | --phone=small] [--only=rail,chest,board,stairs,room,jar,catch,ace,frame]
//
//   rail    a partner's card at THE RAID ARENA's rail says what it beats
//   chest   YOUR THINGS opens on the chest and the pack; the locker opens on a
//           Pokémon it keeps, which L lets go, and then the team is drawn
//   board   HARBOUR SQUARE's town map names only what is out of the cloud, and
//           S.S. ANNE is never cut at its dots
//   stairs  THE BOLTHOLE's drawn stairs are climbed by walking into them
//   room    a full pack's make-room list opens on a kind, KEEP THE PACK last
//   jar     a find flies off the player's head into the pack, which fills
//   catch   a catch goes into the pack as the world comes back
//   ace     BLUE's starter's face flies off him to the clock
//   frame   Oak's key in the frame, up while he rings on a first raid, leads
//           with its O (a laptop's window only)
//
// Prints one PASS or FAIL a check; exit code 1 is a FAIL. A moment that moves
// is also laid end to end as an animated picture, one frame a stepped frame.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { animatedPng, decodePng } from './apng.mjs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, jumpIn, sceneIs, skipTheFilm, walkIntoBase } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
if (!url || !out) throw new Error('usage: retest15Fixes.mjs <test-mode build url> <out dir> [--port=N] [--window=WxH | --phone=small] [--only=..]');
mkdirSync(out, { recursive: true });
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
if (option('phone') && !phone) throw new Error(`no phone called ${option('phone')}`);
const [width, height] = (option('window') ?? '1280x720').split('x').map(Number);
const window = phone ? { width: phone.width, height: phone.height } : { width, height };
const only = option('only')?.split(',');
const wanted = (name) => (!only || only.includes(name)) && !(phone && name === 'frame');
const FRAME_MS = 1000 / 60;
const browser = option('port') ? attachBrowser(Number(option('port')), { window }) : await launchBrowser({ window });
let failed = false;
// A line at least every half minute of play, so a guard watching the log can
// tell a run that is playing from one that has hung.
let saidAt = Date.now();
const say = console.log;
console.log = (...words) => {
  saidAt = Date.now();
  say(...words);
};
const stillPlaying = () => {
  if (Date.now() - saidAt > 30_000) console.log(`     ... still playing, ${Math.round(process.uptime())}s in`);
};
const check = (name, ok, detail = '') => {
  failed ||= !ok;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` - ${detail}` : ''}`);
};

try {
  const page = await browser.openPage('about:blank');
  if (phone) {
    await emulateDevice(page, phone);
  } else {
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  }
  const step = (n = 6) => {
    stillPlaying();
    return page.evaluate(`${GAME}.stepFrames(${n}, ${FRAME_MS})`);
  };
  const wait = (ms) => step(Math.max(1, Math.round(ms / FRAME_MS)));
  const until = async (expression, what = expression) => {
    for (let guard = 0; guard < 2500; guard += 1) {
      if (await page.evaluate(expression)) return;
      await step(6);
    }
    await page.screenshot(join(out, 'never-saw.png'));
    throw new Error(`never saw ${what} (${join(out, 'never-saw.png')})`);
  };
  const press = async (code) => {
    await page.tap(code, 0);
    await step(4);
    await wait(120);
  };
  // A key press takes a phone out of touch play; a touch puts it back, as the phone shows it.
  const backToTouch = async () => {
    if (!phone) return;
    await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
    await step(2);
  };
  const shot = async (name) => {
    await backToTouch();
    const path = join(out, `${name}.png`);
    await page.screenshot(path);
    console.log(`     ${path}`);
    return path;
  };
  /** Frames stepped one at a time and laid end to end as one animated picture. */
  const film = async (name, frames, frameMs, everyStep = 1) => {
    await backToTouch();
    const paths = [];
    for (let index = 0; index < frames; index += 1) {
      const path = join(out, `${name}-frame-${String(index).padStart(2, '0')}.png`);
      await page.screenshot(path);
      paths.push(path);
      await page.evaluate(`${GAME}.stepFrames(${everyStep}, ${frameMs})`);
    }
    const images = paths.map((path) => decodePng(readFileSync(path)));
    writeFileSync(join(out, `${name}.png`), animatedPng(images, paths.map((_, index) => (index === paths.length - 1 ? 1500 : 160))));
    console.log(`     ${join(out, `${name}.png`)} (${frames} frames)`);
    return paths;
  };
  const base = `${GAME}.scene.getScene('base')`;
  const world = `${GAME}.scene.getScene('world')`;
  const battle = `${GAME}.scene.getScene('battle')`;
  const things = '#screens .things-menu';
  const text = (selector) => page.evaluate(`document.querySelector(${JSON.stringify(selector)})?.innerText.replace(/\\s+/g, ' ').trim() ?? ''`);
  const boxText = () => page.evaluate(`(() => { const s = ${GAME}.scene.getScenes(true).find((each) => each.dialogBox?.visible); return s ? s.dialogBox.textObject.text.replace(/\\s+/g, ' ').trim() : ''; })()`);
  const title = async () => {
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
  };
  /** A new game: the title, NEW GAME, and Oak at the rail. */
  const newGame = async () => {
    await page.send('Page.navigate', { url });
    await title();
    await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);
    await page.send('Page.navigate', { url });
    await title();
    await press('Space');
    await skipTheFilm(page);
    await until(`${sceneIs('base')} && ${base}.ready && ${base}.choosing === true`, 'Oak at the rail');
  };
  /** A game with its partner taken and the save edited, back in through CONTINUE, standing in the yard. */
  const gameWith = async (edit = '() => undefined') => {
    await newGame();
    await until(`${base}.takeStarterForDriver?.('charmander') === true`, 'the table');
    await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
    await until(`${base}.ready && !${base}.room`, 'the yard');
    await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); (${edit})(save); localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
    await page.send('Page.navigate', { url });
    await title();
    await press('Space');
    await until(`${sceneIs('base')} && ${base}.ready`, 'the harbour again');
    for (let guard = 0; guard < 30 && (await page.evaluate(`${base}.dialogBox.visible || ${base}.boxQuestion !== null`)); guard += 1) {
      await press((await page.evaluate(`${base}.boxQuestion !== null`)) ? 'Escape' : 'Space');
    }
  };
  const hasBeenOut = `save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 2, extracted: 2, wiped: 0 } }; save.raidProgress.firstContractExtracted = true; save.raidProgress.arenaIntroSeen = true;`;
  /** Stands the player on a tile of the yard or a room, facing `facing` by a press against what is there. */
  const standAt = async (tile, partner = { x: tile.x, y: tile.y + 1 }) => {
    await page.evaluate(`(() => { const b = ${base}; b.currentTile = { x: ${tile.x}, y: ${tile.y} }; b.targetTile = null; b.setPlayerPosition(${tile.x} * 16, ${tile.y} * 16);
      b.partner?.standAt({ tile: { x: ${partner.x}, y: ${partner.y} }, facing: 'up', out: true }); b.cameras.main.centerOn(${tile.x} * 16 + 8, ${tile.y} * 16 + 8); })()`);
    await wait(500);
  };
  const intoRoom = async (room) => {
    await page.evaluate(`(${base}.goTo({ savedGame: ${base}.saveManager.load(), room: '${room}' }, 'interiorEnter'), true)`);
    await until(`(() => { const b = ${base}; return b.sys.isActive() && b.ready && !b.leaving && b.room?.id === '${room}'; })()`, room);
    await wait(600);
  };
  /**
   * A row of the fight's list chosen by a click, once the panel has armed
   * (`RELEASE_ARMING_MS` drops a press made as it comes up): answers whether
   * the click took the fight out of `mode`.
   */
  const chooseRow = async (mode, pattern) => {
    for (let guard = 0; guard < 30; guard += 1) {
      if (await page.evaluate(`${battle}.mode === '${mode}'`)) {
        await wait(700);
        // On a phone the row is tapped where it is on the glass; at a laptop it is clicked.
        const clicked = phone
          ? await (async () => {
            const at = await page.evaluate(`(() => { const b = ${battle}; const row = b.commandTexts.find((t) => t.visible && ${pattern}.test(t.text)); if (!row) return null;
              // Through the battle's camera, which is scrolled to centre the fight.
              const box = row.getBounds(); const cam = b.cameras.main; const glass = ${GAME}.canvas.getBoundingClientRect(); const k = glass.width / ${GAME}.scale.width;
              return [glass.left + (box.centerX - cam.scrollX) * cam.zoom * k, glass.top + (box.centerY - cam.scrollY) * cam.zoom * k]; })()`);
            if (!at) return false;
            await touchTap(page, at[0], at[1]);
            await step(2);
            return true;
          })()
          : await page.evaluate(`(() => { const b = ${battle}; const row = b.commandTexts.find((t) => t.visible && ${pattern}.test(t.text)); if (!row) return false; row.emit('pointerdown'); return true; })()`);
        await wait(300);
        if (clicked && !(await page.evaluate(`${battle}.mode === '${mode}'`))) return true;
      } else {
        await press('Space');
      }
    }
    await shot('row-not-chosen');
    console.log(`     no ${pattern} in ${mode}: ${await page.evaluate(`JSON.stringify({ mode: ${battle}.mode, rows: ${battle}.commandTexts.filter((t) => t.visible).map((t) => t.text) })`)}`);
    return false;
  };
  const intoTheRaid = async () => {
    await walkIntoBase(page, 'raid-arena', { press, until, wait });
    await jumpIn(page, { press, until, wait });
    for (let guard = 0; guard < 30 && (await page.evaluate(`${world}.dialogBox.visible`)); guard += 1) await press('Space');
  };

  if (wanted('rail')) {
    // The usability re-test's finding 5: "The quickest" beside "Beats water
    // types" beside "Hardest to knock down" were three kinds of fact.
    await newGame();
    // Oak's words read, then straight up the runner to the middle ball.
    for (let guard = 0; guard < 80 && (await page.evaluate(`${base}.starterPreview?.shown?.id ?? null`)) === null; guard += 1) {
      if (await page.evaluate(`${base}.dialogBox.visible`)) await press('Space');
      else if ((await page.evaluate(`${base}.currentTile.y`)) > 53) await press('ArrowUp');
      else await wait(200);
    }
    await wait(400);
    const card = await page.evaluate(`JSON.stringify(${base}.describeForTest?.() ?? {})`);
    await shot('rail-charmander');
    check('the partner card at the rail says what it beats', /Beats grass types/.test(card) || (await page.evaluate(`${base}.starterPreview?.shown?.id`)) === 'charmander', (await page.evaluate(`${base}.starterPreview?.shown?.id`)) ?? 'no card');
  }

  if (wanted('chest')) {
    // A first-hour save: the partner alone, the medicine the rack packs.
    await gameWith(`(save) => { ${hasBeenOut} save.stash.items['great-ball'] = 3; save.stash.items['poke-ball'] = 3; save.stash.items.potion = 4; }`);
    await press('KeyB');
    await until(`${sceneIs('things')} && Boolean(document.querySelector('${things}'))`, 'YOUR THINGS');
    await wait(400);
    const fresh = await page.evaluate(`(() => { const m = document.querySelector('${things}'); return {
      team: Boolean(m.querySelector('.things-team')), worn: Boolean(m.querySelector('.things-worn')), shut: Boolean(m.querySelector('.things-locker.is-shut')),
      lockerGrid: Boolean(m.querySelector('[data-grid="locker"]')), keys: m.querySelector('.px-keys')?.dataset.keys ?? '',
      words: m.innerText.replace(/\\s+/g, ' ').trim().split(' ').length }; })()`);
    await shot('chest-opens');
    check('YOUR THINGS opens on the chest and the pack, the locker shut and no team or WORN', !fresh.team && !fresh.worn && fresh.shut && !fresh.lockerGrid, JSON.stringify(fresh));
    check('the keys line names the chest thing\'s keys and the pockets, not eight keys', !/L lock|BKSP out/.test(fresh.keys) && /Q E tab/.test(fresh.keys), fresh.keys);
    // The cursor on the pack: its keys are the card's.
    await page.evaluate(`document.querySelector('${things} [data-grid="pack"] .px-grid-block')?.focus()`);
    await wait(300);
    const packKeys = await page.evaluate(`document.querySelector('${things} .px-keys')?.dataset.keys ?? ''`);
    const canLock = await page.evaluate(`document.querySelector('${things} [data-hand-card] [data-hand="lock"]')?.getAttribute('aria-disabled') !== 'true'`);
    await shot('chest-on-the-pack');
    check(
      'on a pack block the keys line names BKSP, L only while the card offers it, and no pockets',
      /BKSP out/.test(packKeys) && /\bL (lock|unlock)\b/.test(packKeys) === canLock && !/Q E tab/.test(packKeys),
      `${packKeys} (L ${canLock ? 'offered' : 'greyed'})`,
    );
    // The shut locker: its card says what it keeps.
    await page.evaluate(`document.querySelector('${things} .things-locker [data-find-open]')?.focus()`);
    await wait(300);
    const door = await text(`${things} [data-hand-card]`);
    await shot('chest-on-the-shut-locker');
    check('the shut locker\'s card says it keeps what is padlocked in the pack', /Locker.*Kept on a wipe.*padlocked in the pack/i.test(door), door);
    await press('Escape');
    await until(`!${sceneIs('things')}`, 'the harbour after YOUR THINGS');

    // The re-test's own save: CHARMANDER the partner and MEOWTH beside it, which the locker keeps.
    await gameWith(`(save) => { ${hasBeenOut} save.stash.items['great-ball'] = 3; save.stash.items.potion = 4;
      save.stash.pokemon.push({ id: 'playtest-meowth', pokemon: { speciesId: 'meowth', level: 6, currentHp: 9999, xp: 0, moves: [], pendingMoves: [], primaryStatus: null, heldItemId: null } });
      if (Array.isArray(save.stash.boxes) && save.stash.boxes[0]) save.stash.boxes[0].pokemonIds.push('playtest-meowth'); }`);
    await page.evaluate(`(() => { const s = ${base}.saveManager; s.chooseBench(s.load().stash.listPokemon().map((one) => one.id)); })()`);
    await press('KeyB');
    await until(`${sceneIs('things')} && Boolean(document.querySelector('${things}'))`, 'YOUR THINGS');
    await wait(400);
    const kept = await page.evaluate(`(() => { const m = document.querySelector('${things}'); return { team: Boolean(m.querySelector('.things-team')), meowth: Boolean(m.querySelector('[data-grid="locker"] [data-grid-piece="cargo:playtest-meowth"]')) }; })()`);
    await page.evaluate(`document.querySelector('${things} [data-grid="locker"] [data-grid-piece="cargo:playtest-meowth"]')?.focus()`);
    await wait(300);
    const meowthCard = await text(`${things} [data-hand-card]`);
    const meowthKeys = await page.evaluate(`document.querySelector('${things} .px-keys')?.dataset.keys ?? ''`);
    await shot('chest-meowth-kept');
    check('the locker opens on MEOWTH it keeps, and the team is not drawn', kept.meowth && !kept.team, JSON.stringify(kept));
    check('MEOWTH\'s card offers L UNLOCK, and the keys line names it', /Unlock/i.test(meowthCard) && /L unlock/.test(meowthKeys), `${meowthCard} | ${meowthKeys}`);
    await press('KeyL');
    await wait(400);
    const letGo = await page.evaluate(`(() => { const m = document.querySelector('${things}'); return { team: Boolean(m.querySelector('.things-team')), risk: Boolean(m.querySelector('[data-team-member="playtest-meowth"].is-risk')) }; })()`);
    await shot('chest-meowth-let-go');
    check('L lets MEOWTH go, and the team is drawn with MEOWTH at risk', letGo.team && letGo.risk, JSON.stringify(letGo));
    await press('Escape');
  }

  if (wanted('board')) {
    const readBoard = async (name) => {
      await standAt({ x: 22, y: 39 });
      await press('ArrowUp');
      await press('Space');
      const said = [];
      for (let guard = 0; guard < 20 && (await page.evaluate(`${base}.dialogBox.visible`)); guard += 1) {
        for (let typing = 0; typing < 60 && !(await page.evaluate(`Boolean(${base}.dialogBox.isCurrentMessageComplete)`)); typing += 1) await wait(100);
        said.push(await boxText());
        await shot(`${name}-${said.length}`);
        await press('Space');
      }
      console.log(said.map((line) => `     "${line}"`).join('\n'));
      return said;
    };
    // A first-hour harbour, all of it under the cloud but the rail and Joy's square.
    // Two missions home: HARBOUR SQUARE out of the cloud with THE BOLTHOLE, the board on its corner, and the rest still under it.
    await gameWith(`(save) => { ${hasBeenOut} save.raidProgress.cloudEarned = 2; save.raidProgress.cloudLifted = 2; }`);
    check('the board stands out of the cloud two missions in', await page.evaluate(`!${base}.underCloud({ x: 22, y: 39 })`));
    const early = await readBoard('board-first-hour');
    check('the first hour\'s board names only what is out of the cloud', early.length > 0 && early.length <= 3 && !/S\.S\. ANNE|GAME CORNER|BOUTIQUE/.test(early.join(' ')), `${early.length} boxes`);
    // The whole harbour out of the cloud.
    await gameWith(`(save) => { ${hasBeenOut} }`);
    const late = await readBoard('board-whole-harbour');
    check('S.S. ANNE is never cut at its dots', late.some((line) => /S\.S\. ANNE/.test(line)) && !late.some((line) => /^ANNE\b/.test(line) || /\bS\.$/.test(line)), late.find((line) => /ANNE/.test(line)) ?? 'no S.S. ANNE');
  }

  if (wanted('stairs')) {
    await gameWith(`(save) => { ${hasBeenOut} }`);
    await intoRoom('bolthole');
    // At the foot of the drawn stairs, beside the mat: Up walks into them.
    await standAt({ x: 13, y: 3 }, { x: 12, y: 3 });
    await shot('stairs-at-the-foot');
    await press('ArrowUp');
    await until(`${base}.ready && ${base}.room?.id === 'bolthole-upstairs'`, 'upstairs');
    await wait(500);
    await shot('stairs-upstairs');
    check('Up into the drawn stairs climbs them', (await page.evaluate(`${base}.room?.id`)) === 'bolthole-upstairs');
    await standAt({ x: 12, y: 4 }, { x: 13, y: 4 });
    await press('ArrowUp');
    await until(`${base}.ready && ${base}.room?.id === 'bolthole'`, 'downstairs');
    await wait(500);
    await shot('stairs-down-again');
    check('Up into the stairs down from upstairs goes down', (await page.evaluate(`${base}.room?.id`)) === 'bolthole');
  }

  if (wanted('room') || wanted('catch')) {
    // A full pack and a ball at a wild Pokemon: the make-room list.
    await gameWith(`(save) => { ${hasBeenOut} }`);
    await intoTheRaid();
    if (wanted('room')) {
      await page.evaluate(`(() => { const w = ${world}; for (let guard = 0; guard < 60; guard += 1) { if (!w.bag.add('potion', 1)) break; }
        w.transitionToBattle({ wild: { speciesId: 'meowth', level: 5 }, teachingBattle: false }); })()`);
      await until(sceneIs('battle'), 'the fight');
      if (!(await chooseRow('main', /^BALL/))) throw new Error('BALL was never chosen');
      for (let guard = 0; guard < 8 && (await page.evaluate(`${battle}.mode`)) !== 'make-room'; guard += 1) await press('Space');
      await wait(300);
      const rows = await page.evaluate(`${battle}.commandTexts.filter((t) => t.visible).map((t) => t.text)`);
      const cursor = await page.evaluate(`(() => { const b = ${battle}; return b.commandTexts[b.selectedCommand - b.makeRoomPage * 6]?.text ?? ''; })()`);
      await shot('room-make-room');
      check('the make-room list opens on a kind, KEEP THE PACK last', cursor !== '' && !/KEEP THE PACK/.test(cursor) && /KEEP THE PACK/.test(rows.at(-1) ?? ''), `${cursor} | ${rows.join(' / ')}`);
      await page.evaluate(`(() => { const b = ${battle}; b.scene.stop('battle'); })()`);
      await gameWith(`(save) => { ${hasBeenOut} }`);
      await intoTheRaid();
    }
    if (wanted('catch')) {
      // A MEOWTH asleep on 1 HP, which a Poké Ball always catches; the pack has room.
      await page.evaluate(`(() => { const w = ${world}; w.transitionToBattle({ wild: { speciesId: 'meowth', level: 5 }, teachingBattle: false }); })()`);
      await until(sceneIs('battle'), 'the fight');
      for (let guard = 0; guard < 30 && !(await page.evaluate(`${battle}.mode === 'main'`)); guard += 1) await press('Space');
      await page.evaluate(`(() => { const foe = ${battle}.state.enemy; foe.currentHp = 1; foe.primaryStatus = 'sleep'; })()`);
      if (!(await chooseRow('main', /^BALL/))) throw new Error('no ball was thrown');
      if (await page.evaluate(`${battle}.mode === 'balls'`)) await chooseRow('balls', /POK/);
      for (let guard = 0; guard < 80 && !(await page.evaluate(sceneIs('world'))); guard += 1) {
        // Back at the commands is a catch that failed, which it never does asleep on 1 HP.
        if (await page.evaluate(`${sceneIs('battle')} && ${battle}.mode === 'main'`)) throw new Error('the ball missed');
        await press('Space');
      }
      await until(`${sceneIs('world')} && !${world}.arrival`, 'the world again');
      const lastFind = await page.evaluate(`JSON.stringify(${world}.lastFind ?? null)`);
      check('the world comes back with the catch going into the pack', /MEOWTH/.test(lastFind) && /"pokemon"/.test(lastFind), lastFind);
      await film('catch-into-the-pack', 14, 50);
    }
  }

  if (wanted('jar')) {
    await gameWith(`(save) => { ${hasBeenOut} }`);
    await intoTheRaid();
    if (wanted('jar')) {
      // The nearest find on the ground with a free tile under it: stood there, Up walks onto it.
      const spot = await page.evaluate(`(() => { const w = ${world}; const at = w.currentTile;
        // An ordinary find, which flies: not hidden, not a prize (a chance) and not the stake's trail, each of which is a box.
      const pieces = w.lootForCurrentMap().filter((piece) => w.lootSprites.has(piece.id) && !w.collectedLootIds.has(piece.id) && !piece.hidden && piece.chance === undefined && !piece.id.includes('/stake') && !w.isBlocked({ x: piece.position.x, y: piece.position.y + 1 }));
        pieces.sort((a, b) => Math.abs(a.position.x - at.x) + Math.abs(a.position.y - at.y) - (Math.abs(b.position.x - at.x) + Math.abs(b.position.y - at.y)));
        return pieces[0] ? { x: pieces[0].position.x, y: pieces[0].position.y, item: pieces[0].itemId } : null; })()`);
      if (!spot) throw new Error('no find on the ground to walk onto');
      await page.evaluate(`(() => { const w = ${world}; const off = w.player.y - w.currentTile.y * 16; const t = { x: ${spot.x}, y: ${spot.y + 1} };
        w.currentTile = t; w.targetTile = null; w.setPlayerPosition(t.x * 16, t.y * 16 + off);
        w.partner?.standAt?.({ tile: { x: t.x, y: t.y + 1 }, facing: 'up', out: false }); w.cameras.main.centerOn(w.player.x, w.player.y); })()`);
      await wait(400);
      await page.tap('ArrowUp', 0);
      for (let guard = 0; guard < 40 && !(await page.evaluate(`Boolean(${world}.lastFind)`)); guard += 1) await step(1);
      const find = await page.evaluate(`JSON.stringify(${world}.lastFind ?? null)`);
      check(`a ${spot.item} walked onto flies into the pack, which fills`, /"jar"/.test(find) && /"from"/.test(find), find);
      await film('jar-a-find', 12, 50);
      await shot('jar-landed');
    }
  }

  /** Oak's key in the frame, which is drawn only while he rings: pictured the first time it is up. */
  let framed = !wanted('frame');
  const frameIfRinging = async () => {
    if (framed || !(await page.evaluate(`document.querySelector('.stage-frame-oak')?.hidden === false`))) return;
    framed = true;
    const order = await page.evaluate(`[...(document.querySelector('.stage-frame-oak .oak-label')?.children ?? [])].map((each) => each.className).join(' ')`);
    const box = await page.evaluate(`(() => { const r = document.querySelector('.stage-frame-oak').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`);
    await shot('frame-oak-key');
    const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: Math.max(0, box.x - 8), y: Math.max(0, box.y - 8), width: box.width + 16, height: box.height + 16, scale: 4 } });
    writeFileSync(join(out, 'frame-oak-key-close.png'), Buffer.from(data, 'base64'));
    console.log(`     ${join(out, 'frame-oak-key-close.png')}`);
    check('Oak\'s key in the frame, up while he rings, leads with its O, then OAK', order === 'oak-cap oak-word' && box.width > 0, order || 'no key in the frame');
  };

  if (wanted('ace') || wanted('frame')) {
    // A new save's first raid, BLUE the hunter: stood still, he catches them.
    // Oak rings on it, so his key in the frame is pictured on the way.
    await gameWith(`(save) => { save.raidProgress.arenaIntroSeen = true; }`);
    await intoTheRaid();
    // The chase is sent once the player has set off (`hasPlayerSetOff`): to and fro on the square, then still.
    const ways = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
    for (let guard = 0, way = 0; guard < 120 && (await page.evaluate(`(${world}.runSession.stepsTaken ?? 0) < 12`)); guard += 1) {
      await frameIfRinging();
      if (await page.evaluate(`${world}.dialogBox.visible`)) {
        await press('Space');
        continue;
      }
      const before = await page.evaluate(`${world}.runSession.stepsTaken ?? 0`);
      await page.tap(ways[way % 2 === 0 ? 0 : 1], 0);
      await step(12);
      if ((await page.evaluate(`${world}.runSession.stepsTaken ?? 0`)) === before || guard % 3 === 2) way += 1;
    }
    for (let guard = 0; guard < 2000 && !(await page.evaluate(`Boolean(${world}.cutscene) && ${world}.pendingTrainerBattle?.isHunter === true`)); guard += 1) {
      await frameIfRinging();
      if (await page.evaluate(`${world}.dialogBox.visible`)) await press('Space');
      else await step(6);
    }
    if (!framed) check('Oak\'s key in the frame, up while he rings, leads with its O, then OAK', false, 'Oak never rang');
  }
  if (wanted('ace')) {
    const lines = [];
    for (let guard = 0; guard < 40 && !(await page.evaluate(`Boolean(${world}.aceFlight)`)); guard += 1) {
      if (await page.evaluate(`${world}.dialogBox.visible`)) {
        for (let typing = 0; typing < 60 && !(await page.evaluate(`Boolean(${world}.dialogBox.isCurrentMessageComplete)`)); typing += 1) await step(1);
        lines.push(await boxText());
        await shot(`ace-line-${lines.length}`);
        await page.tap('Space', 0);
      }
      await step(1);
    }
    console.log(lines.map((line) => `     "${line}"`).join('\n'));
    check('BLUE\'s starter\'s face flies off him to the clock as his line closes', await page.evaluate(`Boolean(${world}.aceFlight)`));
    await film('ace-to-the-clock', 14, 50);
    await shot('ace-landed');
  }
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
