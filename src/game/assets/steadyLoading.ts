/**
 * A download that stops, or fails for a moment, is asked for again rather than
 * waited on for ever.
 *
 * The captain, 3 Dec 2026: on a phone he had to "load it a few times to get
 * the bar to go all the way". Phaser's loader gives a request no time limit -
 * its `loader.timeout` never reaches a file, because each file's own settings
 * carry a timeout of 0 that is merged over it - so one request on a mobile
 * connection that dropped under it held the bar short of the end for good, and
 * only a reload, with everything that had come by then in the cache, got
 * further. Played on purpose by `tools/playtest/phoneLoad.mjs --stall`: half a
 * percent of the pictures never answered and the bar stopped at 99%.
 *
 * So every scene's loader (`steadyLoadingPlugin.ts`) is watched:
 *
 * - a request with no byte for `LOAD_STALL_MS` is dropped and asked again;
 * - a network error, or an answer that means "not now" (a 5xx, a 408 or a
 *   429), is asked again after `LOAD_RETRY_MS`, each wait longer than the last;
 * - a file the server does not have (any other 4xx) fails at once, as before;
 * - when the browser says it is back online, every waiting file is asked
 *   again straight away.
 *
 * A loader marked `keepTrying` (the boot's) never gives up on a file that can
 * still come, so a phone that loses its signal mid-load finishes the bar when
 * the signal is back, without a reload. Any other gives up after the last wait
 * in `LOAD_RETRY_MS`, as Phaser's own retries would have, and carries on
 * without the file.
 */

/** No byte for this long and a request is taken to have died under the phone. */
export const LOAD_STALL_MS = 8000;

/** The waits before each new ask for a file whose download failed or stalled. */
export const LOAD_RETRY_MS: readonly number[] = [500, 1500, 4000, 8000];

/** How often the watch looks for a stalled request. */
export const WATCH_MS = 1000;

/** The parts of an `XMLHttpRequest` the watch reads. */
export interface WatchedRequest {
  readonly readyState: number;
  readonly status: number;
  abort(): void;
  addEventListener(type: 'progress' | 'readystatechange', listener: () => void): void;
}

/** The parts of a Phaser `File` the watch reads and steers. */
export interface WatchedFile {
  xhrLoader?: WatchedRequest | null;
  onLoad(xhr: WatchedRequest, event: unknown): void;
  onError(xhr?: WatchedRequest, event?: unknown): void;
  load(): void;
  resetXHR(): void;
}

/** The parts of a Phaser `LoaderPlugin` the watch reads and steers. */
export interface WatchedLoader {
  readonly inflight: { readonly entries: readonly WatchedFile[] };
  nextFile(file: WatchedFile, success: boolean): void;
  on(event: string, listener: (...args: never[]) => void): unknown;
  off(event: string, listener: (...args: never[]) => void): unknown;
}

/** The clock and network the watch runs on: the browser's, or a test's. */
export interface LoadingClock {
  now(): number;
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  setInterval(callback: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
  /** Calls back when the browser comes back online; returns the unsubscribe. */
  onOnline(callback: () => void): () => void;
}

export const browserClock: LoadingClock = {
  now: () => Date.now(),
  setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
  clearTimeout: (handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
  setInterval: (callback, ms) => globalThis.setInterval(callback, ms),
  clearInterval: (handle) => globalThis.clearInterval(handle as ReturnType<typeof setInterval>),
  onOnline: (callback) => {
    if (typeof window === 'undefined') {
      return () => undefined;
    }
    window.addEventListener('online', callback);
    return () => window.removeEventListener('online', callback);
  },
};

/** An answer that says "not now" rather than "no such file". */
export function isPassingFailure(status: number): boolean {
  return status >= 500 || status === 408 || status === 429;
}

const persistent = new WeakSet<object>();

/** Marks a loader whose every file is needed: it never gives up on one that can still come. */
export function keepTrying(loader: object): void {
  persistent.add(loader);
}

interface Tracking {
  tries: number;
  /** The request being watched, so a new one (a retry) is noticed. */
  request: WatchedRequest | null;
  lastHeard: number;
  /** Set while the file waits to be asked for again. */
  waiting: unknown;
}

/** Watches one loader; returns the stop. Events are Phaser's own names. */
export function steadyLoading(loader: WatchedLoader, clock: LoadingClock = browserClock): () => void {
  const tracked = new Map<WatchedFile, Tracking>();
  const trackingOf = (file: WatchedFile): Tracking => {
    let tracking = tracked.get(file);
    if (!tracking) {
      tracking = { tries: 0, request: null, lastHeard: clock.now(), waiting: null };
      tracked.set(file, tracking);
    }
    return tracking;
  };

  const askAgain = (file: WatchedFile): void => {
    const tracking = trackingOf(file);
    file.resetXHR();
    tracking.request = null;
    if (!persistent.has(loader) && tracking.tries >= LOAD_RETRY_MS.length) {
      tracked.delete(file);
      loader.nextFile(file, false);
      return;
    }
    const wait = LOAD_RETRY_MS[Math.min(tracking.tries, LOAD_RETRY_MS.length - 1)];
    tracking.tries += 1;
    tracking.waiting = clock.setTimeout(() => {
      tracking.waiting = null;
      file.load();
    }, wait);
  };

  const onAdd = (_key: string, _type: string, _loader: unknown, file: WatchedFile): void => {
    // Phaser's own, bound to the file it belongs to, for an answer that is not a passing failure.
    const finished = file.onLoad.bind(file);
    file.onLoad = (xhr, event) => {
      if (isPassingFailure(xhr.status)) {
        askAgain(file);
        return;
      }
      tracked.delete(file);
      finished(xhr, event);
    };
    file.onError = () => askAgain(file);
  };

  const watch = (): void => {
    const now = clock.now();
    for (const file of loader.inflight.entries) {
      const tracking = trackingOf(file);
      const request = file.xhrLoader;
      if (tracking.waiting !== null || !request) {
        continue;
      }
      if (request !== tracking.request) {
        tracking.request = request;
        tracking.lastHeard = now;
        const heard = (): void => {
          if (tracking.request === request) {
            tracking.lastHeard = clock.now();
          }
        };
        request.addEventListener('progress', heard);
        request.addEventListener('readystatechange', heard);
        continue;
      }
      // Done downloading and being decoded, which is not a stall.
      if (request.readyState === 4) {
        continue;
      }
      if (now - tracking.lastHeard >= LOAD_STALL_MS) {
        file.resetXHR();
        request.abort();
        askAgain(file);
      }
    }
  };

  const backOnline = (): void => {
    for (const [file, tracking] of tracked) {
      if (tracking.waiting !== null) {
        clock.clearTimeout(tracking.waiting);
        tracking.waiting = null;
        file.load();
      }
    }
  };

  let watching: unknown = null;
  let stopOnline: (() => void) | null = null;
  const onStart = (): void => {
    if (watching === null) {
      watching = clock.setInterval(watch, WATCH_MS);
      stopOnline = clock.onOnline(backOnline);
    }
  };
  const onComplete = (): void => {
    if (watching !== null) {
      clock.clearInterval(watching);
      watching = null;
    }
    stopOnline?.();
    stopOnline = null;
    tracked.clear();
  };

  loader.on('addfile', onAdd);
  loader.on('start', onStart);
  loader.on('complete', onComplete);
  return () => {
    onComplete();
    for (const tracking of tracked.values()) {
      if (tracking.waiting !== null) {
        clock.clearTimeout(tracking.waiting);
      }
    }
    loader.off('addfile', onAdd);
    loader.off('start', onStart);
    loader.off('complete', onComplete);
  };
}
