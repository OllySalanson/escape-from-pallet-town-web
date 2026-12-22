// A level won, back out into the raid, and a bag with something rare in it searched at once, with a hunter coming.
export default async ({ page, GAME, deploy, fight, battle, world, press, wait, until, sceneIs, film }) => {
  await deploy({ raids: 4, missions: 3, level: 8, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  await wait(300);
  await world(`(() => {
    const t = w.currentTile;
    const poi = w.poisHere().filter((p) => p.reward?.length).sort((a, b) => Math.hypot(a.position.x - t.x, a.position.y - t.y) - Math.hypot(b.position.x - t.x, b.position.y - t.y))[0];
    const beside = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([x, y]) => ({ x: poi.position.x + x, y: poi.position.y + y })).find(({ x, y }) => w.collisionData[y]?.[x] === false);
    const { returnLocation, ...rest } = w.raidCarriage();
    globalThis.__poi = poi.id;
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: beside, facing: 'up' } });
    return 1;
  })()`);
  await wait(500);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 100);
  await fight({ speciesId: 'pidgey', level: 6 }, 0.5);
  const curve = (n) => Math.floor((6 * n ** 3) / 5) - 15 * n * n + 100 * n - 140;
  await battle(`(() => {
    const foe = b.state.enemy, mine = b.state.player.pokemon;
    b.state = { ...b.state, enemy: { ...foe, currentHp: 1 } };
    b.displayedHp.set('enemy0', 1);
    mine.experience = Math.round(${curve(8)} + (${curve(9)} - ${curve(8)}) * 0.8);
    return 1;
  })()`);
  let searching = false;
  const next = async () => {
    if (searching) return;
    if (await page.evaluate(sceneIs('battle'))) return page.tap('Space', 0);
    if (!(await page.evaluate(sceneIs('world'))) || (await world('w.dialogBox.visible || w.isWarping'))) return page.tap('Space', 0);
    searching = true;
    await world(`(() => {
      const poi = w.poisHere().find((p) => p.id === globalThis.__poi);
      w.cacheReward = () => [{ itemId: 'potion', quantity: 1 }, { itemId: 'lockpick', quantity: 1, find: 'rare' }];
      w.runSession.stepsTaken = 99;
      w.sendHunterForPlayer(0, true);
      const hunter = w.hunterPackHere()?.hunters[0];
      const { x, y } = w.currentTile;
      const near = [];
      for (let dy = -9; dy <= 9; dy += 1) for (let dx = -9; dx <= 9; dx += 1) if (Math.abs(dx) + Math.abs(dy) === 9 && w.collisionData[y + dy]?.[x + dx] === false) near.push({ x: x + dx, y: y + dy });
      if (hunter && near.length) Object.assign(hunter, { position: near[0], step: null });
      w.beginSearch({ ...poi, label: "BIRD KEEPER'S BAG" });
      return 1;
    })()`);
  };
  await film(10500, { 120: 'Space', 420: 'Space', ...Object.fromEntries(Array.from({ length: 13 }, (_each, i) => [1700 + i * 600, next])) });
  console.log('searched', searching, 'steps away at the end', await world('w.hunterStepsAway?.() ?? null'));
};
