// Is the music really heard, and really off? The game as it ships, at real speed, with a
// meter where the speakers would be.
//
//   node tools/music/heard.mjs <url> [--phone=small|portrait] [--off]
//
// Asks what a player can do to it: nothing before the first press and music with it, quiet
// while the page is away, the sound button and SETTINGS turning it off and still off after a
// reload. Build with `VITE_EPTW_MUSIC=A` or `=B`; `--off` is for a build with neither, and
// asks that nothing of the music is heard or fetched. On a phone it also says what the music
// costs one six times slower than this machine. Ends badly if any answer is wrong.
import { launchBrowser, sleep } from '../playtest/browser.mjs';
import { GAME, sceneIs } from '../playtest/deploy.mjs';
import { centreOf, DEVICES, emulateDevice, touchTap } from '../playtest/phone.mjs';

const [url, ...flags] = process.argv.slice(2);
const off = flags.includes('--off');
const phone = flags.find((flag) => flag.startsWith('--phone='))?.slice('--phone='.length);
/** Anything under this, in dB, is nothing: the quietest tune is thirty above it. */
const SILENCE_DB = -80;

/** Whatever is sent to the speakers is sent to a meter as well. */
const METER = `(() => {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode && !(to.context instanceof OfflineAudioContext)) {
      const meter = to.context.createAnalyser();
      meter.fftSize = 32768;
      connect.call(this, meter);
      window.__meter = meter;
    }
    return connect.call(this, to, ...rest);
  };
  window.__heardDb = () => {
    const meter = window.__meter;
    if (!meter || meter.context.state !== 'running') return -200;
    const samples = new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(samples);
    return Math.round(10 * Math.log10(samples.reduce((sum, each) => sum + each * each, 0) / samples.length + 1e-20) * 10) / 10;
  };
  window.__slowest = [];
  new PerformanceObserver((list) => window.__slowest.push(...list.getEntries().map((each) => [Math.round(each.startTime), Math.round(each.duration)]))).observe({ type: 'longtask', buffered: true });
})();`;

let wrong = 0;
const check = (what, right, detail) => {
  if (!right) wrong += 1;
  console.log(`${right ? 'yes ' : 'NO  '} ${what}: ${detail}`);
};

