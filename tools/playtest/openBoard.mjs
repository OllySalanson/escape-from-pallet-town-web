// The board a homecoming puts up over the pit when a mission home opens more
// of the vale - THE CROSSING IS OPEN, GREYSTONE VALE IS OPEN - watched frame by
// frame on a stepped driver's page (`firstRaid.mjs --catch --home`,
// `keyRaid.mjs`). It pictures the board as it drops in and once what waits in
// the opened ground stands on its spot in the pit, and reports:
//
// - the board's highest top on any frame, which must never be above the window
//   (slid in from above the screen onto the portal's ring, a player read
//   "GREYSTONE VALE IS OPEN" as clipped, the usability test, 12 Dec 2026);
// - the picture the board carries and whether its pin came out on the pit.
//
// `wait(ms)` steps the game; `shot(name)` pictures it; `onFrame` is the caller's
// own look at each frame it steps while the board is up. Returns null when no
// board went up in `withinMs` of game time.
import { GAME } from './deploy.mjs';

export async function watchOpenBoard(page, { wait, shot, withinMs = 12_000, prefix = 'open-board', onFrame = async () => {} }) {
  const hall = `${GAME}.scene.getScene('base')`;
  const read = `(() => {
    const b = ${hall};
    const lift = b?.fogLift;
    if (!lift) return null;
    const rect = lift.sign.rect();
    const pin = b.portal?.pin?.image;
    return {
      opening: lift.opening,
      line: lift.line,
      picture: lift.waiting?.texture ?? null,
      elapsed: Math.round(lift.elapsedMs),
      board: rect,
      pinShown: Boolean(pin?.visible),
    };
  })()`;
  let seen = null;
  let highest = Infinity;
  let dropShot = false;
  let pinShot = false;
  let pinEver = false;
  const later = new Set();
  for (let waited = 0; waited < withinMs; waited += 50) {
    const now = await page.evaluate(read);
    if (!now) {
      if (seen) break;
      await wait(50);
      continue;
    }
    seen ??= now;
    await onFrame(now);
    if (now.board) {
      highest = Math.min(highest, now.board.y);
      if (!dropShot) {
        dropShot = true;
        await shot(`${prefix}-drops-in`);
      }
    }
    // And as the cloud rolls back, and once it is off.
    for (const [at, name] of [[1500, 'rolling'], [3200, 'rolled']]) {
      if (now.elapsed >= at && !later.has(name)) {
        later.add(name);
        await shot(`${prefix}-${name}`);
      }
    }
    if (now.pinShown) {
      pinEver = true;
      if (!pinShot && now.board) {
        pinShot = true;
        await shot(`${prefix}-with-its-pin`);
      }
    }
    await wait(50);
  }
  return seen ? { line: seen.line, opening: seen.opening, picture: seen.picture, highest: Number.isFinite(highest) ? highest : null, pinShown: pinEver } : null;
}
