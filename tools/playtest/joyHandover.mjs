// The first mission's homecoming as a film: Oak's line at THE RAID ARENA's door, down the avenue to
// Joy on the road, her line, her square waking, the walk in through her door,
// the bag handed over and set down on her counter, the team on her machine,
// the Leftovers, and out to Oak, who walks on to the POLICEMAN
// (`BaseScene.walkToJoy`, `joyLeadsYouIn`, `joyTakesHerBag`).
//
// Every frame is stepped at 100ms of game time and photographed, so the film is
// the game's own clock at ten frames a second; each box is held for a reader's
// second and a half before SPACE. It writes frames/, clip.webm, clip.gif and
// gaps.json: every run of frames in which nothing on
// the screen changed and no words were up - a gap - with the longest, which is
// what "no gaps" is measured by.
//
//   node tools/playtest/joyHandover.mjs <test-mode build url> <out dir> [--window=WxH | --phone=portrait|landscape|small] [--before]
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { followTheWay } from './followTheWay.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const [base, outDir] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const before = args.includes('--before');
if (!base || !outDir) {
  throw new Error('usage: joyHandover.mjs <test-mode build url> <out dir> [--window=WxH | --phone=portrait|landscape|small] [--before]');
}
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
if (option('phone') && !phone) throw new Error(`unknown phone ${option('phone')}`);
const [width, height] = (option('window') ?? '1280x720').split('x').map(Number);
const viewport = phone ? { width: phone.width, height: phone.height } : { width, height };
const frames = join(outDir, 'frames');
mkdirSync(frames, { recursive: true });
const url = new URL(base);
url.searchParams.set('testmode', 'pixels');
const browser = await launchBrowser({ window: viewport });
const WORLD = `${GAME}.scene.getScene('world')`;
const BASE = `${GAME}.scene.getScene('base')`;
const page = await browser.openPage('about:blank');
if (phone) await emulateDevice(page, phone);

