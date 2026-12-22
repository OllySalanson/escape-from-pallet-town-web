// Walking down the ferry pier and off the end of it, which is sitting down on it.
// `SKY=day|dusk|night` is the hour, `TEAM=pidgey,rattata` who else sits, `PRESS=<ms>:<key>`
// what gets them up, and `WAITS=1` is standing there doing nothing until they sit themselves.
import { SAVE_KEY, WHOLE_HARBOUR } from '../../deploy.mjs';

const { SKY = 'dusk', TEAM = 'pidgey', PRESS = '6200:Space', WAITS = '', LASTS = '7600' } = process.env;
// The pier is under the portal's cloud until the last bank of it lifts, so it is a save with the harbour awake.
const PIER = { x: 28, y: 48 };
export default async ({ page, GAME, world, until, sceneIs, wait, press, film, deploy }) => {
  const base = (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('base'); return ${expression}; })()`);
  await deploy({ raids: 3, missions: 6, level: 8, starter: 'Charmander', team: TEAM.split(',').filter(Boolean).map((each) => `${each}:7`) });
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); save.raidProgress = ${WHOLE_HARBOUR}(save.raidProgress); localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  // The harbour keeps the player's own clock, so theirs says the hour too.
  const hour = { day: 13, dusk: 19, night: 22 }[SKY];
  await page.evaluate(`(() => { const D = Date; const shift = (${hour} - new D().getHours()) * 3600000; window.Date = class extends D { constructor(...a) { if (a.length === 0) super(D.now() + shift); else super(...a); } static now() { return D.now() + shift; } }; })()`);
  await world(`(w.scene.start('base', {}), 1)`);
  await wait(1500);
  await until(`${sceneIs('base')} && ${GAME}.scene.getScene('base').ready`, 'the harbour');
  // Whatever is said about the raid walked out of is read first.
  for (let guard = 0; guard < 20 && (await base('b.dialogBox?.visible === true')); guard += 1) await press('Space', 400);
  await base(`(() => { const off = b.player.y - b.currentTile.y * 16; b.currentTile = ${JSON.stringify(PIER)}; b.targetTile = null; b.setPlayerPosition(${PIER.x} * 16, ${PIER.y} * 16 + off); b.partner?.standAt({ tile: { x: ${PIER.x}, y: ${PIER.y - 1} }, facing: 'down', out: true }); b.cameras.main.centerOn(${PIER.x} * 16 + 8, ${PIER.y} * 16 + 8); return 1; })()`);
  await wait(1200);
  if (await base('b.dialogBox?.visible === true')) throw new Error('dock: somebody is talking over the pier');
  await page.evaluate(`(() => {
    const b = ${GAME}.scene.getScene('base');
    const cost = (window.__dock = { made: 0, frames: [] });
    const sits = b.sitsOnThePier?.bind(b);
    if (sits) b.sitsOnThePier = (...args) => { const from = performance.now(); const sat = sits(...args); if (sat) { cost.made = performance.now() - from; const update = b.dock.update.bind(b.dock); b.dock.update = () => { const at = performance.now(); const more = update(); cost.frames.push(performance.now() - at); return more; }; } return sat; };
  })()`);
  const [at, key] = PRESS.split(':');
  // Three steps and the push; or let go on the last plank, and wait.
  await film(Number(LASTS), { 300: '+ArrowDown', [WAITS ? 780 : 1300]: '-ArrowDown', [at]: key });
  console.log(await page.evaluate(`(() => { const { made, frames } = window.__dock; const sorted = [...frames].sort((a, b) => a - b); return 'stood up in ' + Math.round(made) + ' ms, ' + sorted.length + ' frames, middle ' + (sorted[sorted.length >> 1] ?? 0).toFixed(1) + ' ms, slowest ' + (sorted.at(-1) ?? 0).toFixed(1) + ' ms (frame ' + frames.indexOf(sorted.at(-1)) + ')'; })()`), JSON.stringify(await base('({ at: b.currentTile, sat: Boolean(b.dock) })')));
};
