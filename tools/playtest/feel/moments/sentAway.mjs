import { SAVE_KEY } from '../../deploy.mjs';

// CONTINUE with BROCK still to ask for his crate, and ESC on OAK's walk to him: OAK
// went home, and the crate could be read of, fetched and paid for with nobody having
// asked (the flow breaker, 22 Dec 2026). Films 14 seconds from OAK setting off, ESC
// a second in, and fails unless BROCK has asked by the end of it.
const LONG_MS = 14_000;
const READ_MS = 900;
const HOME = ['medicine-bag', 'bolthole-key', 'oaks-parcel'];

export default async ({ page, GAME, press, until, sceneIs, film }) => {
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    Object.assign(save.raidProgress, {
      cloudEarned: 3, cloudLifted: 3, homeLayout: [],
      raidRecord: { 'greystone-vale': { deployed: 3, extracted: 3, wiped: 0 } },
      errands: [...${JSON.stringify(HOME)}.map((id) => ({ id, status: 'completed', found: 1, lossesHeard: 0 })), { id: 'brocks-crate', status: 'started', found: 0, lossesHeard: 0 }],
    });
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    ${GAME}.scene.getScene('base').scene.start('base', { continued: true });
    return 1;
  })()`);
  await until(`(() => { const b = ${GAME}.scene.getScene('base'); return b.ready && !b.place.room && b.dialogBox.visible; })()`, 'OAK beside them');
  let read = 0;
  let walkedMs = 0;
  let pressed = false;
  const said = [];
  for (let at = 0; at < LONG_MS; at += 30) {
    const now = await base(
      `({ said: b.dialogBox.visible && b.dialogBox.isCurrentMessageComplete ? b.dialogBox.textObject.text.replace(/\\s*\\n\\s*/g, ' ') : '', walking: Boolean(b.escort?.trail && b.escort.phase === 'walking' && !b.escort.pause && !b.dialogBox.visible) })`,
    );
    if (now.said && said.at(-1) !== now.said) {
      said.push(now.said);
      console.log(`${(at / 1000).toFixed(1)} s ${now.said}`);
    }
    read = now.said ? read + 30 : 0;
    walkedMs = now.walking ? walkedMs + 30 : walkedMs;
    const sendsHimOff = !pressed && walkedMs >= 1_000;
    if (sendsHimOff) console.log(`${(at / 1000).toFixed(1)} s ESC`);
    pressed ||= sendsHimOff;
    await film(30, sendsHimOff ? { 0: 'Escape' } : read >= READ_MS ? { 0: 'Space' } : {});
    if (read >= READ_MS) read = 0;
  }
  const crate = await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.errands.find((each) => each.id === 'brocks-crate') ?? null`);
  console.log(crate?.told ? 'PASS: BROCK has asked' : 'FAIL: OAK sent home, and BROCK never asked');
  if (!pressed) throw new Error('OAK never walked them anywhere to press ESC on');
  if (!crate?.told) process.exitCode = 1;
};
