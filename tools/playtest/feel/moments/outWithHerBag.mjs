import { SAVE_KEY } from '../../deploy.mjs';
import { withAThingFor } from '../given.mjs';

// In at JOY's with her MEDICINE BAG, and straight back out of the door with it: the
// POLICEMAN was waiting with the next thing, and hers went on being unpaid (Olly,
// 22 Dec 2026). Films 9 seconds of walking out, and fails unless she has it.
const LONG_MS = 9_000;
const READ_MS = 900;

export default async (game) => {
  const { base } = await withAThingFor(game, { errand: 'medicine-bag', room: 'pokemon-centre', start: { joysBag: true } });
  // The day her square wakes, and not the finished harbour `withAThingFor` gives.
  await game.page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    Object.assign(save.raidProgress, { cloudEarned: 1, cloudLifted: 1, errands: [{ id: 'medicine-bag', status: 'started', found: 1, lossesHeard: 0, told: true }] });
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    ${game.GAME}.scene.getScene('base').scene.start('base', { room: 'pokemon-centre', joysBag: true });
    return 1;
  })()`);
  await game.until(`(() => { const b = ${game.GAME}.scene.getScene('base'); return b.ready && b.joysBagWaits; })()`, 'her counter, with her bag');
  await game.wait(600);
  let had = false;
  let out = false;
  let read = 0;
  const said = [];
  for (let at = 0; at < LONG_MS; at += 30) {
    const now = await base(
      `({ outside: Boolean(b.ready && !b.place.room), hers: Boolean(b.atJoysCounter), still: !b.targetTile, said: b.dialogBox.visible && b.dialogBox.isCurrentMessageComplete ? b.dialogBox.textObject.text.replace(/\\s*\\n\\s*/g, ' ') : '' })`,
    );
    if (now.outside && !out) console.log(`${(at / 1000).toFixed(1)} s out of her door`);
    if (now.hers && !had) console.log(`${(at / 1000).toFixed(1)} s she has her bag`);
    out ||= now.outside;
    had ||= now.hers;
    if (now.said && said.at(-1) !== now.said) {
      said.push(now.said);
      console.log(`${(at / 1000).toFixed(1)} s ${now.said}`);
    }
    read = now.said ? read + 30 : 0;
    const pressesOn = read >= READ_MS;
    // Holding down for the door the whole time, as somebody leaving does.
    await game.film(30, pressesOn ? { 0: 'Space' } : !had && !out && !now.said && now.still ? { 0: 'ArrowDown' } : {});
    if (pressesOn) read = 0;
  }
  console.log(had && !out ? 'PASS: she called, and she has it' : 'FAIL: out in the street with her bag');
  if (!had || out) process.exitCode = 1;
};
