import { SAVE_KEY } from '../../deploy.mjs';

// A mission brought home: the harbour's cloud tears off the next piece of the town, with
// them stood on FOSSIL AVENUE. `HOME=2` is how many are in, this one among them.
const { HOME = '2' } = process.env;
const LADDER = ['medicine-bag', 'bolthole-key', 'oaks-parcel', 'brocks-crate'];

export default async ({ page, GAME, press, until, wait, sceneIs, film }) => {
  const home = Number(HOME);
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    Object.assign(save.raidProgress, {
      cloudEarned: ${home}, cloudLifted: ${home - 1}, firstContractExtracted: true,
      firstWordsHeard: ['lab', 'stakes', 'replay', 'freeToExplore'],
      raidRecord: { 'greystone-vale': { deployed: ${home}, extracted: ${home}, wiped: 0 } },
      errands: ${JSON.stringify(LADDER)}.slice(0, ${home}).map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 0 })),
    });
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    return 1;
  })()`);
  // In again by the title, as a player comes back to it: begun again from the hall's own rail it stays in the hall.
  await page.send('Page.navigate', { url: await page.evaluate('location.href') });
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title again' });
  await page.evaluate(`(() => { ${GAME}.pauseLoop(); ${GAME}.scene.getScene('title').scene.start('base', {}); return 1; })()`);
  await until(`${sceneIs('base')} && ${GAME}.scene.getScene('base').ready && !${GAME}.scene.getScene('base').place.room`, 'the harbour, out of doors');
  await film(6600);
};
