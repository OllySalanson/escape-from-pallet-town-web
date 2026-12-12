// Photographs the stage a raid that got out opens on (`ExtractionScene`'s
// moment, `run/resultMoment.ts`) for eight raids - a haul, a catch, a job done,
// an empty one, a team of six, a mission home over a catch, a mission home with
// the partner carried out fainted and one the browser could not save - on a save that has been on one raid, so Oak's next job is
// on its card. It deploys into the vale and ends the raid there on a report
// made here, through the world's own hand-over, so the stage stands in the
// place the raid got out of; the others are opened on the same picture of
// the place. It checks that everything on the stage is inside the window, that
// the place was handed over, and that every find reached the chest.
//
//   node tools/playtest/resultMoment.mjs <test-mode build dir> <out dir> [--window=1280x800 | --phone=<device>] [--clip | --clip=<name>] [--port=CDP port]
//
// `--clip` also records the haul's stage playing in, a frame every 100ms, as
// one animated PNG at half size, and every fourth frame as a picture of its own.
// `--port` uses a browser already running rather than starting one.
// `--phone` plays it in one of `phone.mjs`'s devices, touched before the raid
// ends so the pad is up, as a phone shows it. The raid ends with the browser's
// address bar showing, 60 pixels off the height, and it slides away once the
// result is up, as a phone's does when the page is touched: it checks the
// place the raid got out of still covers the whole stage after.
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { animatedPng, decodePng } from './apng.mjs';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';
import { GAME, SAVE_KEY, deploy, sceneIs } from './deploy.mjs';
import { DEVICES, emulateDevice, touchTap } from './phone.mjs';

const args = process.argv.slice(2);
const [dist, out = 'shots'] = args.filter((arg) => !arg.startsWith('--'));
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const phone = option('phone') ? DEVICES[option('phone')] : undefined;
if (option('phone') && !phone) throw new Error(`unknown phone ${option('phone')}`);
const [width, height] = phone ? [phone.width, phone.height] : (option('window') ?? '1280x800').split('x').map(Number);
// `--clip` records the haul; `--clip=<name>` records another of `REPORTS` (`mission` walks past what it left behind).
const clip = args.includes('--clip') ? 'haul' : option('clip');
if (!dist) throw new Error('resultMoment: name a test-mode build directory');
mkdirSync(out, { recursive: true });

