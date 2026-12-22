import { keycapMarkup } from '../ui/keycaps';
import { LOST_HAUL_KEEPS } from '../run/lostHaul';
import { honoursWorn } from '../look/gymHonours';
import { readLook } from '../look/look';
import { lookTexture } from '../look/lookTexture';
import type { Direction } from '../movement/gridMovement';
import { CHARACTER_FRAME_HEIGHT, CHARACTER_FRAME_WIDTH, CHARACTER_SHEET_COLUMNS, getIdleFrame } from '../playerFrames';
import Phaser from 'phaser';
import { moodOfRaid } from '../base/arenaCrowd';
import { currentTry, homeAfterRaid, recordWalkedOut } from '../maker/tryIt';
import { countPlay, raidEnding } from '../analytics/playCounter';
import { friendRoom } from '../raidRoom/friendRoom';
import { audioManager } from '../audio/AudioManager';
import { isPlaytestRun } from '../dev/playtestMode';
import { nextStepCard, vaultOf, whereSentences, type NextStepCard } from '../hub/nextStep';
import { resultMoment, type HaulStow, type ResultMoment } from '../run/resultMoment';
import { SaveManager } from '../save/SaveManager';
import { levelText } from '../pokemon/levelText';
import { formatElapsedClock, formatRaidClock } from '../run/raidClock';
import { keepNamesWhole } from '../ui/keepNamesWhole';
import { LOSS_STANDING, LOSS_WHERE, lossMoment, type LossMoment, type LossPile, type LossThing } from '../run/lossMoment';
import { describeGroup, ledgerCount } from '../run/extractionReport';
import type {
  ExtractionReport,
  ReportContract,
  ReportMission,
  ReportGroup,
  ReportItem,
  ReportPokemon,
} from '../run/extractionReport';
import { keepResult, resultRead } from '../run/resultKept';
import { formatMoney, isCurrency, itemAmountFor, itemCountTag } from '../items';
import { publicAssetUrl } from '../publicAssetUrl';
import { pokemonSpritePath } from '../pokemon/pokemonSprites';
import { frontPicSeat } from './battlePresentation';
import { BRIEFING_ICONS, iconMarkup, iconUrl, itemIcon, itemIconName, objectiveIcon, WORLD_ICONS } from '../ui/icons';
import { missionRibbonMarkup } from '../ui/missionRibbon';
import { hunterPlateUrl, hunterSticker } from '../ui/hunterPlateArt';
import { inkStampMarkup } from '../ui/inkStamp';
import { MenuOverlay } from '../ui/MenuOverlay';
import { READING_PANES } from '../ui/menuFocus';
import { whenPicturesDrawn } from '../ui/menuPictures';
import type { SceneDescription } from '../dev/testDescribe';
import { formatExperience } from '../ui/pokemonSummary';
import { pixelCommitBar, pixelHpBar, pixelScreen, pixelShinyStar, pixelTag, pixelWindow } from '../ui/pixelUi';
import { pixelMonIconForDex } from '../ui/monIcon';
import { coverPicture } from '../display/coverPicture';
import { chartSheetsFor } from '../ui/chartSheets';
import { groundPatch, type PatchFrame } from '../world/groundPatch';
import { hunterRival } from '../world/hunters';
import { getWorldMap } from '../worldMap';

export interface ExtractionSceneData {
  readonly report: ExtractionReport;
  /**
   * What a raid that got out stands in front of: home, as the ride there ended
   * (`RideHomeScene`), or where nobody rode - reduced motion, a map maker's
   * try - the world's last frame, the place it got out of
   * (`WorldScene.handOverWithThePlace`). Absent, the stage stands on black.
   */
  readonly place?: HTMLImageElement | HTMLCanvasElement;
  /** Come back to with the title's CONTINUE, closed before it was put away (`run/resultKept.ts`): the raid's end is counted already. */
  readonly again?: true;
}

/** The texture the place a raid got out of is held in, one raid at a time. */
const PLACE_TEXTURE = 'raid-result-place';

/**
 * The raid result screen: the one place a finished raid is accounted for.
 *
 * It replaces the queue of dialogue boxes that used to narrate an extraction, so
 * the payoff of the loop is a screen rather than five sentences. It serves a wipe
 * too, because the accounting is the same three questions - what you take home,
 * what the secure slot was worth, and what the raid cost - and answering them in
 * two different places is how they drift apart. The losing view is styled as a
 * loss: no accent green, no reward framing, and the ledger names what is gone.
 */
/**
 * How long the way out of the screen stays disabled after it opens.
 *
 * A raid resolves out of a dialogue the player is already tapping through, and
 * without this the same tap that closed the last battle line dismisses the
 * result before it has been read.
 *
 * Both ways in are held: the button is disabled, and the scene's own key
 * listener refuses until the same moment.
 */
const INPUT_LOCK_MS = 900;

/** The longest the stage waits for its pictures before it plays anyway. */
const MOMENT_PICTURE_WAIT_MS = 500;
/** The money starts counting as the headline lands, and counts in this many steps, this far apart. */
const MONEY_COUNT_DELAY_MS = 350;
const MONEY_COUNT_STEPS = 16;
const MONEY_COUNT_STEP_MS = 40;
/** With nothing to fly into the chest, how long after the stage starts its team's bars fill. */
const NOTHING_TO_STOW_MS = 900;
/** How long a lost raid's card is up before its tune: the keys are let go of first (`INPUT_LOCK_MS`). */
const LOSING_WAITS_MS = 1200;

/**
 * What the result screen says for a raid another window settled while this one
 * was away (`ExtractionReport.settledElsewhere`): the base took it for
 * abandoned - the pack lost, the team home as it set out - so nothing this
 * raid found or did was written, and the screen says that rather than an
 * account of a haul that never reached BILL'S PC (the vale hunt, finding 1).
 */
export const SETTLED_ELSEWHERE = {
  headline: 'ANOTHER WINDOW SETTLED THIS RAID.',
  summary: 'This window was away so long that the game, opened in another, took the raid for abandoned.',
  ledger: 'Nothing this raid found or did reached BILL’S PC. Your pack was lost with what was in it, as an abandoned raid’s is.',
  team: "Your team went home from the other window, as it set out. What it did out here doesn't count.",
  note: 'Nothing here was banked: your base is as the other window left it.',
} as const;

/**
 * The same screen for a raid another window took up where this one left it
 * (`ExtractionReport.takenUpElsewhere`, `run/raidResume.ts`): nothing was
 * settled and nothing lost - the raid is still out, in the other window - so
 * this one only says that what it did after it went quiet does not count.
 */
export const TAKEN_UP_ELSEWHERE = {
  place: 'Raid in another window',
  headline: 'YOUR OTHER WINDOW HAS THIS RAID.',
  summary: 'This window was away, and the game, opened in another, picked the raid up where it stood.',
  ledger: 'Nothing this window did after it went quiet counts. Your pack and everything in it are still out on the raid.',
  team: 'Your team is still out, on the raid in the other window.',
  title: 'Still out in another window',
  note: 'Nothing here was banked: finish the raid in the other window.',
} as const;

/**
 * The result screen's row for a mission whose thing came home: the thing, its
 * name on Oak's red ribbon, stamped HOME in his red as a banked job is stamped
 * DONE - it is done once it is handed over, at base. It once said "Take it to
 * Nurse Joy." under the ribbon, an advice line over a walk Oak takes the
 * player on himself, to whoever wants it (the first-missions hunt, 6 Dec 2026).
 */
export function missionRow(mission: ReportMission, struck = false): string {
  return `<div class="px-row has-icon is-secured job-row mission-row">${mission.itemId === undefined ? iconMarkup('poke-ball', '') : itemIcon(mission.itemId, '')}<span class="px-row-main">${missionRibbonMarkup(mission)}</span><span class="job-stamp${struck ? ' is-struck' : ''}" data-mission-stamp>${inkStampMarkup('HOME')}</span></div>`;
}

/**
 * The result screen's row for the job a raid carried. Banked, it is the job as
 * Oak's cork board pinned it up - its picture and its name - stamped DONE: the
 * stamp is drawn waiting and comes down as the screen answers, with the thump
 * the fanfare starts on. It was a sentence, "Job done: Find the blue case in
 * Greystone Vale and carry it home" (the captain, 3 Dec 2026: "walls of
 * text"). Unpaid, it still says which job and why, because that is news.
 *
 * `struck` is a row drawn once the screen has answered - the full account,
 * opened from the stage - where the stamp is already down and lands as the
 * row appears.
 */
export function jobRow(contract: ReportContract, struck = false): string {
  const reward = `<small class="px-wrap">${escapeHtml(contract.reward)}</small>`;
  if (contract.complete && contract.name && contract.icon) {
    return `<div class="px-row has-icon is-secured job-row">${iconMarkup(contract.icon, '')}<span class="px-row-main"><strong class="px-wrap">${escapeHtml(contract.name)}</strong>${reward}</span><span class="job-stamp${struck ? ' is-struck' : ''}" data-job-stamp>${inkStampMarkup('DONE')}</span></div>`;
  }
  return `<div class="px-row has-icon${contract.complete ? ' is-secured' : ''}">${objectiveIcon('Contract')}<span class="px-row-main"><strong class="px-wrap">Job ${contract.complete ? 'done' : 'unpaid'}: ${escapeHtml(contract.description)}</strong>${reward}</span></div>`;
}

export class ExtractionScene extends Phaser.Scene {
  private overlay!: MenuOverlay;
  private report!: ExtractionReport;
  private leaving = false;
  private locked = true;
  /** A raid opens on its moment (`run/resultMoment.ts`, `run/lossMoment.ts`); this is whether the full report has been asked for. */
  private fullReport = false;
  /** The haul's chime waits for the screen to answer: set when reduced motion draws it already stowed. */
  private chimeAtLock = false;
  /** Come back to: this raid's end has been counted (`ExtractionSceneData.again`). */
  private again = false;
  /** Home, or the place the raid got out of, when a picture of it was handed over. */
  private place: HTMLImageElement | HTMLCanvasElement | null = null;

  public constructor() {
    super('extraction');
  }

  /**
   * Phaser reuses one instance per scene key, so every field describing the last
   * result outlives it. Everything a result sets is cleared in `init`.
   */
  /** How the raid ended, for test mode's `describe()` and its event log (`dev/testDescribe.ts`). */
  public describeForTest(): SceneDescription {
    const report = this.report;
    return report
      ? {
          outcome: report.outcome,
          cause: report.cause ?? null,
          headline: report.headline,
          clock: report.clockLabel,
          contract: report.contract ? { done: report.contract.complete, reward: report.contract.reward } : null,
          exit: report.eyebrow,
        }
      : {};
  }

  public init(data: ExtractionSceneData): void {
    this.report = data.report;
    this.place = data.place ?? null;
    this.again = data.again === true;
    this.leaving = false;
    this.locked = true;
    this.fullReport = false;
    this.chimeAtLock = false;
  }

