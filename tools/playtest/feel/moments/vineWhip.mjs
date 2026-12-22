// Bulbasaur's own first move of its type, on something slow enough to let it go first.
export default async ({ deploy, fight, press, film }) => {
  await deploy({ raids: 3, missions: 2, level: 10, starter: 'Bulbasaur' });
  await fight({ speciesId: 'rattata', level: 5 });
  await press('Space', 300);
  for (const key of ['ArrowDown','ArrowRight']) await press(key, 200);
  await film(2100, { 60: 'Space' });
};
