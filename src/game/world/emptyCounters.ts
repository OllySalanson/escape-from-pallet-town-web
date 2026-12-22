import type { GridPosition } from '../movement/gridMovement';
import type { MapFileArea, MapFilePerson } from './mapFile';
import type { PlacedArea } from './mapAreas';

/**
 * A POKéMON CENTER's counter with nobody behind it.
 *
 * A raid heals nobody: JOY is at the harbour, so a Center out in the vale is a
 * room to stand in. Ravi ran into MILLBROOK's with a fainted CHARMANDER and the
 * clock going, pressed OK at the counter twice, and it said nothing at all (the
 * new-phone testers, 22 Dec 2026). So it says so, in one short line, from every
 * tile along it - read off the counter as it is drawn, so any Center has it and
 * none has to be given it. One with somebody stood behind it is left to them.
 */
export const EMPTY_COUNTER_LINE = 'Nobody’s here. JOY’s gone.';

/** The counter's front, of the piece it is part of (`centerCounter`, `insideTileset.ts`): where somebody stood at it presses. */
const FRONT = { x: 4, y: 3, width: 7 } as const;
const PIECE_WIDTH = 15;
/** The rows behind the front, where a keeper stands and the healing machine is. */
export const BEHIND_COUNTER_ROWS = 2;

/** The front tiles of every Center counter nobody keeps, on the grid the areas are laid out in. */
export function emptyCounterTiles(
  areas: readonly MapFileArea[],
  placed: readonly PlacedArea[],
  people: readonly Pick<MapFilePerson, 'area' | 'x' | 'y'>[],
): GridPosition[] {
  return areas.flatMap((area) => {
    const rect = placed.find((candidate) => candidate.id === area.id)?.rect;
    const counter = area.buildings.find((piece) => piece.kind === 'center-counter');
    if (!rect || !counter) {
      return [];
    }
    const kept = people.some(
      (one) => one.area === area.id && one.x >= counter.x && one.x < counter.x + PIECE_WIDTH && one.y >= counter.y && one.y < counter.y + FRONT.y,
    );
    return kept
      ? []
      : Array.from({ length: FRONT.width }, (_, index) => ({ x: rect.x + counter.x + FRONT.x + index, y: rect.y + counter.y + FRONT.y }));
  });
}
