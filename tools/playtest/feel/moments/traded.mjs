// A trade with THE TRADER: made on his mat as a player makes it, and seen on the lawn.
// `WILD=poliwhirl` is who goes, `RARE=1` in its rare colours, `MINE=1` is the one at your heel, and `SKIPS=1` reads the
// first line away as soon as it is there.
import { SAVE_KEY, WHOLE_HARBOUR } from '../../deploy.mjs';

const { WILD = 'poliwhirl' } = process.env;
const [RARE, MINE, SKIPS] = [process.env.RARE, process.env.MINE, process.env.SKIPS].map((each) => each === '1');

export default async ({ page, GAME, press, until, wait, sceneIs, film }) => {
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  const id = await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 20, extracted: 20, wiped: 0 } };
    save.raidProgress.firstContractExtracted = true;
    save.raidProgress = ${WHOLE_HARBOUR}(save.raidProgress);
    const goes = JSON.parse(JSON.stringify(save.stash.pokemon[0]));
    goes.pokemon.speciesId = '${WILD}';
    if (${RARE}) goes.pokemon.shiny = true;
    if (${MINE}) { save.stash.pokemon[0] = goes; } else { goes.id = 'the-one-that-goes'; save.stash.pokemon.push(goes); }
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    ${GAME}.scene.getScene('base').scene.start('base', { at: { x: 14, y: 34 } });
    return goes.id;
  })()`);
  const ready = `(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && !b.place.room && b.currentTile.x === 14 && b.currentTile.y === 34; })()`;
  await until(ready, 'the lawn');
  await wait(1200);
  for (let i = 0; i < 12 && (await base('b.dialogBox.visible')); i += 1) await press('Space', 300);
  await base('(b.openTrader(), 1)');
  const mat = "document.querySelector('.trading-mat')";
  await until(`${mat} !== null`, 'his mat');
  await wait(600);
  // Whoever of his is for the one that goes, or the seat it has made of its own.
  await page.evaluate(`([...${mat}.querySelectorAll('[data-seat]')].find((seat) => (seat.focus(), ${mat}.querySelector('[data-mine="${id}"]'))), 1)`);
  await press('Enter', 700);
  await film(300);
  // Goodbye; and the two lines, each read once it has all been said.
  await press('Enter', 0);
  await film(SKIPS ? 1200 : 3300, {});
  await film(2600, { 0: 'Space', ...(SKIPS ? { 240: 'Space' } : {}) });
  await film(900, { 0: 'Space', 30: 'Space' });
};
