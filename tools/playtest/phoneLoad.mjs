// How long the game takes to load on a phone, timed the way a phone would see
// it: an Android phone's user agent (Phaser fetches six files at a time there),
// a mobile network's delay and bandwidth, and an empty cache unless --warm.
//
//   node tools/playtest/phoneLoad.mjs <url> [--network=4g|slow4g|3g] [--warm]
//        [--stall=0.01] [--hold=<regex>] [--runs=1] [--port=<CDP port>]
//        [--json=out.json] [--shots=<dir>]
//
// It prints, for each run, the seconds to the boot's loading bar (the game's
// first script part has arrived and run), to the bar's end, to the title
// screen, and to the scenes past the title being in (the later script part,
// `src/game/assets/laterScript.ts`; the same moment as the bar on a build from
// before the split), and the requests and bytes it took. `--stall=p` holds
// that fraction of the game's own image requests forever, as a dropped
// connection on a phone does, which is how the bar that stopped part-way (the
// captain, 3 Dec 2026) is played on purpose; `--hold=<regex>` holds the first
// request whose address matches, such as `--hold=gameScenes-` for the later
// part. Chromium keeps nothing in its cache from a server whose certificate it
// was told to ignore, as `pagesLikeServer.mjs`'s is, so there the later part's
// import downloads it a second time, which the live site's does not. `--shots` photographs the phone's screen every five
// seconds of the load and once at the title. `--port` drives a browser somebody else started (the
// machine's own, which its watchdog can see); without it one is launched.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { attachBrowser, launchBrowser, sleep } from './browser.mjs';

/** Chrome DevTools' own throttling presets, in bytes per second and milliseconds. */
export const NETWORKS = {
  '4g': { latency: 150, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 },
  slow4g: { latency: 562.5, downloadThroughput: (1.4 * 1024 * 1024) / 8, uploadThroughput: (675 * 1024) / 8 },
  // No throttling: what is left is this machine's own processor and disk.
  none: { latency: 0, downloadThroughput: -1, uploadThroughput: -1 },
  '3g': { latency: 300, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 },
};

const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7a) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

/** A run gives up here: a bar stopped this long is a bar a player reloads. */
const GIVE_UP_MS = 240_000;

function option(name, fallback) {
  const found = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  return found ? found.slice(name.length + 3) : fallback;
}

