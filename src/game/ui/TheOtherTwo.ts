import type Phaser from 'phaser';
import { PARTNER_FEET_PIXEL_Y, PARTNER_FRAME, followerTextureKey, isFollowerSpecies, partnerFrame } from '../base/partner';
import type { Point } from '../base/partnerSendOut';
import { ballTile } from '../base/starterTable';
import { WATCH_MS, otherAt } from '../feel/otherTwoWatch';
import type { StarterSpeciesId } from '../stash';
import { FIGURE_BAND, atRow } from '../world/depths';
import { TILE_SIZE } from '../worldMap';

/** How far down their tile of the sill their feet are. */
const SILL = 14;

interface One {
  readonly who: StarterSpeciesId;
  readonly picture: Phaser.GameObjects.Image;
  readonly stands: Point;
  goes: { readonly to: Point; readonly atMs: number } | null;
}

/** The two that were not chosen, out on the sill of THE RAID ARENA's gate to watch the one that was (`feel/otherTwoWatch.ts`). */
export class TheOtherTwo {
  private readonly two: One[];
  private readonly oaks: { readonly who: StarterSpeciesId; readonly to: Point } | null;
  private readonly still: boolean;
  private ms = 0;
  private cheeredAt: number | null = null;

  /** `oaks` is the one nobody wants, and where OAK's hands are. */
  public constructor(scene: Phaser.Scene, who: readonly StarterSpeciesId[], oaks: { readonly who: StarterSpeciesId; readonly to: Point } | null, still: boolean) {
    this.oaks = oaks;
    this.still = still;
    this.two = who.filter(isFollowerSpecies).map((each) => {
      const tile = ballTile(each);
      return {
        who: each,
        stands: { x: tile.x * TILE_SIZE + TILE_SIZE / 2, y: tile.y * TILE_SIZE + SILL },
        // Behind whoever stands at the rail, and over the gate they stand before.
        picture: scene.add.image(0, 0, followerTextureKey(each), partnerFrame('down', 0)).setOrigin(0, 0).setDepth(atRow(FIGURE_BAND, tile.y)),
        goes: null,
      };
    });
    this.draw();
  }

  /** The partner is at the player's heel, and the two of them look on from here. */
  public cheer(): void {
    this.cheeredAt ??= this.ms;
  }

  /** Over to whoever is taking it. False if it is not out here to go. */
  public goesTo(who: StarterSpeciesId, to: Point): boolean {
    const one = this.two.find((each) => each.who === who && !each.goes);
    if (!one) {
      return false;
    }
    one.goes = { to, atMs: this.ms };
    return true;
  }

  /** False once they have both gone. */
  public update(deltaMs: number): boolean {
    this.ms += deltaMs;
    if (this.oaks && this.cheeredAt !== null && this.ms - this.cheeredAt >= WATCH_MS) {
      this.goesTo(this.oaks.who, this.oaks.to);
    }
    return this.draw();
  }

  private draw(): boolean {
    let anybody = false;
    for (const { picture, stands, goes } of this.two) {
      const now = otherAt(this.ms, this.cheeredAt, goes?.atMs ?? null, this.still);
      picture.setVisible(now !== null);
      if (!now) {
        continue;
      }
      anybody = true;
      const to = goes?.to ?? stands;
      picture
        .setFrame(partnerFrame('down', now.pose))
        .setPosition(
          Math.round(stands.x + (to.x - stands.x) * now.along) - PARTNER_FRAME / 2,
          Math.round(stands.y + (to.y - stands.y) * now.along) - PARTNER_FEET_PIXEL_Y - now.lift,
        );
      if (now.lit) {
        picture.setTintFill(0xffffff);
      } else {
        picture.clearTint();
      }
    }
    if (!anybody) {
      this.two.forEach(({ picture }) => picture.destroy());
    }
    return anybody;
  }
}
