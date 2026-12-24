// A rod cast into the water, and what takes it, until the fight begins.
// `FACE=up|down|left|right` is the way the water is, `FAR=1` a pool one tile wide,
// `BITES=0` nothing takes it, `SLOT=0.95` something rarer does, `ROD=old-rod` the other rod,
// `CUTS_IN=1500` is a line that arrives unasked that long after the cast, and `BIKE=1` is from the saddle.
const { FACE = 'right', ROD = 'good-rod' } = process.env;
const FAR = Number(process.env.FAR ?? 3);
const BITES = process.env.BITES !== '0';
const SLOT = Number(process.env.SLOT ?? 0);
const CUTS_IN = Number(process.env.CUTS_IN ?? 0);

export default async ({ page, deploy, world, press, wait, until, film, sceneIs }) => {
  // One raid for both sides of the picture.
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: 'crypto.getRandomValues = (into) => into.fill(7);' });
  await deploy({ raids: 7, missions: 6, level: 16, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  await wait(300);
  const bank = await world(`(() => {
    const map = w.currentMap, c = w.collisionData;
    const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }['${FACE}'];
    const water = (x, y) => map.terrain[y]?.[x] === 'water' && c[y]?.[x] === true;
    const free = (x, y) => c[y]?.[x] === false && !map.tallGrass[y]?.[x];
    const here = w.currentTile;
    let best = null;
    for (let y = 0; y < map.height; y += 1) for (let x = 0; x < map.width; x += 1) {
      // Room to stand and for the one at their heel, and that much open water in front, no wider than asked for.
      if (!free(x, y) || !free(x - dx, y - dy)) continue;
      if (!Array.from({ length: ${FAR} }, (_each, step) => water(x + dx * (step + 1), y + dy * (step + 1))).every(Boolean)) continue;
      if (${FAR} < 3 ? water(x + dx * ${FAR + 1}, y + dy * ${FAR + 1}) : !water(x + dx * 4 + dy, y + dy * 4 + dx)) continue;
      const away = Math.abs(x - here.x) + Math.abs(y - here.y);
      if (!best || away < best.away) best = { x, y, away };
    }
    if (!best) return null;
    w.bag.add('${ROD}', 1);
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: map.id, position: { x: best.x, y: best.y }, facing: '${FACE}' } });
    return best;
  })()`);
  if (!bank) throw new Error('cast: no such water on this map');
  await until(sceneIs('world'), 'the raid again');
  await wait(900);
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 200);
  if (process.env.BIKE === '1') await world(`(w.bag.add('bicycle', 1), w.setRiding(true), true)`);
  // The same cast and the same thing on the end of it every time: four dots, and what SLOT of the water's table is.
  await world(`(() => {
    const given = (name, draws) => {
      const real = w[name].bind(w);
      w[name] = (...args) => {
        const rng = w.runSession.rng, next = rng.next, left = [...draws];
        rng.next = () => (left.length > 0 ? left.shift() : next.call(rng));
        try { return real(...args); } finally { rng.next = next; }
      };
    };
    given('tryFishAt', [0, ${BITES ? 0.1 : 0.9}]);
    given('advanceFishing', [0, ${SLOT}, 0.5]);
    return true;
  })()`);
  if (CUTS_IN) {
    await film(300 + CUTS_IN, { 300: 'Space' });
    await world(`(w.interrupt(['Something moved in the trees.']), true)`);
    await film(1500);
    return;
  }
  // Cast, answered two and a half seconds on, and its line read past.
  // With nothing on it one press reads the line, and a second would cast again.
  await film(BITES ? 7800 : 5200, BITES ? { 300: 'Space', 6000: 'Space', 6030: 'Space' } : { 300: 'Space', 4500: 'Space' });
  if (BITES && !(await world('w.pendingWildBattle === undefined'))) throw new Error('cast: the line is still up');
};
