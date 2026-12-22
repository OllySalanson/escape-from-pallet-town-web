// The jump, from the press at the pit's edge to standing in the valley.
// `RAIDS=0` is a save's very first, `DIVES=3` one that has had its whole dives and gets
// the short one, `MISSIONS=n` how much of the vale is out of the cloud, `LANDING=<id>` which
// way in, `HOUR=day|dusk|night` the sky, `PRESS=<ms>:<key>` a press on the way down,
// `TEAM=eevee:10,pidgey:7` who jumps with them, `WAITS=<ms>` how long they stand there first,
// `HUNTER=1` puts a hunter by the landing who sees the player as they stand up from it, and
// `LEFT=<across>,<down>` has what the last raid lost lying that many tiles from the landing.
import { SAVE_KEY, atTheEdge } from '../../deploy.mjs';

const { RAIDS = '3', DIVES = '0', MISSIONS = '3', LANDING, HOUR = 'day', PRESS = '', TEAM = 'pidgey:7', WAITS = '300', HUNTER = '', LEFT = '', LASTS = '6900' } = process.env;
const AT_THE_EDGE = 'at the edge';
export default async ({ page, GAME, deploy, press, world, film }) => {
  // The driver's own way there, up to the press that jumps.
  const upToTheEdge = async (code, after) => {
    if (code === 'Space' && (await page.evaluate(atTheEdge))) throw new Error(AT_THE_EDGE);
    return press(code, after);
  };
  const played = Number(RAIDS) > 0 ? { raids: Number(RAIDS), missions: Number(MISSIONS), level: 8, team: TEAM.split(',') } : {};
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
    // The hour is the raid's own from the start of it, before anything of it is lit.
    const create = w.create.bind(w);
    w.create = (data) => {
      const plan = data?.runSession?.plan;
      if (plan) Object.assign(plan, { night: ${JSON.stringify(HOUR)} === 'night', conditions: { ...plan.conditions, hour: ${JSON.stringify(HOUR)} } });
      const [across, down] = ${JSON.stringify(LEFT)}.split(',').map(Number);
      if (plan && ${LEFT !== ''}) data.runSession.lostHaul = { mapId: plan.insertion.mapId, position: { x: plan.insertion.position.x + across, y: plan.insertion.position.y + down }, items: [{ itemId: 'nugget', quantity: 1 }], pokemon: [] };
      return create(data);
    };
    const timed = (name, keep) => { const was = w[name]?.bind(w); if (was) w[name] = (...args) => { const from = performance.now(); const back = was(...args); keep(performance.now() - from, args); return back; }; };
    timed('openTheDive', (ms) => { cost.made = ms; });
    timed('drawTheDive', (ms, [arrival]) => { if (arrival.dive) cost.frames.push(ms); });
  })()`);
  // Out, on the nearest open ground along a row or a column, and looking straight at the landing.
  const seenByAHunter = () => world(`(() => {
    const pack = w.hunterPackHere(); const { x, y } = w.currentTile;
    for (const far of [6, 5, 4]) for (const [dx, dy, facing] of [[-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down'], [0, 1, 'up']]) {
      if (Array.from({ length: far }, (_, step) => ({ x: x + dx * (step + 1), y: y + dy * (step + 1) })).some((tile) => w.isBlocked(tile))) continue;
      pack.cameOut = true; Object.assign(pack.hunters[0], { mode: 'patrol', position: { x: x + dx * far, y: y + dy * far }, facing, timerMs: 9e6, from: undefined }); w.drawHunterPack();
      return 1;
    }
    throw new Error('dive: no open ground for a hunter');
  })()`);
  const [at, key] = PRESS.split(':');
  await film(Number(LASTS), { [WAITS]: 'Space', ...(HUNTER ? { [Number(WAITS) + 5400]: seenByAHunter } : {}), ...(key ? { [at]: key } : {}) });
  console.log(await page.evaluate(`(() => { const { made, frames: [first, ...frames] } = window.__dive; const sorted = [...frames].sort((a, b) => a - b); return 'as the raid opens: stood up in ' + Math.round(made) + ' ms, first frame ' + Math.round(first ?? 0) + ' ms; then ' + sorted.length + ' frames, middle ' + (sorted[sorted.length >> 1] ?? 0).toFixed(1) + ' ms, slowest ' + (sorted.at(-1) ?? 0).toFixed(1) + ' ms'; })()`));
};
