// A new save's first raid as its clock runs out, BLUE having said "Stay past 0:00 and meet SQUIRTLE!":
// the face by the clock, 0:00, and him coming. `RUN=0` stands there and is caught, `RUN=1` runs the other way.
const { RUN = '0' } = process.env;
export default async ({ page, deploy, world, press, wait, film }) => {
  await deploy({ raids: 1, missions: 0, starter: 'Charmander' });
  for (let i = 0; i < 20 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  const from = await world(`(() => {
    const free = (x, y) => w.collisionData[y]?.[x] === false && !w.currentMap.tallGrass[y]?.[x] && !w.poisHere().some((p) => p.position.x === x && p.position.y === y);
    const at = w.currentTile, runs = [];
    for (let y = at.y - 60; y <= at.y + 60; y += 1) for (let x = at.x - 60; x <= at.x + 60; x += 1) {
      let clear = 0;
      while (clear < 40 && free(x + clear, y)) clear += 1;
      if (clear === 40) runs.push({ x: x + 20, y, far: Math.abs(x - at.x) + Math.abs(y - at.y) });
    }
    return runs.sort((a, b) => a.far - b.far)[0];
  })()`);
  await world(`(() => {
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, rivalAceShown: true, returnLocation: { mapId: w.currentMap.id, position: { x: ${from.x}, y: ${from.y} }, facing: 'down' } });
    return 1;
  })()`);
  await wait(500);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 100);
  // Oak has his say about the bike at the last minute, and it is read before the end.
  await world('(() => { const { manager } = w.runSession; manager.tick(manager.snapshot().remainingMs - 25000); return 1; })()');
  for (let i = 0; i < 30; i += 1) {
    if (await world('w.dialogBox.visible || Boolean(w.cutscene)')) await press('Space', 100);
    else await wait(100);
  }
  const plan = await world(`(() => {
    const { plan, manager } = w.runSession;
    // Everything else a first raid does on its way has been and gone.
    Object.assign(w.runSession, { stepsTaken: 200, stagedChaseCome: true, liftChaseCome: true });
    // A save the driver has written is never on its first raid, so the raid is told it is.
    Object.assign(plan, { stagedChase: true, hunter: { ...plan.hunter, rivalId: 'blue', rivalStarter: 'squirtle' } });
    // And whoever comes is BLUE, whichever patch this is.
    w.hunterPackHere().hunters.forEach((hunter) => { hunter.rivalId = 'blue'; });
    w.tryWildEncounter = () => false;
    manager.tick(manager.snapshot().remainingMs - 1500);
    return { left: manager.snapshot().remainingMs };
  })()`);
  const said = [];
  const note = async () => said.push(await world(`(() => { const h = w.hunterPackHere().lead(w.currentTile); return (h ? h.mode + ' ' + (Math.abs(h.position.x - w.currentTile.x) + Math.abs(h.position.y - w.currentTile.y)) : 'nobody') + (w.pendingTrainerBattle ? ' caught' : ''); })()`));
  let held = null;
  const run = async () => {
    const side = await world('Math.sign((w.hunterPackHere().lead(w.currentTile)?.position.x ?? w.currentTile.x - 1) - w.currentTile.x)');
    held = side > 0 ? 'ArrowLeft' : 'ArrowRight';
    await page.keyDown(held);
  };
  if (RUN === '1') {
    await film(6500, { 0: note, 1700: note, 2400: run, 3200: note, 4200: note, 5200: note, 6400: note });
    await page.keyUp(held);
  } else {
    await film(8000, { 0: note, 1700: note, 2400: note, 3200: note, 4200: note, 5200: note, 6400: note });
    // On through what he says, to who he sends.
    const read = async () => { if (!(await world('w.scene.isActive()')) || (await world('w.dialogBox.visible'))) await press('Space', 0); };
    await film(9000, Object.fromEntries(Array.from({ length: 9 }, (_, at) => [500 + at * 900, read])));
  }
  if (!said.some((line) => line !== 'nobody')) throw new Error('timesUpBlue: nobody came');
  console.log(`first raid, ${plan.left} ms left, ${RUN === '1' ? 'running' : 'standing'}; BLUE:`, said.join(' | '));
};
