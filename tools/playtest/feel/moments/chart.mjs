// A piece of the treasure map pinned up on THE CHART ROOM's board: the last of the four, and what the board does once it is whole.
// `PIECE=1` is the first of them instead (to 4), and `SKIPS=1` presses while it is going up and straight through what is said.
import { SAVE_KEY, WHOLE_HARBOUR } from '../../deploy.mjs';

const { PIECE = '4' } = process.env;
const SKIPS = process.env.SKIPS === '1';
const PIECES = [['shore', 'bottled-chart'], ['moor', 'chart-piece-1'], ['hollow', 'chart-piece-2'], ['fold', 'chart-piece-3']];

export default async ({ page, GAME, press, until, wait, sceneIs, film }) => {
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  const at = Number(PIECE) - 1;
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
    save.raidProgress.treasureHunt = { roomOpen: true, pinned: ${JSON.stringify(PIECES.slice(0, at).map(([id]) => id))}, chestOpened: false };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    // Home in the vault, off a raid.
    const game = b.saveManager.load();
    game.stash.addItem('${PIECES[at][1]}', 1);
    b.saveManager.save(game);
    b.scene.start('base', { room: 'chart-room', at: { x: 7, y: 5 }, facing: 'up' });
    return 1;
  })()`);
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && b.place.room?.room.id === 'chart-room' && b.currentTile.x === 7 && b.currentTile.y === 5; })()`, 'THE CHART ROOM');
  await wait(1200);
  for (let i = 0; i < 12 && (await base('b.dialogBox.visible')); i += 1) await press('Space', 300);
  // The piece is named, and then the question.
  await press('Space', 400);
  for (let i = 0; i < 12 && !(await base('!!b.boxQuestion')); i += 1) await press('Space', 400);
  if (!(await base('!!b.boxQuestion'))) throw new Error('chart: it was not asked whether to pin it');
  await wait(500);
  await film(300);
  if (SKIPS) {
    for (const long of [240, 300, 300, 300, 300]) await film(long, { 0: 'Space' });
    await film(1500);
    return;
  }
  // YES; what he sees on it; and that it is whole.
  await film(3300, { 0: 'Space' });
  await film(3600, { 0: 'Space' });
  await film(1500, { 0: 'Space' });
};
