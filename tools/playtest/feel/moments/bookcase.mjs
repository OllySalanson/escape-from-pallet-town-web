// The library's end bookcase, which sticks: the bottled chart shown to MARLOW, and what happens to his secret door.
// `WHO=charmander` is who is at the player's heel, `SKIPS=1` presses on while it is going, and `SOON=1` reads his last
// line away before he has touched it.
import { SAVE_KEY, WHOLE_HARBOUR } from '../../deploy.mjs';

const { WHO = 'charmander' } = process.env;
const [SKIPS, SOON] = [process.env.SKIPS, process.env.SOON].map((each) => each === '1');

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
    save.stash.pokemon[0].pokemon.speciesId = '${WHO}';
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    // The bottle off the beach, as the beach gives it.
    b.saveManager.takeBottledChart();
    b.scene.start('base', { room: 'great-library', at: { x: 10, y: 2 }, facing: 'right' });
    return 1;
  })()`);
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && b.place.room?.room.id === 'great-library' && b.currentTile.x === 10 && b.currentTile.y === 2; })()`, 'THE GREAT LIBRARY');
  await wait(1200);
  for (let i = 0; i < 12 && (await base('b.dialogBox.visible')); i += 1) await press('Space', 300);
  // Up to him, with the partner coming along behind.
  for (let i = 0; i < 12 && !(await base('b.currentTile.x === 13 && !b.targetTile')); i += 1) await press('ArrowRight', 220);
  await wait(700);
  await press('Space', 400);
  if (!(await base('b.dialogBox.visible'))) throw new Error('bookcase: MARLOW said nothing');
  // To the last of what he says: that it sticks.
  for (let i = 0; i < 20 && (await base('b.dialogBox.linesLeft.length')) > 2; i += 1) await press('Space', 300);
  // Typed to its end, so that the first press filmed is the one that brings his last line up.
  for (let i = 0; i < 40 && !(await base('b.dialogBox.isCurrentMessageComplete')); i += 1) await wait(200);
  await wait(300);
  await film(300);
  await film(SOON ? 500 : 3000, { 0: 'Space' });
  await film(SKIPS ? 700 : 2400, { 0: 'Space' });
  await film(2600, SKIPS ? { 0: 'Space' } : {});
};
