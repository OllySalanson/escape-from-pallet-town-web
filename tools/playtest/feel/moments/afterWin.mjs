// A wild PIDGEY beaten and the map back, with the partner that saw it. Presses go on only while the fight is up.
export default async ({ page, sceneIs, deploy, fight, press, world, film }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: 'Charmander' });
  await fight({ speciesId: 'pidgey', level: 4 }, 0.5);
  await press('Space', 300);
  await press('ArrowDown', 200);
  const readOn = async () => {
    if (await page.evaluate(sceneIs('battle'))) await page.tap('Space', 0);
  };
  await film(9000, { 60: 'Space', ...Object.fromEntries(Array.from({ length: 9 }, (_, index) => [1950 + index * 480, readOn])) });
  console.log('at the end:', await world('JSON.stringify([w.scene.isActive(), w.partner?.pokemon.name, w.partner?.pokemon.currentHp, w.currentTile])'));
};
