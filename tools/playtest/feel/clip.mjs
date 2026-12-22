// Films one moment of feel at its real speed: the landing, a hit, a catch. The
// loop is stepped, so a loaded machine only films slower, never a slower game:
// two 15ms steps to a picture, which is a GIF's own three hundredths of a second.
//
//   node tools/playtest/feel/clip.mjs <test-mode pixels build dir> <out dir> --moment=<name>[,<name>] [--window=1280x720] [--device=portrait|small] [--reduced] [--slow=6] [--live] [--mash=150] [--look=<head>,<top>,<trousers>] [--set=<js>]
//
// Writes <moment>/00000.png ... and <moment>.json: how long each moment ran and
// what one step of the game cost while it did (update and draw together, on
// this machine's software WebGL), and every sound it asked for, which
// `tools/film/listen.mts --clip=` puts under the pictures. `--slow` has the page run at one part in so many of
// this machine's speed while the moment is on, as a weak phone would. `--set` runs
// an expression in the page before the moment, to try a timing without a build.
// `--soundtrack` writes <moment>-soundtrack.json as well, music and all, for
// `tools/music/soundtrack.mjs` to play again.
// `--look` is what the player is wearing, by the ids in `src/game/look/wearables.ts`.
// `--live` steps nothing: the game as it ships (a build made without test mode) on its
// own clock, every frame the screen was given timed, and what the browser showed kept as
// <moment>/<ms>.jpg. It says whether a moment is smooth, which a stepped film cannot, so
// read it beside the same moment of a build from before.
// `--mash` has somebody tapping OK every so many ms from the first picture to the last, and
// says how long the raid's big moment was up for and which of them the save calls seen.
// `loop.mjs` lays two of these side by side as the loop a pull request shows. A
// moment is a file in `moments/` that gets the game to just before it and films it,
// so a new one touches no other.
import { createServer } from 'node:http';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { launchBrowser, sleep } from '../browser.mjs';
import { GAME, NO_RAID_RESUME, SAVE_KEY, deploy, sceneIs } from '../deploy.mjs';
import { tweensKeepStep, WRITE_DOWN_THE_SOUND } from './steppedPage.mjs';

const args = process.argv.slice(2);
const [dist, out] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const names = (option('moment') ?? '').split(',').filter(Boolean);
const known = readdirSync(new URL('./moments/', import.meta.url)).map((file) => file.replace(/\.mjs$/, ''));
const unknown = names.filter((name) => !known.includes(name));
if (!dist || !out || names.length === 0 || unknown.length > 0) {
  console.error(`usage: clip.mjs <build dir> <out dir> --moment=<${known.join('|')}>${unknown.length ? ` (no moment ${unknown.join(', ')})` : ''}`);
  process.exit(2);
}
const DEVICES = { portrait: { width: 412, height: 915 }, small: { width: 375, height: 667 } };
const device = option('device');
const [width, height] = (option('window') ?? '1280x720').split('x').map(Number);
const window = DEVICES[device] ?? { width, height };
const slow = Number(option('slow') ?? 1);
const live = args.includes('--live');
const mash = Number(option('mash') ?? 0);
const soundtrack = args.includes('--soundtrack');
const STEP_MS = 15;
const STEPS_A_PICTURE = 2;

