import Phaser from 'phaser';
import type { WirelessThing } from '../objectives/oakWireless';
import { getCharacterDesign, characterDesignTextureKey } from '../world/characterDesigns';
import { POKEMON_ICON_SIZE, POKEMON_ICON_TEXTURE, isFigureSpecies, pokemonIconFrames } from '../world/pokemonFigures';
import { GAME_FONT } from './gameFont';
import { ICON_SIZE, iconTextureKey } from './icons';
import {
  WIRELESS_HEIGHT,
  WIRELESS_KEYS_SHOWN,
  WIRELESS_PIN_SIZE,
  WIRELESS_RULE,
  WIRELESS_WIDTH,
  WIRELESS_WINDOW,
  paintWirelessMoving,
  paintWirelessPin,
  wirelessKeyBox,
  wirelessPinAt,
  type WirelessMark,
  type WirelessPaint,
} from './oakWirelessArt';
import { RIBBON_EDGE, RIBBON_NAME_INK, RIBBON_NAME_SHADOW, RIBBON_TAIL_REACH, paintMissionRibbon } from './missionRibbonArt';
import {
  WIRELESS_RIBBON_PAD,
  WIRELESS_TEAM_WIDTH,
  WIRELESS_ROWS,
  WIRELESS_TOP_GAP,
  WIRELESS_WORDS_INSET,
  WIRELESS_WORDS_WIDTH,
  oakSpeaksBig,
  wirelessFarLabel,
  wirelessLaidOut,
  wirelessRows,
  wirelessStepsLabel,
  wirelessTextWidth,
} from './oakWirelessWords';
import { prefersReducedMotion } from './reducedMotion';
import { CHIP_FONT_SIZE, DIALOG_FONT_SIZE } from './screenType';
import { BIG_SPEECH, speaksBig, speechBox, speechRow } from './speechBox';
import { drawFramedWindow } from './pixelWindow';

/** The still picture `scripts/draw-oak-wireless.mts` paints: the plain aerial, then Brock's mast. */
export const OAK_WIRELESS_TEXTURE = 'oak-wireless';
export const OAK_WIRELESS_PATH = 'assets/oak-wireless.png';
export const OAK_WIRELESS_FRAME = { frameWidth: WIRELESS_WIDTH, frameHeight: WIRELESS_HEIGHT } as const;

/** How long one step of the set's own motion lasts: the needle, the sweep and the lamp move at 25 a second. */
const TICK_MS = 40;
/** How far the sweep goes round in a tick: once round the dial in half a second. */
const SWEEP_PER_TICK = 30;
/** How long the set takes to come up, and how far below its seat it starts. */
const RISE_MS = 200;
const RISE_FROM = 26;
/** How much room is left under the set, so its feet stand clear of the screen's edge. */
const SEAT_MARGIN = 3;
const INK = '#2e2016';
const SOFT_INK = '#6a5a3c';
const ALARM_INK = '#c01818';
/** `SOFT_INK`, as a graphics takes it. */
const VOICE_INK = 0x6a5a3c;
/** Where the window's top line and Oak's words start, from the picture's corner. */
const TEXT_LEFT = WIRELESS_WINDOW.x + WIRELESS_WORDS_INSET;
const TOP_LINE_Y = WIRELESS_WINDOW.y + 2;
/** Oak's red ribbon round a mission's name: its top a pixel under the window's, its name's letters inside it. */
const RIBBON_TOP = TOP_LINE_Y + 1;
const RIBBON_HEIGHT = 15;
/** Oak's words: the first row's capitals stand two pixels under the dotted rule, and the second row's tails clear the window's edge. */
const WORDS_Y = WIRELESS_WINDOW.y + WIRELESS_RULE - 2;
const TEAM_Y = WIRELESS_WINDOW.y + 15;
/** On a phone the window's lower half says how far, big, and Oak speaks in the box under the set: the row it is on. */
const FAR_Y = WIRELESS_WINDOW.y + WIRELESS_RULE - 1;
/** The wave his voice draws where there is no distance to say: its middle, how wide and tall it is, how long it takes to settle and how much of it is left then. */
const VOICE = { y: WIRELESS_WINDOW.y + WIRELESS_RULE + 14, length: 96, reach: 8, ticks: 45, rests: 0.5 } as const;

