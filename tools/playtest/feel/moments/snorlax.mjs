// SNORLAX in the bee wood, asleep, and the POKé FLUTE played to him.
// `FLUTE=0` is without one: he is prodded and does not wake. `SKIPS=1` presses on while the tune plays.
// `SIDE=1` stands beside him rather than below.
const FLUTE = process.env.FLUTE !== '0';
const SKIPS = process.env.SKIPS === '1';
const SIDE = process.env.SIDE === '1';
const SLEEPER = 'the-sleeper-in-the-pines';

export default async ({ deploy, world, press, wait, until, film, sceneIs }) => {
  await deploy({ raids: 12, missions: 8, level: 30, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  await wait(300);
  const stood = await world(`(() => {
    const him = w.currentMap.entities.find((each) => each.pokemon === 'snorlax' && each.secret === '${SLEEPER}');
    const free = ([dx, dy]) => w.collisionData[him.position.y + dy]?.[him.position.x + dx] === false;
    const [dx, dy, facing] = [${SIDE ? '' : "[0, 1, 'up'], "}[-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down']].find(free);
    w.runSession.plan = { ...w.runSession.plan, sleeping: ${FLUTE ? '[]' : `['${SLEEPER}']`},
      secrets: [...w.runSession.plan.secrets.filter(({ id }) => id !== '${SLEEPER}'), ...(${FLUTE} ? [{ id: '${SLEEPER}', reward: { kind: 'meet', speciesId: 'snorlax', level: 25 } }] : [])] };
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: him.position.x + dx, y: him.position.y + dy }, facing } });
    return facing;
  })()`);
  console.log(`     stood facing ${stood}`);
  await until(sceneIs('world'), 'the glade');
  await wait(900);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 200);
  await film(1800);
  if (!FLUTE) {
    await film(3600, { 0: 'Space', 1500: 'Space', 2700: 'Space' });
    if (await world('Boolean(w.pendingWildBattle)')) throw new Error('snorlax: he woke with no flute');
    return;
  }
  await film(SKIPS ? 2400 : 5200, SKIPS ? { 0: 'Space', 450: 'Space' } : { 0: 'Space', 4200: 'Space', 4800: 'Space' });
};
