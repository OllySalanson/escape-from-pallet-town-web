// The last blow of a fight that is worth a level, and what it buys.
export default async ({ deploy, fight, film, battle }) => {
  await deploy({ raids: 3, missions: 2, level: 8, starter: 'Charmander' });
  await fight({ speciesId: 'pidgey', level: 6 }, 0.5);
  // One blow from the end, and a few points from the next level.
  const curve = (n) => Math.floor((6 * n ** 3) / 5) - 15 * n * n + 100 * n - 140;
  console.log(await battle(`(() => {
    const foe = b.state.enemy, mine = b.state.player.pokemon;
    b.state = { ...b.state, enemy: { ...foe, currentHp: 1 } };
    b.displayedHp.set('enemy0', 1);
    // Four fifths of the way there, so the bar has somewhere to run from.
    mine.experience = Math.round(${curve(8)} + (${curve(9)} - ${curve(8)}) * 0.8);
    const plate = b.plates.get('player0');
    if (plate?.expBar) b.drawExpBar(plate.expBar, 0.8);
    return 'level ' + mine.level + ', worth ' + foe.pokemon.base.name;
  })()`));
  await film(6500, { 120: 'Space', 420: 'Space', 1700: 'Space', 2300: 'Space', 3900: 'Space', 6200: 'Space' });
};
