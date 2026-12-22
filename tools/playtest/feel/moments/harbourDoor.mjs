// Up to the POKéMON CENTER from its street, in at its door, and back out again.
export default async ({ page, GAME, deploy, wait, until, sceneIs, film }) => {
  await deploy({ raids: 4, missions: 14, level: 12, starter: 'Charmander' });
  await page.evaluate(`(() => { ${GAME}.scene.getScene('world').scene.start('base', { from: 'pokemon-centre' }); return 1; })()`);
  await until(sceneIs('base'), 'the harbour');
  await wait(2500);
  console.log(await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return JSON.stringify({ tile: b.currentTile, room: b.place.room?.id ?? null }); })()`));
  await film(4200, { 100: '+ArrowDown', 500: '-ArrowDown', 800: '+ArrowUp', 1700: '-ArrowUp', 2400: '+ArrowDown', 3300: '-ArrowDown' });
};
