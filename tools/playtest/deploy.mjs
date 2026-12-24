// The way from the title screen into a raid, for every driver here.
//
// A fresh save is offered one insertion, the Floodplain's front door. Anywhere
// else is reached the way a player reaches it: the game writes its own save, its
// `raidProgress` (and nothing else but HP) is edited to what that player's would
// say, the page is reloaded and the raid is deployed from the lobby that save
// opens on - so a gate is open because the raid was built with it open, and an
// insertion is dropped into because its row in the loadout was clicked, not
// because a scene's private state was poked.
import { readFileSync } from 'node:fs';
import { sleep } from './browser.mjs';

export const SAVE_KEY = 'escape-from-pallet-town.save.v1';
export const GAME = 'window.__escapeFromPalletTownGame__';
/**
 * Each mission's errand, in the order the harbour's cloud lifts
 * (`base/bankMissions.ts` `BANK_MISSIONS`; `deploy.test.mjs` keeps the two the same).
 */
export const MISSION_LADDER = ['medicine-bag', 'bolthole-key', 'oaks-parcel', 'brocks-crate', 'tackle-box', 'old-amber', 'pattern-book', 'watering-can', 'library-book', 'feed-sack', 'ships-bell', 'champion-belt', 'coin-case', 'sun-hat'];
/**
 * For a page: a save's `raidProgress` with every mission home and the whole
 * harbour awake, its one party over (`base/harbourAwake.ts`) and the first gym
 * shown through the telescope (`base/firstGym.ts`). Without those the party is
 * still owed, or Oak's walk up to the glass: they play over the yard on CONTINUE
 * and hold the keys, and a driver walks and presses at nothing until it gives up.
 */
export const WHOLE_HARBOUR = `((progress) => ({ ...progress, cloudEarned: ${MISSION_LADDER.length}, cloudLifted: ${MISSION_LADDER.length},
  errands: ${JSON.stringify(MISSION_LADDER)}.map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 1 })),
  firstWordsHeard: [...new Set([...(progress.firstWordsHeard ?? []), 'harbourAwake', 'firstGym'])] }))`;
/**
 * The Day-Care Man's own tile (`base/dayCarePen.ts`): he is faced from the west.
 * Read off the source and not typed here: the harbour moved 24 rows on
 * 30 Nov 2026 and a typed y walked to the sea wall.
 */
