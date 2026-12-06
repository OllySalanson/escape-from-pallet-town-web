/// <reference lib="webworker" />
import { paintPacked, type PackedChart } from '../world/chartPainting';

/**
 * Paints THE MAP's pictures of a place off the main thread
 * (`world/chartPainting.ts`): handed a packed place, hands back its colour and
 * fogged pictures, their buffers given over rather than copied.
 */
self.onmessage = (event: MessageEvent<PackedChart>) => {
  const { colour, fogged } = paintPacked(event.data);
  (self as unknown as DedicatedWorkerGlobalScope).postMessage({ colour, fogged }, [colour.data.buffer, fogged.data.buffer]);
};
