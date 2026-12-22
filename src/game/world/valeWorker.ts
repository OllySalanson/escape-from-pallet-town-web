/// <reference lib="webworker" />
import { paintPitFloor, pitFloorKey } from '../base/arenaPit';
import { cloudBanksEarned } from '../base/harbourCloud';
import { heldFrom, pitHeldField } from '../base/pitHeldCloud';
import { groundKey, wallGroundPicture, wallMapPicture } from '../base/wallMap';
import { dealtStandingBoard } from '../objectives/standingBoard';
import type { WorldMapId } from '../worldMap';
import { packComposition, transferredBuffers } from './composedTransfer';
import { openedDoors } from './gates';
import { compositionSeedKept, composesAlike } from './mapAreas';
import { builtInFileMap } from './playerMaps';
import { PREBUILT_MAP_ID, type DealtBoard, type NewGameFloor, type PaintedFloor, type PrebuildAnswer, type PrebuildRequest } from './prebuiltCompositions';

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
 *
 * Asked instead for a new game's pit floor, it paints it as the hall would
 * (`ArenaView.paintFloorFor`): the vale's picture and ground for the progress
 * a new game starts on, the portal's cloud over it, and the floor painted
 * from them, each handed over under the key the page asks for it by, the
 * floor's pixels and the cloud's field given rather than copied. Null where
 * it could not paint one, and the hall paints its own.
 */
self.onmessage = (event: MessageEvent<PrebuildRequest>) => {
  const scope = self as unknown as DedicatedWorkerGlobalScope;
  const answer = (message: PrebuildAnswer, transfer: Transferable[] = []): void => scope.postMessage(message, transfer);
  const request = event.data;
  if ('board' in request) {
    answer({ board: dealt(request.board) });
    return;
  }
  if ('floor' in request) {
    const floor = painted(request.floor);
    answer({ floor }, floor === null ? [] : [floor.floor.data.buffer, ...(floor.held ? [floor.held.field.away.buffer] : [])]);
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

function painted(ask: NewGameFloor): PaintedFloor | null {
  try {
    const { light, progress } = ask;
    const mapId = PREBUILT_MAP_ID as WorldMapId;
    const game = { raidProgress: progress };
    const picture = wallMapPicture(game, mapId);
    const ground = wallGroundPicture(game, mapId);
    const held = pitHeldField(mapId, cloudBanksEarned(progress));
    const cloud = { ground, held: held && heldFrom(held) };
    return {
      key: pitFloorKey(picture, light, cloud),
      floor: paintPitFloor(picture, light, cloud),
      held,
      groundKey: groundKey(mapId, openedDoors(progress)),
      ground,
    };
  } catch {
    return null;
  }
}

function dealt(progress: Parameters<typeof dealtStandingBoard>[0]): DealtBoard | null {
  try {
    return dealtStandingBoard(progress) ?? null;
  } catch {
    return null;
  }
}
