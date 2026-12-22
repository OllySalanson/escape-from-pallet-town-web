// A MACHOP's first move, both ways round: the player's on a wild RATTATA, whose answer is nothing much, and a wild MACHOP's on the player.
export default async ({ deploy, fight, battle, press, film }) => {
  await deploy({ raids: 3, missions: 2, level: 9, team: ['machop:9'], lead: 'Machop' });
  await fight({ speciesId: 'machop', level: 9 });
  await battle(`(() => {
    const { player, enemy } = b.state;
    const only = (unit) => ({ ...unit, moves: unit.moves.filter((move) => /LOW KICK/i.test(move.base.name)) });
    b.state = { ...b.state, player: only(player), enemy: only(enemy) };
    return 1;
  })()`);
  await press('Space', 300);
  await film(3600, { 60: 'Space', 1500: 'Space', 2200: 'Space' });
};
