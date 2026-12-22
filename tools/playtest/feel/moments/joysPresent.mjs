// JOY hands the team back off her machine, and has something for the partner to hold.
import { withAThingFor } from '../given.mjs';

export default async (game) => {
  const { base, reads } = await withAThingFor(game, { errand: 'medicine-bag', room: 'pokemon-centre', start: { joysBag: true } });
  for (let guard = 0; guard < 12 && !(await base('b.atJoysCounter')); guard += 1) await game.press('ArrowUp', 300);
  if (!(await base('b.atJoysCounter'))) throw new Error('joysPresent: never got to her counter');
  // Up to her machine having run, unfilmed: what she says once it has holds the present.
  for (let guard = 0; guard < 300; guard += 1) {
    if (await base(`b.dialogBox.visible && b.dialogBox.linesLeft.some((line) => line.includes('LEFTOVERS'))`)) break;
    if (await base('b.dialogBox.visible && b.dialogBox.isCurrentMessageComplete')) await game.press('Space', 0);
    await game.wait(100);
  }
  await reads(700, { until: '!b.atJoysCounter' });
};
