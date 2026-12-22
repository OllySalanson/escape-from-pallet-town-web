import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { LookPainter, heartBeats, lookMs, type Standing } from './hunterEyes';
import type { Spot } from './landPaint';
import { PixelReader } from './pixelReader';
import { raidLand, standingAbout, type RaidPlace } from './raidLand';
import type { PlayedMoment } from './raidMoment';

/** How much of the map is stood up, in tiles each way: they are never further apart than half of this. */
const REACH = 28;
const TILE = 16;

/** Somebody it is about, as the raid has them. */
export interface Seen {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly facing: Direction;
  /** Which cell of their sheet they are, seen from this side. */
  readonly frame: (facing: Direction, step: number) => number;
}

export interface LookOptions {
  readonly place: RaidPlace;
  readonly tile: GridPosition;
  readonly whole: boolean;
  readonly hunter: Seen;
  readonly you: Seen;
  readonly partner: Seen | null;
  readonly over: () => void;
}

/** The bottom of somebody's picture, which is where they stand. */
export const footOf = ({ x, y, displayWidth, displayHeight, originX, originY }: Phaser.GameObjects.Sprite): Spot => ({ x: x + displayWidth * (0.5 - originX), y: y + displayHeight * (1 - originY) });

export const standingAs = (reader: PixelReader, { sprite, facing, frame }: Seen): Standing => ({ foot: footOf(sprite), facing, from: (side, step) => reader.inks(sprite.texture.key, frame(side, step)) });

/** The view through a hunter's eyes (`hunterEyes.ts`), over the raid as it stands. */
export function hunterLook(scene: Phaser.Scene, { place, tile, whole, hunter, you, partner, over }: LookOptions): PlayedMoment {
  const reader = new PixelReader(scene.textures);
  const about = standingAs(reader, you);
  const painter = new LookPainter({
    screen: { width: scene.scale.width, height: scene.scale.height },
    whole,
    land: raidLand(reader, place, tile, REACH),
    sky: place.light,
    hunter: standingAs(reader, hunter),
    you: about,
    partner: partner && standingAs(reader, partner),
    others: standingAbout(scene, reader, place, about.foot, REACH * TILE, [hunter.sprite, you.sprite, partner?.sprite]),
  });
  return {
    lasts: lookMs(whole),
    paint: (inks, ms, middle) => painter.paint(inks, ms, middle),
    sounds: (was, ms) => {
      if (heartBeats(whole, was, ms) > 0) {
        void audioManager.play('hunterNear');
      }
    },
    over,
  };
}
