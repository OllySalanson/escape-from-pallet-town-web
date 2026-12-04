/**
 * The portal's cloud over Greystone Vale, in the raid itself: a new save's first
 * raid is one village, and the vale comes out of the cloud a mission at a time
 * (the guided-missions plan, "Mission 1" and "Mission 2").
 *
 * It is the harbour's cloud (`base/harbourCloud.ts`) seen from the other side,
 * and it lifts for the same thing: a mission brought home (`cloudEarned`, one
 * for every mission's thing banked, `base/bankMissions.ts`). With none home a
 * raid is held to MILLBROOK; with the first home, THE CROSSING over the bridge
 * opens to it; with the second, the rest of the open vale, and from there the
 * gyms hold what they always held.
 *
 * The hold itself is nothing new: every crossing out of the open ground is a
 * `cloud` door in the stitched file (`tools/mapcraft/worlds/greystoneVale/plan.ts`
 * marks them `clouded`), built per state like every door (`gates.ts`,
 * `CloudGate`). What is new is which way its key turns. A boss's key is in the
 * list of doors once he is beaten, and his door opens; a cloud's key is in the
 * list while the cloud is *over* it, and its door is shut. So a list that names
 * no cloud - every caller that is not a raid deployed by a save, every test, a
 * tool drawing the map - sees the vale as it has always been, and a raid names
 * the cloud still over it (`RunPlan.clouded`, `cloudOver`) as a night raid
 * names the night.
 *
 * Deliberately free of imports, as `valeQuarters.ts` is: the gates, the landing
 * filter and the raid all read it.
 */

export interface ValeCloudStep {
  /** The key every door of this step shares, in the raid's list of doors while the cloud is over it. */
  readonly key: string;
  /** How many missions must be home for it to lift. */
  readonly missionsHome: number;
  /**
   * The places that come out of the cloud with it, by the names the stitched
   * file gives the vale's districts. The last step lifts every place no step
   * before it did, so it names none.
   */
  readonly lifts?: readonly string[];
  /** The landings inside what it lifts, which a raid cannot be offered while it is over them. */
  readonly landings?: readonly string[];
}

/** The map the cloud lies over. */
export const VALE_CLOUD_MAP_ID = 'greystone-vale';

/** The one place never under the cloud: where a new save's first raid lands. */
export const CLOUD_FREE_PLACES: readonly string[] = ['MILLBROOK'];

/** The key of the cloud over THE CROSSING, which is lifted by the first mission home. */
export const CROSSING_CLOUD_KEY = 'cloud-the-crossing';
/** The key of the cloud over the rest of the vale, which is lifted by the second. */
export const VALE_CLOUD_KEY = 'cloud-the-vale';

/** The cloud, in the order it lifts. */
export const VALE_CLOUD_STEPS: readonly ValeCloudStep[] = [
  {
    key: CROSSING_CLOUD_KEY,
    missionsHome: 1,
    lifts: ['THE CROSSING'],
    landings: ['greystone-vale-stepping-stones'],
  },
  {
    // The vale's first ring opens after mission 2 (the plan's decision 4).
    key: VALE_CLOUD_KEY,
    missionsHome: 2,
  },
];

/** Whether a door key is the cloud's rather than a keeper's or a field move's. */
export function isCloudKey(key: string): boolean {
  return VALE_CLOUD_STEPS.some((step) => step.key === key);
}

/**
 * The cloud still over the vale for a save with this many missions home, as
 * the keys a raid hands in with the doors it has opened.
 */
export function cloudOver(missionsHome: number): readonly string[] {
  return VALE_CLOUD_STEPS.filter((step) => missionsHome < step.missionsHome).map((step) => step.key);
}

/**
 * The cloud a door is under as the states to sweep it in (`gateStatesToVerify`):
 * every step over the vale, then one fewer at a time, the last step alone -
 * MILLBROOK alone, then MILLBROOK and THE CROSSING. A step never lifts before
 * the one in front of it, so no other arrangement is ever played.
 */
export function cloudStates(keys: readonly string[]): readonly (readonly string[])[] {
  const ordered = VALE_CLOUD_STEPS.map((step) => step.key).filter((key) => keys.includes(key));
  return ordered.map((_key, index) => ordered.slice(index));
}

/** The vale's landings: the map's own front door and every one named after it. */
function isValeLanding(insertionId: string): boolean {
  return insertionId === VALE_CLOUD_MAP_ID || insertionId.startsWith(`${VALE_CLOUD_MAP_ID}-`);
}

/**
 * The cloud a landing lies under, if any: none over Mill Square, the step that
 * names it, and the last step over every other landing in the vale.
 */
export function cloudOverLanding(insertionId: string): string | undefined {
  if (!isValeLanding(insertionId) || insertionId === VALE_CLOUD_MAP_ID) {
    return undefined;
  }
  const named = VALE_CLOUD_STEPS.find((step) => step.landings?.includes(insertionId));
  return (named ?? VALE_CLOUD_STEPS[VALE_CLOUD_STEPS.length - 1]).key;
}

/**
 * The step whose cloud lies over a place of the vale, by the place's name, or
 * nothing for MILLBROOK: the step that lifts it by name, and else the last.
 */
export function cloudOverPlace(name: string): string | undefined {
  if (CLOUD_FREE_PLACES.includes(name)) {
    return undefined;
  }
  const named = VALE_CLOUD_STEPS.find((step) => step.lifts?.includes(name));
  return (named ?? VALE_CLOUD_STEPS[VALE_CLOUD_STEPS.length - 1]).key;
}
