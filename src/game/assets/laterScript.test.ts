import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import {
  BOOT_RELOAD_KEY,
  BOOT_RELOAD_WINDOW_MS,
  GoneFileError,
  LATER_SCRIPT_ELEMENT_ID,
  fetchSteadily,
  laterScript,
  laterScriptFiles,
  reloadOrSaySo,
  type FailingPage,
  type Fetcher,
} from './laterScript';
import { LOAD_RETRY_MS, LOAD_STALL_MS } from './steadyLoading';
import { FakeClock } from './fakeLoadingClock.testkit';

/** Lets every promise that can settle, settle. */
const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

/** One request to the fake server: answered, fed and ended by the test. */
class FakeRequest {
  aborted = false;
  private readonly chunks: { done: boolean; value?: Uint8Array }[] = [];
  private waiting: { resolve: (chunk: { done: boolean; value?: Uint8Array }) => void; reject: (error: unknown) => void } | null = null;
  private answered: { resolve: (response: Awaited<ReturnType<Fetcher>>) => void; reject: (error: unknown) => void };

  readonly url: string;

  constructor(
    url: string,
    signal: AbortSignal,
    resolve: (response: Awaited<ReturnType<Fetcher>>) => void,
    reject: (error: unknown) => void,
  ) {
    this.url = url;
    this.answered = { resolve, reject };
    signal.addEventListener('abort', () => {
      this.aborted = true;
      const error = new DOMException('aborted', 'AbortError');
      this.answered.reject(error);
      this.waiting?.reject(error);
      this.waiting = null;
    });
  }

  /** The server's answer, before any of the body. */
  answer(status: number): void {
    this.answered.resolve({
      ok: status >= 200 && status < 300,
      status,
      body: { getReader: () => ({ read: () => this.read() }) },
      arrayBuffer: () => Promise.reject(new Error('read through the body')),
    });
  }

  /** The connection fails under the request. */
  fail(): void {
    this.answered.reject(new TypeError('Failed to fetch'));
  }

  send(bytes: number): void {
    this.push({ done: false, value: new Uint8Array(bytes) });
  }

  end(): void {
    this.push({ done: true });
  }

  private push(chunk: { done: boolean; value?: Uint8Array }): void {
    if (this.waiting) {
      this.waiting.resolve(chunk);
      this.waiting = null;
    } else {
      this.chunks.push(chunk);
    }
  }

  private read(): Promise<{ done: boolean; value?: Uint8Array }> {
    const next = this.chunks.shift();
    if (next) {
      return Promise.resolve(next);
    }
    return new Promise((resolve, reject) => {
      this.waiting = { resolve, reject };
    });
  }
}

class FakeServer {
  requests: FakeRequest[] = [];
  fetch: Fetcher = (url, init) =>
    new Promise((resolve, reject) => {
      this.requests.push(new FakeRequest(url, init.signal, resolve, reject));
    });
  /** The newest request for `url`. */
  last(url: string): FakeRequest {
    const found = this.requests.filter((request) => request.url === url).at(-1);
    if (!found) {
      throw new Error(`nothing asked for ${url}`);
    }
    return found;
  }
}

function steady(url = 'assets/later.js'): { server: FakeServer; clock: FakeClock; bytes: number[]; outcome: { done: boolean; error: unknown } } {
  const server = new FakeServer();
  const clock = new FakeClock();
  const bytes: number[] = [];
  const outcome = { done: false, error: null as unknown };
  fetchSteadily(url, { fetch: server.fetch, clock, onBytes: (received) => bytes.push(received) }).then(
    () => {
      outcome.done = true;
    },
    (error: unknown) => {
      outcome.error = error;
    },
  );
  return { server, clock, bytes, outcome };
}

