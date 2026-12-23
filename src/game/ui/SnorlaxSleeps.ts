import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { followerTextureKey, partnerFrame } from '../base/partner';
import { PARTNER_SPRITE_Y_OFFSET } from '../base/partnerFigure';
import type { Point } from '../base/partnerSendOut';
import { awayFrom, birdFlying, FLIGHT_MS } from '../feel/flocks';
import { BREATH_MS, breathAt, dustAt, JUMPS_MS, LANDS_MS, LEAVES_MS, leavesAt, notesAt, STIRS_MS, STOMPS, thrownAt, wakingAt, wobbleAt, zedsAt, type Stomp } from '../feel/snorlaxSleeps';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { atRow, MARKER_BAND, SPEECH_DEPTH } from '../world/depths';
import { POKEMON_ICON_SIZE, POKEMON_ICON_TEXTURE, pokemonIconFrames } from '../world/pokemonFigures';
import { TILE_SIZE } from '../worldMap';
import { LITTLE_BIRDS_TEXTURE, paintLittleBirds } from './Flocks';

const ASLEEP_TEXTURE = 'snorlax-asleep';
/** His party icon is him asleep on his back, in the menu's greys: each of them, and what his walking figure has there. */
const HIS_OWN_COLOURS: Readonly<Record<string, readonly [number, number, number]>> = {
  '115,115,115': [64, 104, 120],
  '65,65,65': [40, 48, 48],
  '98,98,90': [40, 48, 48],
  '189,189,189': [80, 128, 144],
  '246,246,172': [248, 224, 168],
  '213,213,106': [216, 192, 120],
  '189,164,90': [136, 104, 72],
  '255,255,255': [232, 232, 248],
};
const INK = 0x303848;
const PAPER = 0xf8f8f8;
const DUST = 0xe8dcb8;
const SHADE = 0x101018;
const LEAF_LIGHT = 0x78b848;
const LEAF_DARK = 0x386830;
/** His head, from between his feet: asleep it is up and to the right of them. */
const HEAD_ASLEEP = { x: 5, y: -20 };
/** Somebody this near hears him, in tiles. */
const HEARD_WITHIN = 5;
const BIRDS = [{ x: 3, beat: 120 }, { x: 11, beat: 620 }, { x: 6, beat: 380 }, { x: 9, beat: 900 }, { x: 2, beat: 240 }] as const;

const glyph = (rows: readonly string[]): readonly Point[] => rows.flatMap((row, y) => [...row].flatMap((letter, x) => (letter === '#' ? [{ x, y }] : [])));
const Z = [
  glyph(['###', '.#.', '###']),
  glyph(['#####', '...#.', '..#..', '.#...', '#####']),
  glyph(['#######', '#######', '....##.', '..###..', '.##....', '#######', '#######']),
] as const;
const ONE_NOTE = glyph(['..##', '..#.', '..#.', '..#.', '###.', '###.']);
const TWO_NOTES = glyph(['.######', '.#....#', '.#....#', '.#....#', '##...##', '##...##']);

/** Somebody in the wood, to go up in the air as he comes down. */
export interface Bystander {
  /** How far from him, in tiles. */
  readonly tiles: number;
  /** Puts them this far off the ground, and back on it at 0. */
  readonly lift: (pixels: number) => void;
}

export interface Woken {
  /** Whoever plays to him: which way he turns, and the top of the head the notes go up from. */
  readonly facing: Direction;
  readonly from: Point;
  readonly bystanders: readonly Bystander[];
  /** The feet of the crowns round him, in tiles. */
  readonly crowns: readonly GridPosition[];
  /** He has come down: told at every one of `STOMPS`. */
  readonly stomped: (stomp: Stomp) => void;
}

interface GettingUp {
  readonly by: Woken;
  ms: number;
  /** How many times he has come down. */
  stomps: number;
}

/** Draws SNORLAX asleep in the wood, and the flute waking him (`feel/snorlaxSleeps.ts`), on the figure that stands for him. */
export class SnorlaxSleeps {
  private readonly scene: Phaser.Scene;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly tile: GridPosition;
  private readonly still: boolean;
  private readonly rest: Point;
  private readonly bits: Phaser.GameObjects.Graphics;
  private readonly ground: Phaser.GameObjects.Graphics;
  private birds: { readonly image: Phaser.GameObjects.Image; readonly crown: GridPosition; readonly x: number; readonly beat: number }[] = [];
  private ms = 0;
  private proddedAt = Number.NEGATIVE_INFINITY;
  private waking: GettingUp | undefined;

