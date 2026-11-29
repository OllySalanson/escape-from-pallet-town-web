// Walks THE RAID ARENA's rail as a player does, holding the keys, and logs the
// camera on every 60fps frame: how far the view moves against the player, how
// often it turns round (out over the pit and back in), how hard it changes speed,
// and where the player stands on the screen. Optionally films each walk.
//
//   node tools/playtest/railCamera.mjs <test-mode build url> <out dir> [--window=1200x768] [--clip] [--only=ring,off,...] [--raided] [--port=N]
//
// `--port` drives a browser already running with that CDP port instead of launching one.
//
// Walks (each its own clip under <out>/<walk>/frames, and a row of <out>/report.json; <out>/save.json is the save):
//   door   - from the mat up the runner, through the great doors, to the south rail
//   ring   - the whole way round the fence, hugging it tile by tile, keys held
//   off    - three steps straight back off the rail and on to it again, south and on the east curve
//   east, north, west - walked straight in from the outer wall to the rail
//   crowd  - at the rail while the crowd has the view (a raid just home), then walked on
//   look   - SPACE at the rail (looking down into the portal) and ESC back, then walked on
//   stand  - up to the east rail, five seconds stood there, and three steps back
//   peek   - the key held towards the pit at the rail for three seconds and let go, east and on a curve
//
// `--raided` is a save six raids in, with ground walked round the vale's middle and the trailer seen.
//
// The captain, 28 Nov 2026, of the lean built in #990: "It just snaps from one
// place to another too much. And so when you're walking along the edge, it ...
// snaps out, snaps in, snaps out, out, in, out, in, and it makes shuddery
// effects". So a walk fails on any of: the view moving more than `SWING_PER_FRAME`
// against the player in one frame, the view's lean turning round (`REVERSALS`)
// while the walk keeps going one way, a kick in the view's speed (`KICK`), or the
// player's tile leaving the screen. Exit code 1 is any walk that failed.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const [url, out = 'rail-camera'] = args.filter((arg) => !arg.startsWith('--'));
if (!url) {
  console.error('usage: railCamera.mjs <test-mode build url> <out dir> [--window=1200x768] [--clip] [--only=ring,off] [--raided]');
  process.exit(2);
}
const [windowWidth, windowHeight] = (option('window') ?? '1200x768').split('x').map(Number);
const clip = args.includes('--clip');
const only = option('only')?.split(',');
const address = new URL(url);
address.searchParams.set('testmode', clip ? 'pixels' : '1');
mkdirSync(out, { recursive: true });

/** The fastest the view may move against the player in a 60fps frame, in game pixels. */
const SWING_PER_FRAME = 4.5;
/** How many times the view's lean may turn round along one walk that never turns back. */
const REVERSALS = 1;
/** How far back the lean must come before it counts as turned round: less is a whole pixel's rounding. */
const TURN_PIXELS = 3;
/** The walks that turn back on purpose, and how many times: each one the view may turn with them. */
const WALK_TURNS = { off: 2, crowd: 1, look: 2, stand: 1, peek: 2 };
/** The biggest change in the view's own speed from one frame to the next, in game pixels a frame. */
const KICK = 1.5;
const FRAME_MS = 1000 / 60;
/** A clip is 15 frames a second: every fourth 60fps frame. */
const FILM_EVERY = 4;
/** From the sprite's top to its tile's top: `PLAYER_SPRITE_Y_OFFSET` in `BaseScene` is 16 - 27, the figure's head a row up. */
const PLAYER_FOOT = 11;

