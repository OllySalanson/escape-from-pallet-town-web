import type { SoundEffectName } from '../audio/soundEffects';
import type { FightTurn, TeamsLeft } from '../feel/fightTurns';
import type { FieldSpots } from '../feel/iceField';

/** Where a hunter who stays for their fight stands in it, and what there is round them, as it is this frame. */
export interface HunterStands {
  /** The middle of their picture, and the size it is drawn at: a trainer's own (`trainerPicSpot`). */
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  /** The top of the screen, which on a tall phone is over the top of the field, and the last row of the field there is. */
  readonly top: number;
  readonly foot: number;
  /** Where your Pokemon and theirs stand. */
  readonly spots: FieldSpots;
  /** What each side has left, by the bars on the screen. */
  readonly teams: TeamsLeft;
}

/**
 * A hunter who stays on the field for their fight, one against one: `BattleScene`
 * tells whoever it is the same five things, and knows nothing of what any of them
 * does about it (`ui/whoStays.ts` is who they are).
 */
export interface HunterInFight {
  /** How far off the ground both of the Pokemon are because of them, in the field's pixels: they are lifted, and no plate is. */
  readonly hop?: number;
  update(deltaMs: number, stands: HunterStands): void;
  /** The fight has turned (`feel/fightTurns.ts`). */
  turned(turn: FightTurn): void;
  /** A blow of theirs is on its way, and lands in this long. */
  aims(lands: number): void;
  /** One of yours has landed. */
  struck(): void;
  /** One of theirs was down, and is up again, as if it had not been (`TrainerBattle.again`). */
  again?(): void;
  /** They are beaten, and this is them saying so. */
  answers(): void;
}

/** What each turn of their fight sounds like, if it sounds like anything. */
export type HunterSays = Partial<Record<FightTurn, SoundEffectName>>;