  public create(): void {
    // A map maker's TRY IT that ended through an exit is the walk the last
    // check asks for, recorded against the version of the draft it was.
    const attempt = currentTry();
    if (attempt && this.report.outcome === 'ESCAPED') {
      recordWalkedOut(attempt);
    }
    if (!attempt && !this.again) {
      countPlay({ kind: 'raid-end', detail: raidEnding(this.report) });
    }
    // Every raid ends here, and a raid with a friend is the room's whole
    // purpose: the room is left, and the friend sees this player go at once
    // and raids on alone (`raidRoom/friendRoom.ts`). A room can only be raided
    // on its own map (`HubScene.startRun`), so any raid ending is its raid's.
    friendRoom()?.leave();
    // With the place handed over there is nothing to fade in from: the world's
    // last frame is this scene's first, and the screen dims it as it arrives.
    if (!this.standInThePlace()) {
      this.cameras.main.fadeIn?.(200, 0, 0, 0);
    }
    // Out, it has been playing since they were (`WorldScene.extractThrough`), and goes on.
    // Lost, there is nothing yet: the black they came up through, and the card before what it has to say.
    if (this.report.outcome === 'ESCAPED') {
      void audioManager.startTheme('gettingOut');
    } else {
      audioManager.stopTheme();
      this.time.delayedCall(LOSING_WAITS_MS, () => void audioManager.startTheme('losing'));
    }
    this.overlay = new MenuOverlay(this, 'extraction-menu', (event) => this.handleKey(event));
    this.overlay.root.setAttribute('aria-label', 'Raid result');
    this.showReport(INPUT_LOCK_MS);
    // Drawn, so it is safe to come back to until it is put away.
    keepResult(new SaveManager(), this.report);
  }