const BASE = '/escape-from-pallet-town-web/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  try {
    const relative = normalize((path.startsWith(BASE) ? path.slice(BASE.length) : path.slice(1)) || 'index.html');
    const body = await readFile(join(dist, relative));
    response.writeHead(200, { 'content-type': TYPES[extname(relative)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/${live ? BASE.slice(1) : '?testmode=pixels'}`;

const TWEENS_KEEP_STEP = tweensKeepStep(STEP_MS);

/** Every sound the game asks for, for the film to be listened to afterwards (`tools/film/listen.mts --clip=`). */
const KEEP_THE_SOUNDS = `(() => { const audio = window.__audio; if (!audio) return false; window.__clipSounds = []; const play = audio.play.bind(audio); audio.play = (name, options = {}) => { window.__clipSounds.push({ effect: name, ...options }); return play(name, options); }; return true; })()`;

const browser = await launchBrowser({ window, args: args.includes('--reduced') ? ['--force-prefers-reduced-motion'] : [] });
let failed = false;
try {
  for (const name of names) {
    const page = await browser.openPage('about:blank', { init: NO_RAID_RESUME });
    if (DEVICES[device]) {
      await page.send('Emulation.setDeviceMetricsOverride', { ...window, deviceScaleFactor: 1, mobile: true });
      await page.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    }
    await page.send('Page.navigate', { url });
    await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
    // The game as it ships has just put its mark on an empty browser (`save/betaReset.ts`).
    if (!live) await page.evaluate('localStorage.clear()');
    await page.send('Page.navigate', { url });
    // Quick to get there, in long frames; the film itself is in short ones.
    const wait = live ? sleep : (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.round(ms / 100))}, 100)`);
    const until = async (expression, what = expression) => {
      for (let guard = 0; guard < 900; guard += 1) {
        if (await page.evaluate(expression)) return;
        await wait(100);
        await sleep(5);
      }
      throw new Error(`${name}: never saw ${what}`);
    };
    const press = async (code, after = 200) => {
      await page.tap(code, 0);
      await wait(after);
    };
    const click = (text) =>
      until(
        `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
        `button "${text}"`,
      );
    /** A thumb down on OK and up again, or SPACE where there is no pad. */
    const tapOk = async () => {
      const ok = await page.evaluate(`(() => { const box = document.querySelector('[data-key="Space"]')?.getBoundingClientRect(); return box?.width > 0 ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null; })()`);
      if (!ok) return page.tap('Space', 0);
      await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [ok] });
      await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    let momentMs = 0;
    const into = join(out, name);
    rmSync(into, { recursive: true, force: true });
    mkdirSync(into, { recursive: true });
    let pictures = 0;
    const costs = [];
    const sounds = [];
    /** Every roll from here the one given. Phaser names a text's texture by chance too, so a name it has already given is given a number, or the text is a picture gone. */
    const holdRolls = (roll) =>
      page.evaluate(`(() => {
        const { textures } = ${GAME};
        const add = textures.addCanvas.bind(textures);
        let named = 0;
        textures.addCanvas = (key, ...rest) => add(textures.exists(key) ? key + '-' + (named += 1) : key, ...rest);
        Math.random = () => ${roll};
      })()`);
    const game = {
      page, wait, until, press, click, sleep, GAME,
      world: (expression) => page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); return ${expression}; })()`),
      battle: (expression) => page.evaluate(`(() => { const b = ${GAME}.scene.getScene('battle'); return ${expression}; })()`),
      deploy: (options = {}) => deploy(page, url, { press, click, until, wait, paused: !live, look: option('look')?.split(',') ?? [], ...options }),
      sceneIs,
      /** Films `ms` of the game, pressing `keys[at]` as that much of it has run. */
      film: async (ms, keys = {}) => {
        const due = Object.entries(keys).map(([at, code]) => ({ at: Number(at), code })).sort((a, b) => a.at - b.at);
        for (let at = 0; at < ms; at += STEP_MS * STEPS_A_PICTURE) {
          while (due.length > 0 && due[0].at <= at) {
            const { code } = due.shift();
            if (typeof code === 'function') await code();
            else if (code.startsWith('+')) await page.keyDown(code.slice(1));
            else if (code.startsWith('-')) await page.keyUp(code.slice(1));
            else await page.tap(code, 0);
          }
          if (mash > 0 && at % mash < STEP_MS * STEPS_A_PICTURE) await tapOk();
          const atMs = pictures * STEP_MS * STEPS_A_PICTURE;
          const { cost, asked, up } = await page.evaluate(`(() => { window.__filmMs = ${atMs}; const from = performance.now(); ${GAME}.stepFrames(${STEPS_A_PICTURE}, ${STEP_MS}); return { cost: (performance.now() - from) / ${STEPS_A_PICTURE}, asked: window.__clipSounds?.splice(0) ?? [], up: Boolean(${GAME}.scene.getScene('world')?.moment) }; })()`);
          momentMs += up ? STEP_MS * STEPS_A_PICTURE : 0;
          costs.push(cost);
          sounds.push(...asked.map((sound) => ({ atMs, ...sound })));
          await page.screenshot(join(into, `${String(pictures).padStart(5, '0')}.png`));
          pictures += 1;
        }
      },
      holdRolls,
      /**
       * A wild fight up to its first command, every roll from there the one given
       * (0.5: hits, no critical).
       */
      fight: async (wild, roll = 0.5) => {
        await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); w.transitionToBattle({ wild: { shiny: false, ...${JSON.stringify(wild)} }, teachingBattle: false }); })()`);
        await until(sceneIs('battle'), 'the fight');
        for (let guard = 0; guard < 60 && (await page.evaluate(`${GAME}.scene.getScene('battle').mode`)) !== 'main'; guard += 1) await press('Space', 400);
        await wait(1000);
        await holdRolls(roll);
      },
      set: option('set'),
    };
    if (live) {
      /** The same `ms` of it on its own clock: the gap between every two frames, and the pictures as they came. */
      game.film = async (ms, keys = {}) => {
        await page.evaluate(`(() => { const gaps = (window.__gaps = []); let last = performance.now(); const tick = (now) => { gaps.push(now - last); last = now; window.__ticking = requestAnimationFrame(tick); }; requestAnimationFrame((now) => { last = now; window.__ticking = requestAnimationFrame(tick); }); })()`);
        const from = Date.now();
        page.on('Page.screencastFrame', ({ data, sessionId }) => {
          writeFileSync(join(into, `${String(Date.now() - from).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64'));
          pictures += 1;
          void page.send('Page.screencastFrameAck', { sessionId });
        });
        await page.send('Page.startScreencast', { format: 'jpeg', quality: 70, everyNthFrame: 4 });
        let mashing = mash > 0;
        const thumb = (async () => { while (mashing) { await tapOk(); await sleep(mash); } })();
        for (const [at, code] of Object.entries(keys).sort(([a], [b]) => a - b)) {
          await sleep(Math.max(0, from + Number(at) - Date.now()));
          await (typeof code === 'function' ? code() : page.tap(code, 0));
        }
        await sleep(Math.max(0, from + ms - Date.now()));
        mashing = false;
        await thumb;
        await page.send('Page.stopScreencast');
        costs.push(...(await page.evaluate('(() => { cancelAnimationFrame(window.__ticking); return window.__gaps; })()')));
      };
    }
    try {
      const ready = game.film;
      game.film = async (...film) => {
        if (pictures === 0) {
          if (!live) await page.evaluate(TWEENS_KEEP_STEP);
          if (soundtrack) await page.evaluate(`${WRITE_DOWN_THE_SOUND} && window.__pressed()`);
          await page.evaluate(KEEP_THE_SOUNDS);
          if (slow > 1) await page.send('Emulation.setCPUThrottlingRate', { rate: slow });
          if (game.set) await page.evaluate(game.set);
        }
        return ready(...film);
      };
      await (await import(`./moments/${name}.mjs`)).default(game);
      const sorted = [...costs].sort((a, b) => a - b);
      const at = (share) => Number((sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0).toFixed(2));
      const mashed = mash > 0 ? { mash, ...(live ? {} : { momentMs }), seen: await page.evaluate(`JSON.parse(localStorage.getItem('${SAVE_KEY}'))?.raidProgress?.momentsSeen ?? {}`) } : {};
      if (live) {
        const late = costs.filter((gap) => gap > 34).length;
        const lived = { moment: name, window, live, ...(slow > 1 ? { slow } : {}), frames: costs.length, frameMs: { median: at(0.5), p95: at(0.95), worst: at(1) }, late, ...mashed };
        writeFileSync(join(out, `${name}.json`), `${JSON.stringify(lived, null, 2)}\n`);
        console.log(JSON.stringify(lived));
        await page.close();
        continue;
      }
      const report = { moment: name, window, ...(slow > 1 ? { slow } : {}), ms: pictures * STEP_MS * STEPS_A_PICTURE, pictures, stepCostMs: { median: at(0.5), p95: at(0.95), worst: at(1), worstAtMs: costs.indexOf(sorted.at(-1)) * STEP_MS * STEPS_A_PICTURE }, ...mashed };
      writeFileSync(join(out, `${name}.json`), `${JSON.stringify({ ...report, sounds }, null, 2)}\n`);
      if (soundtrack) writeFileSync(join(out, `${name}-soundtrack.json`), JSON.stringify({ ms: report.ms, fps: 1000 / (STEP_MS * STEPS_A_PICTURE), asked: await page.evaluate('window.__soundtrack') }));
      console.log(JSON.stringify(report));
    } catch (error) {
      failed = true;
      console.error(error.message);
      await page.screenshot(join(out, `${name}-failed.png`)).catch(() => undefined);
    }
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
process.exitCode = failed ? 1 : 0;