async function measure(page, url, { network, warm, stall, hold, shots }) {
  const requests = new Map();
  let stalled = 0;
  page.on('Network.requestWillBeSent', ({ requestId, request }) => {
    requests.set(requestId, { url: request.url, bytes: 0, done: false, failed: false });
  });
  page.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
    const entry = requests.get(requestId);
    if (entry) {
      entry.bytes = encodedDataLength;
      entry.done = true;
    }
  });
  page.on('Network.loadingFailed', ({ requestId }) => {
    const entry = requests.get(requestId);
    if (entry) {
      entry.failed = true;
    }
  });
  if (stall > 0 || hold) {
    // Held and never answered: what a request on a dead mobile connection does.
    let held = false;
    page.on('Fetch.requestPaused', ({ requestId, request }) => {
      if (stall > 0 && /\.png(\?|$)/.test(request.url) && Math.random() < stall) {
        stalled += 1;
        return;
      }
      if (hold && !held && new RegExp(hold).test(request.url)) {
        held = true;
        stalled += 1;
        return;
      }
      void page.send('Fetch.continueRequest', { requestId }).catch(() => undefined);
    });
    await page.send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
  }
  // A first visit: nothing in the cache. Cleared rather than disabled, so the
  // game's own second asks for a file (a menu's picture) are answered from it
  // as on a real phone.
  if (!warm) {
    await page.send('Network.clearBrowserCache');
  }
  // `pagesLikeServer.mjs`'s certificate is its own.
  await page.send('Security.setIgnoreCertificateErrors', { ignore: true });
  await page.send('Network.emulateNetworkConditions', { offline: false, ...NETWORKS[network] });
  await page.send('Emulation.setUserAgentOverride', { userAgent: ANDROID_CHROME, platform: 'Linux armv8l' });
  await page.send('Emulation.setDeviceMetricsOverride', {
    width: 412, height: 915, deviceScaleFactor: 1, mobile: true,
    screenOrientation: { type: 'portraitPrimary', angle: 0 },
  });
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  const started = Date.now();
  await page.send('Page.navigate', { url });
  const marks = { bar: null, barEnd: null, title: null, scenes: null, lastProgress: 0, stuckAt: null };
  let lastChange = Date.now();
  let nextShot = 0;
  const shoot = async (name) => {
    if (shots) {
      await page.screenshot(join(shots, `${network}${stall > 0 ? '-stall' : ''}-${name}.png`)).catch(() => undefined);
    }
  };
  for (;;) {
    const state = await page
      .evaluate(`(() => {
        const game = window.__escapeFromPalletTownGame__;
        if (!game || !game.scene) return { phase: 'script' };
        const boot = game.scene.getScene('boot');
        const title = game.scene.isActive('title') || game.scene.isActive('starter') || game.scene.isActive('base');
        const base = game.scene.getScene('base');
        const scenes = Boolean(base) && base.standIn !== true;
        return { phase: title ? 'title' : 'boot', scenes, progress: boot && boot.load ? boot.load.progress : 0, loading: boot && boot.load ? boot.load.isLoading() : false };
      })()`)
      .catch(() => ({ phase: 'script' }));
    const now = Date.now() - started;
    if (shots && now >= nextShot) {
      await shoot(`${String(nextShot / 1000).padStart(3, '0')}s`);
      nextShot += 5000;
    }
    if (state.phase !== 'script' && marks.bar === null) {
      marks.bar = now;
    }
    if (state.phase === 'boot' && state.progress !== marks.lastProgress) {
      marks.lastProgress = state.progress;
      lastChange = Date.now();
    }
    if (state.phase === 'boot' && state.progress >= 1 && marks.barEnd === null) {
      marks.barEnd = now;
    }
    if (state.phase === 'title' && marks.title === null) {
      marks.barEnd ??= now;
      marks.title = now;
      await shoot('title');
    }
    if (state.scenes && marks.scenes === null) {
      marks.scenes = now;
    }
    if (marks.title !== null && marks.scenes !== null) {
      break;
    }
    if (now > GIVE_UP_MS || (marks.bar !== null && Date.now() - lastChange > 60_000)) {
      marks.stuckAt = marks.lastProgress;
      marks.waitingOn = await page
        .evaluate(`(() => { const load = window.__escapeFromPalletTownGame__.scene.getScene('boot').load; return [...load.inflight.entries, ...load.list.entries].map((file) => file.src + ' ' + file.state + ' ' + file.retryAttempts + ' ' + (file.xhrLoader ? file.xhrLoader.timeout : '-')); })()`)
        .catch(() => null);
      break;
    }
    await sleep(100);
  }
  const all = [...requests.values()];
  const kinds = {};
  for (const entry of all) {
    const path = new URL(entry.url, url).pathname;
    const kind = /\/assets\/([^/]+)\//.exec(path)?.[1] ?? path.split('.').pop();
    kinds[kind] = (kinds[kind] ?? 0) + 1;
  }
  return {
    network,
    warm,
    stall,
    ...(hold ? { hold } : {}),
    stalled,
    seconds: {
      bar: marks.bar === null ? null : marks.bar / 1000,
      barEnd: marks.barEnd === null ? null : marks.barEnd / 1000,
      title: marks.title === null ? null : marks.title / 1000,
      scenes: marks.scenes === null ? null : marks.scenes / 1000,
    },
    stuckAt: marks.stuckAt,
    ...(marks.waitingOn ? { waitingOn: marks.waitingOn } : {}),
    requests: all.length,
    failed: all.filter((entry) => entry.failed).length,
    kinds,
    megabytes: Number((all.reduce((sum, entry) => sum + entry.bytes, 0) / 1024 / 1024).toFixed(2)),
  };
}

async function main() {
  const url = process.argv[2];
  if (!url || url.startsWith('--')) {
    throw new Error('usage: node tools/playtest/phoneLoad.mjs <url> [--network=4g|slow4g|3g] [--warm] [--stall=p] [--hold=regex] [--runs=n] [--port=n]');
  }
  const network = option('network', '4g');
  if (!(network in NETWORKS)) {
    throw new Error(`--network is one of ${Object.keys(NETWORKS).join(', ')}`);
  }
  const warm = process.argv.includes('--warm');
  const stall = Number(option('stall', '0'));
  const runs = Number(option('runs', '1'));
  const port = option('port', null);
  const browser = port ? attachBrowser(Number(port)) : await launchBrowser();
  const results = [];
  try {
    for (let run = 0; run < runs; run += 1) {
      const page = await browser.openPage('about:blank');
      if (warm) {
        // Once to fill the cache, then the timed load.
        await page.send('Network.enable');
        await page.send('Network.setCacheDisabled', { cacheDisabled: false });
        await page.send('Security.setIgnoreCertificateErrors', { ignore: true });
        await page.send('Page.navigate', { url });
        await page.waitFor(`(() => { const g = window.__escapeFromPalletTownGame__; return g && g.scene && g.scene.isActive('title'); })()`, { timeoutMs: GIVE_UP_MS });
      }
      const result = await measure(page, url, { network, warm, stall, hold: option('hold', null), shots: option('shots', null) });
      results.push(result);
      console.log(JSON.stringify(result));
      await page.close();
    }
  } finally {
    await browser.close();
  }
  const json = option('json', null);
  if (json) {
    writeFileSync(json, `${JSON.stringify(results, null, 2)}\n`);
  }
}

await main();