/** How somebody's face is cut from their figure: the sheet, the frame, and the row their hair starts on. */
export interface WirelessFace {
  readonly key: string;
  readonly frame: number | string;
  readonly headY: number;
}

export interface OakWirelessOptions {
  readonly things: readonly WirelessThing[];
  /** Which thing the set comes up tuned to. */
  readonly opensOn: string;
  /** Brock's radio mast is built: it stands on the set, and a hunter's team is seen in colour. */
  readonly mast: boolean;
  /** The first call of a raid: a line sweeps the dial and finds the pins. Later calls come up at once. */
  readonly sweep: boolean;
  /** The player's own face, for the key that is about them. */
  readonly player: WirelessFace;
  /** Told each time the set is tuned to another thing, by a key, a pin or an arrow. */
  readonly onAsk?: (thing: WirelessThing) => void;
}

/**
 * Oak's wireless: the wooden set that comes up when the player calls
 * Professor Oak on a raid, in place of the dialogue box he used to fill
 * (`objectives/oakWireless.ts` is what is on it, `ui/oakWirelessArt.ts` is how
 * it is painted).
 *
 * Its dial is a compass: every thing out here is a pin by its true bearing,
 * nearer the middle the nearer it is, and the needle swings to the one that
 * is asked. A key for each thing runs along the bottom, and the paper window
 * shows the thing's picture, its name and how far, with Oak's one line under
 * it. Left and right step from key to key; a key or a pin can be clicked or
 * tapped. On a phone, where people speak big (`speechBox.ts`), two rows of that
 * are the whole width of the screen: the set stands on the box everybody else
 * speaks in, Oak's line is in it, and the window under the name says how far.
 *
 * Everything on it lands on whole pixels. The motion is the set's own clock
 * (`TICK_MS`), carried across frames, so a 100ms test frame moves it as far as
 * six ordinary ones.
 */
export class OakWireless extends Phaser.GameObjects.Container {
  private readonly things: readonly WirelessThing[];
  private readonly marks: readonly WirelessMark[];
  private readonly mast: boolean;
  private readonly player: WirelessFace;
  private readonly onAsk: ((thing: WirelessThing) => void) | undefined;
  private readonly moving: Phaser.GameObjects.Graphics;
  private readonly nameText: Phaser.GameObjects.Text;
  /** A mission's name's shadow on the ribbon: the same line a pixel down and right, in the ribbon's ink. */
  private readonly nameShadow: Phaser.GameObjects.Text;
  private readonly stepsText: Phaser.GameObjects.Text;
  private readonly wordsText: Phaser.GameObjects.Text;
  /** On a phone, the room for Oak's words in the box under the set, which is as tall as the two of them. */
  private readonly wordsRoom: number | null;
  private readonly tall: number;
  private readonly picture: Phaser.GameObjects.Image;
  private readonly keyPictures: Phaser.GameObjects.Image[] = [];
  private readonly teamPictures: Phaser.GameObjects.Image[] = [];
  private readonly zones: Phaser.GameObjects.Zone[] = [];
  private readonly seatY: number;
  private selected: number;
  private firstKey = 0;
  private needle: number;
  private needleSpeed = 0;
  private knob: number;
  private sweep: number | null;
  private frame = 0;
  private lit = 0;
  /** Ticks since the set was tuned to this thing: how far Oak's voice has settled. */
  private spoken = 0;
  private landed = false;
  private carryMs = 0;
  private risenMs: number;

