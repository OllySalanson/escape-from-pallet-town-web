import { levelText } from '../pokemon/levelText';
import { addKeyedLine } from '../ui/keyedLine';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { lightUnder, type HarbourWash } from '../base/harbourLight';
import { chargeFight } from '../world/races';
import { hunterCalled, type HunterRivalId } from '../world/hunters';
import { fellLine } from '../world/raidMemory';
import { stayingAwayNext } from '../world/stayingAway';
import { fightTheme } from '../world/raidMusic';
import { bossesBeatenOnRaid } from '../world/trainers';
import { firstCatchWalks } from '../world/firstCatch';
import Phaser from 'phaser';
import { cloudPassLanded, cloudPassUp } from '../ui/cloudPass';
import { MUTE_KEY } from '../input/keyBindings';
import { aimedThere } from '../input/pointerAim';
import { setFightForShow, setFightKeptUp } from '../dev/playtestMode';
import { recordAction } from '../feedback/actionLog';
import { markFightOnScreen } from '../feedback/feedbackTabCover';
import type { FeedbackDetail } from '../feedback/feedbackContext';
import type { SceneDescription } from '../dev/testDescribe';
import { homeAfterRaid } from '../maker/tryIt';
import {
  Pokemon,
  PARTY_LIMIT,
  PokemonParty,
  experienceAwardForDefeat,
  type Pokemon as PokemonInstance,
} from '../pokemon';
import { BULBASAUR, CHARMANDER, getSpeciesById } from '../pokemon/species';
import {
  abilityRefusing,
  createBattleState,
  createTrainerBattleState,
  persistCombatantToPokemon,
  refreshPlayerAfterLevelUp,
  replacePlayerPokemon,
  resolveCatchAttempt,
  getCatchChance,
  lockedMove,
  mustStruggle,
  STRUGGLE_MOVE_INDEX,
  openingAbilityEvents,
  resolveEnemyTurn,
  sameSlot,
  resolveTurn,
  getCombatantTypes,
  engagedSlots,
  playerCombatants,
  slotRef,
  playerSlotOf,
  slotsOf,
  unitAt,
  type BattleCombatant,
  type BattleEvent,
  type BattleSide,
  type BattleState,
  type PlayerMoveChoice,
  type SlotRef,
  type TrainerBattle,
} from '../pokemon/battle/battleEngine';
import { takeUpField, writeField } from '../pokemon/battle/fieldWritten';
import {
  battleOpeningMessages,
  itemLessonMessage,
  sendOutLine,
  teachingBattleMessages,
  catchLessonMessage,
  catchLessonOpening,
  trainerBeatenLine,
  withdrawLine,
} from '../pokemon/battle/battleFlow';
import { WeatherId } from '../pokemon/battle/weather';
import type { DojoRun } from '../arena/arenaRuns';
import { knockedOutLine, whatBeatYou } from '../pokemon/battle/whatBeatYou';
import { statusAbbreviation, type StatusName } from '../pokemon/battle/status';
import { canvasDips, dipCanvas } from '../ui/canvasDip';
import { DialogBox } from '../ui/DialogBox';
import { Evolves, type Shown } from '../ui/Evolves';
import { allDownMs, putDownAt, putDownMs } from '../feel/putDown';
import { BALL_THROW, BREAK_OUT_MS, FLIGHT_MS, THROW_MS, ballAt, breakingOut, brokenBits, drawnIn, openRing, throwGlow } from '../feel/ballThrow';
import { flashScreen } from '../ui/screenFlash';
import { prefersReducedMotion } from '../ui/reducedMotion';
import { BIG_HIT_BLOW, BLOWS, KNOCK_MS, KNOCK_WHITE_MS, SHOVED, blowOn, hurtRed, knockShare, lungeShare, redAgain, type BlowStrength } from '../feel/bigHitBlow';
import { HitBurst } from '../feel/HitBurst';
import { EVOLVES, EVOLVES_MS } from '../feel/evolves';
import { DUST_OVER_MS, FALL_MS, LAST_FALL, SLOW_MS, fallDust, slowness, sunk, winsIt } from '../feel/lastFall';
import { BIG_HIT_KNOCK_MS, BIG_HIT_KNOCK_PX, BIG_HIT_SHAKE, HIT_STOP, HIT_STOP_MS, HitStop, blowSize } from '../feel/hitStop';
import { LAST_WOBBLE, LAST_WOBBLE_COUNT, SECOND_LEAN_MS, clickStars, darkRoundThePool, lastWobbleLineMs, wobblePose } from '../feel/lastWobble';
import { MovePictures } from '../feel/MovePictures';
import { heardOff, PLEASED_AFTER_MS, PLEASED_PX, PLEASED_UP_MS, SHOWS_OFF, SHOWS_OFF_AFTER_MS, SHOWS_OFF_LOUDNESS, shownOff } from '../feel/showsOff';
import { moveLook } from '../feel/moveMotion';
import { AILMENTS_SHOW, SIGN_EVERY_MS, ailmentBits, ailmentMs, ailmentOn } from '../feel/ailments';
import { HEAL_GLOW, HEAL_GLOW_MS, healBits, isCure } from '../feel/healGlow';
import { joyAfter } from '../feel/partnerJoy';
import { CAUGHT_JOINS } from '../feel/caughtJoins';
import { HEARS_ITS_NAME, LOVES_IT_MS } from '../feel/hearsItsName';
import { WILD_APPEARS, shakesAt, wayIn } from '../feel/wildAppears';
import { BATTLE_PIC_COORDS } from '../pokemon/generated/battlePicCoords';
import { FightTurns, type TeamsLeft } from '../feel/fightTurns';
import type { HunterInFight, HunterStands } from '../ui/hunterInFight';
import { WHO_STAYS } from '../ui/whoStays';
import { ComingOn } from '../ui/ComingOn';
import { JoinsYou, type Stood } from '../ui/JoinsYou';
import { AWAY_MS, BOLTS_MS, CAUGHT_MS, JUMPS_MS, RUNS_FOR_IT, boltsAt, caughtAt, cutsOffAt, runsAt, type Room, type Running } from '../feel/runsForIt';
import { CALL_BACK_MS, SEND_OUT, SEND_OUT_MS, comingOut, goingBack } from '../feel/sendOut';
import { SIDESTEP, SIDESTEP_MS, leftBehind, sidestepAt } from '../feel/sidestep';
import { LOWERED_INKS, RAISED_INKS, STAT_STREAKS, STREAKS_MS, streakStrength, streaksAt } from '../feel/statStreaks';
import { LOW_HEALTH, LOW_HEALTH_BEATS, isLow, lowBeat } from '../feel/lowHealth';
import { HEALTH_BLOW, HEALTH_BLOW_MS, HEALTH_INK, healthBlow } from '../feel/healthBlow';
import { EXP_INK, LEVEL_FLASH_MS, LEVEL_LIGHT_MS, LEVEL_UP, expFills, fillMs, levelLight, levelSpring, type ExpFill } from '../feel/levelUp';
import { experienceProgress } from '../ui/pokemonSummary';
import { RainOverlay } from '../ui/rainOverlay';
import { BACKDROP_FOOT, BACKDROP_SIDE, BACKDROP_SKY, deepenedBackdrop, doubleBattleBackdrop, FIELD_BEHIND, FIELD_BETWEEN, FOE_PLATFORM, greyedBackdrop, HORIZON, openedToTheSky, SINGLE_FOE_PLATFORM, singleBattleBackdrop, washedBackdrop, widenedBackdrop } from './battleBackdrop';
import { ICON_SIZE, iconTextureKey, itemIconName } from '../ui/icons';
import { openMoveChooser } from '../ui/MoveChooserOverlay';
import { openNamingScreen } from '../ui/NamingScreenOverlay';
import { moveChoiceMessage } from '../ui/moveChooser';
import { MoveCategory, MoveTarget, type MoveBase } from '../pokemon/MoveBase';
import { movePower } from '../pokemon/movePower';
import { layDroppedPiece } from '../world/loot';
import type { WildEncounter } from '../world/wildEncounters';
import { legendFledLine, legendOneThrowLine, legendTooStrongLine, legendWear, legendWornLine } from '../world/legends';
import { owesItemLesson } from '../world/teachingEncounter';
import { audioManager } from '../audio/AudioManager';
import { pokemonSpritePath, pokemonTextureKey } from '../pokemon/pokemonSprites';
import { publicAssetUrl } from '../publicAssetUrl';
import { keepPicturesLoaded } from '../ui/menuPictures';
import { battleTexturesFor } from '../pokemon/battleTextures';
import { fetchTextures } from '../pokemon/shinyTextureFetch';
import {
  SHINY_SPARKLE_TEXTURE,
  SPARKLE_FRAME_MS,
  SPARKLE_FRAMES,
  SPARKLE_LENGTH_FRAMES,
  SPARKLE_SOUND_FRAME,
  sparkleAt,
  type SparkleFrame,
} from '../ui/shinySparkle';
import {
  battleEventCry,
  battleEventSound,
  battleNote,
  openingLineSounds,
  type BattleNote,
  type CrySound,
} from '../audio/battleSounds';
import type { SoundEffectName } from '../audio/soundEffects';
import { groundTileRound } from '../ui/groundTile';
import { followerTextureKey, isFollowerSpecies } from '../base/partner';
import type { GroundTile } from '../base/roomGround';
import { readLook } from '../look/look';
import { lookTexture } from '../look/lookTexture';
import type { RoomPlace } from '../ui/roomFigures';
import { getWorldMap } from '../worldMap';
import { DEFAULT_RAID_PROGRESS, SaveManager, serializePokemon } from '../save/SaveManager';
import { lostHaulOf, pokemonThatWait } from '../run/lostHaul';
import { isSkipKey } from '../cutscene/skipPresses';
import type { RaidMoment } from '../moments/raidMoment';
import { goUp, type WayUp } from '../moments/riseView';
import type { RaidFoe } from '../run/raidLog';
import { paintSkyInto } from '../homeward/homewardInks';
import { fadedInks } from '../moments/inks';
import { favoursInHand, somebodysThings } from '../hub/errands';
import { RunPhase } from '../run/RunManager';
import { buildExtractionReport } from '../run/extractionReport';
import { wipedContractReport } from '../objectives/contractReport';
import { buildWipeSettlement, deployedRaidCondition } from '../run/raidSettlement';
import { holdUnsavedEnding } from '../run/unsavedEnding';
import { hunterTeamLeft } from '../run/hunterTeams';
import { clearRaidResumeWriter, elsewhereFacts, setRaidResumeWriter, writeFightOverResume, writeRaidResume, type FightState, type FoeState } from '../run/raidResume';
import { keepResult } from '../run/resultKept';
import {
  packFullForPokemonLine,
  clearPackRoomForPokemon,
  packCouldEverHoldPokemon,
  packNeverFitsPokemonLine,
  packHasRoomForPokemon,
  packHasRoomOnceThrown,
  packRoomChoices,
  packRoomOpening,
  syncPackCargo,
  type PackRoomChoice,
} from '../run/raidCargo';
import type { ActiveRunSession } from '../run/RunSession';
import type { PackedCatch, RaidCarriage } from '../run/raidCarriage';
import { packFill } from '../ui/packJar';
import {
  beginHunterDisengage,
  resolveHunterBattleLoss,
  type HunterState,
} from '../world/hunter';
import { attemptWildEscape, wildEscapeChanceFor } from '../pokemon/battle/escape';
import {
  applyBattleItem,
  ballCount,
  ballModifierOf,
  battleItemCount,
  bestBallIndex,
  carriedBalls,
  usableBattleItems,
} from '../pokemon/battle/battleItems';
import { heldTrainerId } from '../world/heldThings';
import { prizeLeftLine, prizeLine, prizePaidBeforeLine } from '../world/prizeMoney';
import { Bag, CURRENCY_ITEM_ID, formatMoney, heldItemName, isCurrency, itemCountTag, type ItemDefinition, type ItemId } from '../items';
import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH, MAX_STAGE_WIDTH, MAX_UPRIGHT_STAGE_HEIGHT } from '../display/stage';
import { WINDOW_INK, drawFramedWindow, drawPixelWindow } from '../ui/pixelWindow';
import { isFigureSpecies, pokemonIconFrames, POKEMON_ICON_TEXTURE } from '../world/pokemonFigures';
import { UI } from '../ui/uiPalette';
import { GAME_FONT } from '../ui/gameFont';
import { BIG_SPEECH, speaksBig, speechRow } from '../ui/speechBox';
import { CAPTION_FONT_SIZE, DIALOG_FONT_SIZE } from '../ui/screenType';
import { KeyPresses } from '../input/KeyPresses';
import { friendRoom } from '../raidRoom/friendRoom';
import { RELEASE_ARMING_MS } from '../ui/spatialFocus';
import { fitToRaidOnceHome } from '../hub/recovery';
import {
  aboutToUseBriefly,
  BATTLE_PANEL,
  battlePanelFrame,
  BIG_BUTTON_INSET,
  bigMenuFit,
  bigPlateLayout,
  bigMoveLines,
  CANCEL_HINT,
  letLegendGoBriefly,
  nicknameBriefly,
  yieldBriefly,
  type BigMenuFit,
  type BigMenuKind,
  type PlateLayout,
  battleSpeech,
  NO_BATTLE_ITEMS_MESSAGE,
  PARTY_COLUMNS,
  levelLabel,
  evolvingLine,
  experienceGainedLine,
  tryingToLearnLines,
  forgotAndLearnedLines,
  evolvedLine,
  stoppedEvolvingLine,
  STOP_EVOLVING_HINT,
  mainCommandColumns,
  mainCommandLayout,
  whatWillLayout,
  whatWillLine,
  partyPrompt,
  partySlotHealth,
  partyCards,
  partyStatusBadge,
  partyPromptLayout,
  WILD_ESCAPE_SUCCESS_MESSAGE,
  ABOUT_TO_USE_DECLINE,
  ABOUT_TO_USE_OPTIONS,
  ABOUT_TO_USE_QUESTION,
  NICKNAME_DECLINE,
  NICKNAME_OPTIONS,
  YIELD_DECLINE,
  YIELD_OPTIONS,
  yieldQuestionLines,
  LET_GO_DECLINE,
  LET_GO_OPTIONS,
  letLegendGoQuestionLines,
  nicknameQuestionLines,
  aboutToUseLine,
  aboutToUseOptionLayout,
  aboutToUsePromptLayout,
  combatPresentationSteps,
  describeItemGuidance,
  describeMoveGuidance,
  effectivenessLabel,
  escapeAbilityMessage,
  escapeItemMessage,
  eventToMessage,
  foeWordFor,
  type FoeWord,
  formatHunterFleeCommand,
  HEAL_COMMAND,
  formatItemCommand,
  fullHpHealMessage,
  quickHealChoice,
  formatItemRow,
  describeBallGuidance,
  formatBallCommand,
  formatMoveCommand,
  formatPackRoomRow,
  packRoomRowForm,
  formatWildEscapeCommand,
  heldGearLabel,
  moveCommandLayout,
  moveGuidanceLayout,
  moveGuidanceFor,
  combatantSpot,
  evolvingSpots,
  seatedSpriteY,
  combatantEntryX,
  trainerPicSpot,
  statusPlateLayout,
  captionBySentence,
  fitCaption,
  CAPTION_LINE_WIDTH,
  formatTargetRow,
  targetRowLayout,
  targetPromptLayout,
  TARGET_PROMPT,
  packRoomBriefly,
  packRoomPrompt,
  KEEP_PACK_ROW,
  KEEP_PACK_ROW_BRIEFLY,
  MAKE_ROOM_COLUMNS,
  PACK_FULL_LINE,
  MAKE_ROOM_PAGE,
  makeRoomPageNote,
  ROW_LIST_PAGE,
  rowListPage,
  rowListPageNote,
  makeRoomPromptLayout,
  makeRoomRowLayout,
  NO_BALLS_MESSAGE,
  NOTHING_TO_DROP_MESSAGE,
  weatherSetMessage,
  weatherShownAfter,
  WILD_ESCAPE_FAILURE_MESSAGE,
  changesShownStatus,
  shownStatusLabel,
  statusAfterLine,
  statusTagSeat,
  statusBeforeLines,
  battleCompositionOffset,
  battleDepth,
  type BattleDepth,
  FLAT_BATTLE,
  rowTextDrop,
  rowButton,
  type MatchupTone,
  type ShownStatus,
} from './battlePresentation';
import { trainerFrontPicTextureKey, type TrainerFrontPicId } from '../pokemon/battle/trainerFrontPics';

type CommandMode =
  | 'main'
  | 'moves'
  | 'target'
  | 'items'
  | 'balls'
  | 'party'
  | 'make-room'
  | 'about-to-use'
  /** "Give a nickname to the captured X?", asked once a catch's lines are read. */
  | 'nickname'
  /** The naming screen is open over the battle and owns the keyboard. */
  | 'naming'
  /** "Yield the bout?", asked before a bout with something riding on it is given up. */
  | 'yield'
  /** "Let ZAPDOS go?", asked before a beaten legend's one throw is given up. */
  | 'let-go'
  | 'evolving'
  | 'events'
  | 'finished';

type BattleAction =
  | { readonly type: 'choose-fight' }
  | { readonly type: 'choose-ball' }
  | { readonly type: 'throw-ball'; readonly ballIndex: number }
  | { readonly type: 'choose-pokemon' }
  | { readonly type: 'choose-item' }
  | { readonly type: 'choose-run' }
  | { readonly type: 'quick-heal' }
  | { readonly type: 'answer-yield'; readonly yielding: boolean }
  | { readonly type: 'answer-let-go'; readonly lettingGo: boolean }
  | { readonly type: 'use-move'; readonly moveIndex: number }
  | { readonly type: 'aim-at'; readonly targetIndex: number }
  | { readonly type: 'select-item'; readonly itemIndex: number }
  | { readonly type: 'use-item'; readonly partyIndex: number }
  | { readonly type: 'switch-pokemon'; readonly partyIndex: number }
  | { readonly type: 'answer-about-to-use'; readonly switching: boolean }
  | { readonly type: 'answer-nickname'; readonly naming: boolean }
  | { readonly type: 'drop-for-room'; readonly choiceIndex: number };

const COMMAND_Y = BATTLE_PANEL.y;
/** A bag card's picture, at the art's own size, and the room it takes before the name. */
const BAG_ICON_ROOM = 18;
/** How long a line watched rather than read stands (`quietSteps`): the bar's own walk and a breath. */
const QUIET_BEAT_MS = 550;
/** What MISSION 1's ball is worth against any other: a PIDGEY at full HP is held for certain (`catchOdds`). */
const BALL_THAT_HOLDS = 4;
/** How long a Pokemon flashes white as a stat it raised again rises. */
const QUIET_FLASH_MS = 120;
const BAG_ICON_SIZE = 16;
/** What a thing's count takes under its picture, on a card set big (`bigMenuFit`). */
const BAG_COUNT_ROOM = 9;
/** The room its picture takes there, with clear paper before the big letters of its name. */
const BIG_ICON_ROOM = BAG_ICON_SIZE + 4;
/** How far a bag card reaches left of its picture. */
const BAG_CARD_PAD = 1;
/** The chosen bag card's outline: gold, dark enough to hold on the gold wash. */
const BAG_CARD_EDGE = 0xb98a00;
/**
 * How long an evolution plays before it is done, which is how long B has to
 * stop it. FireRed's own runs about eight seconds of sparkles; this has none
 * of them to watch, so it is the pulse and long enough to reach for a key.
 */
const EVOLUTION_MS = EVOLVES_MS;
/** One leg of the evolving sprite's pulse. */
const EVOLUTION_PULSE_MS = 260;
/**
 * Ink for a row that cannot be chosen: a fainted Pokemon, an empty stack, a
 * refusal. Grey, as every button that cannot be used is in the menus' look:
 * red there means something that can be lost.
 */
const PANEL_REFUSAL_INK = UI.inkSoft.css;
/** Guidance under a list: quieter than the rows it describes. */
const PANEL_GUIDANCE_INK = '#3b3436';
/** One name for the face, so nothing can drift from what BootScene waits on. */
const BATTLE_FONT = GAME_FONT;
/** What a battle launched outside a raid stocks its stand-in pack with. */
const STARTING_POKE_BALLS = 5;
/** Long enough for the wipe flash and shake to read before the result screen. */
const RUN_RESULT_DELAY_MS = 700;
/** What they are lifted out of a lost raid over (`moments/theRise.ts`): the whole of the fight. */
const RISE_DEPTH = 1_000;
/**
 * One leg of an attacker's lunge. It goes out and back twice, and the blow
 * lands as it reaches its target the second time, three legs after the line
 * that names the move: landed when it was home again, the target was struck
 * by somebody already standing still.
 */
const LUNGE_LEG_MS = 140;
const LUNGE_LANDS_MS = LUNGE_LEG_MS * 3;
/** The whole of it, out and back twice. */
const LUNGE_MS = LUNGE_LEG_MS * 4;
/** The light a ball opens in, and the red half of one. */
const BALL_LIGHT = 0xfff4f0;
const BALL_RED = 0xe84848;
/** How long a Pokemon takes to slide in to its spot at the start of a fight. */
const ENTRANCE_SLIDE_MS = 650;
/** How far a fainting Pokemon sinks below its spot as it fades out. */
const FAINT_DROP = 34;
/** A battle picture's rows, and its columns. */
const PIC_ROWS = 64;
/** How dark the field goes behind the blow that wins the fight. */
const WIN_DARKEST = 0.62;
/** How far to the left of the player's own the one just caught stands, in game pixels: whole on the narrowest phone. */
const BESIDE_PX = 58;
/** How far a fainted Pokemon's plate slides off towards its own edge of the screen as it goes, in game pixels. */
const FAINT_PLATE_SLIDE = 24;
/** The plate goes once the fall is well under way, not with the first frame of it. */
const FAINT_PLATE_DELAY_MS = 240;
/** FireRed's red as a Pokemon called back goes into its ball, and how long it takes to go. */
const WITHDRAW_TINT = 0xf85838;
const WITHDRAW_MS = 250;
/** How long before a blow would land the one it misses starts out of its way. */
const SIDESTEP_LEADS_MS = 60;
/** One bob of the Pokemon being asked, up and down: about FireRed's own pace. */
const CHOOSER_BOB_MS = 600;
const BATTLEFIELD_WIDTH = BASE_STAGE_WIDTH;
/**
 * The art inside `background-grass.png`, which is not the whole file: the crop
 * it was cut from left a black row along the top and the bottom and a black
 * then a white column down the right, and drawn whole those were a dark line
 * along the top edge and a black-and-white double line down the right edge
 * (playtest section 3, item 1). Only this rectangle is drawn.
 */
const GRASS_BACKDROP_ART = { x: 0, y: 1, width: 255, height: 143 } as const;
/**
 * How far down the battlefield the backdrop reaches: a whole game pixel, so its
 * bottom edge is never drawn half a pixel deep. It runs under the panel, whose
 * top is at 174.
 */
const GRASS_BACKDROP_DEPTH = 180;
/** How much further along the sky is looked at from when BLUE is under it (`BattleScene.drawSky`). */
const SKY_ALONG = 240;
/** The rain over the field: over the Pokemon (2), the sparkle and the ball (3), under the plates (5). */
const BATTLE_RAIN_DEPTH = 4;
/** The backdrop carried to the screen's edges, made at run time from the art (`widenedBackdrop`). */
const WIDE_BACKDROP_KEY = 'battle-background-grass-wide';
/** The double battle's, made from its own field (`doubleBattleBackdrop`). */
const WIDE_DOUBLE_BACKDROP_KEY = 'battle-background-grass-double-wide';
/** Phaser's own see-through texture: what a Pokemon whose picture is still on its way is drawn from (`spriteTexture`). */
export const UNSEEN_TEXTURE = '__DEFAULT';
/** How many times a fight asks for a picture that is not there, and how long it waits between asks (`fetchPictures`). */
const PICTURE_ASKS = 5;
const PICTURE_ASK_AGAIN_MS = 2000;
const MATCHUP_COLORS: Readonly<Record<MatchupTone, string>> = {
  // Read on the panel's cream, so these are the dark end of each hue.
  good: '#1d6c2e',
  bad: '#a32208',
  // A muted violet rather than a paler slate: #64748b read 3.9:1 on the cream
  // (playtest 40), and a darker slate would match the neutral line's ink.
  none: UI.inkSoft.css,
  neutral: PANEL_GUIDANCE_INK,
};
/**
 * The fight, plus the raid's carriage: everything the world needs handed back
 * to go on being the same raid. See `RaidCarriage` for why it is one type.
 */
export interface BattleSceneData extends Partial<RaidCarriage> {
  wild?: WildEncounter;
  trainer?: TrainerBattle;
  /** The authored opening fight adds one-off narration explaining the screen. */
  teachingBattle?: boolean;
  /** Hunters are trainer battles that can be fled from and resume pursuit. */
  hunterBattle?: boolean;
  /**
   * What beating this trainer pays into the pack (`world/prizeMoney.ts`),
   * worked out by the world, which knows who they are and where they stood.
   * Absent for a wild fight and for any fight for sport.
   */
  prizeMoney?: number;
  /** Whether this trainer has paid this save their prize before, so a win says why it pays nothing. */
  prizePaidBefore?: boolean;
  /** A development route can return to its launcher after a complete battle. */
  returnScene?: string;
  /**
   * A bout for show in THE RAID ARENA (`base/arenaBouts.ts`): fought on copies,
   * earning nothing, with no run session, so nothing in it can reach a save. All
   * that goes home is which way it went, and to where the player stood.
   */
  exhibition?: HallBout | DojoBout;
  /**
   * The weather of the place the fight started in - the district the player was
   * standing in when it began. It is not part of `RaidCarriage` because it is
   * not the raid's state to carry: the world reads it off the tile every time.
   */
  weather?: WeatherId | null;
  /**
   * The wash over the place the fight started in - the dusk's or the night's,
   * as the world drew it there (`world/raidNight.ts`) - which the backdrop is
   * drawn under (`washedBackdrop`). Read off the world as the weather is, and
   * absent by day, in a room and in any fight for sport.
   */
  wash?: HarbourWash | null;
  /** How much of the raid's colour had gone as it began, in sixteenths (`feel/lastSeconds.ts`): the field is that grey, and nothing on it is. */
  greyed?: number;
  /**
   * The place the fight started in, to be seen from the air if the raid is lost
   * in it (`moments/theRise.ts`). Absent indoors, for less motion, in any fight
   * for sport and in one taken up after a reload.
   */
  wayUp?: WayUp;
  /**
   * This fight is being taken up after the page it was in went
   * (`run/raidResume.ts`): the other side as the last resolved turn left it,
   * in the order the fight holds it.
   */
  resumed?: Partial<FightState>;
}

/** The fight itself, as a payload names it: what a taken-up fight is started from again. */
type FightPayload = Pick<BattleSceneData, 'wild' | 'trainer' | 'teachingBattle' | 'hunterBattle' | 'weather' | 'wash' | 'greyed'>;

/** What a resolved turn left a Pokemon on the other side with, off the field if it is there. */
function foeStateOf(pokemon: Pokemon, onField: BattleCombatant | undefined): FoeState {
  return onField
    ? {
        hp: onField.currentHp,
        status: onField.primaryStatus,
        sleepTurns: onField.sleepTurns,
        pp: pokemon.moves.map((move, index) => (onField.moves.find((each) => each.base === move.base) ?? onField.moves[index])?.pp ?? move.pp),
      }
    : {
        hp: pokemon.currentHp,
        status: pokemon.primaryStatus,
        sleepTurns: pokemon.sleepTurns,
        pp: pokemon.moves.map((move) => move.pp),
      };
}

/** Puts a written foe state back on a Pokemon. */
function takeUpFoe(pokemon: Pokemon, foe: FoeState | undefined): void {
  if (!foe) {
    return;
  }
  pokemon.currentHp = Math.max(0, Math.min(pokemon.maxHp, Math.floor(foe.hp)));
  pokemon.primaryStatus = foe.status;
  pokemon.sleepTurns = foe.sleepTurns;
  foe.pp.forEach((pp, index) => pokemon.moves[index]?.setPp(pp));
}

/**
 * A trainer fight taken up: each of the trainer's party as it was left, those
 * who were out first, in the slots they were in, and those already beaten sent
 * to the back, so the fight opens on whoever was standing in it as the engine
 * opens on the first of the party. What was written of them by place is
 * written by their new one.
 */
function takeUpFight(data: BattleSceneData): BattleSceneData {
  const { resumed } = data;
  const foes = resumed?.foes;
  if (!foes || !data.trainer) {
    return data;
  }
  data.trainer.party.forEach((pokemon, index) => takeUpFoe(pokemon, foes[index]));
  const out = (resumed.field?.units ?? []).filter((unit) => unit.side === 'enemy').map((unit) => unit.who);
  const place = (index: number): number =>
    data.trainer!.party[index]!.isFainted ? 2 : out.includes(index) ? 0 : 1;
  const order = data.trainer.party
    .map((_, index) => index)
    .sort((left, right) => place(left) - place(right) || (place(left) === 0 ? out.indexOf(left) - out.indexOf(right) : left - right));
  return {
    ...data,
    trainer: { ...data.trainer, party: order.map((index) => data.trainer!.party[index]!) },
    resumed: {
      ...resumed,
      ...(resumed.field
        ? { field: { ...resumed.field, units: resumed.field.units.map((unit) => (unit.side === 'enemy' ? { ...unit, who: order.indexOf(unit.who) } : unit)) } }
        : {}),
      ...(resumed.faced ? { faced: order.map((index) => resumed.faced?.[index] ?? []) } : {}),
    },
  };
}

/** What a fight taken up says first. */
export const FIGHT_TAKEN_UP_LINE = 'The fight picks up where it left off.';
/** What a fight taken up after its last turn lost it says, before the wipe it was. */
export const FIGHT_ALREADY_LOST_LINE = 'Your team had nothing left to fight with.';
/** What a fight taken up after the turn that won it says, before the win is paid. */
export const FIGHT_ALREADY_WON_LINE = 'The fight was already won.';

/**
 * A bout in THE RAID ARENA's hall: against the rival on the far floor (`rival`),
 * or a practice against a gym leader (`practice`), never both.
 */
export type HallBout = HallBoutBase &
  (
    | { readonly rival: HunterRivalId; readonly practice?: never }
    | {
        /**
         * A practice against a gym leader's real team (`base/gymPractice.ts`):
         * the leader's boss id. It goes home as a practice, which the hall
         * writes nothing about, rather than as a bout on the ladder.
         */
        readonly practice: string;
        readonly rival?: never;
      }
  );

interface HallBoutBase {
  readonly at: GridPosition;
  /** Which way the player faced the one they fought, so they come home still facing them. */
  readonly facing?: Direction;
  /** The bout's mark in the save (`arena/boutUnderWay.ts`), handed back with its result. */
  readonly boutId?: string;
  /** What a loss here throws away, if anything (`arena/yieldStake.ts`): YIELD asks first. */
  readonly stake?: string;
}

/**
 * A bout in THE BATTLE ARENA (`arena/boutRules.ts`): against one of the dojo's
 * regulars, both sides flat-level copies, no bag. It goes home to the dojo's
 * counter, which writes the result; the fight writes nothing.
 */
export interface DojoBout {
  /** The regular fought, by their harbour id (`arena/dojoCounter.ts`). */
  readonly dojo: string;
  readonly at: GridPosition;
  /** The cup or rental run this bout is part of (`arena/arenaRuns.ts`), if it is. */
  readonly run?: DojoRun;
  /** The bout's mark in the save (`arena/boutUnderWay.ts`), handed back with its result. */
  readonly boutId?: string;
  /** What a loss here throws away, if anything (`arena/yieldStake.ts`): YIELD asks first. */
  readonly stake?: string;
}

/** What a bout for show says in place of the raid's words for the same things. */
const BOUT_LOST_LINE = 'You lost the bout.';
const BOUT_YIELD_COMMAND = 'YIELD';

/**
 * What a bout lost says: a practice against a leader or a dojo bout also says
 * what beat you, as a raid lost does on its result screen; a bout with the
 * rival is for show and says only that it was lost.
 */
export function boutLostLines(bout: HallBout | DojoBout, whatBeat: () => string | null): string[] {
  const learns = 'dojo' in bout || bout.practice !== undefined;
  const beatenBy = learns ? whatBeat() : null;
  return beatenBy ? [BOUT_LOST_LINE, `What beat you? ${beatenBy}`] : [BOUT_LOST_LINE];
}
const BOUT_YIELD_LINE = 'You yielded the bout.';

/**
 * A command whose stack has run out - BALL ×0, ITEM ×0. It is still shown and
 * still pressable, in red, because a command that disappears when it is empty
 * takes the reason it is empty with it.
 */
const isEmptyStackLabel = (label: string): boolean => / ×0$/.test(label);

/**
 * A narration line the scene may hang one visual change on - the only such
 * change today being an evolution, which has to land with its own line rather
 * than at whatever moment the experience happened to be awarded.
 *
 * `BattleNote` stays pure data in `battleSounds.ts`: a callback is a scene's
 * business, so it is added here and nowhere else.
 */
type StagedNote =
  | BattleNote
  | {
      readonly message: string;
      readonly sound?: SoundEffectName;
      readonly cries?: readonly CrySound[];
      readonly onShow: () => void;
    }
  /** "What? X is evolving!" - the line the evolution plays under, and B stops. */
  | { readonly message: string; readonly evolve: PokemonInstance };

const stagedNote = (
  note: StagedNote,
): ReturnType<typeof battleNote> & { readonly onShow?: () => void } =>
  typeof note === 'string' ? battleNote(note) : note;

/**
 * A level's move with no slot free, said as FireRed says it: two lines, and the
 * chooser opens once the second has been read (`resolveMoveOffer`), so a full
 * moveset never loses a move silently.
 */
const moveOfferNotes = (
  pokemon: PokemonInstance,
  move: MoveBase,
): readonly {
  readonly message: string;
  readonly offerMove?: { readonly pokemon: PokemonInstance; readonly move: MoveBase };
}[] => {
  const [trying, cannot] = tryingToLearnLines(pokemon.name, move.name);
  return [{ message: trying }, { message: cannot, offerMove: { pokemon, move } }];
};

/**
 * One Pokemon's plate on screen: everything about it that can change without
 * the Pokemon itself changing.
 *
 * There is one of these per slot, and in a single battle there are two of them
 * - which is why the scene holds them in a map keyed by slot rather than in the
 * eight separate fields it used to hold for its two. A double battle is four
 * plates, and four times two fields is how a screen ends up out of step with
 * the fight it is drawing.
 */
interface CombatantPlate {
  readonly container: Phaser.GameObjects.Container;
  /** Where it was drawn, which `container` has been moved from since (`movePlatesToScreen`). */
  readonly drawnAt: PlateLayout;
  readonly ref: SlotRef;
  readonly hpBar: Phaser.GameObjects.Graphics;
  readonly barX: number;
  readonly barY: number;
  readonly barWidth: number;
  readonly hpText?: Phaser.GameObjects.Text;
  /** How far through its level the player's own is, along the plate's foot (`feel/levelUp.ts`). */
  readonly expBar?: { readonly graphics: Phaser.GameObjects.Graphics; readonly x: number; readonly y: number; readonly width: number };
  /** What the Pokemon holds, on the plate's bottom row; emptied when a held berry is eaten. */
  readonly gearText?: Phaser.GameObjects.Text;
  readonly nameText: Phaser.GameObjects.Text;
  readonly hpLabel: Phaser.GameObjects.Text;
  /** The status tag's two seats: on the name's row, or over the "HP:" label. */
  readonly statusSeats: {
    readonly home: number;
    readonly nameY: number;
    readonly hpLabelX: number;
    readonly barY: number;
  };
  readonly statusText: Phaser.GameObjects.Text;
  readonly levelText: Phaser.GameObjects.Text;
  /** The bar's heart, made the first time it falls low (`feel/lowHealth.ts`). */
  lowBeat?: Phaser.GameObjects.Graphics;
}

/** How a slot is keyed on screen, which is the only thing the map needs. */
const plateKey = (side: BattleSide, slot: number): string => `${side}${slot}`;

/** How long a catch's shake line ("1...") stands before it moves on by itself: the wobble, and a beat. */
export const CATCH_SHAKE_LINE_MS = 700;
/** How long "Threw a POKé BALL at PIDGEY!" stands before the shakes: the ball's flight and the foe drawn in (`throwBallSprite`), and a beat. */
export const BALL_THROWN_LINE_MS = 900;
/** How long a line this fight has already said stands before it moves on by itself (`isSaidBefore`). */
export const SAID_LINE_MS = 650;
/** The same for a blow, whose lunge and falling bar are being watched. */
export const SAID_BLOW_MS = 800;
/** Lines that are news however often they are said: somebody is down, somebody new is out, and a catch, which has its own pace. */
const ALWAYS_NEWS: ReadonlySet<BattleEvent['type']> = new Set(['fainted', 'enemy-sent-out', 'ball-thrown', 'catch-shake', 'caught', 'broke-free']);

export class BattleScene extends Phaser.Scene {
  /**
   * A fight has no keys of its own for the touch pad's tray, and the raid's
   * do nothing in it: they stay where they stood, dimmed (`input/touchShortcuts.ts`).
   */
  public readonly dimsTouchTray = true as const;
  /** And where a phone is too short for full-sized buttons, the fight has the room those keys stood in. */
  public readonly givesUpTouchTray = true as const;

  private state!: BattleState;
  private dialog!: DialogBox;
  private plates = new Map<string, CombatantPlate>();
  /**
   * The plates the party screen took down, put back once it is gone
   * (`coverPlatesForParty`): under its dim the foe's plate stood out below the
   * first slot as a sliver of a second card (the menus hunt, 2 Dec 2026).
   */
  private platesUnderParty: CombatantPlate[] = [];
  private sprites = new Map<string, Phaser.GameObjects.Image>();
  /** The trainer's picture while it stands on the field, challenging (`standTrainerOnField`); gone once they send out. */
  private trainerPic: Phaser.GameObjects.Image | undefined;
  /** The hunter who stays for their fight (`ui/whoStays.ts`), and what tells them how it is going (`feel/fightTurns.ts`). */
  private stayer: HunterInFight | undefined;
  private turning: FightTurns | undefined;
  /** Everybody who could fight when this began. */
  private fighters: { readonly yours: readonly PokemonInstance[]; readonly theirs: readonly PokemonInstance[] } | undefined;
  /** How this screen's height is spent (`battleDepth`): flat on any screen no taller than a landscape one. */
  private depth: BattleDepth = FLAT_BATTLE;
  /** The field, kept so a phone turned in a fight can draw it again deeper or flatter. */
  private backdrop: Phaser.GameObjects.Image | undefined;
  /** The evening's or the night's own sky behind the field (`drawSky`); by day the sky is the field's art. */
  private sky?: Phaser.GameObjects.Image;
  /** The buttons a tall screen draws its rows as (`rowButton`); empty on any other. */
  private rowButtons: Phaser.GameObjects.Graphics | undefined;
  private rowButtonRects: readonly { x: number; y: number; width: number; height: number }[] = [];
  /** Whether every row is drawn as a button, or only the one under the cursor (`bigMenuFit`). */
  private rowButtonsFramed = true;
  /** Where a phone's one big line stands with the buttons (`bigMenuFit`), while a menu set big is up. */
  private bigLine: BigMenuFit['line'] | undefined;
  /** Rows with no cursor beside them: a bag's cards set big, where the gold is the cursor. */
  private cursorless = false;
  /** The rows the buttons were drawn for: any other panel since has none. */
  private rowButtonsFor: readonly Phaser.GameObjects.Text[] = [];
  /** The panel's frames up now, each state's own (`createPanelFrame`), to draw again when the screen changes. */
  private panelFrames?: Set<Phaser.GameObjects.Graphics>;
  /** Entrances still sliding in to their spots, on the scene's own clock (`slideOntoSpot`). */
  private slides = new Map<Phaser.GameObjects.Image, { readonly fromX: number; readonly toX: number; delay: number; startsAt?: number; readonly landed: () => void }>();
  /** Whoever is still on their own way in at the start of a fight, by slot (`feel/wildAppears.ts`). */
  private comingOn: Map<string, ComingOn> | undefined;
  /** The one just caught, coming over to the player's side (`feel/caughtJoins.ts`). */
  private joinsYou: JoinsYou | undefined;
  /**
   * The moves chosen so far this turn, one per slot. A double battle asks each
   * slot in turn and only resolves once both have answered, so this is what is
   * being built up while the second one is being asked.
   */
  private pendingChoices: PlayerMoveChoice[] = [];
  /** Which of the player's slots is being asked, and what it has picked. */
  private choosingSlot = 0;
  private aimingMoveIndex = 0;
  /** Which slot a forced replacement is going into. */
  private replacementSlot = 0;
  /**
   * The player's level plate. It is held rather than painted once because a
   * level reached mid-battle has to appear on it - see
   * `applyMidBattleLevelUp`.
   */
  private commandTexts: Phaser.GameObjects.Text[] = [];
  private moveGuidanceTexts: Phaser.GameObjects.Text[] = [];
  private mode: CommandMode = 'main';
  /** Combat lines put up this fight, so a timer set for one line never moves on another. */
  private combatLinesShown = 0;
  /**
   * The lines of this fight read once and watched after (`quietSteps`): a
   * holder's gear heal, and a Pokemon raising its own stat with the same move.
   * And every line it has said, word for word (`isSaidBefore`).
   */
  private repeatsRead = new Set<string>();
  private selectedCommand = 0;
  /** While the panel is a pixel down under a press (`dipPanel`). */
  private panelDipped = false;
  /**
   * Where the cursor was left, for the length of one battle, as FireRed keeps
   * it: the main command last chosen, and each Pokemon's last move. Opening a
   * menu on FIGHT every turn turned "RUN failed, press A to run again" into an
   * attack, and lost a raid (playtest 45).
   */
  private lastMainCommand = 0;
  /**
   * When the command menu last came back after a turn's lines (scene time). A
   * key pressed to read on through "Oh, no! The POKéMON broke free!" that lands
   * on the menu instead would answer it with the command under the cursor -
   * still BALL after a throw - so the menu takes no key until `RELEASE_ARMING_MS`
   * has passed (the overnight playtest of 20 Nov 2026 threw two balls that way).
   */
  private commandsBackAt = Number.NEGATIVE_INFINITY;
  /**
   * When the ball list last opened (scene time). A ball is spent for good, so
   * the list takes no OK - Space, Enter, a click or a tap - until
   * `RELEASE_ARMING_MS` has passed: a double press on BALL opened the list and
   * threw its first ball, and a double click landed its second click on the
   * POKé BALL row that sits where BALL was (the navigation audit, 25 Nov 2026).
   */
  private ballsOpenedAt = Number.NEGATIVE_INFINITY;
  /**
   * When the list a faint opens last opened (scene time). Sending a Pokemon in
   * is a choice, so the list takes no OK until `RELEASE_ARMING_MS` has passed:
   * the press that read "fainted!" and the one behind it sent the first in the
   * list unchosen, and a newcomer saw "Go! CHARMANDER!" with no choice offered
   * (the churchyard critic, round 2, 26 Nov 2026).
   */
  private replacementOpenedAt = Number.NEGATIVE_INFINITY;
  /**
   * When the panel to make room in the pack last opened (scene time). A drop
   * is a choice, so the panel takes no OK until `RELEASE_ARMING_MS` has passed:
   * the press that read "No room in the pack!" and the one behind it dropped
   * whatever led the list (the characters bug hunt, 11 Nov 2026).
   */
  private makeRoomOpenedAt = Number.NEGATIVE_INFINITY;
  /**
   * The ball last thrown, or last left highlighted when the list was backed
   * out of. The list opens on it, so a press made without looking never spends
   * a better ball than the player last chose. Kept across fights on purpose:
   * it is the player's habit, not the raid's state, and a ball no longer
   * carried simply falls back to the first (weakest) row.
   */
  private lastBallId: string | undefined;
  private readonly lastMoveOf = new Map<Pokemon, number>();
  private commandContainer!: Phaser.GameObjects.Container;
  /** Every `JustDown` this scene would ask goes through here - see `KeyPresses`. */
  private readonly keyPresses = new KeyPresses(() => this.game.loop.frame);
  private confirmKey!: Phaser.Input.Keyboard.Key;
  /** Enter, polled beside Space so the two are one key with the same guards. */
  private enterKey!: Phaser.Input.Keyboard.Key;
  private leftKey!: Phaser.Input.Keyboard.Key;
  private rightKey!: Phaser.Input.Keyboard.Key;
  private upKey!: Phaser.Input.Keyboard.Key;
  private downKey!: Phaser.Input.Keyboard.Key;
  private backKey!: Phaser.Input.Keyboard.Key;
  /** W, A, S and D are the arrows here, as they are walking and in every answer box. */
  private wasdKeys: Phaser.Input.Keyboard.Key[] = [];
  /**
   * A click that landed on nothing clickable while a line was up: it reads the
   * line on, as Space does, read by the next frame (`update`).
   */
  private lineClicked = false;
  /**
   * B pressed while a line was up: it reads the line on, as OK does and as
   * FireRed's text printer does on A or B. Escape is answered on its own
   * 'down' (`goBack`), so it is noted here and read by the next frame.
   */
  private lineBacked = false;
  /** The row the pointer is resting on, whose guidance is shown while it is. */
  private pointedRow: number | undefined;
  /** When the pointer came on to `pointedRow`, on the scene's clock: a row pointed at since a panel came up is aimed at. */
  private pointedAt = 0;
  private launchedFromWorld = false;
  /** The guard this fight is with (`world/guards.ts`), by its entity id, recorded met only once it is beaten or caught. */
  private guardId: string | null = null;
  /** Whether the one Pokemon here is somebody's, with no trainer by it (`WildEncounter.whose`). */
  private foeIsSomebodys = false;
  /** The standing Pokemon this fight is with (`WildEncounter.standing`), if it is one. */
  private standingId: string | null = null;
  private party!: PokemonParty;
  private forcedReplacement = false;
  private partyMessage = '';
  /**
   * Who has stood on the field against each foe, which is who shares what it
   * pays when it falls - FireRed's `gSentPokesToOpponent`. Kept per foe, so a
   * Pokemon that fought the first of a trainer's party earns nothing for the
   * second unless it faced that one too.
   */
  private readonly foesFacedBy = new Map<PokemonInstance, Set<PokemonInstance>>();
  /** The list the cursor below was drawn for, and where each of its rows started. */
  private cursorRows: readonly Phaser.GameObjects.Text[] = [];
  private rowHomes = new WeakMap<Phaser.GameObjects.Text, number>();
  private rowCursor?: Phaser.GameObjects.Text;
  /**
   * The bag's cards (ITEM and BALL): the chosen card's gold fill and outline,
   * drawn under the rows, and where each card on the page stands. Empty in
   * every other list.
   */
  private bagCard?: Phaser.GameObjects.Graphics;
  /**
   * The chosen card's outline again, over the pictures: a picture is 16 tall
   * and so is a card, and drawn over the outline a POKé BALL took its gold top
   * and bottom away (the menus hunt, 2 Dec 2026).
   */
  private bagCardEdge?: Phaser.GameObjects.Graphics;
  /** The party screen's slots (`partyCards`), and the gold one under the cursor. */
  private partySlotRects: { x: number; y: number; width: number; height: number }[] = [];
  private partySlotCard?: Phaser.GameObjects.Graphics;
  private partyGoldInset = 0;
  /** Rows that cannot be chosen whatever they say: a fainted Pokémon's name on the party screen. */
  private refusedRows?: WeakSet<Phaser.GameObjects.Text>;
  private bagCardRects: readonly { readonly x: number; readonly y: number; readonly width: number; readonly height: number }[] = [];
  private readonly cursorGutters = new Map<string, number>();
  /** The ball on the field during a throw, and which ball it is. */
  private ballSprite?: Phaser.GameObjects.Image;
  /** The third wobble in slow motion, while it is going on (`feel/lastWobble.ts`). */
  private lastWobble: {
    elapsedMs: number;
    readonly caught: boolean;
    readonly rest: { readonly x: number; readonly y: number };
    readonly dark: Phaser.GameObjects.Graphics;
    readonly stars: readonly Phaser.GameObjects.Image[];
    clicked: boolean;
  } | undefined;
  /** The light a ball opens in, and what a broken one leaves (`feel/ballThrow.ts`). */
  private ballLight: Phaser.GameObjects.Graphics | undefined;
  /**
   * The rain over the field (`ui/rainOverlay.ts`), and the weather the screen
   * is showing: the engine resolves a turn before it is read, so the rain
   * starts on the line "It started to rain!" and stops on the one saying it
   * stopped, not when the engine knew.
   */
  private rain: RainOverlay | null = null;
  private shownWeather: WeatherId | null = null;
  private thrownBallId?: string;
  /** When what was put down for the catch is on the ground, and the ball may follow (`feel/putDown.ts`). */
  private putDownLandsAt = Number.NEGATIVE_INFINITY;
  /** "X has no moves left!" for each slot that is about to Struggle this turn, by slot. */
  private struggleLines = new Map<number, string>();
  /**
   * The slots that spent this turn on an item, in a double battle, and what
   * the item said: the other slot still chooses, and the turn is taken with
   * the item's line first. Taken at once, the partner never acted - a Rattata
   * stood still while the Squirtle beside it drank a Super Potion (AI
   * playtest, 22 Nov 2026).
   */
  private itemSlotsThisTurn = new Set<number>();
  private itemLinesThisTurn = new Map<number, StagedNote>();
  /**
   * Who each slot is being swapped for this turn. A switch is a slot's action,
   * as a move is: in a double battle each of the player's Pokemon is asked
   * what it will do, and POKéMON from RATTATA's menu calls RATTATA back. Only
   * the lead could ever be swapped, and the partner lost its turn to the swap
   * (Olly, 1 Dec 2026, with Pikachu and Rattata out). It is booked, not done,
   * so B can take it back, and it is played as the turn starts - before any
   * move, as FireRed takes every switch first (`SetActionsAndBattlersTurnOrder`).
   */
  private switchesThisTurn = new Map<number, PokemonInstance>();
  /** The slot whose Pokemon is bobbing because the menu is asking about it (`bobChooser`). */
  private bobbing?: SlotRef;
  private victoryRewardsGranted = false;
  /** What this win pays into the pack (`world/prizeMoney.ts`); nothing for a wild fight or a bout. */
  private prizeMoney = 0;
  /** Whether this trainer paid this save before (`BattleSceneData.prizePaidBefore`). */
  private prizePaidBefore = false;
  /**
   * The bag the raid is carrying, not the persisted overworld bag. They are
   * different inventories, and reading the wrong one is how a wipe report came
   * to describe supplies the raid never had.
   *
   * Poke Balls are counted here like every other supply. A separate ball
   * counter beside this was the last of the raid's inventory kept somewhere the
   * settlement could not see, which is why the wipe report had to overwrite the
   * ball line by hand after reading the bag for everything else.
   */
  private bag = new Bag({ 'poke-ball': STARTING_POKE_BALLS });
  /** The medicine chosen from the ITEM list, waiting on a Pokemon to use it on. */
  private pendingItem: ItemDefinition | undefined;
  /**
   * The ball the player chose and the pack had no room to throw, held while
   * they decide what to put down. Set is what makes the refusal a doorway
   * rather than a wall: the throw is finished the moment the room exists.
   *
   * By id, not by position: putting down the last of another kind of ball
   * renumbers the list, and an index would then throw a different ball than
   * the one the player chose - or none at all.
   */
  private heldBallId: string | undefined;
  /** Which things in the pack are somebody's, read off the save once a raid's fight (`keptForSomebody`). */
  private keeps: ((itemId: string) => boolean) | undefined;
  /** Set while the refusal is being read, so the panel opens behind the line. */
  private pendingMakeRoom = false;
  /** Which page of the pack's kinds the make-room panel is showing. */
  private makeRoomPage = 0;
  private caughtPokemonStash: PokemonInstance[] = [];
  private runSession: ActiveRunSession | undefined;
  private pendingHubTransition = false;
  /** Set once a lost raid is on its way to the result screen. */
  private pendingResultScreen = false;
  private trainer: TrainerBattle | undefined;
  private hunterBattle = false;
  private teachingBattle = false;
  /** The first raid's catch (`WildEncounter.lesson`): whether its "throw a BALL now" is still to say. */
  private catchLesson: 'owed' | 'said' | null = null;
  /** The wild one is there to be caught, and hangs on (`WildEncounter.hangsOn`). */
  private foeHangsOn = false;
  /** Whether the teaching fight has said what ITEM does (`itemLessonMessage`). */
  private itemLessonGiven = false;
  private hunterState: HunterState | undefined;
  private readonly defeatedTrainerIds = new Set<string>();
  /** A beaten boss's gear the pack had no room for, carried back to the world. */
  private unclaimedBossGear: RaidCarriage['unclaimedBossGear'] = [];
  private readonly collectedLootIds = new Set<string>();
  /** Carried through untouched: a fight neither finds nor forgets a prize. */
  private readonly seenPrizeIds = new Set<string>();
  /** Carried for the world (`RaidCarriage.rivalAceShown`). */
  private rivalAceShown = false;
  /** What this fight put into the pack, for the world to show going in (`RaidCarriage.packedCatch`). */
  private packedCatch: PackedCatch | null = null;
  /** The kinds this fight has already told the Pokédex it met (`registerFoesSeen`). */
  private readonly metThisFight = new Set<number>();
  private readonly activatedPoiIds = new Set<string>();
  private returnLocation: BattleSceneData['returnLocation'];
  private wayUp: WayUp | undefined;
  /** The raid is lost, and they are on their way up out of it. */
  private goingUp: RaidMoment | undefined;
  private returnScene: BattleSceneData['returnScene'];
  private exhibition: BattleSceneData['exhibition'];
  /**
   * Every batch of events this fight has resolved, in order, and the weather it
   * began in: what the line that says what beat you is read from
   * (`pokemon/battle/whatBeatYou.ts`) when the fight is lost.
   */
  private fightTurns: (readonly BattleEvent[])[] = [];
  private fightWeather: WeatherId | null = null;
  /** Which Pokemon each slot's plate is currently drawn for. */
  private displayed = new Map<string, PokemonInstance>();
  /**
   * Every Pokemon whose faint has been put on screen. A blow that lands after
   * the line saying its target fainted must not flash the target back into
   * view: the flash ends on full alpha, so it stood the Pokemon up again as a
   * ghost over the empty spot.
   */
  private fallen = new Set<PokemonInstance>();
  private isTransitioning = false;
  private pendingBattleExit = false;
  /** This fight as its payload named it, written down with every turn (`writeFight`). */
  private fight: FightPayload = {};
  /** The other side of this fight, in the order it is written down. */
  private foesFought: Pokemon[] = [];
  /** Writes this fight down when the page goes (`run/raidResume.ts`). */
  private readonly resumeWriter = (): void => this.writeFight();
  /**
   * The one throw a beaten legend allows (`world/legends.ts`): `fighting`
   * while it can still fight and no ball goes near it, `offered` once it is
   * beaten and the ball list is up, `thrown` once the throw is spent. Null for
   * every other fight.
   */
  private legendThrow: 'fighting' | 'offered' | 'thrown' | null = null;
  /** How many times this legend has got away from the throw before (`legendWear`). */
  private legendMisses = 0;
  /** The list "Let ZAPDOS go?" was asked over, and where its cursor was, for a NO to go back to. */
  private letGoFrom: 'balls' | 'make-room' = 'balls';
  private letGoCursor = 0;
  /** The star a big blow lands in, and the red a hard one leaves (`feel/bigHitBlow.ts`). */
  private hitBurst: HitBurst | undefined;
  private hurtField: Phaser.GameObjects.Graphics | undefined;
  /** When it last went red, on the scene's clock (`redAgain`). */
  private hurtRedAtMs: number | undefined;
  /** The picture held still as a big blow lands (`feel/hitStop.ts`). */
  private hitStop = new HitStop();
  /** How long ago the picture let go of the blow that won the fight, while that is still seen slowly (`feel/lastFall.ts`). */
  private slowForMs: number | undefined;
  /** The field gone dark behind the two of them for it, and the dust where one goes down. */
  private winDark: Phaser.GameObjects.Graphics | undefined;
  private fallDust: Phaser.GameObjects.Graphics | undefined;
  /** What an attack looks like on its way over (`feel/moveMotion.ts`), and the move a spread's lines are about. */
  private movePictures: MovePictures | undefined;
  /** How long since each slot last gave a sign of what is wrong with it, while the player is choosing (`feel/ailments.ts`). */
  private signMs = 0;
  /** Whoever is on the way out of a ball or back into one, by slot, and how to have it over with (`feel/sendOut.ts`). */
  private ballTrips: Map<string, () => void> | undefined;
  /** Has a try at getting away over with, everybody back where they fight (`feel/runsForIt.ts`). */
  private turnBack: (() => void) | undefined;
  /** On its way out of the fight and not off the ground yet: pressed on from, it goes as the picture does. */
  private stillToJump = false;
  /** The one just named is jumping for it (`feel/hearsItsName.ts`): how much longer the picture waits. */
  private lovingIt: number | undefined;
  /** How long since a Pokemon of the player's own fell low (`feel/lowHealth.ts`). */
  private lowMs = 0;
  private spreadMove: string | undefined;
  /** The EXP bar's run and a level's light while they play (`feel/levelUp.ts`). */
  private expRun: Phaser.Tweens.Tween | undefined;
  private levelLight: Phaser.GameObjects.Graphics | undefined;
  private levelLightRun: Phaser.Tweens.Tween | undefined;
  /** Failed wild escapes so far in this battle; each one improves the next roll. */
  private wildEscapeAttempts = 0;
  /** The HP each plate's bar is currently showing, which the tweens walk. */
  private displayedHp = new Map<string, number>();
  /** What each plate's status tag reads, which the turn's lines move on. */
  private shownStatus = new Map<string, ShownStatus>();
  private pendingCombatMessages: {
    readonly event?: BattleEvent;
    readonly message: string;
    readonly sound?: SoundEffectName;
    readonly cries?: readonly CrySound[];
    /** Run as the line is put up, for a line that is also a change on screen. */
    readonly onShow?: () => void;
    readonly offerMove?: { readonly pokemon: PokemonInstance; readonly move: MoveBase };
    /** The Pokemon whose level evolution plays under this line. */
    readonly evolve?: PokemonInstance;
    /** Watched rather than read: the field moves, nothing is said, no press (`quietSteps`). */
    readonly quiet?: boolean;
  }[] = [];
  /** The move the last line announced, waiting on the chooser before the next is read. */
  private moveOffer: { readonly pokemon: PokemonInstance; readonly move: MoveBase } | null = null;
  private isPresentingCombatEvents = false;
  /**
   * The trainer Pokemon whose send-out is being held back while the player is
   * asked whether to switch. The send-out line itself is still at the head of
   * `pendingCombatMessages`, so answering either way simply carries on reading.
   */
  private aboutToUse: string | null = null;
  /**
   * Which of the trainer's party the question has already been asked for. A
   * fight can pause and resume on this panel - a party list opened from it, a
   * refusal read and backed out of - and the offer is one per Pokemon, not one
   * per time the queue is picked up again.
   */
  private aboutToUseOffered = new Set<number>();
  /** Set while the party list is answering the prompt rather than a main command. */
  private aboutToUseSwitching = false;
  /** Whether this fight's catch has been asked about a nickname yet. It is asked once. */
  private nicknameAsked = false;
  /** And whether it has been answered: until it is, a page going leaves it to be asked again (`RaidCutOff.unnamed`). */
  private nicknameAnswered = false;
  /**
   * The evolution playing now, if any: whose it is, and which run of the
   * sequence it is - a stopped one's timer still fires, and the count is how
   * it knows it is stale.
   */
  private evolving: { readonly pokemon: PokemonInstance; readonly run: number; readonly since: number } | null = null;
  private evolutionRuns = 0;
  /** The partner evolving, out in the middle of the dark (`feel/evolves.ts`), until it is back where it fought. */
  private evolves: Evolves | undefined;
  /**
   * The party this won fight has set evolving and not yet seen through or been
   * stopped on, written down with the fight (`FightState.evolving`) so a
   * reload part-way through is asked again rather than put off a level.
   */
  private evolutionsOwed: PokemonInstance[] = [];

  public constructor() {
    super('battle');
  }

  /** Who is fighting whom, for a feedback message. See `feedback/feedbackContext.ts`. */
  public feedbackContext(): readonly FeedbackDetail[] {
    if (!this.state) {
      return [];
    }
    const side = (pokemon: Pokemon): string => `${pokemon.name} ${levelText(pokemon.level)}`;
    return [
      { label: 'Fight', value: this.trainer ? `against ${this.trainer.name}` : 'wild' },
      { label: 'Yours', value: side(this.state.player.pokemon) },
      { label: 'Theirs', value: side(this.state.enemy.pokemon) },
    ];
  }

  /**
   * The fight as a program playing it reads it, in test mode only
   * (`dev/testDescribe.ts`): the menu and where its cursor is, the line on the
   * box, and both sides as the screen shows them.
   */
  public describeForTest(): SceneDescription {
    if (!this.state) {
      return { busy: 'starting' };
    }
    const cursor = this.mode === 'make-room' ? this.selectedCommand - this.makeRoomPage * this.makeRoomRowsShown : this.selectedCommand;
    // The HP the plate shows, not the engine's: a turn is resolved before its
    // lines are read, so the engine's HP has already fallen while the box still
    // says "Threw a POKé BALL!", and three AI playtesters on 23 Nov 2026 each
    // reported the hit landing before it was announced. The plate counts down
    // with the line (`animateHpDelta`).
    const side = (unit: BattleCombatant | null, key: string) => {
      if (!unit) {
        return null;
      }
      const hp = this.displayed.get(key) === unit.pokemon ? (this.displayedHp.get(key) ?? unit.currentHp) : unit.currentHp;
      return {
        name: unit.pokemon.name,
        level: unit.pokemon.level,
        hp,
        maxHp: unit.pokemon.maxHp,
        status: hp <= 0 ? 'fainted' : (unit.primaryStatus ?? null),
      };
    };
    const commands = this.commandTexts.filter((text) => text.visible).map((text) => text.text.replace(/\s+/g, ' ').trim());
    return {
      mode: this.mode,
      commands,
      cursor: commands.length > 0 ? cursor : null,
      message: this.dialog?.visible
        ? { text: this.dialog.shownText.replace(/\s+/g, ' ').trim(), complete: this.dialog.isCurrentMessageComplete }
        : null,
      trainer: this.trainer?.name ?? null,
      outcome: this.state.outcome,
      // Which of a double battle's two the menu is asking about.
      choosing: this.state.unitCount > 1 ? (this.chooser()?.pokemon.name ?? null) : null,
      yours: side(this.state.player, plateKey('player', 0)),
      yoursPartner: side(this.state.playerPartner, plateKey('player', 1)),
      // The moves of whoever is choosing: in a double battle that is the
      // partner on its own turn, not always the lead.
      moves: (this.chooser() ?? this.state.player).moves.map((move) => ({
        name: move.base.name,
        type: move.base.type,
        power: movePower(move.base, this.state.enemy.pokemon.base),
        pp: move.pp,
        maxPp: move.base.pp,
        // A status move deals no damage, so it is not 'NORMAL DAMAGE' either:
        // the AI playtester read Tail Whip's tag as an attack (22 Nov 2026).
        against:
          move.base.category === MoveCategory.Status || move.base.power <= 0
            ? 'STATUS'
            : effectivenessLabel(
                describeMoveGuidance(move, {
                  name: this.state.enemy.pokemon.name,
                  types: getCombatantTypes(this.state.enemy),
                  refusedBy: abilityRefusing(this.state.enemy, move.base),
                }).effectiveness,
              ),
      })),
      foe: side(this.state.enemy, plateKey('enemy', 0)),
      foePartner: side(this.state.enemyPartner, plateKey('enemy', 1)),
      // The trainer's own party never faints - the fight is fought on its
      // copies - so counted off it, "(3 left)" read the same to Misty's last
      // Pokémon (the overnight retest's veteran, 23 Nov 2026). What is left is
      // whoever still stands on the field and whoever has not been sent out.
      foesLeft: this.trainer
        ? [this.state.enemy, this.state.enemyPartner].filter((unit) => unit !== null && unit.currentHp > 0).length +
          // One already beaten when the fight began - a fight taken up, a hunter
          // met again - stands at the back of the party and is nobody left.
          this.trainer.party.slice(this.state.enemySentOut).filter((pokemon) => !pokemon.isFainted).length
        : null,
    };
  }

  public create(payload: BattleSceneData = {}): void {
    const data = takeUpFight(payload);
    void audioManager.startTheme(fightTheme(data));
    // A wild fight was announced by the grass that produced it, one fade ago;
    // announcing it again here put two jingles on top of each other. A trainer's
    // challenge was read through dialogue first, so that fight opens on its own.
    if (data.trainer) {
      audioManager.play('battleStart');
    }
    this.foesFacedBy.clear();
    this.struggleLines = new Map();
    this.ballSprite = undefined;
    this.lastWobble = undefined;
    this.ballLight = undefined;
    this.thrownBallId = undefined;
    this.putDownLandsAt = Number.NEGATIVE_INFINITY;
    this.victoryRewardsGranted = false;
    this.party = data.party ?? new PokemonParty([new Pokemon(CHARMANDER, 10)]);
    this.bag = data.bag ?? new Bag({ 'poke-ball': STARTING_POKE_BALLS });
    // Phaser reuses this scene, so a medicine chosen in the last fight and never
    // handed to anyone would still be waiting for a target in this one - and a
    // ball held over a pack that had no room would be thrown at the next one.
    this.pendingItem = undefined;
    this.heldBallId = undefined;
    this.pendingMakeRoom = false;
    this.makeRoomPage = 0;
    this.keeps = undefined;
    this.caughtPokemonStash = data.caughtPokemonStash ?? [];
    this.runSession = data.runSession;
    // The pack is told what the raid is already carrying home before its first
    // question is asked of it, because the first question is "is there room for
    // one more" and the world it came from packed the answer.
    if (this.runSession) {
      syncPackCargo(this.bag, this.runSession.manager.snapshot());
    }
    this.trainer = data.trainer;
    this.hunterBattle = data.hunterBattle ?? false;
    this.prizeMoney = data.exhibition ? 0 : Math.max(0, Math.floor(data.prizeMoney ?? 0));
    this.prizePaidBefore = !data.exhibition && data.prizePaidBefore === true;
    this.teachingBattle = data.teachingBattle ?? false;
    this.catchLesson = data.wild?.lesson === 'catch' ? 'owed' : null;
    this.itemLessonGiven = false;
    this.hunterState = data.hunterState;
    this.rivalAceShown = data.rivalAceShown === true;
    this.packedCatch = null;
    this.returnLocation = data.returnLocation;
    this.wayUp = data.wayUp;
    this.goingUp = undefined;
    this.returnScene = data.returnScene;
    this.exhibition = data.exhibition;
    setFightForShow(data.exhibition !== undefined);
    this.foeHangsOn = data.wild?.hangsOn === true;
    setFightKeptUp(this.outForAPidgey(), this.foeHangsOn);
    if (data.exhibition && data.runSession) {
      throw new Error('A bout for show cannot be fought on a raid.');
    }
    this.defeatedTrainerIds.clear();
    data.defeatedTrainerIds?.forEach((id) => this.defeatedTrainerIds.add(id));
    this.unclaimedBossGear = data.unclaimedBossGear ?? [];
    this.collectedLootIds.clear();
    data.collectedLootIds?.forEach((id) => this.collectedLootIds.add(id));
    this.seenPrizeIds.clear();
    data.seenPrizeIds?.forEach((id) => this.seenPrizeIds.add(id));
    this.activatedPoiIds.clear();
    data.activatedPoiIds?.forEach((id) => this.activatedPoiIds.add(id));
    this.metThisFight.clear();
    this.pendingHubTransition = false;
    // Same lifetime and the same teeth as pendingHubTransition: left set, the
    // next battle's first completed line would refuse to hand control back.
    this.pendingResultScreen = false;
    this.pendingBattleExit = false;
    this.legendThrow = data.wild?.legendary ? 'fighting' : null;
    this.legendMisses = data.wild?.legendary ? Math.max(0, data.wild.legendMisses ?? 0) : 0;
    this.wildEscapeAttempts = data.resumed?.getaways ?? 0;
    this.repeatsRead.clear();
    // Phaser reuses this scene instance after it returns to the overworld.
    // A completed first battle must not leave the return guard armed for the
    // next encounter, or its completed escape dialogue cannot hand back control.
    this.isTransitioning = false;
    // A battle that ended mid-narration - a wipe lands there - would otherwise
    // replay the last fight's leftover lines over the opening of this one.
    this.isPresentingCombatEvents = false;
    this.pendingCombatMessages = [];
    // Its images went with the last fight's scene.
    this.movePictures = undefined;
    this.ballTrips = undefined;
    this.turnBack = undefined;
    this.stillToJump = false;
    this.comingOn = undefined;
    this.joinsYou = undefined;
    this.lovingIt = undefined;
    this.signMs = 0;
    this.lowMs = 0;
    this.moveOffer = null;
    // Its star and its red went with the last fight's scene.
    this.hitBurst = undefined;
    this.hurtField = undefined;
    this.hurtRedAtMs = undefined;
    // Nor may it open held still by a blow the last fight ended on.
    this.hitStop.forget();
    this.winDark = undefined;
    this.fallDust = undefined;
    this.endSlowness();
    this.holdClocks(false);
    this.expRun = undefined;
    this.levelLight = undefined;
    this.levelLightRun = undefined;
    // Phaser reuses this scene: an unanswered question from the last fight
    // would otherwise hold this one's first send-out back, and a party index
    // already offered for would silence the question in the fight after it.
    this.aboutToUse = null;
    this.aboutToUseOffered = new Set();
    this.aboutToUseSwitching = false;
    this.nicknameAsked = false;
    this.nicknameAnswered = false;
    // An evolution a wipe or an exit overtook belongs to the fight it was in.
    this.evolving = null;
    this.evolves = undefined;
    this.evolutionsOwed = [];
    // A fight taken up after the turn that lost it opens on the Pokemon that
    // fell, only to be the wipe it already was.
    // And one taken up opens on whoever was out, if they still stand.
    const wasOut = data.resumed?.lead === undefined ? undefined : this.party.pokemon[data.resumed.lead];
    const outBeside = data.resumed?.field?.units.find((unit) => unit.side === 'player' && unit.slot === 1);
    const wasBeside = outBeside === undefined ? undefined : this.party.pokemon[outBeside.who];
    const playerPokemon =
      (wasOut && !wasOut.isFainted ? wasOut : undefined) ??
      this.party.pokemon.find((pokemon) => !pokemon.isFainted && pokemon !== wasBeside) ??
      this.party.getHealthyPokemon() ??
      this.party.pokemon[0] ??
      new Pokemon(CHARMANDER, 10);
    // The second Pokemon this party can field, which is what decides whether a
    // trainer who asks for a double battle gets one. It is offered to the
    // engine whatever the trainer asked for, and the engine is what refuses it.
    const playerPartner =
      (wasBeside && wasBeside !== playerPokemon && !wasBeside.isFainted ? wasBeside : undefined) ??
      this.party.pokemon.find((pokemon) => pokemon !== playerPokemon && !pokemon.isFainted) ??
      null;
    const wildBase = data.wild ? getSpeciesById(data.wild.speciesId) : BULBASAUR;
    const wildPokemon = new Pokemon(wildBase ?? BULBASAUR, data.wild?.level ?? 10);
    wildPokemon.shiny = data.wild?.shiny === true;
    wildPokemon.fromSecret = data.wild?.secret ?? null;
    if (!data.trainer) {
      takeUpFoe(wildPokemon, data.resumed?.foes?.[0]);
    }
    this.launchedFromWorld = Boolean((data.wild || data.trainer) && data.party);
    this.guardId = data.wild?.guard ?? null;
    this.standingId = data.wild?.standing ?? null;
    this.foeIsSomebodys = data.wild?.whose !== undefined;
    // The whole party rides on the state, so the engine counts the bench as it
    // counts a trainer's: the field emptying is not the battle lost while
    // somebody is left to send in.
    this.state = {
      ...(data.trainer
        ? createTrainerBattleState(playerPokemon, data.trainer, data.weather ?? null, playerPartner)
        : createBattleState(playerPokemon, wildPokemon, data.weather ?? null)),
      playerParty: this.party.pokemon,
    };
    const lostAlready = data.resumed !== undefined && this.party.isAllFainted();
    if (lostAlready) {
      this.state = { ...this.state, outcome: 'defeat' };
    }
    // Taken up after the turn that won it: the win it was, paid once - to
    // whoever is out, the one the fight can still say faced the foe.
    const wild = data.trainer ? [] : [wildPokemon];
    const wonAlready = !lostAlready && data.resumed !== undefined && [...(data.trainer?.party ?? []), ...wild].every((pokemon) => pokemon.isFainted);
    if (wonAlready) {
      this.state = { ...this.state, outcome: 'victory' };
      this.victoryRewardsGranted = data.resumed?.rewarded === true;
      this.foesFacedBy.set(this.state.enemy.pokemon, new Set([playerPokemon]));
    }
    // The evolutions a level set going that the page went before seeing
    // through: asked again, or each was put off a whole level, because FireRed
    // asks only on a level gained and this one is paid. A trainer's first
    // Pokemon pays as the win does, with the fight still on.
    if (!lostAlready) {
      this.evolutionsOwed = [...new Set(data.resumed?.evolving ?? [])].flatMap((index) => {
        const pokemon = this.party.pokemon[index];
        return pokemon?.levelEvolutionDue ? [pokemon] : [];
      });
    }
    this.fight = {
      ...(data.wild ? { wild: data.wild } : {}),
      ...(data.trainer ? { trainer: data.trainer } : {}),
      ...(data.teachingBattle ? { teachingBattle: true } : {}),
      ...(data.hunterBattle ? { hunterBattle: true } : {}),
      weather: data.weather ?? null,
      ...(data.wash ? { wash: data.wash } : {}),
      ...(data.greyed ? { greyed: data.greyed } : {}),
    };
    this.foesFought = data.trainer ? [...data.trainer.party] : [wildPokemon];
    // Taken up still being fought, it stands on the field it was written with.
    let landed: readonly BattleEvent[] | null = null;
    if (data.resumed?.field !== undefined && this.state.outcome === 'active') {
      const field = takeUpField(this.state, data.resumed.field, (side, pokemon) => this.whoIs(side, pokemon));
      this.state = field.state;
      landed = field.events;
    }
    data.resumed?.faced?.forEach((faced, index) => {
      const foe = this.foesFought[index];
      if (foe && faced.length > 0) {
        this.foesFacedBy.set(foe, new Set(faced.flatMap((who) => this.party.pokemon[who] ?? [])));
      }
    });
    // A fight in a wet place is in the rain from its first frame; the last
    // fight's overlay went down with the scene that drew it.
    this.rain = null;
    this.shownWeather = this.state.weather?.id ?? null;
    // Every Pokemon that can come out in this fight, so each cries on the line
    // that lets it out rather than its stand-in. The world asked for the wild
    // one before the fade; asking again costs nothing.
    void audioManager.loadCries(
      [...this.party.pokemon, ...(data.trainer?.party ?? [this.state.enemy.pokemon])].map(
        (pokemon) => pokemon.base.dexId,
      ),
    );
    // A shiny's colours are fetched while the fight is already on screen, never
    // before it: a scene's preload holds its first frame, and a fight that
    // waited on them was a black screen for as long as the line took
    // (`pokemon/shinyTextureFetch.ts`). The world asked for them first; until
    // they come, the ordinary colours stand in. Any ordinary picture the boot
    // failed to fetch is asked for again here too (`battleTexturesFor`).
    this.fetchPictures(battleTexturesFor([...this.party.pokemon, ...(data.trainer?.party ?? [wildPokemon])]));
    recordAction(
      data.trainer
        ? `Fight with ${data.trainer.name}`
        : `Wild ${this.state.enemy.pokemon.name} ${levelText(this.state.enemy.pokemon.level)}`,
    );
    this.noteWhoFacesWhom();
    this.cameras.main.setBackgroundColor('#1c1819');
    this.depth = battleDepth({ width: this.scale.width, height: this.scale.height });
    this.centreComposition();
    // A fight taken up from the title on CONTINUE (`run/raidResume.ts`) opens
    // here straight from the harbour, under the title's cloud: the cloud is
    // told it has landed, and its clearing is the fade. Told nothing, it stood
    // over the fight - a plain blue screen - for its whole thirty seconds, while
    // the fight waited on a line nobody could see (playtest, 10 Dec 2026).
    if (!cloudPassUp()) {
      this.cameras.main.fadeIn(180, 0, 0, 0);
    }
    cloudPassLanded();
    this.drawBackdrop();
    const recentre = () => this.fitDepthToScreen();
    this.scale.on?.(Phaser.Scale.Events.RESIZE, recentre);
    this.events?.once?.(Phaser.Scenes.Events.SHUTDOWN, () =>
      this.scale.off?.(Phaser.Scale.Events.RESIZE, recentre),
    );
    // The FEEDBACK tab keeps off the player's HP plate (`feedbackTabCover.ts`).
    this.events?.once?.(Phaser.Scenes.Events.SHUTDOWN, markFightOnScreen());
    this.plates.clear();
    this.platesUnderParty = [];
    this.panelFrames = new Set();
    this.sprites.clear();
    this.slides?.clear();
    this.displayed.clear();
    this.displayedHp.clear();
    this.shownStatus.clear();
    this.fallen.clear();
    this.pendingChoices = [];
    this.itemSlotsThisTurn = new Set();
    this.itemLinesThisTurn = new Map();
    this.switchesThisTurn = new Map();
    this.bobbing = undefined;
    this.choosingSlot = 0;
    this.replacementSlot = 0;
    this.lastMainCommand = 0;
    this.panelDipped = false;
    this.commandsBackAt = Number.NEGATIVE_INFINITY;
    this.ballsOpenedAt = Number.NEGATIVE_INFINITY;
    this.replacementOpenedAt = Number.NEGATIVE_INFINITY;
    this.makeRoomOpenedAt = Number.NEGATIVE_INFINITY;
    this.lastMoveOf.clear();
    this.drawCombatants();
    this.drawStatusBoxes();
    if (wonAlready) {
      // Taken up already won, the other side has fallen: it stood on the field
      // over its empty plate while the win was said, and while an evolution
      // the win owed played in front of it (the reload hunt, 3 Dec 2026).
      for (const ref of slotsOf(this.state, 'enemy')) {
        this.spriteFor(ref)?.setVisible(false);
        this.plateFor(ref)?.container.setVisible(false);
      }
    }
    // The last fight's picture went down with the scene that drew it.
    this.trainerPic = undefined;
    const frontPic = data.trainer?.frontPic;
    if (
      frontPic !== undefined &&
      !this.teachingBattle &&
      data.resumed === undefined &&
      this.textures.exists(trainerFrontPicTextureKey(frontPic))
    ) {
      this.standTrainerOnField(frontPic);
    }
    this.stayer = undefined;
    this.fighters = undefined;
    this.turning = undefined;
    if (this.whoStays()) {
      this.fighters = { yours: this.party.pokemon.filter((pokemon) => !pokemon.isFainted), theirs: this.foesFought.filter((pokemon) => !pokemon.isFainted) };
      this.turning = new FightTurns(this.teamsLeft());
      if (data.resumed !== undefined && !wonAlready && !lostAlready) {
        this.takesTheirPlace();
      }
    }
    // After a hunter has taken their Pokemon's spot: theirs is sent out later, and is not on its way in.
    this.bringEverybodyOn(data.resumed !== undefined);
    const trainerOnField = this.trainerPic !== undefined;
    this.commandContainer = this.add.container(0, 0).setDepth(10);
    this.dialog = new DialogBox(this, {
      ...battleSpeech(this.speechStage),
      charsPerSecond: 55,
      indicatorText: 'SPACE ▼',
      // The last panel in the game still stretching a 32x32 texture. At 304x64
      // that frame's rounded corners smeared into a grey band down the right
      // and along the bottom, left no border at all on the left, clipped the
      // continue indicator, and filled the interior stark white against cream
      // everywhere else - all of it under the player's eyes for every fight.
      // Drawn instead, it is the one-pixel window the HUD, the map captions and
      // the overworld dialogue already use, and the 22px text inset that used to
      // clear the smear goes with it. It is the pop-ups' framed window now - the
      // blue rim every question and menu wears - so a fight is the same game.
      framedWindow: true,
      backgroundColor: UI.paper.value,
      textStyle: {
        fontFamily: BATTLE_FONT,
        color: WINDOW_INK,
      },
      indicatorStyle: {
        fontFamily: BATTLE_FONT,
        fontSize: CAPTION_FONT_SIZE,
        color: UI.cursor.css,
      },
      onComplete: () => this.onMessagesComplete(),
    });

    this.confirmKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    // Enter is polled with Space rather than answered on its own 'down': bound
    // to the event, it skipped the frame loop and every guard in it, and a
    // player reading on with Enter threw a second ball (the navigation audit,
    // 25 Nov 2026).
    this.enterKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    this.leftKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT);
    this.rightKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT);
    this.upKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.UP);
    this.downKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN);
    this.backKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.BACKSPACE);
    // Not captured: the naming screen opened over a fight takes typed letters.
    this.wasdKeys = (['W', 'A', 'S', 'D'] as const).map((code) =>
      this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes[code], false),
    );
    this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.ESC).on('down', () => this.goBack());
    this.keyPresses.watch([
      this.confirmKey,
      this.enterKey,
      this.leftKey,
      this.rightKey,
      this.upKey,
      this.downKey,
      this.backKey,
      ...this.wasdKeys,
    ]);
    this.input.keyboard!.on?.(`keydown-${MUTE_KEY}`, () => audioManager.toggleMute());
    // A click reads a line on as the key does, so a fight can be played with
    // the mouse alone, as the harbour and a raid can (the navigation audit, 25
    // Nov 2026: two clicks on a battle line did nothing). The rows take their
    // own clicks.
    this.lineClicked = false;
    this.lineBacked = false;
    this.pointedRow = undefined;
    const clicked = (pointer: Phaser.Input.Pointer, over: readonly Phaser.GameObjects.GameObject[]): void =>
      this.screenClicked(over, pointer);
    this.input.on?.('pointerdown', clicked);
    this.events?.once?.(Phaser.Scenes.Events.SHUTDOWN, () => this.input.off?.('pointerdown', clicked));
    this.mode = 'events';
    const fielded = (side: 'player' | 'enemy'): PokemonInstance[] =>
      slotsOf(this.state, side).flatMap((ref) => {
        const combatant = unitAt(this.state, ref);
        return combatant ? [combatant.pokemon] : [];
      });
    const openingSounds = openingLineSounds(
      this.teachingBattle ? undefined : data.trainer?.name,
      fielded('player').map((pokemon) => pokemon.base.dexId),
      fielded('enemy').map((pokemon) => pokemon.base.dexId),
      trainerOnField,
    );
    // An ability that acts the moment its Pokemon lands has already acted -
    // `createBattleState` applied it - so these are the words for what is
    // already true, read after the opening lines that named both sides.
    // Written down as it opens, so a reload from here on is this fight again.
    if (this.runSession?.raidId !== undefined && !this.exhibition) {
      setRaidResumeWriter(this.resumeWriter);
      this.events?.once?.(Phaser.Scenes.Events.SHUTDOWN, () => clearRaidResumeWriter(this.resumeWriter));
      this.writeFight();
    }
    if (this.evolutionsOwed.length > 0) {
      this.showCombatEvents(
        [],
        [{ message: wonAlready ? FIGHT_ALREADY_WON_LINE : FIGHT_TAKEN_UP_LINE }, ...this.evolutionsOwed.map((pokemon) => ({ message: evolvingLine(pokemon.name), evolve: pokemon }))],
      );
      return;
    }
    if (lostAlready || wonAlready) {
      this.dialog.showMessages([lostAlready ? FIGHT_ALREADY_LOST_LINE : FIGHT_ALREADY_WON_LINE]);
      return;
    }
    // Taken up after a reload, the fight goes straight back to the choice it
    // stood at: "The fight picks up where it left off." and nothing of its
    // opening - no "would like to battle!", no send-outs, no lesson, no weather
    // said again - because all of that was said before the page went (the
    // veteran of the 10 Dec 2026 playtest heard LORELEI challenge them twice).
    // What a send-out's ability did is said only of whoever has just come out,
    // in place of one that fell; of a record from before the field was written
    // down it is said again, because that field is a fresh one.
    const takenUp = data.resumed !== undefined;
    const opening = takenUp ? [] : [
      ...(this.catchLesson !== null
        ? catchLessonOpening(this.state.enemy.pokemon.name)
        : this.teachingBattle
        ? teachingBattleMessages(
            this.state.player.pokemon.name,
            this.state.enemy.pokemon.name,
          )
        : battleOpeningMessages(
            data.trainer?.name,
            slotsOf(this.state, 'player').flatMap((ref) => {
              const combatant = unitAt(this.state, ref);
              return combatant ? [combatant.pokemon.name] : [];
            }),
            slotsOf(this.state, 'enemy').flatMap((ref) => {
              const combatant = unitAt(this.state, ref);
              return combatant ? [combatant.pokemon.name] : [];
            }),
            trainerOnField,
            data.wild?.whose,
          )),
      // The weather the fight is already in is said once, on the way in, in the
      // same words a move that brought it on would use. Nothing else announces
      // it: after this it speaks only when it takes HP off somebody.
      ...(this.state.weather ? [weatherSetMessage(this.state.weather.id, false)] : []),
    ];
    this.dialog.showMessages([
      ...(takenUp ? [FIGHT_TAKEN_UP_LINE] : opening),
      ...this.noteOpening(landed ?? openingAbilityEvents(this.state)).map((event) => eventToMessage(event, this.foeWord())),
    ], (index) => {
      if (takenUp) {
        return;
      }
      // The line after the challenge is the send-out: the trainer makes way.
      if (index === 1) {
        this.trainerMakesWay();
      }
      const line = openingSounds[index];
      if (line?.sound) {
        audioManager.play(line.sound);
      }
      this.playCries(line?.cries ?? []);
    });
  }

  /**
   * Cries, in order. `AudioManager` queues a cry behind whatever the battle is
   * still saying, so two Pokemon sent out on one line cry one after the other.
   */
  private playCries(cries: readonly CrySound[]): void {
    for (const cry of cries) {
      audioManager.play(cry.name, { species: cry.species });
    }
  }

  /**
   * The cry an event carries, from the Pokemon on that spot: read after the
   * event is presented, when the spot shows the newcomer that was sent out, and
   * still shows the Pokemon that fainted or was caught.
   */
  private playEventCry(event: BattleEvent): void {
    const cue = battleEventCry(event);
    const pokemon = cue ? this.displayed.get(plateKey(cue.side, cue.slot)) : undefined;
    if (cue && pokemon) {
      audioManager.play(cue.name, { species: pokemon.base.dexId });
    }
  }

  public update(time: number, delta: number): void {
    const rooms = friendRoom();
    if (rooms?.room) {
      rooms.tickInFight(this.time.now, delta);
    }
    if (this.goingUp) {
      this.goingUp.update();
      return;
    }
    // A race the player is in goes on while they fight: the racer does not stop
    // (`world/races.ts`), and the fight's own game time is what it costs.
    chargeFight(this.runSession?.race, delta, this.trainer === undefined);
    const held = this.hitStop?.advance(delta) ?? false;
    this.advanceSlides();
    this.comeOn(delta);
    this.uncoverPlatesAfterParty();
    this.bobChooser(time);
    if (!held) {
      this.easeSlowness(delta);
      this.showSigns(delta);
      this.beatLowBars(delta);
      this.updateRain(delta);
      this.advanceLastWobble(delta);
      this.joinsYou?.update(delta);
      // At the fight's own pace: what the last blow does to them is as slow as it is.
      this.stayer?.update(delta * (this.time?.timeScale ?? 1), this.hunterStands());
      this.liftBoth(this.stayer?.hop);
    }
    // A press is an answer to the line as it stood when the frame began. Typed
    // first, a line whose last letters landed in the frame of the press counted
    // that press as "next" rather than "finish", and the line the player was
    // reading was gone before it was whole - 'Foe KRABBY used L' and straight on
    // to 'Your SQUIRTLE's Defense fell!' (every AI playtest, 22 Nov 2026).
    const lineWasTyping = this.dialog.visible && !this.dialog.isCurrentMessageComplete;
    if (!held) {
      this.dialog.update(delta);
    }
    // The naming screen owns the keyboard; the fight waits on its answer.
    if (this.mode === 'naming') {
      if (this.lovingIt !== undefined) {
        this.lovingIt -= delta;
        const clicked = this.lineClicked;
        this.lineClicked = false;
        if (this.lovingIt <= 0 || clicked || this.okPressed() || this.keyPresses.justPressed(this.backKey)) {
          this.lovingIt = undefined;
          this.nicknameRead();
        }
      }
      return;
    }
    if (this.mode === 'evolving') {
      // Only B is listened to: the evolution moves on by itself.
      if (this.keyPresses.justPressed(this.backKey)) {
        this.stopEvolving();
      }
      return;
    }
    if (this.mode === 'events' || this.mode === 'finished') {
      const clicked = this.lineClicked;
      this.lineClicked = false;
      // B reads a line on as OK does: on a phone BACK did nothing under a
      // battle line, a tap with no answer (the phone hunt, 7 Dec 2026).
      const backed = this.keyPresses.justPressed(this.backKey) || this.lineBacked;
      this.lineBacked = false;
      if (this.okPressed() || clicked || backed) {
        // A press never waits on the picture: the blow lands now, and the press is what it was.
        this.hitStop?.release();
        this.endSlowness();
        this.standEverybody();
        if (lineWasTyping) {
          audioManager.play('confirm');
          this.dialog.skip();
        } else {
          this.confirm();
        }
      }
      return;
    }

    this.lineClicked = false;
    this.lineBacked = false;
    const direction = this.directionPressed();
    if (this.keyPresses.justPressed(this.backKey)) {
      this.goBack();
    } else if (direction) {
      this.moveSelection(direction);
    } else if (this.okPressed()) {
      this.confirm();
    }
  }

  /** A click on the screen: on nothing clickable while a line is up, it reads the line on. */
  private screenClicked(over: readonly unknown[], at?: { readonly x: number; readonly y: number }): void {
    // `BACK: STOP EVOLVING` in the box's corner looks like a button, and is one.
    if (this.mode === 'evolving') {
      if (at && this.dialog.promptHolds(at.x, at.y)) {
        this.goBack();
      }
      return;
    }
    this.lineClicked = over.length === 0 && (this.mode === 'events' || this.mode === 'finished') && this.dialog.visible;
  }

  /** The arrow pressed this frame, W, A, S and D being the arrows. */
  private directionPressed(): 'left' | 'right' | 'up' | 'down' | undefined {
    const [w, a, s, d] = this.wasdKeys ?? [];
    // Every key is asked, so none is left latched for a later frame.
    const pressed = (arrow: Phaser.Input.Keyboard.Key, letter: Phaser.Input.Keyboard.Key | undefined): boolean => {
      const byArrow = this.keyPresses.justPressed(arrow);
      const byLetter = letter !== undefined && this.keyPresses.justPressed(letter);
      return byArrow || byLetter;
    };
    const left = pressed(this.leftKey, a);
    const right = pressed(this.rightKey, d);
    const up = pressed(this.upKey, w);
    const down = pressed(this.downKey, s);
    return left ? 'left' : right ? 'right' : up ? 'up' : down ? 'down' : undefined;
  }

  /** OK is one key: Space and Enter, asked the same way in the same frame. */
  private okPressed(): boolean {
    // Both are asked, so neither press is left latched for a later frame.
    const space = this.keyPresses.justPressed(this.confirmKey);
    const enter = this.enterKey !== undefined && this.keyPresses.justPressed(this.enterKey);
    return space || enter;
  }

  /**
   * Whether the panel on screen is still too new to take an OK. The key that
   * read the turn's last line on is not an answer to the menu it brought back
   * (`commandsBackAt`), nothing opens the ball list and throws from it in
   * one double press (`ballsOpenedAt`), nobody is sent in after a faint
   * by the presses that read it (`replacementOpenedAt`), and nothing is put
   * down by the presses that read "No room" (`makeRoomOpenedAt`). Every OK - Space, Enter, a click, a
   * tap - comes through `confirm`, so this is asked there and nowhere else.
   */
  private stillArming(): boolean {
    const since = this.armedSince();
    return since !== undefined && this.time.now - since < RELEASE_ARMING_MS;
  }

  /** When the panel that spends came up, if one is up. */
  private armedSince(): number | undefined {
    return this.mode === 'main'
      ? this.commandsBackAt
      : this.mode === 'balls'
        ? this.ballsOpenedAt
        : this.mode === 'party' && this.forcedReplacement
          ? this.replacementOpenedAt
          : this.mode === 'make-room'
            ? this.makeRoomOpenedAt
            : undefined;
  }

  /**
   * Keeps the authored 320x240 battle screen the shape it was tuned to.
   *
   * The overworld spends a larger browser window on more map; a battle has a
   * composition rather than a viewport, so it stays exactly as laid out and is
   * centred by scrolling the camera. Every coordinate in this scene is still
   * read as a position on the battle screen, which is why nothing else here
   * knows the window size.
   */
  /**
   * How far up the foe's side stands on this screen (`battleDepth`), in whole
   * pixels: as far as the whole rows of field painted in under it reach, so
   * the foe stands on its platform to the pixel. A double battle's field is
   * deepened behind both pairs (`FIELD_BEHIND`), so its foes stand where
   * they were composed.
   */
  private get fieldRise(): number {
    return this.state.unitCount > 1 ? 0 : Math.round(this.deepRows * (GRASS_BACKDROP_DEPTH / GRASS_BACKDROP_ART.height));
  }

  /** `depth`, read through a scene that may have been made without its fields (the tests' stand-ins). */
  private get screenDepth(): BattleDepth {
    return this.depth ?? FLAT_BATTLE;
  }

  /** The rows of the field's art painted in for `depth`: between the two platforms, or behind both in a double. */
  private get deepRows(): number {
    return Math.round(this.screenDepth.rise / (GRASS_BACKDROP_DEPTH / GRASS_BACKDROP_ART.height));
  }

  /**
   * A phone turned in a fight: the field deepens or flattens for the new
   * screen, and everything standing on the foe's side and the panel's rows go
   * with it. Until then only the composition was recentred.
   */
  private fitDepthToScreen(): void {
    const depth = battleDepth({ width: this.scale.width, height: this.scale.height });
    if (depth.grow !== this.screenDepth.grow || depth.rise !== this.screenDepth.rise) {
      const was = this.fieldRise;
      this.depth = depth;
      this.drawBackdrop();
      const moved = this.fieldRise - was;
      if (moved !== 0) {
        for (const [key, sprite] of this.sprites) {
          if (key.startsWith('enemy')) {
            sprite.y -= moved;
          }
        }
        if (this.trainerPic) {
          this.trainerPic.y -= moved;
        }
      }
      if (this.commandContainer?.visible && (this.mode === 'main' || this.isRowListMode)) {
        this.showCommands();
      }
    } else {
      this.drawSky();
    }
    this.movePlatesToScreen();
    this.centreComposition();
    this.redrawPanelFrames();
  }

  /** Stands every plate where this screen has it: with the foe's side up the field, and a phone's by the screen's own edges. */
  private movePlatesToScreen(): void {
    for (const { container, drawnAt, ref } of this.plates.values()) {
      const { x, y } = this.plateLayout(ref, drawnAt.nameSize === BIG_SPEECH);
      container.setPosition(x - drawnAt.x, y - drawnAt.y);
    }
  }

  private centreComposition(): void {
    const offset = battleCompositionOffset({ width: this.scale.width, height: this.scale.height });
    this.cameras.main.setScroll(-offset.x, -offset.y);
  }

  /**
   * The battlefield, to the edges of whatever screen it is on.
   *
   * The battle is composed 320x240 and a screen is up to 400x256, and for a
   * while the difference was a navy margin with a frame round the battle -
   * a box in a box, on a phone most of all (the mobile lane, 25 Nov 2026).
   * Widening by stretching was tried and rejected (its platform is an
   * ellipse); instead the art is carried on past its edges, row by row, by
   * `widenedBackdrop`, and drawn at exactly the scale and place it always
   * was, so the composition and everything on it is where it was tuned.
   */
  private drawBackdrop(): void {
    const double = this.state.unitCount > 1;
    const rows = this.deepRows;
    // After dark the field is the dark the fight started in (`washedBackdrop`): one picture a wash, kept like the rest.
    const wash = this.fight.wash ?? null;
    const washed = wash ? `-wash-${wash.colour.toString(16)}-${wash.alpha}` : '';
    const greyed = this.fight.greyed ?? 0;
    const key = `${double ? WIDE_DOUBLE_BACKDROP_KEY : WIDE_BACKDROP_KEY}${rows > 0 ? `-deep-${rows}` : ''}${washed}${greyed > 0 ? `-grey-${greyed}` : ''}`;
    if (!this.textures.exists(key)) {
      this.createWideBackdrop(key, double, rows, wash, greyed);
    }
    // Still a fractional scale, 320 / 255 across: this art is 255 pixels wide
    // and the field is 320, so nothing short of a 320-wide redraw lands every
    // pixel on the grid. What this fixes is the stray border and the half-pixel
    // edges; the redraw is an art task of its own.
    const across = BATTLEFIELD_WIDTH / GRASS_BACKDROP_ART.width;
    const down = GRASS_BACKDROP_DEPTH / GRASS_BACKDROP_ART.height;
    // The rows painted in (`deepRows`), between the platforms or behind both, stand the art's top that much higher.
    this.backdrop?.destroy();
    this.backdrop = this.add
      .image(-BACKDROP_SIDE * across, -(BACKDROP_SKY + rows) * down, key)
      .setOrigin(0, 0)
      .setDepth(-1)
      .setDisplaySize(
        (GRASS_BACKDROP_ART.width + BACKDROP_SIDE * 2) * across,
        (GRASS_BACKDROP_ART.height + BACKDROP_SKY + BACKDROP_FOOT + rows) * down,
      );
    this.drawSky();
    this.centreComposition();
  }

  /**
   * The sky the player walked in under, behind the field: the ride home's and
   * the big shots' own (`paintSkyInto`), at the game's own pixels, from this
   * screen's top to the horizon. A day's fight keeps the art's.
   */
  private drawSky(): void {
    this.sky?.destroy();
    this.sky = undefined;
    const light = lightUnder(this.fight.wash ?? null);
    if (light === 'day') {
      return;
    }
    // Past every edge by more than the hardest hit shakes the field (`feel/bigHitBlow.ts`), and a row under the ground's first.
    const over = 8;
    const offset = battleCompositionOffset({ width: this.scale.width, height: this.scale.height });
    // Somebody who stands there for the whole fight does not have a cloud sat on their head: the sky is wider, and seen from further along.
    const along = this.whoStays() ? SKY_ALONG : 0;
    const width = this.scale.width + over * 2 + along;
    const horizon = Math.ceil((HORIZON - this.deepRows) * (GRASS_BACKDROP_DEPTH / GRASS_BACKDROP_ART.height));
    const height = horizon + offset.y + over + 1;
    const greyed = this.fight.greyed ?? 0;
    const key = `battle-sky-${light}-${width}x${height}${greyed > 0 ? `-grey-${greyed}` : ''}`;
    if (!this.textures.exists(key)) {
      const inks = fadedInks(paintSkyInto(width, height, light), greyed);
      this.textures
        .createCanvas(key, width, height)
        ?.getContext()
        .putImageData(new ImageData(new Uint8ClampedArray(inks.buffer as ArrayBuffer), width, height), 0, 0);
      (this.textures.get(key) as Phaser.Textures.CanvasTexture).refresh();
    }
    this.sky = this.add.image(-offset.x - over - along, -offset.y - over, key).setOrigin(0, 0).setDepth(-2);
  }

  /**
   * The ball the player threw, on the field: it arcs from the player's side to
   * the foe, and the foe goes into it. Until this the throw was only text -
   * "Threw a POKé BALL..." over a Pokemon still standing there, then "1... 2...
   * 3..." (playtest section 3, item 7). It is the ball that was thrown, by its
   * own icon, and it wobbles once a shake (`catch-shake`); the foe comes back
   * out on `broke-free`.
   */
  private throwBallSprite(): void {
    this.ballSprite?.destroy();
    const spot = combatantSpot('enemy', 0, this.state.unitCount, this.fieldRise);
    const from = { x: 60, y: 150 };
    // At the foe's feet.
    const to = { x: spot.x, y: spot.ground - 8 };
    const ball = this.add
      .image(from.x, from.y, iconTextureKey(itemIconName(this.thrownBallId ?? 'poke-ball')))
      .setDepth(3);
    this.ballSprite = ball;
    const delay = this.ballWaitsMs();
    if (delay > 0) {
      ball.setVisible(false);
    }
    if (BALL_THROW && !prefersReducedMotion()) {
      this.throwBallOpen(ball, from, to, delay);
      return;
    }
    this.tweens.addCounter({
      from: 0,
      to: 1,
      delay,
      duration: 420,
      onUpdate: (tween: Phaser.Tweens.Tween) => {
        if (this.ballSprite !== ball) {
          return;
        }
        ball.setVisible(true);
        const t = tween.getValue() ?? 0;
        // A throw, not a slide: up and over, landing where the foe stood.
        ball.setPosition(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - Math.sin(Math.PI * t) * 60);
        ball.setAngle(t * 540);
      },
      onComplete: () => {
        // A ball the foe has already broken out of draws nothing in: read
        // quickly, "broke free!" lands before the ball does, and the foe it
        // put back on its spot was shrunk to nothing for the rest of the fight.
        if (this.ballSprite !== ball) {
          return;
        }
        ball.setAngle(0);
        const foe = this.spriteFor(slotRef('enemy', 0));
        if (foe) {
          this.tweens.add({ targets: foe, scaleX: 0.2, scaleY: 0.2, alpha: 0, duration: 200, ease: 'Quad.in' });
        }
      },
    });
  }

  /** Whether this is the wobble that is played slowly: the last a ball can have, to whoever has not asked for less motion. */
  private slowWobble(event: BattleEvent): boolean {
    return LAST_WOBBLE && event.type === 'catch-shake' && event.count >= LAST_WOBBLE_COUNT && this.ballSprite !== undefined && !prefersReducedMotion();
  }

  /**
   * The third wobble (`feel/lastWobble.ts`): the field dark under the ball and
   * over everybody on it, the plates and the box left lit. What the next line
   * says is known already, and the ball does not show it until it is upright.
   */
  private beginLastWobble(): void {
    const ball = this.ballSprite;
    if (!ball) {
      return;
    }
    this.endLastWobble();
    this.tweens.killTweensOf(ball);
    this.lastWobble = {
      elapsedMs: 0,
      caught: this.pendingCombatMessages.some((pending) => pending.event?.type === 'caught'),
      rest: { x: ball.x, y: ball.y },
      dark: this.darkRound(ball),
      stars: [0, 1, 2].map(() => this.add.image(0, 0, SHINY_SPARKLE_TEXTURE, 'glint').setDepth(ball.depth + 0.1).setVisible(false)),
      clicked: false,
    };
  }

  /** The field dark but for a pool of light on the ball, reaching past every edge a phone turned over mid-wobble could have. */
  private darkRound(ball: Phaser.GameObjects.Image): Phaser.GameObjects.Graphics {
    const dark = this.add.graphics().setDepth(ball.depth - 0.1).setAlpha(0);
    for (const { x, y, width, height, share } of darkRoundThePool(MAX_STAGE_WIDTH + MAX_UPRIGHT_STAGE_HEIGHT)) {
      dark.fillStyle(0x000000, share).fillRect(Math.round(ball.x) + x, Math.round(ball.y) + y, width, height);
    }
    return dark;
  }

  private advanceLastWobble(deltaMs: number): void {
    const wobble = this.lastWobble;
    const ball = this.ballSprite;
    if (!wobble || !ball) {
      return;
    }
    if (wobble.elapsedMs < SECOND_LEAN_MS && wobble.elapsedMs + deltaMs >= SECOND_LEAN_MS) {
      audioManager.play('ballLastShake');
    }
    wobble.elapsedMs += deltaMs;
    const pose = wobblePose(wobble.elapsedMs, wobble.caught);
    ball.setPosition(wobble.rest.x + pose.x, wobble.rest.y + pose.y).setAngle(pose.angle);
    wobble.dark.setAlpha(pose.dark);
    if (pose.clicked && !wobble.clicked) {
      wobble.clicked = true;
      audioManager.play('ballClick');
    }
    const stars = clickStars(wobble.elapsedMs, wobble.caught);
    wobble.stars.forEach((star, index) => {
      const at = stars[index];
      star.setVisible(at !== undefined);
      if (at) {
        star.setPosition(wobble.rest.x + at.x, wobble.rest.y + at.y);
      }
    });
  }

  /** The line after it is up, on time or pressed on to: the ball lies as it lay and the field is lit. */
  private endLastWobble(): void {
    const wobble = this.lastWobble;
    if (!wobble) {
      return;
    }
    this.lastWobble = undefined;
    this.ballSprite?.setPosition(wobble.rest.x, wobble.rest.y).setAngle(0);
    wobble.dark.destroy();
    wobble.stars.forEach((star) => star.destroy());
  }

  /**
   * The ball thrown at the Pokémon itself, opening there, taking it in and
   * dropping to `feet` (`feel/ballThrow.ts`). A foe that has already broken out,
   * read quickly, is left alone.
   */
  private throwBallOpen(ball: Phaser.GameObjects.Image, hand: { readonly x: number; readonly y: number }, feet: { readonly x: number; readonly y: number }, delay = 0): void {
    const ref = slotRef('enemy', 0);
    const { scale } = combatantSpot('enemy', 0, this.state.unitCount, this.fieldRise);
    const seat = this.seatedY(ref);
    const middle = { x: feet.x, y: Math.round(seat) };
    const glow = this.ballGlow();
    let opened = false;
    this.tweens.addCounter({
      from: 0,
      to: THROW_MS,
      delay,
      duration: THROW_MS,
      onUpdate: (tween: Phaser.Tweens.Tween) => {
        if (this.ballSprite !== ball) {
          return;
        }
        ball.setVisible(true);
        const ms = tween.getValue() ?? THROW_MS;
        const now = ballAt(ms, hand, middle, feet);
        ball.setPosition(now.x, now.y).setAngle(now.angle);
        glow.clear();
        glow.fillStyle(BALL_LIGHT, 0.55);
        for (let behind = 1; behind <= 4 && ms < FLIGHT_MS; behind += 1) {
          const was = ballAt(ms - behind * 26, hand, middle, feet);
          glow.fillRect(was.x - 1, was.y - 1, behind < 3 ? 3 : 2, behind < 3 ? 3 : 2);
        }
        const ring = openRing(ms);
        if (ring !== null) {
          glow.lineStyle(2, BALL_LIGHT, 0.9).strokeCircle(middle.x, middle.y, ring);
        }
        glow.fillStyle(BALL_LIGHT, 0.95);
        throwGlow(ms).forEach(({ x, y, size }) => glow.fillRect(middle.x + x, middle.y + y, size, size));
        const taken = drawnIn(ms);
        const foe = this.spriteFor(ref);
        if (!taken || !foe) {
          return;
        }
        if (!opened) {
          opened = true;
          audioManager.play('ballOpen');
          foe.setTintFill(BALL_LIGHT);
        }
        foe.setScale(Math.max(0.02, scale * taken.size)).setY(seat + (middle.y - seat) * taken.along);
        if (taken.size <= 0) {
          foe.setAlpha(0);
        }
      },
    });
  }

  /** How long a ball still waits for what was put down to be on the ground: nothing, but for the throw that room was made for. */
  private ballWaitsMs(): number {
    const left = this.putDownLandsAt - this.time.now;
    return left > 0 ? left : 0;
  }

  /** What was put down to make room, out of the pack and on to the grass beside the player's own Pokémon (`feel/putDown.ts`). */
  private showPutDown(itemId: string, count: number): void {
    const spot = combatantSpot('player', 0, this.state.unitCount, this.fieldRise);
    const pack = { x: 60, y: 150 };
    const ground = { x: spot.x + 47, y: spot.ground - 9 };
    const still = prefersReducedMotion();
    const pieces = putDownAt(0, count, pack, ground).map(() =>
      this.add.image(pack.x, pack.y, iconTextureKey(itemIconName(itemId))).setDepth(2.9).setVisible(false),
    );
    this.putDownLandsAt = still ? Number.NEGATIVE_INFINITY : this.time.now + allDownMs(count);
    this.time.delayedCall(still ? 0 : allDownMs(1), () => audioManager.play('bagDropped'));
    this.tweens.addCounter({
      // Lying there already, with less motion asked for.
      from: still ? allDownMs(count) + 200 : 0,
      to: putDownMs(count),
      duration: putDownMs(count) - (still ? allDownMs(count) + 200 : 0),
      onUpdate: (tween: Phaser.Tweens.Tween) => {
        putDownAt(tween.getValue() ?? 0, count, pack, ground).forEach((now, index) => {
          if (now) {
            pieces[index].setVisible(true).setPosition(now.x, now.y).setAlpha(now.alpha);
          }
        });
      },
      onComplete: () => pieces.forEach((piece) => piece.destroy()),
    });
  }

  /** Out of the ball in light, with what was the ball going either way. */
  private breakOut(sprite: Phaser.GameObjects.Image): void {
    const spot = combatantSpot('enemy', 0, this.state.unitCount, this.fieldRise);
    const glow = this.ballGlow();
    const middle = { x: sprite.x, y: spot.ground - 14 };
    const shown = this.displayed.get(plateKey('enemy', 0));
    sprite.setScale(spot.scale * breakingOut(0).size).setTintFill(BALL_LIGHT);
    this.tweens.addCounter({
      from: 0,
      to: BREAK_OUT_MS,
      duration: BREAK_OUT_MS,
      onUpdate: (tween: Phaser.Tweens.Tween) => {
        const ms = tween.getValue() ?? BREAK_OUT_MS;
        // Another ball thrown, or another Pokémon standing there: this one's coming out is over.
        if (this.ballSprite || this.displayed.get(plateKey('enemy', 0)) !== shown) {
          return;
        }
        glow.clear();
        brokenBits(ms).forEach(({ x, y, size }, index) => glow.fillStyle(index % 4 === 0 ? BALL_RED : BALL_LIGHT, 1).fillRect(middle.x + x, middle.y + y, size, size));
        const out = breakingOut(ms);
        sprite.setScale(spot.scale * out.size);
        if (!out.lit) {
          sprite.clearTint();
        }
      },
      onComplete: () => {
        if (!this.ballSprite && this.displayed.get(plateKey('enemy', 0)) === shown) {
          glow.clear();
          sprite.clearTint().setScale(spot.scale);
        }
      },
    });
  }

  private ballGlow(): Phaser.GameObjects.Graphics {
    this.ballLight ??= this.add.graphics().setDepth(3.1);
    return this.ballLight.clear();
  }

  /**
   * The backdrop carried on to the screen's edges, drawn once a kind - and for
   * a double, the double's own field first - see `battleBackdrop.ts` for what
   * changes and why.
   */
  private createWideBackdrop(key: string, double: boolean, rows = 0, wash: HarbourWash | null = null, greyed = 0): void {
    const { x, y, width, height } = GRASS_BACKDROP_ART;
    const source = this.textures.get('battle-background-grass').getSourceImage() as CanvasImageSource;
    const scratch = document.createElement('canvas');
    scratch.width = width;
    scratch.height = height;
    const scratchContext = scratch.getContext('2d');
    if (!scratchContext) {
      return;
    }
    scratchContext.drawImage(source, x, y, width, height, 0, 0, width, height);
    const art = { width, height, data: scratchContext.getImageData(0, 0, width, height).data };
    const field = double ? doubleBattleBackdrop(art) : singleBattleBackdrop(art);
    const widened = rows > 0 ? deepenedBackdrop(widenedBackdrop(field), rows, double ? FIELD_BEHIND : FIELD_BETWEEN) : widenedBackdrop(field);
    const platform = double ? FOE_PLATFORM.top : SINGLE_FOE_PLATFORM.top;
    const wide = greyedBackdrop(wash ? openedToTheSky(washedBackdrop(widened, wash), lightUnder(wash), platform, double ? rows : 0) : widened, greyed);
    const canvas = this.textures.createCanvas(key, wide.width, wide.height);
    if (!canvas) {
      return;
    }
    canvas.getContext().putImageData(new ImageData(new Uint8ClampedArray(wide.data), wide.width, wide.height), 0, 0);
    canvas.refresh();
  }

  /**
   * Every Pokemon on the field, each in its own spot.
   *
   * A single battle is one a side and the coordinates are the ones this screen
   * was authored with; a double is two a side, smaller and inside the band
   * between the two plate rows - see `combatantSpot`.
   */
  private drawCombatants(): void {
    // Both sides slide in from off the widest screen (`combatantEntryX`): the
    // field runs to the screen's edges, so there is no frame to come in from
    // behind, and nothing is clipped.
    let delay = 0;
    for (const side of ['enemy', 'player'] as const) {
      for (const ref of slotsOf(this.state, side)) {
        const combatant = unitAt(this.state, ref);
        if (!combatant) {
          continue;
        }
        const sprite = this.createCombatantSprite(ref, combatant);
        const spot = combatantSpot(side, ref.slot, this.state.unitCount, this.fieldRise);
        // A shiny sparkles once it has landed, as FireRed's does once its
        // plate is up (`TryShinyAnimation`).
        this.slideOntoSpot(sprite, spot.x, delay, () => this.sparkleIfShiny(ref, combatant.pokemon));
        delay += 180;
      }
    }
  }

  /**
   * Everybody's own way in (`feel/wildAppears.ts`), in place of their slide: a
   * wild one by its kind, the player's own and a trainer's on foot. A fight
   * taken up again has everybody where they stood.
   */
  private bringEverybodyOn(takenUp: boolean): void {
    if (takenUp || !WILD_APPEARS || prefersReducedMotion()) {
      this.slides?.forEach((slide) => {
        slide.delay = Number.NEGATIVE_INFINITY;
      });
      return;
    }
    this.comingOn = new Map();
    for (const side of ['enemy', 'player'] as const) {
      for (const ref of slotsOf(this.state, side)) {
        const [sprite, pokemon] = [this.spriteFor(ref), unitAt(this.state, ref)?.pokemon];
        const landed = sprite && this.slides?.get(sprite)?.landed;
        if (!sprite || !pokemon || !landed) {
          continue;
        }
        this.slides.delete(sprite);
        const { dexId, primaryType, secondaryType, weightHg } = pokemon.base;
        const way = side === 'player' ? 'strides' : this.trainer ? 'marches' : wayIn(dexId, [primaryType, secondaryType], (BATTLE_PIC_COORDS[dexId]?.[2] ?? 0) > 0, weightHg);
        const shakes = shakesAt(way, weightHg);
        const key = plateKey(ref.side, ref.slot);
        this.comingOn.set(
          key,
          new ComingOn(this, {
            sprite,
            way,
            shakes: shakes === null ? undefined : { atMs: shakes, field: () => this.cameras.main.shake(110, 0.006) },
            spot: combatantSpot(side, ref.slot, this.state.unitCount, this.fieldRise),
            seat: this.seatedY(ref),
            plate: this.plateFor(ref)?.container,
            plateFrom: side === 'player' ? 1 : -1,
            landed: () => {
              this.comingOn?.delete(key);
              landed();
            },
          }),
        );
      }
    }
  }

  private comeOn(deltaMs: number): void {
    [...(this.comingOn?.values() ?? [])].forEach((one) => one.update(deltaMs));
  }

  /** Nobody is still on their way in: a press, or something has happened to one of them. */
  private standEverybody(): void {
    [...(this.comingOn?.values() ?? [])].forEach((one) => one.stop());
    this.turnBack?.();
  }

  /**
   * FireRed's opening against a trainer with a picture: the trainer slides in
   * to where their Pokemon will stand and challenges, and their Pokemon and
   * its plate are not on the field yet. `trainerMakesWay` sends them out.
   */
  private standTrainerOnField(id: TrainerFrontPicId): void {
    const spot = trainerPicSpot(this.fieldRise);
    const pic = this.add
      .image(spot.offX, spot.y, trainerFrontPicTextureKey(id))
      .setScale(spot.scale)
      .setDepth(2);
    this.trainerPic = pic;
    this.slideOntoSpot(pic, spot.x, 0, () => undefined);
    for (const ref of slotsOf(this.state, 'enemy')) {
      const sprite = this.spriteFor(ref);
      if (sprite) {
        this.slides?.delete(sprite);
        sprite.setVisible(false);
      }
      this.plateFor(ref)?.container.setVisible(false);
    }
  }

  /** Beaten, a trainer with a picture of that comes back on to the field to say so, as FireRed's do. */
  private trainerComesBack(): void {
    if (!this.trainer?.beatenPic || this.trainerPic) {
      return;
    }
    const spot = trainerPicSpot(this.fieldRise);
    this.trainerPic = this.add.image(spot.offX, spot.y, trainerFrontPicTextureKey(this.trainer.beatenPic)).setScale(spot.scale).setDepth(2);
    this.slideOntoSpot(this.trainerPic, spot.x, 0, () => undefined);
  }

  /**
   * The trainer's send-out: their picture slides back off the field the way it
   * came, and their Pokemon is on its spot, plate and all, as a trainer's next
   * Pokemon arrives later in the fight.
   */
  private trainerMakesWay(): void {
    const pic = this.trainerPic;
    if (!pic) {
      return;
    }
    this.trainerPic = undefined;
    this.slides?.delete(pic);
    const stays = this.whoStays();
    if (stays) {
      // They only step back, behind them.
      this.slideOntoSpot(pic.setDepth(1.92), stays.x, 0, () => {
        pic.destroy();
        this.takesTheirPlace();
      });
    } else {
      this.slideOntoSpot(pic, trainerPicSpot(this.fieldRise).offX, 0, () => pic.destroy());
    }
    for (const ref of slotsOf(this.state, 'enemy')) {
      const combatant = unitAt(this.state, ref);
      this.standOnSpot(ref)?.setVisible(true);
      this.plateFor(ref)?.container.setVisible(true);
      if (combatant) {
        this.sparkleIfShiny(ref, combatant.pokemon);
      }
    }
  }

  /** Whose fight this is, if they stay for it: one against one, and there are pictures of them for it. */
  private whoStays(): (typeof WHO_STAYS)[string] {
    const who = WHO_STAYS[this.trainer?.frontPic ?? ''];
    return who?.stays && this.state.unitCount === 1 && this.textures.exists(who.sheet) ? who : undefined;
  }

  private takesTheirPlace(): void {
    this.stayer = this.whoStays()?.takesTheirPlace(this, this.turning?.stands ?? 'level', prefersReducedMotion(), this.turning?.wasNearly ?? false);
  }

  /** Both of the Pokemon this far off the ground, by their origin: where each stands, and what moves it from there, is left alone. */
  private liftBoth(hop: number | undefined): void {
    if (hop === undefined) {
      return;
    }
    for (const side of ['player', 'enemy'] as const) {
      const sprite = this.spriteFor({ side, slot: 0 });
      sprite?.setOrigin(0.5, 0.5 + hop / Math.max(1, sprite.displayHeight));
    }
  }

  /** Where they stand, and what is round them: worked out as they are drawn, for a phone turned in a fight. */
  private hunterStands(): HunterStands {
    const [yours, his] = (['player', 'enemy'] as const).map((side) => combatantSpot(side, 0, this.state.unitCount, this.fieldRise));
    return {
      ...trainerPicSpot(this.fieldRise),
      x: this.whoStays()?.x ?? trainerPicSpot(this.fieldRise).x,
      top: -battleCompositionOffset({ width: this.scale.width, height: this.scale.height }).y,
      foot: BATTLE_PANEL.y,
      spots: { yours, his },
      teams: this.teamsLeft(),
    };
  }

  /** What each side has left, by the bars as they stand on the screen and not by the turn's end. */
  private teamsLeft(): TeamsLeft {
    const shown = new Map([...this.displayed].map(([key, pokemon]) => [pokemon, this.displayedHp.get(key) ?? pokemon.currentHp]));
    const left = (pokemon: PokemonInstance): number =>
      this.fallen.has(pokemon) ? 0 : (shown.get(pokemon) ?? pokemon.currentHp) / Math.max(1, pokemon.maxHp);
    return { yours: (this.fighters?.yours ?? []).map(left), theirs: (this.fighters?.theirs ?? []).map(left) };
  }

  /** A bar has moved: if that has turned the fight, whoever is watching it sees that it has. */
  private seeIfItTurned(): void {
    const turn = this.turning?.now(this.teamsLeft());
    if (!turn || !this.stayer) {
      return;
    }
    this.stayer.turned(turn);
    const said = this.whoStays()?.says[turn];
    if (said) {
      audioManager.play(said);
    }
  }

  /**
   * Slides a sprite in to its spot on the scene's own clock, never on a tween:
   * Phaser's tween manager keeps the wall clock, so under a slow or stepped
   * frame the entrance stopped part-way and the foe was fought from the
   * field's right edge, half off it and above its platform (playtest wave 3,
   * finding 3). Anything that stands the sprite on its spot since
   * (`standOnSpot`) takes the slide away.
   */
  private slideOntoSpot(sprite: Phaser.GameObjects.Image, toX: number, delay: number, landed: () => void): void {
    this.slides ??= new Map();
    this.slides.set(sprite, { fromX: sprite.x, toX, delay, landed });
  }

  /**
   * Moves every entrance on by the scene's clock; called from `update` on every
   * frame. A slide's time starts with the first frame that draws it: a scene's
   * clock still says when its last fight ended while `create` runs, so one timed
   * from there was over before it was seen, in every fight there was.
   */
  private advanceSlides(): void {
    for (const [sprite, slide] of this.slides ?? []) {
      slide.startsAt ??= this.time.now + slide.delay;
      const t = prefersReducedMotion() ? 1 : Math.min(1, Math.max(0, (this.time.now - slide.startsAt) / ENTRANCE_SLIDE_MS));
      const eased = 1 - (1 - t) * (1 - t);
      sprite.x = Math.round(slide.fromX + (slide.toX - slide.fromX) * eased);
      if (t >= 1) {
        this.slides.delete(sprite);
        slide.landed();
      }
    }
  }

  /** One sprite, placed off the field and masked to it, ready to slide in. */
  private createCombatantSprite(ref: SlotRef, combatant: BattleCombatant): Phaser.GameObjects.Image {
    const spot = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
    const sprite = this.add
      .image(
        combatantEntryX(ref.side),
        seatedSpriteY(spot, ref.side, combatant.pokemon.base.dexId),
        this.spriteTexture(ref.side, combatant.pokemon),
      )
      .setScale(spot.scale)
      // The pair nearer the front of the field is drawn over the pair behind
      // it, exactly as the plates are ordered: a slot is a place on the ground.
      .setDepth(2 + ref.slot * 0.001);
    this.sprites.set(plateKey(ref.side, ref.slot), sprite);
    return sprite;
  }

  private drawStatusBoxes(): void {
    for (const side of ['enemy', 'player'] as const) {
      for (const ref of slotsOf(this.state, side)) {
        const combatant = unitAt(this.state, ref);
        if (combatant) {
          this.createStatusBox(ref, combatant);
        }
      }
    }
  }

  /**
   * One plate, drawn for one slot.
   *
   * Depth 6, over the combatants at 2. The
   * container's own depth is what decides this - a child's `setDepth` only
   * orders it against its siblings inside the container - so without it the
   * plate sat at depth 0, under both sprites: a Pokemon fainting slides its
   * sprite 34 pixels down as it fades, and on the way it crossed the other
   * side's name and level. Spotted on an evolution, but it happened on every
   * won battle.
   */
  private createStatusBox(ref: SlotRef, combatant: BattleCombatant): CombatantPlate {
    const showNumbers = ref.side === 'player';
    const layout = this.plateLayout(ref, this.setsMenusBig);
    const { x, y } = layout;
    const container = this.add.container(0, 0).setDepth(6);
    // Drawn, not stretched. `hud-box.png` is 32x32 with a one-pixel border, so
    // at 144 wide that border came out four pixels down the left and eight
    // along the bottom - the same smear the dialogue panel below had, on the
    // panel directly above it.
    const frame = this.add.graphics().setDepth(5);
    drawFramedWindow(frame, { x, y, width: layout.width, height: layout.height });
    container.add(frame);
    const nameText = this.add
      .text(x + layout.inset, y + layout.nameY, combatant.pokemon.name.toUpperCase(), {
        fontFamily: BATTLE_FONT,
        fontSize: layout.nameSize,
        color: '#202020',
      })
      .setDepth(6);
    container.add(nameText);
    const levelText = this.add
      // Set from the plate's right edge, so a level of any length ends where
      // the HP bar under it ends instead of starting at a guessed column.
      .text(x + layout.width - layout.inset, y + layout.nameY + (layout.showsTyping ? 1 : 0), levelLabel(combatant.pokemon.level), {
        fontFamily: BATTLE_FONT,
        fontSize: layout.nameSize,
        color: '#202020',
      })
      .setOrigin(1, 0)
      .setDepth(6);
    container.add(levelText);
    this.fitBigName(nameText, levelText.x - levelText.width);
    const statusText = this.add
      .text(
        x + layout.hpLabelX,
        y + layout.labelY,
        statusAbbreviation(combatant.primaryStatus, combatant.confusionTurns) ?? '',
        {
          fontFamily: BATTLE_FONT,
          fontSize: layout.smallSize,
          color: '#a32208',
        },
      )
      .setDepth(6);
    container.add(statusText);
    const hpLabel = this.add
      .text(x + layout.hpLabelX, y + layout.labelY, 'HP:', {
        fontFamily: BATTLE_FONT,
        fontSize: layout.smallSize,
        color: '#202020',
      })
      .setDepth(6);
    container.add(hpLabel);
    const hpBar = this.add.graphics();
    hpBar.setDepth(6);
    container.add(hpBar);
    const barX = x + layout.barX;
    const barY = y + layout.barY;
    this.drawHpBar(hpBar, barX, barY, combatant.currentHp / combatant.pokemon.maxHp, layout.barWidth);

    let hpText: Phaser.GameObjects.Text | undefined;
    let gearText: Phaser.GameObjects.Text | undefined;
    let expBar: CombatantPlate['expBar'];
    if (showNumbers && LEVEL_UP) {
      const graphics = this.add.graphics().setDepth(6);
      container.add(graphics);
      // FireRed's: along the foot of the player's own healthbox, under the HP bar's length.
      expBar = { graphics, x: barX, y: y + layout.height - 6, width: layout.barWidth };
      this.drawExpBar(expBar, experienceProgress(combatant.pokemon).fraction);
    }
    if (showNumbers) {
      // On the compact plate the numbers share the bar's row, off the plate's
      // right edge, because the row below is carrying the typing and the gear.
      hpText = this.add
        .text(
          // On the full plate the numbers end under the bar's own right end, as
          // FireRed's healthbox sets them, so the gear's name has the row's
          // left half to itself: begun at a fixed column, a CHESTO BERRY was
          // drawn through "39/39".
          x + layout.numbersX,
          y + layout.numbersY,
          `${combatant.currentHp}/${combatant.pokemon.maxHp}`,
          {
            fontFamily: BATTLE_FONT,
            fontSize: layout.smallSize,
            color: '#202020',
          },
        )
        .setOrigin(1, 0);
      container.add(hpText);
    }
    if (showNumbers && layout.namesGear) {
      // The gear shares the bottom row - with the HP numbers on the full plate
      // and with the typing on the compact one - in the guidance ink the panel
      // below uses for anything that is not itself a number.
      gearText = this.add
        .text(
          x + (layout.showsTyping ? layout.width - 9 : 9),
          y + layout.detailY,
          heldGearLabel(heldItemName(combatant.pokemon.heldItemId)),
          {
            fontFamily: BATTLE_FONT,
            fontSize: CAPTION_FONT_SIZE,
            color: PANEL_GUIDANCE_INK,
          },
        )
        .setOrigin(layout.showsTyping ? 1 : 0, 0)
        .setDepth(6);
      container.add(gearText);
    }

    // FireRed's healthbox carries a name, a level, the HP and a status and no
    // typing: a fight labels nobody's types (the Millbrook critic, 26 Nov 2026,
    // read "FOE NORMAL/FLYING" over a plate as a lesson the game never gave).
    const plate: CombatantPlate = {
      container,
      drawnAt: layout,
      ref,
      hpBar,
      barX,
      barY,
      barWidth: layout.barWidth,
      hpText,
      ...(expBar ? { expBar } : {}),
      gearText,
      nameText,
      hpLabel,
      statusSeats: {
        home: x + layout.tagX,
        nameY: y + layout.tagY,
        hpLabelX: x + layout.hpLabelX,
        barY: y + layout.labelY,
      },
      statusText,
      levelText,
    };
    this.seatStatusTag(plate);
    this.plates.set(plateKey(ref.side, ref.slot), plate);
    this.displayed.set(plateKey(ref.side, ref.slot), combatant.pokemon);
    this.displayedHp.set(plateKey(ref.side, ref.slot), combatant.currentHp);
    return plate;
  }

  /** A name set big that runs past `right` set at speech's own size instead: every kind there is fits, a nickname of ten wide letters does not. */
  private fitBigName(text: Phaser.GameObjects.Text, right: number): void {
    if (text.style?.fontSize === BIG_SPEECH && text.x + text.width > right) {
      text.setFontSize(DIALOG_FONT_SIZE).setY(text.y + Math.floor((speechRow(BIG_SPEECH) - speechRow(DIALOG_FONT_SIZE)) / 2));
    }
  }

  /** Where a slot's plate stands on this screen, drawn big or as it is composed. */
  private plateLayout(ref: SlotRef, big: boolean): PlateLayout {
    return big
      ? bigPlateLayout(ref.side, ref.slot, this.state.unitCount, this.screenSize, this.fieldRise)
      : statusPlateLayout(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
  }

  /** The plate a slot is drawn on, if it has one. */
  private plateFor(ref: SlotRef): CombatantPlate | undefined {
    return this.plates.get(plateKey(ref.side, ref.slot));
  }

  private spriteFor(ref: SlotRef): Phaser.GameObjects.Image | undefined {
    return this.sprites.get(plateKey(ref.side, ref.slot));
  }

  /**
   * Stops whatever a slot's sprite is still doing and stands it on its own
   * spot, whole and untinted.
   *
   * A slot keeps one sprite for the whole fight and every Pokemon sent into it
   * is drawn on that sprite, so a tween started for the last one is still
   * writing to it when the next one lands. The knockout's fade went on fading
   * the Pokemon that replaced it, and because it sank from wherever the sprite
   * already stood, each knockout sank the next one further: a trainer's second
   * Pokemon came out half faded and the third was fought at nothing, faded out
   * and dozens of pixels below its spot. Every change of what a sprite shows
   * goes through here first, so nothing started for one Pokemon outlives it.
   */
  private standOnSpot(ref: SlotRef): Phaser.GameObjects.Image | undefined {
    const sprite = this.spriteFor(ref);
    if (!sprite) {
      return undefined;
    }
    const spot = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
    this.tweens.killTweensOf(sprite);
    this.comingOn?.get(plateKey(ref.side, ref.slot))?.stop();
    // Optional: the scene's tests stand it up without its constructor.
    this.slides?.delete(sprite);
    // Whole again, if it had been going down (`goDown`). Optional: a test's stand-in has no crop.
    (sprite as Partial<Phaser.GameObjects.Image>).setCrop?.();
    return sprite.clearTint().setPosition(spot.x, this.seatedY(ref)).setAlpha(1);
  }

  /**
   * Where the sprite in a slot stands for the Pokemon it shows now: each
   * species on the ground line by its own picture (`seatedSpriteY`), so a
   * switch, a replacement or an evolution re-seats it.
   */
  private seatedY(ref: SlotRef): number {
    const spot = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
    const shown = this.displayed.get(plateKey(ref.side, ref.slot)) ?? unitAt(this.state, ref)?.pokemon;
    return shown ? seatedSpriteY(spot, ref.side, shown.base.dexId) : spot.y;
  }

  private drawHpBar(
    graphics: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    ratio: number,
    width = 88,
    beyond?: { readonly ratio: number; readonly ink: number },
  ): void {
    graphics.clear();
    graphics.fillStyle(0x303030, 1);
    graphics.fillRect(x, y, width, 8);
    const color = ratio > 0.5 ? 0x40a850 : ratio > 0.2 ? 0xd8b840 : 0xd05040;
    const filled = Math.round((width - 4) * Math.max(0, ratio));
    if (beyond) {
      graphics.fillStyle(beyond.ink, 1);
      graphics.fillRect(x + 2 + filled, y + 2, Math.max(0, Math.round((width - 4) * beyond.ratio) - filled), 4);
    }
    graphics.fillStyle(color, 1);
    graphics.fillRect(x + 2, y + 2, filled, 4);
  }

  private drawExpBar(bar: NonNullable<CombatantPlate['expBar']>, share: number): void {
    const filled = Math.round((bar.width - 2) * Math.max(0, Math.min(1, share)));
    bar.graphics.clear();
    bar.graphics.fillStyle(EXP_INK.track, 1).fillRect(bar.x, bar.y, bar.width, 4);
    bar.graphics.fillStyle(share >= 1 ? EXP_INK.full : EXP_INK.fill, 1).fillRect(bar.x + 1, bar.y + 1, filled, 2);
  }

  /** The bar run from one place to another, on the plate that is there as it begins. */
  private runExpBar(ref: SlotRef, run: ExpFill): void {
    const plate = this.plateFor(ref);
    const bar = plate?.expBar;
    if (!bar) {
      return;
    }
    if (prefersReducedMotion()) {
      this.drawExpBar(bar, run.to);
      return;
    }
    this.expRun?.stop();
    this.expRun = this.tweens.addCounter({
      from: run.from,
      to: run.to,
      duration: fillMs(run),
      ease: 'Sine.easeOut',
      onUpdate: (tween) => {
        if (this.plateFor(ref) === plate) {
          this.drawExpBar(bar, tween.getValue() ?? run.to);
        }
      },
    });
  }

  /** A level said: light goes up through whoever gained it, it springs, its plate ticks over and the bar begins again. */
  private showLevelUp(ref: SlotRef, pokemon: PokemonInstance, level: number, run: ExpFill): void {
    this.plateFor(ref)?.levelText.setText(levelLabel(level));
    this.runExpBar(ref, run);
    const sprite = this.spriteFor(ref);
    if (!sprite || prefersReducedMotion() || this.displayed.get(plateKey(ref.side, ref.slot)) !== pokemon) {
      return;
    }
    const spot = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
    const seat = this.seatedY(ref);
    const light = (this.levelLight ??= this.add.graphics().setDepth(4.5));
    this.levelLightRun?.stop();
    const mine = (): boolean => this.spriteFor(ref) === sprite && this.displayed.get(plateKey(ref.side, ref.slot)) === pokemon;
    sprite.setTintFill(0xffffff);
    this.levelLightRun = this.tweens.addCounter({
      from: 0,
      to: LEVEL_LIGHT_MS,
      duration: LEVEL_LIGHT_MS,
      onUpdate: (tween) => {
        const since = tween.getValue() ?? LEVEL_LIGHT_MS;
        light.clear();
        for (const streak of levelLight(since)) {
          const [x, y] = [spot.x + streak.x, spot.ground - streak.y - streak.height];
          light.fillStyle(EXP_INK.fill, streak.strength).fillRect(x - 1, y + 2, streak.width + 2, streak.height);
          light.fillStyle(EXP_INK.full, streak.strength).fillRect(x, y, streak.width, streak.height);
        }
        if (mine()) {
          sprite.setY(seat + levelSpring(since));
          if (since >= LEVEL_FLASH_MS) {
            sprite.clearTint();
          }
        }
      },
      onComplete: () => {
        light.clear();
        if (mine()) {
          sprite.clearTint().setY(seat);
        }
      },
    });
  }

  private showCommands(): void {
    // The dialogue box is a high-depth opaque overlay. Command states own this
    // same screen area, so make the handoff explicit instead of relying on the
    // typewriter's completion callback to have hidden it first.
    this.dialog.setVisible(false);
    // The rows are drawn again, and a row taken away says no pointer-out.
    this.pointedRow = undefined;
    this.commandContainer.removeAll(true);
    this.commandContainer.setVisible(true);
    this.bagCardRects = [];
    this.bigLine = undefined;
    this.cursorless = false;
    if (this.mode === 'party') {
      this.commandContainer.add(this.createPartyBox());
      return;
    }

    if (this.mode === 'about-to-use') {
      this.commandContainer.add(this.createAboutToUseBox());
      return;
    }

    if (this.mode === 'nickname') {
      this.commandContainer.add(
        this.createQuestionBox(
          nicknameQuestionLines(this.state.enemy.pokemon.base.name),
          NICKNAME_OPTIONS,
          nicknameBriefly(this.state.enemy.pokemon.base.name),
        ),
      );
      return;
    }

    if (this.mode === 'yield') {
      const stake = this.exhibition?.stake ?? '';
      this.commandContainer.add(this.createQuestionBox(yieldQuestionLines(stake), YIELD_OPTIONS, yieldBriefly(stake)));
      return;
    }

    if (this.mode === 'let-go') {
      this.commandContainer.add(
        this.createQuestionBox(
          letLegendGoQuestionLines(this.state.enemy.pokemon.name),
          LET_GO_OPTIONS,
          letLegendGoBriefly(this.state.enemy.pokemon.name),
        ),
      );
      return;
    }

    if (this.mode === 'target') {
      this.commandContainer.add(this.createTargetBox());
      return;
    }

    if (this.mode === 'make-room') {
      this.commandContainer.add(this.createMakeRoomBox());
      return;
    }

    const labels = this.commandLabels();
    if (this.isRowListMode) {
      // A row list holds one page; the cursor walks the whole list and the
      // page follows it, as the make-room panel's does.
      this.selectedCommand = Math.max(0, Math.min(this.selectedCommand, labels.length - 1));
      const { start } = rowListPage(this.selectedCommand);
      this.createCommandBox(labels.slice(start, start + ROW_LIST_PAGE), start);
    } else {
      this.createCommandBox(labels);
      this.selectedCommand = Math.min(this.selectedCommand, labels.length - 1);
    }
    this.updateSelection();
  }

  /**
   * The main command set, one entry per action in `mainActions()`. ITEM is on
   * every one of them: the bag is what the loadout step asked the player to
   * commit to, so it has to be reachable from inside the fight it was packed
   * for - most of all in an authored trainer battle, which is the fight the
   * player cannot walk out of to reach the overworld bag.
   */
  private mainCommandLabels(): readonly string[] {
    const item = formatItemCommand(battleItemCount(this.bag));
    return this.trainer
      ? this.hunterBattle
        ? ['FIGHT', this.hunterFleeLabel(), 'POKéMON', item]
        : ['FIGHT', 'POKéMON', item]
      : [
        'FIGHT',
        formatBallCommand(ballCount(this.bag)),
        'POKéMON',
        item,
        this.wildEscapeLabel(),
        HEAL_COMMAND,
      ];
  }

  /** Every row of the command list on screen, a row list's other pages included. */
  private commandLabels(): readonly string[] {
    return this.mode === 'main'
      ? this.mainCommandLabels()
      : this.mode === 'items'
        ? this.itemCommandLabels()
        : this.mode === 'balls'
          ? this.ballCommandLabels()
          : (this.chooser()?.moves ?? []).map(formatMoveCommand);
  }

  private itemCommandLabels(): readonly string[] {
    return usableBattleItems(this.bag).map((item) => formatItemRow(item, this.bag.count(item.id)));
  }

  private ballCommandLabels(): readonly string[] {
    return carriedBalls(this.bag).map((ball) => formatItemRow(ball, this.bag.count(ball.id)));
  }

  /** The submenus that list rows with a guidance line under them. */
  private get isRowListMode(): boolean {
    return this.mode === 'moves' || this.mode === 'items' || this.mode === 'balls';
  }

  /** Whether this screen's menus are set big (`bigMenuFit`), as what is said on it is. */
  private get setsMenusBig(): boolean {
    return speaksBig(this.scale?.zoom);
  }

  /**
   * A panel's buttons and its one line, set big for a phone (`bigMenuFit`).
   * `labels` are its rows, each its words or its words then shorter ways of
   * saying them; `over` is a question the rows answer, and a list of moves or
   * things has its line under them instead (`refreshMoveGuidance`).
   */
  private addBigMenu(
    into: Phaser.GameObjects.Container,
    kind: BigMenuKind,
    labels: readonly (string | readonly string[])[],
    { start = 0, over }: { readonly start?: number; readonly over?: string | readonly string[] } = {},
  ): void {
    const fit = bigMenuFit(this.screenSize, labels.length, kind, over !== undefined);
    const words = (x: number, y: number, said: string, color: string, fontSize: string = BIG_SPEECH): Phaser.GameObjects.Text => {
      const text = this.add.text(x, COMMAND_Y + y, said, { fontFamily: BATTLE_FONT, fontSize, color });
      into.add(text);
      return text;
    };
    this.rowButtons = this.add.graphics();
    into.add(this.rowButtons);
    this.rowButtonRects = fit.buttons.map((button) => ({ ...button, y: COMMAND_Y + button.y }));
    this.rowButtonsFramed = fit.framed;
    this.bigLine = fit.line;
    if (over !== undefined) {
      words(fit.line.x, fit.line.y, this.fitUnderRows(over), WINDOW_INK);
    }
    this.moveGuidanceTexts =
      kind === 'rows'
        ? [words(fit.line.x, fit.line.y, '', PANEL_GUIDANCE_INK), words(fit.line.x + fit.line.width, fit.line.y, '', PANEL_GUIDANCE_INK).setOrigin(1, 0)]
        : [];
    const bag = kind === 'rows' ? this.bagRowItems(start, labels.length) : undefined;
    // A bag's card is lit gold round its own picture, and the cursor's column is the picture's.
    this.cursorless = bag !== undefined;
    const before = bag ? BIG_ICON_ROOM : this.cursorGutter(BIG_SPEECH);
    this.commandTexts = labels.map((label, index) => {
      const button = fit.buttons[index];
      const ways = typeof label === 'string' ? [label] : label;
      const left = button.x + BIG_BUTTON_INSET;
      const middle = button.y + button.height / 2;
      const item = bag?.[index];
      let said = ways;
      if (item !== undefined) {
        // How many, small under its picture as the pack has it, where the button is deep enough for both.
        const under = fit.framed;
        const top = Math.floor(middle - (under ? BAG_ICON_SIZE + BAG_COUNT_ROOM : BAG_ICON_SIZE) / 2);
        into.add(this.add.image(left + BAG_ICON_SIZE / 2, COMMAND_Y + top + BAG_ICON_SIZE / 2, iconTextureKey(itemIconName(item))));
        if (under) {
          const held = this.bag.count(item);
          const count = words(left, top + BAG_ICON_SIZE - 2, isCurrency(item) ? itemCountTag(item, held) : `×${held}`, WINDOW_INK, CAPTION_FONT_SIZE);
          count.setX(left + Math.floor((BAG_ICON_SIZE - Math.ceil(count.width)) / 2));
          said = ways.map((way) => way.replace(/ [×₽]\d+$/, ''));
        }
      }
      const room = button.width - BIG_BUTTON_INSET - before;
      const refused = this.refusesLabel(ways[0]);
      const text = words(
        left + (item === undefined ? 0 : BIG_ICON_ROOM),
        Math.floor(middle - speechRow(BIG_SPEECH) / 2),
        said.find((way) => this.wordsWidth(way, BIG_SPEECH) <= room) ?? said[said.length - 1],
        refused ? PANEL_REFUSAL_INK : WINDOW_INK,
      );
      if (refused) {
        (this.refusedRows ??= new WeakSet()).add(text);
      }
      // The whole button takes a thumb, not only the words on it.
      into.add(
        this.add
          .zone(button.x, COMMAND_Y + button.y, button.width, button.height)
          .setOrigin(0, 0)
          .setInteractive({ useHandCursor: true })
          .on('pointerover', (pointer?: Phaser.Input.Pointer) => this.lightRow(text, start + index, pointer))
          .on('pointerout', () => this.unlightRow())
          .on('pointerdown', () => this.clickRow(start + index)),
      );
      return text;
    });
    this.rowButtonsFor = this.commandTexts;
  }

  /** `start` is where the rows drawn begin in the whole list, for a row list's later pages. */
  private createCommandBox(labels: readonly string[], start = 0): void {
    this.commandContainer.add(this.createPanelFrame());
    if (this.setsMenusBig) {
      const asked = this.mode === 'main' && this.state.unitCount > 1 ? this.chooser()?.pokemon.name : undefined;
      this.addBigMenu(
        this.commandContainer,
        this.isRowListMode ? 'rows' : 'commands',
        // A spent move says so in its ink where its two dashes do not fit after its name.
        labels.map((label) => [label, label.replace(/ --$/, '')]),
        { start, over: asked === undefined ? undefined : whatWillLine(asked) },
      );
      return;
    }
    this.moveGuidanceTexts = this.isRowListMode
      ? [0, 1].map((line) => {
          const layout = moveGuidanceLayout(line, this.screenDepth.grow);
          // No fixed width here: guidance must never be silently truncated.
          const text = this.add.text(layout.x, COMMAND_Y + layout.y, '', {
            fontFamily: BATTLE_FONT,
            fontSize: CAPTION_FONT_SIZE,
            color: PANEL_GUIDANCE_INK,
          });
          this.commandContainer.add(text);
          return text;
        })
      : [];
    // A double battle's menu says whose it is: each of the two is asked in turn.
    const asking = this.mode === 'main' && this.state.unitCount > 1 ? (this.chooser() ?? undefined) : undefined;
    if (asking) {
      this.commandContainer.add(
        this.add.text(whatWillLayout.x, COMMAND_Y + whatWillLayout.y, whatWillLine(asking.pokemon.name), {
          fontFamily: BATTLE_FONT,
          fontSize: CAPTION_FONT_SIZE,
          color: WINDOW_INK,
        }),
      );
    }
    this.rowButtons = this.add.graphics();
    this.commandContainer.add(this.rowButtons);
    // The bag is cards (the round-3 look's "bag in a fight"): each row its
    // item's picture beside its name and count, the chosen one gold.
    const bag = this.bagRowItems(start, labels.length);
    this.bagCard = undefined;
    this.bagCardEdge = undefined;
    this.bagCardRects = [];
    if (bag) {
      this.bagCard = this.add.graphics();
      this.commandContainer.add(this.bagCard);
      const gutter = this.cursorGutter(DIALOG_FONT_SIZE);
      this.bagCardRects = labels.map((_, index) => {
        const layout = moveCommandLayout(index, this.screenDepth.grow);
        // On a tall screen the card is the row's whole button (`rowButton`).
        return this.screenDepth.grow > 0
          ? { ...rowButton(index, this.screenDepth.grow), y: COMMAND_Y + rowButton(index, this.screenDepth.grow).y }
          : { x: layout.x + gutter - BAG_CARD_PAD, y: COMMAND_Y + layout.y, width: layout.width - gutter + BAG_CARD_PAD, height: layout.height };
      });
      bag.forEach((itemId, index) => {
        if (!itemId) return;
        const row = moveCommandLayout(index, this.screenDepth.grow);
        this.commandContainer.add(
          // Placed by its middle, beside its name: the art is 16 square, so its edges stay on whole pixels.
          this.add.image(row.x + gutter + BAG_ICON_SIZE / 2, COMMAND_Y + row.y + rowTextDrop(row) + BAG_ICON_SIZE / 2, iconTextureKey(itemIconName(itemId))),
        );
      });
      this.bagCardEdge = this.add.graphics();
      this.commandContainer.add(this.bagCardEdge);
    }
    const grow = this.screenDepth.grow;
    const buttons: { x: number; y: number; width: number; height: number }[] = [];
    this.commandTexts = labels.map((label, index) => {
      const layout = this.isRowListMode ? moveCommandLayout(index, grow) : undefined;
      const main = layout ? undefined : mainCommandLayout(index, labels.length, asking !== undefined, grow);
      // Down the middle of a tall row, which is a button (`rowButton`).
      const drop = layout ? rowTextDrop(layout) : 0;
      const position = bag && layout ? { ...layout, x: layout.x + BAG_ICON_ROOM, width: layout.width - BAG_ICON_ROOM } : (layout ?? main ?? { x: 0, y: 0 });
      const text = this.add.text(
        position.x,
        COMMAND_Y + position.y + drop,
        label,
        {
          fontFamily: BATTLE_FONT,
          fontSize: DIALOG_FONT_SIZE,
          color: this.refusesLabel(label) ? PANEL_REFUSAL_INK : WINDOW_INK,
          ...(layout
            ? {
                fixedWidth: bag ? layout.width - BAG_ICON_ROOM : layout.width,
                fixedHeight: layout.height - drop,
                wordWrap: { width: bag ? layout.width - BAG_ICON_ROOM : layout.width },
              }
            : {}),
        },
      );
      const button = layout && grow > 0 ? rowButton(index, grow) : main?.button;
      // On a tall screen the whole button takes a thumb, not only the words on it.
      const target = button
        ? this.add.zone(button.x, COMMAND_Y + button.y, button.width, button.height).setOrigin(0, 0)
        : text;
      if (button) {
        buttons.push({ ...button, y: COMMAND_Y + button.y });
      }
      target
        .setInteractive({ useHandCursor: true })
        .on('pointerover', (pointer?: Phaser.Input.Pointer) => this.lightRow(text, start + index, pointer))
        .on('pointerout', () => this.unlightRow())
        .on('pointerdown', () => this.clickRow(start + index));
      this.commandContainer.add(text);
      if (target !== text) {
        this.commandContainer.add(target);
      }
      return text;
    });
    this.rowButtonRects = buttons;
    this.rowButtonsFramed = true;
    this.rowButtonsFor = this.commandTexts;
  }

  /**
   * A tall screen's rows as buttons (`rowButton`), the one under the cursor
   * gold as a bag card is: drawn under the rows, again whenever the cursor moves.
   */
  private drawRowButtons(cursor: number): void {
    const buttons = this.rowButtons;
    if (!buttons?.active) {
      return;
    }
    buttons.clear();
    if (this.rowButtonsFor !== this.commandTexts) {
      return;
    }
    this.rowButtonRects.forEach((rect, index) => {
      // A bag row's card is its own gold (`drawBagCard`).
      const lit = index === cursor && this.bagCardRects.length === 0;
      if (!lit && !this.rowButtonsFramed) {
        return;
      }
      drawPixelWindow(buttons, rect, lit ? { fill: UI.paperLit.value, border: BAG_CARD_EDGE } : { fill: UI.paper.value, border: UI.inkSoft.value });
    });
  }

  /** The ids of the items on the bag's page on screen (ITEM and BALL), or undefined in any other list. */
  private bagRowItems(start: number, count: number): readonly (string | undefined)[] | undefined {
    if (this.mode === 'make-room') {
      return this.makeRoomRows().slice(start, start + count).map((choice) => choice?.itemId);
    }
    const items = this.mode === 'items' ? usableBattleItems(this.bag) : this.mode === 'balls' ? carriedBalls(this.bag) : undefined;
    return items?.slice(start, start + count).map((item) => item.id);
  }

  /** The chosen bag card, gold: its fill and a one-pixel outline with the corners clear, under the rows. */
  private drawBagCard(cursor: number): void {
    const card = this.bagCardRects[cursor];
    this.bagCard?.clear();
    this.bagCardEdge?.clear();
    if (!this.bagCard || !card) {
      return;
    }
    drawPixelWindow(this.bagCard, card, { fill: UI.paperLit.value, border: BAG_CARD_EDGE });
    if (this.bagCardEdge) {
      drawPixelWindow(this.bagCardEdge, card, { fill: UI.paperLit.value, fillAlpha: 0, border: BAG_CARD_EDGE });
    }
  }

  /** The frame every state of the bottom panel is drawn in: the dialogue's own, a few pixels in from this screen's edges. */
  private createPanelFrame(): Phaser.GameObjects.Graphics {
    const frame = this.add.graphics();
    drawFramedWindow(frame, this.panelFrame);
    // Drawn again if a phone turns while it is up (`fitDepthToScreen`).
    const frames = (this.panelFrames ??= new Set());
    frames.add(frame);
    frame.once?.('destroy', () => frames.delete(frame));
    return frame;
  }

  /** The screen the battle is on, read through a scene made without one (the tests' stand-ins). */
  private get screenSize(): { readonly width: number; readonly height: number } {
    return { width: this.scale?.width ?? BASE_STAGE_WIDTH, height: this.scale?.height ?? BASE_STAGE_HEIGHT };
  }

  /** The panel's window on this screen (`battlePanelFrame`). */
  private get panelFrame(): ReturnType<typeof battlePanelFrame> {
    return battlePanelFrame(this.screenSize);
  }

  /** The same window from the corner of the screen, where the fight's camera has its composition's. */
  private get panelOnScreen(): ReturnType<typeof battlePanelFrame> {
    const [frame, offset] = [this.panelFrame, battleCompositionOffset(this.screenSize)];
    return { ...frame, x: frame.x + offset.x, y: frame.y + offset.y };
  }

  /** The screen what is said is set for: its size, and how big the browser draws a pixel of it. */
  private get speechStage(): Parameters<typeof battleSpeech>[0] {
    return { ...this.screenSize, zoom: this.scale?.zoom };
  }

  /** Every panel frame up and the dialogue's, drawn again for the screen as it is now. */
  private redrawPanelFrames(): void {
    for (const frame of this.panelFrames ?? []) {
      frame.clear();
      drawFramedWindow(frame, this.panelFrame);
    }
    this.dialog?.fit(battleSpeech(this.speechStage));
  }

  /** Takes the plates down under the party screen, which stands in their place. */
  private coverPlatesForParty(): void {
    this.platesUnderParty ??= [];
    for (const plate of this.plates.values()) {
      if (plate.container.visible && !this.platesUnderParty.includes(plate)) {
        plate.container.setVisible(false);
        this.platesUnderParty.push(plate);
      }
    }
  }

  /** Puts back what `coverPlatesForParty` took down, once the party screen is not up. */
  private uncoverPlatesAfterParty(): void {
    if (!this.platesUnderParty?.length || (this.mode === 'party' && this.commandContainer.visible)) {
      return;
    }
    for (const plate of this.platesUnderParty) {
      if (plate.container.active) {
        plate.container.setVisible(true);
      }
    }
    this.platesUnderParty = [];
  }

  private createPartyBox(): Phaser.GameObjects.Container {
    this.coverPlatesForParty();
    const container = this.add.container(0, 0);
    // The party screen over the field, as FireRed's (`partyCards`): a
    // slot a Pokémon, with its icon, level, bar, health and status. The field
    // is dimmed under it, over the whole of the tallest and widest screen and
    // the field round the panel too, with the panel standing on it.
    const cover = this.add.graphics();
    cover.fillStyle(0x101418, 0.9);
    cover.fillRect(-MAX_STAGE_WIDTH, -MAX_UPRIGHT_STAGE_HEIGHT, MAX_STAGE_WIDTH * 3, MAX_UPRIGHT_STAGE_HEIGHT * 2);
    container.add(cover);
    container.add(this.createPanelFrame());
    const prompt = partyPrompt({ item: this.pendingItem, forced: this.forcedReplacement, refusal: this.partyMessage });
    const big = this.setsMenusBig;
    this.bigLine = big ? bigMenuFit(this.screenSize, 0, 'answers').line : undefined;
    const at = this.bigLine ?? partyPromptLayout;
    // Its key as a keycap, as every screen names one (`ui/keyedLine.ts`).
    container.add(
      addKeyedLine(
        this,
        at.x,
        COMMAND_Y + at.y,
        // Set big, the way back gives way first: BACK is on the pad in front of them.
        this.fitUnderRows(big ? [...prompt, ...prompt.map((said) => said.replace(`  ${CANCEL_HINT}`, ''))] : prompt),
        {
          fontFamily: BATTLE_FONT,
          fontSize: big ? BIG_SPEECH : CAPTION_FONT_SIZE,
          color: this.partyMessage ? PANEL_REFUSAL_INK : PANEL_GUIDANCE_INK,
          capFill: UI.ink.value,
          capInk: '#ffffff',
        },
      ).container,
    );
    this.bagCard = undefined;
    this.bagCardEdge = undefined;
    this.bagCardRects = [];
    const cards = partyCards({ ...this.screenSize, zoom: this.scale?.zoom });
    const { parts, fontSize } = cards;
    this.partySlotRects = this.party.pokemon.map((_, index) => cards.slot(index));
    this.partyGoldInset = cards.goldInset;
    const refused = new WeakSet<Phaser.GameObjects.Text>();
    this.refusedRows = refused;
    for (const slot of this.partySlotRects) {
      const frame = this.add.graphics();
      drawFramedWindow(frame, slot);
      container.add(frame);
    }
    // Over the slots' paper and under their words.
    this.partySlotCard = this.add.graphics();
    container.add(this.partySlotCard);
    this.commandTexts = this.party.pokemon.map((pokemon, index) => {
      const slot = this.partySlotRects[index];
      const ink = pokemon.isFainted ? PANEL_REFUSAL_INK : WINDOW_INK;
      const cell = isFigureSpecies(pokemon.base.id) ? pokemonIconFrames(pokemon.base.id)[0] : undefined;
      if (cell !== undefined) {
        const icon = this.add.image(slot.x + parts.icon.x, slot.y + parts.icon.y, POKEMON_ICON_TEXTURE, cell);
        if (pokemon.isFainted) {
          icon.setAlpha(0.45);
        }
        container.add(icon);
      }
      const badge = partyStatusBadge(pokemon);
      if (!badge || !cards.statusForLevel) {
        container.add(
          this.add.text(slot.x + parts.level.x, slot.y + parts.level.y, levelLabel(pokemon.level), {
            fontFamily: BATTLE_FONT,
            fontSize,
            color: ink,
          }),
        );
      }
      const bar = this.add.graphics();
      this.drawHpBar(bar, slot.x + parts.bar.x, slot.y + parts.bar.y, pokemon.currentHp / pokemon.maxHp, parts.bar.width);
      container.add(bar);
      container.add(
        this.add
          .text(slot.x + parts.health.right, slot.y + parts.health.y, partySlotHealth(pokemon), {
            fontFamily: BATTLE_FONT,
            fontSize,
            color: ink,
          })
          .setOrigin(1, 0),
      );
      if (badge) {
        const label = this.add.text(slot.x + parts.status.x + 2, slot.y + parts.status.y, badge.label, {
          fontFamily: BATTLE_FONT,
          fontSize,
          color: '#ffffff',
        });
        const plate = this.add.graphics();
        plate.fillStyle(badge.fill, 1);
        plate.fillRect(slot.x + parts.status.x, slot.y + parts.status.top, Math.ceil(label.width) + 4, parts.status.height);
        container.add(plate);
        container.add(label);
      }
      // The name is the slot's row: the cursor stands in the gutter before it.
      const text = this.add.text(slot.x + parts.name.x, slot.y + parts.name.y, pokemon.name.toUpperCase(), {
        fontFamily: BATTLE_FONT,
        fontSize,
        color: ink,
      });
      if (big) {
        this.fitBigName(text, slot.x + slot.width - this.cursorGutter(fontSize) - 4);
      }
      if (pokemon.isFainted) {
        refused.add(text);
      }
      container.add(text);
      // The whole card takes the pointer, as a tall screen's row button does:
      // only the name did, a strip a few pixels high, and on a phone three
      // thumbs on CHARMANDER's card asking for a POTION did nothing at 5 HP
      // against BLUE (Amira, usability test, 15 Dec 2026).
      container.add(
        this.add
          .zone(slot.x, slot.y, slot.width, slot.height)
          .setOrigin(0, 0)
          .setInteractive({ useHandCursor: !pokemon.isFainted })
          .on('pointerover', (pointer?: Phaser.Input.Pointer) => this.lightRow(text, index, pointer))
          .on('pointerout', () => this.unlightRow())
          .on('pointerdown', () => this.clickRow(index)),
      );
      return text;
    });
    this.selectedCommand = Math.min(this.selectedCommand, this.commandTexts.length - 1);
    this.updateSelection();
    return container;
  }

  /**
   * The question itself: who is coming, and the free switch offered against it.
   * Drawn in the panel's own frame beside the dialogue it interrupts, because
   * the bottom of the battle screen is one surface.
   */
  /**
   * Who this move is being aimed at.
   *
   * It is only ever asked in a double battle, and only for a move that lands on
   * one foe: a move that hits both of them has nothing to ask, and a field with
   * one Pokemon standing on it has nothing to choose between. The cursor starts
   * on the foe opposite the chooser, which is the answer a player who does not
   * care would want, and ESC goes back to the move list rather than losing the
   * choice of move with it.
   */
  private createTargetBox(): Phaser.GameObjects.Container {
    const container = this.add.container(0, 0);
    container.add(this.createPanelFrame());
    if (this.setsMenusBig) {
      const foes = this.aimableTargets().map((ref) => unitAt(this.state, ref)!.pokemon);
      this.addBigMenu(
        container,
        'answers',
        foes.map(({ name, level }) => [formatTargetRow({ name, level }), name.toUpperCase()]),
        { over: TARGET_PROMPT },
      );
      this.selectedCommand = Math.min(this.selectedCommand, this.commandTexts.length - 1);
      this.updateSelection();
      return container;
    }
    container.add(
      this.add.text(targetPromptLayout.x, COMMAND_Y + targetPromptLayout.y, TARGET_PROMPT, {
        fontFamily: BATTLE_FONT,
        fontSize: CAPTION_FONT_SIZE,
        color: PANEL_GUIDANCE_INK,
      }),
    );
    this.commandTexts = this.aimableTargets().map((ref, index) => {
      const combatant = unitAt(this.state, ref)!;
      const layout = targetRowLayout(index);
      const text = this.add.text(
        layout.x,
        COMMAND_Y + layout.y,
        formatTargetRow({ name: combatant.pokemon.name, level: combatant.pokemon.level }),
        { fontFamily: BATTLE_FONT, fontSize: DIALOG_FONT_SIZE, color: WINDOW_INK },
      );
      text
        .setInteractive({ useHandCursor: true })
        .on('pointerover', (pointer?: Phaser.Input.Pointer) => this.lightRow(text, index, pointer))
        .on('pointerout', () => this.unlightRow())
        .on('pointerdown', () => this.clickRow(index));
      container.add(text);
      return text;
    });
    this.selectedCommand = Math.min(this.selectedCommand, this.commandTexts.length - 1);
    this.updateSelection();
    return container;
  }

  /** The foes a single-target move could be aimed at, in slot order. */
  private aimableTargets(): readonly SlotRef[] {
    return engagedSlots(this.state, 'enemy');
  }

  /** The slot whose move is being chosen right now. */
  private chooserRef(): SlotRef {
    return slotRef('player', this.choosingSlot);
  }

  private chooser(): BattleCombatant | null {
    return unitAt(this.state, this.chooserRef());
  }

  /** The slots the player still has to answer for this turn, in order. */
  private choosingSlots(): readonly SlotRef[] {
    return engagedSlots(this.state, 'player');
  }

  /** The slots whose move this turn is not theirs to pick - a charge or a recharge. */
  private lockedChoices(): PlayerMoveChoice[] {
    return this.choosingSlots().flatMap((ref) => {
      const moveIndex = lockedMove(this.state, 'player', ref.slot);
      return moveIndex === null ? [] : [{ slot: ref.slot, moveIndex }];
    });
  }

  private createAboutToUseBox(): Phaser.GameObjects.Container {
    return this.createQuestionBox(
      [aboutToUseLine(this.trainer?.name ?? '', this.aboutToUse ?? ''), ABOUT_TO_USE_QUESTION],
      ABOUT_TO_USE_OPTIONS,
      aboutToUseBriefly(this.aboutToUse ?? ''),
    );
  }

  /** Two lines of question over a row of answers, in the battle panel. */
  private createQuestionBox(
    lines: readonly string[],
    options: readonly string[],
    /** The question in one line, longest way first, for a phone (`bigMenuFit`). */
    briefly: readonly string[],
  ): Phaser.GameObjects.Container {
    const container = this.add.container(0, 0);
    container.add(this.createPanelFrame());
    if (this.setsMenusBig) {
      this.addBigMenu(container, 'answers', options, { over: briefly });
      this.updateSelection();
      return container;
    }
    lines.forEach((line, index) => {
      const layout = aboutToUsePromptLayout(index);
      container.add(
        // The question in the ink the dialogue that shares this panel is
        // written in: the party list's prompt is a hint about a list, and this
        // is a question. 12px rather than the dialogue's 14, because the
        // longest of these lines is a trainer's name, five words and a
        // ten-letter Pokemon, and at 14 it would run off the panel.
        this.add.text(layout.x, COMMAND_Y + layout.y, line, {
          fontFamily: BATTLE_FONT,
          fontSize: CAPTION_FONT_SIZE,
          color: WINDOW_INK,
        }),
      );
    });
    this.commandTexts = options.map((label, index) => {
      const layout = aboutToUseOptionLayout(index);
      const text = this.add.text(layout.x, COMMAND_Y + layout.y, label, {
        fontFamily: BATTLE_FONT,
        fontSize: DIALOG_FONT_SIZE,
        color: WINDOW_INK,
      });
      text
        .setInteractive({ useHandCursor: true })
        .on('pointerover', (pointer?: Phaser.Input.Pointer) => this.lightRow(text, index, pointer))
        .on('pointerout', () => this.unlightRow())
        .on('pointerdown', () => this.clickRow(index));
      container.add(text);
      return text;
    });
    this.updateSelection();
    return container;
  }

  /**
   * What is in the pack and what each piece stands on, so the player can buy
   * the squares a catch needs without leaving the fight.
   *
   * The pack's kinds, and last KEEP THE PACK: declining has to be as visible
   * as dropping, because it is the right answer for anyone who would rather
   * keep the Potion. It led the list, and the cursor opened on it, so one
   * steady press called the catch off - Hana's MEOWTH, in a pack that looked
   * roomy (the usability re-test, 15 Dec 2026). Now the cursor opens on the
   * kind that makes the room on its own and would be missed least
   * (`packRoomOpening`), so a steady press catches; a
   * press made through the refusal still puts nothing down, because the panel
   * takes none for a moment (`makeRoomOpenedAt`). Only the page the cursor is
   * on is drawn - six kinds fit the panel and a pack can hold more - and the
   * prompt above answers the row the cursor is on, the way the party list's
   * own prompt does.
   */
  private createMakeRoomBox(): Phaser.GameObjects.Container {
    const container = this.add.container(0, 0);
    container.add(this.createPanelFrame());
    const rows = this.makeRoomRows();
    this.selectedCommand = Math.max(0, Math.min(this.selectedCommand, rows.length - 1));
    this.makeRoomPage = Math.floor(this.selectedCommand / this.makeRoomRowsShown);
    const start = this.makeRoomPage * this.makeRoomRowsShown;
    if (this.setsMenusBig) {
      // The bag's own cards, as ITEM's and BALL's are on a phone.
      const shown = rows.slice(start, start + this.makeRoomRowsShown);
      this.addBigMenu(
        container,
        'rows',
        shown.map((choice) => (choice ? [formatPackRoomRow(choice, 1), formatPackRoomRow(choice, 2)] : [KEEP_PACK_ROW, KEEP_PACK_ROW_BRIEFLY])),
        { start },
      );
      this.updateSelection();
      return container;
    }
    // Which page, at the prompt's right end, when the pack runs to more than one.
    const pageNote = makeRoomPageNote(this.makeRoomPage, rows.length);
    const noteWidth = pageNote ? this.captionWidth(pageNote) + 6 : 0;
    container.add(
      this.add.text(
        makeRoomPromptLayout.x,
        COMMAND_Y + makeRoomPromptLayout.y,
        fitCaption(
          packRoomPrompt(
            rows[this.selectedCommand],
            this.legendThrow === 'offered' ? this.state.enemy.pokemon.name : undefined,
          ),
          (line) => this.captionWidth(line) <= CAPTION_LINE_WIDTH - noteWidth,
        ),
        {
          fontFamily: BATTLE_FONT,
          fontSize: CAPTION_FONT_SIZE,
          color: PANEL_GUIDANCE_INK,
        },
      ),
    );
    if (pageNote) {
      container.add(
        this.add
          .text(makeRoomPromptLayout.x + CAPTION_LINE_WIDTH, COMMAND_Y + makeRoomPromptLayout.y, pageNote, {
            fontFamily: BATTLE_FONT,
            fontSize: CAPTION_FONT_SIZE,
            color: PANEL_GUIDANCE_INK,
          })
          .setOrigin(1, 0),
      );
    }
    const page = rows.slice(start, start + this.makeRoomRowsShown);
    const form = packRoomRowForm(page, this.cursorGutter(CAPTION_FONT_SIZE), (row) => this.captionWidth(row));
    this.commandTexts = page.map((choice, offset) => {
      const layout = makeRoomRowLayout(offset);
      const text = this.add.text(
        layout.x,
        COMMAND_Y + layout.y,
        choice ? formatPackRoomRow(choice, form) : KEEP_PACK_ROW,
        {
          fontFamily: BATTLE_FONT,
          fontSize: CAPTION_FONT_SIZE,
          color: WINDOW_INK,
        },
      );
      text
        .setInteractive({ useHandCursor: true })
        .on('pointerover', (pointer?: Phaser.Input.Pointer) => this.lightRow(text, start + offset, pointer))
        .on('pointerout', () => this.unlightRow())
        .on('pointerdown', () => this.clickRow(start + offset, false));
      container.add(text);
      return text;
    });
    this.updateSelection();
    return container;
  }

  /**
   * The pack's kinds, then the way out. Undefined is KEEP THE PACK, which is a
   * row rather than a hint so that a mouse can reach it and the cursor can
   * explain it.
   */
  private makeRoomRows(): readonly (PackRoomChoice | undefined)[] {
    return [...this.makeRoomChoices(this.heldBallId), undefined];
  }

  /** How many of them a page holds: a phone's are cards as big as its bag's (`bigMenuFit`). */
  private get makeRoomRowsShown(): number {
    return this.setsMenusBig ? ROW_LIST_PAGE : MAKE_ROOM_PAGE;
  }

  /** Where the panel opens: on what would be missed least of what lets the ball follow in one press (`packRoomOpening`). */
  private makeRoomOpeningRow(): number {
    return packRoomOpening(this.makeRoomChoices(this.heldBallId));
  }

  /** What the pack could put down, keeping the ball the throw is waiting on and whatever is somebody's (`hub/errands.ts`, `somebodysThings`). */
  private makeRoomChoices(keepOne: string | undefined): readonly PackRoomChoice[] {
    return packRoomChoices(this.bag, this.state.enemy.pokemon, keepOne, this.keptForSomebody());
  }

  /** Read once, because the list asks as it is drawn; and never off a raid, where nothing is carried home to anybody. */
  private keptForSomebody(): (itemId: string) => boolean {
    if (!this.runSession) {
      return () => false;
    }
    return (this.keeps ??= somebodysThings(new SaveManager().load()?.raidProgress?.errands));
  }

  /**
   * Puts down as many of a kind as the row says (`PackRoomChoice.drops`), seen
   * to go, and finishes the throw it was blocking.
   *
   * Nothing is ever dropped that was not chosen. Where no one kind is enough
   * the panel stays open on the pack as it now stands until there is room, and
   * the ball is thrown the moment there is. The drop costs no turn
   * of its own: the throw that follows is the turn, which is the one the player
   * meant to spend.
   */
  private dropForRoom(choiceIndex: number): void {
    const choice = this.makeRoomRows()[choiceIndex];
    if (!choice) {
      this.keepThePack();
      return;
    }
    if (!this.bag.remove(choice.itemId, choice.drops)) {
      return;
    }
    this.runSession?.manager.registerDroppedItem(choice.itemId as ItemId, choice.drops);
    // It lies where the player was standing when the fight began, as anything
    // put down out of the pack does (`world/loot.ts`, `layDroppedPiece`).
    if (this.runSession && this.returnLocation) {
      layDroppedPiece(
        (this.runSession.droppedOnTheGround ??= {}),
        this.returnLocation.mapId,
        choice.itemId as ItemId,
        choice.drops,
        this.returnLocation.position,
      );
    }
    audioManager.play('menuClose');
    this.showPutDown(choice.itemId, isCurrency(choice.itemId) ? 1 : choice.drops);
    if (packHasRoomOnceThrown(this.bag, this.state.enemy.pokemon, this.heldBallId)) {
      const ballIndex = Math.max(
        0,
        carriedBalls(this.bag).findIndex((ball) => ball.id === this.heldBallId),
      );
      this.heldBallId = undefined;
      this.throwBall(ballIndex);
      return;
    }
    // The cursor stays on the kind just put down while some is left, and goes
    // to KEEP THE PACK when none is - never onto another kind. Kept at its
    // index, it slid onto the next row when a kind ran out, which was often
    // POKéDOLLARS at the foot of the list, and the next SPACE put all the
    // money down (AI playtest, 22 Nov 2026).
    const rows = this.makeRoomRows();
    const same = rows.findIndex((row) => row?.itemId === choice.itemId);
    this.selectedCommand = same >= 0 ? same : rows.length - 1;
    this.showCommands();
  }

  /** Declining: nothing is put down, no ball is spent, and the fight goes on. */
  private keepThePack(): void {
    // Declining to make room is declining the only throw a legend allows, so
    // it is asked first, and the panel kept whole for a NO to come back to.
    if (this.legendThrow === 'offered') {
      audioManager.play('cancel');
      this.askToLetLegendGo('make-room');
      return;
    }
    this.heldBallId = undefined;
    this.pendingMakeRoom = false;
    this.mode = 'main';
    // Back on BALL, the command that asked, as every other way back to the
    // menu is. On FIGHT, one SPACE more than the panel needed used the first
    // move on the Pokémon the player was trying to catch: a Pikachu on 4 HP
    // fainted to EMBER (scenario loop, 23 Nov 2026).
    this.selectedCommand = this.restingMainCommand();
    this.showCommands();
    audioManager.play('cancel');
  }

  private moveSelection(direction: 'left' | 'right' | 'up' | 'down'): void {
    // The make-room panel draws one page of a longer list, so what the cursor
    // walks is the list rather than the rows on screen.
    const count =
      this.mode === 'make-room'
        ? this.makeRoomRows().length
        : this.isRowListMode
          ? this.commandLabels().length
          : this.commandTexts.length;
    if (count === 0) {
      return;
    }

    const columns =
      this.mode === 'party'
        ? PARTY_COLUMNS
        : this.mode === 'main'
          ? mainCommandColumns(count)
          : this.mode === 'make-room'
            ? MAKE_ROOM_COLUMNS
            : 2;
    const row = Math.floor(this.selectedCommand / columns);
    const column = this.selectedCommand % columns;
    const rows = Math.ceil(count / columns);
    // A list stops at its ends, as every other menu in the game does: wrapped,
    // Right from POKéMON went round to FIGHT (the navigation audit, 25 Nov 2026).
    const nextRow = Math.max(0, Math.min(rows - 1, row + (direction === 'up' ? -1 : direction === 'down' ? 1 : 0)));
    const nextColumn = Math.max(
      0,
      Math.min(columns - 1, column + (direction === 'left' ? -1 : direction === 'right' ? 1 : 0)),
    );
    const pageBefore = rowListPage(this.selectedCommand).page;
    const next = Math.min(nextRow * columns + nextColumn, count - 1);
    if (next === this.selectedCommand) {
      return;
    }
    this.selectedCommand = next;
    if (
      this.mode === 'make-room' ||
      (this.isRowListMode && rowListPage(this.selectedCommand).page !== pageBefore)
    ) {
      // The prompt answers the row the cursor is on and the page follows it, so
      // the panel is redrawn rather than re-inked.
      this.showCommands();
    } else {
      this.updateSelection();
    }
    audioManager.play('select');
  }

  /**
   * Pointing at a row lights it and nothing more. The mouse used to move the
   * keyboard's cursor too, so a pointer left resting on a command decided what
   * the next Space or Enter did (the navigation audit, 25 Nov 2026). Only a
   * click presses; leaving the row puts its ink back (`updateSelection`).
   */
  private lightRow(text: Phaser.GameObjects.Text, index: number, pointer?: Phaser.Input.Pointer): void {
    this.pointedRow = index;
    // Only a pointer moved there was aimed (`aimedThere`): the second click of
    // a double click on BALL would throw from the list the first one opened.
    const moved = aimedThere(pointer);
    this.pointedAt = moved ? this.time.now : Number.NEGATIVE_INFINITY;
    this.refreshMoveGuidance();
    if (text.text.includes('FNT') || this.refusedRows?.has(text) === true || this.refusesLabel(text.text)) {
      return;
    }
    text.setColor(UI.pointed.css);
  }

  /** The pointer has left a row: its ink and the cursor's guidance come back. */
  private unlightRow(): void {
    this.pointedRow = undefined;
    this.updateSelection();
  }

  /**
   * A click on a row presses it, as OK would with the cursor there. A click the
   * panel is still too new to take (`stillArming`) moves nothing, so the second
   * click of a double click neither throws nor shifts the cursor.
   */
  private clickRow(index: number, redrawn = true): void {
    // The arming is for a press meant for the line before (a held key, a
    // mashed click) landing on a panel that has just come up under it. A
    // pointer moved on to this row since the panel came up was aimed at it:
    // dropping that click left RUN lit gold and the fight going on (fresh-player
    // playtest, 2 Dec 2026), and the second click was the one that ran.
    const since = this.armedSince();
    const aimed = this.pointedRow === index && since !== undefined && this.pointedAt >= since;
    if (this.stillArming() && !aimed) {
      return;
    }
    this.selectedCommand = index;
    if (redrawn) {
      this.updateSelection();
    }
    this.confirm(aimed);
  }

  private updateSelection(): void {
    this.refreshMoveGuidance();
    // Which of the rows on screen the cursor is on. They are the whole list
    // everywhere but the make-room panel, which draws one page of a longer one.
    const cursor =
      this.mode === 'make-room'
        ? this.selectedCommand - this.makeRoomPage * this.makeRoomRowsShown
        : this.isRowListMode
          ? this.selectedCommand - rowListPage(this.selectedCommand).start
          : this.selectedCommand;
    this.seatRowsBesideCursor();
    this.commandTexts.forEach((text, index) => {
      // The cursor is the whole of the selection, as it is in the dialogue this
      // panel shares a frame with: no row is boxed in a second colour.
      text.setColor(
        text.text.includes('FNT') || this.refusedRows?.has(text) === true || this.refusesLabel(text.text) ? PANEL_REFUSAL_INK : WINDOW_INK,
      );
      if (index === cursor) {
        // A bag card's row starts after its picture; the cursor stands before the card.
        const home = (this.rowHomes.get(text) ?? text.x) - (this.bagCardRects.length > 0 ? BAG_ICON_ROOM : 0);
        this.rowCursor?.setPosition(home, text.y);
      }
    });
    this.rowCursor?.setVisible(cursor >= 0 && cursor < this.commandTexts.length);
    this.drawBagCard(cursor);
    this.drawRowButtons(cursor);
    this.drawPartySlotCard(cursor);
  }

  /** The party screen's slot under the cursor, gold, drawn over its paper and under its words. */
  private drawPartySlotCard(cursor: number): void {
    const slot = this.mode === 'party' ? this.partySlotRects[cursor] : undefined;
    this.partySlotCard?.clear();
    if (!this.partySlotCard || !slot) {
      return;
    }
    const inset = this.partyGoldInset;
    drawPixelWindow(this.partySlotCard, { x: slot.x + inset, y: slot.y + inset, width: slot.width - inset * 2, height: slot.height - inset * 2 }, { fill: UI.paperLit.value, border: BAG_CARD_EDGE });
  }

  /**
   * The rows of whichever list is on screen stand still and the cursor moves in
   * a gutter of its own, as FireRed draws its menus. The cursor used to be typed
   * into the row - "▶ FIGHT" against "  ITEM" - and the arrow is wider than two
   * spaces, so the chosen row jumped about seven pixels right every time the
   * cursor landed on it (playtest section 3, item 2).
   *
   * Each row is moved right by the arrow's width once, when its list is drawn,
   * so the chosen row is where it always was and the others line up with it;
   * the cursor is one text of its own at the row's original position.
   */
  private seatRowsBesideCursor(): void {
    if (this.cursorRows === this.commandTexts) {
      return;
    }
    this.cursorRows = this.commandTexts;
    this.rowHomes = new WeakMap();
    const first = this.commandTexts[0];
    if (!first) {
      this.rowCursor = undefined;
      return;
    }
    if (this.cursorless) {
      this.rowCursor = undefined;
      return;
    }
    const fontSize = String(first.style.fontSize ?? DIALOG_FONT_SIZE);
    const gutter = this.cursorGutter(fontSize);
    for (const text of this.commandTexts) {
      this.rowHomes.set(text, text.x);
      text.setX(text.x + gutter);
      const fixedWidth = Number(text.style.fixedWidth) || 0;
      if (fixedWidth > 0) {
        text.setFixedSize(fixedWidth - gutter, Number(text.style.fixedHeight) || 0);
        text.setWordWrapWidth(fixedWidth - gutter);
      }
    }
    const cursor = this.add.text(first.x - gutter, first.y, '▶', {
      fontFamily: BATTLE_FONT,
      fontSize,
      // The pop-ups' red, as every cursor in the game is.
      color: UI.cursor.css,
    });
    first.parentContainer?.add(cursor);
    this.rowCursor = cursor;
  }

  /**
   * A caption line as wide as the panel lets it be - see `fitCaption`. The
   * width is measured on the game's own text, which is the only place a
   * glyph's advance is known.
   */
  private fitCaption(text: string | readonly string[]): string {
    return fitCaption(text, (line) => this.captionWidth(line) <= CAPTION_LINE_WIDTH);
  }

  /** The line with a menu's rows, as wide as this screen lets it be, less whatever stands at its end. */
  private fitUnderRows(text: string | readonly string[], atItsEnd = ''): string {
    const line = this.bigLine;
    if (!line) {
      return this.fitCaption(text);
    }
    const room = line.width - (atItsEnd ? this.wordsWidth(atItsEnd, BIG_SPEECH) + 8 : 0);
    return fitCaption(text, (said) => this.wordsWidth(said, BIG_SPEECH) <= room);
  }

  /** How wide a caption line is drawn. */
  private captionWidth(line: string): number {
    return this.wordsWidth(line, CAPTION_FONT_SIZE);
  }

  /** How wide words are drawn at a size, measured on a text that is never shown. */
  private wordsWidth(words: string, fontSize: string): number {
    const probe = this.add.text(0, 0, words, { fontFamily: BATTLE_FONT, fontSize });
    const width = Number.isFinite(probe.width) ? probe.width : 0;
    probe.destroy();
    return width;
  }

  /** How wide "▶ " is at a size, which is the gutter every row stands in. */
  private cursorGutter(fontSize: string): number {
    const known = this.cursorGutters.get(fontSize);
    if (known !== undefined) {
      return known;
    }
    const probe = this.add.text(0, 0, '▶ ', { fontFamily: BATTLE_FONT, fontSize });
    const width = Number.isFinite(probe.width) ? Math.round(probe.width) : 0;
    probe.destroy();
    this.cursorGutters.set(fontSize, width);
    return width;
  }

  /** Keeps the guidance lines describing whichever row is highlighted. */
  private refreshMoveGuidance(): void {
    if (this.moveGuidanceTexts.length === 0) {
      return;
    }
    // The row the pointer is on answers first, then the cursor's: pointing is
    // a question, and asking it never moves the cursor (`hoverDescribe.ts`).
    const shown = this.pointedRow ?? this.selectedCommand;
    if (this.mode === 'items') {
      const item = usableBattleItems(this.bag)[shown];
      const page = rowListPageNote(rowListPage(shown).page, usableBattleItems(this.bag).length);
      this.moveGuidanceTexts[0]?.setText(this.fitUnderRows(item ? describeItemGuidance(item) : '', page)).setColor(PANEL_GUIDANCE_INK);
      this.moveGuidanceTexts[1]?.setText(page).setColor(PANEL_GUIDANCE_INK);
      return;
    }
    // Only a phone's: a laptop's panel writes its own prompt over the rows.
    if (this.mode === 'make-room' && this.setsMenusBig) {
      const rows = this.makeRoomRows();
      const page = makeRoomPageNote(this.makeRoomPage, rows.length, this.makeRoomRowsShown);
      const legend = this.legendThrow === 'offered' ? this.state.enemy.pokemon.name : undefined;
      this.moveGuidanceTexts[0]?.setText(this.fitUnderRows(packRoomBriefly(rows[shown], legend), page)).setColor(PANEL_GUIDANCE_INK);
      this.moveGuidanceTexts[1]?.setText(page).setColor(PANEL_GUIDANCE_INK);
      return;
    }
    if (this.mode === 'balls') {
      const ball = carriedBalls(this.bag)[shown];
      const foe = this.state.enemy;
      const chance = ball
        ? getCatchChance(
            foe.pokemon.base.catchRate,
            foe.currentHp,
            foe.pokemon.maxHp,
            foe.primaryStatus,
            this.ballModifierFor(ball),
          )
        : undefined;
      const page = rowListPageNote(rowListPage(shown).page, carriedBalls(this.bag).length);
      this.moveGuidanceTexts[0]?.setText(this.fitUnderRows(chance === undefined ? '' : describeBallGuidance(chance), page)).setColor(PANEL_GUIDANCE_INK);
      this.moveGuidanceTexts[1]?.setText(page).setColor(PANEL_GUIDANCE_INK);
      return;
    }
    if (this.mode !== 'moves') {
      return;
    }
    const chooser = this.chooser();
    const move = chooser?.moves[shown];
    if (!chooser || !move) {
      return;
    }
    // The matchup is read against whoever this move would land on first, which
    // in a double battle is the foe opposite the chooser until they say
    // otherwise. A move that hits both is read against the nearer of the two:
    // the other one's line is on its own plate.
    const aim = this.aimableTargets();
    const against = unitAt(this.state, aim[Math.min(this.choosingSlot, aim.length - 1)] ?? aim[0]);
    const guidance = describeMoveGuidance(move, {
      name: against?.pokemon.name ?? '',
      types: against ? getCombatantTypes(against) : [],
      weightHg: against?.pokemon.base.weightHg,
      refusedBy: against ? abilityRefusing(against, move.base) : undefined,
    });
    if (this.bigLine) {
      this.moveGuidanceTexts[0]
        ?.setText(this.fitUnderRows(bigMoveLines(guidance, move, this.state.unitCount > 1 ? chooser.pokemon.name : undefined)))
        .setColor(guidance.matchup ? MATCHUP_COLORS[guidance.tone] : PANEL_GUIDANCE_INK);
      return;
    }
    this.moveGuidanceTexts[0]
      ?.setText(
        this.fitCaption([moveGuidanceFor(guidance.summary, { name: chooser.pokemon.name }, this.state.unitCount)]),
      )
      .setColor(PANEL_GUIDANCE_INK);
    this.moveGuidanceTexts[1]
      ?.setText(this.fitCaption(captionBySentence(guidance.matchup)))
      .setColor(MATCHUP_COLORS[guidance.tone]);
  }

  /** OK: the row under the cursor. `aimed` is a click on a row the pointer was moved to since the panel came up (`clickRow`). */
  private confirm(aimed = false): void {
    if (this.mode === 'evolving' || (this.stillArming() && !aimed)) {
      return;
    }
    audioManager.play('confirm');
    if (this.mode === 'events' || this.mode === 'finished') {
      if (!this.dialog.isCurrentMessageComplete) {
        this.dialog.skip();
      } else {
        // Leaving is for a press on the fight's own last line. The press that
        // reads the last line of a turn can put the fight's closing lines up
        // (`mode` turns 'finished' inside `advance`), and those are read too -
        // a practice lost says what beat you after "You lost the bout."
        const wasFinished = this.mode === 'finished';
        const more = this.dialog.advance();
        if (wasFinished && !more) {
          this.returnToWorld();
        }
      }
      return;
    }

    this.dipPanel();
    if (this.mode === 'main') {
      this.lastMainCommand = this.selectedCommand;
      this.dispatchAction(this.mainActions()[this.selectedCommand]);
      return;
    }

    if (this.mode === 'moves') {
      const chooser = this.chooser();
      if (chooser) {
        this.lastMoveOf.set(chooser.pokemon, this.selectedCommand);
      }
      this.dispatchAction({ type: 'use-move', moveIndex: this.selectedCommand });
      return;
    }

    if (this.mode === 'target') {
      this.dispatchAction({ type: 'aim-at', targetIndex: this.selectedCommand });
      return;
    }

    if (this.mode === 'items') {
      this.dispatchAction({ type: 'select-item', itemIndex: this.selectedCommand });
      return;
    }

    if (this.mode === 'balls') {
      this.dispatchAction({ type: 'throw-ball', ballIndex: this.selectedCommand });
      return;
    }

    if (this.mode === 'make-room') {
      this.dispatchAction({ type: 'drop-for-room', choiceIndex: this.selectedCommand });
      return;
    }

    if (this.mode === 'about-to-use') {
      this.dispatchAction({
        type: 'answer-about-to-use',
        switching: this.selectedCommand !== ABOUT_TO_USE_DECLINE,
      });
      return;
    }

    if (this.mode === 'nickname') {
      this.dispatchAction({ type: 'answer-nickname', naming: this.selectedCommand !== NICKNAME_DECLINE });
      return;
    }

    if (this.mode === 'yield') {
      this.dispatchAction({ type: 'answer-yield', yielding: this.selectedCommand !== YIELD_DECLINE });
      return;
    }

    if (this.mode === 'let-go') {
      this.dispatchAction({ type: 'answer-let-go', lettingGo: this.selectedCommand !== LET_GO_DECLINE });
      return;
    }

    if (this.mode === 'party') {
      // The party screen is the target picker as well as the switch menu, so
      // which one it is answering is the item waiting to be handed over.
      this.dispatchAction(
        this.pendingItem
          ? { type: 'use-item', partyIndex: this.selectedCommand }
          : { type: 'switch-pokemon', partyIndex: this.selectedCommand },
      );
    }
  }

  /**
   * The panel goes a pixel down as a row of it is pressed and comes back
   * (`ui/canvasDip.ts`). The whole panel, because the press has already put
   * the next list or the turn's first line where the row was: what the player
   * pressed is the panel, and it is the panel that gives.
   */
  private dipPanel(): void {
    if (this.panelDipped || !canvasDips()) {
      return;
    }
    this.panelDipped = true;
    dipCanvas(this.time, [this.commandContainer, this.dialog], () => {
      this.panelDipped = false;
    });
  }

  private dispatchAction(action: BattleAction): void {
    switch (action.type) {
      case 'choose-fight':
        // FIGHT is the move list of the Pokemon whose menu this is.
        if (this.struggleIfStuck()) {
          return;
        }
        this.mode = 'moves';
        this.selectedCommand = this.rememberedMove();
        this.showCommands();
        return;
      case 'choose-ball':
        this.showBallSelection();
        return;
      case 'throw-ball':
        this.throwBall(action.ballIndex);
        return;
      case 'choose-pokemon':
        this.showPartySelection(false);
        return;
      case 'choose-item':
        this.showItemSelection();
        return;
      case 'choose-run':
        this.flee();
        return;
      case 'quick-heal':
        this.quickHeal();
        return;
      case 'use-move':
        this.chooseMove(action.moveIndex);
        return;
      case 'aim-at':
        this.aimAt(action.targetIndex);
        return;
      case 'select-item':
        this.selectItem(action.itemIndex);
        return;
      case 'use-item':
        this.useItem(action.partyIndex);
        return;
      case 'switch-pokemon':
        this.switchPokemon(action.partyIndex);
        return;
      case 'answer-about-to-use':
        this.answerAboutToUse(action.switching);
        return;
      case 'answer-nickname':
        this.answerNickname(action.naming);
        return;
      case 'answer-let-go':
        this.answerLetGo(action.lettingGo);
        return;
      case 'answer-yield':
        this.answerYield(action.yielding);
        return;
      case 'drop-for-room':
        this.dropForRoom(action.choiceIndex);
    }
  }

  private mainActions(): readonly BattleAction[] {
    return this.trainer
      ? this.hunterBattle
        ? [
            { type: 'choose-fight' },
            { type: 'choose-run' },
            { type: 'choose-pokemon' },
            { type: 'choose-item' },
          ]
        : [{ type: 'choose-fight' }, { type: 'choose-pokemon' }, { type: 'choose-item' }]
      : [
          { type: 'choose-fight' },
          { type: 'choose-ball' },
          { type: 'choose-pokemon' },
          { type: 'choose-item' },
          { type: 'choose-run' },
          { type: 'quick-heal' },
        ];
  }

  /**
   * A command drawn in the refusal ink: an empty stack, and HEAL on a Pokémon
   * with no HP to make up - it refuses and spends nothing, so it must not look
   * as ready as the commands beside it (critic check, 25 Nov 2026).
   */
  private refusesLabel(label: string): boolean {
    if (isEmptyStackLabel(label)) {
      return true;
    }
    if (this.mode !== 'main' || label !== HEAL_COMMAND) {
      return false;
    }
    const active = this.state.player;
    return active.currentHp >= active.pokemon.maxHp || this.healers().length === 0;
  }

  /** The pack's HP medicine on hand, for HEAL. */
  private healers(): readonly ItemDefinition[] {
    return usableBattleItems(this.bag).filter((item) => item.effect.type === 'heal' && this.bag.count(item.id) > 0);
  }

  /**
   * HEAL: the Pokémon fighting gets the medicine that makes its missing HP up
   * (`quickHealChoice`), by ITEM's own path - the same turn, the same lines, and
   * the cursor back on FIGHT after it (`useItem`).
   */
  private quickHeal(): void {
    const healers = this.healers();
    const active = this.state.player;
    const refuse = (line: string): void => {
      this.mode = 'events';
      this.commandContainer.setVisible(false);
      audioManager.play('denied');
      this.dialog.showMessage(line);
    };
    if (healers.length === 0) {
      refuse(NO_BATTLE_ITEMS_MESSAGE);
      return;
    }
    const missing = active.pokemon.maxHp - active.currentHp;
    if (missing <= 0) {
      refuse(fullHpHealMessage(active.pokemon.name));
      return;
    }
    const choice = quickHealChoice(
      healers.map((item) => ({ item, amount: item.effect.type === 'heal' ? item.effect.amount : 0 })),
      missing,
    );
    if (!choice) {
      return;
    }
    this.pendingItem = choice.item;
    this.useItem(this.party.pokemon.indexOf(active.pokemon));
  }

  private goBack(): void {
    if (this.mode === 'evolving') {
      this.stopEvolving();
      return;
    }
    if (this.mode === 'events' || this.mode === 'finished') {
      this.lineBacked = this.dialog.visible;
      return;
    }
    // B on a YES/NO box is NO, as it is in FireRed - the nickname question, the
    // switch offered before a trainer's next Pokemon lands and YIELD alike.
    if (this.mode === 'yield') {
      audioManager.play('cancel');
      this.answerYield(false);
      return;
    }
    if (this.mode === 'let-go') {
      audioManager.play('cancel');
      this.answerLetGo(false);
      return;
    }
    if (this.mode === 'nickname' || this.mode === 'about-to-use') {
      audioManager.play('cancel');
      if (this.mode === 'nickname') {
        this.answerNickname(false);
      } else {
        this.answerAboutToUse(false);
      }
      return;
    }
    // Backing out of the list the question opened returns to the question, not
    // to the main commands: the trainer's Pokemon has still not landed, and
    // there is no turn to take until it has.
    if (this.mode === 'party' && this.aboutToUseSwitching) {
      this.aboutToUseSwitching = false;
      this.mode = 'about-to-use';
      this.selectedCommand = ABOUT_TO_USE_DECLINE;
      this.showCommands();
      audioManager.play('cancel');
      return;
    }
    if (this.mode === 'party' && this.forcedReplacement) {
      return;
    }
    // Escape out of the make-room panel is the KEEP THE PACK row by another
    // name: nothing is put down and the fight is handed back whole.
    if (this.mode === 'make-room') {
      this.keepThePack();
      return;
    }
    // Backing out of the aim returns to the move list: the player is changing
    // who it lands on, not whether to fight.
    if (this.mode === 'target') {
      this.mode = 'moves';
      this.selectedCommand = this.aimingMoveIndex;
      this.showCommands();
      audioManager.play('cancel');
      return;
    }
    // In a double battle each of the player's Pokemon has its own menu, and B
    // on the second one asks the first again, taking back what it chose.
    if (this.mode === 'main' && this.state.unitCount > 1) {
      if (this.reaskEarlierSlot()) {
        audioManager.play('cancel');
      }
      return;
    }
    if (this.mode !== 'moves' && this.mode !== 'items' && this.mode !== 'balls' && this.mode !== 'party') {
      return;
    }
    // There is no fight to go back to: backing out of the one throw is letting
    // the legend go, so it is asked first.
    if (this.mode === 'balls' && this.legendThrow === 'offered') {
      audioManager.play('cancel');
      this.askToLetLegendGo('balls');
      return;
    }
    // The ball left highlighted is the one the list opens on next time.
    if (this.mode === 'balls') {
      this.lastBallId = carriedBalls(this.bag)[this.selectedCommand]?.id ?? this.lastBallId;
    }
    // Backing out of the target picker returns to the item list, not to the
    // main commands: the player is cancelling the recipient, not the decision
    // to spend something.
    const returningToItems = this.mode === 'party' && this.pendingItem !== undefined;
    this.pendingItem = undefined;
    this.mode = returningToItems ? 'items' : 'main';
    this.selectedCommand = returningToItems ? 0 : this.restingMainCommand();
    this.showCommands();
    audioManager.play('cancel');
  }

  private hunterFleeLabel(): string {
    if (this.exhibition) {
      return BOUT_YIELD_COMMAND;
    }
    const manager = this.runSession?.manager;
    const snapshot = manager?.snapshot();
    return formatHunterFleeCommand(
      manager?.nextHunterFleePenaltyMs() ?? 0,
      snapshot ? snapshot.durationMs - snapshot.elapsedMs : undefined,
      manager?.enrageGraceRemainingMs(),
    );
  }

  /** Wild in a wild fight, Foe against anyone with a trainer - the hunter included - or somebody else's (`WildEncounter.whose`). */
  private foeWord(): FoeWord {
    return foeWordFor({ trainer: this.trainer !== undefined || this.foeIsSomebodys });
  }

  private wildEscapeLabel(): string {
    return formatWildEscapeCommand(
      wildEscapeChanceFor(this.state.player, this.state.enemy, this.wildEscapeAttempts),
    );
  }

  private flee(): void {
    if (this.hunterBattle) {
      this.fleeFromHunter();
      return;
    }
    this.escapeWildEncounter();
  }

  /**
   * Hunter pursuit battles are deliberately escapable, unlike ordinary trainers, and
   * the escape never fails. A failure roll here would drop the player back beside a
   * pursuer they cannot outrun, which is the loop this exit exists to break; the cost
   * is raid time instead, charged up front and stated on the command. Nothing is said
   * about it here: back on the map the time is knocked off the clock and the hunter
   * stands with a "?" over it (`WorldScene.noteTheGetaway`), where four boxes said so.
   */
  private fleeFromHunter(): void {
    if (this.exhibition?.stake) {
      this.mode = 'yield';
      this.selectedCommand = YIELD_DECLINE;
      this.showCommands();
      return;
    }
    if (this.exhibition) {
      this.yieldTheBout();
      return;
    }
    this.runSession?.manager.registerHunterFlee();
    this.leaveTheHunterHurt();
    if (this.hunterState) {
      this.hunterState = beginHunterDisengage(this.hunterState);
    }
    // Paid for and gone: written down as the world it gets away to, so a reload
    // is neither the fight again nor the price back.
    this.writeFightOver();
    this.mode = 'finished';
    this.commandContainer.setVisible(false);
    audioManager.play('flee');
    this.runForIt(BOLTS_MS, boltsAt);
    this.returnToWorld();
  }

  /**
   * The hunter got away from keeps the team it has just shown, as hurt as this
   * fight left it: that is who catches the player next (`run/hunterTeams.ts`).
   */
  private leaveTheHunterHurt(): void {
    if (!this.runSession?.hunterTeams) {
      return;
    }
    const foes = this.foesAsTheyStand();
    this.foesFought.forEach((pokemon, index) => takeUpFoe(pokemon, foes[index]));
    this.runSession.hunterTeams = hunterTeamLeft(this.runSession.hunterTeams, this.foesFought);
  }

  /** A bout given up: it goes home lost, after one line. */
  private yieldTheBout(): void {
    this.pendingBattleExit = true;
    this.mode = 'events';
    this.commandContainer.setVisible(false);
    audioManager.play('flee');
    this.dialog.showMessages([BOUT_YIELD_LINE]);
  }

  /** YES gives the bout up; NO goes back to the commands, the cursor still on YIELD. */
  private answerYield(yielding: boolean): void {
    if (yielding) {
      this.yieldTheBout();
      return;
    }
    this.mode = 'main';
    this.selectedCommand = Math.max(0, this.mainActions().findIndex((action) => action.type === 'choose-run'));
    this.showCommands();
  }

  /**
   * A wild escape is a roll, because nothing follows the player out of it: failing
   * costs the enemy's turn and the fight continues, and the per-attempt bonus makes
   * the exit certain within a few tries, so a failure can never become a trap.
   */
  private escapeWildEncounter(): void {
    const attempt = attemptWildEscape(
      this.state.player,
      this.state.enemy,
      this.wildEscapeAttempts,
      () => Math.random(),
    );
    this.mode = 'events';
    this.commandContainer.setVisible(false);
    // An ability that settled it says so, because the player was shown 100% or
    // 0% on the command and is owed the reason for the number they committed to.
    const abilityLine = attempt.ability
      ? escapeAbilityMessage(
          {
            user: attempt.ability.holder,
            name: (attempt.ability.holder === 'player' ? this.state.player : this.state.enemy)
              .pokemon.name,
          },
          attempt.ability.label,
          attempt.escaped,
        )
      : null;
    if (attempt.escaped) {
      // Got away: written down as the world it gets away to.
      this.writeFightOver();
      this.pendingBattleExit = true;
      audioManager.play('flee');
      this.runForIt(AWAY_MS, runsAt);
      if (attempt.item) {
        this.dialog.showMessage(escapeItemMessage(this.state.player.pokemon.name, attempt.item));
        return;
      }
      if (abilityLine) {
        this.dialog.showMessages([abilityLine, WILD_ESCAPE_SUCCESS_MESSAGE]);
      } else {
        this.dialog.showMessage(WILD_ESCAPE_SUCCESS_MESSAGE);
      }
      return;
    }
    if (abilityLine) {
      audioManager.play('denied');
      this.dialog.showMessage(abilityLine);
      this.cannotRun();
      return;
    }

    this.wildEscapeAttempts += 1;
    const enemyResult = resolveEnemyTurn(this.state, () => Math.random());
    this.state = enemyResult.state;
    this.persistActivePokemonHp();
    this.refreshStatusLabels();
    this.prepareForcedReplacement();
    this.showCombatEvents(enemyResult.events, [
      {
        message: WILD_ESCAPE_FAILURE_MESSAGE,
        sound: 'denied',
      },
    ]);
    this.cannotRun();
  }

  /** Whoever is out for you turns round, comes at you and goes over your head (`feel/runsForIt.ts`). */
  private runForIt(lasts: number, at: (ms: number, room: Room) => Running): void {
    if (!RUNS_FOR_IT || prefersReducedMotion()) {
      return;
    }
    this.stillToJump = lasts === AWAY_MS;
    for (const ref of this.standing('player')) {
      let jumped = false;
      this.goAlong(ref, lasts, (ms, room) => {
        if (!jumped && lasts === AWAY_MS && ms >= JUMPS_MS) {
          jumped = true;
          this.stillToJump = false;
          audioManager.play('ledgeHop');
          // Its plate goes with it, back the way it came.
          const plate = this.plateFor(ref);
          if (plate) {
            this.tweens.add({ targets: plate.container, x: FAINT_PLATE_SLIDE, alpha: 0, duration: 260, ease: 'Quad.in' });
          }
        }
        return at(ms, room);
      }, (sprite) => sprite.setVisible(false));
    }
  }

  /** It turns round to go, and the one it is running from is there first. */
  private cannotRun(): void {
    if (!RUNS_FOR_IT || prefersReducedMotion()) {
      return;
    }
    const over = [
      ...this.standing('player').map((ref) => this.goAlong(ref, CAUGHT_MS, caughtAt)),
      ...this.standing('enemy').slice(0, 1).map((ref) => this.goAlong(ref, CAUGHT_MS, cutsOffAt)),
    ];
    this.turnBack = () => {
      this.turnBack = undefined;
      over.forEach((end) => end());
    };
  }

  /** The slots on a side with somebody still seen standing in them. */
  private standing(side: BattleSide): readonly SlotRef[] {
    return slotsOf(this.state, side).filter((ref) => (this.displayedHp.get(plateKey(ref.side, ref.slot)) ?? 0) > 0);
  }

  /** One of them off its spot for `lasts`, facing you while it says so, and `then` back on it, or gone. Gives how to have it over with. */
  private goAlong(ref: SlotRef, lasts: number, at: (ms: number, room: Room) => Running, gone?: (sprite: Phaser.GameObjects.Image) => void): () => void {
    const key = plateKey(ref.side, ref.slot);
    const pokemon = this.displayed.get(key);
    const front = pokemon ? this.frontTexture(pokemon.base.dexId, pokemon.shiny) : UNSEEN_TEXTURE;
    if (!pokemon || front === UNSEEN_TEXTURE) {
      return () => undefined;
    }
    const sprite = this.standOnSpot(ref);
    if (!sprite) {
      return () => undefined;
    }
    const { dexId } = pokemon.base;
    const spot = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
    const [away, { depth }] = [this.spriteTexture(ref.side, pokemon), sprite];
    const [seat, turned] = [this.seatedY(ref), seatedSpriteY(spot, 'enemy', dexId)];
    const [under, , , over] = BATTLE_PIC_COORDS[dexId] ?? [0, 0, 0, 0];
    const room: Room = { fills: (spot.ground - 3) / ((sprite.height - under - over) * spot.scale), sky: battleCompositionOffset(this.screenSize).y };
    this.ballTrip(
      ref,
      lasts,
      (ms) => {
        const now = at(ms, room);
        const near = spot.scale * now.near;
        sprite
          // A second one takes over from a first, which leaves it unseen.
          .setVisible(true)
          .setTexture(now.facing ? front : away)
          .setScale(near * now.wide, near * now.tall)
          .setPosition(Math.round(spot.x + now.x), Math.round(spot.ground - now.up - (spot.ground - (now.facing ? turned : seat)) * now.near * now.tall))
          // Over the plates, once it has left its place, and never over the box.
          .setDepth(now.near > (ref.side === 'player' ? 1.6 : 1.1) ? 7 : depth);
      },
      () => {
        sprite.setTexture(away).setScale(spot.scale).setPosition(spot.x, seat).setDepth(depth);
        gone?.(sprite);
      },
    );
    return () => this.ballTrips?.get(key)?.();
  }

  /**
   * One of the player's Pokemon has picked a move.
   *
   * In a single battle this is the whole turn and it resolves at once. In a
   * double it is half of one: the move may need an aim, and the other slot has
   * still to be asked, so the choice is put on `pendingChoices` and the turn
   * only runs once every slot has answered.
   */
  private chooseMove(moveIndex: number): void {
    const chooser = this.chooser();
    const move = chooser?.moves[moveIndex];
    if (!chooser || !move) {
      return;
    }
    // A move with no PP left is refused as it is chosen, as FireRed refuses it
    // in the move list (`sText_NoPPLeft`), and nothing is booked: refused only
    // once the turn was being played, a double battle had already made the
    // other Pokemon's switch and spent its item for nothing.
    if (move.pp <= 0) {
      this.mode = 'events';
      this.commandContainer.setVisible(false);
      audioManager.play('denied');
      this.dialog.showMessage(eventToMessage({ type: 'no-pp', user: 'player', move: move.base.name }));
      return;
    }
    // A move that lands on one foe, with two foes standing, is the one case
    // there is anything to ask.
    if (move.base.target === MoveTarget.Foe && this.aimableTargets().length > 1) {
      this.aimingMoveIndex = moveIndex;
      this.mode = 'target';
      this.selectedCommand = Math.min(this.choosingSlot, this.aimableTargets().length - 1);
      this.showCommands();
      return;
    }
    this.recordChoice({ slot: this.choosingSlot, moveIndex });
  }

  /** The answer to the aim question, which completes this slot's choice. */
  private aimAt(targetIndex: number): void {
    const target = this.aimableTargets()[targetIndex];
    if (!target) {
      return;
    }
    this.recordChoice({ slot: this.choosingSlot, moveIndex: this.aimingMoveIndex, target });
  }

  /**
   * Books one slot's action and either asks the next slot or takes the turn.
   */
  private recordChoice(choice: PlayerMoveChoice): void {
    this.pendingChoices = [
      ...this.pendingChoices.filter((existing) => (existing.slot ?? 0) !== (choice.slot ?? 0)),
      choice,
    ];
    this.askNextOrTakeTurn();
  }

  /** The slots this turn already has an answer from: a move, an item given, or a switch. */
  private answeredSlots(): Set<number> {
    return new Set([
      ...this.pendingChoices.map((choice) => choice.slot ?? 0),
      ...(this.itemSlotsThisTurn ?? []),
      ...(this.switchesThisTurn?.keys() ?? []),
    ]);
  }

  /**
   * Asks the next of the player's Pokemon what it will do - its own FIGHT,
   * POKéMON and ITEM, as FireRed asks "What will RATTATA do?" after PIKACHU has
   * answered - or plays the turn once every one of them has answered.
   */
  private askNextOrTakeTurn(): void {
    const answered = this.answeredSlots();
    const next = this.choosingSlots().find((ref) => !answered.has(ref.slot));
    if (!next) {
      this.takeTurn();
      return;
    }
    this.choosingSlot = next.slot;
    this.mode = 'main';
    this.selectedCommand = this.restingMainCommand();
    this.showCommands();
  }

  /**
   * A new turn's first menu: whoever is locked into a two-turn move is booked
   * for it, since there is nothing to ask it, and the first of the others is asked.
   */
  private openTurnCommands(): void {
    this.clearBookings();
    this.pendingChoices = this.lockedChoices();
    const answered = this.answeredSlots();
    this.choosingSlot = this.choosingSlots().find((ref) => !answered.has(ref.slot))?.slot ?? 0;
    this.mode = 'main';
    this.selectedCommand = this.restingMainCommand();
    this.commandsBackAt = this.time.now;
    this.showCommands();
  }

  /** Forgets everything booked for the turn - it has been played, or a new one starts. */
  private clearBookings(): void {
    this.pendingChoices = [];
    this.struggleLines = new Map();
    this.itemSlotsThisTurn = new Set();
    this.itemLinesThisTurn = new Map();
    this.switchesThisTurn = new Map();
    this.choosingSlot = 0;
  }

  /**
   * B on a double battle's second menu: the first Pokemon is asked again, and
   * whatever it had chosen is taken back - its move or its switch. An item is
   * spent the moment it is given, so a slot that gave one has nothing to take
   * back, and a slot locked into a two-turn move was never asked. Answers
   * whether there was anything to go back to.
   */
  private reaskEarlierSlot(): boolean {
    const earlier = this.choosingSlots()
      .filter((ref) => ref.slot < this.choosingSlot && lockedMove(this.state, 'player', ref.slot) === null)
      .at(-1);
    if (!earlier || this.itemSlotsThisTurn.has(earlier.slot)) {
      return false;
    }
    const wasSwitch = this.switchesThisTurn.has(earlier.slot);
    this.switchesThisTurn.delete(earlier.slot);
    this.struggleLines.delete(earlier.slot);
    this.pendingChoices = this.pendingChoices.filter((choice) => (choice.slot ?? 0) !== earlier.slot);
    this.choosingSlot = earlier.slot;
    this.mode = 'main';
    this.selectedCommand = Math.max(
      0,
      this.mainActions().findIndex((action) => action.type === (wasSwitch ? 'choose-pokemon' : 'choose-fight')),
    );
    this.showCommands();
    return true;
  }

  /**
   * A Pokemon with no PP left in any move is not shown a list it cannot use:
   * FIGHT says "X has no moves left!" and books Struggle, as FireRed does
   * (`BattleScript_NoMovesLeft`). The line leads the turn it starts.
   *
   * So is one of the player's that knows no move at all - an Abra, whose
   * Teleport is a move the engine leaves out (`docs/pokemon/roster.md`) - or
   * a prize Abra alone in an authored fight had no button that moved it on.
   * A wild one that knows nothing only stands there, a free catch, as a cocoon is.
   */
  private struggleIfStuck(): boolean {
    const chooser = this.chooser();
    const nothingToChoose = chooser !== null && (chooser.moves.length === 0 || mustStruggle(chooser));
    if (!chooser || lockedMove(this.state, 'player', this.choosingSlot) !== null || !nothingToChoose) {
      return false;
    }
    this.struggleLines.set(this.choosingSlot, `${chooser.pokemon.name.toUpperCase()} has no moves left!`);
    this.recordChoice({ slot: this.choosingSlot, moveIndex: STRUGGLE_MOVE_INDEX });
    return true;
  }

  /** The move the choosing Pokemon last used this battle, else its first. */
  private rememberedMove(): number {
    const chooser = this.chooser();
    return chooser ? (this.lastMoveOf.get(chooser.pokemon) ?? 0) : 0;
  }

  /**
   * Plays a turn of moves and nothing else: every slot locked into a two-turn
   * move, or - a number - the lead's move in a single battle.
   */
  private useMove(choice: number | readonly PlayerMoveChoice[]): void {
    this.clearBookings();
    this.pendingChoices = typeof choice === 'number' ? [{ slot: 0, moveIndex: choice }] : [...choice];
    this.takeTurn();
  }

  /**
   * Every one of the player's Pokemon has answered, so the turn is played.
   *
   * Slot by slot first: an item given is read where its slot comes, and a
   * switch is made, before any move - FireRed puts every switch and item ahead
   * of the moves (`SetActionsAndBattlersTurnOrder`), so a foe aiming at the
   * slot hits whoever came in. Then the moves, everybody's, by priority and
   * Speed (`resolveTurn`); or, when nobody chose one, the other side's turn alone.
   */
  private takeTurn(): void {
    const leading: StagedNote[] = [];
    const arrivals: BattleEvent[] = [];
    for (const ref of slotsOf(this.state, 'player')) {
      const itemLine = this.itemLinesThisTurn.get(ref.slot);
      if (itemLine) {
        leading.push(itemLine);
      }
      const incoming = this.switchesThisTurn.get(ref.slot);
      if (incoming) {
        const swap = this.sendIntoSlot(incoming, ref, true);
        leading.push(...swap.lines);
        arrivals.push(...swap.events);
      }
    }
    leading.push(...this.struggleLines.values());
    const choices = this.pendingChoices;
    const spentOnMoves = choices.length > 0;
    this.clearBookings();
    const previousState = this.state;
    const result = spentOnMoves
      ? resolveTurn(this.state, choices, () => Math.random())
      : resolveEnemyTurn(this.state, () => Math.random());
    if (spentOnMoves && result.events.length === 0 && leading.length === 0) {
      return;
    }
    this.state = result.state;
    this.persistActivePokemonHp();
    this.noteWhoFacesWhom();
    this.refreshStatusLabels();
    const events = [...arrivals, ...result.events];
    // A foe can fall on a turn spent on the bag or a switch - to its own poison
    // or recoil - and it pays as it would on any other turn.
    const rewardMessages = this.awardTrainerDefeatExperience(previousState, events);
    // And again with the experience the turn paid, which is paid after it is resolved.
    this.writeFight();
    this.prepareForcedReplacement();
    this.mode = 'events';
    this.commandContainer.setVisible(false);
    const hurt = spentOnMoves ? this.itemLesson() : [];
    this.showCombatEvents(
      events,
      leading,
      // The arrow is on HEAL the turn OAK has just said HEAL.
      spentOnMoves ? [...hurt, ...this.catchLessonLine(hurt.length === 0)] : [],
      rewardMessages,
    );
  }

  /**
   * Puts `pokemon` into a slot now, and says so: "X, come back!" for whoever
   * was standing there (not for one that fainted), then "Go! Y!". The slot is
   * redrawn as each line is read, not before - the one going back fades as it
   * is called back, and the newcomer lands, plate and all, on "Go!" - so the
   * screen never shows the Pokemon a line has not named yet.
   */
  private sendIntoSlot(
    pokemon: PokemonInstance,
    ref: SlotRef,
    calledBack: boolean,
  ): { readonly lines: StagedNote[]; readonly events: readonly BattleEvent[] } {
    const outgoing = unitAt(this.state, ref);
    // What the one going back is carrying - its HP, PP and status - goes with
    // it into its ball.
    this.persistActivePokemonHp();
    const switched = replacePlayerPokemon(this.state, pokemon, ref.slot);
    this.state = switched.state;
    this.noteWhoFacesWhom();
    const arrived = unitAt(this.state, ref);
    const lines: StagedNote[] = [];
    if (calledBack && outgoing && outgoing.currentHp > 0) {
      lines.push({ message: withdrawLine(outgoing.pokemon.name), onShow: () => this.withdrawFromSlot(ref) });
    }
    lines.push({
      message: sendOutLine([pokemon.name]),
      sound: 'sendOut',
      cries: [{ name: 'cry', species: pokemon.base.dexId }],
      onShow: () => {
        if (arrived) {
          this.landInSlot(ref, arrived);
          this.comeOut(ref);
        }
      },
    });
    return { lines, events: switched.events };
  }

  /** The Pokemon called back goes into its ball: its picture and its plate leave the field. */
  private withdrawFromSlot(ref: SlotRef): void {
    this.plateFor(ref)?.container.setVisible(false);
    const sprite = this.standOnSpot(ref);
    if (!sprite) {
      return;
    }
    // FireRed draws the one going back red as it shrinks into the ball.
    sprite.setTintFill(WITHDRAW_TINT);
    if (SEND_OUT && !prefersReducedMotion()) {
      this.intoBall(ref, sprite);
      return;
    }
    this.tweens.add({ targets: sprite, alpha: 0, duration: WITHDRAW_MS, ease: 'Quad.in' });
  }

  /**
   * The ITEM lesson, once, on the first turn that hurt - a turn of moves, or
   * one spent on a ball that broke open (`throwBall`): in the teaching fight,
   * and in any fight of a first-contract raid that has not yet heard it
   * (`owesItemLesson`), because the teaching fight can be left unhurt.
   */
  private itemLesson(): string[] {
    if (this.itemLessonGiven || !(this.teachingBattle || owesItemLesson(this.runSession))) {
      return [];
    }
    const lead = this.state.player;
    const line = itemLessonMessage({
      currentHp: lead.currentHp,
      maxHp: lead.pokemon.maxHp,
      fightGoesOn: this.state.outcome === 'active',
      medicine: usableBattleItems(this.bag)[0]?.displayName,
      healOnTheMenu: this.mainCommandLabels().includes(HEAL_COMMAND),
    });
    if (!line) {
      return [];
    }
    this.itemLessonGiven = true;
    if (this.runSession) {
      this.runSession.itemLessonSaid = true;
    }
    // The menu comes back on the command the line names - HEAL in a wild
    // fight, ITEM in a hunter's - as the catch's comes back on BALL. On FIGHT,
    // a newcomer pressing only OK never drank a Potion: Oak said "Hurt? HEAL
    // gives it a POTION!" at 3 of 18 HP, the next OK scratched, and BLUE's
    // EEVEE ended the first raid 28 seconds in with three Potions unopened
    // (the launch rounds, 11 Dec 2026). Drunk, the cursor is back on FIGHT
    // (`useItem`), so the same player attacks again.
    const actions = this.mainActions();
    const heal = actions.findIndex((action) => action.type === 'quick-heal');
    const named = heal >= 0 ? heal : actions.findIndex((action) => action.type === 'choose-item');
    if (named >= 0) {
      this.lastMainCommand = named;
    }
    return [line];
  }

  /** Every turn after OAK has said BALL, whatever was pressed last: one more FIGHT and the next SPACE knocked it out. */
  private restOnBall(): void {
    const ball = this.mainActions().findIndex((action) => action.type === 'choose-ball');
    if (ball >= 0) {
      this.lastMainCommand = ball;
    }
  }

  /** The first raid's catch: "BALL it now! It may break free.", once, the turn it drops to two thirds (`catchLessonMessage`), and again each time it hangs on. */
  private catchLessonLine(arrowIsFree = true): string[] {
    if (this.catchLesson === null) {
      return [];
    }
    const foe = this.state.enemy;
    // Said once, and again each time one hangs on.
    if (this.catchLesson === 'said' && !(this.foeHangsOn && foe.currentHp === 1)) {
      if (arrowIsFree) {
        this.restOnBall();
      }
      return [];
    }
    const line = catchLessonMessage({
      enemyHp: foe.currentHp,
      enemyMaxHp: foe.pokemon.maxHp,
      fightGoesOn: this.state.outcome === 'active',
      ballInPack: carriedBalls(this.bag).length > 0,
      holds: this.outForAPidgey(),
    });
    if (!line) {
      return [];
    }
    this.catchLesson = 'said';
    // The menu comes back on BALL, the command the line names, as the low-HP
    // hint brings it back on ITEM: on FIGHT, a newcomer pressing only OK
    // knocked out the bird they had just been told to keep (the critic's
    // second pass, 25 Nov 2026).
    this.restOnBall();
    return [line];
  }

  /**
   * BALL always opens the list of balls carried, even when only one kind is
   * left, because the ball thrown is the player's decision and the command
   * must always do the same thing. It used to throw at once with one kind
   * carried: after the last Poke Ball was spent, the next BALL threw a Great
   * Ball nobody chose, on a screen that had opened a list for the same press a
   * moment before (Olly, 25 Nov 2026).
   *
   * Only the refusals skip the list - a trainer's Pokemon, a legend that can
   * still fight, no ball at all - because they spend nothing.
   */
  private showBallSelection(): void {
    const balls = carriedBalls(this.bag);
    // A legend's one throw always opens the list, so the chance of each ball is
    // read before the only throw there will be is spent.
    // While it can still fight there is no list to read: no ball is going near
    // it, and a chance printed beside one would be a promise the throw breaks.
    const oneThrow = this.legendThrow === 'offered' && balls.length > 0;
    if (!oneThrow && (this.trainer || balls.length === 0 || this.legendThrow === 'fighting')) {
      this.throwBall(0);
      return;
    }
    this.mode = 'balls';
    this.ballsOpenedAt = this.time.now;
    // The one throw is the one to spend the best ball on, so the list opens on
    // it; a press made straight through used to throw the Poke Ball at 1%.
    // Otherwise it opens on the ball last chosen, and on the first (weakest)
    // the first time, so it never offers a better ball than the player picked.
    const last = balls.findIndex((ball) => ball.id === this.lastBallId);
    this.selectedCommand = oneThrow ? bestBallIndex(balls) : Math.max(0, last);
    this.showCommands();
  }

  /**
   * "Let ZAPDOS go?", on NO. `from` is the list the question was asked over,
   * which NO goes back to as it was left.
   */
  private askToLetLegendGo(from: 'balls' | 'make-room'): void {
    this.letGoFrom = from;
    this.letGoCursor = this.selectedCommand;
    this.mode = 'let-go';
    this.selectedCommand = LET_GO_DECLINE;
    this.showCommands();
  }

  /** YES lets the legend go, spending nothing; NO goes back to the list it was asked over. */
  private answerLetGo(lettingGo: boolean): void {
    if (lettingGo) {
      this.heldBallId = undefined;
      this.pendingMakeRoom = false;
      this.legendGetsAway([]);
      return;
    }
    this.mode = this.letGoFrom;
    this.selectedCommand = this.letGoCursor;
    this.showCommands();
  }

  private throwBall(ballIndex: number): void {
    if (this.trainer) {
      this.mode = 'events';
      this.commandContainer.setVisible(false);
      audioManager.play('denied');
      this.dialog.showMessage("You can't catch a trainer's POKéMON!");
      return;
    }
    // A legend is not caught while it can fight. Nothing is spent and no turn
    // is taken, exactly as the trainer's refusal above.
    if (this.legendThrow === 'fighting') {
      this.mode = 'events';
      this.commandContainer.setVisible(false);
      audioManager.play('denied');
      this.dialog.showMessage(legendTooStrongLine(this.state.enemy.pokemon.name));
      return;
    }
    // No ball is the first answer, before the pack's room: asked the other way
    // round, a full pack with no ball in it invited the player to put Potions
    // down for "the ball that follows", lost them for good, and then said
    // there was no ball to throw.
    if (!carriedBalls(this.bag)[ballIndex]) {
      this.mode = 'events';
      this.commandContainer.setVisible(false);
      audioManager.play('denied');
      if (this.legendThrow === 'offered') {
        this.legendGetsAway([NO_BALLS_MESSAGE]);
        return;
      }
      this.dialog.showMessage(NO_BALLS_MESSAGE);
      return;
    }
    this.lastBallId = carriedBalls(this.bag)[ballIndex].id;
    // Asked before the ball is spent, and before the roll: a Pokemon that will
    // not fit in the pack must be refused out loud rather than caught and then
    // quietly dropped, and finding out should not cost a ball - whichever ball
    // was chosen.
    //
    // The refusal is also the doorway. It used to say "drop something from your
    // BAG first", which a battle has no door to: the only obedient move was to
    // flee, and fleeing loses the Pokemon the refusal was about. Now the ball is
    // held and the panel asks what to put down, so the answer is here.
    // Only the arrangement in the way is not "no room": the pack re-packs
    // itself and the ball is thrown, because a refusal a player cannot act on
    // from inside a fight is the whole fault this screen exists to answer.
    const held = carriedBalls(this.bag)[ballIndex]?.id;
    if (!this.firstCatchFits() && !packHasRoomOnceThrown(this.bag, this.state.enemy.pokemon, held) && !clearPackRoomForPokemon(this.bag, this.state.enemy.pokemon).fits) {
      // With things to put down that would never be enough, none is offered.
      if (this.makeRoomChoices(held).length > 0 && !packCouldEverHoldPokemon(this.bag, this.state.enemy.pokemon, this.keptForSomebody())) {
        // Said once, and the ball kept.
        this.mode = 'events';
        this.commandContainer.setVisible(false);
        audioManager.play('denied');
        if (this.legendThrow === 'offered') {
          this.legendGetsAway([packNeverFitsPokemonLine(this.state.enemy.pokemon)]);
          return;
        }
        this.dialog.showMessage(packNeverFitsPokemonLine(this.state.enemy.pokemon));
        return;
      }
      const choices = this.makeRoomChoices(held);
      this.mode = 'events';
      this.commandContainer.setVisible(false);
      audioManager.play('denied');
      this.heldBallId = choices.length > 0 ? carriedBalls(this.bag)[ballIndex]?.id : undefined;
      this.pendingMakeRoom = choices.length > 0;
      this.makeRoomPage = 0;
      this.dialog.showMessage(
        choices.length > 0
          ? PACK_FULL_LINE
          : `${packFullForPokemonLine(this.state.enemy.pokemon, this.bag)} ${NOTHING_TO_DROP_MESSAGE}`,
      );
      return;
    }
    const ball = carriedBalls(this.bag)[ballIndex];
    if (!ball || !this.bag.remove(ball.id, 1)) {
      this.mode = 'events';
      this.commandContainer.setVisible(false);
      audioManager.play('denied');
      this.dialog.showMessage(NO_BALLS_MESSAGE);
      return;
    }
    // The room the ball leaves is the room a catch may need: seat it now.
    clearPackRoomForPokemon(this.bag, this.state.enemy.pokemon);

    this.thrownBallId = ball.id;
    if (this.legendThrow === 'offered') {
      this.throwAtBeatenLegend(ball);
      return;
    }
    const result = resolveCatchAttempt(
      this.state,
      () => Math.random(),
      this.ballModifierFor(ball),
      ball.displayName,
    );
    this.state = result.state;
    let events = result.events;
    if (this.state.outcome === 'caught') {
      this.storeCaughtPokemon();
    } else {
      const enemyResult = resolveEnemyTurn(this.state, () => Math.random());
      this.state = enemyResult.state;
      events = [...events, ...enemyResult.events];
    }
    this.persistActivePokemonHp();
    this.refreshStatusLabels();
    this.prepareForcedReplacement();
    this.mode = 'events';
    this.commandContainer.setVisible(false);
    // A ball that broke open is a turn that hurt as any other, so Oak's HEAL
    // is owed after it too (`itemLesson` says nothing of a catch or a faint).
    // Said only after a turn of moves, a newcomer who threw before fighting
    // took the first PIDGEY's TACKLE three throws running - 18, 11, 8, 5 - with
    // nothing said, attacked, and heard it at 2 of 18, one critical hit from
    // losing the first raid in its catch lesson with three Potions unopened
    // (the launch rounds, 11 Dec 2026).
    this.showCombatEvents(events, [], this.itemLesson());
  }

  /**
   * The one throw at a beaten legend: FireRed's own catch, rolled against a
   * Pokemon with no HP left - the best the formula gives that ball, and still
   * catch rate 3. Caught, it is the catch any wild Pokemon is. Missed, it gets
   * up and goes, and the fight is over: there is no turn after it to take.
   */
  private throwAtBeatenLegend(ball: ItemDefinition): void {
    const modifier = this.ballModifierFor(ball);
    this.legendThrow = 'thrown';
    const result = resolveCatchAttempt(
      // The fight is won; the throw is asked of it as though it were still on.
      { ...this.state, outcome: 'active' },
      () => Math.random(),
      modifier,
      ball.displayName,
    );
    this.mode = 'events';
    this.commandContainer.setVisible(false);
    if (result.state.outcome === 'caught') {
      this.state = result.state;
      this.storeCaughtPokemon();
      this.showCombatEvents(result.events);
      return;
    }
    // The one throw is spent, and the legend is gone: written down now, as the
    // world the fight hands back to, so a reload is not a second throw.
    this.writeFightOver();
    new SaveManager().recordLegendMiss(this.state.enemy.pokemon.base.dexId);
    this.showCombatEvents(result.events, [], [this.legendFleesNote(), { message: legendWornLine(this.state.enemy.pokemon.name) }]);
  }

  /** A ball's modifier: what it is, how worn down a beaten legend is at its one throw (`legendWear`), and enough to hold whatever it is thrown at on MISSION 1. */
  private ballModifierFor(ball: ItemDefinition): number {
    const helped = this.outForAPidgey() ? BALL_THAT_HOLDS : 1;
    return ballModifierOf(ball) * helped * (this.legendThrow === 'offered' ? legendWear(this.legendMisses) : 1);
  }

  /** Whether this fight is MISSION 1's (`RunPlan.pidgeyMission`), which cannot be lost: the ball holds, and the partner stays up. */
  private outForAPidgey(): boolean {
    return this.runSession?.plan?.pidgeyMission === true;
  }

  /**
   * What ends a legend's fight without a catch: whatever went wrong, then
   * FireRed's own line for a Pokemon that left, and the way back to the world.
   */
  private legendGetsAway(before: readonly string[]): void {
    this.legendThrow = 'thrown';
    this.mode = 'events';
    this.commandContainer.setVisible(false);
    this.writeFightOver();
    this.showCombatEvents([], before, [this.legendFleesNote()]);
  }

  private legendFleesNote(): StagedNote {
    return {
      message: legendFledLine(this.state.enemy.pokemon.name),
      onShow: () => {
        const sprite = this.standOnSpot(slotRef('enemy', 0));
        if (sprite) {
          this.tweens.add({ targets: sprite, y: sprite.y - FAINT_DROP, alpha: 0, duration: 500, ease: 'Quad.in' });
        }
      },
    };
  }

  /**
   * The legend is beaten: it is stood back up on its spot, too weak to get
   * away, and the ball list is opened on the one throw there will be.
   */
  private offerLegendThrow(): void {
    this.legendThrow = 'offered';
    this.mode = 'events';
    this.commandContainer.setVisible(false);
    this.showCombatEvents(
      [],
      [
        {
          message: legendOneThrowLine(this.state.enemy.pokemon.name),
          // Taken up after a reload it had not been drawn at all (`create`, a
          // fight already won), and the throw was made at empty grass.
          onShow: () => this.standOnSpot(slotRef('enemy', 0))?.setVisible(true),
        },
      ],
    );
  }

  /**
   * A guard beaten or caught has let the player by for the raid; one fled from
   * is still sat where it was (`world/guards.ts`). Once a fight: a catch
   * settles it as the catch is written down, and the way back finds it done.
   */
  private settleGuard(): void {
    const session = this.runSession;
    const guard = this.guardId;
    const won = this.state.outcome === 'victory' || this.state.outcome === 'caught';
    // A standing Pokemon beaten or caught is gone for the raid as a guard is;
    // run from, it stays (`world/fledPursuit.ts`).
    const standing = this.standingId;
    if (standing && session && won && !session.pokemonMet?.includes(standing)) {
      (session.pokemonMet ??= []).push(standing);
    }
    if (guard === null || !session || !won) {
      return;
    }
    if (session.pokemonMet?.includes(guard)) {
      return;
    }
    (session.pokemonMet ??= []).push(guard);
    session.guardBeaten = guard;
    if (this.state.outcome === 'caught') {
      session.guardCaught = true;
    }
  }

  /**
   * How the first raid's catch fight ended, for Oak on the way back
   * (`WorldScene.sayFirstCatchOutcome`): knocked out, or left standing by a
   * player who ran. A fight run from ends as it stood, so only a win is the
   * Pidgey fainting.
   */
  private noteFirstCatchFight(): void {
    const first = this.runSession?.firstCatch;
    if (this.catchLesson !== null && first && !first.answered) {
      first.knockedOut = this.state.outcome === 'victory';
    }
  }

  /** Whether a catch made now is a save's very first, which always fits, however full the pack is (`world/firstCatch.ts`). */
  private firstCatchFits(): boolean {
    return this.runSession !== undefined && firstCatchWalks(this.runSession.plan, this.runSession.manager.snapshot());
  }

  private storeCaughtPokemon(): void {
    const caughtPokemon = this.state.enemy.pokemon;
    // A Pokemon in a ball is never one that fainted. Only a beaten legend's one
    // throw is rolled at no HP (`throwAtBeatenLegend`), and it was too weak to
    // get away, not out: it comes away hanging on, as FireRed never hands over
    // a catch that cannot stand.
    caughtPokemon.currentHp = Math.max(1, this.state.enemy.currentHp);
    caughtPokemon.primaryStatus = this.state.enemy.primaryStatus;
    const walks = this.firstCatchFits() && !packHasRoomForPokemon(this.bag, caughtPokemon);
    this.runSession?.manager.registerCaughtPokemon(caughtPokemon, walks);
    // A catch is cargo whether it walks in the party or rides in the raid's
    // stash - neither was deployed - so the squares are charged either way,
    // and the world shows it going into the pack. All but a save's first, which
    // a full pack never turns away.
    if (this.runSession && !walks) {
      const before = this.bag.layout();
      syncPackCargo(this.bag, this.runSession.manager.snapshot());
      this.packedCatch = {
        speciesId: caughtPokemon.base.id,
        name: caughtPokemon.name.toUpperCase(),
        fillBefore: packFill(before.cellsUsed, before.cellsTotal),
      };
    }
    if (this.party.pokemon.length < PARTY_LIMIT) {
      this.party.addPokemon(caughtPokemon);
    } else {
      this.caughtPokemonStash.push(caughtPokemon);
    }
    // A guard caught is gone from its hoard before the catch is written down:
    // marked only on the way back, a reload in between put the same guard
    // back on its hoard, its catch already in the team (the reload hunt, 3 Dec 2026).
    this.settleGuard();
    // Caught is caught: a reload from here is the world with it in the party.
    this.writeFightOver();
  }

  private showPartySelection(forcedReplacement: boolean): void {
    this.mode = 'party';
    this.forcedReplacement = forcedReplacement;
    this.pendingItem = undefined;
    this.partyMessage = '';
    // A forced replacement opens on the first Pokemon that can be sent in, as
    // FireRed's does: opened on the one that just fainted, the key the player
    // was already pressing through the faint lines was answered with a refusal
    // (playtest 45).
    // A switch opens on the Pokemon being asked about, as FireRed's party menu
    // opens on the battler choosing: in a double battle the list is opened from
    // one of two menus, and the cursor says which one is going back.
    this.selectedCommand = forcedReplacement
      ? Math.max(0, this.firstSendableIndex())
      : Math.max(0, this.party.pokemon.indexOf(this.chooser()?.pokemon ?? this.state.player.pokemon));
    if (forcedReplacement) {
      this.replacementOpenedAt = this.time.now;
    }
    this.showCommands();
  }

  /** The first party Pokemon that is standing and not already on the field, or -1. */
  private firstSendableIndex(): number {
    const out = playerCombatants(this.state).map((combatant) => combatant.pokemon);
    return this.party.pokemon.findIndex((pokemon) => !pokemon.isFainted && !out.includes(pokemon));
  }

  /**
   * Opens the medicine pocket of the raid bag. An empty pocket says so rather
   * than opening on nothing, and costs no turn - nothing has been spent.
   */
  private showItemSelection(): void {
    if (battleItemCount(this.bag) === 0) {
      this.mode = 'events';
      this.commandContainer.setVisible(false);
      audioManager.play('denied');
      this.dialog.showMessage(NO_BATTLE_ITEMS_MESSAGE);
      return;
    }
    this.mode = 'items';
    this.pendingItem = undefined;
    this.selectedCommand = 0;
    this.showCommands();
  }

  private selectItem(itemIndex: number): void {
    const item = usableBattleItems(this.bag)[itemIndex];
    if (!item) {
      return;
    }
    this.pendingItem = item;
    this.mode = 'party';
    this.forcedReplacement = false;
    this.partyMessage = '';
    // On the Pokemon fighting now, as FireRed's list (whose first slot is
    // always the one out) opens: opened on the fainted lead, the first press
    // was answered with "cannot revive" (playtest 42).
    this.selectedCommand = this.firstMedicineTargetIndex();
    this.showCommands();
  }

  /** The first Pokemon standing on the field, else the first standing at all, else the first. */
  private firstMedicineTargetIndex(): number {
    const standing = playerCombatants(this.state)
      .filter((combatant) => combatant.currentHp > 0)
      .map((combatant) => combatant.pokemon);
    const onField = this.party.pokemon.findIndex((pokemon) => standing.includes(pokemon));
    if (onField >= 0) {
      return onField;
    }
    return Math.max(0, this.party.pokemon.findIndex((pokemon) => !pokemon.isFainted));
  }

  /**
   * Spends one medicine out of the raid bag on one party Pokemon.
   *
   * The turn is the price, so the enemy moves straight afterwards - but only
   * when the item actually did something. A refused use (full HP, nothing to
   * cure, a fainted Pokemon medicine cannot revive) says why and leaves the
   * player still choosing, because charging a turn for a message would make
   * reading the pocket more dangerous than not carrying one.
   */
  private useItem(partyIndex: number): void {
    const item = this.pendingItem;
    const target = this.party.pokemon[partyIndex];
    if (!item || !target) {
      return;
    }
    if (this.bag.count(item.id) <= 0) {
      this.showPartyMessage(`No ${item.displayName.toUpperCase()} left!`);
      return;
    }

    const use = applyBattleItem(this.state, item, target);
    if (!use.used) {
      this.showPartyMessage(use.message);
      return;
    }

    this.bag.remove(item.id, 1);
    this.pendingItem = undefined;
    // The medicine hint put the menu on ITEM for this one drink; the turns
    // after it come back on FIGHT. Remembering ITEM, a player pressing only OK
    // drank the pack dry and never attacked again (overnight critic, 25 Nov
    // 2026, on a phone's one big button).
    this.rememberFight();
    this.state = use.state;
    this.persistActivePokemonHp();
    // Whichever slot the medicine was drunk in - the plate that has to move is
    // the one the Pokemon is standing on.
    const healedSlot = playerSlotOf(this.state, target);
    if (healedSlot) {
      const drunk = unitAt(this.state, healedSlot);
      const shown = this.displayedHp.get(plateKey(healedSlot.side, healedSlot.slot));
      if (HEALTH_BLOW && drunk && shown !== undefined) {
        // Filled in front of the player, as every other heal in a fight is.
        this.animateHpDelta(healedSlot, shown - drunk.currentHp);
      } else {
        this.refreshPlayerHpDisplay(healedSlot);
      }
    }
    this.refreshStatusLabels();
    // In a double battle the item is this slot's action, not the side's turn:
    // the other slot is still asked, and the turn is taken with this line first.
    this.itemSlotsThisTurn.add(this.choosingSlot);
    this.itemLinesThisTurn.set(this.choosingSlot, { message: use.message, sound: 'heal' });
    this.askNextOrTakeTurn();
  }

  /**
   * Puts a plate's HP bar back in step with the battle state after it moved
   * upwards. `animateHpDelta` only ever counts down, so healing needs this.
   */
  private refreshPlayerHpDisplay(ref: SlotRef = slotRef('player', 0)): void {
    const combatant = unitAt(this.state, ref);
    const plate = this.plateFor(ref);
    if (!combatant || !plate) {
      return;
    }
    this.displayedHp.set(plateKey(ref.side, ref.slot), combatant.currentHp);
    this.drawHpBar(
      plate.hpBar,
      plate.barX,
      plate.barY,
      combatant.currentHp / combatant.pokemon.maxHp,
      plate.barWidth,
    );
    plate.hpText?.setText(`${combatant.currentHp}/${combatant.pokemon.maxHp}`);
  }

  private switchPokemon(partyIndex: number): void {
    const pokemon = this.party.pokemon[partyIndex];
    if (!pokemon) {
      return;
    }
    // Already out means out in *either* slot: a double battle can otherwise be
    // asked to put the same Pokemon on the field twice.
    // Fainted is asked first: the Pokemon that just fell is still in its slot,
    // and "already in battle" is the wrong thing to say about it. Both lines
    // are FireRed's own (`gText_PkmnHasNoEnergy`, `gText_PkmnAlreadyInBattle`).
    if (pokemon.isFainted) {
      this.showPartyMessage(`${pokemon.name.toUpperCase()} has no energy left to battle!`);
      return;
    }
    if (playerCombatants(this.state).some((combatant) => combatant.pokemon === pokemon)) {
      this.showPartyMessage(`${pokemon.name.toUpperCase()} is already in battle!`);
      return;
    }

    // The other of a double battle's two has already been told to come out
    // this turn: FireRed's `gText_PkmnAlreadySelected`.
    if (!this.forcedReplacement && [...this.switchesThisTurn.values()].includes(pokemon)) {
      this.showPartyMessage(`${pokemon.name.toUpperCase()} has already been selected.`);
      return;
    }

    // A Pokemon just sent out is there to fight: the menu after it comes back
    // on FIGHT, whichever way it came in. Remembering SWITCH, a player who
    // swapped to Pikachu and pressed OK to attack opened the team again
    // (Olly, 26 Nov 2026, against the graveyard's Gastly).
    this.rememberFight();

    if (this.aboutToUseSwitching) {
      this.completeAboutToUseSwitch(pokemon);
      return;
    }

    if (this.forcedReplacement) {
      this.sendInReplacement(pokemon);
      return;
    }

    // A switch the player chose is the action of the Pokemon whose menu it was
    // chosen from, and is played when the turn is.
    this.switchesThisTurn.set(this.choosingSlot, pokemon);
    this.askNextOrTakeTurn();
  }

  /**
   * A Pokemon sent in because the last one fainted comes in free, as in
   * FireRed: the turn it fainted in is already over, and the next one starts
   * with both sides choosing. Running the foe's turn here gave it a free hit
   * on every replacement - the mirror of the trainer's free hit B1 removed
   * (playtest 20, N2). It goes into the slot that emptied.
   */
  private sendInReplacement(pokemon: PokemonInstance): void {
    const into = slotRef('player', this.replacementSlot);
    this.forcedReplacement = false;
    const swap = this.sendIntoSlot(pokemon, into, false);
    this.refreshStatusLabels();
    // A double battle can have emptied both slots; the other is asked next.
    this.prepareForcedReplacement();
    this.mode = 'events';
    this.commandContainer.setVisible(false);
    this.showCombatEvents(swap.events, swap.lines);
  }

  /**
   * Holds a trainer's next Pokemon at the door while the player is asked
   * whether to switch.
   *
   * The engine has already swapped the combatant in - that is what the
   * `enemy-sent-out` line at the head of the queue is about to announce - so
   * this is a pause in the reading rather than a change to the fight. Answering
   * either way puts the same line back up. Nothing is offered where there is
   * nothing to decide: a bench with nobody standing on it, a replacement the
   * player is already being forced to make, or a Pokemon this fight has already
   * asked about.
   */
  private offerAboutToUseSwitch(enemyName: string): boolean {
    if (!this.trainer || this.forcedReplacement || this.aboutToUseSwitching) {
      return false;
    }
    // Never in a double battle: the question is about a field with nothing on
    // it, and in a double the other slot is still standing there. There is also
    // no free turn to spend - the Pokemon the swap would be made against has
    // landed beside somebody who is already swinging.
    if (this.state.unitCount > 1) {
      return false;
    }
    if (this.state.player.currentHp === 0) {
      return false;
    }
    if (this.aboutToUseOffered.has(this.state.enemyPartyIndex)) {
      return false;
    }
    const hasBench = this.party.pokemon.some(
      (pokemon) => pokemon !== this.state.player.pokemon && !pokemon.isFainted,
    );
    if (!hasBench) {
      return false;
    }
    this.aboutToUseOffered.add(this.state.enemyPartyIndex);
    this.aboutToUse = enemyName;
    this.mode = 'about-to-use';
    this.selectedCommand = ABOUT_TO_USE_DECLINE;
    this.showCommands();
    return true;
  }

  /** YES opens the bench; NO simply carries on reading. */
  private answerAboutToUse(switching: boolean): void {
    if (switching) {
      this.aboutToUseSwitching = true;
      this.showPartySelection(false);
      return;
    }
    this.aboutToUse = null;
    this.resumeCombatMessages();
  }

  /**
   * The free switch. `switchPokemon` spends the enemy's turn on a swap, which
   * is the price of changing your mind in the middle of a fight; there is no
   * turn to spend here, because the Pokemon the swap is being made against has
   * not been sent out yet.
   */
  /**
   * The command the menu comes back on: the one last chosen, as FireRed's
   * does - unless its stack is spent, and then FIGHT. A newcomer's third ball
   * broke open on the first raid's Pidgey, the menu came back on BALL x0, and
   * every OK after it said there were no POKé BALLS in the pack and came back
   * to BALL x0 again: a player pressing only OK was in a loop with no way out
   * of it but the arrow keys nobody had told them of (the launch rounds,
   * 11 Dec 2026).
   */
  private restingMainCommand(): number {
    const label = this.mainCommandLabels()[this.lastMainCommand];
    if (label === undefined || !isEmptyStackLabel(label)) {
      return this.lastMainCommand;
    }
    return Math.max(0, this.mainActions().findIndex((action) => action.type === 'choose-fight'));
  }

  /**
   * The next time the command menu opens, it opens on FIGHT - or on BALL, once
   * Oak has said "BALL it now!" of the first raid's catch. On FIGHT after the
   * HEAL he had just asked for, a player pressing only OK knocked out the bird
   * he had told them to keep (a non-gamer's playtest, 22 Dec 2026).
   */
  private rememberFight(): void {
    const next = this.catchLesson === 'said' ? 'choose-ball' : 'choose-fight';
    const command = this.mainActions().findIndex((action) => action.type === next);
    if (command >= 0) {
      this.lastMainCommand = command;
    }
  }

  private completeAboutToUseSwitch(pokemon: PokemonInstance): void {
    this.aboutToUseSwitching = false;
    this.aboutToUse = null;
    const swap = this.sendIntoSlot(pokemon, slotRef('player', 0), true);
    // The Pokemon that knocked the last foe out goes back before the next one
    // lands, so this foe is faced by the newcomer alone - FireRed resets who
    // faces a foe to whoever is out when it is sent in.
    this.foesFacedBy.set(this.state.enemy.pokemon, new Set([pokemon]));
    this.pendingCombatMessages.unshift(
      ...swap.lines.map(stagedNote),
      // Whatever the arrival did - a status shed on the way out, an Intimidate
      // on the way in - is read after the two lines that name the swap.
      ...swap.events.map((event) => stagedNote(eventToMessage(event, this.foeWord()))),
    );
    this.resumeCombatMessages();
  }

  /**
   * "Give a nickname to the captured X?" - FireRed asks it once the catch has
   * been read, and so does this, once a fight.
   */
  private askForNickname(): void {
    this.nicknameAsked = true;
    this.mode = 'nickname';
    this.selectedCommand = NICKNAME_DECLINE;
    this.showCommands();
  }

  /**
   * YES opens the naming screen and NO leaves the catch its species name; either
   * way the fight is over once it is answered. The name is given to the very
   * Pokemon the catch put in the party or the raid's stash, so it is banked
   * with it and saved with it (`SavedPokemon.nickname`).
   */
  private answerNickname(naming: boolean): void {
    this.commandContainer.setVisible(false);
    const caught = this.state.enemy.pokemon;
    const answered = (): void => {
      this.nicknameAnswered = true;
      // The name, or that it wants none, is in the raid written down from here.
      this.writeFightOver();
    };
    if (!naming) {
      answered();
      this.nicknameRead();
      return;
    }
    this.mode = 'naming';
    const friend = this.turnsToBeNamed(caught);
    openNamingScreen(
      this,
      { pokemon: caught },
      (typed) => {
        caught.giveNickname(typed);
        if (this.packedCatch) {
          // Into the pack by the name it goes by now.
          this.packedCatch = { ...this.packedCatch, name: caught.name.toUpperCase() };
        }
        answered();
        if (friend && caught.nickname !== null) {
          this.lovesItsName(caught, friend);
          return;
        }
        this.nicknameRead();
      },
      friend && {
        box: () => this.panelOnScreen,
        letters: () => Number.parseInt(battleSpeech(this.speechStage).fontSize, 10),
        heard: (more) => {
          audioManager.play('select');
          friend.hears(more);
        },
      },
    );
  }

  /** The question has been answered, and with it the fight. */
  private nicknameRead(): void {
    this.mode = 'finished';
    this.returnToWorld();
  }

  /** The one that came over to your side, turned round to you to be named there; nobody where it never came. */
  private turnsToBeNamed(caught: PokemonInstance): JoinsYou | undefined {
    const front = this.frontTexture(caught.base.dexId, caught.shiny);
    if (!HEARS_ITS_NAME || !this.joinsYou || front === UNSEEN_TEXTURE) {
      return undefined;
    }
    this.joinsYou.listens(front, seatedSpriteY(combatantSpot('player', 0, 1, this.fieldRise), 'enemy', caught.base.dexId));
    // The box it was asked in, for the name to be typed in.
    this.commandContainer.removeAll(true);
    this.commandContainer.add(this.createPanelFrame());
    this.commandContainer.setVisible(true);
    return this.joinsYou;
  }

  /** It has a name: up in the box, and it jumps and calls. The picture goes dark on the second jump, or at a press. */
  private lovesItsName(caught: PokemonInstance, friend: JoinsYou): void {
    const said = battleSpeech(this.speechStage);
    this.commandContainer.add(this.add.text(said.x + (said.paddingHorizontal ?? said.padding), said.y + said.padding, `${caught.name.toUpperCase()}!`, { fontFamily: BATTLE_FONT, fontSize: said.fontSize, color: WINDOW_INK }));
    audioManager.play('cry', { species: caught.base.dexId });
    friend.lovesIt();
    this.lovingIt = prefersReducedMotion() ? 0 : LOVES_IT_MS;
  }

  /** Puts the panel back on the queue the question interrupted. */
  private resumeCombatMessages(): void {
    this.mode = 'events';
    this.commandContainer.setVisible(false);
    if (this.pendingCombatMessages.length === 0) {
      this.isPresentingCombatEvents = false;
      this.refreshStatusLabels();
      this.dialog.showMessages([]);
      return;
    }
    this.isPresentingCombatEvents = true;
    this.showNextCombatMessage();
  }

  /** Every line shown here is a refusal: already in battle, fainted, nothing to heal. */
  private showPartyMessage(message: string): void {
    audioManager.play('denied');
    this.partyMessage = message;
    this.showCommands();
  }

  private persistActivePokemonHp(): void {
    // Everything the player has on the field, because a double battle has two
    // of them and the one that was not acting still took the weather.
    playerCombatants(this.state).forEach(persistCombatantToPokemon);
    // Every resolved turn comes through here, before a line of it is shown:
    // written now, a turn seen going badly cannot be chosen again.
    this.writeFight();
  }

  /** Everybody on the other side as the last resolved turn left them, in the order the fight holds them. */
  private foesAsTheyStand(): FoeState[] {
    const onField = (pokemon: Pokemon): BattleCombatant | undefined =>
      slotsOf(this.state, 'enemy')
        .map((ref) => unitAt(this.state, ref))
        .find((combatant): combatant is BattleCombatant => combatant?.pokemon === pokemon);
    // The engine keeps a foe's HP on the field, never on the Pokemon. A
    // trainer sends its party out in order and never calls one back, so one
    // already sent out and no longer on the field is one that fell - often
    // in the same turn its replacement came out, so it is never seen down.
    return this.foesFought.map((pokemon, index) => {
      const field = onField(pokemon);
      if (field) {
        return foeStateOf(pokemon, field);
      }
      const fell = this.state.trainer !== undefined && index < this.state.enemySentOut;
      return fell ? { ...foeStateOf(pokemon, undefined), hp: 0, status: null, sleepTurns: 0 } : foeStateOf(pokemon, undefined);
    });
  }

  /**
   * Writes this fight down as it stands (`run/raidResume.ts`): the raid it is
   * part of, the fight as its payload named it, and the other side as the last
   * resolved turn left it. A fight that is over is not - its ending writes
   * the raid home or to the world - except one lost, which is written as lost,
   * because the turn that lost it must never be played again.
   */
  private writeFight(): void {
    if (!this.runSession?.raidId || this.exhibition || this.pendingResultScreen || this.isTransitioning || this.pendingBattleExit) {
      return;
    }
    // A catch, and a legend whose one throw is spent, are written as the world
    // they hand back to (`writeFightOver`). Written as a fight again, a legend
    // that had got away was at its ball list after a reload, to be thrown at
    // for as long as there were balls.
    if (this.state.outcome === 'caught' || this.legendThrow === 'thrown') {
      return;
    }
    const foes = this.foesAsTheyStand();
    const lead = this.party.pokemon.indexOf(this.state.player.pokemon);
    writeRaidResume(new SaveManager(), 'battle', { ...this.raidCarriageNow(), ...this.fight, ...this.prizeStillOwed() }, {
      foes,
      ...(lead > 0 ? { lead } : {}),
      ...(this.victoryRewardsGranted ? { rewarded: true } : {}),
      ...((this.evolutionsOwed ?? []).length > 0 ? { evolving: this.evolutionsOwed.map((pokemon) => this.party.pokemon.indexOf(pokemon)) } : {}),
      ...(this.state.outcome === 'active' ? { field: writeField(this.state, (side, pokemon) => this.whoIs(side, pokemon)) } : {}),
      ...(this.wildEscapeAttempts > 0 ? { getaways: this.wildEscapeAttempts } : {}),
      faced: this.foesFought.map((foe) =>
        [...(this.foesFacedBy.get(foe) ?? [])].map((pokemon) => this.party.pokemon.indexOf(pokemon)).filter((who) => who >= 0)),
    });
  }

  /** Where a Pokemon stands on its side of this fight's record: the party's order, or the foes' as the fight holds them. */
  private whoIs(side: BattleSide, pokemon: Pokemon): number {
    return (side === 'player' ? this.party.pokemon : this.foesFought).indexOf(pokemon);
  }

  /**
   * What the win is still to pay, or why it pays nothing. Left out of what was
   * written down, a page that went mid-fight took BROCK's 1,400 with it: the
   * fight was taken up and won, and paid nothing. Once paid it is owed no more,
   * so a reload after the win is never paid twice.
   */
  private prizeStillOwed(): Pick<BattleSceneData, 'prizeMoney' | 'prizePaidBefore'> {
    return {
      ...(this.prizeMoney > 0 ? { prizeMoney: this.prizeMoney } : {}),
      ...(this.prizePaidBefore ? { prizePaidBefore: true } : {}),
    };
  }

  /**
   * Writes the raid down as the world this fight is about to hand back to: for
   * an ending that cannot be played again - a catch, a legend's one throw -
   * which the page going before the fade must not undo.
   */
  private writeFightOver(): void {
    if (this.runSession?.raidId !== undefined && !this.exhibition) {
      this.noteFirstCatchFight();
      const unnamed = this.state.outcome === 'caught' && !this.nicknameAnswered ? this.state.enemy.pokemon : undefined;
      writeFightOverResume(new SaveManager(), { ...this.raidCarriageNow(), ...(unnamed ? { unnamed } : {}) });
    }
  }

  /** What this fight is carrying for the raid, as it stands. */
  private raidCarriageNow(): RaidCarriage {
    return {
      party: this.party,
      bag: this.bag,
      caughtPokemonStash: this.caughtPokemonStash,
      runSession: this.runSession,
      defeatedTrainerIds: [...this.defeatedTrainerIds],
      unclaimedBossGear: this.unclaimedBossGear,
      collectedLootIds: [...this.collectedLootIds],
      seenPrizeIds: [...this.seenPrizeIds],
      activatedPoiIds: [...this.activatedPoiIds],
      returnLocation: this.returnLocation,
      hunterState: this.hunterState,
      rivalAceShown: this.rivalAceShown,
      packedCatch: this.packedCatch,
      joy: joyAfter(this.state.outcome, this.trainer !== undefined),
    };
  }

  private refreshStatusLabels(): void {
    for (const side of ['player', 'enemy'] as const) {
      for (const ref of slotsOf(this.state, side)) {
        this.showStatus(ref, this.statusNow(ref));
      }
    }
  }

  /** What the battle state says a slot's status tag should read. */
  private statusNow(ref: SlotRef): ShownStatus {
    const combatant = unitAt(this.state, ref);
    return { primary: combatant?.primaryStatus ?? null, confused: (combatant?.confusionTurns ?? 0) > 0 };
  }

  private showStatus(ref: SlotRef, shown: ShownStatus): void {
    const key = plateKey(ref.side, ref.slot);
    this.shownStatus.set(key, shown);
    const plate = this.plateFor(ref);
    // A plate names the status of the Pokemon it is drawn for. One still drawn
    // for whoever is being called back is not handed the newcomer's, which is
    // put on its own plate as it lands (`landInSlot`).
    const drawnFor = this.displayed.get(key);
    if (plate && (drawnFor === undefined || drawnFor === unitAt(this.state, ref)?.pokemon)) {
      plate.statusText.setText(shownStatusLabel(shown));
      this.seatStatusTag(plate);
    }
  }

  /**
   * Stands a plate's status tag between its name and its level, measured
   * (`statusTagSeat`): asked whenever the tag's words or the level change, because
   * either changes how wide it is.
   */
  private seatStatusTag(plate: CombatantPlate): void {
    const seats = plate.statusSeats;
    const seat = statusTagSeat({
      home: seats.home,
      nameRight: plate.nameText.x + plate.nameText.width,
      levelLeft: plate.levelText.x - plate.levelText.width,
      tagWidth: plate.statusText.width,
      hpLabelX: seats.hpLabelX,
    });
    plate.statusText.setPosition(seat.x, seat.row === 'name' ? seats.nameY : seats.barY);
    // Over the bar the tag stands where "HP:" does, so the label gives way to
    // it while there is a status to show.
    plate.hpLabel.setVisible(seat.row === 'name' || plate.statusText.text === '');
  }

  /**
   * Puts every tag a turn's lines are about to change back to what it read
   * before them, so each one changes on the line that says so
   * (`statusAfterLine`) rather than before the first line is read.
   */
  private rewindStatusLabels(events: readonly BattleEvent[]): void {
    for (const side of ['player', 'enemy'] as const) {
      for (const ref of slotsOf(this.state, side)) {
        const about = events.filter(
          (event) => changesShownStatus(event) && event.user === side && (event.slot ?? 0) === ref.slot,
        );
        if (about.length > 0) {
          this.showStatus(ref, statusBeforeLines(this.statusNow(ref), about));
        }
      }
    }
  }

  /**
   * Whether anybody has to be sent in before the fight can go on, and into
   * which slot.
   *
   * In a single battle this is the whole party's last stand; in a double it is
   * one slot of two, and the other goes on fighting while it is answered - so
   * the battle is only lost when nothing is left to send into either.
   */
  private prepareForcedReplacement(): void {
    // A fight already won is over, whoever else fell in the same turn: FireRed
    // pays the experience and ends it, asking for nobody. Writing `active` over
    // the engine's `victory` made the player send somebody in for nothing and
    // skipped the experience (the battles hunt, finding 2).
    if (this.party.isAllFainted() || this.state.outcome === 'victory') {
      return;
    }
    const empty = slotsOf(this.state, 'player').find((ref) => {
      const combatant = unitAt(this.state, ref);
      return combatant !== null && combatant.currentHp === 0;
    });
    if (!empty) {
      return;
    }
    const bench = this.party.pokemon.some(
      (pokemon) =>
        !pokemon.isFainted &&
        !playerCombatants(this.state).some((combatant) => combatant.pokemon === pokemon),
    );
    if (!bench) {
      return;
    }
    this.replacementSlot = empty.slot;
    this.state = { ...this.state, outcome: 'active' };
    this.forcedReplacement = true;
  }

  /**
   * In a double battle the Pokemon the menu is asking about bobs, and its plate
   * with it, as FireRed's does while its action is chosen (`DoBounceEffect`):
   * it is how the field says which of the two is being asked. A pixel either
   * way, the plate against the Pokemon, and still again the moment the turn is
   * taken or the menu is about somebody else.
   */
  private bobChooser(now: number): void {
    const asking =
      this.state?.unitCount > 1 && (this.mode === 'main' || this.mode === 'moves' || this.mode === 'target')
        ? slotRef('player', this.choosingSlot)
        : undefined;
    if (this.bobbing && (!asking || !sameSlot(asking, this.bobbing))) {
      this.spriteFor(this.bobbing)?.setY(this.seatedY(this.bobbing));
      this.plateFor(this.bobbing)?.container.setY(0);
      this.bobbing = undefined;
    }
    const sprite = asking ? this.spriteFor(asking) : undefined;
    if (!asking || !sprite || this.slides?.has(sprite) || this.comingOn?.has(plateKey(asking.side, asking.slot))) {
      return;
    }
    this.bobbing = asking;
    const lift = Math.round(Math.sin((now / CHOOSER_BOB_MS) * Math.PI * 2));
    sprite.setY(this.seatedY(asking) - lift);
    this.plateFor(asking)?.container.setY(lift);
  }

  /** Redraws one slot's plate and sprite for whoever is standing in it now. */
  private refreshCombatant(ref: SlotRef): void {
    const combatant = unitAt(this.state, ref);
    if (!combatant) {
      return;
    }
    this.drawInSlot(ref, combatant, () => this.refreshStatusLabels());
  }

  /**
   * Draws a Pokemon sent into a slot as it was the moment it landed - not as
   * the turn it landed in left it, which is still to be read - with the status
   * its plate is due to show at this point in the reading.
   */
  private landInSlot(ref: SlotRef, combatant: BattleCombatant): void {
    this.drawInSlot(ref, combatant, () => {
      const shown = this.shownStatus.get(plateKey(ref.side, ref.slot));
      this.showStatus(ref, shown ?? { primary: combatant.primaryStatus, confused: combatant.confusionTurns > 0 });
    });
  }

  private drawInSlot(ref: SlotRef, combatant: BattleCombatant, labelStatus: () => void): void {
    const plate = this.plateFor(ref);
    // Somebody new in the slot, rather than the one already there changing -
    // an evolution, a level - is a Pokemon landing, which is when a shiny
    // sparkles.
    const landed = this.displayed.get(plateKey(ref.side, ref.slot)) !== combatant.pokemon;
    if (plate) {
      // A quick reader sends the next one out while the last one's plate is still going (`FAINT_PLATE_SLIDE`).
      this.tweens.killTweensOf(plate.container);
      plate.container.destroy();
    }
    if (landed) {
      this.movePictures?.still(plateKey(ref.side, ref.slot));
    }
    this.createStatusBox(ref, combatant);
    this.standOnSpot(ref)?.setTexture(this.spriteTexture(ref.side, combatant.pokemon));
    labelStatus();
    if (landed) {
      this.sparkleIfShiny(ref, combatant.pokemon);
    }
  }

  /**
   * Fetches pictures this fight draws that are not there yet, in the
   * background, and redraws whoever stands on the field when any arrive - if
   * this is still the fight that asked. A line that is down now may be up in a
   * moment, so what did not come is asked for again a few times while the
   * fight lasts.
   */
  private fetchPictures(wanted: readonly { readonly key: string; readonly path: string }[], asked = 1): void {
    const fight = this.fight;
    void fetchTextures(this.textures, wanted).then((arrived) => {
      if (this.fight !== fight) {
        return;
      }
      if (arrived) {
        this.redrawArrivals();
      }
      const missing = wanted.filter(({ key }) => !this.textures.exists(key));
      if (missing.length > 0 && asked < PICTURE_ASKS) {
        this.time?.delayedCall(PICTURE_ASK_AGAIN_MS, () => this.fetchPictures(missing, asked + 1));
      }
    });
  }

  /** Redraws whoever stands on the field from the textures there are now: a shiny's colours, or a picture that was missing, arrived. */
  private redrawArrivals(): void {
    for (const [key, sprite] of this.sprites) {
      const pokemon = this.displayed.get(key);
      if (!pokemon || !sprite.active) {
        continue;
      }
      const texture = this.spriteTexture(key.startsWith('player') ? 'player' : 'enemy', pokemon);
      if (sprite.texture?.key !== texture) {
        sprite.setTexture(texture);
      }
    }
  }

  /**
   * The texture a Pokemon is drawn from on its side of the field: its shiny
   * colours when it is shiny and they have arrived (`fetchTextures`), its own
   * otherwise - and never Phaser's missing-texture square. A picture the game
   * failed to fetch as it booted is not there at all: the Pokemon stands
   * unseen for the moment it takes to ask for it again, and is drawn when it
   * comes (`redrawArrivals`).
   */
  private spriteTexture(side: 'player' | 'enemy', pokemon: PokemonInstance): string {
    const facing = side === 'player' ? 'back' : 'front';
    const shiny = pokemonTextureKey(facing, pokemon.base.dexId, true);
    if (pokemon.shiny && this.textures.exists(shiny)) {
      return shiny;
    }
    const own = pokemonTextureKey(facing, pokemon.base.dexId);
    if (this.textures.exists(own)) {
      return own;
    }
    this.fetchPictures([{ key: own, path: pokemonSpritePath(facing, pokemon.base.dexId) }]);
    return UNSEEN_TEXTURE;
  }

  /**
   * FireRed's shiny sparkle over a Pokemon that has just landed in a slot - see
   * `ui/shinySparkle.ts` for the choreography, which is FireRed's frame for
   * frame. It is drawn at the slot's own scale, so it rings the sprite as it
   * rings it on a GBA, and it lets go the moment anyone else is drawn in the
   * slot.
   */
  private sparkleIfShiny(ref: SlotRef, pokemon: PokemonInstance): void {
    if (!pokemon.shiny || !this.textures.exists(SHINY_SPARKLE_TEXTURE)) {
      return;
    }
    const texture = this.textures.get(SHINY_SPARKLE_TEXTURE);
    for (const [name, frame] of Object.entries(SPARKLE_FRAMES)) {
      if (!texture.has(name)) {
        texture.add(name, 0, frame.x, frame.y, frame.width, frame.height);
      }
    }
    const spot = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
    const key = plateKey(ref.side, ref.slot);
    const motes = new Map<string, Phaser.GameObjects.Image>();
    let sounded = false;
    const clear = () => {
      motes.forEach((mote) => mote.destroy());
      motes.clear();
    };
    this.tweens.addCounter({
      from: 0,
      to: SPARKLE_LENGTH_FRAMES,
      duration: SPARKLE_LENGTH_FRAMES * SPARKLE_FRAME_MS,
      onUpdate: (tween: Phaser.Tweens.Tween) => {
        if (this.displayed.get(key) !== pokemon) {
          clear();
          return;
        }
        const frame = Math.floor(tween.getValue() ?? 0);
        if (!sounded && frame >= SPARKLE_SOUND_FRAME) {
          sounded = true;
          audioManager.play('shinySparkle');
        }
        const now = sparkleAt(frame);
        for (const [id, mote] of motes) {
          if (!now.some((next) => next.id === id)) {
            mote.destroy();
            motes.delete(id);
          }
        }
        for (const next of now) {
          const mote = motes.get(next.id) ?? this.createSparkleMote(next.frame, spot.scale);
          motes.set(next.id, mote);
          mote.setPosition(spot.x + next.dx * spot.scale, seatedSpriteY(spot, ref.side, pokemon.base.dexId) + next.dy * spot.scale);
        }
      },
      onComplete: clear,
    });
  }

  private createSparkleMote(frame: SparkleFrame, scale: number): Phaser.GameObjects.Image {
    // Over the Pokemon it rings and under every plate, as FireRed draws it at
    // the sprite's own priority.
    return this.add.image(0, 0, SHINY_SPARKLE_TEXTURE, frame).setScale(scale).setDepth(2.5);
  }

  private refreshPlayerCombatant(ref: SlotRef = slotRef('player', 0)): void {
    this.refreshCombatant(ref);
  }

  private refreshEnemyCombatant(ref: SlotRef = slotRef('enemy', 0)): void {
    this.refreshCombatant(ref);
  }

  /** Every enemy slot whose plate is drawn for somebody who has been replaced. */
  private refreshReplacedEnemies(): void {
    for (const ref of slotsOf(this.state, 'enemy')) {
      const combatant = unitAt(this.state, ref);
      if (combatant && this.displayed.get(plateKey(ref.side, ref.slot)) !== combatant.pokemon) {
        this.refreshEnemyCombatant(ref);
      }
    }
  }

  /**
   * Walks one plate's health bar to where the step says it should be.
   *
   * `damage` is signed: gear that pays HP back at the end of a turn is negative
   * damage, and it walks the same bar the other way rather than needing a second
   * animation. The critical-HP alarm only ever fires on a loss, and only for
   * one of the player's own.
   */
  private animateHpDelta(ref: SlotRef, damage: number): void {
    if (damage === 0) {
      return;
    }
    const key = plateKey(ref.side, ref.slot);
    const plate = this.plateFor(ref);
    const pokemon = this.displayed.get(key) ?? unitAt(this.state, ref)?.pokemon;
    if (!plate || !pokemon) {
      return;
    }
    const from = this.displayedHp.get(key) ?? pokemon.currentHp;
    const to = Math.min(pokemon.maxHp, Math.max(0, from - damage));
    this.displayedHp.set(key, to);
    this.seeIfItTurned();
    if (
      damage > 0 &&
      ref.side === 'player' &&
      from > pokemon.maxHp * LOW_HEALTH &&
      isLow(to, pokemon.maxHp)
    ) {
      // The bar's first beat is the alarm's.
      this.lowMs = 0;
      audioManager.play('lowHp');
    }
    if (from === to) {
      return;
    }
    if (to > from) {
      this.glowWithHealth(ref);
    }
    const blow = HEALTH_BLOW && !prefersReducedMotion();
    this.tweens.addCounter({
      from: blow ? 0 : from,
      to: blow ? HEALTH_BLOW_MS : to,
      duration: blow ? HEALTH_BLOW_MS : 400,
      ease: 'Linear',
      onUpdate: (tween) => {
        // The bar walks on wall-clock time, and the plate under it can be torn
        // down and rebuilt while it is walking - a Pokemon that fell, and the
        // next one sent into the same slot. The new plate is drawn correct the
        // moment it is made, so a tween that outlived its own plate has nothing
        // left to say: without this it went on writing to a destroyed Text, and
        // a boss fight died on `drawImage of null` the first time anything was
        // knocked out.
        if (this.plateFor(ref) !== plate) {
          return;
        }
        const at = tween.getValue();
        const now = blow ? healthBlow(from, to, at ?? HEALTH_BLOW_MS) : null;
        const hp = now ? now.said : Math.round(at ?? to);
        this.drawHpBar(
          plate.hpBar, plate.barX, plate.barY, (now ? now.solid : hp) / pokemon.maxHp, plate.barWidth,
          now ? { ratio: now.edge / pokemon.maxHp, ink: to < from ? HEALTH_INK.lost : HEALTH_INK.coming } : undefined,
        );
        plate.hpText?.setText(`${hp}/${pokemon.maxHp}`);
      },
    });
  }

  private onMessagesComplete(): void {
    if (this.pendingBattleExit) {
      this.pendingBattleExit = false;
      this.mode = 'finished';
      this.returnToWorld();
      return;
    }

    if (this.mode === 'finished') {
      return;
    }

    // What it is now has been read: back to where it fought, while the next line begins.
    if (this.evolves?.isDone) {
      this.evolves.leaves();
    }

    // The panel is holding a question about the Pokemon that is about to land.
    // Nothing advances until it is answered, exactly as nothing advances while
    // the move chooser is open.
    if (this.mode === 'about-to-use' || this.mode === 'nickname' || this.mode === 'naming') {
      return;
    }

    // The refusal has been read; the question it raises is the panel's.
    if (this.pendingMakeRoom) {
      this.pendingMakeRoom = false;
      this.mode = 'make-room';
      // The cursor opens on the kind that makes the room, and KEEP THE PACK is
      // last (`createMakeRoomBox`). The press that read the refusal is often
      // followed by another, so the panel takes no OK for a moment (the
      // characters bug hunt, 11 Nov 2026: two quick presses dropped whatever
      // led the list).
      this.selectedCommand = this.makeRoomOpeningRow();
      this.makeRoomPage = Math.floor(this.selectedCommand / this.makeRoomRowsShown);
      this.makeRoomOpenedAt = this.time.now;
      this.showCommands();
      return;
    }

    if (this.moveOffer) {
      this.openMoveOffer(this.moveOffer);
      return;
    }

    if (this.isPresentingCombatEvents) {
      if (this.pendingCombatMessages.length > 0) {
        this.showNextCombatMessage();
        return;
      }
      this.isPresentingCombatEvents = false;
      // Every line has been read, so every tag can say where the turn ended.
      this.refreshStatusLabels();
    }

    if (this.forcedReplacement) {
      this.showPartySelection(true);
      return;
    }

    // The legend's line has been read: the ball list is the one throw.
    if (this.legendThrow === 'offered' && this.state.outcome === 'victory') {
      this.showBallSelection();
      return;
    }
    // A legend that got away ends the fight where it went.
    if (this.legendThrow === 'thrown' && this.state.outcome === 'victory') {
      this.mode = 'finished';
      this.returnToWorld();
      return;
    }

    if (this.state.outcome === 'caught') {
      if (!this.nicknameAsked) {
        this.askForNickname();
        return;
      }
      this.mode = 'finished';
      this.returnToWorld();
      return;
    }

    if (this.state.outcome === 'active') {
      this.refreshReplacedEnemies();
      // A two-turn move takes the next turn with it. Opening the command menu
      // here would offer a choice the engine is going to overrule, so the turn
      // is resolved straight away and narrated as what it is. In a double
      // battle that only holds while *every* slot is locked: one Pokemon
      // halfway through a Solar Beam does not take the other one's turn away.
      const locked = this.lockedChoices();
      if (locked.length > 0 && locked.length === this.choosingSlots().length) {
        this.useMove(locked);
        return;
      }
      // A line read in the middle of choosing - a refusal - comes back to the
      // menu of the Pokemon being asked, with the turn's answers so far kept.
      if (this.answeredSlots().size > 0) {
        this.askNextOrTakeTurn();
        return;
      }
      this.openTurnCommands();
      return;
    }

    if (this.state.outcome === 'victory' && !this.victoryRewardsGranted) {
      this.victoryRewardsGranted = true;
      this.mode = 'events';
      this.showCombatEvents(
        [],
        this.trainer
          ? [
              {
                message: this.trainer.defeatText
                  ? trainerBeatenLine(this.trainer.name, this.trainer.defeatText)
                  : `${this.trainer.name} was defeated!`,
                sound: 'victory',
                onShow: () => {
                  this.trainerComesBack();
                  this.stayer?.answers();
                },
              },
              ...this.payPrizeMoney(),
            ]
          : this.awardVictoryExperience(this.state.enemy.pokemon),
      );
      // Paid: written as paid, so a reload from here is never paid twice.
      this.writeFight();
      return;
    }

    // Beaten, and the experience paid: now the one throw.
    if (this.state.outcome === 'victory' && this.legendThrow === 'fighting') {
      this.offerLegendThrow();
      return;
    }

    if (this.party.isAllFainted() && this.runSession?.manager.phase === RunPhase.InRun) {
      this.resolveRunWipe();
      return;
    }

    this.mode = 'finished';
    // A win ends on its last line - the experience, or the trainer's own words -
    // as FireRed's does: a "You won the battle!" after it was one more press
    // after every fight, saying what the screen already said.
    if (this.state.outcome === 'victory') {
      this.returnToWorld();
      return;
    }
    if (this.exhibition) {
      this.dialog.showMessages(boutLostLines(this.exhibition, () => this.whatBeatThePlayer()));
      return;
    }
    this.dialog.showMessage('You blacked out!');
  }

  /**
   * FireRed's prize for a trainer beaten (`world/prizeMoney.ts`), into the
   * raid's own pack: as much as it has room for, and the rest put down where
   * the fight began. Paid once, as the win is announced.
   */
  /** Once, after a win over a trainer who paid this save before: why nothing came. */
  private paidBeforeLines(): { message: string }[] {
    const said = this.prizePaidBefore && this.trainer ? [{ message: prizePaidBeforeLine(this.trainer.name) }] : [];
    this.prizePaidBefore = false;
    return said;
  }

  private payPrizeMoney(): { message: string }[] {
    const prize = this.prizeMoney;
    this.prizeMoney = 0;
    if (prize <= 0) {
      return this.paidBeforeLines();
    }
    if (this.hunterBattle && this.runSession) {
      this.runSession.hunterPrizePaid = true;
    } else if (this.trainer && this.runSession) {
      (this.runSession.trainersPaid ??= []).push(this.trainer.id);
    }
    const mostThatFits = (fits: (amount: number) => boolean): number => {
      let low = 0;
      let high = prize;
      while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        if (fits(mid)) low = mid;
        else high = mid - 1;
      }
      return low;
    };
    let taken = prize;
    if (!this.bag.wouldTakeFind(CURRENCY_ITEM_ID, taken)) {
      // What they hold is handed over next (`WorldScene.handOverHeldThing`), and
      // the pack would put money down for it: left on the ground with the rest
      // now, it is one sum rather than two.
      const held = this.heldThingWon();
      const besideIt = (amount: number): boolean => {
        const both = [...(amount > 0 ? [{ itemId: CURRENCY_ITEM_ID, quantity: amount }] : []), ...(held ? [held] : [])];
        return this.bag.fitsAll(both, []) || this.bag.tidyWouldFitAll(both, []);
      };
      taken = mostThatFits(held && besideIt(0) ? besideIt : (amount) => this.bag.wouldTakeFind(CURRENCY_ITEM_ID, amount));
    }
    if (taken > 0) {
      this.bag.takeFind(CURRENCY_ITEM_ID, taken);
    }
    // Found, as a pile on the ground is, and the part with no room put down as
    // a drop is: the raid's found list counts the whole prize, picking the rest
    // up takes the drop back, and leaving it says it was put down.
    const manager = this.runSession?.manager;
    if (manager?.phase === RunPhase.InRun) {
      manager.registerFoundItem(CURRENCY_ITEM_ID, prize);
      if (taken < prize) {
        manager.registerDroppedItem(CURRENCY_ITEM_ID, prize - taken);
      }
    }
    const won = { message: prizeLine(formatMoney(prize)) };
    if (taken === prize) {
      return [won];
    }
    if (this.runSession && this.returnLocation) {
      layDroppedPiece(
        (this.runSession.droppedOnTheGround ??= {}),
        this.returnLocation.mapId,
        CURRENCY_ITEM_ID,
        prize - taken,
        this.returnLocation.position,
      );
    }
    return [won, { message: prizeLeftLine(formatMoney(prize - taken)) }];
  }

  /** What this trainer was holding, theirs to hand over now they are beaten (`world/heldThings.ts`). */
  private heldThingWon(): { readonly itemId: ItemId; readonly quantity: number } | undefined {
    const mapId = this.returnLocation?.mapId;
    const laid = mapId ? (this.runSession?.plan?.loot[mapId] ?? []) : [];
    return laid.find((piece) => piece.heldBy !== undefined && heldTrainerId(piece.id) === this.trainer?.id);
  }

  /**
   * Asks which move to forget, then says what happened and carries on reading.
   * The fight is paused on the chooser: nothing else moves until it answers, and
   * it has no answer that loses a move the player did not pick.
   */
  private openMoveOffer(offer: { readonly pokemon: PokemonInstance; readonly move: MoveBase }): void {
    this.moveOffer = null;
    openMoveChooser(
      this,
      { pokemon: offer.pokemon, incoming: offer.move, canDefer: false },
      (choice) => {
        const forgetIndex = choice.kind === 'forget' ? choice.index : null;
        const result = offer.pokemon.resolvePendingMove(offer.move, forgetIndex);
        const slot = playerSlotOf(this.state, offer.pokemon);
        if (slot) {
          // The moves menu reads the combatant's snapshot, so the new move has to
          // reach it or "learned" is followed by a menu that does not offer it.
          this.state = refreshPlayerAfterLevelUp(this.state, offer.pokemon.maxHp, slot.slot);
        }
        const forgotten = result?.forgotten ?? null;
        if (forgotten) {
          const [forgot, learned] = forgotAndLearnedLines(
            offer.pokemon.name,
            forgotten.name,
            offer.move.name,
          );
          this.pendingCombatMessages.unshift(
            { message: forgot },
            { message: learned, sound: 'moveLearned', onShow: () => this.showsOff(offer.pokemon, offer.move) },
          );
        } else {
          this.pendingCombatMessages.unshift({
            message: moveChoiceMessage(offer.pokemon.name, offer.move, null),
          });
        }
        this.showNextCombatMessage();
      },
      { ground: this.groundUnderfoot() },
    );
  }

  /** The ground the fight is on, as the raid draws it, for whoever is stood on it over the fight. */
  private groundUnderfoot(): GroundTile | undefined {
    const at = this.returnLocation;
    if (!at) {
      return undefined;
    }
    const map = getWorldMap(at.mapId);
    return groundTileRound(this.textures, map.tileset.sources, { ground: map.layers.ground.tiles, overlay: map.layers.overlay.tiles }, at.position, (x, y) => map.collision[y]?.[x] === false);
  }

  /** What a screen opened over the fight stands on, and who with: whoever is in it for you (`ui/roomFigures.ts`). */
  public hereWithYou(): RoomPlace {
    const { runSession } = this;
    const { base } = this.state.player.pokemon;
    return {
      ground: this.groundUnderfoot(),
      player: lookTexture(this, readLook(runSession?.look), runSession?.packItemId, runSession?.honours),
      partner: isFollowerSpecies(base.id) ? followerTextureKey(base.id) : null,
      partnerIs: base,
      crowded: true,
    };
  }

  /**
   * Notes everyone the player has standing on the field as facing every foe
   * standing opposite. Asked after every change to the field, so a Pokemon that
   * was out against a foe for any part of the fight shares what it pays.
   */
  private noteWhoFacesWhom(): void {
    const mine = playerCombatants(this.state)
      .filter((combatant) => combatant.currentHp > 0)
      .map((combatant) => combatant.pokemon);
    for (const ref of slotsOf(this.state, 'enemy')) {
      const foe = unitAt(this.state, ref);
      if (!foe || foe.currentHp === 0) {
        continue;
      }
      const faced = this.foesFacedBy.get(foe.pokemon) ?? new Set<PokemonInstance>();
      mine.forEach((pokemon) => faced.add(pokemon));
      this.foesFacedBy.set(foe.pokemon, faced);
    }
    this.registerFoesSeen();
  }

  /**
   * Tells the Pokédex about every kind standing opposite (`hub/pokedex.ts`), as
   * FireRed sets its seen flag when a wild Pokémon appears or a trainer sends
   * one out. Written to the save at once (`SaveManager.registerSeen`), so a
   * raid lost afterwards has still met it, and each kind is asked of the save
   * once a fight. A bout for show registers nothing: it is fought against
   * copies and writes nothing but its result.
   */
  private registerFoesSeen(): void {
    if (this.exhibition) {
      return;
    }
    const fresh = slotsOf(this.state, 'enemy')
      .flatMap((ref) => {
        const foe = unitAt(this.state, ref);
        return foe ? [foe.pokemon.base.dexId] : [];
      })
      .filter((dexId) => !this.metThisFight.has(dexId));
    if (fresh.length === 0) {
      return;
    }
    fresh.forEach((dexId) => this.metThisFight.add(dexId));
    new SaveManager().registerSeen(fresh);
  }

  /**
   * "What? X is evolving!", and the evolution playing under it for
   * `EVOLUTION_MS` - the one stretch of a fight no key moves on but B, which
   * stops it (`stopEvolving`). Left alone, it evolves (`finishEvolution`).
   */
  private beginEvolution(pokemon: PokemonInstance, line: string): void {
    this.evolutionRuns += 1;
    const run = this.evolutionRuns;
    this.mode = 'evolving';
    // FireRed's evolution scene cries three times (`evolution_scene.c`): the
    // species it is at "is evolving!", the one it becomes when it is done, and
    // the first again if B stops it. The second is fetched now, while it plays.
    void audioManager.loadCries(pokemon.levelEvolutionDue ? [pokemon.levelEvolutionDue.dexId] : []);
    audioManager.play('cry', { species: pokemon.base.dexId });
    this.dialog.showMessage(line);
    this.dialog.holdWithNote(STOP_EVOLVING_HINT);
    this.evolving = { pokemon, run, since: this.time.now };
    const slot = playerSlotOf(this.state, pokemon);
    const sprite = slot ? this.standOnSpot(slot) : undefined;
    if (EVOLVES) {
      this.comesOutToEvolve(pokemon, slot, sprite);
    } else if (sprite) {
      // FireRed's sprite turns to light and pulses between the two shapes.
      sprite.setTintFill(0xffffff);
      this.tweens.add({
        targets: sprite,
        scaleX: sprite.scaleX * 0.8,
        scaleY: sprite.scaleY * 0.8,
        duration: EVOLUTION_PULSE_MS,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.inOut',
      });
    }
    this.time.delayedCall(EVOLUTION_MS, () => this.finishEvolution(run));
  }

  /**
   * It leaves its place on the field for the middle of the dark, and is not
   * drawn in both. One that is not out - it had its share of the experience
   * from the bench - is seen as well, where there was nothing to see.
   */
  private comesOutToEvolve(pokemon: PokemonInstance, slot: SlotRef | null, sprite: Phaser.GameObjects.Image | undefined): void {
    this.evolves?.destroy();
    const { dexId } = pokemon.base;
    const becomes = pokemon.levelEvolutionDue?.dexId ?? dexId;
    const { stands, shadow } = evolvingSpots(this.fieldRise);
    const shape = (kind: number): Shown => ({
      texture: () => this.frontTexture(kind, pokemon.shiny),
      y: seatedSpriteY(stands, 'enemy', kind),
      shadowY: seatedSpriteY(shadow, 'enemy', kind),
    });
    if (pokemon.shiny) {
      this.fetchPictures((['front', 'back'] as const).flatMap((side) => [dexId, becomes].map((kind) => ({ key: pokemonTextureKey(side, kind, true), path: pokemonSpritePath(side, kind, true) }))));
    }
    const home = slot && combatantSpot(slot.side, slot.slot, this.state.unitCount, this.fieldRise);
    sprite?.setVisible(false);
    this.evolves = new Evolves(
      this,
      slot && home ? { x: home.x, y: () => this.seatedY(slot), scale: home.scale, back: () => this.spriteTexture('player', pokemon) } : null,
      { x: stands.x, y: stands.ground - 44, ground: stands.ground, scale: stands.scale, shadowScale: shadow.scale },
      { was: shape(dexId), is: shape(becomes) },
      prefersReducedMotion(),
      () => {
        this.evolves = undefined;
        sprite?.setVisible(true);
      },
    );
  }

  /** A kind facing you, in a shiny's colours when it is one and they have arrived. */
  private frontTexture(dexId: number, shiny: boolean): string {
    const wanted = pokemonTextureKey('front', dexId, shiny);
    if (this.textures.exists(wanted)) {
      return wanted;
    }
    const own = pokemonTextureKey('front', dexId);
    return this.textures.exists(own) ? own : UNSEEN_TEXTURE;
  }

  /** Puts the sprite back as it was and hands the panel back to the lines. */
  private endEvolution(): PokemonInstance | null {
    const evolving = this.evolving;
    if (!evolving) {
      return null;
    }
    this.evolving = null;
    const slot = playerSlotOf(this.state, evolving.pokemon);
    if (slot) {
      const sprite = this.standOnSpot(slot);
      const scale = combatantSpot(slot.side, slot.slot, this.state.unitCount, this.fieldRise).scale;
      sprite?.setScale(scale);
    }
    this.mode = 'events';
    return evolving.pokemon;
  }

  /**
   * B, while it evolves: it stays what it is, and tries again at its next
   * level (`Pokemon.levelEvolutionDue`).
   */
  private stopEvolving(): void {
    // B reads the lines before it on, so the second half of a double press
    // that read "grew to LV. 16!" lands here: it takes no B at first, as
    // FireRed's scene takes none until its line is up.
    if (this.evolving && this.time.now - this.evolving.since < RELEASE_ARMING_MS) {
      return;
    }
    const pokemon = this.endEvolution();
    if (!pokemon) {
      return;
    }
    // The cry is FireRed's answer to B here, and would cut a blip anyway.
    this.pendingCombatMessages.unshift({
      message: stoppedEvolvingLine(pokemon.name),
      cries: [{ name: 'cry', species: pokemon.base.dexId }],
    });
    // Stopped is answered: it tries again at its next level, as FireRed's does.
    this.evolutionAnswered(pokemon);
    this.evolves?.leaves();
    this.showNextCombatMessage();
  }

  /** An evolution seen through or stopped is no longer owed, and the fight is written so. */
  private evolutionAnswered(pokemon: PokemonInstance): void {
    this.evolutionsOwed = (this.evolutionsOwed ?? []).filter((owed) => owed !== pokemon);
    this.writeFight();
  }

  private finishEvolution(run: number): void {
    if (this.evolving?.run !== run) {
      return;
    }
    const pokemon = this.endEvolution();
    if (!pokemon) {
      return;
    }
    const maxHpBefore = pokemon.maxHp;
    const result = pokemon.evolveByLevel();
    this.evolutionAnswered(pokemon);
    if (!result) {
      this.evolves?.leaves();
      this.showNextCombatMessage();
      return;
    }
    const slot = playerSlotOf(this.state, pokemon);
    if (slot) {
      // The level path's own reconciliation: the raised maximum's HP and the
      // moves the new species learns reach the combatant, then the plate and
      // sprite are rebuilt from it.
      this.applyMidBattleLevelUp(slot, maxHpBefore);
      // The new plate is drawn from the state, which is the end of the turn;
      // the turn's own words are still to be read. The bar stays where they
      // have got to, or the poison read after them came off it twice.
      const key = plateKey(slot.side, slot.slot);
      const shown = this.displayedHp.get(key);
      this.refreshPlayerCombatant(slot);
      if (shown !== undefined) {
        this.showHpAs(slot, shown);
      }
    }
    const name = pokemon.name.toUpperCase();
    this.renameQueuedLines(result.evolution.from.name, pokemon.name);
    this.pendingCombatMessages.unshift(
      {
        message: evolvedLine(pokemon.nickname ?? result.evolution.from.name, result.evolution.to.name),
        sound: 'evolved',
        cries: [{ name: 'cry', species: result.evolution.to.dexId }],
      },
      ...result.learnedMoves.map((move) => ({
        message: `${name} learned ${move.name.toUpperCase()}!`,
        sound: 'moveLearned' as const,
        onShow: () => this.showsOff(pokemon, move),
      })),
      ...result.movesToChoose.flatMap((move) => moveOfferNotes(pokemon, move)),
    );
    this.showNextCombatMessage();
    // It stands there as it is now for as long as its own line does.
    this.evolves?.becomes();
  }

  /**
   * The rest of the turn's lines, said of the Pokemon that has just evolved,
   * under the name it has now. They were written when the turn was resolved,
   * before it evolved, so the line after 'CHARMANDER evolved into CHARMELEON!'
   * was 'Your CHARMANDER's accuracy fell!' (AI playtest, 22 Nov 2026). Only the
   * player's own lines are touched: a foe of the same kind keeps its name.
   */
  private renameQueuedLines(before: string, after: string): void {
    if (before === after) {
      return;
    }
    const same = (name: unknown): boolean => typeof name === 'string' && name.toUpperCase() === before.toUpperCase();
    this.pendingCombatMessages = this.pendingCombatMessages.map((pending) => {
      const event = pending.event as (BattleEvent & { readonly user?: string; readonly target?: string; readonly name?: unknown }) | undefined;
      if (!event) {
        return pending;
      }
      const side = event.type === 'spread-damage' ? event.target : event.user;
      if (side !== 'player' || !same(event.name)) {
        return pending;
      }
      const renamed = { ...event, name: after } as BattleEvent;
      return { ...pending, event: renamed, message: eventToMessage(renamed, this.foeWord()) };
    });
  }

  private awardVictoryExperience(defeatedPokemon: PokemonInstance): StagedNote[] {
    // A bout pays nothing: no experience, so no level, no move and no evolving.
    if (this.exhibition) {
      return [];
    }
    // Whoever faced it and is still standing shares it, as FireRed shares it;
    // a Pokemon that fainted earns nothing for the foe it fell to.
    const participants = [...(this.foesFacedBy.get(defeatedPokemon) ?? [])].filter(
      (pokemon) => !pokemon.isFainted,
    );
    const experience = experienceAwardForDefeat(defeatedPokemon, {
      participants: participants.length,
      trainer: this.trainer !== undefined,
    });
    const messages: StagedNote[] = [];
    // Everyone the player has on the field, not just the lead: in a double
    // battle both of them are looking at a plate that has to keep up.
    const onField = slotsOf(this.state, 'player').flatMap((ref) => {
      const combatant = unitAt(this.state, ref);
      return combatant ? [{ ref, pokemon: combatant.pokemon, maxHpBefore: combatant.pokemon.maxHp, levelBefore: combatant.pokemon.level }] : [];
    });
    const levelled: typeof onField = [];

    for (const pokemon of participants) {
      // The evolution is held back to be asked about once the level's lines
      // are read, because B can stop it.
      const before = experienceProgress(pokemon).fraction;
      const result = pokemon.gainExperience(experience, { evolve: false });
      const standing = onField.find((entry) => entry.pokemon === pokemon);
      const runs = LEVEL_UP && standing ? expFills(before, experienceProgress(pokemon).fraction, result.levelsGained.length) : null;
      if (standing && result.levelsGained.length > 0) {
        levelled.push(standing);
      }
      const grewAs = pokemon.name;
      messages.push({
        message: experienceGainedLine(grewAs, result.awarded),
        sound: 'xpGain',
        ...(runs && standing ? { onShow: () => this.runExpBar(standing.ref, runs[0]) } : {}),
      });
      messages.push(
        ...result.levelsGained.map((level, index) => ({
          // FireRed's sText_PkmnGrewToLv.
          message: `${grewAs.toUpperCase()} grew to Lv ${level}!`,
          sound: 'levelUp' as const,
          ...(runs && standing ? { onShow: () => this.showLevelUp(standing.ref, pokemon, level, runs[index + 1]) } : {}),
        })),
      );
      messages.push(
        ...result.learnedMoves.map((move) => ({
          message: `${pokemon.name.toUpperCase()} learned ${move.name.toUpperCase()}!`,
          sound: 'moveLearned' as const,
          onShow: () => this.showsOff(pokemon, move),
        })),
      );
      // A full moveset never loses a move silently: the line announces it, and
      // the chooser opens when the line has been read (`resolveMoveOffer`).
      messages.push(
        ...result.movesToChoose.flatMap((move) => moveOfferNotes(pokemon, move)),
      );
      // FireRed asks after the level's own lines, and only of a Pokemon that
      // levelled: one whose evolution was stopped is asked again at its next
      // level, never on a fight it merely took part in.
      if (result.levelsGained.length > 0 && pokemon.levelEvolutionDue) {
        messages.push({ message: evolvingLine(grewAs), evolve: pokemon });
        // A scene a test builds without `create` has no list yet: it starts here.
        (this.evolutionsOwed ??= []).push(pokemon);
      }
    }

    for (const entry of levelled) {
      this.applyMidBattleLevelUp(entry.ref, entry.maxHpBefore);
      // The plate says the new level as its own line does, not a line early.
      if (LEVEL_UP) {
        this.plateFor(entry.ref)?.levelText.setText(levelLabel(entry.levelBefore));
      }
    }

    return messages;
  }

  /**
   * Carries a level reached mid-battle into the battle the player is looking at.
   *
   * `BattleCombatant` is a snapshot taken when its Pokemon was sent out, so
   * without this the plate keeps the level it was painted with, the move menu
   * keeps the moves the Pokemon walked in with - so "SQUIRTLE learned WATER
   * GUN!" is followed by a menu that does not offer it - and the HP the raised
   * maximum grants is thrown away when the combatant's own count is written
   * back on the way out. A party member that levels on the bench needs none of
   * this: `replacePlayerPokemon` reads it live when it is sent out.
   *
   * Only a trainer battle with a second Pokemon reaches here with the fight
   * still running, which is why this went unseen: a wild battle ends on the
   * knockout that awarded the experience.
   */
  private applyMidBattleLevelUp(ref: SlotRef, previousMaxHp: number): void {
    const before = unitAt(this.state, ref);
    if (!before) {
      return;
    }
    const gainedHp = Math.max(0, before.pokemon.maxHp - previousMaxHp);
    this.state = refreshPlayerAfterLevelUp(this.state, previousMaxHp, ref.slot);
    const combatant = unitAt(this.state, ref);
    const plate = this.plateFor(ref);
    if (!combatant || !plate) {
      return;
    }
    const key = plateKey(ref.side, ref.slot);
    const { currentHp, pokemon } = combatant;
    // This turn's HP events have not been drawn yet and each one animates down
    // from `displayedHp`, so the gain has to move that starting point too or
    // the bar would settle a couple of points below the state it is showing.
    if (currentHp > 0) {
      this.displayedHp.set(key, Math.min(pokemon.maxHp, (this.displayedHp.get(key) ?? 0) + gainedHp));
    }
    plate.levelText.setText(levelLabel(pokemon.level));
    this.seatStatusTag(plate);
    this.showHpAs(ref, this.displayedHp.get(key) ?? currentHp);
  }

  /** Draws a slot's bar and number at `shown`, which is where the turn's words have got to rather than where they end. */
  private showHpAs(ref: SlotRef, shown: number): void {
    const plate = this.plateFor(ref);
    const pokemon = unitAt(this.state, ref)?.pokemon;
    if (!plate || !pokemon) {
      return;
    }
    this.displayedHp.set(plateKey(ref.side, ref.slot), shown);
    this.drawHpBar(plate.hpBar, plate.barX, plate.barY, shown / pokemon.maxHp, plate.barWidth);
    plate.hpText?.setText(`${shown}/${pokemon.maxHp}`);
  }

  /**
   * The experience for each trainer Pokemon knocked out this turn, keyed by the
   * index of the line that says it fainted - because that is where FireRed says
   * it: "Foe PIDGEY fainted!", then what it paid, then the rest of the turn, and
   * only then the trainer's next Pokemon. Paid at the end of the turn it read as
   * the reward for whatever came after.
   *
   * Each knockout pays for the Pokemon that fell, read off the slot it fell in
   * before the turn began: a trainer's replacement only arrives at the end of
   * the turn, so a slot holds one Pokemon for the whole of it. One that only gets
   * up again did not count (`TrainerBattle.again`), and pays when it stays down.
   */
  private awardTrainerDefeatExperience(
    previousState: BattleState,
    events: readonly BattleEvent[],
  ): ReadonlyMap<number, readonly StagedNote[]> {
    const rewards = new Map<number, readonly StagedNote[]>();
    if (!this.trainer) {
      return rewards;
    }
    events.forEach((event, index) => {
      if (event.type !== 'fainted' || event.user !== 'enemy') {
        return;
      }
      const fallen = unitAt(previousState, slotRef('enemy', event.slot ?? 0));
      const gotUp = events.some((each) => each.type === 'enemy-sent-out' && each.again !== undefined && (each.slot ?? 0) === (event.slot ?? 0));
      if (fallen && !gotUp) {
        rewards.set(index, this.awardVictoryExperience(fallen.pokemon));
      }
    });
    return rewards;
  }

  /** The fight's first events, kept as its first turn for the line that says what beat you. */
  private noteOpening(events: readonly BattleEvent[]): readonly BattleEvent[] {
    this.fightTurns = events.length > 0 ? [events] : [];
    this.fightWeather = this.state.weather?.id ?? null;
    return events;
  }

  /**
   * Who won the fight the raid is lost in, for the raid log and the man at THE
   * RAID ARENA's door who tells it back (`base/gymGuide.ts`): the hunter or the
   * trainer by the name the fight printed, a wild Pokemon by its kind.
   */
  private foeThatWon(): RaidFoe {
    if (this.trainer) {
      return { kind: this.hunterBattle ? 'hunter' : 'trainer', name: this.trainer.name };
    }
    return { kind: 'wild', species: this.state.enemy.pokemon.base.id };
  }

  /** What beat the player in this fight, if one thing stands out (`whatBeatYou`). */
  private whatBeatThePlayer(): string | null {
    return whatBeatYou(this.fightTurns ?? [], this.fightWeather ?? null, this.wildEscapeAttempts);
  }

  private showCombatEvents(
    events: readonly BattleEvent[],
    leadingMessages: readonly StagedNote[] = [],
    trailingMessages: readonly StagedNote[] = [],
    /** Lines read straight after one of `events`, by that event's index. */
    afterEvents: ReadonlyMap<number, readonly StagedNote[]> = new Map(),
  ): void {
    if (events.length > 0) {
      // A scene a test builds without `create` has no log yet: it starts here.
      (this.fightTurns ??= []).push(events);
    }
    const quiet = this.quietSteps(events);
    this.pendingCombatMessages = [
      ...leadingMessages.map(stagedNote),
      ...events.flatMap((event, index) => [
        { event, message: eventToMessage(event, this.foeWord()), quiet: quiet.has(index) },
        ...(afterEvents.get(index) ?? []).map(stagedNote),
      ]),
      ...trailingMessages.map(stagedNote),
    ];
    this.rewindStatusLabels(events);
    if (this.pendingCombatMessages.length === 0) {
      // Nothing to say still has to complete, or the fight waits on a line
      // that was never shown.
      this.dialog.showMessages([]);
      return;
    }
    this.isPresentingCombatEvents = true;
    this.showNextCombatMessage();
  }

  private showNextCombatMessage(): void {
    const upcoming = this.pendingCombatMessages[0];
    if (
      upcoming?.event?.type === 'enemy-sent-out' &&
      upcoming.event.again === undefined &&
      this.offerAboutToUseSwitch(upcoming.event.name)
    ) {
      return;
    }
    const next = this.pendingCombatMessages.shift();
    if (!next) {
      return;
    }
    if (next.evolve) {
      this.beginEvolution(next.evolve, next.message);
      return;
    }
    if (next.quiet && next.event) {
      this.watchQuietly(next.event);
      return;
    }
    if (next.event) {
      this.presentCombatEvent(next.event);
      this.advanceStatusLabel(next.event);
    }
    // Before the line, not after it: the player should be reading "IVYSAUR"
    // while looking at an Ivysaur, never at the Bulbasaur it stopped being.
    next.onShow?.();
    if (next.sound) {
      audioManager.play(next.sound);
    }
    if (next.event) {
      this.playEventCry(next.event);
    }
    this.playCries(next.cries ?? []);
    this.moveOffer = next.offerMove ?? null;
    const passing = this.isSaidBefore(next) && this.dialog.showPassing(next.message);
    if (!passing) {
      this.dialog.showMessage(next.message);
    }
    this.combatLinesShown += 1;
    if (passing) {
      const blow = next.event?.type === 'used-move';
      if (blow) {
        this.hearItLandSoftly();
      }
      this.moveOnBySelf(blow ? SAID_BLOW_MS : SAID_LINE_MS);
      return;
    }
    if (next.event?.type === 'catch-shake' || next.event?.type === 'ball-thrown') {
      // A catch is watched, not read: FireRed's ball flies and wobbles and the
      // catch carries on by itself. Held for a press, "1..." stood still and a
      // new player thought the game had frozen on their first catch (AI
      // playtest, 20 Nov 2026), and the throw's own line asked for a press
      // before the ball had landed (fresh-player playtest, 2 Dec 2026). A
      // press still moves it on sooner; the timer moves on only the line it
      // was set for, and only once that line is whole.
      this.moveOnBySelf(
        next.event.type === 'ball-thrown' ? BALL_THROWN_LINE_MS + this.ballWaitsMs() : this.lastWobble ? lastWobbleLineMs(this.lastWobble.caught) : CATCH_SHAKE_LINE_MS,
      );
    }
  }

  /**
   * Whether this fight has said this line before, word for word. The first time
   * a line waits to be read; after that it is only telling the player what they
   * are watching, so it goes up whole and moves on by itself. A new phone player
   * tapped 250 times through one roadside fight (22 Dec 2026), and three taps in
   * four were "It's not very effective..." and the two TACKLEs either side of it.
   */
  private isSaidBefore(next: { readonly message: string; readonly event?: BattleEvent }): boolean {
    const { event, message } = next;
    if (!event || ALWAYS_NEWS.has(event.type)) {
      return false;
    }
    const key = `line:${message}`;
    const said = this.repeatsRead.has(key);
    this.repeatsRead.add(key);
    return said;
  }

  /**
   * "It's not very effective..." is read once a fight. After that a blow the
   * player has seen before says it by the thud it lands with, and the line is
   * dropped: it was every third line of a fight with a rock.
   */
  private hearItLandSoftly(): void {
    const told = this.pendingCombatMessages[0];
    if (told?.event?.type !== 'effectiveness' || told.event.multiplier === 0 || told.event.multiplier >= 1 || !this.isSaidBefore(told)) {
      return;
    }
    this.pendingCombatMessages.shift();
    this.time.delayedCall(LUNGE_LANDS_MS, () => audioManager.play('notVeryEffective'));
  }

  /**
   * Which of a turn's events are watched rather than read. Rosa's playtest (12
   * Dec 2026): a hunter's SHELLDER used WITHDRAW turn after turn, and every
   * turn also said "SQUIRTLE's LEFTOVERS restored its HP a little!" - a minute
   * of pressing OK with nothing to decide. Both lines teach something the first
   * time (Pat called the LEFTOVERS line a delight), so each is read once a
   * fight, and every time after it plays on the field with nothing to press:
   *
   *  - a gear heal: the bar rises under the gear's own picture;
   *  - a move that only raises its user's own stat, used again by the same
   *    Pokemon: the lunge, then the stat chime and a flash, for the move's line
   *    and the stat's.
   *
   * Only the reading changes. The engine, its rolls and every fight's outcome
   * are what they were: the foe that spends its turns raising a stat is part of
   * why the vale's first fights are easy (`districtEncounters.test.ts`).
   */
  private quietSteps(events: readonly BattleEvent[]): ReadonlySet<number> {
    const quiet = new Set<number>();
    const onceAFight = (key: string): boolean => {
      if (this.repeatsRead.has(key)) {
        return true;
      }
      this.repeatsRead.add(key);
      return false;
    };
    events.forEach((event, index) => {
      if (event.type === 'gear-heal') {
        if (onceAFight(`heal:${event.user}:${event.slot ?? 0}:${event.name}:${event.item}`)) {
          quiet.add(index);
        }
        return;
      }
      const raised = events[index + 1];
      const risen =
        (raised?.type === 'stat-stage-changed' && raised.stages > 0) || (raised?.type === 'stat-capped' && raised.rising)
          ? raised
          : undefined;
      if (
        event.type === 'used-move' &&
        !event.damage &&
        risen &&
        risen.user === event.user &&
        (risen.slot ?? 0) === (event.slot ?? 0) &&
        onceAFight(`raise:${event.user}:${event.slot ?? 0}:${event.name}:${event.move}`)
      ) {
        quiet.add(index).add(index + 1);
      }
    });
    return quiet;
  }

  /**
   * A line watched rather than read (`quietSteps`): it plays on the field, the
   * box stands empty for the beat, and the turn reads on by itself. No key
   * moves it - there is nothing on it to read.
   */
  private watchQuietly(event: BattleEvent): void {
    this.presentCombatEvent(event);
    this.advanceStatusLabel(event);
    if (event.type === 'gear-heal') {
      this.liftGearPicture(slotRef(event.user, event.slot ?? 0));
    }
    if (event.type === 'stat-stage-changed') {
      const sprite = this.spriteFor(slotRef(event.user, event.slot ?? 0));
      sprite?.setTintFill(0xffffff);
      this.time.delayedCall(QUIET_FLASH_MS, () => sprite?.clearTint());
    }
    this.dialog.showProgress('');
    this.combatLinesShown += 1;
    const line = this.combatLinesShown;
    this.time.delayedCall(event.type === 'used-move' ? LUNGE_MS : QUIET_BEAT_MS, () => {
      if (this.combatLinesShown === line && this.isPresentingCombatEvents) {
        this.onMessagesComplete();
      }
    });
  }

  /**
   * The held gear's picture lifts off the plate as it heals, beside the gear's
   * own name where the plate shows one, and past the bar's end where it does not.
   */
  private liftGearPicture(ref: SlotRef): void {
    const plate = this.plateFor(ref);
    const itemId = unitAt(this.state, ref)?.pokemon.heldItemId;
    if (!plate || !itemId) {
      return;
    }
    const gear = plate.gearText;
    const beside = ICON_SIZE / 2 + 2;
    const seat = gear
      ? {
          x: gear.originX === 0 ? gear.x + gear.width + beside : gear.x - gear.width - beside,
          y: gear.y + gear.height / 2,
        }
      : plate.drawnAt.namesGear
        ? { x: plate.barX + plate.barWidth + beside, y: plate.barY }
        : { x: plate.drawnAt.x + plate.drawnAt.width - ICON_SIZE, y: plate.drawnAt.y - beside };
    const icon = this.add.image(Math.round(seat.x), Math.round(seat.y), iconTextureKey(itemIconName(itemId)));
    plate.container.add(icon);
    this.tweens.add({
      targets: icon,
      alpha: { from: 1, to: 0 },
      y: icon.y - 6,
      duration: QUIET_BEAT_MS,
      ease: 'Stepped',
      easeParams: [4],
      onComplete: () => icon.destroy(),
    });
  }

  /**
   * Reads the line now up on after `ms`, as a press would, once it has
   * finished typing: looked at again every tenth of a second for up to three
   * seconds, after which it waits for the press as any line does.
   */
  private moveOnBySelf(ms: number): void {
    const line = this.combatLinesShown;
    let looks = 30;
    const moveOn = (): void => {
      if (this.combatLinesShown !== line || !this.isPresentingCombatEvents) {
        return;
      }
      if (!this.dialog.isCurrentMessageComplete) {
        looks -= 1;
        if (looks > 0) {
          this.time.delayedCall(100, moveOn);
        }
        return;
      }
      this.dialog.advance();
    };
    this.time.delayedCall(ms, moveOn);
  }

  private advanceStatusLabel(event: BattleEvent): void {
    // A held berry is gone the moment its line is read, so the plate stops
    // naming it there - not at the end of the turn, when the engine took it.
    if (event.type === 'berry-cure' || event.type === 'berry-heal') {
      const ref = slotRef(event.user, event.slot ?? 0);
      this.plates.get(plateKey(ref.side, ref.slot))?.gearText?.setText('');
    }
    if (!changesShownStatus(event)) {
      return;
    }
    const ref = slotRef(event.user, event.slot ?? 0);
    const shown = this.shownStatus.get(plateKey(ref.side, ref.slot)) ?? this.statusNow(ref);
    this.showStatus(ref, statusAfterLine(shown, event));
  }

  /**
   * Rain over the field while the fight is in it: over both sides and the
   * shiny sparkle and the ball, under the plates and the text box, which is
   * what has to be read.
   */
  private updateRain(deltaMs: number): void {
    const raining = this.shownWeather === WeatherId.Rain;
    if (!raining && !this.rain) {
      return;
    }
    this.rain ??= new RainOverlay(this, BATTLE_RAIN_DEPTH, false);
    // Over the whole field, which runs to the screen's edges (`drawBackdrop`).
    const margin = (MAX_STAGE_WIDTH - BATTLEFIELD_WIDTH) / 2;
    const skyAbove = battleCompositionOffset({ width: MAX_STAGE_WIDTH, height: MAX_UPRIGHT_STAGE_HEIGHT }).y;
    this.rain.update(deltaMs, raining, {
      x: -margin,
      y: -skyAbove,
      width: BATTLEFIELD_WIDTH + margin * 2,
      height: GRASS_BACKDROP_DEPTH + skyAbove,
    });
  }

  private presentCombatEvent(event: BattleEvent): void {
    this.standEverybody();
    this.shownWeather = weatherShownAfter(this.shownWeather, event);
    const step = combatPresentationSteps([event])[0];
    if (!step) {
      return;
    }
    this.sayWhatIsWrong(event);
    if (isCure(event)) {
      this.glowWithHealth(slotRef(event.user, event.slot ?? 0));
    }
    if (event.type === 'stat-stage-changed') {
      this.showStreaks(slotRef(event.user, event.slot ?? 0), event.stages);
    }
    const cue = battleEventSound(event);
    const waits = event.type === 'ball-thrown' ? this.ballWaitsMs() : 0;
    if (cue?.at === 'line' && waits > 0) {
      this.time.delayedCall(waits, () => audioManager.play(cue.name));
    } else if (cue?.at === 'line') {
      audioManager.play(this.slowWobble(event) ? 'ballLastShake' : cue.name);
    }
    if (event.type === 'ball-thrown') {
      this.throwBallSprite();
      return;
    }
    if (event.type === 'catch-shake') {
      if (this.slowWobble(event)) {
        this.beginLastWobble();
        return;
      }
      if (this.ballSprite) {
        this.tweens.add({ targets: this.ballSprite, angle: { from: -24, to: 24 }, duration: 110, yoyo: true, repeat: 1 });
      }
      return;
    }
    if (event.type === 'broke-free') {
      this.endLastWobble();
      this.ballSprite?.destroy();
      this.ballSprite = undefined;
      const enemy = slotRef('enemy', 0);
      const out = this.standOnSpot(enemy)?.setScale(combatantSpot('enemy', 0, this.state.unitCount, this.fieldRise).scale);
      if (BALL_THROW && out && !prefersReducedMotion()) {
        this.breakOut(out);
      }
      return;
    }

    if (event.type === 'caught') {
      this.endLastWobble();
      // The pack is the next place it is drawn, as a menu's `<img>`: its sprite
      // is held from now, the shiny one too, which boot does not hold.
      const kept = this.state.enemy.pokemon;
      void keepPicturesLoaded([publicAssetUrl(pokemonSpritePath('front', kept.base.dexId, kept.shiny))]);
      const caught = this.spriteFor(slotRef('enemy', 0));
      flashScreen(this.cameras.main, 180, [255, 255, 255]);
      if (caught) {
        this.tweens.add({
          targets: caught,
          scaleX: caught.scaleX * 0.7,
          scaleY: caught.scaleY * 0.7,
          alpha: 0,
          duration: 320,
          ease: 'Quad.in',
        });
      }
      this.bringOver(kept);
      return;
    }

    if (event.type === 'fainted') {
      const ref = slotRef(event.user, event.slot ?? 0);
      const fallen = this.displayed.get(plateKey(ref.side, ref.slot));
      if (fallen) {
        this.fallen.add(fallen);
      }
      // From the spot, never from wherever a lunge or a flash had left it, so
      // the fall ends in the same place however quickly the lines were read.
      const sprite = this.standOnSpot(ref);
      if (sprite && LAST_FALL && !prefersReducedMotion()) {
        this.goDown(ref, sprite);
      } else if (sprite) {
        this.tweens.add({
          targets: sprite,
          y: sprite.y + FAINT_DROP,
          alpha: 0,
          duration: 500,
          ease: 'Quad.in',
        });
      }
      // Its plate goes with it, as FireRed's healthbox does: left up, an empty
      // bar stood over an empty spot (the menus hunt, 2 Dec 2026). The next
      // one sent out draws a plate of its own (`drawInSlot`).
      const plate = this.plateFor(ref);
      if (plate) {
        this.tweens.add({
          targets: plate.container,
          // From where it stands, which on a phone turned mid-fight is not where it was drawn.
          x: `${ref.side === 'player' ? '+' : '-'}=${FAINT_PLATE_SLIDE}`,
          alpha: 0,
          delay: FAINT_PLATE_DELAY_MS,
          duration: 260,
          ease: 'Quad.in',
        });
      }
      return;
    }

    if (event.type === 'enemy-sent-out') {
      this.refreshEnemyCombatant(slotRef('enemy', event.slot ?? 0));
      if (event.again === undefined) {
        this.comeOut(slotRef('enemy', event.slot ?? 0));
      } else {
        this.getUp(slotRef('enemy', event.slot ?? 0));
        this.stayer?.again?.();
      }
      return;
    }

    // A move that names itself and nothing else - a spread move's opening line -
    // has no target to lunge at yet: each target's own `spread-damage` carries
    // the lunge, so the naming line is left to be read.
    if (event.type === 'used-move' && event.spread) {
      this.spreadMove = event.move;
      return;
    }

    if (event.type === 'used-move' || event.type === 'spread-damage') {
      const attackerRef = slotRef(step.actor ?? 'player', step.actorSlot);
      const attacker = this.spriteFor(attackerRef);
      if (!attacker) {
        return;
      }
      const home = combatantSpot(attackerRef.side, attackerRef.slot, this.state.unitCount, this.fieldRise).x;
      const direction = event.user === 'player' ? 16 : -16;
      // The blow lands on a clock of its own rather than on the lunge's own
      // completion, because the attacker can faint or be replaced before its
      // lunge is home - and the hit it was reporting still has to reach the
      // other side's bar.
      const targetRef = step.target ? slotRef(step.target, step.targetSlot) : undefined;
      const struckPlate = targetRef ? this.plateFor(targetRef) : undefined;
      const struck = targetRef ? this.displayed.get(plateKey(targetRef.side, targetRef.slot)) : undefined;
      const still = prefersReducedMotion();
      const size =
        HIT_STOP && !still && targetRef && struck
          ? blowSize(
              { target: targetRef.side, targetSlot: targetRef.slot, damage: step.hpDelta, targetMaxHp: struck.maxHp },
              this.pendingCombatMessages.map((pending) => pending.event),
            )
          : 'small';
      const big = size !== 'small';
      const blow = size !== 'small' && BIG_HIT_BLOW && targetRef ? blowOn(targetRef.side, BLOWS[size]) : null;
      if (targetRef) {
        this.showMove(event.type === 'used-move' ? event.move : this.spreadMove, attackerRef, targetRef, blow !== null);
      }
      if (event.type === 'used-move' && this.pendingCombatMessages[0]?.event?.type === 'missed') {
        this.sidestep(attackerRef.side === 'player' ? 'enemy' : 'player');
      }
      const away = targetRef ? this.blowHeading(attackerRef, targetRef) : { x: Math.sign(direction), y: 0 };
      // Out from its spot and back to it, not from wherever the sprite happens
      // to be: a lunge that began while the entrance slide or another lunge was
      // still moving it used to come home sixteen pixels short.
      if (blow) {
        const share = (through: number): number => lungeShare(through * LUNGE_MS, LUNGE_LANDS_MS, LUNGE_MS - LUNGE_LANDS_MS, blow);
        const seat = this.seatedY(attackerRef);
        // A back picture ends in a straight cut on the panel's edge, so the player's never leaves the ground.
        const climb = attackerRef.side === 'enemy' ? away.y * blow.lungePx : 0;
        this.tweens.add({
          targets: attacker,
          x: { from: home, to: home + away.x * blow.lungePx, ease: share },
          y: { from: seat, to: seat + climb, ease: share },
          duration: LUNGE_MS,
          onComplete: () => attacker.setPosition(home, seat),
        });
      } else {
        this.tweens.add({
          targets: attacker,
          x: { from: home, to: home + direction },
          yoyo: true,
          duration: LUNGE_LEG_MS,
          repeat: 1,
        });
      }
      // A plate built since the blow was thrown is drawn from the state the
      // blow already landed in - for whoever was sent into that slot since,
      // or for the Pokemon that evolved in it - so the blow has nothing left
      // to say to it, and walking it again took the HP off twice.
      const standing = (): Phaser.GameObjects.Image | undefined =>
        targetRef && struck && this.plateFor(targetRef) === struckPlate && !this.fallen.has(struck) ? this.spriteFor(targetRef) : undefined;
      if (targetRef?.side === 'player' && step.hpDelta > 0) {
        this.stayer?.aims(LUNGE_LANDS_MS);
      }
      const land = (): void => {
        if (targetRef?.side === 'enemy') {
          this.stayer?.struck();
        }
        if (!still) {
          const shake = blow?.shake ?? (big ? BIG_HIT_SHAKE : { ms: 60, strength: 0.003 });
          this.cameras.main.shake(shake.ms, shake.strength);
        }
        const target = standing();
        if (blow && targetRef) {
          this.throwBack(targetRef, target, away, blow);
        } else if (target && targetRef) {
          if (!big) {
            // A big one has stood white since the picture stopped.
            target.setTintFill(0xffffff);
          }
          this.tweens.add({
            targets: target,
            alpha: { from: 1, to: 0.35 },
            yoyo: true,
            duration: 90,
            repeat: 1,
            onComplete: () => target.clearTint(),
          });
          if (big) {
            // Knocked back from whoever struck it, and home: from its spot, as the lunge is.
            const spot = combatantSpot(targetRef.side, targetRef.slot, this.state.unitCount, this.fieldRise).x;
            this.tweens.add({ targets: target, x: { from: spot + Math.sign(direction) * BIG_HIT_KNOCK_PX, to: spot }, duration: BIG_HIT_KNOCK_MS, ease: 'Quad.inOut' });
          }
        }
        if (targetRef && this.plateFor(targetRef) === struckPlate) {
          this.animateHpDelta(targetRef, step.hpDelta);
        }
      };
      this.time.delayedCall(LUNGE_LANDS_MS, () => {
        if (cue?.at === 'impact') {
          audioManager.play(big ? 'hitHeavy' : cue.name, { taken: targetRef?.side === 'player' });
        }
        // Only a blow that took HP shakes the screen and blinks its target:
        // Growl landing like a Tackle read as a hit that did no damage.
        if (step.hpDelta <= 0) {
          return;
        }
        if (!big) {
          land();
          return;
        }
        const target = standing();
        target?.setTintFill(0xffffff);
        if (blow && targetRef && target) {
          this.meetBlow(targetRef, target, away, blow);
        }
        const winning =
          LAST_FALL && targetRef && this.state.outcome === 'victory' && winsIt({ target: targetRef.side, targetSlot: targetRef.slot }, this.pendingCombatMessages.map((pending) => pending.event));
        if (winning) {
          this.darkenField(1);
        }
        this.holdPicture(() => {
          if (winning) {
            this.slowForMs = 0;
            this.easeSlowness(0);
          }
          land();
        }, blow?.holdMs);
      });
      return;
    }

    if (step.target) {
      this.animateHpDelta(slotRef(step.target, step.targetSlot), step.hpDelta);
    }
    if (step.alsoHp) {
      this.animateHpDelta(slotRef(step.alsoHp.side, step.alsoHp.slot), step.alsoHp.hpDelta);
    }
  }

  /** Which way a blow goes across the field, as a whole step of it. */
  private blowHeading(from: SlotRef, to: SlotRef): { readonly x: number; readonly y: number } {
    const spot = ({ side, slot }: SlotRef) => combatantSpot(side, slot, this.state.unitCount, this.fieldRise);
    const [a, b] = [spot(from), spot(to)];
    const far = Math.max(1, Math.hypot(b.x - a.x, b.ground - a.ground));
    return { x: (b.x - a.x) / far, y: (b.ground - a.ground) / far };
  }

  /** Where the picture stops: the target shoved already, and the star on the side of it that was struck. */
  private meetBlow(ref: SlotRef, target: Phaser.GameObjects.Image, away: { readonly x: number; readonly y: number }, blow: BlowStrength): void {
    const { x, scale } = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
    const seat = this.seatedY(ref);
    const shoved = blow.knockPx * SHOVED;
    target.setPosition(Math.round(x + away.x * shoved), Math.round(seat + away.y * shoved));
    this.hitBurst ??= new HitBurst(this);
    this.hitBurst.show(ref.side === 'player' ? 'hurt' : 'hit', x - away.x * 14 * scale, seat - away.y * 8 * scale, blow.starPx, scale);
  }

  /** What it lets go into: the target thrown back and home, the star burst, and the field red if it was the player's. */
  private throwBack(ref: SlotRef, target: Phaser.GameObjects.Image | undefined, away: { readonly x: number; readonly y: number }, blow: BlowStrength): void {
    const { x } = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
    const seat = this.seatedY(ref);
    if (target) {
      this.tweens.add({
        targets: target,
        x: { from: x, to: x + away.x * blow.knockPx, ease: knockShare },
        y: { from: seat, to: seat + away.y * blow.knockPx, ease: knockShare },
        duration: KNOCK_MS,
        onComplete: () => target.clearTint().setPosition(x, seat),
      });
      this.time.delayedCall(KNOCK_WHITE_MS, () => target.clearTint());
    }
    let hurt: Phaser.GameObjects.Graphics | undefined;
    if (ref.side === 'player' && redAgain(this.time.now, this.hurtRedAtMs)) {
      this.hurtRedAtMs = this.time.now;
      hurt = this.hurtField ??= this.add.graphics().setDepth(2.4);
    }
    this.tweens.addCounter({
      from: 0,
      to: KNOCK_MS,
      duration: KNOCK_MS,
      onUpdate: (tween: Phaser.Tweens.Tween) => {
        const since = tween.getValue() ?? KNOCK_MS;
        this.hitBurst?.advance(since);
        hurt?.clear().fillStyle(0xd02020, hurtRed(since)).fillRect(-MAX_STAGE_WIDTH, -MAX_UPRIGHT_STAGE_HEIGHT, MAX_STAGE_WIDTH * 3, MAX_UPRIGHT_STAGE_HEIGHT * 3);
      },
      onComplete: () => {
        this.hitBurst?.advance(Number.POSITIVE_INFINITY);
        hurt?.clear();
      },
    });
  }

  /**
   * Stands the whole picture still for a big blow, then lets `after` land it.
   * The scene's own clocks stop with it, so a lunge, a bar and a line that
   * moves on by itself all wait and none of them jumps when they go again.
   */
  private holdPicture(after: () => void, ms = HIT_STOP_MS): void {
    this.hitStop ??= new HitStop();
    this.hitStop.hold(ms, () => {
      this.holdClocks(false);
      after();
    });
    this.holdClocks(true);
  }

  /** The winning blow's throw, seen slowly: the fight's own clocks crawl, and are back to speed inside half a second. */
  private easeSlowness(deltaMs: number): void {
    if (this.slowForMs === undefined) {
      return;
    }
    this.slowForMs += deltaMs;
    if (this.slowForMs >= SLOW_MS) {
      this.endSlowness();
      return;
    }
    this.pace(slowness(this.slowForMs));
    this.darkenField(1 - this.slowForMs / SLOW_MS);
  }

  /** Back to speed now, and the field light: a press, or the time being up. */
  private endSlowness(): void {
    if (this.slowForMs === undefined) {
      return;
    }
    this.slowForMs = undefined;
    this.pace(1);
    this.darkenField(0);
  }

  private pace(share: number): void {
    if (this.time) {
      this.time.timeScale = share;
    }
    if (this.tweens) {
      this.tweens.timeScale = share;
    }
  }

  /** The field dark behind the Pokemon and nothing else, by this much of its darkest. */
  private darkenField(share: number): void {
    this.winDark ??= this.add.graphics().setDepth(1.9);
    this.winDark.clear();
    if (share > 0) {
      this.winDark.fillStyle(0x080818, WIN_DARKEST * share).fillRect(-MAX_STAGE_WIDTH, -MAX_UPRIGHT_STAGE_HEIGHT, MAX_STAGE_WIDTH * 3, MAX_UPRIGHT_STAGE_HEIGHT * 3);
    }
  }

  /** A fainted one drops behind the ground it stands on, a whole row of its picture at a time, and the ground puffs up. */
  private goDown(ref: SlotRef, sprite: Phaser.GameObjects.Image): void {
    const { x, ground, scale } = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
    const seat = sprite.y;
    // Every row of the picture that is over the ground line: a flier has some way to come before it is behind it.
    const rows = Math.ceil((ground - seat) / scale + PIC_ROWS / 2);
    this.tweens.add({
      targets: sprite,
      y: { from: seat, to: seat + rows * scale, ease: (through: number) => sunk(through * FALL_MS, rows) / rows },
      duration: FALL_MS,
      onUpdate: () => sprite.setCrop(0, 0, PIC_ROWS, Math.max(0, rows - Math.round((sprite.y - seat) / scale))),
      onComplete: () => sprite.setAlpha(0),
    });
    const dust = (this.fallDust ??= this.add.graphics().setDepth(2.5));
    this.tweens.addCounter({
      from: 0,
      to: DUST_OVER_MS,
      duration: DUST_OVER_MS,
      onUpdate: (tween: Phaser.Tweens.Tween) => {
        dust.clear();
        for (const puff of fallDust(tween.getValue() ?? DUST_OVER_MS)) {
          dust.fillStyle(puff.ink, 1).fillRect(Math.round(x) + (puff.x - Math.floor(puff.size / 2)) * scale, Math.round(ground) + (puff.y - puff.size) * scale, puff.size * scale, puff.size * scale);
        }
      },
      onComplete: () => dust.clear(),
    });
  }

  /** And up again, the way it went, for one who did not go down as far as somebody is concerned (`TrainerBattle.again`). */
  private getUp(ref: SlotRef): void {
    const sprite = this.spriteFor(ref);
    if (!sprite || !LAST_FALL || prefersReducedMotion()) {
      return;
    }
    const { ground, scale } = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
    const seat = sprite.y;
    const rows = Math.ceil((ground - seat) / scale + PIC_ROWS / 2);
    sprite.setY(seat + rows * scale).setCrop(0, 0, PIC_ROWS, 0);
    this.tweens.add({
      targets: sprite,
      y: { from: seat + rows * scale, to: seat, ease: (through: number) => 1 - sunk((1 - through) * FALL_MS, rows) / rows },
      duration: FALL_MS * 0.7,
      onUpdate: () => sprite.setCrop(0, 0, PIC_ROWS, Math.max(0, rows - Math.round((sprite.y - seat) / scale))),
      onComplete: () => sprite.setCrop(),
    });
  }

  private holdClocks(held: boolean): void {
    if (this.time) {
      this.time.paused = held;
    }
    if (this.tweens) {
      // Not `paused`: a paused manager keeps the wall clock, and hands every
      // tween the whole of the stop at once when it goes again.
      this.tweens.timeScale = held ? 0 : 1;
    }
  }

  /**
   * The attack itself, crossing from one to the other in time for the blow. A
   * move that missed names nobody it reached, and is only its lean, as FireRed's
   * is; so is one a Pokemon used on itself.
   */
  private showMove(name: string | undefined, from: SlotRef, to: SlotRef, starred: boolean): void {
    const attacker = this.displayed.get(plateKey(from.side, from.slot));
    const move = attacker?.moves.find(({ base }) => base.name === name);
    const look = move ? moveLook(move.base) : null;
    const target = this.displayed.get(plateKey(to.side, to.slot));
    if (!look || !attacker || !target || from.side === to.side || prefersReducedMotion()) {
      return;
    }
    const middle = (ref: SlotRef, dexId: number) => {
      const spot = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
      return { x: spot.x, y: seatedSpriteY(spot, ref.side, dexId), scale: spot.scale };
    };
    const at = middle(to, target.base.dexId);
    this.movePictures ??= new MovePictures(this);
    this.movePictures.play(look, LUNGE_LANDS_MS, middle(from, attacker.base.dexId), at, at.scale, starred);
  }

  /**
   * The move it has just learned, thrown at the patch of grass the foe it beat
   * has left (`feel/showsOff.ts`): never at one still standing, which would be
   * a blow that did nothing. Read on before it has begun, it is not done, or it
   * would be thrown at whoever is sent out next.
   */
  private showsOff(pokemon: PokemonInstance, move: MoveBase): void {
    const from = playerSlotOf(this.state, pokemon);
    const left = slotsOf(this.state, 'enemy').find(({ side, slot }) => {
      const foe = this.displayed.get(plateKey(side, slot));
      return foe !== undefined && this.fallen.has(foe);
    });
    if (!SHOWS_OFF || !from || !left || pokemon.isFainted || prefersReducedMotion()) {
      return;
    }
    // This line's own number: it is counted once it is up (`showNextCombatMessage`).
    const line = this.combatLinesShown + 1;
    const middle = (ref: SlotRef, dexId: number) => {
      const spot = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
      return { x: spot.x, y: seatedSpriteY(spot, ref.side, dexId), scale: spot.scale };
    };
    this.time.delayedCall(SHOWS_OFF_AFTER_MS, () => {
      const sprite = this.spriteFor(from);
      if (this.combatLinesShown !== line || !sprite) {
        return;
      }
      const home = middle(from, pokemon.base.dexId);
      const at = middle(left, this.displayed.get(plateKey(left.side, left.slot))?.base.dexId ?? pokemon.base.dexId);
      const look = shownOff(move);
      if (look) {
        this.movePictures ??= new MovePictures(this);
        this.movePictures.play(look, LUNGE_LANDS_MS, home, at, at.scale, false);
      }
      this.tweens.add({ targets: sprite, x: { from: home.x, to: home.x + 16 }, yoyo: true, duration: LUNGE_LEG_MS, repeat: 1 });
      this.time.delayedCall(LUNGE_LANDS_MS, () => audioManager.play(heardOff(move), { loudness: SHOWS_OFF_LOUDNESS }));
      this.time.delayedCall(LUNGE_LANDS_MS + PLEASED_AFTER_MS, () => {
        // Read on by now, it may be out of the field, or somebody else's turn.
        if (this.combatLinesShown === line && this.spriteFor(from) === sprite) {
          this.tweens.add({ targets: sprite, y: { from: home.y, to: home.y - PLEASED_PX }, yoyo: true, duration: PLEASED_UP_MS });
        }
      });
    });
  }

  /**
   * The one just caught comes over to stand by the player's own
   * (`feel/caughtJoins.ts`), and the plate it had as a foe goes. In a double
   * battle there is no room beside the two already there.
   */
  private bringOver(caught: PokemonInstance): void {
    const ball = this.ballSprite;
    if (!CAUGHT_JOINS || !ball || this.state.unitCount > 1) {
      return;
    }
    const still = prefersReducedMotion();
    const spot = combatantSpot('player', 0, 1, this.fieldRise);
    const stood = (sprite: Phaser.GameObjects.Image, dexId: number): Stood => ({ sprite, seat: seatedSpriteY(spot, 'player', dexId), ground: spot.ground, scale: spot.scale });
    const { dexId } = caught.base;
    const friend = this.add
      .image(spot.x - BESIDE_PX, seatedSpriteY(spot, 'player', dexId), this.spriteTexture('player', caught))
      .setScale(spot.scale)
      .setDepth(1.95);
    const mine = unitAt(this.state, slotRef('player', 0))?.pokemon;
    const partner = mine && !mine.isFainted ? this.standOnSpot(slotRef('player', 0)) : undefined;
    this.tweens.killTweensOf(ball);
    this.joinsYou = new JoinsYou(this, {
      ball,
      friend: stood(friend, dexId),
      partner: partner && mine ? stood(partner, mine.base.dexId) : undefined,
      still,
      onOpen: () => {
        if (!still) {
          audioManager.play('ballOpen');
        }
      },
    });
    const plate = this.plateFor(slotRef('enemy', 0));
    if (plate) {
      this.tweens.add({ targets: plate.container, x: -FAINT_PLATE_SLIDE, alpha: 0, delay: FAINT_PLATE_DELAY_MS, duration: 260, ease: 'Quad.in' });
    }
  }

  /** Out of a ball where it stands, as its line is read (`feel/sendOut.ts`). */
  private comeOut(ref: SlotRef): void {
    const sprite = this.spriteFor(ref);
    if (!SEND_OUT || !sprite || prefersReducedMotion()) {
      return;
    }
    const spot = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
    const middle = { x: spot.x, y: spot.ground - 14 };
    const ball = this.add.image(middle.x, middle.y, iconTextureKey(itemIconName('poke-ball'))).setDepth(3);
    const glow = this.add.graphics().setDepth(3.1);
    sprite.setScale(0).setTintFill(BALL_LIGHT);
    this.ballTrip(
      ref,
      SEND_OUT_MS,
      (ms) => {
        const now = comingOut(ms, ref.side === 'player' ? -1 : 1);
        ball.setVisible(now.ball !== null);
        if (now.ball) {
          ball.setPosition(middle.x + now.ball.x, middle.y + now.ball.y).setAngle(now.ball.angle);
        }
        glow.clear();
        now.bits.forEach(({ x, y, size }, index) => glow.fillStyle(index % 4 === 0 ? BALL_RED : BALL_LIGHT, 1).fillRect(middle.x + x, middle.y + y, size, size));
        sprite.setScale(spot.scale * (now.out?.size ?? 0));
        if (now.out && !now.out.lit) {
          sprite.clearTint();
        }
      },
      () => {
        ball.destroy();
        glow.destroy();
        sprite.setScale(spot.scale).clearTint();
      },
    );
  }

  /** Called back: red as FireRed has it, and down into its ball. */
  private intoBall(ref: SlotRef, sprite: Phaser.GameObjects.Image): void {
    const spot = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
    const seat = sprite.y;
    const ball = this.add.image(spot.x, spot.ground - 8, iconTextureKey(itemIconName('poke-ball'))).setDepth(3);
    this.ballTrip(
      ref,
      CALL_BACK_MS,
      (ms) => {
        const { size, along } = goingBack(ms);
        sprite.setScale(spot.scale * size).setY(Math.round(seat + (spot.ground - 8 - seat) * along));
      },
      () => {
        ball.destroy();
        sprite.setAlpha(0).setScale(spot.scale).setY(seat);
      },
    );
  }

  /** One trip in or out of a ball, a slot at a time: a new one has the last one's end first. */
  private ballTrip(ref: SlotRef, lasts: number, at: (ms: number) => void, over: () => void): void {
    const key = plateKey(ref.side, ref.slot);
    this.ballTrips ??= new Map();
    this.ballTrips.get(key)?.();
    const playing: Phaser.Tweens.Tween | undefined = this.tweens.addCounter({
      from: 0,
      to: lasts,
      duration: lasts,
      onUpdate: (tween: Phaser.Tweens.Tween) => at(tween.getValue() ?? lasts),
      onComplete: () => this.ballTrips?.get(key)?.(),
    });
    this.ballTrips.set(key, () => {
      this.ballTrips?.delete(key);
      // Optional: a test's stand-in clock hands nothing back.
      playing?.remove();
      over();
    });
    at(0);
  }

  /** Health back, or a cure, seen on whoever has it (`feel/healGlow.ts`). */
  private glowWithHealth(ref: SlotRef): void {
    const key = plateKey(ref.side, ref.slot);
    const pokemon = this.displayed.get(key);
    if (!HEAL_GLOW || !pokemon || prefersReducedMotion()) {
      return;
    }
    const spot = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
    this.movePictures ??= new MovePictures(this);
    this.movePictures.also(key, healBits, HEAL_GLOW_MS, { x: spot.x, y: seatedSpriteY(spot, ref.side, pokemon.base.dexId) }, spot.scale);
  }

  /** Bands of light up or down a Pokemon, on its own shape: its picture again, all one colour, a few rows of it at a time (`feel/statStreaks.ts`). */
  private showStreaks(ref: SlotRef, stages: number): void {
    const sprite = this.spriteFor(ref);
    if (!STAT_STREAKS || !sprite || prefersReducedMotion()) {
      return;
    }
    const shown = this.displayed.get(plateKey(ref.side, ref.slot));
    const bands: Phaser.GameObjects.Image[] = [];
    this.tweens.addCounter({
      from: 0,
      to: STREAKS_MS,
      duration: STREAKS_MS,
      onUpdate: (tween: Phaser.Tweens.Tween) => {
        const ms = tween.getValue() ?? STREAKS_MS;
        const now = this.displayed.get(plateKey(ref.side, ref.slot)) === shown ? streaksAt(ms, stages, sprite.height) : [];
        now.forEach(({ top, rows, part }, index) => {
          const band = (bands[index] ??= this.add.image(0, 0, sprite.texture.key)).setTintFill((stages > 0 ? RAISED_INKS : LOWERED_INKS)[part]);
          band.setPosition(sprite.x, sprite.y).setOrigin(sprite.originX, sprite.originY).setScale(sprite.scaleX, sprite.scaleY);
          band.setDepth(sprite.depth + 0.0005).setCrop(0, top, sprite.width, rows).setAlpha(streakStrength(ms)).setVisible(true);
        });
        bands.slice(now.length).forEach((band) => band.setVisible(false));
      },
      onComplete: () => bands.forEach((band) => band.destroy()),
    });
  }

  /** The one a missed attack was after, out of its way (`feel/sidestep.ts`). Only where there is one it can have been. */
  private sidestep(side: BattleSide): void {
    const standing = slotsOf(this.state, side).filter((ref) => (this.displayedHp.get(plateKey(ref.side, ref.slot)) ?? 0) > 0);
    const sprite = standing.length === 1 ? this.spriteFor(standing[0]) : undefined;
    if (!SIDESTEP || !sprite || prefersReducedMotion()) {
      return;
    }
    const ref = standing[0];
    const home = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise).x;
    const seat = this.seatedY(ref);
    const back = side === 'enemy' ? 1 : -1;
    let left: Phaser.GameObjects.Image | undefined;
    this.tweens.add({
      targets: sprite,
      x: { from: home, to: home + 1, ease: (through: number) => back * sidestepAt(through * SIDESTEP_MS).x },
      y: { from: seat, to: seat - 1, ease: (through: number) => sidestepAt(through * SIDESTEP_MS).up },
      delay: Math.max(0, LUNGE_LANDS_MS - SIDESTEP_LEADS_MS),
      duration: SIDESTEP_MS,
      onStart: () => {
        left = this.add.image(home, seat, sprite.texture.key).setOrigin(sprite.originX, sprite.originY).setScale(sprite.scaleX, sprite.scaleY);
        left.setDepth(sprite.depth - 0.0005);
      },
      onUpdate: (tween: Phaser.Tweens.Tween) => left?.setAlpha(leftBehind(tween.elapsed)),
      onComplete: () => {
        left?.destroy();
        sprite.setPosition(home, seat);
      },
    });
  }

  /** The line that says what is wrong with one of them shows it on them too. */
  private sayWhatIsWrong(event: BattleEvent): void {
    const ailment = ailmentOn(event);
    if (ailment && 'user' in event && event.user) {
      this.signMs = 0;
      this.showAilment(slotRef(event.user, event.slot ?? 0), ailment);
    }
  }

  private showAilment(ref: SlotRef, ailment: StatusName, sign = false): void {
    const pokemon = this.displayed.get(plateKey(ref.side, ref.slot));
    if (!AILMENTS_SHOW || !pokemon || !this.spriteFor(ref)?.visible || prefersReducedMotion()) {
      return;
    }
    const spot = combatantSpot(ref.side, ref.slot, this.state.unitCount, this.fieldRise);
    this.movePictures ??= new MovePictures(this);
    this.movePictures.also(plateKey(ref.side, ref.slot), (ms) => ailmentBits(ailment, ms, sign), ailmentMs(ailment), { x: spot.x, y: seatedSpriteY(spot, ref.side, pokemon.base.dexId) }, spot.scale);
  }

  /** While the player is choosing, whoever has something wrong gives a small sign of it now and then, the two sides by turns. */
  private showSigns(deltaMs: number): void {
    const choosing = this.mode === 'main' || this.mode === 'moves' || this.mode === 'target';
    if (!choosing || !AILMENTS_SHOW) {
      return;
    }
    const before = this.signMs;
    this.signMs += deltaMs;
    (['enemy', 'player'] as const).forEach((side, turn) => {
      const due = (ms: number): number => Math.floor((ms + (turn * SIGN_EVERY_MS) / 2) / SIGN_EVERY_MS);
      if (due(this.signMs) === due(before)) {
        return;
      }
      for (const ref of slotsOf(this.state, side)) {
        const shown = this.shownStatus.get(plateKey(ref.side, ref.slot));
        const ailment = shown?.primary ?? (shown?.confused ? 'confusion' : null);
        if (ailment && (this.displayedHp.get(plateKey(ref.side, ref.slot)) ?? 0) > 0) {
          this.showAilment(ref, ailment, true);
        }
      }
    });
  }

  /** A bar of the player's own that has fallen low beats like a heart, over the bar itself. */
  private beatLowBars(deltaMs: number): void {
    if (!LOW_HEALTH_BEATS || prefersReducedMotion()) {
      return;
    }
    this.lowMs += deltaMs;
    const lit = lowBeat(this.lowMs);
    // Optional: a test's stand-in has no plates.
    for (const [key, plate] of this.plates ?? []) {
      const maxHp = key.startsWith('player') ? (this.displayed.get(key)?.maxHp ?? 0) : 0;
      const hp = this.displayedHp.get(key) ?? 0;
      if (!maxHp) {
        continue;
      }
      if (!plate.lowBeat) {
        if (!isLow(hp, maxHp)) {
          continue;
        }
        plate.lowBeat = this.add.graphics();
        plate.container.add(plate.lowBeat);
      }
      plate.lowBeat.clear();
      if (lit > 0 && isLow(hp, maxHp)) {
        const { barX: x, barY: y, barWidth: width } = plate;
        const filled = Math.round((width - 4) * (hp / maxHp));
        // The edge, two pixels of it, the empty part gone dark red, and what is left gone pale: the less there is left, the more of it is the red.
        plate.lowBeat.fillStyle(0xf05040, lit).fillRect(x - 1, y - 1, width + 2, 2).fillRect(x - 1, y + 7, width + 2, 2).fillRect(x - 1, y + 1, 2, 6).fillRect(x + width - 1, y + 1, 2, 6);
        plate.lowBeat.fillStyle(0xb02820, lit).fillRect(x + 2 + filled, y + 2, width - 4 - filled, 4);
        plate.lowBeat.fillStyle(0xffe8d8, lit).fillRect(x + 2, y + 2, filled, 4);
      }
    }
  }

  private returnToWorld(): void {
    if (this.isTransitioning) {
      return;
    }
    this.isTransitioning = true;
    if (this.stillToJump) {
      this.runForIt(BOLTS_MS, boltsAt);
    }
    this.cameras.main.fadeOut(BOLTS_MS, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.completeReturnToWorld());
  }

  private completeReturnToWorld(): void {
    // A lost raid is already on its way to the result screen. The faint
    // narration completing behind it must not race the hub in first and skip it.
    if (this.pendingResultScreen) {
      return;
    }

    if (this.exhibition) {
      const won = this.state.outcome === 'victory';
      const bout = this.exhibition;
      if ('dojo' in bout) {
        this.scene.start('base', {
          room: 'battle-arena',
          at: bout.at,
          facing: 'up',
          dojoBout: { opponent: bout.dojo, won, ...(bout.run ? { run: bout.run } : {}), ...(bout.boutId ? { boutId: bout.boutId } : {}) },
        });
        return;
      }
      this.scene.start('base', {
        room: 'raid-arena',
        at: bout.at,
        ...(bout.facing ? { facing: bout.facing } : {}),
        ...(bout.practice
          ? { practice: { leader: bout.practice, won } }
          : { bout: { rival: bout.rival, won, ...(bout.boutId ? { boutId: bout.boutId } : {}) } }),
      });
      return;
    }

    if (this.returnScene && this.scene.manager.keys[this.returnScene]) {
      this.scene.start(this.returnScene);
      return;
    }

    if (this.pendingHubTransition) {
      const home = homeAfterRaid();
      if (this.scene.manager.keys[home.key]) {
        this.scene.start(home.key, home.data);
      } else {
        this.scene.start('title');
      }
      return;
    }

    if (this.launchedFromWorld) {
      // HP and primary status live on party Pokemon. Battle-only stages and confusion
      // live exclusively in BattleState and are discarded with this scene.
      if (this.trainer && this.state.outcome === 'victory') {
        this.defeatedTrainerIds.add(this.trainer.id);
        this.runSession?.manager.registerTrainerDefeat();
      }
      this.settleGuard();
      this.noteFirstCatchFight();
      this.persistActivePokemonHp();
      // Typed as the whole carriage, so a field the world packed and this
      // scene forgot to hand back is a compile error rather than a raid that
      // quietly loses its hunter.
      const carriage: RaidCarriage = {
        party: this.party,
        // The same bag object the raid walked in with, handed back explicitly:
        // an item drunk in this fight is gone from the supplies the overworld,
        // the extraction settlement and the stash all read.
        bag: this.bag,
        caughtPokemonStash: this.caughtPokemonStash,
        runSession: this.runSession,
        defeatedTrainerIds: [...this.defeatedTrainerIds],
        unclaimedBossGear: this.unclaimedBossGear,
        collectedLootIds: [...this.collectedLootIds],
        seenPrizeIds: [...this.seenPrizeIds],
        activatedPoiIds: [...this.activatedPoiIds],
        returnLocation: this.returnLocation,
        hunterState:
          this.trainer && this.state.outcome === 'victory' && this.hunterBattle && this.hunterState
            ? { ...this.hunterState, defeated: true }
            : this.hunterState,
        rivalAceShown: this.rivalAceShown,
        packedCatch: this.packedCatch,
        joy: joyAfter(this.state.outcome, this.trainer !== undefined),
      };
      this.scene.start('world', carriage);
    }
  }

  private resolveRunWipe(): void {
    if (!this.runSession || this.pendingHubTransition) {
      return;
    }

    // What the raid was still carrying when it ended - the bag it deployed
    // with, spent down by this fight. The persisted save's bag was read here
    // once; that is the free-roam inventory and has nothing to do with the
    // raid, so a wipe report priced supplies the raid never carried.
    const carriedOut = this.bag.toJSON();
    const result = this.hunterBattle
      ? resolveHunterBattleLoss(this.runSession, carriedOut)
      : this.runSession.manager.resolveWipe(undefined, carriedOut);
    const snapshot = this.runSession.manager.snapshot();
    // The pack is also what divides the loss: only a secured supply still in it
    // comes home, and only what is still in it was destroyed with the raid.
    const wipe = buildWipeSettlement(snapshot.secureSlot.items ?? [], carriedOut);
    // A raid lost in a fight walked exactly as much ground as one that got
    // home, so its survey is written here too - and the map the record is
    // against is the raid's own, which the plan names.
    const raidMapId = this.runSession.plan?.insertion.mapId;
    // The grey valley with their bag in it has nothing playing over it: what lost has to say comes with the card.
    audioManager.stopTheme();
    // Asked before anything is written: a raid another tab has already settled
    // has nothing to lose, and every write below refuses it anyway.
    const settledElsewhere = !new SaveManager().ownsRaid(this.runSession.raidId);
    if (raidMapId) {
      new SaveManager().recordRaidEnded(
        raidMapId,
        'wiped',
        {
          width: getWorldMap(raidMapId).width,
          walked: this.runSession.surveyed ?? [],
          trodden: this.runSession.trodden ?? [],
        },
        { beaten: stayingAwayNext(getWorldMap(raidMapId).entities, this.runSession.pokemonMet), walk: this.runSession.walk, ending: { kind: 'fell', line: fellLine(this.state.player.pokemon.name) }, chased: { walk: this.runSession.chased, by: this.runSession.chasedBy, gasped: this.runSession.gasped } },
        this.runSession.manager.snapshot().elapsedMs,
        this.runSession.raidId,
      );
    }
    // And how the pack was laid out, for the same reason and in the same
    // breath: a raid lost in a fight arranged its pack exactly as much as one
    // that got home, and a layout that came back only from the endings that
    // happen in the overworld would be a promise kept three times in four.
    new SaveManager().recordContainerArrangements(this.bag.arrangement);
    const session = this.runSession;
    // Caught this raid and not secured: what was secured comes home anyway.
    const caughtAndLost = snapshot.caughtPokemon.filter((pokemon) => !result.bankedPokemon.includes(pokemon));
    const waiting = pokemonThatWait(caughtAndLost, snapshot);
    // What the raid had found waits where the fight was, for the next raid
    // only (`run/lostHaul.ts`).
    const lostHaul = this.returnLocation
      ? lostHaulOf(
          this.returnLocation.mapId,
          this.returnLocation.position,
          wipe.destroyedItems,
          session.broughtItems,
          waiting.map(serializePokemon),
        )
      : undefined;
    const settle = () =>
      new SaveManager().settleWipe(
        session.broughtPokemonIds,
        session.broughtItems,
        { ...session.stashSecureSlot, items: wipe.securedItems, caught: snapshot.caughtPokemon.filter((pokemon) => !caughtAndLost.includes(pokemon)) },
        // A secured Pokemon comes home in the state this battle left it in, which
        // after a lost raid is almost always fainted.
        deployedRaidCondition(session.broughtPokemonIds, snapshot),
        // The pack the party ran out in goes with the raid. It was never in the bag -
        // it is the bag - so nothing in the accounting above can name it, and the
        // secure container cannot protect it either.
        session.packItemId,
        session.raidId,
        // How it ended, how much clock it had used and who won, for the raid log (`run/raidLog.ts`).
        'fainted',
        snapshot.elapsedMs,
        lostHaul,
        { beatenBy: this.foeThatWon() },
      );
    const { saved, restocked } = settle();
    // Storage refused it: tried again at base, so the raid is not settled there
    // as abandoned when it was lost in this fight (`run/unsavedEnding.ts`).
    if (!saved && !settledElsewhere) {
      holdUnsavedEnding(() => settle().saved, () => new SaveManager().ownsRaid(session.raidId));
    }
    flashScreen(this.cameras.main, 220, [239, 68, 68]);
    this.cameras.main.shake(180, 0.009);
    audioManager.play('wipe');
    this.pendingHubTransition = true;
    this.pendingResultScreen = true;
    this.mode = 'finished';
    this.commandContainer.setVisible(false);
    // A lost raid is accounted for on the same screen a survived one is, so the
    // secure-slot decision reads the same either way.
    const contract = this.runSession?.plan?.contract;
    const report = buildExtractionReport({
      outcome: 'WIPED',
      cause: 'defeated',
      ...(contract
        ? {
            contract: wipedContractReport(
              contract,
              new SaveManager().load()?.raidProgress ?? DEFAULT_RAID_PROGRESS,
            ),
          }
        : {}),
      snapshot,
      durationMs: snapshot.durationMs,
      // A thing found for a favour that is done is nobody's errand (`favoursInHand`).
      favoursInHand: favoursInHand(new SaveManager().load()?.raidProgress),
      lost: { pokemon: result.lostPokemon, items: wipe.destroyedItems },
      // What of it waits where the fight was, one raid: the haul this raid wrote.
      ...(lostHaul && !settledElsewhere ? { waiting: { pokemon: waiting, items: lostHaul.items, at: { mapId: lostHaul.mapId, tile: lostHaul.position } } } : {}),
      carriedOut,
      // A keeper beaten earlier in the raid stays beaten, and their badge won.
      bossesBeaten: bossesBeatenOnRaid(
        this.runSession?.plan?.trainers ?? [],
        this.defeatedTrainerIds,
        this.runSession?.plan?.defeatedBosses ?? [],
      ),
      // The one thing the other side did that beat you, read off this fight's own lines.
      beatenBy: this.whatBeatThePlayer() ?? undefined,
      // And who did it, which is all the card says of it.
      knockedOutBy: knockedOutLine(this.fightTurns ?? [], this.state.enemy.pokemon.base.name, this.trainer?.name),
      // Who was out on the other side as the last of the team fell: the card stands it over that line.
      foe: this.state.enemy.pokemon,
      hunter: this.hunterBattle ? hunterCalled(this.trainer?.name) : undefined,
      // A wipe restocks the kit but revives nobody, so whether the lab will
      // let this player out again is read off the save just written - and
      // Oak's free revive while Joy's is under the cloud (`fitToRaidOnceHome`).
      fitToRaid: fitToRaidOnceHome(new SaveManager().load()),
      restocked,
      saved,
      ...elsewhereFacts(settledElsewhere, session.raidId, new SaveManager()),
    });
    keepResult(new SaveManager(), report);
    if (!settledElsewhere) {
      friendRoom()?.over('lost');
    }
    if (this.wayUp && !settledElsewhere && this.scene.manager.keys.extraction) {
      // Under the flash and the shake, in the time those always had to themselves.
      const kept = wipe.securedItems.map(({ itemId }) => itemIconName(itemId));
      this.goingUp = goUp(this, this.wayUp, { depth: RISE_DEPTH, left: lostHaul !== undefined, outOfTime: false, kept, leaves: () => this.scene.start('extraction', { report }) });
      const hurried = (): void => this.goingUp?.hurry();
      this.input.on('pointerdown', hurried);
      this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
        if (isSkipKey(event)) {
          hurried();
        }
      });
      return;
    }
    this.time.delayedCall(RUN_RESULT_DELAY_MS, () => {
      if (this.scene.manager.keys.extraction) {
        this.scene.start('extraction', { report });
        return;
      }
      this.scene.start(
        this.scene.manager.keys.base ? 'base' : 'title',
        this.scene.manager.keys.base ? { arrival: 'raid', room: 'raid-arena' } : undefined,
      );
    });
  }
}
