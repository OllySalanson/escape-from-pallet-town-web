import type Phaser from 'phaser';
import type { MissionTitle } from './bankMissions';
import { GAME_FONT } from '../ui/gameFont';
import { iconTextureKey } from '../ui/icons';
import { overlaps, type Rect } from '../ui/labelPlacement';
import { paintMissionRibbon, paintPlaceSlip, PLACE_PIN, RIBBON_EDGE, RIBBON_INKS, RIBBON_NAME_INK, RIBBON_NAME_SHADOW, RIBBON_TAIL_REACH, SLIP_INK } from '../ui/missionRibbonArt';
import { CHIP_FONT_SIZE, DIALOG_FONT_SIZE } from '../ui/screenType';
import { MISSION_STAMP_DEPTH } from '../world/depths';

/**
 * A mission given, stamped onto the screen: Oak's red ribbon
 * (`ui/missionRibbonArt.ts`), the thing in a gold roundel at its left, MISSION
 * and its number in gold over the name in cream (the guided-missions plan,
 * section 11: the title card "that sweeps in when a mission is given").
 *
 * It is a stamp, as the result screen's DONE is: it comes down at twice its
 * size and lands with a thump, the screen giving under it, sits there to be
 * read, and goes back up the way FireRed's place-name sign does. Twice and
 * once are whole sizes, so not a pixel of it is ever smeared on the way down.
 *
 * On a game come back to with the mission still in hand it comes down again,
 * and there is a slip under it with the place on: what, and where, and nothing
 * to press (`base/comingBack.ts`, `missionToRemindOf`).
 *
 * With reduced motion asked for, it is put down and taken away with no move.
 *
 * Its timing is a pure function of how long it has been up (`stampPose`), so
 * the rule is tested without Phaser; the class only draws what that says.
 */

/** Held at twice its size, over the place it lands, before it comes down. */
export const STAMP_WIND_UP_MS = 120;
/** Down, and read. */
export const STAMP_HOLD_MS = 2_300;
/** The same, with the place to read under it as well. */
export const STAMP_HOLD_WITH_PLACE_MS = 3_000;
/** Down for this long whatever the player does: the thump, and long enough to see whose thing it is. */
export const STAMP_LEAST_MS = 600;
/** Going back up off the top of the screen. */
export const STAMP_LEAVE_MS = 240;
/** The screen giving under it as it lands: how long, and how far. */
export const MISSION_STAMP_SHAKE_MS = 140;
export const MISSION_STAMP_SHAKE_PX = 2;
/**
 * How far down the screen the ribbon's middle rests: above the people it is
 * given among, who stand in the middle, and below the place sign.
 */
const STAMP_REST = 0.22;
/** The roundel's size, and the room either side of what is written on the ribbon. */
const ROUNDEL = 22;
const PADDING = 6;
/** The slip under it: how far its paper stands round the place's name, and how much of it is up behind the ribbon. */
const SLIP_PADDING = 5;
const SLIP_TUCK = 2;

export interface StampPose {
  /** 2 while it is held up before landing, 1 once it is down. */
  readonly scale: 1 | 2;
  /** How far of the way back up it has gone, 0 to 1. */
  readonly away: number;
}

/** Where the stamp is `ms` after it was put up, resting `holdMs`; null once it has gone. */
export function stampPose(ms: number, holdMs = STAMP_HOLD_MS): StampPose | null {
  if (ms < STAMP_WIND_UP_MS) return { scale: 2, away: 0 };
  if (ms < STAMP_WIND_UP_MS + holdMs) return { scale: 1, away: 0 };
  const leaving = ms - STAMP_WIND_UP_MS - holdMs;
  return leaving < STAMP_LEAVE_MS ? { scale: 1, away: leaving / STAMP_LEAVE_MS } : null;
}

/**
 * How long one rests that has been up `ms` when the player walks on: no longer.
 * They have read it and they are off, and it stood over the first free steps of
 * a new game for two seconds more (the judge of the first ten minutes, 22 Dec 2026).
 */
export const stampHoldOnceWalking = (ms: number, holdMs: number): number => Math.min(holdMs, Math.max(STAMP_LEAST_MS, ms - STAMP_WIND_UP_MS));

