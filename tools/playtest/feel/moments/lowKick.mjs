// A MACHOP's first move, both ways round: the player's on a wild MACHOP, and its own back.
export default async ({ deploy, fight, battle, world, press, film }) => {
  await deploy({ raids: 3, missions: 2, level: 9 });
  await world(`(() => {
    const [lead] = w.party.pokemon;
    const machop = w.trainerEncounters.flatMap((each) => each.trainer.party).map((each) => each.base).find((base) => base.id === 'machop');
    w.party = new w.party.constructor([new lead.constructor(machop, 9)]);
    return 1;
  })()`);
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
