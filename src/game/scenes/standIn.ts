/**
 * What the rest of the game needs to know about the stand-ins that hold the
 * keys of the scenes past the title (`StandInScene.ts`, `laterScenes.ts`),
 * without Phaser: so a module that only watches scenes, such as the feedback
 * desk, can tell a stand-in from the scene it holds a place for.
 */

/** Emitted on the game when the scenes past the title are in, with the scenes. */
export const LATER_SCENES_ARRIVED = 'later-scenes-arrived';

/** Whether a scene is a stand-in rather than a real scene. */
export function isStandIn(scene: unknown): boolean {
  return typeof scene === 'object' && scene !== null && (scene as { standIn?: unknown }).standIn === true;
}