describe('the later script part is fetched by the boot rules', () => {
  it('fetches a file whole, saying how many bytes have come', async () => {
    const { server, bytes, outcome } = steady();
    await settle();
    const request = server.last('assets/later.js');
    request.answer(200);
    request.send(300);
    request.send(200);
    await settle();
    expect(outcome.done).toBe(false);
    request.end();
    await settle();
    expect(outcome.done).toBe(true);
    expect(bytes).toEqual([300, 500]);
    expect(server.requests).toHaveLength(1);
  });

  it('drops a request that goes silent and asks again, starting the count again', async () => {
    const { server, clock, bytes, outcome } = steady();
    await settle();
    const first = server.last('assets/later.js');
    first.answer(200);
    first.send(100);
    await settle();
    clock.advance(LOAD_STALL_MS + 1000);
    await settle();
    expect(first.aborted).toBe(true);
    expect(bytes.at(-1)).toBe(0);
    expect(server.requests).toHaveLength(1);
    clock.advance(LOAD_RETRY_MS[0]);
    await settle();
    expect(server.requests).toHaveLength(2);
    const second = server.last('assets/later.js');
    second.answer(200);
    second.send(400);
    second.end();
    await settle();
    expect(outcome.done).toBe(true);
    expect(bytes.at(-1)).toBe(400);
  });

  it('never drops a request that keeps sending, however long it takes', async () => {
    const { server, clock, outcome } = steady();
    await settle();
    const request = server.last('assets/later.js');
    request.answer(200);
    for (let second = 0; second < 30; second += 1) {
      request.send(10);
      await settle();
      clock.advance(LOAD_STALL_MS - 2000);
      await settle();
    }
    expect(request.aborted).toBe(false);
    request.end();
    await settle();
    expect(outcome.done).toBe(true);
  });

  it('asks again after a failed connection or a passing failure, waiting longer each time', async () => {
    const { server, clock, outcome } = steady();
    await settle();
    server.last('assets/later.js').fail();
    await settle();
    clock.advance(LOAD_RETRY_MS[0]);
    await settle();
    expect(server.requests).toHaveLength(2);
    server.last('assets/later.js').answer(503);
    await settle();
    clock.advance(LOAD_RETRY_MS[1] - 1);
    await settle();
    expect(server.requests).toHaveLength(2);
    clock.advance(1);
    await settle();
    expect(server.requests).toHaveLength(3);
    // And on and on at the longest wait: the game cannot start without it.
    for (let tries = 3; tries < 10; tries += 1) {
      server.last('assets/later.js').fail();
      await settle();
      clock.advance(LOAD_RETRY_MS.at(-1) as number);
      await settle();
    }
    expect(server.requests).toHaveLength(10);
    expect(outcome.done).toBe(false);
    expect(outcome.error).toBeNull();
  });

  it('asks again at once when the connection comes back', async () => {
    const { server, clock } = steady();
    await settle();
    server.last('assets/later.js').fail();
    await settle();
    clock.goOnline();
    await settle();
    expect(server.requests).toHaveLength(2);
  });

  it('gives up on a file the server says is not there, which only a fresh page can find', async () => {
    const { server, clock, outcome } = steady();
    await settle();
    server.last('assets/later.js').answer(404);
    await settle();
    clock.advance(60_000);
    await settle();
    expect(outcome.error).toBeInstanceOf(GoneFileError);
    expect(server.requests).toHaveLength(1);
  });
});

describe('the later part', () => {
  const files = [
    { path: 'assets/a.js', bytes: 300 },
    { path: 'assets/b.js', bytes: 100 },
  ];

  it('says how far it has come by bytes, and imports the part once its files are here', async () => {
    const server = new FakeServer();
    const clock = new FakeClock();
    let imports = 0;
    const part = laterScript(files, () => {
      imports += 1;
      return Promise.resolve({ part: true });
    }, { fetch: server.fetch, clock, url: (path) => `/base/${path}` });
    expect(part.progress()).toBe(0);
    const loading = part.load();
    expect(part.load()).toBe(loading);
    await settle();
    expect(server.requests.map((request) => request.url)).toEqual(['/base/assets/a.js', '/base/assets/b.js']);
    server.last('/base/assets/a.js').answer(200);
    server.last('/base/assets/a.js').send(300);
    server.last('/base/assets/b.js').answer(200);
    await settle();
    expect(part.progress()).toBeCloseTo(0.75);
    server.last('/base/assets/a.js').end();
    await settle();
    expect(imports).toBe(0);
    server.last('/base/assets/b.js').send(100);
    server.last('/base/assets/b.js').end();
    await expect(loading).resolves.toEqual({ part: true });
    expect(imports).toBe(1);
    expect(part.progress()).toBe(1);
    expect(server.requests).toHaveLength(2);
  });

  it('with no files listed (the dev server) imports at once, and is at nothing until it is here', async () => {
    const part = laterScript([], () => Promise.resolve('here'));
    expect(part.progress()).toBe(0);
    await expect(part.load()).resolves.toBe('here');
    expect(part.progress()).toBe(1);
  });

  it('tries the import again before giving up on it', async () => {
    const clock = new FakeClock();
    let tries = 0;
    const part = laterScript([], () => {
      tries += 1;
      return tries < 3 ? Promise.reject(new TypeError('Failed to fetch dynamically imported module')) : Promise.resolve('here');
    }, { clock });
    const loading = part.load();
    for (let wait = 0; wait < 2; wait += 1) {
      await settle();
      clock.advance(LOAD_RETRY_MS.at(-1) as number);
    }
    await expect(loading).resolves.toBe('here');
    expect(tries).toBe(3);

    let failures = 0;
    const broken = laterScript([], () => {
      failures += 1;
      return Promise.reject(new TypeError('Failed to fetch dynamically imported module'));
    }, { clock });
    const outcome = broken.load().catch((error: unknown) => error);
    for (let wait = 0; wait <= LOAD_RETRY_MS.length; wait += 1) {
      await settle();
      clock.advance(LOAD_RETRY_MS.at(-1) as number);
    }
    await expect(outcome).resolves.toBeInstanceOf(TypeError);
    expect(failures).toBe(LOAD_RETRY_MS.length + 1);
  });

  it('reads its list from the page the build wrote', () => {
    const page = (text: string | null) => ({
      getElementById: (id: string) => (id === LATER_SCRIPT_ELEMENT_ID && text !== null ? { textContent: text } : null),
    });
    expect(laterScriptFiles(page('[["assets/gameScenes-abc.js",1726406]]'))).toEqual([{ path: 'assets/gameScenes-abc.js', bytes: 1726406 }]);
    expect(laterScriptFiles(page(null))).toEqual([]);
    expect(laterScriptFiles(page('not json'))).toEqual([]);
    expect(laterScriptFiles(page('[["assets/a.js","big"],["assets/b.js",10]]'))).toEqual([{ path: 'assets/b.js', bytes: 10 }]);
    expect(laterScriptFiles(undefined)).toEqual([]);
  });
});

