// Bulbasaur's own first move of its type, on a wild Rattata that answers with its own.
export default async ({ deploy, fight, press, film }) => {
  await deploy({ raids: 3, missions: 2, level: 10, starter: 'Bulbasaur' });
  await fight({ speciesId: 'rattata', level: 7 });
  await press('Space', 300);
  for (const key of ['ArrowDown','ArrowRight']) await press(key, 200);
  await film(3300, { 60: 'Space' });
};
