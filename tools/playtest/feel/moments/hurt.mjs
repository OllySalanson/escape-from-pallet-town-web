// A super effective hit from the foe: a wild SQUIRTLE's WATER GUN on the player's CHARMANDER.
export default async ({ deploy, fight, battle, film }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: 'Charmander' });
  await fight({ speciesId: 'squirtle', level: 12 }, 0.5);
  console.log(await battle(`(() => {
    // It has nothing else to use, and the player's own turn is a GROWL that changes nothing on screen but a line.
    const foe = b.state.enemy.pokemon, mine = b.state.player.pokemon;
    const gun = foe.moves.find((move) => /WATER GUN/i.test(move.base.name));
    const growl = mine.moves.find((move) => /GROWL/i.test(move.base.name));
    if (gun) foe.moves.splice(0, foe.moves.length, gun);
    if (growl) mine.moves.splice(0, mine.moves.length, growl);
    return 'foe: ' + foe.moves.map((move) => move.base.name) + '; mine: ' + mine.moves.map((move) => move.base.name) + '; first: ' + (foe.speed > mine.speed ? 'foe' : 'player');
  })()`));
  await film(2900, { 120: 'Space', 420: 'Space', 1500: 'Space', 2100: 'Space' });
};
