import type Phaser from 'phaser';
import { getIdleFrame } from '../playerFrames';
import { paintCloudPiece } from './arenaPit';
import { cloudSheet } from './cloudSheet';
import { PUFF_RADII, PURSUER_FROM_MS, fallFacing, fallerAt, pursuerAt, puffsAt, windAt, JUMP_MS, type JumpPose } from './arenaDive';
import { getWorldCharacterAppearance, worldCharacterIdleFrame } from '../world/characterPresentation';
import type { HunterRival } from '../world/hunters';
import { ensureTexture } from '../ui/paintedTexture';
import { PARTNER_FEET_PIXEL_Y, partnerFrame } from './partner';
import { FIRE_LETTERING, SAFE_LETTERING, stampedPictures, stampedWord, type StampedPicture } from '../ui/stampedLettering';
import { fitStakeThings, railStampRoom, stampHoleRoom, stampsTopInHole, type RailStamp, type StakeThing, type StampHole } from './heldBreath';
import { iconTextureKey } from '../ui/icons';
import { POKEMON_ICON_TEXTURE, isFigureSpecies, pokemonIconFrames } from '../world/pokemonFigures';
import type { Rect } from '../ui/labelPlacement';

/**
 * What falls and what goes past on the way down from THE RAID ARENA's rail: the
 * player, the whole team, the wind, torn pieces of cloud and at the last the cloud
 * itself. Where each is, is `arenaDive.ts`; this only draws them.
 *
 * All of it is on a camera of its own, over the hall's and never zoomed, because
 * the hall's camera is going in six times over and everything here has to stay a
 * game pixel to the pixel: magnified, a figure is a smear and a dithered cloud is
 * a board of squares. So the two cameras see nothing of each other's.
 */

const CLOUD_TEXTURE = 'arena-dive-cloud';
const pieceTexture = (size: number): string => `arena-cloud-piece-${size}`;

/** Depths on this camera alone: what is behind whoever is falling, them, what is in front, and the cloud. */
const FAR_PUFF_DEPTH = 1000;
const WIND_DEPTH = 1001;
const FALLER_DEPTH = 1002;
const NEAR_PUFF_DEPTH = 1003;
const CLOUD_DEPTH = 1004;
/** Behind whoever is falling: it is above them and going past. */
const PURSUER_DEPTH = FALLER_DEPTH - 0.5;

const WIND_INK = 0xd8e0e8;
const WIND_DIM_INK = 0x90a0b0;

/** How many pieces of cloud can be in sight at once, from `puffsAt`. */
const PUFF_POOL = 10;

/** What is going over, stamped over the pit: as big as the screen can hold them all at, from the top down. */
const STAKE_DEPTH = CLOUD_DEPTH + 1;
/** The headings and the counts: AT RISK and SAFE over two rows of pictures fit above the player on the smallest screen. */
const STAKE_FONT = '20px';
const STAKE_TOP = 12;
const STAKE_GAP = 1;
/** How far down the screen the stamp may reach before its pictures go to their own size: the player stands below. */
const STAKE_REACH = 0.62;
/** How long a line stands at twice its size as it lands. */
const STAKE_POP_MS = 70;

/**
 * How many times over whoever is falling is drawn: smaller than over the
 * player's shoulder (`overTheShoulder.ts`), because they have gone out from it,
 * and big enough to carry the moment the whole walk here was for.
 */
const FALLER_SCALE = 2;
/** Where the player falls on the screen, from its middle, and round them the partner and then the rest. Top-left of a frame. */
const PLAYER_PLACE = { x: -22, y: -46 };
const TEAM_PLACES: readonly { readonly x: number; readonly y: number }[] = [
  { x: 10, y: -12 },
  { x: -78, y: -4 },
  { x: 58, y: -54 },
  { x: -108, y: -52 },
  { x: -30, y: 32 },
  { x: 72, y: 26 },
];
/** The row of a rider's frame that sits on the player's cap, from the top of the player's own frame. */
const RIDES_AT = 10;

/** The team goes where the player goes, a little less far. */
const TEAM_DRIFT = 0.7;

interface Faller {
  readonly image: Phaser.GameObjects.Image;
  readonly from: { readonly x: number; readonly y: number };
  readonly place: { readonly x: number; readonly y: number };
  readonly frameFor: (fallingMs: number) => number;
  readonly seed: number;
  startedAtMs: number | null;
}

