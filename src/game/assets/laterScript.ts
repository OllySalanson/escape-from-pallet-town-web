/**
 * The game's script comes in two parts: what the title needs, and the rest.
 *
 * The captain, 3 Dec 2026, on a phone: "I have to load it a few times to get
 * the bar to go all the way". With the boot's pictures in packs (`assetPacks.ts`)
 * the biggest thing a first load waited for was the game's one script, 5.3 MB
 * (1.5 MB gzipped), which had to arrive whole before even the loading bar could
 * be drawn. Most of it is screens the title never shows: the harbour, a raid, a
 * battle, the menus, the map maker. So every scene past the title is a second
 * part (`gameScenes.ts`, swapped in by `laterScenes.ts`), fetched once the boot's
 * bar is full and the title is up, while the player reads it.
 *
 * The later part is fetched here, by the same rules the boot's pictures are
 * (`steadyLoading.ts`), because a module the browser fetches for `import()`
 * has no time limit and cannot be asked for again: a request silent for
 * `LOAD_STALL_MS` is dropped and asked again, a network error or a 5xx, 408 or
 * 429 is asked again after `LOAD_RETRY_MS`, and coming back online asks again at
 * once. The fetched bytes are the browser's cached copy (GitHub Pages sends
 * `max-age=600`), so the `import()` that follows is answered from it. The build
 * writes the files and their sizes into the page (`tools/laterScript/vitePlugin.ts`),
 * which is what lets the wait be shown as an honest bar.
 */
import { LOAD_RETRY_MS, LOAD_STALL_MS, WATCH_MS, browserClock, isPassingFailure, type LoadingClock } from './steadyLoading.ts';

/** The `id` of the page's list of the later part's files, written by the build. */
export const LATER_SCRIPT_ELEMENT_ID = 'later-script';

/** One file of the later part: where it is under the site's base, and how many bytes it is. */
export interface LaterFile {
  readonly path: string;
  readonly bytes: number;
}

/** The later part's files, as the build listed them in the page; none on the dev server or in tests. */
export function laterScriptFiles(page: { getElementById(id: string): { textContent: string | null } | null } | undefined): readonly LaterFile[] {
  const text = page?.getElementById(LATER_SCRIPT_ELEMENT_ID)?.textContent;
  if (!text) {
    return [];
  }
  try {
    const parsed = JSON.parse(text) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((entry): entry is [string, number] => Array.isArray(entry) && typeof entry[0] === 'string' && Number.isInteger(entry[1]) && entry[1] > 0)
      .map(([path, bytes]) => ({ path, bytes }));
  } catch {
    return [];
  }
}

/** A file the server says is not there: gone in a publish, so only a fresh page can find its successor. */
export class GoneFileError extends Error {
  public readonly status: number;

  public constructor(url: string, status: number) {
    super(`${url} answered ${status}`);
    this.name = 'GoneFileError';
    this.status = status;
  }
}

/** The parts of `fetch` a steady fetch uses. */
export type Fetcher = (url: string, init: { signal: AbortSignal }) => Promise<{
  readonly ok: boolean;
  readonly status: number;
  readonly body: { getReader(): { read(): Promise<{ done: boolean; value?: Uint8Array }> } } | null;
  arrayBuffer(): Promise<ArrayBuffer>;
}>;

export interface SteadyFetchOptions {
  readonly fetch?: Fetcher;
  readonly clock?: LoadingClock;
  /** The bytes this try has had so far; starts again from nothing when a try is dropped. */
  readonly onBytes?: (received: number) => void;
}

/**
 * Fetches `url` whole, asking again until it comes. Rejects only with a
 * `GoneFileError`, for an answer that says the file is not there.
 */
export function fetchSteadily(url: string, options: SteadyFetchOptions = {}): Promise<void> {
  const fetcher: Fetcher = options.fetch ?? ((address, init) => globalThis.fetch(address, init));
  const clock = options.clock ?? browserClock;
  const onBytes = options.onBytes ?? (() => undefined);
  return new Promise((resolve, reject) => {
    let tries = 0;
    let waiting: unknown = null;
    let settled = false;
    const stopOnline = clock.onOnline(() => {
      if (waiting !== null) {
        clock.clearTimeout(waiting);
        waiting = null;
        void attempt();
      }
    });
    const settle = (error?: Error): void => {
      settled = true;
      stopOnline();
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    };
    const askAgain = (): void => {
      onBytes(0);
      const wait = LOAD_RETRY_MS[Math.min(tries, LOAD_RETRY_MS.length - 1)];
      tries += 1;
      waiting = clock.setTimeout(() => {
        waiting = null;
        void attempt();
      }, wait);
    };
    const attempt = async (): Promise<void> => {
      if (settled) {
        return;
      }
      const controller = new AbortController();
      let lastHeard = clock.now();
      const watch = clock.setInterval(() => {
        if (clock.now() - lastHeard >= LOAD_STALL_MS) {
          controller.abort();
        }
      }, WATCH_MS);
      try {
        const response = await fetcher(url, { signal: controller.signal });
        lastHeard = clock.now();
        if (!response.ok) {
          if (!isPassingFailure(response.status)) {
            settle(new GoneFileError(url, response.status));
            return;
          }
          throw new Error(`${url} answered ${response.status}`);
        }
        const reader = response.body?.getReader();
        if (reader) {
          let received = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) {
              break;
            }
            lastHeard = clock.now();
            received += value?.length ?? 0;
            onBytes(received);
          }
        } else {
          onBytes((await response.arrayBuffer()).byteLength);
        }
        settle();
      } catch {
        // Dropped for its silence, or the network failed under it.
        askAgain();
      } finally {
        clock.clearInterval(watch);
      }
    };
    void attempt();
  });
}

