// Who goes, at THE BATTLE ARENA's counter (`src/game/ui/arenaMat.ts`): the one
// way every robot that fights there chooses its side. The counter opens with the
// last side in their rings, or the strongest three, so a robot that does not
// mind who fights has nothing to do here at all.
import { GAME } from './deploy.mjs';

const COUNTER = `${GAME}.scene.getScene('dojo-counter').counterState`;
const ROOM = '.dojo-counter';

/**
 * Everybody in a ring sent home and up to three brought instead: whoever of
 * `first` may go, in that order, and then whoever else may. `step` is the
 * driver's own wait. Returns the side, with the counter back on the page this
 * was for; `shown` is called with the room as it stands with them chosen.
 */
export async function chooseSide(page, step, { first = [], most = 3, shown } = {}) {
  const counter = () => page.evaluate(COUNTER);
  const click = (selector) => page.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); e?.click(); return Boolean(e); })()`);
  const press = async (id) => {
    await click(`${ROOM} [data-mon="${id}"]`);
    await step(100);
    await click(`${ROOM} [data-hand="act"]`);
    await step(300);
  };
  if (!(await counter()).picking) {
    await click(`${ROOM} [data-pick-team]`);
    await step(400);
  }
  for (const id of (await counter()).team) await press(id);
  for (let guard = 0; guard < 12; guard += 1) {
    const { team, picking } = await counter();
    if (!picking || team.length >= most) break;
    const home = await page.evaluate(`[...document.querySelectorAll('${ROOM} [data-mon]:not(.is-no)')].map((each) => each.dataset.mon).filter((id) => !${JSON.stringify(team)}.includes(id))`);
    const next = first.find((id) => home.includes(id)) ?? home[0];
    if (next === undefined) break;
    // The third goes back to the mat by itself, so it is seen before then.
    await press(next);
    if (shown && (await counter()).team.length === most) {
      await shown();
      shown = undefined;
    }
  }
  await step(800);
  if ((await counter()).picking) {
    if (shown) await shown();
    await page.tap('Escape', 0);
    await step(400);
  }
  return (await counter()).team;
}
