import { SAVE_KEY, WHOLE_HARBOUR } from '../../deploy.mjs';

// A harbour game that pays: POKéMON JUMP over at `SCORE` (2600 is 20 tickets, 6100 is 30, 100 none), and the card it comes to.
// `PLAYS=dig` is THE DIG over at 46 points, for a game out of doors. `SKIPS=1` leaves with ESC while the tickets are running.
const { SCORE = '2600', PLAYS = 'jump' } = process.env;
const SKIPS = process.env.SKIPS === '1';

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
    return 1;
  })()`);
  const room = PLAYS === 'jump' ? `{ room: 'game-corner' }` : '{}';
  await page.evaluate(`(() => { ${GAME}.scene.getScene('base').scene.start('base', ${room}); return 1; })()`);
  await wait(1500);
  const key = PLAYS === 'jump' ? 'game-corner' : PLAYS;
  const game = `${GAME}.scene.getScene('${key}')`;
  await page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); ${PLAYS === 'jump' ? `b.openGameCorner('jump')` : `b.openMinigame('${PLAYS}')`}; return 1; })()`);
  await until(sceneIs(key), 'the game');
  await wait(900);
  await press('Space', 900);
  if (PLAYS === 'jump') {
    await page.evaluate(`(() => { const g = ${game}; g.jump = { ...g.jump, score: ${Number(SCORE)}, over: true }; return 1; })()`);
    await until(`['hit', 'result'].includes(${game}.phase.kind)`, 'the vine to catch somebody');
  } else {
    await page.evaluate(`(() => { ${game}.endGame(46, 'Dug up 4 things: 46 points'); return 1; })()`);
  }
  await film(SKIPS ? 2100 : 3900, SKIPS ? { 1800: 'Escape' } : {});
};
