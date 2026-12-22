import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { filmSheets, pictureTexture } from '../film/filmSheets';
import { moustached, posterFar, posterNear } from '../film/wanted';
import { TILE_SIZE } from '../worldMap';
import { DOOR_OPENING_DEPTH, MISSION_STAMP_DEPTH } from '../world/depths';
import { posterDrop, POSTER_FALL_MS, WANTED_POSTERS, type WantedPoster } from './wantedPosters';

/** How long after one the next goes up, for a player who is there to see them do it. */
const STAGGER_MS = 170;
/** How many times over one is shown to be read. */
const READ_AT = 2;
const EDGE = 8;

/** TEAM PLANET's posters of the player on the harbour's walls (`wantedPosters.ts`). */
export class WantedPostersView {
  private readonly scene: Phaser.Scene;
  private readonly player: string;
  /** The town has had them over: they say WANTED HERE. */
  private readonly ours: boolean;
  private readonly up: { readonly poster: WantedPoster; readonly image: Phaser.GameObjects.Image; landed: boolean }[];
  private ms: number;
  private reading: Phaser.GameObjects.Image | null = null;

  /** `player` is the texture they are drawn from now, `arriving` whether the posters go up now, in front of them, and `ours` whether TEAM PLANET are gone and the town has kept them. */
  public constructor(scene: Phaser.Scene, player: string, { arriving, ours }: { readonly arriving: boolean; readonly ours: boolean }) {
    this.scene = scene;
    this.player = player;
    this.ours = ours;
    this.ms = arriving ? 0 : Number.POSITIVE_INFINITY;
    // The nearest first, so that whoever is stood by one sees it land.
    const { centerX, centerY } = scene.cameras.main.worldView;
    const away = ({ at }: WantedPoster): number => Math.hypot(at.x * TILE_SIZE - centerX, at.y * TILE_SIZE - centerY);
    const order = arriving ? [...WANTED_POSTERS].sort((a, b) => away(a) - away(b)) : WANTED_POSTERS;
    this.up = order.map((poster) => ({
      poster,
      image: scene.add.image(0, 0, this.texture('far', poster)).setOrigin(0, 0).setDepth(DOOR_OPENING_DEPTH + 0.002),
      landed: !arriving,
    }));
    this.place();
  }

  public update(deltaMs: number): void {
    if (this.up.every(({ landed }) => landed)) {
      return;
    }
    this.ms += deltaMs;
    this.place();
  }

  /** Holds one up to be read, in the half of the screen the box is not in: `box` is where that is, top and bottom. */
  public read(poster: WantedPoster, box: { readonly top: number; readonly bottom: number }): void {
    this.putDown();
    const { width, height } = this.scene.scale;
    const over = box.top > height - box.bottom;
    const middle = over ? box.top / 2 : (box.bottom + height) / 2;
    const image = this.scene.add.image(0, 0, this.texture('near', poster)).setOrigin(0, 0).setScale(READ_AT).setScrollFactor(0).setDepth(MISSION_STAMP_DEPTH);
    const tall = image.displayHeight;
    image.setPosition(Math.round((width - image.displayWidth) / 2), Math.max(over ? EDGE : box.bottom + EDGE, Math.round(middle - tall / 2)));
    this.reading = image;
  }

  public putDown(): void {
    this.reading?.destroy();
    this.reading = null;
  }

  public destroy(): void {
    this.putDown();
    this.up.forEach(({ image }) => image.destroy());
  }

  private place(): void {
    this.up.forEach((each, index) => {
      const { poster, image } = each;
      const since = this.ms - index * STAGGER_MS;
      image.setVisible(since >= 0).setPosition(Math.round(poster.at.x * TILE_SIZE), Math.round(poster.at.y * TILE_SIZE) - (each.landed ? 0 : posterDrop(since)));
      if (!each.landed && since >= POSTER_FALL_MS) {
        each.landed = true;
        if (this.scene.cameras.main.worldView.contains(image.x, image.y)) {
          audioManager.play('paperSlap');
        }
      }
    });
  }

  /** One of the player in what they have on. */
  private texture(size: 'near' | 'far', { moustache = false }: WantedPoster): string {
    return wantedPosterTexture(this.scene.textures, size, this.player, { moustache, ours: this.ours });
  }
}

/** A poster of whoever `player` is the sheet of, for a wall or a paw (`world/planetTugView.ts`), made the first time it is wanted. */
export function wantedPosterTexture(
  textures: Phaser.Textures.TextureManager,
  size: 'near' | 'far',
  player: string,
  { moustache = false, ours = false }: { readonly moustache?: boolean; readonly ours?: boolean } = {},
): string {
  const key = `wanted:${size}:${player}${moustache ? ':moustache' : ''}${ours ? ':here' : ''}`;
  if (!textures.exists(key)) {
    const sheet = filmSheets(textures)({ kind: 'player', textureKey: player });
    pictureTexture(textures, key, (size === 'near' ? posterNear : posterFar)({ sheet: moustache ? moustached(sheet) : sheet, here: ours }));
  }
  return key;
}