  public constructor(scene: Phaser.Scene, options: OakWirelessOptions) {
    const big = speaksBig(scene.scale.zoom);
    const box = speechBox(scene.scale);
    const wordsRoom = box.width - box.paddingHorizontal * 2;
    // As many rows as his longest answer has, so the box is one height from key to key; and no
    // prompt under them, since he waits for a key and not for a press to read on.
    const rows = big ? Math.max(WIRELESS_ROWS, ...options.things.map((thing) => wirelessRows(thing.say, wordsRoom, BIG_SPEECH))) : 0;
    const boxHeight = box.padding * 2 + speechRow(box.fontSize) * rows;
    const seatY = big ? scene.scale.height - box.margin - boxHeight - WIRELESS_HEIGHT + 1 : scene.scale.height - WIRELESS_HEIGHT - SEAT_MARGIN;
    super(scene, Math.floor((scene.scale.width - WIRELESS_WIDTH) / 2), seatY);
    this.seatY = seatY;
    this.tall = big ? WIRELESS_HEIGHT - 1 + boxHeight : WIRELESS_HEIGHT;
    this.wordsRoom = big ? wordsRoom : null;
    this.things = options.things;
    this.marks = options.things.map((thing) => ({
      ...(thing.tone ? { tone: thing.tone } : {}),
      ...(thing.bearing === undefined ? {} : { bearing: thing.bearing }),
      ...(thing.steps === undefined ? {} : { steps: thing.steps }),
    }));
    this.mast = options.mast;
    this.player = options.player;
    this.onAsk = options.onAsk;
    this.selected = Math.max(0, options.things.findIndex((thing) => thing.id === options.opensOn));
    const still = prefersReducedMotion();
    this.sweep = options.sweep && !still ? 0 : null;
    this.risenMs = still ? RISE_MS : 0;
    this.needle = this.things[this.selected].bearing ?? 0;
    this.knob = this.knobFor(this.selected);

    const body = scene.add.image(0, 0, OAK_WIRELESS_TEXTURE, options.mast ? 1 : 0).setOrigin(0, 0);
    this.moving = scene.add.graphics();
    this.picture = scene.add.image(0, 0, iconTextureKey('poke-ball')).setOrigin(0, 0);
    this.nameText = scene.add.text(0, TOP_LINE_Y, '', { fontFamily: GAME_FONT, fontSize: DIALOG_FONT_SIZE, color: INK });
    this.nameShadow = scene.add.text(0, TOP_LINE_Y + 1, '', { fontFamily: GAME_FONT, fontSize: DIALOG_FONT_SIZE, color: RIBBON_NAME_SHADOW }).setVisible(false);
    this.stepsText = scene.add
      .text(WIRELESS_WINDOW.x + WIRELESS_WINDOW.width - 5, TOP_LINE_Y + 2, '', { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: SOFT_INK })
      .setOrigin(1, 0);
    this.wordsText = big
      ? scene.add.text(box.x - this.x + box.paddingHorizontal, WIRELESS_HEIGHT - 1 + box.padding, '', {
          fontFamily: GAME_FONT,
          fontSize: BIG_SPEECH,
          color: INK,
          wordWrap: { width: wordsRoom },
        })
      : scene.add.text(TEXT_LEFT, WORDS_Y, '', {
          fontFamily: GAME_FONT,
          fontSize: DIALOG_FONT_SIZE,
          color: INK,
          lineSpacing: -3,
          // Rows closed up leave the canvas short of the second row's tails: this is their room.
          padding: { bottom: 6 },
          wordWrap: { width: WIRELESS_WORDS_WIDTH },
        });
    if (big) {
      const paper = scene.add.graphics();
      drawFramedWindow(paper, { x: box.x - this.x, y: WIRELESS_HEIGHT - 1, width: box.width, height: boxHeight });
      this.add(paper);
      this.stepsText.setOrigin(0, 0).setPosition(TEXT_LEFT, FAR_Y).setFontSize(BIG_SPEECH);
    }
    this.add([body, this.moving, this.picture, this.nameShadow, this.nameText, this.stepsText, this.wordsText]);
    for (let slot = 0; slot < WIRELESS_KEYS_SHOWN; slot += 1) {
      const key = scene.add.image(0, 0, iconTextureKey('poke-ball')).setOrigin(0, 0).setVisible(false);
      this.keyPictures.push(key);
      this.add(key);
    }
    this.setSize(WIRELESS_WIDTH, WIRELESS_HEIGHT);
    this.setDepth(1000);
    scene.add.existing(this);
    this.layout();
    this.setScrollFactor(0, 0, true);
    this.seat();
    this.paint();
  }

  /** The thing the set is tuned to. */
  public current(): WirelessThing {
    return this.things[this.selected];
  }

  /** Tunes one key along, left or right, and round the end to the other. */
  public step(by: -1 | 1): void {
    this.tune((this.selected + by + this.things.length) % this.things.length);
  }

  /** Tunes to a thing by its id; false when it is not on the set. */
  public ask(id: string): boolean {
    const index = this.things.findIndex((thing) => thing.id === id);
    if (index < 0) {
      return false;
    }
    this.tune(index);
    return true;
  }

