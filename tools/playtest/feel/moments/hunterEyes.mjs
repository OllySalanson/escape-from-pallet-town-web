// The raid's first hunter seeing you, out in the open: they are put on their patch a few
// tiles off, looking your way, and do the rest themselves. `LOOKS=3` is a save that has
// had its long ones, `HOUR=day|dusk|night` the raid's sky, `FROM=x,y` where they stand and
// `FACING` which way they look, `PRESS=<ms>:<key>` a press while it plays. `WHO=lorelei` is
// which hunter it is, for one with a way in of their own (`moments/hunterEntrance.ts`), and
// `MET=1` a save they have already had it in: `FROM=74,158 STROLLS=1` then has them come
// near from off the screen.
import { SAVE_KEY } from '../../deploy.mjs';

const { LOOKS = '0', AT = '88,158', FROM = '81,158', FACING = 'right', HOUR = '', PRESS = '', LASTS = '4200', WHO = '', MET = '', STROLLS = '' } = process.env;
const spot = (text) => { const [x, y] = text.split(',').map(Number); return { x, y }; };
export default async ({ page, deploy, world, until, sceneIs, wait, film }) => {
  await deploy({ raids: 3, missions: 2, level: 8, starter: 'Charmander' });
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); save.raidProgress.momentsSeen = { ...save.raidProgress.momentsSeen, eyes: ${Number(LOOKS)}, ${WHO && MET ? `${WHO}: 1` : ''} }; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await world(`(() => {
    const { plan } = w.runSession;
    if (${JSON.stringify(HOUR)}) Object.assign(plan, { night: ${JSON.stringify(HOUR)} === 'night', conditions: { ...plan.conditions, hour: ${JSON.stringify(HOUR)} } });
    const { returnLocation, ...rest } = w.raidCarriage();
    w.scene.start('world', { ...rest, returnLocation: { mapId: w.currentMap.id, position: ${JSON.stringify(spot(AT))}, facing: 'left' } });
    return 1; })()`);
  await wait(1200);
  await until(sceneIs('world'), 'the square');
  // Out, on their patch, and not looking yet: the film turns them round.
  await world(`(() => {
    const pack = w.hunterPackHere(); const hunter = pack.hunters[0];
    // Nobody else about, and it is who it is asked to be.
    if (${JSON.stringify(WHO)}) { pack.hunters.splice(1); hunter.rivalId = ${JSON.stringify(WHO)}; }
    pack.cameOut = true; Object.assign(hunter, { mode: 'patrol', position: ${JSON.stringify(spot(FROM))}, facing: 'up', timerMs: 9e6, from: undefined }); w.drawHunterPack(); return 1; })()`);
  await page.evaluate(`(() => {
    const w = window.__escapeFromPalletTownGame__.scene.getScene('world');
    // The camera has had its rest since the landing.
    w.lookedUpMs = -1e6;
    const cost = (window.__eyes = { made: 0, frames: [] });
    const look = w.lookThroughTheirEyes?.bind(w);
    if (look) w.lookThroughTheirEyes = () => { const from = performance.now(); look(); cost.made += performance.now() - from; if (w.moment) { const update = w.moment.update.bind(w.moment); w.moment.update = () => { const at = performance.now(); const more = update(); cost.frames.push(performance.now() - at); return more; }; } };
  })()`);
  const [at, key] = PRESS.split(':');
  // Along the row, towards you.
  const { x: from, y } = spot(FROM);
  const strolls = Array.from({ length: Math.max(0, spot(AT).x - from - 2) }, (_, step) => ({ x: from + step + 1, y }));
  await film(Number(LASTS), { 600: () => world(`(Object.assign(w.hunterPackHere().hunters[0], { facing: ${JSON.stringify(FACING)}, timerMs: 0 }${STROLLS ? `, { path: ${JSON.stringify(strolls)} }` : ''}), 1)`), ...(key ? { [at]: key } : {}) });
  console.log(await page.evaluate(`(() => { const { made, frames } = window.__eyes; const sorted = [...frames].sort((a, b) => a - b); return 'stood up in ' + Math.round(made) + ' ms, ' + sorted.length + ' frames, middle ' + (sorted[sorted.length >> 1] ?? 0).toFixed(1) + ' ms, slowest ' + (sorted.at(-1) ?? 0).toFixed(1) + ' ms'; })()`), await world('JSON.stringify({ looked: w.runSession.hunterLooked === true, mode: w.hunterPackHere().hunters[0].mode })'));
};
