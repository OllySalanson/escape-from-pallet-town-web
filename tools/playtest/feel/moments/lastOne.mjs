// The blow that wins a fight, and a wild PIDGEY going down: the player's CHARMANDER uses SCRATCH.
export default async ({ deploy, fight, battle, film }) => {
  await deploy({ raids: 3, missions: 2, level: 20, starter: 'Charmander' });
  await fight({ speciesId: 'pidgey', level: 6 }, 0.5);
  await battle(`(() => {
    const { moves } = b.state.player.pokemon;
    moves.splice(0, moves.length, ...moves.filter((move) => /^SCRATCH$/i.test(move.base.name)));
  })()`);
  await film(3300, { 120: 'Space', 420: 'Space', 1950: 'Space' });
  const outcome = await battle('b.state.outcome');
  if (outcome !== 'victory') throw new Error(`the fight was never won: ${outcome}`);
};
