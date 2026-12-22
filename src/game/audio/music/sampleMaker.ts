import { INSTRUMENTS, type InstrumentName, type Sample } from './instruments';

/** Works out one sample. `midi` is the note it is made at, 0 for a drum. */
export type SampleMaker = (name: InstrumentName, midi: number) => Promise<Sample>;

/** What the worker is asked for, and what it hands back. */
export interface SampleWish {
  readonly id: number;
  readonly name: InstrumentName;
  readonly midi: number;
}
export interface SampleMade {
  readonly id: number;
  readonly sample: Sample;
}

/** The part of a `Worker` this needs, so a test can stand one in. */
export interface SampleWorker {
  onmessage: ((event: MessageEvent<SampleMade>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage(wish: SampleWish): void;
  terminate(): void;
}

/** Work on the page goes in slices about this long, so a frame can be drawn between them. */
const SLICE_MS = 6;

/** Makes samples on the page, one after another, stopping for breath: for a page with no workers. */
export function makeSamplesHere(): SampleMaker {
  let queue: Promise<unknown> = Promise.resolve();
  let since = 0;
  return (name, midi) => {
    const made = queue.then(async () => {
      if (performance.now() - since > SLICE_MS) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        since = performance.now();
      }
      return INSTRUMENTS[name].make(midi);
    });
    queue = made.catch(() => undefined);
    return made;
  };
}

/**
 * Makes samples off the page. One string sample is sixty milliseconds of sums
 * on a quick PC and several times that on a weak phone: made on the page, the
 * first bars of a raid would be a raid that stutters. The worker goes home
 * when there is nothing left to make, and if it cannot be had the page makes
 * them itself.
 */
export function makeSamplesInWorker(createWorker: () => SampleWorker): SampleMaker {
  const here = makeSamplesHere();
  const waiting = new Map<number, { readonly wish: SampleWish; readonly resolve: (sample: Sample | Promise<Sample>) => void }>();
  let worker: SampleWorker | null = null;
  let broken = false;
  let ids = 0;

  const goHome = (): void => {
    worker?.terminate();
    worker = null;
  };
  const giveUp = (): void => {
    broken = true;
    goHome();
    for (const { wish, resolve } of waiting.values()) resolve(here(wish.name, wish.midi));
    waiting.clear();
  };
  const hire = (): SampleWorker => {
    const hired = createWorker();
    hired.onmessage = ({ data }) => {
      waiting.get(data.id)?.resolve(data.sample);
      waiting.delete(data.id);
      if (waiting.size === 0) goHome();
    };
    hired.onerror = giveUp;
    return hired;
  };

  return (name, midi) => {
    if (broken) return here(name, midi);
    return new Promise((resolve) => {
      ids += 1;
      const wish: SampleWish = { id: ids, name, midi };
      waiting.set(wish.id, { wish, resolve });
      try {
        worker ??= hire();
        worker.postMessage(wish);
      } catch {
        giveUp();
      }
    });
  };
}
