import { SAVE_KEY } from '../../deploy.mjs';

// A new player with their partner just chosen, who turns their back on the pit and
// heads for THE RAID ARENA's great doors, out along the street and up to JOY, whose
// MEDICINE BAG nobody has told them about (Olly, 22 Dec 2026). Films 16 seconds of
// trying, and fails unless they are walked back to the pit by OAK saying what comes
// first (`whatComesFirst`): the PIDGEY here, and in `outBeforeHerBag.mjs` JOY's bag.
const LONG_MS = 16_000;
const READ_MS = 900;

/** Heads out on a save this far on; `first` is what OAK is to say comes before it. */
export const headsOut = (progress, first) => async ({ page, GAME, press, until, wait, sceneIs, film }) => {
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
  await press('Space', 600);
  await until(`${GAME}.scene.getScene('base')?.takeStarterForDriver?.('charmander') === true`, 'the choice of a partner');
  await until(`${sceneIs('base')} && localStorage.getItem('${SAVE_KEY}') !== null`, 'the harbour');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    Object.assign(save.raidProgress, ${JSON.stringify({ cloudEarned: 0, cloudLifted: 0, errands: [], ...progress })});
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
    return 1;
  })()`);
  await page.send('Page.navigate', { url: await page.evaluate('location.href') });
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title again' });
  // CONTINUE, which opens a game that has never jumped at the rail.
  await page.evaluate(`(() => { ${GAME}.pauseLoop(); ${GAME}.scene.getScene('title').scene.start('base', { continued: true }); return 1; })()`);
  await until(`${sceneIs('base')} && ${GAME}.scene.getScene('base').ready && ${GAME}.scene.getScene('base').place.room?.room.id === 'raid-arena'`, 'the hall');
  await wait(600);
  for (let i = 0; i < 20 && (await base('b.dialogBox.visible')); i += 1) await press('Space', 300);

  /** Whichever way is out from where they are: down the runner to the mat and out, and up to JOY at her shore. */
  const goOut = `(() => {
    if (b.dialogBox.visible || b.watchingABeat || b.escort || b.upTheHall || b.targetTile || b.walkPlan || b.leaving || !b.ready) return 0;
    const room = b.place.room?.room; const key = (p) => p.x + ',' + p.y;
    const goal = room ? room.mat : b.shoreKeeper && { x: b.shoreKeeper.mission.shore.x, y: b.shoreKeeper.mission.shore.y };
    if (!goal) return -1;
    if (room && key(goal) === key(b.currentTile)) { b.walkPlan = { steps: ['down'], then: () => undefined }; return 1; }
    const ways = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]; const seen = new Map([[key(b.currentTile), null]]); const queue = [b.currentTile];
    while (queue.length) { const at = queue.shift(); if (key(at) === key(goal)) { const steps = []; for (let k = key(at); seen.get(k); k = seen.get(k)[1]) steps.unshift(seen.get(k)[0]); b.walkPlan = { steps: room ? steps : steps.slice(0, -1), then: () => undefined }; return steps.length; }
      for (const [way, dx, dy] of ways) { const n = { x: at.x + dx, y: at.y + dy }; if (seen.has(key(n)) || n.x < 0 || n.y < 0 || (b.isBlocked(n) && key(n) !== key(goal))) continue; seen.set(key(n), [way, key(at)]); queue.push(n); } }
    return -1; })()`;
  let out = false;
  let fetched = false;
  let read = 0;
  const said = [];
  for (let at = 0; at < LONG_MS; at += 30) {
    const now = await base(`({ outside: Boolean(b.ready && !b.place.room), said: b.dialogBox.visible && b.dialogBox.isCurrentMessageComplete ? b.dialogBox.textObject.text.replace(/\\s*\\n\\s*/g, ' ') : '', rail: Boolean(b.inTheGateMs !== null || b.railGate?.swing === 1) })`);
    if (now.outside && !out) console.log(`${(at / 1000).toFixed(1)} s out of the doors`);
    out ||= now.outside;
    if (now.said && said.at(-1) !== now.said) {
      said.push(now.said);
      console.log(`${(at / 1000).toFixed(1)} s ${now.said}`);
    }
    // Walked back to the pit, a new player looks at it.
    fetched ||= await base('Boolean(b.upTheHall)');
    if (!fetched) await base(goOut);
    read = now.said ? read + 30 : 0;
    await film(30, read >= READ_MS ? { 0: 'Space' } : {});
    if (read >= READ_MS) read = 0;
  }
  console.log(`they are ${JSON.stringify(await base('({ room: b.place.room?.room.id ?? null, at: b.currentTile, gateOpen: b.railGate ? Number(b.railGate.swing.toFixed(2)) : null })'))}`);
  console.log(out ? 'FAIL: let out before there was anything out there for them' : fetched ? 'PASS: walked back to the pit' : 'FAIL: neither let out nor walked back');
  const told = said.some((line) => line.includes(`${first} first!`));
  console.log(told ? `PASS: told that ${first} comes first` : `FAIL: nobody said that ${first} comes first`);
  if (out || !fetched || !told) process.exitCode = 1;
};

export default headsOut({}, 'The PIDGEY');