export const DAY_CARE_KEEPER = (() => {
  const source = readFileSync(new URL('../../src/game/base/dayCarePen.ts', import.meta.url), 'utf8');
  const found = /export const DAY_CARE_KEEPER: DayCareKeeper = \{[^]*?position: \{ x: (\d+), y: (\d+) \}/.exec(source);
  if (!found) throw new Error("DAY_CARE_KEEPER's position is not where deploy.mjs reads it, in src/game/base/dayCarePen.ts");
  return { x: Number(found[1]), y: Number(found[2]) };
})();
/**
 * An `openPage` `init` for a driver that plays what becomes of a raid that
 * cannot be taken up after a reload: storage refuses the raid's record
 * (`run/raidResume.ts`), so a reload mid-raid is settled as abandoned, as it
 * was before raids were written down.
 */
export const NO_RAID_RESUME = `(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (key, value) { if (String(key).includes('.raid-resume')) throw new DOMException('refused', 'QuotaExceededError'); return set.call(this, key, value); }; })();`;
/**
 * An `openPage` `init` that has the player's clock at two in the afternoon,
 * whenever the driver is run: the harbour keeps their hours (`base/harbourLight.ts`),
 * so at three in the morning it is dark and the Day-Care Man has gone in.
 */
export const AFTERNOON = `(() => {
  const Real = Date, shift = ((14 - new Date().getHours() + 24) % 24) * 3600000;
  globalThis.Date = class extends Real {
    constructor(...given) { if (given.length) super(...given); else super(Real.now() + shift); }
    static now() { return Real.now() + shift; }
  };
})()`;
export const sceneIs = (key) => `${GAME}?.scene.getScenes(true).some((s) => s.scene.key === '${key}')`;
/**
 * NEW GAME opens on a film (`src/game/film/robbery.ts`) everywhere but test
 * mode. Skips it with a key as soon as it will take one, as a player in a
 * hurry does; back once the game has gone on, film or no film.
 */
export async function skipTheFilm(page) {
  const film = `${GAME}?.scene.getScenes(true).find((s) => s.scene.key === 'film')`;
  const past = `(${sceneIs('base')} || ${sceneIs('starter')})`;
  await page.waitFor(`${past} || ${film}?.describeForTest?.().skippable === true`, { what: 'the opening film, or the game', timeoutMs: 60_000 });
  if (await page.evaluate(`Boolean(${film})`)) {
    await page.tap('KeyQ');
  }
}
/** True from the moment a jump over the edge has begun until the raid is under way. */
const GOING_OVER = `(() => { const scenes = ${GAME}.scene.getScenes(true).map((s) => s.scene.key); return scenes.includes('world') || Boolean(${GAME}.scene.getScene('base')?.jump); })()`;
/** The view over the player's shoulder at the pit's edge, with JUMP up and listening (`base/atTheEdge.ts`). */
export const atTheEdge = `(() => { const b = ${GAME}?.scene.getScene('base'); return b?.sys.isActive() === true && !b.jump && !b.arenaPanel && b.edge?.describeForTest().ready === true; })()`;
/** What that view shows, as JSON: the way in, what it is for, the sky, the clock, a warning and the team (`OverTheShoulderView.describeForTest`). */
export const edgeShows = `(${GAME}.scene.getScene('base')?.edge?.describeForTest() ?? null)`;
/** Chooses a way in from the edge, true once it is the one chosen: the light on it pressed, wherever on the screen it is. */
export const landOn = (insertion) =>
  `(() => { const { edge, kit } = ${GAME}.scene.getScene('base'); const id = ${JSON.stringify(insertion)}; if (!edge || !kit) return false; if (kit.flow.insertionId === id) return true; if (!edge.describeForTest().ways.includes(id)) return false; edge.land(id); return kit.flow.insertionId === id; })()`;

/**
 * Over the edge from the view over the shoulder. SPACE is no jump inside
 * 300ms of the press before it (`base/overTheShoulder.ts` `pressJumps`), so
 * each is given a rest first, as a hand gives it.
 */
export async function goOver(page, { press, until, wait } = {}) {
  const tap = press ?? ((code) => page.tap(code, 60));
  const settle = wait ?? sleep;
  for (let tries = 0; tries < 12 && !(await page.evaluate(GOING_OVER)); tries += 1) {
    await settle(420);
    if (await page.evaluate(atTheEdge)) {
      await tap('Space');
    }
    await settle(120);
  }
  await (until ?? ((expression, what) => page.waitFor(expression, { what })))(GOING_OVER, 'the jump');
}

/**
 * An expression that puts a Pokemon in the raid party on the loadout and is
 * true once it is there - the named one, or with no name whichever row comes
 * first. A row is only clicked when it is not already in the party: a vault's
 * only Pokemon is packed by default (`DeploymentFlow.packLonePokemon`), and
 * clicking its row again would take it back out.
 */
/**
 * Somebody the player has, and one of them already going. TEAM is the bench:
 * whoever is coming sits on it (`.is-coming`) and everybody else is on the lawn,
 * and choosing one of them is a look - the foot has the press that moves them.
 */
const BENCH_ROW = '.team-one[data-mon]';
const going = `(b) => b.classList.contains('is-coming')`;
/** Chooses one and presses the foot's one button for them. */
const moveThem = `(b) => { b.focus(); document.querySelector('.team-menu [data-hand="act"]:not([aria-disabled])')?.click(); }`;

export const takePokemon = (name = null) =>
  `(() => { const wanted = ${JSON.stringify(name?.toLowerCase() ?? '')}; const rows = [...document.querySelectorAll(${JSON.stringify(BENCH_ROW)})].filter((b) => (b.getAttribute('aria-label') ?? '').toLowerCase().includes(wanted)); if (rows.length === 0) return false; if (rows.some(${going})) return true; const row = rows.find((b) => !b.classList.contains('is-fainted') && !b.classList.contains('is-away')); if (!row) return false; (${moveThem})(row); return true; })()`;

/**
 * An expression that has one of those going stay at home, and is true once they
 * do. Asked every so often rather than every time: the row is drawn again a
 * frame after it is, and a second press has them along again.
 */
const staysHome = (name) =>
  `(() => { const b = [...document.querySelectorAll('.team-one.is-coming')].find((each) => (each.getAttribute('aria-label') ?? '').toLowerCase().includes(${JSON.stringify(name.toLowerCase())})); if (!b) return true; const asked = (window.__staysHome = (window.__staysHome ?? -1) + 1); if (asked % 12 === 0) { (${moveThem})(b); } return false; })()`;

/** An expression that puts one of those going in front, and is true once they lead. The last one going cannot be stood down, so this is how the lead changes. */
export const leadWith = (name) =>
  `(() => { const all = [...document.querySelectorAll('.team-one.is-coming')]; const b = all.find((each) => (each.getAttribute('aria-label') ?? '').toLowerCase().includes(${JSON.stringify(name.toLowerCase())})); if (!b) return false; if (b === all[0]) return true; b.focus(); document.querySelector('.team-menu [data-hand="first"]')?.click(); return false; })()`;

/**
 * Walks the base to one of its keepers' doors, goes in, and speaks to the keeper.
 *
 * The lobby used to be a screen with four cards on it, so every driver here
 * reached a base screen by clicking `button[data-view=...]`. It is a map now
 * (`src/game/scenes/BaseScene.ts`), and every building on it is a room with its
 * keeper inside (`src/game/base/rooms.ts`): the screens are unchanged and what
 * changed is that you walk to them. The route is worked out over the scene's
 * own collision and the scene's own door list rather than typed here, so a
 * redrawn base moves the walk with it.
 *
 * `door` is a `BASE_DOORS` id: `raid-arena`, `oaks-lab`, `pokemon-centre`,
 * `brocks-workshop` or `bills-cottage`. Inside most, the interact key on the door mat is the keeper's
 * screen - the one-key way in a player re-kitting takes - so that is what this
 * presses. A driver already in the right room (backed out of its screen) just
 * presses it again; one in another room walks back out first. THE RAID ARENA has
 * no keeper's screen: everything is on its floor, so a walk into it goes on to
 * the bench and opens that (`openHallPanel`). Nor have the others, whose keepers
 * talk rather than open anything (`BaseScene.speakToKeeper`): in `pokemon-centre`
 * it stops on the mat (BILL'S PC opens nothing since THE CHEST), in `brocks-workshop` to the tally
 * on his wall, which opens his slate, in `bills-cottage` to BILL'S LIST, which is his
 * counter, and in `oaks-lab` it stops on the mat with nothing said, for the
 * driver to speak to Oak or walk up to the board.
 *
 * A keeper with a favour says it first, in the dialogue box, and asks YES or
 * NOT NOW: the presses read it, and the question is
 * answered NOT NOW - a driver on its way to a screen takes nothing on - unless
 * `acceptFavours` is set.
 *
 * `wait` is how it lets the scene catch up between moves, and a driver that
 * steps a paused loop must hand over its own: a real-time sleep advances a
 * paused game by nothing, so the room a door opens onto never finished coming
 * in and every stepped driver stood on Oak's Lab's doorstep until it gave up.
 */
export async function walkIntoBase(page, door, options = {}) {
  const press = options.press ?? ((code) => page.tap(code, 60));
  const until = options.until ?? ((expression, what) => page.waitFor(expression, { what }));
  const settleMs = options.settleMs ?? 180;
  const settle = options.wait ?? sleep;
  if (!options.wait && (await page.evaluate(`${GAME}?.loopPaused === true`))) {
    throw new Error(`walkIntoBase: the game loop is paused, so it only moves when stepped - hand over the driver's own \`wait\``);
  }
  await until(sceneIs('base'), 'the base');
  // A keeper's screen is the hub; BROCK'S WORKSHOP, BILL'S shop, THE HARBOUR BOUTIQUE's and THE GAME CORNER's are screens of their own over the harbour.
  const opened = `${sceneIs('hub')} || ${sceneIs('workshop')} || ${sceneIs('bill')} || ${sceneIs('boutique')} || ${sceneIs('game-corner')}`;
  const inHall = `(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.leaving && b.room?.id === 'raid-arena'; })()`;
  // The walk gives up after 120 presses that got it nowhere, not after 120
  // presses: at real speed on a machine other workers are loading a press can
  // take seconds to become a step, and counted flat the walk home from the
  // Arena's rim to Oak's Lab ran out a third of the way there (27 Nov 2026,
  // `raid.mjs` on a plain URL, twice running). A walk that keeps moving is
  // still stopped in the end, so two tiles traded for ever is not a hang.
  const whereabouts = `(() => { const b = ${GAME}.scene.getScene('base'); return b?.currentTile ? [b.room?.id ?? '', b.currentTile.x, b.currentTile.y, b.facing].join(':') : ''; })()`;
  let lastSeen = '';
  for (let guard = 0, presses = 0; guard < 120 && presses < 1500; guard += 1, presses += 1) {
    if (await page.evaluate(opened)) {
      return;
    }
    const seen = await page.evaluate(whereabouts);
    if (seen !== lastSeen) {
      lastSeen = seen;
      guard = 0;
    }
    if (door === 'raid-arena' && (await page.evaluate(inHall))) {
      // `hallOnly` stops on the hall's floor, for a driver that came to talk
      // to the marshal (`openFriendRoom`) rather than to get a raid ready.
      if (!options.hallOnly) await openHallPanel(page, 'bench', { ...options, press, until, wait: settle });
      return;
    }
    // The first time through the Raid Arena's door its trailer plays, and any key skips
    // it to the hall (`scenes/ArenaIntroScene.ts`). It ignores keys for
    // its first half-second, so the press is made again until it takes.
    if (await page.evaluate(sceneIs('arenaIntro'))) {
      await press('Escape');
      await settle(settleMs);
      continue;
    }
    if (await page.evaluate(`Boolean(${GAME}.scene.getScene('base')?.boxQuestion)`)) {
      if (!options.acceptFavours) {
        await press('ArrowRight');
        await settle(settleMs);
      }
      await press('Space');
      await settle(settleMs);
      continue;
    }
    // Home from a raid the pit plays it back, and the first time BLUE reads it
    // over the top it plays whole, deaf to every key (`BaseScene.advanceReplay`).
    // It is waited out rather than counted as presses that got nowhere: on taps,
    // a press steps the stepped loop fewer frames than a held key does, the
    // replay took more presses than the walk allows, and `raid.mjs --taps`
    // failed with "never saw the oaks-lab" after every long first raid home
    // (the phone hunt, 6 Dec 2026). `presses` still ends a homecoming that never does.
    if (await page.evaluate(`Boolean(${GAME}.scene.getScene('base')?.homecomingHeld)`)) {
      guard = 0;
      await settle(settleMs);
      continue;
    }
    // Words said on arriving are read through, as a player reads them: BLUE
    // reading the raid the pit has just played back, the first time a save
    // comes home (`BaseScene.afterTheReplay`), stood the walk under them
    // pressing arrows until it gave up - `raid.mjs` failed on every new save
    // with "never saw the oaks-lab" (2 Dec 2026).
    if (await page.evaluate(`Boolean(${GAME}.scene.getScene('base')?.dialogBox?.visible)`)) {
      await press('Space');
      await settle(settleMs);
      continue;
    }
    const move = await page.evaluate(
      `(() => { const b = ${GAME}.scene.getScene('base'); if (!b || !b.sys.isActive() || !b.ready || b.leaving) return { wait: true };
        // Mid-step the player is still on the tile they are leaving, and a tap
        // made now is read as the step ends and walks on a second tile: planned
        // from there, the walk to the hall's door mat tapped right from one side
        // of it and left from the other for ever (the phone hunt, 6 Dec 2026).
        if (b.targetTile) return { wait: true };
        const room = b.room;
        if (room) {
          if (room.id !== ${JSON.stringify(door)}) {
            const on = room.mat && b.currentTile.x === room.mat.x && b.currentTile.y === room.mat.y;
            if (on) return { key: 'ArrowDown' };
          } else if (room.id === 'brocks-workshop' || room.id === 'bills-cottage' || room.id === 'game-corner') {
            const opens = { 'brocks-workshop': 'ladder', 'bills-cottage': 'list', 'game-corner': 'pokemon-jump' }[room.id];
            // THE GAME CORNER has three of each cabinet, and a regular may be playing one: any free front will do.
            var goals = b.place.room.things
              .filter((thing) => thing.opens === opens)
              .flatMap((thing) => thing.tiles.filter((tile) => !thing.tiles.some((other) => other.x === tile.x && other.y === tile.y + 1)))
              .map((tile) => ({ x: tile.x, y: tile.y + 1 }))
              .filter((tile) => !b.collision[tile.y]?.[tile.x]);
            if (goals.some((goal) => b.currentTile.x === goal.x && b.currentTile.y === goal.y)) return { key: b.facing === 'up' ? 'Space' : 'ArrowUp' };
          } else {
            const on = b.currentTile.x === room.mat.x && b.currentTile.y === room.mat.y;
            if (on && (room.id === 'oaks-lab' || room.id === 'pokemon-centre')) return { arrived: true };
            if (on) return { key: 'Space' };
          }
        } else {
          const d = b.doors.find((each) => each.id === ${JSON.stringify(door)});
          if (!d) throw new Error('no base door ' + ${JSON.stringify(door)});
          var goals = d.tiles;
        }
        // A floor with no door mat (upstairs in the player's house) is left by its stairs.
        if (room && !goals) var goals = room.mat ? [room.mat] : room.stairs.map((stair) => stair.tile);
        const c = b.collision, H = c.length, W = c[0].length, s = b.currentTile, id = (x, y) => y * W + x;
        const at = (x, y) => goals.some((g) => g.x === x && g.y === y);
        const search = (blocked) => {
          const prev = new Map([[id(s.x, s.y), null]]); const queue = [[s.x, s.y]]; let head = 0;
          while (head < queue.length) { const [x, y] = queue[head++];
            if (at(x, y)) return { found: [x, y], prev };
            for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
              if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(id(nx, ny))) continue;
              if (!at(nx, ny) && blocked({ x: nx, y: ny })) continue;
              prev.set(id(nx, ny), [x, y, k]); queue.push([nx, ny]); } }
          return { found: null, prev };
        };
        const { found, prev } = search((tile) => b.isBlocked(tile));
        if (!found) {
          // Somebody walking can fill a street for a moment - the keeper going
          // home along the quay beside Oak after a mission is handed over - and
          // a player waits for them. Only a way shut with them gone is shut.
          const walking = (tile) => b.walkers.some((walker) => walker.holds(tile)) || (b.harbourLife?.holds(tile) ?? false);
          return search((tile) => b.isBlocked(tile) && !walking(tile)).found ? { waitForWalkers: true } : { unreachable: true };
        }
        let cur = found, key = null;
        for (;;) { const p = prev.get(id(cur[0], cur[1])); if (!p) break; key = p[2]; cur = [p[0], p[1]]; }
        return { key }; })()`,
    );
    if (move?.unreachable) throw new Error(`nothing walks to the ${door}`);
    if (move?.waitForWalkers) {
      // Counted like a press that got nowhere, so a figure that never moves
      // still ends the walk.
      await settle(settleMs);
      continue;
    }
    if (move?.arrived) return;
    if (move?.key) {
      await press(move.key);
    }
    await settle(settleMs);
  }
  await until(opened, `the ${door}`);
}

/**
 * In THE RAID ARENA's hall, a walk to one of its panels and the key that opens
 * it: `bench`, `rack` or `locker` (which is RESCUE) from the floor in front of it, `rim` from the
 * nearest tile with the fence beside it, which is the view over their shoulder
 * with its JUMP up (`atTheEdge`). Everything it reads off the scene, so a
 * refurnished hall moves the walk with it. A panel already up is closed first.
 */
export async function openHallPanel(page, panel, options = {}) {
  const press = options.press ?? ((code) => page.tap(code, 60));
  const until = options.until ?? ((expression, what) => page.waitFor(expression, { what }));
  const settle = options.wait ?? sleep;
  const settleMs = options.settleMs ?? 180;
  // The bench is TEAM, the rack BAG and the looking glass RESCUE,
  // on the hall's own choices (\`BaseScene.openHallPanel\`).
  const showing =
    panel === 'bench'
      ? sceneIs('team')
      : panel === 'rack'
        ? `${sceneIs('things')} && Boolean(document.querySelector('#screens .bag-menu.is-kit'))`
        : panel === 'locker'
          ? `${sceneIs('rescue')} && Boolean(document.querySelector('#screens .rescue-menu.is-kit'))`
          : panel === 'rim'
            ? atTheEdge
            : `${sceneIs('hub')} && ${GAME}.scene.getScene('hub').view === ${JSON.stringify(panel)}`;
  for (let guard = 0; guard < 160; guard += 1) {
    if (await page.evaluate(showing)) {
      return;
    }
    if ((await page.evaluate(sceneIs('hub'))) || (await page.evaluate(sceneIs('team'))) || (await page.evaluate(sceneIs('things'))) || (await page.evaluate(sceneIs('rescue')))) {
      await press('Escape');
      await settle(settleMs);
      continue;
    }
    const move = await page.evaluate(
      `(() => { const b = ${GAME}.scene.getScene('base'); if (!b.sys.isActive() || !b.ready || b.leaving || b.targetTile) return { wait: true };
        // Stood at the edge already: step back from it for anywhere else in the hall.
        if (b.edge) return ${JSON.stringify(panel)} !== 'rim' && b.edge.describeForTest().ready ? { key: 'Escape' } : { wait: true };
        // One a driver means to leave at home is told NOT NOW.
        if (b.boxQuestion && ${options.saysNo === true}) return { key: b.boxQuestion.prompt.selected === 1 ? 'Space' : 'ArrowDown' };
        if (b.dialogBox.visible) return { key: 'Space' };
        // A catch who has never been is offered a place first (\`BaseScene.lookDown\`).
        if (b.boxQuestion) return { key: b.boxQuestion.prompt.selected === 0 ? 'Space' : 'ArrowUp' };
        const panel = ${JSON.stringify(panel)};
        const station = b.arenaStations.find((each) => each.id === panel);
        const goals = station ? station.tiles.map((tile) => ({ x: tile.x, y: tile.y + 1 })) : b.arenaRim;
        const c = b.collision, H = c.length, W = c[0].length, s = b.currentTile, id = (x, y) => y * W + x;
        const at = (x, y) => goals.some((g) => g.x === x && g.y === y);
        if (at(s.x, s.y)) { if (station && b.facing !== 'up') return { key: 'ArrowUp' }; return { key: 'Space' }; }
        const prev = new Map([[id(s.x, s.y), null]]); const queue = [[s.x, s.y]]; let found = null;
        while (queue.length) { const [x, y] = queue.shift();
          if (at(x, y)) { found = [x, y]; break; }
          for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(id(nx, ny)) || b.isBlocked({ x: nx, y: ny })) continue;
            prev.set(id(nx, ny), [x, y, k]); queue.push([nx, ny]); } }
        if (!found) return { unreachable: true };
        let cur = found, key = null;
        for (;;) { const p = prev.get(id(cur[0], cur[1])); if (!p) break; key = p[2]; cur = [p[0], p[1]]; }
        return { key }; })()`,
    );
    if (move?.unreachable) throw new Error(`nothing walks to the ${panel}`);
    if (move?.key) {
      await press(move.key);
    }
    await settle(settleMs);
  }
  await until(showing, `the ${panel}`);
}

/**
 * From the hall into a raid: to the rim, the way in `insertion` chosen if it is
 * named (the row is only there when there is more than one to choose from), and
 * over the fence. Waits for the raid.
 */
export async function jumpIn(page, { insertion, press, until, wait, saysNo = false } = {}) {
  await openHallPanel(page, 'rim', { press, until, wait, saysNo });
  if (insertion) {
    await until(landOn(insertion), `the edge to offer "${insertion}"`);
  }
  await goOver(page, { press, until, wait });
  await until(sceneIs('world'), 'the raid');
  // The raid opens with the player falling out of the cloud, and nothing can be
  // pressed or read until they land (`world/raidArrival.ts`).
  await until(`!${GAME}.scene.getScene('world').arrival`, 'the landing');
}

/** RAID WITH A FRIEND is up. */
export const FRIEND_ROOM_UP = `document.querySelector('.friend-room .friend-block') !== null`;
/** The code on the fronts of the blocks, once a room is held and this player is on one of them; else null. */
export const FRIEND_ROOM_CODE = `(() => { const code = [...document.querySelectorAll('.friend-room .friend-block > b')].map((b) => b.textContent.trim()).join('');
  return document.querySelector('.friend-room .friend-name.is-you') && code.length === 4 ? code : null; })()`;

/**
 * From THE RAID ARENA's hall, on to the friend's room: the player walks up to
 * the WITH A FRIEND board by the rack and faces it, and SPACE opens the room of
 * starting blocks over the hall (`BaseScene.askAtTheFriendBoard`,
 * `ui/FriendRoomPage.ts`). The board is stood in front of from whichever side
 * of it is open and nearest - since the hall's redraw the row below it is wall,
 * and it is read from the carpet above or beside it.
 */
export async function openFriendRoom(page, { press, settle = sleep, settleMs = 180 }) {
  const base = `${GAME}.scene.getScene('base')`;
  for (let guard = 0; guard < 80 && !(await page.evaluate(FRIEND_ROOM_UP)); guard += 1) {
    const state = await page.evaluate(
      `(() => { const b = ${base}; if (!b || !b.sys.isActive() || !b.ready || b.leaving) return { wait: true };
        if (b.dialogBox?.visible) return { talking: true };
        const board = b.place?.room?.things.find((thing) => thing.opens === 'friend')?.tiles[0];
        if (!board) throw new Error('openFriendRoom: not in the hall with the friend board');
        const s = b.currentTile;
        const sides = [[0, 1, 'up', 'ArrowUp'], [0, -1, 'down', 'ArrowDown'], [-1, 0, 'right', 'ArrowRight'], [1, 0, 'left', 'ArrowLeft']];
        const here = sides.find(([dx, dy]) => s.x === board.x + dx && s.y === board.y + dy);
        if (here) return { key: b.facing === here[2] ? 'Space' : here[3] };
        const c = b.collision, H = c.length, W = c[0].length, id = (x, y) => y * W + x;
        const goals = new Set(sides.map(([dx, dy]) => id(board.x + dx, board.y + dy)));
        const prev = new Map([[id(s.x, s.y), null]]); const queue = [[s.x, s.y]]; let found = null;
        while (queue.length) { const [x, y] = queue.shift();
          if (goals.has(id(x, y))) { found = [x, y]; break; }
          for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(id(nx, ny))) continue;
            if (b.isBlocked({ x: nx, y: ny })) continue;
            prev.set(id(nx, ny), [x, y, k]); queue.push([nx, ny]); } }
        if (!found) return { unreachable: true };
        let cur = found, key = null;
        for (;;) { const p = prev.get(id(cur[0], cur[1])); if (!p) break; key = p[2]; cur = [p[0], p[1]]; }
        return { key }; })()`,
    );
    if (state.unreachable) throw new Error('openFriendRoom: nothing walks to the friend board');
    if (state.talking) await press('Escape');
    else if (state.key) await press(state.key);
    await settle(settleMs);
  }
  await page.waitFor(FRIEND_ROOM_UP, { what: "the friend's room" });
}

/** `--insertion=id [--offered] --beaten=bossId,.. --opened=gateId,.. --completed=contractId,.. --raids=N --hp=N --level=N --starter=name --team=species,.. --stash=itemId[:n],.. --pack=itemId[:n],.. --secure=itemId[:n],.. --errands=id,.. --owned=dexId,.. --hunt=pieceId,.. --heard=rumourId,..`, out of a driver's arguments. */
export function deployOptions(args) {
  const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  const list = (name) => (option(name) ?? '').split(',').filter(Boolean);
  return {
    insertion: option('insertion'),
    // --offered picks the insertion only if the lobby offers it on its own,
    // rather than writing it into the save as walked to: the check that a
    // contract, the chain or a map's opening offers a landing.
    offered: args.includes('--offered'),
    explorer: args.includes('--explorer'),
    // --carry-on plays the save the browser already holds, from the title's
    // CONTINUE, rather than starting a new one: one save raid after raid, the
    // way a player has it (`raid.mjs --attach --stay`, which leaves each raid
    // on its result for a driver that walks it home).
    carryOn: args.includes('--carry-on'),
    beaten: list('beaten'),
    opened: list('opened'),
    stash: list('stash'),
    completed: list('completed'),
    // --owned=dexId,.. - kinds already in the Pokédex: `--owned=16` is a save
    // whose PIDGEY was caught on mission 1, so the raid no longer owes the
    // first catch (`owesTheFirstCatch`).
    owned: list('owned').map(Number),
    banked: option('banked'),
    // --raids=N - a save that has deployed N raids, so the next is raid N + 1:
    // `--raids=5` meets GIOVANNI, the hard hunter (`hardHunterForRaid`).
    raids: option('raids'),
    debt: option('debt'),
    hp: option('hp'),
    level: option('level'),
    // --moves=Vine Whip|Tackle,.. - the moves the starter kept, with --level.
    moves: (option('moves') ?? '').split('|').filter(Boolean),
    starter: option('starter'),
    // --lead=Name - which Pokemon is taken to the bench first and so walks in
    // front: one of --team's, by the name on its row (`--team=slowpoke:20
    // --lead=Slowpoke`). A secret that waits for a type to lead
    // (`world/secrets.ts`) is reached no other way; the starter goes second.
    lead: option('lead'),
    team: list('team'),
    stash: list('stash'),
    pack: list('pack'),
    secure: list('secure'),
    errands: list('errands'),
    hunt: list('hunt'),
    heard: list('heard'),
    told: list('told'),
    missions: option('missions'),
  };
}

/**
 * PLAYTEST on the title, into the harbour of a fresh explorer run. A browser
 * with none is asked whether it means to (`sandboxMenu`); one that already holds an explorer save is asked first - CARRY ON or START A
 * FRESH ONE (`playtestMenu`) - and the driver that pressed PLAYTEST once waited
 * on the harbour behind that question until it gave up, so every explorer
 * driver failed the second time it ran in the same browser. A fresh run is what
 * the first time gives, so that is the answer.
 */
export async function startExplorerRun(page, { press, until }) {
  const question = `${GAME}?.scene.getScene('title')?.menu?.question`;
  const asked = `${question} === 'EXPLORER RUN'`;
  // A browser with no explorer save is told what the sandbox is first
  // (`sandboxMenu`, cursor on BACK), and EXPLORE IT is above it.
  const told = `${question} === 'A SANDBOX, NOT THE GAME'`;
  await press('ArrowDown'); await press('ArrowRight'); await press('Space');
  await until(`${asked} || ${told}`, "the explorer run's question");
  if (await page.evaluate(asked)) {
    await press('ArrowDown'); await press('Space');
  } else {
    await press('ArrowUp'); await press('Space');
  }
  await until(sceneIs('base'));
}

/**
 * Title, starter, harbour, the Raid Arena's hall, raid. `press`, `click`, `until`
 * and `wait` are the driver's own, because only it knows whether the game is
 * being stepped; `paused` puts the loop to sleep on every load, for a driver
 * that steps it, and so needs the `wait` that steps it (`walkIntoBase` refuses
 * a paused loop without one).
 */
export async function deploy(page, url, { press, click, until, wait, paused = false, insertion, offered = false, explorer = false, carryOn = false, beaten = [], opened = [], completed = [], banked, raids, debt, hp, level, moves = [], starter = 'Bulbasaur', lead, team = [], resting = [], stash = [], pack = [], secure = [], errands = [], owned = [], hunt = [], heard = [], told = [], missions, look = [], reached = [] }) {
  // A minute, not `waitFor`'s fifteen seconds: on a machine other workers are
  // loading, the title of a freshly reloaded page takes ten to twenty seconds.
  const title = async () => { await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 }); if (paused) await page.evaluate(`${GAME}.pauseLoop()`); };
  await title();
  // --explorer is the explorer run (PLAYTEST on the title, beside MAKE A MAP):
  // its own save, every map's landings offered - the one way to a map not yet
  // offered to saves (`MAPS_IN_PROGRESS`) - and its partner a level-99 Charizard.
  if (explorer) {
    await startExplorerRun(page, { press, until });
    // --pack works here too: the explorer's vault holds everything, so a
    // driver can carry a disc in (`--pack=hm04-strength --read=hm04-strength`
    // is Strength: a disc's id is its number and its move, `machines.ts`).
    return enterRaid(page, { press, click, until, wait, insertion, starter: 'Charizard', team: [], pack, secure: [] });
  }
  // A plain build asks at CONTINUE for another name where a device's own turned
  // out to be somebody else's (YOUR NAME?, the names service; test mode never
  // asks), and the harbour does not open until it is answered: LATER, which
  // sends nothing. Pressed for again while the title is still what is up.
  const intoTheHarbour = async () => {
    const later = `(() => { const b = [...document.querySelectorAll('button')].find((each) => each.innerText.trim() === 'LATER'); if (!b) return false; b.click(); return true; })()`;
    for (let tries = 0; tries < 20 && !(await page.evaluate(sceneIs('base'))); tries += 1) {
      if (!(await page.evaluate(later)) && (await page.evaluate(sceneIs('title')))) await press('Space');
      await wait(1500);
    }
    await until(sceneIs('base'));
  };
  if (carryOn) {
    if (!(await page.evaluate(`localStorage.getItem('${SAVE_KEY}') !== null`))) {
      throw new Error('--carry-on wants a save in the browser to carry on from');
    }
    await intoTheHarbour();
    console.log(`carrying on a save with: ${JSON.stringify(await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress`))}`);
    // The save's own partner, not the Bulbasaur a new game is started with:
    // carried on from oaksTour.mjs's Charmander, the bench was asked for a
    // Bulbasaur the save never had.
    const partner = await page.evaluate(`${GAME}.scene.getScene('base')?.savedGame?.stash?.partner?.()?.pokemon?.name ?? null`);
    return enterRaid(page, { press, click, until, wait, insertion, starter: partner ?? starter, lead, team, pack, secure });
  }
  await press('Space'); await until(sceneIs('base'));
  // Oak brings the three starters to THE RAID ARENA's rail, and which one is
  // taken is a real variable for anything measured per starter: the Floodplain
  // checkpoint costs a Charmander and a Bulbasaur different numbers of Potions.
  // A driver takes it straight off the rail and starts out in the yard, with
  // the harbour's cloud gone (`base/harbourCloud.ts`), to walk in through the
  // Arena's door as every later raid does; `starterBalls.mjs` plays the choice
  // itself, and a check of the cloud seeds a save that has it.
  await until(
    `window.__escapeFromPalletTownGame__.scene.getScene('base')?.takeStarterForDriver?.(${JSON.stringify(starter.toLowerCase())}) === true`,
    `the picker to offer ${starter}`,
  );
  // The harbour starts again on the frame after. Asked before then, it is the old
  // hall with a partner still to choose, and the raid was gone for by a rail that
  // is not in the yard, until the driver gave up.
  await until(
    `(() => { const b = window.__escapeFromPalletTownGame__.scene.getScene('base'); return b.sys.isActive() && b.ready && !b.choosing; })()`,
    'the harbour, with a partner',
  );
  if (insertion || missions !== undefined || beaten.length > 0 || opened.length > 0 || completed.length > 0 || resting.length > 0 || banked !== undefined || raids !== undefined || debt !== undefined || hp !== undefined || level !== undefined || team.length > 0 || stash.length > 0 || errands.length > 0 || owned.length > 0 || hunt.length > 0 || heard.length > 0 || told.length > 0 || look.length > 0) {
    await until(`localStorage.getItem('${SAVE_KEY}') !== null`, 'the game to write its save');
    // Every other map's front door is what banking the first contract pays, and a
    // drop-in point is offered to whoever has stood on it. The tool cannot tell
    // which an id is, so the save says both; `availableInsertionIds` reads either.
    // HP is the condition the team came home in, which is a thing a save holds.
    await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); const p = save.raidProgress;
      p.defeatedBosses = [...new Set([...p.defeatedBosses, ...${JSON.stringify(beaten)}])];
      // The other half of the door state: field-move gates already worked open
      // (\`world/gates.ts\`), so a driver can check that a cut wood is still cut
      // on a raid deployed with nothing that could have cut it.
      p.openedGates = [...new Set([...(p.openedGates ?? []), ...${JSON.stringify(opened)}])];
      p.completedContracts = [...new Set([...p.completedContracts, ...${JSON.stringify(completed)}])];
      // Kinds the save has caught before: a team of the partner alone with
      // nothing else ever owned still owes the first catch, and is taught it.
      p.pokedexOwned = [...new Set([...(p.pokedexOwned ?? []), ...${JSON.stringify(owned)}])];
      // --banked=N is a save N contracts down the standing board, which deals on that count alone.
      if (${banked !== undefined}) p.standingContractsBanked = ${Number(banked)};
      // --raids=N is a save N raids in, every one of them home (\`raidsDeployed\` counts the record).
      if (${raids !== undefined}) { p.raidRecord = { ...(p.raidRecord ?? {}), 'greystone-vale': { deployed: ${Number(raids)}, extracted: ${Number(raids)}, wiped: 0 } }; p.firstContractExtracted = true; }
      // --missions=N is a save with N missions home, so the portal's cloud is
      // over the harbour and the vale as far as N lifts it (\`world/valeCloud.ts\`):
      // \`--missions=0\` is a raid held to Millbrook. Each of the N was handed
      // over: with no record the game gives every mission up to the next as in
      // hand, and the raid lays and follows the first of them, JOY'S MEDICINE BAG.
      if (${missions !== undefined}) {
        p.cloudEarned = ${Number(missions)}; p.cloudLifted = ${Number(missions)};
        const done = ${JSON.stringify(MISSION_LADDER.slice(0, Number(missions ?? 0)))};
        p.errands = [...(p.errands ?? []).filter((e) => !done.includes(e.id)), ...done.map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 1 }))];
      }
      // --debt=ms is a save that has healed on the next raid's clock.
      if (${debt !== undefined}) save.pendingRecoveryMs = ${Number(debt)};
      // --errands=id,.. - those errands asked to the player's face (\`hub/errands.ts\`, \`hasAsked\`), so the raid
      // lays their things: \`--errands=brocks-crate --grab=brocks-crate\`.
      for (const id of ${JSON.stringify(errands)}) { p.errands = [...(p.errands ?? []).filter((e) => e.id !== id), { id, status: 'started', found: 0, lossesHeard: 0, told: true }]; }
      // --hunt=shore,moor,.. - those pieces of the treasure map pinned in THE
      // CHART ROOM (\`treasure/treasureMap.ts\`); all four is the whole chart,
      // which lays the chest: \`--hunt=shore,moor,hollow,fold --grab=sea-chest\`.
      if (${hunt.length > 0}) p.treasureHunt = { roomOpen: true, pinned: ${JSON.stringify(hunt)}, chestOpened: false };
      // --heard=board-long-shadow,.. - rumours already heard in the harbour
      // (\`world/rumours.ts\`), which Oak's board, his chart table and the
      // telescope's rings show: \`chartTable.mjs\` plays them.
      if (${heard.length > 0}) p.rumoursHeard = [...new Set([...(p.rumoursHeard ?? []), ...${JSON.stringify(heard)}])];
      // --told=stakes,.. - first words a save has already been told (\`hub/firstWords.ts\`):
      // \`--told=stakes\` is a save Oak has told what his signposts are, which is
      // what lets the board deal THREE POSTS (\`jobNames.mjs\`).
      if (${told.length > 0}) p.firstWordsHeard = [...new Set([...(p.firstWordsHeard ?? []), ...${JSON.stringify(told)}])];
      // \`look: ['red-cap', 'red-vest', ..]\` is dressed in those: a head, a top and trousers (\`look/wearables.ts\`).
      if (${look.length === 3}) { const [head, top, legs] = ${JSON.stringify(look)}; p.look = { head, top, legs, body: null }; p.wardrobe = [head, top, legs]; }
      if (${JSON.stringify(offered ? null : (insertion ?? null))}) { p.firstContractExtracted = true; p.reachedInsertions = [...new Set([...p.reachedInsertions, ${JSON.stringify(insertion ?? '')}])]; }
      // \`reached: ['greystone-vale-stepping-stones', ..]\` has come down there before, and none of them is chosen.
      if (${reached.length > 0}) p.reachedInsertions = [...new Set([...(p.reachedInsertions ?? []), ...${JSON.stringify(reached)}])];
      if (${hp !== undefined}) for (const stored of save.stash.pokemon) stored.pokemon.currentHp = Math.min(stored.pokemon.currentHp, ${Number(hp)});
      // --stash=itemId[:n],.. is a player who has banked supplies. The loadout
      // stepper cannot pack more than the vault holds, so a check that needs a
      // pack filled to its last square has to start from a vault that could
      // fill it - which is how the pack-full refusals are reached at all, and
      // the only way to pack anything a fresh save does not own: an HM off the
      // Bill's table, say, which is the key to a field-move door.
      for (const entry of ${JSON.stringify(stash)}) { const [itemId, count = '1'] = entry.split(':'); save.stash.items[itemId] = Number(count); }
      // A boss is a fight a level-5 starter cannot win, so a driver that has to
      // reach what is behind one deploys a team that could have got there. The
      // saved move list goes with the level: kept, it would be a level-20
      // partner still fighting with its level-1 kit, because the loader only
      // falls back to the learnset when a save names no moves.
      if (${level !== undefined}) for (const stored of save.stash.pokemon) {
        stored.pokemon.level = ${Number(level)};
        stored.pokemon.moves = ${JSON.stringify(moves)};
        stored.pokemon.experience = 0;
        // --hp still holds: a raid lost at a level is --level with --hp=1.
        stored.pokemon.currentHp = ${hp !== undefined ? Number(hp) : 9999};
      }
      // --team=speciesId:level,.. puts more Pokemon in the vault beside the
      // starter, and every one of them is then added to the raid party below.
      // Nothing else here can deploy with two, and a double battle needs two:
      // the engine refuses the second slot when the player has nobody for it,
      // so a driver with one Pokemon plays Holt as a single battle and never
      // sees the thing it was sent to look at. They are appended after the
      // level pass so each keeps the level it was asked for. A third part names
      // the moves a player kept, |-separated (\`pikachu:15:Thunder Shock|Thunder
      // Wave\`): left to its level a Pikachu at 15 has walked Thunder Shock off
      // the end of its moveset, which nobody playing lets happen. A fourth part,
      // \`shiny\`, is one caught in its other colours (\`butterfree:28::shiny\`):
      // with --lead it is a shiny walking in front, which THE LIGHT THAT ANSWERS
      // waits for (\`world/secrets.ts\`).
      // Those resting are the same, and stay at home.
      ${JSON.stringify([...team, ...resting])}.forEach((entry, index) => {
        const [speciesId, memberLevel = '10', kept = '', colours = ''] = entry.split(':');
        const id = 'playtest-team-' + index;
        const moves = kept ? kept.split('|') : [];
        save.stash.pokemon.push({ id, pokemon: { speciesId, level: Number(memberLevel), currentHp: 9999, xp: 0, moves, pendingMoves: [], primaryStatus: null, heldItemId: null, ...(colours === 'shiny' ? { shiny: true } : {}) } });
        if (Array.isArray(save.stash.boxes) && save.stash.boxes[0]) { save.stash.boxes[0].pokemonIds.push(id); }
      });
      localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
    await page.send('Page.navigate', { url });
    await title();
    await intoTheHarbour();
    console.log(`continuing from a save with: ${JSON.stringify(await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress`))}`);
  }
  return enterRaid(page, { press, click, until, wait, insertion, starter, lead, team, resting, pack, secure });
}

