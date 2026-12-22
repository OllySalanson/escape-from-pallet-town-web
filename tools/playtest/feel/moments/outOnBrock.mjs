import { SAVE_KEY } from '../../deploy.mjs';

// BROCK'S CRATE home, met at the pit's rail and taken in to see his workshop, and
// straight back out of the door: the yard had nobody in it, the ANGLER was never heard
// and the pit was open (22 Dec 2026). Films 12 seconds from the door, and fails unless
// the ANGLER has asked.
const LONG_MS = 12_000;
const READ_MS = 900;
const HOME = ['medicine-bag', 'bolthole-key', 'oaks-parcel'];

export default async ({ page, GAME, press, until, wait, sceneIs, film }) => {
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    Object.assign(save.raidProgress, {
      cloudEarned: 4, cloudLifted: 3, homeLayout: [], firstWordsHeard: ['lab', 'replay', 'freeToExplore'],
      raidRecord: { 'greystone-vale': { deployed: 4, extracted: 4, wiped: 0 } },
      errands: [...${JSON.stringify(HOME)}.map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 0 })), { id: 'brocks-crate', status: 'started', found: 1, lossesHeard: 0, told: true }],
    });
    save.stash.items['brocks-crate'] = 1;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    ${GAME}.scene.getScene('base').scene.start('base', { arrival: 'raid', room: 'raid-arena' });
    return 1;
  })()`);
  const waits = `(() => { const b = ${GAME}.scene.getScene('base'); return Boolean(${sceneIs('base')} && b.ready && b.brocksShowWaits); })()`;
  // The film of his workshop waking, his thanks and "Come in. I'll show you.", all read.
  for (let i = 0; i < 300 && !(await page.evaluate(waits)); i += 1) await press('Space', 300);
  await until(waits, "BROCK's workshop, with him waiting to show it");
  await wait(300);
  let out = false;
  let read = 0;
  const said = [];
  for (let at = 0; at < LONG_MS; at += 30) {
    const now = await base(
      `({ where: !${sceneIs('base')} || !b.ready ? '' : (b.place.room?.room.id ?? 'the yard'), still: !b.targetTile, said: b.dialogBox?.visible && b.dialogBox.isCurrentMessageComplete ? b.dialogBox.textObject.text.replace(/\\s*\\n\\s*/g, ' ') : '' })`,
    );
    if (now.where && now.where !== 'brocks-workshop' && !out) {
      out = true;
      console.log(`${(at / 1000).toFixed(1)} s out, and it is ${now.where}`);
    }
    if (now.said && said.at(-1) !== now.said) {
      said.push(now.said);
      console.log(`${(at / 1000).toFixed(1)} s ${now.said}`);
    }
    read = now.said ? read + 30 : 0;
    const pressesOn = read >= READ_MS;
    await film(30, pressesOn ? { 0: 'Space' } : !out && now.still ? { 0: 'ArrowDown' } : {});
    if (pressesOn) read = 0;
  }
  const progress = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress`);
  const next = progress.errands.find(({ id }) => id === 'tackle-box');
  console.log(next?.told ? 'PASS: the ANGLER has asked' : 'FAIL: nobody there, and nobody asked');
  if (!next?.told) process.exitCode = 1;
};
