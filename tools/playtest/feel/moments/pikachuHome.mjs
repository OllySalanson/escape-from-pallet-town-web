// PIKACHU home (`src/game/base/pikachuHome.ts`): the last thing handed over, he falls out of the end of the
// film of it onto the player's head, his girl comes running, and TEAM PLANET's last film starts. That is
// skipped, and it goes on through everything rising over them, Oak's word, and the two of them off to play.
// A build from before it shows what was there instead: the end of the film, and then the next one.
// `--set=window.__hurry=1` has somebody pressing OK all through it, who still sees who it is, and says how long they were.
import { SAVE_KEY, WHOLE_HARBOUR } from '../../deploy.mjs';

export default async ({ page, GAME, press, until, wait, sceneIs, film, set }) => {
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  // Test mode goes past the films unless its address asks for them.
  await page.evaluate(`history.replaceState(null, '', location.search + '&films')`);
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 20, extracted: 20, wiped: 0 } };
    save.raidProgress.firstContractExtracted = true;
    save.raidProgress = ${WHOLE_HARBOUR}(save.raidProgress);
    save.raidProgress.cloudLifted -= 1;
    save.raidProgress.filmsSeen = ['robbery', 'boss', 'turn'];
    save.raidProgress.firstWordsHeard = save.raidProgress.firstWordsHeard.filter((id) => id !== 'harbourAwake' && id !== 'firstGym');
    save.raidProgress.errands = save.raidProgress.errands.filter(({ id }) => id !== 'sun-hat');
    save.raidProgress.errands.push({ id: 'sun-hat', status: 'started', found: 1, lossesHeard: 0, told: true });
    save.stash.items['sun-hat'] = 1;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    return 1;
  })()`);
  await base(`(b.scene.start('base', { continued: true }), 1)`);
  // Oak at their side, out to whoever wants it, and handed over: read as it comes.
  const showing = (id, from = 0) => `(() => { const f = ${GAME}.scene.getScene('film'); return ${GAME}.scene.isActive('film') && f.describeForTest().film === '${id}' && f.describeForTest().ms >= ${from}; })()`;
  let at = 0;
  for (; at < 90_000 && !(await page.evaluate(showing('homecoming', 3000))); at += 100) {
    if (at % 500 === 0 && (await base('b.dialogBox?.visible && b.dialogBox.isCurrentMessageComplete'))) await press('Space', 0);
    await wait(100);
  }
  if (at >= 90_000) throw new Error(`pikachuHome: never came to the end of it: ${JSON.stringify(await base('({ tile: b.currentTile, said: b.dialogBox?.shownText, escort: b.escort?.phase })'))}`);
  const hurry = set?.includes('__hurry') === true;
  let ran = 0;
  for (; ran < 9000 && !(await page.evaluate(showing('ending', 900))); ran += 150) await film(150, hurry ? { 0: 'Space' } : {});
  if (ran >= 9000) throw new Error(`pikachuHome: TEAM PLANET's last film never came: ${JSON.stringify(await base('b.describeForTest().pikachuHome'))}`);
  console.log(`from the end of one film to the next: ${ran - 900}ms`);
  if (hurry) {
    // On through theirs, everything going up and all Oak says, never waiting to read any of it.
    let [more, spoke] = [0, false];
    for (; more < 15_000; more += 150) {
      await film(150, { 0: 'Space' });
      const speaking = await base('Boolean(b.dialogBox?.visible)');
      if (spoke && !speaking && !(await base('Boolean(b.cheer)'))) break;
      spoke ||= speaking;
    }
    if (more >= 15_000) throw new Error(`pikachuHome: never through it: ${JSON.stringify(await base('b.describeForTest()'))}`);
    console.log(`pressing OK all the way, from the end of the first film to OAK setting off: ${ran + more}ms`);
    return;
  }
  // Past the rest of theirs, which any key ends.
  for (let tries = 0; tries < 20 && (await page.evaluate(`${GAME}.scene.isActive('film')`)); tries += 1) await press('Space', 100);
  for (let spoke = 0, more = 0; more < 12_000 && spoke < 3000; more += 150) {
    const read = await base('b.dialogBox?.visible && b.dialogBox.isCurrentMessageComplete');
    // His one box is there long enough to read, and then away it goes.
    if (read && spoke === 0) await film(1200);
    await film(150, read ? { 0: 'Space' } : {});
    spoke += read || spoke > 0 ? 150 : 0;
  }
};
