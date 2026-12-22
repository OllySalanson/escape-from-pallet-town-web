import { SAVE_KEY, WHOLE_HARBOUR } from '../deploy.mjs';

/**
 * For the films of a thing handed over (`moments/joysPresent.mjs`, `favourPaid.mjs`):
 * a harbour with everybody home, one errand's thing in hand for whoever wants it,
 * stood in their room. Gives back `base`, which asks the scene, and `reads`, which films
 * a run of boxes, each looked at for a while once it has said its piece.
 */
export async function withAThingFor({ page, GAME, press, until, wait, sceneIs, film }, { errand, room, start = {} }) {
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 20, extracted: 20, wiped: 0 } };
    save.raidProgress.firstContractExtracted = true;
    save.raidProgress = ${WHOLE_HARBOUR}(save.raidProgress);
    save.raidProgress.errands = save.raidProgress.errands.filter(({ id }) => id !== '${errand}');
    save.raidProgress.errands.push({ id: '${errand}', status: 'started', found: 1, lossesHeard: 0 });
    save.stash.items['${errand}'] = 1;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    return 1;
  })()`);
  await page.evaluate(`(() => { ${GAME}.scene.getScene('base').scene.start('base', ${JSON.stringify({ room, ...start })}); return 1; })()`);
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && b.place.room?.room.id === '${room}'; })()`, room);
  await wait(1500);
  const reads = async (forMs, { until: done, tail = 900 }) => {
    let [readFor, over] = [0, null];
    for (let at = 0; at < 30_000 && (over === null || at < over + tail); at += 30) {
      const seen = await base(`({ up: b.dialogBox.visible, done: b.dialogBox.isCurrentMessageComplete, over: Boolean(${done}) })`);
      if (over === null && seen.over) over = at;
      readFor = seen.up && seen.done ? readFor + 30 : 0;
      const press = readFor >= forMs;
      if (press) readFor = 0;
      await film(30, press ? { 0: 'Space' } : {});
    }
    if (over === null) throw new Error(`never saw ${done}`);
  };
  return { base, reads };
}
