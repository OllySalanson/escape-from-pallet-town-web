/**
 * The camera's big moments, by the name a save counts them under: each is long
 * the first few times and short after, so a save says how many it has had
 * (`SaveManager.sawMoment`). Each is a file of its own beside this one, with its own
 * switch at the top. A hunter's own way in (`hunterEntrance.ts`) is counted under
 * their name, since it is played once for each of them. No imports.
 */
export const CAMERA_MOMENTS = ['dive', 'eyes', 'ship', 'bird', 'lorelei', 'bruno', 'agatha'] as const;

/**
 * How long the camera is left alone between two of them, on the raid's clock. The
 * fall into the raid is one, so a raid begins with a rest. A bird does not wait
 * for it: it is found once, and it is there or it is not.
 */
export const CAMERA_RESTS_MS = 5_000;

export type CameraMoment = (typeof CAMERA_MOMENTS)[number];

export type MomentsSeen = Readonly<Partial<Record<CameraMoment, number>>>;
