// A super effective hit from the foe: a wild SQUIRTLE's BUBBLE on the player's CHARMANDER, after the player's SCRATCH.
export default async ({ deploy, fight, battle, film }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: 'Charmander' });
  await fight({ speciesId: 'squirtle', level: 12 }, 0.5);
  await battle(`(() => {
    const { enemy } = b.state;
    b.state = { ...b.state, enemy: { ...enemy, moves: enemy.moves.filter((move) => /BUBBLE/i.test(move.base.name)) } };
  })()`);
  await film(2900, { 120: 'Space', 420: 'Space', 1500: 'Space', 2100: 'Space' });
};
