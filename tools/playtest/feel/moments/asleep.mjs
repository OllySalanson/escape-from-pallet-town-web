// Put to sleep and staying so: a wild ODDISH's SLEEP POWDER on the player's CHARMANDER, the choosing after it, and the turn it sleeps through.
export default async ({ deploy, fight, battle, press, film }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: 'Charmander' });
  await fight({ speciesId: 'oddish', level: 18 }, 0.5);
  const moves = await battle(`(() => {
    const { enemy } = b.state;
    b.state = { ...b.state, enemy: { ...enemy, moves: enemy.moves.filter((move) => /SLEEP POWDER/i.test(move.base.name)) } };
    return b.state.enemy.moves.map((move) => move.base.name).join();
  })()`);
  if (!moves) throw new Error('this ODDISH knows no SLEEP POWDER');
  await press('Space', 300);
  await film(9000, { 60: 'Space', 1100: 'Space', 1900: 'Space', 2700: 'Space', 3500: 'Space', 6500: 'Space', 6800: 'Space', 8200: 'Space' });
  console.log('at the end:', await battle("JSON.stringify([b.mode, b.state.player.primaryStatus, b.state.enemy.currentHp])"));
};
