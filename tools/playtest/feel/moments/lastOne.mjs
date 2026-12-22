// The blow that wins a fight, and a wild PIDGEY going down: the player's CHARMANDER uses EMBER.
export default async ({ deploy, fight, press, battle, film }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: 'Charmander' });
  await fight({ speciesId: 'pidgey', level: 4 }, 0.5);
  await press('Space', 300);
  await press('ArrowDown', 200);
  await film(3300, { 60: 'Space', 1950: 'Space' });
  const outcome = await battle('b.state.outcome');
  if (outcome !== 'victory') throw new Error(`the fight was never won: ${outcome}`);
};
