import type Phaser from 'phaser';
import { ballPreviewLines } from '../base/starterTable';
import type { PokemonBase } from '../pokemon';
import { drawPixelWindow, WINDOW_PAPER, WINDOW_INK } from './pixelWindow';
import { GAME_FONT } from './gameFont';
import { CHIP_FONT_SIZE, DIALOG_FONT_SIZE } from './screenType';

const PADDING = 6;
const PICTURE = 64;
/** Between the picture and its words. */
const GAP = 6;
/** Under the dialogue box and the question, over everything in the room. */
const DEPTH = 950;

/** Where the window stands: as wide as the dialogue box, this far down from the top. */
export interface StarterPreviewSeat {
  readonly width: number;
  readonly top: number;
}

/**
 * What is in the ball being looked at: FireRed shows the Pokémon's picture in a
 * window over the scene as it asks (`showmonpic`), and this is that window, with
 * the three lines the old starter card said beside the picture. It stands across
 * the top of the screen as wide as the dialogue box along its foot and centred
 * over it, so the two frame the rail between them edge for edge. Standing in the
 * top-left corner with its words under the picture, it was a tall white card far
 * from the ball, and its narrow column broke the note mid-phrase ("The quickest:
 * often / hits first"; the first session's look, 7 Dec 2026). Screen furniture:
 * it holds still while the room moves under it, and it decides nothing.
 */
export class StarterPreview {
  private readonly container: Phaser.GameObjects.Container;
  private readonly frame: Phaser.GameObjects.Graphics;
  private readonly picture: Phaser.GameObjects.Image;
  private readonly name: Phaser.GameObjects.Text;
  private readonly lines: Phaser.GameObjects.Text;
  public shown: PokemonBase | null = null;
  /** How tall the window is drawn for what it shows. */
  public height = 0;

  private readonly seat: StarterPreviewSeat;

  public constructor(scene: Phaser.Scene, seat: StarterPreviewSeat) {
    this.seat = seat;
    const wordsLeft = PADDING + PICTURE + GAP;
    this.frame = scene.add.graphics();
    this.picture = scene.add.image(PADDING, PADDING, '__DEFAULT').setOrigin(0, 0);
    this.name = scene.add.text(wordsLeft, 0, '', { fontFamily: GAME_FONT, fontSize: DIALOG_FONT_SIZE, color: WINDOW_INK });
    this.lines = scene.add.text(wordsLeft, 0, '', {
      fontFamily: GAME_FONT,
      fontSize: CHIP_FONT_SIZE,
      color: WINDOW_INK,
      wordWrap: { width: seat.width - wordsLeft - PADDING },
    });
    this.container = scene.add
      .container(0, seat.top, [this.frame, this.picture, this.name, this.lines])
      .setDepth(DEPTH)
      .setScrollFactor(0, 0, true)
      .setVisible(false);
    this.place(scene.scale.width);
  }

  /** Centred over the dialogue box, on a whole pixel, on a stage this wide. */
  public place(stageWidth: number): void {
    this.container.setX(Math.round((stageWidth - this.seat.width) / 2));
  }

  /** Shows this species, or nothing; drawn again only when that changes. */
  public show(species: PokemonBase | null): void {
    if (species === this.shown) {
      return;
    }
    this.shown = species;
    this.container.setVisible(species !== null);
    if (!species) {
      return;
    }
    this.picture.setTexture(`pokemon-front-${species.dexId}`);
    this.name.setText(species.name.toUpperCase());
    const fits = (line: string): boolean => this.lines.getWrappedText(line).length <= 1;
    this.lines.setText(ballPreviewLines(species, fits).join('\n'));
    // The words stand level with the picture's middle, and the window is as
    // tall as the taller of the two.
    const nameHeight = Math.ceil(this.name.height);
    const words = nameHeight + Math.ceil(this.lines.height);
    const inner = Math.max(PICTURE, words);
    const wordsTop = PADDING + Math.floor((inner - words) / 2);
    this.name.setY(wordsTop);
    this.lines.setY(wordsTop + nameHeight);
    this.picture.setY(PADDING + Math.floor((inner - PICTURE) / 2));
    this.height = inner + PADDING * 2;
    this.frame.clear();
    drawPixelWindow(this.frame, { x: 0, y: 0, width: this.seat.width, height: this.height }, { fill: WINDOW_PAPER });
  }

  public destroy(): void {
    this.container.destroy();
  }
}
