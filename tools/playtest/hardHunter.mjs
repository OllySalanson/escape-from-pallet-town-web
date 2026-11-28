// Plays a fifth raid against GIOVANNI, the one hard hunter (`src/game/world/hunters.ts`):
// deploys a save four raids in, reads which patch he keeps, walks at him through
// the scene's own input, and either fights him or runs.
//
//   node tools/playtest/hardHunter.mjs <url of a test-mode build> <out dir> [--level=14] [--starter=Bulbasaur]
//        [--flee] [--seed=N] [--want=PLACE] [--rim] [--attach=PORT] [--window=WxH]
//
// It prints where he stands, the moment his sting plays (`WorldScene.warnOfHardHunter`)
// and how far off he was, what Oak's radio says about him, the fight's lead and
// levels and how it ended, and photographs him on screen in his ring, the catch
// and the result. Stepped throughout: nothing runs between presses. `--flee`
// takes RUN the moment the fight opens (the hunter's escape never fails).
// Wild fights on the way are run from. `--seed` pins the page's randomness as
// `raid.mjs`'s does, so a raid lays him in the same patch again; `--want=THE CROSSING`
// stops early when he is somewhere else, which is how a seed is found. `--rim`
// photographs the final check's hunters tile before the jump and stops there.
import { mkdirSync } from 'node:fs';
import { attachBrowser, launchBrowser, PIXEL_WINDOW } from './browser.mjs';
import { GAME, deploy, deployOptions, sceneIs } from './deploy.mjs';

const args = process.argv.slice(2);
const [base, outDir] = args.filter((a) => !a.startsWith('--'));
if (!base || !outDir) {
  throw new Error('usage: hardHunter.mjs <url of a test-mode build> <out dir> [--level=14] [--flee]');
}
const option = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const flag = (name) => args.includes(`--${name}`);
const attach = option('attach', null);
const sized = /^(\d+)x(\d+)$/.exec(option('window', `${PIXEL_WINDOW.width}x${PIXEL_WINDOW.height}`));
mkdirSync(outDir, { recursive: true });

const window = { width: Number(sized[1]), height: Number(sized[2]) };
const browser = attach ? attachBrowser(Number(attach), { window }) : await launchBrowser({ window });
const world = `${GAME}.scene.getScene('world')`;
const note = (line) => console.log(line);

const SEEDED = (n) => `(() => {
  let a = ${Number(n)} >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = next;
  crypto.getRandomValues = (array) => { for (let i = 0; i < array.length; i += 1) array[i] = Math.floor(next() * 2 ** 32); return array; };
})();`;

const STATE = `(() => {
  const g = ${GAME};
  const active = g.scene.getScenes(true).map((s) => s.scene.key);
  const out = { active, overlays: document.querySelectorAll('.menu-overlay').length };
  const w = g.scene.getScene('world');
  if (active.includes('world') && w.runSession) {
    const pack = w.runSession.hunterPacks?.get(w.currentMap.id);
    const giovanni = pack?.hunters.find((h) => h.rivalId === 'giovanni');
    out.world = {
      tile: w.currentTile, dialog: w.dialogBox.visible, prompt: Boolean(w.trainerPrompt),
      pendingBattle: Boolean(w.pendingTrainerBattle || w.cutscene || w.isWarping),
      elapsedMs: w.runSession.manager.snapshot().elapsedMs,
      giovanni: giovanni ? { mode: giovanni.mode, at: giovanni.position, ground: giovanni.ground.name,
        steps: Math.abs(giovanni.position.x - w.currentTile.x) + Math.abs(giovanni.position.y - w.currentTile.y) } : null,
      warned: w.hardHunterWarned,
      ring: Boolean(w.hardHunterRing?.visible),
    };
  }
  const b = g.scene.getScene('battle');
  if (active.includes('battle')) {
    const cursor = b.mode === 'make-room' ? b.selectedCommand - b.makeRoomPage * 6 : b.selectedCommand;
    const st = b.state;
    out.battle = {
      trainer: b.trainer?.name ?? null,
      mode: b.mode,
      commands: b.commandTexts.map((t, i) => (i === cursor ? '\\u25b6 ' : '') + t.text),
      said: b.dialog?.isCurrentMessageComplete ? b.dialog.textObject?.text : undefined,
      mine: st?.player ? { name: st.player.pokemon.name, hp: st.player.currentHp, max: st.player.pokemon.maxHp, level: st.player.pokemon.level } : null,
      theirs: st?.enemy ? { name: st.enemy.pokemon.name, hp: st.enemy.currentHp, level: st.enemy.pokemon.level } : null,
      cursor: b.selectedCommand,
      // The move a careful player throws: the hardest-hitting one with PP left, as \`trainerMeasure.ts\` plays.
      best: st?.player ? (() => {
        // Power with the same-type bonus FireRed gives, so a Vine Whip beats a Tackle of the same 35.
        const worth = (m) => m.base.power * ([st.player.pokemon.base.primaryType, st.player.pokemon.base.secondaryType].includes(m.base.type) ? 1.5 : 1);
        return st.player.moves.reduce((best, m, i, all) => (m.pp > 0 && m.base.power > 0 && (best < 0 || worth(m) > worth(all[best])) ? i : best), -1);
      })() : -1,
    };
  }
  return out;
})()`;