/** From the harbour into a raid: the Raid Arena, the bench, the rack, RESCUE, the rim. */
async function enterRaid(page, { press, click, until, wait, insertion, starter, lead, team, resting = [], pack, secure }) {
  // Until the first piece of the harbour is won, the great doors stay shut on the
  // way out and OAK walks anybody who tries them back to the pit
  // (`BaseScene.staysInTheHall`, 22 Dec 2026). The bench, the rack and RESCUE are the
  // other side of them, so a save on its first two missions goes as a player does:
  // straight to the edge, with whoever is on the team as they stand.
  await until(sceneIs('base'), 'the base');
  if (await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return b.room?.id === 'raid-arena' && b.staysInTheHall?.() === true; })()`)) {
    if (lead || pack.length > 0 || secure.length > 0) {
      throw new Error('deploy: the bench, the rack and RESCUE are shut until the first piece of the harbour is won (`--missions=1` or more)');
    }
    await jumpIn(page, { insertion, press, until, wait });
    return;
  }
  // The lobby is a town now, and everything before a raid is on the floor of
  // the Raid Arena: this walks through its door and up to the bench.
  await walkIntoBase(page, 'raid-arena', { press, until, wait });
  // The first taken leads: --lead's, when one was asked for, with the starter after it.
  // The bench is never empty at the door - the partner is put on it
  // (`DeploymentFlow.packSomebodyIfBenchEmpty`) - so --lead's comes along and
  // is then put in front, as a player changing who leads has them do.
  if (lead) {
    await until(takePokemon(lead), `${lead} in the raid party`);
    await until(leadWith(lead), `${lead} leading the raid party`);
  }
  await until(takePokemon(starter), `${starter} in the raid party`);
  // Everybody else the vault holds, so a `--team` deploys as a team, while there is room on the bench.
  for (let guard = 0; guard < 6 && team.length > 0; guard += 1) {
    const added = await page.evaluate(
      `(() => { const all = [...document.querySelectorAll(${JSON.stringify(BENCH_ROW)})]; const b = all.find((row) => !(${going})(row) && !row.classList.contains('is-fainted')); if (!b || all.filter(${going}).length >= 6) return false; (${moveThem})(b); return true; })()`,
    );
    if (!added) {
      break;
    }
    await sleep(150);
  }
  for (const entry of resting) {
    const [who] = entry.split(':');
    await until(staysHome(who), `${who} left at home`);
  }
  // --pack=itemId[:n],.. packs exactly n of a supply at BAG, which the rack
  // opens, by the keys a player presses: BACKSPACE on one in the bag puts it
  // back and ENTER on one in the chest puts it in. The stash's medicine is
  // packed by default (`DeploymentFlow.packMedicine`), so `--pack=potion:0` is
  // how a raid goes out with none.
  if (pack.length > 0) {
    await openHallPanel(page, 'rack', { press, until, wait });
    const focusAndPress = async (selector, key) => {
      const found = await page.evaluate(`(() => { const b = document.querySelector(${JSON.stringify(`#screens .bag-menu ${selector}`)}); if (!b) return false; b.focus(); return true; })()`);
      if (found) {
        await press(key);
        await sleep(150);
      }
      return found;
    };
    for (const entry of pack) {
      const [itemId, count = '1'] = entry.split(':');
      for (let guard = 0; guard < 99 && (await focusAndPress(`[data-grid="pack"] [data-grid-piece$=":${itemId}"]`, 'Backspace')); guard += 1) {
        // one out at a time, until none is packed
      }
      for (let i = 0; i < Number(count); i += 1) {
        if (!(await focusAndPress(`[data-grid-piece="cargo:${itemId}"]:not(.is-gone)`, 'Enter'))) {
          throw new Error(`deploy: no ${itemId} at home to pack`);
        }
      }
    }
    await press('Escape');
    await until(`!${sceneIs('things')}`, 'the hall again after BAG');
  }
  // --secure=species or --secure=bag has RESCUE keep a friend, or what heals in
  // the bag, by a press on it (`scenes/RescueScene.ts`). Whatever room is
  // left there keeps the first find that fits, which nobody chooses.
  if (secure.length > 0) {
    await openHallPanel(page, 'locker', { press, until, wait });
    const rescue = () => page.evaluate(`${GAME}.scene.getScene('rescue').describeForTest()`);
    for (const who of secure) {
      const isSafe = ({ bag, friends }) => (who === 'bag' ? bag.length > 0 : friends.some((each) => each.who === who && each.safe));
      const now = await rescue();
      if (!isSafe(now)) {
        const id = who === 'bag' ? 'the-bag' : now.friends.find((each) => each.who === who)?.id;
        if (!(await page.evaluate(`(() => { const b = document.querySelector('.rescue-menu [data-mon="${id}"]'); b?.focus(); return Boolean(b); })()`))) {
          throw new Error(`deploy: no ${who} at RESCUE to keep safe`);
        }
        await press('Enter');
        await until(`!${GAME}.scene.getScene('rescue').describeForTest().moving`, 'everybody at rest at RESCUE');
      }
      if (!isSafe(await rescue())) {
        throw new Error(`deploy: RESCUE would not keep ${who}`);
      }
    }
    await press('Escape');
    await until(`!${sceneIs('rescue')}`, 'the hall again after RESCUE');
  }
  // Where to drop in is chosen at the rim, by the id a row carries, because two
  // rows can share a map's name - and from there it is over the fence.
  await jumpIn(page, { insertion, press, until, wait, saysNo: resting.length > 0 });
}
