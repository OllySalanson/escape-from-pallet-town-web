// Walks the harbour's player to the tile its floor arrow is on, by held arrow
// keys, a straight run at a time, and then a step the way the arrow points, as
// a person follows it: the keeper or the door Oak is walking them to beside him
// (`BaseScene.walkingWithOak`), Joy's door once she has said "Come with me!"
// and gone in ahead - the arrow on its doorstep, pointing in - and the tile
// before her counter once they are in (`BaseScene.showTheWayTo`). Nobody walks
// them anywhere any more, so every driver that plays a homecoming follows the
// arrow itself.
//
//   const { ended, keys } = await followTheWay(page, { base, advance, react })
//
// `base(expression)` evaluates with `b` the base scene; `advance()` moves the
// game on a frame or so (a stepped driver's `stepFrames`, a live one's short
// wait); `react()`, if given, is a person's moment before each key goes down.
// `ended` is 'there' on the arrow's tile, 'through' once a door or a beat
// took the player, or 'stuck'; `keys` is how many keys went down; `stalls` is
// how many times a run was stopped short by somebody in the way and planned
// again, and `stopped({ at, direction })`, if given, is called each time, with
// the player standing where they were stopped - Oak in their lane on the way
// in (the missions 8-14 phone run, 10 Dec 2026). `goal` ({ x, y, face }), if
// given, is walked to in place of the arrow's tile: a keeper with no arrow on
// them, walked up to as a person would.
//
//   const spot = await base(BESIDE_THE_KEEPER)
//   await followTheWay(page, { base, advance, goal: spot })
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
/** A run is given up on once the player has stood this many frames with no step under way. */
const STALL_FRAMES = 20;

/** The floor arrow's tile and the way it points, or null with none up: what a player looking at the screen walks to. */
export const WAY_TILE = `(() => { const m = b.yardWayMark; return m ? { x: m.spot.x, y: m.spot.y, face: m.face } : null; })()`;

/**
 * The first free tile beside the keeper at the shore, and the way to face them
 * from it, or null with nobody there: where a player walks up to speak to them.
 */
export const BESIDE_THE_KEEPER = `(() => { const k = b.shoreKeeper; if (!k) return null; const s = k.mission.shore;
  for (const [dx, dy, face] of [[0, 1, 'up'], [-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down']]) {
    const at = { x: s.x + dx, y: s.y + dy }; if (!b.isBlocked(at)) return { ...at, face }; }
  return null; })()`;

