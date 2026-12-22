// Out of a raid with a haul, from the last step on to the ride home to the
// result. `RIDE=bike|boat|bird|minecart` is what is left by, `RAIDS=9` a player
// who has seen it before, `MISSIONS=n` how much of the harbour is awake and
// `HOUR=day|dusk|night` the raid's sky, `TEAM=pidgey,rattata` who else rides,
// and `CARRIES=sun-hat` anything more in the pack.
const { RIDE = 'bike', RAIDS = '1', MISSIONS = '2', HOUR = '', TEAM = 'pidgey,rattata', CARRIES = '' } = process.env;

export default async ({ page, GAME, deploy, world, until, sceneIs, wait, film }) => {
  await deploy({ raids: Number(RAIDS), missions: Number(MISSIONS), level: 8, starter: 'Charmander', team: TEAM.split(',').filter(Boolean).map((each) => `${each}:7`) });
  await world(`(() => {
    for (const id of ${JSON.stringify(CARRIES.split(',').filter(Boolean))}) w.bag.add(id, 1);
    const marker = w.extractionMarkers.find((each) => each.ride.ride.vehicle === ${JSON.stringify(RIDE)});
    const { plan } = w.runSession;
    if (${JSON.stringify(HOUR)}) Object.assign(plan, { night: ${JSON.stringify(HOUR)} === 'night', conditions: { ...plan.conditions, hour: ${JSON.stringify(HOUR)} } });
    const { returnLocation, ...rest } = w.raidCarriage();
    // Beside the way out: stood on it, they would be gone before the film began.
    const { x, y } = marker.point.position;
    const beside = [[0, 1, 'up'], [-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down']].find(([dx, dy]) => w.collisionData[y + dy]?.[x + dx] === false);
    if (!beside) throw new Error('nowhere to stand beside ' + marker.point.label);
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: x + beside[0], y: y + beside[1] }, facing: beside[2] } });
    return 1;
  })()`);
  await wait(1200);
  await until(sceneIs('world'), 'the exit');
  await world(`(() => {
    const { manager } = w.runSession;
    for (const [id, count] of [['potion', 2], ['oran-berry', 1], ['parts-crate', 1], ['repel', 1], ['nugget', 1]]) w.bag.add(id, count);
    w.leaving = w.extractionMarkers.find((each) => each.ride.ride.vehicle === ${JSON.stringify(RIDE)}).point;
    return manager.phase;
  })()`);
  // What laying the view out costs, once, on the frame it cuts in.
  await page.evaluate(`(() => { const ride = ${GAME}.scene.getScene('ride-home'); if (!ride) return; const create = ride.create.bind(ride); ride.create = () => { const from = performance.now(); create(); window.__layOutMs = performance.now() - from; }; })()`);
  await film(4500, { 300: () => world('(w.extractThrough(w.leaving), 1)') });
  console.log('laid out in', await page.evaluate('Math.round(window.__layOutMs ?? 0)'), 'ms');
};
