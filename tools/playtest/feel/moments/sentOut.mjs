// A trainer's first one beaten and the next sent out: whoever on this map has two or more, one at a time.
export default async ({ page, sceneIs, until, press, wait, deploy, world, battle, holdRolls, film }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: 'Charmander' });
  const who = await world(`(() => {
    const met = w.trainerEncounters.find((each) => !w.defeatedTrainerIds.has(each.trainer.id) && each.trainer.party.length > 1 && (each.trainer.unitCount ?? 1) === 1);
    if (!met) return null;
    void w.transitionToBattle({ trainer: met.trainer });
    return met.trainer.name + ' with ' + met.trainer.party.map((each) => each.base.name).join(', ');
  })()`);
  if (!who) throw new Error('nobody here has two');
  console.log(who);
  await until(sceneIs('battle'), 'the fight');
  for (let guard = 0; guard < 60 && (await battle('b.mode')) !== 'main'; guard += 1) await press('Space', 400);
  await wait(1000);
  await holdRolls(0.5);
  await battle(`(() => {
    const { enemy } = b.state;
    b.state = { ...b.state, enemy: { ...enemy, currentHp: 1 } };
    b.displayedHp.set('enemy0', 1);
    return 1;
  })()`);
  await film(9000, { 60: 'Space', 400: 'Space', 1900: 'Space', 2700: 'Space', 3600: 'Space', 6800: 'Space' });
  console.log('at the end:', await battle("JSON.stringify([b.mode, b.state.enemy.pokemon.base.name])"));
};