  /**
   * Draws the place the raid got out of over the whole canvas, exactly where
   * the world drew it, so the result's screen dims it rather than replacing it
   * with black, and over the whole canvas again whenever it is resized
   * (`coverPicture`). False when no picture was handed over.
   */
  private standInThePlace(): boolean {
    const place = this.place;
    if (!place || this.report.outcome !== 'ESCAPED' || place.width === 0) {
      return false;
    }
    if (this.textures.exists(PLACE_TEXTURE)) {
      this.textures.remove(PLACE_TEXTURE);
    }
    if (place instanceof HTMLImageElement) {
      this.textures.addImage(PLACE_TEXTURE, place);
    } else {
      this.textures.addCanvas(PLACE_TEXTURE, place);
    }
    const picture = this.add.image(0, 0, PLACE_TEXTURE).setOrigin(0.5, 0.5);
    // Laid again whenever the stage is resized - a phone's address bar sliding
    // away, a phone turned - or it is left short of the stage it stood in.
    const lay = (): void => {
      const cover = coverPicture(place, { width: this.scale.width, height: this.scale.height });
      picture.setPosition(cover.x, cover.y).setScale(cover.scale);
    };
    lay();
    this.scale.on(Phaser.Scale.Events.RESIZE, lay);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, lay));
    return true;
  }

  /**
   * Every account this screen gives stands on the wood floor (`wood-floor`):
   * the moment, the full report, a lost raid's, a raid settled elsewhere. All
   * of them in the menus' one pixel: the moment was drawn in the world's own
   * (`px-world`) until one text size for every menu (the cynic's row 3). It
   * keeps a short help strip of its own (`is-moment`).
   */
  private dressForWhatIsShown(): void {
    this.overlay.root.classList.toggle('is-moment', this.momentToShow() !== null || this.lossToShow() !== null);
    this.overlay.root.classList.add('wood-floor');
  }

  /** The moment this screen is showing, or null while it shows an account: the full report, a map maker's try, a raid settled elsewhere. */
  private momentToShow(): ResultMoment | null {
    return this.fullReport || currentTry() || this.report.settledElsewhere ? null : resultMoment(this.report);
  }

  /** The card a lost raid opens on (`run/lossMoment.ts`), or null while the screen shows an account, as `momentToShow`. */
  private lossToShow(): LossMoment | null {
    return this.fullReport || currentTry() || this.report.settledElsewhere ? null : lossMoment(this.report);
  }

  private showReport(lockMs: number): void {
    this.overlay.root.classList.add('pixel-ui');
    this.overlay.root.innerHTML = this.markup();
    this.dressForWhatIsShown();
    // Measured now rather than when the cursor lands, which waits out the lock:
    // the screen a player reads first is the one with its MORE strips drawn.
    this.overlay.layout();
    this.layoutOncePopped();
    const control = this.overlay.root.querySelector<HTMLButtonElement>('[data-continue]')!;
    control.onclick = () => this.leave();
    control.disabled = true;
    this.hookFullReport();
    this.hookMoment();
    this.time.delayedCall(lockMs, () => {
      this.locked = false;
      control.disabled = false;
      // The raid's own ending has already sounded on the way here. The one
      // thing this screen adds is the contract, and it says so as the screen
      // becomes answerable: played on arrival it landed 0.7s behind the
      // extraction jingle, two rising phrases running into each other. The
      // contract's fanfare says what the sack's chime would, so it is the one.
      if (this.contractToSound()) {
        // The stamp comes down on the job as the sound's thump does.
        this.overlay.root.querySelector('[data-job-stamp]')?.classList.add('is-struck');
        audioManager.play('contractBanked');
        this.strikeMissionStamps();
      } else if (this.chimeAtLock) {
        audioManager.play('haulStowed');
        this.strikeMissionStamps();
      } else {
        this.strikeMissionStamps();
      }
      this.chimeAtLock = false;
      // Focus only lands once the button can act on it, so the first keypress a
      // player makes after reading is the one that leaves.
      this.cursorToWhatIsRead();
    });
  }

  /**
   * Reached through the overlay's own claim on the keyboard, which is what gives
   * this screen a keyboard at all: WorldScene and BattleScene both capture SPACE
   * and ENTER on the game's KeyboardManager, and those captures outlive the scene
   * that asked for them, so without the overlay owning the keys first Phaser
   * would `preventDefault()` every SPACE and ENTER and leave this screen
   * mouse-only. See `overlayKeyboard.ts`.
   */
  private handleKey(event: KeyboardEvent): void {
    if (this.locked) {
      return;
    }
    // The arrows walk between the panes and read on through a long one - the
    // ledger has no control in it, so before this the end of a long contract
    // could only be reached with the mouse wheel.
    if (this.overlay.moveCursor(event.key)) {
      event.preventDefault();
      return;
    }
    if ((event.key === 'l' || event.key === 'L') && !this.fullReport) {
      event.preventDefault();
      this.openFullReport();
      return;
    }
    if (!['Enter', ' ', 'Escape'].includes(event.key)) {
      return;
    }
    event.preventDefault();
    // The cursor walked over to FULL REPORT: that is what OK presses.
    if (event.key !== 'Escape' && (event.target as Element | null)?.hasAttribute?.('data-full-report') === true) {
      this.openFullReport();
      return;
    }
    this.leave();
  }

  /** Brings each mission's HOME stamp down, as the screen becomes answerable. */
  private strikeMissionStamps(): void {
    for (const stamp of this.overlay.root.querySelectorAll('[data-mission-stamp]')) {
      stamp.classList.add('is-struck');
    }
  }

  private contractToSound(): boolean {
    return this.report.outcome === 'ESCAPED' && this.report.contract?.complete === true;
  }

  /**
   * The stage a raid that got out opens on comes to life once its pictures
   * are drawn (`ui/menuPictures.ts`), so nothing flies as a blank box: the
   * headline lands, the pack and the team come on, the chest drops and opens,
   * the money counts up, each thing flies from the pack into the chest with a
   * thud of its own, and as the last is in the lid shuts, the chime sounds,
   * the team's bars fill and the next thing comes in. The flights are CSS and
   * each landing is what sounds, so the sound is never ahead of or behind the
   * picture on a slow frame. A contract's fanfare says the same and more as
   * the screen answers, so the chime stays quiet then. Reduced motion draws it
   * all already there, and the chime waits for the screen to answer, or it
   * runs into the extraction jingle.
   */
  private hookMoment(): void {
    const stage = this.overlay.root.querySelector<HTMLElement>('[data-moment-stage]');
    if (!stage) {
      return;
    }
    if (stage.hasAttribute('data-loss-stage')) {
      this.hookLoss(stage);
      return;
    }
    fitMomentStage(stage);
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => fitMomentStage(stage)).observe(stage);
    }
    const counter = stage.querySelector<HTMLElement>('[data-money-count]');
    const money = Number(counter?.dataset.moneyCount ?? 0);
    const things = [...stage.querySelectorAll<HTMLElement>('[data-stow-thing]')];
    const cells = [...stage.querySelectorAll<HTMLElement>('.moment-home-cell')];
    const still = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    if (still) {
      // Not `is-playing`: every move hangs off that, and none of them is to play.
      stage.classList.add('is-still');
      if (counter) counter.textContent = formatMoney(money);
      this.chimeAtLock = things.length > 0;
      return;
    }
    let landed = 0;
    for (const [at, thing] of things.entries()) {
      thing.addEventListener('animationend', (event) => {
        if (event.animationName !== 'moment-across' || !stage.isConnected) {
          return;
        }
        landed += 1;
        cells[at]?.classList.add('is-in');
        if (landed < things.length) {
          audioManager.play('haulDrop');
          return;
        }
        // The last thing is in: the lid shuts, and what the raid earned its team is counted.
        stage.classList.add('is-stowed');
        if (!this.contractToSound()) {
          audioManager.play('haulStowed');
        }
      });
    }
    void whenPicturesDrawn(stage, MOMENT_PICTURE_WAIT_MS).then(() => {
      if (!stage.isConnected) {
        return;
      }
      stage.classList.add('is-playing');
      if (things.length === 0) {
        // Nothing to carry over: the bars fill and the card comes in once the team is on.
        this.time.delayedCall(NOTHING_TO_STOW_MS, () => stage.classList.add('is-stowed'));
      }
      if (counter && money > 0) {
        this.time.delayedCall(MONEY_COUNT_DELAY_MS, () => this.countMoney(counter, money));
      }
    });
  }

  /**
   * The loss card comes to life as the win's stage does, once its pictures are
   * drawn: the deed, then the team and the places, then each thing out of the
   * pack in turn - into THE CHEST, onto the bag where they fell, or down and
   * gone - each landing in the row under its place as it gets there, with a
   * thud for what is kept and one fall for what is lost. As the last lands the
   * lid shuts, the pack greys and the next thing comes in. Reduced motion draws
   * it as it ends.
   */
  private hookLoss(stage: HTMLElement): void {
    const where = lossMoment(this.report)?.fell;
    const fit = (): void => {
      fitMomentStage(stage);
      if (where) {
        paintWhereTheyFell(stage, where);
      }
    };
    fit();
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(fit).observe(stage);
    }
    const things = [...stage.querySelectorAll<HTMLElement>('[data-stow-thing]')];
    const cells = new Map([...stage.querySelectorAll<HTMLElement>('[data-land]')].map((cell) => [cell.dataset.land, cell]));
    const still = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    if (still) {
      stage.classList.add('is-still');
      cells.forEach((cell) => cell.classList.add('is-in'));
      return;
    }
    let landed = 0;
    let fell = false;
    for (const thing of things) {
      thing.addEventListener('animationend', (event) => {
        // Its own move, not the arc its picture rides inside it.
        if (event.target !== thing || !stage.isConnected) {
          return;
        }
        landed += 1;
        cells.get(thing.dataset.lands)?.classList.add('is-in');
        if (!thing.classList.contains('is-gone')) {
          audioManager.play('haulDrop');
        } else if (!fell) {
          fell = true;
          audioManager.play('lossTaken');
        }
        if (landed === things.length) {
          stage.classList.add('is-stowed');
          if (stage.querySelector('.moment-chest, .moment-mate')) {
            audioManager.play('secureHeld');
          }
        }
      });
    }
    void whenPicturesDrawn(stage, MOMENT_PICTURE_WAIT_MS).then(() => {
      if (!stage.isConnected) {
        return;
      }
      stage.classList.add('is-playing');
      if (things.length === 0) {
        this.time.delayedCall(NOTHING_TO_STOW_MS, () => stage.classList.add('is-stowed'));
      }
    });
  }

  /** The money banked counting up from nothing, a plink every few steps, as a till does. */
  private countMoney(counter: HTMLElement, money: number): void {
    const steps = Math.min(MONEY_COUNT_STEPS, money);
    const tick = (step: number) => {
      if (!counter.isConnected) {
        return;
      }
      counter.textContent = formatMoney(Math.round((money * step) / steps));
      if (step % 3 === 0 || step === steps) {
        audioManager.play('coinPlink');
      }
      if (step < steps) {
        this.time.delayedCall(MONEY_COUNT_STEP_MS, () => tick(step + 1));
      }
    };
    tick(1);
  }

  /**
   * The pack the raid was carried in and the chest at home, with each thing
   * the raid put there going from one to the other: it flies out of the pack
   * in an arc, lands in the open chest, and its count pops over the lid. The
   * captain could not tell what the sack that stood here first meant (26 Nov
   * 2026); these are the two things he owns and knows, the pack he chose at
   * the rack and THE CHEST in his house, in their own pictures. A raid the
   * browser could not save put nothing in the chest, so none is drawn.
   */
  private haulMarkup(moment: ResultMoment): string {
    const stow = moment.stow;
    const pack = `<span class="moment-pack"><img src="${iconUrl(itemIconName(moment.packItemId))}" alt="" /></span>`;
    if (!this.report.saved) {
      const held = moment.picture?.kind === 'item' ? `<img class="moment-held" src="${iconUrl(itemIconName(moment.picture.itemId))}" alt="" />` : '';
      return `<div class="moment-haul is-unsaved">${pack}${held}</div>`;
    }
    const flights = stow
      ? [
          ...stow.things.map(
            (thing, index) =>
              `<span class="moment-flight" data-stow-thing style="--at: ${index}"><i><img src="${iconUrl(itemIconName(thing.itemId))}" alt="" /></i></span><span class="moment-plus" style="--at: ${index}">+${thing.quantity}</span>`,
          ),
          ...(stow.more > 0 ? [`<span class="moment-flight is-more" data-stow-thing style="--at: ${stow.things.length}"><i>+${stow.more}</i></span>`] : []),
        ].join('')
      : '';
    const said = stow
      ? `${[...stow.things.map((thing) => itemAmountFor(thing.itemId, thing.quantity)), ...(stow.more > 0 ? [`${stow.more} more`] : [])].join(', ')}, out of your pack and into THE CHEST`
      : 'Your pack and THE CHEST: nothing to put in';
    return `<div class="moment-haul" data-haul-stow role="img" aria-label="${escapeHtml(said)}">${pack}<span class="moment-chest"></span><span class="moment-ring"></span>${flights}</div>`;
  }

  /**
   * What is in the chest now, a square a thing: each fills as its thing lands,
   * with how many on its corner as BAG writes it.
   */
  private trayMarkup(stow: HaulStow): string {
    const cells = [
      ...stow.things.map(
        (thing) =>
          `<span class="moment-home-thing"><img src="${iconUrl(itemIconName(thing.itemId))}" alt="" /></span>${
            thing.quantity > 1 ? `<span class="moment-home-count">${escapeHtml(itemCountTag(thing.itemId, thing.quantity))}</span>` : ''
          }`,
      ),
      ...(stow.more > 0 ? [`<span class="moment-home-thing is-more">+${stow.more}</span>`] : []),
    ];
    return `<div class="moment-home" aria-hidden="true">${cells.map((cell) => `<span class="moment-home-cell">${cell}</span>`).join('')}</div>`;
  }

  /**
   * The team that walked out, standing on the stage as big as it stands in a
   * fight: each with the bar of what it earned filling under it, and its new
   * level over it when it grew. A Pokémon caught this raid comes on last,
   * marked new; a gym honour just won is the player themselves, turning round
   * in it at the head of the line. One that fainted on the way is carried home
   * grey, as TEAM and the party draw a fainted Pokémon: it stood there in
   * full colour, LV 6! over it, while Oak said it needed JOY (the second
   * session's look, 9 Dec 2026).
   */
  private teamMarkup(moment: ResultMoment): string {
    const mates = moment.team.map((mate, index) => {
      const grew = mate.level > mate.fromLevel;
      const fainted = mate.currentHp <= 0;
      const said = `${mate.name}, level ${mate.level}${grew ? `, up from ${mate.fromLevel}` : ''}${fainted ? ', fainted' : ''}`;
      return `<span class="moment-mate${grew ? ' is-grown' : ''}${fainted ? ' is-fainted' : ''}" style="--at: ${index}; ${seatOf(mate.dexId)}" role="img" aria-label="${escapeHtml(said)}"><img src="${publicAssetUrl(
        pokemonSpritePath('front', mate.dexId, mate.shiny === true),
      )}" alt="" />${grew ? `<span class="moment-grew">Lv ${mate.level}!</span>` : ''}<span class="moment-xp"><i style="--from: ${percent(mate.barFrom)}; --to: ${percent(mate.barTo)}"></i></span></span>`;
    });
    const caught = this.report.ledgerFound.pokemon.map(
      (pokemon, index) =>
        `<span class="moment-mate is-new" style="--at: ${moment.team.length + index}; ${seatOf(pokemon.dexId)}" role="img" aria-label="${escapeHtml(`${pokemon.name}, caught this raid`)}"><img src="${publicAssetUrl(
          pokemonSpritePath('front', pokemon.dexId, pokemon.shiny === true),
        )}" alt="" /><span class="moment-grew">New!</span></span>`,
    );
    const honour = moment.picture?.kind === 'honour' ? this.honourPicture() : '';
    const all = [...mates, ...caught];
    if (all.length === 0 && honour === '') {
      return '';
    }
    return `<div class="moment-team" data-moment-team>${honour}${all.join('')}</div>`;
  }

  /**
   * Oak's next thing (`hub/nextStep.ts`) as a slip off his cork board: pinned,
   * or sealed in his wax when it is a mission, as the board pins it; what kind
   * of thing, its name, and where.
   */
  private nextCardMarkup(card: NextStepCard): string {
    return `<div class="moment-next" data-next-card><span class="cork-pin${card.mission ? ' is-seal' : ''}" aria-hidden="true"></span><span class="moment-next-head">${escapeHtml(card.heading)}</span>${
      card.mission
        ? `<span class="moment-next-mission">${missionRibbonMarkup(card.mission)}</span>`
        : card.name
          ? `<strong class="bold-moment-next-name">${escapeHtml(card.name)}</strong>`
          : ''
    }<span class="px-wrap moment-next-where">${whereSentences(card.where)
      .map((sentence) => `<span class="moment-next-sentence">${escapeHtml(sentence)}</span>`)
      .join(' ')}</span></div>`;
  }

  /**
   * What the raid's clock had left as it got out, or what it took on a playtest
   * run. Left is a countdown, read as the raid's own clock reads it: rounded
   * down, "4:15 left" stood beside "0:44 used of 5:00" on one result screen.
   */
  private timeLeft(): string {
    if (isPlaytestRun()) {
      return `Took ${formatElapsedClock(this.report.elapsedMs)}`;
    }
    return `${formatRaidClock(this.report.durationMs - this.report.elapsedMs)} left`;
  }

  /** The moment's FULL REPORT button, while the moment is on screen. */
  private hookFullReport(): void {
    const full = this.overlay.root.querySelector<HTMLButtonElement>('[data-full-report]');
    if (full) {
      full.onclick = () => this.openFullReport();
    }
  }

  /**
   * The haul's tiles rise four game pixels into place (`result-pop`), and a
   * pane measured while they are still low draws its MORE strip that far under
   * where they come to rest: the tops of the first tiles under the fold showed
   * as a green line above the strip. Measured again once the last is in.
   */
  private layoutOncePopped(): void {
    const tiles = this.overlay.root.querySelectorAll<HTMLElement>('.result-tile');
    const last = tiles[tiles.length - 1];
    last?.addEventListener(
      'animationend',
      () => {
        if (last.isConnected) {
          this.overlay.layout();
        }
      },
      { once: true },
    );
  }

  /** From the moment to the whole account of the raid, the cursor on the way out. */
  private openFullReport(): void {
    if (this.fullReport || this.leaving) {
      return;
    }
    this.fullReport = true;
    audioManager.play('select');
    this.overlay.root.innerHTML = this.markup();
    this.dressForWhatIsShown();
    this.overlay.layout();
    this.layoutOncePopped();
    const control = this.overlay.root.querySelector<HTMLButtonElement>('[data-continue]')!;
    control.onclick = () => this.leave();
    control.disabled = this.locked;
    if (!this.locked) {
      this.cursorToWhatIsRead();
    }
  }

  /**
   * The cursor where a screen of the result opens: on the first card with
   * more to read than it shows, so the keys line's ARROWS read does from the
   * first press, or else on the way back. It stood on BACK TO THE ARENA, under
   * every card, where Down did nothing, and only TAB - which nothing named -
   * reached BROUGHT HOME (Hana, usability test, 15 Dec 2026). OK and ESC go
   * back from anywhere on it (`handleKey`).
   */
  private cursorToWhatIsRead(): void {
    this.overlay.focus(READING_PANES, '[data-continue]');
  }

  /**
   * What a raid that got out opens on (`run/resultMoment.ts`): a dark stage,
   * the deed in big words, the money and the clock, what came home dropping
   * into HOME, and Oak's next thing as a card - the full report one key away.
   * The captain, 26 Nov 2026: the white card it replaced was "so white after
   * you come out of the game ... it's just ugly and not in theme".
   */
  private momentMarkup(moment: ResultMoment): string {
    const report = this.report;
    // A close call on the clock is said by the clock itself, in red; any other
    // close call (out after the clock, out with a hunter on your tail) is a sticker.
    const closeCall = report.closeCall;
    const closeOnClock = closeCall !== undefined && / LEFT$/.test(closeCall);
    const theirs = closeCall && report.hunter ? hunterSticker(this, report.hunter) : null;
    const sticker = closeCall && !closeOnClock
      ? `<span class="moment-sticker${theirs ? ' is-hunter' : ''}"${theirs ? ` style="--band: ${theirs.band}; --line: ${theirs.line}"` : ''}>${theirs ? `<img src="${theirs.head}" alt="" />` : ''}${escapeHtml(closeCall)}</span>`
      : '';
    const money =
      moment.money > 0
        ? `<span class="moment-stat is-money"><img src="${iconUrl(itemIconName('money'))}" alt="" /><span class="bold-moment-money" data-money-count="${moment.money}" data-money-ends="${escapeHtml(formatMoney(moment.money))}" aria-label="${escapeHtml(
            formatMoney(moment.money),
          )}">${formatMoney(0)}</span></span>`
        : '';
    const clock = report.noClock ? '' : `<span class="moment-stat is-clock${closeOnClock ? ' is-close' : ''}"><img src="${iconUrl(BRIEFING_ICONS.raidClock)}" alt="" /><span>${escapeHtml(this.timeLeft())}</span></span>`;
    const drops = moment.stow ? moment.stow.things.length + (moment.stow.more > 0 ? 1 : 0) : 0;
    const card = this.nextCard();
    // What went wrong with the save, where the bar used to say it: over the buttons.
    const footer = this.momentFooterTitle();
    return pixelScreen({
      place: escapeHtml(report.eyebrow),
      title: '',
      helpDefault: escapeHtml(this.momentNote()),
      hints: this.resultKeys(true),
      body: `<main class="px-body extraction-moment-layout"><section class="moment-stage${this.place ? ' is-in-place' : ''}" data-moment-stage style="--drops: ${drops}"><div class="moment-deed"><strong class="bold-moment-headline" data-moment-headline>${escapeHtml(
        moment.headline,
      )}</strong>${sticker}${moment.mission ? this.momentMissionMarkup(moment.mission) : ''}${moment.line ? `<span class="px-wrap moment-line">${escapeHtml(moment.line)}</span>` : ''}</div><div class="moment-scene">${this.haulMarkup(moment)}${this.teamMarkup(moment)}</div><div class="moment-stats">${money}${
        moment.stow ? this.trayMarkup(moment.stow) : ''
      }${clock}</div><div class="moment-way">${card ? this.nextCardMarkup(card) : ''}<div class="moment-actions">${
        footer ? `<strong class="moment-warning">${escapeHtml(footer)}</strong>` : ''
      }<div class="moment-buttons"><button class="px-window px-button" data-full-report>${keycapMarkup('Full report [L]')}</button><button class="px-window px-button is-primary" data-continue>${
        currentTry() ? 'Back to the map maker' : 'Back to the Arena'
      }</button></div></div></div></section></main>`,
    });
  }

  /**
   * A mission home, under the deed: its name on Oak's red ribbon, twice the
   * size it is in a list, and the HOME stamp that comes down on it as the
   * screen answers, as a banked job's DONE does.
   */
  private momentMissionMarkup(mission: ReportMission): string {
    return `<span class="moment-mission">${missionRibbonMarkup(mission, 'full')}<span class="job-stamp moment-mission-stamp${this.locked ? '' : ' is-struck'}" data-mission-stamp>${inkStampMarkup('HOME')}</span></span>`;
  }

  /**
   * A mission home from a raid that was lost: its ribbon a line high, and the
   * same stamp, in the corner the next mission's slip stands in. That corner is
   * always free for it - nothing is next until its thing is handed over
   * (`nextStepCard`) - and under the chest it cost a phone 375 pixels wide the
   * line that says who beat them at the size it is read at.
   */
  private lossMissionMarkup(mission: ReportMission): string {
    return `<span class="loss-mission">${missionRibbonMarkup(mission)}<span class="job-stamp loss-mission-stamp${this.locked ? '' : ' is-struck'}" data-mission-stamp>${inkStampMarkup('HOME')}</span></span>`;
  }

  /**
   * The moment's bar says nothing over its two buttons unless something went
   * wrong: the money banked is counted up on the stage above it.
   */
  private momentFooterTitle(): string {
    return this.report.saved ? '' : this.footerTitle();
  }

  /**
   * The moment's note, only when there is something the stage cannot show: a
   * raid the browser would not save, word from base, or where a caught Pokémon
   * went. What came home and
   * where it went is shown, never said ("in your things, B at base", the
   * captain, 26 Nov 2026).
   */
  private momentNote(): string {
    const { ledger, saved } = this.report;
    if (!saved) {
      return this.footerNote();
    }
    const word = this.report.baseNote ?? this.report.recoveryStillOwed;
    if (word) {
      return word;
    }
    // A caught Pokémon is the stage's picture, but not where it went: in the
    // words the rail uses next (the critic's fourth pass). Not "for your next
    // raid": a catch waits at home until it is taken along, and a newcomer who
    // read that looked for it on NEXT RAID and found it in the GARDEN (the
    // menus hunt, 2 Dec 2026).
    if (ledger.pokemon.length > 0) {
      const names = ledger.pokemon.map((pokemon) => pokemon.name.toUpperCase());
      const who = names.length === 1 ? `${names[0]} is` : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} are`;
      return `${who} waiting at base.`;
    }
    return '';
  }

  /**
   * What a lost raid opens on (`run/lossMoment.ts`): built as the win's stage
   * is, on the same floor with the same buttons, and never a page of words.
   * The deed says it was lost, and beside the thing that beat them - the foe
   * that was out as the last fell, or the clock run out - the one line that
   * says how. Under it the team that came home stands beside THE CHEST,
   * carried as the fight left them, all of them over the little house the pit's
   * edge shows for whoever comes home whatever happens, and the raid's pack spills three ways:
   * what THE LOCKER held flies into the chest, what the raid found drops by
   * the bag they will find lying where they fell, and the rest falls out of
   * the pack grey, gone. Each place keeps a row of what went there, under it,
   * so where a thing stands is what became of it. The launch morning's
   * MISSING 2 (11 Dec 2026): four screens and fourteen sentences, for a loss
   * a friend closes the tab on.
   */
  private lossMarkup(loss: LossMoment): string {
    const report = this.report;
    // The thing that beat them stands beside the line that says how: the foe
    // turned to face the team, as it stood in the fight, or the raid's clock at nought.
    const culprit = loss.timer
      ? `<span class="moment-stat is-clock is-close loss-clock"><img src="${iconUrl(BRIEFING_ICONS.raidClock)}" alt="" /><span>${escapeHtml(formatRaidClock(0))}</span></span>`
      : loss.foe
        ? `<span class="loss-foe" style="${seatOf(loss.foe.dexId)}" role="img" aria-label="${escapeHtml(`${loss.foe.name}, which beat you`)}"><img src="${publicAssetUrl(
            pokemonSpritePath('front', loss.foe.dexId, loss.foe.shiny === true),
          )}" alt="" /></span>`
        : '';
    const line = loss.line ? `<span class="px-wrap moment-line">${escapeHtml(keepNamesWhole(loss.line))}</span>` : '';
    // Lost to a hunter, it is whose POKéMON that was: the plate they had the first time they saw you, with it standing on it.
    const plate = loss.hunter && hunterPlateUrl(this, loss.hunter);
    const theirs = plate && loss.hunter ? `<img class="loss-plate" src="${plate}" alt="${escapeHtml(hunterRival(loss.hunter).name)}" />` : '';
    const beaten = culprit || line ? `<span class="loss-beaten${theirs ? ' is-hunter' : ''}">${theirs}${culprit}${line}</span>` : '';
    const team = loss.team.map((mate, index) => {
      const fainted = mate.currentHp <= 0;
      return `<span class="moment-mate${fainted ? ' is-fainted' : ''}" style="--at: ${index}; ${seatOf(mate.dexId)}" role="img" aria-label="${escapeHtml(
        `${mate.name}, home${fainted ? ', fainted' : ''}`,
      )}"><img src="${publicAssetUrl(pokemonSpritePath('front', mate.dexId, mate.shiny === true))}" alt="" /></span>`;
    });
    // One house under all of them: a house each ran into the next where a phone closes the line up.
    const house = `<i class="moment-home loss-pile is-home loss-house"><i class="moment-home-cell loss-cell"><i class="moment-home-thing"><img src="${iconUrl(BRIEFING_ICONS.home)}" alt="" /></i></i></i>`;
    const drops = [loss.home, loss.waits, loss.gone].reduce((sum, pile) => sum + (pile ? pile.things.length + (pile.more > 0 ? 1 : 0) : 0), 0);
    const card = this.nextCard();
    const footer = this.momentFooterTitle();
    return pixelScreen({
      place: escapeHtml(report.eyebrow),
      title: '',
      helpDefault: escapeHtml(this.lossNote()),
      hints: this.resultKeys(true),
      body: `<main class="px-body extraction-moment-layout"><section class="moment-stage is-loss${loss.timer ? ' is-clock-out' : ''}" data-moment-stage data-loss-stage style="--drops: ${drops}"><div class="moment-deed"><strong class="bold-moment-headline" data-moment-headline>${escapeHtml(
        loss.headline,
      )}</strong>${beaten}</div><div class="moment-scene" style="--air: ${airOver(loss.team)}">${team.length > 0 ? `<div class="moment-team" style="--mates: ${team.length}" data-moment-team>${team.join('')}${house}</div>` : ''}${this.spillMarkup(loss)}</div><div class="moment-way">${
        loss.mission ? this.lossMissionMarkup(loss.mission) : card ? this.nextCardMarkup(card) : ''
      }<div class="moment-actions">${footer ? `<strong class="moment-warning">${escapeHtml(footer)}</strong>` : ''}<div class="moment-buttons"><button class="px-window px-button" data-full-report>${keycapMarkup(
        'Full report [L]',
      )}</button><button class="px-window px-button is-primary" data-continue>Back to the Arena</button></div></div></div></section></main>`,
    });
  }

  /**
   * The pack, and the places what was in it went: THE CHEST to its left for
   * what THE LOCKER held, the bag lying where they fell to its right for what
   * waits a raid, and the pack's own foot for what is gone. Each thing flies
   * there from the pack in turn - home, then where they fell, then gone - and
   * lands in the row under its place, but for a Pokémon caught and not kept,
   * which lands standing by the bag. A place nothing went to is not drawn.
   */
  private spillMarkup(loss: LossMoment): string {
    const order: readonly ['home' | 'waits' | 'gone', LossPile | null][] = [
      ['home', loss.home],
      ['waits', loss.waits],
      ['gone', loss.gone],
    ];
    let at = 0;
    const flights: string[] = [];
    const rows = new Map<string, string>();
    // Caught and not kept, they stand by the bag on the ground they are still on, not in a cell with the things.
    const standing: string[] = [];
    for (const [where, pile] of order) {
      if (!pile) continue;
      const cells = [...pile.things.map((thing) => ({ thing, more: 0 })), ...(pile.more > 0 ? [{ thing: null, more: pile.more }] : [])].map(({ thing, more }) => {
        const index = at;
        at += 1;
        const picture = thing ? lossThingPicture(thing) : `<i>+${more}</i>`;
        flights.push(`<span class="moment-flight loss-flight is-${where}" aria-hidden="true" data-stow-thing data-lands="${index}" style="--at: ${index}">${thing ? `<i>${picture}</i>` : picture}</span>`);
        if (where === 'waits' && loss.fell && thing?.kind === 'pokemon' && standing.length < LOSS_STANDING) {
          standing.push(`<span class="loss-stands" data-land="${index}">${picture}</span>`);
          return '';
        }
        return `<span class="moment-home-cell loss-cell" data-land="${index}"><span class="moment-home-thing${thing ? '' : ' is-more'}">${picture}</span>${thing ? lossThingCount(thing) : ''}</span>`;
      });
      if (cells.some((cell) => cell !== '')) {
        rows.set(where, `<span class="moment-home loss-pile is-${where}" aria-hidden="true">${cells.join('')}</span>`);
      }
    }
    const said = [
      loss.home ? `Home in THE CHEST: ${pileSaid(loss.home)}` : '',
      loss.waits ? `Waiting where you fell, one raid: ${pileSaid(loss.waits)}` : '',
      loss.gone ? `Gone for good: ${pileSaid(loss.gone)}` : '',
      loss.packLost ? 'Your pack went down with the raid' : '',
    ].filter((part) => part !== '');
    const place = (where: string, picture: string, caption = ''): string =>
      `<span class="loss-place is-${where}"><span class="loss-picture">${picture}</span>${rows.get(where) ?? ''}${caption}</span>`;
    const chest = loss.home ? place('home', '<span class="moment-chest"></span><span class="moment-ring"></span>') : '';
    const fell = loss.waits
      ? place('waits', `${loss.fell ? `<canvas class="loss-ground" data-fell-ground></canvas>` : ''}<span class="loss-fell"><img src="${iconUrl(WORLD_ICONS.trainerBag)}" alt="" />${standing.join('')}</span>`, `<span class="loss-where">${escapeHtml(LOSS_WHERE)}</span>`)
      : '';
    const pack = place(
      'gone',
      `<span class="moment-pack${loss.packLost ? ' is-lost' : ''}"><img src="${iconUrl(itemIconName(loss.packItemId))}" alt="" /></span>${flights.join('')}`,
    );
    return `<div class="moment-haul loss-spill" data-haul-stow role="img" aria-label="${escapeHtml(said.join('. ') || 'Nothing was in your pack')}">${chest}${pack}${fell}</div>`;
  }

  /**
   * The loss card's note, only when there is something the stage cannot show:
   * a raid the browser would not save, or what is at base to come home to.
   */
  private lossNote(): string {
    if (!this.report.saved) {
      return this.footerNote();
    }
    return this.report.baseNote ?? this.report.recoveryStillOwed ?? '';
  }

  /**
   * The player turning round in the gym honour just won, with every other one
   * they wear (`look/gymHonours.ts`): the four standing frames of their own
   * figure as a strip the card steps through, lingering on the back, where a
   * neckerchief's collar and a band's knot are boldest. Nothing when the figure
   * cannot be drawn.
   */
  private honourPicture(): string {
    const progress = new SaveManager().load()?.raidProgress;
    if (!progress || typeof document === 'undefined') return '';
    const texture = lookTexture(this, readLook(progress.look), null, honoursWorn(progress));
    if (!this.textures.exists(texture)) return '';
    const source = this.textures.get(texture).getSourceImage() as CanvasImageSource;
    const canvas = document.createElement('canvas');
    const turn: readonly Direction[] = ['down', 'left', 'up', 'right'];
    canvas.width = CHARACTER_FRAME_WIDTH * turn.length;
    canvas.height = CHARACTER_FRAME_HEIGHT;
    const context = canvas.getContext('2d');
    if (!context) return '';
    turn.forEach((direction, at) => {
      const frame = getIdleFrame(direction);
      const x = (frame % CHARACTER_SHEET_COLUMNS) * CHARACTER_FRAME_WIDTH;
      const y = Math.floor(frame / CHARACTER_SHEET_COLUMNS) * CHARACTER_FRAME_HEIGHT;
      context.drawImage(source, x, y, CHARACTER_FRAME_WIDTH, CHARACTER_FRAME_HEIGHT, at * CHARACTER_FRAME_WIDTH, 0, CHARACTER_FRAME_WIDTH, CHARACTER_FRAME_HEIGHT);
    });
    return `<span class="moment-picture is-honour" role="img" aria-label="You, wearing it" style="--honour-strip:url('${canvas.toDataURL()}')"></span>`;
  }

  /** Oak's next thing (`hub/nextStep.ts`), read off the save this raid was just banked into. */
  private nextCard(): NextStepCard | undefined {
    if (currentTry() || isPlaytestRun()) {
      return undefined;
    }
    const game = new SaveManager().load();
    return game ? nextStepCard(game.raidProgress, vaultOf(game.stash)) : undefined;
  }

  private leave(): void {
    if (this.leaving || this.locked) {
      return;
    }
    this.leaving = true;
    resultRead(new SaveManager());
    audioManager.play('confirm');
    // Storage-less browsers never reached a base in the first place, so the
    // title screen stays the fallback it is everywhere else in the game. A raid
    // that is over puts the player back on the rim they jumped from, looking
    // down at what they have just walked (`BaseScene`).
    const closeCall = this.report.closeCall;
    const home = homeAfterRaid(
      moodOfRaid(this.report.outcome === 'ESCAPED', this.report.haulTier, closeCall !== undefined),
      closeCall,
    );
    const reachable = this.scene.manager.keys[home.key];
    this.cameras.main.fadeOut(200, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
      reachable ? this.scene.start(home.key, home.data) : this.scene.start('title'),
    );
  }

  /**
   * The account of the raid, on the lobby's own screen: a title bar that says
   * how it ended and what the clock read, the verdict, what happened to the haul
   * beside what was gambled on it, and the one bar that leads back to base.
   *
   * Both lists scroll inside their own windows. The two-column grid this
   * replaced stretched its first row to the taller card and ran the screen past
   * the frame on any raid that came home with a secure slot and experience.
   */
  private markup(): string {
    const report = this.report;
    const escaped = report.outcome === 'ESCAPED';
    if (report.settledElsewhere) {
      return this.settledElsewhereMarkup();
    }
    const moment = this.momentToShow();
    if (moment) {
      return this.momentMarkup(moment);
    }
    const loss = this.lossToShow();
    if (loss) {
      return this.lossMarkup(loss);
    }
    // Under the headline only what no pane below says; often nothing (`escapeSummary`).
    const summary = this.verdictSummary();
    return pixelScreen({
      place: escapeHtml(report.eyebrow),
      title: '',
      aside: escapeHtml(this.clockAside()),
      // There is one control on this screen, so the help line is free to carry
      // what becomes of the result, over the keys line.
      helpDefault: escapeHtml(this.footerNote()),
      hints: this.resultKeys(false),
      body: `<main class="px-body extraction-layout ${escaped ? 'extraction-won' : 'extraction-lost'}">${pixelWindow(
        `<strong class="px-name">${escapeHtml(report.headline)}</strong>${report.closeCall ? `<strong class="px-name">${escapeHtml(report.closeCall)}</strong>` : ''}${(report.badgesWon ?? []).map((line) => `<strong class="px-name px-wrap" data-badge-won>${escapeHtml(line)}</strong>`).join('')}${summary ? `<span class="px-wrap">${escapeHtml(summary)}</span>` : ''}${report.beatenBy ? `<span class="px-wrap what-beat-you">What beat you? ${escapeHtml(report.beatenBy)}</span>` : ''}`,
        // What happened is a sentence, so it is on a plate of paper (`px-plate`), as every sentence on the wood floor is.
        { className: `extraction-verdict px-plate ${escaped ? 'px-tone-primary' : 'px-tone-risk'}`, tag: 'div' },
      )}${this.ledgerPanel()}${this.gamblePanel()}${pixelCommitBar({
        title: escapeHtml(this.footerTitle()),
        lines: [`<small class="px-wrap">${this.costFacts().map(escapeHtml).join(' · ')}</small>`],
        actions: `<button class="px-window px-button is-primary" data-continue>${currentTry() ? 'Back to the map maker' : 'Back to the Arena'}</button>`,
      })}</main>`,
    });
  }

  /** The same screen for a raid another window settled: what happened, and that nothing here counts. */
  private settledElsewhereMarkup(): string {
    const words = this.report.takenUpElsewhere ? TAKEN_UP_ELSEWHERE : SETTLED_ELSEWHERE;
    return pixelScreen({
      // Not EXTRACTED or RAID LOST: neither was written.
      place: this.report.takenUpElsewhere ? TAKEN_UP_ELSEWHERE.place : 'Raid settled elsewhere',
      title: '',
      aside: escapeHtml(this.clockAside()),
      helpDefault: escapeHtml(this.footerNote()),
      hints: this.resultKeys(false),
      body: `<main class="px-body extraction-layout extraction-lost">${pixelWindow(
        `<strong class="px-name">${escapeHtml(words.headline)}</strong><span class="px-wrap">${escapeHtml(words.summary)}</span>`,
        { className: 'extraction-verdict px-plate px-tone-risk', tag: 'div' },
      )}${pixelWindow(`<div class="px-list px-scroll" data-reads><p class="px-empty px-wrap">${escapeHtml(words.ledger)}</p></div>`, {
        className: 'extraction-ledger',
        heading: 'Not banked',
      })}${pixelWindow(`<div class="px-list px-scroll" data-reads><p class="px-empty px-wrap">${escapeHtml(words.team)}</p></div>`, {
        className: 'extraction-gamble',
        heading: 'Your team',
      })}${pixelCommitBar({
        title: escapeHtml(this.footerTitle()),
        lines: [],
        actions: `<button class="px-window px-button is-primary" data-continue>Back to the Arena</button>`,
      })}</main>`,
    });
  }

  /**
   * What the clock read. Under the explorer rules - the explorer run, and a map
   * maker try walked with WALK IT - the raid clock is eight hours so the map can
   * be looked at, and "0:07 of 480:00" printed that stand-in as though it were a
   * limit somebody had raced; what is worth saying there is how long it took.
   * Otherwise it is the clock as the raid read it, counting down, as the stage's
   * chip says it: "RAID CLOCK 0:34 USED OF 5:00" over the full report was a
   * meter reading, and the same clock said a second way a press after "4:26
   * LEFT" (the AI-stank hunt, 8 Dec 2026).
   */
  private clockAside(): string {
    if (this.report.noClock) {
      return '';
    }
    return isPlaytestRun()
      ? `Time taken ${formatElapsedClock(this.report.elapsedMs)}`
      : `Raid clock ${this.timeLeft()}`;
  }

  /**
   * The sentence under the headline. A try of a map in the map maker carries a
   * throwaway team in a save of its own, so "3 Potions and your Raid pack rode
   * out unprotected" is a raid economy that was never in play; what a maker
   * reads there is what happened on their map.
   */
  private verdictSummary(): string {
    const attempt = currentTry();
    if (!attempt) {
      return this.report.summary;
    }
    const name = attempt.map.name;
    if (this.report.outcome === 'ESCAPED') {
      return `You walked out of ${name} by an exit.`;
    }
    return this.report.cause === 'timer'
      ? `The clock ran out before you found a way out of ${name}.`
      : `The try team went down inside ${name}.`;
  }

  private ledgerPanel(): string {
    const report = this.report;
    const escaped = report.outcome === 'ESCAPED';
    // What a contract paid is tagged as its reward, never as banked: listed
    // as banked, the contract's Super Potion read as one found in the field.
    // A mission's thing is its ribbon row, with its own picture there: among the
    // finds as well, JOY's MEDICINE BAG was a ×1 tile under its own ribbon (the
    // AI-stank hunt, 8 Dec 2026).
    const missionThings = new Set((report.missionsHome ?? []).map((mission) => mission.itemId));
    const finds = { ...report.ledgerFound, items: report.ledgerFound.items.filter((item) => !missionThings.has(item.itemId)) };
    const found = groupRows(finds, escaped ? 'banked' : 'lost') + groupRows(report.ledgerPaid, 'reward');
    // A lost raid's finds wait where it fell, one raid (`run/lostHaul.ts`), and
    // lead the pane under its own heading, with what is gone for good after
    // them: all of it under GONE FOR GOOD, JOY's MEDICINE BAG and the PIDGEY
    // waiting by the fountain were said to be gone (missions first-hour
    // playtest, 6 Dec 2026).
    const waiting = report.waiting;
    const goneForGood = found !== '' || report.pack?.fate === 'lost' || report.gear.some((piece) => piece.fate === 'lost');
    const rows = waiting
      ? `${groupRows(waiting, 'waiting')}<p class="px-wrap px-note">${escapeHtml(LOST_HAUL_KEEPS)}</p>${goneForGood ? '<h3 class="px-subheading">Gone for good</h3>' : ''}${found}`
      : found;
    const total = ledgerCount(report);
    // A contract banked leads, with field experience straight under it: what it
    // paid for good - the insertions it unlocked, the exit it opened - is said
    // nowhere else, and as the last block of the pane it was under the fold on
    // the very raid that unlocked the rest of the game (playtest 47). The
    // verdict above already says what was banked beside it. An unpaid contract
    // is said last, after the experience, as before: under a four-line contract
    // row a level gained in the field was below the fold (playtest 4).
    // An unpaid job's line - it stays on the board, or what it opened stays
    // open - is news, not a warning: in the page's red on the wood it could
    // hardly be read (the veteran hunt, 2 Dec 2026).
    const contract = report.contract ? `<h3 class="px-subheading">Job</h3>${jobRow(report.contract, !this.locked)}` : '';
    // A mission come home leads, over the job: it is the one thing on the
    // screen somebody at base is waiting for.
    const missions = (report.missionsHome ?? []).map((mission) => missionRow(mission, !this.locked)).join('');
    const mission = missions ? `<h3 class="px-subheading">${report.missionsHome?.length === 1 ? 'Mission' : 'Missions'}</h3>${missions}` : '';
    return pixelWindow(
      report.contract?.complete
        ? // Under the job and the experience, what came home: the pane's own
          // heading is BROUGHT HOME already, and said again here it was twice in one pane.
          `<div class="px-list px-scroll" data-reads>${mission}${contract}${this.progressRows()}${rows ? `<h3 class="px-subheading">Found</h3>${rows}` : ''}${this.packRow()}${this.gearRows()}</div>`
        : // The finds under a mission's ribbon have a heading of their own, or the
          // PIDGEY caught on the way read as part of MISSION; with only the
          // mission's thing home, its row is the pane's news, and "Nothing new"
          // under it would be wrong.
          `<div class="px-list px-scroll" data-reads>${mission}${
            rows ? `${mission ? '<h3 class="px-subheading">Found</h3>' : ''}${rows}` : mission ? '' : `<p class="px-empty">${escapeHtml(report.ledgerEmptyText)}</p>`
          }${this.packRow()}${this.gearRows()}${this.progressRows()}${contract}</div>`,
      {
        className: 'extraction-ledger',
        heading: escapeHtml(report.ledgerHeading),
        // Where it went is the heading's own word - BANKED or GONE FOR GOOD -
        // so the note only counts. Spelled out as well, it was the one lid
        // long enough to clip itself at the smallest stage.
        // A count, as the chest's lid counts: "1 ENTRY" was ledger talk.
        note: `${total}`,
      },
    );
  }

  private gamblePanel(): string {
    const report = this.report;
    // A try of a map in the map maker is played with a ready-made team in a
    // save of its own and thrown away, so nothing was gambled: "a wipe would
    // have cost you Charizard" over a level 99 try team is a raid that was not
    // at stake. What a maker came to this screen for is whether the walk counts.
    if (currentTry()) {
      const escaped = report.outcome === 'ESCAPED';
      return pixelWindow(
        `<div class="px-list px-scroll" data-reads><h3 class="px-subheading">${escaped ? 'The walk counts' : "The walk doesn't count yet"}</h3><p class="px-empty px-wrap">${
          escaped
            ? 'You left by an exit, so the map maker ticks "You walked out of it yourself" for this version of the map.'
            : 'Leave by an exit for the walk to count.'
        }</p><p class="px-wrap gamble-verdict">Nothing was at stake: the try team plays in a save of its own, and your saved game wasn't touched.</p></div>`,
        { className: 'extraction-gamble', heading: 'Your try' },
      );
    }
    const securedRows = groupRows(report.secured, 'secured');
    // The partner's own place, above the container, because it is not in it.
    const partnerRows = report.partner
      ? `<h3 class="px-subheading">Partner</h3>${pokemonRow(report.partner, 'partner')}`
      : '';
    const riskedRows = groupRows(report.risked, 'survived');
    // A lost raid's at-risk list is exactly the ledger beside it, so only a
    // survived one lists what rode out unprotected and came back anyway.
    const risked =
      report.outcome === 'ESCAPED'
        ? `<h3 class="px-subheading">At risk</h3>${riskedRows || '<p class="px-empty">Nothing was at risk.</p>'}`
        : '';
    // The verdict's names are kept whole on a line (`keepNamesWhole`): the pane
    // is short and folds at MORE, and a line that broke inside a name stood over
    // the fold as "you would have lost 3 Potions, 4 Poké" (the 10 Dec playtest,
    // fault 6). A raid lost has had its stake taken, so the pane is what was
    // KEPT SAFE - the partner and THE LOCKER - beside GONE FOR GOOD, never AT
    // STAKE over a stake already lost.
    return pixelWindow(
      `<div class="px-list px-scroll" data-reads>${partnerRows}<h3 class="px-subheading">Rescue</h3>${securedRows || `<p class="px-empty">${escapeHtml(report.securedEmptyText)}</p>`}${risked}<p class="px-wrap gamble-verdict">${escapeHtml(keepNamesWhole(report.gambleVerdict))}</p></div>`,
      { className: 'extraction-gamble', heading: report.outcome === 'ESCAPED' ? 'At stake' : 'Kept safe' },
    );
  }

  /**
   * The pack the raid was carried in, and what became of it.
   *
   * It is its own row above the gear because it is not part of the haul: it is
   * the thing the haul was in, and on a lost raid it is gone whatever the
   * secure container held. A player who went down in a Hauler frame needs to
   * read that here, not work it out from a smaller grid next raid.
   */
  private packRow(): string {
    const { pack, packSummary } = this.report;
    if (pack === null) {
      return '';
    }
    const tag = pack.fate === 'lost' ? pixelTag('Gone', 'risk') : pixelTag('Came home', 'good', true);
    return `<h3 class="px-subheading">Pack</h3><div class="px-row has-icon${
      pack.fate === 'lost' ? ' is-lost' : ''
    }">${itemIcon(pack.itemId, pack.name)}<span class="px-row-main"><strong>${escapeHtml(pack.name)}</strong><small>${pack.squares} squares</small></span>${tag}</div>${
      packSummary ? `<p class="px-wrap gamble-verdict">${escapeHtml(packSummary)}</p>` : ''
    }`;
  }

  /**
   * What became of the gear, when any was carried: one row per piece, named with
   * whoever was holding it.
   *
   * It goes above the experience rows because it is the one line on this screen
   * that can be a loss on a raid that otherwise went well - gear comes off a
   * boss once per save, so a piece that did not come home is not coming back,
   * and that has to be read before the level-ups underneath it.
   */
  private gearRows(): string {
    const { gear, gearSummary } = this.report;
    if (gear.length === 0) {
      return '';
    }
    const rows = gear
      .map((piece) => {
        const tag =
          piece.fate === 'lost'
            ? pixelTag('Gone', 'risk')
            : piece.fate === 'found'
              ? pixelTag('Carried out', 'good', true)
              : pixelTag('Still held', 'plain', true);
        return `<div class="px-row has-icon${piece.fate === 'lost' ? ' is-lost' : ''}">${itemIcon(piece.itemId, piece.label)}<span class="px-row-main"><strong>${escapeHtml(piece.label)}</strong><small>${escapeHtml(piece.holder)}</small></span>${tag}</div>`;
      })
      .join('');
    return `<h3 class="px-subheading">Gear</h3>${rows}${
      gearSummary ? `<p class="px-wrap gamble-verdict">${escapeHtml(gearSummary)}</p>` : ''
    }`;
  }

  /**
   * What the party earned, when it earned anything: one row per Pokemon, under
   * the ledger it belongs beside. These rows are the one place it is said: the
   * plate at the top read them out as a sentence until 8 Dec 2026 (`escapeSummary`).
   */
  private progressRows(): string {
    const { progress } = this.report;
    if (progress.length === 0) {
      return '';
    }
    const rows = progress
      .map((entry) => {
        const levelled = entry.toLevel > entry.fromLevel;
        return `<div class="px-row has-icon${levelled ? ' is-selected' : ''}">${pixelMonIconForDex(entry.dexId, entry.name)}<span class="px-row-main"><span class="px-row-line"><strong class="px-name">${escapeHtml(entry.name)}</strong>${entry.shiny ? pixelShinyStar() : ''}</span><small>${
          levelled
            ? `${levelText(entry.fromLevel)} to ${levelText(entry.toLevel)}`
            : `${levelText(entry.toLevel)} · ${shortOfNextLevel(entry)}`
        }</small></span>${levelled ? pixelTag(`<span class="px-level">${levelText(entry.toLevel)}</span>`, 'good', true) : pixelTag(`+${entry.experienceGained} XP`)}</div>`;
      })
      .join('');
    return `<h3 class="px-subheading">Field experience</h3>${rows}`;
  }

  private costFacts(): readonly string[] {
    const spent = this.report.spent;
    return [
      // An undefined spend means the losing screen could not see the bag, which
      // is not the same claim as "nothing was spent".
      ...(spent === undefined
        ? []
        : [spent.length ? `Used: ${itemsSaid(spent)}` : 'Nothing used']),
      // Put down for room is not spent: nothing drank it (playtest 43 B6).
      ...(this.report.dropped.length > 0
        ? [`Put down to make room: ${itemsSaid(this.report.dropped)}`]
        : []),
      ...this.report.pressure,
    ];
  }

  private footerTitle(): string {
    if (this.report.settledElsewhere) {
      return this.report.takenUpElsewhere ? TAKEN_UP_ELSEWHERE.title : 'Settled in another window';
    }
    if (!this.report.saved) {
      return 'Could not save';
    }
    // THIS RAID, over what it spent and who it beat: BANKED here was the third
    // BANKED on the screen, and LOSSES APPLIED read oddly over "2 trainers
    // beaten" (the cynic's row 20).
    return 'This raid';
  }

  /**
   * The result's keys line: OK goes on, and L opens the full report from the
   * moment. On the report the arrows read the card the cursor opens on, and
   * TAB, which nothing named, takes it on to the next card: Hana and Nia
   * found TAB only by trying keys (usability tests, 12 and 15 Dec 2026).
   */
  private resultKeys(reportToOpen: boolean): string {
    const on = currentTry() ? 'back to the maker' : 'back to the Arena';
    return reportToOpen ? `ENTER ${on} · L full report` : `ARROWS read · TAB next card · ENTER ${on}`;
  }

  private footerNote(): string {
    // A try of a map in the map maker banks into a save of its own and is
    // thrown away; what it says is whether the maker's walk counted.
    if (currentTry()) {
      return this.report.outcome === 'ESCAPED'
        ? "A try of your map: you left by an exit, so the walk counts. Your saved game wasn't touched."
        : "A try of your map: leave by an exit for the walk to count. Your saved game wasn't touched.";
    }
    if (this.report.settledElsewhere) {
      return this.report.takenUpElsewhere ? TAKEN_UP_ELSEWHERE.note : SETTLED_ELSEWHERE.note;
    }
    if (!this.report.saved) {
      // Tried again as the base opens (`run/unsavedEnding.ts`); said, or a player
      // reads COULD NOT SAVE as the raid gone.
      return "The browser wouldn't save this. It'll try again as you go back.";
    }
    if (this.report.baseNote !== null) {
      return this.report.baseNote;
    }
    if (this.report.recoveryStillOwed) {
      return this.report.recoveryStillOwed;
    }
    // Promising a stash full of new supplies after an empty raid is the one way
    // this screen could lie about a result the player can see for themselves -
    // and so is calling a raid that levelled a Pokemon "nothing new to bank".
    if (this.report.haulTier !== 'empty') {
      return this.whereTheHaulIs();
    }
    if (this.report.progress.length > 0) {
      return 'Nothing new to keep, but your team came home stronger.';
    }
    // A loadout that drank its Potions is not "back at base": the panel above
    // has just listed what it spent.
    return this.spentSupplies
      ? "Nothing new. What's left of what you took is back at base."
      : 'Nothing new, and what you took is back at base for next time.';
  }

  /**
   * Where what came home is, by the names of the screens that show it and
   * their keys: things in THE CHEST, Pokémon on TEAM. It said BILL'S
   * PC, the name of one of the places those are read, and the quay's pile
   * said "the vault", the name of none (the captain, 25 Nov 2026).
   */
  private whereTheHaulIs(): string {
    const { items, pokemon } = this.report.ledger;
    // The places by their names and no key: this screen answers to neither B
    // nor P, and the captain read "in your things, B at base" as noise (26 Nov 2026).
    const things = 'THE CHEST';
    const team = 'at home, on TEAM';
    // "Everything above" took in the pack, the partner and the locker as well,
    // which are not on TEAM (the first-hour words pass, 2 Dec 2026).
    if (pokemon.length === 0) {
      return `What you brought home is in ${things}, ready for your next raid.`;
    }
    // A Pokémon brought home is not on the next raid until it is taken along.
    // Named, as the stage names it: "the Pokémon" was nobody (the first-missions hunt, 6 Dec 2026).
    const [one] = pokemon;
    const who = pokemon.length === 1 ? `${one.name.toUpperCase()} is` : 'your new Pokémon are';
    return items.length === 0 ? `${who.replace(/^y/, 'Y')} ${team}.` : `Your finds are in ${things}, and ${who} ${team}.`;
  }

  private get spentSupplies(): boolean {
    return (this.report.spent ?? []).length > 0;
  }
}