  /**
   * Where the set stands once it is up, strap and aerial included: what a
   * panel in the same corner stands aside for (`WorldScene.boxesOverTheCorners`).
   */
  public bounds(): { readonly x: number; readonly y: number; readonly width: number; readonly height: number } {
    return { x: this.x, y: this.seatY, width: WIRELESS_WIDTH, height: this.tall };
  }

  /** Whether a point on the screen is on the set, strap and aerial included. */
  public covers(x: number, y: number): boolean {
    return x >= this.x && x < this.x + WIRELESS_WIDTH && y >= this.y && y < this.y + this.tall;
  }

  /** Moves the set's own clock on: the rise, the sweep, the needle's swing, the lamps. */
  public advance(deltaMs: number): void {
    if (this.risenMs < RISE_MS) {
      this.risenMs = Math.min(RISE_MS, this.risenMs + deltaMs);
      this.seat();
    }
    this.carryMs += deltaMs;
    let ticked = false;
    while (this.carryMs >= TICK_MS) {
      this.carryMs -= TICK_MS;
      this.tick();
      ticked = true;
    }
    if (ticked) {
      this.paint();
    }
  }

  /**
   * The set as words, for a test or a driver: what is on it, what it is tuned
   * to and what Oak says, and where on the screen each key and pin can be
   * clicked.
   */
  public describe(): {
    readonly things: readonly string[];
    readonly tuned: string;
    readonly name: string;
    readonly steps: number | null;
    readonly says: string;
    readonly keys: readonly { readonly id: string; readonly x: number; readonly y: number }[];
    readonly pins: readonly { readonly id: string; readonly x: number; readonly y: number }[];
  } {
    const thing = this.current();
    const keys = this.things.slice(this.firstKey, this.firstKey + WIRELESS_KEYS_SHOWN).map((each, slot) => {
      const box = wirelessKeyBox(slot);
      return { id: each.id, x: this.x + box.x + box.width / 2, y: this.seatY + box.y + box.height / 2 };
    });
    const pins = this.things.flatMap((each) => {
      if (each.tone === undefined || each.bearing === undefined) {
        return [];
      }
      const at = wirelessPinAt(each.bearing, each.steps);
      return [{ id: each.id, x: this.x + at.x, y: this.seatY + at.y }];
    });
    return { things: this.things.map((each) => each.id), tuned: thing.id, name: thing.name, steps: thing.steps ?? null, says: thing.say, keys, pins };
  }

  private tune(index: number): void {
    if (index === this.selected) {
      return;
    }
    this.selected = index;
    this.landed = false;
    this.spoken = 0;
    // A key pressed while the sweep is still going round ends it: the answer comes first.
    this.sweep = null;
    if (prefersReducedMotion()) {
      this.needle = this.current().bearing ?? this.needle;
      this.knob = this.knobFor(index);
    }
    this.layout();
    this.paint();
    this.onAsk?.(this.current());
  }

  /** Each key along is one click of the knob. */
  private knobFor(index: number): number {
    return index * 40 - 60;
  }

  private tick(): void {
    this.frame += 1;
    this.spoken += 1;
    if (this.lit > 0) {
      this.lit -= 1;
    }
    const aim = this.current().bearing;
    if (this.sweep !== null) {
      this.sweep += SWEEP_PER_TICK;
      if (this.sweep >= 360) {
        this.sweep = null;
        // The needle comes in from a little short of the pin, and settles on it.
        this.needle = (aim ?? 0) - 40;
      }
      return;
    }
    this.knob += (this.knobFor(this.selected) - this.knob) * 0.4;
    if (aim === undefined) {
      return;
    }
    // A spring: it swings past the pin and comes back, the short way round.
    const off = ((aim - this.needle + 540) % 360) - 180;
    this.needleSpeed = this.needleSpeed * 0.62 + off * 0.24;
    this.needle += this.needleSpeed;
    if (!this.landed && Math.abs(off) < 4 && Math.abs(this.needleSpeed) < 4) {
      this.landed = true;
      this.needle = aim;
      this.needleSpeed = 0;
      this.lit = 3;
    }
  }

  /** Where the set stands this frame: a little below its seat as it comes up, a pixel over, then home. */
  private seat(): void {
    const along = this.risenMs / RISE_MS;
    const drop = along >= 1 ? 0 : along > 0.8 ? -2 : Math.round(RISE_FROM * (1 - along / 0.8));
    this.y = this.seatY + drop;
  }

