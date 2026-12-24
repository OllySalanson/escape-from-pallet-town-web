// A headless Chromium for one verification session, and the page inside it.
// No dependencies: Node's own WebSocket speaks CDP. See README.md beside this.
//
//   const browser = await launchBrowser();            // OS-chosen CDP port
//   const page = await browser.openPage(url);
//   await page.tap('Space');  await page.evaluate('1 + 1');
//   await page.freeze();  /* think for as long as you like */  await page.thaw();
//   await browser.close();                            // always, in a finally
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { constants, homedir, tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { lowerOwnPriority } from '../lowPriority.mjs';
import { paleWords } from './paleWords.mjs';

/** 1x stage zoom: the largest logical screen with nothing spent on scaling it up. */
export const LOGIC_WINDOW = { width: 400, height: 256 };
/** 3x, for the screenshots that are judged by eye. Nine times the pixels per frame. */
export const PIXEL_WINDOW = { width: 1200, height: 768 };

/**
 * Writes a captured frame, making its folder first: a driver handed a fresh
 * output folder used to photograph the whole run and then die on the first
 * write (tour.mjs, gridtour.mjs, makerGates.mjs and a dozen more).
 */
export function writeScreenshot(path, base64) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.from(base64, 'base64'));
}

/**
 * Whatever ends the driver ends what it started. Node runs its `exit`
 * listeners when a script finishes or throws, and not when a signal stops it:
 * a `timeout` that ran out on a slow real-speed raid left a whole browser
 * running under nobody (14 Nov 2026), which is what has run this box out of
 * memory before. So a signal becomes an exit, with the code a shell would
 * have reported for it.
 */
export function stopWithDriver(stop) {
  process.once('exit', stop);
  for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP']) {
    process.once(signal, () => process.exit(128 + constants.signals[signal]));
  }
}

const KEYS = {
  ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39,
  Space: 32, Enter: 13, Escape: 27, Tab: 9, Delete: 46, Backspace: 8,
  PageUp: 33, PageDown: 34, Home: 36, End: 35,
};

function keyDescription(code) {
  const single = /^Key([A-Z])$/.exec(code);
  if (single) {
    return { code, key: single[1].toLowerCase(), windowsVirtualKeyCode: single[1].charCodeAt(0) };
  }
  const digit = /^Digit([0-9])$/.exec(code);
  if (digit) {
    return { code, key: digit[1], windowsVirtualKeyCode: digit[1].charCodeAt(0) };
  }
  if (!(code in KEYS)) {
    throw new Error(`unknown key ${code}`);
  }
  const key = code === 'Space' ? ' ' : code;
  // `text` is what makes Chromium run a key's default action, so without it
  // Enter moved focus around a DOM menu and activated nothing: a driver could
  // only ever click. Space carries it for the same reason.
  const text = code === 'Space' ? ' ' : code === 'Enter' ? '\r' : undefined;
  return { code, key, windowsVirtualKeyCode: KEYS[code], ...(text === undefined ? {} : { text }) };
}

