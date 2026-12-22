// JOY takes her bag at her counter, and your partner goes on her machine and comes back off it.
// `FAINTED=1` is one that came home fainted, in its ball. Every box is read for `READS` ms.
import { withAThingFor } from '../given.mjs';

const { FAINTED = '', READS = 900 } = process.env;
export default async (game) => {
  const { base, reads } = await withAThingFor(game, { errand: 'medicine-bag', room: 'pokemon-centre', start: { joysBag: true } });
  if (FAINTED) {
    await base('(b.savedGame.stash.partner().pokemon.currentHp = 0, b.partner?.destroy(), b.partner = null, 1)');
  }
  // Up to her counter unfilmed, in the film's own steps so none of the hand-over is missed.
  for (let at = 0; at < 600 && !(await base('b.atJoysCounter')); at += 1) {
    if (at % 25 === 0) await game.page.tap('ArrowUp', 0);
    await game.page.evaluate(`${game.GAME}.stepFrames(1, 15)`);
  }
  if (!(await base('b.atJoysCounter'))) throw new Error('joysMachine: never got to her counter');
  await reads(Number(READS), { until: `!b.atJoysCounter`, tail: 600 });
};