const browser = await launchBrowser({ window: { width: 1280, height: 720 } });
try {
  const page = await browser.openPage(null, { init: METER });
  if (phone) await emulateDevice(page, DEVICES[phone]);
  else await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const open = async () => {
    await page.send('Page.navigate', { url });
    await sleep(500);
    await page.waitFor(sceneIs('title'), { timeoutMs: 90_000, what: 'the title' });
    await sleep(2500);
  };
  const db = () => page.evaluate('window.__heardDb()');
  /** The loudest of a few looks, so a rest in a tune is not taken for silence. */
  const loudest = async (looks = 5) => {
    let most = -200;
    for (let look = 0; look < looks; look += 1) {
      await sleep(600);
      most = Math.max(most, await db());
    }
    return most;
  };
  /** A press that chooses nothing: a finger on the sky, or an arrow. */
  const press = () => (phone ? touchTap(page, DEVICES[phone].width / 2, 40) : page.tap('ArrowDown'));
  const settle = async () => {
    await press();
    await sleep(3500);
  };
  /** Presses one of the things in SETTINGS until the foot reads as asked, and says how it reads. */
  const inSettings = async (row, wanted) => {
    if (phone) await touchTap(page, ...(await centreOf(page, '.touch-pad [data-action=settings]')));
    else await page.evaluate(`[...document.querySelectorAll('.controls-bar:not([hidden]) .cb-settings, .stage-frame-settings:not([hidden])')].find((each) => each.getBoundingClientRect().width > 0).click()`);
    await page.waitFor(`document.querySelector('.settings-room .set-thing') !== null`, { what: 'SETTINGS', timeoutMs: 20_000 });
    await sleep(400);
    await page.evaluate(`document.querySelector('${row}').focus()`);
    await sleep(200);
    const says = () => page.evaluate(`(() => { const foot = document.querySelector('.set-foot'); const lit = foot.querySelectorAll('.set-level > .is-lit').length; return (foot.innerText + (lit ? ' ' + lit + ' of 5' : '')).replace(/\\s+/g, ' ').trim(); })()`);
    for (let press = 0; press < 7 && !wanted.test(await says()); press += 1) {
      if (phone) await touchTap(page, ...(await centreOf(page, row)));
      else await page.evaluate(`document.querySelector('${row}').click()`);
      await sleep(350);
    }
    const read = await says();
    await page.evaluate(`document.querySelector('#screens [data-close]').click()`);
    await sleep(900);
    return read;
  };

  const fetched = () => page.evaluate(`performance.getEntriesByType('resource').filter((each) => /musicBox|sampleWorker/.test(each.name)).length`);
  /** How much of ten seconds the page spends on the music, and how much of its time the browser's own sound thread does. */
  const cost = async () => {
    const contexts = [];
    page.on('WebAudio.contextCreated', ({ context }) => contexts.push(context));
    await page.send('WebAudio.enable');
    await page.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    await page.send('Profiler.enable');
    await page.send('Profiler.start');
    await sleep(10_000);
    const { profile } = await page.send('Profiler.stop');
    await page.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const music = new Set(profile.nodes.filter((node) => /musicBox/.test(node.callFrame.url)).map((node) => node.id));
    const spentUs = profile.samples.reduce((sum, id, at) => sum + (music.has(id) ? profile.timeDeltas[at] : 0), 0);
    const live = contexts.find((context) => context.contextState === 'running');
    const { realtimeData } = live ? await page.send('WebAudio.getRealtimeData', { contextId: live.contextId }) : {};
    return `${(spentUs / 10_000).toFixed(1)}ms of each second on a page six times slower; the sound thread ${realtimeData ? `${(realtimeData.renderCapacity * 100).toFixed(1)}% busy at full speed` : 'not measured'}`;
  };

  await open();
  if (off) {
    await settle();
    const heard = await loudest(6);
    const files = await fetched();
    check('switched off, nothing of it is heard or fetched', heard < SILENCE_DB && files === 0, `${heard}dB, ${files} files`);
    await browser.close();
    process.exit(wrong > 0 ? 1 : 0);
  }
  const before = await loudest(3);
  check('silent before the first press', before < SILENCE_DB, `${before}dB`);
  const pressedAt = Date.now();
  await press();
  // The press has its own blip, gone in half a second.
  let first = null;
  await sleep(700);
  while (first === null && Date.now() - pressedAt < 20_000) {
    if ((await db()) > SILENCE_DB) first = Date.now() - pressedAt;
    else await sleep(50);
  }
  await sleep(4000);
  const playing = await loudest();
  check('music with the first press', first !== null && playing > SILENCE_DB, `${playing}dB, there ${first}ms after it`);
  const slow = await page.evaluate(`window.__slowest.filter(([at]) => at > performance.now() - ${Date.now() - pressedAt}).map((each) => each[1])`);
  console.log(`     the page's longest stall since the press: ${Math.max(0, ...slow)}ms`);

  if (phone) console.log(`     it costs ${await cost()}`);

  const hide = (hidden) => page.evaluate(`(Object.defineProperty(document, 'hidden', { configurable: true, get: () => ${hidden} }), document.dispatchEvent(new Event('visibilitychange')), true)`);
  await hide(true);
  await sleep(1800);
  const away = await loudest(2);
  check('quiet while the page is away', away < SILENCE_DB, `${away}dB`);
  await hide(false);
  const back = await loudest(8);
  check('back when the page is', back > SILENCE_DB, `${back}dB`);

  for (const [name, row, on] of [['Sound', '[data-thing="sound"]', /ON/], ['Music', '[data-thing="music"]', /[345] of/]]) {
    const says = await inSettings(row, /OFF/i);
    await sleep(1200);
    const quiet = await loudest(3);
    check(`${name} off in SETTINGS`, /OFF/i.test(says) && quiet < SILENCE_DB, `"${says}", ${quiet}dB`);
    await open();
    await settle();
    const still = await loudest(4);
    check(`${name} still off after a reload and a press`, still < SILENCE_DB, `${still}dB`);
    const again = await inSettings(row, on);
    const heard = await loudest(8);
    check(`${name} on again`, heard > SILENCE_DB, `"${again}", ${heard}dB`);
  }
  if (!phone) {
    await page.tap('KeyN');
    await sleep(1200);
    const muted = await loudest(3);
    check('N, the sound button', muted < SILENCE_DB, `${muted}dB`);
  }
} finally {
  await browser.close();
}
process.exit(wrong > 0 ? 1 : 0);
