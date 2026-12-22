import type Phaser from 'phaser';
import type { Badge } from '../base/badgeCase';
import { badgeTexture } from '../base/badgePicture';
import { BADGE_SCALE } from '../base/everyGymBeaten';
import { SpeechBubble } from '../base/speechBubble';
import { badgeUpMs, badgeWords } from '../feel/badgeWon';
import { HELD_OVER_HEAD, type Place } from '../feel/handedOver';
import { RAID_SPEECH_DEPTH } from '../world/depths';
import { HandedOver } from './HandedOver';

/** The badge's top over where it is held, which its words hang over. */
const WORDS_OVER = 12;

/** A badge held up over the player's head, wherever they go with it (`feel/badgeWon.ts`). */
export class BadgeWon {
  private readonly held: HandedOver;
  private bubble: SpeechBubble | null;
  private readonly badge: Badge;
  private readonly roads: readonly string[];
  private ms = 0;

  constructor(scene: Phaser.Scene, badge: Badge, roads: readonly string[], still: boolean) {
    this.badge = badge;
    this.roads = roads;
    // Its places are the player's own hands, and it is drawn wherever those are.
    this.held = HandedOver.picture(scene, badgeTexture(scene, badge), BADGE_SCALE, { x: 0, y: 8 }, { x: 0, y: 0 }, { x: 0, y: -HELD_OVER_HEAD }, still);
    this.bubble = new SpeechBubble(scene, RAID_SPEECH_DEPTH);
  }

  /** False once it is put away. `hands` is the middle of the player's hands now. */
  update(deltaMs: number, hands: Place): boolean {
    this.ms += deltaMs;
    if (this.ms < badgeUpMs(this.roads)) {
      this.bubble?.say(badgeWords(this.ms, this.badge.name, this.roads)).place(hands.x, hands.y - HELD_OVER_HEAD - WORDS_OVER, null);
    } else {
      this.bubble?.destroy();
      this.bubble = null;
      this.held.putAway();
    }
    return this.held.update(deltaMs, hands);
  }
}