  public constructor(scene: Phaser.Scene, sprite: Phaser.GameObjects.Sprite, tile: GridPosition, still: boolean) {
    this.scene = scene;
    this.sprite = sprite;
    this.tile = tile;
    this.still = still;
    this.rest = { x: sprite.x, y: sprite.y };
    this.bits = scene.add.graphics().setDepth(SPEECH_DEPTH);
    this.ground = scene.add.graphics().setDepth(atRow(MARKER_BAND, tile.y));
    sprite.stop();
    if (paintAsleep(scene)) {
      sprite.setTexture(ASLEEP_TEXTURE, 0);
    }
  }

  /** He is getting up, or is up. */
  public get isWaking(): boolean {
    return this.waking !== undefined;
  }

  /** Prodded: he rocks, and snores the louder. */
  public prodded(): void {
    if (this.waking) {
      return;
    }
    this.proddedAt = this.ms;
    audioManager.play('snore');
  }

  public wakes(by: Woken): void {
    if (this.waking) {
      return;
    }
    this.waking = { by, ms: 0, stomps: 0 };
    if (this.still) {
      this.straightUp();
      this.update(LANDS_MS, false);
    }
  }

  /** The player has read enough: up he gets. */
  public straightUp(): void {
    if (this.waking) {
      this.waking.ms = Math.max(this.waking.ms, JUMPS_MS);
    }
  }

  /** `heard` is whether there is quiet enough to hear him in. */
  public update(deltaMs: number, heard: boolean, player?: GridPosition): void {
    if (this.waking) {
      this.wakeUp(this.waking, deltaMs);
      return;
    }
    if (this.still) {
      return;
    }
    const was = this.ms;
    this.ms += deltaMs;
    const { worldView } = this.scene.cameras.main;
    const isSeen = this.rest.x > worldView.x - TILE_SIZE && this.rest.x < worldView.right + TILE_SIZE && this.rest.y > worldView.y && this.rest.y < worldView.bottom + TILE_SIZE * 3;
    this.bits.setVisible(isSeen);
    if (!isSeen) {
      return;
    }
    const isNear = player !== undefined && Math.max(Math.abs(player.x - this.tile.x), Math.abs(player.y - this.tile.y)) <= HEARD_WITHIN;
    if (heard && isNear && Math.floor(was / BREATH_MS) !== Math.floor(this.ms / BREATH_MS)) {
      audioManager.play('snore');
    }
    this.sprite.setFrame(breathAt(this.ms)).setX(this.rest.x + wobbleAt(this.ms - this.proddedAt));
    this.bits.clear();
    this.drawZeds(this.ms);
  }

  public destroy(): void {
    this.bits.destroy();
    this.ground.destroy();
    this.birds.forEach(({ image }) => image.destroy());
    this.birds = [];
  }

  private wakeUp(waking: GettingUp, deltaMs: number): void {
    const { by } = waking;
    waking.ms += deltaMs;
    const next = STOMPS.at(waking.stomps);
    if (next && !(this.still && waking.stomps > 0) && waking.ms >= next.at + next.ms) {
      waking.stomps += 1;
      by.stomped(next);
      if (waking.stomps === 1) {
        this.birdsGoUp(by.crowns);
      }
    }
    if (!this.still) {
      by.bystanders.forEach(({ tiles, lift }) => lift(thrownAt(waking.ms, tiles)));
    }
    this.drawWaking(by, waking.ms);
  }

  private drawZeds(ms: number): void {
    for (const { x, y, size, alpha } of zedsAt(ms)) {
      this.drawGlyph(Z[size], this.rest.x + HEAD_ASLEEP.x + x, this.rest.y + HEAD_ASLEEP.y + y - Z[size][Z[size].length - 1].y, alpha);
    }
  }

