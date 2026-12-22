import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { JUMP_CLOUD_TEXTURE, cloudSheet } from '../base/cloudSheet';
import { partnerFrame } from '../base/partner';
import type { GridPosition } from '../movement/gridMovement';
import { getIdleFrame } from '../playerFrames';
import { WORLD_ICONS, iconTextureKey } from '../ui/icons';
import { ensureTexture } from '../ui/paintedTexture';
import type { Spot } from './landPaint';
import { PixelReader } from './pixelReader';
import { drawnOut, raidLand, type OutThere, type RaidPlace } from './raidLand';
import { RaidMoment } from './raidMoment';
import type { Faller } from './theDive';
import { RisePainter, riseTimes } from './theRise';

/** How much of the map is stood up, in tiles each way: the dive's own, since it ends as high as that begins. */
export const RISE_REACH = 40;
/** As many of the things THE LOCKER kept as go round them without a crowd. */
const MOST_KEPT = 3;

/** The place a raid is in, and who of theirs is out in it: what the world hands a fight, so that losing it can be seen from there. */
export interface WayUp {
  readonly place: RaidPlace;
  readonly tile: GridPosition;
  /** The point of the map in the middle of the raid's screen. */
  readonly middle: Spot;
  readonly you: { readonly sheet: string; readonly foot: Spot };
  readonly partner: { readonly sheet: string; readonly foot: Spot } | null;
  /** The sheet of whoever is safe on their cap. */
  readonly cap: string | null;
  /** How much of the raid's colour had gone by then, in sixteenths (`feel/lastSeconds.ts`). */
  readonly greyed: number;
  readonly others: readonly OutThere[];
}

export interface RiseOptions {
  readonly depth: number;
  /** Whether what they found lies where they fell, for the next raid. */
  readonly left: boolean;
  readonly dark: boolean;
  /** The icons of what THE LOCKER kept. */
  readonly kept: readonly string[];
  /** Goes on to the losing card. */
  readonly leaves: () => void;
}

/** The rise (`theRise.ts`) from the place a raid was lost in, over whichever scene lost it. */
export function goUp(
  scene: Phaser.Scene,
  { place, tile, middle, you, partner, cap, greyed, others }: WayUp,
  { depth, left, dark, kept, leaves }: RiseOptions,
): RaidMoment {
  ensureTexture(scene, JUMP_CLOUD_TEXTURE, cloudSheet);
  const reader = new PixelReader(scene.textures);
  const steps = (key: string): Faller['from'] => (facing, step) => reader.inks(key, partnerFrame(facing, step === 0 ? 0 : 1));
  const painter = new RisePainter({
    screen: { width: scene.scale.width, height: scene.scale.height },
    dark,
    greyed,
    land: raidLand(reader, place, tile, RISE_REACH),
    sky: place.light,
    cloud: reader.inks(JUMP_CLOUD_TEXTURE),
    middle,
    you: { foot: you.foot, from: (facing) => reader.inks(you.sheet, getIdleFrame(facing)) },
    partner: partner && { foot: partner.foot, from: steps(partner.sheet) },
    cap: cap === null ? null : steps(cap),
    kept: kept.slice(0, MOST_KEPT).flatMap((icon) => reader.inks(iconTextureKey(icon)) ?? []),
    bag: left ? reader.inks(iconTextureKey(WORLD_ICONS.trainerBag)) : null,
    others: drawnOut(reader, others),
  });
  const { lasts, lifts, shuts } = riseTimes(dark);
  const reached = (at: number, was: number, ms: number): boolean => was < at && ms >= at;
  return new RaidMoment(scene, depth, {
    lasts,
    paint: (inks, ms) => painter.paint(inks, ms),
    sounds: (was, ms) => {
      if (reached(lifts[0], was, ms)) {
        audioManager.play('liftedAway');
      }
      if (left && reached((shuts[0] + shuts[1]) / 2, was, ms)) {
        audioManager.play('leftShining');
      }
    },
    leaves,
  });
}
