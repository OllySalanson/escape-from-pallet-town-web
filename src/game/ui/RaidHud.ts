import type Phaser from 'phaser';
import { WINDOW_INK_VALUE, drawPixelWindow, toCssColor, type PixelWindowRect } from './pixelWindow';
import { GAME_FONT } from './gameFont';
import { CHIP_FONT_SIZE, CLOCK_FONT_SIZE, DIALOG_FONT_SIZE } from './screenType';
import { overlaps, type Rect } from './labelPlacement';
import { UI } from './uiPalette';
import { speaksBig } from './speechBox';
import { PLACE_BOARD_PADDING, drawPlaceBoard } from './placeBoard';
import type { PlacePlate, RaidClockTone, RaidClockView, RivalAceView } from '../scenes/raidHud';
import { POKEMON_ICON_SIZE, POKEMON_ICON_TEXTURE, isFigureSpecies, pokemonIconFrames } from '../world/pokemonFigures';
import { COMPASS_SIZE, compassPixels, type CompassInk, type CompassMode, type CompassPicture, type CompassView } from '../world/raidCompass';
import { ICON_SIZE, iconTextureKey } from './icons';
import { WIRELESS_PIN_SIZE, paintWirelessPin } from './oakWirelessArt';
import { STANDS_CRIES, type StandsCry } from '../world/onAir';
import type { FindChipView } from '../world/loot';
import type { PackItemId } from '../items/items';
import {
  FIND_FLIGHT_MS,
  JAR_EMPTY_ALPHA,
  JAR_SHAKE_MS,
  PACK_JAR_ROWS,
  flightPoint,
  jarLevel,
  jarRowsFilled,
  packJarIcon,
} from './packJar';
import { headShake } from './reactions';
import { topRightCornerReserved } from '../display/cornerReserve';
import { silhouettesCover, type Silhouette } from './figureSilhouette';

/**
 * The chips' paper and line are the menus' own (`uiPalette.ts`): they were the
 * older cream under a near-black line, a third frame beside the dialogue's and
 * the panels' (critic sweep, 25 Nov 2026).
 */
const WINDOW_PAPER = UI.paper.value;
const WINDOW_BORDER = UI.frameLine.value;

/**
 * The in-raid overlays.
 *
 * Chips pinned to the top corners of the screen, each no larger than the
 * words in it. The overworld in the games this one is dressed as had no
 * permanent HUD at all, so the design rule here is that the map wins: the raid
 * clock is the one chip that is always up, small, because running out of time
 * loses the raid, and under it the compass, which says with no words which way
 * the raid is going (`world/raidCompass.ts`). There is no job chip, no hunter
 * chip and no find chip (the captain, 28 Nov 2026): the job and the hunter are
 * Oak's to say on the radio (O), and everything else appears only while it is
 * true.
 */

const EDGE_MARGIN = 4;

/**
 * How many times over the clock and the compass are drawn - the corner's
 * instrument - on a stage drawn `stageZoom` CSS pixels a game pixel: twice
 * wherever a game pixel is smaller than `READABLE_ZOOM`, else once. On a phone
 * a game pixel is one CSS pixel (held upright) or a little more (on its side),
 * so the compass was seventeen of them - under three millimetres, smaller than a
 * grain of rice - and the clock's figures not much taller (the launch morning's
 * call, 11 Dec 2026).
 * Only the instrument: the map is drawn as it always was, so a hunter is seen
 * coming from as far off as before, and the left column's chips keep the size
 * the harbour's own board and lines have on the same phone.
 */
export function instrumentScale(stageZoom: number | undefined): number {
  return speaksBig(stageZoom) ? 2 : 1;
}

/** As many lines as the friend chip has with three friends and a word of news: more than that is the phrase list. */
const FRIEND_LINES_BIG = 4;

/**
 * Where a chip is drawn: a graphics and how many screen pixels each of its own
 * is. A chip is laid out in its own pixels and drawn at `unit` times, so a
 * doubled clock is the same picture with every pixel whole.
 */
interface Layer {
  readonly graphics: Phaser.GameObjects.Graphics;
  readonly unit: number;
}

/** A rectangle in a layer's own pixels, on the screen. */
function onScreen(rect: Rect, unit: number): Rect {
  return { x: rect.x * unit, y: rect.y * unit, width: rect.width * unit, height: rect.height * unit };
}
const CHIP_GAP = 3;
const TEXT_PADDING_X = 4;
const TEXT_PADDING_Y = 3;
const HUD_DEPTH = 100;

interface ChipStyle {
  readonly fill: number;
  readonly ink: number;
  /**
   * A second frame one pixel inside the first, so a chip can say something by
   * shape as well as by colour (playtest 40 #5: the caution clock's yellow was
   * the calm cream in greyscale).
   */
  readonly heavy?: boolean;
}

const CLOCK_STYLES: Readonly<Record<RaidClockTone, ChipStyle>> = {
  calm: { fill: WINDOW_PAPER, ink: WINDOW_INK_VALUE },
  // The last minute is a yellower fill and a frame twice as heavy: the fill
  // alone is the calm clock to anybody who does not see the yellow.
  caution: { fill: 0xf0c454, ink: 0x2a1c00, heavy: true },
  // The alarm states invert: a light box on a dark map is furniture, a dark red
  // box with light type is a warning, and the difference reads at a glance.
  urgent: { fill: 0xb0201c, ink: 0xffe8d8 },
  enraged: { fill: 0x7c0f10, ink: 0xffd8c8 },
};

/**
 * Weather is neither furniture nor a warning: it is a standing fact about the
 * ground, so it is the cream window under a slate ink rather than either of the
 * alarm reds. It is the only chip whose fill is not plain cream, which is what
 * lets it be told from the arrival plate directly under it at a glance.
 */
const WEATHER_STYLE: ChipStyle = { fill: 0xa9c3d6, ink: 0x14232e };

/**
 * The compass's inks (`compassPixels`): the menus' paper and line, and the
 * rim and needle in gold to the job, green to the way out or red to a hunter
 * asked about - the whole dial changes colour when it changes what it points
 * at, so the switch reads with the eye on the road. A switch
 * lights the rim for a moment (`CompassView.flash`).
 */
export const COMPASS_INKS: Readonly<Record<CompassMode, Readonly<Record<CompassInk, number>>>> = {
  job: { line: WINDOW_BORDER, rim: 0xe8b43c, face: WINDOW_PAPER, needle: 0xb47a0c, pin: WINDOW_BORDER },
  out: { line: WINDOW_BORDER, rim: 0x6ccf7f, face: WINDOW_PAPER, needle: 0x1f8a3c, pin: WINDOW_BORDER },
  hunter: { line: WINDOW_BORDER, rim: 0xe86a5c, face: WINDOW_PAPER, needle: 0xb0201c, pin: WINDOW_BORDER },
};
/** The gap between the dial and the plate of what it is after, on the dial's left. */
const COMPASS_PICTURE_GAP = 1;
/**
 * From the plate's edge to the picture on it: a pixel of ink as the clock's
 * window has, and a pixel of paper, because most of the icons are drawn to
 * their own edge and a parcel's dark lid against the line read as a thick one.
 */
