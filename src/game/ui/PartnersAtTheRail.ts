import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { FLAME_DEPTH } from '../base/arenaView';
import { ballMiddle, SPARK_INKS, sparksAt, type Point } from '../base/partnerSendOut';
import { ballTile } from '../base/starterTable';
import { MovePictures } from '../feel/MovePictures';
import { SHUT, ballLater, feetBelow, waitingAt, type BallOnTheRail } from '../feel/partnerWaits';
import { STARTER_SPECIES, getStarterSpecies, type StarterSpeciesId } from '../stash';
import { TILE_SIZE } from '../worldMap';

/** In front of the gate's two great posts and the fires on them, whose tops are over every figure: one stood in BULBASAUR's face. */
const DEPTH = FLAME_DEPTH + 0.001;
/** How far down its tile a ball's ledge is, which their feet are on. */
const LEDGE = 11;
/** How much bigger than a ball's own the sparks round one this size are. */
const SPARKS_BIGGER = 2;
const PICTURE = 64;

/** Where the middle of `who`'s picture is, in the hall's pixels, stood on its ball's ledge at `scale` times its own size. */
export function standsOnTheRail(who: StarterSpeciesId, scale: number): Point {
  const { x, y } = ballTile(who);
  return { x: x * TILE_SIZE + TILE_SIZE / 2, y: y * TILE_SIZE + LEDGE - feetBelow(who) * scale };
}

interface One {
  readonly who: StarterSpeciesId;
  readonly picture: Phaser.GameObjects.Image;
  ball: BallOnTheRail;
}

/**
 * The three partners there are to choose from, each out of its ball and standing
 * on the rail for as long as it is looked at (`feel/partnerWaits.ts`). It stands
 * in the hall, so it moves with the hall, and it decides nothing.
 */
export class PartnersAtTheRail {
  private readonly three: readonly One[];
  private readonly bits: MovePictures;
  private readonly sparks: Phaser.GameObjects.Graphics;
  private readonly still: boolean;
  /** How many times their own size they stand (`standsAt`), as the screen is now: a phone may be turned round. */
  private readonly stands: () => number;
  private looked: StarterSpeciesId | null = null;

  public constructor(scene: Phaser.Scene, still: boolean, stands: () => number) {
    this.still = still;
    this.stands = stands;
    this.three = STARTER_SPECIES.map(({ id }) => {
      const picture = scene.add.image(0, 0, `pokemon-front-${getStarterSpecies(id).dexId}`).setDepth(DEPTH).setVisible(false);
      return { who: id, picture, ball: SHUT };
    });
    this.bits = new MovePictures(scene, { depth: DEPTH + 0.0002 });
    this.sparks = scene.add.graphics().setDepth(DEPTH + 0.0003);
    void audioManager.loadCries(STARTER_SPECIES.map(({ dexId }) => dexId));
  }

  /** Who is out, looking at the player. */
  public get out(): StarterSpeciesId | null {
    return this.looked;
  }

  /** Whether `who`'s ball is shut on the ledge with it inside. */
  public inItsBall(who: StarterSpeciesId): boolean {
    return this.three.every((one) => one.who !== who || one.ball.out === 0);
  }

  /** Whoever is out and drawn over this spot of the hall: a thumb goes to them, not to the ball they came out of. */
  public over(spot: Point): StarterSpeciesId | null {
    if (!this.looked) {
      return null;
    }
    const scale = this.stands();
    const reach = (PICTURE * scale) / 4;
    const at = standsOnTheRail(this.looked, scale);
    return Math.abs(spot.x - at.x) <= reach && Math.abs(spot.y - at.y) <= reach ? this.looked : null;
  }

  /** A frame of it, with `looked` the ball being looked at. */
  public update(looked: StarterSpeciesId | null, deltaMs: number): void {
    if (looked && looked !== this.looked) {
      audioManager.play('sendOut');
    }
    this.looked = looked;
    this.sparks.clear();
    const scale = this.stands();
    let anybody = false;
    for (const one of this.three) {
      const isLooked = one.who === looked;
      const was = one.ball;
      one.ball = ballLater(was, isLooked, deltaMs, this.still);
      if (isLooked && was.out < 1 && one.ball.out === 1) {
        audioManager.play('cry', { species: getStarterSpecies(one.who).dexId });
      }
      const now = waitingAt(one.who, one.ball, isLooked, this.still);
      one.picture.setVisible(now !== null);
      if (!now) {
        continue;
      }
      const at = standsOnTheRail(one.who, scale);
      const size = scale * now.size;
      // Out of the ball at its feet, and bent onto them.
      const feet = at.y + feetBelow(one.who) * scale;
      one.picture
        .setPosition(at.x + now.x * scale, Math.round(feet - feetBelow(one.who) * size * now.tall) - now.up * scale)
        .setScale(size * now.wide, size * now.tall);
      if (now.lit) {
        one.picture.setTintFill(0xffffff);
      } else {
        one.picture.clearTint();
      }
      if (isLooked) {
        anybody = true;
        this.bits.show(now.bits, at, scale);
        this.spark(one);
      }
    }
    if (!anybody) {
      this.bits.show([], { x: 0, y: 0 }, scale);
    }
  }

  public destroy(): void {
    this.three.forEach(({ picture }) => picture.destroy());
    this.bits.destroy();
    this.sparks.destroy();
  }

  private spark({ who, ball }: One): void {
    const at = ballTile(who);
    const middle = ballMiddle({ x: at.x * TILE_SIZE, y: at.y * TILE_SIZE });
    for (const { x, y, size, light } of this.still ? [] : sparksAt(ball.ms)) {
      const across = size * SPARKS_BIGGER;
      this.sparks.fillStyle(light ? SPARK_INKS.light : SPARK_INKS.deep, 1);
      this.sparks.fillRect(middle.x + x * SPARKS_BIGGER - size, middle.y + y * SPARKS_BIGGER - size, across, across);
    }
  }
}
