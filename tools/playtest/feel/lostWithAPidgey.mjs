/**
 * For the films of the PIDGEY showing somebody the way home (`moments/pidgeyKnowsTheWay.mjs`,
 * `pidgeyLeftToIt.mjs`): a new player on MISSION 1 with their PIDGEY caught and the bike
 * come, who goes up and down the road instead. Gives back `goes`, which films somebody
 * walking wherever they are told, a tile at a time with the keys, and says what the PIDGEY does.
 */
export async function lostWithAPidgey({ page, GAME, deploy, world, fight, battle, sceneIs, press, until, wait, film }) {
  await deploy({ missions: 0, starter: 'Charmander' });
  if (!(await world('w.runSession.plan.pidgeyMission === true'))) throw new Error('this is not MISSION 1');
  await until(`!${GAME}.scene.getScene('world').arrival`, 'them landed');
  for (let i = 0; i < 20 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 400);
  await fight({ speciesId: 'pidgey', level: 2 }, 0);
  await battle('(() => { b.throwBall(0); return 1; })()');
  for (let i = 0; i < 60 && (await page.evaluate(sceneIs('battle'))); i += 1) await press('Space', 400);
  await until(`${sceneIs('world')} && ${GAME}.scene.getScene('world').runSession.missionRideCalled === true`, 'the bike called');
  for (let i = 0; i < 60 && (await world('w.dialogBox.visible || Boolean(w.rideGlance)')); i += 1) await press('Space', 400);

  /** What there is to see: the player, the walk left, and the PIDGEY - nothing at all on a build from before it. */
  const seen = () =>
    world(`(() => {
      const exit = w.nearestExitCue();
      const at = w.targetTile ?? w.currentTile;
      const guide = w.wayHome?.out?.guide;
      const bird = guide?.now({ tile: at, at }) ?? null;
      return { at: { x: at.x, y: at.y }, left: exit ? w.routeField(exit.position)[at.y]?.[at.x] ?? -1 : -1, ride: exit?.label ?? null, does: guide?.doing.is ?? null, bird: bird && { x: Math.round(bird.x), y: Math.round(bird.y) } };
    })()`);

  /** The arrow that goes a step nearer `goal`, or null stood within `near` of it. */
  const arrowTo = (goal, near = 0) =>
    world(`(() => {
      const [goal, near] = ${JSON.stringify([goal, near])}; const key = (p) => p.x + ',' + p.y;
      const from = w.targetTile ?? w.currentTile;
      if (Math.abs(from.x - goal.x) + Math.abs(from.y - goal.y) <= near) return null;
      const ways = [['ArrowUp', 0, -1], ['ArrowDown', 0, 1], ['ArrowLeft', -1, 0], ['ArrowRight', 1, 0]];
      const known = new Map([[key(from), null]]); const queue = [from];
      while (queue.length && known.size < 4000) {
        const here = queue.shift();
        if (key(here) === key(goal)) return known.get(key(here));
        for (const [code, dx, dy] of ways) { const next = { x: here.x + dx, y: here.y + dy }; if (known.has(key(next)) || w.isBlocked(next)) continue; known.set(key(next), known.get(key(here)) ?? code); queue.push(next); }
      }
      return null;
    })()`);

  /** From here to five steps the wrong way: what they go up and down between. */
  const turns = await world(`(() => {
    const walk = w.routeField(w.nearestExitCue().position); const key = (p) => p.x + ',' + p.y;
    const from = w.currentTile; const known = new Map([[key(from), 0]]); const queue = [from]; let far = from;
    while (queue.length) {
      const here = queue.shift(); const steps = known.get(key(here));
      if ((walk[here.y]?.[here.x] ?? -1) > (walk[far.y]?.[far.x] ?? -1)) far = here;
      if (steps >= 5) continue;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const next = { x: here.x + dx, y: here.y + dy }; if (known.has(key(next)) || w.isBlocked(next)) continue; known.set(key(next), steps + 1); queue.push(next); }
    }
    return [{ x: from.x, y: from.y }, { x: far.x, y: far.y }];
  })()`);

  let held = null;
  const hold = async (code) => {
    if (code === held) return;
    if (held) await page.keyUp(held);
    if (code) await page.keyDown(code);
    held = code;
  };
  let turn = 1;
  const upAndDown = async () => {
    const code = await arrowTo(turns[turn]);
    if (!code) turn = 1 - turn;
    return code;
  };
  let [ms, last] = [0, ''];
  /** `forMs` of the arrows `walks` asks for, filmed or not, until `done` says so. */
  const goes = async (forMs, walks, { filmed = true, done = () => false } = {}) => {
    const each = filmed ? 30 : 100;
    for (let at = 0; at < forMs; at += each) {
      const now = await seen();
      const line = `${now.does ?? 'in its ball'}${now.does === 'sits' ? ` at ${now.bird.x},${now.bird.y}` : ''}`;
      if (line !== last) console.log(`${(ms / 1000).toFixed(1)} s ${line}; they are at ${now.at.x},${now.at.y}, ${now.left} from ${now.ride}`);
      last = line;
      if (done(now)) break;
      await hold(await walks(now));
      await (filmed ? film(each) : wait(each));
      ms += each;
    }
    await hold(null);
    return seen();
  };
  return { goes, upAndDown, arrowTo };
}
