// The first gym leader beaten, and the walk down the jetty her sandbags shut.
export default async ({ deploy, world, press, wait, until, film, sceneIs }) => {
  await deploy({ raids: 4, missions: 3, level: 18, starter: 'Bulbasaur' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  await wait(300);
  const from = await world(`(() => {
    const boss = w.trainerEncounters.find(({ bossId }) => bossId === 'vale-gym-misty');
    if (!boss) return null;
    const { returnLocation, ...rest } = w.raidCarriage();
    const position = { x: 172, y: 247 };
    w.scene.start('world', {
      ...rest,
      defeatedTrainerIds: [...rest.defeatedTrainerIds, boss.trainer.id],
      returnLocation: { mapId: w.currentMap.id, position, facing: 'down' },
    });
    return position;
  })()`);
  if (!from) throw new Error('roadWon: nobody holds the jetty');
  await until(sceneIs('world'), 'the jetty');
  for (let i = 0; i < 16; i += 1) {
    await wait(200);
    if (await world('w.dialogBox.visible')) await press('Space', 200);
  }
  await film(2700, { 300: '+ArrowDown', 2400: '-ArrowDown' });
  const { y } = await world('w.currentTile');
  if (y <= 256) throw new Error(`roadWon: stopped at ${y}, short of the sandbags`);
};
