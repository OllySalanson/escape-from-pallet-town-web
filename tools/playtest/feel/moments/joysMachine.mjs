// The partner goes on JOY's machine, and comes back off it. `FAINTED=1` is one that came home fainted, in its ball.
import { withAThingFor } from '../given.mjs';

const { FAINTED = '' } = process.env;
export default async (game) => {
  const { base, reads } = await withAThingFor(game, { errand: 'medicine-bag', room: 'pokemon-centre', start: { joysBag: true } });
  for (let guard = 0; guard < 12 && !(await base('b.atJoysCounter')); guard += 1) await game.press('ArrowUp', 300);
  if (!(await base('b.atJoysCounter'))) throw new Error('joysMachine: never got to her counter');
  if (FAINTED) {
    await base('(b.savedGame.stash.partner().pokemon.currentHp = 0, b.partner?.destroy(), b.partner = null, 1)');
  }
  // Up to her saying she will take it, unfilmed.
  for (let guard = 0; guard < 300; guard += 1) {
    if (await base(`b.dialogBox.visible && b.dialogBox.linesLeft.some((line) => line.includes("I'll take"))`)) break;
    if (await base('b.dialogBox.visible && b.dialogBox.isCurrentMessageComplete')) await game.press('Space', 0);
    await game.wait(30);
  }
  await reads(400, { until: `b.dialogBox.visible && !b.dialogBox.linesLeft.some((line) => line.includes("I'll take")) && b.dialogBox.isCurrentMessageComplete`, tail: 600 });
};
