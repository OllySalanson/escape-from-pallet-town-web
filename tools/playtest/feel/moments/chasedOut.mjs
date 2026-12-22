// The last seconds of the clock with a hunter close behind, run home to a way out and out by it: the heart, the colour going, the heels and the last step all at once.
// `LASTS=8400` stays with them on the ride home.
const { LASTS = '5400' } = process.env;

export default async ({ page, deploy, world, press, wait, film }) => {
  await deploy({ raids: 4, missions: 3, level: 12, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  // The walk home from every tile near an open way out, by its shortest way; the player starts 20 steps from it.
  const from = await world(`(() => {
    const ways = [['ArrowLeft', -1, 0], ['ArrowRight', 1, 0], ['ArrowUp', 0, -1], ['ArrowDown', 0, 1]];
    for (const { point } of w.extractionMarkers.filter((each) => w.isExtractionOpen(each.point))) {
      const home = new Map([[point.position.x + ',' + point.position.y, { key: null, steps: 0, ...point.position }]]);
      const queue = [...home.values()];
      while (queue.length > 0) {
        const at = queue.shift();
        if (at.steps === 26) {
          let start = at;
          for (let i = 0; i < 6; i += 1) start = home.get(start.next);
          globalThis.__home = home;
          return { player: { x: start.x, y: start.y }, hunter: { x: at.x, y: at.y }, out: point.label ?? point.id };
        }
        for (const [key, dx, dy] of ways) {
          const tile = { x: at.x - dx, y: at.y - dy }, name = tile.x + ',' + tile.y;
          if (home.has(name) || w.collisionData[tile.y]?.[tile.x] !== false || w.isBlocked(tile) || w.currentMap.warps.some(({ source }) => source.x === tile.x && source.y === tile.y)) continue;
          home.set(name, { key, steps: at.steps + 1, next: at.x + ',' + at.y, ...tile });
          queue.push(home.get(name));
        }
      }
    }
    return null;
  })()`);
  await world(`(() => {
    const { returnLocation, ...rest } = w.raidCarriage();
    w.runSession.manager.tick(w.runSession.manager.snapshot().remainingMs - 11500);
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: ${JSON.stringify(from.player)}, facing: 'down' } });
    return 1;
  })()`);
  await wait(300);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 100);
  await world('(() => { w.tryWildEncounter = () => false; w.runSession.stepsTaken = 99; w.sendHunterForPlayer(0, true); return 1; })()');
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 100);
  await world(`(() => {
    const hunter = w.hunterPackHere().lead(w.currentTile) ?? w.hunterPackHere().hunters[0];
    Object.assign(hunter, { position: ${JSON.stringify(from.hunter)}, step: null });
    return 1;
  })()`);
  // Whichever arrow is the way home from where the step under way ends.
  let held = null;
  const said = [];
  const steer = async () => {
    const key = await world(`(() => { const at = w.targetTile ?? w.currentTile; return globalThis.__home.get(at.x + ',' + at.y)?.key ?? null; })()`);
    if (key === held) return;
    if (held) await page.keyUp(held);
    if (key) await page.keyDown(key);
    held = key;
  };
  // Where they are, so a walk that was stopped says where.
  const note = async () => said.push(await world(`w.currentTile.x + ',' + w.currentTile.y + ' ' + (w.hunterStepsAway?.() ?? '-') + '@' + Math.round(w.runSession.manager.snapshot().remainingMs / 100) / 10`));
  const keys = {};
  for (let at = 600; at < Number(LASTS); at += 30) keys[at] = at % 600 === 0 ? async () => { await note(); await steer(); } : steer;
  await film(Number(LASTS), keys);
  if (held) await page.keyUp(held);
  console.log(JSON.stringify(from), 'steps away @ clock:', said.join(' | '));
};
