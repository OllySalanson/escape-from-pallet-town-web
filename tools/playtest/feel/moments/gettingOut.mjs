// The last few steps up to an open way out, and out by it, with a hunter behind.
export default async ({ deploy, world, press, wait, film }) => {
  await deploy({ raids: 4, missions: 3, level: 12, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  // Beside the way out nearest the landing, that is open, on the longest straight walk up to it.
  const from = await world(`(() => {
    const free = (x, y) => w.collisionData[y]?.[x] === false;
    const open = w.extractionMarkers.filter(({ point }) => w.isExtractionOpen(point));
    const walks = open.flatMap(({ point: { position: p } }) => [['ArrowLeft', 1, 0], ['ArrowRight', -1, 0], ['ArrowUp', 0, 1], ['ArrowDown', 0, -1]].map(([key, dx, dy]) => {
      let far = 0;
      while (far < 4 && free(p.x + dx * (far + 1), p.y + dy * (far + 1))) far += 1;
      return { key, x: p.x + dx * far, y: p.y + dy * far, far };
    })).sort((a, b) => b.far - a.far);
    return walks[0];
  })()`);
  await world(`(() => {
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: ${from.x}, y: ${from.y} }, facing: 'down' } });
    return 1;
  })()`);
  await wait(300);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 100);
  console.log(`from ${from.x},${from.y} by ${from.key}, ${from.far} steps; clock`, await world('w.runSession.manager.snapshot().remainingMs'));
  await film(2600, { 300: `+${from.key}` });
  await film(30, { 0: `-${from.key}` });
};
