import type Phaser from 'phaser';
import { AGATHA_STANDS, AgathaStanding, STANDS_X as AGATHA_STANDS_X } from '../feel/agathaStands';
import { BLUE_WATCHES, BlueWatching, STANDS_X as BLUE_STANDS_X } from '../feel/blueWatches';
import { BRUNO_SITS, BrunoSitting, STANDS_X as BRUNO_SITS_X } from '../feel/brunoSits';
import type { FightTurns } from '../feel/fightTurns';
import { LANCE_WAITS, LanceWaiting, STANDS_X as LANCE_STANDS_X } from '../feel/lanceWaits';
import { LORELEI_FREEZES, LoreleiFreezing, STANDS_X as LORELEI_STANDS_X } from '../feel/loreleiFreezes';
import { RUFUS_REFUSES, RufusRefusing, STANDS_X as RUFUS_STANDS_X } from '../feel/rufusRefuses';
import { AGATHA_SHADOW_SHEET, AgathaStands } from './AgathaStands';
import { BLUE_WATCHING_SHEET, BlueWatches } from './BlueWatches';
import { BRUNO_UNMOVED_SHEET, BrunoSits } from './BrunoSits';
import type { HunterInFight, HunterSays } from './hunterInFight';
import { LANCE_SHEET, LanceWaits } from './LanceWaits';
import { LORELEI_FREEZING_SHEET, LoreleiFreezes } from './LoreleiFreezes';
import { RUFUS_SHEET, RufusRefuses } from './RufusRefuses';

interface Stays {
  readonly stays: boolean;
  /** The pictures of them, without which they go as every other trainer does. */
  readonly sheet: string;
  /** Where they stand, behind their Pokemon. */
  readonly x: number;
  readonly says: HunterSays;
  /** `stands` is how the fight is as they do, and `nearly` that it is nearly done already: a fight come back to. */
  takesTheirPlace(scene: Phaser.Scene, stands: FightTurns['stands'], still: boolean, nearly: boolean): HunterInFight;
}

/**
 * The hunters who stay on the field for their own fight, and one sore loser, by their picture. Each is a
 * rule in `feel/` and a drawing of it in `ui/`, and a row here is all that puts them in
 * a fight.
 */
export const WHO_STAYS: Readonly<Partial<Record<string, Stays>>> = {
  blue: {
    stays: BLUE_WATCHES,
    sheet: BLUE_WATCHING_SHEET.key,
    x: BLUE_STANDS_X,
    says: { ahead: 'blueLooksUp', nearly: 'blueFumbles', last: 'blueDrops' },
    takesTheirPlace: (scene, stands, still) => new BlueWatches(scene, new BlueWatching(stands, still)),
  },
  lorelei: {
    stays: LORELEI_FREEZES,
    sheet: LORELEI_FREEZING_SHEET.key,
    x: LORELEI_STANDS_X,
    says: { ahead: 'loreleiShivers', nearly: 'loreleiAbout', last: 'loreleiSneezes' },
    takesTheirPlace: (scene, stands, still) => new LoreleiFreezes(scene, new LoreleiFreezing(stands, still), still),
  },
  bruno: {
    stays: BRUNO_SITS,
    sheet: BRUNO_UNMOVED_SHEET.key,
    x: BRUNO_SITS_X,
    says: { ahead: 'brunoLooks', nearly: 'brunoThumps', last: 'brunoMoved' },
    takesTheirPlace: (scene, stands, still, nearly) => new BrunoSits(scene, new BrunoSitting(stands, still, nearly)),
  },
  agatha: {
    stays: AGATHA_STANDS,
    sheet: AGATHA_SHADOW_SHEET.key,
    x: AGATHA_STANDS_X,
    says: { ahead: 'agathaCaughtOut', nearly: 'agathaHides', last: 'agathaStartled' },
    takesTheirPlace: (scene, stands, still, nearly) => new AgathaStands(scene, new AgathaStanding(stands, still, nearly)),
  },
  lance: {
    stays: LANCE_WAITS,
    sheet: LANCE_SHEET.key,
    x: LANCE_STANDS_X,
    says: { ahead: 'lanceLower', nearly: 'lanceOver', last: 'lanceTurns' },
    takesTheirPlace: (scene, stands, still, nearly) => new LanceWaits(scene, new LanceWaiting(stands, still, nearly)),
  },
  rufus: {
    stays: RUFUS_REFUSES,
    sheet: RUFUS_SHEET.key,
    x: RUFUS_STANDS_X,
    says: { last: 'crowdRoar' },
    takesTheirPlace: (scene, _stands, still) => new RufusRefuses(scene, new RufusRefusing(still)),
  },
};
