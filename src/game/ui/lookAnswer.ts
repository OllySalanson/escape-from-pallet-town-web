import type Phaser from 'phaser';
import { PLAYER_MARKER_RISE } from '../world/characterPresentation';
import type { CaptionSurroundings, Rect } from './labelPlacement';
import { placeCaptions } from './labelPlacement';
import { WorldLabel, type WorldLabelTone } from './WorldLabel';

/**
 * What LOOK says where there is nothing to say.
 *
 * LOOK names everything on the screen that has a name (`captionReveal.ts`), and
 * on a stretch of road or grass that is nothing: the button went down and the
 * screen stayed as it was, which to somebody trying it for the first time is a
 * button that does not work (the new-phone testers, 22 Dec 2026). So a look
 * that names nothing says so, over the player's head, for as long as the
 * glance lasts - and says by it what the button is for.
 */
export const NOTHING_NAMED = 'NOTHING TO NAME HERE';

/** As quiet as a caption gets: it is an answer to a press, not a thing on the map. */
const TONE: WorldLabelTone = { fill: 0x221d1e, border: 0x8c8486, ink: '#e7e6ea' };

export interface LookAsked {
  /** Whether the look is still on: the key held, or the glance a press bought. */
  readonly looking: boolean;
  /** Whether this frame has a name on it that the look put there. */
  readonly named: boolean;
  /** The player's figure where it is drawn, mid-step or not. */
  readonly player: Rect;
  readonly surroundings: CaptionSurroundings;
}

export class LookAnswer {
  /**
   * `asked` on the frame of the press and `up` from the one after it: the other
   * players' names come up a frame behind the captions (`HarbourFigures.namesShown`),
   * and an answer up for that one frame would be a flicker.
   */
  private state: 'quiet' | 'asked' | 'up' = 'quiet';
  private label: WorldLabel | null = null;
  private readonly scene: Phaser.Scene;
  private readonly depth: number;

  public constructor(scene: Phaser.Scene, depth: number) {
    this.scene = scene;
    this.depth = depth;
  }

  /** LOOK was pressed. Only a press is answered: names walked away from under a held key are not nothing. */
  public ask(): void {
    this.clear();
    this.state = 'asked';
  }

  /** Whether a frame has to be answered at all. */
  public get waiting(): boolean {
    return this.state !== 'quiet';
  }

  /** Asked once a frame, after the captions are seated. */
  public answer({ looking, named, player, surroundings }: LookAsked): void {
    if (this.state === 'quiet') {
      return;
    }
    if (!looking || named) {
      this.clear();
      return;
    }
    if (this.state === 'asked') {
      this.state = 'up';
      return;
    }
    // Over the mark on their head, which is drawn over every caption and stood in the middle of the words.
    const subject: Rect = { ...player, y: player.y - PLAYER_MARKER_RISE, height: player.height + PLAYER_MARKER_RISE };
    this.label ??= new WorldLabel(this.scene, {
      subject,
      text: NOTHING_NAMED,
      tone: TONE,
      depth: this.depth,
      speech: { voice: 'name', tiles: [] },
    });
    this.label.moveTo(subject);
    // Drawn over the trees, so a crown is no reason to go unsaid, and it is
    // the player's own: what it may not cover is the screen's furniture. It
    // would rather not cover a person or a sign either, and gives that up
    // sooner than leave the press unanswered.
    const open: CaptionSurroundings = { ...surroundings, canopy: [], player: [] };
    const request = [this.label.request()];
    const [clear] = placeCaptions(request, open);
    this.label.seat(clear.visible ? clear : placeCaptions(request, { ...open, keepClear: [], follower: [] })[0]);
  }

  /** Where it is drawn, while it is up: ground a speech bubble keeps off. */
  public shown(): Rect | null {
    const at = this.label?.shown();
    return at ? { x: at.left, y: at.top, width: at.width, height: at.height } : null;
  }

  /** Off the screen, and the press with it: the place it was asked in may be gone. */
  public clear(): void {
    this.state = 'quiet';
    this.label?.destroy();
    this.label = null;
  }
}
