// Every piece of the town, on the day it comes home, on a phone: is the whole
// of it in the picture before the player is let go (`whereToSeeIt` in
// `src/game/base/harbourCloud.ts`)?
//
//   node tools/playtest/cameHome.mjs <pixels build url> <out dir> [--phone=portrait|small|laptop] [--missions=1,2,...] [--clip=2] [--reward] [--before]
//
// For each mission a save with its thing home is come back to with CONTINUE.
// OAK's walk and every box on it are played, the film of the piece coming home
// is skipped once it has begun, and the camera is read every 50ms from then
// until the player has it back. Prints how much of the place was seen, and for
// how long, and keeps a picture of the harbour as the film ends (`-a`), with the
// place a moment into its sparkle (`-b`), and given back (`-c`).
// `--clip` keeps every frame of those missions as well, in a folder each.
// `--reward` goes on through OAK's walk to whoever wanted the thing, and keeps the
// line that says what they gave (`-d`), printed too.
// Fails on a place that is never all in the picture, or a camera that does not
// come back; `--before` is an older build, looked at and not judged.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, sleep } from './browser.mjs';
import { GAME, MISSION_LADDER, SAVE_KEY, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice } from './phone.mjs';

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const list = (name) => option(name)?.split(',').map(Number);
const [url, out] = args.filter((arg) => !arg.startsWith('--'));
const device = option('phone') === 'laptop' ? { ...DEVICES.desktop, height: 720 } : DEVICES[option('phone') ?? 'portrait'];
if (!url || !out || !device) {
  console.error('usage: cameHome.mjs <pixels build url> <out dir> [--phone=portrait|small] [--missions=1,2,...] [--clip=2] [--before]');
  process.exit(2);
}
const missions = list('missions') ?? MISSION_LADDER.map((_id, index) => index + 1);
const clips = list('clip') ?? [];
const FRAME_MS = 50;
const TILE = 16;
const BASE = `${GAME}.scene.getScene('base')`;
/** What stands in each place, read off its source: an older build has no word for it. */
const STANDS = [...readFileSync(new URL('../../src/game/base/harbourCloud.ts', import.meta.url), 'utf8').matchAll(/stands: \{ x: (\d+), y: (\d+), width: (\d+), height: (\d+) \}/g)].map((found) => found.slice(1).map(Number));
if (STANDS.length !== MISSION_LADDER.length) throw new Error(`${STANDS.length} places in harbourCloud.ts, and ${MISSION_LADDER.length} missions`);
mkdirSync(out, { recursive: true });

