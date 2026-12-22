import type Phaser from 'phaser';
import { GAME_FONT } from '../ui/gameFont';
import type { Rect } from '../ui/labelPlacement';
import { PLACE_BOARD_PADDING, PLACE_BOARD_SLIDE_MS, boardDrop, drawPlaceBoard } from '../ui/placeBoard';
import { WINDOW_INK } from '../ui/pixelWindow';
import { DIALOG_FONT_SIZE } from '../ui/screenType';
import { CANOPY_BAND } from '../world/depths';
import type { Oval } from './arenaHall';
import { overlaps } from './speechBubble';

/**
 * FireRed's map-name sign: walk into a town and its name drops in at the top
 * of the screen on a little board, sits there long enough to read, and goes
 * back up. The harbour says each of its parts this way (`harbourPlaces.ts`),
 * and the harbour itself as a player arrives in it. The board is
 * `ui/placeBoard.ts`, which a raid names its districts on too.
 *
 * Its timing is a pure function of how long it has been up (`signDrop`), so
 * the rule is tested without Phaser; the class only draws what that says.
 */

/** How long the board takes to drop in, and to go back up. */
export const SIGN_SLIDE_MS = PLACE_BOARD_SLIDE_MS;
/** How long it rests where it can be read. */
export const SIGN_HOLD_MS = 2_400;
const SIGN_MARGIN = 4;
/** Between a board's picture and its name. */
const SIGN_PICTURE_GAP = 4;

/**
 * How far down the board has come, from 0 (out of sight above the screen) to
 * 1 (resting), `ms` after it was put up; null once it has gone back up.
 */
export function signDrop(ms: number, holdMs: number = SIGN_HOLD_MS): number | null {
  return boardDrop(ms, holdMs);
}

/**
 * Whether the board goes at once for a box about to be drawn over it. FireRed
 * takes its map-name board away when a message box opens; here only a box that
 * would cover it does, because the talk box usually stands at the foot of the
 * screen and the board at the top. A keeper who speaks the moment their room
 * is walked into had the box seated at the top, over the room's name, and
 * "PRIZE W" showed past its corner (the visual hunt, 5 Dec 2026).
 */
export function boardGivesWay(board: Rect | null, box: Rect | null): boolean {
  return board !== null && box !== null && overlaps(board, box);
}

/**
 * Where the board rests on a screen with a ring on it - the Raid Arena's
 * portal, coming home - in its top-left corner as FireRed's does, unless the
 * ring takes that corner: then it hangs on the ring's top, its middle on the
 * kerb's, as a nameplate hangs on a frame. Coming home on a wide window, the
 * portal fills the screen's height and the corner board lay across its ring
 * off to one side (GREYSTONE VALE IS OPEN over the brass from MITTENS's left
 * to past its top, the first session's look, 8 Dec 2026), and no corner of
 * that screen has room for a board.
 */
export function signSeat(
  board: { readonly width: number; readonly height: number },
  ring: Oval | null,
  kerb: number,
): { readonly x: number; readonly y: number; readonly hung: boolean } {
  const corner = { x: SIGN_MARGIN, y: SIGN_MARGIN };
  if (!ring || !crossesOval({ ...corner, ...board }, ring)) {
    return { ...corner, hung: false };
  }
  const top = ring.y - ring.ry;
  return {
    x: Math.round(ring.x - board.width / 2),
    y: Math.max(SIGN_MARGIN, Math.round(top + kerb / 2 - board.height / 2)),
    hung: true,
  };
}

/**
 * How far a board hanging a short way onto its seat travels: a board hung off
 * the corner (`signSeat`) drops this far, never from above the screen.
 */
export const SIGN_HANG_DROP = 6;

/**
 * Where the board's top is, `drop` of the way down (`signDrop`) onto `seat`,
 * and how solid it is. In FireRed's corner it slides in from above the screen,
 * as FireRed's does. Hung anywhere else, or over the portal at all, it fades in as it drops the last few
 * pixels onto its hook: slid all the way from above the screen, "GREYSTONE VALE
 * IS OPEN" was cut by the window's top edge at every frame of its way down to
 * the portal's ring and back up, and a player read it as clipped (the
 * usability test, 12 Dec 2026).
 */
export function signTop(seat: { readonly y: number; readonly hung: boolean }, height: number, drop: number): { readonly y: number; readonly alpha: number } {
  if (!seat.hung) {
    return { y: Math.round(seat.y - (height + seat.y) * (1 - drop)), alpha: 1 };
  }
  return { y: Math.round(seat.y - Math.min(SIGN_HANG_DROP, seat.y) * (1 - drop)), alpha: drop };
}

