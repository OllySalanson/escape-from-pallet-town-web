// Where they meet: the player's CHARMANDER, poisoned, is brought low by its poison, and wins the next turn with its bar beating.
export default async ({ deploy, fight, battle, press, film }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: 'Charmander' });
  await fight({ speciesId: 'pidgey', level: 4 }, 0.5);
  const moves = await battle(`(() => {
    const { player, enemy } = b.state;
    const left = Math.ceil(player.pokemon.maxHp * 0.2) + 5;
    player.pokemon.currentHp = left;
    player.pokemon.primaryStatus = 'poison';
    b.state = { ...b.state, player: { ...player, currentHp: left, primaryStatus: 'poison' }, enemy: { ...enemy, moves: enemy.moves.filter((move) => /^TACKLE/i.test(move.base.name)) } };
    b.refreshCombatant({ side: 'player', slot: 0 });
    b.refreshStatusLabels();
    return player.pokemon.moves.map((move) => move.base.name).join();
  })()`);
  console.log('it knows', moves);
  await press('Space', 300);
  await press('ArrowRight', 200);
  // GROWL, their TACKLE and the poison; a moment to choose in; then EMBER, a row down and a column back.
  await film(11400, { 60: 'Space', 900: 'Space', 1700: 'Space', 2500: 'Space', 3300: 'Space', 4100: 'Space', 6000: 'Space', 6900: 'ArrowLeft', 7200: 'ArrowDown', 7500: 'Space', 9900: 'Space' });
  console.log('at the end:', await battle("JSON.stringify([b.mode, b.state.outcome, b.state.player.currentHp, b.state.player.primaryStatus])"));
};