/** A page with as much of the DOM as the last resort uses. */
function failingPage(stored: string | null, storage: 'works' | 'refuses' = 'works') {
  const reloads: number[] = [];
  const appended: { className: string; children: { textContent: string }[] }[] = [];
  const values = new Map<string, string>(stored === null ? [] : [[BOOT_RELOAD_KEY, stored]]);
  const element = () => {
    const made = {
      className: '',
      textContent: '',
      type: '',
      style: {} as Record<string, string>,
      children: [] as { textContent: string }[],
      setAttribute: () => undefined,
      addEventListener: () => undefined,
      focus: () => undefined,
      append: (...children: { textContent: string }[]) => made.children.push(...children),
    };
    return made;
  };
  const page = {
    location: { reload: () => reloads.push(1) },
    sessionStorage:
      storage === 'works'
        ? { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) }
        : {
            getItem: () => {
              throw new Error('refused');
            },
            setItem: () => undefined,
          },
    document: {
      querySelector: (selector: string) => (selector === '.boot-failed' ? (appended.find((box) => box.className === 'boot-failed') ?? null) : null),
      createElement: element,
      body: { append: (box: { className: string; children: { textContent: string }[] }) => appended.push(box) },
    },
    addEventListener: () => undefined,
  };
  return { page: page as unknown as FailingPage, reloads, appended, values };
}

describe('when the later part cannot be had', () => {
  it('loads the page again once, then says so with a button', () => {
    const now = 1_000_000;
    const first = failingPage(null);
    expect(reloadOrSaySo(first.page, now)).toBe('reloaded');
    expect(first.reloads).toHaveLength(1);
    expect(first.values.get(BOOT_RELOAD_KEY)).toBe(String(now));

    const again = failingPage(String(now));
    expect(reloadOrSaySo(again.page, now + 5000)).toBe('said');
    expect(again.reloads).toHaveLength(0);
    expect(again.appended).toHaveLength(1);
    expect(again.appended[0]?.children.map((child) => child.textContent)).toEqual(['THE GAME COULD NOT LOAD.', 'TRY AGAIN']);
    // Said once, however often it is asked.
    reloadOrSaySo(again.page, now + 6000);
    expect(again.appended).toHaveLength(1);

    const later = failingPage(String(now));
    expect(reloadOrSaySo(later.page, now + BOOT_RELOAD_WINDOW_MS + 1)).toBe('reloaded');
  });

  it('says so rather than reloading when it cannot remember having tried', () => {
    const { page, reloads, appended } = failingPage(null, 'refuses');
    expect(reloadOrSaySo(page, 1)).toBe('said');
    expect(reloads).toHaveLength(0);
    expect(appended).toHaveLength(1);
  });

  it('shares its memory of a reload with the page boot guard, so the two never reload twice', async () => {
    const html = await readFile(new URL('../../../index.html', import.meta.url), 'utf8');
    expect(html).toContain(`var KEY = '${BOOT_RELOAD_KEY}';`);
    expect(html).toContain(`var RETRY_WINDOW_MS = ${BOOT_RELOAD_WINDOW_MS};`);
  });
});
