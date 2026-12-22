import type Phaser from 'phaser';
import { drawPixelWindow } from './pixelWindow';
import { GAME_FONT } from './gameFont';
import { CAPTION_FONT_SIZE } from './screenType';
import {
  SUBJECT_GAP,
  type CaptionPlacement,
  type CaptionRequest,
  type CaptionSide,
  type Rect,
} from './labelPlacement';
import { captionSpeaks, stepsToNearest, type CaptionAudience, type CaptionSpeech } from './captionReveal';

/**
 * A caption pinned to something on the map.
 *
 * Map captions used to be `Text` objects with a `backgroundColor`, which draws a
 * hard rectangle with no frame - a second visual language beside the raid HUD's
 * windows. This is the same drawn window as the HUD, in a darker weight so world
 * annotation reads as quieter than screen furniture.
 *
 * Where it is allowed to sit is not decided here: `labelPlacement.ts` owns that
 * rule for every caption at once, and this only draws the answer. Nor is
 * whether it speaks at all: `captionReveal.ts` owns that, and a caption carries
 * the `speech` it is judged by - what kind of thing it is, and which tiles it
 * is about - rather than the scene deciding per label.
 */

export interface WorldLabelTone {
  readonly fill: number;
  readonly border: number;
  readonly ink: string;
}

/**
 * Which side of its anchor the caption prefers. Captions sit above what they
 * name, except where that would cover the thing being explained - a trainer's
 * watch runs north out of the trainer, so its caption prefers south of them.
 * A caption with nowhere clear on its preferred side is moved by
 * `placeCaptions`, so this is a preference rather than an instruction.
 */
export type WorldLabelPlacement = CaptionSide;

const PADDING_X = 3;
const PADDING_Y = 2;

/**
 * A caption's part in a group that is named together when it is on screen
 * together - see `CaptionRequest.group`.
 */
export interface WorldLabelGrouping {
  readonly group?: string;
  readonly speaksFor?: string;
}

/** Everything a caption is made of but its scene. */
export interface WorldLabelSpec {
  /**
   * The rectangle of map the named thing is drawn on. The caption is seated
   * around it and never over it.
   */
  readonly subject: Rect;
  readonly text: string;
  readonly tone: WorldLabelTone;
  readonly depth: number;
  readonly placement?: WorldLabelPlacement;
  /** What kind of thing this caption is, and which tiles - see `captionReveal.ts`. */
  readonly speech: CaptionSpeech;
  /** A caption that is one sentence said twice - see `CaptionRequest.group`. */
  readonly grouping?: WorldLabelGrouping;
}

export class WorldLabel {
  private readonly scene: Phaser.Scene;
  private readonly depth: number;
  /**
   * The drawn window and its words, made the first time the caption speaks.
   * A raid map has some 320 captions and the world is built again after every
   * fight; painting each one's text and uploading it as a texture there was a
   * fifth of coming back (6 Dec 2026), and most of them say nothing until L.
   */
  private made: { readonly frame: Phaser.GameObjects.Graphics; readonly label: Phaser.GameObjects.Text } | null = null;
  private text: string;
  private subject: Rect;
  private readonly preferred: WorldLabelPlacement;
  private speech: CaptionSpeech;
  private readonly grouping: WorldLabelGrouping;
  private tone: WorldLabelTone;
  private held: number | undefined;
  /** Whether it speaks this frame, decided by `describe()` and read by `request()`. */
  private speaking = true;
  /** Steps from the player to what it names, decided by `describe()`: the nearer name is seated first. */
  private nearness: number | undefined;

  public constructor(scene: Phaser.Scene, spec: WorldLabelSpec) {
    const { subject, text, tone, depth, placement = 'above', speech, grouping = {} } = spec;
    this.scene = scene;
    this.depth = depth;
    this.text = text;
    this.grouping = grouping;
    this.subject = subject;
    this.preferred = placement;
    this.speech = speech;
    this.tone = tone;
  }

  /**
   * An exit that has just opened is a different caption to `captionReveal.ts`:
   * an open way out calls for itself once the clock goes red, and a sealed one
   * never does.
   */
  public setOpen(open: boolean): void {
    this.speech = { ...this.speech, open };
  }

  public setText(text: string, tone: WorldLabelTone): void {
    // Asked every frame of a raid for every exit on the map, and Phaser paints
    // and uploads a text's whole texture on any `setColor`, changed or not.
    if (text === this.caption && tone === this.tone) {
      return;
    }
    this.text = text;
    this.tone = tone;
    if (!this.made) {
      return;
    }
    this.made.label.setText(text);
    this.made.label.setColor(tone.ink);
    this.draw(this.windowX, this.windowY);
  }

  /** For a caption about somebody who walks: what it names is here now. The next `seat` takes it along. */
  public moveTo(subject: Rect): void {
    this.subject = subject;
  }

  /**
   * Asks `captionReveal.ts` whether this caption speaks to this player, this
   * frame. Called once per frame before the seating, because what speaks is
   * what has to be seated.
   */
  public describe(audience: CaptionAudience): void {
    this.speaking = captionSpeaks(this.speech, audience);
    this.nearness = stepsToNearest(audience.player, this.speech.tiles);
  }

