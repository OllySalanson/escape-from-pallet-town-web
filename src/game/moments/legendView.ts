import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { GridPosition } from '../movement/gridMovement';
import { pokemonTextureKey } from '../pokemon/pokemonSprites';
import { getSpeciesById } from '../pokemon/species';
import type { OmenBird } from '../world/omens';
import { footOf, standingAs, type Seen } from './hunterLook';
import { LegendPainter, legendLandsAt, legendMs } from './legendLands';
import { PixelReader } from './pixelReader';
import { raidLand, standingAbout, type RaidPlace } from './raidLand';
import type { PlayedMoment } from './raidMoment';

/** How much of the map is stood up, in tiles each way. */
const REACH = 28;
const TILE = 16;

export interface LegendOptions {
  readonly place: RaidPlace;
  readonly tile: GridPosition;
  readonly whole: boolean;
  readonly you: Seen;
  readonly partner: Seen | null;
  readonly bird: OmenBird;
  /** The bird on its perch, as the map draws it. */
  readonly figure: Phaser.GameObjects.Sprite;
  /** It has landed, however the moment ended. */
  readonly over: () => void;
}

/** A legendary bird landing on its perch, over the raid as it stands (`legendLands.ts`), or null with no picture of it to be had. */
export function legendLanding(scene: Phaser.Scene, { place, tile, whole, you, partner, bird, figure, over }: LegendOptions): PlayedMoment | null {
  const dexId = getSpeciesById(bird)?.dexId;
  const reader = new PixelReader(scene.textures);
  const picture = dexId === undefined ? null : reader.inks(pokemonTextureKey('front', dexId));
  if (dexId === undefined || !picture) {
    return null;
  }
  const painter = new LegendPainter({
    screen: { width: scene.scale.width, height: scene.scale.height },
    whole,
    land: raidLand(reader, place, tile, REACH),
    sky: place.light,
    you: standingAs(reader, you),
    partner: partner && standingAs(reader, partner),
    others: standingAbout(scene, reader, place, footOf(you.sprite), REACH * TILE, [you.sprite, partner?.sprite, figure]),
    bird,
    picture,
    perch: footOf(figure),
  });
  let heard = false;
  return {
    lasts: legendMs(whole),
    seenAtMs: legendLandsAt(whole),
    paint: (inks, ms, middle) => painter.paint(inks, ms, middle),
    sounds: (was, ms) => {
      if (!heard) {
        heard = true;
        audioManager.play('cry', { species: dexId });
      }
      if (was < legendLandsAt(whole) && ms >= legendLandsAt(whole)) {
        audioManager.play('landThud');
      }
    },
    over,
  };
}
