// The one you caught comes over to your side: from the last wobble, through the line, to the question of its name.
// `WILD=pidgey:3` who, `PARTNER=Charmander` who it joins, `READ=<ms>` how long the line is up before it is read.
const { WILD = 'pidgey:3', PARTNER = 'Charmander', READ = '1500' } = process.env;
export default async ({ page, deploy, fight, battle, film, GAME }) => {
  await deploy({ raids: 3, missions: 2, level: 8, starter: PARTNER, stash: ['poke-ball:5'], pack: ['poke-ball:5'] });
  const [speciesId, level] = WILD.split(':');
  await fight({ speciesId, level: Number(level) }, 0);
  await battle(`(() => { b.throwBall(0); return 1; })()`);
  const saying = () => battle(`b.lastWobble !== undefined`);
  for (let guard = 0; guard < 900 && !(await saying()); guard += 1) await page.evaluate(`${GAME}.stepFrames(1, 15)`);
  await film(1400 + Number(READ), {});
  await film(1500, { 0: 'Space' });
};
