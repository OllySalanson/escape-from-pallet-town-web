// The same throw, broken out of after the third wobble, or after `SHAKES` of them.
const { SHAKES = '3' } = process.env;
export default async ({ page, deploy, fight, battle, film }) => {
  await deploy({ raids: 3, missions: 2, level: 8, starter: 'Charmander', stash: ['poke-ball:5'], pack: ['poke-ball:5'] });
  await fight({ speciesId: 'pidgey', level: 3 }, 0);
  // So many checks passed and the next missed.
  await page.evaluate(`(() => { let rolls = 0; Math.random = () => ((rolls += 1) <= ${Number(SHAKES)} ? 0 : 0.99); })()`);
  await battle(`(() => { b.throwBall(0); return 1; })()`);
  await film(6000);
};
