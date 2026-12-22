// A hunter comes at a player standing still, who runs for it with them close behind, down a long straight run.
// `CARRIES=sun-hat` is what they have in the pack, and so in this one's case on their head.
const { CARRIES = '' } = process.env;

export default async ({ deploy, world, press, wait, film }) => {
  await deploy({ raids: 4, missions: 3, level: 12, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  const from = await world(`(() => {
    const free = (x, y) => w.collisionData[y]?.[x] === false && !w.currentMap.tallGrass[y]?.[x];
    const at = w.currentTile, runs = [];
    for (let y = at.y - 60; y <= at.y + 60; y += 1) for (let x = at.x - 60; x <= at.x + 60; x += 1) {
      let clear = 0;
      while (clear < 36 && free(x + clear, y) && !w.poisHere().some((p) => p.position.x === x + clear && p.position.y === y)) clear += 1;
      if (clear === 36) runs.push({ x: x + 7, y, far: Math.abs(x - at.x) + Math.abs(y - at.y) });
    }
    return runs.sort((a, b) => a.far - b.far)[0];
  })()`);
  await world(`(() => {
    for (const id of ${JSON.stringify(CARRIES.split(',').filter(Boolean))}) w.bag.add(id, 1);
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: ${from.x}, y: ${from.y} }, facing: 'left' } });
    return 1;
  })()`);
  await wait(500);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 100);
  await world('(() => { w.tryWildEncounter = () => false; w.runSession.stepsTaken = 99; w.sendHunterForPlayer(0, true); return 1; })()');
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 100);
  // From behind, along the same ground, whichever way they were coming.
  await world(`(() => {
    const hunter = w.hunterPackHere().lead(w.currentTile) ?? w.hunterPackHere().hunters[0];
    Object.assign(hunter, { position: { x: ${from.x} - 7, y: ${from.y} }, step: null });
    return 1;
  })()`);
  const said = [];
  const note = async () => said.push(await world('w.hunterStepsAway()'));
  await film(5400, { 0: note, 600: note, 780: '+ArrowRight', 1200: note, 1800: note, 2400: note, 3600: note, 4800: note });
  await film(30, { 0: '-ArrowRight' });
  console.log(`from ${from.x},${from.y}; steps away:`, said.join(' '));
};
