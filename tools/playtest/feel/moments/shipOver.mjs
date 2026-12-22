// TEAM PLANET's ship going over a raid: it is made due, and does the rest itself.
// `SHIPS=3` is a save that has had its long ones, `PIECES=0..14` how much of the town has
// come home (and so is gone from its ring), `HOUR=day|dusk|night` the raid's sky, `AT=x,y`
// where the player stands and `PRESS=<ms>:<key>` a press while it plays.
import { SAVE_KEY } from '../../deploy.mjs';

const { SHIPS = '0', PIECES = '3', AT = '96,170', HOUR = '', PRESS = '', LASTS = '4600' } = process.env;
const [x, y] = AT.split(',').map(Number);
export default async ({ page, deploy, world, until, sceneIs, wait, film }) => {
  await deploy({ raids: 3, missions: 2, level: 8, starter: 'Charmander' });
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); Object.assign(save.raidProgress, { cloudEarned: ${Number(PIECES)}, cloudLifted: ${Number(PIECES)}, momentsSeen: { ...save.raidProgress.momentsSeen, ship: ${Number(SHIPS)} } }); localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await world(`(() => {
    const { plan } = w.runSession;
    w.runSession.shipAtMs = null;
    if (${JSON.stringify(HOUR)}) Object.assign(plan, { night: ${JSON.stringify(HOUR)} === 'night', conditions: { ...plan.conditions, hour: ${JSON.stringify(HOUR)} } });
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: { x: ${x}, y: ${y} }, facing: 'up' } });
    return 1; })()`);
  await wait(1200);
  await until(sceneIs('world'), 'the square');
  await page.evaluate(`(() => {
    const w = window.__escapeFromPalletTownGame__.scene.getScene('world');
    // The camera has had its rest since the landing.
    w.lookedUpMs = -1e6;
    const cost = (window.__ship = { made: 0, frames: [] });
    const look = w.lookUpAtTheirShip?.bind(w);
    if (look) w.lookUpAtTheirShip = () => { const from = performance.now(); look(); if (w.moment) { cost.made = performance.now() - from; const update = w.moment.update.bind(w.moment); w.moment.update = () => { const at = performance.now(); const more = update(); cost.frames.push(performance.now() - at); return more; }; } };
  })()`);
  const [at, key] = PRESS.split(':');
  await film(Number(LASTS), { 600: () => world('((w.runSession.shipAtMs = 0), 1)'), ...(key ? { [at]: key } : {}) });
  console.log(await page.evaluate(`(() => { const { made, frames } = window.__ship; const sorted = [...frames].sort((a, b) => a - b); return 'stood up in ' + Math.round(made) + ' ms, ' + sorted.length + ' frames, middle ' + (sorted[sorted.length >> 1] ?? 0).toFixed(1) + ' ms, slowest ' + (sorted.at(-1) ?? 0).toFixed(1) + ' ms (frame ' + frames.indexOf(sorted.at(-1)) + ')'; })()`));
};
