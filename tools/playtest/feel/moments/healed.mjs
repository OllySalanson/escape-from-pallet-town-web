// Low on health and healed from the menu: HEAL, the last thing on it.
export default async ({ deploy, fight, battle, press, film }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: 'Charmander' });
  await fight({ speciesId: 'pidgey', level: 6 }, 0.5);
  await battle(`(() => {
    const { player } = b.state;
    const left = Math.ceil(player.pokemon.maxHp * 0.15);
    player.pokemon.currentHp = left;
    b.state = { ...b.state, player: { ...player, currentHp: left } };
    b.refreshCombatant({ side: 'player', slot: 0 });
    b.showCommands();
    return left;
  })()`);
  await press('ArrowDown', 120);
  await press('ArrowRight', 120);
  await press('ArrowRight', 120);
  await film(4800, { 600: 'Space', 2600: 'Space', 3600: 'Space' });
};
