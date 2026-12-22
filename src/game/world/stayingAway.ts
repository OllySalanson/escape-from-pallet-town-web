import type { WorldEntity } from './npcs';

/**
 * The wild Pokemon that stand by the road, and stay away for one raid once they
 * are beaten or caught (Olly, 22 Dec 2026: the balance plan's line 8). They were
 * back in the same places every raid, so somebody who fought everything on the
 * way to a mission's thing fought the same ones again on every raid down the same
 * road, and had outgrown the whole vale by the sixth mission.
 *
 * One raid, and then they are back: a road is never empty for good, and a raid
 * tried again after a loss is a quieter one. Phaser-free.
 */

/** How many are remembered: more than anybody could beat in one raid. */
export const STAYING_AWAY_MOST = 80;

/**
 * Which of the Pokemon met this raid (`ActiveRunSession.pokemonMet`) stay away
 * for the next one. Never one that is something more than a fight by the road: a
 * guard sits on what it guards every raid, a legend and a secret's Pokemon each
 * have an after of their own, and one with no level never fights at all, which
 * is what the first raid's PIDGEYs are.
 */
export function stayingAwayNext(entities: readonly WorldEntity[], met: readonly string[] = []): readonly string[] {
  const beaten = new Set(met);
  return entities
    .filter(
      (entity) =>
        beaten.has(entity.id) &&
        entity.pokemon !== undefined &&
        entity.wildLevel !== undefined &&
        entity.guards === undefined &&
        !entity.legendary &&
        entity.secret === undefined,
    )
    .map(({ id }) => id)
    .slice(0, STAYING_AWAY_MOST);
}
