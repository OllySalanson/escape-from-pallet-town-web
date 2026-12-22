// The moment before a jump, over the player's shoulder at THE RAID ARENA's pit
// (`src/game/base/overTheShoulder.ts`), as a new player, a second and third
// jump and a veteran of twenty raids meet it, on any window or phone.
//
//   node tools/playtest/overTheShoulder.mjs <test-mode build url> <out-dir>
//        [--at=first,offer,third,twentieth,lone] [--sizes=1280x720,small,portrait,narrow]
//        [--save=<save.json>] [--hour=13] [--quick] [--through] [--far] [--port=N]
//
// `--at` is how far on the save is: a first jump; a second with a catch Oak
// offers a place; a third, with a friend on the cap; a twentieth, with six and
// every way in reached; and a veteran's save with its partner alone. `--save`
// plays somebody's own save instead (`src/game/save/realSave.*.fixture.json`
// are testers', from before this view). `--sizes` is a window, or a phone of `phone.mjs`, which is then played by touch alone.
// `--hour` is the player's own clock. `--quick` takes the pictures and leaves
// out the checks that go round everything there is to choose. `--through`
// films the jump on to the ground, and holds that nothing moves the raid's view
// but the landing's own drop (`src/game/feel/landingDrop.ts`). `--far` goes up to
// it by the telescope instead of the runner: the way in farthest round the rail is
// picked through the glass, with a move waiting to be asked about on the way, and
// it is still the one chosen at the edge, after a step back, and where they land.
//
// It walks up the runner, and then, wherever it is played: JUMP is on the
// screen and nothing on it is cut off; a mash of the key or the finger that
// brought them here jumps nowhere; every way in is gone round to and back; what
// the raid is for and its sky the same, from the third raid; the way back steps
// them out of the gate with nothing spent, and walking up again looks down
// again; and a press after a rest goes over and lands on the way in chosen.
// Exits 1 on any failure, with a picture of each step.
import { mkdirSync, readFileSync } from 'node:fs';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, MISSION_LADDER, SAVE_KEY, atTheEdge, edgeShows, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url = 'http://localhost:4173/', out = 'over-the-shoulder-shots'] = args.filter((arg) => !arg.startsWith('--'));
const own = option('save') ? readFileSync(option('save'), 'utf8') : null;
const stages = own ? ['saved'] : (option('at') ?? 'first,third,twentieth').split(',');
const sizes = (option('sizes') ?? '1280x720').split(',');
const hour = Number(option('hour') ?? 13);
const quick = args.includes('--quick');
const through = args.includes('--through');
const far = args.includes('--far');
const FRAME_MS = 1000 / 60;
mkdirSync(out, { recursive: true });

const LANDINGS = ['greystone-vale', 'greystone-vale-moor-top', 'greystone-vale-the-quarry', 'greystone-vale-stepping-stones', 'greystone-vale-farmhouse', 'greystone-vale-the-dam'];
const mon = (id, speciesId, level, hp = 9999) => ({ id, pokemon: { speciesId, level, currentHp: hp, xp: 0, moves: [], pendingMoves: [], primaryStatus: null, heldItemId: null } });
const SAVES = {
  first: { raids: 0, missions: 0, team: [] },
  offer: { raids: 1, missions: 1, team: [mon('t-pidgey', 'pidgey', 5)], leftHome: true },
  third: { raids: 2, missions: 2, team: [mon('t-pidgey', 'pidgey', 6), mon('t-meowth', 'meowth', 6)] },
  lone: { raids: 12, missions: 6, team: [], ways: 3 },
  twentieth: {
    raids: 19,
    missions: 10,
    ways: 6,
    grown: true,
    team: [mon('t-pidgeotto', 'pidgeotto', 22), mon('t-meowth', 'meowth', 19), mon('t-pikachu', 'pikachu', 21), mon('t-geodude', 'geodude', 20, 21), mon('t-oddish', 'oddish', 17)],
  },
};

