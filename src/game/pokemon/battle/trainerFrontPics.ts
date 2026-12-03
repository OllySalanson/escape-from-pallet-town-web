/**
 * FireRed's own trainer pictures, for the trainers who have one here: the six
 * hunters (`world/hunters.ts`). FireRed stands a trainer's picture on the
 * foe's side of the field while they say they would like to battle, and slides
 * it off as their first Pokemon is sent out; `BattleScene` does the same with
 * any fight whose trainer names one (`TrainerBattle.frontPic`).
 *
 * Each is pret's 64x64 picture in the palette the game loads for it, cut by
 * `scripts/cut-frlg-trainer-pics.mjs` (and credited in
 * `public/assets/ASSET_PROVENANCE.md`); a new one is a row there and here.
 */
export const TRAINER_FRONT_PIC_IDS = ['blue', 'lorelei', 'bruno', 'agatha', 'lance', 'giovanni'] as const;

export type TrainerFrontPicId = (typeof TRAINER_FRONT_PIC_IDS)[number];

export const trainerFrontPicTextureKey = (id: TrainerFrontPicId): string => `trainer-front-${id}`;

export const trainerFrontPicPath = (id: TrainerFrontPicId): string => `assets/trainers/${id}.png`;
