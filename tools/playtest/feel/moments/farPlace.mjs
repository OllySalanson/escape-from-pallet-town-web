// Coming to a far place for the first time, and walking on into it. `PLACE` is which:
// frostreef, ember-isle, lost-garden, moor-chapel or stormcrown. `SEEN=1` is a save that
// has been there before, `HOUR=day|dusk|night` the raid's sky.
import { SAVE_KEY } from '../../deploy.mjs';

const { PLACE = 'frostreef', SEEN = '', HOUR = '', LASTS = '5400' } = process.env;
/** Where they come to it, which way they are going, and for how long there is ground that way. */
const COMES = {
  frostreef: { x: 353, y: 330, walk: 'down' },
  'ember-isle': { x: 50, y: 341, walk: 'left' },
  'lost-garden': { x: 346, y: 92, walk: 'right' },
  'moor-chapel': { x: 47, y: 84, walk: 'left' },
  stormcrown: { x: 150, y: 40, walk: 'left' },
};
const KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

export default async ({ page, deploy, world, press, wait, until, film, sceneIs }) => {
  await deploy({ raids: 12, missions: 9, level: 24, starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  const { x, y, walk } = COMES[PLACE];
  /** Whether the save has been there. */
  const been = (seen) => page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); save.raidProgress.momentsSeen = { ...save.raidProgress.momentsSeen, '${PLACE}': ${seen ? 1 : 0} }; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await been(true);
  // The nearest ground to that spot with the most room to walk the way they are going.
  const from = await world(`(() => {
    const step = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }['${walk}'];
    const room = (x, y) => { let n = 0; while (n < 9 && !w.isBlocked({ x: x + step[0] * n, y: y + step[1] * n })) n += 1; return n; };
    let best = null;
    for (let dy = -9; dy <= 9; dy += 1) for (let dx = -9; dx <= 9; dx += 1) {
      const at = { x: ${x} + dx, y: ${y} + dy };
      const score = room(at.x, at.y) * 4 - Math.hypot(dx, dy);
      if (room(at.x, at.y) > 0 && (!best || score > best.score)) best = { at, score };
    }
    const { plan } = w.runSession;
    if ('${HOUR}') Object.assign(plan, { night: '${HOUR}' === 'night', conditions: { ...plan.conditions, hour: '${HOUR}' } });
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: best.at, facing: '${walk}' } });
    return best.at;
  })()`);
  if (!from) throw new Error(`farPlace: nowhere to stand in ${PLACE}`);
  await until(sceneIs('world'), PLACE);
  await wait(400);
  // Put down there it is all about them already; the film is of coming to it.
  await been(Boolean(SEEN));
  await world(`(() => { w.farAir?.graphics.clear(); w.farAir = undefined; w.farHere = null; w.farTile = ''; w.arrivedFromBattle = false; w.districtId = null; return 1; })()`);
  await film(Number(LASTS), { 2100: `+${KEYS[walk]}`, 4500: `-${KEYS[walk]}` });
};
