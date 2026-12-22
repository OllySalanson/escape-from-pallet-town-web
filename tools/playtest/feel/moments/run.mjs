// A run across open ground, past where a few small birds are standing about.
export default async ({ deploy, world, press, wait, film }) => {
  await deploy({ raids: 4, missions: 3, level: 12, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  // The longest straight open run on the map near the landing, and a flock put on it by its own rule or by hand on a build without one.
  const from = await world(`(() => {
    const free = (x, y) => w.collisionData[y]?.[x] === false && w.currentMap.terrain[y]?.[x] !== 'tall-grass' && w.currentMap.terrain[y]?.[x] !== 'paving';
    const at = w.currentTile, flocks = [];
    for (let y = at.y - 60; y <= at.y + 60; y += 1) for (let x = at.x - 60; x <= at.x + 60; x += 1) {
      let clear = 0;
      while (clear < 13 && free(x + clear, y) && free(x + clear, y + 1) && free(x + clear, y - 1)) clear += 1;
      if (clear >= 13) flocks.push({ x, y, far: Math.abs(x - at.x) + Math.abs(y - at.y) });
    }
    return flocks.sort((a, b) => a.far - b.far)[0];
  })()`);
  await world(`(() => {
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: ${from.x}, y: ${from.y} }, facing: 'right' } });
    return 1;
  })()`);
  await wait(500);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 100);
  const put = await world(`(() => {
    const flocks = w.flocks;
    if (!flocks) return 'none on this build';
    const seen = [...flocks.patches].filter(([, live]) => live).map(([key, live]) => key + ' at ' + live.flock.tile.x + ',' + live.flock.tile.y);
    const near = [...flocks.patches.values()].find((live) => live && Math.abs(live.flock.tile.y - ${from.y}) <= 1 && live.flock.tile.x > ${from.x} + 4 && live.flock.tile.x < ${from.x} + 12);
    if (!near) {
      const birds = [{ x: -13, y: -7, flipX: false, beat: 120 }, { x: 2, y: 3, flipX: true, beat: 610 }, { x: 13, y: -4, flipX: false, beat: 890 }, { x: -4, y: 9, flipX: true, beat: 340 }];
      flocks.patches.set(Math.floor((${from.x} + 8) / 14) + ',' + Math.floor(${from.y} / 14), flocks.settle({ tile: { x: ${from.x} + 8, y: ${from.y} }, birds }, []));
    }
    return seen.join(' ') + (near ? '' : ' (one put on the walk)');
  })()`);
  console.log(`from ${from.x},${from.y}; flocks`, put);
  await film(3400, { 500: '+ArrowRight', 3000: '-ArrowRight' });
};