/** Picks the way in farthest round the rail through the telescope, and holds it is the one jumped into (`--far`). */
async function farPick({ page, base, key, wait, until, shot, check, edge }) {
  const chosen = () => base('b.kit.flow.insertionId');
  const stance = await base('({ ...b.arenaTelescopes[1].stance })');
  await base(`(b.scene.restart({ room: 'raid-arena', at: ${JSON.stringify(stance)}, facing: 'up' }), 0)`);
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && Boolean(b.kit) && b.currentTile.x === ${stance.x}; })()`, 'the telescope');
  await wait(600);
  await key('Space');
  await until(`${GAME}.scene.getScene('base').telescope?.isOpen === true`, 'the glass');
  await wait(300);
  const under = await base('b.telescope.wayIn?.id ?? null');
  const tiles = await base(`b.arena.share.landings.map((each) => ({ id: each.id, x: each.tile.x, y: each.tile.y }))`);
  const from = tiles.find(({ id }) => id === under);
  const away = ({ x, y }) => Math.hypot(x - from.x, y - from.y);
  const picked = tiles.reduce((best, each) => (away(each) > away(best) ? each : best)).id;
  for (let turn = 0; turn < tiles.length && (await base('b.telescope.wayIn?.id')) !== picked; turn += 1) {
    await key('KeyE');
    await wait(350);
  }
  await shot('far-1-through-the-glass');
  check(picked !== under && (await base('b.telescope.wayIn?.id')) === picked, `${picked} is picked through the glass, not ${under} under their feet`);
  await key('Space');
  await until(`${sceneIs('hub')} || ${atTheEdge}`, 'the move asked about, or the edge');
  const asked = await page.evaluate(sceneIs('hub'));
  check(asked, 'a move waiting is asked about before the edge');
  if (asked) {
    await wait(1200);
    await shot('far-2-a-move-to-learn');
    check((await chosen()) === picked, 'and the pick is held while it is');
    for (let guard = 0; guard < 6 && (await page.evaluate(sceneIs('hub'))); guard += 1) {
      await key('Escape');
      await wait(500);
    }
  }
  await until(atTheEdge, 'JUMP');
  await wait(900);
  await shot('far-3-at-the-edge');
  check((await edge()).chosen === picked && (await chosen()) === picked, `the edge is over ${(await edge()).place}, the one picked`);
  await key('Escape');
  await until(`!${GAME}.scene.getScene('base').edge`, 'the rail again');
  await wait(1500);
  check((await chosen()) === picked, 'a step back keeps it');
  await key('Space');
  await until(atTheEdge, 'JUMP again');
  await wait(900);
  check((await edge()).chosen === picked, 'and so does looking down again');
  await key('Space');
  await until(sceneIs('world'), 'the raid');
  await until(`!${GAME}.scene.getScene('world').arrival`, 'the landing');
  await shot('far-4-landed');
  const landed = await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); const { insertion } = w.runSession.plan; return { id: insertion.id, stood: { ...w.currentTile }, way: { ...insertion.position } }; })()`);
  check(landed.id === picked && Math.abs(landed.stood.x - landed.way.x) + Math.abs(landed.stood.y - landed.way.y) <= 2, `and the jump lands there (${JSON.stringify(landed)})`);
}

const faults = [];
const browserAt = async (window) => (option('port') ? attachBrowser(Number(option('port')), { window }) : launchBrowser({ window }));