const COMPASS_PLATE_INSET = 2;
const COMPASS_FLASH_RIM = 0xfff6c8;

/**
 * BLUE's starter by the clock (`scenes/raidHud.ts` `rivalAceView`): a plate on
 * the clock's left, as tall as the clock, showing the party icon's figure. All
 * three starters stand in the same box of their 32-pixel icon - columns 6 to
 * 26, rows 11 to 28, both frames, measured on the sheet - so the plate shows
 * that box with a pixel of paper either side, a row of paper under its feet.
 */
const ACE_GAP = 2;
const ACE_WIDTH = 25;
/** The icon's row the plate's bottom pixel shows: the row under the starters' feet. */
const ACE_FOOT_ROW = 29;
/** How far it hops on its second frame once it has come: a pixel, as a chosen party icon bobs. */
const ACE_HOP = 1;

/**
 * A race (`world/races.ts`): chalk white under a heavy frame, the starter's
 * flag rather than the furniture's cream - for the twenty seconds it is up it
 * is the thing on the screen, and it is told from every other chip by shape
 * as well as by colour.
 */
const RACE_STYLE: ChipStyle = { fill: 0xfbfbf4, ink: 0x101418, heavy: true };

/**
 * The stands on the radio (`world/onAir.ts`): the furniture's cream, and the
 * GASP in the clock's own alarm red, so the one cry that means a hunter reads
 * as a warning without a second alarm-coloured box in the corner.
 */
const STANDS_ALARM_INK = 0xb0201c;

/**
 * The little crowd on the stands' chip: three people in three shirts, drawn a
 * pixel at a time, doing what the cry is. They were three blocks of hair, skin
 * and shirt that only bobbed, whatever was shouted (the first session's look,
 * 7 Dec 2026): now a mop of hair and two eyes, a mouth open on an ooh and a
 * gasp, shut in a hush, and arms thrown up on a roar, as the stands themselves
 * do on a cheer (`base/arenaStands.ts`, `ARMS_UP`). H hair, S skin, K eyes and
 * mouth, C shirt; the loud ones still jump.
 */
const CROWD_SHIRTS = [0xd84848, 0x4870d8, 0x48a858] as const;
const CROWD_HAIRS = [0x302820, 0xc89030, 0x804828] as const;
const CROWD_SKIN = 0xf8c8a0;
const CROWD_POSES: Readonly<Record<StandsCry, readonly string[]>> = {
  hush: ['..HHH..', '.HHHHH.', '.SKSKS.', '..SSS..', '.CCCCC.', 'CCCCCCC', 'CCCCCCC'],
  ooh: ['..HHH..', '.HHHHH.', '.SKSKS.', '..SKS..', '.CCCCC.', 'CCCCCCC', 'CCCCCCC'],
  gasp: ['..HHH..', '.HHHHH.', '.SKSKS.', '..SKS..', '.CCCCC.', 'CCCCCCC', 'CCCCCCC'],
  roar: ['S.HHH.S', 'CHHHHHC', 'CSKSKSC', '.CSKSC.', '.CCCCC.', 'CCCCCCC', 'CCCCCCC'],
};
/** Each person's width and the gap after them, and the crowd's width on the chip, a pixel clear of the word. */
const CROWD_PERSON = 7;
const CROWD_GAP = 1;
const CROWD_WIDTH = CROWD_SHIRTS.length * (CROWD_PERSON + CROWD_GAP) + 1;
/** How often a loud crowd's heads jump, each one a beat after the last. */
const CROWD_BOB_MS = 140;
/** A cry's chip drops a pixel as it lands, and settles, so it arrives rather than appears. */
const STANDS_LANDING_MS = 90;
/** Time given to the clock, and its digits as they take it in: the compass's own green for the good way. */
const GAINED_INK = COMPASS_INKS.out.needle;
/** The gap between a find's icon and its name on the chip. */
const FOUND_ICON_GAP = 2;
/** What is knocked off the clock, and the clock's digits as it goes: the clock's own alarm red. */
const PRICE_INK = 0xb0201c;

/** A point on the screen, in game pixels. */
export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

/** Something done to the clock: a thump at a minute left, or time knocked off it. */
export interface ClockBlow {
  /** How far the chip stands out past its own edge, in its own pixels (`thumpSwell`). */
  readonly swell?: number;
  /** The digits in red, as they run down. */
  readonly red?: boolean;
  /** What came off, "-0:40", and how much of its fall it has done, 0 to 1. */
  readonly price?: { readonly words: string; readonly fallen: number } | null;
  /** A few words on the clock's left, in its own colours: the one thing a thump cannot say. */
  readonly words?: string | null;
}

/**
 * What is painted of the clock, the compass and what stands beside them this
 * render, on the screen: the papers, whose corners are cut by one of `unit`, and
 * the dial's square, which holds a circle. What keeps its colour while the world
 * loses it (`ui/ColourDrain.ts`), and not a pixel of the ground between them.
 */
export interface PaintedCorner {
  readonly papers: readonly PaintedPaper[];
  readonly dial: Rect | null;
  readonly unit: number;
}

export interface PaintedPaper extends Rect {
  /** What of the paper itself is laid over the ground, for one that is seen through: that ground is drained, and the paper is not. */
  readonly through?: { readonly fill: number; readonly alpha: number };
}

export interface RaidHudState {
  /** Null on a raid with no clock to it: MISSION 1's, for a PIDGEY. */
  readonly clock: RaidClockView | null;
  /** What is happening to the clock this moment (`ui/reactions.ts`); null when nothing is. */
  readonly clockBlow?: ClockBlow | null;
  /**
   * The clock being wound up to a longer raid (`ui/woundClock.ts`): what it is
   * given, over the player's head and then in the air to it, and how it takes
   * it. Null, or left out, when nothing is.
   */
  readonly clockWound?: {
    readonly gained: boolean;
    readonly swell: number;
    /** Its words, "+2:30", the middle of their foot as they set off, and how much of the flight is done, 0 to 1. */
    readonly gift: { readonly words: string; readonly from: ScreenPoint; readonly flown: number } | null;
  } | null;
  /** Which way the raid is going, under the clock; null when there is nowhere to point. */
  readonly compass: CompassView | null;
  /** BLUE's starter by the clock, once he has said it comes at 0:00; null otherwise. */
  readonly ace?: RivalAceView | null;
  /**
   * BLUE's starter's face on its way off him to the clock, as his line closes
   * (`world/cutscenes.ts` `ACE_FLIGHT_MS`): where on the screen it left from,
   * and how far along it is, 0 to 1. Its plate waits for it to land.
   */
  readonly aceArriving?: { readonly from: ScreenPoint; readonly progress: number } | null;
  /** The district just walked into, while that is news (`placePlate`); null otherwise. */
  readonly place: PlacePlate | null;
  /** The weather of the district being stood in, for as long as it is true. */
  readonly weather: string | null;
  /** Everybody else in a raid room, while one is held (`friendChipLines`). */
  readonly friend?: readonly string[] | null;
  /** A race under way (`raceChipLines`): the clock, the racer, the line. */
  readonly race?: readonly string[] | null;
  /** The stands' cry on the radio, while it is fresh (`world/onAir.ts` `standsChip`). */
  readonly stands?: { readonly cry: StandsCry; readonly ageMs: number } | null;
  /**
   * The last find walked over, while it is fresh (`world/loot.ts` `findChip`):
   * "+ POTION", beside the pack it flew into, filling like a jar
   * (`ui/packJar.ts`) - or the find's own icon, where there is no pack.
   */
  readonly found?: FindChipView | null;
  /**
   * Where figures, finds and landmarks stand on the screen this frame. A chip
   * over one of them is drawn see-through (`SEEN_THROUGH_ALPHA`), so a figure
   * standing behind the clock is a figure rather than two feet under a box.
   */
  readonly behind?: readonly Rect[];
  /**
   * The people and Pokémon on the map near the corner, pixel for pixel
   * (`ui/figureSilhouette.ts`). The compass is drawn round them, never over
   * them: under a see-through dial a townsperson still had its rim and needle
   * across her (Rosa, usability test, 12 Dec 2026).
   */
  readonly people?: readonly Silhouette[];
}

