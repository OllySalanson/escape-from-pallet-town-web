// The same move landing as a critical hit.
export default async ({ deploy, fight, film }) => {
  await deploy({ raids: 3, missions: 2, level: 8, starter: 'Charmander' });
  await fight({ speciesId: 'rattata', level: 7 }, 0.01);
  await film(2400, { 120: 'Space', 420: 'Space' });
};
