// Plays a flight recording again - the last two minutes a player sent with a
// feedback message - and says whether what they saw happens again.
//
//   node tools/playtest/replay.mjs <test-mode build url> <recording> [--out=dir] [--look-for=regex] [--pixels] [--port=N]
//
// <recording> is a collected message's folder (its `recording.json`), a
// `recording.json`, or the `recording.json.gz` as it was uploaded. The build
// should be the commit the message names (`build.version` in the recording;
// the report says when they differ), served in test mode: a test-mode build,
// or the dev server, whose `?testmode=1` this adds (`--pixels` for WebGL, to
// judge the pictures by eye).
//
// What it does, in order: opens a window the size the player's was, puts the
// game's storage back as it was at the recording's first frame (the save and
// the raid as written down, `run/raidResume.ts`), brings the game up to the
// screen the recording starts on (the title's SPACE, and the raid taken up
// where it stood), pauses the loop, and then plays the recording frame by
// frame: every key down and up, mouse move, press and wheel turn is sent into
// the frame it landed in, and every frame is stepped as long as it was, so a
// key held for 412ms is held for 412ms of game time. The page records itself
// as it goes, and the two screen streams are set side by side
// (`replayReport.mjs`): how long they agree, where they part, anything that
// showed for a frame or two and went again (the crate that flashed), and, with
// --look-for, every replayed line the pattern matches. It photographs the end,
// the moment the player pressed FEEDBACK, and the replay at the first frame of
// each flash the recording holds.
//
// <out>/report.json holds the lot; the summary is printed. Exit code 0 is the
// problem appearing again, 1 not, 2 a replay that could not run.
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, sceneIs } from './deploy.mjs';
import { eventFlashes, flashes, fromRestart, replayVerdict, steadiestStart, verdictLines } from './replayReport.mjs';

const args = process.argv.slice(2);
const [buildUrl, source] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
if (!buildUrl || !source) {
  console.error('usage: node tools/playtest/replay.mjs <test-mode build url> <recording folder|json|json.gz> [--out=dir] [--look-for=regex] [--pixels]');
  process.exit(2);
}
const out = option('out') ?? 'replay-out';
mkdirSync(out, { recursive: true });
const lookFor = option('look-for') ? new RegExp(option('look-for')) : null;

/** The recording, from whichever of its three forms was named. */
function readRecording(path) {
  const file = statSync(path).isDirectory() ? join(path, 'recording.json') : path;
  const bytes = readFileSync(file);
  const text = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes).toString('utf8') : bytes.toString('utf8');
  const recording = JSON.parse(text);
  if (recording.version !== 1) throw new Error(`a recording of version ${recording.version}, which this replay does not read`);
  return recording;
}

const whole = readRecording(source);
// From the last keyframe the game was standing still at before the first
// flash, or the one asked for (`--from=N`, 0 the first): a keyframe taken
// mid-jump cannot be stood back up, and one near the problem has least to drift.
const firstFlash = [...flashes(whole.screens, whole.frames), ...eventFlashes(whole.events, whole.frames)].sort((x, y) => x.from - y.from)[0];
const startIndex = option('from') !== undefined ? Number(option('from')) : steadiestStart(whole, firstFlash?.from ?? null);
const recording = fromRestart(whole, startIndex);
console.log(`replaying from keyframe ${startIndex} of ${1 + (whole.restarts?.length ?? 0)} (${recording.startScenes.join(', ')}, ${recording.startSteady === false ? 'mid-move' : 'standing still'})`);
const tag = statSync(source).isDirectory() ? (/FB-[A-Z0-9]{4}/.exec(source)?.[0] ?? 'the recording') : 'the recording';

/** Before any of the game's own scripts: the storage as it was, once for this tab. */
const seedStorage = `(() => {
  if (sessionStorage.getItem('eptw.replay.seeded')) return;
  sessionStorage.setItem('eptw.replay.seeded', '1');
  for (const key of Object.keys(localStorage)) if (key.startsWith('escape-from-pallet-town.')) localStorage.removeItem(key);
  const storage = ${JSON.stringify(recording.storage ?? {})};
  for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
})();`;

const url = new URL(buildUrl);
if (!url.searchParams.has('testmode')) url.searchParams.set('testmode', args.includes('--pixels') ? 'pixels' : '1');
const window = {
  width: Math.max(320, Math.min(2560, recording.window?.width ?? 1280)),
  height: Math.max(240, Math.min(1600, recording.window?.height ?? 800)),
};

const MODIFIERS = (bits) => ((bits & 4) ? 1 : 0) | ((bits & 2) ? 2 : 0) | ((bits & 8) ? 4 : 0) | ((bits & 1) ? 8 : 0);
const BUTTONS = ['left', 'middle', 'right', 'back', 'forward'];

