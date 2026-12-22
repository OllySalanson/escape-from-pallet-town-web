// Somebody out in a raid, spoken to: whoever on the map has the most to say and room to stand in front of them.
export default async ({ deploy, world, press, wait, until, film, sceneIs }) => {
  await deploy({ raids: 4, missions: 3, level: 18, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  const who = await world(`(() => {
    const free = (tile) => !w.isBlocked(tile);
    const below = ({ position: { x, y } }) => [{ x, y: y + 1 }, { x, y: y + 2 }, { x: x - 1, y: y + 1 }, { x: x + 1, y: y + 1 }];
    const [who] = w.currentMap.entities
      .filter((each) => each.kind === 'npc' && !each.pokemon && !each.secret && !each.local && w.npcSprites.has(each.id) && (each.dialogLines ?? []).length > 1 && below(each).every(free))
      .sort((a, b) => b.dialogLines.join('').length - a.dialogLines.join('').length || (a.id < b.id ? -1 : 1));
    if (!who) return null;
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: who.position.x, y: who.position.y + 1 }, facing: 'up' } });
    return who.id;
  })()`);
  if (!who) throw new Error('talk: nobody to talk to');
  await until(sceneIs('world'), 'them');
  for (let i = 0; i < 8; i += 1) {
    await wait(200);
    if (await world('w.dialogBox.visible')) await press('Space', 200);
  }
  await press('ArrowUp', 100);
  await film(5400, { 300: 'Space', 3300: 'Space' });
};
