/**
 * The camera's big moments, by the name a save counts them under: each is long
 * the first few times and short after, so a save says how many it has had
 * (`SaveManager.sawMoment`). Each is a file of its own beside this one, with its own
 * switch at the top. No imports.
 */
export const CAMERA_MOMENTS = ['dive', 'eyes', 'ship', 'bird'] as const;

export type CameraMoment = (typeof CAMERA_MOMENTS)[number];

export type MomentsSeen = Readonly<Partial<Record<CameraMoment, number>>>;
