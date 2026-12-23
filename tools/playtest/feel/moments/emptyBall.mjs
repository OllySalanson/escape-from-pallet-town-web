// VENUS throwing the ball MEOWTH is not in (`src/game/world/planetEmptyBall.ts`): stood
// two tiles down their look at BROCK'S CRATE, the player steps into it and lets go.
// `LEADS=1` has MEOWTH at the heel already.
const { LEADS = '', LASTS = '9000' } = process.env;
export default async ({ page, deploy, world, until, sceneIs, wait, film }) => {
  await deploy({ raids: 3, missions: 3, level: 12, team: ['meowth:9'], owned: [16], ...(LEADS ? { lead: 'Meowth' } : {}) });
  await until(`${sceneIs('world')} && !window.__escapeFromPalletTownGame__.scene.getScene('world').arrival`, 'the raid');
  const stood = await world(`(() => {
    const pair = w.trainersForCurrentMap().find((each) => each.trainer.id.startsWith('planet-'));
    if (!pair) return 0;
    const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[pair.facing];
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: pair.position.x + dx * 2, y: pair.position.y + dy * 2 }, facing: 'left' } });
    return 1; })()`);
  if (!stood) throw new Error('nobody stands in the way on this raid: try another');
  await wait(1500);
  await until(sceneIs('world'), 'the crate');
  await film(Number(LASTS), { 500: () => world('(w.tryTrainerChallengeAt(w.currentTile), 1)') });
  console.log(await page.evaluate(`(() => { const w = window.__escapeFromPalletTownGame__.scene.getScene('world'); return 'over: ' + !(w.planetBall || w.planet) + ', a fight: ' + Boolean(w.pendingTrainerBattle); })()`));
};
