import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { filmIsReady, filmSheets } from '../film/filmSheets';
import { PIKACHU_SHEET, RING_SHEETS, pikachuRiding, ringLoad } from '../film/loot';
import type { GridPosition } from '../movement/gridMovement';
import { footOf, standingAs, type Seen } from './hunterLook';
import { PixelReader } from './pixelReader';
import { raidLand, standingAbout, type RaidPlace } from './raidLand';
import type { PlayedMoment } from './raidMoment';
import { ShipPainter, shipMs } from './shipOver';

/** How much of the map is stood up, in tiles each way. */
const REACH = 32;
const TILE = 16;
/** The streets' small stuff on the ring, between the things that matter. */
const STREWN = 16;

export interface ShipOptions {
  readonly place: RaidPlace;
  readonly tile: GridPosition;
  readonly whole: boolean;
  readonly you: Seen;
  readonly partner: Seen | null;
  /** How many of the town's places have come home. */
  readonly home: number;
}

/** TEAM PLANET's ship going over the raid as it stands (`shipOver.ts`), or null while a picture of what is on it is still on its way. */
export function shipOverRaid(scene: Phaser.Scene, { place, tile, whole, you, partner, home }: ShipOptions): PlayedMoment | null {
  if (!filmIsReady(scene.textures, [...RING_SHEETS, PIKACHU_SHEET])) {
    return null;
  }
  const reader = new PixelReader(scene.textures);
  const sheet = filmSheets(scene.textures);
  const painter = new ShipPainter({
    screen: { width: scene.scale.width, height: scene.scale.height },
    whole,
    land: raidLand(reader, place, tile, REACH),
    sky: place.light,
    you: standingAs(reader, you),
    partner: partner && standingAs(reader, partner),
    others: standingAbout(scene, reader, place, footOf(you.sprite), REACH * TILE, [you.sprite, partner?.sprite]),
    riding: [...ringLoad(sheet, 1, STREWN), pikachuRiding(sheet)],
    home,
  });
  let heard = false;
  return {
    lasts: shipMs(whole),
    // By half way all of it is over them.
    seenAtMs: shipMs(whole) / 2,
    paint: (inks, ms, middle) => painter.paint(inks, ms, middle),
    sounds: () => {
      if (!heard) {
        heard = true;
        audioManager.play('planetLooms');
      }
    },
  };
}
