import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { JUMP_CLOUD_TEXTURE, cloudSheet } from '../base/cloudSheet';
import { partnerFrame } from '../base/partner';
import type { GridPosition } from '../movement/gridMovement';
import { getIdleFrame } from '../playerFrames';
import { SaveManager } from '../save/SaveManager';
import type { ExtractionSceneData } from '../scenes/ExtractionScene';
import { WORLD_ICONS, iconTextureKey } from '../ui/icons';
import { ensureTexture } from '../ui/paintedTexture';
import type { Spot } from './landPaint';
import { PixelReader } from './pixelReader';
import { drawnOut, raidLand, type OutThere, type RaidPlace } from './raidLand';
import { RaidMoment } from './raidMoment';
import type { Faller } from './theDive';
import { RisePainter, WHOLE_RISES, riseTimes } from './theRise';

/** How much of the map is stood up, in tiles each way: the dive's own, since it ends as high as that begins. */
export const RISE_REACH = 40;
/** A press sooner than this is the one that read the fight's last line. */
const DEAF_MS = 220;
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
  readonly others: readonly OutThere[];
}

export interface RiseOptions {
  readonly depth: number;
  /** Whether what they found lies where they fell, for the next raid. */
  readonly left: boolean;
  readonly dark: boolean;
  /** How much of the raid's colour had gone as it ended, in sixteenths (`feel/lastSeconds.ts`). */
  readonly greyed?: number;
  /** The icons of what THE LOCKER kept. */
  readonly kept: readonly string[];
  /** Goes on to the losing card, which stands in the last picture of it (`ExtractionSceneData`), or on wood when there is none. */
  readonly leaves: (handed: Pick<ExtractionSceneData, 'place' | 'watched'>) => unknown;
}

/** The rise (`theRise.ts`) from the place a raid was lost in, over whichever scene lost it. */
export function goUp(
  scene: Phaser.Scene,
  { place, tile, middle, you, partner, cap, others }: WayUp,
  { depth, left, dark, greyed = 0, kept, leaves }: RiseOptions,
): RaidMoment {
  const saves = new SaveManager();
  const whole = left && (saves.load()?.raidProgress.momentsSeen?.rise ?? 0) < WHOLE_RISES;
  if (whole) {
    saves.sawMoment('rise', WHOLE_RISES);
  }
  ensureTexture(scene, JUMP_CLOUD_TEXTURE, cloudSheet);
  const reader = new PixelReader(scene.textures);
  const steps = (key: string): Faller['from'] => (facing, step) => reader.inks(key, partnerFrame(facing, step === 0 ? 0 : 1));
  const painter = new RisePainter({
    screen: { width: scene.scale.width, height: scene.scale.height },
    whole,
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
  const { lasts, lifts, shuts } = riseTimes(whole);
  const reached = (at: number, was: number, ms: number): boolean => was < at && ms >= at;
  return new RaidMoment(scene, depth, {
    lasts,
    deafMs: DEAF_MS,
    paint: (inks, ms) => painter.paint(inks, ms),
    sounds: (was, ms) => {
      if (reached(lifts[0], was, ms)) {
        audioManager.play('liftedAway');
      }
      if (left && reached((shuts[0] + shuts[1]) / 2, was, ms)) {
        audioManager.play('leftShining');
      }
    },
    leaves: (last, cutShort) => leaves(last ? { place: last, watched: !cutShort } : {}),
  });
}
