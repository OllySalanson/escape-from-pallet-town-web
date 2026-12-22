// OAK's parcel handed over to him in his lab, and the five balls he gives for it.
import { withAThingFor } from '../given.mjs';

export default async (game) => {
  const { base, reads } = await withAThingFor(game, { errand: 'oaks-parcel', room: 'oaks-lab' });
  for (let guard = 0; guard < 12 && (await base('b.currentTile.y')) > 8; guard += 1) await game.press('ArrowUp', 300);
  await game.press('ArrowUp', 200);
  await game.film(300);
  await game.film(30, { 0: 'Space' });
  await reads(600, { until: `!b.dialogBox.visible && b.savedGame.raidProgress.errands.some(({ id, status }) => id === 'oaks-parcel' && status === 'completed')` });
};
