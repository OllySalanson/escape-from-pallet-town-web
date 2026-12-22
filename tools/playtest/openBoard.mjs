// Coming home with a mission that opens more of the vale: the pit's cloud rolls
// back and what waits there comes out from under it on its own spot, with no
// words over it (`BaseScene.beginFogLift`), watched frame by frame on a stepped
// driver's page (`firstRaid.mjs --catch --home`, `keyRaid.mjs`). It pictures the
// cloud as it rolls and once what waits stands on its spot, and reports what it
// is, whether it came out, and any board that went up over it.
//
// `wait(ms)` steps the game; `shot(name)` pictures it; `onFrame` is the caller's
// own look at each frame it steps while the cloud lifts. Returns null when no
// cloud lifted in `withinMs` of game time.
import { GAME } from './deploy.mjs';

export async function watchTheOpening(page, { wait, shot, withinMs = 12_000, prefix = 'opening', onFrame = async () => {} }) {
  const hall = `${GAME}.scene.getScene('base')`;
  const read = `(() => {
    const b = ${hall};
    const lift = b?.fogLift;
    if (!lift) return null;
    return {
      opening: lift.opening,
      board: lift.sign.rect() ? lift.line : null,
      waiting: lift.waiting?.texture ?? null,
      elapsed: Math.round(lift.elapsedMs),
      pinShown: Boolean(b.portal?.pin?.image?.visible),
    };
  })()`;
  let seen = null;
  let board = null;
  let pinShown = false;
  const later = new Set();
  for (let waited = 0; waited < withinMs; waited += 50) {
    const now = await page.evaluate(read);
    if (!now) {
      if (seen) break;
      await wait(50);
      continue;
    }
    seen ??= now;
    board ??= now.board;
    await onFrame(now);
    // As the cloud rolls back, and once it is off.
    for (const [at, name] of [[1500, 'rolling'], [3200, 'rolled']]) {
      if (now.elapsed >= at && !later.has(name)) {
        later.add(name);
        await shot(`${prefix}-${name}`);
      }
    }
    if (now.pinShown && !pinShown) {
      pinShown = true;
      await shot(`${prefix}-what-waits`);
    }
    await wait(50);
  }
  return seen ? { opening: seen.opening, waiting: seen.waiting, pinShown, board } : null;
}