const FRAME_MS = 100;
/** How long a box is up before it is read on: a reader's second and a half. */
const READ_MS = 1500;
const log = [];
try {
  const wait = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.ceil(ms / FRAME_MS))}, ${FRAME_MS})`);
  const until = async (expression, what = expression) => {
    for (let i = 0; i < 600; i += 1) {
      if (await page.evaluate(expression)) return;
      await wait(FRAME_MS);
    }
    throw new Error(`never saw ${what}`);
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
  const state = () =>
    page.evaluate(`(() => { const b = ${BASE}; if (!${GAME}.scene.isActive('base') || !b?.ready) return { ready: false }; return {
      ready: true,
      line: b.dialogBox.visible ? b.dialogBox.textObject.text.replace(/\\s*\\n\\s*/g, ' ') : '',
      busy: Boolean(b.escort || b.toJoysDoor || b.atJoysCounter || b.escortDue || b.missionStamp || b.leaving || b.walkers.length),
      // Oak has set off for Joy or the next keeper, Joy has said "Come with me!" and gone in
      // ahead, or is at her counter for her bag: the player walks there on their own feet.
      follow: Boolean(b.walkingWithOak?.() || b.followingJoyIn || b.joysBagWaits),
      room: b.place.room?.room?.id ?? null,
      // Where everybody in the scene is, and where the camera looks: a frame that moves none of it, with no words up, is a gap.
      motion: [b.player.x, b.player.y, b.partner?.sprite?.x, b.partner?.sprite?.y, b.partner?.sprite?.visible,
        ...b.walkers.flatMap((w) => [w.sprite.x, w.sprite.y, w.sprite.alpha]),
        b.cameras.main.scrollX, b.cameras.main.scrollY, b.cameras.main.fadeEffect?.progress,
        // The room's people turning, and the things they hand about: the bag in the air, the machine's balls flashing.
        ...[...b.figures.values()].flatMap((f) => [f.x, f.y, f.frame.name]),
        ...b.children.list.filter((c) => c.type === 'Image' && c.depth > 1 && c.depth < 3).flatMap((c) => [c.x, c.y, c.visible, c.isTinted ? c.tintTopLeft : 0, c.alpha]),
        b.missionStamp ? 1 : 0, b.cloud?.frozen ? 1 : 0, b.children.list.length].map((n) => typeof n === 'number' ? Math.round(n * 100) / 100 : String(n)).join(','),
    }; })()`);

  // --- A raid with the bag found, out by any exit ----------------------------
  await page.send('Page.navigate', { url: url.toString() });
  await page.waitFor(sceneIs('title'), { timeoutMs: 60_000 });
  await page.evaluate('localStorage.clear()');
  await page.send('Page.reload', {});
  await deploy(page, url.toString(), { press, click, until, wait, paused: true, starter: 'Squirtle', hp: 7 });
  await until(sceneIs('world'), 'the raid');
  await wait(1500);
  await page.evaluate(`(() => { const w = ${WORLD}; const points = w.extractionPointsForCurrentMap(); w.extractThrough(points.find((p) => w.isExtractionOpen(p)) ?? points[0]); })()`);
  await until(`Boolean(document.querySelector('[data-continue]'))`, 'the result');
  await page.evaluate(`(() => {
    const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    const p = save.raidProgress;
    p.errands = (p.errands ?? []).filter((e) => e.id !== 'medicine-bag');
    p.errands.push({ id: 'medicine-bag', status: 'started', found: 1, lossesHeard: 0 });
    p.cloudEarned = 1; p.cloudLifted = 0;
    save.stash.items['medicine-bag'] = 1;
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save));
  })()`);
  await wait(2000);
  await press('Enter');
  await until(`${GAME}.scene.isActive('base') && ${BASE}.ready`, 'the hall');

  // --- The film: a frame every 100ms of game time ------------------------------
  let index = 0;
  let lineUpMs = 0;
  let lastLine = '';
  let outOfTheCenter = false;
  let doneFor = 0;
  const film = async () => {
    const at = await state();
    const path = join(frames, `${String(index).padStart(4, '0')}.png`);
    await page.screenshot(path);
    log.push({ frame: index, ms: index * FRAME_MS, line: at.line ?? '', room: at.room ?? null, busy: at.busy ?? false, ready: at.ready, motion: at.motion ?? '' });
    index += 1;
    return at;
  };
  for (let i = 0; i < 1500; i += 1) {
    const at = await film();
    // Beside Oak or after Joy on their own feet, where the floor arrow points, a frame filmed at every step of the game (`followTheWay.mjs`).
    if (at.follow && !at.line) {
      await followTheWay(page, {
        base: (expression) => page.evaluate(`(() => { const b = ${BASE}; return ${expression}; })()`),
        advance: async () => {
          await page.evaluate(`${GAME}.stepFrames(1, ${FRAME_MS})`);
          await film();
        },
      });
      continue;
    }
    if (at.line) {
      if (at.line !== lastLine) {
        lastLine = at.line;
        lineUpMs = 0;
      }
      lineUpMs += FRAME_MS;
      if (lineUpMs >= READ_MS) {
        console.log(`${((index * FRAME_MS) / 1000).toFixed(1)}s  ${at.line}`);
        await page.keyDown('Space');
        await page.keyUp('Space');
        lineUpMs = 0;
        lastLine = '';
      }
    }
    // Joy is done with them: out through her door, as a player walks out.
    if (at.room === 'pokemon-centre' && !at.line && !at.busy) {
      outOfTheCenter = true;
      await page.evaluate(`(() => { const b = ${BASE}; b.leaveRoom(b.place.room.room); })()`);
    }
    // The walk on is over once the POLICEMAN has had his say and Oak has gone.
    if (at.ready && at.room === null && !at.line && !at.busy && (outOfTheCenter || before)) {
      doneFor += 1;
      if (doneFor > 12) break;
    } else {
      doneFor = 0;
    }
    await page.evaluate(`${GAME}.stepFrames(1, ${FRAME_MS})`);
  }
} finally {
  await browser.close();
}

// --- Gaps: frames where nobody and nothing in the scene moved, and no words were up ---
// The sea, the flowers and the cloud's drift move on every frame, so a frame is
// judged by the scene's own figures, camera and beats, not by its pixels.
const gaps = [];
let run = null;
for (let i = 1; i < log.length; i += 1) {
  const still = log[i].ready && log[i].motion === log[i - 1].motion && !log[i].line;
  if (still) {
    run ??= { from: log[i - 1].ms, frames: 1 };
    run.frames += 1;
  } else if (run) {
    gaps.push({ ...run, ms: run.frames * FRAME_MS });
    run = null;
  }
}
if (run) gaps.push({ ...run, ms: run.frames * FRAME_MS });
// A blank frame: one with almost nothing in it (the fade through a door at its darkest).
const blank = log.filter((entry) => !entry.ready).length;
const longest = gaps.reduce((most, gap) => Math.max(most, gap.ms), 0);
// The scene is from Oak's word about JOY at THE RAID ARENA's door - before it, the pit plays the raid back - to the end, where the player stands free.
const start = log.find((entry) => /JOY/.test(entry.line))?.ms ?? 0;
const inScene = gaps.filter((gap) => gap.from >= start && gap.from + gap.ms < log[log.length - 1].ms - 1000);
const summary = {
  frames: log.length,
  seconds: (log.length * FRAME_MS) / 1000,
  sceneSeconds: (log.length * FRAME_MS - start) / 1000,
  // A box is counted once, whole: the typing shows every shorter piece of it first.
  boxes: [...new Set(log.map((entry) => entry.line).filter(Boolean))].filter((line, _, all) => !all.some((other) => other !== line && other.startsWith(line))).length,
  longestGapMs: inScene.reduce((most, gap) => Math.max(most, gap.ms), 0),
  gapsOver500ms: inScene.filter((gap) => gap.ms > 500),
  framesNotInTheHarbour: blank,
  longestIncludingTheEndMs: longest,
};
writeFileSync(join(outDir, 'gaps.json'), JSON.stringify({ summary, gaps: inScene, log }, null, 1));
console.log(JSON.stringify(summary, null, 1));

// --- The film and a strip ------------------------------------------------------
const encode = (out, extra) =>
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(1000 / FRAME_MS), '-i', join(frames, '%04d.png'), ...extra, out], { stdio: 'inherit' });
encode(join(outDir, 'clip.webm'), ['-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', '-pix_fmt', 'yuv420p']);
const gifWidth = phone ? 360 : 640;
encode(join(outDir, 'clip.gif'), ['-vf', `scale=${gifWidth}:-1:flags=neighbor,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none`]);
console.log(`     ${join(outDir, 'clip.webm')}\n     ${join(outDir, 'clip.gif')}`);
