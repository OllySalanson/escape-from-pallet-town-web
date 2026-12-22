import type Phaser from 'phaser';
import type { CompassPicture } from '../world/raidCompass';
import { characterDesignTextureKey, getCharacterDesign } from '../world/characterDesigns';
import { GAME_FONT } from './gameFont';
import { ICON_SIZE, iconTextureKey } from './icons';
import type { Rect } from './labelPlacement';
import { WIRELESS_PIN_SIZE, paintWirelessPin } from './oakWirelessArt';
import { WINDOW_INK, WINDOW_PAPER, drawFramedWindow, toCssColor } from './pixelWindow';
import { WIRELESS_WORDS_WIDTH, oakSpeaksBig, wirelessLaidOut } from './oakWirelessWords';
import { BIG_SPEECH, speaksBig } from './speechBox';
import { CHIP_FONT_SIZE, DIALOG_FONT_SIZE } from './screenType';

/**
 * Oak calling, and what he says when he is answered, with the raid going on
 * all the while.
 *
 * His key beside the game lit gold when he had news (`objectives/oakRings.ts`)
 * and nothing said why, and answering it brought up the whole wireless, which
 * stops the walk: of two new players on a phone one shut it and never touched
 * it again, and the other found it a minute late and loved it (22 Dec 2026).
 * So Oak himself comes up now. His face, on the plate it is on when he calls
 * at the first catch (`ui/callerPlate.ts`), rises in the corner over the
 * player's thumb, shakes as it rings and goes down again: no word, no box, and
 * nothing at all while he has no news. Answered, the plate opens out into the
 * one line he had to say, and goes on its own once it has been read. Nobody
 * stands still for any of it.
 *
 * Every move is whole pixels and a pure function of how long it has been up,
 * so the rule is tested without Phaser and the class only draws it. With
 * reduced motion asked for the plate is simply there, and simply gone.
 */

/** The face is his figure's sixteen pixels from the row above his hair, drawn twice its size - the caller's plate's own. */
const FACE = 16;
const FACE_SCALE = 2;
const INSET = 3;
export const OAK_CALL_SIZE = FACE * FACE_SCALE + INSET * 2;
/** How far in from the screen's bottom-left corner it stands: the raid's chips' own margin. */
export const OAK_CALL_MARGIN = 4;

/** Coming up, and going down again. */
export const OAK_CALL_RISE_MS = 160;
export const OAK_CALL_SINK_MS = 140;
/** The shake as it rings, as long as the key's (`OAK_RING_SHAKE_MS`): a pixel either way. */
export const OAK_CALL_SHAKE_MS = 1_200;
const SHAKE_STEP_MS = 50;
/** Then it is still but for a nod every so often, and goes down after this long; the key keeps his face till he is answered. */
export const OAK_CALL_STAYS_MS = 9_000;
export const OAK_CALL_NOD_EVERY_MS = 2_600;
const NOD_STEP_MS = 110;
/** The plate opening out into his line. */
export const OAK_CALL_OPEN_MS = 120;
/** His line stays up for a slow reader's pace, and never so short that a glance down misses it. */
const READ_LEAST_MS = 3_600;
const READ_EACH_LETTER_MS = 75;

export interface OakCallPose {
  /** Pixels down from its seat; `below` is all the way under the screen's edge. */
  readonly dy: number;
  /** Pixels across, while it shakes. */
  readonly dx: number;
  /** How many of the ring's arcs stand off the plate: none while he is still, so he is a face and not a bell. */
  readonly arcs: 0 | 1 | 2;
}

/** How long Oak's line stays up. */
export function oakLineStaysMs(say: string): number {
  return Math.max(READ_LEAST_MS, 1_200 + say.length * READ_EACH_LETTER_MS);
}

/** How far down it is, coming up over `RISE` and going down after `stays`. */
function sunkAt(ms: number, stays: number, below: number): number {
  if (ms < OAK_CALL_RISE_MS) {
    const left = 1 - ms / OAK_CALL_RISE_MS;
    return Math.round(below * left * left);
  }
  if (ms > stays) {
    return Math.min(below, Math.round(below * ((ms - stays) / OAK_CALL_SINK_MS)));
  }
  return 0;
}

