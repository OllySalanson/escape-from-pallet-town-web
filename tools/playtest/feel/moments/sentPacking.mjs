// A guard beaten and on its way (`src/game/feel/sentPacking.ts`): back on the map from its fight, beside what it sat on.
// The MEOWTH with the BOLTHOLE KEY; `--set=window.__guard='Powder Store'` is another, by what it guards.
// `--set=window.__hurry=1` reads its line about the moment it is up.
export default async ({ deploy, world, press, wait, film, set }) => {
  const place = /__guard=['"]?([^'"]+)/.exec(set ?? '')?.[1] ?? 'Hoard';
  const hurry = set?.includes('__hurry') === true;
  await deploy({ raids: 3, missions: 1, level: 14, starter: 'Charmander', errands: ['bolthole-key'], owned: [4, 16] });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  await wait(300);
  // Beaten as `BattleScene.settleGuard` writes it down, and the world built again from its reach, as it is after a fight.
  console.log(await world(`(() => {
    const guard = w.currentMap.entities.find((each) => each.guards?.name.includes(${JSON.stringify(place)}));
    const thing = w.currentMap.pois.find((poi) => poi.id === guard.guards.poiId).position;
    const { x, y } = guard.position;
    const open = [[1, 1], [-1, 1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, -1], [0, -1]].map(([dx, dy]) => ({ x: x + dx, y: y + dy })).filter((tile) => !w.isBlocked(tile));
    const position = open.find((tile) => Math.abs(tile.x - thing.x) + Math.abs(tile.y - thing.y) === 1) ?? open[0];
    (w.runSession.pokemonMet ??= []).push(guard.id);
    w.runSession.guardBeaten = guard.id;
    // TEAM PLANET saw the player coming and ran, before anybody was near enough to fight it.
    w.runSession.planetSeen = true;
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position, facing: 'up' } });
    return guard.pokemon + ' off ' + guard.guards.name + ', from ' + position.x + ',' + position.y + ' beside ' + x + ',' + y;
  })()`));
  let seen = 'nobody';
  await film(4200, {
    [hurry ? 330 : 2700]: 'Space',
    [hurry ? 360 : 700]: async () => {
      seen = (await world('Boolean(w.sentPacking)')) ? 'on its way' : 'nobody';
    },
  });
  console.log(`sentPacking: ${seen}; at the end ${(await world('Boolean(w.sentPacking)')) ? 'STILL THERE' : 'gone'}, box ${(await world('w.dialogBox.visible')) ? 'up' : 'read'}`);
};
