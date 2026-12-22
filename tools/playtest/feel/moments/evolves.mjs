// A CHARMANDER one blow from level 16, and what it becomes.
// `STOPS=1` is B pressed half way through it.
const STOPS = process.env.STOPS === '1';

export default async ({ deploy, fight, film, battle, press, wait }) => {
  await deploy({ raids: 9, missions: 7, level: 15, starter: 'Charmander' });
  await fight({ speciesId: 'pidgey', level: 6 }, 0.5);
  const curve = (n) => Math.floor((6 * n ** 3) / 5) - 15 * n * n + 100 * n - 140;
  console.log(await battle(`(() => {
    const foe = b.state.enemy, mine = b.state.player.pokemon;
    b.state = { ...b.state, enemy: { ...foe, currentHp: 1 } };
    b.displayedHp.set('enemy0', 1);
    // A point short of it.
    mine.experience = ${curve(16)} - 1;
    const plate = b.plates.get('player0');
    if (plate?.expBar) b.drawExpBar(plate.expBar, 0.99);
    return 'level ' + mine.level + ' ' + mine.name;
  })()`));
  // FIGHT, the first move, and every line up to the one that says so.
  for (let at = 0; at < 240 && (await battle('b.mode')) !== 'evolving'; at += 1) await (at % 18 === 0 ? press('Space', 60) : wait(60));
  if ((await battle('b.mode')) !== 'evolving') throw new Error('evolves: it never began to');
  await film(STOPS ? 4200 : 8600, STOPS ? { 1950: 'Escape' } : { 6300: 'Space', 6330: 'Space' });
};
