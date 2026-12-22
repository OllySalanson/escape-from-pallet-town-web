// The player's own knocked down to its last few: the alarm, and its health bar beating while they choose.
export default async ({ deploy, fight, battle, press, film }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: 'Charmander' });
  await fight({ speciesId: 'rattata', level: 7 }, 0.5);
  await battle(`(() => {
    const { player, enemy } = b.state;
    const left = Math.ceil(player.pokemon.maxHp * 0.2) + 1;
    player.pokemon.currentHp = left;
    b.state = { ...b.state, player: { ...player, currentHp: left }, enemy: { ...enemy, moves: enemy.moves.filter((move) => /^TACKLE/i.test(move.base.name)) } };
    b.refreshCombatant({ side: 'player', slot: 0 });
    return left;
  })()`);
  await press('ArrowRight', 60);
  await press('ArrowLeft', 60);
  await film(6000, { 60: 'Space', 400: 'Space', 1700: 'Space', 2600: 'Space' });
};
