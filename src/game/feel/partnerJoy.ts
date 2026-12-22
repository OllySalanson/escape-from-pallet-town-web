import type { PartnerEmote } from '../base/partner';
import type { BattleState } from '../pokemon/battle/battleEngine';

/**
 * Your partner is glad you won. The field goes, the map comes back, and there
 * at your side it hops with a smile over its head - or a heart, for a new
 * friend caught.
 *
 * It came back from every fight standing exactly as it had gone in, won or
 * lost. A trainer beaten gets its chirp as well; a wild one beaten or caught is
 * the hop alone, because a raid has a good many of those. One that is hurt
 * smiles and does not jump about, one that is down does nothing at all, and
 * getting away is nothing to cheer. Nothing waits for it. With less motion
 * asked for there is the smile and no hop. Pure. `PARTNER_JOY` false is the old
 * coming back.
 */
export const PARTNER_JOY: boolean = true;

/** What the world is handed back from a fight for the partner to do (`RaidCarriage.joy`). */
export interface PartnerJoyShown {
  readonly emote: PartnerEmote;
  readonly quiet: boolean;
}

/** How long the map has been back when it does: the last of the fade is done, and the eye is on the player. */
export const JOY_AFTER_MS = 320;

export function joyAfter(outcome: BattleState['outcome'], againstTrainer: boolean): PartnerJoyShown | null {
  if (!PARTNER_JOY || (outcome !== 'victory' && outcome !== 'caught')) {
    return null;
  }
  return outcome === 'caught' ? { emote: 'heart', quiet: true } : { emote: 'happy', quiet: !againstTrainer };
}