  /** Which sixteen pixels of a figure are its face. */
  private faceCrop(headY: number): number {
    return Math.max(0, Math.min(16, headY - 1));
  }

  /** Dresses a picture as a thing: its icon, or somebody's face cut from their figure. Hidden for nobody yet met. */
  private dress(image: Phaser.GameObjects.Image, thing: WirelessThing, x: number, y: number): void {
    if (thing.unmet) {
      image.setVisible(false);
      return;
    }
    const face: WirelessFace | undefined =
      thing.figure === 'player'
        ? this.player
        : thing.figure
          ? { key: characterDesignTextureKey(thing.figure), frame: 0, headY: getCharacterDesign(thing.figure).headPixelY }
          : undefined;
    if (face) {
      const top = this.faceCrop(face.headY);
      image.setTexture(face.key, face.frame).setCrop(0, top, ICON_SIZE, ICON_SIZE).setPosition(x, y - top).setVisible(true);
      return;
    }
    image.setTexture(iconTextureKey(thing.icon ?? 'poke-ball')).setCrop().setPosition(x, y).setVisible(true);
  }

  /** Sets the window and the keys for the thing the set is tuned to. */
  private layout(): void {
    const thing = this.current();
    // The row scrolls only as far as it must to keep the key that is down on it.
    this.firstKey = Math.max(Math.min(this.firstKey, this.selected), this.selected - WIRELESS_KEYS_SHOWN + 1, 0);
    // A mission's name is on Oak's red ribbon (`paint`), in cream with a shadow under it, and the
    // ribbon heads the line in place of the picture and the pin: its picture is on its key below.
    const onRibbon = thing.mission !== undefined;
    this.dress(this.picture, thing, TEXT_LEFT, TOP_LINE_Y);
    this.picture.setVisible(this.picture.visible && !onRibbon);
    const afterPicture = thing.unmet ? TEXT_LEFT : TEXT_LEFT + ICON_SIZE + WIRELESS_TOP_GAP;
    const afterPin = thing.tone ? afterPicture + WIRELESS_PIN_SIZE + WIRELESS_TOP_GAP : afterPicture;
    this.nameText
      .setText(thing.name)
      .setX(onRibbon ? TEXT_LEFT + RIBBON_TAIL_REACH + RIBBON_EDGE + WIRELESS_RIBBON_PAD : afterPin)
      .setColor(onRibbon ? RIBBON_NAME_INK : thing.hot ? ALARM_INK : INK);
    this.nameShadow.setText(thing.name).setX(this.nameText.x + 1).setVisible(onRibbon);
    this.stepsText
      .setText(
        this.wordsRoom === null
          ? wirelessStepsLabel(thing.name, thing.steps, { picture: !thing.unmet, pin: thing.tone !== undefined, ribbon: onRibbon })
          : wirelessFarLabel(thing.steps),
      )
      .setColor(thing.hot ? ALARM_INK : SOFT_INK);
    const team = thing.team?.species ?? [];
    if (this.wordsRoom === null) {
      this.wordsText.setWordWrapWidth(team.length > 0 ? WIRELESS_WORDS_WIDTH - WIRELESS_TEAM_WIDTH : WIRELESS_WORDS_WIDTH).setText(wirelessLaidOut(thing.say, team.length > 0));
    } else {
      this.wordsText.setText(oakSpeaksBig(thing.say, this.wordsRoom));
    }
    for (const picture of this.teamPictures) {
      picture.destroy();
    }
    this.teamPictures.length = 0;
    // One or two stand side by side; a bigger team closes up, so it is still seen whole.
    const stride = team.length <= 2 ? POKEMON_ICON_SIZE : Math.floor((WIRELESS_TEAM_WIDTH - POKEMON_ICON_SIZE) / (team.length - 1));
    const right = WIRELESS_WINDOW.x + WIRELESS_WINDOW.width - 1;
    team.forEach((species, index) => {
      if (!isFigureSpecies(species)) {
        return;
      }
      const x = right - POKEMON_ICON_SIZE - (team.length - 1 - index) * stride;
      const picture = this.scene.add.image(x, TEAM_Y, POKEMON_ICON_TEXTURE, pokemonIconFrames(species)[0]).setOrigin(0, 0).setScrollFactor(0);
      if (thing.team?.dark) {
        // Before Brock's mast is built: who's that Pokémon?
        picture.setTintFill(0x000000).setAlpha(0.82);
      }
      this.teamPictures.push(picture);
      this.add(picture);
    });
    this.keyPictures.forEach((picture, slot) => {
      const each = this.things[this.firstKey + slot];
      if (!each) {
        picture.setVisible(false);
        return;
      }
      const box = wirelessKeyBox(slot);
      this.dress(picture, each, box.x + 2, box.y + (this.firstKey + slot === this.selected ? 3 : 1));
    });
    this.layZones();
  }

