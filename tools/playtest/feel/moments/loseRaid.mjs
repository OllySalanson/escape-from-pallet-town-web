// A raid lost, from the blow that does it (or the clock's last second) to the losing
// card, answered. `CAUSE=fight|clock`, `RISES=2` a save that has had its whole ones and
// gets the short one, `FOUND=0` a raid that found nothing to leave behind, `KEPT=things`
// a Potion and Poké Balls safe in THE LOCKER rather than a friend on their cap, `HOUR=day|dusk|night` the sky, `PRESS=<ms>:<key>` a press on the way.
import { SAVE_KEY } from '../../deploy.mjs';

const { CAUSE = 'fight', RISES = '0', FOUND = '1', KEPT = '', HOUR = 'day', PRESS = '', LASTS = '6000' } = process.env;
export default async ({ page, GAME, deploy, press, world, battle, until, wait, fight, film }) => {
  await deploy({ raids: 3, missions: 3, level: 8, team: ['pidgey:7'], starter: 'Charmander' });
  for (let i = 0; i < 12 && (await world('w.dialogBox.visible')); i += 1) await press('Space', 250);
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}')); save.raidProgress.momentsSeen = { dive: 3, rise: ${Number(RISES)} }; localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  await world(`(() => {
    const { plan, manager, secureSlot } = w.runSession;
    Object.assign(plan, { night: ${JSON.stringify(HOUR)} === 'night', conditions: { ...plan.conditions, hour: ${JSON.stringify(HOUR)} } });
    if (${FOUND === '1'}) { w.bag.add('nugget', 1); w.bag.add('oran-berry', 2); }
    if (${KEPT === 'things'}) {
      const items = [{ itemId: 'potion', quantity: 1 }, { itemId: 'poke-ball', quantity: 2 }];
      Object.assign(secureSlot, { pokemon: [], items });
      manager.secureSlotValue = { ...manager.secureSlotValue, pokemon: [], items };
    }
    w.lookedUpMs = 1e9;
    return 1;
  })()`);
  const scene = CAUSE === 'clock' ? 'world' : 'battle';
  // What standing the place up costs, in the frame it is done in, and then each frame of the rise.
  const timed = () => page.evaluate(`(() => {
    const s = ${GAME}.scene.getScene('${scene}');
    const cost = (window.__rise = { made: 0, frames: [] });
    let began = 0; let had = null;
    ${GAME}.events.on('prestep', () => { began = performance.now(); });
    const update = s.sys.sceneUpdate;
    s.sys.sceneUpdate = function (...args) {
      const now = ${JSON.stringify(scene)} === 'battle' ? s.goingUp : s.moment;
      if (now && now !== had) {
        had = now;
        cost.made = performance.now() - began;
        const paint = now.update.bind(now);
        now.update = () => { const at = performance.now(); const back = paint(); cost.frames.push(performance.now() - at); return back; };
      }
      return update.apply(this, args);
    };
  })()`);
  if (CAUSE === 'clock') {
    await world(`(() => { w.runSession.manager.tick(w.runSession.manager.snapshot().remainingMs - 200); return 1; })()`);
    for (let guard = 0; guard < 400 && !(await world('w.runSession.manager.isEnraged')); guard += 1) await wait(100);
    // The grace after nought, all but its last moment, with nobody left to run in and talk over it.
    await world(`(() => { w.runSession.manager.tick(14600); return 1; })()`);
    await timed();
    for (let guard = 0; guard < 200 && !(await world('w.pendingHubTransition')); guard += 1) {
      if (await world('w.dialogBox.visible')) await press('Space', 30);
      else await wait(30);
    }
  } else {
    await fight({ speciesId: 'eevee', level: 30 }, 0.5);
    await battle(`(() => { b.party.pokemon.forEach((each, at) => { each.currentHp = at === 0 ? 1 : 0; }); b.state.player.pokemon.currentHp = 1; return 1; })()`);
    for (let guard = 0; guard < 400 && !(await battle('b.pendingHubTransition')); guard += 1) await press('Space', 100);
    await timed();
  }
  if (!(await page.evaluate(`${GAME}.scene.getScene('${scene}').pendingHubTransition`))) throw new Error('loseRaid: the raid was not lost');
  const [at, key] = PRESS.split(':');
  await film(Number(LASTS), key ? { [at]: key } : {});
  console.log(await page.evaluate(`(() => { const { made, frames: [first, ...frames] } = window.__rise; const sorted = [...frames].sort((a, b) => a - b); return 'as the raid is lost: stood up in ' + Math.round(made) + ' ms, first frame ' + Math.round(first ?? 0) + ' ms; then ' + sorted.length + ' frames, middle ' + (sorted[sorted.length >> 1] ?? 0).toFixed(1) + ' ms, slowest ' + (sorted.at(-1) ?? 0).toFixed(1) + ' ms'; })()`));
  await until(`Boolean(document.querySelector('[data-loss-stage]')) || ${GAME}.scene.isActive('base')`, 'the losing card');
};
