import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { hunterRival } from '../world/hunters';
import { NAMED_MS, type Entrance } from './entrance';
import { HUNTER_ENTRANCES, type OwnEntrance } from './hunterEntrance';
import { LookPainter, heartBeats, lookMs, type Standing } from './hunterEyes';
import { HUNTER_PLATES, plateFace } from './hunterPlate';
import type { Screen, Spot } from './landPaint';
import type { WindowLight } from '../base/homeClock';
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
  /** Who they said they would bring, out with them (`world/aceAtHeel.ts`). */
  readonly beside?: Seen | null;
  /** How much of the valley's colour has gone, in sixteenths: painted by the look itself, so whatever drains the raid's own picture is let go of as it `begins`. */
  readonly greyed?: number;
  readonly begins?: () => void;
  /** Whose eyes they are, the first time ever they see you, for one with a way in of their own (`hunterEntrance.ts`). */
  readonly first?: OwnEntrance | null;
  /** Whether a tile is ground that something could be laid on. */
  readonly open?: (x: number, y: number) => boolean;
  /** It got far enough to have been seen: until their name is up, for one who has a way in. */
  readonly seen?: () => void;
  /** It has ended, with whatever of theirs is still on the ground. */
  readonly over: (entrance: Entrance | null) => void;
}

/** The bottom of somebody's picture, which is where they stand. */
export const footOf = ({ x, y, displayWidth, displayHeight, originX, originY }: Phaser.GameObjects.Sprite): Spot => ({ x: x + displayWidth * (0.5 - originX), y: y + displayHeight * (1 - originY) });

export const standingAs = (reader: PixelReader, { sprite, facing, frame }: Seen): Standing => ({ foot: footOf(sprite), facing, from: (side, step) => reader.inks(sprite.texture.key, frame(side, step)) });

function entranceOf(reader: PixelReader, screen: Screen, light: WindowLight, who: OwnEntrance, hunter: Spot, you: Spot, open: (x: number, y: number) => boolean): Entrance | null {
  const plate = HUNTER_PLATES[who];
  const face = plateFace(reader, who);
  return plate && face ? HUNTER_ENTRANCES[who]({ screen, light, name: hunterRival(who).name, face, plate, hunter, you, open }) : null;
}

/** The view through a hunter's eyes (`hunterEyes.ts`), over the raid as it stands. */
export function hunterLook(scene: Phaser.Scene, { place, tile, whole, hunter, you, partner, beside, greyed, begins, first, open, seen, over }: LookOptions): PlayedMoment {
  const reader = new PixelReader(scene.textures);
  const about = standingAs(reader, you);
  const them = standingAs(reader, hunter);
  const screen = { width: scene.scale.width, height: scene.scale.height };
  const entrance = first ? entranceOf(reader, screen, place.light, first, them.foot, about.foot, open ?? (() => true)) : null;
  const painter = new LookPainter({
    screen,
    whole,
    entrance,
    land: raidLand(reader, place, tile, REACH),
    sky: place.light,
    hunter: them,
    you: about,
    partner: partner && standingAs(reader, partner),
    beside: beside && standingAs(reader, beside),
    greyed,
    others: standingAbout(scene, reader, place, about.foot, REACH * TILE, [hunter.sprite, you.sprite, partner?.sprite, beside?.sprite]),
  });
  return {
    lasts: lookMs(whole),
    seenAtMs: entrance ? NAMED_MS : undefined,
    seen,
    paint: (inks, ms, middle) => {
      begins?.();
      painter.paint(inks, ms, middle);
    },
    sounds: (was, ms) => {
      if (entrance) {
        entrance.sounds.filter(([at]) => was < at && ms >= at).forEach(([, sound]) => void audioManager.play(sound));
      } else if (heartBeats(whole, was, ms) > 0) {
        void audioManager.play('heartbeat');
      }
    },
    over: () => over(entrance),
  };
}
