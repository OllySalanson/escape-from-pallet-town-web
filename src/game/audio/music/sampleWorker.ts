/// <reference lib="webworker" />
import { INSTRUMENTS } from './instruments';
import type { SampleMade, SampleWish } from './sampleMaker';

/** Makes the band's samples off the main thread (`sampleMaker.ts`), handing each over rather than copying it. */
self.onmessage = ({ data: { id, name, midi } }: MessageEvent<SampleWish>) => {
  const sample = INSTRUMENTS[name].make(midi);
  const made: SampleMade = { id, sample };
  (self as unknown as DedicatedWorkerGlobalScope).postMessage(made, [sample.data.buffer]);
};
