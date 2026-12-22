// A partner one point short of a level that teaches it a move, and one blow from it.
// `WHO=Squirtle LEVEL=6` for another: the level is the one before it learns.
const WHO = process.env.WHO ?? 'Charmander';
const LEVEL = Number(process.env.LEVEL ?? 6);

export default async ({ deploy, fight, film, battle, press, wait }) => {
  await deploy({ raids: 3, missions: 2, level: LEVEL, starter: WHO });
  await fight({ speciesId: 'pidgey', level: 5 }, 0.5);
  const curve = (n) => Math.floor((6 * n ** 3) / 5) - 15 * n * n + 100 * n - 140;
  console.log(await battle(`(() => {
    const foe = b.state.enemy, mine = b.state.player.pokemon;
    b.state = { ...b.state, enemy: { ...foe, currentHp: 1 } };
    b.displayedHp.set('enemy0', 1);
    mine.experience = ${curve(LEVEL + 1)} - 1;
    const plate = b.plates.get('player0');
    if (plate?.expBar) b.drawExpBar(plate.expBar, 0.99);
    return 'level ' + mine.level + ' ' + mine.name;
  })()`));
  // FIGHT, the first move, and every line up to the one before it says what it learned.
  const said = () => battle('b.describeForTest().message?.text ?? ""');
  for (let at = 0; at < 260 && !/ grew to /.test(await said()); at += 1) await (at % 18 === 0 ? press('Space', 60) : wait(60));
  if (!/ grew to /.test(await said())) throw new Error('showsOff: it never went up a level');
  await film(5200, { 900: 'Space', 1700: 'Space', 2500: 'Space', 5000: 'Space' });
  console.log(await said());
};