const window = { width: windowWidth, height: windowHeight };
const browser = option('port') ? attachBrowser(Number(option('port')), { window }) : await launchBrowser({ window });
const report = [];
try {
  const page = await browser.openPage('about:blank');
  await page.send('Page.navigate', { url: address.href });
  await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 90000 });
  await page.evaluate(`localStorage.clear()`);
  await page.send('Page.navigate', { url: address.href });
  await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 90000 });
  await page.evaluate(`${GAME}.pauseLoop()`);
  const step = (ms, frame = 100) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.round(ms / frame))}, ${frame})`);
  const until = async (expression, what) => {
    for (let guard = 0; guard < 400; guard += 1) {
      if (await page.evaluate(expression)) return;
      await step(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code) => {
    await page.tap(code, 0);
    await step(200);
  };
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);

  await press('Space');
  await until(sceneIs('base'), 'the starter table');
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the starter table');
  await step(1000);
  if (args.includes('--raided')) {
    // A save a few raids in: the stands fuller, the trailer seen, and ground walked
    // round the middle of the vale (as `arenaTelescope.mjs` lays it), so the pit is a map and not all cloud.
    const { width, height } = JSON.parse(readFileSync(new URL('../../src/game/world/maps/greystoneVale.json', import.meta.url), 'utf8'));
    const bytes = new Uint8Array(Math.ceil((width * height) / 8));
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (Math.hypot(x - 190, y - 215) < 92 || Math.hypot(x - 110, y - 120) < 40 || Math.hypot(x - 280, y - 110) < 34) {
          bytes[Math.floor((y * width + x) / 8)] |= 1 << ((y * width + x) % 8);
        }
      }
    }
    const surveyed = { 'greystone-vale': { width, tiles: Buffer.from(bytes).toString('base64') } };
    await page.evaluate(`(() => { const key = 'escape-from-pallet-town.save.v1'; const save = JSON.parse(localStorage.getItem(key));
      save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 6, extracted: 5, wiped: 1 } };
      save.raidProgress.arenaIntroSeen = true;
      save.raidProgress.surveyed = { ...(save.raidProgress.surveyed ?? {}), ...${JSON.stringify(surveyed)} };
      save.raidProgress.raidMemory = {
        marks: [
          { mapId: 'greystone-vale', x: 196, y: 240, kind: 'out', line: 'Out by the Mill Stair, with 14 squares' },
          { mapId: 'greystone-vale', x: 118, y: 128, kind: 'fell', line: 'Blue caught you here' },
        ],
        trail: { mapId: 'greystone-vale', points: Array.from({ length: 50 }, (_each, at) => [150 + at * 2, 190 + Math.round(Math.sin(at / 6) * 18)]).flat() },
      };
      localStorage.setItem(key, JSON.stringify(save)); })()`);
    await page.send('Page.navigate', { url: address.href });
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 90000 });
    await page.evaluate(`${GAME}.pauseLoop()`);
    await press('Space');
    await until(sceneIs('base'), 'the harbour');
    await step(1000);
  }

  /** The tiles a walk from here to the first goal reached goes through, over the scene's own collision. */
  const pathTo = (goals) =>
    page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base');
      const goals = ${JSON.stringify(goals)} ?? b.doors.find((each) => each.id === 'raid-arena').tiles;
      const c = b.collision, H = c.length, W = c[0].length, s = b.targetTile ?? b.currentTile, id = (x, y) => y * W + x;
      const at = (x, y) => goals.some((g) => g.x === x && g.y === y);
      const prev = new Map([[id(s.x, s.y), null]]); const queue = [[s.x, s.y]]; let found = null;
      while (queue.length) { const [x, y] = queue.shift(); if (at(x, y)) { found = [x, y]; break; }
        for (const [dx, dy] of [[0,-1],[0,1],[-1,0],[1,0]]) { const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(id(nx, ny))) continue;
          if (!at(nx, ny) && b.isBlocked({ x: nx, y: ny })) continue;
          prev.set(id(nx, ny), [x, y]); queue.push([nx, ny]); } }
      if (!found) return null; const path = []; let cur = found;
      while (cur) { path.unshift({ x: cur[0], y: cur[1] }); cur = prev.get(id(cur[0], cur[1])); }
      return path; })()`);
  const keyFor = (from, to) => (to.x > from.x ? 'ArrowRight' : to.x < from.x ? 'ArrowLeft' : to.y > from.y ? 'ArrowDown' : 'ArrowUp');

  // To the Arena's door, and past the trailer.
  const inHall = `(() => { const b = ${GAME}.scene.getScene('base'); return b.sys.isActive() && b.ready && b.room?.id === 'raid-arena'; })()`;
  for (let guard = 0; guard < 120 && !(await page.evaluate(inHall)); guard += 1) {
    if (await page.evaluate(sceneIs('arenaIntro'))) {
      await step(700);
      await press('Escape');
      await step(400);
      continue;
    }
    if (await page.evaluate(`${GAME}.scene.getScene('base')?.dialogBox?.visible === true`)) {
      await press('Space');
      continue;
    }
    const path = await base('b.sys.isActive() && b.ready && !b.leaving') ? await pathTo(null) : null;
    if (path && path.length > 1) await press(keyFor(path[0], path[1]));
    else await step(200);
  }
  await until(inHall, 'the great hall');
  await step(800);

  // The hall: the screen in game pixels, and the tiles that touch the fence - floor with the pit's fence a step away.
  const hall = await base(`(() => {
    const c = b.collision, H = c.length, W = c[0].length;
    const centre = { x: 568 / 16, y: 528 / 16 };
    const away = (x, y) => Math.hypot(x + 0.5 - centre.x, y + 0.5 - centre.y);
    const rail = [];
    for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
      if (b.isBlocked({ x, y })) continue;
      // The fence is the blocked ring round the rim: a step in towards the middle, inside the rim's oval and a kerb.
      const inner = [[0,-1],[0,1],[-1,0],[1,0]].some(([dx, dy]) => b.isBlocked({ x: x + dx, y: y + dy }) && away(x + dx, y + dy) < away(x, y)
        && Math.hypot((x + dx + 0.5 - centre.x) / (360 / 16), (y + dy + 0.5 - centre.y) / (352 / 16)) < 1);
      if (inner) rail.push({ x, y, angle: Math.atan2(y + 0.5 - centre.y, x + 0.5 - centre.x) });
    }
    return { width: b.scale.width, height: b.scale.height, rail, mat: { ...b.room.mat }, centre };
  })()`);
  console.log(`hall view ${hall.width}x${hall.height} game pixels; ${hall.rail.length} tiles touch the fence`);
  const railTiles = hall.rail;
  const southRail = railTiles.filter((t) => Math.abs(t.angle - Math.PI / 2) < 0.12).sort((a, b) => b.y - a.y)[0];
  const nearestRail = (angle) => railTiles.reduce((best, t) => (Math.abs(t.angle - angle) < Math.abs(best.angle - angle) ? t : best));

  /** One frame of the game at 60fps, read back: the camera's middle and the player, in the whole hall pixels they are drawn at. */
  const frame = async (film, frames, name) => {
    const state = await page.evaluate(`(() => { const g = ${GAME}; g.stepFrames(1, ${FRAME_MS}); const b = g.scene.getScene('base'); const c = b.cameras.main;
      return [c.scrollX + c.width / 2, c.scrollY + c.height / 2, Math.round(b.player.x), Math.round(b.player.y), (b.targetTile ?? b.currentTile).x, (b.targetTile ?? b.currentTile).y]; })()`);
    if (film && frames.count % FILM_EVERY === 0) {
      await page.screenshot(join(out, name, 'frames', `${String(frames.count / FILM_EVERY).padStart(5, '0')}.png`));
    }
    frames.count += 1;
    return state;
  };

  /** Walks a path as a player holding the keys does: the next key pressed before the step ends, released only at the end. */
  const walkPath = async (path, log, film, frames, name) => {
    let held = null;
    let at = 0;
    for (let guard = 0; guard < path.length * 30 + 60 && at < path.length - 1; guard += 1) {
      const tile = await base('({ ...(b.targetTile ?? b.currentTile) })');
      const here = path.findIndex((each, index) => index >= at && each.x === tile.x && each.y === tile.y);
      if (here >= 0) at = here;
      if (at >= path.length - 1) break;
      const key = keyFor(path[at], path[at + 1]);
      if (key !== held) {
        if (held) await page.keyUp(held);
        await page.keyDown(key);
        held = key;
      }
      log.push(await frame(film, frames, name));
    }
    if (held) await page.keyUp(held);
  };
  const settle = async (log, film, frames, name, count = 50) => {
    for (let i = 0; i < count; i += 1) log.push(await frame(film, frames, name));
  };
  const goTo = async (tile, log) => {
    log?.push(null);
    // Out of shot: straight there, the camera put where it would settle.
    await base(`(() => { const off = b.player.y - b.currentTile.y * 16; b.currentTile = ${JSON.stringify({ x: tile.x, y: tile.y })}; b.setPlayerPosition(${tile.x} * 16, ${tile.y} * 16 + off); return true; })()`);
    await step(3000);
  };
  const walkTo = async (goal, log, film, frames, name) => {
    const path = await pathTo([goal]);
    if (path) await walkPath(path, log, film, frames, name);
  };

  /** The ring, tile by tile round the fence, from a tile: anticlockwise on the screen (east first from the south). */
  const ringFrom = (start, turns = 1) => {
    const sorted = [...railTiles].sort((a, b) => b.angle - a.angle);
    const first = sorted.findIndex((t) => t.x === start.x && t.y === start.y);
    const round = [...sorted.slice(first), ...sorted.slice(0, first)];
    const wanted = Math.round(round.length * turns);
    return round.slice(0, wanted);
  };

  const walks = {
    door: async (log, film, frames) => {
      await goTo(hall.mat, log);
      await walkTo(southRail, log, film, frames, 'door');
      await settle(log, film, frames, 'door', 60);
    },
    ring: async (log, film, frames) => {
      await goTo(southRail, log);
      const waypoints = ringFrom(southRail);
      let path = [{ x: southRail.x, y: southRail.y }];
      for (const next of waypoints.slice(1)) {
        const from = path[path.length - 1];
        const leg = await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); const c = b.collision, H = c.length, W = c[0].length, id = (x, y) => y * W + x;
          const s = ${JSON.stringify(from)}, g = ${JSON.stringify({ x: next.x, y: next.y })};
          const prev = new Map([[id(s.x, s.y), null]]); const queue = [[s.x, s.y]]; let found = null;
          while (queue.length) { const [x, y] = queue.shift(); if (x === g.x && y === g.y) { found = [x, y]; break; }
            for (const [dx, dy] of [[0,-1],[0,1],[-1,0],[1,0]]) { const nx = x + dx, ny = y + dy;
              if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(id(nx, ny)) || b.isBlocked({ x: nx, y: ny })) continue;
              prev.set(id(nx, ny), [x, y]); queue.push([nx, ny]); } }
          if (!found) return null; const path = []; let cur = found;
          while (cur) { path.unshift({ x: cur[0], y: cur[1] }); cur = prev.get(id(cur[0], cur[1])); }
          return path; })()`);
        // Round a telescope or another tile the fence's own ring skips, the walk stays as near the rail as the floor lets it.
        if (leg && leg.length <= 6) path = [...path, ...leg.slice(1)];
      }
      await walkPath(path, log, film, frames, 'ring');
      await settle(log, film, frames, 'ring', 40);
    },
    off: async (log, film, frames) => {
      for (const start of [southRail, nearestRail(-Math.PI / 4)]) {
        await goTo(start, log);
        await settle(log, film, frames, 'off', 20);
        // Straight back from the pit, three steps, and on to the rail again.
        const back = { x: start.x + Math.sign(start.x + 0.5 - hall.centre.x) * (Math.abs(start.angle) < 1.2 ? 3 : 0), y: start.y + Math.sign(start.y + 0.5 - hall.centre.y) * (Math.abs(start.angle) > 0.4 ? 3 : 0) };
        await walkTo(back, log, film, frames, 'off');
        await settle(log, film, frames, 'off', 30);
        await walkTo(start, log, film, frames, 'off');
        await settle(log, film, frames, 'off', 40);
      }
    },
    crowd: async (log, film, frames) => {
      await goTo(southRail, log);
      await base(`(b.crowdLookMs = 4000, true)`);
      await settle(log, film, frames, 'crowd', 120);
      const along = ringFrom(southRail, 0.1);
      await walkTo(along[along.length - 1], log, film, frames, 'crowd');
      await settle(log, film, frames, 'crowd', 60);
    },
    look: async (log, film, frames) => {
      const start = nearestRail(-Math.PI / 4);
      await goTo(start, log);
      await settle(log, film, frames, 'look', 20);
      await page.tap('Space', 0);
      await settle(log, film, frames, 'look', 150);
      await page.tap('Escape', 0);
      await settle(log, film, frames, 'look', 120);
      const along = ringFrom(start, 0.08);
      await walkTo(along[along.length - 1], log, film, frames, 'look');
      await settle(log, film, frames, 'look', 40);
    },
    stand: async (log, film, frames) => {
      // Up to the east rail from three tiles back, stood there five seconds, and three tiles back again.
      const rail = nearestRail(0);
      const back = { x: rail.x + 3, y: rail.y };
      await goTo(back, log);
      await settle(log, film, frames, 'stand', 20);
      await walkTo(rail, log, film, frames, 'stand');
      await settle(log, film, frames, 'stand', 300);
      await walkTo(back, log, film, frames, 'stand');
      await settle(log, film, frames, 'stand', 60);
    },
    peek: async (log, film, frames) => {
      // The key held towards the pit at the rail for three seconds and let go: on the east side and on a curve.
      for (const angle of [0, -Math.PI / 4]) {
        const rail = nearestRail(angle);
        await goTo(rail, log);
        await settle(log, film, frames, 'peek', 30);
        const toPit = { x: hall.centre.x - (rail.x + 0.5), y: hall.centre.y - (rail.y + 0.5) };
        const key = Math.abs(toPit.x) > Math.abs(toPit.y) ? (toPit.x > 0 ? 'ArrowRight' : 'ArrowLeft') : toPit.y > 0 ? 'ArrowDown' : 'ArrowUp';
        await page.keyDown(key);
        await settle(log, film, frames, 'peek', 180);
        await page.keyUp(key);
        await settle(log, film, frames, 'peek', 90);
      }
    },
  };
  // In from the outer wall, straight at the rail, on the east, north and west.
  for (const [name, angle] of [['east', 0], ['north', -Math.PI / 2], ['west', Math.PI]]) {
    walks[name] = async (log, film, frames) => {
      const rail = nearestRail(angle);
      const way = { x: Math.round(Math.cos(angle)), y: Math.round(Math.sin(angle)) };
      let start = { x: rail.x, y: rail.y };
      while (!(await base(`b.isBlocked(${JSON.stringify({ x: start.x + way.x, y: start.y + way.y })})`))) start = { x: start.x + way.x, y: start.y + way.y };
      await goTo(start, log);
      await settle(log, film, frames, name, 20);
      await walkTo(rail, log, film, frames, name);
      await settle(log, film, frames, name, 60);
    };
  }

  let failed = false;
  for (const [name, walk] of Object.entries(walks)) {
    if (only && !only.includes(name)) continue;
    if (clip) mkdirSync(join(out, name, 'frames'), { recursive: true });
    const log = [];
    await walk(log, clip, { count: 0 }, name);
    const row = measure(name, log, hall);
    report.push(row);
    failed ||= !row.smooth;
    console.log(`${row.smooth ? 'ok  ' : 'FAIL'} ${name}: ${row.frames} frames; view against player at most ${row.fastest} px/frame; lean turned round ${row.reversals}x; ${row.kicks} kicks over ${KICK}px/frame (worst ${row.worstKick}); player on screen x ${row.screen.left}..${row.screen.right} of ${hall.width}, y ${row.screen.top}..${row.screen.bottom} of ${hall.height}${row.lost ? ' - LOST off screen' : ''}`);
  }
  // The save walked with, for playing the same hall by hand (`ai-player/act start --save=`).
  writeFileSync(join(out, 'save.json'), await page.evaluate(`localStorage.getItem('escape-from-pallet-town.save.v1')`));
  writeFileSync(join(out, 'report.json'), `${JSON.stringify({ window: { width: windowWidth, height: windowHeight }, view: { width: hall.width, height: hall.height }, walks: report }, null, 1)}\n`);
  process.exitCode = failed ? 1 : 0;
} finally {
  await browser.close();
}

/**
 * What a walk's frames say about the view. The view's lean is where the camera's
 * middle stands from the player; its motion against the player is how much that
 * changes in a frame. Towards and away from the pit is the lean's component along
 * the line from the player to the pit's middle, and it turning round is a frame
 * whose motion along that line has the other sign from the last frame that moved
 * it more than half a pixel.
 */
function measure(name, log, hall) {
  const allowed = REVERSALS + (WALK_TURNS[name] ?? 0);
  const centre = { x: hall.centre.x * 16, y: hall.centre.y * 16 };
  let fastest = 0;
  let reversals = 0;
  // The last turning point of how far out the view stands, and which way it has gone since (0: not yet either way).
  let extreme = null;
  let heading = 0;
  let kicks = 0;
  let worstKick = 0;
  let lastSwing = null;
  const screen = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  const outward = [];
  for (let at = 1; at < log.length; at += 1) {
    // A break is the driver putting the player somewhere out of shot: nothing is measured across it.
    if (!log[at] || !log[at - 1]) {
      lastSwing = null;
      extreme = null;
      heading = 0;
      continue;
    }
    const [cx, cy, px, py] = log[at];
    const [cx0, cy0, px0, py0] = log[at - 1];
    const swing = { x: cx - px - (cx0 - px0), y: cy - py - (cy0 - py0) };
    fastest = Math.max(fastest, Math.hypot(swing.x, swing.y));
    // How far out over the pit the view stands: the camera's middle from the player's, along the line to the pit's middle.
    const middle = { x: px + 8, y: py + PLAYER_FOOT + 8 };
    const toPit = { x: centre.x - middle.x, y: centre.y - middle.y };
    const length = Math.hypot(toPit.x, toPit.y) || 1;
    const out = ((cx - middle.x) * toPit.x + (cy - middle.y) * toPit.y) / length;
    outward.push(Math.round(out * 10) / 10);
    if (extreme === null) {
      extreme = out;
    } else if (heading === 0 ? Math.abs(out - extreme) >= TURN_PIXELS : (out - extreme) * heading > 0) {
      heading = heading === 0 ? Math.sign(out - extreme) : heading;
      extreme = out;
    } else if (heading !== 0 && (extreme - out) * heading >= TURN_PIXELS) {
      reversals += 1;
      heading = -heading;
      extreme = out;
    }
    // A kick is the view's own speed against the player changing at once: a snap starting or stopping.
    if (lastSwing) {
      const kick = Math.hypot(swing.x - lastSwing.x, swing.y - lastSwing.y);
      if (kick > KICK) kicks += 1;
      worstKick = Math.max(worstKick, kick);
    }
    lastSwing = swing;
    // The player's tile on the screen (the sprite stands on it, its head a row above).
    const sx = px - (cx - hall.width / 2);
    const sy = py + PLAYER_FOOT - (cy - hall.height / 2);
    screen.left = Math.min(screen.left, Math.round(sx));
    screen.right = Math.max(screen.right, Math.round(sx + 16));
    screen.top = Math.min(screen.top, Math.round(sy));
    screen.bottom = Math.max(screen.bottom, Math.round(sy + 16));
  }
  const lost = screen.left < 0 || screen.top < 0 || screen.right > hall.width || screen.bottom > hall.height;
  const smooth = fastest <= SWING_PER_FRAME && reversals <= allowed && kicks === 0 && !lost;
  return {
    name,
    frames: log.length,
    fastest: Math.round(fastest * 100) / 100,
    reversals,
    kicks,
    worstKick: Math.round(worstKick * 100) / 100,
    screen,
    lost,
    smooth,
    outPerFrame: outward,
    log: log.map((each) => each && each.map((value) => Math.round(value * 10) / 10)),
  };
}
