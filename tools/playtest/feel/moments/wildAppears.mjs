// A wild Pokémon turns up: from the first frame of the fight, through the line that names it.
// `WILD=pidgey:3` who, `PARTNER=Charmander` who they meet, and `PRESS=<ms>` reads on that long after it opens.
const { WILD = 'pidgey:3', PARTNER = 'Charmander', PRESS = '' } = process.env;
export default async ({ page, GAME, deploy, press, world, film }) => {
  await deploy({ raids: 3, missions: 2, level: 8, starter: PARTNER });
  for (let guard = 0; guard < 12 && (await world('w.dialogBox.visible')); guard += 1) await press('Space', 250);
  const [speciesId, level] = WILD.split(':');
  await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); w.transitionToBattle({ wild: { shiny: false, speciesId: '${speciesId}', level: ${level} }, teachingBattle: false }); })()`);
  // Up to the last of the dark, a frame at a time, so the first picture is the fight's own first.
  for (let guard = 0; guard < 400 && !(await page.evaluate(`${GAME}.scene.isActive('battle')`)); guard += 1) await page.evaluate(`${GAME}.stepFrames(1, 15)`);
  await film(2400, PRESS ? { [PRESS]: 'Space' } : {});
};
