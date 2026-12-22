import { SAVE_KEY, atTheEdge, edgeShows } from '../../deploy.mjs';

// What Olly did, 22 Dec 2026: the BOLTHOLE KEY brought home for real and the house
// gone into, and then not to OAK, who has OAK'S PARCEL to ask for, but straight to
// THE RAID ARENA and over the edge. Films it from coming out of the house to the
// valley, and fails if anybody was sent for the parcel without being asked for it.
const PARCEL = 'oaks-parcel';
/** How long a finished box is looked at before the press that reads it. */
const READ_MS = 900;
/** What the harbour is doing, and whether it only waits for a press. */
const NOW = `(() => {
  const g = GAME; const up = (key) => g.scene.isActive(key) || g.scene.isPaused(key); const b = g.scene.getScene('base');
  if (up('extraction')) { const c = document.querySelector('[data-continue]'); return { what: 'the result', waits: Boolean(c && !c.disabled && !g.scene.getScene('extraction').leaving) }; }
  if (!g.scene.isActive('base') || !b.ready || b.leaving) return { what: 'a door' };
  if (b.dialogBox.visible) return { what: 'words', said: b.dialogBox.textObject.text.replace(/\\s*\\n\\s*/g, ' '), waits: b.dialogBox.isCurrentMessageComplete };
  if (b.edge || b.arenaPanel || b.jump) return { what: 'the edge' };
  if (b.watchingABeat || b.escort || b.escortDue || b.targetTile || b.walkPlan || b.cloudLook || b.homecomingHeld || b.rivalAtTheRail) return { what: 'a beat' };
  return { what: 'free', place: b.place.room?.room?.id ?? 'the yard' };
})()`;

export default async ({ page, GAME, press, until, wait, sceneIs, deploy, world, film }) => {
  const now = () => page.evaluate(NOW.replace('GAME', GAME));
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  const parcel = () => page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}')).raidProgress.errands.find((each) => each.id === '${PARCEL}') ?? null`);
  /** Sets them walking to the nearest of these tiles, a door or a gate that opens as they come among them. */
  const walkTo = (goals) =>
    base(`(() => { const goals = ${goals}; const key = (p) => p.x + ',' + p.y; const ways = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
      const seen = new Map([[key(b.currentTile), null]]); const queue = [b.currentTile];
      while (queue.length) { const at = queue.shift(); if (goals.some((goal) => key(goal) === key(at))) { const steps = []; for (let k = key(at); seen.get(k); k = seen.get(k)[1]) steps.unshift(seen.get(k)[0]); if (steps.length) b.walkPlan = { steps, then: () => undefined }; return steps.length; }
        for (const [way, dx, dy] of ways) { const n = { x: at.x + dx, y: at.y + dy }; if (seen.has(key(n)) || n.x < 0 || n.y < 0 || (b.isBlocked(n) && !goals.some((goal) => key(goal) === key(n)))) continue; seen.set(key(n), [way, key(at)]); queue.push(n); } }
      return -1; })()`);

  await deploy({ starter: 'Charmander', level: 12, missions: 1, raids: 1, errands: ['bolthole-key'], told: ['replay'] });
  await wait(1500);
  for (let i = 0; i < 40 && (await world('Boolean(w.dialogBox?.visible)')); i += 1) await press('Space', 300);
  await world(`(() => { w.bag.add('bolthole-key', 1); const points = w.extractionPointsForCurrentMap(); w.extractThrough(points.find((p) => w.isExtractionOpen(p)) ?? points[0]); return true; })()`);
  // Home, OAK's walk to the POLICEMAN and on to the house, everything read, to the door he sends them in at.
  let home = false;
  for (let i = 0; i < 1500 && !home; i += 1) {
    const at = await now();
    if (at.waits) await press('Space', 100);
    else await wait(100);
    home = at.what === 'free' && at.place === 'the yard' && (await base('Boolean(b.oakAtTheHouseDoor)'));
  }
  if (!home) throw new Error('never sent in at THE BOLTHOLE');
  await base(`(b.walkPlan = { steps: ['up'], then: () => undefined }, true)`);
  await until(`${sceneIs('base')} && ${GAME}.scene.getScene('base').ready && ${GAME}.scene.getScene('base').place.room?.room.id === 'bolthole'`, 'the house');
  await wait(1200);
  for (let i = 0; i < 20 && (await base('b.dialogBox.visible')); i += 1) await press('Space', 300);
  console.log('in the house, and the parcel is', JSON.stringify(await parcel()));

  // --- Out of the house, and to THE RAID ARENA ----------------------------------
  const said = [];
  let read = 0;
  let at = 0;
  const roll = async (keys = {}) => {
    await film(30, keys);
    at += 30;
  };
  /** Everything said read as a person reads it, and `go` whenever they have their feet, until `there`. */
  const untilThere = async (go, there, what, most = 60_000) => {
    for (const from = at; at - from < most; ) {
      if (await page.evaluate(there)) return;
      const seen = await now();
      if (seen.said && !said.some((line) => line.startsWith(seen.said)) && seen.waits) {
        said.push(seen.said);
        console.log(`${(at / 1000).toFixed(1)} s ${seen.said}`);
      }
      read = seen.waits ? read + 30 : 0;
      if (seen.what === 'free') await go(seen);
      await roll(read >= READ_MS ? { 0: 'Space' } : {});
      if (read >= READ_MS) read = 0;
    }
    throw new Error(`never saw ${what}`);
  };
  const room = `${GAME}.scene.getScene('base').place.room?.room.id`;
  await untilThere(async () => { if ((await walkTo('[b.place.room.room.mat]')) === 0) await base(`(b.walkPlan = { steps: ['down'], then: () => undefined }, true)`); }, `${sceneIs('base')} && ${GAME}.scene.getScene('base').ready && ${room} === undefined`, 'the street');
  await untilThere(() => walkTo(`b.doors.find((door) => door.id === 'raid-arena').tiles`), `${sceneIs('base')} && ${GAME}.scene.getScene('base').ready && ${room} === 'raid-arena'`, "THE RAID ARENA's hall");
  console.log(`${(at / 1000).toFixed(1)} s in the hall; ${JSON.stringify(await base('b.savedGame.raidProgress.errands.filter((each) => each.status === "started")'))}`);
  // Up the runner to the gate, and a press at the rail.
  const head = 'b.arenaRim.filter((tile) => tile.x === b.place.room.room.mat.x).sort((one, other) => other.y - one.y).slice(0, 1)';
  await untilThere(async () => { if ((await walkTo(head)) === 0) await roll({ 0: 'Space' }); }, atTheEdge, 'the edge');
  const edge = await page.evaluate(edgeShows);
  const asked = await parcel();
  console.log(`${(at / 1000).toFixed(1)} s at the edge: ${JSON.stringify(edge)}`);
  await film(1500);
  await film(3000, { 0: 'Space' });
  for (let i = 0; i < 300 && !((await page.evaluate(sceneIs('world'))) && (await world('!w.arrival'))); i += 1) await roll();
  await film(3600);
  console.log(`in the valley: ${JSON.stringify(await world(`({ laid: Object.values(w.runSession.plan.loot).flat().filter((each) => each.id.startsWith('errand-')).map((each) => each.itemId), sentFor: w.runSession.plan.guidedMission?.errandId ?? null })`))}`);
  console.log(asked?.told ? 'PASS: OAK had asked for it' : "FAIL: sent for OAK'S PARCEL, and OAK never asked");
  if (!asked?.told) process.exitCode = 1;
};
