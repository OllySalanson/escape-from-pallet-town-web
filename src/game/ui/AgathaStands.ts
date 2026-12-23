import type Phaser from 'phaser';
import { trainerFrontPicTextureKey } from '../pokemon/battle/trainerFrontPics';
import { CELLS, type AgathaStanding } from '../feel/agathaStands';
import type { FightTurn } from '../feel/fightTurns';
import type { HunterInFight, HunterStands } from './hunterInFight';

/** Every picture of her shadow (`scripts/draw-agatha-shadow.mjs`): she is as she always is. */
export const AGATHA_SHADOW_SHEET = { key: 'agatha-shadow', path: 'assets/trainers/agatha-shadow.png', width: 96, height: 64 } as const;

/** Over the field, and lit when it goes dark for the last blow (1.9), under her, and behind every Pokemon (2) and so under every plate. */
const SHADOW_DEPTH = 1.91;
const HER_DEPTH = 1.92;
/** Where its foot is in its picture: hers starts from under her feet and lies away from them; the rest of it sits or stands on its own. */
const FEET = { hers: [84, 9], sits: [48, 54], stands: [48, 60] } as const;
const footOf = (cell: number): readonly [number, number] => (cell <= CELLS.wakes ? FEET.hers : cell <= CELLS.worries ? FEET.sits : FEET.stands);

/**
 * Draws AGATHA and her shadow through her fight (`feel/agathaStands.ts` says what it is
 * up to), on the time her scene hands it.
 */
export class AgathaStands implements HunterInFight {
  private readonly standing: AgathaStanding;
  private readonly her: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, standing: AgathaStanding) {
    this.standing = standing;
    this.shadow = scene.add.image(0, 0, AGATHA_SHADOW_SHEET.key, 0).setDepth(SHADOW_DEPTH).setVisible(false);
    this.her = scene.add.image(0, 0, trainerFrontPicTextureKey('agatha')).setDepth(HER_DEPTH).setVisible(false);
  }

  public update(deltaMs: number, { x, y, scale, spots }: HunterStands): void {
    this.standing.update(deltaMs);
    this.her.setScale(scale).setPosition(x, y).setVisible(true);
    const { shadow } = this.standing.seen(spots);
    this.shadow.setVisible(shadow !== null);
    if (shadow) {
      const [footX, footY] = footOf(shadow.cell);
      this.shadow.setFrame(shadow.cell).setOrigin(footX / AGATHA_SHADOW_SHEET.width, footY / AGATHA_SHADOW_SHEET.height)
        .setScale(scale).setPosition(shadow.x, shadow.y - Math.round(shadow.hop * scale));
    }
  }

  public turned(turn: FightTurn): void {
    this.standing.turned(turn);
  }

  public aims(lands: number): void {
    this.standing.aims(lands);
  }

  public struck(): void {
    this.standing.struck();
  }

  public answers(): void {
    this.standing.shoos();
  }
}