/** Where his plate stands `ms` after it began to ring, or null once it has gone down. */
export function oakRingPose(ms: number, below: number, still = false): OakCallPose | null {
  if (ms >= OAK_CALL_STAYS_MS + (still ? 0 : OAK_CALL_SINK_MS)) {
    return null;
  }
  if (still) {
    return { dy: 0, dx: 0, arcs: 2 };
  }
  const dy = sunkAt(ms, OAK_CALL_STAYS_MS, below);
  const ringing = ms - OAK_CALL_RISE_MS;
  if (ringing < 0 || ms > OAK_CALL_STAYS_MS) {
    return { dy, dx: 0, arcs: 0 };
  }
  if (ringing < OAK_CALL_SHAKE_MS) {
    const step = Math.floor(ringing / SHAKE_STEP_MS);
    return { dy, dx: step % 2 === 0 ? 1 : -1, arcs: Math.floor(step / 3) % 2 === 0 ? 1 : 2 };
  }
  // Two quick nods, and still again.
  const nod = Math.floor(((ringing - OAK_CALL_SHAKE_MS) % OAK_CALL_NOD_EVERY_MS) / NOD_STEP_MS) - Math.floor((OAK_CALL_NOD_EVERY_MS * 0.6) / NOD_STEP_MS);
  return { dy: nod === 0 || nod === 2 ? -2 : 0, dx: 0, arcs: nod >= 0 && nod <= 3 ? 2 : 0 };
}

/** Where his line's window stands `ms` after he was answered, and how far open it is, 0 to 1; null once it has gone. */
export function oakLinePose(
  ms: number,
  stays: number,
  below: number,
  /** The plate was already up, ringing: it opens where it stands. */
  wasUp: boolean,
  still = false,
): { readonly dy: number; readonly open: number } | null {
  if (ms >= stays + (still ? 0 : OAK_CALL_SINK_MS)) {
    return null;
  }
  if (still) {
    return { dy: 0, open: 1 };
  }
  const dy = sunkAt(wasUp ? Math.max(ms, OAK_CALL_RISE_MS) : ms, stays, below);
  const opening = wasUp ? ms : ms - OAK_CALL_RISE_MS;
  return { dy, open: Math.max(0, Math.min(1, opening / OAK_CALL_OPEN_MS)) };
}

/** What Oak says when he is answered. */
export interface OakLine {
  /** Whose or what's it is, as the wireless heads it - A HUNTER, WAY HOME; none for the player's own. */
  readonly name?: string;
  readonly tone?: 'red' | 'green';
  readonly picture: CompassPicture;
  /** His line, as he says it: `OakCall` lays it out in its rows. */
  readonly say: string;
}

/** The key's own gold (`style.css`, `.is-ringing`), so the plate and the key that answers it are one thing. */
const GOLD = 0xffc823;
const INK = 0x171717;
const NAME_INKS = { red: 0xb0201c, green: 0x1f8a3c } as const;
const WORDS_GAP = 3;
const PAD_RIGHT = 6;
const PICTURE_GAP = 3;
/** Over the raid's chips, under every box and screen. */
const DEPTH = 101;

export class OakCall {
  private readonly scene: Phaser.Scene;
  private readonly still: boolean;
  private readonly container: Phaser.GameObjects.Container;
  private readonly frame: Phaser.GameObjects.Graphics;
  private readonly face: Phaser.GameObjects.Image;
  private readonly picture: Phaser.GameObjects.Image;
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly wordsText: Phaser.GameObjects.Text;
  private readonly faceTop: number;
  private mode: 'down' | 'ringing' | 'saying' = 'down';
  private line: OakLine | null = null;
  private ms = 0;
  private stays = 0;
  private wasUp = false;
  private box: Rect | null = null;

  public constructor(scene: Phaser.Scene, still: boolean) {
    this.scene = scene;
    this.still = still;
    this.faceTop = Math.max(0, Math.min(FACE, getCharacterDesign('prof-oak').headPixelY - 1));
    this.frame = scene.add.graphics();
    this.face = scene.add
      .image(INSET, 0, characterDesignTextureKey('prof-oak'), 0)
      .setOrigin(0, 0)
      .setScale(FACE_SCALE)
      .setCrop(0, this.faceTop, FACE, FACE);
    this.picture = scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setVisible(false);
    this.nameText = scene.add.text(0, 0, '', { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: WINDOW_INK });
    this.wordsText = scene.add.text(0, 0, '', { fontFamily: GAME_FONT, fontSize: DIALOG_FONT_SIZE, color: WINDOW_INK }).setWordWrapWidth(WIRELESS_WORDS_WIDTH);
    this.container = scene.add
      .container(0, 0, [this.frame, this.face, this.picture, this.nameText, this.wordsText])
      .setScrollFactor(0)
      .setDepth(DEPTH)
      .setVisible(false);
  }