/**
 * How much of a chip's paper and line is drawn while something in the world
 * stands behind it. Its words stay solid, so the time is still read at a glance.
 */
export const SEEN_THROUGH_ALPHA = 0.5;

/**
 * The outline a chip's words are drawn in while it is seen through: a line of
 * its own paper round every letter, the width Phaser strokes it at
 * (`ui/bakedGlyphs.ts` ships it cut at every chip size). Solid black words
 * over the faded paper still ran into the lines of the figure behind them -
 * the clock's 3:23 over an old man's face was a tangle of black nobody could
 * read (Bev, usability test, 15 Dec 2026). The plate still fades, so the
 * person shows; the words stand on a rim of paper of their own.
 */
export const SEEN_THROUGH_HALO = 3;

/** The space between a chip's lines, without an outline. */
const CHIP_LINE_SPACING = 1;

export class RaidHud {
  private readonly frames: Phaser.GameObjects.Graphics;
  /**
   * The clock and the compass, drawn `instrumentScale` times over: a graphics
   * of their own, because the left column's chips are drawn once.
   */
  private readonly instrument: Phaser.GameObjects.Graphics;
  /**
   * Where the clock, the compass and its plate stand on the screen this render,
   * drawn or withheld: a chip in the left column that would run into them
   * steps down past them rather than under them.
   */
  private corner: Rect[] = [];
  private papers: PaintedPaper[] = [];
  private dial: Rect | null = null;
  private unit = 1;
  /**
   * The place's board, under the chips: it drops in from above the screen,
   * so it comes down from behind anything that stays above it in the column.
   */
  private readonly boardFrame: Phaser.GameObjects.Graphics;
  /**
   * What the chips are currently covering, in screen space. Map captions are
   * kept out of it: a caption slid under the raid clock is not a caption.
   */
  private covered: Rect[] = [];
  /** What this render is drawn under, if anything (see `render`). */
  private under: readonly Rect[] = [];
  /** What stands in the world under the chips this render (`RaidHudState.behind`). */
  private behind: readonly Rect[] = [];
  /** Who stands in the world under the corner this render (`RaidHudState.people`). */
  private people: readonly Silhouette[] = [];
  private readonly clockText: Phaser.GameObjects.Text;
  private readonly placeText: Phaser.GameObjects.Text;
  private readonly weatherText: Phaser.GameObjects.Text;
  private readonly friendText: Phaser.GameObjects.Text;
  private readonly raceText: Phaser.GameObjects.Text;
  private readonly standsText: Phaser.GameObjects.Text;
  private readonly foundText: Phaser.GameObjects.Text;
  /** The price falling off the clock, and the words beside it; each made the first time there is one. */
  private priceText: Phaser.GameObjects.Text | undefined;
  private clockWordsText: Phaser.GameObjects.Text | undefined;
  /** The time on its way into the clock; made the first time there is some. */
  private giftText: Phaser.GameObjects.Text | undefined;
  /** What the compass is after, beside the dial; made the first time there is one to draw. */
  private compassPicture: Phaser.GameObjects.Image | undefined;
  /** BLUE's starter by the clock; made the first time there is one to show. */
  private acePicture: Phaser.GameObjects.Image | undefined;
  /** The find's icon on its chip; made the first time there is a find to show. */
  private foundPicture: Phaser.GameObjects.Image | undefined;
  /** The pack on a find's chip: the room left, dim, and what is in it, bright (`ui/packJar.ts`). */
  private jarRoom: Phaser.GameObjects.Image | undefined;
  private jarFill: Phaser.GameObjects.Image | undefined;
  /** A find in the air between the player's head and the pack. */
  private foundFlyer: Phaser.GameObjects.Image | undefined;

  private readonly scene: Phaser.Scene;

