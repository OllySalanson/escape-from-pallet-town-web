// A save's very first ball, thrown from a pack with no square to spare: from the throw to the world again, reading each line as it is up.
export default async ({ page, GAME, deploy, world, fight, battle, sceneIs, film }) => {
  await deploy({ raids: 1, missions: 0, level: 7, starter: 'Charmander', stash: ['poke-ball:5'], pack: ['poke-ball:5'] });
  const pack = await world(`(() => { const [potions, elsewhere] = [w.bag.room('potion'), w.runSession.manager.snapshot().caughtPokemon.length]; w.bag.add('potion', potions); return { lesson: w.runSession.plan.catchLesson, potions, elsewhere, room: w.bag.room('potion') }; })()`);
  console.log(JSON.stringify(pack));
  await fight({ speciesId: 'pidgey', level: 2 }, 0);
  await battle(`(() => { b.throwBall(0); return 1; })()`);
  for (let line = 0; line < 9 && (await page.evaluate(sceneIs('battle'))) && (await battle('b.mode')) !== 'make-room'; line += 1) await film(1800, { 1650: 'Space' });
  await film(1500);
  console.log(JSON.stringify(await page.evaluate(`(() => { const { manager } = ${GAME}.scene.getScene('world').runSession; const { caughtPokemon, walkingCatch } = manager.snapshot(); return { caught: caughtPokemon.map((one) => one.name), walks: walkingCatch?.name, mode: ${GAME}.scene.getScene('battle').mode }; })()`)));
};
