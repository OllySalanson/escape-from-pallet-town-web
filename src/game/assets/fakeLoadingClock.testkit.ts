import type { LoadingClock } from './steadyLoading';

/** A clock moved by hand, with the browser's online event under the test's thumb. */
export class FakeClock implements LoadingClock {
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