const main = async () => {
  const page = await browser.openPage('about:blank');
  page.on('Runtime.exceptionThrown', ({ exceptionDetails }) =>
    note(`page error: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`),
  );
  await page.send('Runtime.enable');
  if (option('seed', null) !== null) {
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: SEEDED(option('seed')) });
  }
  await page.send('Page.navigate', { url: base });
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / 100))})`);
  const until = async (expression, what = expression) => {
    for (let guard = 0; guard < 300; guard += 1) {
      if (await page.evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(`never saw ${what}`);
  };
  const press = async (code) => { await page.keyDown(code); await wait(60); await page.keyUp(code); };
  const click = async (text) => {
    await until(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`, `button "${text}"`);
    await wait(350);
  };
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate(`(() => { localStorage.clear(); sessionStorage.clear(); })()`);
  await page.send('Page.reload', {});
  // The final check, photographed before the jump: JUMP IN's click is held until the picture is taken.
  // On every document, because deploy reloads the page once it has written the save.
  if (flag('rim')) {
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const click = HTMLElement.prototype.click; HTMLElement.prototype.click = function () {
      if (this.matches?.('button[data-start]') && !window.__rimGo) { window.__rimReady = true; return; }
      return click.call(this); }; })()` });
  }
  const rim = flag('rim') ? (async () => {
    for (let guard = 0; guard < 2000 && !(await page.evaluate('window.__rimReady === true')); guard += 1) await new Promise((r) => setTimeout(r, 100));
    await page.evaluate(`document.querySelector('[data-rim-tile="hunters"]')?.scrollIntoView({ block: 'center' })`);
    await page.screenshot(`${outDir}/final-check.png`);
    note(`final check, hunters tile: ${await page.evaluate(`(document.querySelector('[data-rim-tile="hunters"]')?.innerText ?? '').replace(/\\s+/g, ' ')`)}`);
    await page.evaluate(`(() => { window.__rimGo = true; document.querySelector('button[data-start]')?.click(); })()`);
  })() : Promise.resolve();
  await deploy(page, base, { press, click, until, wait, paused: true, ...deployOptions(args), raids: option('raids', '4'), level: option('level', '14') });
  await rim;
  if (flag('rim')) return;
  await until(sceneIs('world'));
  for (let i = 0; i < 12 && (await page.evaluate(`${world}.dialogBox.visible`)); i += 1) { await press('Space'); await wait(250); }

  const plan = await page.evaluate(`(() => { const w = ${world}; const p = w.runSession.plan;
    return { hard: p.hunter.hardRivalId ?? null, rival: p.hunter.rivalId, landing: w.currentTile, party: w.party.pokemon.map((m) => m.name + ' Lv ' + m.level) }; })()`);
  note(`raid 5: hunted by ${plan.rival}, hard hunter ${plan.hard}, landing ${JSON.stringify(plan.landing)}, party ${plan.party.join(', ')}`);

  // The hunters come out at their arrival time; let them, standing still on the landing.
  let s = await page.evaluate(STATE);
  for (let guard = 0; guard < 200 && s.world?.giovanni?.mode === 'waiting'; guard += 1) { await wait(500); s = await page.evaluate(STATE); }
  if (option('want', null) && s.world?.giovanni?.ground !== option('want').replaceAll('_', ' ')) {
    note(`GIOVANNI keeps ${s.world?.giovanni?.ground}, not ${option('want')}: stopping`);
    return;
  }
  note(`GIOVANNI keeps ${s.world?.giovanni?.ground}, at ${JSON.stringify(s.world?.giovanni?.at)}, ${s.world?.giovanni?.steps} steps off, ${s.world?.giovanni?.mode}, at ${Math.round((s.world?.elapsedMs ?? 0) / 1000)}s`);

  // What Oak says about him on O.
  await page.evaluate(`(() => { const box = ${world}.dialogBox; const show = box.showMessages.bind(box); window.__said = [];
    box.showMessages = (texts, ...rest) => { window.__said.push(...texts); return show(texts, ...rest); }; })()`);
  await press('KeyO');
  await wait(300);
  const radio = await page.evaluate(`window.__said.join(' | ')`);
  note(`Oak's radio: ${radio || '(nothing open)'}`);
  for (let i = 0; i < 8 && (await page.evaluate(`${world}.dialogBox.visible`)); i += 1) { await press('Space'); await wait(300); }

  // Walk at him by answering the scene's input with a route to where he stands, worked out again every few steps.
  await page.evaluate(`(() => { const w = ${world};
    window.__routeTo = (goal) => {
      const map = w.currentMap; const width = map.width;
      const blocked = (i) => w.isBlocked({ x: i % width, y: (i / width) | 0 });
      const from = w.currentTile.y * width + w.currentTile.x;
      const dist = new Int32Array(width * map.height).fill(-1); const prev = new Int32Array(width * map.height).fill(-1);
      const queue = [from]; dist[from] = 0; let found = -1;
      for (let h = 0; h < queue.length && found < 0; h++) {
        const here = queue[h];
        for (const next of [here - width, here + width, here - 1, here + 1]) {
          if (next < 0 || next >= dist.length || dist[next] !== -1) continue;
          if (Math.abs((next % width) - (here % width)) > 1) continue;
          const isGoal = Math.abs((next % width) - goal.x) + Math.abs(((next / width) | 0) - goal.y) <= 1;
          if (blocked(next) && !isGoal) continue;
          dist[next] = dist[here] + 1; prev[next] = here; queue.push(next);
          if (isGoal && !blocked(next)) { found = next; break; }
        }
      }
      const route = [];
      for (let i = found; i !== -1; i = prev[i]) route.unshift({ x: i % width, y: (i / width) | 0 });
      window.__route = route; return route.length;
    };
    const readInput = w.readInput.bind(w);
    w.readInput = () => {
      if (!window.__walking) return readInput();
      const route = window.__route ?? [];
      const here = route.findIndex((t) => t.x === w.currentTile.x && t.y === w.currentTile.y);
      const next = here >= 0 ? route[here + 1] : null;
      if (!next) return { up: false, down: false, left: false, right: false };
      return { up: next.y < w.currentTile.y, down: next.y > w.currentTile.y, left: next.x < w.currentTile.x, right: next.x > w.currentTile.x };
    };
  })()`);

  let warnedAt = null;
  let shotNear = false;
  let ended = null;
  let metGiovanni = false;
  for (let leg = 0; leg < 12 && !metGiovanni; leg += 1) {
    let battle = null;
    for (let guard = 0; guard < 900 && !battle; guard += 1) {
      s = await page.evaluate(STATE);
      if (s.battle) { battle = s.battle; break; }
      if (s.active.includes('extraction')) throw new Error('the raid ended before GIOVANNI was met');
      if (!s.world) { await wait(200); continue; }
      if (s.world.warned && warnedAt === null) {
        warnedAt = s.world.giovanni?.steps;
        note(`sting: GIOVANNI's warning played at ${warnedAt} steps, ${s.world.giovanni?.mode}`);
      }
      if (!shotNear && s.world.ring && (s.world.giovanni?.steps ?? 99) <= 8) {
        shotNear = true;
        await page.screenshot(`${outDir}/giovanni-on-screen.png`);
        note(`photographed GIOVANNI in his ring at ${s.world.giovanni.steps} steps, ${s.world.giovanni.mode}`);
      }
      if (s.world.dialog || s.world.prompt) { await page.evaluate('window.__walking = false'); await press('Space'); await wait(200); continue; }
      if (s.world.pendingBattle) { await page.evaluate('window.__walking = false'); await wait(150); continue; }
      if (guard % 6 === 0 && s.world.giovanni) {
        await page.evaluate(`window.__routeTo(${JSON.stringify(s.world.giovanni.at)})`);
      }
      await page.evaluate('window.__walking = true');
      await wait(100);
    }
    await page.evaluate('window.__walking = false');
    if (!battle) throw new Error(`never met GIOVANNI: ${JSON.stringify(s)}`);
    metGiovanni = battle.trainer === 'GIOVANNI';
    note(`battle with ${battle.trainer ?? 'a wild Pokemon'}`);

    let lastSaid = null;
    let shotBattle = false;
    const seen = new Set();
    for (let guard = 0; guard < 900; guard += 1) {
      s = await page.evaluate(STATE);
      if (!s.battle) {
        if (s.active.includes('extraction')) { ended = 'raid ended (wipe or out)'; break; }
        if (s.world && !s.world.pendingBattle) { ended = 'back on the map'; break; }
        await wait(200);
        continue;
      }
      const b = s.battle;
      if (b.said && b.said !== lastSaid) { lastSaid = b.said; if (metGiovanni) note(`battle says: ${b.said.replace(/\s+/g, ' ')}`); }
      if (s.overlays > 0) { await press('Escape'); await wait(250); continue; }
      const selected = b.commands.find((c) => c.startsWith('\u25b6')) ?? '';
      if (b.mode === 'main') {
        if (metGiovanni && !shotBattle) { shotBattle = true; await page.screenshot(`${outDir}/giovanni-fight.png`); note(`fight: ${JSON.stringify(b.mine)} against ${JSON.stringify(b.theirs)}`); }
        // A wild fight on the way is run from, as a careful player on the way to somebody would.
        // A hunter's escape is FLEE and its price (\`formatHunterFleeCommand\`); a wild one is RUN and its odds.
        const wanted = !metGiovanni ? 'RUN' : flag('flee') ? 'FLEE' : 'FIGHT';
        if (!selected.includes(wanted)) {
          const key = seen.has(selected) ? 'ArrowDown' : 'ArrowRight';
          seen.add(selected);
          await press(key); await wait(100); continue;
        }
        seen.clear();
        if (metGiovanni) note(`battle: ${wanted} (${b.mine?.name} ${b.mine?.hp}/${b.mine?.max} vs ${b.theirs?.name} Lv ${b.theirs?.level} ${b.theirs?.hp} HP)`);
      }
      if (b.mode === 'moves' && b.best >= 0 && b.cursor !== b.best) {
        // The moves are a grid two wide: across for the column, then up or down for the row.
        const key = b.cursor % 2 !== b.best % 2 ? (b.best % 2 > b.cursor % 2 ? 'ArrowRight' : 'ArrowLeft') : (b.best > b.cursor ? 'ArrowDown' : 'ArrowUp');
        await press(key); await wait(100); continue;
      }
      await press('Space');
      await wait(300);
    }
  }
  note(`fight over: ${ended}`);
  await wait(1500);
  for (let i = 0; i < 10; i += 1) {
    s = await page.evaluate(STATE);
    if (s.world?.dialog) { await press('Space'); await wait(300); } else break;
  }
  await page.screenshot(`${outDir}/after-${flag('flee') ? 'flee' : 'fight'}.png`);
  const after = await page.evaluate(STATE);
  note(`after: ${JSON.stringify({ active: after.active, giovanni: after.world?.giovanni ?? null, elapsedS: Math.round((after.world?.elapsedMs ?? 0) / 1000) })}`);
};

try {
  await main();
} finally {
  await browser.close();
}
