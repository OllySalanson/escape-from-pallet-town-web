import type Phaser from 'phaser';
import {
  RIDE_ARRIVAL_MS,
  rideArrival,
  rideDeparture,
  rideIdle,
  rideLocked,
  rideRefusing,
  ridePicture,
  type ExitRide,
  type RidePicture,
  type RidePose,
  type RideRefusal,
} from '../world/exitVehicles';
import { FIGURES_OVER_THE_CLOUD, RAID_CLOUD_DEPTH } from '../world/depths';

const TILE = 16;
/** Over the cloud a mission's raid is held in, as the player at its very edge is. */
const REFUSING_DEPTH = RAID_CLOUD_DEPTH + FIGURES_OVER_THE_CLOUD;
/** A bird's shadow: as dark as the harbour bird's, and as flat. */
const SHADOW_ALPHA = 0.28;
const SHADOW_HEIGHT = 4;

/**
 * One exit's ride, drawn: the picture `ridePicture` describes, posed every
 * frame by `rideLocked`, `rideIdle`, `rideArrival` and `rideDeparture` on the scene's own
 * clock. It is drawn and nothing else - the exit's tile, its rules and its
 * collision are the scene's, exactly as they were for the square it replaces.
 */
export class ExitVehicleSprite {
  public readonly ride: ExitRide;
  private readonly picture: RidePicture;
  private readonly image: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Graphics | undefined;
  private readonly restX: number;
  private readonly restY: number;
  private open: boolean;
  /**
   * Opened while nobody was looking: it waits out of sight, and comes in the
   * first time its exit is on screen (`update`'s `seen`), so the player sees
   * it arrive rather than finding it parked.
   */
  private coming = false;
  private arrivedAt: number | undefined;
  private departedAt: number | undefined;
  private readonly depths: { readonly waiting: number; readonly open: number };
  /**
   * How far it is shaken from where its pose has it, by a ride that will not
   * go without something (`world/worldReactions.ts` `refuse`). Its own, because
   * it is posed again every frame.
   */
  public readonly shaken = { x: 0, y: 0 };
  /** Since when it has been saying no, and for how long (`rideRefusing`). */
  private refused: { readonly atMs: number; readonly lengthMs: number; readonly how: RideRefusal } | undefined;

  public constructor(
    scene: Phaser.Scene,
    ride: ExitRide,
    options: {
      readonly open: boolean;
      /** Where it is drawn while it waits for its exit to open, and once it has. */
      readonly depth: { readonly waiting: number; readonly open: number };
      /** Open, but called while out of sight and not yet come in (`RunSession.ridesComing`). */
      readonly coming?: boolean;
    },
  ) {
    this.ride = ride;
    this.picture = ridePicture(ride);
    this.open = options.open;
    this.coming = options.open && options.coming === true;
    this.depths = options.depth;
    this.restX = ride.at.x * TILE + this.picture.centre.x;
    this.restY = ride.at.y * TILE + this.picture.centre.y;
    const shadow = this.picture.shadow;
    if (shadow) {
      this.shadow = scene.add
        .graphics()
        .fillStyle(0x000000, 1)
        .fillEllipse(ride.at.x * TILE + shadow.x, ride.at.y * TILE + shadow.y, shadow.width, SHADOW_HEIGHT);
    }
    this.image = scene.add
      .image(this.restX, this.restY, this.picture.texture, this.picture.frame)
      .setFlipX(this.picture.flipX);
    this.settleDepth();
    this.pose(!this.open ? rideLocked(ride, 0) : this.coming ? rideArrival(ride, 0) : rideIdle(ride.vehicle, 0));
  }

  /** The pixels the ride covers at rest: what its caption is seated round. */
  public get rect(): { x: number; y: number; width: number; height: number } {
    const bounds = this.picture.bounds;
    return { x: this.ride.at.x * TILE + bounds.x, y: this.ride.at.y * TILE + bounds.y, width: bounds.width, height: bounds.height };
  }

  public get objects(): readonly Phaser.GameObjects.GameObject[] {
    return this.shadow ? [this.shadow, this.image] : [this.image];
  }

  /** Whether it is leaving, so nothing else poses it. */
  public get leaving(): boolean {
    return this.departedAt !== undefined;
  }

  /**
   * Opens or shuts it. A ride whose exit has just opened is on its way, and
   * comes in as soon as it is seen (`update`); one shut again (a new raid on
   * the same scene) is simply there, not yet come.
   */
  public setOpen(open: boolean): void {
    if (open === this.open) {
      return;
    }
    this.open = open;
    this.refused = undefined;
    this.coming = open;
    this.arrivedAt = undefined;
    this.settleDepth();
  }

  /** Says no to the player, for `lengthMs`, where they can see it (`rideRefusing`). */
  public refuse(atMs: number, lengthMs: number, how: RideRefusal): void {
    if (this.open) {
      return;
    }
    this.refused = { atMs, lengthMs, how };
    this.settleDepth();
  }

  /** Leaves with the player. */
  public depart(nowMs: number): void {
    this.open = true;
    this.departedAt ??= nowMs;
    this.settleDepth();
  }

  public setVisible(visible: boolean): void {
    this.image.setVisible(visible);
    this.shadow?.setVisible(visible);
  }

  /**
   * Poses it for this frame.
   *
   * @param seen Whether its exit is on screen with room round it, so that it
   *   can come in where the player watches it do so.
   * @returns Whether it began coming in this frame, which the scene answers
   *   with its sound.
   */
  public update(nowMs: number, seen = true): boolean {
    if (this.departedAt !== undefined) {
      this.pose(rideDeparture(this.ride, nowMs - this.departedAt));
      return false;
    }
    if (this.refused && nowMs - this.refused.atMs >= this.refused.lengthMs) {
      this.refused = undefined;
      this.settleDepth();
    }
    if (!this.open) {
      const no = this.refused;
      this.pose(no ? rideRefusing(this.ride, nowMs - no.atMs, no.lengthMs, no.how) : rideLocked(this.ride, nowMs));
      return false;
    }
    let cameIn = false;
    if (this.coming) {
      if (!seen) {
        // Out where it comes in from, and out of sight with it.
        this.pose(rideArrival(this.ride, 0));
        return false;
      }
      this.coming = false;
      this.arrivedAt = nowMs;
      cameIn = true;
    }
    if (this.arrivedAt !== undefined && nowMs - this.arrivedAt < RIDE_ARRIVAL_MS) {
      this.pose(rideArrival(this.ride, nowMs - this.arrivedAt));
      return cameIn;
    }
    this.pose(rideIdle(this.ride.vehicle, nowMs));
    return cameIn;
  }

  /** Whether it has been called and has not yet come in where it could be seen. */
  public get onItsWay(): boolean {
    return this.open && this.coming;
  }

  public destroy(): void {
    this.image.destroy();
    this.shadow?.destroy();
  }

  private settleDepth(): void {
    const depth = this.refused ? REFUSING_DEPTH : this.open ? this.depths.open : this.depths.waiting;
    this.image.setDepth(depth);
    this.shadow?.setDepth(depth - 0.0001);
  }

  private pose(pose: RidePose): void {
    this.image.setPosition(this.restX + pose.dx + this.shaken.x, this.restY + pose.dy + this.shaken.y);
    this.image.setAlpha(pose.alpha);
    const frames = this.picture.frames;
    if (frames) {
      this.image.setFrame(frames[pose.beat % frames.length]);
    }
    // A bird's shadow stays on the ground and thins as it climbs away.
    this.shadow?.setAlpha(SHADOW_ALPHA * pose.alpha);
  }
}
