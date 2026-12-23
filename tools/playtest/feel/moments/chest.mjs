// The end of the treasure hunt: the SEA CHEST carried to MARLOW in THE CHART ROOM, and opened.
// `SKIPS=1` presses through it as fast as a line can be read away.
import { SAVE_KEY, WHOLE_HARBOUR } from '../../deploy.mjs';

const SKIPS = process.env.SKIPS === '1';

export default async ({ page, GAME, press, until, wait, sceneIs, film }) => {
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  await page.evaluate(`(() => {
    const b = ${GAME}.scene.getScene('base');
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 20, extracted: 20, wiped: 0 } };
    save.raidProgress.firstContractExtracted = true;
    save.raidProgress = ${WHOLE_HARBOUR}(save.raidProgress);
    save.raidProgress.treasureHunt = { roomOpen: true, pinned: ['shore', 'moor', 'hollow', 'fold'], chestOpened: false };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    // Dug up, and home in the vault.
    const game = b.saveManager.load();
    game.stash.addItem('sea-chest', 1);
    b.saveManager.save(game);
    b.scene.start('base', { room: 'chart-room', at: { x: 11, y: 4 }, facing: 'up' });
    return 1;
  })()`);
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && b.place.room?.room.id === 'chart-room' && b.currentTile.x === 11 && b.currentTile.y === 4; })()`, 'THE CHART ROOM');
  await wait(1200);
  for (let i = 0; i < 12 && (await base('b.dialogBox.visible')); i += 1) await press('Space', 300);
  await press('Space', 400);
  await until(`${GAME}.scene.getScene('base').dialogBox?.visible === true`, 'MARLOW saying something');
  for (let i = 0; i < 40 && !(await base('b.dialogBox.isCurrentMessageComplete')); i += 1) await wait(200);
  await wait(300);
  await film(300);
  // The lid, what is in it, the ball, and who comes out: as long as each takes to read.
  for (const long of SKIPS ? [300, 300, 300, 300] : [2700, 1800, 3200, 2600]) await film(long, { 0: 'Space' });
  await film(1500, { 0: 'Space' });
};