  /** Whether his line is up: O then puts it away, as it does the set. */
  public get saying(): boolean {
    return this.mode === 'saying';
  }

  /** Whether his face is up, ringing. */
  public get ringing(): boolean {
    return this.mode === 'ringing';
  }

  /** What is up, for the drivers and the tests. */
  public describe(): { readonly mode: 'ringing' | 'saying'; readonly name: string | null; readonly says: string | null; readonly at: Rect | null } | null {
    return this.mode === 'down' ? null : { mode: this.mode, name: this.line?.name ?? null, says: this.line?.say ?? null, at: this.box };
  }

  /** The screen it covers, for the captions and bubbles that keep clear of it; null while it is down. */
  public get covers(): Rect | null {
    return this.box;
  }

  /** Whether a tap on the screen is a tap on him, rather than on the ground under him. */
  public holds(point: { readonly x: number; readonly y: number }): boolean {
    const box = this.box;
    return box !== null && point.x >= box.x && point.x < box.x + box.width && point.y >= box.y && point.y < box.y + box.height;
  }

  /** His face comes up and rings. */
  public ring(): void {
    this.mode = 'ringing';
    this.line = null;
    this.ms = 0;
    this.draw();
  }

  /** Answered: the plate opens out into his line. */
  public say(line: OakLine): void {
    this.wasUp = this.box !== null;
    this.mode = 'saying';
    this.line = line;
    this.ms = 0;
    this.stays = oakLineStaysMs(line.say);
    this.setWords(line);
    this.nameText.setText(line.name ?? '').setColor(line.tone ? toCssColor(NAME_INKS[line.tone]) : WINDOW_INK);
    this.draw();
  }

  /**
   * His line in its rows: as wide as the set's window has them, or, on a
   * phone, in the size everybody speaks there (`speechBox.ts`) and as wide as
   * the plate can open.
   */
  private setWords(line: OakLine): void {
    const { width, zoom } = this.scene.scale;
    if (!speaksBig(zoom)) {
      this.wordsText.setText(wirelessLaidOut(line.say));
      return;
    }
    const beside = line.name === undefined ? ICON_SIZE + PICTURE_GAP : 0;
    const room = width - OAK_CALL_MARGIN * 2 - OAK_CALL_SIZE - WORDS_GAP - beside - PAD_RIGHT;
    this.wordsText.setFontSize(BIG_SPEECH).setWordWrapWidth(room).setText(oakSpeaksBig(line.say, room));
  }

  /** Sent away: it goes down as it does on its own. */
  public dismiss(): void {
    if (this.mode === 'saying') {
      this.ms = Math.max(this.ms, this.stays);
      this.draw();
    } else {
      this.hide();
    }
  }

  /** Gone at once: something else has the screen, or there is nothing left to answer. */
  public hide(): void {
    this.mode = 'down';
    this.line = null;
    this.box = null;
    this.container.setVisible(false);
  }

  /**
   * A frame of it. `covered` is a box, a screen or a scene change that has the
   * raid's attention: his ring waits under it, and a line already said is over.
   */
  public update(deltaMs: number, covered: boolean): void {
    if (this.mode === 'down') {
      return;
    }
    if (covered) {
      if (this.mode === 'saying') {
        this.hide();
        return;
      }
      this.box = null;
      this.container.setVisible(false);
      return;
    }
    this.ms += deltaMs;
    this.draw();
  }

  public destroy(): void {
    this.container.destroy();
  }

  private draw(): void {
    if (this.mode === 'ringing') {
      this.drawRinging();
    } else if (this.mode === 'saying' && this.line) {
      this.drawLine(this.line);
    }
  }

  private drawRinging(): void {
    const pose = oakRingPose(this.ms, OAK_CALL_SIZE + OAK_CALL_MARGIN, this.still);
    if (!pose) {
      this.hide();
      return;
    }
    this.frame.clear();
    // White behind him and gold round it: his fair hair was lost on gold.
    drawFramedWindow(this.frame, { x: 0, y: 0, width: OAK_CALL_SIZE, height: OAK_CALL_SIZE }, GOLD);
    this.frame.fillStyle(WINDOW_PAPER, 1).fillRect(INSET, INSET, OAK_CALL_SIZE - INSET * 2, OAK_CALL_SIZE - INSET * 2);
    for (let arc = 0; arc < pose.arcs; arc += 1) {
      this.drawArc(OAK_CALL_SIZE + 3 + arc * 6, 7 + arc * 5);
    }
    this.face.setPosition(INSET, INSET - this.faceTop * FACE_SCALE);
    this.picture.setVisible(false);
    this.nameText.setVisible(false);
    this.wordsText.setVisible(false);
    this.seat(OAK_CALL_SIZE, OAK_CALL_SIZE, pose.dx, pose.dy);
  }

