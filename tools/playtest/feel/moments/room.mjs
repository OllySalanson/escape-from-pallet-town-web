// Inside a house in the vale, THE MILL or the one whose way out ROOM=x,y names: its words read, whoever is in it
// tapped and spoken to, its bag tapped and opened, then a fight breaking out on the spot. A tap goes to where a
// thing is drawn, so a room drawn larger whose taps land elsewhere fails here.
export default async ({ page, deploy, world, press, wait, film }) => {
  await deploy({ raids: 4, missions: 3, level: 30, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  const [x, y] = (process.env.ROOM ?? '391,7').split(',').map(Number);
  await world(`(() => {
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: ${x}, y: ${y - 1} }, facing: 'up' } });
    return 1;
  })()`);
  await wait(500);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 100);
  await world('(() => { w.tryWildEncounter = () => false; return 1; })()');
  const seen = await world(`(() => {
    const { rect } = w.currentArea();
    const inside = ({ x, y }) => x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
    const at = (list) => list.filter((each) => inside(each.position)).map((each) => ({ x: each.position.x, y: each.position.y }));
    const lying = w.lootForCurrentMap().filter((each) => w.lootSprites.has(each.id));
    return { zoom: w.cameras.main.zoom, room: rect, who: at(w.currentMap.entities), bags: at(lying) };
  })()`);
  console.log(JSON.stringify(seen));
  const touch = await page.evaluate('navigator.maxTouchPoints > 0');
  /** A finger on a tile, or a mouse's click where there is no touch. */
  const tap = (tile) => async () => {
    const at = await page.evaluate(`(() => {
      const w = window.__escapeFromPalletTownGame__.scene.getScene('world');
      const { zoom, worldView } = w.cameras.main;
      const box = w.game.canvas.getBoundingClientRect();
      return { x: box.x + ((${tile.x} + 0.5) * 16 - worldView.x) * zoom * box.width / w.scale.width, y: box.y + ((${tile.y} + 0.4) * 16 - worldView.y) * zoom * box.height / w.scale.height };
    })()`);
    if (touch) {
      await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
      await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 });
    }
  };
  const now = (what) => async () => console.log(what, JSON.stringify(await world('({ tile: w.currentTile, box: w.dialogBox.visible, search: Boolean(w.search) })')));
  // RARE=1: a bag at their feet searched instead, with something rare in it, for the light it comes up in.
  if (process.env.RARE) {
    await world(`(() => {
      const poi = w.poisHere().find((each) => each.reward?.length);
      w.cacheReward = () => [{ itemId: 'potion', quantity: 1 }, { itemId: 'lockpick', quantity: 1, find: 'rare' }];
      w.beginSearch({ ...poi, id: 'a-bag-in-here', position: { x: ${x} + 1, y: ${y} - 1 }, label: "BIRD KEEPER'S BAG" });
      return 1;
    })()`);
    await film(3000);
    return;
  }
  const [who] = seen.who;
  const [bag] = seen.bags;
  await film(7500, {
    150: '+KeyL', 1100: '-KeyL',
    ...(who ? { 1300: tap(who), 3000: now('spoken to:'), 3060: 'Space', 3300: 'Space', 3540: 'Space', 3780: 'Space', 4000: 'Space' } : {}),
    ...(bag ? { 4300: tap(bag), 5900: now('at the bag:') } : {}),
    6000: '+ArrowLeft', 6060: '-ArrowLeft',
    6300: () => world("(() => { w.transitionToBattle({ wild: { speciesId: 'rattata', level: 4, shiny: false }, teachingBattle: false }); return 1; })()"),
  });
};
