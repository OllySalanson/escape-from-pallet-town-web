// OAK's parcel handed over to him in his lab, and the five balls he gives for it.
import { withAThingFor } from '../given.mjs';

export default async (game) => {
  const { base, reads } = await withAThingFor(game, { errand: 'oaks-parcel', room: 'oaks-lab' });
  for (let guard = 0; guard < 12 && (await base('b.currentTile.y')) > 8; guard += 1) await game.press('ArrowUp', 300);
  await game.press('ArrowUp', 200);
  // His Pokedex question comes first, and YES to it: unfilmed, in the film's own steps so none of the hand-over is missed.
  const step = () => game.page.evaluate(`${game.GAME}.stepFrames(1, 15)`);
  await game.page.tap('Space', 0);
  for (let guard = 0; guard < 2000; guard += 1) {
    await step();
    const seen = await base(`({ ours: b.dialogBox.visible && b.dialogBox.linesLeft.some((line) => line.startsWith('You handed over')), press: Boolean(b.boxQuestion) || (b.dialogBox.visible && b.dialogBox.isCurrentMessageComplete) })`);
    if (seen.ours) break;
    if (seen.press && guard % 30 === 29) await game.page.tap('Space', 0);
  }
  await reads(600, { until: `!b.dialogBox.visible && b.savedGame.raidProgress.errands.some(({ id, status }) => id === 'oaks-parcel' && status === 'completed')` });
};
