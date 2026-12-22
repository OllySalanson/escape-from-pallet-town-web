import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { onSkipPress } from '../cutscene/skipPresses';
import type { SceneDescription } from '../dev/testDescribe';
import { FilmPlayback, type Film, type FilmPainter } from '../film/film';
import { FILMS, type FilmId, type FilmTold } from '../film/films';
import { filmSheets } from '../film/filmSheets';
import { LETTERBOX, setLine, write } from '../film/letters';
import { bar, blank, ink, type Picture } from '../film/pixels';
import { prefersReducedMotion } from '../ui/reducedMotion';

/**
 * The film player: shows one film (`film/film.ts`) and goes on to `then`.
 *
 * It holds one picture the size of the stage, has the film paint it, and puts
 * it on the screen. Everything the film is lives in its own file; everything
 * every film shares is here - the clock, its sounds, the way out, and what a
 * player who has asked for less movement is shown instead.
 */
export interface FilmSceneData<Id extends FilmId = FilmId> {
  readonly film: Id;
  /** What this film is about, for one that asks. */
  readonly told?: FilmTold<Id>;
  /** Where to go when it is over, whether it ended or was skipped. The scene is shut the moment this returns. */
  readonly then: () => void;
}

const SCREEN = 'film-screen';
const SKIP_SIZE = 12;
/** The way out is said once the first shot has been seen, and not on top of it. */
const SKIP_SHOWN_AFTER_MS = 900;
/** A machine that takes this long over a frame is asked for every other one, and keeps up with its sounds. */
const SLOW_PAINT_MS = 11;
/** More than this between two frames is a page that was not being looked at. */
const LONGEST_FRAME_MS = 250;

export class FilmScene extends Phaser.Scene {
  private showing!: FilmSceneData;
  private film!: Film<never>;
  private playback!: FilmPlayback;
  private paint!: FilmPainter;
  private screen!: Picture;
  private pixels!: ImageData;
  private texture!: Phaser.Textures.CanvasTexture;
  private image!: Phaser.GameObjects.Image;
  private skipLine!: { readonly text: string; readonly width: number };
  private handedOn = false;
  /** How long a frame takes to paint here, smoothed. */
  private paintMs = 0;
  private rested = false;

  public constructor() {
    super('film');
  }

  public init(data: FilmSceneData): void {
    this.showing = data;
    this.film = FILMS[data.film];
    this.playback = new FilmPlayback(this.film, prefersReducedMotion());
    this.handedOn = false;
    this.paintMs = 0;
    this.rested = false;
  }

  public create(): void {
    this.cameras.main.setBackgroundColor('#000000');
    const skip = 'SKIP';
    this.skipLine = { text: skip, width: setLine(skip, SKIP_SIZE).width };
    this.openFor(this.scale.width, this.scale.height);
    const relayout = () => this.openFor(this.scale.width, this.scale.height);
    this.scale.on(Phaser.Scale.Events.RESIZE, relayout);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, relayout);
      this.textures.remove(SCREEN);
    });
    onSkipPress(this, () => this.skip());
    this.show();
  }

  public update(): void {
    if (this.handedOn) {
      return;
    }
    // The time that has really gone by, and not the evened-out frame the rest
    // of the game is given: on a slow phone that one falls behind, and a film
    // twice as long as it is is twice as long in the way. A page come back to
    // from another tab goes on from where it was.
    this.playback.advance(Math.min(this.game.loop.rawDelta, LONGEST_FRAME_MS)).forEach((effect) => audioManager.play(effect));
    if (this.playback.finished) {
      this.handOn();
      return;
    }
    if (this.paintMs > SLOW_PAINT_MS && !this.rested) {
      this.rested = true;
      return;
    }
    this.rested = false;
    this.show();
  }

  /** What is playing, how far in, and how long a frame takes to paint. */
  public describeForTest(): SceneDescription {
    return { busy: 'film', film: this.showing.film, ms: Math.round(this.playback.ms), paintMs: Number(this.paintMs.toFixed(2)) };
  }

  private skip(): void {
    if (this.playback.skip()) {
      this.handOn();
    }
  }

  private handOn(): void {
    if (this.handedOn) {
      return;
    }
    this.handedOn = true;
    this.showing.then();
    if (this.scene.isActive()) {
      this.scene.stop();
    }
  }

  /** The film got ready for a stage this size, and its own picture to paint on. */
  private openFor(width: number, height: number): void {
    this.screen = blank(width, height, ink('#000000'));
    this.pixels = new ImageData(new Uint8ClampedArray(this.screen.data.buffer as ArrayBuffer), width, height);
    this.image?.destroy();
    if (this.textures.exists(SCREEN)) {
      this.textures.remove(SCREEN);
    }
    this.texture = this.textures.createCanvas(SCREEN, width, height)!;
    this.image = this.add.image(0, 0, SCREEN).setOrigin(0, 0);
    this.paint = this.film.open({ width, height, sheet: filmSheets(this.textures) }, this.showing.told as never);
  }

  private show(): void {
    const started = performance.now();
    const ms = this.playback.ms;
    this.paint(this.screen, ms);
    if (ms >= SKIP_SHOWN_AFTER_MS) {
      this.drawSkip();
    }
    const took = performance.now() - started;
    this.paintMs = this.paintMs === 0 ? took : this.paintMs * 0.9 + took * 0.1;
    this.texture.context.putImageData(this.pixels, 0, 0);
    this.texture.refresh();
  }

  /** SKIP and its arrow, in the black under the picture. */
  private drawSkip(): void {
    const { width, height } = this.screen;
    const colour = ink('#b8b0c8');
    const x = width - this.skipLine.width - 16;
    const y = height - LETTERBOX + 5;
    write(this.screen, this.skipLine.text, x, y, SKIP_SIZE, colour);
    for (let row = 0; row < 7; row += 1) {
      bar(this.screen, width - 11, y + row + 1, (row < 4 ? row : 6 - row) + 1, 1, colour);
    }
  }
}
