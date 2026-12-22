// Answers the question a fifth move asks (`ui/MoveChooserOverlay.ts`), for a
// robot whose business is something else: this one of the four is forgotten.
//
// A press is only an answer there when the last was a third of a second ago
// (`MOVE_CHOOSER_ARMING_MS`), in the player's time and not the game's, so a
// robot that steps the game itself waits here in real time all the same.
const rest = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ASKS = `Boolean(document.querySelector('[data-forget]'))`;

/** Whether the question is up. */
export const asksToForget = (page) => page.evaluate(ASKS);

/** Looks at one of the four, changes it for the new one, and forgets it for good. `between` is called with the two changed about. */
export async function forgetMove(page, index = 0, between = async () => {}) {
  const old = `document.querySelector('[data-forget="${index}"]')`;
  await rest(450);
  await page.evaluate(`${old}?.click()`);
  await rest(150);
  await page.evaluate(`${old}?.click()`);
  await rest(450);
  await between();
  await page.evaluate(`document.querySelector('[data-hand="forget"]')?.click()`);
  for (let guard = 0; guard < 40 && (await asksToForget(page)); guard += 1) await rest(100);
  if (await asksToForget(page)) throw new Error('nothing was forgotten: the question is still up');
}
