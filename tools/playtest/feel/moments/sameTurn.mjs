// The second turn of a fight the same as its first: the move is chosen and nothing else is pressed, so it shows what of a turn goes by itself.
export default async ({ deploy, fight, battle, press, wait, film }) => {
  await deploy({ raids: 3, missions: 2, level: 8, starter: 'Charmander' });
  await fight({ speciesId: 'geodude', level: 6 });
  await press('Space', 300);
  await press('Space', 300);
  for (let guard = 0; guard < 40 && (await battle('b.mode')) !== 'main'; guard += 1) await press('Space', 400);
  // The menu takes no OK for a moment after it comes back.
  await wait(800);
  await film(4800, { 120: 'Space', 420: 'Space' });
};
