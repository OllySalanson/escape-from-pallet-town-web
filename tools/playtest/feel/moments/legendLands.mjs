// A legendary bird coming down on to its perch with the player near it.
// `BIRD=moltres|articuno` which, `BIRDS=3` is a save that has had its long ones,
// `HOUR=day|dusk|night` the raid's sky, `AT=x,y` where the player stands, `FACING` which
// way they look, `PRESS=<ms>:<key>` a press while it plays and `SHIP=1` has TEAM PLANET's
// ship due over them at the same moment.
import { SAVE_KEY } from '../../deploy.mjs';

const { BIRD = 'moltres', BIRDS = '0', HOUR = '', PRESS = '', SHIP = '', LASTS = '4600' } = process.env;
const FROM = { moltres: { at: '32,363', facing: 'up' }, articuno: { at: '360,364', facing: 'right' } }[BIRD];
const { AT = FROM.at, FACING = FROM.facing } = process.env;
const [x, y] = AT.split(',').map(Number);
export default async ({ page, deploy, world, until, sceneIs, wait, film }) => {
  await deploy({ raids: 8, missions: 6, level: 30, starter: 'Charmander' });
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); save.raidProgress.momentsSeen = { ...save.raidProgress.momentsSeen, bird: ${Number(BIRDS)} }; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  // Out of its reach until the film is running: what it does is asked for every frame.
  await world(`(() => {
    const { plan } = w.runSession;
    w.runSession.shipAtMs = null;
    delete plan.omen;
    if (${JSON.stringify(HOUR)}) Object.assign(plan, { night: ${JSON.stringify(HOUR)} === 'night', conditions: { ...plan.conditions, hour: ${JSON.stringify(HOUR)} } });
    window.__bird = { made: 0, frames: [], held: true };
    const bring = Object.getPrototypeOf(w).bringTheBirdDown;
    if (bring) w.bringTheBirdDown = function () {
      if (window.__bird.held) return;
      const from = performance.now();
      bring.call(this);
      if (!this.moment) return;
      window.__bird.made = performance.now() - from;
      const update = this.moment.update.bind(this.moment);
      this.moment.update = () => { const at = performance.now(); const more = update(); window.__bird.frames.push(performance.now() - at); return more; };
    };
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: ${x}, y: ${y} }, facing: ${JSON.stringify(FACING)} } });
    return 1; })()`);
  await wait(1200);
  await until(sceneIs('world'), 'the perch');
  const [at, key] = PRESS.split(':');
  await film(Number(LASTS), { 600: () => world(`((${SHIP ? 'Object.assign(w, { lookedUpMs: -1e6 }).runSession.shipAtMs = 0, ' : ''}window.__bird.held = false), 1)`), ...(key ? { [at]: key } : {}) });
  console.log(await page.evaluate(`(() => { const { made, frames } = window.__bird; const sorted = [...frames].sort((a, b) => a - b); return 'stood up in ' + Math.round(made) + ' ms, ' + sorted.length + ' frames, middle ' + (sorted[sorted.length >> 1] ?? 0).toFixed(1) + ' ms, slowest ' + (sorted.at(-1) ?? 0).toFixed(1) + ' ms (frame ' + frames.indexOf(sorted.at(-1)) + ')'; })()`));
};