type RowTag = 'banked' | 'lost' | 'waiting' | 'secured' | 'partner' | 'survived' | 'reward';

const ROW_TAGS: Record<RowTag, string> = {
  banked: pixelTag('Home', 'good', true),
  lost: pixelTag('Gone', 'risk'),
  waiting: pixelTag('One raid', 'plain'),
  secured: pixelTag('Safe', 'secure'),
  partner: pixelTag('Safe', 'secure'),
  survived: pixelTag('Made it', 'plain', true),
  reward: pixelTag('Reward', 'good', true),
};

/** What became of a thing, in a word, for the tile that shows it by colour and mark instead. */
const TILE_WORDS: Record<RowTag, string> = {
  banked: 'home',
  lost: 'gone',
  waiting: 'waits where you fell',
  secured: 'safe',
  partner: 'safe',
  survived: 'made it',
  reward: 'reward',
};

function groupRows(group: ReportGroup, tag: RowTag): string {
  // The things carried home are the haul, shown as the haul: each its icon at
  // twice its size with how many on its corner, laid across the pane and
  // coloured by what became of it (`.result-tile`), each popping in after the
  // last. A Pokémon keeps its row, its icon at the head of it: its level and
  // its health are what a player reads it for.
  const items = group.items.length
    ? `<div class="px-item-tiles result-tiles">${group.items.map((item, index) => itemTile(item, tag, index)).join('')}</div>`
    : '';
  return `${group.pokemon.map((member) => pokemonRow(member, tag)).join('')}${items}`;
}

