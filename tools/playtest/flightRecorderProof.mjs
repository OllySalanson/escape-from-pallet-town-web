// The flight recorder end to end, against a local stand-in for the game's
// project, nothing sent anywhere real:
//
//   node tools/playtest/flightRecorderProof.mjs <dev server url> <out dir>
//
// 1. Plays a raid as a player does, in a page whose every request to the real
//    project is answered by `tools/feedback/standIn.mjs` instead: deploys,
//    stands still long enough for the recorder to copy the game, then walks
//    onto the nearest cache holding the arrow down the whole way, and a beat
//    after (the captain's crate that flashed, fixed by #1075 - on a build from
//    before it the search opens and the held arrow shuts it on the next frame).
// 2. Says what happened on screen there, presses F, types a line and SENDs,
//    and checks the stand-in now holds the message with its recording.
// 3. Sends one session piece the way the published game does
//    (`sessionTape.ts`'s `sendPiece`), through the same stand-in.
// 4. Runs the collector against the stand-in, which writes the message's
//    folder with `recording.json` and hands the note line to a stand-in note
//    script (`--note-with`), and prints the folder, ready for `replay.mjs`.
//
// The page is the plain game at the display's rate, never stepped: what is
// recorded is a player's real timing. Exit code 1 is a broken promise.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, deploy, sceneIs } from './deploy.mjs';
import { startStandIn } from '../feedback/standIn.mjs';

const args = process.argv.slice(2);
const [url = 'http://localhost:5173/', out = 'flight-recorder-proof'] = args.filter((arg) => !arg.startsWith('--'));
mkdirSync(out, { recursive: true });
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};

const STUB_TURNSTILE = `window.turnstile = { render(element, options) { setTimeout(() => options.callback('stand-in-token'), 100); return 'w'; }, remove() {} };`;
const standIn = await startStandIn();
console.log(`stand-in at ${standIn.url}`);

