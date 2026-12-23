// A fossil that has woken on OAK's machine, seen by walking up to it and pressing.
// `ITEM=dome-fossil` is which: helix-fossil and old-amber are the others. `SKIPS=1` presses on early.
import { SAVE_KEY, WHOLE_HARBOUR } from '../../deploy.mjs';

const { ITEM = 'dome-fossil' } = process.env;
const SKIPS = process.env.SKIPS === '1';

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
    save.raidProgress.fossil = { itemId: '${ITEM}', raidsAt: 3 };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    ${GAME}.scene.getScene('base').scene.start('base', { room: 'oaks-lab', at: { x: 1, y: 6 }, facing: 'up' });
    return 1;
  })()`);
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && b.place.room?.room.id === 'oaks-lab' && b.currentTile.x === 1 && b.currentTile.y === 6; })()`, "OAK's lab");
  await wait(1200);
  for (let i = 0; i < 12 && (await base('b.dialogBox.visible')); i += 1) await press('Space', 300);
  await film(400);
  await film(SKIPS ? 3000 : 6000, { 0: 'Space', ...(SKIPS ? { 1500: 'Space' } : {}) });
  // Back to the lab, and the line that says where it went.
  await film(1800, { 0: 'Space' });
};
