// EMBER on a wild ODDISH: super effective and most of its bar, so the flames and the hardest hit there is land together.
export default async ({ deploy, fight, press, film }) => {
  await deploy({ raids: 3, missions: 2, level: 14, starter: 'Charmander' });
  await fight({ speciesId: 'oddish', level: 12 });
  await press('Space', 300);
  await press('ArrowDown', 200);
  await film(2100, { 60: 'Space' });
};