function findChromium() {
  if (process.env.EPTW_CHROME) {
    return process.env.EPTW_CHROME;
  }
  const cache = join(homedir(), '.cache', 'ms-playwright');
  // Newest build first by its number, not its name: a string sort put an old
  // chromium-815036 (no chrome-linux64 in it) ahead of chromium-1243.
  const binary = existsSync(cache)
    ? readdirSync(cache)
        .filter((name) => /^chromium-\d+$/.test(name))
        .sort((a, b) => Number(b.slice('chromium-'.length)) - Number(a.slice('chromium-'.length)))
        .map((name) => join(cache, name, 'chrome-linux64', 'chrome'))
        .find((path) => existsSync(path))
    : undefined;
  if (!binary) {
    throw new Error('No Chromium under ~/.cache/ms-playwright; set EPTW_CHROME to a chrome binary.');
  }
  return binary;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Launches a browser on a CDP port the OS picked. A fixed port is how one
 * worker's driver came to attach to another worker's tab: port 0 cannot collide.
 * `EPTW_CHROME_LIBS` is the scratch directory `ensure-libs.sh` filled.
 *
 * The driver lowers itself first (`tools/lowPriority.mjs`), so Chromium and
 * every renderer it forks are born at low priority - no `nice` to remember.
 */
export async function launchBrowser({ window = LOGIC_WINDOW, libs = process.env.EPTW_CHROME_LIBS, scrollbars = false, args = [] } = {}) {
  lowerOwnPriority();
  const profile = mkdtempSync(join(tmpdir(), 'eptw-chrome-'));
  const child = spawn(
    findChromium(),
    [
      '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
      `--window-size=${window.width},${window.height}`, '--mute-audio',
      // Hidden by default so a screenshot is the game and not the browser; a
      // driver checking a pane's own scrollbar asks for them back.
      ...(scrollbars ? [] : ['--hide-scrollbars']),
      '--no-first-run', '--no-default-browser-check', '--disable-extensions',
      '--disable-background-networking', '--disable-gpu',
      // A tab opened over CDP is a background tab, and Chromium runs a background
      // tab's timers once a second - which is the game's loop, in test mode.
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      // Whatever a driver needs on top: a fake microphone, say, for the
      // feedback panel's TALK (`feedbackShots.mjs`).
      ...args,
      'about:blank',
    ],
    {
      detached: true,
      stdio: ['ignore', 'ignore', 'pipe'],
      env: { ...process.env, ...(libs ? { LD_LIBRARY_PATH: [libs, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':') } : {}) },
    },
  );

  const port = await new Promise((resolve, reject) => {
    let stderr = '';
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
      const match = /DevTools listening on ws:\/\/[^:]+:(\d+)\//.exec(stderr);
      if (match) {
        resolve(Number(match[1]));
      }
    });
    child.once('exit', (code) => {
      // It never ran, so nothing will ever close it: its profile goes now.
      rmSync(profile, { recursive: true, force: true });
      reject(new Error(`Chromium exited (${code}) before listening:\n${stderr}`));
    });
  });
  child.stderr.resume();

  let closed = false;
  const close = async () => {
    if (closed) {
      return;
    }
    closed = true;
    try {
      // The whole process group: renderers and the GPU process are its children.
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      // Already gone.
    }
    await sleep(300);
    try {
      process.kill(-child.pid, 'SIGKILL');
    } catch {
      // Already gone.
    }
    rmSync(profile, { recursive: true, force: true });
  };
  // A driver that throws, or is stopped, must not leave a browser behind it.
  stopWithDriver(() => {
    if (!closed) {
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch {
        // Already gone.
      }
      rmSync(profile, { recursive: true, force: true });
    }
  });

  return {
    port,
    pid: child.pid,
    close,
    /** CPU seconds the whole browser has used so far, from /proc. */
    cpuSeconds: () => processGroupCpuSeconds(child.pid),
    openPage: (url, options) => openPage(port, url, window, options),
  };
}

/**
 * A browser somebody else started and will stop - a shared machine's own
 * headless browser, say, which its memory watchdog can see and a driver's own
 * launch cannot. Its CDP port is given; `close` leaves the browser running.
 */
export function attachBrowser(port, { window = LOGIC_WINDOW } = {}) {
  // The browser is somebody else's to stop, but the tabs this opened are ours:
  // left open, a tab's socket keeps the driver from ever exiting.
  const opened = [];
  return {
    port,
    close: async () => {
      await Promise.all(opened.map((page) => page.close()));
    },
    openPage: async (url, options) => {
      const page = await openPage(port, url, window, options);
      opened.push(page);
      return page;
    },
  };
}

function processGroupCpuSeconds(groupId) {
  let ticks = 0;
  for (const entry of readdirSync('/proc')) {
    if (!/^\d+$/.test(entry)) {
      continue;
    }
    try {
      const stat = readFileSync(`/proc/${entry}/stat`, 'utf8');
      const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
      if (Number(fields[2]) === groupId) {
        ticks += Number(fields[11]) + Number(fields[12]);
      }
    } catch {
      // The process ended between the listing and the read.
    }
  }
  return ticks / 100;
}

/**
 * The game's Supabase project, which a driven page cannot reach unless it asks
 * (`openPage`'s `project: true`): a playtest that sat down at the console or
 * opened the map maker's send panel signed a new anonymous player up in
 * production every run (red team F10). A driver that means to reach it - a
 * stand-in, or `feedbackShots.mjs --live` - unblocks it itself.
 */
export const PROJECT_URLS = ['*supabase.co*'];

async function openPage(port, url, window, options = {}) {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  return connectPage(port, target, window, url, options);
}

/**
 * A tab that is already open - one a driver opened and left, so a later
 * process can carry on playing it: `tools/playtest/ai-player` is one short
 * command per action, and the game stays where it was between them. Nothing
 * is navigated or reloaded; `close()` drops the connection and leaves the tab.
 */
export async function reattachPage(port, targetId, { window = LOGIC_WINDOW } = {}) {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = targets.find((each) => each.id === targetId);
  if (!target) {
    throw new Error(`no tab ${targetId} in the browser on port ${port}`);
  }
  const page = await connectPage(port, target, window, null, {});
  return { ...page, close: page.disconnect };
}