/** Whether any of a rectangle lies inside an oval: the rectangle's nearest point to its middle, measured in the oval's own proportions. */
function crossesOval(rect: Rect, oval: Oval): boolean {
  const nearestX = Math.max(rect.x, Math.min(oval.x, rect.x + rect.width));
  const nearestY = Math.max(rect.y, Math.min(oval.y, rect.y + rect.height));
  return ((nearestX - oval.x) / oval.rx) ** 2 + ((nearestY - oval.y) / oval.ry) ** 2 < 1;
}

export class PlaceNameSign {
  private readonly frame: Phaser.GameObjects.Graphics;
  private readonly text: Phaser.GameObjects.Text;
  /** A picture before the name, when the board carries one (`show`). */
  private readonly picture: Phaser.GameObjects.Image;
  private upMs: number | null = null;
  private holdMs = SIGN_HOLD_MS;
  private shown: Rect | null = null;
  /** Made for a screen the portal comes up over: it never slides in from above the screen (`signTop`). */
  private readonly overPortal: boolean;
  private readonly ring: () => { readonly oval: Oval; readonly kerb: number } | null;

  /**
   * `depth` puts it over something drawn over the world: the portal in THE
   * RAID ARENA, say. `ring` is the portal's ring it must not lie across
   * (`signSeat`), asked as it is drawn, with the kerb's width; a board given
   * one drops the short way onto its seat (`signTop`).
   */
  public constructor(
    scene: Phaser.Scene,
    depth: number = CANOPY_BAND + 0.3,
    ring?: () => { readonly oval: Oval; readonly kerb: number } | null,
  ) {
    this.ring = ring ?? (() => null);
    this.overPortal = ring !== undefined;
    this.frame = scene.add.graphics().setScrollFactor(0).setDepth(depth);
    this.text = scene.add
      .text(0, 0, '', { fontFamily: GAME_FONT, fontSize: DIALOG_FONT_SIZE, color: WINDOW_INK })
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(depth + 0.01)
      .setVisible(false);
    this.picture = scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0.5).setScrollFactor(0).setDepth(depth + 0.01).setVisible(false);
  }

  /**
   * Puts a name up, replacing whatever was up, with a picture before it if
   * `picture` names a texture: what the place holds, as THE CROSSING IS OPEN
   * carries the key that waits there. `holdMs` keeps it up longer than a
   * name's usual moment, for as long as what it names is being shown.
   */
  public show(name: string, picture: string | null = null, holdMs: number = SIGN_HOLD_MS): void {
    this.text.setText(name);
    this.holdMs = holdMs;
    if (picture) {
      this.picture.setTexture(picture);
    }
    this.picture.setData('shown', picture !== null);
    this.upMs = 0;
    this.draw();
  }

  public update(deltaMs: number): void {
    if (this.upMs === null) return;
    this.upMs += deltaMs;
    this.draw();
  }

  /** Takes the board down at once if `box`, on the screen, would be drawn over it (`boardGivesWay`). */
  public giveWayTo(box: Rect | null): void {
    if (boardGivesWay(this.shown, box)) {
      this.upMs = null;
      this.draw();
    }
  }

  /** Where the board is on the screen, while it is: ground a caption must not take. */
  public rect(): Rect | null {
    return this.shown;
  }

  public destroy(): void {
    this.frame.destroy();
    this.text.destroy();
    this.picture.destroy();
  }

  private draw(): void {
    this.frame.clear();
    const drop = this.upMs === null ? null : signDrop(this.upMs, this.holdMs);
    if (drop === null) {
      this.upMs = null;
      this.shown = null;
      this.text.setVisible(false);
      this.picture.setVisible(false);
      return;
    }
    const pictured = this.picture.getData('shown') === true;
    const before = pictured ? this.picture.width + SIGN_PICTURE_GAP : 0;
    const width = before + Math.ceil(this.text.width) + PLACE_BOARD_PADDING.x * 2;
    const height = Math.max(Math.ceil(this.text.height), pictured ? this.picture.height : 0) + PLACE_BOARD_PADDING.y * 2;
    const ring = this.ring();
    const seat = signSeat({ width, height }, ring?.oval ?? null, ring?.kerb ?? 0);
    const x = seat.x;
    // Made for the portal it never slides in from above the screen, in its corner or hung on the ring:
    // the homecoming's board goes up before the portal has come up over the hall.
    const { y, alpha } = signTop({ y: seat.y, hung: seat.hung || this.overPortal }, height, drop);
    drawPlaceBoard(this.frame, { x, y, width, height });
    this.frame.setAlpha(alpha);
    const middle = y + Math.round(height / 2);
    this.picture.setPosition(x + PLACE_BOARD_PADDING.x, middle).setAlpha(alpha).setVisible(pictured);
    this.text
      .setPosition(x + PLACE_BOARD_PADDING.x + before, middle - Math.round(this.text.height / 2))
      .setAlpha(alpha)
      .setVisible(true);
    this.shown = { x, y, width, height };
  }
}
