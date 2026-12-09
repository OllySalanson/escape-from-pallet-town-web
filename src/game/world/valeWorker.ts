/// <reference lib="webworker" />
import type { WorldMapId } from '../worldMap';
import { packComposition, transferredBuffers } from './composedTransfer';
import { compositionSeed, composesAlike } from './mapAreas';
import { builtInFileMap } from './playerMaps';
import type { PrebuildAnswer, PrebuildRequest } from './prebuiltCompositions';

/**
 * Composes a shipped map off the page (`prebuiltCompositions.ts`): for each
 * set of doors it is asked, the grid `composeMapFile` would compose from
 * nothing, handed over packed as each is done - its buffers given, not copied -
 * then that it has finished. A set of doors that composes alike with one
 * already done is not composed again: the page lays its landmarks over that
 * one. Only a shipped map's file is read here; a player's is the page's own.
 */
self.onmessage = (event: MessageEvent<PrebuildRequest>) => {
  const scope = self as unknown as DedicatedWorkerGlobalScope;
  const answer = (message: PrebuildAnswer, transfer: Transferable[] = []): void => scope.postMessage(message, transfer);
  const { mapId, openedLists } = event.data;
  const file = builtInFileMap(mapId as WorldMapId)?.file;
  if (file !== undefined) {
    const composed: (readonly string[])[] = [];
    for (const opened of openedLists) {
      if (composed.some((earlier) => composesAlike(file, mapId as WorldMapId, earlier, opened))) {
        continue;
      }
      const packed = packComposition(mapId, opened, compositionSeed(file, opened, mapId as WorldMapId));
      answer({ packed }, transferredBuffers(packed));
      composed.push(opened);
    }
  }
  answer({ done: true });
};
