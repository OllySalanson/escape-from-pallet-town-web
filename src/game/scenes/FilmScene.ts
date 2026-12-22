import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { onSkipPress } from '../cutscene/skipPresses';
import type { SceneDescription } from '../dev/testDescribe';
import { FilmPlayback, musicAt, type Film, type FilmMusic, type FilmPainter } from '../film/film';
import { FILMS, type FilmId, type FilmTold } from '../film/films';
import { filmIsReady, filmSheets } from '../film/filmSheets';
import { LETTERBOX, setLine, speakBig, write } from '../film/letters';
import { bar, blank, ink, type Picture } from '../film/pixels';
import { prefersReducedMotion } from '../ui/reducedMotion';
import { speaksBig } from '../ui/speechBox';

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
  /**
   * Where to go when it is over, whether it ended or was skipped: handed the
   * film's own scene, to start the next one from or to stop. Its last picture
   * stands until one or the other has happened.
   */
  readonly then: (film: Phaser.Scene) => void;
}

const SCREEN = 'film-screen';
const SKIP_SIZE = 12;
/** More than this between two frames is a page that was not being looked at. */
const LONGEST_FRAME_MS = 250;
/**
 * The first frames carry the time it took to get the film ready, which is none
 * of it: one that opens on a blow had the blow go by unseen.
 */
const OPENING_FRAMES = 2;
const OPENING_FRAME_MS = 20;

export class FilmScene extends Phaser.Scene {
  private showing!: FilmSceneData;
  private film!: Film<never>;
  private playback!: FilmPlayback;
  private paint!: FilmPainter;
  private music: readonly FilmMusic[] = [];
  private playing: FilmMusic | undefined;
  private screen!: Picture;
  private pixels!: ImageData;
  private texture!: Phaser.Textures.CanvasTexture;
  private image!: Phaser.GameObjects.Image;
  private skipLine!: { readonly text: string; readonly width: number };
  private handedOn = false;
  private frames = 0;
  /** How long a frame takes to paint here, smoothed. */
  private paintMs = 0;

  public constructor() {
    super('film');
  }

  public init(data: FilmSceneData): void {
    this.showing = data;
    this.film = FILMS[data.film];
    this.playback = new FilmPlayback(this.film, prefersReducedMotion(), this.film.cut?.(data.told as never));
    this.handedOn = false;
    this.frames = 0;
    this.paintMs = 0;
    this.music = this.film.music?.(data.told as never) ?? [];
    this.playing = undefined;
  }

  public create(): void {
    this.cameras.main.setBackgroundColor('#000000');
    // A picture still on its way is never waited for: the game goes on as if there were no film.
    if (!filmIsReady(this.textures, this.film.needs)) {
      this.handOn();
      return;
    }
    const skip = 'SKIP';
    this.skipLine = { text: skip, width: setLine(skip, SKIP_SIZE).width };
    this.openFor(this.scale.width, this.scale.height);
    const relayout = () => this.openFor(this.scale.width, this.scale.height);
    this.scale.on(Phaser.Scale.Events.RESIZE, relayout);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, relayout);
      this.textures.remove(SCREEN);
    });
    void audioManager.loadCries(this.film.sounds.flatMap(({ species }) => species ?? []));
    this.music.forEach(({ theme, state }) => theme && void audioManager.prepareTheme(theme, state));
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
    this.frames += 1;
    const longest = this.frames <= OPENING_FRAMES ? OPENING_FRAME_MS : LONGEST_FRAME_MS;
    this.playback.advance(Math.min(this.game.loop.rawDelta, longest)).forEach(({ effect, species }) => audioManager.play(effect, { species }));
    if (this.playback.finished) {
      this.handOn();
      return;
    }
    this.playTheMusic();
    this.show();
  }

  /** The tune of the moment on the screen, if this film has one of its own for it. */
  private playTheMusic(): void {
    const now = musicAt(this.music, this.playback.ms);
    if (now === this.playing) {
      return;
    }
    this.playing = now;
    if (now?.theme) {
      void audioManager.startTheme(now.theme, now.state);
    } else {
      audioManager.stopTheme();
    }
  }

  /** What is playing, how far in, and how long a frame takes to paint. */
  public describeForTest(): SceneDescription {
    return { busy: 'film', film: this.showing.film, ms: Math.round(this.playback.ms), skippable: this.playback.skippable, paintMs: Number(this.paintMs.toFixed(2)) };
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
    this.showing.then(this);
  }

  /** The film got ready for a stage this size, and its own picture to paint on. */
  private openFor(width: number, height: number): void {
    speakBig(speaksBig(this.scale.zoom));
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
    this.paint(this.screen, this.playback.ms);
    if (this.playback.skippable) {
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
