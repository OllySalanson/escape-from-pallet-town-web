// A run over open ground, into tall grass and out of the other side: the heels, the small birds and the blades together.
export default async ({ deploy, world, press, wait, film }) => {
  await deploy({ raids: 4, missions: 3, level: 12, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  const from = await world(`(() => {
    const at = w.currentTile, runs = [];
    const kind = (x, y) => (w.collisionData[y]?.[x] !== false ? 'x' : w.currentMap.tallGrass[y]?.[x] ? 'g' : 'o');
    for (let y = at.y - 80; y <= at.y + 80; y += 1) for (let x = at.x - 80; x <= at.x + 80; x += 1) {
      const line = Array.from({ length: 16 }, (_each, i) => kind(x + i, y)).join('');
      if (/^o{5,8}g{3,6}o{3,}$/.test(line)) runs.push({ x, y, line, far: Math.abs(x - at.x) + Math.abs(y - at.y) });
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
  await world('(() => { w.tryWildEncounter = () => false; return 1; })()');
  console.log(`from ${from.x},${from.y} over ${from.line}`);
  await film(3000, { 300: '+ArrowRight', 2550: '-ArrowRight' });
};