export class ArenaDiveView {
  private readonly scene: Phaser.Scene;
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private readonly own = new Set<Phaser.GameObjects.GameObject>();
  private readonly wind: Phaser.GameObjects.Graphics;
  private readonly pieces: Phaser.GameObjects.Image[] = [];
  private readonly cloud: Phaser.GameObjects.TileSprite;
  private player: Faller | null = null;
  private readonly team: Faller[] = [];
  /** Whoever rides on the player's cap goes where the cap does. */
  private rider: Phaser.GameObjects.Image | null = null;
  /** The raid's hunter, once it has come over the rail after them. */
  private pursuer: { readonly rival: HunterRival; image: Phaser.GameObjects.Image | null } | null = null;
  /** What is going over the fence with them, for as long as they are on the rail. */
  private stakes: Phaser.GameObjects.Image[] = [];
  /** Where across the screen the stamp's lines are centred: the hole's middle, or the screen's. */
  private stakesMiddle = 0;
  /** Where each of the stamp's lines stands, down the screen, once the portal is at rest. */
  private stakesTops: number[] = [];

  public constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.camera = scene.cameras.add(0, 0, scene.scale.width, scene.scale.height).setRoundPixels(true);
    // Painted before the jump is under way, so nothing stutters on the way down.
    ensureTexture(scene, CLOUD_TEXTURE, cloudSheet);
    PUFF_RADII.forEach((radius, size) => ensureTexture(scene, pieceTexture(size), () => paintCloudPiece(radius, 23)));
    this.wind = this.keep(scene.add.graphics().setDepth(WIND_DEPTH));
    for (let index = 0; index < PUFF_POOL; index += 1) {
      this.pieces.push(this.keep(scene.add.image(0, 0, pieceTexture(0)).setVisible(false)));
    }
    this.cloud = this.keep(
      scene.add
        .tileSprite(0, 0, scene.scale.width, scene.scale.height, CLOUD_TEXTURE)
        .setOrigin(0, 0)
        .setDepth(CLOUD_DEPTH)
        .setVisible(false),
    );
  }

  /** Something of this camera's, which the hall's camera never sees. */
  private keep<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.own.add(object);
    this.scene.cameras.main.ignore(object);
    return object;
  }

  /** Everything else in the scene is the hall's, whenever it came. */
  private seeOnlyOurOwn(): void {
    for (const object of this.scene.children.list) {
      if (!this.own.has(object)) {
        this.camera.ignore(object);
      }
    }
  }

  /**
   * Somebody has hopped off the sill over the player's shoulder
   * (`OverTheShoulderView.leap`) and is falling from here on: `from` is their
   * middle on the screen, and `order` which of the team they are, from 1.
   */
  public goesOver(who: { readonly texture: string; readonly kind: 'you' | 'rider' | 'beside'; readonly order: number; readonly from: { readonly x: number; readonly y: number } }): void {
    const { width, height } = this.scene.scale;
    const placed = (place: { readonly x: number; readonly y: number }) => ({ x: Math.floor(width / 2) + place.x, y: Math.floor(height / 2) + place.y });
    if (who.kind === 'rider') {
      this.rider = this.keep(this.scene.add.image(0, 0, who.texture, partnerFrame('up', 0)).setOrigin(0.5, (PARTNER_FEET_PIXEL_Y + 1) / 32).setScale(FALLER_SCALE).setDepth(FALLER_DEPTH + 0.1).setVisible(false));
    } else if (who.kind === 'you') {
      this.player = this.faller(who.texture, who.from, placed(PLAYER_PLACE), 0, (ms) => getIdleFrame(fallFacing(ms, 2)));
    } else {
      const { order } = who;
      this.team.push(
        this.faller(who.texture, who.from, placed(TEAM_PLACES[(order - 1) % TEAM_PLACES.length]), order * 2.1, (ms) =>
          partnerFrame(fallFacing(ms, 2 + (order % 2)), Math.floor(ms / 95) % 2 === 0 ? 0 : 1),
        ),
      );
    }
  }

  /**
   * Stamps what is at risk, out of sight until it is called for, every line
   * inside the screen and clear of the FEEDBACK tab (`feedbackTab`, in game
   * pixels, as `feedbackTabOverGame` hands it; `railStampRoom`): a heading in
   * words, a row of things as their pictures at twice their size with their
   * counts, as many of them as fit across (`fitStakeThings`), and the pictures
   * at their own size if twice it would reach down to the player. Hands back
   * how many lines that came to, which is what goes up a line at a time.
   */
  public stakesAre(given: readonly RailStamp[], feedbackTab: Rect | null = null, hole: StampHole | null = null): number {
    const { width, height } = this.scene.scale;
    const lettering = (kind: RailStamp['kind']) => ({ fontSize: STAKE_FONT, depthPx: 3, ...(kind === 'safe' ? SAFE_LETTERING : FIRE_LETTERING) });
    const lowest = Math.floor(height * STAKE_REACH);
    const screenRoom = railStampRoom(width, feedbackTab, lowest);
    const stampAll = (scale: number, room: number) =>
      given.map((stamp, index) => {
        const key = `arena-stake-${index}`;
        if (stamp.things === undefined) {
          return stampedWord(this.scene, key, stamp.text ?? '', lettering(stamp.kind));
        }
        const row = (shown: readonly StakeThing[], more: number) =>
          stampedPictures(this.scene, key, shown.map((thing) => stakePicture(thing, scale)), lettering(stamp.kind), more > 0 ? `+${more}` : undefined);
        const { shown, more } = fitStakeThings(stamp.things, (each, left) => row(each, left).width <= room);
        return row(shown, more);
      });
    // Over the pit: inside the portal's hole, as big as it holds them, and only
    // from the top of the screen down when the hole will not hold them at all.
    const placed = ((): { readonly sizes: readonly { readonly width: number; readonly height: number }[]; readonly top: number; readonly middle: number } => {
      if (hole) {
        const room = Math.min(screenRoom, stampHoleRoom(hole));
        for (const scale of [2, 1]) {
          const sizes = stampAll(scale, room);
          const top = stampsTopInHole(sizes, STAKE_GAP, hole);
          if (top !== null) {
            return { sizes, top, middle: hole.x };
          }
        }
      }
      const reach = (sizes: readonly { readonly height: number }[]) => STAKE_TOP + sizes.reduce((total, size) => total + size.height + STAKE_GAP, 0);
      const twice = stampAll(2, screenRoom);
      return { sizes: reach(twice) > lowest ? stampAll(1, screenRoom) : twice, top: STAKE_TOP, middle: width / 2 };
    })();
    let top = placed.top;
    this.stakesMiddle = placed.middle;
    this.stakesTops = [];
    this.stakes = placed.sizes.map((size, index) => {
      this.stakesTops.push(top);
      const image = this.keep(
        this.scene.add
          .image(Math.floor(placed.middle - size.width / 2), top, `arena-stake-${index}`)
          .setOrigin(0, 0)
          .setDepth(STAKE_DEPTH)
          .setVisible(false),
      );
      top += size.height + STAKE_GAP;
      return image;
    });
    return given.length;
  }

  /**
   * So many of the words are up. The newest lands from twice its size, a whole
   * step at a time. `stillToGo` is how far the portal has yet to come to where
   * the stamp was laid out for it (`ArenaPortalView.stillToGo`): with a card up
   * it is still coming to the middle as the first words land, and they ride on
   * it rather than standing off its hole.
   */
  public stakesUp(count: number, newestMs: number, stillToGo: { readonly x: number; readonly y: number } = { x: 0, y: 0 }): void {
    this.stakes.forEach((image, index) => {
      const pops = index === count - 1 && newestMs < STAKE_POP_MS;
      image
        .setVisible(index < count)
        .setScale(pops ? 2 : 1)
        .setPosition(Math.floor(this.stakesMiddle + stillToGo.x - (image.width * (pops ? 2 : 1)) / 2), (this.stakesTops[index] ?? 0) + stillToGo.y);
    });
  }

  public stakesGone(): void {
    this.stakes.forEach((image) => image.destroy());
    this.stakes = [];
  }

  public get isPursued(): boolean {
    return this.pursuer !== null;
  }

  /** Who comes over the rail after them. */
  public pursuedBy(rival: HunterRival): void {
    this.pursuer = { rival, image: null };
  }

  /** The hunter, a time into the fall. Its own sprite and no words; the sting is the one it arrives to in the raid. */
  private chase(fallingMs: number): void {
    const pursuer = this.pursuer;
    if (!pursuer || fallingMs < PURSUER_FROM_MS) {
      return;
    }
    const appearance = getWorldCharacterAppearance('npc', pursuer.rival.design);
    const frame = worldCharacterIdleFrame(appearance, fallFacing(fallingMs, 1));
    if (!pursuer.image) {
      // Seen and not heard: that sting is the one word for a hunter entering the
      // raid, and on every jump it taught players to ignore it.
      pursuer.image = this.keep(this.scene.add.image(0, 0, appearance.textureKey, frame).setOrigin(0, 0).setScale(2).setDepth(PURSUER_DEPTH));
    }
    const at = pursuerAt(fallingMs, this.scene.scale.width, this.scene.scale.height);
    pursuer.image.setVisible(at !== null).setFrame(frame);
    if (at) {
      pursuer.image.setPosition(at.x, at.y);
    }
  }

  private faller(
    texture: string,
    from: { readonly x: number; readonly y: number },
    place: { readonly x: number; readonly y: number },
    seed: number,
    frameFor: (fallingMs: number) => number,
  ): Faller {
    const image = this.keep(this.scene.add.image(0, 0, texture, frameFor(0)).setOrigin(0, 0).setScale(FALLER_SCALE).setDepth(FALLER_DEPTH));
    const corner = { x: from.x - image.displayWidth / 2, y: from.y - image.displayHeight / 2 };
    image.setPosition(Math.round(corner.x), Math.round(corner.y));
    return { image, from: corner, place, seed, frameFor, startedAtMs: null };
  }

  private fall(faller: Faller | null, elapsedMs: number, seen: boolean, steer: { readonly x: number; readonly y: number }): void {
    if (!faller) {
      return;
    }
    faller.startedAtMs ??= elapsedMs;
    const fallingMs = elapsedMs - faller.startedAtMs;
    const at = fallerAt(fallingMs, faller.from, faller.place, faller.seed);
    faller.image
      .setPosition(at.x + Math.round(steer.x), at.y + Math.round(steer.y))
      .setFrame(faller.frameFor(fallingMs))
      .setVisible(seen);
  }

  /** `steer` is how far the arrow keys have drifted whoever is falling, in pixels. */
  public frame(elapsedMs: number, pose: JumpPose, width: number, height: number, steer: { readonly x: number; readonly y: number }): void {
    this.seeOnlyOurOwn();
    const middleX = Math.floor(width / 2);
    const middleY = Math.floor(height / 2);
    this.fall(this.player, elapsedMs, pose.figure.seen, steer);
    this.team.forEach((each) => this.fall(each, elapsedMs, pose.figure.seen, { x: steer.x * TEAM_DRIFT, y: steer.y * TEAM_DRIFT }));
    const you = this.player?.image;
    if (you && this.rider) {
      const ms = elapsedMs - (this.player?.startedAtMs ?? elapsedMs);
      this.rider
        .setFrame(partnerFrame(fallFacing(ms, 2), Math.floor(ms / 95) % 2 === 0 ? 0 : 1))
        .setPosition(you.x + you.displayWidth / 2, you.y + RIDES_AT * FALLER_SCALE)
        .setVisible(you.visible);
    }
    if (this.player?.startedAtMs !== null && this.player?.startedAtMs !== undefined) {
      this.chase(elapsedMs - this.player.startedAtMs);
    }

    this.wind.clear();
    for (const streak of windAt(elapsedMs, pose.wind, width, height)) {
      this.wind.fillStyle(streak.bright ? WIND_INK : WIND_DIM_INK, 1);
      const steps = Math.max(Math.abs(streak.toX - streak.fromX), Math.abs(streak.toY - streak.fromY));
      for (let step = 0; step <= steps; step += 1) {
        const share = steps === 0 ? 0 : step / steps;
        this.wind.fillRect(
          middleX + Math.round(streak.fromX + (streak.toX - streak.fromX) * share),
          middleY + Math.round(streak.fromY + (streak.toY - streak.fromY) * share),
          1,
          1,
        );
      }
    }

    const puffs = puffsAt(pose.dive, width, height);
    this.pieces.forEach((piece, index) => {
      const puff = puffs[index];
      piece.setVisible(puff !== undefined);
      if (puff) {
        piece
          .setTexture(pieceTexture(puff.size))
          .setPosition(middleX + puff.x, middleY + puff.y)
          .setDepth(puff.near ? NEAR_PUFF_DEPTH : FAR_PUFF_DEPTH)
          .setFlipX(puff.index % 2 === 0)
          .setFlipY(puff.index % 4 < 2);
      }
    });

    this.cloud.setVisible(pose.cloud > 0);
    if (pose.cloud > 0) {
      // In steps, as a GBA's blend registers go. It runs up to where the raid's
      // own sheet starts from, so the two are the same cloud at the join.
      this.cloud.setAlpha(Math.ceil(pose.cloud * 6) / 6);
      this.cloud.setTilePosition(Math.round((elapsedMs - JUMP_MS) / 4), Math.round((elapsedMs - JUMP_MS) / 2));
    }
  }

  public destroy(): void {
    this.scene.cameras.remove(this.camera);
  }
}

/** A thing at stake as a stamped picture: its party icon or its item icon, and its count. */
function stakePicture(thing: StakeThing, scale: number): StampedPicture {
  const count = thing.count > 1 ? `×${thing.count}` : undefined;
  const picture = thing.picture;
  if ('pokemon' in picture && isFigureSpecies(picture.pokemon)) {
    return { texture: POKEMON_ICON_TEXTURE, frame: pokemonIconFrames(picture.pokemon)[0], scale, count };
  }
  return { texture: iconTextureKey('icon' in picture ? picture.icon : 'supply-crate'), scale, count };
}