function pokemonRow(member: ReportPokemon, tag: RowTag): string {
  // Its icon at the head of the row in the ledger; the gamble's column is too
  // narrow for an icon beside a name, a bar and a tag, and its line broke.
  const icon = tag === 'banked' || tag === 'lost' || tag === 'waiting' || tag === 'reward';
  return `<div class="px-row${icon ? ' has-icon' : ''}${tag === 'lost' ? ' is-lost' : ''}">${icon ? pixelMonIconForDex(member.dexId, member.name, member.currentHp, member.maxHp) : ''}<span class="px-row-main"><span class="px-row-line"><strong class="px-name">${escapeHtml(member.name)}</strong>${member.shiny ? pixelShinyStar() : ''}${pixelHpBar(member.currentHp, member.maxHp)}</span><small>${levelText(member.level)} · ${member.currentHp}/${member.maxHp}\u00a0HP</small></span>${ROW_TAGS[tag]}</div>`;
}

function itemTile(item: ReportItem, tag: RowTag, index: number): string {
  const count = itemCountTag(item.itemId, item.quantity);
  const words = `${item.label} ${count}, ${TILE_WORDS[tag]}`;
  return `<div class="px-item-tile result-tile is-${tag}" role="img" aria-label="${escapeHtml(words)}" title="${escapeHtml(words)}" style="--i:${index}">${itemIcon(item.itemId, item.label)}<span class="px-item-tile-count">${escapeHtml(count)}</span></div>`;
}

