// Up to a house in the vale, in at its door, and back out of it: the nearest, or the one whose doorstep DOOR=x,y names.
export default async ({ deploy, world, press, wait, film }) => {
  await deploy({ raids: 4, missions: 3, level: 30, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  const from = await world(`(() => {
    const free = (x, y) => w.collisionData[y]?.[x] === false && !w.currentMap.tallGrass[y]?.[x];
    const at = w.currentTile;
    const doors = w.currentMap.warps.filter(({ source, toward, art, secondary }) => toward === 'up' && art?.width === 1 && !secondary && [0, 1, 2, 3].every((n) => free(source.x, source.y + n)))
      .map(({ source }) => ({ ...source, far: Math.abs(source.x - at.x) + Math.abs(source.y - at.y) })).sort((a, b) => a.far - b.far);
    return doors.find(({ x, y }) => x + ',' + y === ${JSON.stringify(process.env.DOOR ?? '')}) ?? doors[0];
  })()`);
  await world(`(() => {
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: ${from.x}, y: ${from.y + 3} }, facing: 'up' } });
    return 1;
  })()`);
  await wait(500);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 100);
  await world('(() => { w.tryWildEncounter = () => false; return 1; })()');
  console.log(`the door before ${from.x},${from.y}`);
  // Whoever goes in has to be seen in there: where the player is drawn, against the tile they stand on.
  const inside = async () => console.log('inside:', JSON.stringify(await world('({ tile: w.currentTile, drawnAtRow: Math.round(w.player.y / 16) })')));
  await film(3600, { 200: '+ArrowUp', 900: '-ArrowUp', 1380: inside, 1500: '+ArrowDown', 2700: '-ArrowDown' });
};
