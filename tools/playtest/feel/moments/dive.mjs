// The jump, from the press at the pit's edge to standing in the valley.
// `RAIDS=0` is a save's very first, `DIVES=3` one that has had its whole dives and gets
// the short one, `MISSIONS=n` how much of the vale is out of the cloud, `LANDING=<id>` which
// way in, `HOUR=day|dusk|night` the sky, `PRESS=<ms>:<key>` a press on the way down.
import { SAVE_KEY, atTheEdge } from '../../deploy.mjs';

const { RAIDS = '3', DIVES = '0', MISSIONS = '3', LANDING, HOUR = 'day', PRESS = '', LASTS = '6900' } = process.env;
const AT_THE_EDGE = 'at the edge';
export default async ({ page, GAME, deploy, press, film }) => {
  // A raid keeps the hour it was started at, off the player's own clock.
  const hour = { day: 13, dusk: 19, night: 22 }[HOUR];
  await page.evaluate(`(() => { const D = Date; const shift = (${hour} - new D().getHours()) * 3600000; window.Date = class extends D { constructor(...a) { if (a.length === 0) super(D.now() + shift); else super(...a); } static now() { return D.now() + shift; } }; })()`);
  // The driver's own way there, up to the press that jumps.
  const upToTheEdge = async (code, after) => {
    if (code === 'Space' && (await page.evaluate(atTheEdge))) throw new Error(AT_THE_EDGE);
    return press(code, after);
  };
  const played = Number(RAIDS) > 0 ? { raids: Number(RAIDS), missions: Number(MISSIONS), level: 8, team: ['pidgey:7'] } : {};
  await deploy({ ...played, ...(LANDING ? { insertion: LANDING } : {}), starter: 'Charmander', press: upToTheEdge }).catch((error) => {
    if (error.message !== AT_THE_EDGE) throw error;
  });
  if (Number(DIVES) > 0) {
    await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); save.raidProgress.momentsSeen = { dive: ${Number(DIVES)} }; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  }
  // What standing the valley up costs, once, as the raid opens, and then each frame of the fall.
  await page.evaluate(`(() => {
    const w = ${GAME}.scene.getScene('world');
    const cost = (window.__dive = { made: 0, frames: [] });
    const timed = (name, keep) => { const was = w[name]?.bind(w); if (was) w[name] = (...args) => { const from = performance.now(); const back = was(...args); keep(performance.now() - from, args); return back; }; };
    timed('openTheDive', (ms) => { cost.made = ms; });
    timed('drawTheDive', (ms, [arrival]) => { if (arrival.dive) cost.frames.push(ms); });
  })()`);
  const [at, key] = PRESS.split(':');
  await film(Number(LASTS), { 300: 'Space', ...(key ? { [at]: key } : {}) });
  console.log(await page.evaluate(`(() => { const { made, frames: [first, ...frames] } = window.__dive; const sorted = [...frames].sort((a, b) => a - b); return 'as the raid opens: stood up in ' + Math.round(made) + ' ms, first frame ' + Math.round(first ?? 0) + ' ms; then ' + sorted.length + ' frames, middle ' + (sorted[sorted.length >> 1] ?? 0).toFixed(1) + ' ms, slowest ' + (sorted.at(-1) ?? 0).toFixed(1) + ' ms'; })()`));
};
