// How long a mission home takes, from getting out to walking about (22 Dec
// 2026): the ride home, the result, the hall and its pit, whoever wanted the
// thing - Oak's walk out to them, or there at the rail from the fourth mission
// on - and the film of their piece of town coming back. Plays it
// for each mission asked for, twice over: once with nobody pressing anything,
// and once with SPACE going ten times a second the whole way. The seconds are
// the game's own (its loop is stepped, and its tweens with it), so a loaded
// machine only takes longer to say them.
//
// What stands still until a press is let go the moment it can be, and adds
// nothing: the result once it listens, and a box once it has said its line. What
// is watched and what is walked or said are added up apart. Fails if a mission
// home is more to watch, untouched, than --most seconds.
//
// `--to-the-edge` goes on from there to the pit's edge, by the shortest way and
// without a pause, so it is the whole of what stands between two raids; and
// fails if that is more than --most-between seconds.
//
// `--with=money:1600` brings that home as well: a raid the whole house roars at
// takes the view round to the crowd before anybody speaks. Fails if a press on
// the way home opens the jump while somebody still has the thing to take.
//
//   node tools/playtest/wayHome.mjs <test-mode build url> [--missions=1,2,6] [--most=15] [--only=untouched|mashed] [--to-the-edge [--most-between=25]] [--with=itemId[:n],..] [--shots=<folder> [--shot-every=1000]] [--device=portrait|small]
//
// `--shots` keeps a picture of every second of it, or every `--shot-every`
// milliseconds: <folder>/<mission>-<way>-<millisecond>.png.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { GAME, MISSION_LADDER, deploy, sceneIs } from './deploy.mjs';
import { DEVICES } from './phone.mjs';

