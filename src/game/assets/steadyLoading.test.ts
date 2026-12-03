import { describe, expect, it } from 'vitest';
import {
  LOAD_RETRY_MS,
  LOAD_STALL_MS,
  isPassingFailure,
  keepTrying,
  steadyLoading,
  type LoadingClock,
  type WatchedFile,
  type WatchedLoader,
  type WatchedRequest,
} from './steadyLoading';

/** A clock moved by hand, with the browser's online event under the test's thumb. */
class FakeClock implements LoadingClock {
  time = 0;
  private timers: { at: number; every: number | null; callback: () => void; id: number }[] = [];
  private nextId = 0;
  private online: (() => void)[] = [];
  now = (): number => this.time;
  setTimeout = (callback: () => void, ms: number): unknown => this.add(callback, ms, null);
  setInterval = (callback: () => void, ms: number): unknown => this.add(callback, ms, ms);
  clearTimeout = (handle: unknown): void => this.remove(handle);
  clearInterval = (handle: unknown): void => this.remove(handle);
  onOnline = (callback: () => void): (() => void) => {
    this.online.push(callback);
    return () => {
      this.online = this.online.filter((each) => each !== callback);
    };
  };
  goOnline(): void {
    this.online.forEach((callback) => callback());
  }
  advance(ms: number): void {
    const end = this.time + ms;
    for (;;) {
      const next = this.timers.filter((timer) => timer.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      this.time = next.at;
      if (next.every === null) {
        this.remove(next.id);
      } else {
        next.at += next.every;
      }
      next.callback();
    }
    this.time = end;
  }
  private add(callback: () => void, ms: number, every: number | null): number {
    this.nextId += 1;
    this.timers.push({ at: this.time + ms, every, callback, id: this.nextId });
    return this.nextId;
  }
  private remove(handle: unknown): void {
    this.timers = this.timers.filter((timer) => timer.id !== handle);
  }
}

class FakeRequest implements WatchedRequest {
  readyState = 1;
  status = 0;
  aborted = false;
  private listeners: (() => void)[] = [];
  abort(): void {
    this.aborted = true;
  }
  addEventListener(_type: string, listener: () => void): void {
    this.listeners.push(listener);
  }
  /** Some bytes arrive. */
  hear(): void {
    this.listeners.forEach((listener) => listener());
  }
}

/** A Phaser file as far as the watch sees it: each `load()` is a new request. */
class FakeFile implements WatchedFile {
  xhrLoader: FakeRequest | null = null;
  requests: FakeRequest[] = [];
  outcome: 'loaded' | 'failed' | null = null;
  private readonly loader: FakeLoader;
  constructor(loader: FakeLoader) {
    this.loader = loader;
  }
  load(): void {
    this.xhrLoader = new FakeRequest();
    this.requests.push(this.xhrLoader);
  }
  resetXHR(): void {}
  onLoad(): void {
    this.outcome = 'loaded';
    this.loader.nextFile(this, true);
  }
  onError(): void {
    this.outcome = 'failed';
    this.loader.nextFile(this, false);
  }
  /** The server answers the current request. */
  answer(status: number): void {
    const request = this.xhrLoader!;
    request.status = status;
    request.readyState = 4;
    if (status === 0) {
      (this.onError as (xhr: WatchedRequest) => void)(request);
    } else {
      (this.onLoad as (xhr: WatchedRequest, event: unknown) => void)(request, {});
    }
  }
}

class FakeLoader implements WatchedLoader {
  inflight = { entries: [] as FakeFile[] };
  failed: FakeFile[] = [];
  private listeners = new Map<string, (...args: never[]) => void>();
  on(event: string, listener: (...args: never[]) => void): void {
    this.listeners.set(event, listener);
  }
  off(event: string): void {
    this.listeners.delete(event);
  }
  emit(event: string, ...args: unknown[]): void {
    (this.listeners.get(event) as ((...args: unknown[]) => void) | undefined)?.(...args);
  }
  nextFile(file: WatchedFile, success: boolean): void {
    this.inflight.entries = this.inflight.entries.filter((each) => each !== file);
    if (!success) this.failed.push(file as FakeFile);
  }
  /** Adds a file and starts it, as Phaser's queue would. */
  start(): FakeFile {
    const file = new FakeFile(this);
    this.emit('addfile', 'key', 'image', this, file);
    this.emit('start');
    this.inflight.entries.push(file);
    file.load();
    return file;
  }
}

function watched(persist = false): { loader: FakeLoader; clock: FakeClock; stop: () => void } {
  const loader = new FakeLoader();
  const clock = new FakeClock();
  if (persist) keepTrying(loader);
  const stop = steadyLoading(loader, clock);
  return { loader, clock, stop };
}

describe('steady loading', () => {
  it('drops a request that has heard nothing for the stall time and asks again', () => {
    const { loader, clock } = watched();
    const file = loader.start();
    clock.advance(LOAD_STALL_MS + 2000);
    expect(file.requests[0].aborted).toBe(true);
    clock.advance(LOAD_RETRY_MS[0]);
    expect(file.requests).toHaveLength(2);
    file.answer(200);
    expect(file.outcome).toBe('loaded');
  });

  it('leaves alone a slow request that is still bringing bytes', () => {
    const { loader, clock } = watched();
    const file = loader.start();
    for (let second = 0; second < 30; second += 1) {
      clock.advance(1000);
      file.xhrLoader!.hear();
    }
    expect(file.requests).toHaveLength(1);
    expect(file.requests[0].aborted).toBe(false);
  });

  it('asks again after a network error or a "not now", each wait longer than the last', () => {
    const { loader, clock } = watched();
    const file = loader.start();
    file.answer(0);
    clock.advance(LOAD_RETRY_MS[0] - 1);
    expect(file.requests).toHaveLength(1);
    clock.advance(1);
    expect(file.requests).toHaveLength(2);
    file.answer(503);
    clock.advance(LOAD_RETRY_MS[1] - 1);
    expect(file.requests).toHaveLength(2);
    clock.advance(1);
    expect(file.requests).toHaveLength(3);
    file.answer(200);
    expect(file.outcome).toBe('loaded');
    expect(loader.failed).toEqual([]);
  });

  it('fails a file the server does not have at once', () => {
    const { loader } = watched();
    const file = loader.start();
    file.answer(404);
    expect(file.requests).toHaveLength(1);
    expect(file.outcome).toBe('loaded');
    // Phaser's own onLoad is what turns a 404 into a failure; it is handed it unchanged.
  });

  it('gives up after the last wait, unless the loader is to keep trying', () => {
    const { loader, clock } = watched();
    const file = loader.start();
    for (let attempt = 0; attempt <= LOAD_RETRY_MS.length; attempt += 1) {
      file.answer(0);
      clock.advance(LOAD_RETRY_MS[Math.min(attempt, LOAD_RETRY_MS.length - 1)]);
    }
    expect(loader.failed).toEqual([file]);
    expect(file.requests).toHaveLength(LOAD_RETRY_MS.length + 1);

    const steady = watched(true);
    const needed = steady.loader.start();
    for (let attempt = 0; attempt < 20; attempt += 1) {
      needed.answer(0);
      steady.clock.advance(LOAD_RETRY_MS[Math.min(attempt, LOAD_RETRY_MS.length - 1)]);
    }
    expect(steady.loader.failed).toEqual([]);
    needed.answer(200);
    expect(needed.outcome).toBe('loaded');
  });

  it('asks again at once when the browser is back online', () => {
    const { loader, clock } = watched(true);
    const file = loader.start();
    for (let attempt = 0; attempt < 6; attempt += 1) {
      file.answer(0);
      clock.advance(LOAD_RETRY_MS[Math.min(attempt, LOAD_RETRY_MS.length - 1)]);
    }
    file.answer(0);
    const asked = file.requests.length;
    clock.goOnline();
    expect(file.requests).toHaveLength(asked + 1);
  });

  it('stops watching when the load completes', () => {
    const { loader, clock } = watched();
    const file = loader.start();
    loader.emit('complete');
    clock.advance(LOAD_STALL_MS * 3);
    expect(file.requests[0].aborted).toBe(false);
  });

  it('counts a 5xx, a 408 and a 429 as passing, and nothing else', () => {
    expect([500, 502, 503, 408, 429].every(isPassingFailure)).toBe(true);
    expect([200, 304, 400, 403, 404, 410].some(isPassingFailure)).toBe(false);
  });
});
