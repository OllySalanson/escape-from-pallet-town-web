// A trainer's bag searched with something rare in it: a Potion first, then the find.
export default async ({ deploy, world, press, wait, film }) => {
  await deploy({ raids: 4, missions: 3, level: 12, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  await wait(300);
  console.log(await world(`(() => {
    const t = w.currentTile;
    const poi = w.poisHere().filter((p) => p.reward?.length).sort((a, b) => Math.hypot(a.position.x - t.x, a.position.y - t.y) - Math.hypot(b.position.x - t.x, b.position.y - t.y))[0];
    const beside = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([x, y]) => ({ x: poi.position.x + x, y: poi.position.y + y })).find(({ x, y }) => w.collisionData[y]?.[x] === false);
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: beside, facing: 'up' } });
    globalThis.__poi = poi.id;
    return poi.id + ' from ' + beside.x + ',' + beside.y;
  })()`));
  await wait(500);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 100);
  await world(`(() => {
    const poi = w.poisHere().find((p) => p.id === globalThis.__poi);
    w.cacheReward = () => [{ itemId: 'potion', quantity: 1 }, { itemId: 'lockpick', quantity: 1, find: 'rare' }];
    w.beginSearch({ ...poi, label: "BIRD KEEPER'S BAG" });
    return 1;
  })()`);
  await film(3000);
};
