import { worldMapIds, worldMapName, type WorldMapId } from '../worldMap';

/**
 * Why a friend's room is not one this save can be in, or undefined. A room is
 * a map to raid together, never a way past a door this save has not opened yet.
 */
export function roomRefused(mapId: string, offered: readonly WorldMapId[]): string | undefined {
  const known = worldMapIds().find((id) => id === mapId);
  if (known === undefined) {
    return 'That room is on a map this game does not have.';
  }
  return offered.includes(known) ? undefined : `That room is on ${worldMapName(known).toUpperCase()}, which you cannot jump into yet.`;
}
