/// <reference lib="webworker" />
import { dealtStandingBoard } from '../objectives/standingBoard';
import type { WorldMapId } from '../worldMap';
import { packComposition, transferredBuffers } from './composedTransfer';
import { compositionSeedKept, composesAlike } from './mapAreas';
import { builtInFileMap } from './playerMaps';
import type { DealtBoard, PrebuildAnswer, PrebuildRequest } from './prebuiltCompositions';

/**
 * Composes a shipped map off the page (`prebuiltCompositions.ts`): for each
 * set of doors it is asked, the grid `composeMapFile` would compose from
 * nothing, handed over packed as each is done - its buffers given, not copied -
 * then that every grid is sent. A set of doors that composes alike with one
 * already done is not composed again: the page lays its landmarks over that
 * one. Only a shipped map's file is read here; a player's is the page's own.
 *
 * Asked next for a save's standing board, it deals it as the page would, on
 * the grid it kept (`dealtStandingBoard`), and answers null where there is no
 * board or it could not deal one - the page then deals its own.
 */
self.onmessage = (event: MessageEvent<PrebuildRequest>) => {
  const scope = self as unknown as DedicatedWorkerGlobalScope;
  const answer = (message: PrebuildAnswer, transfer: Transferable[] = []): void => scope.postMessage(message, transfer);
  const request = event.data;
  if ('board' in request) {
    answer({ board: dealt(request.board) });
    return;
  }
  const { mapId, openedLists } = request;
  const file = builtInFileMap(mapId as WorldMapId)?.file;
  if (file !== undefined) {
    const composed: (readonly string[])[] = [];
    for (const opened of openedLists) {
      if (composed.some((earlier) => composesAlike(file, mapId as WorldMapId, earlier, opened))) {
        continue;
      }
      const packed = packComposition(mapId, opened, compositionSeedKept(file, opened, mapId as WorldMapId));
      answer({ packed }, transferredBuffers(packed));
      composed.push(opened);
    }
  }
  answer({ composed: true });
};

function dealt(progress: Parameters<typeof dealtStandingBoard>[0]): DealtBoard | null {
  try {
    return dealtStandingBoard(progress) ?? null;
  } catch {
    return null;
  }
}