  private drawWaking(by: Woken, ms: number): void {
    const { isUp, dx, lift, pose } = wakingAt(ms);
    if (isUp) {
      const key = followerTextureKey('snorlax');
      if (this.scene.textures.exists(key)) {
        this.sprite.setTexture(key, partnerFrame(by.facing, this.still ? 0 : pose));
      }
      this.sprite.setPosition(this.rest.x, this.tile.y * TILE_SIZE + PARTNER_SPRITE_Y_OFFSET + POKEMON_ICON_SIZE - (this.still ? 0 : lift));
    } else {
      this.sprite.setPosition(this.rest.x + dx, this.rest.y).setFrame(ms < STIRS_MS ? breathAt(this.ms) : 1);
    }
    this.bits.setVisible(true).clear();
    if (this.still) {
      return;
    }
    for (const { x, y, isTwo } of notesAt(ms)) {
      this.drawGlyph(isTwo ? TWO_NOTES : ONE_NOTE, by.from.x + x - (isTwo ? 3 : 2), by.from.y + y - 6, 1);
    }
    this.ground.clear();
    if (lift > 0) {
      // He is in the air: his shadow is not.
      const half = 11 - Math.round(lift / 6);
      const ground = (this.tile.y + 1) * TILE_SIZE;
      this.ground.fillStyle(SHADE, 0.3).fillRect(this.rest.x - half + 1, ground - 4, half * 2 - 2, 5).fillRect(this.rest.x - half, ground - 3, half * 2, 3);
    }
    const landed = ms - LANDS_MS;
    this.bits.fillStyle(DUST, 1);
    for (const { at, ms: long } of STOMPS) {
      for (const { x, y, size } of dustAt(ms - at - long)) {
        this.bits.fillRect(this.rest.x + x - Math.floor(size / 2), (this.tile.y + 1) * TILE_SIZE + y - size, size, size);
      }
    }
    if (landed < LEAVES_MS) {
      for (const { crown, x, y, isLight } of leavesAt(landed, by.crowns.length)) {
        const tree = by.crowns[crown];
        this.bits.fillStyle(isLight ? LEAF_LIGHT : LEAF_DARK, 1);
        this.bits.fillRect(tree.x * TILE_SIZE + x, tree.y * TILE_SIZE + 8 + y, 2, 1);
      }
    }
    for (const { image, crown, x, beat } of this.birds) {
      const now = landed < FLIGHT_MS + 200 ? birdFlying({ x, y: 0, flipX: false, beat }, landed, awayFrom(crown, this.tile)) : null;
      image.setVisible(now !== null);
      if (now) {
        image.setPosition(crown.x * TILE_SIZE + now.x, crown.y * TILE_SIZE + now.y - now.height).setFrame(now.frame).setFlipX(now.flipX);
      }
    }
  }

  private birdsGoUp(crowns: readonly GridPosition[]): void {
    if (this.still || crowns.length === 0) {
      return;
    }
    paintLittleBirds(this.scene);
    this.birds = BIRDS.map(({ x, beat }, index) => {
      const crown = crowns[(index * 3) % crowns.length];
      return { x, beat, crown, image: this.scene.add.image(0, 0, LITTLE_BIRDS_TEXTURE, 'stand').setOrigin(0.5, 1).setDepth(SPEECH_DEPTH).setVisible(false) };
    });
  }

  /** A letter or a note in white, with ink all round it. */
  private drawGlyph(points: readonly Point[], left: number, top: number, alpha: number): void {
    const [x, y] = [Math.round(left), Math.round(top)];
    this.bits.fillStyle(INK, alpha);
    points.forEach((point) => this.bits.fillRect(x + point.x - 1, y + point.y - 1, 3, 3));
    this.bits.fillStyle(PAPER, alpha);
    points.forEach((point) => this.bits.fillRect(x + point.x, y + point.y, 1, 1));
  }
}

/** His icon's two pictures in his own colours, painted once. False where there is no canvas to paint them on. */
function paintAsleep(scene: Phaser.Scene): boolean {
  if (scene.textures.exists(ASLEEP_TEXTURE)) {
    return true;
  }
  const texture = scene.textures.createCanvas(ASLEEP_TEXTURE, POKEMON_ICON_SIZE * 2, POKEMON_ICON_SIZE);
  if (!texture) {
    return false;
  }
  const { context } = texture;
  pokemonIconFrames('snorlax').forEach((icon, index) => {
    const frame = scene.textures.getFrame(POKEMON_ICON_TEXTURE, icon);
    context.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, POKEMON_ICON_SIZE, POKEMON_ICON_SIZE, index * POKEMON_ICON_SIZE, 0, POKEMON_ICON_SIZE, POKEMON_ICON_SIZE);
    texture.add(index, 0, index * POKEMON_ICON_SIZE, 0, POKEMON_ICON_SIZE, POKEMON_ICON_SIZE);
  });
  const picture = context.getImageData(0, 0, POKEMON_ICON_SIZE * 2, POKEMON_ICON_SIZE);
  for (let at = 0; at < picture.data.length; at += 4) {
    const own = HIS_OWN_COLOURS[picture.data.slice(at, at + 3).join(',')];
    if (own && picture.data[at + 3] > 0) {
      picture.data.set(own, at);
    }
  }
  context.putImageData(picture, 0, 0);
  texture.refresh();
  return true;
}
