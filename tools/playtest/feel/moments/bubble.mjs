// Squirtle's own first move of its type, on something slow enough to let it go first.
export default async ({ deploy, fight, press, film }) => {
  await deploy({ raids: 3, missions: 2, level: 8, starter: 'Squirtle' });
  await fight({ speciesId: 'nidoran-f', level: 5 });
  await press('Space', 300);
  for (const key of ['ArrowDown']) await press(key, 200);
  await film(2100, { 60: 'Space' });
};
