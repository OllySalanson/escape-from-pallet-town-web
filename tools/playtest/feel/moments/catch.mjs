// A Poké Ball thrown at a wild Pidgey that it holds, from the throw to the line that says so.
export default async ({ deploy, fight, battle, film }) => {
  await deploy({ raids: 3, missions: 2, level: 8, starter: 'Charmander', stash: ['poke-ball:5'], pack: ['poke-ball:5'] });
  await fight({ speciesId: 'pidgey', level: 3 }, 0);
  await battle(`(() => { b.throwBall(0); return 1; })()`);
  await film(6500);
};