/**
 * Things as the report's sentences say them (`describeGroup`): "a Poké Ball and
 * 2 Potions", money as a sum. "Used: 1× Poké Ball" read as a stock list under
 * THIS RAID (the first-missions hunt, 6 Dec 2026), and "32× Pokédollars" before
 * that (the missions tester, 6 Dec 2026).
 */
function itemsSaid(items: readonly ReportItem[]): string {
  return describeGroup({ pokemon: [], items }) ?? '';
}

/** A Pokémon's picture is 64 game pixels square, and one of a closed-up line is never less than this much in view. */
const MATE_FRAME = 64;
const MATE_LEAST_IN_VIEW = 24;

/** The gap between the pack and the chest, in game pixels, and the least it gives way to for a long team. */
const HAUL_GAP = 40;
const HAUL_GAP_LEAST = 8;

/**
 * The gap between the pack and the chest, in game pixels, for a team of
 * `mates` in `room` (measured with the whole gap): the whole gap while the
 * team fits closed up, else as much less as the team is short of room, down to
 * `HAUL_GAP_LEAST`. A team of six on a 360-wide phone stood off both sides of
 * the stage, closed up as far as it goes (the phone hunt, 6 Dec 2026).
 */
export function haulGap(room: number, mates: number): number {
  const closest = mates <= 0 ? 0 : MATE_FRAME + (mates - 1) * MATE_LEAST_IN_VIEW;
  const short = Math.ceil(closest - room);
  return short > 0 ? Math.max(HAUL_GAP_LEAST, HAUL_GAP - short) : HAUL_GAP;
}

