import type Phaser from 'phaser';
import { capRider } from '../hub/capRider';
import type { DeploymentFlow } from '../hub/deploymentFlow';
import { CHARACTER_FRAME_WIDTH, getIdleFrame } from '../playerFrames';
import { iconTextureKey, itemIconName } from '../ui/icons';
import { TILE_SIZE } from '../worldMap';
import { FIGURE_BAND, atRow } from '../world/depths';
import {
  POKEMON_ICON_FRAME_MS,
  POKEMON_ICON_TEXTURE,
  isFigureSpecies,
  pokemonIconFrames,
  pokemonSoleDrop,
} from '../world/pokemonFigures';
import { ARENA_STATIONS } from './arenaHall';
import { PARTNER_FEET_PIXEL_Y, PARTNER_FRAME, followerTextureKey, isFollowerSpecies, partnerFrame } from './partner';

/**
 * What stands on THE RAID ARENA's furniture, which is the loadout you can read
 * from across the room: whoever is coming sits along the bench - but the partner,
 * who is at the player's heel already and goes over the fence with them - and the
 * pack this raid is wearing stands on the rack beside what is in it, and in
 * RESCUE's looking glass is the player themselves, with whoever comes home
 * whatever happens up on their cap (`hub/capRider.ts`).
 *
 * Drawn from what has been chosen, and put away and drawn again whenever a panel
 * closes. Nothing here is stored.
 */

/** How many fit on the bench's slab. */
const BENCH_SEATS = 6;
/** The bench's seat, in from the ends of its tiles (`scripts/draw-arena-hall.mts`). */
const BENCH_INSET_LEFT = 2;
const BENCH_INSET_RIGHT = 2;
/** How far up from the foot of its row a Pokemon's feet rest on the seat. */
const SEAT_RISE = 10;
/** The rack's shelf: how far up from the foot of its row, and how far things stand along it. */
const SHELF_RISE = 8;
const RACK_INSET_LEFT = 0;
const SHELF_SLOTS = 3;
/** How far apart things stand along the shelf: an icon's width less its clear margins, so the third is clear of the post. */
const SHELF_SPACING = 12;

/** The glass in its frame, off the station's own corner: its left, its width, and how far over the foot of its row it starts and ends. */
const GLASS = { left: 9, width: 30, foot: 8, top: 34 } as const;
/** How much of the player there is in it, from the top of their head down. */
const HEAD_AND_SHOULDERS = 13;

/** How the player is drawn, and the row of their frame their head starts at. */
export type FurnitureYou = () => { readonly texture: string; readonly headTop: number };

const tilesOf = (id: string) => ARENA_STATIONS.find((station) => station.id === id)!.tiles;

export class ArenaFurniture {
  private readonly scene: Phaser.Scene;
  private readonly you: FurnitureYou;
  private things: Phaser.GameObjects.GameObject[] = [];

  public constructor(scene: Phaser.Scene, you: FurnitureYou) {
    this.scene = scene;
    this.you = you;
  }

  public show(flow: DeploymentFlow, partnerId: string | null): void {
    this.clear();
    this.seatTheBench(flow, partnerId);
    this.dressTheRack(flow);
    this.lookInTheGlass(flow);
  }

  private seatTheBench(flow: DeploymentFlow, partnerId: string | null): void {
    const tiles = tilesOf('bench');
    const left = tiles[0].x * TILE_SIZE + BENCH_INSET_LEFT;
    const right = (tiles[tiles.length - 1].x + 1) * TILE_SIZE - BENCH_INSET_RIGHT;
    const foot = (tiles[0].y + 1) * TILE_SIZE;
    const sitting = flow.party.filter((stored) => stored.id !== partnerId);
    const seated = sitting.slice(0, BENCH_SEATS);
    seated.forEach((stored, index) => {
      const species = stored.pokemon.base.id;
      if (!isFigureSpecies(species)) {
        return;
      }
      const [first, second] = pokemonIconFrames(species);
      const key = `pokemon-icon-${species}`;
      if (!this.scene.anims.exists(key)) {
        this.scene.anims.create({
          key,
          frames: [
            { key: POKEMON_ICON_TEXTURE, frame: first },
            { key: POKEMON_ICON_TEXTURE, frame: second },
          ],
          frameRate: 1000 / POKEMON_ICON_FRAME_MS,
          repeat: -1,
        });
      }
      const sprite = this.scene.add
        .sprite(
          // Spread along it evenly however many there are, so nobody sits in anybody's lap.
          Math.round(left + ((right - left) * (index + 0.5)) / seated.length),
          foot - SEAT_RISE + pokemonSoleDrop(species),
          POKEMON_ICON_TEXTURE,
          first,
        )
        .setOrigin(0.5, 1)
        .setDepth(atRow(FIGURE_BAND, tiles[0].y))
        .play(key);
      this.things.push(sprite);
    });
  }

  private dressTheRack(flow: DeploymentFlow): void {
    const tiles = tilesOf('rack');
    const left = tiles[0].x * TILE_SIZE + RACK_INSET_LEFT + 2;
    // Three icons with their clear margins to each other, the last clear of the rack's right post.
    const shelf = (tiles[0].y + 1) * TILE_SIZE - SHELF_RISE;
    const packed = [...flow.items].sort((a, b) => b.quantity - a.quantity).map((item) => item.itemId as string);
    const onShow = [...(flow.packItemId === undefined ? [] : [flow.packItemId as string]), ...packed].slice(0, SHELF_SLOTS);
    onShow.forEach((itemId, index) => {
      this.things.push(
        this.scene.add
          .image(left + index * SHELF_SPACING, shelf, iconTextureKey(itemIconName(itemId)))
          .setOrigin(0, 1)
          .setDepth(atRow(FIGURE_BAND, tiles[0].y)),
      );
    });
  }

  /** Nothing of either is ever over the frame: each is cut to the glass. */
  private lookInTheGlass(flow: DeploymentFlow): void {
    const [tile] = tilesOf('locker');
    const row = (tile.y + 1) * TILE_SIZE;
    const glass = { left: tile.x * TILE_SIZE + GLASS.left, top: row - GLASS.top, foot: row - GLASS.foot };
    const middle = glass.left + GLASS.width / 2;
    const depth = atRow(FIGURE_BAND, tile.y);
    const { texture, headTop } = this.you();
    const head = glass.foot - HEAD_AND_SHOULDERS;
    this.things.push(
      this.scene.add
        .image(middle - CHARACTER_FRAME_WIDTH / 2, head - headTop, texture, getIdleFrame('down'))
        .setOrigin(0, 0)
        .setCrop(0, 0, CHARACTER_FRAME_WIDTH, headTop + HEAD_AND_SHOULDERS)
        .setDepth(depth),
    );
    const rider = capRider(flow.securedPokemon)?.pokemon;
    if (!rider || !isFollowerSpecies(rider.base.id)) {
      return;
    }
    const top = head + 2 - PARTNER_FEET_PIXEL_Y;
    const over = Math.max(0, glass.top - top);
    const side = (PARTNER_FRAME - GLASS.width) / 2;
    this.things.push(
      this.scene.add
        .image(middle - PARTNER_FRAME / 2, top, followerTextureKey(rider.base.id), partnerFrame('down', 0))
        .setOrigin(0, 0)
        .setCrop(side, over, GLASS.width, PARTNER_FRAME - over)
        .setDepth(depth + 0.001),
    );
  }

  private clear(): void {
    this.things.forEach((thing) => thing.destroy());
    this.things = [];
  }

  public destroy(): void {
    this.clear();
  }
}