export async function followTheWay(page, { base, advance, react = async () => {}, stopped = async () => {}, replans = 3, keys = 0, waits = 20, stalls = 0, goal: to = null }) {
  const goal = to ?? (await base(WAY_TILE));
  if (!goal) {
    return { ended: 'stuck', keys, stalls };
  }
  const where = () => base(`({ x: b.currentTile.x, y: b.currentTile.y, room: b.place.room?.room?.id ?? null, moving: Boolean(b.targetTile), to: b.targetTile ? { x: b.targetTile.x, y: b.targetTile.y } : null, busy: !b.sys.isActive() || b.leaving === true || Boolean(b.dialogBox?.visible) || Boolean(b.atJoysCounter) })`);
  const start = await where();
  // Steps to the goal from every tile, then down them the way already faced
  // first, so the walk is straight runs, as a person walks it. Whoever is
  // leading them (Oak, a step ahead: `ScriptedWalker.leads`) is walked after,
  // as a person follows somebody showing them the way, rather than round: he
  // moves on as they come.
  const route = await base(`(() => { const g = ${JSON.stringify(goal)};
    const c = b.collisionData ?? b.collision, H = c.length, W = c[0].length, s = b.currentTile, id = (x, y) => y * W + x;
    const leader = (b.walkers ?? []).find((w) => w.leads && !w.gone) ?? null;
    const solid = (t) => b.isBlocked(t) && !(leader && leader.holds(t));
    const dist = new Map([[id(g.x, g.y), 0]]); const queue = [[g.x, g.y]];
    for (let head = 0; head < queue.length && !dist.has(id(s.x, s.y)); head += 1) { const [x, y] = queue[head];
      for (const [dx, dy] of [[0,-1],[0,1],[-1,0],[1,0]]) { const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || dist.has(id(nx, ny))) continue;
        if (!(nx === s.x && ny === s.y) && solid({ x: nx, y: ny })) continue;
        dist.set(id(nx, ny), dist.get(id(x, y)) + 1); queue.push([nx, ny]); } }
    if (!dist.has(id(s.x, s.y))) return null;
    const ways = [[0,-1,'up'],[0,1,'down'],[-1,0,'left'],[1,0,'right']];
    const steps = []; let x = s.x, y = s.y;
    while (dist.get(id(x, y)) > 0) { const here = dist.get(id(x, y));
      const faced = ways.find((way) => way[2] === (steps.at(-1) ?? b.facing));
      const [dx, dy, k] = [...(faced ? [faced] : []), ...ways].find(([wx, wy]) => dist.get(id(x + wx, y + wy)) === here - 1);
      steps.push(k); x += dx; y += dy; }
    return steps; })()`);
  if (!route) {
    // No way through yet - Joy still walking the only way to her door, Oak to
    // his place - so wait a person's moment where they stand and look again.
    if (waits <= 0) {
      return { ended: 'stuck', keys, stalls };
    }
    for (let frame = 0; frame < 10; frame += 1) {
      await advance();
    }
    return followTheWay(page, { base, advance, react, stopped, replans, keys, waits: waits - 1, stalls, goal: to });
  }
  const runs = [];
  for (const step of route) {
    if (runs.at(-1)?.direction === step) {
      runs.at(-1).tiles += 1;
    } else {
      runs.push({ direction: step, tiles: 1 });
    }
  }
  for (const run of runs) {
    await react();
    keys += 1;
    // A run's key goes down while the last step of the run before is still
    // under way, as a person rounds a corner, so it is counted from where that
    // step lands and only along its own way: counted from where the player
    // stood, the step landing was one of this run's, and a run of two to the
    // tile before Joy stopped a tile short (the first-session critic, 9 Dec 2026).
    const at0 = await where();
    const from = at0.to ?? at0;
    const [dx, dy] = STEP[run.direction];
    await page.keyDown(KEY[run.direction]);
    let still = 0;
    let last = `${from.x},${from.y}`;
    let ended = null;
    for (let guard = 0; guard < 600; guard += 1) {
      await advance();
      const at = await where();
      if (at.room !== start.room || at.busy) {
        ended = 'through';
        break;
      }
      // Along this run's way from where it began: the tile stood on, and the one
      // a step under way lands on. The key comes up once the run's last step is
      // under way, so the player stops on its tile.
      const along = (tile) => (tile.x - from.x) * dx + (tile.y - from.y) * dy;
      if (along(at) >= run.tiles || (at.to && along(at.to) >= run.tiles)) {
        break;
      }
      const here = `${at.x},${at.y}`;
      still = here === last && !at.moving ? still + 1 : 0;
      last = here;
      if (still >= STALL_FRAMES) {
        ended = 'stalled';
        break;
      }
    }
    await page.keyUp(KEY[run.direction]);
    if (ended === 'through') {
      return { ended, keys, stalls };
    }
    if (ended === 'stalled') {
      // Somebody walked into the way - Joy going in ahead, Oak to his place: planned again from here.
      await stopped({ at: await where(), direction: run.direction });
      return replans > 0 ? followTheWay(page, { base, advance, react, stopped, replans: replans - 1, keys, waits, stalls: stalls + 1, goal: to }) : { ended: 'stuck', keys, stalls: stalls + 1 };
    }
  }
  for (let guard = 0; guard < 40; guard += 1) {
    const at = await where();
    if (at.room !== start.room || at.busy) {
      return { ended: 'through', keys, stalls };
    }
    if (!at.moving) {
      if (at.x !== goal.x || at.y !== goal.y) {
        return { ended: 'stuck', keys, stalls };
      }
      return { ended: await stepTheWayItPoints(page, { base, advance, react, where, start, face: goal.face }), keys: keys + 1, stalls };
    }
    await advance();
  }
  return { ended: 'stuck', keys, stalls };
}

/**
 * On the arrow's tile with nothing begun, a person goes the way it points: on
 * a doorstep that is the step in; before a keeper or a counter it only turns
 * them to it. 'through' if that took them somewhere, else 'there'.
 */
async function stepTheWayItPoints(page, { base, advance, react, where, start, face }) {
  await react();
  await page.keyDown(KEY[face]);
  await advance();
  await page.keyUp(KEY[face]);
  for (let guard = 0; guard < 40; guard += 1) {
    await advance();
    const at = await where();
    if (at.room !== start.room || at.busy) {
      return 'through';
    }
    if (!at.moving && guard > 4) {
      return 'there';
    }
  }
  return (await base('b.place.room?.room?.id ?? null')) !== start.room ? 'through' : 'there';
}
