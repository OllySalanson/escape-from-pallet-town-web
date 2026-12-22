// Off a path and into tall grass, a few tiles of it, with a partner behind.
export default async ({ deploy, world, press, wait, film }) => {
  await deploy({ raids: 4, missions: 3, level: 30, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  const from = await world(`(() => {
    const free = (x, y) => w.collisionData[y]?.[x] === false, tall = (x, y) => w.currentMap.tallGrass[y]?.[x] === true;
    const at = w.currentTile, runs = [];
    for (let y = at.y - 70; y <= at.y + 70; y += 1) for (let x = at.x - 70; x <= at.x + 70; x += 1) {
      const open = [0, 1, 2].every((n) => free(x + n, y) && !tall(x + n, y));
      const grass = [3, 4, 5, 6, 7].every((n) => free(x + n, y) && tall(x + n, y));
      if (open && grass) runs.push({ x, y, far: Math.abs(x - at.x) + Math.abs(y - at.y) });
    }
    return runs.sort((a, b) => a.far - b.far)[0];
  })()`);
  await world(`(() => {
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: ${from.x}, y: ${from.y} }, facing: 'right' } });
    return 1;
  })()`);
  await wait(500);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 100);
  // Nothing jumps out while it is filmed.
  await world('(() => { w.tryWildEncounter = () => false; Math.random = () => 0.999; return 1; })()');
  console.log(`from ${from.x},${from.y}`);
  await film(2200, { 200: '+ArrowRight', 1200: '-ArrowRight' });
};
