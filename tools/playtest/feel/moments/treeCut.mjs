// The small tree across a gap, and a partner that knows CUT.
export default async ({ deploy, world, press, wait, until, film, sceneIs }) => {
  await deploy({ raids: 4, missions: 3, level: 18, starter: 'Bulbasaur', moves: ['Tackle', 'Vine Whip', 'Cut'] });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  await wait(300);
  await world(`(() => {
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: 81, y: 184 }, facing: 'left' } });
    return 1;
  })()`);
  await until(sceneIs('world'), 'the gap');
  await wait(600);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 200);
  await film(4200, { 300: 'Space', 1800: 'Space', 3300: 'Space' });
  if ((await world('w.collisionData[184][80]')) !== false) throw new Error('treeCut: the tree still stands');
};