const port = option('port');
const browser = port ? await attachBrowser(Number(port), { window }) : await launchBrowser({ window });
let exitCode = 2;
try {
  const page = await browser.openPage(url.toString(), { init: seedStorage });
  const evaluate = page.evaluate;
  await page.waitFor(`${GAME}?.isBooted && ${sceneIs('title')}`, { timeoutMs: 90_000, what: 'the title screen' });
  const starts = recording.startScenes ?? [];
  const away = starts.find((key) => ['world', 'battle', 'base'].includes(key));
  if (away) {
    // The title's SPACE, as a player continues: the base takes a raid written
    // down where it stood (`run/raidResume.ts`).
    await sleep(800);
    await page.tap('Space');
    const wanted = away === 'base' ? sceneIs('base') : `(${sceneIs('world')} || ${sceneIs('battle')})`;
    await page.waitFor(wanted, { timeoutMs: 90_000, what: `the game to reach ${away}` });
    await sleep(1500);
    // What a raid taken up says first (where it was left, Oak on the radio) is
    // the page coming back, not the recording: read through to where it stood.
    const talking = `Boolean(${GAME}.scene.getScenes(true).some((s) => s.dialogBox?.visible))`;
    for (let guard = 0; guard < 30 && (await evaluate(talking)); guard += 1) {
      await page.tap('Space');
      await sleep(500);
    }
  }
  await evaluate(`${GAME}.pauseLoop(); ${GAME}.flightRecorder.mark(); true`);
  const version = await evaluate(`${GAME}.flightRecorder.take()?.build.version ?? null`);
  const startedOn = await evaluate(`${GAME}.scene.getScenes(true).map((s) => s.scene.key)`);
  console.log(`starting from ${startedOn.join(', ')} (recorded on ${starts.join(', ')})`);

  // Every input by the frame it lands in.
  const byFrame = new Map();
  for (const input of recording.inputs) {
    const list = byFrame.get(input[0]) ?? [];
    list.push(input);
    byFrame.set(input[0], list);
  }
  let buttons = 0;
  const sendInput = async (input) => {
    const [, , kind] = input;
    if (kind === 'kd' || kind === 'ku') {
      const [, , , code, key, keyCode, modifiers, repeat] = input;
      const text = code === 'Space' ? ' ' : code === 'Enter' || code === 'NumpadEnter' ? '\r' : undefined;
      await page.send('Input.dispatchKeyEvent', {
        type: kind === 'kd' ? 'keyDown' : 'keyUp',
        code, key, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode,
        modifiers: MODIFIERS(modifiers), autoRepeat: repeat === 1,
        ...(kind === 'kd' && text !== undefined ? { text } : {}),
      });
    } else if (kind === 'pm') {
      await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: input[3], y: input[4], buttons });
    } else if (kind === 'pd' || kind === 'pu') {
      const [, , , x, y, button, held] = input;
      buttons = held;
      await page.send('Input.dispatchMouseEvent', { type: kind === 'pd' ? 'mousePressed' : 'mouseReleased', x, y, button: BUTTONS[button] ?? 'left', buttons: held, clickCount: 1 });
    } else if (kind === 'wh') {
      await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: input[3], y: input[4], deltaX: input[5], deltaY: input[6] });
    } else if (kind === 'blur' || kind === 'focus') {
      await evaluate(`window.dispatchEvent(new Event('${kind}')); true`);
    } else if (kind === 'resize') {
      await page.send('Emulation.setDeviceMetricsOverride', { width: input[3], height: input[4], deviceScaleFactor: 1, mobile: false });
    }
  };
  const step = (deltas) =>
    deltas.length === 0
      ? Promise.resolve()
      : evaluate(`(() => { const g = ${GAME}; for (const d of ${JSON.stringify(deltas)}) g.stepFrames(1, Math.min(200, Math.max(0.1, d))); return true; })()`);

  const frames = recording.frames;
  // The first frame of everything that flashed in the recording, photographed as the replay reaches it.
  const shotsAt = new Map([...flashes(recording.screens, frames), ...eventFlashes(recording.events, frames)].map((flash) => [flash.from, flash.word]));
  let pending = [];
  const began = Date.now();
  for (let frame = 0; frame <= frames.length; frame += 1) {
    if (shotsAt.has(frame)) {
      await step(pending);
      pending = [];
      await page.screenshot(join(out, `frame-${frame}-${shotsAt.get(frame).replace(/[^A-Za-z0-9-]/g, '')}.png`));
    }
    const inputs = byFrame.get(frame);
    if (inputs) {
      await step(pending);
      pending = [];
      for (const input of inputs) await sendInput(input);
    }
    if (frame < frames.length) pending.push(frames[frame]);
    if (pending.length >= 120) {
      await step(pending);
      pending = [];
    }
  }
  await step(pending);
  console.log(`played ${frames.length} frames and ${recording.inputs.length} inputs in ${((Date.now() - began) / 1000).toFixed(1)}s of wall time`);
  await page.screenshot(join(out, 'end.png'));

  const replayed = await evaluate(`${GAME}.flightRecorder.take()`);
  const verdict = replayVerdict({ recorded: recording.screens, replayed: replayed.screens, frames, lookFor, recordedEvents: recording.events ?? [], replayedEvents: replayed.events ?? [] });
  const lines = verdictLines(verdict, { tag, durationMs: recording.durationMs, inputs: recording.inputs.length });
  if (recording.build?.version && version && recording.build.version !== version) {
    lines.unshift(`Note: recorded on build ${recording.build.version}, replayed on ${version}.`);
  } else if (recording.build?.version) {
    lines.unshift(`Recorded on build ${recording.build.version}${recording.build.builtAt ? ` (${recording.build.builtAt})` : ''}.`);
  }
  writeFileSync(join(out, 'report.json'), `${JSON.stringify({ verdict, startIndex, startedOn, recordedOn: starts, recordedEvents: recording.events ?? [], replayedEvents: replayed.events ?? [], replayedScreens: replayed.screens }, null, 2)}\n`);
  writeFileSync(join(out, 'report.txt'), `${lines.join('\n')}\n`);
  console.log(lines.join('\n'));
  exitCode = verdict.appears ? 0 : 1;
} catch (error) {
  console.error(`the replay could not run: ${error.message}`);
} finally {
  await browser.close();
}
process.exit(exitCode);
