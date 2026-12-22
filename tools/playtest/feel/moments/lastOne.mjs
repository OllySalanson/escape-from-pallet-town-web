// The blow that wins a fight, and a wild PIDGEY going down: the player's CHARMANDER uses SCRATCH.
export default async ({ deploy, fight, battle, film }) => {
  await deploy({ raids: 3, missions: 2, level: 20, starter: 'Charmander' });
  await fight({ speciesId: 'pidgey', level: 8 }, 0.5);
  await film(3300, { 120: 'Space', 420: 'Space', 1950: 'Space' });
  console.log(await battle('`${b.state.outcome} ${b.mode}`'));
};