const browser = await launchBrowser({ window: { width: device.width, height: device.height } });
const failures = [];
try {
  const page = await browser.openPage('about:blank');
  await emulateDevice(page, { ...device, deviceScaleFactor: 1 });
  const address = new URL(url);
  address.searchParams.set('testmode', 'pixels');
  address.searchParams.set('films', '');
  const step = (ms) => page.evaluate(`${GAME}.stepFrames(${Math.max(1, Math.round(ms / FRAME_MS))}, ${FRAME_MS})`);
  const until = async (expression, what, tries = 900) => {
    for (let guard = 0; guard < tries; guard += 1) {
      if (await page.evaluate(expression)) return;
      await step(FRAME_MS * 2);
    }
    throw new Error(`never saw ${what}`);
  };
  const shoot = async (path) => {
    // A key takes a phone out of touch play; a touch puts it back, as the phone would show it.
    await page.evaluate(`void window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' }))`);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(path, Buffer.from(data, 'base64'));
  };
  const press = async (key = 'Space') => {
    await page.keyDown(key);
    await step(FRAME_MS);
    await page.keyUp(key);
    await step(FRAME_MS);
  };
  const title = async () => {
    await page.send('Page.navigate', { url: address.href });
    await page.waitFor(sceneIs('title'), { what: 'the title', timeoutMs: 90_000 });
    await sleep(300);
  };
  await title();
  await page.tap('Space');
  await page.waitFor(`(() => { const film = ${GAME}.scene.getScenes(true).find((s) => s.scene.key === 'film'); return film?.describeForTest?.().skippable === true || (${BASE}?.choosing === true && ${BASE}.ready); })()`, { what: 'the opening film', timeoutMs: 60_000 });
  if (await page.evaluate(sceneIs('film'))) await page.tap('KeyQ');
  await page.waitFor(`${BASE}?.choosing === true && ${BASE}.ready`, { what: 'the rail', timeoutMs: 60_000 });
  await page.evaluate(`void ${BASE}.takeStarterForDriver('charmander')`);
  await page.waitFor(`localStorage.getItem('${SAVE_KEY}') !== null`, { what: 'a game', timeoutMs: 60_000 });
  const game = await page.evaluate(`localStorage.getItem('${SAVE_KEY}')`);

  for (const mission of missions) {
    const save = JSON.parse(game);
    const thing = MISSION_LADDER[mission - 1];
    Object.assign(save.raidProgress, {
      cloudEarned: mission,
      cloudLifted: mission - 1,
      firstWordsHeard: ['lab', 'stakes'],
      arenaTaleTold: 99,
      raidRecord: { 'greystone-vale': { deployed: mission, extracted: mission, wiped: 0 } },
      errands: MISSION_LADDER.slice(0, mission).map((id) => ({ id, status: id === thing ? 'started' : 'completed', found: 1, lossesHeard: 0 })),
    });
    save.stash.items[thing] = 1;
    await page.evaluate(`localStorage.setItem('${SAVE_KEY}', ${JSON.stringify(JSON.stringify(save))})`);
    await title();
    await page.evaluate(`${GAME}.pauseLoop()`);
    await until(`${GAME}.scene.getScene('title').choice === 'continue'`, 'CONTINUE');
    await step(500);
    await press();
    await until(`${sceneIs('base')} && ${BASE}.ready && !${BASE}.leaving && Boolean(${BASE}.cloud)`, 'the harbour');
    // OAK's walk and what is said on it, until the piece is coming home.
    const filmIsOn = `${GAME}.scene.getScenes(true).some((s) => s.scene.key === 'film' && s.describeForTest().film === 'homecoming')`;
    for (let guard = 0; guard < 900 && !(await page.evaluate(filmIsOn)); guard += 1) {
      if (await page.evaluate(`${BASE}.dialogBox.visible`)) await press();
      else await step(100);
    }
    await until(`${GAME}.scene.getScene('film').describeForTest().skippable === true`, `the film of ${thing}`);
    await press('KeyQ');
    await until(`!${sceneIs('film')} && ${BASE}.scene.isActive()`, 'the harbour after it', 60);

    const [x, y, width, height] = STANDS[mission - 1].map((tiles) => tiles * TILE);
    const look = () => page.evaluate(`(() => { const b = ${BASE}; const v = b.cameras.main.worldView; const across = Math.min(${x + width}, v.right) - Math.max(${x}, v.x); const down = Math.min(${y + height}, v.bottom) - Math.max(${y}, v.y); const film = ${sceneIs('film')}; return { film, seen: film ? 0 : Math.max(0, across) * Math.max(0, down) / ${width * height}, view: [Math.round(v.x), Math.round(v.y)], away: Boolean(b.cloudLook), sparkles: Boolean(b.cloud?.sparkle), waking: Boolean(b.cloud?.waking), player: b.player.x > v.x && b.player.x + 16 < v.right && b.player.y > v.y && b.player.y + 16 < v.bottom }; })()`);
    const name = `${String(mission).padStart(2, '0')}-${thing}`;
    const clip = clips.includes(mission) ? join(out, name) : null;
    if (clip) mkdirSync(clip, { recursive: true });
    await shoot(join(out, `${name}-a.png`));
    const first = await look();
    let best = { seen: -1 };
    let wholeMs = 0;
    let sparkling = 0;
    let at = 0;
    let last = first;
    for (let done = 0; at < 6000 && done < 6; at += FRAME_MS) {
      if (clip) await shoot(join(clip, `${String(at / FRAME_MS).padStart(4, '0')}.png`));
      await step(FRAME_MS);
      last = await look();
      if (last.seen > 0.97 && last.sparkles && !last.film) wholeMs += FRAME_MS;
      if (last.sparkles && !last.film) {
        best = last.seen > best.seen ? last : best;
        sparkling += FRAME_MS;
        // A moment in: the last of the film's fade lies over the first of it.
        if (sparkling === 600) await shoot(join(out, `${name}-b.png`));
      }
      done = !last.film && (last.away || last.waking || last.sparkles) ? 0 : done + 1;
    }
    await shoot(join(out, `${name}-c.png`));
    console.log(`${name}: ${Math.round(first.seen * 100)}% of it in the picture as the film ends, ${Math.round(Math.max(0, best.seen) * 100)}% as it sparkles, all of it for ${wholeMs}ms, given back after ${at}ms${last.player ? '' : ' WITHOUT THE PLAYER'}`);
    if (args.includes('--reward')) {
      const box = () => page.evaluate(`(() => { const box = ${BASE}.dialogBox; return { up: box.visible, whole: box.isCurrentMessageComplete, text: box.visible ? box.textObject.text.replace(/\\s+/g, ' ').trim() : '' }; })()`);
      let given = null;
      for (let guard = 0; guard < 900 && given === null; guard += 1) {
        const now = await box();
        if (now.text.startsWith('You received')) {
          if (now.whole) given = now.text;
          else await step(100);
        } else if (now.up) await press();
        else await step(100);
      }
      // Across from them, caught and held up.
      await step(1200);
      await shoot(join(out, `${name}-d.png`));
      console.log(`${name}: ${given ?? 'nothing was given'}`);
      if (given === null) failures.push(`${name}: nobody said what they gave`);
    }
    if (wholeMs < 700) failures.push(`${name} is all in the picture for ${wholeMs}ms`);
    if (!last.player || last.away) failures.push(`${name}: the camera does not come back to the player`);
  }
} finally {
  await browser.close();
}
if (failures.length > 0 && !args.includes('--before')) {
  console.error(failures.join('\n'));
  process.exit(1);
}
