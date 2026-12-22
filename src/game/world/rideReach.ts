import type { GridPosition } from '../movement/gridMovement';

/**
 * The ride home a player standing at `at` is touching, for SPACE to get on
 * (`WorldScene.pressOnRide`): the one under them, else one on any of the eight
 * tiles round them.
 *
 * Only the ride's own tile took a player out, and a bike is wider than its
 * tile: beside it with a bush in the way, SPACE did nothing and nothing was
 * said, with OUT BY 0:00! flashing - three times, at two gates (the non-gamer
 * playtest, 22 Dec 2026). Touching is still never through a fence: a ride on
 * the corner is in reach only round one of the two tiles beside it, which is
 * two steps' walk. SERVICE GATE is the one exit with ground behind its fence.
 *
 * @param blocked Whether the ground stops a step: walls and shut gates, never
 *   somebody standing there, which is when the press is wanted most.
 */
export function rideInReach<Ride extends { readonly position: GridPosition }>(
  at: GridPosition,
  rides: readonly Ride[],
  blocked: (tile: GridPosition) => boolean,
): Ride | undefined {
  const touching = rides
    .map((ride) => ({ ride, across: Math.abs(ride.position.x - at.x), down: Math.abs(ride.position.y - at.y) }))
    .filter(({ ride, across, down }) => {
      if (across > 1 || down > 1 || blocked(ride.position)) {
        return false;
      }
      return across + down < 2 || !blocked({ x: ride.position.x, y: at.y }) || !blocked({ x: at.x, y: ride.position.y });
    });
  // The nearest: underfoot, then beside, then on the corner.
  return touching.sort((one, other) => one.across + one.down - other.across - other.down)[0]?.ride;
}
