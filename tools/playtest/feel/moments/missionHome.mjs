import { MISSION_LADDER, SAVE_KEY } from '../../deploy.mjs';

// A mission's thing brought home to whoever is waiting for it at the edge of the cloud,
// from walking up to them to their piece of the town waking. `MISSION=6` is which,
// `ASK=1` the same person before the raid, saying what they want, and `READS=900` how
// long each box is looked at once it has said its piece.
const { MISSION = '6', ASK, READS = '900' } = process.env;
/** Which way to walk up to them, from two tiles off: by the way their shore is open (`base/bankMissions.ts`). */
const FROM = { 5: ['ArrowRight', -3, 0], 6: ['ArrowLeft', 3, 0], 7: ['ArrowRight', -3, 0], 10: ['ArrowRight', -3, 0] };

export default async ({ page, GAME, press, until, wait, sceneIs, film }) => {
  const mission = Number(MISSION);
  const thing = MISSION_LADDER[mission - 1];
  const home = ASK ? mission - 1 : mission;
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    Object.assign(save.raidProgress, {
      cloudEarned: ${home}, cloudLifted: ${mission - 1},
      firstContractExtracted: true,
      firstWordsHeard: ['lab', 'stakes', 'replay', 'freeToExplore'],
      raidRecord: { 'greystone-vale': { deployed: ${home}, extracted: ${home}, wiped: 0 } },
      errands: ${JSON.stringify(MISSION_LADDER)}.slice(0, ${home}).map((id) => ({ id, status: id === '${thing}' ? 'started' : 'completed', found: 1, lossesHeard: 0 })),
    });
    if (!${Boolean(ASK)}) save.stash.items['${thing}'] = 1;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    return 1;
  })()`);
  const [key, x, y] = FROM[mission] ?? FROM[5];
  const shore = await base(`(() => { b.scene.start('base', { at: { x: 26, y: 33 } }); return 1; })()`) && (await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && Boolean(b.shoreKeeper); })()`, 'somebody waiting at the cloud'), await base('({ ...b.shoreKeeper.mission.shore, is: b.shoreKeeper.mission.errand.id })'));
  if (shore.is !== thing) throw new Error(`missionHome: it is ${shore.is} that is waited for, and not ${thing}`);
  await base(`(b.scene.start('base', { at: { x: ${shore.x + x}, y: ${shore.y + y} } }), 1)`);
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && Boolean(b.shoreKeeper) && !b.place.room; })()`, 'the yard');
  await wait(1200);
  for (let i = 0; i < 12 && (await base('b.dialogBox.visible')); i += 1) await press('Space', 300);
  await film(900, { 150: `+${key}`, 720: `-${key}`, 840: 'Space' });
  let readFor = 0;
  let said = '';
  let over = null;
  for (let at = 0; at < 34_000 && (over === null || at < over + 3000); at += 30) {
    const seen = await base(`({ up: b.dialogBox.visible, done: b.dialogBox.isCurrentMessageComplete, line: b.dialogBox.shownText, over: ${ASK ? '!b.dialogBox.visible' : `b.savedGame.raidProgress.cloudLifted >= ${mission} && !b.dialogBox.visible`} })`);
    if (over === null && seen.over && at > 600) over = at;
    if (seen.up && seen.done && seen.line !== said) {
      said = seen.line;
      console.log(`${String(at + 900).padStart(6)}  ${said.replaceAll('\n', ' ')}`);
    }
    readFor = seen.up && seen.done ? readFor + 30 : 0;
    const read = readFor >= Number(READS);
    if (read) readFor = 0;
    await film(30, read ? { 0: 'Space' } : {});
  }
  if (over === null) throw new Error('missionHome: their piece of the town never woke');
};
