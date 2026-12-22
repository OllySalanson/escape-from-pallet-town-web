// A ball broken out of, straight into a super effective hit from the foe, and another ball thrown as soon as it can be.
export default async ({ page, deploy, fight, battle, film }) => {
  await deploy({ raids: 3, missions: 2, level: 16, starter: 'Charmander', stash: ['poke-ball:5'], pack: ['poke-ball:5'] });
  await fight({ speciesId: 'squirtle', level: 12 }, 0.5);
  await battle(`(() => {
    const { moves } = b.state.enemy.pokemon;
    moves.splice(0, moves.length, ...moves.filter((move) => /BUBBLE/i.test(move.base.name)));
  })()`);
  // The ball opens at its first check; every roll after it is the fight's own.
  await page.evaluate('(() => { const rolls = [0, 0.99]; Math.random = () => (rolls.length > 0 ? rolls.shift() : 0.5); })()');
  await battle('(() => { b.throwBall(0); return 1; })()');
  const said = [];
  let thrown = false;
  const next = async () => {
    const mode = await battle('b.mode');
    if (said.at(-1) !== mode) said.push(mode);
    if (mode === 'main' && !thrown) {
      thrown = true;
      await page.evaluate('(() => { Math.random = () => 0; })()');
      await battle('(() => { b.throwBall(0); return 1; })()');
    } else if (!thrown) await page.tap('Space', 0);
  };
  await film(7500, Object.fromEntries(Array.from({ length: 11 }, (_each, i) => [1500 + i * 450, next])));
  console.log('the fight went', said.join(' > '), 'thrown again', thrown);
};
