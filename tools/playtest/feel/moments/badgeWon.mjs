// The first gym leader beaten: back on the gym's floor, where the badge is won.
export default async ({ deploy, world, press, wait, until, film, sceneIs }) => {
  await deploy({ raids: 4, missions: 3, level: 18, starter: 'Bulbasaur' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  await wait(300);
  const beat = await world(`(() => {
    const boss = w.trainerEncounters.find(({ bossId }) => bossId === 'vale-gym-misty');
    if (!boss) return null;
    const { returnLocation, ...rest } = w.raidCarriage();
    const { x, y } = boss.position;
    w.scene.start('world', {
      ...rest,
      defeatedTrainerIds: [...rest.defeatedTrainerIds, boss.trainer.id],
      returnLocation: { mapId: w.currentMap.id, position: { x, y: y + 1 }, facing: 'up' },
    });
    return boss.trainer.name;
  })()`);
  if (!beat) throw new Error('badgeWon: nobody holds the first gym');
  await until(sceneIs('world'), 'the gym again');
  await until(`globalThis.__escapeFromPalletTownGame__.scene.getScene('world').dialogBox?.visible`, 'the first line');
  await film(6000, { 2400: 'Space', 5100: 'Space' });
};
