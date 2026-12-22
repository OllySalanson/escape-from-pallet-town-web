import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { CUT_AT, LEAVES_GROUND_MS, NEXT_BAG_MS, SEEN_WITHIN, STROKE_MS, bagAt, bagsGoneMs, treeAt } from '../feel/wayOpens';
import type { GridPosition } from '../movement/gridMovement';
import { LEAVES_MS, shakenLeaves } from '../ui/reactions';
import { FIGURE_BAND, atRow } from './depths';
import type { MapGate } from './gates';
import { DUST_MS, dustAt } from './raidArrival';
import type { TilesetCatalogue } from './tileset/catalogue';

const TILE = 16;
const DUST_INKS = { light: 0xf0e6c8, dark: 0xb8a078 } as const;
const LEAF_INKS = { light: 0x98e070, dark: 0x389850 } as const;

interface Standing {
  readonly gate: MapGate;
  readonly things: readonly { readonly at: GridPosition; readonly image: Phaser.GameObjects.Image }[];
  /** The bottom half of a tree, under the half that slides. */
  readonly stump: Phaser.GameObjects.Image | null;
  /** Since it began to go; null while it waits to be seen. */
  ms: number | null;
  /** What is said over a tree before it is cut, and whether that has been up yet. */
  readonly saidFirst: string;
  heard: boolean;
}

/** Draws what shut a road over the road it no longer shuts, until it has been seen to go (`feel/wayOpens.ts`). */
export class WaysOpening {
  private readonly scene: Phaser.Scene;
  private readonly tileset: TilesetCatalogue;
  private readonly bits: Phaser.GameObjects.Graphics;
  private standing: Standing[] = [];

  constructor(scene: Phaser.Scene, tileset: TilesetCatalogue) {
    this.scene = scene;
    this.tileset = tileset;
    this.bits = scene.add.graphics();
  }

  /** A keeper's sandbags, standing until the player comes in sight of them. */
  stand(gate: MapGate): void {
    this.add(gate, false, '');
  }

  /** The small tree just cut, which goes when the box has moved on from `saidFirst`. */
  fell(gate: MapGate, saidFirst: string): void {
    this.add(gate, true, saidFirst);
  }

  /** Once a frame, with what the dialogue box says now. Answers the gates that began to go in it. */
  update(deltaMs: number, player: GridPosition, box: string): readonly string[] {
    const began: string[] = [];
    this.bits.clear();
    for (const way of this.standing) {
      if (way.ms === null) {
        const saysIt = box !== '' && way.saidFirst.includes(box);
        way.heard ||= saysIt;
        const goes = way.stump ? way.heard && !saysIt : box === '' && way.things.some(({ at }) => Math.max(Math.abs(at.x - player.x), Math.abs(at.y - player.y)) <= SEEN_WITHIN);
        if (!goes) {
          continue;
        }
        way.ms = 0;
        began.push(way.gate.id);
        audioManager.play('barrierLifts');
      }
      way.ms += deltaMs;
      if (way.stump) {
        this.drawTree(way, way.stump, way.ms);
      } else {
        this.drawBags(way, way.ms);
      }
    }
    this.standing = this.standing.filter((way) => way.ms === null || way.ms < (way.stump ? STROKE_MS + LEAVES_MS : bagsGoneMs(way.things.length) + DUST_MS));
    return began;
  }

  destroy(): void {
    this.standing.forEach(({ things, stump }) => {
      things.forEach(({ image }) => image.destroy());
      stump?.destroy();
    });
    this.standing = [];
    this.bits.destroy();
  }

  private add(gate: MapGate, isTree: boolean, saidFirst: string): void {
    const props = gate.closed.props ?? [];
    const things = props.flatMap(({ name, x, y }) => {
      const image = this.pictureOf(name, x, y);
      return image ? [{ at: { x, y }, image }] : [];
    });
    if (things.length === 0) {
      return;
    }
    const [{ at, image }] = things;
    const stump = isTree ? this.pictureOf(props[0].name, at.x, at.y) : null;
    if (stump) {
      image.setCrop(0, 0, TILE, CUT_AT);
      stump.setCrop(0, CUT_AT, TILE, TILE - CUT_AT);
    }
    this.bits.setDepth(atRow(FIGURE_BAND, Math.max(...things.map((thing) => thing.at.y))) + 0.0006);
    this.standing.push({ gate, things, stump, ms: null, saidFirst, heard: false });
  }

  private pictureOf(name: string, x: number, y: number): Phaser.GameObjects.Image | null {
    const prop = this.tileset.props[name];
    // A gatehouse is not thrown aside: only what is one tile big.
    const tile = prop && prop.width === 1 && prop.height === 1 ? prop.cells[0].tile : -1;
    const source = this.tileset.sources.find(({ firstIndex, columns, rows }) => tile >= firstIndex && tile < firstIndex + columns * rows);
    if (!source || !this.scene.textures.exists(source.textureKey)) {
      return null;
    }
    const texture = this.scene.textures.get(source.textureKey);
    const frame = `way-${tile}`;
    if (!texture.has(frame)) {
      const at = tile - source.firstIndex;
      texture.add(frame, 0, (at % source.columns) * TILE, Math.floor(at / source.columns) * TILE, TILE, TILE);
    }
    return this.scene.add
      .image(x * TILE, y * TILE, source.textureKey, frame)
      .setOrigin(0, 0)
      .setDepth(atRow(FIGURE_BAND, y) + 0.0004);
  }

  private drawBags(way: Standing, ms: number): void {
    way.things.forEach(({ at, image }, index) => {
      const pose = bagAt(ms, index, way.things.length);
      image.setVisible(pose !== null);
      if (pose) {
        image.setPosition(at.x * TILE + pose.x, at.y * TILE + pose.y).setFlipX(pose.turned);
      }
      for (const puff of dustAt(ms - index * NEXT_BAG_MS - LEAVES_GROUND_MS)) {
        this.bits.fillStyle(puff.light ? DUST_INKS.light : DUST_INKS.dark, 1);
        this.bits.fillRect((at.x + 0.5) * TILE + Math.round(puff.x / 2), (at.y + 1) * TILE - 3 + Math.round(puff.y / 2), puff.size, puff.size);
      }
    });
  }

  private drawTree(way: Standing, stump: Phaser.GameObjects.Image, ms: number): void {
    const [{ at, image }] = way.things;
    const cut = treeAt(ms);
    image.setVisible(cut !== null);
    stump.setVisible(cut !== null);
    const [left, top] = [at.x * TILE, at.y * TILE];
    if (cut) {
      image.setPosition(left + cut.top.x, top + cut.top.y);
      if (cut.stroke !== null) {
        this.bits.fillStyle(0xffffff, 1);
        for (let step = 0; step < Math.round(cut.stroke * 22); step += 1) {
          this.bits.fillRect(left + 19 - step, top + CUT_AT - 5 + Math.round(step / 2), 2, 2);
        }
      }
    }
    for (const leaf of shakenLeaves(ms - STROKE_MS)) {
      this.bits.fillStyle(leaf.light ? LEAF_INKS.light : LEAF_INKS.dark, 1);
      this.bits.fillRect(left + TILE / 2 + leaf.x, top + 4 + leaf.y, 2, 2);
    }
  }
}
