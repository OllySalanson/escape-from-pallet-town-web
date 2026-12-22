// YES at the rail: the ball, the partner coming out of it, the line that says whose it
// is, and the first of what BLUE has to say. `WHO=<charmander|squirtle|bulbasaur>` is
// which ball, `READS=<ms>` how long the line is looked at once it has said its piece.
// Says how long it was from YES to the partner's line, and to BLUE's.
const COLUMNS = { bulbasaur: 34, charmander: 35, squirtle: 36 };
const { WHO = 'charmander', READS = '900' } = process.env;
const LONGEST_MS = 12_000;

export default async ({ page, GAME, film, sceneIs, wait, until, press }) => {
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await wait(1500);
  await press('Space');
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return ${GAME}.scene.isActive('base') && b.ready && !b.opening && !b.leaving; })()`, 'the rail');
  for (let guard = 0; guard < 40 && (await base('b.dialogBox.visible')); guard += 1) await press('Space', 300);
  for (let guard = 0; guard < 12 && (await base('b.currentTile.x')) !== COLUMNS[WHO]; guard += 1) {
    await press((await base('b.currentTile.x')) < COLUMNS[WHO] ? 'ArrowRight' : 'ArrowLeft', 300);
  }
  for (let guard = 0; guard < 12 && (await base('b.currentTile.y')) > 53; guard += 1) await press('ArrowUp', 300);
  await press('ArrowUp', 300);
  await press('Space', 300);
  for (let guard = 0; guard < 20 && !(await base('Boolean(b.boxQuestion)')); guard += 1) await press('Space', 300);
  // A press that read the question through may have moved the cursor: YES is the first answer.
  if ((await base('b.askedBall')) !== WHO) throw new Error(`partner: asked for ${await base('b.askedBall')}, not ${WHO}`);
  await wait(600);

  await film(450);
  let [readFor, line, blue] = [0, null, null];
  await film(30, { 0: 'Space' });
  for (let at = 30; at < LONGEST_MS && (blue === null || at < blue + 1500); at += 30) {
    const seen = await base(`({ up: b.ready && b.dialogBox?.visible === true, done: b.dialogBox?.isCurrentMessageComplete !== false })`);
    if (seen.up && line === null) line = at;
    if (seen.up && line !== null && blue === null && readFor < 0) blue = at;
    readFor = seen.up && seen.done && readFor >= 0 && blue === null ? readFor + 30 : readFor;
    const press = readFor >= Number(READS);
    if (press) readFor = -1;
    await film(30, press ? { 0: 'Space' } : {});
  }
  console.log(`${WHO}: YES to its line ${line}ms, to the line after it ${blue}ms`);
};