  /** Where a click or a tap lands: each key on the row, and each pin on the dial. */
  private layZones(): void {
    for (const zone of this.zones) {
      zone.destroy();
    }
    this.zones.length = 0;
    const lay = (x: number, y: number, width: number, height: number, index: number): void => {
      const zone = this.scene.add.zone(x, y, width, height).setOrigin(0, 0).setScrollFactor(0);
      zone.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.tune(index));
      this.zones.push(zone);
      this.add(zone);
    };
    this.things.forEach((thing, index) => {
      if (thing.tone !== undefined && thing.bearing !== undefined) {
        const at = wirelessPinAt(thing.bearing, thing.steps);
        lay(at.x - 6, at.y - 6, 13, 13, index);
      }
    });
    for (let slot = 0; slot < WIRELESS_KEYS_SHOWN && this.firstKey + slot < this.things.length; slot += 1) {
      const box = wirelessKeyBox(slot);
      lay(box.x, box.y - 3, box.width, box.height + 3, this.firstKey + slot);
    }
  }

  private paint(): void {
    const graphics = this.moving;
    graphics.clear();
    const paint: WirelessPaint = (x, y, colour, width = 1, height = 1) => {
      graphics.fillStyle(colour, 1);
      graphics.fillRect(x, y, width, height);
    };
    const thing = this.current();
    paintWirelessMoving(paint, {
      marks: this.marks,
      selected: this.selected,
      firstKey: this.firstKey,
      needle: this.needle,
      sweep: this.sweep,
      knob: this.knob,
      frame: this.frame,
      hot: thing.hot === true,
      lit: this.lit > 0,
      mast: this.mast,
    });
    // Nothing to say how far: his voice, a wave across the window that shakes as he speaks and settles.
    if (this.wordsRoom !== null && thing.steps === undefined) {
      const at = prefersReducedMotion() ? VOICE.ticks : Math.min(this.spoken, VOICE.ticks);
      const loud = (1 - (1 - VOICE.rests) * (at / VOICE.ticks)) * VOICE.reach;
      for (let x = 0; x < VOICE.length; x += 2) {
        const swell = Math.sin((x / VOICE.length) * Math.PI);
        const reach = Math.round(Math.abs(Math.sin(x * 0.55 + at * 0.9) * Math.cos(x * 0.17 - at * 0.35)) * swell * loud);
        paint(TEXT_LEFT + x, VOICE.y - reach, VOICE_INK, 1, reach * 2 + 1);
      }
    }
    // The pin's own shape, beside the name it belongs to.
    if (thing.tone && thing.mission === undefined) {
      const x = thing.unmet ? TEXT_LEFT : TEXT_LEFT + ICON_SIZE + WIRELESS_TOP_GAP;
      paintWirelessPin(paint, thing.tone, x, TOP_LINE_Y + 5);
    }
    // A mission's name on Oak's red ribbon, as it is on every screen it appears on.
    if (thing.mission !== undefined) {
      const left = this.nameText.x - WIRELESS_RIBBON_PAD - RIBBON_EDGE;
      paintMissionRibbon(paint, left, RIBBON_TOP, wirelessTextWidth(thing.name) + 2 * (WIRELESS_RIBBON_PAD + RIBBON_EDGE), RIBBON_HEIGHT);
    }
    // And on the key of somebody not yet met, where their face will be.
    for (let slot = 0; slot < WIRELESS_KEYS_SHOWN; slot += 1) {
      const each = this.things[this.firstKey + slot];
      if (each?.unmet && each.tone) {
        const box = wirelessKeyBox(slot);
        paintWirelessPin(paint, each.tone, box.x + 6, box.y + (this.firstKey + slot === this.selected ? 7 : 4));
      }
    }
  }
}