/**
 * How many game pixels each of a team after the first is pulled back over the
 * one before, so `mates` frames stand in `room` game pixels: nothing while
 * they fit side by side, and a whole number always, so nobody lands between
 * two pixels.
 */
export function matesOverlap(room: number, mates: number): number {
  if (mates <= 1) {
    return 0;
  }
  const pitch = Math.floor((room - MATE_FRAME) / (mates - 1));
  return Math.max(0, Math.min(MATE_FRAME - MATE_LEAST_IN_VIEW, MATE_FRAME - pitch));
}

/** Closes the team's line up to the room the scene has beside the pack and the chest (`.moment-mate + .moment-mate`). */
function closeUpTheTeam(stage: HTMLElement): void {
  const team = stage.querySelector<HTMLElement>('[data-moment-team]');
  const scene = team?.parentElement;
  if (!team || !scene) {
    return;
  }
  const unit = Number.parseFloat(getComputedStyle(stage).getPropertyValue('--u')) || 1;
  const gap = Number.parseFloat(getComputedStyle(scene).columnGap) || 0;
  // Measured with the haul's whole gap, which then gives way to a team too long for the room.
  const haul = scene.querySelector<HTMLElement>('.moment-haul');
  haul?.style.removeProperty('--haul-gap');
  // Stacked, the team has its row to itself, and the places theirs: each
  // closes up only as far as its own row asks.
  if (stage.classList.contains(LOSS_STACKED)) {
    if (haul) {
      const short = Math.ceil((haul.offsetWidth - scene.clientWidth) / unit / 2);
      if (short > 0) {
        haul.style.setProperty('--haul-gap', String(Math.max(HAUL_GAP_LEAST, HAUL_GAP - short)));
      }
    }
    team.style.setProperty('--close', String(matesOverlap(scene.clientWidth / unit, team.querySelectorAll('.moment-mate').length)));
    return;
  }
  // What stands beside the line: the pack and the chest, and the player in an honour at its head.
  const beside = [haul, team.querySelector<HTMLElement>('.moment-picture')].reduce((sum, each) => sum + (each ? each.offsetWidth : 0), 0);
  const mates = team.querySelectorAll('.moment-mate').length;
  let room = (scene.clientWidth - beside - gap) / unit;
  if (haul) {
    const haulRoom = haulGap(room, mates);
    if (haulRoom < HAUL_GAP) {
      haul.style.setProperty('--haul-gap', String(haulRoom));
      room += HAUL_GAP - haulRoom;
    }
  }
  team.style.setProperty('--close', String(matesOverlap(room, mates)));
}