  /** What this caption asks of `placeCaptions`: what it names, its size, and whether it speaks. */
  public request(): CaptionRequest {
    // A caption that says nothing is never seated, so its size is never asked.
    const made = this.speaking ? this.make() : null;
    return {
      subject: this.subject,
      width: made ? this.windowWidth(made.label) : 0,
      height: made ? this.windowHeight(made.label) : 0,
      preferred: this.preferred,
      held: this.held,
      warns: this.speech.voice === 'warning',
      speaks: this.speaking,
      ...(this.nearness === undefined || !Number.isFinite(this.nearness) ? {} : { nearness: this.nearness }),
      ...this.grouping,
    };
  }

  /**
   * Takes the seat `placeCaptions` found for it. Called every frame, because
   * the view and the HUD both move under the caption while the player walks. A
   * caption with no clear seat is not drawn at all.
   */
  public seat(placement: CaptionPlacement): void {
    this.held = placement.visible ? placement.candidate : undefined;
    if (!placement.visible && !this.made) {
      return;
    }
    const { frame, label } = this.make();
    frame.setVisible(placement.visible);
    label.setVisible(placement.visible);
    if (placement.visible && (placement.x !== this.windowX || placement.y !== this.windowY)) {
      this.draw(placement.x, placement.y);
    }
  }

  /** The caption's words: for test mode's `describe()`. */
  public get caption(): string {
    return this.made?.label.text ?? this.text;
  }

  /** The tiles the caption is about, as it is judged for speaking. */
  public get tiles(): CaptionSpeech['tiles'] {
    return this.speech.tiles;
  }

  /** Where it is drawn in the world, while it is on show: what the way mark stands clear of. */
  public shown(): { readonly left: number; readonly top: number; readonly width: number; readonly height: number } | undefined {
    const made = this.made;
    return made?.frame.visible
      ? { left: this.windowX, top: this.windowY, width: this.windowWidth(made.label), height: this.windowHeight(made.label) }
      : undefined;
  }

  /**
   * Off the screen and out of the seating altogether, for a frame in which the
   * scene is saying one thing only. The next `seat` puts it back where it was.
   */
  public hide(): void {
    this.held = undefined;
    this.made?.frame.setVisible(false);
    this.made?.label.setVisible(false);
  }

  public destroy(): void {
    this.made?.frame.destroy();
    this.made?.label.destroy();
    this.made = null;
  }

  /** The window and its words, made now if this is the first time they are wanted. */
  private make(): { readonly frame: Phaser.GameObjects.Graphics; readonly label: Phaser.GameObjects.Text } {
    if (this.made) {
      return this.made;
    }
    const { subject } = this;
    const frame = this.scene.add.graphics().setDepth(this.depth);
    // Drawn from the top-left rather than centred: a centred caption whose text
    // is an odd number of pixels wide lands on a half pixel, and every glyph in
    // it is then resampled into a grey smear at the screen's whole-number zoom.
    const label = this.scene.add
      .text(subject.x, subject.y, this.text, {
        fontFamily: GAME_FONT,
        fontSize: CAPTION_FONT_SIZE,
        color: this.tone.ink,
        lineSpacing: 1,
      })
      .setOrigin(0, 0)
      .setDepth(this.depth + 0.0005);
    this.made = { frame, label };
    this.draw(
      Math.round(subject.x + subject.width / 2 - this.windowWidth(label) / 2),
      Math.round(
        this.preferred === 'above'
          ? subject.y - SUBJECT_GAP - this.windowHeight(label)
          : subject.y + subject.height + SUBJECT_GAP,
      ),
    );
    return this.made;
  }

  /**
   * How many screen pixels the camera draws a world pixel as: 2 in a room on a
   * phone held upright (`base/harbourZoom.ts`). A caption is the screen's writing,
   * not the room's, so it is drawn that much smaller in the world and comes out
   * its own size on the glass, every pixel of it a whole one.
   */
  private get zoom(): number {
    return this.scene.cameras?.main?.zoom ?? 1;
  }

  private get windowX(): number {
    return (this.made?.label.x ?? this.subject.x) - PADDING_X / this.zoom;
  }

  private get windowY(): number {
    return (this.made?.label.y ?? this.subject.y) - PADDING_Y / this.zoom;
  }

  /** The window's size in the world's pixels. */
  private windowWidth(label: Phaser.GameObjects.Text): number {
    return (Math.ceil(label.width) + PADDING_X * 2) / this.zoom;
  }

  private windowHeight(label: Phaser.GameObjects.Text): number {
    return (Math.ceil(label.height) + PADDING_Y * 2) / this.zoom;
  }

  private draw(x: number, y: number): void {
    const { frame, label } = this.make();
    const zoom = this.zoom;
    frame.clear();
    // Drawn in the screen's pixels and scaled down to the world's, about the world's corner.
    frame.setScale(1 / zoom);
    drawPixelWindow(
      frame,
      { x: x * zoom, y: y * zoom, width: this.windowWidth(label) * zoom, height: this.windowHeight(label) * zoom },
      { fill: this.tone.fill, border: this.tone.border },
    );
    label.setScale(1 / zoom);
    label.setPosition(x + PADDING_X / zoom, y + PADDING_Y / zoom);
  }
}