const browser = await launchBrowser({ window: { width: 1280, height: 800 } });
try {
  const page = await browser.openPage('about:blank', { project: true, init: STUB_TURNSTILE });
  // Every request to the real project is answered by the stand-in.
  await page.send('Fetch.enable', { patterns: [{ urlPattern: '*supabase.co*', requestStage: 'Request' }, { urlPattern: '*challenges.cloudflare.com*', requestStage: 'Request' }] });
  page.on('Fetch.requestPaused', ({ requestId, request }) => {
    const target = new URL(request.url);
    if (target.hostname.includes('cloudflare')) {
      void page.send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'text/javascript' }], body: Buffer.from('').toString('base64') });
      return;
    }
    void (async () => {
      // The entries carry the bytes as they were; `postData` is text, and a PNG or a gzip through it is mangled.
      const body = request.postDataEntries
        ? Buffer.concat(request.postDataEntries.map((entry) => Buffer.from(entry.bytes ?? '', 'base64')))
        : request.postData;
      const answered = await fetch(`${standIn.url}${target.pathname}${target.search}`, {
        method: request.method,
        headers: Object.fromEntries(Object.entries(request.headers).filter(([name]) => !['host', 'content-length'].includes(name.toLowerCase()))),
        ...(request.method === 'GET' || request.method === 'HEAD' || body === undefined ? {} : { body }),
      });
      const bytes = Buffer.from(await answered.arrayBuffer());
      await page.send('Fetch.fulfillRequest', {
        requestId,
        responseCode: answered.status,
        responseHeaders: [...answered.headers.entries()].map(([name, value]) => ({ name, value })),
        body: bytes.toString('base64'),
      });
    })().catch((error) => console.error(`stand-in forward failed: ${error.message}`));
  });
  // The plain game, as a player has it: deploy reloads the page on its own address.
  await page.send('Page.navigate', { url });
  await page.waitFor(sceneIs('title'), { timeoutMs: 90_000 });
  await sleep(800);

  const press = async (code, holdMs = 60) => {
    await page.keyDown(code);
    await sleep(holdMs);
    await page.keyUp(code);
    await sleep(120);
  };
  const until = (expression, what = expression) => page.waitFor(expression, { timeoutMs: 60_000, what });
  const click = (text) =>
    until(
      `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`,
      `button "${text}"`,
    );
  await deploy(page, url, { press, click, until, wait: sleep, raids: 3 });
  await until(`${sceneIs('world')} && !${GAME}.scene.getScene('world').isWarping`, 'the raid');
  console.log('in the raid');

  // The nearest cache on the ground that has not been opened.
  const cache = await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world');
    const c = w.collisionData, H = c.length, W = c[0].length, s = w.currentTile, id = (x, y) => y * W + x;
    const steps = new Map([[id(s.x, s.y), 0]]); const queue = [[s.x, s.y]];
    while (queue.length) { const [x, y] = queue.shift();
      for (const [dx, dy] of [[0,-1],[0,1],[-1,0],[1,0]]) { const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || steps.has(id(nx, ny)) || w.isBlocked({ x: nx, y: ny })) continue;
        steps.set(id(nx, ny), steps.get(id(x, y)) + 1); queue.push([nx, ny]); } }
    const caches = w.poisHere().filter((p) => p.reward.length > 0 && !p.locked && !p.effect && !w.activatedPoiIds.has(p.id) && steps.has(id(p.position.x, p.position.y)) && steps.get(id(p.position.x, p.position.y)) >= 3);
    caches.sort((a, b) => steps.get(id(a.position.x, a.position.y)) - steps.get(id(b.position.x, b.position.y)));
    const p = caches[0]; return p ? { id: p.id, label: p.label, position: p.position, steps: steps.get(id(p.position.x, p.position.y)) } : null; })()`);
  if (!cache) throw new Error('no cache to walk onto');
  console.log(`standing still for the recorder, then walking onto ${cache.label} at ${cache.position.x},${cache.position.y}, ${cache.steps} steps off`);

  // Standing still long enough that the recorder copies the game here.
  await sleep(33_000);

  const nextKey = (goal) => page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world');
    const c = w.collisionData, H = c.length, W = c[0].length, s = w.currentTile, id = (x, y) => y * W + x;
    if (s.x === ${goal.x} && s.y === ${goal.y}) return { arrived: true };
    const prev = new Map([[id(s.x, s.y), null]]); const queue = [[s.x, s.y]];
    while (queue.length) { const [x, y] = queue.shift(); if (x === ${goal.x} && y === ${goal.y}) break;
      for (const [dx, dy, k] of [[0,-1,'ArrowUp'],[0,1,'ArrowDown'],[-1,0,'ArrowLeft'],[1,0,'ArrowRight']]) { const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(id(nx, ny)) || w.isBlocked({ x: nx, y: ny })) continue;
        prev.set(id(nx, ny), [x, y, k]); queue.push([nx, ny]); } }
    let cur = [${goal.x}, ${goal.y}], key = null; if (!prev.has(id(cur[0], cur[1]))) return { unreachable: true };
    for (;;) { const p = prev.get(id(cur[0], cur[1])); if (!p) break; key = p[2]; cur = [p[0], p[1]]; } return { key }; })()`);
  let held = null;
  for (let guard = 0; guard < 600; guard += 1) {
    // A line said on the way (Oak on the radio, a local): read and on, as a player does.
    if (await page.evaluate(`Boolean(${GAME}.scene.getScene('world').dialogBox?.visible || ${GAME}.scene.getScene('world').trainerPrompt)`)) {
      if (held) await page.keyUp(held);
      held = null;
      await press('Space');
      continue;
    }
    if (!(await page.evaluate(sceneIs('world')))) throw new Error('left the raid on the way to the cache');
    const next = await nextKey(cache.position);
    if (next.arrived || next.unreachable) break;
    if (next.key !== held) {
      if (held) await page.keyUp(held);
      held = next.key;
      await page.keyDown(held);
    }
    await sleep(15);
  }
  // Still held a moment after the step lands, as a player's finger is.
  await sleep(400);
  if (held) await page.keyUp(held);
  await sleep(400);
  const after = await page.evaluate(`(() => { const w = ${GAME}.scene.getScene('world'); return { open: w.search !== null, opened: w.activatedPoiIds.has(${JSON.stringify(cache.id)}), tile: w.currentTile }; })()`);
  await page.screenshot(join(out, 'after-walking-on.png'));
  console.log(`after the held walk: search ${after.open ? 'OPEN' : 'CLOSED'}, cache ${after.opened ? 'opened' : 'not opened'}, player at ${after.tile.x},${after.tile.y}`);

  // F, a line, SEND.
  await press('KeyF');
  await until(`!!document.querySelector('#feedback-text')`, 'the feedback panel');
  await page.evaluate(`(() => { const box = document.querySelector('#feedback-text'); box.value = 'the crate flashed when I walked onto it holding the arrow (flight recorder proof)'; box.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await page.screenshot(join(out, 'panel.png'));
  await click('Send');
  await until(`/Message extracted/i.test(document.querySelector('.feedback-outcome')?.textContent ?? '')`, 'the message sent');
  const row = standIn.rows.at(-1);
  check(Boolean(row?.recording_path), `the stand-in holds the message ${row?.tag} with its recording (${row?.recording_path})`);
  check(standIn.files.has(row?.recording_path ?? ''), `and the recording itself (${standIn.files.get(row?.recording_path ?? '')?.bytes.length ?? 0} bytes gzipped)`);

  // One session piece, as the published game sends one.
  const piece = await page.evaluate(`(async () => {
    const tape = await import('/src/game/feedback/sessionTape.ts');
    const recorder = await import('/src/game/feedback/flightRecorder.ts');
    // A recorder of its own: this page plays the plain game, which has no test handle to read one from.
    let now = 0;
    const own = new recorder.FlightRecorder({ now: () => now, wallClock: () => Date.now(), scenes: () => [], menus: () => '', storage: () => ({}), window: () => ({ width: 1280, height: 800, pixelRatio: 1 }), session: () => 'proof' });
    for (let frame = 0; frame < 60; frame += 1) { now += 16.7; own.frameStarted(16.7); own.frameEnded(); }
    const recording = own.take();
    const body = await recorder.packRecording(recording);
    await tape.sendPiece({ session: crypto.randomUUID(), visitor: crypto.randomUUID(), playerName: 'PROOF', build: 'dev', piece: 0, body });
    return body.size;
  })()`);
  const pieces = [...standIn.files.keys()].filter((name) => name.startsWith('sessions:'));
  check(pieces.length === 1, `a session piece reached the stand-in (${pieces.join(', ')}: ${piece})`);
  await page.close();
} finally {
  await browser.close();
}

// The collector, against the stand-in, with a note script standing in for the owner's inbox.
const inbox = join(out, 'inbox');
mkdirSync(inbox, { recursive: true });
const noteScript = join(out, 'note.sh');
writeFileSync(noteScript, `#!/usr/bin/env bash\nprintf '%s\\n' "$*" >> '${resolve(inbox)}/notes.txt'\n`);
chmodSync(noteScript, 0o755);
const collected = join(out, 'collected');
// Asynchronously: the stand-in answers from this same process.
const { stdout: printed } = await promisify(execFile)('npx', ['--no-install', 'vite-node', 'tools/feedback/collect.mts', '--', `--out=${collected}`, '--quiet', `--note-with=${resolve(noteScript)}`], {
  encoding: 'utf8',
  env: { ...process.env, SUPABASE_URL: standIn.url, SUPABASE_SERVICE_ROLE_KEY: 'stand-in' },
});
console.log(printed.trim());
const folder = readdirSync(collected).find((name) => /FB-/.test(name));
check(Boolean(folder) && existsSync(join(collected, folder, 'recording.json')), `the collector wrote ${folder}/recording.json`);
const notes = existsSync(join(inbox, 'notes.txt')) ? readFileSync(join(inbox, 'notes.txt'), 'utf8') : '';
check(/came with the last two minutes of play/.test(notes) && !/crate flashed/.test(notes), `the note inbox was handed one line, without the player's words: ${notes.trim()}`);
await standIn.stop();
if (folder) console.log(`replay it: node tools/playtest/replay.mjs <test-mode build url> "${join(collected, folder)}"`);
process.exit(failures.length > 0 ? 1 : 0);