/** The daylight between the ribbon's tail and what it stands clear of. */
const STAMP_CLEARANCE = 4;

/**
 * Where the ribbon's middle rests across the screen: the screen's own, and
 * left of the raid's clock where a narrow phone would tuck a tail under it -
 * never so far that its other tail leaves the screen.
 */
export function stampMiddle(
  screenWidth: number,
  ribbon: { readonly width: number; readonly top: number; readonly bottom: number },
  obstacles: readonly Rect[],
): number {
  const half = Math.ceil(ribbon.width / 2) + RIBBON_TAIL_REACH;
  const centre = Math.round(screenWidth / 2);
  const beside = obstacles.filter(({ x, y, height }) => x > centre && y < ribbon.bottom && y + height > ribbon.top);
  const room = Math.min(centre, ...beside.map(({ x }) => Math.floor(x) - STAMP_CLEARANCE - half));
  return Math.max(Math.min(half, centre), room);
}

/** What a ribbon has on it: the mission, its thing's picture, and on a game come back to, where that thing is. */
export type StampedMission = MissionTitle & { readonly icon: string; readonly place?: string };

export class MissionStamp {
  /** Everything it says, for a driver to read (`tools/playtest/comeBack.mjs`). */
  public readonly says: string;
  /** The mission somebody has this moment given, and none on one put up as a reminder. */
  public readonly given: number | null;
  private readonly scene: Phaser.Scene;
  private readonly container: Phaser.GameObjects.Container;
  private readonly width: number;
  private readonly height: number;
  /** How far the slip hangs below the ribbon. */
  private readonly hangs: number;
  private holdMs: number;
  private readonly landed: () => void;
  private readonly done: () => void;
  private readonly still: boolean;
  private readonly clearOf: readonly Rect[];
  private upMs: number;
  private down = false;
  private gone = false;

  /**
   * Puts the ribbon up. `landed` is when it comes down (the thump and the
   * shake are the caller's), `done` once it has gone back up, `clearOf` what
   * is on the screen that it must not go under, read once so that a clock
   * whose figures change width never nudges it.
   */
  public constructor(
    scene: Phaser.Scene,
    mission: StampedMission,
    landed: () => void,
    done: () => void,
    still = false,
    clearOf: readonly Rect[] = [],
  ) {
    this.scene = scene;
    this.says = [`MISSION ${mission.number}`, mission.title, ...(mission.place ? [mission.place] : [])].join(', ');
    this.given = mission.place ? null : mission.number;
    this.holdMs = mission.place ? STAMP_HOLD_WITH_PLACE_MS : STAMP_HOLD_MS;
    this.still = still;
    this.clearOf = clearOf;
    // Without motion it is simply there, and simply gone.
    this.upMs = still ? STAMP_WIND_UP_MS : 0;
    this.landed = landed;
    this.done = done;
    const number = scene.add
      .text(0, 0, `MISSION ${mission.number}`, { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: toCss(RIBBON_INKS.gold) })
      .setOrigin(0, 0);
    const shadow = scene.add
      .text(0, 0, mission.title, { fontFamily: GAME_FONT, fontSize: DIALOG_FONT_SIZE, color: RIBBON_NAME_SHADOW })
      .setOrigin(0, 0);
    const name = scene.add
      .text(0, 0, mission.title, { fontFamily: GAME_FONT, fontSize: DIALOG_FONT_SIZE, color: RIBBON_NAME_INK })
      .setOrigin(0, 0);
    const textWidth = Math.ceil(Math.max(number.width, name.width + 1));
    const width = RIBBON_EDGE * 2 + PADDING + ROUNDEL + PADDING + textWidth + PADDING;
    const height = RIBBON_EDGE * 2 + 2 + Math.ceil(number.height) + Math.ceil(name.height);
    this.width = width;
    this.height = height;
    // Drawn about its middle, so twice its size is twice about where it lands.
    const left = -Math.round(width / 2);
    const top = -Math.round(height / 2);
    const ribbon = scene.add.graphics();
    const paint = (x: number, y: number, colour: number, w = 1, h = 1): void => {
      ribbon.fillStyle(colour, 1);
      ribbon.fillRect(x, y, w, h);
    };
    const place = mission.place
      ? scene.add.text(0, 0, mission.place, { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: SLIP_INK }).setOrigin(0, 0)
      : null;
    // The slip first, so the ribbon lies over the top of it and it hangs from there.
    if (place) {
      const slipWidth = SLIP_PADDING * 2 + PLACE_PIN.width + 3 + Math.ceil(place.width);
      const slipHeight = SLIP_TUCK + Math.max(PLACE_PIN.height, Math.ceil(place.height)) + 4;
      const slipLeft = -Math.round(slipWidth / 2);
      const slipTop = top + height - SLIP_TUCK;
      paintPlaceSlip(paint, slipLeft, slipTop, slipWidth, slipHeight, SLIP_PADDING);
      place.setPosition(slipLeft + SLIP_PADDING + PLACE_PIN.width + 3, slipTop + Math.round((slipHeight - place.height) / 2));
      this.hangs = slipHeight - SLIP_TUCK;
    } else {
      this.hangs = 0;
    }
    paintMissionRibbon(paint, left, top, width, height);
    // The roundel: a gold disc in an ink ring, the thing on it.
    const cx = left + RIBBON_EDGE + PADDING + ROUNDEL / 2;
    const cy = top + Math.round(height / 2);
    ribbon.fillStyle(RIBBON_INKS.ink, 1);
    ribbon.fillCircle(cx, cy, ROUNDEL / 2);
    ribbon.fillStyle(RIBBON_INKS.gold, 1);
    ribbon.fillCircle(cx, cy, ROUNDEL / 2 - 1);
    const icon = scene.add.image(cx, cy, iconTextureKey(mission.icon));
    const textX = left + RIBBON_EDGE + PADDING + ROUNDEL + PADDING;
    number.setPosition(textX, top + RIBBON_EDGE + 1);
    shadow.setPosition(textX + 1, top + RIBBON_EDGE + 1 + Math.ceil(number.height) + 1);
    name.setPosition(textX, top + RIBBON_EDGE + 1 + Math.ceil(number.height));
    this.container = scene.add
      .container(0, 0, [ribbon, icon, number, shadow, name, ...(place ? [place] : [])])
      .setScrollFactor(0)
      .setDepth(MISSION_STAMP_DEPTH);
    this.draw();
  }

