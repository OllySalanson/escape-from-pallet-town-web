// On to the BICYCLE out of the pack, once round MILL SQUARE, and off again.
// `WHO=snorlax` is somebody else at heel. `SKIPS=1` sets off at once, before anybody is on.
const { WHO = 'charmander' } = process.env;
const SKIPS = process.env.SKIPS === '1';
const [ACROSS, DOWN] = [8, 4];

export default async ({ page, GAME, deploy, world, press, wait, until, film, sceneIs }) => {
  const isStarter = WHO === 'charmander';
  await deploy({ raids: 7, missions: 6, level: 20, starter: 'Charmander', ...(isStarter ? {} : { team: [`${WHO}:30`], lead: WHO }) });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  // The bottom left of open ground wide enough to go round, the nearest there is.
  const from = await world(`(() => {
    const open = (x, y) => w.collisionData[y]?.[x] === false && !w.isBlocked({ x, y });
    const { x: hx, y: hy } = w.currentTile;
    const seen = [];
    for (let y = hy - 12; y <= hy + 12; y += 1) for (let x = hx - 14; x <= hx + 8; x += 1) {
      let clear = true;
      for (let dy = 0; clear && dy <= ${DOWN}; dy += 1) for (let dx = -1; clear && dx <= ${ACROSS}; dx += 1) clear = open(x + dx, y - dy);
      if (clear) seen.push({ x, y, far: Math.abs(x - hx) + Math.abs(y - hy) });
    }
    const [best] = seen.sort((a, b) => a.far - b.far);
    if (!best) return null;
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: best.x, y: best.y }, facing: 'right' } });
    return best;
  })()`);
  if (!from) throw new Error('bike: nowhere to ride round');
  await until(sceneIs('world'), 'the raid again');
  await wait(900);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 200);
  if ((await world('w.partner?.species')) !== WHO) throw new Error(`bike: ${await world('w.partner?.species')} is at heel`);
  await world(`(w.bag.add('bicycle', 1), true)`);
  const toTheBicycle = async () => {
    await press('KeyB', 400);
    await until(sceneIs('bag'), 'the pack');
    await wait(500);
    await page.evaluate(`(document.querySelector('[data-item="bicycle"]').focus(), true)`);
    await wait(100);
  };
  await toTheBicycle();
  if (SKIPS) {
    await film(1500, { 0: 'Enter', 90: '+ArrowRight', 840: '-ArrowRight' });
  } else {
    await film(1350, { 0: 'Enter' });
    if (!(await world('w.riding'))) throw new Error('bike: not on it');
    // A tile is 75ms: along, up, back and down, with a moment stood at each corner.
    await film(4200, {
      0: '+ArrowRight', 570: '-ArrowRight', 1020: '+ArrowUp', 1290: '-ArrowUp', 1740: '+ArrowLeft', 2310: '-ArrowLeft', 2760: '+ArrowDown', 3030: '-ArrowDown',
    });
  }
  await toTheBicycle();
  await film(1050, { 0: 'Enter' });
  if (await world('w.riding')) throw new Error('bike: still on it');
};
