// SORE LOSER RUFUS, beaten: the belt comes out of his hands, and what he does about it.
// `ALREADY=1` is him later in the same raid, come back to; `LOOKS=5600` how long it is filmed for;
// `AWAY=3` a fight he walked up for: he is beside the player, and not back at his post.
const AWAY = Number(process.env.AWAY ?? 1);
const ALREADY = process.env.ALREADY === '1';
const LOOKS = Number(process.env.LOOKS ?? 6600);

export default async ({ page, deploy, world, press, wait, until, film, sceneIs }) => {
  // One raid for both sides of the picture: he stands in the same place in each.
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: 'crypto.getRandomValues = (into) => into.fill(7);' });
  await deploy({ raids: 13, missions: 11, level: 20, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  await wait(300);
  // The fight won, as it is handed back to the raid: beside him, and him beaten.
  const beaten = await world(`(() => {
    const piece = w.lootForCurrentMap().find((each) => each.heldBy);
    if (!piece) return false;
    const id = 'held-' + piece.id;
    w.defeatedTrainerIds.add(id);
    if (${ALREADY}) { w.collectedLootIds.add(piece.id); w.bag.add(piece.itemId, 1); }
    const { x, y } = piece.position;
    const open = (dx, dy) => Array.from({ length: ${AWAY} }, (_each, step) => w.collisionData[y + dy * (step + 1)]?.[x + dx * (step + 1)]).every((shut) => shut === false);
    const way = [[0, 1, 'up'], [-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down']].find(([dx, dy]) => open(dx, dy));
    if (!way) return false;
    const beside = [way[0] * ${AWAY}, way[1] * ${AWAY}, way[2]];
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: x + beside[0], y: y + beside[1] }, facing: beside[2] } });
    return true;
  })()`);
  if (!beaten) throw new Error('soreLoser: nobody has the belt in this raid, or no room beside him');
  await until(sceneIs('world'), 'the raid again');
  if (ALREADY) {
    await wait(600);
    await film(LOOKS);
    return;
  }
  // His last words are read, then the belt's line.
  await film(LOOKS, { 1500: 'Space', 1530: 'Space', 4200: 'Space', 4230: 'Space' });
  if (!(await world(`w.bag.count('champion-belt') > 0`))) throw new Error('soreLoser: he kept it');
};
