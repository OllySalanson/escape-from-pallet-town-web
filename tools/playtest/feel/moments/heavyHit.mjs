// A hit that is big for what it takes and nothing else: no critical, not super effective.
export default async ({ deploy, fight, film }) => {
  await deploy({ raids: 3, missions: 2, level: 8, starter: 'Charmander' });
  await fight({ speciesId: 'rattata', level: 3 });
  await film(1800, { 120: 'Space', 420: 'Space' });
};
