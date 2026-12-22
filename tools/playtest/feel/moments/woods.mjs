// Mission 6, PINE HOLLOW: `WHERE=drift` stands in the trees south of it, off the road, where the compass is asked the way
// to the OLD AMBER, and `WHERE=trail` on the trail in from the south, beside whoever stands there.
const { WHERE = 'drift' } = process.env;
const TILE = WHERE === 'trail' ? { x: 203, y: 119, facing: 'left' } : { x: 200, y: 157, facing: 'right' };
export default async ({ deploy, world, press, wait, film }) => {
  await deploy({ raids: 9, missions: 5, level: 8, starter: 'Charmander' });
  for (let i = 0; i < 20 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  const said = await world(`(() => {
    const { returnLocation, ...rest } = w.raidCarriage(), { plan } = w.runSession;
    const amber = plan.loot[w.currentMap.id].find((loot) => loot.id === 'errand-' + plan.guidedMission?.errandId);
    if (!amber) return null;
    amber.position = { x: 220, y: 100 };
    plan.catchLesson = false; // Or the compass is still after a first PIDGEY, for a save that has caught nobody.
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: ${TILE.x}, y: ${TILE.y} }, facing: '${TILE.facing}' } });
    return plan.guidedMission.errandId;
  })()`);
  if (!said) throw new Error('woods: this raid is not out for a mission on the ground');
  await wait(800);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 100);
  await film(900);
  console.log(`${said}, stood at`, JSON.stringify(await world('w.currentTile')), 'the compass says', await world('w.raidWay().cue'), JSON.stringify(await world('w.raidWay().mark.lead')));
};
