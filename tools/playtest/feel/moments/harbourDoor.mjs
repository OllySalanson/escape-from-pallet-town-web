import { SAVE_KEY, WHOLE_HARBOUR } from '../../deploy.mjs';

// Up to the POKéMON CENTER from its street in a harbour with every keeper home, in at its door, and back out again.
export default async ({ page, GAME, press, until, wait, sceneIs, film }) => {
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 20, extracted: 20, wiped: 0 } };
    save.raidProgress.firstContractExtracted = true;
    save.raidProgress = ${WHOLE_HARBOUR}(save.raidProgress);
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    ${GAME}.scene.getScene('base').scene.start('base', { from: 'pokemon-centre' });
    return 1;
  })()`);
  await wait(2500);
  const stood = `(() => { const b = ${GAME}.scene.getScene('base'); return JSON.stringify({ tile: b.currentTile, room: b.place.room?.id ?? null, box: b.dialogBox?.visible ?? null }); })()`;
  console.log(await page.evaluate(stood));
  await film(4200, { 100: '+ArrowDown', 500: '-ArrowDown', 800: '+ArrowUp', 1700: '-ArrowUp', 2400: '+ArrowDown', 3300: '-ArrowDown' });
  console.log(await page.evaluate(stood));
};