const BASE = '/escape-from-pallet-town-web/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  const relative = normalize(path.slice(BASE.length) || 'index.html');
  try {
    const body = await readFile(join(dist, relative));
    response.writeHead(200, { 'content-type': TYPES[extname(relative)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}${BASE}?testmode=pixels`;
const pageUrl = url;

const group = (pokemon, items) => ({ pokemon, items });
const item = (itemId, label, quantity) => ({ itemId, label, quantity });
const pidgey = { name: 'Pidgey', dexId: 16, level: 7, currentHp: 21, maxHp: 21 };
// The team that walked out: one that grew a level, one most of the way through its own, one that earned nothing.
const mate = (name, dexId, level, fromLevel, barFrom, barTo) => ({ name, dexId, level, currentHp: 20, maxHp: 30, fromLevel, barFrom, barTo });
const team = [mate('Bulbasaur', 1, 13, 12, 0, 0.3), mate('Pikachu', 25, 10, 10, 0.2, 0.75), mate('Pidgey', 16, 8, 8, 0.4, 0.4)];
const pack = { itemId: 'raid-pack', name: 'Raid Pack', squares: 18, fate: 'kept' };
const common = {
  outcome: 'ESCAPED', summary: '', clockLabel: '2:38 used of 3:00', elapsedMs: 158000, durationMs: 180000, haulTier: 'light',
  ledgerHeading: 'Brought home', ledgerEmptyText: 'Nothing was banked.', secured: group([], []), risked: group([], []), gambleVerdict: '',
  securedEmptyText: '', spent: [], dropped: [], progress: [], progressSummary: null, gear: [], gearSummary: null, pack,
  packSummary: null, pressure: [], baseNote: null, saved: true, headline: 'YOU WALKED OUT.', team,
};
const haul = [item('money', 'Pokédollars', 10), item('mooring-rope', 'Mooring Rope', 1), item('lamp-oil', 'Lamp Oil', 1)];
const REPORTS = {
  // The captain's raid of 26 Nov 2026.
  haul: { ...common, eyebrow: 'Out by Deer Gap', closeCall: 'OUT WITH 0:22 LEFT', ledger: group([], haul), ledgerFound: group([], haul), ledgerPaid: group([], []) },
  catch: {
    ...common, eyebrow: 'Out by Mere Path', elapsedMs: 96000,
    ledger: group([pidgey], [item('money', 'Pokédollars', 140), item('super-potion', 'Super Potion', 2)]),
    ledgerFound: group([pidgey], [item('money', 'Pokédollars', 140), item('super-potion', 'Super Potion', 2)]),
    ledgerPaid: group([], []),
    progress: [{ name: 'Bulbasaur', dexId: 1, fromLevel: 6, toLevel: 7, experienceGained: 80, experienceToNextLevel: 40 }],
  },
  job: {
    ...common, eyebrow: 'Out by Millbrook', elapsedMs: 121000, closeCall: 'OUT WITH A HUNTER ON YOUR TAIL',
    contract: { description: 'The case', complete: true, reward: 'A Great Ball' },
    ledger: group([], [item('money', 'Pokédollars', 260), item('great-ball', 'Great Ball', 1), item('radio-valve', 'Radio Valve', 2), item('potion', 'Potion', 3), item('cable-coil', 'Cable Coil', 1), item('thunder-stone', 'Thunder Stone', 1), item('linen-roll', 'Linen Roll', 1)]),
    ledgerFound: group([], [item('money', 'Pokédollars', 200), item('radio-valve', 'Radio Valve', 2), item('potion', 'Potion', 3), item('cable-coil', 'Cable Coil', 1), item('thunder-stone', 'Thunder Stone', 1), item('linen-roll', 'Linen Roll', 1)]),
    ledgerPaid: group([], [item('money', 'Pokédollars', 60), item('great-ball', 'Great Ball', 1)]),
  },
  empty: { ...common, eyebrow: 'Out by Deer Gap', haulTier: 'empty', elapsedMs: 40000, ledger: group([], []), ledgerFound: group([], []), ledgerPaid: group([], []) },
  // A full team of six, which closes up to stand in the room there is.
  six: {
    ...common, eyebrow: 'Out by High Moor', haulTier: 'loaded', elapsedMs: 80000, ledger: group([], haul), ledgerFound: group([], haul), ledgerPaid: group([], []),
    team: [...team, mate('Charmeleon', 5, 18, 17, 0, 0.5), mate('Gyarados', 130, 22, 22, 0.1, 0.6), mate('Butterfree', 12, 14, 14, 0.5, 0.9)],
  },
  // A mission home over a catch, as a new save's first raid ends: the deed is
  // the headline and the ribbon both, and at 800x600 the stage once stood 78
  // pixels over its window with them (the tutorial pass, 6 Dec 2026).
  mission: {
    ...common, eyebrow: 'Out by Westward Road', headline: 'PIDGEY CAUGHT!', elapsedMs: 147000,
    missionsHome: [{ number: 1, title: "JOY'S MEDICINE BAG", itemId: 'medicine-bag' }],
    // What the first raid most often walks out past: the stake's ₽75, and sometimes a disc on the way.
    leftBehind: [item('tm28-dig', 'TM28 DIG', 1), item('money', '₽75', 75)],
    ledger: group([pidgey], [item('money', 'Pokédollars', 32), item('great-ball', 'Great Ball', 2), item('potion', 'Potion', 1)]),
    ledgerFound: group([pidgey], [item('money', 'Pokédollars', 32), item('great-ball', 'Great Ball', 2), item('potion', 'Potion', 1)]),
    ledgerPaid: group([], []),
  },
  // A mission home with the partner carried out fainted, as mission 4 came home
  // on the second session's look (9 Dec 2026): grown a level on the way, and
  // grey on the stage, as YOUR TEAM draws a fainted one.
  fainted: {
    ...common, eyebrow: 'Out by Goat Track', headline: 'YOU GOT OUT!', elapsedMs: 109000,
    missionsHome: [{ number: 4, title: "BROCK'S CRATE", itemId: 'brocks-crate' }],
    team: [{ ...mate('Charmander', 4, 6, 5, 0, 0.1), currentHp: 0 }, mate('Pidgey', 16, 2, 2, 0.3, 0.6)],
    ledger: group([], [item('brocks-crate', "Brock's Crate", 1)]),
    ledgerFound: group([], [item('brocks-crate', "Brock's Crate", 1)]),
    ledgerPaid: group([], []),
  },
  // A raid the browser could not save: nothing went into the chest, so none is drawn.
  unsaved: { ...common, eyebrow: 'Out by Mere Path', haulTier: 'thin', elapsedMs: 70000, saved: false, ledger: group([], haul), ledgerFound: group([], haul), ledgerPaid: group([], []) },
};

/** How much slower the stage plays while it is recorded, and which frames of the recording are also kept as stills. */
const RECORD_RATE = 0.2;
const STILLS = [3, 6, 10, 14, 18, 24];

/** Anything on the stage drawn outside the stage, or over the padding it keeps clear at its head and foot. */
const ESCAPED = `(() => {
  const stage = document.querySelector('[data-moment-stage]');
  if (!stage) return ['no stage'];
  const box = stage.getBoundingClientRect();
  const style = getComputedStyle(stage);
  const top = box.top + parseFloat(style.paddingTop), bottom = box.bottom - parseFloat(style.paddingBottom);
  return [...stage.querySelectorAll('.moment-deed, .moment-haul, .moment-mate, .moment-mate img, .moment-stats, .moment-home, .moment-left, .moment-next, .moment-actions')]
    .filter((node) => { const r = node.getBoundingClientRect(); return r.top < top - 0.5 || r.bottom > bottom + 0.5 || r.left < box.left - 0.5 || r.right > box.right + 0.5; })
    .map((node) => node.className);
})()`;

/** Any two things in the row under the line-up - the money, HOME, what was walked past, the clock - drawn over each other. */
const CROWDED = `(() => {
  const row = [...document.querySelectorAll('[data-moment-stage] .moment-stats > *')];
  const rects = row.map((node) => node.getBoundingClientRect());
  const over = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  return row.flatMap((node, i) => row.slice(i + 1).filter((_, j) => over(rects[i], rects[i + j + 1])).map((other) => node.className + ' over ' + other.className));
})()`;

/** What the stage shows once it has played: where it stands, who is on it and what reached the chest. */
const STAGE = `JSON.stringify((() => {
  const stage = document.querySelector('[data-moment-stage]');
  const game = ${GAME};
  return {
    inPlace: stage.classList.contains('is-in-place') && game.textures.exists('raid-result-place'),
    // One text size for every menu (the cynic's row 3): the stage in the menus' own pixel.
    menuPixel: getComputedStyle(stage).getPropertyValue('--u').trim() === getComputedStyle(document.querySelector('#screens')).getPropertyValue('--px').trim(),
    mates: stage.querySelectorAll('.moment-mate').length,
    flights: stage.querySelectorAll('[data-stow-thing]').length,
    filled: stage.querySelectorAll('.moment-home-cell.is-in').length,
    left: stage.querySelectorAll('.moment-left-cell').length,
    // Each of those where an eye would find it: a box of its own, inside the
    // stage, at full opacity and on top at its middle - a count of cells said
    // nothing about a row a phone's stage had pushed out of sight.
    leftSeen: [...stage.querySelectorAll('.moment-left-cell')].map((cell) => {
      const r = cell.getBoundingClientRect(), s = stage.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return {
        box: [r.left, r.top, r.width, r.height].map(Math.round),
        inStage: r.width > 0 && r.height > 0 && r.left >= s.left - 0.5 && r.right <= s.right + 0.5 && r.top >= s.top - 0.5 && r.bottom <= s.bottom + 0.5,
        opacity: Number(getComputedStyle(cell.closest('.moment-left')).opacity),
        onTop: Boolean(top && cell.contains(top)) || top === cell,
        by: top && !cell.contains(top) ? String(top.className) : null,
      };
    }),
    stowed: stage.classList.contains('is-stowed'),
    chest: stage.querySelector('.moment-chest') !== null,
    fit: [...stage.classList].filter((name) => name.startsWith('is-tight') || name === 'is-small-deed').join(' '),
    lidShut: Number.parseFloat(getComputedStyle(stage.querySelector('.moment-chest') ?? stage).backgroundPositionX) === 0,
  };
})())`;

/** How much of a phone's height its browser's address bar takes while it shows. */
const ADDRESS_BAR = 60;

/** Where the place the raid got out of is drawn, against the stage it must cover from edge to edge. */
const PLACE_COVER = `JSON.stringify((() => {
  const scene = ${GAME}.scene.getScene('extraction');
  const place = scene.children.list.find((each) => each.texture?.key === 'raid-result-place');
  if (!place) return null;
  const b = place.getBounds();
  const stage = { width: scene.scale.width, height: scene.scale.height };
  return { place: [b.x, b.y, b.width, b.height].map(Math.round), stage, covers: b.x <= 0.5 && b.y <= 0.5 && b.right >= stage.width - 0.5 && b.bottom >= stage.height - 0.5 };
})())`;

const browser = option('port') ? attachBrowser(Number(option('port')), { window: { width, height } }) : await launchBrowser({ window: { width, height } });
let faults = 0;
const fault = (why) => {
  faults += 1;
  console.log(`  FAULT ${why}`);
};
try {
  const page = await browser.openPage('about:blank');
  if (phone) await emulateDevice(page, phone);
  const until = (expression, what = expression) => page.waitFor(expression, { what, timeoutMs: 90_000 });
  const press = async (code, holdMs = 60) => {
    await page.keyDown(code);
    await sleep(holdMs);
    await page.keyUp(code);
  };
  const click = async (text) => {
    await until(`(() => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}) && !b.disabled); if (!b) return false; b.click(); return true; })()`, `button "${text}"`);
    await sleep(350);
  };
  // An attached browser keeps the last driver's save: start from none.
  await page.send('Page.navigate', { url: pageUrl });
  await until(`document.readyState === 'complete'`);
  await page.evaluate('localStorage.clear()');
  await deploy(page, pageUrl, { press, click, until, wait: sleep, insertion: 'greystone-vale-farmhouse', level: 12, starter: 'Bulbasaur', team: ['pikachu:10', 'pidgey:8'] });
  await until(sceneIs('world'), 'the raid');
  await sleep(1500);
  const world = `${GAME}.scene.getScene('world')`;
  for (let box = 0; box < 12 && (await page.evaluate(`${world}.dialogBox?.visible === true`)); box += 1) {
    await press('Space');
    await sleep(400);
  }
  // One raid behind it, so Oak's next thing is the first job.
  await page.evaluate(`(() => { const save = JSON.parse(localStorage.getItem('${SAVE_KEY}'));
    save.raidProgress.raidRecord = { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } };
    localStorage.setItem('${SAVE_KEY}', JSON.stringify(save)); })()`);
  // A finger on the empty bar over the stage: the pad comes up, as a phone has it.
  if (phone) {
    await emulateDevice(page, { ...phone, height: phone.height - ADDRESS_BAR });
    await sleep(600);
    const bar = await page.evaluate(`(() => { const c = ${GAME}.canvas.getBoundingClientRect(); return [innerWidth / 2, Math.max(2, c.top / 2)]; })()`);
    await touchTap(page, bar[0], bar[1], 80);
    await sleep(600);
  }
  // The first report ends the raid by the world's own hand-over; the picture of
  // the place it hands over is kept for the reports after it.
  await page.evaluate(`(() => { const plugin = ${world}.scene; const start = plugin.start.bind(plugin);
    plugin.start = (key, data) => { window.__place = data?.place; return start(key, data); }; })()`);
  for (const [name, report] of Object.entries(REPORTS)) {
    const recording = clip === name;
    if (recording) {
      // Slowed for the camera, the stylesheet's moves and the scene's own clock alike, never the game.
      await page.send('Animation.enable');
      await page.send('Animation.setPlaybackRate', { playbackRate: RECORD_RATE });
      await page.evaluate(`${GAME}.scene.getScene('extraction').time.timeScale = ${RECORD_RATE}`);
    }
    if (await page.evaluate(sceneIs('world'))) {
      await page.evaluate(`void ${world}.handOverWithThePlace(${JSON.stringify(report)})`);
    } else {
      await page.evaluate(`void ${GAME}.scene.getScenes(true)[0].scene.start('extraction', { report: ${JSON.stringify(report)}, place: window.__place })`);
    }
    await until(`Boolean(document.querySelector('#screens .menu-overlay [data-moment-stage]')) && document.querySelector('[data-moment-headline]')?.textContent.length > 0 && ${GAME}.scene.getScene('extraction').report.eyebrow === ${JSON.stringify(report.eyebrow)} && ${GAME}.scene.getScene('extraction').report.haulTier === ${JSON.stringify(report.haulTier)}`, `the ${name} result`);
    if (phone && name === Object.keys(REPORTS)[0]) {
      await sleep(800);
      await emulateDevice(page, phone);
    }
    if (recording) {
      const frames = [];
      const stamps = [];
      const started = Date.now();
      let stowedAt = null;
      // Until the chest is shut and the bars and the card have had their second,
      // or, when something was walked past, until the player has walked past it.
      const settle = (await page.evaluate(`document.querySelector('[data-left-walker]') !== null`)) ? 2600 : 1100;
      while (frames.length < 90 && (stowedAt === null || Date.now() - stowedAt < settle / RECORD_RATE)) {
        const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width, height, scale: 0.5 } });
        frames.push(decodePng(Buffer.from(data, 'base64')));
        stamps.push(Date.now() - started);
        if (STILLS.includes(frames.length)) writeFileSync(`${out}/${name}-frame-${String(frames.length).padStart(2, '0')}.png`, Buffer.from(data, 'base64'));
        if (stowedAt === null && (await page.evaluate(`document.querySelector('[data-moment-stage]').classList.contains('is-stowed')`))) stowedAt = Date.now();
        await sleep(320);
      }
      await page.send('Animation.setPlaybackRate', { playbackRate: 1 });
      await page.evaluate(`${GAME}.scene.getScene('extraction').time.timeScale = 1`);
      // Each frame held as long as it stood, brought back to the game's own speed; the last one rests.
      const held = stamps.map((stamp, index) => (index + 1 < stamps.length ? Math.max(20, (stamps[index + 1] - stamp) * RECORD_RATE) : 2000));
      writeFileSync(`${out}/${name}-clip.png`, animatedPng(frames, held));
      console.log(`       recorded ${frames.length} frames over ${Math.round(stamps.at(-1) * RECORD_RATE)}ms of the game`);
    }
    // Played out: the chest is shut, and the bars and the card that follow it have had their second.
    await until(`document.querySelector('[data-moment-stage]').classList.contains('is-stowed')`, `the ${name} stage played out`);
    // And while the last of it comes in: what was walked past, stamped down
    // from half as big again, stood over HOME and the clock as it shrank.
    await sleep(300);
    for (const each of JSON.parse(await page.evaluate(`JSON.stringify(${CROWDED})`))) fault(`drawn over each other as it comes in: ${each}`);
    await sleep(1000);
    await page.screenshot(`${out}/${name}-${width}x${height}.png`);
    const escaped = JSON.parse(await page.evaluate(`JSON.stringify(${ESCAPED})`));
    const words = await page.evaluate(`document.querySelector('[data-moment-stage]')?.innerText.replace(/\\s+/g, ' ').trim()`);
    console.log(`${name.padEnd(6)} ${words}`);
    for (const each of escaped) fault(`drawn off the stage: ${each}`);
    for (const each of JSON.parse(await page.evaluate(`JSON.stringify(${CROWDED})`))) fault(`drawn over each other: ${each}`);
    const stage = JSON.parse(await page.evaluate(STAGE));
    console.log(`       ${JSON.stringify(stage)}`);
    if (!stage.inPlace) fault('the stage does not stand in the place the raid got out of');
    const cover = JSON.parse(await page.evaluate(PLACE_COVER));
    if (cover && !cover.covers) fault(`the place is drawn short of the stage: ${JSON.stringify(cover)}`);
    if (!stage.menuPixel) fault("the stage is not drawn in the menus' one pixel");
    if (stage.mates < report.team.length) fault(`only ${stage.mates} of the team are on the stage`);
    if (stage.filled !== stage.flights) fault(`${stage.flights} things flew and ${stage.filled} squares filled`);
    if (stage.left !== Math.min(2, report.leftBehind?.length ?? 0)) fault(`${report.leftBehind?.length ?? 0} things were walked past and ${stage.left} are shown`);
    for (const cell of stage.leftSeen) {
      if (!cell.inStage || cell.opacity < 0.99 || !cell.onTop) fault(`a cell for what was walked past cannot be seen: ${JSON.stringify(cell)}`);
    }
    if (!stage.stowed || !stage.lidShut) fault('the chest was left open');
    if (stage.chest !== report.saved) fault(report.saved ? 'no chest is drawn' : 'a chest is drawn for a raid that was not saved');
    console.log(`       fitted: ${stage.fit || 'at full size'}`);
  }
} finally {
  await browser.close();
  server.close();
}
if (faults > 0) process.exit(1);