/** The later part on its way: how far it has got, and the module when it is here. */
export interface LaterScript<T> {
  /** 0 to 1, by bytes; 0 until the end where the page lists no files (the dev server). */
  progress(): number;
  /** The part's module, fetched and imported once however often it is asked for. */
  load(): Promise<T>;
}

export interface LaterScriptOptions {
  readonly fetch?: Fetcher;
  readonly clock?: LoadingClock;
  /** A file's address from its path under the site's base. */
  readonly url?: (path: string) => string;
}

/**
 * The later part: its files fetched steadily, then the module imported, and
 * the import tried again a few times should it fail with the bytes already
 * here. Rejects with a `GoneFileError` for a file gone in a publish, or with
 * the import's own error once every try is spent.
 */
export function laterScript<T>(files: readonly LaterFile[], importPart: () => Promise<T>, options: LaterScriptOptions = {}): LaterScript<T> {
  const clock = options.clock ?? browserClock;
  const url = options.url ?? ((path: string) => path);
  const received = files.map(() => 0);
  const total = files.reduce((sum, file) => sum + file.bytes, 0);
  let arrived = false;
  let loading: Promise<T> | null = null;
  const wait = (ms: number): Promise<void> => new Promise((resolve) => clock.setTimeout(resolve, ms));
  const importSteadily = async (): Promise<T> => {
    for (let tries = 0; ; tries += 1) {
      try {
        return await importPart();
      } catch (error) {
        if (tries >= LOAD_RETRY_MS.length) {
          throw error;
        }
        await wait(LOAD_RETRY_MS[tries]);
      }
    }
  };
  return {
    progress: () => {
      if (arrived) {
        return 1;
      }
      if (total === 0) {
        return 0;
      }
      const sum = files.reduce((so, file, index) => so + Math.min(file.bytes, received[index]), 0);
      return Math.min(1, sum / total);
    },
    load: () => {
      loading ??= (async () => {
        await Promise.all(
          files.map((file, index) =>
            fetchSteadily(url(file.path), {
              ...(options.fetch ? { fetch: options.fetch } : {}),
              clock,
              onBytes: (bytes) => {
                received[index] = bytes;
              },
            }),
          ),
        );
        const part = await importSteadily();
        arrived = true;
        return part;
      })();
      return loading;
    },
  };
}

/** The key and window the page's own boot guard in `index.html` uses, so the two never reload twice between them. */
export const BOOT_RELOAD_KEY = 'escape-from-pallet-town.boot-reload';
export const BOOT_RELOAD_WINDOW_MS = 60_000;

/** The parts of the page the last resort uses. */
export interface FailingPage {
  readonly location: { reload(): void };
  readonly sessionStorage?: Pick<Storage, 'getItem' | 'setItem'>;
  readonly document: Document;
  addEventListener(type: 'online', listener: () => void, options: { once: true }): void;
}

/**
 * The later part cannot be had: a file gone in a publish (the page is older
 * than the site), or an import that failed every try. The page is loaded again
 * once, which fetches the current page and its files; a second failure within
 * a minute says so with a button, as the boot guard in `index.html` does, and
 * tries again by itself when the connection comes back.
 */
export function reloadOrSaySo(page: FailingPage, now = Date.now()): 'reloaded' | 'said' {
  try {
    const last = Number(page.sessionStorage?.getItem(BOOT_RELOAD_KEY)) || 0;
    if (page.sessionStorage && now - last > BOOT_RELOAD_WINDOW_MS) {
      page.sessionStorage.setItem(BOOT_RELOAD_KEY, String(now));
      page.location.reload();
      return 'reloaded';
    }
  } catch {
    // Storage refused: a reload could not know it had already tried.
  }
  const doc = page.document;
  if (doc.querySelector('.boot-failed')) {
    return 'said';
  }
  // Styled by `index.html`, whose own guard shows the same box.
  const box = doc.createElement('div');
  box.className = 'boot-failed';
  box.setAttribute('role', 'alert');
  // Over the running game, where the boot's box had only the page under it.
  box.style.background = '#121011';
  box.style.zIndex = '1000';
  const line = doc.createElement('p');
  line.textContent = 'THE GAME COULD NOT LOAD.';
  const button = doc.createElement('button');
  button.type = 'button';
  button.textContent = 'TRY AGAIN';
  button.addEventListener('click', () => page.location.reload());
  box.append(line, button);
  doc.body.append(box);
  button.focus();
  page.addEventListener('online', () => page.location.reload(), { once: true });
  return 'said';
}