const args = process.argv.slice(2);
const [base] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
if (!base) {
  throw new Error('usage: wayHome.mjs <test-mode build url> [--missions=1,2,6] [--most=15] [--only=untouched|mashed] [--to-the-edge [--most-between=25]] [--with=itemId[:n],..] [--shots=<folder> [--shot-every=1000]] [--device=portrait|small]');
}
const missions = (option('missions') ?? '1,2,6').split(',').map(Number);
const most = Number(option('most') ?? '15');
const ways = ['untouched', 'mashed'].filter((way) => !option('only') || option('only') === way);
const toTheEdge = args.includes('--to-the-edge');
const mostBetween = Number(option('most-between') ?? 'Infinity');
const alsoHome = (option('with') ?? '').split(',').filter(Boolean).map((each) => each.split(':')).map(([itemId, count]) => [itemId, Number(count ?? '1')]);
const shots = option('shots');
const shotEvery = Number(option('shot-every') ?? '1000');
const device = DEVICES[option('device')];
if (shots) mkdirSync(shots, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
// Test mode goes past the harbour's films unless it is asked for them (`src/game/dev/testMode.ts`).
url.searchParams.set('films', '');
const STEP_MS = 50;
/** As long as one way home is followed. */
const LONGEST_MS = 150_000;
/** How long nothing has to hold the player before they are walking about, rather than between two things. */
const FREE_FOR_MS = 1_500;
const WATCHED = new Set(['getting on', 'the ride home', 'the result', 'the crowd', 'the cloud off the vale', 'the map replay', 'BLUE at the rail', 'the look round', 'the film']);
const WORLD = `${GAME}.scene.getScene('world')`;
/** What the game is doing this frame, what it says, and whether it is only waiting for a press. */
const NOW = `(() => {
  const g = ${GAME}; const up = (key) => g.scene.isActive(key) || g.scene.isPaused(key); const b = g.scene.getScene('base');
  if (g.scene.isActive('film')) return { what: 'the film' };
  if (up('ride-home')) return { what: 'the ride home' };
  if (up('extraction')) { const c = document.querySelector('[data-continue]'); const s = g.scene.getScene('extraction'); return { what: s.leaving ? 'a door' : 'the result', waits: Boolean(c && !c.disabled && !s.leaving) }; }
  if (up('world')) return { what: 'getting on' };
  if (g.scene.isActive('hub') && !b.arenaPanel) return { what: "BROCK'S screen", waits: true, leave: true };
  if (!up('base') || !b.ready || b.leaving) return { what: 'a door' };
  if (b.dialogBox.visible) return { what: 'words', said: b.dialogBox.textObject.text.replace(/\\s*\\n\\s*/g, ' '), waits: b.dialogBox.isCurrentMessageComplete };
  if (b.fogLift || b.replay) return { what: b.crowdLookMs > 0 ? 'the crowd' : b.fogLift ? 'the cloud off the vale' : 'the map replay' };
  if (b.rivalAtTheRail) return { what: 'BLUE at the rail' };
  if (b.crowdLookMs > 0) return { what: 'the crowd' };
  if (b.cloudLook) return { what: 'the look round' };
  if (b.arenaPanel || b.edge) return { what: 'the jump, opened by a press' };
  if (b.railMeeting || (b.escort && b.arena)) return { what: 'whoever is at the rail' };
  if (b.brocksShow) return { what: 'BROCK shows his workshop' };
  if (b.brocksShowWaits && !b.targetTile) return { what: 'free', place: 'his doorstep' };
  if (b.watchingABeat || b.escortDue || b.targetTile) return { what: 'a walk with OAK' };
  return { what: 'free', place: b.place.room?.room?.id ?? 'the yard' };
})()`;

/** Sets a player standing with nothing holding them walking to the pit's edge: up to BROCK's bench if he is waiting there for them, in at THE RAID ARENA's door, and up to the nearest of the rail. True once they are there. */
const WALK_ON = `(() => {
  const b = ${GAME}.scene.getScene('base');
  if (!${GAME}.scene.isActive('base') || !b.ready || b.leaving || b.targetTile || b.walkPlan) return false;
  const inside = b.place.room?.room; const mat = inside?.mat;
  if (inside?.id === 'raid-arena' && b.railStandMs > 0) return true;
  const goals = b.brocksShowWaits ? [b.yardWayMark.spot] : !inside ? b.doors.find((door) => door.id === 'raid-arena').tiles : inside.id === 'raid-arena' ? b.arenaRim : [mat];
  const key = (p) => p.x + ',' + p.y; const ways = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
  const seen = new Map([[key(b.currentTile), null]]); const queue = [b.currentTile]; let end = null; let near = Infinity;
  while (queue.length) {
    const at = queue.shift(); const off = Math.min(...goals.map((goal) => Math.abs(goal.x - at.x) + Math.abs(goal.y - at.y)));
    if (off < near) { near = off; end = at; }
    for (const [way, dx, dy] of ways) { const n = { x: at.x + dx, y: at.y + dy }; if (seen.has(key(n)) || n.y < 0 || n.x < 0 || (b.isBlocked(n) && !goals.some((goal) => key(goal) === key(n)))) continue; seen.set(key(n), [way, key(at)]); queue.push(n); }
  }
  const steps = []; for (let k = key(end); seen.get(k); k = seen.get(k)[1]) steps.unshift(seen.get(k)[0]);
  if (steps.length === 0 && mat && key(mat) === key(b.currentTile) && inside.id !== 'raid-arena') steps.push('down');
  if (steps.length > 0) b.walkPlan = { steps, then: () => undefined };
  return false;
})()`;

const browser = await launchBrowser({ window: device ?? { width: 1280, height: 720 } });
const tooLong = [];
const passedBy = [];
try {
  for (const mission of missions) {
    for (const way of ways) {
      const page = await browser.openPage('about:blank');
      if (device) {
        await page.send('Emulation.setDeviceMetricsOverride', { ...device, deviceScaleFactor: 1, mobile: true });
        await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      }
      const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
      const until = async (expression, what = expression) => {
        for (let i = 0; i < 600; i += 1) {
          if (await page.evaluate(expression)) return;
          await wait(100);
        }
        throw new Error(`mission ${mission}, ${way}: never saw ${what}`);
      };
      const press = async (code) => {
        await page.keyDown(code);
        await wait(60);
        await page.keyUp(code);
      };
      const click = async (text) => {
        await until(
          `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
          `button "${text}"`,
        );
        await wait(350);
      };
      await page.send('Page.navigate', { url: url.href });
      await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
      await page.evaluate('localStorage.clear()');
      await page.send('Page.reload', {});
      const thing = MISSION_LADDER[mission - 1];
      // Out on the mission before it is home, a raid for each one before; whoever watches has had the first replay talked over, and whoever cuts them all has not.
      await deploy(page, url.href, {
        press, click, until, wait, paused: true, starter: 'Charmander', level: 12, missions: mission - 1, raids: mission - 1, errands: [thing],
        told: [...(mission > 3 ? ['stakes'] : []), ...(mission > 1 && way === 'untouched' ? ['replay'] : [])],
      });
      await until(sceneIs('world'), 'the raid');
      await wait(1500);
      for (let i = 0; i < 40 && (await page.evaluate(`Boolean(${WORLD}.dialogBox?.visible)`)); i += 1) {
        await press('Space');
        await wait(300);
      }
      // A walk for the pit to remember, the thing into the pack, and out by any way that is open.
      for (const code of await page.evaluate(`(() => {
        const w = ${WORLD}; const key = (p) => p.x + ',' + p.y; const ways = [['ArrowUp',0,-1],['ArrowDown',0,1],['ArrowLeft',-1,0],['ArrowRight',1,0]];
        const seen = new Map([[key(w.currentTile), null]]); let edge = [w.currentTile];
        for (let reach = 0; reach < 14; reach += 1) { const next = []; for (const at of edge) for (const [code, dx, dy] of ways) { const n = { x: at.x + dx, y: at.y + dy }; if (seen.has(key(n)) || w.isBlocked(n)) continue; seen.set(key(n), [code, key(at)]); next.push(n); } if (!next.length) break; edge = next; }
        const path = []; let k = key(edge[0]); while (seen.get(k)) { const [c, p] = seen.get(k); path.unshift(c); k = p; } return path; })()`)) {
        await press(code);
        await wait(260);
        for (let i = 0; i < 20 && (await page.evaluate(`Boolean(${WORLD}.dialogBox?.visible)`)); i += 1) {
          await press('Space');
          await wait(200);
        }
      }
      if (!(await page.evaluate(sceneIs('world')))) throw new Error(`mission ${mission}, ${way}: the walk ended somewhere else`);
      await page.evaluate(`(() => { const tweens = Object.getPrototypeOf(${WORLD}.tweens); tweens.getDelta = () => ${STEP_MS}; })()`);
      await page.evaluate(`(() => { const w = ${WORLD}; for (const [itemId, count] of ${JSON.stringify([[thing, 1], ...alsoHome])}) w.bag.add(itemId, count); const points = w.extractionPointsForCurrentMap(); w.extractThrough(points.find((p) => w.isExtractionOpen(p)) ?? points[0]); })()`);

      // --- Home ---------------------------------------------------------------
      const beats = [];
      let gone = 0;
      const picture = async () => {
        if (shots && gone % shotEvery === 0) await page.screenshot(join(shots, `${mission}-${way}-${String(gone).padStart(6, '0')}.png`));
        gone += STEP_MS;
      };
      let waited = 0;
      let freeFor = 0;
      let filmed = false;
      let presses = 0;
      let down = false;
      for (let ms = 0; ms < LONGEST_MS; ms += STEP_MS) {
        const now = await page.evaluate(NOW);
        const last = beats[beats.length - 1];
        // A box types itself a letter at a time, and is one thing said.
        if (last?.what === now.what && (last.said === now.said || now.said?.startsWith(last.said.trimEnd()))) Object.assign(last, { said: now.said, ms: last.ms + STEP_MS });
        else beats.push({ ...now, ms: STEP_MS });
        await picture();
        filmed ||= now.what === 'the film';
        // Over the edge with the thing still on them: whoever it is for never got a word in.
        if (!filmed && now.what === 'the jump, opened by a press') {
          passedBy.push(`mission ${mission}, ${way}`);
          break;
        }
        freeFor = now.what === 'free' ? freeFor + STEP_MS : 0;
        // SPACE still coming speaks to whoever is in front of them, so with it the first moment they could walk is the one.
        if (filmed && freeFor >= (way === 'mashed' ? STEP_MS : FREE_FOR_MS)) break;
        if (way === 'mashed') {
          await (down ? page.keyUp('Space') : page.keyDown('Space'));
          presses += down ? 0 : 1;
          down = !down;
        } else if (now.waits) {
          await page.tap('Space', 0);
          waited += 1;
        }
        await page.evaluate(`${GAME}.stepFrames(1, ${STEP_MS})`);
      }
      const jumpedPast = passedBy.includes(`mission ${mission}, ${way}`);
      if (toTheEdge && !jumpedPast) {
        beats.at(-1).ms -= freeFor;
        if (beats.at(-1).ms <= 0) beats.pop();
        const from = beats.length;
        for (let ms = 0, there = false; !there; ms += STEP_MS) {
          if (ms > 60_000) throw new Error(`mission ${mission}, ${way}: never got back to the edge`);
          const now = await page.evaluate(NOW);
          if (now.what === 'free' && (await page.evaluate(WALK_ON))) {
            there = true;
            break;
          }
          await picture();
          const what = ['free', 'a walk with OAK'].includes(now.what) ? 'the walk back to the edge' : now.what;
          const last = beats.length > from ? beats[beats.length - 1] : null;
          if (last?.what === what && (last.said === now.said || now.said?.startsWith(last.said.trimEnd()))) Object.assign(last, { said: now.said, ms: last.ms + STEP_MS });
          else beats.push({ what, said: now.said, ms: STEP_MS });
          if (await page.evaluate(sceneIs('arenaIntro'))) await page.tap('Escape', 0);
          else if (now.leave) await page.tap('Escape', 0);
          else if (now.what === 'words' && (now.waits || way === 'mashed')) await page.tap('Space', 0);
          await page.evaluate(`${GAME}.stepFrames(1, ${STEP_MS})`);
        }
        freeFor = 0;
      }
      const seconds = (ms) => `${(ms / 1000).toFixed(1)}s`;
      const watched = beats.filter((beat) => WATCHED.has(beat.what)).reduce((sum, beat) => sum + beat.ms, 0);
      const whole = beats.reduce((sum, beat) => sum + beat.ms, 0) - freeFor;
      const toTheFilm = beats.slice(0, beats.findLastIndex((beat) => beat.what === 'the film') + 1).reduce((sum, beat) => sum + beat.ms, 0);
      console.log(`\nMISSION ${mission} home (${thing}), ${way === 'mashed' ? `SPACE pressed ${presses} times` : `nobody pressing: ${waited} things waited for a press`}`);
      for (const beat of beats) console.log(`  ${seconds(beat.ms).padStart(6)}  ${beat.what}${beat.said ? `: ${beat.said}` : ''}`);
      console.log(`  watched ${seconds(watched)}; out to the film's end ${seconds(toTheFilm)}; out to walking about ${seconds(whole)}`);
      if (toTheEdge && !jumpedPast) {
        const between = beats.reduce((sum, beat) => sum + beat.ms, 0);
        const film = beats.filter((beat) => beat.what === 'the film').reduce((sum, beat) => sum + beat.ms, 0);
        console.log(`  between two raids ${seconds(between)}: the film ${seconds(film)}, and ${seconds(between - film)} of everything else`);
        if (way === 'untouched' && between - film > mostBetween * 1000) tooLong.push(`mission ${mission}: ${seconds(between - film)} between two raids beside the film`);
      }
      if (!filmed && !jumpedPast) throw new Error(`mission ${mission}, ${way}: no film came`);
      if (way === 'untouched' && watched > most * 1000) tooLong.push(`mission ${mission}: ${seconds(watched)} to watch`);
      await page.close();
    }
  }
} finally {
  await browser.close();
}
if (passedBy.length > 0) {
  console.error(`FAIL the jump opened before whoever wanted the thing had it: ${passedBy.join('; ')}`);
  process.exitCode = 1;
}
if (tooLong.length > 0) {
  console.error(`too long: ${tooLong.join('; ')}`);
  process.exitCode = 1;
}