  /** One arc of the ring, a bracket `reach` pixels either side of the face's middle: gold in a line of ink, so it reads on grass and on paving. */
  private drawArc(x: number, reach: number): void {
    const middle = Math.floor(OAK_CALL_SIZE / 2);
    const bracket = (colour: number, grow: number): void => {
      this.frame.fillStyle(colour, 1);
      this.frame.fillRect(x - grow, middle - reach - grow, 2 + grow * 2, 2 + grow * 2);
      this.frame.fillRect(x + 1 - grow, middle - reach + 1 - grow, 2 + grow * 2, reach * 2 - 2 + grow * 2);
      this.frame.fillRect(x - grow, middle + reach - 2 - grow, 2 + grow * 2, 2 + grow * 2);
    };
    bracket(INK, 1);
    bracket(GOLD, 0);
  }

  private drawLine(line: OakLine): void {
    const named = line.name !== undefined;
    const wordsX = OAK_CALL_SIZE + WORDS_GAP;
    const top = named ? Math.max(ICON_SIZE, Math.ceil(this.nameText.height)) : 0;
    // The picture heads the line beside its name; with no name it stands before the words.
    const beside = named ? 0 : ICON_SIZE + PICTURE_GAP;
    const width = wordsX + Math.max(beside + Math.ceil(this.wordsText.width), named ? ICON_SIZE + PICTURE_GAP + Math.ceil(this.nameText.width) : 0) + PAD_RIGHT;
    const inside = top + Math.ceil(this.wordsText.height);
    const height = Math.max(OAK_CALL_SIZE, inside + INSET * 2);
    const pose = oakLinePose(this.ms, this.stays, height + OAK_CALL_MARGIN, this.wasUp, this.still);
    if (!pose) {
      this.hide();
      return;
    }
    const open = pose.open >= 1;
    const across = open ? width : Math.round(OAK_CALL_SIZE + (width - OAK_CALL_SIZE) * pose.open);
    this.frame.clear();
    drawFramedWindow(this.frame, { x: 0, y: 0, width: across, height });
    this.face.setPosition(INSET, Math.floor((height - FACE * FACE_SCALE) / 2) - this.faceTop * FACE_SCALE);
    const y = Math.floor((height - inside) / 2);
    this.drawPicture(line.picture, wordsX, named ? y : Math.floor((height - ICON_SIZE) / 2), open);
    this.nameText.setPosition(wordsX + ICON_SIZE + PICTURE_GAP, y + Math.floor((top - this.nameText.height) / 2)).setVisible(open && named);
    this.wordsText.setPosition(wordsX + beside, y + top).setVisible(open);
    this.seat(across, height, 0, pose.dy);
  }

  /** What his line is about, as the compass and the wireless draw it: an icon, somebody's face, or the pin of a hunter not yet met. */
  private drawPicture(picture: CompassPicture, x: number, y: number, shown: boolean): void {
    if ('pin' in picture) {
      this.picture.setVisible(false);
      if (shown) {
        const inset = Math.floor((ICON_SIZE - WIRELESS_PIN_SIZE) / 2);
        paintWirelessPin((px, py, colour, width = 1, height = 1) => this.frame.fillStyle(colour, 1).fillRect(px, py, width, height), picture.pin, x + inset, y + inset);
      }
      return;
    }
    if ('face' in picture) {
      const top = Math.max(0, Math.min(FACE, picture.face.headY - 1));
      this.picture.setTexture(picture.face.key, picture.face.frame).setCrop(0, top, ICON_SIZE, ICON_SIZE).setPosition(x, y - top).setVisible(shown);
      return;
    }
    this.picture.setTexture(iconTextureKey(picture.icon)).setCrop().setPosition(x, y).setVisible(shown);
  }

  private seat(width: number, height: number, dx: number, dy: number): void {
    const x = OAK_CALL_MARGIN + dx;
    const y = this.scene.scale.height - OAK_CALL_MARGIN - height + dy;
    this.container.setPosition(x, y).setVisible(true);
    this.box = { x, y, width, height };
  }
}
