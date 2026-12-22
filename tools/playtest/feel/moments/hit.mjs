// An ordinary hit: the partner's first move on a wild Rattata, no critical.
export default async ({ deploy, fight, film }) => {
  await deploy({ raids: 3, missions: 2, level: 8, starter: 'Charmander' });
  await fight({ speciesId: 'rattata', level: 7 });
  await film(2400, { 120: 'Space', 420: 'Space' });
};