/** How far up from the foot of its picture the middle of the tile they fell on stands, in game pixels. */
const FELL_TILE_UP = 20;

/**
 * Draws the very place the raid ended on the loss card, under the bag that lies
 * there, once the map's own sheets are read. A place it cannot draw leaves the
 * bag on the card as it was.
 */
function paintWhereTheyFell(stage: HTMLElement, fell: NonNullable<LossMoment['fell']>): void {
  const canvas = stage.querySelector<HTMLCanvasElement>('[data-fell-ground]');
  const context = canvas?.getContext?.('2d');
  if (!canvas || !context) {
    return;
  }
  // As much of the place as the card has room for, which a closed-up stage has less of.
  const room = canvas.parentElement;
  const unit = Number.parseFloat(getComputedStyle(stage).getPropertyValue('--u')) || 1;
  const [width, height] = [Math.round((room?.clientWidth ?? 0) / unit), Math.round((room?.clientHeight ?? 0) / unit)];
  const drawn = `${width}x${height}`;
  if (width === 0 || height === 0 || canvas.dataset.fellGround === drawn) {
    return;
  }
  canvas.dataset.fellGround = drawn;
  const frame: PatchFrame = { width, height, middle: height - FELL_TILE_UP };
  const map = getWorldMap(fell.mapId);
  chartSheetsFor(map.tileset.sources).then(
    (sheets) => {
      if (canvas.dataset.fellGround !== drawn) {
        return;
      }
      const ground = groundPatch(map.layers, sheets, fell.tile, frame);
      canvas.width = ground.width;
      canvas.height = ground.height;
      context.putImageData(new ImageData(ground.data, ground.width, ground.height), 0, 0);
      canvas.classList.add('is-drawn');
    },
    () => undefined,
  );
}

/** What a stage too short for all of it gives up, in order, the loot last (`.moment-stage.is-tight` in `style.css`). */
const MOMENT_FIT_STEPS = ['is-tight', 'is-tighter', 'is-tightest', 'is-small-ribbon', 'is-small-deed'] as const;

/**
 * Draws the stage smaller a step at a time until it fits its window: an
 * 800x600 window has room for a catch and six things only with the gaps
 * closed, the cells at one icon a cell, and the card's second line gone -
 * and for a mission home over a catch only with its ribbon at the game pixel,
 * and then the headline.
 */
function fitMomentStage(stage: HTMLElement): void {
  closeUpTheTeam(stage);
  // Asked of its parts rather than of `scrollHeight`, which counts the burst
  // drawn behind them, clipped, as overflow.
  // Inside its padding, too: rows that are only a little too tall are centred
  // over it, and then the last one stands flush on the stage's foot with its
  // border and shadow cut off - a raid that found nothing, on a real raid at
  // 1280x800 (27 Nov 2026), where every row was "inside" the stage.
  const tallEnough = (): boolean => {
    const box = stage.getBoundingClientRect();
    const style = getComputedStyle(stage);
    const top = box.top + (Number.parseFloat(style.paddingTop) || 0);
    const bottom = box.bottom - (Number.parseFloat(style.paddingBottom) || 0);
    return [...stage.children].every((part) => {
      const at = part.getBoundingClientRect();
      return at.top >= top - 0.5 && at.bottom <= bottom + 0.5;
    });
  };
  const fits = (): boolean => tallEnough() && wideEnough();
  // A lost raid's scene is three places and the team beside them, and on a
  // phone held upright a big loss stood off both sides of the stage, its team
  // and the bag where it fell cut in half: it gives way for width as well, and
  // the team closes up again on the room each step leaves it.
  const loss = stage.hasAttribute('data-loss-stage');
  const wideEnough = (): boolean => {
    const scene = stage.querySelector<HTMLElement>('.moment-scene');
    return !loss || !scene || scene.scrollWidth <= scene.clientWidth + 1;
  };
  stage.classList.remove(...LOSS_FIT_STEPS, ...MOMENT_FIT_STEPS, LOSS_STACKED);
  const steps = momentFitSteps(loss);
  let stackTriedAt = -1;
  while (!fits()) {
    // Tall enough and too wide - a phone held upright - the team stands on a
    // row of its own over the three places, which costs height such a stage
    // has plenty of. Tried once a step, and taken back if it costs more height
    // than there is: at 800x600 it pushed the deed off the top of the stage.
    if (loss && !stage.classList.contains(LOSS_STACKED) && stackTriedAt !== steps.length && tallEnough() && !wideEnough()) {
      stackTriedAt = steps.length;
      stage.classList.add(LOSS_STACKED);
      closeUpTheTeam(stage);
      if (tallEnough()) {
        continue;
      }
      stage.classList.remove(LOSS_STACKED);
      closeUpTheTeam(stage);
    }
    const step = takeFitStep(steps, !tallEnough());
    if (!step) {
      return;
    }
    stage.classList.add(step);
    if (loss) {
      closeUpTheTeam(stage);
    }
  }
}

/** A lost raid's scene with the team on a row of its own over the places (`.moment-stage.is-stacked`). */
const LOSS_STACKED = 'is-stacked';

/**
 * What a lost raid's stage gives up before any of those, when it is height it is
 * short of: first the empty rows over whoever and whatever stands on it, and
 * then its headline comes down off the top and stands beside what beat them, as
 * big as ever. On a phone 375 pixels wide the stage is 229 pixels tall, and YOU
 * WENT DOWN had shrunk to the small letter and still stood cut in half under
 * the title bar, over forty pixels with nothing in them (a newcomer, 22 Dec 2026).
 * Last, the line that says who beat them, twice the size on a phone, comes down
 * to the size it is on a laptop.
 */
const LOSS_FIT_STEPS = ['is-closed-in', 'is-beside', 'is-small-line'] as const;

/** Everything a result's stage can give up, in the order it goes. */
export function momentFitSteps(loss: boolean): string[] {
  return loss ? [...LOSS_FIT_STEPS, ...MOMENT_FIT_STEPS] : [...MOMENT_FIT_STEPS];
}

/** Takes the next thing to give up off the list. A lost raid's own only ever give height, so a stage that is only too narrow keeps them for later. */
export function takeFitStep(steps: string[], short: boolean): string | undefined {
  const onlyHeight: readonly string[] = LOSS_FIT_STEPS;
  const next = steps.findIndex((step) => short || !onlyHeight.includes(step));
  return next < 0 ? undefined : steps.splice(next, 1)[0];
}

/** The empty rows over a place's picture that may go: a shut chest, the tallest of them, stands 36 of the 64 rows tall. */
const PLACE_AIR = 28;

/** How many empty rows there are over everybody in the line and the places beside them. */
function airOver(team: readonly ReportPokemon[]): number {
  return Math.max(0, Math.min(PLACE_AIR, ...team.map((mate) => frontPicSeat(mate.dexId).head)));
}

/**
 * Where a Pokémon's picture stands on the stage, as FireRed stands it in a
 * fight (`frontPicSeat`): moved down by its own empty rows so every one of the
 * team has its feet on the same line, and its level called just over its head.
 */
function seatOf(dexId: number): string {
  const seat = frontPicSeat(dexId);
  return `--drop: ${seat.drop}; --head: ${seat.head}`;
}

/** A share of a bar, 0 to 1, as the whole percentage its fill is drawn at. */
function percent(share: number): string {
  return `${Math.round(Math.max(0, Math.min(1, share)) * 100)}%`;
}

/** A thing on the loss card: an item's icon, or a Pokémon's own little party picture (`monIcon.ts`). */
function lossThingPicture(thing: LossThing): string {
  return thing.kind === 'item' ? `<img src="${iconUrl(itemIconName(thing.itemId))}" alt="" />` : pixelMonIconForDex(thing.dexId, thing.label);
}

/** How many of it, on its cell's corner as BAG writes it; nothing for one, or for a Pokémon. */
function lossThingCount(thing: LossThing): string {
  if (thing.kind !== 'item') return '';
  const count = isCurrency(thing.itemId) ? formatMoney(thing.quantity) : thing.quantity > 1 ? itemCountTag(thing.itemId, thing.quantity) : '';
  return count ? `<span class="moment-home-count">${escapeHtml(count)}</span>` : '';
}

/** A pile in words, for a reader that cannot see its pictures. */
function pileSaid(pile: LossPile): string {
  const named = pile.things.map((thing) => (thing.kind === 'item' ? itemAmountFor(thing.itemId, thing.quantity) : thing.label));
  return [...named, ...(pile.more > 0 ? [`${pile.more} more`] : [])].join(', ');
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * What a Pokemon that did not level is short of, in the words the stash's
 * dossier says it in (`experienceLine`): "1 to go" left one what unsaid.
 */
function shortOfNextLevel(entry: { readonly toLevel: number; readonly experienceToNextLevel: number }): string {
  return entry.experienceToNextLevel > 0
    ? `${formatExperience(entry.experienceToNextLevel)} XP to Lv ${entry.toLevel + 1}`
    : 'fully grown';
}
