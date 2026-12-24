// The end of LINNET's race: along the planks to THE LAST HOUSE and over the line, first.
// `SHIELD=1` is in time for the course's trophy, and is all that the judge says about it. `LOST=1` has LINNET a second in front, `WALKS=1` reads what is said and walks on with it, and `ROW=218` is the other plank.
const { LOST, WALKS, SHIELD, ROW = '219' } = process.env;

export default async ({ deploy, world, press, wait, until, film, sceneIs }) => {
  await deploy({ raids: 7, missions: 6, level: 20, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  // Agreed and run, all but the last few steps of it.
  const race = await world(`(() => {
    const course = w.currentMap.entities.map((entity) => w.courseOfPerson(entity)).find(Boolean);
    if (!course) return null;
    // A raid may have laid something on the planks, and a race that stops to pick it up is another film.
    const loot = w.runSession.plan.loot;
    loot[w.currentMap.id] = loot[w.currentMap.id].filter(({ position: { x, y } }) => x < 60 || x > 90 || y < 212 || y > 224);
    w.startRace(course);
    const race = w.runSession.race;
    race.phase = 'running';
    race.trail = [course.racer.mark.x, course.racer.mark.y, 0];
    race.clockMs = ${LOST ? 'race.racerMs - 1500' : WALKS ? 'race.racerMs - 3500' : SHIELD ? 13_000 : 8300};
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: 77, y: ${ROW} }, facing: 'left' } });
    return { racerMs: race.racerMs, clockMs: race.clockMs };
  })()`);
  if (!race) throw new Error('tape: nobody to race');
  await until(sceneIs('world'), 'the planks');
  await wait(100);
  if ((await world('w.runSession.race?.phase')) !== 'running') throw new Error('tape: the race is off');
  // Held in all along the planks, and let go once they are over it.
  const over = LOST ? 2200 : 1300;
  const reads = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [2400 + i * 180, 'Space']));
  if (SHIELD) {
    // Over the line, and then each box read as anybody would: all of it up, and a moment to look.
    await film(1500, { 300: '+ArrowLeft', [over]: '-ArrowLeft' });
    const seen = [];
    for (let ms = 0, up = 0; ms < 24_000 && (await world('w.dialogBox.visible')); ms += 30) {
      const now = await world('({ box: w.dialogBox.boxText, done: w.dialogBox.isCurrentMessageComplete, held: w.heldUp?.itemId ?? null })');
      if (now.held && seen.at(-1) !== now.held) seen.push(now.held);
      up = now.done ? up + 30 : 0;
      await film(30, up === 900 ? { 0: 'Space' } : {});
      if (up > 900) up = 0;
    }
    await film(600);
    console.log(`tape: held up ${seen.join(', ') || 'nothing'}`);
    return;
  }
  await film(WALKS ? 7200 : LOST ? 4200 : 3300, {
    [LOST ? 1200 : 300]: '+ArrowLeft',
    [over]: '-ArrowLeft',
    ...(WALKS ? { ...reads, 5700: '+ArrowLeft', 6900: '-ArrowLeft' } : {}),
  });
  const now = await world('({ outcome: w.runSession.race.outcome, ms: w.runSession.race.playerMs, x: w.currentTile.x, tape: w.finishTape?.broken })');
  if (now.outcome !== (LOST ? 'lost' : 'won')) throw new Error(`tape: ${JSON.stringify(now)}`);
  if (WALKS && now.x > 70) throw new Error(`tape: held up at ${now.x}`);
};