async function connectPage(port, target, window, url, { save, init, project = false } = {}) {
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });

  let nextId = 0;
  const pending = new Map();
  const listeners = new Map();
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id !== undefined) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) {
        reject(new Error(message.error.message));
      } else {
        resolve(message.result);
      }
    } else {
      listeners.get(message.method)?.(message.params);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      nextId += 1;
      pending.set(nextId, { resolve, reject });
      socket.send(JSON.stringify({ id: nextId, method, params }));
    });

  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    }
    return result.result.value;
  };

  await send('Page.enable');
  if (!project) {
    await send('Network.enable');
    await send('Network.setBlockedURLs', { urls: PROJECT_URLS });
  }
  if (url !== null) {
    await send('Emulation.setDeviceMetricsOverride', { ...window, deviceScaleFactor: 1, mobile: false });
  }
  if (save !== undefined) {
    // Seeded before any script of the page runs, so the title screen finds it.
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `localStorage.setItem('escape-from-pallet-town.save.v1', ${JSON.stringify(JSON.stringify(save))});`,
    });
  }
  if (init !== undefined) {
    // Any script that has to run before the game's own - a browser that
    // refuses to store anything is `Storage.prototype.setItem` throwing.
    await send('Page.addScriptToEvaluateOnNewDocument', { source: init });
  }
  if (url !== null) {
    const loaded = new Promise((resolve) => listeners.set('Page.loadEventFired', resolve));
    await send('Page.navigate', { url });
    await loaded;
  }

  const keyDown = (code) => send('Input.dispatchKeyEvent', { type: 'keyDown', ...keyDescription(code) });
  const keyUp = (code) => send('Input.dispatchKeyEvent', { type: 'keyUp', ...keyDescription(code) });

  return {
    send,
    /** Subscribes to one CDP event, e.g. `Fetch.requestPaused` to hold a request back. */
    on: (method, handler) => listeners.set(method, handler),
    evaluate,
    keyDown,
    keyUp,
    /** A press held for `holdMs` of wall time. Zero is a down and an up back to back. */
    async tap(code, holdMs = 0) {
      await keyDown(code);
      if (holdMs > 0) {
        await sleep(holdMs);
      }
      await keyUp(code);
    },
    // `EPTW_WAIT_MS` raises the default on a loaded machine, whose watchdog can
    // pause a browser ten seconds at a time; a call that names its own wait keeps it.
    async waitFor(expression, { timeoutMs = Number(process.env.EPTW_WAIT_MS) || 15_000, pollMs = 50, what = expression } = {}) {
      const deadline = Date.now() + timeoutMs;
      for (;;) {
        const value = await evaluate(expression);
        if (value) {
          return value;
        }
        if (Date.now() > deadline) {
          throw new Error(`timed out waiting for ${what}`);
        }
        await sleep(pollMs);
      }
    },
    /**
     * Freezes the page where it stands: no timers, no frames, no CPU, all of its
     * state. This is what to do with a game while reading a result or editing -
     * thawing is instant, where a relaunch costs seconds and the raid. It needs a
     * built game behind it; see the guard below.
     */
    async freeze() {
      // Vite's dev client reloads a page whose socket went quiet, so a frozen dev
      // page thaws as a fresh load with the raid gone. Measured, not supposed.
      if (await evaluate(`Boolean(document.querySelector('script[src*="/@vite/client"]'))`)) {
        throw new Error(
          'freeze() loses the page on a Vite dev server: pauseLoop() there, or serve a build (README.md).',
        );
      }
      await send('Page.setWebLifecycleState', { state: 'frozen' });
    },
    thaw: () => send('Page.setWebLifecycleState', { state: 'active' }),
    async screenshot(path) {
      // A film is thousands of these: one asked for as a .jpg is a quarter of the time and a tenth of the size.
      const { data } = await send('Page.captureScreenshot', path.endsWith('.jpg') ? { format: 'jpeg', quality: 92, optimizeForSpeed: true } : { format: 'png' });
      writeScreenshot(path, data);
      // Any driver's pictures, read for words too pale to read: EPTW_PALE_WORDS=1 (`paleWords.mjs`).
      if (process.env.EPTW_PALE_WORDS) {
        const { result, exceptionDetails } = await send('Runtime.evaluate', { expression: paleWords('body'), returnByValue: true });
        if (exceptionDetails || !Array.isArray(result?.value)) throw new Error(`the words of ${basename(path)} could not be read: ${JSON.stringify(exceptionDetails ?? result)}`);
        for (const pale of result.value) console.log(`PALE ${basename(path)}: ${pale}`);
        if (result.value.length > 0) process.exitCode = 1;
      }
    },
    /** The tab's id, for `reattachPage`. */
    targetId: target.id,
    /** Drops this connection and leaves the tab open. */
    disconnect: async () => {
      socket.close();
    },
    close: async () => {
      socket.close();
      await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => undefined);
    },
  };
}

/**
 * A page expression that opens every folded plant group in the map maker's
 * Paint list, so a driver can click any thing to plant by its selector. Each
 * press draws the screen again, so the next fold is looked up afresh.
 */
export const OPEN_PLANT_FOLDS = `(() => { for (let fold; (fold = document.querySelector('[data-fold][aria-expanded="false"]')); ) fold.click(); })()`;

export { sleep };
