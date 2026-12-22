// The last mission's sun hat, home on the player's head, walked up to COURSE KEEPER BRAM and handed over.
import { SAVE_KEY, WHOLE_HARBOUR } from '../../deploy.mjs';

const BRAM = { x: 119, y: 33 };

export default async ({ page, GAME, press, until, wait, sceneIs, film }) => {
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
    save.raidProgress.errands = save.raidProgress.errands.filter(({ id }) => id !== 'sun-hat');
    save.raidProgress.errands.push({ id: 'sun-hat', status: 'started', found: 1, lossesHeard: 0 });
    save.stash.items['sun-hat'] = 1;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    return 1;
  })()`);
  await base(`(b.scene.start('base', { at: { x: ${BRAM.x - 1}, y: ${BRAM.y + 5} } }), 1)`);
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && !b.place.room; })()`, 'the yard');
  await wait(1500);
  for (let i = 0; i < 12 && (await base('b.dialogBox.visible')); i += 1) await press('Space', 300);
  // Up the path to beside him, let go as the last step begins, and turned to him.
  await film(60, { 0: '+ArrowUp' });
  for (let at = 0; at < 3000 && !(await base(`(b.targetTile ?? b.currentTile).y <= ${BRAM.y}`)); at += 30) await film(30);
  await film(300, { 0: '-ArrowUp', 240: 'ArrowRight' });
  if (!(await base(`b.currentTile.y === ${BRAM.y} && !b.targetTile`))) throw new Error(`hatHome: got no nearer than ${JSON.stringify(await base('b.currentTile'))}`);
  await film(240, { 120: 'Space' });
  const handed = `b.savedGame.raidProgress.errands.some(({ id, status }) => id === 'sun-hat' && status === 'completed')`;
  for (let at = 0; at < 9000 && !(await base(handed)); at += 30) {
    const read = at % 900 === 870 && (await base('b.dialogBox.visible && b.dialogBox.isCurrentMessageComplete'));
    await film(30, read ? { 0: 'Space' } : {});
  }
  if (!(await base(handed))) throw new Error('hatHome: he never had it');
  await film(1800);
};
