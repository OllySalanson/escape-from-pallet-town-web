// Asked for back at THE DAY-CARE's fence, and here it comes.
// `WHO=pidgey` is who, `RARE=1` in its rare colours, `AT=44,35` where you stand to ask, and `SKIPS=1` reads the first
// line away as soon as it is there.
import { SAVE_KEY, WHOLE_HARBOUR } from '../../deploy.mjs';

const { WHO = 'pidgey', AT = '44,35' } = process.env;
const [RARE, SKIPS] = [process.env.RARE, process.env.SKIPS].map((each) => each === '1');
const [x, y] = AT.split(',').map(Number);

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
    const left = JSON.parse(JSON.stringify(save.stash.pokemon[0]));
    Object.assign(left, { id: 'the-one-he-has', leftAfterRaids: 14 });
    Object.assign(left.pokemon, { speciesId: '${WHO}', shiny: ${RARE} });
    save.stash.dayCare = left;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    ${GAME}.scene.getScene('base').scene.start('base', { at: { x: ${x}, y: ${y} } });
    return 1;
  })()`);
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && !b.place.room && b.currentTile.x === ${x} && b.currentTile.y === ${y}; })()`, 'his fence');
  await wait(1200);
  for (let i = 0; i < 12 && (await base('b.dialogBox.visible')); i += 1) await press('Space', 300);
  await press('Space', 300);
  for (let i = 0; i < 12 && !(await base('!!b.boxQuestion')); i += 1) await press('Space', 400);
  if (!(await base('!!b.boxQuestion'))) throw new Error('cameBack: he never asked');
  await wait(500);
  await film(300);
  await film(SKIPS ? 1200 : 3300, { 0: 'Space' });
  await film(2600, { 0: 'Space' });
  for (let i = 0; i < 6 && (await base('b.dialogBox.visible')); i += 1) await film(i === 0 ? 700 : 400, { 0: 'Space' });
  await film(700, {});
};