  /** A frame: down when its wind-up is over, and away when it has been read. */
  public update(deltaMs: number): void {
    if (this.gone) return;
    this.upMs += deltaMs;
    this.draw();
  }

  /** The player has walked on: it is on its way too. */
  public letGo(): void {
    this.holdMs = stampHoldOnceWalking(this.upMs, this.holdMs);
  }

  /** Somebody speaking in a box seated up here: it goes as soon as it has been seen, rather than lie across their words. */
  public giveWayTo(box: Rect | null): void {
    if (!box || this.gone) return;
    const { width, height } = this.scene.cameras.main;
    const rest = Math.round(height * STAMP_REST);
    const half = Math.round(this.height / 2);
    if (overlaps(box, { x: 0, y: rest - half, width, height: this.height + this.hangs })) {
      this.letGo();
    }
  }

  /** Taken off the screen at once, as the scene goes. */
  public destroy(): void {
    this.gone = true;
    this.container.destroy();
  }

  private draw(): void {
    const pose = stampPose(this.upMs, this.holdMs);
    if (!pose || (this.still && pose.away > 0)) {
      this.destroy();
      this.done();
      return;
    }
    if (pose.scale === 1 && !this.down) {
      this.down = true;
      this.landed();
    }
    const camera = this.scene.cameras.main;
    const rest = Math.round(camera.height * STAMP_REST);
    const offTop = rest + this.height + this.hangs + RIBBON_TAIL_REACH;
    const half = this.height / 2 + RIBBON_TAIL_REACH;
    const across = stampMiddle(camera.width, { width: this.width, top: rest - half, bottom: rest + half }, this.clearOf);
    this.container
      .setScale(pose.scale)
      .setPosition(across, Math.round(rest - offTop * pose.away));
  }
}

function toCss(value: number): string {
  return `#${value.toString(16).padStart(6, '0')}`;
}