  public constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.frames = scene.add.graphics().setScrollFactor(0).setDepth(HUD_DEPTH);
    this.instrument = scene.add.graphics().setScrollFactor(0).setDepth(HUD_DEPTH);
    this.boardFrame = scene.add.graphics().setScrollFactor(0).setDepth(HUD_DEPTH - 0.5);
    this.clockText = this.createText(CLOCK_FONT_SIZE);
    this.placeText = this.createText(DIALOG_FONT_SIZE).setDepth(HUD_DEPTH - 0.4);
    this.weatherText = this.createText(CHIP_FONT_SIZE);
    this.friendText = this.createText(CHIP_FONT_SIZE);
    this.raceText = this.createText(CHIP_FONT_SIZE);
    this.standsText = this.createText(CHIP_FONT_SIZE);
    this.foundText = this.createText(CHIP_FONT_SIZE);
  }

  /** Where the clock, the compass and its plate were seated at the last render, on the screen. */
  public get instruments(): readonly Rect[] {
    return this.corner;
  }

  /** What was painted of them at the last render. */
  public get painted(): PaintedCorner {
    return { papers: this.papers, dial: this.dial, unit: this.unit };
  }

  /** The chips' screen rectangles, for anything that has to avoid them. */
  public get occupied(): readonly Rect[] {
    return this.covered;
  }

  /**
   * Whether a point on the screen is on the clock, the compass or the plate
   * of what the compass is after. A tap there is a tap on the instruments,
   * never on the ground drawn under them: tapped to ask the way, the compass
   * walked the player off to the grass beneath it (the phones bug hunt, 12 Dec
   * 2026).
   */
  public holds(point: { readonly x: number; readonly y: number }): boolean {
    return this.corner.some(
      (rect) => point.x >= rect.x && point.x < rect.x + rect.width && point.y >= rect.y && point.y < rect.y + rect.height,
    );
  }

  /**
   * @param under A box drawn over the HUD - the world's dialogue box, which is
   * seated at the top whenever the person a line is about is below the player.
   * A chip it would cut through is not drawn at all rather than drawn sticking
   * out either side of it (`AID 4:55`), and every other chip keeps
   * its own seat, so nothing jumps when the box goes.
   */
  public render(state: RaidHudState, timeMs: number, under: Rect | readonly Rect[] | null = null): void {
    const stageWidth = this.scene.scale.width;
    const unit = instrumentScale(this.scene.scale.zoom);
    const instrument: Layer = { graphics: this.instrument, unit };
    const chips: Layer = { graphics: this.frames, unit: 1 };
    this.frames.clear();
    this.instrument.clear().setScale(unit);
    this.boardFrame.clear();
    this.covered = [];
    this.corner = [];
    this.papers = [];
    this.dial = null;
    this.unit = unit;
    // A question is two boxes - its own and its answers' - and a chip is only
    // under it where it is under one of them.
    this.under = under === null ? [] : Array.isArray(under) ? under : [under as Rect];
    // While something is happening to the clock it is the thing to look at, so
    // for that moment it is solid whoever stands behind it.
    this.behind = state.clockBlow ? [] : (state.behind ?? []);
    this.people = state.people ?? [];

    // Nothing stands in the top-left corner now but what comes and goes: the
    // column there starts at the very top.
    const top: PixelWindowRect = { x: EDGE_MARGIN, y: EDGE_MARGIN - CHIP_GAP, width: 0, height: 0 };

    const blow = state.clockBlow ?? null;
    const wound = state.clockWound ?? null;
    const view = state.clock;
    const plainStyle = CLOCK_STYLES[view?.tone ?? 'calm'];
    // Red on the calm paper; the alarm boxes are red already, and keep their light type.
    const clockInk = blow?.red && !view?.pulses ? PRICE_INK : wound?.gained ? GAINED_INK : null;
    const clockStyle = clockInk === null ? plainStyle : { ...plainStyle, ink: clockInk };
    const clockAlpha = view?.pulses
      ? 0.72 + (Math.sin(timeMs / 130) + 1) * 0.14
      : 1;
    // The clock and the compass are laid out in the instrument's own pixels.
    const seat = (width: number): { readonly x: number; readonly y: number } => {
      const x = Math.floor(stageWidth / unit) - EDGE_MARGIN - width;
      // Below SETTINGS and HELP where they stand over the game's corner.
      const reserved = Math.ceil(topRightCornerReserved() / unit);
      return { x, y: reserved > 0 ? reserved + CHIP_GAP : EDGE_MARGIN };
    };
    let clock: PixelWindowRect;
    if (view) {
      clock = this.placeChip(instrument, this.clockText, [view.label], clockStyle, clockAlpha, seat, 0, Math.max(blow?.swell ?? 0, wound?.swell ?? 0));
      this.corner.push(onScreen(clock, unit));
    } else {
      // With no clock the compass stands where it would have, not under a gap.
      this.clockText.setVisible(false);
      const { x, y } = seat(0);
      clock = { x, y: y - CHIP_GAP, width: 0, height: 0 };
    }
    this.flyGift(wound?.gift ?? null, clock, unit);

    if (state.ace) {
      this.placeAce(instrument, state.ace, clock, timeMs, clockAlpha, state.aceArriving ?? null);
    } else {
      this.acePicture?.setVisible(false);
    }
    this.placeClockWords(instrument, blow?.words ?? null, clock, clockStyle, state.ace ? ACE_GAP + ACE_WIDTH : 0);
    this.behind = state.behind ?? [];

    // The compass stands under the clock, its right edge on the clock's: the
    // corner is the time and the way, read together. It is seated before the
    // left column, so a chip there knows to step past it.
    this.compassPicture?.setVisible(false);
    if (state.compass) {
      this.placeCompass(instrument, state.compass, clock);
    }
    this.placePrice(blow?.price ?? null, clock, unit);

    // The left column is where the raid says where you are: the weather at
    // the top, and the place's board under the weather. The weather is the one of the two that
    // stays, so it takes the fixed seat - a plate that pushed it down and let
    // it jump back up three seconds later would be movement in the corner of
    // the eye for no news at all.
    let column = top;
    // A race is where the player is going for as long as it is on, so it takes
    // the top seat, ahead of everything that merely stays.
    if (state.race) {
      column = this.placeChip(
        chips,
        this.raceText,
        state.race,
        RACE_STYLE,
        1,
        (width, height) => this.clearOfTheCorner({ x: EDGE_MARGIN, y: column.y + column.height + CHIP_GAP, width, height }),
      );
    } else {
      this.raceText.setVisible(false);
    }
    if (state.weather) {
      column = this.placeChip(
        chips,
        this.weatherText,
        [state.weather],
        { fill: WEATHER_STYLE.fill, ink: WEATHER_STYLE.ink },
        1,
        (width, height) => this.clearOfTheCorner({ x: EDGE_MARGIN, y: column.y + column.height + CHIP_GAP, width, height }),
      );
    } else {
      this.weatherText.setVisible(false);
    }
    // Who is raiding with you stays as long as the weather does, so it takes
    // the seat under it for the same reason: the plate is the one that comes
    // and goes. It is a fact about the raid rather than an alarm, so it is the
    // furniture's cream, as the plate is.
    if (state.friend) {
      // The size of the clock on a phone, where a chip's own letters were the
      // smallest thing on the screen (two friends on their first night, 23 Dec
      // 2026) - unless they are the phrase list or a long line, which would
      // reach the clock itself.
      this.friendText.setText([...state.friend]);
      const reach = (Math.ceil(this.friendText.width) + TEXT_PADDING_X * 2 + EDGE_MARGIN * 2) * unit;
      const layer = state.friend.length <= FRIEND_LINES_BIG && reach <= Math.min(stageWidth, ...this.corner.map(({ x }) => x)) ? instrument : chips;
      const under = column;
      const seat = this.placeChip(
        layer,
        this.friendText,
        state.friend,
        { fill: WINDOW_PAPER, ink: WINDOW_INK_VALUE },
        1,
        (width, height) => {
          const { x, y } = this.clearOfTheCorner({
            x: EDGE_MARGIN,
            y: under.y + under.height + CHIP_GAP,
            width: width * layer.unit,
            height: height * layer.unit,
          });
          return { x: x / layer.unit, y: y / layer.unit };
        },
      );
      column = { ...onScreen(seat, layer.unit) };
    } else {
      this.friendText.setVisible(false);
    }
    if (state.place) {
      column = this.placeBoard(state.place, column);
    } else {
      this.placeText.setVisible(false);
    }
    // The stands' cry comes and goes in two seconds, so it takes the last
    // seat: nothing that stays is ever pushed down for it.
    if (state.stands) {
      column = this.placeStands(chips, state.stands, column, timeMs);
    } else {
      this.standsText.setVisible(false);
    }
    // A find comes and goes as quickly, under the cry, landing as the cry does.
    if (state.found) {
      this.placeFound(chips, state.found, column);
    } else {
      this.foundText.setVisible(false);
      this.hideFoundPictures();
    }
  }

  /**
   * A few words on the clock's left, past BLUE's starter where it stands
   * there, in the clock's own box so they read as one thing with it. What they
   * are beside is what they are about, so nothing in the corner moves for them.
   */
  private placeClockWords(layer: Layer, words: string | null, clock: PixelWindowRect, style: ChipStyle, past: number): void {
    if (words === null) {
      this.clockWordsText?.setVisible(false);
      return;
    }
    this.clockWordsText ??= this.createText(CLOCK_FONT_SIZE);
    const rect = this.placeChip(layer, this.clockWordsText, [words], style, 1, (width) => ({ x: clock.x - past - ACE_GAP - width, y: clock.y }));
    this.corner.push(onScreen(rect, layer.unit));
  }

  /**
   * What was knocked off the clock, falling out of it, down past the compass,
   * and lying a moment on the open ground under the corner, clear of both: come
   * to rest on the clock's own edge it ran into the digits. In red on a rim of
   * the clock's paper, so it reads over whatever ground is there.
   */
  private placePrice(price: { readonly words: string; readonly fallen: number } | null, clock: PixelWindowRect, unit: number): void {
    // Under a box drawn over the clock there is no clock for it to have come off.
    if (price === null || !this.clockText.visible) {
      this.priceText?.setVisible(false);
      return;
    }
    this.priceText ??= this.createText(CLOCK_FONT_SIZE).setDepth(HUD_DEPTH + 3);
    const text = this.priceText.setVisible(true).setColor(toCssColor(PRICE_INK)).setText([price.words]);
    wearHalo(text, WINDOW_PAPER);
    const from = clock.y + TEXT_PADDING_Y;
    const rest = Math.max(...this.corner.map((rect) => rect.y + rect.height)) / unit + CHIP_GAP;
    text
      .setScale(unit)
      .setPosition((clock.x + clock.width - TEXT_PADDING_X - Math.ceil(text.width) + 1) * unit, Math.round(from + (rest - from) * price.fallen) * unit);
  }

  /**
   * The time a longer raid is given, over the player's head and then in the
   * air to the clock's own digits, in the clock's letters at the clock's size,
   * so it is a piece of the clock on its way home.
   */
  private flyGift(gift: { readonly words: string; readonly from: ScreenPoint; readonly flown: number } | null, clock: PixelWindowRect, unit: number): void {
    if (!gift) {
      this.giftText?.setVisible(false);
      return;
    }
    this.giftText ??= this.createText(CLOCK_FONT_SIZE).setDepth(HUD_DEPTH + 3);
    const text = this.giftText.setVisible(true).setColor(toCssColor(GAINED_INK)).setText([gift.words]).setScale(unit);
    wearHalo(text, WINDOW_PAPER);
    const width = Math.ceil(text.width) * unit;
    const start = { x: Math.round(gift.from.x - width / 2), y: Math.round(gift.from.y - Math.ceil(text.height) * unit) };
    // Its last digit over the clock's last digit.
    const landed = { x: (clock.x + clock.width - TEXT_PADDING_X) * unit - width, y: (clock.y + TEXT_PADDING_Y) * unit };
    const at = flightPoint(start, landed, gift.flown);
    text.setPosition(at.x, at.y);
  }

  private hideFoundPictures(): void {
    this.foundPicture?.setVisible(false);
    this.jarRoom?.setVisible(false);
    this.jarFill?.setVisible(false);
    this.foundFlyer?.setVisible(false);
  }

  /**
   * A left-column seat moved down past the clock and the compass where it would
   * run into them: on a narrow screen, with the instrument drawn twice over, a
   * long race or a friend's names could reach across to the corner.
   */
  private clearOfTheCorner(seat: Rect): { readonly x: number; readonly y: number } {
    let y = seat.y;
    for (const taken of [...this.corner].sort((a, b) => a.y - b.y)) {
      if (overlaps({ ...seat, y }, taken)) {
        y = taken.y + taken.height + CHIP_GAP;
      }
    }
    return { x: seat.x, y };
  }

  /**
   * Every chip withheld until the next render: for a screen drawn over the
   * whole world while it is paused, which renders nothing until it goes (a
   * place coming up on THE MAP). Drawn, the clock's last digit stood out past
   * the map's X (the fresh-phone hunt, 2 Dec 2026, finding 18).
   */
  public standAside(): void {
    this.frames.clear();
    this.instrument.clear();
    this.boardFrame.clear();
    this.covered = [];
    this.papers = [];
    this.dial = null;
    this.compassPicture?.setVisible(false);
    this.acePicture?.setVisible(false);
    this.hideFoundPictures();
    for (const text of [this.clockText, this.placeText, this.weatherText, this.friendText, this.raceText, this.standsText, this.foundText]) {
      text.setVisible(false);
    }
    this.priceText?.setVisible(false);
    this.clockWordsText?.setVisible(false);
    this.giftText?.setVisible(false);
  }

  /**
   * Left up over a raid that has run out of time, whatever is drawn over the
   * world from this depth on, and gone into the dark with it: the clock at
   * GET OUT 0:00 is the last thing it ever says (`moments/theRise.ts`).
   */
  public goesDark(over: number, [from, to]: readonly [from: number, to: number]): void {
    const pieces = this.pieces();
    pieces.forEach((piece) => piece.setDepth(over + piece.depth));
    this.scene.tweens.add({ targets: pieces, alpha: 0, delay: from, duration: to - from });
  }

  public destroy(): void {
    this.pieces().forEach((piece) => piece.destroy());
  }

  /** Everything of it there is to draw so far. */
  private pieces(): (Phaser.GameObjects.Graphics | Phaser.GameObjects.Text | Phaser.GameObjects.Image)[] {
    return [
      this.frames, this.instrument, this.boardFrame,
      this.clockText, this.placeText, this.weatherText, this.friendText, this.raceText, this.standsText, this.foundText,
      this.priceText, this.clockWordsText, this.giftText,
      this.foundPicture, this.jarRoom, this.jarFill, this.foundFlyer, this.compassPicture, this.acePicture,
    ].filter((piece) => piece !== undefined);
  }

  /**
   * BLUE's starter on the clock's left (`RivalAceView`): its two frames in
   * turn at the clock's pace, on the clock's own plate colour, so it reads as
   * part of the clock rather than a second thing in the corner. While it is
   * still flying there off BLUE (`arriving`) it is the face alone, in the air,
   * and the plate comes up under it as it lands.
   */
  private placeAce(
    layer: Layer,
    ace: RivalAceView,
    clock: PixelWindowRect,
    timeMs: number,
    clockAlpha: number,
    arriving: { readonly from: ScreenPoint; readonly progress: number } | null,
  ): void {
    const { graphics, unit } = layer;
    const plate = { x: clock.x - ACE_GAP - ACE_WIDTH, y: clock.y, width: ACE_WIDTH, height: clock.height };
    const seen = onScreen(plate, unit);
    this.corner.push(seen);
    if (this.under.some((box) => overlaps(seen, box))) {
      this.acePicture?.setVisible(false);
      return;
    }
    this.covered.push(seen);
    if (arriving && arriving.progress < 1) {
      this.flyAce(ace, plate, unit, arriving);
      return;
    }
    const style = CLOCK_STYLES[ace.tone];
    // Its plate breathes with the clock's; the figure stays solid, as the clock's words do.
    const seenThrough = this.behind.some((thing) => overlaps(seen, thing));
    const alpha = seenThrough ? clockAlpha * SEEN_THROUGH_ALPHA : clockAlpha;
    drawPixelWindow(graphics, plate, { fill: style.fill, fillAlpha: alpha, border: WINDOW_BORDER, borderAlpha: seenThrough ? alpha : 1 });
    this.papers.push(seen);
    const second = Math.floor(timeMs / ace.frameMs) % 2 === 1;
    const hop = ace.hops && second ? ACE_HOP : 0;
    const inner = { x: plate.x + 1, y: plate.y + 1, width: plate.width - 2, height: plate.height - 2 };
    const cropX = Math.floor((POKEMON_ICON_SIZE - inner.width + 1) / 2);
    const cropY = ACE_FOOT_ROW - inner.height + 1;
    this.acePicture ??= this.scene.add.image(0, 0, POKEMON_ICON_TEXTURE, 0).setOrigin(0, 0).setScrollFactor(0).setDepth(HUD_DEPTH + 1);
    const frames = pokemonIconFrames(ace.species);
    this.acePicture
      .setTexture(POKEMON_ICON_TEXTURE, frames[second ? 1 : 0])
      .setCrop(cropX, cropY + hop, inner.width, inner.height)
      .setPosition((inner.x - cropX) * unit, (inner.y - cropY - hop) * unit)
      .setScale(unit)
      .setVisible(true);
  }

  /** The face in the air between BLUE's head and its plate by the clock, its first frame, at the plate's own crop. */
  private flyAce(ace: RivalAceView, plate: PixelWindowRect, unit: number, arriving: { readonly from: ScreenPoint; readonly progress: number }): void {
    const inner = { x: plate.x + 1, y: plate.y + 1, width: plate.width - 2, height: plate.height - 2 };
    const cropX = Math.floor((POKEMON_ICON_SIZE - inner.width + 1) / 2);
    const cropY = ACE_FOOT_ROW - inner.height + 1;
    const landed = { x: (inner.x - cropX) * unit, y: (inner.y - cropY) * unit };
    // Its middle on the point it leaves from, as it is over BLUE's head.
    const start = { x: Math.round(arriving.from.x - (cropX + inner.width / 2) * unit), y: Math.round(arriving.from.y - (cropY + inner.height / 2) * unit) };
    const at = flightPoint(start, landed, arriving.progress);
    this.acePicture ??= this.scene.add.image(0, 0, POKEMON_ICON_TEXTURE, 0).setOrigin(0, 0).setScrollFactor(0).setDepth(HUD_DEPTH + 1);
    this.acePicture
      .setTexture(POKEMON_ICON_TEXTURE, pokemonIconFrames(ace.species)[0])
      .setCrop(cropX, cropY, inner.width, inner.height)
      .setPosition(at.x, at.y)
      .setScale(unit)
      .setVisible(true);
  }

  /**
   * The district just walked into, on the map-name board THE HARBOUR names its
   * parts on (`ui/placeBoard.ts`), in the dialogue's size of letter: a cream
   * chip here and a wood board there was one game naming its places two ways
   * (the first session's look, 7 Dec 2026). It drops in from above the screen
   * to its seat in the column, rests, and goes back up, and the seat is kept
   * while it moves, so nothing under it moves either.
   */
  private placeBoard(plate: PlacePlate, above: PixelWindowRect): PixelWindowRect {
    const text = this.placeText.setVisible(true).setText([plate.name]);
    const width = Math.ceil(text.width) + PLACE_BOARD_PADDING.x * 2;
    const height = Math.ceil(text.height) + PLACE_BOARD_PADDING.y * 2;
    const seat = { ...this.clearOfTheCorner({ x: EDGE_MARGIN, y: above.y + above.height + CHIP_GAP, width, height }), width, height };
    const rect = { ...seat, y: Math.round(seat.y - (seat.y + height) * (1 - plate.drop)) };
    if (rect.y + height <= 0 || this.under.some((box) => overlaps(rect, box))) {
      text.setVisible(false);
      return seat;
    }
    this.covered.push(rect);
    // Solid over a figure, as FireRed's popup is and the harbour's board is: it
    // is up three and a half seconds, and a plank faded to half let the person
    // and the flowers under it show through its name - THE WEST BANK over an
    // old woman's hat read as a glitch, not a sign (the first session's look,
    // 9 Dec 2026). A chip that stays, the clock, still fades over one.
    drawPlaceBoard(this.boardFrame, rect);
    text.setPosition(rect.x + PLACE_BOARD_PADDING.x, rect.y + PLACE_BOARD_PADDING.y);
    return seat;
  }

  /**
   * The stands on the radio: the little crowd, and what it shouted, in the
   * left column under everything that stays. A loud cry sets the heads
   * jumping, one after another.
   */
  private placeStands(layer: Layer, stands: { readonly cry: StandsCry; readonly ageMs: number }, below: PixelWindowRect, timeMs: number): PixelWindowRect {
    const cry = STANDS_CRIES[stands.cry];
    const landing = stands.ageMs < STANDS_LANDING_MS ? 1 : 0;
    const rect = this.placeChip(
      layer,
      this.standsText,
      [cry.words],
      { fill: WINDOW_PAPER, ink: cry.alarm ? STANDS_ALARM_INK : WINDOW_INK_VALUE },
      1,
      (width, height) => this.clearOfTheCorner({ x: EDGE_MARGIN, y: below.y + below.height + CHIP_GAP + landing, width, height }),
      CROWD_WIDTH,
    );
    if (!this.standsText.visible) {
      return rect;
    }
    const foot = rect.y + rect.height - TEXT_PADDING_Y;
    const pose = CROWD_POSES[stands.cry];
    CROWD_SHIRTS.forEach((shirt, index) => {
      const jump = cry.loud && Math.floor(timeMs / CROWD_BOB_MS + index) % 2 === 0 ? 1 : 0;
      const left = rect.x + TEXT_PADDING_X + index * (CROWD_PERSON + CROWD_GAP);
      const top = foot - pose.length - jump;
      const inks: Readonly<Record<string, number>> = { H: CROWD_HAIRS[index], S: CROWD_SKIN, K: WINDOW_BORDER, C: shirt };
      pose.forEach((row, y) =>
        [...row].forEach((ink, x) => {
          if (ink !== '.') {
            // What the chip says, as its word is: solid over a figure, where only the paper fades.
            this.frames.fillStyle(inks[ink], 1);
            this.frames.fillRect(left + x, top + y, 1, 1);
          }
        }),
      );
    });
    return rect;
  }

  /**
   * A find walked over: its name, under everything that stays, beside the
   * pack it went into (`ui/packJar.ts`). The find flies off the player's head
   * into the pack, the chip drops a pixel as it lands, as the stands' cry
   * does, and the pack fills to its new level; a find it had no room for
   * flies nowhere, and the pack shakes its head. With no pack to show, the
   * chip has the find's own icon.
   */
  private placeFound(layer: Layer, found: FindChipView, below: PixelWindowRect): void {
    const jar = found.jar;
    const flightMs = jar?.from && !jar.refused ? FIND_FLIGHT_MS : 0;
    const sinceLanding = found.ageMs - flightMs;
    const landing = sinceLanding >= 0 && sinceLanding < STANDS_LANDING_MS ? 1 : 0;
    const rect = this.placeChip(
      layer,
      this.foundText,
      [found.words],
      { fill: WINDOW_PAPER, ink: WINDOW_INK_VALUE },
      1,
      (width, height) => this.clearOfTheCorner({ x: EDGE_MARGIN, y: below.y + below.height + CHIP_GAP + landing, width, height }),
      ICON_SIZE + FOUND_ICON_GAP,
    );
    if (!this.foundText.visible) {
      this.hideFoundPictures();
      return;
    }
    const seat = { x: rect.x + TEXT_PADDING_X - 1, y: rect.y + Math.floor((rect.height - ICON_SIZE) / 2) };
    if (!jar) {
      this.hideFoundPictures();
      this.foundPicture ??= this.scene.add.image(0, 0, iconTextureKey(found.icon)).setOrigin(0, 0).setScrollFactor(0).setDepth(HUD_DEPTH + 1);
      this.foundPicture.setTexture(iconTextureKey(found.icon)).setPosition(seat.x, seat.y).setVisible(true);
      return;
    }
    this.foundPicture?.setVisible(false);
    const shake = jar.refused ? headShake(found.ageMs, JAR_SHAKE_MS) : 0;
    this.placeJar(jar.pack, jarLevel(jar.fill, found.ageMs, flightMs), seat.x + shake, seat.y);
    if (jar.from && found.ageMs < flightMs) {
      // A Pokémon goes in as its party icon, a thing as its own; either way its
      // middle leaves the head and lands on the pack's.
      const caught = found.pokemon !== undefined && isFigureSpecies(found.pokemon) ? found.pokemon : undefined;
      const size = caught ? POKEMON_ICON_SIZE : ICON_SIZE;
      const offset = (size - ICON_SIZE) / 2;
      const start = { x: Math.round(jar.from.x - size / 2), y: Math.round(jar.from.y - size / 2) };
      const at = flightPoint(start, { x: seat.x - offset, y: seat.y - offset }, found.ageMs / flightMs);
      this.foundFlyer ??= this.scene.add.image(0, 0, iconTextureKey(found.icon)).setOrigin(0, 0).setScrollFactor(0).setDepth(HUD_DEPTH + 2);
      if (caught) {
        this.foundFlyer.setTexture(POKEMON_ICON_TEXTURE, pokemonIconFrames(caught)[0]);
      } else {
        this.foundFlyer.setTexture(iconTextureKey(found.icon));
      }
      this.foundFlyer.setPosition(at.x, at.y).setVisible(true);
    } else {
      this.foundFlyer?.setVisible(false);
    }
  }

  /**
   * The pack's own picture, as full as the pack: dim above the level, which is
   * the room left, and bright below it, which is what is in it - filled between
   * the rows of the icon that have paint in them (`PACK_JAR_ROWS`).
   */
  private placeJar(pack: PackItemId, level: number, x: number, y: number): void {
    const rows = PACK_JAR_ROWS[pack];
    const painted = rows.bottom - rows.top + 1;
    const filled = jarRowsFilled(level, painted);
    const surface = rows.bottom + 1 - filled;
    const key = iconTextureKey(packJarIcon(pack));
    this.jarRoom ??= this.scene.add.image(0, 0, key).setOrigin(0, 0).setScrollFactor(0).setDepth(HUD_DEPTH + 1);
    this.jarFill ??= this.scene.add.image(0, 0, key).setOrigin(0, 0).setScrollFactor(0).setDepth(HUD_DEPTH + 1);
    this.jarRoom.setTexture(key).setCrop(0, 0, ICON_SIZE, surface).setAlpha(JAR_EMPTY_ALPHA).setPosition(x, y).setVisible(filled < painted);
    this.jarFill.setTexture(key).setCrop(0, surface, ICON_SIZE, ICON_SIZE - surface).setPosition(x, y).setVisible(filled > 0);
  }

  private createText(fontSize: string): Phaser.GameObjects.Text {
    return this.scene.add
      .text(0, 0, '', {
        fontFamily: GAME_FONT,
        fontSize,
        color: toCssColor(WINDOW_INK_VALUE),
        lineSpacing: CHIP_LINE_SPACING,
      })
      .setScrollFactor(0)
      .setDepth(HUD_DEPTH + 1);
  }

  /**
   * Sizes a chip to its own words, then anchors it. Nothing here has a fixed
   * width: a chip that reserved room for its longest possible label would be
   * covering map for a string it is not showing.
   */
  private placeChip(
    layer: Layer,
    text: Phaser.GameObjects.Text,
    lines: readonly string[],
    style: ChipStyle,
    chipAlpha: number,
    anchor: (width: number, height: number) => { readonly x: number; readonly y: number },
    /** Room kept on the chip's left for a picture drawn there (the stands' crowd). */
    picture = 0,
    /** How far its paper stands out past its edge this moment (`thumpSwell`): its seat and its words stay where they are. */
    swell = 0,
  ): PixelWindowRect {
    text.setVisible(true).setColor(toCssColor(style.ink)).setText([...lines]);
    // Sized by its words alone: an outline they are wearing is not their size.
    const worn = haloOf(text);
    const width = Math.ceil(text.width) - worn + TEXT_PADDING_X * 2 + picture;
    const height = Math.ceil(text.height) - worn + TEXT_PADDING_Y * 2;
    const { x, y } = anchor(width, height);
    const rect = { x: Math.round(x), y: Math.round(y), width, height };
    const { graphics, unit } = layer;
    const seen = onScreen(rect, unit);
    // Still measured and seated, so the chip under it in the column keeps its
    // place; only the drawing is withheld.
    if (this.under.some((box) => overlaps(seen, box))) {
      text.setVisible(false);
      return rect;
    }
    this.covered.push(seen);
    // The paper and its line fade, so what stands behind reads whole; the words do not.
    const seenThrough = this.behind.some((thing) => overlaps(seen, thing));
    const alpha = seenThrough ? chipAlpha * SEEN_THROUGH_ALPHA : chipAlpha;
    const drawn = { x: rect.x - swell, y: rect.y - swell, width: rect.width + swell * 2, height: rect.height + swell * 2 };
    drawPixelWindow(graphics, drawn, { fill: style.fill, fillAlpha: alpha, border: WINDOW_BORDER, borderAlpha: seenThrough ? alpha : 1 });
    if (graphics === this.instrument) {
      this.papers.push({ ...onScreen(drawn, unit), ...(seenThrough ? { through: { fill: style.fill, alpha } } : {}) });
    }
    if (style.heavy) {
      graphics.fillStyle(WINDOW_BORDER, alpha);
      graphics.fillRect(drawn.x + 2, drawn.y + 1, drawn.width - 4, 1);
      graphics.fillRect(drawn.x + 2, drawn.y + drawn.height - 2, drawn.width - 4, 1);
      graphics.fillRect(drawn.x + 1, drawn.y + 2, 1, drawn.height - 4);
      graphics.fillRect(drawn.x + drawn.width - 2, drawn.y + 2, 1, drawn.height - 4);
    }
    // Their paper round the words while it fades, and the words back where
    // they stand without it: Phaser sets them in by half the outline's width.
    wearHalo(text, seenThrough ? style.fill : null);
    const inset = Math.round(haloOf(text) / 2);
    text
      .setScale(unit)
      .setPosition((rect.x + TEXT_PADDING_X + picture - inset) * unit, (rect.y + TEXT_PADDING_Y - inset) * unit)
      .setAlpha(chipAlpha);
    return rect;
  }

  /**
   * The compass (`world/raidCompass.ts`), pixel by pixel into the chips' own
   * graphics, under the clock with its right edge on the clock's. Withheld
   * under a box drawn over the HUD, and seen through over a figure, as every
   * chip is - and drawn round a person standing under it, never over them.
   */
  private placeCompass(layer: Layer, compass: CompassView, clock: PixelWindowRect): void {
    const { graphics, unit } = layer;
    const rect = {
      x: clock.x + clock.width - COMPASS_SIZE,
      y: clock.y + clock.height + CHIP_GAP,
      width: COMPASS_SIZE,
      height: COMPASS_SIZE,
    };
    const seen = onScreen(rect, unit);
    this.corner.push(seen);
    if (compass.picture) {
      this.corner.push(onScreen(this.compassPlate(rect), unit));
    }
    if (this.under.some((box) => overlaps(seen, box))) {
      return;
    }
    // The plate stands aside whole while somebody is behind it: a picture of a
    // thing drawn over a person hides them as surely as a dial does.
    if (compass.picture && !silhouettesCover(this.people, onScreen(this.compassPlate(rect), unit))) {
      this.placeCompassPicture(layer, compass.picture, rect);
    }
    this.covered.push(seen);
    this.dial = seen;
    const alpha = this.behind.some((thing) => overlaps(seen, thing)) ? SEEN_THROUGH_ALPHA : 1;
    const inks = COMPASS_INKS[compass.mode];
    // Only somebody under the dial is asked about, pixel by pixel.
    const people = this.people.filter((person) => overlaps(person.rect, seen));
    for (const pixel of compassPixels(compass.point)) {
      // Somebody stood under the dial is drawn whole: it is drawn round them,
      // as if they stood in front of it, needle and all.
      if (people.length > 0 && silhouettesCover(people, { x: (rect.x + pixel.x) * unit, y: (rect.y + pixel.y) * unit, width: unit, height: unit })) {
        continue;
      }
      const ink = pixel.ink === 'rim' && compass.flash ? COMPASS_FLASH_RIM : inks[pixel.ink];
      // The needle is what is read, so it stays solid, as a chip's words do.
      graphics.fillStyle(ink, pixel.ink === 'needle' || pixel.ink === 'pin' ? 1 : alpha);
      graphics.fillRect(rect.x + pixel.x, rect.y + pixel.y, 1, 1);
    }
  }

  /** The plate of what the compass is after, on the dial's left, in the instrument's own pixels. */
  private compassPlate(dial: Rect): Rect {
    const side = ICON_SIZE + COMPASS_PLATE_INSET * 2;
    // Its middle on the dial's, to the nearest whole pixel: a square beside a circle is read by its middle.
    return { x: dial.x - COMPASS_PICTURE_GAP - side, y: dial.y - Math.floor((side - dial.height) / 2), width: side, height: side };
  }

  /**
   * What the compass is after, on the dial's left: the same picture the thing
   * has on Oak's wireless (`ui/OakWireless.ts`), so a needle is never to
   * nobody knows what. It stands on a plate of its own, as the clock does: a
   * red bicycle drawn straight onto a red roof was no picture at all. The
   * plate is seen through over a figure, and the picture stays solid, as the
   * needle does.
   */
  private placeCompassPicture(layer: Layer, picture: CompassPicture, dial: Rect): void {
    const { graphics, unit } = layer;
    const plate = this.compassPlate(dial);
    const seen = onScreen(plate, unit);
    this.covered.push(seen);
    const seenThrough = this.behind.some((thing) => overlaps(seen, thing));
    const alpha = seenThrough ? SEEN_THROUGH_ALPHA : 1;
    drawPixelWindow(graphics, plate, { fill: WINDOW_PAPER, fillAlpha: alpha, border: WINDOW_BORDER, borderAlpha: alpha });
    this.papers.push(seen);
    const rect = { x: plate.x + COMPASS_PLATE_INSET, y: plate.y + COMPASS_PLATE_INSET, width: ICON_SIZE, height: ICON_SIZE };
    if ('pin' in picture) {
      const inset = Math.floor((ICON_SIZE - WIRELESS_PIN_SIZE) / 2);
      paintWirelessPin(
        (x, y, colour, width = 1, height = 1) => {
          graphics.fillStyle(colour, 1);
          graphics.fillRect(x, y, width, height);
        },
        picture.pin,
        rect.x + inset,
        rect.y + inset,
      );
      return;
    }
    this.compassPicture ??= this.scene.add.image(0, 0, iconTextureKey('poke-ball')).setOrigin(0, 0).setScrollFactor(0).setDepth(HUD_DEPTH + 1);
    if ('face' in picture) {
      // The sixteen rows of a figure that are its face, as the wireless cuts them.
      const top = Math.max(0, Math.min(16, picture.face.headY - 1));
      this.compassPicture.setTexture(picture.face.key, picture.face.frame).setCrop(0, top, ICON_SIZE, ICON_SIZE).setPosition(rect.x * unit, (rect.y - top) * unit);
    } else {
      this.compassPicture.setTexture(iconTextureKey(picture.icon)).setCrop().setPosition(rect.x * unit, rect.y * unit);
    }
    this.compassPicture.setScale(unit).setVisible(true);
  }
}

/** How wide an outline a chip's words are wearing: Phaser adds it to their size. */
function haloOf(text: Phaser.GameObjects.Text): number {
  return text.style.strokeThickness;
}

/**
 * Puts a chip's paper round its words (`SEEN_THROUGH_HALO`), or takes it off,
 * and only when that changes, because either draws the words again. The lines
 * close up by the outline's width, which Phaser adds to every line's height, so
 * a chip of two lines keeps its spacing whether or not it is wearing one.
 */
function wearHalo(text: Phaser.GameObjects.Text, paper: number | null): void {
  const thickness = paper === null ? 0 : SEEN_THROUGH_HALO;
  const colour = paper === null ? text.style.stroke : toCssColor(paper);
  if (text.style.strokeThickness === thickness && text.style.stroke === colour) {
    return;
  }
  text.setLineSpacing(CHIP_LINE_SPACING - thickness).setStroke(colour, thickness);
}