for (const stage of stages) {
  for (const size of sizes) {
    const phone = DEVICES[size] ? { ...DEVICES[size], deviceScaleFactor: 2 } : null;
    const [width, height] = phone ? [phone.width, phone.height] : size.split('x').map(Number);
    const name = `${stage}-${size}${hour === 13 ? '' : `-${hour}h`}`;
    const check = (ok, what) => {
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${what}`);
      if (!ok) faults.push(`${name}: ${what}`);
    };
    const browser = await browserAt({ width, height });
    try {
      const page = await browser.openPage('about:blank');
      if (phone) await emulateDevice(page, phone);
      else await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      const shift = ((hour - new Date().getHours() + 24) % 24) * 3600000;
      await page.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `(() => { const D = Date; const shift = ${shift}; class F extends D { constructor(...a) { if (a.length === 0) { super(D.now() + shift); } else { super(...a); } } static now() { return D.now() + shift; } } window.Date = F; })()`,
      });
      const frames = (count) => page.evaluate(`${GAME}.stepFrames(${count}, ${FRAME_MS})`);
      const wait = (ms) => frames(Math.max(1, Math.round(ms / FRAME_MS)));
      const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
      const until = async (expression, what) => {
        for (let tries = 0; tries < 900; tries += 1) {
          if (await page.evaluate(expression)) return;
          await frames(3);
        }
        await page.screenshot(`${out}/${name}-stuck.png`);
        throw new Error(`${name}: never saw ${what}`);
      };
      const key = async (code) => {
        await page.keyDown(code);
        await frames(2);
        await page.keyUp(code);
        await frames(1);
      };
      const shot = async (what) => {
        // A driver's key takes a phone out of touch play; a finger puts it back, as the phone would show it.
        if (phone) {
          await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
          await frames(2);
        }
        await page.screenshot(`${out}/${name}-${what}.png`);
      };
      const edge = () => page.evaluate(edgeShows);
      /** Where on the page a part of the view is: the middle of what a pointer presses for it. */
      const partAt = (test) =>
        page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); const hit = b.edge?.view.targets.findLast((each) => (${test})(each.target)); if (!hit) return null;
          const canvas = ${GAME}.canvas.getBoundingClientRect(); const by = canvas.width / b.scale.width;
          return { x: canvas.left + (hit.rect.x + hit.rect.width / 2) * by, y: canvas.top + (hit.rect.y + hit.rect.height / 2) * by, wide: hit.rect.width * by, tall: hit.rect.height * by }; })()`);
      const tapAt = async ({ x, y }) => {
        const points = [{ x: Math.round(x), y: Math.round(y) }];
        await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
        await frames(2);
        await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await frames(1);
      };
      /** One press of a part of the view: a key at a keyboard, and a finger on the thing itself on a phone. */
      const does = async (what) => {
        const [code, test] = {
          jump: ['Space', `(t) => t.on === 'jump'`],
          back: ['Escape', `(t) => t.on === 'back'`],
          placeOn: ['ArrowRight', `(t) => t.on === 'place' && t.by === 1`],
          goalOn: ['ArrowRight', `(t) => t.on === 'goal' && t.by === 1`],
          skyOn: ['ArrowRight', `(t) => t.on === 'sky' && t.by === 1`],
        }[what];
        if (!phone) {
          await key(code);
          return true;
        }
        const at = await partAt(test);
        if (!at) return false;
        await tapAt(at);
        return true;
      };
      const load = async () => {
        await page.send('Page.navigate', { url });
        await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 120000 });
        await page.evaluate(`${GAME}.pauseLoop()`);
      };

      // A save as far on as this one is, as the game itself wrote it.
      await load();
      await wait(600);
      await key('Space');
      await until(sceneIs('base'), 'the harbour');
      await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('squirtle') === true`, 'the starter');
      await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the save');
      if (own) await page.evaluate(`localStorage.setItem('${SAVE_KEY}', ${JSON.stringify(own)})`);
      else await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress;
        const { raids, missions, team, ways, grown, leftHome } = ${JSON.stringify(SAVES[stage])};
        const ladder = ${JSON.stringify(MISSION_LADDER)};
        p.cloudEarned = missions; p.cloudLifted = missions;
        p.errands = [...(p.errands ?? []).filter((e) => !ladder.slice(0, missions).includes(e.id)), ...ladder.slice(0, missions).map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 1 }))];
        if (raids > 0) {
          p.errands.push({ id: ladder[missions], status: 'started', found: 0, lossesHeard: 0 });
          p.raidRecord = { 'greystone-vale': { deployed: raids, extracted: raids, wiped: 0 } };
          p.firstContractExtracted = true;
          p.pokedexOwned = [7, 16, 52];
          p.firstWordsHeard = [...new Set([...(p.firstWordsHeard ?? []), 'replay', 'rail', 'benchCatch', 'stakes'])];
          p.keysLearned = [...new Set([...(p.keysLearned ?? []), 'walk', 'rail'])];
        }
        if (ways) { p.reachedInsertions = ${JSON.stringify(LANDINGS)}.slice(0, ways); p.standingContractsBanked = 6; Object.assign(save.stash.items, { 'poke-ball': 8, 'great-ball': 3, potion: 9, 'super-potion': 3, 'expedition-pack': 1 }); }
        const partner = save.stash.pokemon[0];
        if (grown) Object.assign(partner.pokemon, { speciesId: 'wartortle', level: 24, moves: [], currentHp: 9999 });
        if (${far}) partner.pokemon.pendingMoves = ['Rapid Spin'];
        for (const each of team) { save.stash.pokemon.push(each); save.stash.boxes?.[0]?.pokemonIds.push(each.id); }
        if (raids > 0) {
          p.lastBench = [partner.id, ...(leftHome ? [] : team.map((each) => each.id))];
          p.benchKnown = p.lastBench;
          p.benchRaids = raids;
        }
        localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
      await load();
      await wait(600);
      await key('Space');
      await until(`${sceneIs('base')} && ${GAME}.scene.getScene('base').ready`, 'the harbour again');
      await page.evaluate(`(${GAME}.scene.getScene('base').scene.restart({ room: 'raid-arena', at: { x: 35, y: 57 }, facing: 'up' }), 0)`);
      await frames(4);
      const free = `(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && !b.edge && !b.boxQuestion && !b.dialogBox?.visible; })()`;
      for (let guard = 0; guard < 200 && !(await page.evaluate(free)); guard += 1) {
        if (await base(`b.dialogBox?.visible === true`)) await key('Space');
        await wait(100);
      }
      await wait(600);
      if (far) {
        await farPick({ page, base, key, wait, until, shot, check, edge });
        continue;
      }
      await shot('1-the-gate');

      // Up the runner and through the gate, and the carpet does the rest. A catch who has never been is offered first.
      const walkUp = async () => {
        await page.keyDown('ArrowUp');
        // A driver's key takes a phone out of touch play, and nobody walks up to it on a phone with a key.
        if (phone) await page.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
        await until(`Boolean(${GAME}.scene.getScene('base').edge) || Boolean(${GAME}.scene.getScene('base').boxQuestion)`, 'the edge, walked up to');
        // Held on into the view, as a hand does.
        if (await base('Boolean(b.edge)')) await wait(250);
        await page.keyUp('ArrowUp');
      };
      await walkUp();
      const offered = await base('Boolean(b.boxQuestion)');
      if (stage === 'offer') check(offered, 'a catch who has never been is offered a place first');
      if (offered) {
        await wait(700);
        await shot('2-offered');
        await key('Space');
      }
      await until(atTheEdge, 'JUMP');
      check((await edge()).row === 'place', 'the key held walking in chooses nothing');
      // The press that is still going as it comes up: nobody goes over on that.
      // A finger's mash is on the spot JUMP comes up in, from before it is drawn.
      const mashed = async () => {
        const spot = await page.evaluate(`(() => { const box = ${GAME}.canvas.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.bottom - 40 }; })()`);
        for (let press = 0; press < 5; press += 1) {
          if (phone) await tapAt(spot);
          else await key('Space');
          await wait(90);
        }
        return base(`Boolean(b.jump) || !b.edge || !${sceneIs('base')} || ${sceneIs('team')}`);
      };
      check(!(await mashed()), 'a mash of the press that brought them here jumps nowhere and opens nothing');
      await wait(900);
      await shot('3-at-the-edge');
      const first = await edge();
      console.log(`     ${JSON.stringify(first)}`);
      const jumpButton = await partAt(`(t) => t.on === 'jump'`);
      check(jumpButton !== null && jumpButton.x - jumpButton.wide / 2 >= 0 && jumpButton.y + jumpButton.tall / 2 <= height + 16 && jumpButton.x + jumpButton.wide / 2 <= width, `JUMP is whole on the screen (${JSON.stringify(jumpButton)})`);
      if (phone) check(jumpButton.tall >= 40 && jumpButton.wide >= 60, `and a thumb across (${Math.round(jumpButton.wide)}x${Math.round(jumpButton.tall)})`);
      check(first.team.filter(({ onTheCap }) => onTheCap).length <= 1 && first.team[0]?.safe === true, 'the partner is safe, and at most one is on the cap');
      if (stage === 'first') {
        check(first.rows.length === 1 && first.goal === null && first.clock === null, 'a first jump is only who and where');
        check((await partAt(`(t) => t.on === 'back'`)) === null, 'with no cross to press by mistake');
        check(first.ship === true, "TEAM PLANET's ship is out there to go after");
      }

      if (!quick) {
        // Every way in, right round and back to where it was.
        const seen = [];
        for (let step = 0; step < first.ways.length; step += 1) {
          const now = await edge();
          seen.push(now.chosen);
          if (first.ways.length > 1) {
            await wait(700);
            await shot(`4-way-${step}-${now.chosen.replace('greystone-vale', 'gv')}`);
            await does('placeOn');
          }
        }
        check(new Set(seen).size === first.ways.length && (await edge()).chosen === first.chosen, `every way in is gone round to (${first.ways.length})`);
        for (const [row, on, read] of [['goal', 'goalOn', (each) => JSON.stringify(each.goal)], ['sky', 'skyOn', (each) => each.sky]]) {
          if (!first.rows.includes(row)) continue;
          if (!phone) await key('ArrowUp');
          await wait(200);
          const tried = [];
          for (let step = 0; step < 8 && !(tried.length > 1 && tried[0] === read(await edge())); step += 1) {
            tried.push(read(await edge()));
            await wait(300);
            await shot(`5-${row}-${step}`);
            // With nothing to be for there is no ribbon for a finger until the row is chosen: a finger steps from the ribbon itself.
            if (!(await does(on))) break;
          }
          check(new Set(tried).size > 1, `the ${row} goes round: ${tried.join(' ')}`);
        }
        if (!phone) for (let down = 1; down < first.rows.length; down += 1) await key('ArrowDown');

        // Back out, with nothing spent, and up to it again. On a first jump there is no way back: Oak has walked them here to go.
        if (!first.ship) {
          await does('back');
          await until(`!${GAME}.scene.getScene('base').edge && !${GAME}.scene.getScene('base').targetTile && !${GAME}.scene.getScene('base').walkPlan`, 'the hall again');
          await wait(400);
          check(await base(`b.currentTile.y === 53 && !b.jump`), 'the way back is a step out of the gate');
          await wait(1800);
          await shot('6-back-in-the-hall');
          check(await page.evaluate(free), 'and stood there, nothing opens on them');
          await walkUp();
          await until(atTheEdge, 'JUMP again');
        }
      }

      // And over, after a rest.
      await wait(500);
      const going = await edge();
      await does('jump');
      await until(`Boolean(${GAME}.scene.getScene('base')?.jump)`, 'the jump');
      for (const [at, what] of [[250, 'wind-up'], [700, 'leap'], [1100, 'over']]) {
        for (let guard = 0; guard < 400 && (await base(`Boolean(b.jump) && b.jump.elapsedMs < ${at}`)); guard += 1) await frames(1);
        if (await base('Boolean(b.jump)')) await shot(`7-${what}`);
      }
      await until(sceneIs('world'), 'the raid');
      check((await page.evaluate(`${GAME}.scene.getScene('world').runSession.plan.insertion.id`)) === going.chosen, `and lands on ${going.place}`);
      if (through) {
        const views = [];
        for (let frame = 0; frame < 84; frame += 1) {
          views.push(await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); const { scrollX: x, scrollY: y } = w.cameras.main; return { x, y, falling: Boolean(w.arrival), landed: w.arrival ? w.arrival.landed : true }; })()`));
          if (frame % 4 === 0) await shot(`8-down-${String(frame).padStart(2, '0')}`);
          await frames(1);
        }
        const rest = views.at(-1);
        const off = views.map(({ x, y }) => ({ x: Math.round(x - rest.x), y: Math.round(y - rest.y) }));
        const down = views.findIndex(({ landed }) => landed);
        console.log(`     the view from the raid opening, a frame at a time, up and down: ${off.map(({ y }) => y).join(' ')} (down on ${down})`);
        // The first frame is the scene being built, before its view has been put anywhere.
        check(down > 1 && off.slice(1, down).every(({ x, y }) => x === 0 && y === 0), 'the view of the raid is still until they touch down');
        const landing = off.slice(down);
        check(landing.every(({ x, y }) => x === 0 && Math.abs(y) <= 8) && landing.some(({ y }) => y !== 0) && !rest.falling, 'and only drops with the landing, and comes back to rest');
      }
    } catch (error) {
      faults.push(String(error?.message ?? error));
      console.error(error);
    } finally {
      await browser.close();
    }
  }
}
console.log(faults.length === 0 ? '\nEvery check passed.' : `\n${faults.length} failed:\n${faults.join('\n')}`);
process.exit(faults.length === 0 ? 0 : 1);
