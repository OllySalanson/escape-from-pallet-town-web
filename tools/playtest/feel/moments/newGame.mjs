// A new game from the title to standing in the valley, played by somebody who reads each
// box and presses: the hall, Oak and his three balls, the rival, the jump and the landing.
// Test mode leaves the robbery's film out, and `tools/film/` is where that is looked at.
// `READS=<ms>` is how long they look at a box once it has said its piece, `LASTS=<ms>` how
// much of the raid is filmed: the whole of the way down is in it.
import { atTheEdge } from '../../deploy.mjs';

const { READS = '700', LASTS = '9500' } = process.env;
const LONGEST_MS = 90_000;
export default async ({ page, GAME, film, sceneIs, wait }) => {
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await page.evaluate(`${GAME}.pauseLoop()`);
  await wait(1500);
  const look = () => page.evaluate(`(() => {
    const game = ${GAME}; const b = game.scene.getScene('base');
    if (game.scene.isActive('world')) return { at: 'world' };
    if (!game.scene.isActive('base') || !b.ready || b.opening || b.leaving) return { at: 'waiting' };
    if (${atTheEdge}) return { at: 'edge' };
    if (b.jump) return { at: 'jumping' };
    if (b.boxQuestion) return { at: 'question' };
    if (b.dialogBox?.visible) return { at: b.dialogBox.isCurrentMessageComplete === false ? 'typing' : 'read' };
    if (b.rivalAtTheRail) return { at: 'waiting' };
    return { at: 'free', choosing: b.choosing === true, x: b.currentTile.x, y: b.currentTile.y };
  })()`);
  let [was, since, asked] = ['', 0, 0];
  /** The next press, a moment after there is something to press for. */
  const next = (seen, forMs) => {
    if (seen.at === 'read') return forMs >= Number(READS) ? 'Space' : null;
    // A press that said NOT NOW goes across to the other answer the next time round.
    if (seen.at === 'question') return forMs >= Number(READS) ? ((asked += 1) > 1 && asked % 2 === 0 ? 'ArrowLeft' : 'Space') : null;
    if (seen.at === 'edge') return forMs >= 1200 ? 'Space' : null;
    if (seen.at !== 'free' || forMs < 240) return null;
    if (seen.choosing && seen.y <= 53) return 'Space';
    return 'ArrowUp';
  };
  await film(600, { 300: 'Space' });
  for (let at = 0; at < LONGEST_MS; at += 30) {
    const seen = await look();
    if (seen.at === 'world') {
      await film(Number(LASTS));
      return;
    }
    const now = seen.at === 'free' ? `free ${seen.x},${seen.y}` : seen.at;
    since = now === was ? since + 30 : 0;
    was = now;
    const key = next(seen, since);
    if (key) {
      since = 0;
      console.log(`${at + 600}ms: ${now}, ${key}`);
    }
    await film(30, key ? { 0: key } : {});
  }
  throw new Error(`newGame: still ${was} after ${LONGEST_MS}ms`);
};
