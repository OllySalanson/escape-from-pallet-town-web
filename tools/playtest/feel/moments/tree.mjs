// December's little tree in THE BOLTHOLE, asked about with OK (`src/game/feel/treeLights.ts`). It is only there in December,
// by the clock of whatever is filming. `BELOW=1` stands in front of it, `TWICE=1` asks it again, and `QUICK=1` reads at once.
import { SAVE_KEY } from '../../deploy.mjs';

const { BELOW, TWICE, QUICK } = process.env;

export default async ({ page, GAME, press, until, wait, sceneIs, film }) => {
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  await until(`${GAME}.scene.getScene('base').ready && !${GAME}.scene.getScene('base').sendOut`, 'the partner out of its ball');
  const at = BELOW ? { x: 13, y: 8 } : { x: 12, y: 7 };
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 5, extracted: 5, wiped: 0 } };
    save.raidProgress.errands = ['medicine-bag', 'bolthole-key'].map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 0, told: true }));
    save.raidProgress.keysLearned = ['decorate'];
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    ${GAME}.scene.getScene('base').scene.start('base', { room: 'bolthole', at: { x: 11, y: ${at.y} }, facing: 'right' });
    return 1;
  })()`);
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && b.place.room?.room.id === 'bolthole'; })()`, 'the house');
  await wait(900);
  for (let i = 0; i < 8 && (await base('b.dialogBox.visible')); i += 1) await press('Space', 300);
  for (let i = 0; i < 8 && !(await base(`b.currentTile.x === ${at.x} && !b.targetTile`)); i += 1) await press('ArrowRight', 240);
  if (BELOW) await press('ArrowUp', 240);
  await wait(900);
  console.log('tree: stood at', JSON.stringify(await base('({ you: b.currentTile, facing: b.facing, partner: b.partner?.place, words: b.dialogBox.visible })')));
  const reads = QUICK ? { 400: 'Space', 560: 'Space' } : { 4200: 'Space' };
  await film(QUICK ? 2400 : 5600, { 200: 'Space', ...reads });
  if (TWICE) await film(3400, { 200: 'Space', 2600: 'Space' });
  console.log('tree: after it', JSON.stringify(await base('({ words: b.dialogBox.visible, lights: Boolean(b.treeLights), partner: b.partner?.place })')));
};
