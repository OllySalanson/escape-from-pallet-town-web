import type { BarTeamMember } from '../ui/controlsBar';
import { honoursEarned, orderedHonours, type HonourId } from '../look/gymHonours';
import { FIRST_RAID_BRIEFING, clockGrownBy } from '../hub/firstRaid';
import { rewardKey, secretById, secretOpenAt, type SecretReward } from '../world/secrets';
import { CHEST_ITEM_ID, TREASURE_SECRET_ID } from '../treasure/treasureMap';
import type { OpenSecret } from '../run/runGeneration';
import Phaser from 'phaser';
import { cloudPassLanded, cloudPassUp } from '../ui/cloudPass';
import { isPackId } from '../items/packs';
import { lookKey, readLook } from '../look/look';
import { bikeHeadDrop, bikeTexture, lookHeadDrop, lookTexture, lookWalkKey } from '../look/lookTexture';
import { feedbackTabOverGame } from '../feedback/feedbackTabCover';
import { LEAVE_TRY_PROMPT, currentTry, homeAfterRaid, tryClockLabel } from '../maker/tryIt';
import { BADGES, type Badge } from '../base/badgeCase';
import { BADGE_COMES_MS, BADGE_WON } from '../feel/badgeWon';
import { BadgeWon } from '../ui/BadgeWon';
import { FinishTape } from '../ui/FinishTape';
import { fallFacing } from '../base/arenaDive';
import { JUMP_CLOUD_TEXTURE, cloudSheet } from '../base/cloudSheet';
import { clockLine, closeCallLine, newWalk, noteWalked, outLine } from '../world/raidMemory';
import { stayingAwayNext } from '../world/stayingAway';
import {
  ARRIVAL_CLOUD_MS,
  ARRIVAL_FALL_HEIGHT,
  ARRIVAL_MS,
  DUST_DARK_INK,
  DUST_LIGHT_INK,
  TOUCH_DOWN_MS,
  arrivalPose,
  cleanLandingLine,
  dustAt,
  isCleanLanding,
  landingRing,
  ringNamesItsKey,
  ringOutline,
  ringPixels,
  shockwaveAt,
} from '../world/raidArrival';

import { recordAction } from '../feedback/actionLog';
import type { FeedbackDetail } from '../feedback/feedbackContext';
import type { SceneDescription } from '../dev/testDescribe';
import { describeBag, describeTeam, inView, tileOf, viewTiles } from '../dev/describeParts';
import {
  DIRECTION_DELTAS,
  nextTileFromDirection,
  planNextGridStep,
  type Direction,
  type GridBounds,
  type GridInputState,
  type GridPosition,
} from '../movement/gridMovement';
import { isSkipKey } from '../cutscene/skipPresses';
import { KeyPresses } from '../input/KeyPresses';
import { PressedAgain } from '../input/pressedAgain';
import { MUTE_KEY, RAID_KEY_LETTERS, RAID_KEY_WORDS, ROOM_KEY_LETTERS, phraseListLines, roomKeyHintLine, type LearnableKeyId } from '../input/keyBindings';
import { letterShortcut, shortcutsInHint, spaceInHint, withMoment, type TouchShortcut } from '../input/touchShortcuts';
import { mapTooltipsOn } from '../settings/mapTooltips';
import { PressLatch } from '../input/pressLatch';
import { STEP_DURATION_MS, advanceStepClock } from '../movement/stepClock';
import { activeSaveSlot, hunterComes, isPlaytestRun, PLAYTEST_RUN_DIVISOR } from '../dev/playtestMode';
import {
  BICYCLE_ITEM_ID,
  BIKE_ORIGIN_X,
  BIKE_SHEET_COLUMNS,
  stepDurationFor,
  stillRiding,
  toggleBike,
  type RidePlace,
  type RideState,
} from '../world/bicycle';
import {
  CHARACTER_FEET_PIXEL_Y,
  CHARACTER_HEAD_PIXEL_Y,
  getIdleFrame,
  getWalkAnimationKey,
  getWalkFrames,
} from '../playerFrames';
import { characterDesignTextureKey, getCharacterDesign, type CharacterDesignId } from '../world/characterDesigns';
import {
  getWorldCharacterAppearance,
  headMarkCoversSomebody,
  NO_TINT,
  PLAYER_MARKER_DEPTH,
  PLAYER_MARKER_HEAD_LAYERS,
  worldCharacterIdleFrame,
  type MarkerLayer,
  type WorldCharacterAppearance,
  type WorldCharacterRole,
} from '../world/characterPresentation';
import {
  POKEMON_ICON_FRAME_MS,
  POKEMON_ICON_TEXTURE,
  pokemonIconFrames,
  pokemonName,
  pokemonSoleDrop,
  type FigureSpeciesId,
} from '../world/pokemonFigures';
import {
  BERRY_TREE_LEAVES,
  BERRY_TREE_SWAY_MS,
  BERRY_TREE_TEXTURE,
  berryItemId,
  berryName,
  berryTreeFrames,
  berryTreeLines,
  type BerryId,
} from '../world/berries';
import {
  boardingPrompt,
  boatAt,
  boatAwayLines,
  boatCaption,
  castOffLine,
  playerLinks,
  sailingState,
  shoreLeftBehind,
  voyage,
  type MapSailing,
  PUNT_TEXTURE,
} from '../world/sailing';
import { carriedOn, spinsOn } from '../world/slidingFloor';
import { MAP_FILE_EXIT_KEY } from '../world/mapFile';
import {
  DEAD_LIFT_LINES,
  floorPrompt,
  LIFT_RUNNING_LINES,
  liftAt,
  liftRuns,
  type MapLift,
} from '../world/lifts';
import { BEHIND_COUNTER_ROWS, EMPTY_COUNTER_LINE } from '../world/emptyCounters';
import { HIDEOUT_SHEET_SOURCE } from '../world/tileset/hideoutSheet';
import { HIDEOUT_PIECES } from '../world/generated/hideoutPieces';
import { boulderDestination, canStillReach } from '../world/boulders';
import {
  barriersOpenedBy,
  isBarrierOpen,
  LEVER_LINES,
  SEATED_BOULDER_LINES,
  switchAt,
  switchesOn,
  type WorldSwitch,
} from '../world/switches';
import { AREA_SHEET_SOURCE } from '../world/tileset/areaSheet';
import { AREA_PIECES } from '../world/generated/areaPieces';
import { TOWN_PIECES } from '../world/generated/townPieces';
import { TOWN_SHEET_SOURCE } from '../world/tileset/townSheet';
import {
  getWarpAt,
  getWorldMap,
  isTallGrassInMap,
  TILE_SIZE,
  
  type MapWarp,
  type TileLayer,
  type WorldMapDefinition,
  type WorldMapId,
  worldMapName,
} from '../worldMap';
import { linesSpoken, spokenLines, type WorldEntity } from '../world/npcs';
import {
  advanceIdleFigures,
  createIdleFigures,
  facingTowards,
  giveWay,
  holdingStill,
  idleFrames,
  idleHeldTiles,
  LEAN_MS,
  pursuingFigure,
  waitingBeside,
  type IdleFigure,
} from '../world/npcIdle';
import {
  LEDGE_HOP_DURATION_MS,
  LEDGE_HOP_RISE,
  ledgeCaption,
  ledgeHopAt,
  ledgeHopTiles,
  ledgesForMap,
} from '../world/ledges';
import { PARTY_LIMIT, Pokemon, PokemonParty, CHARMANDER } from '../pokemon';
import { createGiftPokemon, giftGivenBy, giftNicknamePrompt, isGiftSpoken, type PokemonGift } from '../world/gifts';
import {
  PURSE_STONES,
  RACE_ANSWERS,
  RACE_COURSES,
  afterRaceLines,
  courseById,
  courseStartedAt,
  crossesLine,
  goneHomeLine,
  heldPrizeLine,
  newRace,
  pursePickLine,
  raceChipLines,
  raceDay,
  raceDeclinedLine,
  raceMedal,
  raceOfferLines,
  racePrize,
  raceQuestion,
  judgeLines,
  racerArrivesLines,
  racerWonLines,
  isRaceTrophy,
  raceLineWord,
  racerKnowsTheWay,
  raceGossipAt,
  raceOutcome,
  gaveUpWaitingLine,
  raceRunShape,
  raceWinningsHome,
  callItOffQuestion,
  calledOffLine,
  offTheBikeLine,
  CALL_IT_OFF_ANSWERS,
  shownTenths,
  isPerfect,
  perfectTrophyLine,
  toeTheLineLine,
  judgeAfterLines,
  type RaceMedal,
  raceNotYetLines,
  trophyLine,
  type RaceCourse,
  type RaceOutcome,
  type RaceRecord,
  type RaceState,
} from '../world/races';
import { COUNTDOWN_WORDS, FINISH_WAIT_MS, GO_SHOWN_MS, countdownWord, formatRaceTime, racerPlace, type RacerPlace } from '../world/raceClock';
import { RACER_GROUND, knowingLine, raceGround, racerLine } from '../world/raceLine';
import { evolutionByStone } from '../pokemon/evolution';
import { roomZoom } from '../display/roomZoom';
import { closeUpFrame, closeUpView, closestZoom, type CloseUp } from '../base/closeUp';
import { ScreenCamera, screenRectOnWorld, viewCorner, worldRectOnScreen, type ViewCorner } from '../display/screenCamera';
import { SPOTTED_BOXES } from '../world/spottedMark';
import { ghostPlace, trailTime, trailWith, type RaceTrail } from '../world/raceGhost';
import { DialogBox } from '../ui/DialogBox';
import { NAME_PLATE_HEIGHT, NAME_PLATE_WORDS } from '../ui/namePlate';
import { drawOnlyWhatCouldShow } from '../display/viewCulling';
import { endFlash, flashScreen } from '../ui/screenFlash';
import { ensureTexture } from '../ui/paintedTexture';
import { ledgeMark, watchTileMark, WATCH_FILL_ALPHA, WATCH_TINT, type GroundMark } from '../world/groundMarks';
import { RIDE_ICONS, WORLD_ICONS, iconTextureKey, iconUrl, itemIconName } from '../ui/icons';
import { fromMouse } from '../ui/gridArranging';
import { DRAG_SLOP_PX } from '../ui/menuDrag';
import { rollEncounter, type WildEncounter } from '../world/wildEncounters';
import { tableForStep } from '../world/arrowRoutes';
import { aheadAlongWalk, COMPASS_TURNS_OUT_MS, CompassNeedle, compassHeldOut, compassLeaving, compassNeedlePoint, compassPoint, COMPASS_FLASH_MS, COMPASS_SWITCH_MS, type CompassMode, type CompassPicture, type CompassView } from '../world/raidCompass';
import { caughtLegends, legendCaught } from '../world/legends';
import {
  NOT_EVEN_A_NIBBLE,
  ON_THE_HOOK,
  bestRod,
  castDurationMs,
  dotsShown,
  fishingTable,
  fishingWaterAt,
  isFishingWater,
  planCast,
  type CastPlan,
  type RodItemId,
} from '../world/fishing';
import { paintFloat } from '../world/fishingFloat';
import { rollShiny, shinyTexturesFor } from '../pokemon/shiny';
import { fetchTextures } from '../pokemon/shinyTextureFetch';
import { rollShimmerShiny } from '../world/shimmer';
import { litFromAlpha, twinkleHeart, twinkleReach, twinkleRects } from '../world/twinkle';
import { OMEN_SHADOW_SCALE, isOmenBird, omenRoost, omenShadowAt } from '../world/omens';
import { pokemonTextureKey } from '../pokemon/pokemonSprites';
import { encounterTableAt, stepRolls } from '../world/localEncounters';
import { FRESH_COOLDOWN, MISSION_BREATHER, rollStepEncounter } from '../world/encounterCooldown';
import {
  REPEL_LINGERED_LINE,
  REPEL_WORE_OFF_LINE,
  repelKeepsAway,
  repelSprayedLine,
  repelWoreOff,
  repelWorking,
  sprayRepel,
  stepRepel,
} from '../world/repel';
import { areaFrame } from '../world/areaFrame';
import { hasPlayerSetOff } from '../world/hunterArrival';
import { SpentPresses } from '../world/spentPresses';
import { consumeTeachingEncounter } from '../world/teachingEncounter';
import { audioManager } from '../audio/AudioManager';
import { SOUND_EFFECTS, soundEffectLength, type SoundEffectName } from '../audio/soundEffects';
import { getSpeciesById } from '../pokemon/species';
import {
  entersTallGrass,
  HUNTER_NEAR_STEPS,
  nextBump,
  nextHunterProximity,
} from '../audio/worldSounds';
import { DEFAULT_RAID_PROGRESS, SaveManager, deserializePokemon, raidsDeployed, riddenHome, serializePokemon, spareAtBase, type RaidProgress, type RestoredGame } from '../save/SaveManager';
import { haulLandingLine, LOST_HAUL_BAG_ID, lostHaulBag, lostHaulOf, lostHaulPoi, pokemonThatWait, waitingLine } from '../run/lostHaul';
import { gymOf, nextGym } from '../world/valeQuarters';
import { FIRST_WORDS } from '../hub/firstWords';
import {
  firstCatchAgainLine,
  FIRST_CATCH_NO_BALL_LINE,
  afterAMissedCatch,
  FIRST_CATCH_CUE,
  stagedChaseDue,
  firstRaidBackstopDue,
  liftChaseDue,
  LIFT_CHASE_HEAD_START_MS,
  FIRST_CATCH_LANDING_LINES,
  sendsThemToAPidgey,
  offersTheFirstCatch,
  FIRST_CATCH_LEVEL,
  FIRST_CATCH_SPECIES,
  firstCatchCaughtForMissionLines,
  firstCatchCaughtLines,
  firstCatchFigures,
  gotPidgeyWords,
  rideHeldWords,
  triedForThePidgey,
} from '../world/firstCatch';
import { CallerPlate } from '../ui/callerPlate';
import { OakCall } from '../ui/oakCall';
import { MISSION_STAMP_SHAKE_MS, MISSION_STAMP_SHAKE_PX, MissionStamp } from '../base/missionStamp';
import type { MissionTitle } from '../base/bankMissions';
import { liftChaseOf } from '../world/liftChase';
import { carriedBalls, usableBattleItems } from '../pokemon/battle/battleItems';
import { wearOf } from '../pokemon/wear';
import { Bag, CURRENCY_ITEM_ID, ITEMS, formatMoney, getItemById, isCurrency, type ItemDefinition, type ItemId } from '../items';
import { jobPicture } from '../objectives/jobPicture';
import { outlevelsAFreshTeam } from '../objectives/standingBoard';
import {
  areContractStopsComplete,
  completedObjectiveRewards,
  contractCarryIn,
  contractReportLine,
  missedGate,
  missedRideLine,
  wipedContractReport,
  wrongRidePrompt,
  contractStopMessage,
  isContractBankable,
  missingCarryIn,
  remainingMarkers,
  rewardPokemon,
  shortOfTheDropLine,
  type ContractMarker,
  type RaidContract,
  type StandingBoardProgress,
} from '../objectives';
import { ENRAGE_GRACE_MS, RunPhase, type RunSnapshot } from '../run/RunManager';
import { hunterFleePenaltyMs } from '../run/fleePenalty';
import { hunterTeamAgain } from '../run/hunterTeams';
import type { TrainerBattle } from '../pokemon/battle/battleEngine';
import { OPENING_RAID_DURATION_MS, RAID_DURATION_MS, formatRaidClock, missionRideCalledMs } from '../run/raidClock';
import { CLOCK_WINDS_MS, GIFT_LANDS_MS, woundClock, type WoundClock } from '../ui/woundClock';
import { isLastStandOn } from '../run/lastStand';
import { holdUnsavedEnding } from '../run/unsavedEnding';
import { clearRaidResumeWriter, elsewhereFacts, RAID_RESUME_EVERY_MS, setRaidResumeWriter, writeRaidResume } from '../run/raidResume';
import { keepResult } from '../run/resultKept';
import { compassBearing, compassWord } from '../world/bearing';
import { spriteSilhouette, type Silhouette } from '../ui/figureSilhouette';
import { buildExtractionReport, type ExtractionReport } from '../run/extractionReport';
import { clearPackRoomForPokemon, packFullForPokemonLine, syncPackCargo } from '../run/raidCargo';
import {
  buildRaidSettlement,
  buildWipeSettlement,
  deployedRaidCondition,
} from '../run/raidSettlement';
import { RaidHud, type ClockBlow, type PaintedCorner } from '../ui/RaidHud';
import { CRATE_OPEN_MS, PICK_TURNS_MS, PRICE_SHOWN_MS, REACTION_MS, WANTED_SHOWN_MS, knockedClock, thumpSwell, type CratePose, type KnockedClock } from '../ui/reactions';
import { MapScreen, chartOfMap, warmChart } from '../ui/MapScreen';
import type { BagFinds, BagSceneData, WaitingFind } from './BagScene';
import { HunterEdgeGlow } from '../ui/HunterEdgeGlow';
import { ColourDrain } from '../ui/ColourDrain';
import { WAY_OUT_GLOW, colourGone, lastSeconds, stepHeard, wayOutGlowAt, wayOutLight } from '../feel/lastSeconds';
import { ONLY_YOU, ZERO_HOUR, zeroHour } from '../feel/zeroHour';
import { DangerDark } from '../ui/DangerDark';
import { HunterEdge } from '../ui/HunterEdge';
import { LeftOnTheGround } from '../ui/LeftOnTheGround';
import { WingsOver, readyWings } from '../ui/WingsOver';
import { DANGER_HEART, Heart } from '../feel/heartbeat';
import { prefersReducedMotion } from '../ui/reducedMotion';
import { DOORS_OPEN } from '../feel/doorOpens';
import { LANDING_DROP, landingDrop, partnerDustAt } from '../feel/landingDrop';
import type { PartnerJoyShown } from '../feel/partnerJoy';
import { RainOverlay } from '../ui/rainOverlay';
import { HUNTER_WARNING_ARRIVAL_MS, hunterWarningStrength, trailStrength } from '../world/hunterWarning';
import { BATTLE_WIPE_MS, WIPE_INK, battleWipeFor, wipeFarthest, wipeFlashAlpha, wipeRing, wipeSquare, type BattleWipe } from '../world/battleWipe';
import { WorldLabel, type WorldLabelSpec, type WorldLabelTone } from '../ui/WorldLabel';
import { ExitVehicleSprite } from '../ui/ExitVehicleSprite';
import { RIDE_NOUNS, rideOnMap, type ExitVehicle } from '../world/exitVehicles';
import { ABOARD_MS } from '../homeward/rideHome';
import { ridingHome } from '../homeward/ridingHome';
import { CAMERA_RESTS_MS } from '../moments/cameraMoments';
import { DiveView } from '../moments/diveView';
import { HUNTER_ENTRANCES, type OwnEntrance } from '../moments/hunterEntrance';
import { HUNTER_EYES, LOOKS_AS_FAR_AS, WHOLE_LOOKS } from '../moments/hunterEyes';
import { footOf, hunterLook } from '../moments/hunterLook';
import { HUNTER_SIGNS, HUNTER_SIGN_RESTS_MS, signFrom, type HunterEdgeKind } from '../world/hunterSigns';
import { LEGEND_LANDS, WHOLE_LANDINGS, birdDoes } from '../moments/legendLands';
import { legendLanding } from '../moments/legendView';
import { outThere, standsUp, type RaidPlace } from '../moments/raidLand';
import { RaidMoment } from '../moments/raidMoment';
import { RISE_REACH, goUp, type WayUp } from '../moments/riseView';
import { SHIP_KEEPS_OFF, SHIP_LEAVES_MS, SHIP_WAITS_MS, WHOLE_SHIPS, shipComesAt } from '../moments/shipOver';
import { shipOverRaid } from '../moments/shipView';
import { cloudBanksLifted } from '../base/harbourCloud';
import { PARTNER_FALLS_FROM, THE_DIVE, WHOLE_DIVES, divePress } from '../moments/theDive';
import { KEEPS_ITS_COLOUR, THE_RISE, riseTimes } from '../moments/theRise';
import type { RidesHome } from './RideHomeScene';
import { PidgeyKnowsTheWayView } from '../world/pidgeyKnowsTheWayView';
import { glancesAtTheRide, rideGlanceFrame, rideGlanceMs, rideGlanceTarget, rideGlanceTravelMs } from '../world/rideGlance';
import { ChoicePrompt, lastPromptAnswer } from '../ui/ChoicePrompt';
import { OakWireless } from '../ui/OakWireless';
import { OAK_RING_SHAKE_MS, oakNewsDue, ringOpensOn, withRing, withRingAnswered } from '../objectives/oakRings';
import {
  buildWireless,
  compassThing,
  gymOutOfTheCloud,
  FACED_ID,
  OAK_FACED_GUARD_REACH,
  oakFollowing,
  rideWords,
  withFaced,
  type WirelessFaced,
  wirelessOpensOn,
  type CompassErrand,
  type WirelessContext,
  type WirelessGym,
  type WirelessHunter,
  type WirelessThing,
} from '../objectives/oakWireless';
import { placeAt } from '../world/placeLooks';
import { PRESS_ARROWS } from '../ui/pressArrows';
import { openNamingScreen } from '../ui/NamingScreenOverlay';
import { placeCaptions, placeDialog, seatedOver, type CaptionPlacement, type CaptionSurroundings, type Rect } from '../ui/labelPlacement';
import { followerTextureKey, isFollowerSpecies, partnerFrame, partnerTextureKey, PARTNER_FRAME, arrivalPlace } from '../base/partner';
import { publicAssetUrl } from '../publicAssetUrl';
import { PartnerFigure, type PartnerHost } from '../base/partnerFigure';
import { ShinyGlints, glintHeadStart } from '../base/shinyGlint';
import { HiddenGlints } from '../world/hiddenGlint';
import { raidFollower, sameFollower, shinyFollowerSheets, type RaidFollower } from '../world/raidFollower';
import { advanceLookMs, isLooking } from '../ui/captionReveal';
import { LookAnswer } from '../ui/lookAnswer';
import { GAME_FONT } from '../ui/gameFont';
import { CHIP_FONT_SIZE, TITLE_FONT_SIZE } from '../ui/screenType';
import { speaksBig, speechBox, speechGround } from '../ui/speechBox';
import { FIRE_LETTERING, stampedWord } from '../ui/stampedLettering';
import { OpeningDoors } from '../ui/OpeningDoors';
import { PausePlate } from '../ui/PausePlate';
import { WINDOW_PAUSE_LINES, WINDOW_PAUSE_TITLE, type PausesForWindow } from '../world/windowPause';
import {
  CAPTION_BAND,
  FIGURE_BAND,
  MARKER_BAND,
  CANOPY_BAND,
  ROOF_BAND,
  NIGHT_WASH_OVER,
  INTERIOR_DIM_DEPTH,
  TERRAIN_DEPTH,
  WATCH_SHADING_DEPTH,
  AREA_DARK_DEPTH,
  RAID_NAME_PLATE_DEPTH,
  RAID_SPEECH_DEPTH,
  RAIN_DEPTH,
  ON_AIR_BEAM_DEPTH,
  RAID_CLOUD_DEPTH,
  FIGURES_OVER_THE_CLOUD,
  atRow,
  overTheTrees,
} from '../world/depths';
import { hiddenInArea, placedAreaAt, type PlacedArea } from '../world/mapAreas';
import { isSeat, justLandedAt, seatAmongFriends } from '../raidRoom/friendLanding';
import { FriendLandingView } from '../raidRoom/friendLandingView';
import { friendRoom } from '../raidRoom/friendRoom';
import { hunterHasCome, hunterKeeper, hunterLife, nearestQuarry, type SharedHunter } from '../raidRoom/groupHunter';
import { ROOM_PHRASES, TALK_LIST_OPEN_MS } from '../raidRoom/roomTalk';
import { roomOpenedDoors } from '../raidRoom/roomBosses';
import { HarbourFigures } from '../base/harbourFigures';
import { HARBOUR_BIRD_TEXTURE, HarbourBird } from '../base/harbourBird';
import { RARE_LIGHT, lightLeaking, lightRisen, rareBeingSearched, type LightNow, type RareTier } from '../feel/rareLight';
import { RareLight } from '../ui/RareLight';
import { ACROSS_MS, HANDED_OVER, HELD_OVER_HEAD, PRIZES_HELD_UP, type Doing } from '../feel/handedOver';
import { HAT_CROWN, HAT_WORN, SUN_HAT, hatComesDown } from '../feel/hatWorn';
import { LIBRARY_BOOK, PAPER_BIRDS, bookFallsOpen } from '../feel/paperBirds';
import { FAR_AIR } from '../feel/farAir';
import { FIRST_SIGHT } from '../feel/firstSight';
import { FarAir } from '../ui/FarAir';
import { WAY_OPENS } from '../feel/wayOpens';
import { FINISH_TAPE, type Runner } from '../feel/finishTape';
import { SENT_PACKING } from '../feel/sentPacking';
import { SNORLAX_SLEEPS } from '../feel/snorlaxSleeps';
import { SnorlaxSleeps, type Bystander } from '../ui/SnorlaxSleeps';
import { WaysOpening } from '../world/wayOpening';
import { HandedOver } from '../ui/HandedOver';
import { TalkingFigure } from '../ui/TalkingFigure';
import { stampsOffTo, TANTRUM } from '../feel/tantrum';
import { Tantrum } from '../ui/Tantrum';
import { HIS_MANKEY, standsBeside } from '../feel/hisMankey';
import { HIS_MANKEY_SHEET, HisMankey } from '../ui/HisMankey';
import { TheCast } from '../ui/TheCast';
import { farPlaceAt, type FarPlace } from '../world/farPlaces';
import { BIRD_GROUND, FLOCKS } from '../feel/flocks';
import { OWN_FEET, OwnFeet } from '../feel/ownFeet';
import { HEEL_PUFFS, LOOSE_GROUND, RUNNING_STEPS, RUN_LAPSES_MS } from '../feel/heelPuffs';
import { Flocks } from '../ui/Flocks';
import { HeelPuffs } from '../ui/HeelPuffs';
import { groundTileRound } from '../ui/groundTile';
import type { GroundTile } from '../base/roomGround';
import type { RoomPlace } from '../ui/roomFigures';
import { LAST_STEP, LastStep } from '../feel/lastStep';
import { comesDown, THE_CAST } from '../feel/theCast';
import { WADING } from '../feel/wading';
import { Wading } from '../ui/Wading';
import { resolveTile } from '../world/tileset/catalogue';
import { SpeechBubble, bubbleSeat, offScreenSides, wholeOnScreen, type BubbleBox } from '../base/speechBubble';
import { cacheSurprise } from '../world/cacheSurprise';
import { advanceCalls, NO_CALL, quietByTheRide, unsaid, type CallState } from '../world/villageCalls';
import { TILE_ANIMATION_SOURCE, TileAnimator, type AnimatedLayer } from '../world/tileAnimation';
import { nearestOpenExit, walkingStepsFrom } from '../world/nearestExit';
import { doorwayTowards, nearestByWalk, stepsTowards, wayTowards } from '../world/areaRoutes';
import { aheadOnWalk } from '../world/raidStake';
import { routeDistances, stepDistances, type StepCosts } from '../world/mapStructure';
import { compassStepCosts } from '../world/compassRoute';
import { districtAt, districtsForMap, weatherAt } from '../world/districts';
import { stepDirection } from '../world/npcIdle';
import { brimRuns, type MapLayers } from '../world/tiles';
import { chunkKey, chunkTiles, occupiedChunks, LAYER_CHUNK_TILES, type LayerChunk } from '../world/layerChunks';
import { ChunkStream, type TileRect } from '../world/chunkStream';
import {
  INTERIOR_COVER_MS,
  interiorAt,
  isInsideRect,
  type MapInterior,
} from '../world/interiors';
import { WeatherId } from '../pokemon/battle/weather';
import { SURVEY_RADIUS, tilesAround } from '../world/minimap';
import { chartTileOf } from '../world/chart';
import { knownOnChart } from '../world/chartKnown';
import { PLACE_ON_MAP_HOLD_MS, placeOfLocal, taleLines } from '../world/locals';
import {
  BEAM_DRAWN,
  BEAM_GROW_MS,
  BEAM_HEIGHT,
  BEAM_INKS,
  BEAM_STAYS,
  BEAM_WIDTH,
  beamMotes,
  beamOpacity,
  beamPixels,
  beamStrength,
  standsChip,
  type StandsCry,
  type StandsCryHeard,
} from '../world/onAir';
import { drawPixelWindow } from '../ui/pixelWindow';
import { UI } from '../ui/uiPalette';
import { spaceHint } from '../ui/hintLine';
import {
  PLACE_PLATE_MS,
  HUNTER_SHOUT_MS,
  HUNTER_ALERT_DISTANCE,
  placePlate,
  weatherChipLine,
  friendChipLines,
  friendChipPing,
  placeApart,
  raidClockAlertTier,
  raidClockView,
  rivalAceView,
  raidLight,
  raidDawn,
  type RaidClockTone,
  type RaidClockView,
  type RivalAceView,
} from './raidHud';
import { createBattleReturnLocation, type ActiveRunSession, type RaidLocation } from '../run/RunSession';
import type { PackedCatch, RaidCarriage } from '../run/raidCarriage';
import { talkCutOff, wordsOf, type RaidCutOff, type WorldLine } from '../run/cutOffTalk';
import type { BattleSceneData } from './BattleScene';
import {
  bossEncounters,
  bossesBeatenOnRaid,
  bossGearDropped,
  createRunTrainerEncounters,
  withoutBeatenBosses,
  isChallenging,
  type RunTrainerEncounter,
} from '../world/trainers';
import {
  fieldMoveGateAt,
  gateCaption,
  gateKey,
  gatesByKeeper,
  gatesForMap,
  gatesOpenedLines,
  isGateOpen,
  jointGateCaption,
  NIGHT_TRACK_LINES,
  nightDoors,
  nightGateAt,
  openedDoors,
  WORLD_GATES,
  CLOUD_DOOR_LINES,
  cloudGateAt,
  type MapGate,
} from '../world/gates';
import { raidCloud } from '../world/raidCloud';
import { fileMap } from '../world/playerMaps';
import { RaidCloudView } from '../world/raidCloudView';
import { litBuildings } from '../world/raidNight';
import { RaidNightView } from '../world/raidNightView';
import { lightsAreOnFor, tintInLight, washFor, type HarbourWash } from '../base/harbourLight';
import {
  fieldMoveLines,
  strengthUsedLine,
  fieldMoveOpenedLine,
  fieldMoveUser,
} from '../world/fieldMoves';
import { dropInCaption, dropInReachedLine } from '../world/dropIns';
import { insertionAt, insertionsOn, isDropInPoint } from '../run/runGeneration';
import { planTrainerApproach } from '../world/trainerApproach';
import {
  CutscenePlayer,
  PLAYER_ACTOR,
  type Cutscene,
  type CutsceneActorFrame,
  type CutsceneFlight,
} from '../cutscene/cutscene';
import { packFill, wornPackId } from '../ui/packJar';
import { bearingFrom, hunterCatchCutscene, trainerApproachCutscene } from '../world/cutscenes';
import {
  chargingGuard,
  guardReach,
  guardChargeCutscene,
  guardHint,
  GUARD_WATCH_HOP_MS,
  facingToward,
  guardedCaptionLine,
  guardFightHint,
  guardBeatenLine,
  turnToTheOpenedLandmark,
  hoardTaken,
  rewardThisRaid,
  guardHopLift,
  guardedTiles,
  unguardedRestNear,
  watchingGuard,
  type Guard,
} from '../world/guards';
import { heldTrainerId, stillSays } from '../world/heldThings';
import { HAND_OVER_ANSWERS, HANDS_IT_OVER, asksFirst, handOverQuestion, whatTheyWant } from '../world/handItOver';
import { AceAtHeel } from '../world/aceAtHeel';
import { timeToNearlyWin } from '../world/planetBell';
import { PlanetCat, catSeat, lookingAt } from '../world/planetCat';
import { EMPTY_BALL_SAYS, emptyBallSpots, isTheirMeowth } from '../world/planetEmptyBall';
import { PlanetEmptyBallView, type PlanetEmptyBallOptions } from '../world/planetEmptyBallView';
import { THEY_ARE_OFF_MS, fishingTiles, type PlanetFishing } from '../world/planetFishing';
import { PLANET_FISHING_TEXTURE, PlanetFishingView } from '../world/planetFishingView';
import { GRANNY_NAME, PLANET_GRANNY_TEXTURE } from '../world/planetGranny';
import { PlanetGrannyView } from '../world/planetGrannyView';
import { PLANET_NET_TEXTURE } from '../world/planetNet';
import { PlanetNetView } from '../world/planetNetView';
import { PLANET_TUG_TEXTURE, posterSeat, posterSide } from '../world/planetTug';
import { PlanetTugView } from '../world/planetTugView';
import { wantedPosterTexture } from '../base/wantedPostersView';
import { HOLE_AFTER, HOLE_SAYS, holeTiles, type PlanetHole } from '../world/planetHole';
import { HONESTY_BOX, HONESTY_NOTE, bounceTiles, type PlanetBounce } from '../world/planetBounce';
import { PlanetBounceView } from '../world/planetBounceView';
import { DOWN_AT_MS, HERMIT_HUT_TEXTURE, hutTiles, type HermitHut } from '../world/hermitHut';
import { HermitHutView } from '../world/hermitHutView';
import { PLANET_HAT_TEXTURE, getsUp, rugTiles, type PlanetHat } from '../world/planetHat';
import { PlanetHatView } from '../world/planetHatView';
import { PLANET_HOLE_TEXTURE, PlanetHoleView } from '../world/planetHoleView';
import { CROWS_WIDE, PLANET_SCARECROWS_TEXTURE, crowTiles, type PlanetScarecrows } from '../world/planetScarecrows';
import { PlanetScarecrowsView } from '../world/planetScarecrowsView';
import { starSeat } from '../world/planetLaunch';
import { PlanetLaunchView } from '../world/planetLaunchView';
import { LEAVING_ORBIT, RUN_STEP_MS, passDue, planetSightingFor, runPast, seesAHunter, SEEN_WITHIN, seesThePlayer, standsOutFrom, standsRound, wayOff } from '../world/planetSightings';
import { PlanetPassView, PlanetSightingView } from '../world/planetSightingView';
import { SentPackingView } from '../world/sentPackingView';
import { PLANET_HEARD_FROM, fightTheme, raidMusic } from '../world/raidMusic';
import { PLUTO, VENUS, alongsideId, canBeWalkedRound, isPlanetStandoff, standoffApproach, standoffOf } from '../world/planetStandoff';
import { findWatchingTrainer, trainerSightTiles, trainerStandsOn } from '../world/trainerSight';
import {
  spokenLineIndex,
  trainerChallengePrompt,
  trainerWatchCaption,
} from '../world/trainerEngagement';
import { hasHunterIntel } from '../hub/workshop';
import { fitToRaidOnceHome } from '../hub/recovery';
import { DAY_CARE_LEAST_RAID_MS } from '../hub/dayCare';
import {
  ERRANDS,
  errandForItem,
  errandIt,
  errandKeeperSaid,
  errandThingSaid,
  favoursInHand,
  isTheGiversOwn,
  openErrandForItem,
  somebodysThings,
} from '../hub/errands';
import { BEACON_EXIT_LABEL } from '../run/runGeneration';
import { thingsToPutDown, thingsToPutDownForPokemon } from '../world/roomForErrand';
import { pokemonCargo } from '../pokemon/pokemonCargo';
import {
  getVisibleLoot,
  isDroppedPiece,
  isPrize,
  isStake,
  isStakeMoney,
  isStakeTrail,
  layDroppedPiece,
  findChip,
  findChipWords,
  findName,
  foundLine,
  lootRefusalLine,
  type FindHeard,
  prizeWords,
  stakeWayWords,
  tryCollectLoot,
  type WorldLoot,
} from '../world/loot';
import { LOCKED_CRATE_WORDS, openPoi, type WorldPoi } from '../world/pois';
import { WorldReactions, type Above, type Movable, type Pictured } from '../world/worldReactions';
import {
  BAG_DROP_DELAY_MS,
  BAG_GLINT_LINE,
  TRAINER_GLINT_BOB,
  TRAINER_GLINT_EVERY_MS,
  bagAsPoi,
  bagIdFor,
  bagLabel,
  HUNTER_KITS,
  isBagId,
  isHunterBagId,
  travellingLightLine,
  kitFor,
  rollBagContents,
  standingOf,
  stepBeyond,
  type BagOwner,
  type TrainerBag,
} from '../world/trainerBags';
import { prizeDue } from '../world/prizeMoney';
import { pursesOn } from '../world/purses';
import {
  FRESH_SEARCH,
  SEARCH_RESEATED,
  madeRoomLine,
  searchMadeRoom,
  cacheEmptied,
  piecesRevealed,
  piecesToTake,
  openedCacheLine,
  searchFooter,
  searchOn,
  searchPieces,
  searchRefusal,
  searchFinished,
  searchRows,
  takePiece,
  type CacheSearchState,
  type SearchPiece,
  isPrizeFind,
} from '../world/cacheSearch';
import { SearchPanel, type SearchPanelView } from '../ui/SearchPanel';
import { PILE_TITLE, isPile, pileFooter, pileRows, pileToTake, piecesOnTile, type PilePiece } from '../world/groundPile';
import { TAP_RUN_MS, TapRun } from '../input/tapRun';
import { rideInReach } from '../world/rideReach';
import { walkToWhatIsBeside } from '../world/besideYou';
import { touchPlay } from '../input/touchPlay';
import {
  isLandmarkWorked,
  withWorkedExitsOpen,
  workedLandmarkCaption,
} from '../world/workedLandmarks';
import {
  extractionPointsOn,
  extractionCaption,
  extractionRequirementText,
  isBarredExit,
  isDugExit,
  itemThatOpens,
  isExtractionAvailable,
  type ExtractionPoint,
} from '../world/extractionPoints';
import {
  findHunterPursuitPath,
  findHunterBreakawayTile,
  findHunterSpawnTile,
  HUNTER_SPAWN_DISTANCE,
  HUNTER_BREAKAWAY_DISTANCE,
  applyHunterBreakaway,
  isHunterSearching,
  isHunterOffTheScent,
  hunterQuarry,
  tickHunterSearch,
  createHunterState,
  createHunterTrainer,
  hunterAtEnrage,
  hunterIdleSteps,
  DEFAULT_HUNTER_TUNING,
  HUNTER_ENRAGED_STEPS_PER_PLAYER_STEP,
  HUNTER_SPAWN_MS,
  HUNTER_SEARCH_MS,
  isHunterEligibleForFirstContract,
  isHunterContactingPlayer,
  type HunterState,
} from '../world/hunter';
import { planGroundWalk, planTapWalk, type TapWalk } from '../world/tapWalk';
import { WalkMarker } from '../world/walkMarker';
import { caughtLines, FIRST_HUNTER_RIVAL, hunterCalled, hunterRival, isHardHunter, warnsOfAce, type HunterRival } from '../world/hunters';
import {
  clearLine,
  HunterPack,
  createHunterPack,
  directionTowards,
  drawnAt,
  inGround,
  isAbroad,
  isAfterYou,
  HARD_HUNTER_REWARN_STEPS,
  HARD_HUNTER_WARN_STEPS,
  rivalsForGrounds,
  type PackEvent,
  type HunterMode,
  type PackHunter,
  type ChaseShape,
  type PackSight,
  type PackWorld,
} from '../world/hunterPack';
import { huntingGroundsOn } from '../world/mapHuntingGrounds';
import { hunterForecastLine } from '../world/hunterForecast';
import { withArticle } from '../ui/article';
import { topRightCornerReserved } from '../display/cornerReserve';

const CAMERA_ZOOM = 1;
/** Nobody further than this from SNORLAX goes up in the air as he comes down, in tiles. */
const THROWN_WITHIN = 14;
/** Layer chunks of ground near the camera made a frame, beyond what is on screen (`streamGround`). */
const GROUND_MADE_A_FRAME = 1;
/** How long after the world is built THE MAP's picture of it starts being painted: past the jump in's own work. */
const WARM_CHART_AFTER_MS = 1500;
/** How far above a Pokemon icon's feet its spotted mark's top sits: on its head, for a party icon's height. */
const POKEMON_MARK_ABOVE_SOLE = 36;
/** How long the first catch's "!" holds each pixel of its bob. */
const FIRST_CATCH_MARK_BOB_MS = 400;
/** Past the spotted mark's pop, so it is placed settled. */
const FIRST_CATCH_MARK_SETTLED_MS = 1_000;
/** The dark a doorway is gone through in, each way: FireRed's own door is about this quick. */
const DOOR_FADE_MS = 180;
/** How far up into an open door the player gets before the dark has them. */
const DOOR_STEP_IN_PX = 10;
/** A bird takes this long over a screen of a raid map, a harbour's width being a longer glide. */
const RAID_BIRD_CROSSING_MS = 6_000;
/** How often water is heard from beside it at the least, and how far off, in steps. */
const WATER_EVERY_MS = 7_000;
const WATER_EARSHOT = 4;
/** A figure's sheet has clear pixels over its head, which a bubble's tail reaches down past. */
const CALL_BUBBLE_DROP = 6;
/** How near, in tiles, a tantrum's first drumming is heard. */
const TANTRUM_HEARD = 9;
const PLAYER_SPRITE_Y_OFFSET = TILE_SIZE - CHARACTER_FEET_PIXEL_Y;

/** Hair to soles, inclusive: the part of a figure's frame that is drawn on. */
const FIGURE_HEIGHT = CHARACTER_FEET_PIXEL_Y - CHARACTER_HEAD_PIXEL_Y + 1;

/**
 * What the stands sound like on the radio, cry by cry (`world/onAir.ts`): the
 * Raid Arena's own crowd, on its own channel. A hush is no sound at all.
 */
const STANDS_SOUNDS: Readonly<Record<StandsCry, SoundEffectName | null>> = {
  ooh: 'standsOoh',
  gasp: 'standsGasp',
  hush: null,
  roar: 'crowdRoar',
};
const HUNTER_FIGURE_ID = 'rival-hunter';
/** The racer's own figure once a race is agreed (`world/races.ts`). */
const RACER_FIGURE_ID = 'race-racer';
/** The feet of somebody on a tile, or part-way off it, in the map's pixels. */
const feetOn = (x: number, y: number): Runner => ({ x: x * TILE_SIZE + TILE_SIZE / 2, y: y * TILE_SIZE + TILE_SIZE - 1 });
/** The countdown's word: over the raid's chips, under nothing. */
const RACE_WORD_DEPTH = 120;
const RACE_WORD_TEXTURE = 'race-word';
/** How far a player lining up may wander from the chalk mark before the race is off. */
const LINE_UP_REACH_TILES = 24;
/** How see-through the best run is: there, and plainly not a person. */
const GHOST_ALPHA = 0.6;
const GHOST_TINT = 0x9fd4ff;
/** How long it takes to fade once it is over the line. */
const GHOST_FADE_MS = 1200;
/** How long the mark and time stand over the screen at the line. */
const LINE_WORD_MS = 2200;
/** How near a racer who has run in must be to say their piece unasked. */
const RACER_EARSHOT_TILES = 8;
/** Ground a hunter sees across though it cannot walk it: low, or flat. */
const SEE_THROUGH: ReadonlySet<string> = new Set(['water', 'ford', 'fence', 'ice']);
/** How far from the player a hunter of the pack is drawn at all - past a screen's half-width either way. */
const PACK_DRAW_RANGE = 20;
/** How long a hunter's question takes no answer after it is put, so the press that read their line is not one. */
const HAND_OVER_ARMING_MS = 300;
/** Between the thing landing in a hunter's hands and their turning to run. */
const HANDED_OVER_BEAT_MS = 200;
/** How long a hunter's "!" stays up over it. */
const PACK_MARK_MS = 800;

/** This raid's part in a room's one hunter (`WorldScene.huntRole`). */
type HuntRole = 'solo' | 'keeper' | 'follower';

/** How often a room's keeper says the hunter again when nothing about it has changed. */
const HUNTER_RESAY_MS = 3_000;
/** How long a world has its hunter to itself before it is the room's: longer than a keeper is ever silent (`handOverHunter`). */
const HUNTER_ALONE_MS = HUNTER_RESAY_MS + 1_000;

/** How long an obtained line is held before a key moves it on: its jingle, and never under a second. */
const OBTAINED_HOLD_MS = Math.max(1_000, Math.ceil(soundEffectLength(SOUND_EFFECTS.itemObtained) * 1000));

/** The colour of a ping's mark: the prize gleam's warm gold would read as loot, so a clear sky blue. */
const PING_COLOUR = 0x5ec8f2;

/** The rectangle of map a tile covers - what a caption naming that tile is seated around. */
const tileRect = (tile: GridPosition): Rect => ({
  x: tile.x * TILE_SIZE,
  y: tile.y * TILE_SIZE,
  width: TILE_SIZE,
  height: TILE_SIZE,
});

/** The rectangle a figure standing on a tile is drawn on: taller than the tile, soles just under it. */
const figureRect = (tile: GridPosition): Rect => ({
  x: tile.x * TILE_SIZE,
  y: tile.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET + CHARACTER_HEAD_PIXEL_Y,
  width: TILE_SIZE,
  height: FIGURE_HEIGHT,
});
/** How long the hand-over to the result waits for the world's last frame, in game time, before it goes without it. */
const PLACE_PICTURE_WAIT_MS = 300;
/** How long after the world is back from a fight the catch it put into the pack goes in (`showCatchPacked`). */
const CATCH_PACKED_AFTER_MS = 250;
/** A find the full pack refused without a box: how far over the head it shows, its shake and its fade (`shakeRefusedFind`). */
const REFUSED_FIND_RISE_PX = 16;
/** How much nearer the head than a find's own middle the foot of the clock's new time stands: just over the way mark. */
const CLOCK_GIFT_DROP_PX = 10;
const REFUSED_FIND_SHAKE_MS = 60;
const REFUSED_FIND_SHOWN_MS = 500;
const REFUSED_FIND_FADE_MS = 250;
/** How far down its tile a crate stands while it is worked from on top of it: in front of the player, who is seen over its lid. */
const CRATE_IN_FRONT_PX = 5;
/** How far above its own tile the middle of a berry tree's crown is. */
const BERRY_CROWN_RISE_PX = 2;
/** The PIDGEY as it stands in the square, facing the player: the first frame of its walking sheet, and where its art lies in it. */
const PIDGEY_PICTURED: Pictured = { texture: partnerTextureKey('pidgey'), frame: 0, art: { x: 9, y: 16, width: 13, height: 14 } };

/** What the corner says where a picture of the thing cannot: where one comes from, and that it is spent. */
const RUBBLE_WORDS = 'BILL TRADES PICKAXES';
const LOCKPICK_SPENT_WORDS = 'THE LOCKPICK SNAPPED';
/**
 * What a ride says as it comes in where the player can see it: the Bicycle's
 * own bell, and a boat's horn off the water. A bird and a minecart come in
 * quiet.
 */
const RIDE_ARRIVAL_SOUNDS: Readonly<Partial<Record<ExitVehicle, SoundEffectName>>> = {
  bike: 'bikeBell',
  boat: 'distantHorn',
};

/** An exit as `RunSession.ridesComing` names it: its map and its tile, which no two exits share. */
const rideKey = (point: ExtractionPoint): string => `${point.mapId}:${point.position.x},${point.position.y}`;
/** Long enough for the extraction flash and shake to read before the result screen. */
const RUN_RESULT_DELAY_MS = 700;
/** Out with less than this on the clock has the Raid Arena on its feet. */
const CUT_FINE_MS = 15_000;
/** How long TEAM PLANET are watched before what was found is said (`sayWhatWasFound`). */
const THEIRS_FIRST_MS = 1_000;
/** How long what the raid went down for is held up, its box read, before Oak says the ride is coming (`letThemHoldIt`). */
const HOLDS_IT_MS = 1_000;
/** How long a new save's first landing is left to be looked at before Oak speaks (`breatheOnLanding`). */
const LANDING_BREATH_MS = 1_500;
/** Where the clock of a raid out for a PIDGEY stops: short of its last minute, and of everything a last minute does (`advanceRunClock`). */
const PIDGEY_CLOCK_KEPT_MS = COMPASS_TURNS_OUT_MS + 15_000;
/**
 * A raid the clock and its grace ran out on fades to black over this long
 * (`WorldScene.resolveExpiredRun`): Olly's "fade to black if you don't
 * make it" (16 Dec 2026), as long as the clock's last bell rings.
 */
const TIME_UP_FADE_MS = 1_000;
/** The black is held this long before the lost raid's card comes up out of it. */
const TIME_UP_BLACK_MS = 400;
/** How long the player takes to get on an exit's ride: inside the flash. */
const BOARDING_MS = 160;
/** The player's chevron stands this far above their hair. */
const CHEVRON_HEIGHT = 6;

/**
 * A rare find's tile and the light standing over it, so a caption is seated
 * clear of the gleam rather than through the middle of it - the same rule the
 * player's own chevron gets from `landingRect` below.
 */
/** What a find's line adds when the pack re-seated itself to fit it (`reseatNote`). */
const RESEAT_NOTE = ' Your pack re-packed itself to fit it.';

/** How many walks to a tile the compass keeps at once: the stake, the money, a way out or two. */
const WAY_FIELDS_KEPT = 6;

/**
 * A cache being searched (`world/cacheSearch.ts`). Where the search has got
 * to is the raid's (`ActiveRunSession.cachesSearched`); this is only which
 * cache the panel is open on, whether TAKE ALL was asked for, and the line the
 * panel is saying, so it is dropped with the scene.
 */
interface CacheSearchOpen {
  readonly kind: 'cache';
  readonly poi: WorldPoi;
  readonly pieces: readonly SearchPiece[];
  takingAll: boolean;
  said: string | null;
  /**
   * An errand's thing taken while TAKE ALL waits on the rest to come to
   * light: its box, said once the rest is in (`takeSearched`).
   */
  foundSaid: readonly string[] | null;
}

/**
 * A pile on the ground being taken from (`world/groundPile.ts`): the tile,
 * and every piece that was on it while the panel has been open, in the order
 * it is listed - one picked up stays on the list as TAKEN, and one put down
 * on to the pile meanwhile joins the end of it.
 */
interface PileSearchOpen {
  readonly kind: 'pile';
  readonly tile: GridPosition;
  readonly lootIds: string[];
  said: string | null;
}

/** Where the raid is going (`WorldScene.raidWay`): the compass's needle, and the same thing in words. */
interface RaidWay {
  /**
   * The way in the words the job chip once said ('STAKE 3: N'), for drivers
   * and tests (`describeForTest`); nothing on the raid screen says it now.
   */
  readonly cue?: string;
  /**
   * What the compass points at (`target`), the tile a step along the walk there
   * (`aim`), and the tile a few steps along it that the needle is aimed at
   * (`lead`, `world/raidCompass.ts`), each in world pixels at a tile's centre;
   * `out` is the way out, drawn green. Null for a dial with nothing to point at.
   */
  readonly mark: { readonly target: GridPosition; readonly aim: GridPosition; readonly lead: GridPosition; readonly out: boolean } | null;
  /** The stake, when it is what the compass is after: Oak's wireless has its key too (`WirelessContext.stake`). */
  readonly stake?: WorldLoot;
  /** Whether the compass is after the next gym's door, which Oak's wireless then opens on (`WirelessContext.gymLeads`). */
  readonly gym?: true;
  /** What the raid itself is going for, as the key it is on Oak's wireless. */
  readonly errand?: CompassErrand;
  /** The thing the player tuned Oak to and sent the compass after instead (`compassThing`). */
  readonly asked?: WirelessThing;
}

/** How near the next gym's door, in walking steps, the compass turns to it on a raid with a job (`gymDoorNear`). */
const GYM_DOOR_NEAR_STEPS = 10;

const NO_WAY: RaidWay = { mark: null };

/** Where a carried job sends the player: the way in words, and the tile the compass is after, if it is on this map. */
interface JobWay {
  readonly cue: string;
  readonly tile?: GridPosition;
  readonly out: boolean;
}

/** A prize's light at a reach: gold bars two pixels wide and a heart four across at full. */
function drawPrizeGleam(gleam: Phaser.GameObjects.Graphics, reach: number): void {
  gleam.fillStyle(PRIZE_GLEAM_COLOUR, 1);
  for (const rect of twinkleRects(reach, 2, twinkleHeart(4, PRIZE_GLEAM_REACH, reach))) {
    gleam.fillRect(rect.x, rect.y, rect.width, rect.height);
  }
}

/** A glint over the shimmering grass at a reach: a dark rim a pixel round white bars, and a pale gold heart. */
function drawShimmerGlint(glint: Phaser.GameObjects.Graphics, reach: number): void {
  for (const [colour, rects] of [
    [SHIMMER_RIM_COLOUR, twinkleRects(reach + 1, 4, twinkleHeart(6, SHIMMER_GLINT_REACH, reach))],
    [SHIMMER_COLOUR, twinkleRects(reach, 2, 0).slice(0, 2)],
    [SHIMMER_CORE_COLOUR, twinkleRects(0, 0, twinkleHeart(4, SHIMMER_GLINT_REACH, reach)).slice(2)],
  ] as const) {
    glint.fillStyle(colour, 1);
    for (const rect of rects) {
      glint.fillRect(rect.x, rect.y, rect.width, rect.height);
    }
  }
}

const prizeRect = (tile: GridPosition): Rect => {
  const rect = tileRect(tile);
  return { ...rect, y: rect.y - PRIZE_GLEAM_REACH, height: rect.height + PRIZE_GLEAM_REACH };
};

/** A tile the player is expected to be standing on: the figure, and the chevron over it. */
const landingRect = (tile: GridPosition): Rect => {
  const figure = figureRect(tile);
  return { ...figure, y: figure.y - CHEVRON_HEIGHT, height: figure.height + CHEVRON_HEIGHT };
};

/**
 * The light a rare find is drawn under: gold, the same gold as its caption and
 * its HUD chip, so the three read as one thing. The reach is two tiles across
 * and the pulse is slow enough to be noticed from the edge of the screen
 * without being the thing the eye is stuck on.
 */
const PRIZE_GLEAM_COLOUR = 0xfacc15;
const PRIZE_GLEAM_REACH = 8;
/** How far its arms reach at its dimmest, as its light fades: six tenths of full, to a whole pixel (`world/twinkle.ts`). */
const PRIZE_GLEAM_LEAST = 5;
const PRIZE_GLEAM_DIM = 0.35;
const PRIZE_GLEAM_PULSE_MS = 900;

/**
 * The shimmering grass (`world/shimmer.ts`): three glints over one tile of
 * tall grass, each coming up and going down in its turn, so the patch is never
 * still and one of them is always bright. White where a prize's light is gold,
 * smaller, and with nothing under it and no name beside it: a prize is a thing lying there, and this is something
 * moving in the grass. In the canopy band for the reason a prize's light is -
 * grass under a crown still glitters.
 */
const SHIMMER_COLOUR = 0xffffff;
const SHIMMER_CORE_COLOUR = 0xfff3b0;
/** A dark rim round each glint: white alone is lost on the vale's pale grass. */
const SHIMMER_RIM_COLOUR = 0x1e3a5f;
/** Half the length of a glint's bars: under a prize's eight, so the two are told apart at a glance. */
const SHIMMER_GLINT_REACH = 6;
/** How far a glint's arms reach at its dimmest: six tenths of full, to a whole pixel (`world/twinkle.ts`). */
const SHIMMER_GLINT_LEAST = 4;
const SHIMMER_GLINT_MS = 480;
const SHIMMER_REST_MS = 160;
/**
 * As dim as a glint gets: all three are seen in any still frame, and with the
 * turns a third of a cycle apart two of them are always most of the way lit.
 * One bright cross at a time, which is what it first was, was found in a
 * picture only by somebody who knew which tile to look at.
 */
const SHIMMER_GLINT_DIM = 0.55;
const SHIMMER_GLINTS: readonly { readonly dx: number; readonly dy: number; readonly delayMs: number }[] = [
  { dx: -5, dy: -9, delayMs: 0 },
  { dx: 6, dy: -3, delayMs: 370 },
  { dx: -3, dy: 5, delayMs: 740 },
];

/**
 * Map captions share the raid HUD's window, in a darker weight: screen furniture
 * is cream, world annotation is a tinted panel with a coloured frame. Each tone
 * keeps the colour the caption already carried, so nothing changes meaning.
 */
const LABEL_TONES: Readonly<
  Record<
    | 'station'
    | 'exitOpen'
    | 'exitShut'
    | 'boat'
    | 'route'
    | 'watch'
    | 'contract'
    | 'gateShut'
    | 'gateOpen'
    | 'worked'
    | 'dropIn'
    | 'interior'
    | 'ledge'
    | 'prize',
    WorldLabelTone
  >
> = {
  station: { fill: 0x221d1e, border: 0x7fb2e5, ink: '#dff0ff' },
  // A landmark this save finished with for good. It is the station's own blue
  // gone quiet, the way an open gate is an iron one gone quiet: still a place,
  // no longer something to act on.
  worked: { fill: 0x221d1e, border: 0x6f97b4, ink: '#c6dced' },
  // Contract stops are the one thing on the map the raid was taken for, so they
  // are the only violet on it and cannot be mistaken for a cache or a gate.
  contract: { fill: 0x281a3d, border: 0xc4b5fd, ink: '#ede9fe' },
  exitOpen: { fill: 0x123d22, border: 0x86efac, ink: '#dcfce7' },
  exitShut: { fill: 0x3d1414, border: 0xfca5a5, ink: '#fecaca' },
  // A boat is the sea's way across, the one place on a map that is water you
  // can go over: open-water blue while it sails, iron while it does not.
  boat: { fill: 0x0c2a4a, border: 0x7dd3fc, ink: '#e0f2fe' },
  route: { fill: 0x3a2408, border: 0xf1bf63, ink: '#fef3c7' },
  // A trainer's watch is the one caption that is a threat rather than a place,
  // so it borrows the alarm red rather than the sealed exit's.
  watch: { fill: 0x3f1220, border: 0xf87171, ink: '#ffe4e6' },
  // A boss-held gate is iron: neither an exit's red nor a threat's. Once it is
  // open it fades to the quietest caption on the map - it is a fact about the
  // fence now, not something to act on.
  gateShut: { fill: 0x2a2a33, border: 0xe4e4e7, ink: '#fafafa' },
  gateOpen: { fill: 0x1f2630, border: 0x8b95a5, ink: '#cbd5e1' },
  // A drop-in point is the one teal on the map: somewhere a later raid can
  // start, which no cache, exit or contract stop is.
  dropIn: { fill: 0x0f3a3d, border: 0x5eead4, ink: '#ccfbf1' },
  // A mouth is a way into the hill: the ledge's stone gone darker, because what
  // is behind it is the one ground on the map with no sky over it.
  interior: { fill: 0x221d1e, border: 0xa9b6c6, ink: '#e8eef6' },
  // A rare find. The same gold as its chip and its gleam, and the brightest
  // frame on the map, because this is the one caption meant to be read from
  // the other side of a clearing rather than walked up to.
  prize: { fill: 0x3d2c05, border: 0xfacc15, ink: '#fffbe6' },
  // A ledge is the ground itself, so it is stone: not an exit's green or red,
  // not a threat, not a place a raid is sent to.
  ledge: { fill: 0x1c2733, border: 0x9fb3c8, ink: '#e2e8f0' },
};

/** The landing pad drawn on a drop-in point, as filled pixel rects. */
const DROP_IN_TINT = 0x5eead4;

/**
 * When a beaten trainer's watch is lifted the shading is not just removed: it
 * lets go tile by tile from the trainer's end, so the player sees the route open
 * rather than infer it from a missing colour. Times are wall-clock tweens, which
 * are frame-rate safe and touch no raid clock.
 */
const WATCH_LIFT_DELAY_MS = 260;
const WATCH_LIFT_TILE_MS = 90;
const WATCH_LIFT_FADE_MS = 520;
/** The "!" over a trainer who has seen you: a cream bubble, ink border, red mark. */
const SPOTTED_INK = 0x171717;
const SPOTTED_CREAM = 0xfdf6e3;
/** The bag in a trainer's mark: `trainer-bag.png`'s own leather and buckle. */
const BAG_MARK_LIGHT = 0xe0a05a;
const BAG_MARK_LEATHER = 0xb8743a;
const BAG_MARK_BUCKLE = 0xf0d890;
/** The question in a hunter's "?" while it looks for you: the green the hunter chip once said LOST YOU in. */
const SEARCH_MARK = 0x3f8f3a;
interface ControlKeys {
  up: Phaser.Input.Keyboard.Key;
  down: Phaser.Input.Keyboard.Key;
  left: Phaser.Input.Keyboard.Key;
  right: Phaser.Input.Keyboard.Key;
  w: Phaser.Input.Keyboard.Key;
  a: Phaser.Input.Keyboard.Key;
  s: Phaser.Input.Keyboard.Key;
  d: Phaser.Input.Keyboard.Key;
  party: Phaser.Input.Keyboard.Key;
  bag: Phaser.Input.Keyboard.Key;
  objectives: Phaser.Input.Keyboard.Key;
  /** THE MAP (`ui/MapScreen.ts`). */
  map: Phaser.Input.Keyboard.Key;
  back: Phaser.Input.Keyboard.Key;
  /** The look: every name on the screen while it is held - see `captionReveal.ts`. */
  look: Phaser.Input.Keyboard.Key;
  /** A raid room's phrase list, the six phrase keys, and the ping (`raidRoom/roomTalk.ts`). */
  talk: Phaser.Input.Keyboard.Key;
  phrases: readonly Phaser.Input.Keyboard.Key[];
  ping: Phaser.Input.Keyboard.Key;
  /**
   * Held, it walks an explorer run three times faster. It does nothing at all
   * in an ordinary raid: the raid clock is spent on walking, so a run key would
   * be a difficulty setting rather than a convenience (`dev/playtestMode.ts`).
   */
  run: Phaser.Input.Keyboard.Key;
  interact: Phaser.Input.Keyboard.Key[];
}

/**
 * What the world is started with. The hub supplies the carriage's deployment
 * half (party, bag, session); a battle hands back the whole of it. A raid taken
 * up after a reload brings what the page going cut short too (`RaidCutOff`).
 */
export interface WorldSceneData extends Partial<RaidCarriage>, RaidCutOff {
  readonly savedGame?: RestoredGame;
  /** The raid is starting with the player falling out of the cloud over its first tile (`world/raidArrival.ts`). */
  readonly droppedIn?: boolean;
  /** The raid is being taken up where it stood after the page it was in went (`run/raidResume.ts`). */
  readonly resumed?: boolean;
  /** Taken up only to be lost: given up from the title (`takenUpStart`). */
  readonly givenUp?: boolean;
  /**
   * Taken up from what a fight wrote as it ended, before the world came back
   * from it (`TakenUpRaid.fightOver`): that fight is settled now. Any other
   * raid taken up settles none, because a reload is not a fight.
   */
  readonly fightOver?: boolean;
}

/**
 * Whether the world is coming back from a fight it has yet to settle - the
 * pack hearing it, among the rest. A fight's way back names the tile it left
 * from; so does a raid taken up after a reload, always, but only the record a
 * fight wrote as it ended has a fight in it. A reload anywhere else is not
 * one: settled as one, the district's hunter came straight for the player
 * and the grass round them hid nobody for a minute (the reload hunt, 3 Dec 2026).
 */
export function arrivalSettlesAFight(data: Pick<WorldSceneData, 'resumed' | 'fightOver' | 'returnLocation'>): boolean {
  return data.resumed === true ? data.fightOver === true : data.returnLocation !== undefined;
}

/** What a raid taken up after a reload says, with the clock it picks up on. */
export function raidTakenUpLine(remainingMs: number): string {
  return `Back where you left off, with ${formatRaidClock(Math.max(0, remainingMs))} on the clock.`;
}

/** The fight itself - the only part of a battle payload a call site writes. */
type BattleEncounter =
  | Required<Pick<BattleSceneData, 'wild' | 'teachingBattle'>>
  | (Required<Pick<BattleSceneData, 'trainer' | 'hunterBattle'>> & Pick<BattleSceneData, 'prizeMoney' | 'prizePaidBefore'>);

/** The cloud a raid opens under, after a jump. */
const LANDING_RING_INK = 0xf8f0d8;
const LANDING_RING_RIPE_INK = 0xf0c454;
const LANDING_RING_SHADE = 0x101018;
/** How long the board says a clean landing is one, while the raid gets going. */
const LANDING_PLATE_MS = 1500;
/** A hunter doing any of these has the player on their mind, and nobody looks at the sky. */
const SEEN_BY: ReadonlySet<HunterMode> = new Set(['alerted', 'chase', 'search', 'stunned']);
const ARRIVAL_CLOUD_DEPTH = 100000;
/** The wipe into a fight goes over everything the raid draws, the cloud of a landing included. */
const BATTLE_WIPE_DEPTH = ARRIVAL_CLOUD_DEPTH + 10;
/** The ground taking the landing: how long it shakes, how hard, and how many dashes make the ring. */
const LANDING_SHAKE_MS = 170;
const LANDING_SHAKE_PX = 4;
/** And taking a stamp, which is a wild Pokemon's and not a fall out of the sky. */
const STAMP_SHAKE_MS = 90;
const STAMP_SHAKE_PX = 1;
const SHOCK_DASHES = 30;

const OPPOSITE_DIRECTION: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

/** A secret's Pokemon, met. */
type SecretMeet = Extract<SecretReward, { kind: 'meet' }>;

/** How long "OUT BY 0:00!" stands beside the clock, the once a save it does (`WorldScene.strikeTheMinute`). */
const MINUTE_WORDS_MS = 4_000;

/** How long the world is back on the screen after a fight before the price of a getaway comes off the clock: the drop is there to be seen. */
const GETAWAY_BEAT_MS = 220;

/** How long a "?" is kept on the screen over a hunter got away from who stands just off it. */
const GETAWAY_SEEN_MS = 1_200;

/** How often a hunter that has lost the player looks another way. */
const LOST_LOOK_MS = 420;
const WAY_OUT_LIGHT_TEXTURE = 'way-out-light';
/** How far round the player the ground keeps its colour in the last seconds. */
const KEPT_ROUND_THE_PLAYER_PX = KEEPS_ITS_COLOUR;
/** And round BLUE with his starter at his heels, past the 0:00 he said he would come at: the two of them and little else. */
const KEPT_ROUND_HIM_PX = 40;

/** How the first raid's catch came out, once its fight is settled: the Pidgey caught, if it was. */
interface FirstCatchSettled {
  readonly pidgey: Pokemon | undefined;
}

/** A guided mission's thing as Oak says it: "JOY's MEDICINE BAG". */
const missionThingSaid = (itemId: ItemId): string => {
  const errand = errandForItem(itemId);
  return errand ? errandThingSaid(errand) : ITEMS[itemId].displayName;
};


/** What `pokemonMet` records for a secret met on a line, which has no figure of its own. */
const secretMetKey = (id: string): string => `secret:${id}`;

/** A tile as one number, for the scene's indexes of what stands where: no map is 65,536 tiles wide. */
const placeKey = (tile: GridPosition): number => tile.y * 65_536 + tile.x;

/** The pack's own numbers for what lies on the player's tile, clear of any search's rows. */
const LYING_ROWS_FROM = 1000;

export class WorldScene extends Phaser.Scene implements PausesForWindow {
  private bounds: GridBounds = { width: 0, height: 0 };
  /** Draws the raid's chips and boxes at their own size while a small room is drawn twice over (`frameArea`). */
  private readonly screenCamera = new ScreenCamera(this);
  /** The dark round the place the player is in, on a map made of several (`frameArea`). */
  private areaDark: Phaser.GameObjects.Rectangle[] = [];
  private readonly stepStart = new Phaser.Math.Vector2();
  private readonly stepEnd = new Phaser.Math.Vector2();

  /** Dropping into the raid out of the cloud, while that is going on (`world/raidArrival.ts`). */
  /** The portal's cloud over what of the vale this raid is held from (`world/raidCloud.ts`). */
  private raidCloudView: RaidCloudView | null = null;
  /** The raid's night, at dusk or after dark (`world/raidNight.ts`): made with the map, gone with it. */
  private raidNight: RaidNightView | null = null;
  private arrival: {
    elapsedMs: number;
    /** The fall on to it, seen from the air (`moments/theDive.ts`): over at the moment they touch down. */
    dive?: DiveView | null;
    /** Whether that was one of the save's first, which have the whole of it. */
    readonly wholeDive?: boolean;
    /** Any key but the one that sticks a landing, or a click: the end of the dive. */
    hurried?: boolean;
    /** What it opens under with no dive. */
    readonly cloud: Phaser.GameObjects.TileSprite | null;
    readonly shadow: Phaser.GameObjects.Ellipse;
    readonly dust: Phaser.GameObjects.Graphics;
    readonly ring: Phaser.GameObjects.Graphics;
    /** Told to somebody who has never stuck one what the ring is for. */
    readonly ringHint: Phaser.GameObjects.Text | null;
    /** How far under their feet it stands. */
    readonly ringHintDrop: number;
    /** When the key was pressed, for the one press a landing gets. */
    pressedAtMs: number | null;
    /** The screen touched, which is that press: a finger goes to the ring or its `[OK]`, and either is the whole of what there is to do. */
    tapped: boolean;
    landed: boolean;
    partnerLanded: boolean;
    /** When the partner came down, for its own dust (`feel/landingDrop.ts`). */
    partnerDownMs: number | null;
    readonly restY: number;
    /** Where the figure touches down, for the dust to go out from. */
    readonly ground: { readonly x: number; readonly y: number };
  } | null = null;
  /** One of the camera's big moments going on over the raid, which waits for it (`moments/raidMoment.ts`). */
  private moment?: RaidMoment | null;
  /** The hunter who has just seen the player, till the end of that frame (`lookThroughTheirEyes`). */
  private eyesDue?: string | null;
  /** What each hunter here puts on the edge of the screen (`world/hunterSigns.ts`), and what a look through their eyes left on the ground. */
  private hunterEdges?: Map<HunterEdgeKind, HunterEdge>;
  private leftOnGround?: LeftOnTheGround | WingsOver;
  /** The hunters whose sign has been given for as near as they now are, and when each was last heard. */
  private hunterSigned?: Map<string, number>;
  private readonly signsGiven = new Set<string>();
  /** The legendary birds still to come down on to their perches this raid (`bringTheBirdDown`). */
  private birdsAloft?: readonly WorldEntity[];
  /** The raid's clock as the camera last came back to the map from one of its big moments: the fall into the raid is the first. */
  private lookedUpMs = 0;
  private player!: Phaser.GameObjects.Sprite;
  /** Travel with the player so which figure is yours never has to be guessed. */
  private playerHeadMark!: Phaser.GameObjects.Graphics;
  private dialogBox!: DialogBox;
  private controls!: ControlKeys;
  /**
   * The map build's own collision, never a copy: nothing in a raid writes to
   * it (a door opened is a new build), and every search the compass keeps is
   * remembered against this grid, so a fight that rebuilds the world finds
   * them still good rather than searching the whole map again.
   */
  private collisionData!: readonly (readonly boolean[])[];
  /**
   * The map the raid is on. Phaser makes every scene as the game boots, so a
   * map built here as a default was built for every visitor before the title:
   * it is built only if it is read before a raid has said which map it is on.
   */
  private currentMapValue: WorldMapDefinition | undefined;
  private get currentMap(): WorldMapDefinition {
    return (this.currentMapValue ??= getWorldMap('pallet-town'));
  }
  private set currentMap(map: WorldMapDefinition) {
    this.currentMapValue = map;
  }
  private mapObjects: Phaser.GameObjects.GameObject[] = [];
  /** The "!" over the first raid's Pidgey to catch (`markFirstCatch`), and how long it has bobbed. */
  private firstCatchMark?: Phaser.GameObjects.Graphics;
  private firstCatchMarkMs = 0;
  private readonly npcSprites = new Map<string, Phaser.GameObjects.Sprite>();
  private readonly npcAppearances = new Map<string, WorldCharacterAppearance>();
  /** The townsfolk keeping a beat on this map, and where each of them stands now. */
  private idleFigures: IdleFigure[] = [];
  /**
   * `idleFigures` by id, for the list it was made from (`idleFigureOf`). Found
   * by searching the list instead, every figure on Greystone Vale (a thousand)
   * searched the four hundred that keep a beat, and the partner's one question
   * a frame - is my tile blocked? - cost 16ms, half of every raid frame.
   */
  private idleFigureIndex?: {
    of: readonly IdleFigure[];
    byId: Map<string, IdleFigure>;
    /** The ids of the figures holding each tile (`idleHeldTiles`), by `placeKey`. */
    byTile: Map<number, string[]>;
  };
  /**
   * The map's entities by where they could stand, for the list they were made
   * from (`entitiesHolding`). Asked of every entity instead, each beat of a
   * townsperson's - is the tile I would step onto free? - searched the
   * thousand on Greystone Vale, about twenty times a frame: over 1 ms of every
   * raid frame on a phone at a quarter of a laptop's speed (the phone hunt,
   * 9 Dec 2026).
   */
  private entityPlaces?: {
    of: readonly WorldEntity[];
    /** Each entity by the tile it was put on, by `placeKey`. */
    at: Map<number, WorldEntity[]>;
    /** Boulders, which are wherever they have been pushed (`boulderAt`). */
    boulders: WorldEntity[];
    byId: Map<string, WorldEntity[]>;
    /** Where each entity is in the map's own list, so an answer keeps that order. */
    order: Map<WorldEntity, number>;
  };
  /** Which figures are a Pokemon's icon, and how far under its tile its feet are drawn. */
  private readonly pokemonSoles = new Map<string, number>();
  /** `guardsHere`, kept until the map or the Pokemon met this raid change. */
  private guardsCache:
    | {
        readonly map: WorldMapDefinition;
        readonly session: ActiveRunSession | undefined;
        readonly metCount: number;
        readonly guards: readonly Guard[];
      }
    | undefined;
  /** Where a watching guard is in its hop (`tendGuards`). */
  private guardWatchMs = 0;
  /** The keys of the guards' hoards this save has banked (`guards.key`, `cacheReward`), read as the world is built. */
  private guardHoardsBanked: ReadonlySet<string> = new Set();
  /** Every tile layer of the map on screen, for FireRed's moving ground. */
  private animatedLayers: AnimatedLayer[] = [];
  /**
   * The tile-to-sheet index every chunk of this map's layers reads
   * (`TilemapLayer.gidMap`): Phaser builds one per layer, as long as the sheets
   * have tiles, and the 150-odd chunks of Greystone Vale's layers held 24MB of
   * copies of it. It is only ever read, so the chunks share the first one.
   */
  private sharedTilesetIndex: Phaser.Tilemaps.Tileset[] | null = null;
  /**
   * The map's ground layers still to be made, made as the camera comes to them
   * (`world/chunkStream.ts`), and the mark in the display list each is made
   * just under, so a layer made late is drawn where one made first would be.
   */
  private chunkStream = new ChunkStream();
  private chunkAnchor: Phaser.GameObjects.Zone | null = null;
  private tileAnimator: TileAnimator | null = null;
  private bird: HarbourBird | null = null;
  /** What is held up over the player's head when the box comes to its line, and what is up there now with that line (`feel/handedOver.ts`). */
  private toHoldUp: { readonly itemId: ItemId; readonly line: string; readonly from: GridPosition | null }[] = [];
  private heldUp: { readonly shown: HandedOver; readonly line: string; readonly itemId: ItemId } | null = null;
  /** What a hunter who has caught the player waits for, held up the same way, and then on its way to them (`world/handItOver.ts`). */
  private askedFor: HandedOver | null = null;
  /** The answer BACK gives the question that is up, where it gives one, and the moment from which a key answers it. */
  private promptBacksTo: number | undefined;
  private promptAnswersFrom: number | undefined;
  /** Whether the sun hat is drawn on the player's head (`feel/hatWorn.ts`). */
  private hatOn: boolean | undefined;
  /** The badges won in the fight just come back from, and the one held up now (`feel/badgeWon.ts`). */
  private badgesToHoldUp: readonly Badge[] = [];
  private badgeWon: BadgeWon | null = null;
  private badgeComesMs = 0;
  /** The light a rare find comes up in (`feel/rareLight.ts`), and the find risen in it. */
  private rareLight: RareLight | null = null;
  private rareRisen: { readonly at: GridPosition; readonly tier: RareTier; readonly itemId: ItemId; ms: number } | null = null;
  private rareLeaking = false;
  /** The small birds about the ground, which go up as somebody runs at them (`feel/flocks.ts`). */
  private flocks: Flocks | null = null;
  /** Whoever held a thing and has been beaten out of it, and what he does about it (`feel/tantrum.ts`). */
  private tantrum: Tantrum | undefined;
  /** And his own MANKEY, which has it now (`feel/hisMankey.ts`). */
  private hisMankey: HisMankey | undefined;
  /** The dust a run leaves (`feel/heelPuffs.ts`), how many steps the run is, and how long the player has stood. */
  private heelPuffs: HeelPuffs | null = null;
  private runOfSteps = 0;
  private stoodMs = 0;
  /** How long they had stood when the step they are on began, and what is heard of their feet (`feel/ownFeet.ts`). */
  private setOffAfterMs = 0;
  private ownFeet: OwnFeet | undefined;
  /** This world's own time, for the two of them. */
  private livingMs = 0;
  /** The step on to the ride home, while the world goes slow under it (`feel/lastStep.ts`). */
  private lastStep: LastStep | null = null;
  /** The blades in front of whoever stands in tall grass (`feel/wading.ts`). */
  private wading: Wading | null = null;
  /** The rain over a place that rains (`ui/rainOverlay.ts`), made the first time it is needed. */
  private rain: RainOverlay | null = null;
  /** The air of the far place the player is in, made the first time one is come to (`feel/farAir.ts`). */
  private farAir: FarAir | undefined;
  /** Which far place the player is under the sky of, as of `farTile`, and whether this save has never been there. */
  private farHere: FarPlace | null = null;
  private farTile = '';
  private farIsNew = false;
  /** The omen's shadow while it is crossing the screen (`world/omens.ts`). */
  private omenFlight: {
    ms: number;
    readonly width: number;
    readonly height: number;
    readonly origin: { readonly x: number; readonly y: number };
    readonly heading: GridPosition;
    readonly shadow: Phaser.GameObjects.Image | undefined;
  } | null = null;
  private villageCall: CallState = NO_CALL;
  /** Which landing of the save's this raid is, read as its world is built. */
  private landing: number | undefined;
  private untilWaterMs = WATER_EVERY_MS;
  private villageBubble: SpeechBubble | null = null;
  /**
   * The captions seated on the screen at the last frame, in world pixels: a
   * townsperson's bubble slides clear of them, or "Daylight robbery." stood
   * over the M of MILLBROOK CENTER (the cynic's menu teardown, row 6).
   */
  private seatedCaptions: Rect[] = [];
  private readonly reducedMotion = prefersReducedMotion();
  /** Whoever is speaking, moving as they do (`feel/talking.ts`). */
  private speaking: TalkingFigure | undefined;
  /**
   * What this step costs in game time. A walked tile is `STEP_DURATION_MS`; a
   * ledge hop covers three tiles and takes longer than one of them, which is
   * what makes it read as a jump and still be the quick way.
   */
  private stepDurationMs = STEP_DURATION_MS;
  /** True while the step in progress is a ledge hop, so the figure arcs over it. */
  private hopping = false;
  /**
   * The spin the player is in on the Rocket Hideout's arrows, if they are in
   * one: the way it is carrying them, and how far round the figure has turned.
   */
  private spin: { readonly heading: Direction; readonly turn: number } | null = null;
  /** The caption on every lift door on the map, and the lift it is. */
  private liftLabels: { readonly lift: MapLift; readonly label: WorldLabel }[] = [];
  /**
   * Whether the player is on the Bicycle (`world/bicycle.ts`). Mirrored onto
   * the run session, which is what carries it through a fight; asked again on
   * every rebuild, every door and every change to the pack (`settleRiding`).
   */
  private riding = false;
  private party = new PokemonParty([new Pokemon(CHARMANDER, 5)]);
  private caughtPokemonStash: Pokemon[] = [];
  private bag = new Bag({ potion: 3, antidote: 1, 'poke-ball': 5, 'great-ball': 1 });
  private currentTile: GridPosition = { x: 6, y: 8 };
  private targetTile: GridPosition | null = null;
  private facing: Direction = 'down';
  private stepProgress = 0;
  /**
   * Game time the last finished step did not need, or null when the last frame
   * finished no step. It belongs to the step the very next frame begins and to
   * nothing else, so `update` takes it on entry and any frame that does something
   * other than walk on lets it go.
   */
  private stepCarryMs: number | null = null;
  private readonly directionPresses = new PressLatch<Direction>();
  /** Every `JustDown` this scene would ask goes through here - see `KeyPresses`. */
  private readonly keyPresses = new KeyPresses(() => this.currentFrame());
  private isWarping = false;
  /**
   * The world going to pieces into a fight (`world/battleWipe.ts`): which way
   * it goes, from which tile, how far in, and what it is drawn on. Undefined
   * outside the hand-over.
   */
  private battleWipe:
    | { readonly wipe: BattleWipe; readonly from: GridPosition; elapsedMs: number; readonly graphics: Phaser.GameObjects.Graphics }
    | undefined;
  /** The doors standing open on this map (`feel/doorOpens.ts`), once somebody has been at one. */
  private openingDoors: OpeningDoors | undefined;
  /** What shut a road won this raid, standing until it has been seen to go (`feel/wayOpens.ts`). */
  private waysOpening: WaysOpening | undefined;
  /** SNORLAX, asleep across his glade until the flute is played to him (`feel/snorlaxSleeps.ts`). */
  private snorlax: SnorlaxSleeps | undefined;
  /** The guard just beaten, getting up and going (`feel/sentPacking.ts`). */
  private sentPacking: SentPackingView | undefined;
  /** The step up into a doorway, while the screen goes dark (`stepIntoTheDark`). */
  private doorStep: Phaser.Tweens.Tween | undefined;
  /** When this raid was last written down (`run/raidResume.ts`), by the page's clock. */
  private raidWrittenAt = Number.NEGATIVE_INFINITY;
  /** Whether that write was taken: a driver reads it, as nothing on screen says. */
  private raidWritten: boolean | null = null;
  /** Writes the raid down when the page goes. */
  private readonly resumeWriter = (): void => this.writeRaid();
  /** The boats moored at this map's jetties, each drawn while it sails (`sailing.ts`). */
  private boats: Array<{
    readonly sailing: MapSailing;
    readonly end: 0 | 1;
    readonly sprite: Phaser.GameObjects.Image;
    readonly label: WorldLabel;
  }> = [];
  /**
   * The jetty a push out to sea has already been told the boat is away on,
   * until the player steps off it: told once a visit, and a bump after that,
   * so a held key does not put the same lines up again and again.
   */
  private boatAwayToldAt: GridPosition | null = null;
  /** A boat the player has said yes to, casting off once its line is read. */
  private pendingVoyage: { readonly sailing: MapSailing; readonly from: 0 | 1 } | undefined;
  /** The boat the player is aboard, and how far along its course it is. */
  private voyaging:
    | {
        readonly sailing: MapSailing;
        readonly from: 0 | 1;
        readonly tiles: readonly GridPosition[];
        index: number;
        progress: number;
        readonly boat: Phaser.GameObjects.Image;
        /** The shore the player was across the water from before casting off, if any. */
        readonly shoreBefore: GridPosition | undefined;
      }
    | undefined;
  /**
   * Every exit on this map: the ride standing on it (`world/exitVehicles.ts`),
   * the rubble or locked gate standing in front of it while it is barred, and
   * its caption.
   */
  private extractionMarkers: Array<{
    readonly point: ExtractionPoint;
    readonly ride: ExitVehicleSprite;
    barrier: Phaser.GameObjects.Image | undefined;
    readonly label: WorldLabel;
  }> = [];
  /** Every map caption, so each one can be asked whether it speaks and seated each frame. */
  private worldLabels: WorldLabel[] = [];
  /** What a look that names nothing says instead (`ui/lookAnswer.ts`). */
  private lookAnswer: LookAnswer | null = null;
  /**
   * What is left of the glance a tap of the look key bought. Held down, the key
   * itself keeps the look open; this is only so that a tap is longer than a
   * frame. See `advanceLookMs`.
   */
  private lookMs = 0;
  private canopyInViewCache: { readonly key: string; readonly runs: readonly Rect[] } | null = null;

  /**
   * The lid over each interior, kept by id so a step in or out lifts exactly
   * one, and rebuilt with the rest of the map - so nothing here survives a
   * raid. The veil that darkens a floor is not kept: it never changes, and
   * while the lid is down the lid is over it.
   */
  private roofLayers = new Map<string, Phaser.Tilemaps.TilemapLayer[]>();

  /** The interior the player is standing in, or null out in the open. */
  private currentInterior: MapInterior | null = null;
  /** Ground a trainer is watching: shaded to be read, so no caption may sit on it. */
  private watchedGround: Rect[] = [];
  private raidHud: RaidHud | undefined;
  /** The plate the raid stands under while the window is not in use (`world/windowPause.ts`). */
  private windowPausePlate: PausePlate | null = null;
  /**
   * Oak's line calling the mission's ride to a way out by name, waiting to be
   * read, and the view gone to see that ride come in while it is
   * (`world/rideGlance.ts`).
   */
  private rideGlanceDue: { readonly line: string; readonly exit: GridPosition } | undefined;
  /** MISSION 1's PIDGEY, for a player lost on the way home with it (`world/pidgeyKnowsTheWay.ts`). */
  private wayHome: PidgeyKnowsTheWayView | undefined;
  /** Oak's line calling the ride for the thing just lifted, till it is up; and whether it has been held back yet (`letThemHoldIt`). */
  private rideToBeSaid: { readonly line: string; readonly waited: boolean } | undefined;
  /** The step and the raid clock the player had got to when the last of what a lift says was read (`liftChaseDue`). */
  private liftReadAt: { readonly step: number; readonly ms: number } | undefined;
  /** What is left of the breath a first landing is given, or undefined once Oak has spoken (`breatheOnLanding`). */
  private landingBreathMs: number | undefined;
  private rideGlance: {
    elapsedMs: number;
    readonly from: { readonly x: number; readonly y: number };
    readonly to: { readonly x: number; readonly y: number };
    readonly travelMs: number;
    readonly exit: GridPosition;
    readonly offset: { readonly x: number; readonly y: number };
  } | undefined;
  /** The nearest open exit the chip names, and what it was asked for (`nearestExitCue`). */
  private exitCue: { readonly label: string; readonly heading: string; readonly position: GridPosition } | undefined;
  private exitCueKey = '';
  /** Where the raid is going, as it was last worked out (`raidWay`). */
  private wayCache: RaidWay = NO_WAY;
  /**
   * What the compass last pointed at - the job or the way out - and when it
   * changed, on the scene's clock, for the needle's spin (`raidCompassView`).
   * Rebuilt with the scene, so a fight's return is not a switch.
   */
  private compassMode: CompassMode | undefined;
  private compassSwitchedAtMs: number | null = null;
  /** The needle as it swings from one point to the next (`CompassNeedle`). */
  private readonly compassNeedle = new CompassNeedle();
  /** The thing the compass was last after, by its key on Oak's wireless: the needle spins when it changes. */
  private compassThingId: string | undefined;
  /** The raid's own errand as a thing of the set, and what it was worked out for (`compassThingFor`). */
  private errandThing: { readonly key: string; readonly grid: unknown; readonly thing: WirelessThing | undefined } | undefined;
  /** When Oak last rang (`objectives/oakRings.ts`), on the scene's clock: the key shakes for a second from then. */
  private oakRangAtMs = Number.NEGATIVE_INFINITY;
  /** His face went down for a hunter, and is to come up again (`tendOaksCall`). */
  private oakStoodAside = false;
  /** Whether the player tuned the set this call: put away, the compass follows what it was left on. */
  private wirelessTuned = false;
  /** The save's progress as it was last read for the wireless, and the stored text it was read from. */
  private progressRead: { readonly stamp: string | null; readonly progress: RaidProgress | undefined } | undefined;
  /** Whether the step under way goes onto the tile the compass aims at (`world/arrowRoutes.ts`). */
  private stepFollowsArrow = false;
  private wayCacheKey = '';
  /** The pack the way was last worked out against: a battle can hand back another. */
  private wayBag: Bag | undefined;
  private wayFieldsGrid: readonly (readonly boolean[])[] | undefined;
  private readonly wayFields = new Map<string, readonly Int32Array[]>();
  /** The cheapest walks the compass points along (`routeField`), grown over `routeCosts`. */
  private readonly routeFields = new Map<string, readonly Int32Array[]>();
  /** What each tile costs the compass's walk (`world/compassRoute.ts`), for the grid it was priced on and the patch and guards it was priced round. */
  private routeCostsFor: { readonly grid: readonly (readonly boolean[])[]; readonly avoid: string; readonly costs: StepCosts } | undefined;
  /** The collision the cue was walked over: a door opened mid-raid rebuilds it. */
  private exitCueGrid: readonly (readonly boolean[])[] | undefined;
  /** The district the player is standing in, and how long its arrival plate has left. */
  private districtId: string | null = null;
  /** The tile the survey was last taken from, so it is taken once a step. */
  private surveyedFrom: number | null = null;
  private placeName: string | null = null;
  private placePlateMs = 0;
  /** True when this build of the scene is a battle handing the raid back. */
  private arrivedFromBattle = false;
  private runSession: ActiveRunSession | undefined;
  private pendingHubTransition = false;
  /** Set once a finished raid is on its way to the result screen. */
  private pendingResultScreen = false;
  private trainerEncounters: readonly RunTrainerEncounter[] = [];
  /** What to say on the way back from a fight about the bags it dropped - a trainer who had none. */
  private bagLines: string[] = [];
  /** The bags the fight just won dropped, to be seen to fall once the world is drawn. */
  private bagsFalling: TrainerBag[] = [];
  /** The mark over each trainer whose bag is worth the fight, by trainer id, drawn with the map. */
  private trainerGlints = new Map<string, Phaser.GameObjects.Graphics>();
  private readonly defeatedTrainerIds = new Set<string>();
  /**
   * Gear a beaten boss dropped that the pack had no room for. It waits here
   * rather than being destroyed - see `claimBossGear` - and rides through a
   * fight in the carriage.
   */
  private unclaimedBossGear: RaidCarriage['unclaimedBossGear'] = [];
  private readonly collectedLootIds = new Set<string>();
  /**
   * Ground loot the pack has already said no to since the scene was made: a
   * step onto it again says nothing, and the hint line names it for SPACE
   * (`lootUnderfoot`). Walking home full, a newcomer was stopped by a box on
   * every piece they crossed, the same RADIO VALVE twice (first-hour playtest,
   * 5 Dec 2026).
   */
  private readonly refusedLootIds = new Set<string>();
  /**
   * The current map's barred exits - rubble a Pickaxe digs out, gates only
   * their own key opens - read once per map (`barredExitAt`).
   */
  private barredExits: { readonly mapId: string; readonly points: readonly ExtractionPoint[] } | undefined;
  /** Rare finds this raid has laid eyes on, by loot id, so each chimes once as it comes into view (`notePrizesInView`). */
  private readonly seenPrizeIds = new Set<string>();
  /** Whether BLUE has said his starter comes at 0:00 this raid (`RaidCarriage.rivalAceShown`). */
  private rivalAceShown = false;
  /**
   * His starter's face on its way off him to the clock as his line closes (a
   * `fly` beat): where on the screen it left from, when, and for how long.
   */
  private aceFlight: { readonly from: { readonly x: number; readonly y: number }; readonly atMs: number; readonly durationMs: number } | null = null;
  /** The clock growing to the full raid, on the one landing where it does (`ui/woundClock.ts`); its start is null while there is something to read first. */
  private clockGrows: { readonly gainMs: number; atMs: number | null; heard: boolean } | undefined;
  private readonly lootSprites = new Map<string, Phaser.GameObjects.Image>();
  /** A rare find's caption, so picking it up takes the writing with it. */
  private readonly prizeLabels = new Map<string, WorldLabel>();
  private readonly prizeGleams = new Map<string, Phaser.GameObjects.Graphics>();
  private readonly activatedPoiIds = new Set<string>();
  /**
   * What SPACE works on the tile faced, now (`hintHere`): '' when nothing.
   * Never written on the map - FireRed's overworld names no key - and offered
   * on the controls bar beside the game instead (`touchShortcuts`).
   */
  private momentLine = '';
  /** The cache or the pile on the ground being searched, while one is. */
  private search: CacheSearchOpen | PileSearchOpen | null = null;
  /**
   * The tile a search was walked away from without the walk leaving it - a
   * step refused, the player turned in place - so it is not opened again
   * under them until they step off it or ask for it (`openSearchUnderfoot`).
   */
  private searchShutAt: GridPosition | null = null;
  /**
   * Where the player last put something down, until they step off it. What they
   * chose to leave does not open itself under them the moment the pack shuts:
   * it nagged (a veteran, 22 Dec 2026). SPACE still opens it, and so does
   * coming back to it.
   */
  private putDownAt: GridPosition | undefined;
  /** The search, drawn down the right of the screen. */
  private searchPanel: SearchPanel | undefined;
  private readonly poiSprites = new Map<string, Phaser.GameObjects.Container>();
  private readonly poiLabels = new Map<string, WorldLabel>();
  /** One drawn stop per outstanding contract marker, keyed by marker id. */
  private readonly contractMarkers = new Map<
    string,
    { readonly image: Phaser.GameObjects.Image; readonly label: WorldLabel }
  >();
  /**
   * The confirmation standing between the interact key and an authored trainer
   * fight. It owns the keyboard while it is open, exactly as a dialogue does.
   */
  private trainerPrompt: ChoicePrompt | undefined;
  /**
   * A gift just handed over, whose nickname is asked once the hand-over has
   * been read. The question takes `trainerPrompt`'s seat: it is the one open
   * question the map has, and it owns the keyboard the same way.
   */
  private pendingGiftNickname: Pokemon | undefined;
  /** The Pokemon whose name is being asked for or typed now. */
  private beingNamed: Pokemon | undefined;
  /** What a raid taken up goes on to say once a catch its reload left unnamed has been asked about. */
  private saidAfterNaming: (() => readonly WorldLine[]) | undefined;
  /** The lines `interrupt` put up last, with whoever is on the call and what they give (`cutOffNow`). */
  private raised: readonly WorldLine[] = [];
  /** The word this raid opened on, or was taken up on, if this page has said it (`cutOffNow`). */
  private briefingSaid: readonly string[] = [];
  /**
   * The ride the player said NO to, with a job in hand it cannot carry
   * (`wrongRidePrompt`): they stand on it without being asked again, until
   * they step off. Asked again on the next step onto it.
   */
  private declinedRide: string | undefined;
  /** A racer's offer is being read; the question follows it (`world/races.ts`). */
  private pendingRaceAsk: RaceCourse | undefined;
  /** The result is being read and the day's purse follows it. */
  private pendingRacePurse = false;
  /** The countdown's big word, and which it is. */
  private raceWord: Phaser.GameObjects.Image | undefined;
  private countdownWordShown: string | null = null;
  /** The best time on the course being raced, read once rather than every frame. */
  private raceBestMs: number | undefined;
  /** The chalk mark the player toes before the count. */
  private raceMark: Phaser.GameObjects.Graphics | undefined;
  /** Whether that save has run the floor already: nothing left on the chip to chase. */
  private racePerfectHeld = false;
  /** The best mark on the course being raced: a GOLD is shown the floor to chase. */
  private raceMedalHeld: RaceMedal | undefined;
  /** Whether the racer has made their offer this raid: a second ask is short. */
  private raceAsked = false;
  /** The save's race records as this world was built, for the racers' calls. */
  private raceRecordsSeen: Readonly<Record<string, RaceRecord>> | undefined;
  /** The best run on it, raced again as a see-through you (`world/raceGhost.ts`). */
  private raceGhost: RaceTrail | undefined;
  private raceGhostSprite: Phaser.GameObjects.Sprite | undefined;
  /** The tape across the line, from the race being agreed until the raid is over (`ui/FinishTape.ts`). */
  private finishTape: FinishTape | undefined;
  /**
   * The authored beat playing over the map: a watch catching the player, the
   * hunter running them down. Driven from `update()` by elapsed time - see
   * `../cutscene/cutscene.ts` for the machine and `../world/cutscenes.ts` for
   * every beat there is. Only one can be live: a cutscene owns the frame, so
   * nothing that could start a second one runs while one is playing.
   */
  private cutscene:
    | {
        readonly player: CutscenePlayer;
        /** The mark graphics raised over each actor, by actor id. */
        readonly marks: Map<string, Phaser.GameObjects.Graphics>;
        waitingForPlayer: boolean;
        /** What was queued behind its line - a fight - waits for its last beat (`handleRunResolutionComplete`). */
        resolutionHeld?: boolean;
        /** The dust under somebody stamping, and how long since they came down (`tendStampDust`). */
        dust?: { readonly graphics: Phaser.GameObjects.Graphics; sinceMs: number; at: GridPosition };
      }
    | undefined;
  /**
   * A rod cast into the water and not yet answered (`../world/fishing.ts`). It
   * owns the frame while it runs, as FireRed's cast locks the controls, and the
   * raid clock runs through it - standing at the water is time spent.
   */
  private fishing:
    | {
        readonly rod: RodItemId;
        readonly water: ReturnType<typeof fishingWaterAt>;
        readonly plan: CastPlan;
        /** The float by itself, where the rod and the line are not drawn (`feel/theCast.ts`). */
        readonly float: Phaser.GameObjects.Graphics | undefined;
        /** Where the float rests on the water, which it bobs a pixel below. */
        readonly floatY: number;
        elapsedMs: number;
        dots: number;
        /** A secret on the end of this line (`world/secrets.ts`): what bites is its. */
        readonly secret?: { readonly id: string; readonly reward: SecretMeet };
      }
    | undefined;
  /** The rod, its line and what is on it (`feel/theCast.ts`): out from the cast until it is wound in, or the fight takes the screen. */
  private theCast: TheCast | undefined;
  /** A standing Pokemon met by speaking to it: the fight that follows its cry. */
  private pendingWildBattle: WildEncounter | undefined;
  private pendingTrainerBattle:
    | {
        readonly trainer: RunTrainerEncounter['trainer'];
        readonly introLines: readonly string[];
        readonly isHunter: boolean;
      }
    | undefined;
  /** True while the dialogue box is seated at the top, clear of someone it announced. */
  private dialogRaised = false;
  /**
   * True while the deployment briefing is still on screen. It is the one box
   * the raid opens on its own first frame, before the player has touched a key,
   * and the raid clock does not run behind it - see `advanceRunClock()`.
   */
  private openingBriefingOpen = false;
  /**
   * Oak's wireless, while it is up (`callOak`, `ui/OakWireless.ts`). The world
   * holds still under it and it is free of the clock, as asking Oak always was:
   * asking what to do next has never cost a raid anything, and a chase is no
   * time to start charging for it.
   */
  private wireless: OakWireless | undefined;
  /** Whose face is on a call over the wireless while its lines are read (`ui/callerPlate.ts`); made when first wanted. */
  private callerPlate: CallerPlate | null = null;
  /** Oak's face over the raid while he rings, and his one line when he is answered (`ui/oakCall.ts`); made when first wanted. */
  private oakCall: OakCall | undefined;
  /** A mission given out here, its ribbon stamped on the screen (`base/missionStamp.ts`). */
  private missionStamp: MissionStamp | null = null;
  /**
   * A walk a tap asked for (`world/tapWalk.ts`): to the thing tapped, which it
   * answers once there, or onto the ground tapped. `at` is the tile its next
   * step starts from, so a walk the ground moved on - ice, a roll - is planned
   * again from where the player is; `replannedFrom` is where it last was, so a
   * step that never happens is given up on rather than asked for forever.
   */
  private tappedWalk: (TapWalk & {
    readonly answers: boolean;
    /** The way to press once there, when what was tapped is the way through drawn there (`wayThroughDrawnAt`). */
    readonly through: Direction | null;
    at: GridPosition;
    replannedFrom: GridPosition | null;
  }) | null = null;
  /** The ring on the ground where a tapped walk is going (`world/walkMarker.ts`); made on the first tap. */
  private walkMarker: WalkMarker | null = null;
  /** Crates, trees and gates answering a press where they stand (`world/worldReactions.ts`). */
  private reactions: WorldReactions | null = null;
  /** How much longer the search panel waits for a crate's lid to be up. Nothing waits with it: any press on the search brings it up at once. */
  private searchPanelInMs = 0;
  /** O was pressed mid-step: he is called on the tile the step ends on. */
  private radioDue = false;
  /** THE MAP, while it is open over the raid: the world goes on under it (`openMap`). */
  private mapScreen: MapScreen | null = null;
  /** M was pressed mid-step: the map opens on the tile the step ends on, as the radio does. */
  private mapDue = false;
  /** A place a local has just filled in, to come up on THE MAP once their last box is read (`revealPlace`). */
  private revealDue: string | null = null;
  /** THE MAP while a place comes up on it, the world paused under it. */
  private revealScreen: MapScreen | null = null;
  /** The pointer came down while a box was up: read as the key that moves it on. */
  private boxClicked = false;
  /** The taps that went on what is being said, so the one just past the last box is not a walk. */
  private tapRun = new TapRun();
  /** What OK was last answered with, so that tapping it away does not ask for it again (`input/pressedAgain.ts`). */
  private sameWords = new PressedAgain();
  /**
   * Direction presses already spent on answering a dialogue, which movement
   * must not read again. See `spentPresses.ts` for the whole argument.
   */
  private spentPresses = new SpentPresses<Phaser.Input.Keyboard.Key>();
  private hunterState: HunterState = createHunterState();
  private timerThreat: 'normal' | 'urgent' | 'enraged' = 'normal';
  /** The stands' last cry while the raid is on air (`world/onAir.ts`), on its chip for a moment. */
  private standsHeard: StandsCryHeard | null = null;
  /** The last ordinary find, said in the corner rather than a box (`world/loot.ts` `findChip`). */
  private lastFind: FindHeard | null = null;
  /** When the player last lifted what the raid went down for, on this scene's clock: the beam's moment. */
  private liftedAtMs: number | null = null;
  /**
   * The pit's beam on the player while on air: the column down to their head,
   * over everything behind them; the part behind their body, just under them;
   * and the motes climbing it.
   */
  private onAirBeam: {
    readonly sky: Phaser.GameObjects.Image;
    readonly foot: Phaser.GameObjects.Image;
    readonly motes: Phaser.GameObjects.Graphics;
  } | null = null;
  /**
   * Every boss beaten as of this moment: the ones the save already held when
   * the raid deployed, plus the ones beaten during it. It decides which gates
   * stand open, so the map is always asked for through `mapFor()`.
   */
  private defeatedBosses: readonly string[] = [];
  /**
   * The contracts this save had banked when the raid deployed - which landmarks
   * the world keeps worked. A contract banks on the way out, so unlike a boss
   * this can never change mid-raid; it is read off the plan rather than storage
   * for the same reason `defeatedBosses` is.
   */
  private completedContracts: readonly string[] = [];
  /**
   * The legends this save has already caught, by entity id, none of which
   * stands this raid (`world/legends.ts`). Off the plan, like the contracts.
   */
  private caughtLegends: readonly string[] = [];
  /**
   * Every field-move door open as of this moment: the ones the save already
   * held when the raid deployed, plus the ones cut or swum during it. The other
   * half of `defeatedBosses`, and read through `openedDoors()` for the same
   * reason - a door is a door.
   */
  private openedGates: readonly string[] = [];
  /** The keys this save has used, so the chip names only the rest. See `learnKey`. */
  private keysLearned = new Set<string>();
  /** Insertions the lobby already offers, so the map only announces a new one. */
  private readonly knownInsertionIds = new Set<string>();
  /** The caption over each drop-in point, so reaching one can change what it says. */
  private readonly dropInLabels = new Map<string, WorldLabel>();
  /** The wall the player is already leaning on, so it thuds once. See `nextBump`. */
  private pushingAgainst: Direction | null = null;
  /** When that lean began, by the scene's clock, for a Pokemon leant on (`LEAN_MS`). */
  private leaningSince = 0;
  /** Whether the hunter's approach has already been announced. See `nextHunterProximity`. */
  private hunterNear = false;
  /**
   * When the hunter last came on to this map, on the scene's clock, and whether
   * it was coming back for the enrage: the edge glow's arrival pulses and the
   * chip's shout are read off it (`hunterWarning.ts`). Null until it comes.
   */
  private hunterArrived: { readonly atMs: number; readonly returning: boolean } | null = null;
  /** The red rim round the screen while the hunter is on the player's tail. */
  private hunterGlow: HunterEdgeGlow | undefined;
  /** The world going grey as the raid runs out, and the light round each way out of it (`feel/lastSeconds.ts`). */
  private colourDrain: ColourDrain | undefined;
  private wayOutLights: Phaser.GameObjects.Image[] = [];
  private raidEnding = 0;
  /** The raid stopped at 0:00 for BLUE to keep his word (`feel/zeroHour.ts`): how far into it, and how grey it was. Null once it has been. */
  private zeroHour?: { ms: number; readonly from: number } | null;
  /** The heart a close hunter sets going, and the dark it beats at the screen's edge (`feel/heartbeat.ts`). */
  private heart = new Heart();
  private dangerDark: DangerDark | undefined;
  private heartAtMs = 0;
  /**
   * The way the hunter last walked. Scene state rather than hunter state: it
   * is how the figure is drawn, and after a battle it starts facing down again
   * like every other figure the rebuilt world stands up.
   */
  private hunterFacing: Direction = 'down';
  /**
   * Raid clock the player has spent standing still since the hunter last took
   * a step, which it takes anyway every `HUNTER_IDLE_STEP_MS`. Scene state, so
   * a fight starts the count again: a battle is not standing still.
   */
  private hunterStillMs = 0;
  /** The stars of every standing Pokemon about to be met shiny, with the figure they are round (`standsShiny`). */
  private figureGlints: { readonly glints: ShinyGlints; readonly sprite: Phaser.GameObjects.Sprite; readonly species: FigureSpeciesId }[] = [];
  /** The glints of this map's hidden finds, made as the first is laid (`world/hiddenGlint.ts`). */
  private hiddenGlints: HiddenGlints | null = null;
  /** TEAM PLANET over the mission's thing, until they are off. */
  private planet: PlanetSightingView | null = null;
  /** And running by with it on the way there, with the steps left to it as they set off; and the tile a way for them was last looked for from. */
  private planetPass: { readonly view: PlanetPassView; readonly left: number } | undefined;
  private planetPassAskedAt: string | undefined;
  /** Their MEOWTH at what the pair stand in front of, the pair beaten and in the air, and what is drawn of their watch (`world/planetStandoff.ts`). */
  private planetCat: PlanetCat | null = null;
  /** BLUE's starter, running with him past 0:00 (`aceAtHeel.ts`). */
  private aceAtHeel: AceAtHeel | undefined;
  private planetLaunch: PlanetLaunchView | undefined;
  /** Whether the MEOWTH they send out lives with the player now; where the two of them stand as they reach for it; and the ball with nothing in it (`world/planetEmptyBall.ts`). */
  private theirMeowthIsOurs = false;
  private emptyBallDue: readonly GridPosition[] | undefined;
  private planetBall: PlanetEmptyBallView | undefined;
  private planetHole: PlanetHoleView | undefined;
  private planetFishing: PlanetFishingView | undefined;
  /** The view in close on something small and worth it (`base/closeUp.ts`), and how far off the player it was before. */
  private closeUp: CloseUp | undefined;
  private ownLean: { readonly x: number; readonly y: number } | undefined;
  private planetGranny: PlanetGrannyView | undefined;
  /** The partner's smile at beating TEAM PLANET, kept until they are off the screen: it came up over VENUS's face as she came round. RUFUS's MANKEY has its go first as well. */
  private gladOnceTheyAreGone: PartnerJoyShown | undefined;
  private planetTug: PlanetTugView | undefined;
  private planetNet: PlanetNetView | undefined;
  /** The piece TEAM PLANET have in the air with them: nobody's to pick up until it is back (`world/planetBell.ts`). */
  private upInTheAir: string | undefined;
  private planetCrows: PlanetScarecrowsView | undefined;
  private planetBounce: PlanetBounceView | undefined;
  private planetHat: PlanetHatView | undefined;
  private hermitHut: HermitHutView | undefined;
  private standoffWatch: { readonly shading: readonly Phaser.GameObjects.GameObject[]; readonly caption: number } | undefined;
  /** How long the player has stood without a step or a turn, and the tile and facing they have stood with (`countStandingStill`). */
  private stoodStillMs = 0;
  private stoodAs = '';
  /**
   * The Pokemon walking at the player's heel, or null when nobody is: the
   * party's lead, else the partner (`world/raidFollower.ts`), drawn by the
   * harbour's own `PartnerFigure`. It is never collision and never charged to
   * the clock - it only ever goes where the player has been.
   */
  private partner: PartnerFigure | null = null;
  /** Since when the follower has wanted medicine the player has yet to find (`medicineItWants`); undefined while it wants none. */
  private wantedMedicineAtMs: number | undefined;
  /**
   * When the player got on the ride out, or null: from then until the result
   * screen they and their partner are aboard, and nobody is drawn walking.
   */
  private boardedAtMs: number | null = null;
  /** Where the player got on from, when it was from beside the ride: they step across to it as they go. */
  private boardedFrom: { readonly x: number; readonly y: number } | null = null;
  /** When SPACE was last pressed, or a box tapped on, and when it was before that (`pressOnRide`). */
  private pressedAtMs = 0;
  private pressedBeforeMs = 0;
  /** The other player in a raid room, drawn where they walk (`raidRoom/`). */
  private friendFigures: HarbourFigures | null = null;
  /** The shadow and the dust of a friend coming down beside this player (`raidRoom/friendLanding.ts`). */
  private friendLandingView: FriendLandingView | null = null;
  /** This raid's part in the room's one hunter last frame (`huntRole`). */
  private huntRoleWas: HuntRole = 'solo';
  /** The "!" over each hunter of the pack that has just seen the player, and when it went up. */
  private packMarks = new Map<string, { readonly mark: Phaser.GameObjects.Graphics; readonly atMs: number }>();
  /** The rival who last shouted, so the radio names the hunter that saw you. */
  private packShouter: PackHunter | null = null;
  /** The hunter that last gave up on the player, and when, so the radio can say so. */
  private packLost: { readonly hunter: PackHunter; readonly atMs: number } | null = null;
  /** Time knocked off the clock for a getaway, and when it is seen to go (`knockedClock`); null until the world is drawn. */
  private clockKnock: { readonly costMs: number; atMs: number | null; heard: boolean } | null = null;
  /** When this world came up from a hunter the player got away from, so its "?" pops up as the price drops; null for any other. */
  private gotAwayAtMs: number | null = null;
  /** When the clock struck its last minute, and since when its words have stood clear beside it; null when they are not owed (`strikeTheMinute`). */
  private minuteStruck: { readonly atMs: number; wordsFromMs: number | null } | null = null;
  /** The "?" over each hunter of the pack looking about for the player where it lost them. */
  private packSearchMarks = new Map<string, Phaser.GameObjects.Graphics>();
  /** The dark red ring GIOVANNI stands in, so the one hard hunter is told from the five at a glance. */
  private hardHunterRing: Phaser.GameObjects.Graphics | null = null;
  /** Whether GIOVANNI's sting has played for this approach (`warnOfHardHunter`). */
  private hardHunterWarned = false;
  /** When the pack came out on to the map, for the edges' arrival pulses; nobody is named. */
  private packCameOutAtMs = Number.NEGATIVE_INFINITY;
  /** The pack's view of the world, built once a frame. */
  private packWorldCache: { readonly frame: number; readonly world: PackWorld } | null = null;
  /** Since when nobody else has been here to share the hunter with, by this scene's clock (`handOverHunter`). */
  private huntedAloneSince: number | undefined = undefined;
  /** When the room's word on the hunter was last taken (`HunterBoard.latest.at`). */
  private hunterHeardAt = -1;
  /** What this browser last said of the hunter, and when, so it says it again only when it changes. */
  private hunterSaidKey = '';
  private hunterSaidAt = Number.NEGATIVE_INFINITY;
  /** Each friend's tile last frame, so the keeper can step the hunter when its quarry steps. */
  private friendTiles = new Map<string, string>();
  /** Whose art the hunter's figure was drawn in, so a room's rival can redraw it. */
  private hunterDrawnAs: string | null = null;
  /** How long the room's phrase list stays open, while it is (`roomTalk.ts`). */
  private talkOpenMs = 0;
  /** The room-opened doors the map was last built with (`roomDoors`), so a new one rebuilds it. */
  private roomDoorsBuilt = '';
  /** Each friend's tile last surveyed round, so their walk lights this raid's ground too. */
  private friendSurveyed = new Map<string, number>();
  /** The pings on the map, drawn, by who sent each. */
  private pingMarks = new Map<string, { readonly tile: string; readonly mark: Phaser.GameObjects.Graphics }>();

  public constructor() {
    super('world');
  }

  /**
   * Clears everything the previous raid left on this instance.
   *
   * Phaser reuses one WorldScene object for every `scene.start('world')`, so a field
   * describing the raid in progress outlives that raid unless it is cleared here.
   * `pendingHubTransition` is the one that ends the game: an extraction or an expired
   * run sets it, and while it is set `update()` returns before the player can take a
   * step - so the next raid builds a world that renders and never responds. Anything
   * scoped to a single raid belongs in this list, not in a guard at the point it is read.
   */
  /**
   * A key used for the first time on this save: the chip stops naming it
   * (`input/keyBindings.ts`). Remembered at once for the rest of the raid, and
   * written so the next raid and the next rebuild know it too.
   */
  private learnKey(key: LearnableKeyId): void {
    if (this.keysLearned.has(key)) {
      return;
    }
    this.keysLearned.add(key);
    new SaveManager().learnKeys([key]);
  }

  private resetStateFromPreviousRaid(): void {
    this.moment = null;
    this.eyesDue = null;
    this.zeroHour = undefined;
    this.hunterEdges = undefined;
    this.leftOnGround = undefined;
    this.hunterSigned = undefined;
    this.signsGiven.clear();
    this.birdsAloft = undefined;
    this.lookedUpMs = 0;
    this.lookMs = 0;
    this.screenCamera.forget();
    // Its graphics went with the scene that started the fight.
    this.battleWipe = undefined;
    this.openingDoors = undefined;
    this.waysOpening = undefined;
    this.snorlax = undefined;
    this.sentPacking = undefined;
    this.doorStep = undefined;
    this.tappedWalk = null;
    // Its picture went with the last raid's scene.
    this.walkMarker = null;
    this.planet = null;
    this.planetPass = undefined;
    this.planetPassAskedAt = undefined;
    this.planetLaunch = undefined;
    this.emptyBallDue = undefined;
    this.planetBall = undefined;
    this.planetHole = undefined;
    this.planetFishing = undefined;
    this.closeUp = undefined;
    this.ownLean = undefined;
    this.planetGranny = undefined;
    this.gladOnceTheyAreGone = undefined;
    this.planetTug = undefined;
    this.planetNet = undefined;
    this.upInTheAir = undefined;
    this.planetCrows = undefined;
    this.planetBounce = undefined;
    this.planetHat = undefined;
    this.hermitHut = undefined;
    this.planetCat = null;
    this.standoffWatch = undefined;
    this.reactions = null;
    this.searchPanelInMs = 0;
    this.refusedLootIds.clear();
    // Its pictures went with the last raid's scene; its textures stay, for the next raid under the same cloud.
    this.raidCloudView = null;
    this.raidNight = null;
    // Closed, not forgotten: a screen left up would hold the keyboard over whatever came next.
    this.mapScreen?.close();
    this.mapScreen = null;
    this.mapDue = false;
    this.revealDue = null;
    this.revealScreen?.close();
    this.revealScreen = null;
    this.bagLines = [];
    this.bagsFalling = [];
    this.trainerGlints.clear();
    this.raidWrittenAt = Number.NEGATIVE_INFINITY;
    this.raidWritten = null;
    this.guardsCache = undefined;
    this.guardWatchMs = 0;
    this.pendingRaceAsk = undefined;
    this.pendingRacePurse = false;
    this.raceWord = undefined;
    this.countdownWordShown = null;
    this.raceBestMs = undefined;
    this.raceGhost = undefined;
    this.raceGhostSprite = undefined;
    this.finishTape = undefined;
    this.raceRecordsSeen = undefined;
    this.raceMedalHeld = undefined;
    this.raceAsked = false;
    this.raceMark = undefined;
    this.stepFollowsArrow = false;
    this.boardedAtMs = null;
    this.boardedFrom = null;
    // The marks were destroyed with the scene; the hunters themselves ride the run session.
    this.packMarks.clear();
    this.packSearchMarks.clear();
    this.aceAtHeel = undefined;
    this.hardHunterRing = null;
    this.hardHunterWarned = false;
    this.packShouter = null;
    this.packLost = null;
    this.packCameOutAtMs = Number.NEGATIVE_INFINITY;
    this.packWorldCache = null;
    this.spin = null;
    // Phaser destroyed the plate with the scene; only the reference outlives it.
    this.windowPausePlate = null;
    this.canopyInViewCache = null;
    this.pendingHubTransition = false;
    // Set on the way to the result screen, and read by handleRunResolutionComplete
    // to keep a dialogue from completing past it - so it is exactly the shape of
    // flag that froze the second raid, and belongs on this list.
    this.pendingResultScreen = false;
    this.pendingTrainerBattle = undefined;
    this.pendingWildBattle = undefined;
    // Phaser destroyed the float with the last raid's scene; only the state goes.
    this.fishing = undefined;
    this.theCast = undefined;
    this.endCutscene();
    this.wayCache = NO_WAY;
    this.wayCacheKey = '';
    this.wayBag = undefined;
    this.compassMode = undefined;
    this.compassThingId = undefined;
    this.errandThing = undefined;
    this.oakRangAtMs = Number.NEGATIVE_INFINITY;
    this.oakStoodAside = false;
    this.wirelessTuned = false;
    this.progressRead = undefined;
    this.compassSwitchedAtMs = null;
    this.compassNeedle.hold(null);
    this.clockKnock = null;
    this.gotAwayAtMs = null;
    this.minuteStruck = null;
    this.clockGrows = undefined;
    // The camera it moved was the last raid's: this one follows the player from its first frame.
    this.rideGlanceDue = undefined;
    this.rideGlance = undefined;
    this.wayHome = undefined;
    this.rideToBeSaid = undefined;
    this.liftReadAt = undefined;
    this.landingBreathMs = undefined;
    // The compass's walks (`wayFields`, `routeFields`, `routeCostsFor`) are not
    // cleared: each is remembered against the grid it was searched over, the
    // map build's own (`collisionData`), and a fight hands back the same build,
    // so the world rebuilt after it reads them again rather than searching the
    // whole map once more - 50 to 60 ms of the rebuild on a laptop (6 Dec 2026).
    // Another map, or a door opened, is another grid, and they are let go then.
    this.packReseated = false;
    // The box itself is rebuilt at the bottom by create(), so the note that it was moved goes too.
    this.dialogRaised = false;
    this.openingBriefingOpen = false;
    this.wireless = undefined;
    // Both went with the last scene's pictures; made again when next wanted.
    this.callerPlate = null;
    this.oakCall = undefined;
    this.missionStamp = null;
    this.radioDue = false;
    // Destroyed with the scene.
    this.boxClicked = false;
    this.tapRun = new TapRun();
    this.sameWords = new PressedAgain();
    this.spentPresses = new SpentPresses();
    // Phaser destroyed the object with the last raid's scene, so this only has
    // to stop pointing at it - and it does have to, or the first frame of the
    // next raid hands the keyboard to a dead panel.
    this.trainerPrompt = undefined;
    this.pendingGiftNickname = undefined;
    this.beingNamed = undefined;
    this.saidAfterNaming = undefined;
    this.raised = [];
    this.briefingSaid = [];
    this.declinedRide = undefined;
    this.isWarping = false;
    this.targetTile = null;
    this.stepProgress = 0;
    this.stepCarryMs = null;
    this.directionPresses.clear();
    this.facing = 'down';
    this.caughtPokemonStash = [];
    this.unclaimedBossGear = [];
    this.extractionMarkers = [];
    this.boats = [];
    this.pendingVoyage = undefined;
    this.voyaging = undefined;
    this.boatAwayToldAt = null;
    this.timerThreat = 'normal';
    this.standsHeard = null;
    this.lastFind = null;
    this.aceFlight = null;
    this.liftedAtMs = null;
    // Destroyed with the scene; on air or not is the session's.
    this.onAirBeam = null;
    this.exitCue = undefined;
    this.exitCueKey = '';
    this.exitCueGrid = undefined;
    // A gate opened in the last raid is in the save, and is read back from it;
    // what must not survive is this instance's own copy of the list.
    this.defeatedBosses = [];
    this.completedContracts = [];
    this.caughtLegends = [];
    this.openedGates = [];
    this.knownInsertionIds.clear();
    this.pushingAgainst = null;
    this.search = null;
    this.searchShutAt = null;
    this.putDownAt = undefined;
    this.hunterNear = false;
    this.hunterArrived = null;
    this.hunterFacing = 'down';
    this.hunterStillMs = 0;
    this.stoodStillMs = 0;
    this.stoodAs = '';
    // Phaser destroyed its sprite with the scene; this only stops pointing at it.
    this.partner = null;
    this.wantedMedicineAtMs = undefined;
    // And the friend's, for the same reason.
    this.friendFigures = null;
    this.friendLandingView = null;
    // The room's hunter is read afresh after every rebuild: the last word heard
    // is taken again, and nothing said before is assumed still said.
    this.huntRoleWas = 'solo';
    this.huntedAloneSince = undefined;
    this.hunterHeardAt = -1;
    this.hunterSaidKey = '';
    this.hunterSaidAt = Number.NEGATIVE_INFINITY;
    this.friendTiles = new Map();
    this.hunterDrawnAs = null;
    this.talkOpenMs = 0;
    this.roomDoorsBuilt = '';
    this.friendSurveyed = new Map();
    // Phaser destroyed the marks with the scene; the next frame draws them again.
    this.pingMarks = new Map();
    // Where the last raid ended is not where this one starts, and the plate
    // that named it must not flash up over the next insertion.
    this.districtId = null;
    this.surveyedFrom = null;
    this.placeName = null;
    this.placePlateMs = 0;
    this.arrivedFromBattle = false;
    // Where the last raid's townsfolk had wandered to, and whoever was half-way
    // through a step when it ended: `createEntities` stands them all back on
    // their marks, and a stale vacated tile would be a wall nobody was on.
    this.idleFigures = [];
  }

  /**
   * This scene is rebuilt every time a battle hands the raid back, and a threat
   * the player was already warned about is not news on the way out of a fight.
   * Starting from `normal` each time replayed the clock's flash and sting after
   * every battle of a raid's last minute - one event, sounded again and again.
   */
  private resumeThreatsAlreadyAnnounced(): void {
    const manager = this.runSession?.manager;
    if (manager) {
      this.timerThreat = manager.isEnraged
        ? 'enraged'
        : raidClockAlertTier(manager.snapshot().remainingMs);
    }
  }

  /**
   * Whether the hunter was already near when the world comes back from a
   * fight, so its heartbeat is not sounded again for a hunter it already
   * warned of. Counted as the pursuit counts it, by the walk - through doors,
   * round walls - never a straight line across the composed grid, where a
   * room is laid east of the outdoors: a hunter on the doorstep of the room
   * the player is in read as far away and sounded again after every fight,
   * and one beyond a wall read as near and never sounded as it came round.
   * Asked once the map, its figures and any breakaway are in place.
   */
  private resumeHunterProximity(): void {
    const hunter = this.hunterState.position;
    if (!hunter || this.hunterState.mapId !== this.currentMap.id) {
      this.hunterNear = false;
      return;
    }
    const path = findHunterPursuitPath(hunter, this.currentTile, this.bounds, this.hunterBlocker());
    this.hunterNear =
      isHunterContactingPlayer(hunter, this.currentTile) ||
      (path.length > 0 && path.length <= HUNTER_NEAR_STEPS);
  }

  /**
   * A shiny in the party walks in its shiny colours when it leads
   * (`world/raidFollower.ts`), and those are fetched by the raid rather than
   * all of them at boot, as a fight fetches a shiny's battle sprites. Phaser
   * runs this before `create`; a sheet that never arrives is walked in its
   * ordinary colours.
   */
  public preload(): void {
    const data = (this.sys.settings.data ?? {}) as WorldSceneData;
    const party = data.party?.pokemon ?? data.savedGame?.party.pokemon ?? [];
    for (const { key, path } of shinyFollowerSheets(party)) {
      if (!this.textures.exists(key)) {
        this.load.spritesheet(key, publicAssetUrl(path), { frameWidth: PARTNER_FRAME, frameHeight: PARTNER_FRAME });
      }
    }
  }

  public create(data: WorldSceneData = {}): void {
    // A battle shut the scene down and took the bird's two images with it.
    this.bird = null;
    // The light over a rare find with them.
    this.rareLight = null;
    this.toHoldUp = [];
    this.heldUp = null;
    this.askedFor = null;
    this.promptBacksTo = undefined;
    this.promptAnswersFrom = undefined;
    this.badgesToHoldUp = [];
    this.badgeWon = null;
    this.badgeComesMs = 0;
    this.rareRisen = null;
    this.rareLeaking = false;
    // The small birds and the dust with them.
    this.flocks = null;
    this.tantrum = undefined;
    this.hisMankey = undefined;
    this.heelPuffs = null;
    this.runOfSteps = 0;
    this.ownFeet = undefined;
    this.lastStep = null;
    this.wading = null;
    // And the rain's graphics with them.
    this.rain = null;
    this.farAir = undefined;
    this.farHere = null;
    this.farTile = '';
    this.farIsNew = false;
    // A shadow mid-crossing went with the world it was drawn in.
    this.omenFlight = null;
    this.villageBubble = null;
    this.seatedCaptions = [];
    // Its caption went with the scene too.
    this.lookAnswer = new LookAnswer(this, CANOPY_BAND + 0.2);
    this.resetStateFromPreviousRaid();
    this.runSession = data.runSession;
    // The street goes on from what it has said this raid, a fight later.
    this.villageCall = { ...NO_CALL, said: this.runSession?.callsSaid };
    // Trainers and who has been beaten come first: which gates are open is
    // derived from them, and the map cannot be asked for until that is known.
    this.defeatedTrainerIds.clear();
    data.defeatedTrainerIds?.forEach((id) => this.defeatedTrainerIds.add(id));
    // Gear still owed from a boss beaten earlier in this raid comes back before
    // the new wins are settled, so one list is claimed in the order it was won.
    this.unclaimedBossGear = data.unclaimedBossGear ?? [];
    const openedGates = this.settleBossProgress(data.savedGame);
    if (!this.runSession) {
      this.restoreSavedGame(data.savedGame);
    } else if (data.returnLocation) {
      this.arrivedFromBattle = true;
      this.currentMap = this.mapFor(data.returnLocation.mapId);
      this.currentTile = { ...data.returnLocation.position };
      this.facing = data.returnLocation.facing;
    } else if (this.runSession.plan) {
      this.currentMap = this.mapFor(this.runSession.plan.insertion.mapId);
      this.currentTile = { ...this.runSession.plan.insertion.position };
      this.keepTheWayInLandedBy();
    }
    // Dropping in, the raid opens under the cloud the jump came down through: a
    // fade from black here would be a seam in the middle of it. Come in from
    // the title through its cloud - a raid taken up on CONTINUE - the cloud
    // clearing is the fade.
    if (data.droppedIn !== true && !cloudPassUp()) {
      this.cameras.main.fadeIn?.(180, 0, 0, 0);
    }
    // A raid taken up from the title opens here rather than in the harbour, so
    // this is where the title's cloud is told it has landed (`ui/cloudPass.ts`):
    // told nothing, it stood over the raid for its whole thirty seconds.
    cloudPassLanded();
    raidMusic.begin(data.droppedIn === true);
    if (data.party) {
      this.party = data.party;
    }
    if (data.bag) {
      this.bag = data.bag;
    }
    if (data.caughtPokemonStash) {
      this.caughtPokemonStash = data.caughtPokemonStash;
    }
    // A shiny in the party is fought in its own colours, which are not loaded
    // at boot: they are fetched now, in the background, so the first fight of
    // the raid has them rather than drawing without them (`fetchTextures`).
    void fetchTextures(this.textures, shinyTexturesFor(this.party.pokemon));
    // The world is rebuilt after every fight, so the pack is re-told what the
    // raid is carrying rather than trusting a count it kept across the tear-down.
    if (this.runSession) {
      syncPackCargo(this.bag, this.runSession.manager.snapshot());
    }
    this.collectedLootIds.clear();
    data.collectedLootIds?.forEach((id) => this.collectedLootIds.add(id));
    this.seenPrizeIds.clear();
    data.seenPrizeIds?.forEach((id) => this.seenPrizeIds.add(id));
    this.activatedPoiIds.clear();
    data.activatedPoiIds?.forEach((id) => this.activatedPoiIds.add(id));
    this.hunterState = data.hunterState ?? createHunterState();
    this.rivalAceShown = data.rivalAceShown === true;
    this.resumeThreatsAlreadyAnnounced();
    this.reactions = new WorldReactions(this);
    this.createMap();
    this.ensureHunterPack();
    this.noteTheGetaway();
    this.applyPendingHunterBreakaway();
    this.settlePackAfterFight(arrivalSettlesAFight(data));
    this.keepTheSoreLoser();
    this.dropBeatenTrainersBags();
    this.layLostHaul();
    this.createEntities();
    this.letBagsFall();
    this.liftBeatenWatches();
    this.standWonDoors();
    this.resumeHunterProximity();
    if (!data.returnLocation) {
      this.landBesideFriends();
    }
    this.createPlayer();
    this.joinFriendRoom();
    // Back on the Bicycle after a fight, if it is still in the pack.
    this.setRiding(stillRiding({ ...this.rideState(), riding: this.runSession?.riding === true }));
    this.createDialogBox();
    this.listenForTaps();
    // After the dialogue box, which the partner asks whether a line is being read.
    this.createPartner(!data.returnLocation && data.droppedIn !== true);
    if (data.joy && (this.planetLaunch || this.hisMankey)) {
      this.gladOnceTheyAreGone = data.joy;
    } else if (data.joy) {
      this.partner?.gladOf(data.joy);
    }
    this.bindControls();
    this.configureCamera();
    if (data.packedCatch) {
      this.showCatchPacked(data.packedCatch);
    }
    // THE MAP's picture of this place is painted in a worker once the jump in
    // is over, so the raid's first M opens on it (`MapScreen.warmChart`).
    const mapId = this.currentMap.id;
    setTimeout(() => warmChart(mapId), WARM_CHART_AFTER_MS);
    this.createRunTimerHud();
    if (this.raidHud) {
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroyRunTimerHud());
    }
    const relayout = () => this.layoutForStage();
    this.scale.on?.(Phaser.Scale.Events.RESIZE, relayout);
    this.events?.once?.(Phaser.Scenes.Events.SHUTDOWN, () =>
      this.scale.off?.(Phaser.Scale.Events.RESIZE, relayout),
    );
    this.events?.once?.(Phaser.Scenes.Events.SHUTDOWN, () => this.clearMap());
    const streamGround = () => {
      this.streamGround();
      this.screenCamera.route();
    };
    this.events?.on?.(Phaser.Scenes.Events.PRE_RENDER, streamGround);
    this.events?.once?.(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.PRE_RENDER, streamGround));
    // Every way the world is paused - the pack, the team,
    // FEEDBACK, a window gone to the back - is said to the room (`sayAway`).
    const away = () => this.sayAway(true);
    const back = () => this.sayAway(false);
    this.events?.on?.(Phaser.Scenes.Events.PAUSE, away);
    this.events?.on?.(Phaser.Scenes.Events.RESUME, back);
    this.events?.once?.(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, away);
      this.events.off(Phaser.Scenes.Events.RESUME, back);
    });
    this.beginArrival(data.droppedIn === true);
    if (data.droppedIn === true) {
      this.growTheClock();
    }
    // Taken up after a reload, the raid says where it stands first (`pickUpTheTalk`).
    if (!this.arrival && data.resumed !== true) {
      this.showFirstDeploymentBriefing();
    }
    if (data.givenUp) {
      // Given up from the title: seen once more, going into the black.
      this.resolveExpiredRun('given-up');
      return;
    }
    this.sayOnArrival(data, openedGates);
    // Written down from its first frame here, and from then on as it is played,
    // so the page going is never the raid going with it.
    if (this.runSession?.raidId !== undefined) {
      setRaidResumeWriter(this.resumeWriter);
      this.events?.once?.(Phaser.Scenes.Events.SHUTDOWN, () => clearRaidResumeWriter(this.resumeWriter));
      this.writeRaid();
    }
  }

  /**
   * Writes down a wild fight promised behind a line - a standing Pokemon's
   * cry, a bite on the line, a secret found - as the fight it is: the Pokemon
   * is marked met as the fight is promised, so a reload while the line is read
   * must be that fight, never the world without it. Its shininess is rolled
   * now, once, and the fight is started with the same roll.
   */
  private writeQueuedWild(): void {
    const queued = this.pendingWildBattle;
    if (!queued || this.runSession?.raidId === undefined) {
      return;
    }
    const wild = { ...queued, shiny: queued.shiny ?? rollShiny(this.runSession.shinyRng) };
    this.pendingWildBattle = wild;
    const fight: BattleSceneData = { ...this.raidCarriage(), wild, teachingBattle: false, weather: this.currentWeather(), wash: this.fightWash(), greyed: this.greyed() };
    writeRaidResume(new SaveManager(), 'battle', fight);
  }

  /**
   * Writes the raid down as it stands (`run/raidResume.ts`), as the world a
   * fight would hand back to. Not while it is changing hands - on the way into
   * a fight (which wrote itself down as it was started), out of the raid, or
   * afloat between two shores - when the world is not where a reload should
   * put the player.
   */
  private writeRaid(): void {
    if (
      this.runSession?.raidId === undefined ||
      this.isWarping ||
      this.pendingHubTransition ||
      this.pendingResultScreen ||
      this.voyaging !== undefined ||
      this.pendingVoyage !== undefined ||
      // A fight promised behind a line was written down as it was promised.
      this.pendingWildBattle !== undefined
    ) {
      return;
    }
    this.raidWrittenAt = Date.now();
    this.raidWritten = writeRaidResume(new SaveManager(), 'world', { ...this.raidCarriage(), ...this.cutOffNow() });
  }

  /**
   * What the page going now would cut short, written down with the raid: the
   * line of Oak's in the box and what was to follow it, and a Pokemon still
   * without the answer to its nickname question. Nothing of a beat with people
   * in it, which plays again from its start.
   */
  private cutOffNow(): RaidCutOff {
    const unnamed = this.pendingGiftNickname ?? this.beingNamed;
    const cutOff = this.cutscene
      ? []
      : [...talkCutOff(this.dialogBox.linesLeft, this.raised, this.briefingSaid), ...(this.saidAfterNaming?.() ?? [])];
    return { ...(cutOff.length > 0 ? { cutOff } : {}), ...(unnamed ? { unnamed } : {}) };
  }

  /**
   * The next gym this save has to beat, if its room is on this map and the
   * player is not already in it: what Oak's wireless has a key for.
   */
  private nextGymHere(): Pick<WirelessGym, 'building' | 'design' | 'inside' | 'levels'> | undefined {
    const gym = nextGym([...(this.runSession?.plan?.defeatedBosses ?? []), ...this.bossesBeatenThisRaid()]);
    const room = gym && this.currentMap.areas?.find((area) => area.name === gym.building);
    if (!gym || !room || this.currentArea() === room) {
      return undefined;
    }
    const boss = this.trainerEncounters.find((encounter) => encounter.trainer.id === gym.bossId);
    const leads = boss?.trainer.party[0]?.level;
    const [yours, second] = (this.party?.pokemon ?? [])
      .filter((pokemon) => !pokemon.isFainted)
      .map((pokemon) => pokemon.level)
      .sort((a, b) => b - a);
    const atOnce = boss?.trainer.unitCount;
    return {
      building: gym.building,
      ...(boss?.design ? { design: boss.design } : {}),
      inside: { x: room.rect.x + Math.floor(room.rect.width / 2), y: room.rect.y + Math.floor(room.rect.height / 2) },
      ...(leads === undefined
        ? {}
        : {
            levels: {
              leads,
              ...(yours === undefined ? {} : { yours }),
              ...(atOnce === undefined ? {} : { atOnce }),
              ...(second === undefined ? {} : { second }),
            },
          }),
    };
  }

  /** The keepers this raid has beaten, for the result screen to name their badges. */
  private bossesBeatenThisRaid(): readonly string[] {
    return bossesBeatenOnRaid(this.trainerEncounters, this.defeatedTrainerIds, this.runSession?.plan?.defeatedBosses ?? []);
  }

  /**
   * Works out which bosses are beaten, writes any new win to the save, and
   * returns what to say about the gates that win opened.
   *
   * A boss fight returns here like any trainer fight: the scene restarts with
   * the beaten trainer's id in its payload. That is the moment the door opens,
   * so it is also the moment it is recorded - a gate is the map changing, not
   * loot being carried out, and a raid that beats the boss and is then lost has
   * still opened it. The list this scene acts on is built from the raid's own
   * data rather than read back from storage, so the door opens in the raid that
   * won it even in a browser that cannot save.
   */
  private settleBossProgress(savedGame: RestoredGame | undefined): readonly WorldLine[] {
    const saveManager = new SaveManager();
    const saved = saveManager.load() ?? savedGame;
    const stored = saved?.raidProgress;
    // As the raid set out: one caught on it is not who they left at home.
    this.theirMeowthIsOurs = saved?.stash?.listPokemon().some(({ pokemon }) => isTheirMeowth(pokemon)) === true;
    const deployedWith = this.runSession?.plan?.defeatedBosses ?? stored?.defeatedBosses ?? [];
    // The doors a field move already opened travel the same way: off the plan
    // in a raid, off the save outside one. Nothing opens one on this path -
    // that happens on the step that works it - so it is only restored here.
    this.openedGates = this.runSession?.plan?.openedGates ?? stored?.openedGates ?? [];
    // The keys the chip has stopped naming, read once a rebuild like the rest.
    this.keysLearned = new Set(stored?.keysLearned ?? []);
    this.trainerEncounters = this.runSession
      ? (this.runSession.plan?.trainers ??
        withoutBeatenBosses(createRunTrainerEncounters(), deployedWith))
      : [];
    const beatenThisRaid = bossEncounters(this.trainerEncounters)
      .filter((boss) => this.defeatedTrainerIds.has(boss.trainer.id))
      .map((boss) => boss.bossId);
    this.defeatedBosses = [...new Set([...deployedWith, ...beatenThisRaid])];
    this.completedContracts =
      this.runSession?.plan?.completedContracts ?? stored?.completedContracts ?? [];
    this.caughtLegends =
      this.runSession?.plan?.caughtLegends ?? caughtLegends(stored?.pokedexOwned ?? []);
    for (const id of [...(stored?.unlockedInsertions ?? []), ...(stored?.reachedInsertions ?? [])]) {
      this.knownInsertionIds.add(id);
    }

    const newlyBeaten = saveManager.recordDefeatedBosses(beatenThisRaid);
    this.badgesToHoldUp = BADGES.filter(({ bossId }) => newlyBeaten.includes(bossId));
    return [
      ...gatesOpenedLines(
        WORLD_GATES.filter((gate) => gate.bossId !== undefined && newlyBeaten.includes(gate.bossId)),
      ),
      ...this.takeBossGear(newlyBeaten),
    ];
  }

  /**
   * The badge of whoever was just beaten, over the player's head wherever they
   * walk with it, and the roads it opened (`feel/badgeWon.ts`). The roads of a
   * map drawn the old way are said in the box already (`gatesOpenedLines`).
   */
  private tendBadgeWon(deltaMs: number): void {
    if (!this.badgeWon) {
      const [badge, ...rest] = this.badgesToHoldUp ?? [];
      if (!BADGE_WON || !badge || this.dialogBox.visible) {
        return;
      }
      this.badgeComesMs += deltaMs;
      if (this.badgeComesMs < BADGE_COMES_MS) {
        return;
      }
      this.badgesToHoldUp = rest;
      const roads = gatesForMap(this.currentMap.id).filter((gate) => gate.bossId === badge.bossId && !WORLD_GATES.includes(gate));
      this.badgeWon = new BadgeWon(this, badge, roads.map(({ label }) => label), this.reducedMotion);
      audioManager.play('itemObtained');
    }
    if (!this.badgeWon.update(deltaMs, { x: this.player.x + TILE_SIZE / 2, y: this.player.y + this.player.height - TILE_SIZE + 4 })) {
      this.badgeWon = null;
    }
  }

  /**
   * Puts what a beaten boss was carrying into this raid's own pack, and says so.
   *
   * It is hung on `recordDefeatedBosses`, which answers with the bosses recorded
   * for the *first* time and nothing else, so the gear is handed over exactly
   * once per save however many times the scene is rebuilt - a battle return runs
   * `create()` again, and a boss already in the save pays nothing.
   *
   * Into the pack rather than into the vault, because gear is meant to be
   * carried out: from here it is one more thing in the bag, so the wipe ledger,
   * the supply delta and the result screen all already know what to do with it.
   */
  private takeBossGear(newlyBeaten: readonly string[]): readonly WorldLine[] {
    this.unclaimedBossGear = [
      ...this.unclaimedBossGear,
      ...bossGearDropped(this.trainerEncounters, newlyBeaten).map(({ itemId, name }) => ({
        itemId,
        name,
      })),
    ];
    return this.claimBossGear();
  }

  /**
   * Hands over whatever gear is waiting and the pack now has room for.
   *
   * Gear comes off a boss once per save, at the moment the win is written, and
   * a full pack used to destroy it: the player was told after the fact, with
   * nothing they could have done from where they stood. It waits instead - in
   * the carriage, so it survives the next fight - and `update()` asks again
   * whenever the pack has changed, so the answer to "make room" is simply to
   * make room. Nothing is claimed twice: a piece leaves this list only when the
   * pack has actually taken it.
   */
  private claimBossGear(): readonly WorldLine[] {
    if (this.unclaimedBossGear.length === 0) {
      return [];
    }
    const waiting: { itemId: string; name: string }[] = [];
    const lines: WorldLine[] = [];
    for (const drop of this.unclaimedBossGear) {
      const item = getItemById(drop.itemId);
      const gearName = item?.displayName.toUpperCase() ?? 'PIECE OF GEAR';
      if (this.bag.takeFind(drop.itemId, 1) === 'refused') {
        waiting.push({ ...drop });
        lines.push(
          `${drop.name} was carrying ${withArticle(gearName)} - and your pack has no room for it.`,
          'It is yours the moment you make room: drop something from the PACK.',
        );
        continue;
      }
      // Gear is the rarest thing a raid hands over, and it used to go by as
      // one more line pressed through after the fight (playtest 42): it is
      // FireRed's obtained-an-item beat now, a jingle with the line held.
      const got = `${drop.name} was carrying ${withArticle(gearName)}. You take it.`;
      if (item) {
        this.toHoldUp?.push({ itemId: item.id as ItemId, line: got, from: null });
      }
      lines.push(
        { text: `${got}${this.reseatNote()}`, obtained: true },
        `${item?.description ?? ''} Give it to a POKéMON from the party screen - and get it home.`,
      );
    }
    this.unclaimedBossGear = waiting;
    return lines;
  }

  /**
   * The map as it stands for this player: every door they have opened, open -
   * the gates their wins took and the ones a field move cut or swam.
   */
  private mapFor(mapId: WorldMapId): WorldMapDefinition {
    return getWorldMap(mapId, this.openedDoorKeys(mapId));
  }

  /**
   * Both halves of the door state as the one list every gate rule reads - and,
   * in a raid room, the doors a friend's win opened for this raid alone
   * (`raidRoom/roomBosses.ts`), which are never written to this save.
   */
  private openedDoorKeys(mapId: WorldMapId = this.currentMap.id): readonly string[] {
    return [
      ...openedDoors({ defeatedBosses: this.defeatedBosses, openedGates: this.openedGates }),
      ...this.roomDoors(mapId),
      // The hour's: a night track stands open for the whole of a night raid.
      ...nightDoors(this.runSession?.plan?.night),
      // And the portal's cloud still over the vale, which shuts its doors (`valeCloud.ts`).
      ...(this.runSession?.plan?.clouded ?? []),
    ];
  }

  /** The doors a room's wins open on this map this raid, whoever won them. */
  private roomDoors(mapId: WorldMapId = this.currentMap.id): readonly string[] {
    const rooms = friendRoom();
    if (!this.runSession || rooms?.room?.mapId !== mapId) {
      return [];
    }
    const bosses = gatesForMap(mapId).flatMap((gate) => (gate.bossId === undefined ? [] : [gate.bossId]));
    return roomOpenedDoors(rooms.bossesWon, bosses);
  }

  public update(_time: number, deltaMs: number): void {
    this.drawBattleWipe(deltaMs);
    // Come in on CONTINUE through the title's cloud, the fall waits for it to have cleared.
    if (this.arrival && cloudPassUp()) {
      return;
    }
    if (this.arrival) {
      this.advanceArrival(this.arrival.dive ? (this.arrival.dive.frameMs() ?? TOUCH_DOWN_MS + ARRIVAL_MS) : deltaMs);
      // A friend is there from the moment this player's feet are on the ground.
      if (!this.arrival || this.arrival.landed) {
        this.drawFriends(deltaMs);
      }
      return;
    }
    if (this.moment) {
      if (this.moment.update()) {
        return;
      }
      this.moment = null;
      this.lookedUpMs = this.raidMs();
    }
    if (this.zeroHour && this.waitAtZero(this.zeroHour, deltaMs)) {
      return;
    }
    if (this.tappedWalk && !this.mayTakeATap()) {
      this.callOffTappedWalk();
    }
    this.walkMarker?.update(deltaMs);
    this.holdUpWhatIsSaid(deltaMs);
    if (this.theCast && !this.theCast.update(deltaMs, !this.dialogBox.visible)) {
      this.theCast = undefined;
    }
    this.reactions?.update(deltaMs);
    this.searchPanelInMs = Math.max(0, this.searchPanelInMs - deltaMs);
    this.glanceAtTheRide(deltaMs);
    // Before the raid's own frame, which steps and catches with the hunter the
    // room shares (`raidRoom/groupHunter.ts`).
    this.updateGroupHunter();
    this.startTheClockKnock();
    const worldMs = this.slowedForLastStep(deltaMs);
    this.updateRaid(worldMs);
    this.letThemHoldIt();
    this.raidCloudView?.update(deltaMs);
    this.drawRace();
    this.tendFinishTape(deltaMs);
    this.animateExitRides();
    this.drawHunterPack();
    this.settleTheHat();
    this.settleHeadMark();
    // Last, so it is drawn where this frame's step has put the player.
    this.updatePartner(worldMs);
    this.drawWading();
    this.tendBadgeWon(deltaMs);
    this.tendDoors(deltaMs);
    this.tendWaysOpening(deltaMs);
    this.snorlax?.update(deltaMs, !this.dialogBox.visible, this.currentTile);
    this.drawOnAirBeam();
    this.tendFigureGlints(deltaMs);
    this.hiddenGlints?.update(deltaMs);
    this.tendTrainerGlints();
    this.tendGuards(deltaMs);
    this.tendPlanet(deltaMs);
    this.comeInClose(deltaMs);
    this.sayGuardBeaten();
    this.seeItPacking(deltaMs);
    this.handOverHeldThing();
    this.tendTantrum(deltaMs);
    this.updateFriend(deltaMs);
    this.refreshHint();
    this.tendCall(deltaMs);
    this.tendOaksCall(deltaMs);
    if (Date.now() - this.raidWrittenAt >= RAID_RESUME_EVERY_MS) {
      this.writeRaid();
    }
    this.seeHimKeepHisWord();
    if (this.eyesDue) {
      this.lookThroughTheirEyes();
    }
    this.hunterEdges?.forEach((edge, kind) => edge.update(this.time.now, this.whoBrings(kind), this.middleOnScreen(this.player, 16)));
    if (this.leftOnGround && !this.leftOnGround.update(this.time.now)) {
      this.leftOnGround.destroy();
      this.leftOnGround = undefined;
    }
    this.lookUpAtTheirShip();
    this.bringTheBirdDown();
    this.tendTheWayHome(deltaMs);
    // After everything that draws a figure this frame.
    this.speaking?.update(deltaMs, this.dialogBox, this.player);
  }

  /**
   * Falling out of the cloud on to the raid's first tile, after the jump that
   * started it (`base/arenaDive.ts`). It spends no clock - nothing runs but this -
   * and moves nobody: the player's tile is the landing from the first frame.
   */
  private beginArrival(droppedIn: boolean): void {
    this.arrival = null;
    if (!droppedIn || (typeof window !== 'undefined' && prefersReducedMotion())) {
      return;
    }
    const held = new SaveManager().load()?.raidProgress;
    const wholeDive = (held?.momentsSeen?.dive ?? 0) < WHOLE_DIVES;
    const dive = this.openTheDive(wholeDive);
    const cloud = dive ? null : this.arrivalCloud();
    // Its shadow on the ground, closing in as it comes down.
    const shadow = this.add.ellipse(this.player.x + TILE_SIZE / 2, this.player.y + this.player.height - 2, 14, 6, 0x101018, 0.45).setDepth(atRow(FIGURE_BAND, this.currentTile.y) - 0.0005);
    const dust = this.add.graphics().setDepth(atRow(FIGURE_BAND, this.currentTile.y) + 0.0005);
    const ground = { x: this.player.x + TILE_SIZE / 2, y: this.player.y + this.player.height - 2 };
    const ring = this.add.graphics().setDepth(ARRIVAL_CLOUD_DEPTH + 1);
    // Over their head, or under their feet where a friend beside them has a name over theirs.
    const ringHintDrop = this.friendFigures ? 10 : -42;
    const ringHint = !ringNamesItsKey(held ? raidsDeployed(held) : 0, held?.landings?.best ?? 0)
      ? null
      : this.add
          .text(ground.x, ground.y + ringHintDrop, '[SPACE]', { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: '#f8f7dd', backgroundColor: '#221d1e', padding: { x: 3, y: 1 } })
          .setOrigin(0.5, ringHintDrop > 0 ? 0 : 1)
          .setDepth(ARRIVAL_CLOUD_DEPTH + 1)
          .setVisible(false);
    // Nothing is seated until the raid is the player's, and a caption never seated
    // stands where it was made: under the FEEDBACK tab, or over whoever is passing.
    this.worldLabels.forEach((label) => label.hide());
    this.arrival = {
      elapsedMs: dive ? -dive.leadMs : 0,
      dive,
      wholeDive: dive !== null && wholeDive,
      cloud,
      shadow,
      dust,
      ring,
      ringHint,
      ringHintDrop,
      pressedAtMs: null,
      tapped: false,
      landed: false,
      partnerLanded: false,
      partnerDownMs: null,
      restY: this.player.y,
      ground,
    };
    this.playerHeadMark.setVisible(false);
    this.advanceArrival(0);
    audioManager.play(dive?.whole ? 'diveWind' : 'diveRush');
  }

  /**
   * The fall on to this raid's first tile, from the air: null where there is
   * none to be had, and the landing opens under its cloud as it did before.
   */
  private openTheDive(whole: boolean): DiveView | null {
    const { currentMap: map, partner } = this;
    if (!THE_DIVE || !this.runSession || !standsUp(map) || (this.currentArea()?.kind ?? 'outdoors') !== 'outdoors') {
      return null;
    }
    const beside = partner?.place.out ? partner.figure : null;
    return new DiveView(this, {
      place: this.placeToStandUp(),
      tile: this.currentTile,
      whole,
      depth: ARRIVAL_CLOUD_DEPTH,
      player: this.player,
      partner: beside,
      cap: this.capSheet(),
      left: this.leftLastTime(),
    });
  }

  /** Where on this map what the last raid lost lies (`run/lostHaul.ts`), or null with nothing of theirs down there. */
  private leftLastTime(): GridPosition | null {
    return this.runSession?.lostHaul ? (this.runSession.trainerBags?.[LOST_HAUL_BAG_ID]?.position ?? null) : null;
  }

  /** This raid's map as the camera's big moments stand it up (`moments/raidLand.ts`): in its own light, under what is left of the cloud. */
  private placeToStandUp(): RaidPlace {
    const cloud = this.raidCloudView;
    return {
      map: this.currentMap,
      light: raidLight(this.runSession?.plan),
      clouded: cloud ? (tile) => cloud.over(tile) : null,
      windows: (tile) => this.raidNight?.windowsAt(tile) ?? null,
    };
  }

  /**
   * Whether the camera may leave the map for a moment now: out of doors on a
   * map that stands up, nothing else on the screen being read, chosen or
   * watched, and nobody who asks for less motion.
   */
  private mayLookUp(promised = false): boolean {
    return (
      this.runSession !== undefined &&
      !this.moment &&
      !prefersReducedMotion() &&
      standsUp(this.currentMap) &&
      this.ridePlace() === 'outdoors' &&
      !this.radioBusy() &&
      !this.search &&
      !this.mapScreen &&
      !this.wireless &&
      !this.pendingHubTransition &&
      // Nor TEAM PLANET's own ship over the two of them going up into orbit. BLUE's word is kept with them stood about.
      !(promised ? this.planetIsUpToSomething() : this.planetHasTheStage())
    );
  }

  /**
   * The place this raid is in as it could be left from the air if it were lost
   * here (`moments/theRise.ts`), or null where nothing stands up: read as a
   * fight begins, which tears this scene down, and as the clock runs out.
   */
  private wayUpFromHere(): WayUp | null {
    if (!THE_RISE || !this.runSession || currentTry() || prefersReducedMotion() || !standsUp(this.currentMap) || this.ridePlace() !== 'outdoors') {
      return null;
    }
    const place = this.placeToStandUp();
    const partner = this.partner?.place.out ? this.partner.figure : null;
    const { width, height } = this.scale;
    const { scrollX, scrollY } = this.cameras.main;
    const foot = footOf(this.player);
    return {
      place,
      tile: { ...this.currentTile },
      middle: { x: Math.round(scrollX) + width / 2, y: Math.round(scrollY) + height / 2 },
      you: { sheet: this.player.texture.key, foot },
      partner: partner && { sheet: partner.texture.key, foot: footOf(partner) },
      cap: this.capSheet(),
      greyed: this.greyed(),
      others: outThere(this, place, foot, RISE_REACH * TILE_SIZE, [this.player, partner]),
    };
  }

  /** The sheet of whoever THE LOCKER keeps safe on the player's cap, or null for nobody. */
  private capSheet(): string | null {
    const session = this.runSession;
    if (!session) {
      return null;
    }
    const { cap } = ridingHome({ party: [], secured: session.secureSlot.pokemon ?? [], caught: [], ...(session.partner ? { partner: session.partner } : {}) });
    return (cap && [followerTextureKey(cap.species, cap.shiny), followerTextureKey(cap.species)].find((key) => this.textures.exists(key))) ?? null;
  }

  private raidMs(): number {
    return this.runSession?.manager.snapshot().elapsedMs ?? 0;
  }

  /** Whether it has been back on the map long enough for one that can wait, or be some other hunter's. */
  private cameraHasRested(): boolean {
    return this.raidMs() - this.lookedUpMs >= CAMERA_RESTS_MS;
  }

  /**
   * The raid's first hunter to see you, seen from behind them
   * (`moments/hunterEyes.ts`). Asked once they are on the screen, the frame
   * after their sting; the raid waits, and their "!" goes up as it ends, so the
   * start you have on them is all still yours.
   *
   * A hunter with a way in of their own (`moments/hunterEntrance.ts`) has it the first
   * time they ever see you, whoever else has looked this raid, and never stops you
   * again: after it, or where there is no room for it, there is only their sign.
   *
   * But for BLUE past 0:00, when he said he would come and who with (`seeHimKeepHisWord`):
   * that is his own again, however often he has been seen, with his starter at his side
   * and the two of them and yours the only colour in the valley.
   */
  private lookThroughTheirEyes(): void {
    const id = this.eyesDue;
    this.eyesDue = null;
    const session = this.runSession;
    const hunter = id === null ? undefined : this.hunterPackHere()?.hunters.find((each) => each.id === id);
    const sprite = hunter && this.npcSprites.get(hunter.id);
    const looks = hunter && this.npcAppearances.get(hunter.id);
    if (!hunter || !session) {
      return;
    }
    const saves = new SaveManager();
    const seen = saves.load()?.raidProgress.momentsSeen;
    const own = hunter.rivalId in HUNTER_ENTRANCES ? (hunter.rivalId as OwnEntrance) : null;
    const promised = this.owesHisWord() && hunter.rivalId === 'blue';
    const had = own ? (seen?.[own] ?? 0) > 0 : session.hunterLooked === true;
    if (!sprite || !looks || !this.mayLookThrough(hunter, promised) || (!promised && (had || session.manager.isEnraged || !this.cameraHasRested()))) {
      this.giveSign(hunter, null);
      return;
    }
    session.hunterLooked = true;
    const ace = promised && this.aceAtHeel?.hunterId === hunter.id && this.aceAtHeel.sprite.visible ? this.aceAtHeel.sprite : null;
    if (promised) {
      session.rivalAceCame = true;
      raidMusic.hush();
    }
    const whole = own !== null || (seen?.eyes ?? 0) < WHOLE_LOOKS;
    if (own) {
      (this.hunterSigned ??= new Map()).set(hunter.id, this.time.now);
      this.signsGiven.add(hunter.id);
    }
    // The first time anybody sees you like this, there is only their own sound.
    if (whole) {
      raidMusic.hush(true);
    }
    const partner = this.partner?.place.out ? this.partner : null;
    this.moment = new RaidMoment(
      this,
      ARRIVAL_CLOUD_DEPTH,
      hunterLook(this, {
        place: this.placeToStandUp(),
        tile: this.currentTile,
        whole,
        hunter: { sprite, facing: hunter.facing, frame: (facing) => worldCharacterIdleFrame(looks, facing) },
        you: { sprite: this.player, facing: this.facing, frame: (facing) => this.playerIdleFrame(facing) },
        partner: partner && { sprite: partner.figure, facing: partner.place.facing, frame: (facing, step) => partnerFrame(facing, step === 0 ? 0 : 1) },
        beside: ace && { sprite: ace, facing: hunter.facing, frame: (facing, step) => partnerFrame(facing, step === 0 ? 0 : 1) },
        greyed: this.greyed(),
        begins: () => this.colourDrain?.render(0, [], null),
        first: own,
        open: (x, y) => this.collisionData[y]?.[x] === false,
        seen: () => (whole ? saves.sawMoment(own ?? 'eyes', own ? 1 : WHOLE_LOOKS) : undefined),
        over: (entrance) => {
          if (entrance) {
            this.leftOnGround?.destroy();
            const { left } = entrance;
            this.leftOnGround = 'yaw' in left ? new WingsOver(this, left, this.time.now) : new LeftOnTheGround(this, left, this.time.now);
            const sign = HUNTER_SIGNS[hunter.rivalId];
            if (sign?.inLook && sign.edge) {
              this.edgeFor(sign.edge).go(this.time.now);
            }
          }
          const marked = this.packMarks.get(hunter.id);
          if (marked) {
            this.packMarks.set(hunter.id, { ...marked, atMs: this.time.now });
          }
          this.hunterArrived = { atMs: this.time.now, returning: false };
        },
      }),
    );
  }

  /** Whether the view can go down behind a hunter now: they are on the map in front of you, near enough to be in one picture and with nothing in the way. */
  private mayLookThrough(hunter: PackHunter, promised = false): boolean {
    const apart = Math.hypot(hunter.position.x - this.currentTile.x, hunter.position.y - this.currentTile.y);
    return (
      HUNTER_EYES && this.npcSprites.get(hunter.id)?.visible === true && this.npcAppearances.has(hunter.id) && this.mayLookUp(promised) &&
      apart >= 2 && apart <= LOOKS_AS_FAR_AS && clearLine(hunter.position, this.currentTile, this.packWorld())
    );
  }

  /** Whether BLUE has said his starter comes at 0:00, it is past it, and it has not been seen to. */
  private owesHisWord(): boolean {
    return ZERO_HOUR && this.rivalAceShown && this.pastTime() && this.runSession?.rivalAceCame !== true;
  }

  /**
   * BLUE past 0:00, with who he said he would bring: the first moment there is room for
   * it, it is shown. On a new save's first raid that is as he is sent, on the screen; on
   * any other he is sent from out of sight, and it is as he comes in.
   */
  private seeHimKeepHisWord(): void {
    if (this.eyesDue || !this.owesHisWord()) {
      return;
    }
    const his = this.hunterPackHere()?.hunters.find((each) => each.rivalId === 'blue' && isAbroad(each) && isAfterYou(each) && this.mayLookThrough(each, true));
    if (his) {
      this.eyesDue = his.id;
    }
  }

  /** Whether BLUE is about to be seen doing as he said, so that 0:00 may stop the raid for him (`feel/zeroHour.ts`): not with somebody else after you, who is still the one who comes. */
  private comesAsHeSaid(pack: HunterPack): boolean {
    if (this.zeroHour !== undefined || !this.owesHisWord() || !this.mayLookUp(true)) {
      return false;
    }
    const after = pack.hunters.filter((each) => isAbroad(each) && isAfterYou(each));
    return (
      after.every(({ rivalId }) => rivalId === 'blue') &&
      !pack.hunters.some(({ rivalId, mode }) => rivalId === 'blue' && mode === 'stunned') &&
      (this.runSession?.plan?.stagedChase === true || after.some((each) => this.mayLookThrough(each, true)))
    );
  }

  /** One frame of the raid stopped at 0:00: the last of the colour going, and then nothing. Whether there is more of it. */
  private waitAtZero(held: { ms: number; readonly from: number }, deltaMs: number): boolean {
    held.ms += deltaMs;
    raidMusic.hush();
    if (!zeroHour(held.ms, held.from)) {
      this.zeroHour = null;
      return false;
    }
    if (this.runSession && this.raidHud) {
      this.drawLastSeconds(this.runSession.manager.snapshot(), this.raidHud.painted);
    }
    return true;
  }

  /**
   * Who is near, said by what is only theirs, before you have seen them
   * (`world/hunterSigns.ts`): once as they come near, from the side they are on.
   */
  private tendHunterSigns(): void {
    for (const hunter of this.hunterPackHere()?.hunters ?? []) {
      const sign = HUNTER_SIGNS[hunter.rivalId];
      if (!sign) {
        continue;
      }
      if (sign.edge) {
        this.edgeFor(sign.edge);
      } else {
        readyWings(this);
      }
      const [x, y] = [hunter.position.x - this.currentTile.x, hunter.position.y - this.currentTile.y];
      const { gives, given } = signFrom(this.signsGiven.has(hunter.id), isAbroad(hunter) ? Math.abs(x) + Math.abs(y) : Infinity);
      if (gives) {
        this.giveSign(hunter, { x, y });
      }
      if (given) {
        this.signsGiven.add(hunter.id);
      } else {
        this.signsGiven.delete(hunter.id);
      }
    }
  }

  /** Where on the screen the middle of whoever brings this kind of edge is, for it to make way for them. */
  private whoBrings(kind: HunterEdgeKind): { readonly x: number; readonly y: number } | null {
    const hunter = this.hunterPackHere()?.hunters.find((each) => isAbroad(each) && HUNTER_SIGNS[each.rivalId]?.edge === kind);
    const sprite = hunter && this.npcSprites.get(hunter.id);
    return sprite?.visible ? this.middleOnScreen(sprite) : null;
  }

  /** Where on the screen the middle of somebody is: this far up their picture, and the player's has room under their feet. */
  private middleOnScreen(sprite: Phaser.GameObjects.Sprite, up = 12): { readonly x: number; readonly y: number } {
    const { scrollX, scrollY } = this.cameras.main;
    const { x, y } = footOf(sprite);
    return { x: Math.round(x - scrollX), y: Math.round(y - scrollY) - up };
  }

  /** This kind of edge of the screen, made the first time anybody who brings it is in the raid. */
  private edgeFor(kind: HunterEdgeKind): HunterEdge {
    this.hunterEdges ??= new Map();
    let edge = this.hunterEdges.get(kind);
    if (!edge) {
      edge = new HunterEdge(this, kind, raidLight(this.runSession?.plan));
      this.hunterEdges.set(kind, edge);
    }
    return edge;
  }

  /** A hunter's own sign, from over there or from all round: their edge of the screen always, and their sound unless it has only just been heard. */
  private giveSign(hunter: PackHunter, towards: { readonly x: number; readonly y: number } | null): void {
    const sign = HUNTER_SIGNS[hunter.rivalId];
    if (!sign) {
      return;
    }
    if (sign.edge) {
      this.edgeFor(sign.edge).come(this.time.now, towards);
    } else if ((this.currentArea()?.kind ?? 'outdoors') === 'outdoors') {
      // There is nothing for a shadow to fall on under a roof but the roof.
      this.leftOnGround?.destroy();
      this.leftOnGround = new WingsOver(this, { x: this.player.x + TILE_SIZE / 2, y: this.player.y + TILE_SIZE }, this.time.now, towards ?? undefined);
    }
    this.hunterSigned ??= new Map();
    if (this.time.now - (this.hunterSigned.get(hunter.id) ?? -Infinity) >= HUNTER_SIGN_RESTS_MS) {
      this.hunterSigned.set(hunter.id, this.time.now);
      audioManager.play(sign.sound);
    }
  }

  /**
   * TEAM PLANET's ship going over (`moments/shipOver.ts`), on the few raids it
   * does and once in each: from its time on the raid's clock, the first moment
   * nobody is after the player and nothing else has the screen.
   */
  private lookUpAtTheirShip(): void {
    const session = this.runSession;
    if (!session || session.shipAtMs === null) {
      return;
    }
    if (session.shipAtMs === undefined) {
      const held = new SaveManager().load()?.raidProgress;
      session.shipAtMs = held && session.plan ? shipComesAt(session.plan.seed, raidsDeployed(held), cloudBanksLifted(held), session.plan.omen?.atMs) : null;
      return;
    }
    const { elapsedMs, remainingMs, isEnraged } = session.manager.snapshot();
    if (elapsedMs < session.shipAtMs || !this.mayLookUp() || !this.cameraHasRested() || this.birdIsAbout() || (this.targetTile && elapsedMs < session.shipAtMs + SHIP_WAITS_MS) || (this.hunterPackHere()?.hunters ?? []).some(({ mode }) => SEEN_BY.has(mode))) {
      return;
    }
    session.shipAtMs = null;
    // It never comes over a raid that is running out.
    if (isEnraged || remainingMs < SHIP_LEAVES_MS) {
      return;
    }
    const saves = new SaveManager();
    const held = saves.load()?.raidProgress;
    const whole = (held?.momentsSeen?.ship ?? 0) < WHOLE_SHIPS;
    const partner = this.partner?.place.out ? this.partner : null;
    const ship = shipOverRaid(this, {
      place: this.placeToStandUp(),
      tile: this.currentTile,
      whole,
      you: { sprite: this.player, facing: this.facing, frame: (facing) => this.playerIdleFrame(facing) },
      partner: partner && { sprite: partner.figure, facing: partner.place.facing, frame: (facing, step) => partnerFrame(facing, step === 0 ? 0 : 1) },
      home: held ? cloudBanksLifted(held) : 0,
    });
    if (!ship) {
      return;
    }
    this.moment = new RaidMoment(this, ARRIVAL_CLOUD_DEPTH, { ...ship, seen: () => (whole ? saves.sawMoment('ship', WHOLE_SHIPS) : undefined) });
  }

  /** Whether one of the legendary birds is near the player, on its perch or about to be. */
  private birdIsAbout(): boolean {
    const { x, y } = this.currentTile;
    return this.currentMap.entities.some(
      ({ id, pokemon, legendary, position }) =>
        legendary === true && pokemon !== undefined && isOmenBird(pokemon) && this.npcSprites.has(id) && Math.hypot(position.x - x, position.y - y) <= SHIP_KEEPS_OFF,
    );
  }

  /** Whether this is a legendary bird that has still to come down on to its perch this raid (`moments/legendLands.ts`). */
  private isAloft({ id, pokemon, legendary, position }: WorldEntity): boolean {
    const { areas } = this.currentMap;
    return (
      LEGEND_LANDS &&
      legendary === true &&
      pokemon !== undefined &&
      isOmenBird(pokemon) &&
      this.runSession !== undefined &&
      this.runSession.legendsLanded?.includes(id) !== true &&
      !prefersReducedMotion() &&
      standsUp(this.currentMap) &&
      // Under a roof there is no sky for it to come down out of.
      (!areas || (placedAreaAt(areas, position)?.kind ?? 'outdoors') === 'outdoors')
    );
  }

  /**
   * A legendary bird coming down on to its perch, the first time in a raid that
   * the player is near it with the perch in sight.
   */
  private bringTheBirdDown(): void {
    const { birdsAloft, runSession: session } = this;
    if (!birdsAloft?.length || !session) {
      return;
    }
    const { x, y } = this.currentTile;
    for (const entity of birdsAloft) {
      const { id, pokemon, position } = entity;
      const apart = Math.hypot(position.x - x, position.y - y);
      const figure = this.npcSprites.get(id);
      const does = birdDoes(apart, this.targetTile !== null, () => this.mayLookUp() && clearLine(this.currentTile, position, this.packWorld()));
      if (does === 'waits' || !figure || pokemon === undefined || !isOmenBird(pokemon)) {
        continue;
      }
      session.legendsLanded = [...(session.legendsLanded ?? []), id];
      this.birdsAloft = birdsAloft.filter((each) => each !== entity);
      const lands = (): void => {
        figure.setVisible(true);
      };
      const saves = new SaveManager();
      const whole = (saves.load()?.raidProgress.momentsSeen?.bird ?? 0) < WHOLE_LANDINGS;
      const partner = this.partner?.place.out ? this.partner : null;
      const landing =
        does === 'stands' ? null
        : legendLanding(this, {
            place: this.placeToStandUp(),
            tile: this.currentTile,
            whole,
            you: { sprite: this.player, facing: this.facing, frame: (facing) => this.playerIdleFrame(facing) },
            partner: partner && { sprite: partner.figure, facing: partner.place.facing, frame: (facing, step) => partnerFrame(facing, step === 0 ? 0 : 1) },
            bird: pokemon,
            figure,
            over: lands,
          });
      if (!landing) {
        lands();
        return;
      }
      this.moment = new RaidMoment(this, ARRIVAL_CLOUD_DEPTH, { ...landing, seen: () => (whole ? saves.sawMoment('bird', WHOLE_LANDINGS) : undefined) });
      return;
    }
  }

  /** The cloud a landing with no dive opens under, over the raid's own chips too: the first thing seen is not a clock. */
  private arrivalCloud(): Phaser.GameObjects.TileSprite {
    ensureTexture(this, JUMP_CLOUD_TEXTURE, cloudSheet);
    return this.add
      .tileSprite(0, 0, this.scale.width, this.scale.height, JUMP_CLOUD_TEXTURE)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(ARRIVAL_CLOUD_DEPTH);
  }

  private advanceArrival(deltaMs: number): void {
    const arrival = this.arrival;
    if (!arrival) {
      return;
    }
    arrival.elapsedMs += deltaMs;
    if (arrival.pressedAtMs === null) {
      const ok = this.isInteractionPressed() || arrival.tapped;
      const press = arrival.dive && (ok || arrival.hurried) ? divePress(arrival.elapsedMs, ok) : null;
      if (press === 'ends') {
        // The one press a landing gets, spent on being there.
        arrival.pressedAtMs = Number.NEGATIVE_INFINITY;
        arrival.elapsedMs = TOUCH_DOWN_MS;
      } else if (ok) {
        arrival.pressedAtMs = arrival.elapsedMs;
      }
    }
    this.drawTheDive(arrival);
    const clean = arrival.pressedAtMs !== null && isCleanLanding(arrival.pressedAtMs);
    const pose = arrivalPose(arrival.elapsedMs, clean, arrival.cloud ? undefined : PARTNER_FALLS_FROM);
    this.player.setY(arrival.restY - pose.height + pose.crouch);
    // The camera is already where it is going to be: the figure falls into the
    // picture, rather than the picture being dragged after the figure.
    // Only the weight of the landing moves it, down and back (`feel/landingDrop.ts`).
    const drop = LANDING_DROP && pose.sinceLanding !== null ? landingDrop(pose.sinceLanding) : 0;
    this.cameras.main.setFollowOffset(0, pose.crouch - pose.height - drop);
    // Still turning over as it comes down, and facing the right way the moment it lands.
    this.player.setFrame(getIdleFrame(pose.landed ? this.facing : fallFacing(arrival.elapsedMs)));
    arrival.shadow.setScale(1 - (pose.height / ARRIVAL_FALL_HEIGHT) * 0.75);
    arrival.cloud?.setAlpha(pose.cloud).setVisible(pose.cloud > 0);
    this.drawLandingRing(arrival);
    arrival.dust.clear();
    if (pose.sinceLanding !== null) {
      for (const puff of dustAt(pose.sinceLanding, clean)) {
        arrival.dust.fillStyle(puff.light ? DUST_LIGHT_INK : DUST_DARK_INK, 1);
        arrival.dust.fillRect(arrival.ground.x + puff.x, arrival.ground.y + puff.y, puff.size, puff.size);
      }
      const shock = shockwaveAt(pose.sinceLanding);
      if (shock) {
        arrival.dust.fillStyle(DUST_LIGHT_INK, 1);
        for (let step = 0; step < SHOCK_DASHES; step += 1) {
          const angle = (step / SHOCK_DASHES) * Math.PI * 2;
          arrival.dust.fillRect(
            arrival.ground.x + Math.round(Math.cos(angle) * shock.across),
            arrival.ground.y + Math.round(Math.sin(angle) * shock.up),
            2,
            1,
          );
        }
      }
    }
    // Drawn here because nothing else in the world runs yet.
    this.partner?.setDropHeight(pose.partnerHeight);
    this.partner?.update(deltaMs);
    this.tendFigureGlints(deltaMs);
    if (pose.partnerLanded && !arrival.partnerLanded) {
      arrival.partnerLanded = true;
      arrival.partnerDownMs = arrival.elapsedMs;
      audioManager.play('ledgeHop');
    }
    if (LANDING_DROP && arrival.partnerDownMs !== null && this.partner?.shown) {
      const { x, y } = this.partner.place.tile;
      for (const puff of partnerDustAt(arrival.elapsedMs - arrival.partnerDownMs)) {
        arrival.dust.fillStyle(puff.light ? DUST_LIGHT_INK : DUST_DARK_INK, 1);
        arrival.dust.fillRect((x + 0.5) * TILE_SIZE + puff.x, (y + 1) * TILE_SIZE - 2 + puff.y, puff.size, puff.size);
      }
    }
    arrival.cloud?.setTilePosition(Math.round(arrival.elapsedMs / 4), Math.round(arrival.elapsedMs / 2));
    if (pose.landed && !arrival.landed) {
      arrival.landed = true;
      audioManager.play(clean ? 'landClean' : 'landThud');
      raidMusic.landed();
      if (!LANDING_DROP) {
        this.cameras.main.shake(LANDING_SHAKE_MS, LANDING_SHAKE_PX / this.scale.height);
      }
    }
    if (arrival.elapsedMs >= Math.max(ARRIVAL_MS, ARRIVAL_CLOUD_MS)) {
      arrival.cloud?.destroy();
      arrival.shadow.destroy();
      arrival.dust.destroy();
      arrival.ring.destroy();
      arrival.ringHint?.destroy();
      this.settleLanding(clean);
      if (arrival.wholeDive) {
        new SaveManager().sawMoment('dive', WHOLE_DIVES);
      }
      this.partner?.setDropHeight(0);
      this.cameras.main.setFollowOffset(0, 0);
      this.player.setY(arrival.restY);
      this.playerHeadMark.setVisible(true);
      this.arrival = null;
      if (this.runSession?.plan?.pidgeyMission === true) {
        this.landingBreathMs = LANDING_BREATH_MS;
      } else {
        this.showFirstDeploymentBriefing();
      }
    }
  }

  /** The fall from the air, with the ring where they are going to land in it; and the raid's own map from the moment they are down. */
  private drawTheDive(arrival: NonNullable<WorldScene['arrival']>): void {
    if (!arrival.dive) {
      return;
    }
    const down = arrival.elapsedMs >= TOUCH_DOWN_MS;
    const off = down ? { x: 0, y: 0 } : arrival.dive.draw(arrival.elapsedMs);
    arrival.ring.setPosition(off.x, off.y);
    arrival.ringHint?.setPosition(arrival.ground.x + off.x, arrival.ground.y + arrival.ringHintDrop + off.y);
    if (down) {
      arrival.dive.destroy();
      arrival.dive = null;
    }
  }

  /** The ring closing on the tile as the ground comes up: over the cloud, or it could not be timed. */
  private drawLandingRing(arrival: NonNullable<WorldScene['arrival']>): void {
    arrival.ring.clear();
    const ring = landingRing(arrival.elapsedMs);
    arrival.ringHint?.setVisible(ring !== null);
    if (!ring) {
      return;
    }
    // One unbroken pixel line in its ink, outlined a pixel inside and out in
    // its shade, flattened by the view's slant as the dust is (`ringPixels`).
    const pixels = ringPixels(ring.across);
    const { x, y } = arrival.ground;
    arrival.ring.fillStyle(LANDING_RING_SHADE, 1);
    for (const pixel of ringOutline(pixels)) {
      arrival.ring.fillRect(x + pixel.x, y + pixel.y, 1, 1);
    }
    arrival.ring.fillStyle(ring.ripe ? LANDING_RING_RIPE_INK : LANDING_RING_INK, 1);
    for (const pixel of pixels) {
      arrival.ring.fillRect(x + pixel.x, y + pixel.y, 1, 1);
    }
  }

  /** Written down once the landing is over, and a clean one says so over their head while the raid gets going. */
  private settleLanding(clean: boolean): void {
    const streak = new SaveManager().recordLanding(clean);
    if (!clean) {
      return;
    }
    const line = cleanLandingLine(streak);
    const text = this.add
      .text(0, 0, line, { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: '#f8f7dd' })
      .setDepth(CANOPY_BAND + 0.2);
    const width = Math.ceil(text.width) + 8;
    const left = Math.round(this.player.x + TILE_SIZE / 2 - width / 2);
    const top = Math.round(this.player.y - 16);
    const plate = this.add.graphics({ x: left, y: top }).setDepth(CANOPY_BAND + 0.19);
    drawPixelWindow(plate, { x: 0, y: 0, width, height: NAME_PLATE_HEIGHT }, { fill: 0x221d1e, border: 0xf0c454 });
    text.setPosition(left + NAME_PLATE_WORDS.x, top + NAME_PLATE_WORDS.y);
    this.time.delayedCall(LANDING_PLATE_MS, () => {
      plate.destroy();
      text.destroy();
    });
  }

  /** Two friends who jump together come down side by side, and never on one tile (`raidRoom/friendLanding.ts`). */
  private landBesideFriends(): void {
    const rooms = friendRoom();
    const room = rooms?.room;
    if (!this.runSession?.plan || !rooms || room?.mapId !== this.currentMap.id) {
      return;
    }
    this.currentTile = seatAmongFriends({
      at: this.currentTile,
      me: room.me,
      others: rooms.friends().map(({ id }) => id),
      standing: rooms.figuresOn(this.currentMap.id).map(({ tile }) => tile),
      open: (tile) => this.partnerCanStand(tile),
      clear: (tile) => this.boulderMayRest(tile) && this.seenStandingOn(tile),
    });
  }

  /**
   * The raid room this raid is in, if any: this raid's map is the room's, and
   * the player is said to be standing on it. Asked on every rebuild - the
   * world is started again after every fight - and the other player has stood
   * where they last walked all through it.
   */
  private joinFriendRoom(): void {
    const rooms = friendRoom();
    if (!this.runSession || rooms?.room?.mapId !== this.currentMap.id) {
      return;
    }
    const pack = this.runSession?.packItemId;
    this.carryFollowerToRoom();
    rooms.inRaid(
      this.currentMap.id,
      this.currentTile,
      this.facing,
      readLook(this.runSession?.look),
      isPackId(pack) ? pack : null,
      this.wornHonours(),
    );
    // Whoever is still at the edge can see where they went.
    if (this.runSession.plan) {
      rooms.aimFor(this.runSession.plan.insertion.id, true);
    }
    // A friend's follower arrives beside them on first sight, on ground this
    // player's own could stand on, rather than waiting for their first step.
    this.friendFigures = new HarbourFigures(
      this,
      () => RAID_NAME_PLATE_DEPTH,
      (tile) => this.partnerCanStandAmongFriends(tile) && !(tile.x === this.currentTile.x && tile.y === this.currentTile.y),
      null,
      true,
    );
    this.friendFigures.bigOnAPhone = true;
    this.friendLandingView = new FriendLandingView(this);
    // Anything the others took before this player dropped in, or while they
    // were in a fight, is already gone.
    rooms.askWhatWasTaken();
    this.sayRoomWins();
    this.roomDoorsBuilt = this.roomDoors().join();
    // Back from a fight: the room is told it is over, and after the hunter's
    // own fight what it left of the hunter - fled from, and where it fell back
    // to, or beaten for everybody.
    const was = rooms.fighting;
    rooms.fighting = null;
    if (was === 'hunter') {
      rooms.sayHunter({ kind: 'after', from: rooms.room.me, hunter: this.sharedHunterNow() });
    } else if (was === 'wild') {
      rooms.sayHunter({ kind: 'busy', from: rooms.room.me, busy: false, withHunter: false });
    }
  }

  /**
   * The world paused under a menu, or running again, said to the room. A paused
   * world steps nothing, so while it kept the room's hunter the hunter stood
   * frozen beside a friend still walking, for as long as the menu was open (the
   * multiplayer bug hunt of 12 Nov 2026). Away, this player is nobody's keeper
   * and nobody's quarry; back, it takes the hunter from the last word heard, as
   * any keeper taking over does.
   */
  private sayAway(away: boolean): void {
    const rooms = friendRoom();
    const room = rooms?.room;
    if (!rooms || !room || !this.runSession || room.mapId !== this.currentMap.id) {
      return;
    }
    if (away) {
      // Whoever keeps it meanwhile moves it on, so the hunter this world holds
      // is out of date when it runs again: the keeping is taken up afresh.
      this.huntRoleWas = 'solo';
    }
    rooms.sayHunter({ kind: 'away', from: room.me, away });
  }

  /** A boss this player beat this raid opens its doors for everybody in the room (`roomBosses.ts`). */
  private sayRoomWins(): void {
    friendRoom()?.won(
      bossEncounters(this.trainerEncounters)
        .filter((boss) => boss.mapId === this.currentMap.id && this.defeatedTrainerIds.has(boss.trainer.id))
        .map((boss) => boss.bossId),
    );
  }

  /**
   * This raid's part in the room's one hunter: alone on the map (`solo`, the
   * hunter is this raid's own, as ever), running it for everybody (`keeper`),
   * or drawing it where the keeper says (`follower`).
   */
  private huntRole(): HuntRole {
    const rooms = friendRoom();
    const room = rooms?.room;
    if (!rooms || !room || !this.runSession || room.mapId !== this.currentMap.id) {
      return 'solo';
    }
    const others = rooms.othersOn(this.currentMap.id).map((friend) => friend.id);
    if (others.length === 0) {
      return 'solo';
    }
    return hunterKeeper(room.me, others, rooms.hunters.busy) === room.me ? 'keeper' : 'follower';
  }

  /**
   * The room's one hunter, each frame. A follower takes whatever the keeper
   * last said; a keeper takes over from the last word heard when the keeping
   * passes to it, and from a fight's ending, then says the hunter again
   * whenever it changes - and steps it when the friend it is chasing steps.
   */
  private updateGroupHunter(): void {
    const rooms = friendRoom();
    const room = rooms?.room;
    const role = this.huntRole();
    const was = this.huntRoleWas;
    // The only hunter there is, and somebody else is to keep it: it is this
    // world's own until they have it.
    if (rooms && room && role === 'follower' && hunterHasCome(this.hunterState) && !rooms.hunters.hasCome) {
      this.huntRoleWas = 'solo';
      this.handOverHunter();
      return;
    }
    this.huntRoleWas = role;
    if (!rooms || !room || role === 'solo') {
      this.huntedAloneSince ??= this.time.now;
      return;
    }
    this.huntedAloneSince = undefined;
    const latest = rooms.hunters.latest;
    // Beaten by somebody while this player was in a fight of their own with it
    // - two friends caught at once - it is beaten in this world too, whatever
    // this world's own fight left of it (the multiplayer bug hunt of 12 Nov
    // 2026). Only the enrage's return outlives a defeat of its first life.
    if (latest?.hunter.defeated && !this.hunterState.defeated && hunterLife(latest.hunter.returned) >= hunterLife(this.hunterState.returned)) {
      this.takeSharedHunter(latest, role);
    }
    const fresh = latest && latest.from !== room.me && latest.at > this.hunterHeardAt ? latest : null;
    if (role === 'follower') {
      if (fresh || was !== 'follower') {
        this.takeSharedHunter(fresh ?? latest, role);
      }
      return;
    }
    if (fresh && (was !== 'keeper' || fresh.after)) {
      this.takeSharedHunter(fresh, role);
    } else if (fresh) {
      this.hunterHeardAt = fresh.at;
    }
    this.stepForFriends(rooms.figuresOn(this.currentMap.id));
    this.sayHunterIfChanged();
  }

  /**
   * A friend has dropped in to a raid that was hunted before they came, and the
   * keeping falls to them, who has seen no hunter yet. Taken at their word, the
   * hunter at this player's heels was gone, and a beaten one came again for the
   * friend alone. So it is said, as a fight's end is, until they have it.
   *
   * A world only just up says nothing at first: it may be back from a reload or
   * a fight, with its hunter out of date, and the keeper's word is on its way.
   */
  private handOverHunter(): void {
    const rooms = friendRoom()!;
    const now = this.time.now;
    this.huntedAloneSince ??= now;
    if (now - this.huntedAloneSince < HUNTER_ALONE_MS || now - this.hunterSaidAt < HUNTER_RESAY_MS || rooms.hunters.hunterHeld) {
      return;
    }
    if (rooms.sayHunter({ kind: 'after', from: rooms.room!.me, hunter: this.sharedHunterNow() })) {
      this.hunterSaidAt = now;
    }
  }

  /** The hunter as the room shares it, from this raid's own state. */
  private sharedHunterNow(): SharedHunter {
    return {
      spawned: this.hunterState.spawned,
      defeated: this.hunterState.defeated,
      position: this.hunterState.mapId === this.currentMap.id ? (this.hunterState.position ?? null) : null,
      facing: this.hunterFacing,
      searchMs: this.hunterState.searchRemainingMs ?? 0,
      rivalId: this.hunterRival().id,
      returned: this.hunterState.returned === true,
    };
  }

  /** The keeper's word on the hunter: said when it changes, and again now and then for anybody who missed it. */
  private sayHunterIfChanged(): void {
    const rooms = friendRoom();
    const room = rooms?.room;
    // Silent while somebody fights it: the fight's end is the next word on the
    // hunter, and a word from before it arriving after it would undo it.
    if (!rooms || !room || rooms.hunters.hunterHeld) {
      return;
    }
    const shared = this.sharedHunterNow();
    const key = [
      shared.spawned,
      shared.defeated,
      shared.position?.x,
      shared.position?.y,
      shared.facing,
      shared.searchMs > 0,
      shared.rivalId,
    ].join();
    const now = this.time.now;
    if (key === this.hunterSaidKey && now - this.hunterSaidAt < HUNTER_RESAY_MS) {
      return;
    }
    if (rooms.sayHunter({ kind: 'hunter', from: room.me, hunter: shared })) {
      this.hunterSaidKey = key;
      this.hunterSaidAt = now;
    }
  }

  /** Takes the room's word on the hunter as this raid's own, and draws it there. */
  private takeSharedHunter(
    heard: { readonly hunter: SharedHunter; readonly at: number } | null,
    role: HuntRole,
  ): void {
    if (!heard) {
      // A follower who has heard nothing yet: the keeper's hunter has not come.
      if (role === 'follower' && this.hunterState.spawned && !this.hunterState.defeated) {
        this.hunterState = { ...this.hunterState, spawned: false, position: undefined };
        this.drawSharedHunter();
      }
      return;
    }
    this.hunterHeardAt = heard.at;
    const hunter = heard.hunter;
    // A word about a life of the hunter older than this world's is out of
    // date: this world's clock has already brought it back for the enrage.
    if (hunterLife(hunter.returned) < hunterLife(this.hunterState.returned)) {
      return;
    }
    // A keeper who takes one over that came before they did hears it arrive as well.
    const arriving = (role === 'follower' || !this.hunterState.spawned) && hunter.spawned && !hunter.defeated && hunter.position !== null &&
      !(this.hunterState.spawned && !this.hunterState.defeated && this.hunterState.position);
    // A defeat is one-way for the life it was won against: no word turns a
    // hunter this world saw beaten back into one hunting (`HunterBoard.asBeaten`).
    const sameLife = hunterLife(hunter.returned) === hunterLife(this.hunterState.returned);
    this.hunterState = {
      ...this.hunterState,
      spawned: hunter.spawned,
      defeated: hunter.defeated || (sameLife && this.hunterState.defeated),
      returned: hunter.returned || this.hunterState.returned === true,
      mapId: this.currentMap.id,
      position: hunter.position ?? undefined,
      searchRemainingMs: hunter.searchMs,
    };
    this.hunterFacing = hunter.facing;
    this.drawSharedHunter();
    if (arriving && hunter.position) {
      this.hunterArrives(false);
    }
  }

  /** The hunter's figure where the room's word puts it, in the room's rival's art. */
  private drawSharedHunter(): void {
    const sprite = this.npcSprites.get(HUNTER_FIGURE_ID);
    const rival = this.hunterRival().id;
    if (sprite && this.hunterDrawnAs !== null && this.hunterDrawnAs !== rival) {
      sprite.destroy();
      this.npcSprites.delete(HUNTER_FIGURE_ID);
      this.npcAppearances.delete(HUNTER_FIGURE_ID);
    }
    if (!this.isHunterOnCurrentMap() || !this.hunterState.position) {
      this.npcSprites.get(HUNTER_FIGURE_ID)?.setVisible(false);
      return;
    }
    if (!this.npcSprites.has(HUNTER_FIGURE_ID)) {
      this.createHunterSprite();
      return;
    }
    const { x, y } = this.hunterState.position;
    this.placeFigure(HUNTER_FIGURE_ID, x, y, this.hunterFacing);
  }

  /**
   * The keeper steps the hunter when the friend it is chasing steps, as a raid
   * alone steps it when its player does - so the hunter is no faster for being
   * shared, and no slower for chasing somebody else.
   */
  private stepForFriends(figures: readonly { readonly id: string; readonly tile: GridPosition }[]): void {
    const seen = new Map<string, string>();
    const stepped: string[] = [];
    for (const figure of figures) {
      const key = `${figure.tile.x},${figure.tile.y}`;
      seen.set(figure.id, key);
      const before = this.friendTiles.get(figure.id);
      if (before !== undefined && before !== key) {
        stepped.push(figure.id);
      }
    }
    this.friendTiles = seen;
    const chased = this.groupQuarry();
    if (chased && stepped.includes(chased.id)) {
      this.hunterStillMs = 0;
      this.advanceHunterPursuit(chased.id);
    }
  }

  /**
   * Who the room's hunter is after: the nearest of everybody on the map who is
   * not in a fight, this player included. Null when the hunter is this raid's
   * alone, or not out.
   */
  private groupQuarry(): { readonly id: string; readonly tile: GridPosition } | null {
    const rooms = friendRoom();
    const room = rooms?.room;
    const hunter = this.hunterState.position;
    if (!rooms || !room || !hunter || this.huntRole() === 'solo') {
      return null;
    }
    const busy = rooms.hunters.busy;
    const onMap = new Set(rooms.othersOn(this.currentMap.id).map((friend) => friend.id));
    const friends = rooms
      .figuresOn(this.currentMap.id)
      .filter((figure) => onMap.has(figure.id) && !busy.has(figure.id))
      .map((figure) => ({ id: figure.id, tile: figure.tile }));
    // By the walk through the doors, as the chip counts it: one search from the hunter serves every player.
    return nearestQuarry(hunter, [{ id: room.me, tile: this.currentTile }, ...friends], (tile) =>
      stepsTowards(this.currentMap, tile, hunter),
    );
  }

  /** The room's part in this frame: the friends drawn, and everything a room shares seen to. */
  private updateFriend(deltaMs: number): void {
    const rooms = friendRoom();
    if (!this.friendFigures || !rooms?.room) {
      return;
    }
    this.drawFriends(deltaMs);
    this.settleRoomLoot();
    this.talkInTheRoom(deltaMs);
    this.drawPings();
    this.openRoomDoors();
    this.surveyWithFriends(rooms.figuresOn(this.currentMap.id));
  }

  /**
   * Tells the room where the player stands - a step, a door or a warp are all
   * only a new tile - and draws the friend where they walk, coming down out of
   * the sky if they have just come. Off the raid clock and before nothing: the
   * friend is the world going on around the player.
   */
  private drawFriends(deltaMs: number): void {
    const rooms = friendRoom();
    if (!this.friendFigures || !rooms?.room) {
      return;
    }
    this.carryFollowerToRoom();
    rooms.moved(this.currentTile, this.facing);
    rooms.tick(this.time.now, deltaMs);
    // What somebody is saying rides on their name plate while it is said. A
    // friend walked on to this player's own tile has their bare name left off,
    // which over the head they share reads as this player's own; a plate saying
    // something is kept.
    const now = this.time.now;
    const going = rooms.goingOn(this.currentMap.id, now, this.reducedMotion);
    const poses = new Map(going.map(({ figure, pose }) => [figure.id, pose]));
    const figures = [...rooms.figuresOn(this.currentMap.id), ...going.map(({ figure }) => figure)];
    const went = rooms.takeWent();
    if (went.includes('home')) {
      // Home safe is a thing to be glad of, wherever on the map they got out.
      this.partner?.hop();
    }
    const inView = ({ tile }: { readonly tile: GridPosition }): boolean =>
      this.cameras.main.worldView.contains((tile.x + 0.5) * TILE_SIZE, (tile.y + 0.5) * TILE_SIZE);
    if (went.includes('lost') && going.some(({ figure, how }) => how === 'lost' && inView(figure))) {
      audioManager.play('liftedAway');
    }
    const landings = insertionsOn(this.currentMap.id).map(({ position }) => position);
    const landed = rooms.landings.see(figures.map(({ id }) => id), now, (id) => {
      const figure = figures.find((each) => each.id === id);
      return figure !== undefined && !this.reducedMotion && justLandedAt(figure.tile, landings);
    });
    if (landed.length > 0) {
      audioManager.play('landThud');
    }
    const drawn = figures.map((figure) => {
      const away = poses.get(figure.id);
      if (away) {
        return { ...figure, ...away, heelLift: away.lift };
      }
      const said = rooms.talk.saying(figure.id, now);
      const pose = rooms.landings.poseOf(figure.id, figure.tile, this.currentTile, now);
      return {
        ...figure,
        ...(said ? { saying: said } : {}),
        ...(pose
          ? {
              lift: pose.lift,
              heelLift: pose.heelLift,
              waving: pose.waving,
              // Off already, they look where they are going.
              facing: figure.toward ? figure.facing : (pose.facing ?? figure.facing),
              sinceLanding: pose.sinceLanding,
            }
          : {}),
      };
    });
    this.friendFigures.update(drawn, this.player);
    this.friendLandingView?.draw(drawn);
  }

  /**
   * Tells the room who walks at the player's heel, asked of the party as it
   * stands (`followerNow`), so a friend sees the same Pokemon follow them -
   * shiny when it is - and none once the last of the party has fainted. Said
   * only when it changes (`HarbourLink.carry`).
   */
  private carryFollowerToRoom(): void {
    const who = this.followerNow();
    friendRoom()?.carry(who ? { species: who.species, shiny: who.pokemon.shiny } : null);
  }

  /** The friend as drawn, for a playtest to read (`tools/playtest/friendRaid.mjs`). */
  public get friendFiguresShown(): readonly {
    readonly name: string;
    readonly tile: GridPosition;
    readonly look: string;
    readonly partner: { readonly species: string; readonly shiny: boolean; readonly drawn: boolean } | null;
    /** How they are going, if they are only still to be seen. */
    readonly going: string | null;
  }[] {
    if (!this.friendFigures) {
      return [];
    }
    const heels = this.friendFigures.heelsShown();
    const rooms = friendRoom();
    const going = rooms?.goingOn(this.currentMap.id, this.time.now, this.reducedMotion) ?? [];
    return [...(rooms?.figuresOn(this.currentMap.id) ?? []), ...going.map(({ figure }) => figure)].map((figure) => ({
      name: figure.name,
      tile: { ...figure.tile },
      look: lookKey(figure.look ?? null),
      partner: figure.partner
        ? { species: figure.partner, shiny: figure.partnerShiny === true, drawn: heels.get(figure.id) === true }
        : null,
      going: going.find((each) => each.figure.id === figure.id)?.how ?? null,
    }));
  }

  /** The friend chip's lines, while this raid is in a room (`friendChipLines`). */
  private friendChip(): readonly string[] | null {
    const rooms = friendRoom();
    const room = rooms?.room;
    if (!rooms || !room || room.mapId !== this.currentMap.id || !this.runSession) {
      return null;
    }
    const news = rooms.news();
    const drawn = [
      ...rooms.figuresOn(this.currentMap.id),
      ...rooms.goingOn(this.currentMap.id, this.time.now, this.reducedMotion).map(({ figure }) => figure),
    ];
    const here = [
      ...rooms.friends().map(({ id, name, place }) => ({ id, name, atLab: place === 'lab', home: rooms.isHome(id), asleep: false })),
      ...rooms.nodding().map((friend) => ({ ...friend, atLab: false, home: false })),
    ];
    const areas = this.currentMap.areas;
    const pings = rooms.talk.pings(this.time.now);
    const lines = friendChipLines({
      code: room.code,
      standing: rooms.standing,
      looking: rooms.lookingFor,
      news: news ? { name: news.name, came: news.came, ...(news.line ? { line: news.line } : {}) } : null,
      friends: here.map((friend) => {
        const figure = drawn.find((each) => each.id === friend.id);
        const elsewhere = figure ? placeApart(areas, this.currentTile, figure.tile) : null;
        return {
          name: friend.name,
          atLab: friend.atLab,
          home: friend.home,
          asleep: friend.asleep,
          fighting: rooms.hunters.fightOf(friend.id),
          ...(pings.has(friend.id)
            ? {
                ping: friendChipPing(areas, this.currentTile, pings.get(friend.id)!, this.headingTo(pings.get(friend.id)!)),
              }
            : {}),
          heading: figure ? this.headingTo(figure.tile) : null,
          distance:
            figure && !elsewhere
              ? Math.abs(figure.tile.x - this.currentTile.x) + Math.abs(figure.tile.y - this.currentTile.y)
              : null,
          elsewhere,
        };
      }),
    });
    // A thumb has a button for every one of these, with the word on it.
    if (touchPlay()) {
      return lines;
    }
    // The phrase list while it is open, else the room's two keys until each is used.
    const talk =
      this.talkOpenMs > 0
        ? phraseListLines(ROOM_PHRASES)
        : [roomKeyHintLine(this.keysLearned)].filter(Boolean);
    return [...lines, ...talk];
  }


  private updateRaid(deltaMs: number): void {
    const stepCarryMs = this.stepCarryMs;
    this.stepCarryMs = null;
    // Before the captions are seated, and before any of the early returns
    // below: the look is a way of reading the map, so it answers while a
    // dialogue box is open exactly as it does while walking.
    const looked = this.keyPresses.justPressed(this.controls.look);
    if (looked) {
      this.learnKey('look');
      this.lookAnswer?.ask();
    }
    this.lookMs = advanceLookMs(this.lookMs, looked, deltaMs);
    this.containWorldLabels();
    if (this.keyPresses.justPressed(this.controls.objectives)) {
      this.learnKey('objectives');
      // Oak answered: his line comes up and this very frame of the raid goes on.
      if (!this.answerOaksRing()) {
        this.answerRadioKey();
        return;
      }
    }

    this.dialogBox.update(deltaMs);

    this.advanceRunClock(deltaMs);
    // Outside the clock and before the early returns: the townsfolk are the
    // world going on around the raid, and they cost the player nothing.
    this.advanceIdleFigures(deltaMs);
    this.animateGroundInView(deltaMs);
    this.updateBird(deltaMs);
    this.updateRareLight(deltaMs);
    this.updateLivingGround(deltaMs);
    this.updateRain(deltaMs);
    this.updateFarAir(deltaMs);
    this.raidNight?.setOutdoors((this.currentArea()?.kind ?? 'outdoors') === 'outdoors');
    this.updateOmen(deltaMs);
    this.advanceVillageCalls(deltaMs);
    this.listenToTheWater(deltaMs);
    if (this.mapScreen && this.keepMapOpen(deltaMs)) {
      return;
    }
    // Oak's wireless has the keys while it is up, and the world waits under it.
    // Anything the world raises of its own accord takes the set down first.
    if (this.wireless) {
      if (this.radioBusy() || this.pendingHubTransition) {
        this.putWirelessAway();
      } else {
        this.workWireless(deltaMs);
        return;
      }
    }
    if (this.pendingHubTransition) {
      this.handleDialogInput();
      return;
    }

    if (this.isWarping) {
      return;
    }

    // A decision the player is being asked to take comes before everything,
    // including walking: the map must not move under an open question.
    this.drawAskedFor(deltaMs);
    if (this.trainerPrompt) {
      this.handleTrainerPromptInput();
      return;
    }

    // A race's countdown holds everybody on the line, the player included.
    const countingDown = this.raceHere();
    if (countingDown?.race.phase === 'countdown' && !this.dialogBox.visible && this.advanceRaceCountdown(countingDown.race, deltaMs)) {
      return;
    }

    // A figure coming for the player is not something to walk away from: the
    // map is theirs until they have arrived and spoken. While a cutscene waits
    // on a line to be read it hands the frame back, so the dialogue box below
    // answers the key exactly as it does for any other box.
    if (this.cutscene && this.advanceCutscene(deltaMs)) {
      return;
    }

    // A cast owns the frame until it is answered: nothing the player presses
    // moves it on, exactly as FireRed locks the controls while the dots run.
    if (this.fishing) {
      this.advanceFishing(deltaMs);
      return;
    }

    this.breatheOnLanding(deltaMs);

    if (this.dialogBox.visible) {
      this.sameWords.stillUp(this.time.now);
      if (!this.openPastTheBox()) {
        this.handleDialogInput();
      }
      return;
    }

    // Aboard, the boat has the frame: nothing the player presses steers it.
    if (this.pendingVoyage) {
      this.castOff();
      return;
    }
    if (this.voyaging) {
      this.advanceVoyage(deltaMs);
      return;
    }

    if (this.keyPresses.justPressed(this.controls.party)) {
      this.learnKey('party');
      this.openParty();
      return;
    }

    if (this.keyPresses.justPressed(this.controls.bag)) {
      this.learnKey('bag');
      this.openBag();
      return;
    }

    if (this.keyPresses.justPressed(this.controls.map)) {
      this.learnKey('map');
      if (!this.targetTile) {
        this.openMap();
        return;
      }
      this.mapDue = true;
    }

    if (currentTry() && !this.search && this.keyPresses.justPressed(this.controls.back)) {
      this.askToLeaveTry();
      return;
    }

    // What is left of this frame for walking, and the game time a step that
    // finished part-way through a frame hands to the step that follows it.
    let frameLeftMs = deltaMs;
    let carriedMs = stepCarryMs;
    if (this.targetTile) {
      this.advanceStep(deltaMs);
      // A step that ends part-way through a frame walks straight on into the
      // next one in the same frame. Begun on the following frame instead, the
      // arrival frame moved short and the next one moved two frames' worth -
      // once a tile, with the camera following, so the whole map judders while
      // a direction is held (playtest 28, F1). The arrival may have started
      // something that owns the frame - a door, a fight, a line to read - and
      // then the walk stops here, exactly as the next frame would have.
      if (this.targetTile || this.stepCarryMs === null || !this.mayWalkOnFromArrival()) {
        return;
      }
      carriedMs = this.stepCarryMs;
      this.stepCarryMs = null;
      frameLeftMs = 0;
    }

    // A hunter that walked up to a player standing still - its idle step, or
    // a step taken while a box was being read - catches them here, the first
    // moment there is nothing on screen to read. Before the exit, because it
    // reached them first.
    if (this.tryStartHunterBattle()) {
      return;
    }

    if (this.tryExtractWhereStanding()) {
      return;
    }

    const liningUp = this.raceHere();
    if (liningUp?.race.phase === 'lining-up' && this.wanderedOff(liningUp.course)) {
      this.callOffRace(liningUp.course);
      // She is out of sight by now: said as what happened, not in her voice.
      this.dialogBox.showMessage(gaveUpWaitingLine(liningUp.course));
      return;
    }
    if (this.tryToeTheMark() || this.tryCrossRaceLine() || this.sayRaceNotice()) {
      return;
    }

    // Gear a boss dropped into a pack that had no room for it is handed over
    // the moment there is room, whatever bought it - a Potion drunk, a crate
    // put down. Asked here because this is where the player is at rest with
    // nothing on screen to read, and guarded by an empty list, which is what it
    // holds on every frame of almost every raid.
    if (this.unclaimedBossGear.length > 0 && this.tryClaimWaitingBossGear()) {
      return;
    }

    // O pressed mid-step is answered here, on the tile the step ended on.
    if (this.radioDue) {
      this.radioDue = false;
      this.callOak();
      return;
    }

    // A place a local has just filled in comes up on the map the moment their
    // last box is read.
    if (this.revealDue !== null) {
      const place = this.revealDue;
      this.revealDue = null;
      this.revealPlace(place);
      return;
    }

    // And M, the same.
    if (this.mapDue) {
      this.mapDue = false;
      this.openMap();
      return;
    }

    // A pile, or a cache already opened, under a player standing still on it
    // opens its search here - not on the step that arrived, so a player
    // walking on through a lane is not stopped by a bag they left.
    this.openSearchUnderfoot();

    // An open search has the number keys and the interact key; a direction
    // closes it and walks on below.
    if (this.handleSearchInput()) {
      return;
    }

    if (this.isInteractionPressed()) {
      if (this.talkOpenMs > 0) {
        // With SAY open OK is the list's, and says the phrase that is lit: it
        // did nothing that anybody could hear (two friends, 23 Dec 2026).
        this.sayInTheRoom(0);
      } else if (this.landingBreathMs === undefined) {
        // OK, tapped through the fall, is not yet asking for anything (`breatheOnLanding`).
        this.pressOk();
      }
      return;
    }

    const input = this.followTappedWalk(this.readInput());
    if (input === null) {
      return;
    }
    const decision = planNextGridStep({
      position: this.currentTile,
      facing: this.facing,
      input,
      bounds: this.bounds,
      isBlocked: (tile) => this.isBlocked(tile),
    });

    const pushing = input.up || input.down || input.left || input.right;
    // The water off a jetty is solid, and pressing out into it while the
    // boat is in is asking to board.
    if (!decision.target && pushing && this.tryBoard(decision.facing, false)) {
      return;
    }
    // A lift's door is in the wall, and pressing up into it calls the lift -
    // the moment the press begins, so a held key asks once.
    if (!decision.target && pushing && this.tryRideLift(decision.facing, this.pushingAgainst !== decision.facing)) {
      return;
    }
    // A doorway is solid too - a door, the dark past a room's mat - and
    // pressing into one is going through it.
    if (!decision.target && pushing && this.tryPushThrough(decision.facing)) {
      return;
    }
    // Before the bump: a ledge is solid, so walking into one is refused by the
    // step planner, and the hop is what the refusal means on these tiles.
    if (!decision.target && pushing && this.tryLedgeHop(decision.facing)) {
      return;
    }
    // A boulder is solid too, and walking into one with Strength is the push.
    if (!decision.target && pushing && this.tryPushBoulder(decision.facing)) {
      return;
    }
    // And the other refusal that means something: the hunter is a person, so
    // its tile is collision, and walking into the person chasing you is being
    // caught by them.
    if (!decision.target && pushing && this.tryWalkIntoHunter(decision.facing)) {
      return;
    }
    const bump = nextBump(this.pushingAgainst, !decision.target && pushing ? decision.facing : null);
    this.pushingAgainst = bump.pushingAgainst;
    if (bump.thud) {
      this.leaningSince = this.time.now;
      audioManager.play('bump');
      // Walked into, the cloud gives, as the harbour's does: it is cloud, not a wall.
      if (pushing) {
        this.raidCloudView?.bumped(nextTileFromDirection(this.currentTile, decision.facing));
      }
    }
    // Walked into, a townsperson keeping a beat steps aside along it (`giveWay`),
    // and a Pokemon, there to be met, only once it is leant on (`LEAN_MS`).
    if (!decision.target && pushing && this.idleFigures.length > 0) {
      const ahead = nextTileFromDirection(this.currentTile, decision.facing);
      if (this.time.now - this.leaningSince >= LEAN_MS || !this.entitiesHolding(ahead).some((entity) => entity.pokemon)) {
        this.idleFigures = giveWay(this.idleFigures, ahead, (tile) => !this.isBlocked(tile) && !this.isPlayerOn(tile), Math.random);
      }
    }
    this.facing = decision.facing;

    if (decision.target) {
      // A step the player chose is never a spin.
      this.spin = null;
      this.missionStamp?.letGo();
      this.beginStep(decision.target);
      // Walking on from a step that ended part-way through a frame: this one
      // started then, not now. A step begun from rest starts from nothing.
      if (carriedMs !== null) {
        this.advanceStep(frameLeftMs + carriedMs);
      }
      return;
    }

    this.showIdlePose();
  }

  /**
   * Whether the tile just reached left the world as `update` finds it at the
   * top of a frame with nothing to answer first - the same guards, in the same
   * order - so walking on from it in the same frame is what the next frame
   * would have done anyway.
   */
  private mayWalkOnFromArrival(): boolean {
    return (
      !this.pendingHubTransition &&
      !this.isWarping &&
      !this.trainerPrompt &&
      !this.cutscene &&
      !this.fishing &&
      !this.dialogBox.visible &&
      this.pendingTrainerBattle === undefined &&
      this.pendingWildBattle === undefined &&
      // The first step of a first raid is as far as they get before Oak speaks (`breatheOnLanding`).
      this.landingBreathMs === undefined &&
      // On the chalk mark the count has begun: nobody walks on through it.
      this.runSession?.race?.phase !== 'countdown'
    );
  }

  /**
   * The single entry point for future world-item pickups. Keeping registration
   * beside the inventory mutation prevents found loot from being lost at
   * extraction.
   */
  /** Set while a find has just made the pack re-seat itself, so the line says so. */
  private packReseated = false;

  public collectRunItem(itemId: ItemId, quantity = 1): boolean {
    // A find is not on a screen the player can rearrange from: it is on the
    // ground in front of them, and "no room, the way you have packed it" is a
    // refusal they cannot act on without walking away from it. So the pack
    // re-seats itself around a find when that is the only way it goes in - and
    // says so, because changing somebody's arrangement silently would be the
    // one promise this cannot break.
    const taken = this.bag.takeFind(itemId, quantity);
    if (taken === 'refused') {
      return false;
    }
    this.packReseated = this.packReseated || taken === 'reseated';
    this.runSession?.manager.registerFoundItem(itemId, quantity);
    return true;
  }

  /** A piece this raid put down, back into the pack: the drop is taken back rather than a find recorded. */
  private pickBackUp(itemId: ItemId, quantity: number): boolean {
    const taken = this.bag.takeFind(itemId, quantity);
    if (taken === 'refused') {
      return false;
    }
    this.packReseated = this.packReseated || taken === 'reseated';
    this.runSession?.manager.registerPickedBackUp(itemId, quantity);
    return true;
  }

  /** What is added to a pickup's line when the pack shuffled to take it. */
  private reseatNote(): string {
    if (!this.packReseated) {
      return '';
    }
    this.packReseated = false;
    return RESEAT_NOTE;
  }

  private createMap(): void {
    this.animatedLayers = [];
    this.sharedTilesetIndex = null;
    this.chunkStream.clear();
    this.chunkAnchor = this.add.zone(0, 0, 0, 0);
    this.mapObjects.push(this.chunkAnchor);
    this.tileAnimator = null;
    this.collisionData = this.currentMap.collision;
    this.bounds = {
      width: this.currentMap.width,
      height: this.currentMap.height,
      // The ways through between a map's places, which every search the
      // hunter makes reads as one more step (`GridBounds.links`).
      ...(this.currentMap.links ? { links: this.currentMap.links } : {}),
    };

    const { tileset, layers } = this.currentMap;
    const map = this.make.tilemap({
      width: this.currentMap.width,
      height: this.currentMap.height,
      tileWidth: TILE_SIZE,
      tileHeight: TILE_SIZE,
    });

    // A map may draw its ground from one sheet and the things standing on it
    // from another, so every source is registered against the same tilemap with
    // its own first index and the layers carry one shared numbering.
    // FireRed's moving ground is drawn from a sheet of its own, whichever sheet
    // the map's still ground came from (`world/tileAnimation.ts`).
    const sheets = [...tileset.sources, ...(tileset.sources.includes(TILE_ANIMATION_SOURCE.source) ? [] : [TILE_ANIMATION_SOURCE.source])].map((source) => {
      const sheet = map.addTilesetImage(
        source.textureKey,
        source.textureKey,
        TILE_SIZE,
        TILE_SIZE,
        0,
        0,
        source.firstIndex,
      );
      if (!sheet) {
        throw new Error(`Tileset '${source.textureKey}' failed to load.`);
      }
      return sheet;
    });

    // Four bands, drawn in this order: what the ground is, what stands on it,
    // what is planted on it, and the crowns a figure walks behind. Only the
    // last is above the player, which is what lets a wood have an inside. The
    // tops of the crowns go in that band too, after the crowns themselves,
    // because a tree's brim is in front of whatever stands in the row behind it.
    //
    // After dark the crowns over the figures take the night's wash through
    // their own art, as the harbour's brims do: the wash under the marks never
    // reaches them. No crown and brim share a tile, so nothing is washed twice.
    const wash = this.nightWash();
    const evening = wash?.light ? wash : null;
    for (const [name, layer, depth] of [
      ['ground', layers.ground, atRow(TERRAIN_DEPTH, 0)],
      ['overlay', layers.overlay, atRow(TERRAIN_DEPTH, 1)],
      ['detail', this.withoutTheHut(layers.detail), atRow(TERRAIN_DEPTH, 2)],
      ['canopy', layers.canopy, CANOPY_BAND],
      ['brim', layers.brim, CANOPY_BAND],
    ] as const) {
      this.createTileLayer(map, sheets, name, layer, depth, { streamed: true, light: depth === CANOPY_BAND ? evening : null });
    }
    if (wash && !evening) {
      this.createTileLayer(map, sheets, 'canopy-night', layers.canopy, CANOPY_BAND + NIGHT_WASH_OVER, { streamed: true, wash });
      this.createTileLayer(map, sheets, 'brim-night', layers.brim, CANOPY_BAND + NIGHT_WASH_OVER, { streamed: true, wash });
    }
    this.createInteriors(map, sheets, layers);
    this.createNight(sheets, wash);

    this.createExtractionPoints();
    this.createBoats();
    this.createLiftLabels();
    this.createRouteTransitionLabels();
    this.createDoorwayLabels();
    this.createGateLabels();
    this.createDropInMarkers();
  }

  /**
   * Names every boss-held gate, in the state it is in. The tiles themselves are
   * already drawn shut or open - the map was built that way - so this is only
   * the sentence: who is holding a shut one, and that an open one is open. It
   * hangs below the gate, because the boss and their watch caption stand level
   * with it and a caption above would land on top of theirs.
   */
  private createGateLabels(): void {
    if (!this.runSession) {
      return;
    }
    const spanOf = (gate: MapGate): { rect: Rect; bottom: number } => {
      const left = Math.min(...gate.tiles.map((tile) => tile.x));
      const right = Math.max(...gate.tiles.map((tile) => tile.x));
      const top = Math.min(...gate.tiles.map((tile) => tile.y));
      const bottom = Math.max(...gate.tiles.map((tile) => tile.y));
      return {
        // A gate is named as the whole door, however many tiles it spans.
        rect: {
          x: left * TILE_SIZE,
          y: top * TILE_SIZE,
          width: (right - left + 1) * TILE_SIZE,
          height: (bottom - top + 1) * TILE_SIZE,
        },
        bottom,
      };
    };
    // A night track is a way nobody signs, by day or by night: nothing names it.
    // Nor is a door under the portal's cloud: the cloud says it.
    for (const doors of gatesByKeeper(this.currentMap.gates.filter((gate) => gate.night !== true && gate.cloud === undefined))) {
      const [front] = doors;
      const open = isGateOpen(front, this.openedDoorKeys());
      const tone = open ? LABEL_TONES.gateOpen : LABEL_TONES.gateShut;
      const boss = bossEncounters(createRunTrainerEncounters()).find(
        (candidate) => candidate.bossId === front.bossId,
      );
      const group = doors.length > 1 ? `gates:${gateKey(front)}` : undefined;
      for (const gate of doors) {
        const { rect, bottom } = spanOf(gate);
        this.worldLabels.push(
          new WorldLabel(this, {
            subject: rect,
            text: gateCaption(gate, open, boss?.trainer.name),
            tone,
            depth: atRow(CAPTION_BAND, bottom),
            placement: 'below',
            speech: { voice: 'name', tiles: gate.tiles },
            grouping: { group },
          }),
        );
      }
      // One keeper's doors on one screen are named in one caption: seated one
      // each, the second door lost its ground to the first and to the keeper's
      // warning, and from the road nothing said the Overlook had steps.
      if (group) {
        const { rect, bottom } = spanOf(front);
        this.worldLabels.push(
          new WorldLabel(this, {
            subject: rect,
            text: jointGateCaption(doors, open, boss?.trainer.name),
            tone,
            depth: atRow(CAPTION_BAND, bottom),
            placement: 'below',
            // Near either door: whichever the player walks up to, the sentence
            // about both is the one that is allowed to speak.
            speech: { voice: 'name', tiles: doors.flatMap((door) => door.tiles) },
            grouping: { speaksFor: group },
          }),
        );
      }
    }
  }

  /**
   * Marks every drop-in point on the map other than the one this raid started
   * on. It is drawn whether or not it has been reached, because a landing seen
   * across a fence is the reason to come back for the boss holding it.
   */
  private createDropInMarkers(): void {
    const session = this.runSession;
    if (!session) {
      return;
    }
    for (const insertion of insertionsOn(this.currentMap.id)) {
      // A map's front door is not marked: it is where a raid on this map has
      // always started, and a caption over it would announce nothing.
      if (
        insertion.mapId !== this.currentMap.id ||
        insertion.id === session.plan?.insertion.id ||
        !isDropInPoint(insertion)
      ) {
        continue;
      }
      const x = insertion.position.x * TILE_SIZE;
      const y = insertion.position.y * TILE_SIZE;
      // A landing pad: four corner brackets, so the ground shows through and
      // the mark never reads as something to pick up.
      const pad = this.add.graphics().setDepth(atRow(MARKER_BAND, insertion.position.y));
      pad.fillStyle(DROP_IN_TINT, 1);
      for (const [cx, cy, dx, dy] of [
        [2, 2, 1, 1],
        [13, 2, -1, 1],
        [2, 13, 1, -1],
        [13, 13, -1, -1],
      ] as const) {
        pad.fillRect(x + Math.min(cx, cx + dx * 3), y + cy, 4, 1);
        pad.fillRect(x + cx, y + Math.min(cy, cy + dy * 3), 1, 4);
      }
      pad.fillRect(x + 7, y + 7, 2, 2);
      this.mapObjects.push(pad);
      const label = new WorldLabel(this, {
        subject: tileRect(insertion.position),
        text: dropInCaption(this.knownInsertionIds.has(insertion.id)),
        tone: LABEL_TONES.dropIn,
        depth: atRow(CAPTION_BAND, insertion.position.y),
        speech: { voice: 'name', tiles: [insertion.position] },
      });
      this.worldLabels.push(label);
      this.dropInLabels.set(insertion.id, label);
    }
  }

  /**
   * A drop-in point landed by is stood on as surely as one walked to, so it is
   * the player's from then on, quietly: the pit chose it, so there is no news to
   * say. Mission 2 lands at THE HERON HIDE (`Errand.landsAt`), and kept only
   * for that raid its light was gone from the pit after it, so every raid from
   * mission 3 on landed at MILL SQUARE (the mid-game look, 10 Dec 2026,
   * `docs/screens/landed-by/`).
   */
  private keepTheWayInLandedBy(): void {
    const insertion = this.runSession?.plan?.insertion;
    if (!insertion || !isDropInPoint(insertion) || this.knownInsertionIds.has(insertion.id)) {
      return;
    }
    this.knownInsertionIds.add(insertion.id);
    new SaveManager().recordReachedInsertion(insertion.id);
  }

  /**
   * Standing on a drop-in point is what unlocks it, for good and at once: it is
   * somewhere the player has been, not something they are carrying, so it does
   * not wait on extraction. Returns the line to say, as a pickup does, so a
   * landing on watched ground arrives in the same dialogue as the challenge.
   */
  private tryReachDropInAt(position: GridPosition): string | null {
    const session = this.runSession;
    const insertion = session ? insertionAt(this.currentMap.id, position) : undefined;
    if (
      !insertion ||
      insertion.id === session?.plan?.insertion.id ||
      this.knownInsertionIds.has(insertion.id)
    ) {
      return null;
    }
    this.knownInsertionIds.add(insertion.id);
    if (!new SaveManager().recordReachedInsertion(insertion.id)) {
      return null;
    }
    this.dropInLabels.get(insertion.id)?.setText(dropInCaption(true), LABEL_TONES.dropIn);
    // A place reached rather than a thing picked up, so it sounds like a
    // landmark and not like loot.
    audioManager.play('landmarkWorked');
    flashScreen(this.cameras.main, 120, [94, 234, 212]);
    return dropInReachedLine(insertion.label);
  }

  /**
   * Draws every roofed place on the map: its lid, above the figures, and the
   * veil that makes the floor under it dim.
   *
   * The lid is an ordinary tile layer of the map's own art (`interiors.ts`
   * says what it is made of, `buildMapLayers` paints it), and the only layer
   * in the game the scene ever hides. The veil sits over the ground and under
   * every figure - so in a cave the rock is dark and whoever is standing on it
   * is not, which is the whole of the dark here. It is never a lock: a cave you
   * needed an item to walk through would be the corridor this game refuses.
   */
  /**
   * The night's wash for this raid, by the hour it was deployed at - the hour
   * its clock chip says (`raidLight`) - or null by day and on a world seen
   * with no raid.
   */
  private nightWash(): HarbourWash | null {
    return this.runSession ? washFor(raidLight(this.runSession.plan)) : null;
  }

  /**
   * The wash a fight starting here is drawn under (`BattleSceneData.wash`):
   * the night's where the world is wearing it, none in a room laid beside the
   * map, where the night is outside (`RaidNightView.setOutdoors`).
   */
  private fightWash(): HarbourWash | null {
    return this.raidNight?.washing ? this.nightWash() : null;
  }

  /** How much of the raid's colour has gone, in sixteenths: what a hunter's look at you and a fight started here are painted with, each over its own picture. */
  private greyed(): number {
    return Math.round(colourGone(this.raidEnding) * 16);
  }

  /**
   * A raid at dusk or after dark wears THE HARBOUR's night (`world/raidNight.ts`):
   * its wash over the map's own art and under everything the raid says, and
   * the windows of the buildings lit over it. Made with the map, so a world rebuilt after a fight
   * or a door is night again at once.
   */
  private createNight(sheets: readonly Phaser.Tilemaps.Tileset[], wash: HarbourWash | null): void {
    this.raidNight = null;
    if (!wash) {
      return;
    }
    const file = fileMap(this.currentMap.id);
    // A file's outdoor buildings stand in its outdoors, wherever that lies in the grid.
    const outdoors = this.currentMap.areas?.find((area) => area.id === undefined)?.rect ?? { x: 0, y: 0 };
    this.raidNight = new RaidNightView(this, {
      wash,
      lightsOn: lightsAreOnFor(raidLight(this.runSession?.plan)),
      buildings: file ? litBuildings(file.file.buildings, outdoors) : [],
      detail: this.currentMap.layers.detail,
      sheets,
    });
    this.mapObjects.push(...this.raidNight.objects);
    this.raidNight.setOutdoors((this.currentArea()?.kind ?? 'outdoors') === 'outdoors');
  }

  private createInteriors(
    map: Phaser.Tilemaps.Tilemap,
    sheets: Phaser.Tilemaps.Tileset[],
    layers: MapLayers,
  ): void {
    this.roofLayers.clear();
    // Cleared before the early return, not after it: the scene instance is
    // reused for every raid (`resetStateFromPreviousRaid`), so a map with no
    // interior on it must not inherit the last raid's cave.
    this.currentInterior = interiorAt(this.currentMap.id, this.currentTile) ?? null;
    if (this.currentMap.interiors.length === 0) {
      return;
    }
    // Two layers for the whole map's lids - the hillside and what stands on it
    // - keyed per interior: a map with two caves on it lifts the pair for
    // whichever one the player is in, and two caves are never entered at once.
    // After dark each layer of the lid takes the night's wash a hair over its
    // own art, so a pixel of hillside under what stands on it is washed once.
    const wash = this.nightWash();
    const light = wash?.light ? wash : null;
    const lid = [
      ...this.createTileLayer(map, sheets, 'roofGround', layers.roofGround, ROOF_BAND, { light }),
      ...(wash && !light ? this.createTileLayer(map, sheets, 'roofGround-night', layers.roofGround, ROOF_BAND + NIGHT_WASH_OVER, { wash }) : []),
      ...this.createTileLayer(map, sheets, 'roof', layers.roof, ROOF_BAND + 0.01, { light }),
      ...(wash && !light ? this.createTileLayer(map, sheets, 'roof-night', layers.roof, ROOF_BAND + 0.01 + NIGHT_WASH_OVER, { wash }) : []),
    ];
    for (const interior of this.currentMap.interiors) {
      this.roofLayers.set(interior.id, lid);
      this.mapObjects.push(
        this.add
          .rectangle(
            interior.roof.x * TILE_SIZE,
            interior.roof.y * TILE_SIZE,
            interior.roof.width * TILE_SIZE,
            interior.roof.height * TILE_SIZE,
            0x0b1020,
            interior.dim,
          )
          .setOrigin(0, 0)
          .setDepth(INTERIOR_DIM_DEPTH),
      );
    }
    // The map is rebuilt after every battle and every warp, so a player who was
    // standing in a cave when a wild fight started comes back to a cave with
    // its lid still off - and without the quarter second of it lifting again.
    this.applyInteriorCover(false);
    this.createInteriorLabels();
  }

  /**
   * Lifts or lowers the lid over the place the player is in.
   *
   * `animated` is false when the world is being built - a roof that faded in
   * over a player already standing under it would be the hillside closing on
   * them - and true for a step, where the quarter second is the hill coming
   * off and is short enough that it never delays a move.
   */
  private applyInteriorCover(animated: boolean): void {
    for (const [id, layers] of this.roofLayers) {
      const inside = this.currentInterior?.id === id;
      const alpha = inside ? 0 : 1;
      if (!animated) {
        for (const layer of layers) {
          layer.setAlpha(alpha);
        }
        continue;
      }
      // Whatever the lid was doing, it stops: walking in and straight back out
      // otherwise leaves the tween that was lifting the hill fighting the one
      // putting it back, and the hill settles half drawn over the cave.
      this.tweens.killTweensOf(layers);
      this.tweens.add({ targets: layers, alpha, duration: INTERIOR_COVER_MS });
    }
  }

  /**
   * Notices a step in or out of a roofed place.
   *
   * Called on the tile the step *finished* on, because the lid is about what
   * the player is standing in rather than what they are walking towards - and
   * because a mouth is the first tile of the inside, the hill is already off by
   * the time they are under it.
   */
  private noteInterior(): void {
    const interior = interiorAt(this.currentMap.id, this.currentTile) ?? null;
    if (interior?.id === this.currentInterior?.id) {
      return;
    }
    this.currentInterior = interior;
    this.applyInteriorCover(true);
    audioManager.play(interior ? 'interiorEnter' : 'interiorLeave');
  }

  /** Whether the hunter can see the player from where it is standing. */
  private playerIsHidden(): boolean {
    // Inside a building with two doors out of it, the way the Delve's lid
    // hides you (`buildingInsides.ts`).
    if (
      hiddenInArea(
        this.currentMap.areas,
        this.currentTile,
        this.isHunterOnCurrentMap() ? this.hunterState.position : undefined,
      )
    ) {
      return true;
    }
    if (this.currentInterior === null) {
      return false;
    }
    const hunter = this.hunterState.position;
    if (!hunter || !this.isHunterOnCurrentMap()) {
      return true;
    }
    // A cave you are both standing in is not a hiding place.
    return interiorAt(this.currentMap.id, hunter)?.id !== this.currentInterior.id;
  }

  /**
   * Names each mouth of each roofed place.
   *
   * Without it a cave is invisible: the lid is the hillside's own art, so from
   * outside there is nothing to tell a mouth from a shadow in the rock. The
   * caption speaks within five steps like every other name (`captionReveal.ts`),
   * so it is a thing you find by walking up to the hill rather than a signpost
   * across the valley - and holding L still shows every one in view.
   */
  private createInteriorLabels(): void {
    // Captions are raid furniture, like every other one on the map: the world
    // is also built outside a raid (the title screen's backdrop, and a scene
    // created with no session in the suite) and nothing is being named then.
    if (!this.runSession) {
      return;
    }
    for (const interior of this.currentMap.interiors) {
      for (const mouth of interior.mouths) {
        // The subject is the mouth *and* the ground outside it, which is what
        // gives the caption somewhere to sit. A lid is drawn over the captions
        // exactly as a crown is, so every seat inside the hill is forbidden
        // ground (`lidsInView`); anchored on the mouth alone, the name of the
        // delve's quarry-side mouth had nowhere left and went undrawn.
        const outside = [
          { x: 1, y: 0 },
          { x: -1, y: 0 },
          { x: 0, y: 1 },
          { x: 0, y: -1 },
        ]
          .map((step) => ({ x: mouth.x + step.x, y: mouth.y + step.y }))
          .filter(
            (tile) =>
              !isInsideRect(interior.roof, tile) && this.collisionData[tile.y]?.[tile.x] === false,
          );
        const about = [mouth, ...outside];
        const left = Math.min(...about.map((tile) => tile.x));
        const right = Math.max(...about.map((tile) => tile.x));
        const top = Math.min(...about.map((tile) => tile.y));
        const bottom = Math.max(...about.map((tile) => tile.y));
        this.worldLabels.push(
          new WorldLabel(this, {
            subject: {
              x: left * TILE_SIZE,
              y: top * TILE_SIZE,
              width: (right - left + 1) * TILE_SIZE,
              height: (bottom - top + 1) * TILE_SIZE,
            },
            text: interior.label,
            tone: LABEL_TONES.interior,
            depth: atRow(CAPTION_BAND, mouth.y),
            speech: { voice: 'name', tiles: about },
          }),
        );
      }
    }
  }

  /**
   * One map layer, made as the 64-tile chunks of it that hold a tile
   * (`world/layerChunks.ts`): Phaser makes a Tile object for every cell of a
   * layer, drawn or not, and Greystone Vale's seven whole layers were 1.47
   * million of them - most of a raid's heap. The chunks share the layer's depth
   * and never overlap, so the picture is the same.
   */
  private createTileLayer(
    map: Phaser.Tilemaps.Tilemap,
    sheets: Phaser.Tilemaps.Tileset[],
    name: string,
    layer: TileLayer,
    depth: number,
    { streamed = false, wash = null, light = null }: { readonly streamed?: boolean; readonly wash?: HarbourWash | null; readonly light?: HarbourWash | null } = {},
  ): Phaser.Tilemaps.TilemapLayer[] {
    const chunks = new Map<string, { readonly x: number; readonly y: number; readonly layer: Phaser.Tilemaps.TilemapLayer }>();
    const make = (chunk: LayerChunk): Phaser.Tilemaps.TilemapLayer => {
      const created = map.createBlankLayer(
        `${name}@${chunk.x},${chunk.y}`,
        sheets,
        chunk.x * TILE_SIZE,
        chunk.y * TILE_SIZE,
        chunk.width,
        chunk.height,
      );
      if (!created) {
        throw new Error(`Tilemap layer '${name}' failed to initialize.`);
      }
      if (this.sharedTilesetIndex && created.gidMap) {
        created.gidMap = this.sharedTilesetIndex;
      } else {
        this.sharedTilesetIndex = created.gidMap ?? null;
      }
      created.putTilesAt(chunkTiles(layer.tiles, chunk), 0, 0);
      created.setDepth(depth);
      // Tints come off the catalogue rather than off a set of tile numbers held
      // here, because the two sheets need different ones: the classic set has no
      // water art and its hedge and its tall grass are one drawing.
      created.forEachTile((tile) => {
        const x = chunk.x + tile.x;
        const y = chunk.y + tile.y;
        const tint = layer.tints[y]?.[x] ?? -1;
        if (wash) {
          // A copy of the art filled with the night's colour, at the wash's
          // strength on the tile itself: the layer's own alpha is a lid's to
          // lift (`applyInteriorCover`).
          tile.tint = wash.colour;
          tile.tintFill = true;
          tile.alpha = wash.alpha;
        } else if (light) {
          // The evening is a light and no film, so the art is drawn in it and needs no copy of itself.
          tile.tint = tintInLight(tint >= 0 ? tint : 0xffffff, light);
        } else if (tint >= 0) {
          tile.tint = tint;
        }
        if (layer.flips[y]?.[x]) {
          tile.flipX = true;
        }
      });
      this.mapObjects.push(created);
      chunks.set(chunkKey(chunk.x, chunk.y), { x: chunk.x, y: chunk.y, layer: created });
      return created;
    };
    const made: Phaser.Tilemaps.TilemapLayer[] = [];
    for (const chunk of occupiedChunks(layer.tiles)) {
      if (streamed && this.chunkAnchor) {
        const anchor = this.chunkAnchor;
        this.chunkStream.add(chunk, () => this.children.moveBelow(make(chunk), anchor));
      } else {
        made.push(make(chunk));
      }
    }
    this.animatedLayers.push({
      // A chunk not made yet is off screen, where nothing moves.
      getTileAt: (x, y) => {
        const chunk = chunks.get(chunkKey(x, y));
        return chunk ? chunk.layer.getTileAt(x - chunk.x, y - chunk.y, true) : null;
      },
      still: layer.tiles,
    });
    return made;
  }

  /**
   * Makes the ground the camera is about to draw, before it draws it: all of
   * what is on screen, and one more layer's chunk of what is near, a frame at a
   * time (`world/chunkStream.ts`). Run as the scene renders rather than as it
   * updates, because a paused world, a cutscene and a warp are drawn too.
   */
  private streamGround(): void {
    if (this.chunkStream.waiting === 0) {
      return;
    }
    const camera = this.cameras.main;
    const width = camera.width / camera.zoom;
    const height = camera.height / camera.zoom;
    // Where the camera will be once it has followed the player this frame, as
    // well as where it was: a warp moves the player a long way at once.
    const focus = this.player ?? { x: this.currentTile.x * TILE_SIZE, y: this.currentTile.y * TILE_SIZE };
    const bounds = camera.getBounds?.();
    const clamp = (value: number, low: number, span: number) =>
      camera.useBounds && bounds ? Math.max(low, Math.min(value, low + span)) : value;
    const left = clamp(focus.x - width / 2, bounds?.x ?? 0, (bounds?.width ?? 0) - width);
    const top = clamp(focus.y - height / 2, bounds?.y ?? 0, (bounds?.height ?? 0) - height);
    const view = camera.worldView;
    const x0 = Math.min(left, view.width > 0 ? view.x : left);
    const y0 = Math.min(top, view.height > 0 ? view.y : top);
    const x1 = Math.max(left + width, view.width > 0 ? view.right : left + width);
    const y1 = Math.max(top + height, view.height > 0 ? view.bottom : top + height);
    const pad = 2;
    const seen: TileRect = {
      x: Math.floor(x0 / TILE_SIZE) - pad,
      y: Math.floor(y0 / TILE_SIZE) - pad,
      width: Math.ceil((x1 - x0) / TILE_SIZE) + pad * 2,
      height: Math.ceil((y1 - y0) / TILE_SIZE) + pad * 2,
    };
    const near: TileRect = {
      x: seen.x - LAYER_CHUNK_TILES,
      y: seen.y - LAYER_CHUNK_TILES,
      width: seen.width + LAYER_CHUNK_TILES * 2,
      height: seen.height + LAYER_CHUNK_TILES * 2,
    };
    if (this.chunkStream.pump(seen, near, GROUND_MADE_A_FRAME) > 0) {
      // The scene sorted its display list before this was asked; a layer made
      // now would otherwise be drawn out of its band for one frame.
      this.children.depthSort();
    }
  }

  /**
   * The sea, the surf and the flowers move as FireRed's do, on the one clock,
   * and with the browser's reduced motion set they hold still, as the harbour's
   * do. It costs the raid nothing: it is the world going on, like the townsfolk.
   */
  private animateGroundInView(deltaMs: number): void {
    if (this.reducedMotion) {
      return;
    }
    const view = this.cameras?.main?.worldView;
    if (!view) {
      return;
    }
    this.tileAnimator ??= new TileAnimator(this.animatedLayers);
    this.tileAnimator.advance(deltaMs, {
      x: Math.floor(view.x / TILE_SIZE) - 1,
      y: Math.floor(view.y / TILE_SIZE) - 1,
      width: Math.ceil(view.width / TILE_SIZE) + 3,
      height: Math.ceil(view.height / TILE_SIZE) + 3,
    });
  }

  /**
   * Somebody calling out as the player goes past (`world/villageCalls.ts`),
   * in the harbour's own bubble, over wherever they have got to on their beat -
   * but not by the ride home the compass has brought them to (`quietByTheRide`).
   */
  private advanceVillageCalls(deltaMs: number): void {
    const { x, y } = this.currentTile;
    const { mark } = this.raidWay();
    const wayHome = mark?.out ? { x: Math.floor(mark.target.x / TILE_SIZE), y: Math.floor(mark.target.y / TILE_SIZE) } : undefined;
    const callers = this.currentMap.entities
      .filter((entity) => entity.calls && this.npcSprites.has(entity.id) && !this.judgeTiming(entity) && !quietByTheRide(entity.position, wayHome))
      .map((entity) => {
        const sprite = this.npcSprites.get(entity.id) as Phaser.GameObjects.Sprite;
        const across = sprite.x / TILE_SIZE - x;
        const down = sprite.y / TILE_SIZE - y;
        return { id: entity.id, distance: Math.hypot(across, down), calls: this.racerCalls(entity) ?? entity.calls ?? [] };
      });
    this.villageCall = advanceCalls(this.villageCall, {
      deltaMs,
      nowMs: this.runSession?.manager.snapshot().elapsedMs ?? 0,
      frozen: this.streetHushed(),
      callers,
      random: Math.random,
      landing: this.landing,
    });
    this.seatVillageBubble();
    if (this.runSession && this.villageCall.said) {
      this.runSession.callsSaid = this.villageCall.said;
    }
  }

  /**
   * Whether something bigger than the street has the player. Nothing is called while
   * TEAM PLANET are on the screen: "Baskets! Good baskets!" was stood on the pair as they
   * ran off with the only look anybody gets at them (the newcomer of 22 Dec 2026, finding
   * 13). And the whole street goes quiet the moment a hunter has seen the player, and stays
   * so while they are after them or the clock is out: "Turnips! Get your turnips!" were the
   * biggest words on the screen as BLUE came for somebody for the first time ever (the
   * first ten minutes watched as one film, 22 Dec 2026).
   */
  private streetHushed(): boolean {
    return (
      this.isWarping || this.pendingHubTransition || this.trainerPrompt !== undefined || this.dialogBox.visible || this.landingBreathMs !== undefined || this.planetHasTheStage() || this.planetFishingInSight() || this.hermitHut?.playing === true || this.isHunted() || this.runSession?.manager.isEnraged === true
    );
  }

  /** Whether TEAM PLANET are running by, in sight or still talking (`world/planetSightingView.ts`): the street hushes for them. */
  private planetHasTheStage(): boolean {
    const view = this.cameras?.main?.worldView;
    return this.planetIsUpToSomething() || (view !== undefined && this.planet?.inSight(view) === true);
  }

  /** Whether the three of them are sat on the screen with the box open behind them: "It was THIS big." was stood on top of it. */
  private planetFishingInSight(): boolean {
    const [fishing, view] = [this.planetFishing?.waiting ? this.fishingHere() : undefined, this.cameras?.main?.worldView];
    return fishing !== undefined && view?.contains((fishing.cat.x + 0.5) * TILE_SIZE, (fishing.cat.y + 0.5) * TILE_SIZE) === true;
  }

  /** Whether they are doing or saying anything just now, and not only stood about in sight. */
  private planetIsUpToSomething(): boolean {
    return this.planetPass !== undefined || this.planetLaunch?.playing === true || this.planetBall?.playing === true || this.planetHole?.playing === true || this.planetTug?.playing === true || this.planetBounce?.playing === true || this.planetHat?.playing === true || this.planetFishing?.playing === true || this.planetCrows?.playing === true || this.planet?.talking === true;
  }

  /**
   * A find, in its box - a second later with TEAM PLANET in front of the player, so
   * what becomes of them is seen before it is read over: "You found the TACKLE
   * BOX!" typed across the big fish towing them off up the river, on a small phone
   * (a playtest, 22 Dec 2026).
   */
  private sayWhatWasFound(said: readonly string[]): void {
    this.dialogBox.showMessages([...said]);
    if (this.bringTheHouseDown()) {
      if (!this.reducedMotion) {
        // Seen to come down, and then read about.
        this.dialogBox.comeInAfter(DOWN_AT_MS);
      }
      return;
    }
    if (this.missTheTackleBox()) {
      // Watched to the end by whoever is watching, and read at once by whoever is not.
      this.dialogBox.comeInAfter(THEY_ARE_OFF_MS, THEIRS_FIRST_MS);
      return;
    }
    const view = this.cameras?.main?.worldView;
    if (this.planetHasTheStage() || (view && this.planetFigures().some(({ x, y }) => view.contains(x, y)))) {
      this.dialogBox.comeInAfter(THEIRS_FIRST_MS);
    }
  }

  /** Whether TEAM PLANET are somewhere near, seen or not: over what they took, or in the way of it. Whoever listens knows it first. */
  private planetIsAbout(): boolean {
    const session = this.runSession;
    if (this.planetHasTheStage()) {
      return true;
    }
    if (!session || session.planetSeen) {
      return false;
    }
    const pair = this.standoffHere();
    const at = pair ? (this.defeatedTrainerIds.has(pair.trainer.id) ? undefined : pair.position) : this.planet && this.guidedMissionThing()?.position;
    return at !== undefined && at !== null && Math.abs(at.x - this.currentTile.x) + Math.abs(at.y - this.currentTile.y) <= PLANET_HEARD_FROM;
  }

  /** TEAM PLANET as they are drawn now, over what they took or running by with it: they are in no other list of who is about. */
  private planetFigures(): readonly (Phaser.GameObjects.Sprite | Phaser.GameObjects.Image)[] {
    const cat = this.planetCat && !this.planetCat.gone ? [this.planetCat.sprite] : [];
    return [...(this.planet?.sprites ?? []), ...(this.planetPass?.view.sprites ?? []), ...(this.planetLaunch?.sprites ?? []), ...(this.planetBall?.sprites ?? []), ...(this.planetHole?.sprites ?? []), ...(this.planetGranny?.sprites ?? []), ...(this.planetTug?.sprites ?? []), ...(this.planetNet?.sprites ?? []), ...(this.planetBounce?.sprites ?? []), ...(this.planetHat?.sprites ?? []), ...(this.planetFishing?.sprites ?? []), ...(this.planetCrows?.sprites ?? []), ...cat];
  }

  /**
   * The call being said, in its bubble over the speaker - seated again when
   * the view moves without the world stepping: a side panel leans the paused
   * world aside, and a bubble seated before it went was carried to the edge
   * of the screen and cut by it.
   */
  private seatVillageBubble(): void {
    const saying = this.villageCall.saying;
    const sprite = saying && this.npcSprites.get(saying.id);
    if (!saying || !sprite) {
      this.villageBubble?.destroy();
      this.villageBubble = null;
      return;
    }
    this.villageBubble ??= new SpeechBubble(this, RAID_SPEECH_DEPTH);
    this.villageBubble.say(saying.words);
    const bounds = sprite.getBounds();
    const tip = Math.round(bounds.top) + CALL_BUBBLE_DROP;
    // Slid clear of the player - writing never covers a person, least of all
    // the one being called to - and of every sign: the Heron Man stands under
    // the notice at the end of the boards, and his "Hush" was seated over the
    // very post a player has walked there to read (playtest, 14 Nov 2026).
    // And on the screen: a townsperson near its edge had their bubble centred
    // over them and cut by it, "Wait for me!" with no left side (visual hunt,
    // 5 Dec 2026). The screen's sides are walls it slides along clear of.
    const view = this.cameras?.main?.worldView;
    // And clear of everybody else standing about: "Pip! Wait for me!" was
    // seated over the townsperson up and to the left of its speaker, at night
    // in the square (the 10 Dec playtest, fault 8). Slid along, it clears them
    // and stays over its speaker; lifted over them, it hangs off nobody, and
    // goes unsaid as one lifted over a name does.
    const clearOf = [...this.callKeepsClear(), ...this.othersAbout(saying.id), ...(view ? offScreenSides(view) : [])];
    // A world handed in without its constructor (a test's) has no captions seated.
    const keepsOff = [...clearOf, ...(this.seatedCaptions ?? [])];
    const feet = Math.round(bounds.bottom);
    // Said big on a phone it needs three times the room, and lifted over the
    // player it was said by nobody: there it hangs under its speaker instead,
    // stays the way up it is while it fits, and goes unsaid where neither does.
    const eitherWay = speaksBig(this.scale?.zoom);
    const under = (bubble: SpeechBubble): BubbleBox | null => {
      const box = bubble.placeUnder(bounds.centerX, feet, null, keepsOff);
      return box.y === feet ? box : null;
    };
    const hanging = eitherWay && this.villageBubble.hangs ? under(this.villageBubble) : null;
    const over = hanging ? null : this.villageBubble.place(bounds.centerX, tip, null, keepsOff);
    const lifted = over !== null && over.y + over.height - 1 < tip;
    const placed = hanging ?? (eitherWay && lifted ? under(this.villageBubble) : over);
    // And clear of the names on the screen, which are what LOOK is held to
    // read: "Daylight robbery." stood over the M of MILLBROOK CENTER (the
    // cynic's menu teardown, 28 Nov 2026, row 6). A bubble slid aside is still
    // the speaker's; one lifted over a name to clear it hangs off nobody, so
    // that line goes unsaid and the next caller has their turn. So does one
    // lifted over what is pinned on the screen: a search panel over the
    // speaker had "Baskets! Good baskets!" stood on its top edge, its tail on
    // the panel and its speaker under it (the phone hunt, 7 Dec 2026, MEOWTH'S
    // HOARD sideways). Only the player and the signs lift a bubble and leave
    // it its speaker's.
    const own = [...this.captionPlayer(), ...this.signRects(), ...(view ? offScreenSides(view) : [])];
    const free = bubbleSeat(bounds.centerX, tip, this.villageBubble.width, this.villageBubble.height, null, own);
    // A bubble that would not fit on the screen beside its speaker - one at the
    // very edge, or lifted off its top - is a line half said: it goes unsaid.
    const offScreen = placed !== null && view !== undefined && !wholeOnScreen(placed, view);
    if (placed === null || offScreen || (placed === over && placed.y + placed.height - 1 < free.tipY)) {
      this.villageBubble.destroy();
      this.villageBubble = null;
      this.villageCall = unsaid(this.villageCall);
    }
  }

  /**
   * What is pinned over the world on the screen, in screen pixels: the raid's
   * chips, the FEEDBACK tab over the right edge (`feedbackTabCover.ts`) and an
   * open search panel - a caption or a bubble half under any of them is half a
   * one.
   */
  private screenFurniture(): Rect[] {
    const tab = feedbackTabOverGame(this.game?.canvas, this.scale?.gameSize);
    const searching = this.searchPanel?.occupied ? [this.searchPanel.occupied] : [];
    const oak = this.oakCall?.covers;
    return [...(tab ? [tab] : []), ...(this.raidHud?.occupied ?? []), ...(oak ? [oak] : []), ...searching];
  }

  /**
   * What a call's bubble may not cover: the player, the signs on the map, and
   * what is pinned over the world on the screen - a bubble slid under the
   * objective read "ce hat, eh?", and one under a cache's search panel
   * "Not fai" (fresh-player playtest, 2 Dec 2026). The captions on the screen
   * are kept clear of as well, but by their own rule (`advanceVillageCalls`).
   */
  private callKeepsClear(): Rect[] {
    const view = this.cameras.main.worldView;
    const pinned = this.screenFurniture().map((chip) => screenRectOnWorld(chip, view, this.cameras.main.zoom ?? 1));
    return [...this.captionPlayer(), ...this.signRects(), ...pinned];
  }

  /** Every figure in sight but the one speaking - the townsfolk, the trainers and the partner - as each is drawn. */
  private othersAbout(speakerId: string): Rect[] {
    const figures: Rect[] = [];
    for (const id of this.npcAppearances.keys()) {
      const sprite = id === speakerId ? undefined : this.npcSprites.get(id);
      if (sprite?.visible) {
        // Its drawn part, hair to soles, as `figureRect` measures the player:
        // the frame's clear pixels over a head are room a bubble may use.
        figures.push({ x: sprite.x, y: sprite.y + CHARACTER_HEAD_PIXEL_Y, width: TILE_SIZE, height: FIGURE_HEIGHT });
      }
    }
    const partner = this.partner?.standingTile();
    return partner ? [...figures, figureRect(partner)] : figures;
  }

  /** Every sign standing on this map, a tile each. */
  private signRects(): Rect[] {
    return this.currentMap.entities.filter((entity) => entity.kind === 'sign').map((entity) => tileRect(entity.position));
  }

  /**
   * Water lapping, within a few steps of it: the sound the harbour's quay has,
   * less often, because a raid has other things to listen for.
   */
  private listenToTheWater(deltaMs: number): void {
    if (this.dialogBox.visible || this.isWarping || !this.runSession) {
      return;
    }
    this.untilWaterMs -= deltaMs;
    if (this.untilWaterMs > 0) {
      return;
    }
    this.untilWaterMs = WATER_EVERY_MS + Math.random() * WATER_EVERY_MS;
    const { x, y } = this.currentTile;
    const terrain = this.currentMap.terrain;
    for (let dy = -WATER_EARSHOT; dy <= WATER_EARSHOT; dy += 1) {
      for (let dx = -WATER_EARSHOT; dx <= WATER_EARSHOT; dx += 1) {
        if (Math.abs(dx) + Math.abs(dy) <= WATER_EARSHOT && terrain[y + dy]?.[x + dx] === 'water') {
          audioManager.play('waveLap');
          return;
        }
      }
    }
  }

  /**
   * A bird over a raid map by day: the harbour's, FireRed's own Fly bird, across
   * a screen of the country rather than across the map. Never in a place with a
   * roof, on a night raid, or with reduced motion set.
   */
  /**
   * This raid's omen (`world/omens.ts`): once its moment on the raid's clock
   * has come and the player is out of doors on the map they landed on, the
   * bird's cry and its shadow across the screen, flying for its roost. Seen
   * once: the session keeps that, because the world is rebuilt after a fight,
   * and Oak's wireless says which way it went from then on.
   */
  private updateOmen(deltaMs: number): void {
    const session = this.runSession;
    const omen = session?.plan?.omen;
    if (!session || !omen) {
      return;
    }
    if (this.omenFlight) {
      this.omenFlight.ms += deltaMs;
      const at = omenShadowAt(this.omenFlight.ms, this.omenFlight.width, this.omenFlight.height, this.omenFlight.heading);
      if (!at) {
        this.omenFlight.shadow?.destroy();
        this.omenFlight = null;
        return;
      }
      this.omenFlight.shadow?.setPosition(this.omenFlight.origin.x + at.x, this.omenFlight.origin.y + at.y);
      return;
    }
    if (
      session.omenSeen ||
      session.plan?.insertion.mapId !== this.currentMap.id ||
      (this.currentArea()?.kind ?? 'outdoors') !== 'outdoors' ||
      session.manager.snapshot().elapsedMs < omen.atMs
    ) {
      return;
    }
    session.omenSeen = true;
    const dexId = getSpeciesById(omen.speciesId)?.dexId;
    if (dexId !== undefined) {
      audioManager.play('cry', { species: dexId });
    }
    // A scene under test has no textures; a player who asked for less motion hears it and is told.
    const key = dexId === undefined ? undefined : pokemonTextureKey('front', dexId);
    if (this.reducedMotion || key === undefined || !this.textures?.exists?.(key)) {
      return;
    }
    const roost = omenRoost(this.currentMap.id, omen.speciesId) ?? this.currentTile;
    const view = this.cameras.main.worldView;
    const shadow = this.add
      .image(view.x, view.y, key)
      .setOrigin(0.5, 0.5)
      .setScale(OMEN_SHADOW_SCALE)
      .setTintFill(0x000000)
      .setAlpha(0.3)
      // On the ground with the other marks, under everybody and under the trees,
      // as the vale's own bird's shadow is: it is a shadow, and the bird is too high to see.
      .setDepth(MARKER_BAND + 0.06)
      .setVisible(false);
    this.mapObjects.push(shadow);
    this.omenFlight = {
      ms: 0,
      width: view.width,
      height: view.height,
      origin: { x: view.x, y: view.y },
      heading: { x: roost.x - this.currentTile.x, y: roost.y - this.currentTile.y },
      shadow,
    };
    const first = omenShadowAt(0, view.width, view.height, this.omenFlight.heading);
    if (first) {
      shadow.setPosition(view.x + first.x, view.y + first.y).setVisible(true);
    }
  }

  /**
   * Ground a fight starts on, shaded as one stretch: a trainer's watch, and a
   * guard's reach (`world/guards.ts`), which are the same promise - step here
   * and you are fought - so they are drawn the same.
   */
  private paintWatchShading(watched: readonly GridPosition[]): void {
    // Each tile a picture painted once and shared by every tile that looks the
    // same (`world/groundMarks.ts`): drawn as a Graphics a pixel at a time, the
    // vale's lanes were 21,000 rects drawn again every frame.
    const inWatch = new Set(watched.map((tile) => `${tile.x},${tile.y}`));
    for (const tile of watched) {
      this.layGroundMark(watchTileMark(tile, inWatch), tile, WATCH_SHADING_DEPTH);
    }
  }

  /** A mark painted on the ground, one tile of it, as its own picture. */
  private layGroundMark(mark: GroundMark, tile: GridPosition, depth: number): void {
    ensureTexture(this, mark.key, mark.paint);
    this.mapObjects.push(this.add.image(tile.x * TILE_SIZE, tile.y * TILE_SIZE, mark.key).setOrigin(0, 0).setDepth(depth));
  }

  /** A guard's reach, shaded as a trainer's watch is, while it stands. */
  private createGuardReaches(): void {
    for (const guard of this.guardsHere()) {
      // Its own tile too, so the ground it holds is one square and not a ring
      // drawn round it.
      const reach = [guard.position, ...guardReach(guard.position, (tile: GridPosition) => this.guardGroundBlocked(tile))];
      this.paintWatchShading(reach);
    }
  }

  /**
   * Rain over a place that rains, out of doors: the Coast never stops, and the
   * corner chip saying RAIN was all that showed it (the gyms playtest of 14 Nov
   * 2026). A roof keeps it off, so a room in a wet district is dry.
   */
  private updateRain(deltaMs: number): void {
    const raining =
      this.currentWeather() === WeatherId.Rain &&
      this.currentInterior === null &&
      (this.currentArea()?.kind ?? 'outdoors') === 'outdoors';
    if (!raining && !this.rain) {
      return;
    }
    this.rain ??= new RainOverlay(this, RAIN_DEPTH);
    this.rain.update(deltaMs, raining, { x: 0, y: 0, width: this.scale.width, height: this.scale.height });
  }

  /**
   * A far place's own air, and its name the first time ever: once the player is
   * standing in it, off the boat and with nobody talking to them.
   */
  private updateFarAir(deltaMs: number): void {
    const tile = `${this.currentTile.x},${this.currentTile.y}`;
    if (tile !== this.farTile) {
      this.farTile = tile;
      this.comeToAFarPlace();
    }
    const here = this.farHere;
    if (here && FAR_AIR) {
      this.farAir ??= new FarAir(this, this.reducedMotion, this.arrivedFromBattle ? 1 : 0);
    }
    if (here && this.farIsNew && this.farAir && !this.voyaging && !this.dialogBox.visible) {
      this.farIsNew = false;
      new SaveManager().sawMoment(here, 1);
      this.farAir.firstSightOf(here, this.raidHud?.instruments ?? []);
    }
    this.farAir?.update(deltaMs, here);
  }

  /** Which far place this tile is under the sky of, and whether it is new to this save. */
  private comeToAFarPlace(): void {
    const outdoors = this.currentInterior === null && (this.currentArea()?.kind ?? 'outdoors') === 'outdoors';
    const here = outdoors ? farPlaceAt(this.currentMap.id, this.currentTile) : null;
    if (here === this.farHere) {
      return;
    }
    this.farHere = here;
    this.farIsNew = here !== null && FIRST_SIGHT && FAR_AIR && !new SaveManager().load()?.raidProgress.momentsSeen?.[here];
  }

  private updateBird(deltaMs: number): void {
    if (this.reducedMotion || !this.runSession || this.runSession.plan?.night) {
      return;
    }
    // A scene under test has no textures, and a world seen with no raid has no bird.
    if (!this.bird && this.textures?.exists?.(HARBOUR_BIRD_TEXTURE)) {
      this.bird = new HarbourBird(
        this,
        { width: this.scale.width, height: this.scale.height },
        () => ({ x: this.cameras.main.worldView.x, y: this.cameras.main.worldView.y }),
        RAID_BIRD_CROSSING_MS,
        () => this.birdKeepsOff(),
      );
    }
    if ((this.currentArea()?.kind ?? 'outdoors') === 'outdoors') {
      this.bird?.update(deltaMs);
    }
  }

  /**
   * Whether the bird waits. It is only a bird, and it flew right through the second the
   * MEDICINE BAG is held up (22 Dec 2026): so none sets off that could still be in the air
   * as the player gets to what the raid is out for, nor until the hunter that brings has
   * come, nor over anything the street hushes for, nor in the last minute.
   */
  private birdKeepsOff(): boolean {
    const session = this.runSession;
    const thing = this.guidedMissionThing()?.position;
    return (
      this.streetHushed() ||
      this.inTheLastMinute() ||
      (session?.liftHeard === true && session.liftChaseCome !== true) ||
      (thing !== undefined && Math.abs(thing.x - this.currentTile.x) + Math.abs(thing.y - this.currentTile.y) <= RAID_BIRD_CROSSING_MS / STEP_DURATION_MS)
    );
  }

  /** Light out of a bag with something rare in it: a leak while it is being searched for, a beam as it comes to light. */
  private updateRareLight(deltaMs: number): void {
    if (!RARE_LIGHT || this.reducedMotion || !this.runSession || !this.textures?.createCanvas) {
      return;
    }
    if (this.rareRisen) {
      this.rareRisen.ms += deltaMs;
      const now = lightRisen(this.rareRisen.ms, this.rareRisen.tier);
      if (now) {
        this.drawRareLight(now, this.rareRisen.tier, this.rareRisen.at, this.rareRisen.itemId);
        return;
      }
      this.rareRisen = null;
      this.rareLight?.out();
    }
    const { search } = this;
    const near = search?.kind === 'cache' ? rareBeingSearched(this.searchStateOf(search.poi), search.pieces) : null;
    if (near && search?.kind === 'cache') {
      const now = lightLeaking(near.share);
      if (now.beam && !this.rareLeaking) {
        this.rareLeaking = true;
        audioManager.play('rareLeak');
      }
      this.drawRareLight(now, near.tier, search.poi.position, search.pieces[0].itemId);
    } else if (this.rareLeaking) {
      // Walked away from with the lid still shut: it goes out.
      this.rareLeaking = false;
      this.rareLight?.out();
    }
  }

  private drawRareLight(now: LightNow, tier: RareTier, at: GridPosition, itemId: ItemId): void {
    this.rareLight ??= new RareLight(this);
    this.rareLight.draw(now, tier, (at.x + 0.5) * TILE_SIZE, at.y * TILE_SIZE + TILE_SIZE - 4, itemId);
  }

  /** The small birds near the screen and the dust behind the player: scenery, and none of it on a tile. */
  private updateLivingGround(deltaMs: number): void {
    this.livingMs += deltaMs;
    this.stoodMs = this.targetTile ? 0 : this.stoodMs + deltaMs;
    this.heelPuffs?.update(this.livingMs);
    const { plan } = this.runSession ?? {};
    // A scene under test draws nothing, and small birds are asleep at night.
    if (!FLOCKS || !plan || plan.night || !this.textures?.createCanvas || (this.currentArea()?.kind ?? 'outdoors') !== 'outdoors') {
      return;
    }
    this.flocks ??= new Flocks(this, plan.seed, (tile) => this.isBirdGround(tile));
    const wentUp = this.flocks.update(this.livingMs, this.cameras.main.worldView, [this.currentTile, ...this.huntersOnTheMap()], this.reducedMotion);
    if (wentUp) {
      audioManager.play('flockUp');
    }
  }

  /** Whether a few small birds could stand about here: open dry ground all round, and nobody and nothing on it. */
  private isBirdGround(tile: GridPosition): boolean {
    const { terrain, entities, pois, loot } = this.currentMap;
    for (let y = tile.y - 1; y <= tile.y + 1; y += 1) {
      for (let x = tile.x - 1; x <= tile.x + 1; x += 1) {
        const ground = terrain[y]?.[x];
        if (!ground || !BIRD_GROUND.has(ground) || this.isBlocked({ x, y })) {
          return false;
        }
      }
    }
    const nearby = ({ position }: { readonly position: GridPosition }): boolean => Math.abs(position.x - tile.x) <= 1 && Math.abs(position.y - tile.y) <= 1;
    return !entities.some(nearby) && !pois.some(nearby) && !loot.some(nearby) && !this.figureCoveredAt(tile);
  }

  /** A step beginning: far enough into a run, the player's heels and their partner's kick a little of the ground up. */
  private kickHeels(target: GridPosition): void {
    this.runOfSteps = this.stoodMs > RUN_LAPSES_MS ? 1 : this.runOfSteps + 1;
    this.setOffAfterMs = this.stoodMs;
    this.stoodMs = 0;
    if (!HEEL_PUFFS || this.reducedMotion || this.runOfSteps < RUNNING_STEPS || !this.runSession || !this.textures?.createCanvas) {
      return;
    }
    this.kickGround(this.currentTile, target);
    const partner = this.partner?.standingTile();
    if (partner) {
      this.kickGround(partner, this.currentTile);
    }
  }

  /** The ground at `from` kicked up by somebody off it to `to`, if there is anything loose on it. */
  private kickGround(from: GridPosition, to: GridPosition): void {
    const { x, y } = from;
    const { layers, terrain, tileset } = this.currentMap;
    const ground = terrain[y]?.[x];
    // Tall grass has its own way of being run through (`drawWading`), and dust would lie over the blades.
    if (!ground || !LOOSE_GROUND.has(ground) || (WADING && isTallGrassInMap(this.currentMap, from))) {
      return;
    }
    const tile = [layers.overlay, layers.ground].map((layer) => layer.tiles[y]?.[x] ?? -1).find((each) => each >= 0) ?? -1;
    this.heelPuffs ??= new HeelPuffs(this, tileset.sources);
    this.heelPuffs.kick(this.livingMs, this.runOfSteps, (x + 0.5) * TILE_SIZE, (y + 1) * TILE_SIZE - 3, { x: Math.sign(to.x - x), y: Math.sign(to.y - y) }, tile);
  }

  /** Tall grass over the legs of whoever is in it: the player, their partner and any hunter near. */
  private drawWading(): void {
    // A scene under test draws nothing.
    if (!WADING || this.reducedMotion || !this.textures?.createCanvas) {
      return;
    }
    const { layers, tileset } = this.currentMap;
    this.wading ??= new Wading(
      this,
      tileset.sources,
      (tile) => (isTallGrassInMap(this.currentMap, tile) ? (layers.ground.tiles[tile.y]?.[tile.x] ?? null) : null),
      resolveTile(tileset.materials.grass, 'fill'),
    );
    const near = (tile: GridPosition): boolean => Math.abs(tile.x - this.currentTile.x) <= 16 && Math.abs(tile.y - this.currentTile.y) <= 12;
    this.wading.update(this.time.now, [
      ...(this.player.visible ? [this.currentTile, ...(this.targetTile ? [this.targetTile] : [])] : []),
      ...(this.partner?.underfoot() ?? []),
      ...this.huntersOnTheMap().filter(near),
    ]);
  }

  private createExtractionPoints(): void {
    if (!this.runSession) {
      return;
    }

    for (const point of this.extractionPointsForCurrentMap()) {
      const isOpen = this.isExtractionOpen(point);
      // A ride waiting for its exit to open is on the ground with the other
      // marks, under everybody. Once open it is drawn where a prize's gleam is,
      // over the canopy: exits stand in pockets of wood, and a tree's tip
      // hanging over the way out hid the ride that says it is one.
      const rideOn = rideOnMap(this.currentMap, point.position);
      const row = Math.max(rideOn.at.y, point.position.y);
      const ride = new ExitVehicleSprite(this, rideOn, {
        open: isOpen,
        depth: { waiting: atRow(MARKER_BAND, row), open: overTheTrees(row) },
        coming: (this.runSession.ridesComing ?? []).includes(rideKey(point)),
      });
      const barrier = this.exitBarrier(point, isOpen);
      ride.setVisible(barrier === undefined);
      // The beacon stands on the landing, which is the one exit the player is
      // guaranteed to be standing on when it is first drawn, so its caption is
      // seated around a marked figure instead of lying across their head and chevron.
      // Any other is seated round its ride as well as its tile: a boat lies out
      // on the water, and a caption over the tile alone would sit on the hull.
      const label = new WorldLabel(this, {
        subject:
          point.label === BEACON_EXIT_LABEL
            ? landingRect(point.position)
            : unionRect(tileRect(point.position), ride.rect),
        text: extractionCaption(point, isOpen, this.runSession.manager.snapshot().elapsedMs, this.missionRideWaitsFor()),
        tone: isOpen ? LABEL_TONES.exitOpen : LABEL_TONES.exitShut,
        depth: atRow(CAPTION_BAND, point.position.y),
        // The one caption that speaks for itself without being walked up to,
        // and only while it is open and the clock has gone red.
        speech: { voice: 'exit', tiles: [point.position], open: isOpen },
      });
      this.mapObjects.push(...ride.objects, ...(barrier ? [barrier] : []));
      this.worldLabels.push(label);
      this.extractionMarkers.push({ point, ride, barrier, label });
    }
  }


  /**
   * The portal's cloud over what no mission home has lifted (`world/raidCloud.ts`),
   * painted a piece a frame from where the player stands.
   */
  private createRaidCloud(): void {
    this.raidCloudView?.destroy();
    this.raidCloudView = null;
    const clouded = this.runSession?.plan?.clouded ?? [];
    const file = fileMap(this.currentMap.id);
    // Anything standing up at the cloud's edge - solid, or a crown a figure walks behind - goes under it whole.
    const { collision, layers } = this.currentMap;
    const tall = (tx: number, ty: number): boolean =>
      collision[ty]?.[tx] === true || (layers.canopy.tiles[ty]?.[tx] ?? -1) >= 0 || (layers.brim.tiles[ty]?.[tx] ?? -1) >= 0;
    const cloud = file ? raidCloud({ width: file.file.width, height: file.file.height }, file.districts, clouded, tall) : null;
    if (cloud) {
      this.raidCloudView = new RaidCloudView(this, cloud, clouded.join('+'), this.currentTile, this.nightWash());
    }
  }

  private createEntities(): void {
    this.createRaidCloud();
    const progress = new SaveManager().load()?.raidProgress;
    this.guardHoardsBanked = new Set(progress?.guardHoardsBanked ?? []);
    this.landing = progress ? raidsDeployed(progress) : 0;
    this.createSwitchPlates();
    this.createLoot();
    this.createPlanetSighting();
    this.createShimmer();
    this.createPois();
    this.createContractMarkers();

    this.createLedgeLabels();
    this.idleFigures = [...createIdleFigures(this.currentMap.entities, Math.random), ...this.pursuerFromTheFight()];
    for (const entity of this.currentMap.entities) {
      if (this.wasMet(entity) || this.racerAway(entity) || this.inTheBath(entity)) {
        continue;
      }
      if (entity.kind === 'sign') {
        this.createSign(entity);
        continue;
      }

      if (entity.pokemon) {
        this.createPokemonFigure(
          entity.id,
          entity.position,
          entity.pokemon,
          this.isAsleep(entity),
          this.otherColours(entity),
          this.standsShiny(entity),
        );
        this.laySnorlaxDown(entity);
        if (this.isAloft(entity)) {
          this.npcSprites.get(entity.id)?.setVisible(false);
          this.birdsAloft = [...(this.birdsAloft ?? []), entity];
        }
        continue;
      }
      if (entity.berry) {
        this.createBerryTree(entity.id, entity.position, entity.berry);
        continue;
      }
      if (entity.boulder) {
        this.createBoulder(entity.id, this.boulderAt(entity));
        continue;
      }
      if (entity.barrier) {
        if (!this.barrierIsOpen(entity.barrier.id)) {
          this.createBarrier(entity.id, entity.position, entity.barrier.top, entity.barrier.cell);
        }
        continue;
      }
      // A local wears nothing that says so: finding the one whose tale fills in
      // the map, by chatting to everybody, is the reward (Olly, 1 Dec 2026).
      this.createFigure(entity.id, entity.position, entity.facing, 'npc', entity.design);
    }

    for (const encounter of this.trainersForCurrentMap()) {
      this.createFigure(
        encounter.trainer.id,
        encounter.position,
        encounter.facing,
        'trainer',
        encounter.design,
      );
      if (encounter.alongside) {
        this.createFigure(alongsideId(encounter.trainer.id), encounter.alongside.position, encounter.alongside.facing ?? encounter.facing, 'trainer', encounter.alongside.design);
      }
      this.createTrainerWatch(encounter);
      if (encounter.bossId === undefined && this.trainerBagGlints(encounter)) {
        this.createTrainerGlint(encounter);
      }
    }
    this.createSoreLoser();
    this.createStandoff();
    this.createPlanetHole();
    this.createPlanetFishing();
    this.createPlanetScarecrows();
    this.createPlanetBounce();
    this.createPlanetHat();
    this.createHermitHut();
    this.createGuardReaches();

    this.createHunterSprite();
    this.createRaceFigures();
  }

  /**
   * Draws what a watching trainer costs, before the player is inside it.
   *
   * Every figure on the map is the same sprite in a different tint, so a facing
   * alone cannot say "this one will fight you and these tiles are where". The
   * watched ground is shaded and the trainer is captioned, which is the same
   * treatment the map already gives an exit or a cache - the point of all three
   * is that the player decides with the price on screen rather than after it.
   */
  private createTrainerWatch(encounter: RunTrainerEncounter): void {
    const watched = trainerSightTiles(encounter, (tile) => this.isSightBlocked(tile));
    if (watched.length === 0) {
      return;
    }

    const drawn = this.mapObjects.length;
    this.paintWatchShading(watched);
    if (isPlanetStandoff(encounter)) {
      // The one watch that can be let go of with nobody beaten (`tendStandoff`).
      this.standoffWatch = { shading: this.mapObjects.slice(drawn), caption: this.worldLabels.length };
    }
    this.watchedGround.push(...watched.map(tileRect));

    // The caption hangs on the trainer's blind side, so it never covers the
    // shaded ground it is there to explain.
    const placement = encounter.facing === 'up' ? 'below' : 'above';
    this.worldLabels.push(
      new WorldLabel(this, {
        subject: figureRect(encounter.position),
        // The third line is the price the shading cannot show: this fight has no
        // exit, and the player has to know that before the step into the lane,
        // not from inside the battle.
        text: trainerWatchCaption(this.namedOnSight(encounter), encounter.facing),
        tone: LABEL_TONES.watch,
        depth: atRow(CAPTION_BAND, encounter.position.y),
        placement,
        // The one caption that is a price rather than a name. It is seated
        // before the gate its keeper stands at and the exit beside that, and it
        // is the one caption nobody has to walk up to: a step into the shading
        // is decided from wherever the shading can be seen.
        speech: { voice: 'warning', tiles: [encounter.position, ...watched] },
      }),
    );
  }

  /**
   * The sandbags of a road won this raid, still standing as far as the player
   * has seen: the road is open under them, and they go when it is come to.
   */
  private standWonDoors(): void {
    const session = this.runSession;
    if (!WAY_OPENS || this.reducedMotion || !session || !this.textures) {
      return;
    }
    const won = [...this.bossesBeatenThisRaid(), ...this.roomDoors()];
    const open = this.openedDoorKeys();
    for (const gate of gatesForMap(this.currentMap.id)) {
      if (gate.bossId !== undefined && won.includes(gate.bossId) && isGateOpen(gate, open) && !session.waysSeenToOpen?.includes(gate.id)) {
        (this.waysOpening ??= new WaysOpening(this, this.currentMap.tileset)).stand(gate);
      }
    }
  }

  /** Whether this is SNORLAX in his glade: asleep with a flute in the pack or without one, as only playing it wakes him. */
  private isSnorlaxAsleep(entity: WorldEntity): boolean {
    return SNORLAX_SLEEPS && entity.pokemon === 'snorlax' && (this.isAsleep(entity) || this.openSecret(entity.secret)?.reward?.kind === 'meet');
  }

  private laySnorlaxDown(entity: WorldEntity): void {
    const figure = this.npcSprites.get(entity.id);
    if (figure && this.isSnorlaxAsleep(entity)) {
      this.snorlax?.destroy();
      this.snorlax = new SnorlaxSleeps(this, figure, entity.position, this.reducedMotion);
    }
  }

  /** The flute has been played to him: he cries as he comes down on his feet, and whoever is at heel knows about it. */
  private playToSnorlax({ position }: WorldEntity, cry: number | undefined): void {
    let hasCried = false;
    this.snorlax?.wakes({
      facing: OPPOSITE_DIRECTION[this.facing],
      from: { x: this.player.x + TILE_SIZE / 2, y: this.player.y + this.headDrop() },
      crowns: this.crownsRound(position),
      bystanders: this.everybodyRound(position),
      stomped: ({ shakes }) => {
        audioManager.play('landThud');
        if (!this.reducedMotion) {
          this.cameras.main.shake(220, shakes);
        }
        if (hasCried) {
          return;
        }
        hasCried = true;
        if (cry !== undefined) {
          audioManager.play('cry', { species: cry });
        }
        this.partner?.showBubble('exclaim');
      },
    });
  }

  /** Everybody near enough to a tile to be thrown in the air from it, the player and whoever is at heel among them. */
  private everybodyRound({ x, y }: GridPosition): readonly Bystander[] {
    const { player, partner } = this;
    const camera = this.cameras.main;
    const away = (sprite: Phaser.GameObjects.Sprite): number => Math.hypot(sprite.x / TILE_SIZE - x - 0.5, sprite.y / TILE_SIZE - y - 1);
    // Put where they were by whatever moves them, and lifted from there.
    const lifts = (sprite: { y: number }): ((pixels: number) => void) => {
      let [rest, put] = [sprite.y, Number.NaN];
      return (pixels) => {
        rest = sprite.y === put ? rest : sprite.y;
        put = rest - pixels;
        sprite.y = put;
      };
    };
    const him = this.currentMap.entities.find((entity) => entity.position.x === x && entity.position.y === y)?.id;
    const others = [...this.npcSprites].flatMap(([id, sprite]) => (id === him || away(sprite) > THROWN_WITHIN ? [] : [{ tiles: away(sprite), lift: lifts(sprite) }]));
    const [liftPlayer, follows] = [lifts(player), camera.followOffset.y];
    return [
      ...others,
      ...(partner ? [{ tiles: 1.5, lift: (pixels: number) => partner.setDropHeight(pixels) }] : []),
      {
        tiles: 1,
        lift: (pixels) => {
          liftPlayer(pixels);
          // The view is on the ground, and stays there.
          camera.setFollowOffset(camera.followOffset.x, follows - pixels);
        },
      },
    ];
  }

  /** The feet of the trees round a tile, for what falls out of them: each the last of its crown down that column. */
  private crownsRound({ x, y }: GridPosition): readonly GridPosition[] {
    const canopy = this.currentMap.layers.canopy.tiles;
    const isCrown = (column: number, row: number): boolean => (canopy[row]?.[column] ?? -1) >= 0;
    const crowns: GridPosition[] = [];
    for (let row = y - 6; row <= y + 5; row += 1) {
      for (let column = x - 7; column <= x + 7; column += 1) {
        if (isCrown(column, row) && !isCrown(column, row + 1)) {
          crowns.push({ x: column, y: row });
        }
      }
    }
    return crowns;
  }

  private tendWaysOpening(deltaMs: number): void {
    const seen = this.waysOpening?.update(deltaMs, this.currentTile, this.dialogBox.boxText.replace(/\s+/g, ' ')) ?? [];
    if (seen.length > 0 && this.runSession) {
      this.runSession.waysSeenToOpen = [...(this.runSession.waysSeenToOpen ?? []), ...seen];
    }
  }

  /**
   * The payoff for a toll paid: a beaten trainer's watch lets go of the route.
   *
   * A beaten trainer is simply not rebuilt, so on the return from the fight the
   * red ground was just gone - the player never saw the route open. The shading
   * is redrawn here for one last moment and released tile by tile, trainer's end
   * first, which is the direction they were looking. It is played once per
   * trainer (`ActiveRunSession.watchesLifted`), on the return from the win.
   */
  private liftBeatenWatches(): void {
    const session = this.runSession;
    // The scene test doubles have no tween manager, as they have no scale one.
    if (!session || !this.tweens) {
      return;
    }
    const lifted = (session.watchesLifted ??= []);
    for (const encounter of this.trainerEncounters) {
      if (
        encounter.mapId !== this.currentMap.id ||
        !this.defeatedTrainerIds.has(encounter.trainer.id) ||
        lifted.includes(encounter.trainer.id)
      ) {
        continue;
      }
      lifted.push(encounter.trainer.id);
      const watched = trainerSightTiles(encounter, (tile) => this.isSightBlocked(tile));
      watched.forEach((tile, index) => {
        const shade = this.add
          .graphics()
          .setDepth(WATCH_SHADING_DEPTH)
          .fillStyle(WATCH_TINT, WATCH_FILL_ALPHA * 2)
          .fillRect(tile.x * TILE_SIZE, tile.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        this.mapObjects.push(shade);
        this.tweens.add({
          targets: shade,
          alpha: 0,
          delay: WATCH_LIFT_DELAY_MS + index * WATCH_LIFT_TILE_MS,
          duration: WATCH_LIFT_FADE_MS,
          onComplete: () => shade.destroy(),
        });
      });
    }
  }

  /**
   * Every stop this contract still wants, drawn where it stands and captioned
   * with what it is. A contract can ask for three of them, so nothing here may
   * assume the single unlabelled field-kit icon the first contract shipped with.
   */
  private createContractMarkers(): void {
    const session = this.runSession;
    const contract = session?.plan?.contract;
    if (!contract || contract.mapId !== this.currentMap.id) {
      return;
    }

    for (const marker of remainingMarkers(contract, session.manager.snapshot().contractSteps)) {
      const x = marker.position.x * TILE_SIZE + TILE_SIZE / 2;
      const y = marker.position.y * TILE_SIZE + TILE_SIZE / 2;
      const image = this.add
        .image(x, y, iconTextureKey(contractMarkerIcon(marker)))
        .setDepth(atRow(MARKER_BAND, marker.position.y));
      const label = new WorldLabel(this, {
        subject: tileRect(marker.position),
        text: marker.label,
        tone: LABEL_TONES.contract,
        depth: atRow(CAPTION_BAND, marker.position.y),
        // The compass already points at this stop and its bearing every
        // frame, so the window over it is only for arriving at.
        speech: { voice: 'name', tiles: [marker.position] },
      });
      this.worldLabels.push(label);
      this.contractMarkers.set(marker.id, { image, label });
      this.mapObjects.push(image);
    }
  }

  private createLoot(): void {
    for (const loot of getVisibleLoot(
      this.lootForCurrentMap(),
      this.isLootAvailable(),
      this.collectedLootIds,
    )) {
      // In somebody's hands, not on the ground: he is what is seen (`world/heldThings.ts`).
      if (this.isStillHeld(loot) || (loot.heldBy !== undefined && this.soreLoserHere() !== undefined)) {
        continue;
      }
      const x = loot.position.x * TILE_SIZE + TILE_SIZE / 2;
      const y = loot.position.y * TILE_SIZE + TILE_SIZE / 2;
      // A hidden spot is drawn as nothing but a glint now and then, as FireRed
      // hides an item in a tile: it is found by walking onto it, and only then
      // said. A secret's nook does not glint, as its clue is how it is found;
      // and the treasure map's is the one drawn, because the whole chart put
      // an X on this tile, so the sand has it too.
      if (loot.hidden) {
        if (loot.secret === TREASURE_SECRET_ID && loot.itemId === CHEST_ITEM_ID) {
          this.createTreasureCross(loot);
        } else if (loot.secret === undefined && !this.reducedMotion) {
          (this.hiddenGlints ??= new HiddenGlints(this)).add(loot.id, loot.position, x, y, atRow(MARKER_BAND, loot.position.y));
        }
        continue;
      }
      this.createLootMark(loot, x, y);
    }
  }

  /** A piece as it lies there to be seen, and what shines over it if it is what the raid is out for. */
  private createLootMark(loot: WorldLoot, x: number, y: number): Phaser.GameObjects.Image {
    const marker = this.add
      .image(x, y, iconTextureKey(itemIconName(loot.itemId)))
      .setDepth(atRow(MARKER_BAND, loot.position.y));
    this.lootSprites.set(loot.id, marker);
    this.mapObjects.push(marker);
    if (isPrize(loot)) {
      this.createPrizeGleam(loot, x, y);
    }
    return marker;
  }

  /**
   * TEAM PLANET over what the raid is out for, if they are the ones who took it
   * and have not seen the player yet this raid (`world/planetSightings.ts`).
   * They are drawn and nothing else: no wall, no fight and no clock, and gone
   * before anybody could walk into them.
   */
  private createPlanetSighting(): void {
    const session = this.runSession;
    const sighting = planetSightingFor(session?.plan?.guidedMission?.errandId);
    const thing = sighting && this.guidedMissionThing();
    const lootId = `errand-${sighting?.errandId}`;
    const icon = this.lootSprites.get(lootId);
    if (!session || session.planetSeen || !sighting || !thing || (sighting.holds && !icon) || this.standoffHere() || this.theirGround().length > 0) {
      return;
    }
    const standsOn = (tile: GridPosition): boolean => this.seenStandingOn(tile);
    const inGrass = (tile: GridPosition): boolean => isTallGrassInMap(this.currentMap, tile);
    const landing = session.plan?.insertion.mapId === this.currentMap.id ? session.plan.insertion.position : this.currentTile;
    const stands = sighting.holds
      ? standsRound(sighting.who.length, thing.position, standsOn, inGrass)
      : standsOutFrom(thing.position, this.collisionData, landing, (tile) => standsOn(tile) && !inGrass(tile));
    if (stands.length === 0) {
      return;
    }
    this.planet = new PlanetSightingView(this, {
      sighting,
      stands,
      thing: sighting.holds && icon ? { icon, gleam: this.prizeGleams.get(lootId) } : undefined,
      raiseMark: (tile) => this.raiseMarkOver(tile),
      still: this.reducedMotion,
    });
  }

  /** TEAM PLANET's pair, if this raid stood them in the way on this map, beaten or not (`world/planetStandoff.ts`). */
  private standoffHere(): RunTrainerEncounter | undefined {
    return this.trainerEncounters?.find((encounter) => encounter.mapId === this.currentMap.id && isPlanetStandoff(encounter));
  }

  /** Whether these are TEAM PLANET's two and have not been found out yet (`world/planetGranny.ts`). */
  private inDisguise(encounter: RunTrainerEncounter): boolean {
    return standoffOf(encounter)?.disguise !== undefined;
  }

  /** What a trainer is called by somebody who has only seen them. */
  private namedOnSight(encounter: RunTrainerEncounter): string {
    return this.inDisguise(encounter) ? GRANNY_NAME : encounter.trainer.name;
  }

  /** The thing TEAM PLANET's pair stand in front of: where it lies, taken or not. */
  private standoffThing(): WorldLoot | undefined {
    const errandId = this.runSession?.plan?.guidedMission?.errandId;
    return this.lootForCurrentMap().find((piece) => piece.id === `errand-${errandId}`);
  }

  /**
   * MEOWTH, at the thing while its people stand in the way of it; or, back from
   * beating them, the pair of them going up in the air (`planetLaunch.ts`),
   * once a raid and marked as it starts.
   */
  private createStandoff(): void {
    const session = this.runSession;
    const pair = this.standoffHere();
    if (!session || !pair?.alongside) {
      return;
    }
    if (session.planetNetAt) {
      this.createPlanetNet(pair, session.planetNetAt, 'lying');
    }
    if (session.planetSeen || session.planetLaunched) {
      return;
    }
    const thing = this.standoffThing();
    const beaten = this.defeatedTrainerIds.has(pair.trainer.id);
    if (!beaten && thing && standoffOf(pair)?.tug && this.textures?.exists(PLANET_TUG_TEXTURE)) {
      this.createPlanetTug(pair, pair.alongside.position, thing);
      return;
    }
    const seat = thing && catSeat(thing.position, (tile) => this.seenStandingOn(tile) && !(beaten && this.currentTile.x === tile.x && this.currentTile.y === tile.y), (tile) => isTallGrassInMap(this.currentMap, tile));
    const cat = thing && seat && !this.findNoMeowth(pair) && this.textures?.exists(followerTextureKey('meowth')) ? new PlanetCat(this, seat, lookingAt(seat, thing.position)) : undefined;
    const inANet = standoffOf(pair)?.net === true && this.textures?.exists(PLANET_NET_TEXTURE) === true;
    const asGranny = standoffOf(pair)?.disguise === 'granny' && this.textures?.exists(PLANET_GRANNY_TEXTURE) === true;
    if (!beaten) {
      this.planetCat = cat ?? null;
      if (asGranny) {
        const ids = [pair.trainer.id, alongsideId(pair.trainer.id)];
        this.planetGranny = new PlanetGrannyView(this, {
          stands: [pair.position, pair.alongside.position],
          people: () => [...ids.flatMap((id) => this.npcSprites.get(id) ?? []), ...(this.planet?.sprites ?? [])],
          still: this.reducedMotion,
        });
      }
      if (inANet) {
        this.createPlanetNet(pair, pair.position, 'slung');
      }
      return;
    }
    session.planetLaunched = true;
    const { walks } = standoffApproach(pair, this.currentTile, (tile) => this.isBlocked(tile), inANet);
    // What they were beaten for goes up with them, in their net, and is let go of (`world/planetBell.ts`).
    const bell = inANet && thing && !this.collectedLootIds.has(thing.id) && timeToNearlyWin(session.manager.remainingMs(), this.isHunted()) ? thing : undefined;
    if (inANet) {
      this.createPlanetNet(pair, pair.position, 'beaten', bell?.position);
    }
    this.upInTheAir = bell?.id;
    const stands = [walks[0].at(-1)!, walks[1].at(-1)!] as const;
    this.planetLaunch = new PlanetLaunchView(this, {
      who: [VENUS, PLUTO],
      stands,
      says: LEAVING_ORBIT,
      star: () => starSeat(stands[0], this.cameras.main.worldView),
      cat,
      player: () => this.currentTile,
      catWay: () => wayOff(this.collisionData, cat?.tile ?? stands[0], this.currentTile, (tile) => this.isBlocked(tile)),
      comingAt: () => this.comingAtMeowth(),
      open: (tile) => !this.isBlocked(tile) && (tile.x !== thing?.position.x || tile.y !== thing.position.y),
      onLetGo: () => this.jumpAsTheyGo(thing),
      dress: asGranny,
      ...(bell ? { bell: { tile: bell.position, icon: iconTextureKey(itemIconName(bell.itemId)), onHooked: () => this.takeLootMarksOff(bell.id), onLanded: () => this.dropBackDown(bell) } } : {}),
      still: this.reducedMotion,
    });
  }

  /** Whether these are TEAM PLANET's two and the MEOWTH they are about to send out went home with the player (`world/planetEmptyBall.ts`). */
  private findNoMeowth(encounter: RunTrainerEncounter): boolean {
    return this.theirMeowthIsOurs && standoffOf(encounter)?.emptyBall === true;
  }

  /** Who is fought: with what they say of the MEOWTH they lose with, to somebody who has the one they had. */
  private asFought(encounter: RunTrainerEncounter): RunTrainerEncounter['trainer'] {
    const newOne = this.theirMeowthIsOurs ? standoffOf(encounter)?.beatenWithANewOne : undefined;
    return newOne ? { ...encounter.trainer, defeatText: newOne } : encounter.trainer;
  }

  /** Off the map as anybody who can be fought: what they do from here is drawn, and never comes to a fight. */
  private takeTheStandoffDown(session: ActiveRunSession, pair: RunTrainerEncounter): void {
    session.planetSeen = true;
    for (const id of [pair.trainer.id, alongsideId(pair.trainer.id)]) {
      this.npcSprites.get(id)?.destroy();
      this.npcSprites.delete(id);
      this.npcAppearances.delete(id);
    }
    if (this.planetNet) {
      session.planetNetAt = pair.position;
      this.planetNet.drop();
    }
    this.dropTrainerGlint(pair.trainer.id);
    this.letGoOfTheStandoffsWatch(pair);
  }

  /** VENUS throws the ball, and there is nothing in it. */
  private openTheEmptyBall(session: ActiveRunSession, stands: readonly GridPosition[]): void {
    const pair = this.trainersForCurrentMap().find(isPlanetStandoff);
    const sighting = planetSightingFor(session.plan?.guidedMission?.errandId);
    if (!pair || !sighting) {
      return;
    }
    const heel = this.partner?.place.out ? this.partner.place.tile : undefined;
    // Nor on what they came for, which is there to be seen.
    const taken = [...stands, this.guidedMissionWhere()];
    const spots = emptyBallSpots(stands, this.currentTile, heel, (tile) => this.seenStandingOn(tile) && !taken.some((each) => each?.x === tile.x && each.y === tile.y));
    this.takeTheStandoffDown(session, pair);
    const planet = new PlanetSightingView(this, {
      sighting: { ...sighting, says: EMPTY_BALL_SAYS.leaving },
      stands,
      thing: undefined,
      raiseMark: (tile) => this.raiseMarkOver(tile),
      looksAt: () => this.planetBall?.looksAt() ?? this.currentTile,
      still: this.reducedMotion,
    });
    this.planet = planet;
    const runOff = (from: GridPosition): void =>
      planet.seeSomebody(
        stands.map((stand) => facingToward(stand, from)),
        stands.map((stand) => wayOff(this.collisionData, stand, this.currentTile, (tile) => this.isBlocked(tile))),
      );
    if (!spots) {
      runOff(this.currentTile);
      return;
    }
    const ours = this.ourMeowth();
    const ball = new PlanetEmptyBallView(this, {
      spots,
      people: () => planet.sprites,
      // With nowhere to come out it stays where it is, and PLUTO owns up to it.
      theirs: spots.beside || (ours && 'at' in ours) ? ours : undefined,
      player: () => this.currentTile,
      comingAt: () => this.comingAtMeowth(),
      ball: iconTextureKey(itemIconName('poke-ball')),
      onFright: () => runOff(ball.looksAt()),
      still: this.reducedMotion,
    });
    this.planetBall = ball;
  }

  /** The MEOWTH that was theirs, if it came on this raid and is on its feet: at the player's heel, or in its ball. */
  private ourMeowth(): PlanetEmptyBallOptions['theirs'] {
    const pokemon = this.party.pokemon.find((each) => isTheirMeowth(each) && !each.isFainted);
    const species = pokemon?.base.id;
    if (!pokemon || !species || !isFollowerSpecies(species)) {
      return undefined;
    }
    const { partner } = this;
    if (partner?.place.out && partner.pokemon === pokemon) {
      return {
        at: partner.place.tile,
        heel: {
          hop: () => partner.hop(),
          // Not while it is walking, which is where it is looking.
          lookAt: (tile) => partner.standsOn(partner.place.tile) && partner.lookAt(tile),
          glad: () => {
            if (partner.standsOn(partner.place.tile)) {
              partner.lookAtPlayer();
            }
            partner.showBubble('happy');
          },
        },
      };
    }
    const sheet = [followerTextureKey(species, pokemon.shiny), followerTextureKey(species)].find((key) => this.textures.exists(key));
    return sheet ? { sheet } : undefined;
  }

  /** Their net: over the pair of them, or wherever this raid has left it (`world/planetNet.ts`). */
  private createPlanetNet(pair: RunTrainerEncounter, landsOn: GridPosition, doing: 'slung' | 'beaten' | 'lying', hooks?: GridPosition): void {
    if (!pair.alongside || !this.textures?.exists(PLANET_NET_TEXTURE)) {
      return;
    }
    const ids = [pair.trainer.id, alongsideId(pair.trainer.id)];
    this.planetNet = new PlanetNetView(this, {
      stands: [pair.position, pair.alongside.position],
      people: () => ids.map((id) => this.npcSprites.get(id)),
      landsOn,
      hooks,
      doing,
      still: this.reducedMotion,
    });
  }

  /** The two of them with an end each of the thing, and MEOWTH with the poster nobody is looking at (`world/planetTug.ts`). */
  private createPlanetTug(pair: RunTrainerEncounter, his: GridPosition, thing: WorldLoot): void {
    const stands = [pair.position, his] as const;
    const seat = posterSeat(stands, thing.position, (tile) => this.seenStandingOn(tile), (tile) => isTallGrassInMap(this.currentMap, tile));
    const cat = seat && this.textures.exists(followerTextureKey('meowth')) ? new PlanetCat(this, seat, 'down') : undefined;
    this.planetCat = cat ?? null;
    const ids = [pair.trainer.id, alongsideId(pair.trainer.id)];
    this.planetTug = new PlanetTugView(this, {
      stands,
      facing: pair.facing,
      who: [VENUS, PLUTO],
      thing: thing.position,
      people: () => ids.map((id) => this.npcSprites.get(id)),
      lying: () => (this.collectedLootIds.has(thing.id) ? undefined : this.lootSprites.get(thing.id)),
      cat,
      poster: cat ? wantedPosterTexture(this.textures, 'far', this.walkingTexture()) : undefined,
      posterSide: (tile) => posterSide(tile, thing.position, (beside) => this.seenStandingOn(beside)),
      comingAt: () => this.comingAtMeowth(),
      open: (tile) => !this.isBlocked(tile) && (tile.x !== thing.position.x || tile.y !== thing.position.y),
      player: () => this.currentTile,
      catWay: () => wayOff(this.collisionData, cat?.tile ?? thing.position, this.currentTile, (tile) => this.isBlocked(tile)),
      raiseMark: (tile) => this.raiseMarkOver(tile),
      onLetGo: () => !this.reducedMotion && this.cameras.main.shake(90, 0.003),
      still: this.reducedMotion,
    });
  }

  /** They pull until there is nothing to pull, and that is the end of them. */
  private tendPlanetTug(tug: PlanetTugView, deltaMs: number, session: ActiveRunSession, view: Phaser.Geom.Rectangle, quiet: boolean, clear: () => BubbleBox[]): void {
    const pair = this.standoffHere();
    if (tug.waiting) {
      const thing = this.standoffThing();
      if (thing && this.collectedLootIds.has(thing.id)) {
        tug.sackTaken();
        if (quiet) {
          session.planetSeen = true;
          tug.letGo();
        }
      }
    }
    tug.update(deltaMs, quiet && pair !== undefined && seesThePlayer(pair.position, this.currentTile, viewTiles(view, TILE_SIZE)), view, clear);
    if (tug.gone) {
      for (const id of pair ? [pair.trainer.id, alongsideId(pair.trainer.id)] : []) {
        this.npcSprites.get(id)?.destroy();
        this.npcSprites.delete(id);
        this.npcAppearances.delete(id);
      }
      tug.destroy();
      this.planetTug = undefined;
      this.planetCat = null;
    }
  }

  /** The hole TEAM PLANET dug on this map, if this raid has one (`world/planetHole.ts`). */
  private holeHere(): PlanetHole | undefined {
    const hole = this.runSession?.plan?.planetHole;
    return hole?.mapId === this.currentMap.id ? hole : undefined;
  }

  /** The net TEAM PLANET bounce on, on this map, if this raid has it pegged out (`world/planetBounce.ts`). */
  private bounceHere(): PlanetBounce | undefined {
    const bounce = this.runSession?.plan?.planetBounce;
    return bounce?.mapId === this.currentMap.id ? bounce : undefined;
  }

  /** Where TEAM PLANET are being scarecrows on this map: nowhere, once the can has gone or they have (`world/planetScarecrows.ts`). */
  private crowsHere(): PlanetScarecrows | undefined {
    const crows = this.runSession?.plan?.planetScarecrows;
    return crows?.mapId === this.currentMap.id && !this.runSession?.planetSeen ? crows : undefined;
  }

  /** The picnic MEOWTH is at in the little girl's hat, on this map, if this raid is out for it (`world/planetHat.ts`). */
  private hatHere(): PlanetHat | undefined {
    const hat = this.runSession?.plan?.planetHat;
    return hat?.mapId === this.currentMap.id ? hat : undefined;
  }

  /** Ground of theirs that is walked round: the hole they dug, or the net they bounce on, whether they are in it or not, or the two of them being scarecrows, or a picnic, or the three of them sat fishing. */
  private theirGround(): readonly GridPosition[] {
    const [hole, bounce, crows, hat, fishing] = [this.holeHere(), this.bounceHere(), this.crowsHere(), this.hatHere(), this.fishingHere()];
    return hole ? holeTiles(hole.position) : bounce ? bounceTiles(bounce.position) : this.planetCrows ? this.planetCrows.stands : crows ? crowTiles(crows.position) : hat ? rugTiles(hat.position) : fishing && this.planetFishing?.sitting ? fishingTiles(fishing) : [];
  }

  private theirsToWalkRound(tile: GridPosition): boolean {
    return this.theirGround().some((each) => each.x === tile.x && each.y === tile.y);
  }

  /** The two of them on their poles, until what they are stood by has been taken; or the poles, once they have left them. */
  private createPlanetScarecrows(): void {
    const session = this.runSession;
    const poles = session?.planetPoles?.mapId === this.currentMap.id ? session.planetPoles.at : undefined;
    const crows = poles ? session?.plan?.planetScarecrows : this.crowsHere();
    if (!session || !crows || !this.textures?.exists(PLANET_SCARECROWS_TEXTURE)) {
      return;
    }
    const cat = !poles && this.textures.exists(followerTextureKey('meowth')) ? new PlanetCat(this, crows.cat, lookingAt(crows.cat, crows.position)) : undefined;
    this.planetCat = cat ?? null;
    this.planetCrows = new PlanetScarecrowsView(this, {
      crows,
      // Come back to, out of a fight beside them: they have not moved, and it is not said again.
      frozen: crowTiles(crows.position).some((tile) => Math.hypot(tile.x - this.currentTile.x, tile.y - this.currentTile.y) <= SEEN_WITHIN),
      who: [VENUS, PLUTO],
      after: poles,
      cat,
      player: () => ({ at: this.targetTile ?? this.currentTile, facing: this.facing }),
      wayFrom: (from) => wayOff(this.collisionData, from, this.currentTile, (tile) => this.isBlocked(tile)),
      comingAt: () => this.comingAtMeowth(),
      open: (tile) => !this.isBlocked(tile),
      openToAPole: (tile) => this.isOpenToAPole(tile),
      canBeWalkedRound: (stood) => canBeWalkedRound(stood, { walked: (tile) => this.collisionData[tile.y]?.[tile.x] === false && this.entitiesHolding(tile).length === 0 }),
      friendSees: (tile) => {
        this.partner?.lookAt(tile);
        this.partner?.showBubble('exclaim');
      },
      onLeft: (at) => {
        session.planetSeen = true;
        session.planetPoles = { mapId: this.currentMap.id, at };
      },
      still: this.reducedMotion,
    });
  }

  /** The two of them on their trampoline, or the trampoline. */
  private createPlanetBounce(): void {
    const session = this.runSession;
    const bounce = this.bounceHere();
    if (!session || !bounce || !this.textures?.exists(PLANET_NET_TEXTURE)) {
      return;
    }
    const after = session.planetSeen === true;
    const cat = !after && this.textures.exists(followerTextureKey('meowth')) ? new PlanetCat(this, bounce.cat, lookingAt(bounce.cat, bounce.position)) : undefined;
    this.planetCat = cat ?? null;
    this.planetBounce = new PlanetBounceView(this, {
      bounce,
      who: [VENUS, PLUTO],
      after,
      cat,
      player: () => this.currentTile,
      catWay: () => wayOff(this.collisionData, cat?.tile ?? bounce.cat, this.currentTile, (tile) => this.isBlocked(tile)),
      comingAt: () => this.comingAtMeowth(),
      open: (tile) => !this.isBlocked(tile),
      star: () => starSeat(bounce.position, this.cameras.main.worldView),
      raiseMark: (tile) => this.raiseMarkOver(tile),
      onLetGo: () => !this.reducedMotion && this.cameras.main.shake(90, 0.003),
      still: this.reducedMotion,
    });
  }

  /** The picnic, and the hat beside it with a tail; or the picnic, and no sandwich. */
  private createPlanetHat(): void {
    const session = this.runSession;
    const hat = this.hatHere();
    if (!session || !hat || !this.textures?.exists(PLANET_HAT_TEXTURE)) {
      return;
    }
    const after = session.planetSeen === true || !this.textures.exists(followerTextureKey('meowth'));
    if (!after) {
      // It is drawn lying there with a tail, and not as a thing for a pack.
      this.lootSprites.get(this.standoffThing()?.id ?? '')?.setVisible(false);
    }
    this.planetHat = new PlanetHatView(this, {
      hat,
      after,
      player: () => this.currentTile,
      catWay: (from) => wayOff(this.collisionData, from, this.currentTile, (tile) => this.isBlocked(tile)),
      raiseMark: (tile) => this.raiseMarkOver(tile),
      hatOff: (from, into) => this.hatComesOffMeowth(session, from, into),
      still: this.reducedMotion,
    });
  }

  /** The hut that is stood on the LIBRARY BOOK, on this map, if this raid is out for it (`world/hermitHut.ts`). */
  private hutHere(): HermitHut | undefined {
    const hut = this.runSession?.plan?.hermitHut;
    return hut?.mapId === this.currentMap.id ? hut : undefined;
  }

  /** Whose hut it is, who is in it with the door shut. */
  private inTheBath(entity: WorldEntity): boolean {
    return this.hutHere()?.hermit === entity.id;
  }

  /** The map's own picture of the hut comes off the map while it has one of its own to come to bits in. */
  private withoutTheHut(layer: TileLayer): TileLayer {
    const hut = this.hutHere();
    if (!hut || !this.textures?.exists(HERMIT_HUT_TEXTURE)) {
      return layer;
    }
    const off = hutTiles(hut.position);
    return { ...layer, tiles: layer.tiles.map((row, y) => (off.some((tile) => tile.y === y) ? row.map((tile, x) => (off.some((each) => each.x === x && each.y === y) ? -1 : tile)) : row)) };
  }

  /** The hut, on the book and with somebody in it, or with the front of it on the grass. */
  private createHermitHut(): void {
    const hut = this.hutHere();
    if (!hut || !this.textures?.exists(HERMIT_HUT_TEXTURE)) {
      return;
    }
    const book = this.standoffThing()?.id ?? '';
    // It is drawn under the corner of the house, and not lying there for a pack.
    this.lootSprites.get(book)?.setVisible(false);
    this.hermitHut = new HermitHutView(this, {
      hut,
      after: this.collectedLootIds.has(book),
      player: () => this.currentTile,
      raiseMark: (tile) => this.raiseMarkOver(tile),
      onDown: () => {
        this.cameras.main.shake(120, 0.004);
        this.partner?.hop();
      },
      still: this.reducedMotion,
    });
  }

  /** The book had, the house comes down off it: whether it has only now begun to. */
  private bringTheHouseDown(): boolean {
    const hut = this.hermitHut;
    if (!hut?.waiting || !this.collectedLootIds.has(this.standoffThing()?.id ?? '')) {
      return false;
    }
    hut.comeDown();
    return true;
  }

  private tendHermitHut(deltaMs: number, view: Phaser.Geom.Rectangle, quiet: boolean): void {
    if (!this.hermitHut) {
      return;
    }
    this.bringTheHouseDown();
    const reading = this.heldUp !== null && this.dialogBox.visible;
    if (this.hermitHut.openToView && this.runSession?.onAir) {
      // The light the lift brings down on them starts when the curtain does.
      this.liftedAtMs = this.time.now;
    }
    this.hermitHut.update(deltaMs, { quiet, reading }, view, () => [...this.callKeepsClear(), ...offScreenSides(view)]);
  }

  /** The hat gets up as somebody comes, and it is off round the rug until it has run into them. */
  private tendPlanetHat(deltaMs: number, session: ActiveRunSession, quiet: boolean): void {
    const [hat, shown] = [this.hatHere(), this.planetHat];
    if (!hat || !shown) {
      return;
    }
    const thing = shown.waiting && quiet && !session.planetSeen && getsUp(hat, this.currentTile) ? this.standoffThing() : undefined;
    if (thing) {
      // Nobody's to pick up while there is a MEOWTH under it.
      this.upInTheAir = thing.id;
      this.takeLootMarksOff(thing.id);
      shown.getUp(this.currentTile);
    }
    // It waits for a box to be read, and nobody has it run into them behind one.
    shown.update(shown.chased && !quiet ? 0 : deltaMs, {
      player: { at: this.currentTile, to: this.targetTile },
      partner: this.partner?.place.out ? this.partner.place.tile : undefined,
    });
  }

  /** MEOWTH has run into them, and the hat goes from its head to theirs; or it is giddy, and there is a hat on the ground. */
  private hatComesOffMeowth(session: ActiveRunSession, from: GridPosition, into: 'you' | 'partner' | 'giddy'): void {
    session.planetSeen = true;
    const thing = this.standoffThing();
    if (!thing) {
      return;
    }
    if (into === 'giddy') {
      this.dropBackDown(thing);
      return;
    }
    this.upInTheAir = undefined;
    if (!this.reducedMotion) {
      this.cameras.main.shake(90, 0.003);
      this.partner?.hop();
    }
    const said = this.tryCollectOnePiece(thing);
    if (this.collectedLootIds.has(thing.id)) {
      this.toHoldUp = this.toHoldUp.map((each) => (each.itemId === thing.itemId ? { ...each, from } : each));
    } else {
      this.createLootMark(thing, (thing.position.x + 0.5) * TILE_SIZE, (thing.position.y + 0.5) * TILE_SIZE);
    }
    if (said && said.length > 0) {
      this.sayWhatWasFound(said);
    }
  }

  /** Where a pole can come down, and stay: where a boulder may, with nobody on it and nothing over it. */
  private isOpenToAPole(tile: GridPosition): boolean {
    const taken = [this.partner?.standingTile(), this.planetCat?.tile].some((each) => each?.x === tile.x && each.y === tile.y);
    return !taken && this.boulderMayRest(tile) && this.seenStandingOn(tile);
  }

  private crowsSee({ position }: PlanetScarecrows): boolean {
    const view = this.cameras?.main?.worldView;
    return view !== undefined && [1, CROWS_WIDE - 1].some((along) => seesThePlayer({ x: position.x + along, y: position.y }, this.currentTile, viewTiles(view, TILE_SIZE)));
  }

  /** They are scarecrows from when somebody comes near enough to be known; and after whoever takes the can, whenever they are not looked at (`world/planetCreep.ts`). */
  private tendPlanetScarecrows(deltaMs: number, session: ActiveRunSession, view: Phaser.Geom.Rectangle, quiet: boolean): void {
    if (!this.planetCrows) {
      return;
    }
    const crows = this.crowsHere();
    const thing = crows && this.standoffThing();
    if (thing && this.collectedLootIds.has(thing.id)) {
      session.planetSeen = true;
      this.planetCrows.goAfterIt();
    } else if (crows && quiet && this.planetCrows.waiting && this.crowsSee(crows)) {
      this.planetCrows.actNatural();
    }
    this.planetCrows.update(deltaMs, quiet, view, () => [...this.callKeepsClear(), ...offScreenSides(view)]);
  }

  /** They bounce until somebody comes near enough to be seen, or has the case. */
  private tendPlanetBounce(deltaMs: number, session: ActiveRunSession, view: Phaser.Geom.Rectangle, quiet: boolean): void {
    const bounce = this.bounceHere();
    if (!this.planetBounce || !bounce) {
      return;
    }
    if (this.planetBounce.waiting && quiet && !session.planetSeen) {
      const thing = this.standoffThing();
      if ((thing && this.collectedLootIds.has(thing.id)) || seesThePlayer(bounce.position, this.currentTile, viewTiles(view, TILE_SIZE))) {
        session.planetSeen = true;
        this.planetBounce.begin();
      }
    }
    this.planetBounce.update(deltaMs, () => [...this.callKeepsClear(), ...offScreenSides(view)]);
  }

  /** The hole and the two of them in it, or what is left of it once they have gone down it. */
  private createPlanetHole(): void {
    const session = this.runSession;
    const hole = this.holeHere();
    if (!session || !hole || !this.textures?.exists(PLANET_HOLE_TEXTURE)) {
      return;
    }
    const after = session.planetSeen === true;
    const cat = !after && this.textures.exists(followerTextureKey('meowth')) ? new PlanetCat(this, hole.cat, lookingAt(hole.cat, hole.position)) : undefined;
    this.planetCat = cat ?? null;
    this.planetHole = new PlanetHoleView(this, {
      hole,
      after,
      cat,
      player: () => this.currentTile,
      onLand: () => !this.reducedMotion && this.cameras.main.shake(90, 0.003),
      still: this.reducedMotion,
    });
  }

  /** They wait in it until what they dug it over is taken, and that is the end of them. */
  private tendPlanetHole(deltaMs: number, session: ActiveRunSession, view: Phaser.Geom.Rectangle, quiet: boolean): void {
    const hole = this.holeHere();
    if (!this.planetHole || !hole) {
      return;
    }
    if (!session.planetSeen) {
      this.planetCat?.scrabble(deltaMs, { x: hole.position.x + 1, y: hole.position.y + 1 }, this.comingAtMeowth(), (tile) => !this.isBlocked(tile), this.reducedMotion);
      const thing = this.standoffThing();
      if (quiet && thing && this.collectedLootIds.has(thing.id)) {
        session.planetSeen = true;
        this.planetHole.goDown();
      }
    }
    this.planetHole.update(deltaMs, view, () => [...this.callKeepsClear(), ...offScreenSides(view)]);
  }

  /** Where TEAM PLANET are fishing on this map, if this raid has them at it (`world/planetFishing.ts`). */
  private fishingHere(): PlanetFishing | undefined {
    const fishing = this.runSession?.plan?.planetFishing;
    // A raid saved before the box was put behind them has nowhere to put it, and nobody fishing.
    return fishing?.mapId === this.currentMap.id && 'start' in fishing ? fishing : undefined;
  }

  /** The three of them at the water's edge, or the boots they were towed out of. */
  private createPlanetFishing(): void {
    const session = this.runSession;
    const fishing = this.fishingHere();
    if (!session || !fishing || !this.textures?.exists(PLANET_FISHING_TEXTURE)) {
      return;
    }
    const after = session.planetSeen === true;
    const cat = !after && this.textures.exists(followerTextureKey('meowth')) ? new PlanetCat(this, fishing.cat, fishing.out) : undefined;
    this.planetCat = cat ?? null;
    this.planetFishing = new PlanetFishingView(this, {
      fishing,
      who: [VENUS, PLUTO],
      after,
      cat,
      raiseMark: (tile) => this.raiseMarkOver(tile),
      still: this.reducedMotion,
    });
  }

  /** The box has gone from behind them, and they are about to find out. */
  private missTheTackleBox(): boolean {
    const [session, fishing] = [this.runSession, this.fishingHere()];
    if (!session || !fishing || !this.planetFishing?.waiting || !this.collectedLootIds.has(this.standoffThing()?.id ?? '')) {
      return false;
    }
    session.planetSeen = true;
    this.planetFishing.missTheBox(this.currentTile.x === fishing.start.x && this.currentTile.y === fishing.start.y);
    return true;
  }

  /** They fish with their backs to everybody until the box is taken from behind them. */
  private tendPlanetFishing(deltaMs: number, view: Phaser.Geom.Rectangle): void {
    this.missTheTackleBox();
    if (this.planetFishing?.robbed && this.runSession?.onAir) {
      // The light the lift brings down on them starts once there is nobody left to catch them in it.
      this.liftedAtMs = this.time.now;
    }
    this.planetFishing?.update(deltaMs, view, () => [...this.callKeepsClear(), ...offScreenSides(view)]);
  }

  /**
   * The view goes in on MEOWTH feeling about for its box, and steps back as it is towed
   * off: a paw is five points across on a phone, and the whole joke is what it lands on.
   * What is fixed to the screen keeps its own size (`ScreenCamera`), and somebody who
   * has read the find and is on their way has their own view back.
   */
  private comeInClose(deltaMs: number): void {
    const on = !this.reducedMotion && this.dialogBox.visible ? this.planetFishing?.worthALook : undefined;
    if (!this.closeUp && !on) {
      return;
    }
    const camera = this.cameras.main;
    const own = (this.ownLean ??= { x: camera.followOffset.x, y: camera.followOffset.y });
    this.closeUp = closeUpFrame(this.closeUp ?? null, on ?? null, deltaMs) ?? undefined;
    if (!this.closeUp) {
      camera.setZoom(CAMERA_ZOOM);
      camera.setFollowOffset(own.x, own.y);
      this.ownLean = undefined;
      this.screenCamera.fit(CAMERA_ZOOM);
      return;
    }
    const { x, y } = this.player;
    const { zoom: close, middle } = closeUpView(this.closeUp, { x: x - own.x, y: y - own.y }, closestZoom(this.scale), CAMERA_ZOOM);
    // A whole number of points to a tile, or there are black lines between one piece of the ground and the next.
    const zoom = Math.round(close * TILE_SIZE) / TILE_SIZE;
    camera.setZoom(zoom);
    camera.setFollowOffset(x - middle.x, y - middle.y);
    this.screenCamera.fit(zoom);
  }

  /** What they went up with is let go of, and back where it was: caught, by anybody stood there. */
  private dropBackDown(loot: WorldLoot): Phaser.GameObjects.Image | undefined {
    this.upInTheAir = undefined;
    const mark = this.createLootMark(loot, (loot.position.x + 0.5) * TILE_SIZE, (loot.position.y + 0.5) * TILE_SIZE);
    if (!this.reducedMotion) {
      this.cameras.main.shake(160, 0.004);
    }
    if (this.currentTile.x === loot.position.x && this.currentTile.y === loot.position.y) {
      const said = this.tryCollectLootAt(this.currentTile, true);
      if (said && said.length > 0) {
        this.sayWhatWasFound(said);
      }
    }
    return mark;
  }

  /** The ground feels them go: a shake, and the thing they stood over hops. */
  private jumpAsTheyGo(thing: WorldLoot | undefined): void {
    if (this.reducedMotion) {
      return;
    }
    this.cameras.main.shake(90, 0.003);
    const lying = thing && !this.collectedLootIds.has(thing.id) ? this.lootSprites.get(thing.id) : undefined;
    if (lying) {
      this.tweens?.add({ targets: lying, y: lying.y - 7, duration: 130, yoyo: true, ease: 'Quad.easeOut', onUpdate: () => lying.setY(Math.round(lying.y)) });
    }
  }

  /**
   * The pair while they stand there, and as they go: MEOWTH at the thing, and
   * all three of them off at a run, never fought, if it is taken from behind
   * their backs.
   */
  private tendStandoff(deltaMs: number, session: ActiveRunSession, view: Phaser.Geom.Rectangle, quiet: boolean): void {
    const clear = (): BubbleBox[] => [...this.callKeepsClear(), ...offScreenSides(view)];
    this.planetNet?.update(deltaMs);
    this.planetGranny?.update(deltaMs);
    if (this.planetGranny?.gone) {
      this.planetGranny.destroy();
      this.planetGranny = undefined;
    }
    if (this.planetLaunch) {
      this.planetLaunch.update(deltaMs, view, clear);
      if (this.gladOnceTheyAreGone && !this.planetLaunch.playing) {
        this.partner?.gladOf(this.gladOnceTheyAreGone);
        this.gladOnceTheyAreGone = undefined;
      }
      if (this.planetLaunch.gone) {
        this.planetLaunch.destroy();
        this.planetLaunch = undefined;
      }
      return;
    }
    if (this.planetTug) {
      this.tendPlanetTug(this.planetTug, deltaMs, session, view, quiet, clear);
      return;
    }
    if (this.planetHole || this.planetFishing || this.planetBounce || this.planetCrows || this.planetHat) {
      // MEOWTH is with them, and theirs to move.
      return;
    }
    const cat = this.planetCat;
    if (session.planetSeen) {
      cat?.update(deltaMs);
      if (cat?.gone) {
        cat.destroy();
        this.planetCat = null;
      }
      return;
    }
    // Asked every frame of every raid, so nothing is looked for unless they are stood there.
    const thing = this.standoffWatch ? this.standoffThing() : undefined;
    if (!thing) {
      return;
    }
    cat?.scrabble(deltaMs, thing.position, this.comingAtMeowth(), (tile) => !this.isBlocked(tile), this.reducedMotion);
    if (quiet && this.collectedLootIds.has(thing.id)) {
      this.runFromTheStandoff(session, cat);
    }
  }

  /** Whoever MEOWTH hops out from under: the player, and whoever is behind them. */
  private comingAtMeowth(): readonly (GridPosition | null | undefined)[] {
    return [this.currentTile, this.targetTile, this.partner?.place.out ? this.partner.place.tile : undefined];
  }

  private runFromTheStandoff(session: ActiveRunSession, cat: PlanetCat | null | undefined): void {
    const pair = this.trainersForCurrentMap().find(isPlanetStandoff);
    const sighting = planetSightingFor(session.plan?.guidedMission?.errandId);
    if (!pair || !sighting) {
      return;
    }
    this.takeTheStandoffDown(session, pair);
    const stands = trainerStandsOn(pair);
    this.planet = new PlanetSightingView(this, { sighting, stands, thing: undefined, raiseMark: (tile) => this.raiseMarkOver(tile), still: this.reducedMotion });
    this.planet.seeSomebody(
      stands.map((stand) => facingToward(stand, this.currentTile)),
      stands.map((stand) => wayOff(this.collisionData, stand, this.currentTile, (tile) => this.isBlocked(tile))),
    );
    const after = (): void => cat?.walk(this.reducedMotion ? [] : wayOff(this.collisionData, cat.tile, this.currentTile, (tile) => this.isBlocked(tile)), RUN_STEP_MS, true);
    if (cat && this.planetGranny) {
      this.planetGranny.comeInTwo({ cat, then: after });
    } else {
      this.planetGranny?.comeInTwo();
      after();
    }
  }

  /** The shaded ground and the name over it, gone with whoever watched it. */
  private letGoOfTheStandoffsWatch(pair: RunTrainerEncounter): void {
    const watch = this.standoffWatch;
    this.standoffWatch = undefined;
    if (!watch) {
      return;
    }
    watch.shading.forEach((shade) => shade.destroy());
    this.mapObjects = this.mapObjects.filter((object) => !watch.shading.includes(object));
    this.worldLabels.splice(watch.caption, 1)[0]?.destroy();
    const ground = trainerSightTiles(pair, (tile) => this.isSightBlocked(tile)).map(tileRect);
    this.watchedGround = this.watchedGround.filter((rect) => !ground.some((tile) => tile.x === rect.x && tile.y === rect.y));
  }

  /** The "!" over somebody's head, up until whoever raised it takes it down. */
  private raiseMarkOver(tile: GridPosition): Phaser.GameObjects.Graphics {
    const mark = this.add.graphics().setDepth(overTheTrees(tile.y, 0.1));
    this.paintSpottedMark(mark);
    this.placeSpottedMark(mark, tile.x, tile.y, Number.POSITIVE_INFINITY);
    return mark;
  }

  /** Ground a figure can be seen on: nobody and nothing on it, and no crown over it. */
  private seenStandingOn(tile: GridPosition): boolean {
    const { canopy, brim } = this.currentMap.layers;
    const under = (canopy.tiles[tile.y]?.[tile.x] ?? -1) >= 0 || (brim.tiles[tile.y]?.[tile.x] ?? -1) >= 0;
    return !under && !this.isBlocked(tile);
  }

  /** They see the player, drop it and run: whatever the player is doing, nothing waits for it. */
  private tendPlanet(deltaMs: number): void {
    const session = this.runSession;
    const view = this.cameras?.main?.worldView;
    if (!session || !view) {
      return;
    }
    const quiet = !this.dialogBox.visible && !this.isWarping && !this.cutscene && !this.mapScreen && !this.wireless;
    if (this.emptyBallDue && quiet) {
      const stands = this.emptyBallDue;
      this.emptyBallDue = undefined;
      this.openTheEmptyBall(session, stands);
    }
    const { planet } = this;
    this.tendPlanetPass(deltaMs, session, view, quiet);
    this.tendStandoff(deltaMs, session, view, quiet);
    this.tendPlanetHole(deltaMs, session, view, quiet);
    this.tendPlanetFishing(deltaMs, view);
    this.tendPlanetScarecrows(deltaMs, session, view, quiet);
    this.tendPlanetBounce(deltaMs, session, view, quiet);
    this.tendPlanetHat(deltaMs, session, quiet);
    this.tendHermitHut(deltaMs, view, quiet);
    if (this.planetBall) {
      this.planetBall.update(deltaMs, view, () => [...this.callKeepsClear(), ...offScreenSides(view)]);
      if (this.planetBall.gone) {
        this.planetBall.destroy();
        this.planetBall = undefined;
      }
    }
    if (!planet) {
      return;
    }
    const from = !planet.seen && quiet && !this.planetBall ? this.whoTheySee(planet.stands, viewTiles(view, TILE_SIZE)) : undefined;
    if (from) {
      session.planetSeen = true;
      planet.seeSomebody(
        planet.stands.map((stand) => facingToward(stand, from)),
        planet.stands.map((stand) => wayOff(this.collisionData, stand, from, (tile) => this.isBlocked(tile) || (tile.x === this.currentTile.x && tile.y === this.currentTile.y))),
      );
    }
    planet.update(deltaMs, view, () => [...this.callKeepsClear(), ...offScreenSides(view)]);
    if (planet.gone) {
      planet.destroy();
      this.planet = null;
    }
  }

  /** Who sends them off: a hunter before the player, whichever is nearer, for a hunter is worse. */
  private whoTheySee(stands: readonly GridPosition[], view: ReturnType<typeof viewTiles>): GridPosition | undefined {
    const hunter = (this.hunterPackHere()?.hunters ?? []).find(
      (each) => isAbroad(each) && this.npcSprites.get(each.id)?.visible === true && stands.some((stand) => seesAHunter(stand, each.position, view)),
    );
    return hunter?.position ?? (stands.some((stand) => seesThePlayer(stand, this.currentTile, view)) ? this.currentTile : undefined);
  }

  /**
   * They run by with it on the way there, so it is a chase (`runPast`): asked
   * once a step from when they are due, until the ground has a way for them.
   */
  private tendPlanetPass(deltaMs: number, session: ActiveRunSession, view: Phaser.Geom.Rectangle, quiet: boolean): void {
    if (this.planetPass) {
      const { view: them, left } = this.planetPass;
      const before = them.seen;
      them.update(deltaMs, view, () => [...this.callKeepsClear(), ...offScreenSides(view)]);
      if (them.seen && !before) {
        session.planetPassed = [...(session.planetPassed ?? []), left];
      }
      if (them.gone) {
        them.destroy();
        this.planetPass = undefined;
      }
      return;
    }
    const sighting = planetSightingFor(session.plan?.guidedMission?.errandId);
    const from = `${this.currentTile.x},${this.currentTile.y}`;
    if (!sighting?.passes || !quiet || this.arrival || this.planetPassAskedAt === from || this.playerIsHidden()) {
      return;
    }
    this.planetPassAskedAt = from;
    const thing = this.guidedMissionThing();
    const left = thing ? (this.wayField(thing.position)[this.currentTile.y]?.[this.currentTile.x] ?? -1) : -1;
    const passed = session.planetPassed ?? [];
    const says = passDue(sighting, { taken: session.stepsTaken ?? 0, left, passed });
    if (!thing || !says) {
      return;
    }
    const { canopy, brim } = this.currentMap.layers;
    const pass = runPast(
      this.collisionData,
      this.walkAheadTo(thing.position),
      viewTiles(view, TILE_SIZE),
      (tile) => this.isBlocked(tile),
      ({ x, y }) => (canopy.tiles[y]?.[x] ?? -1) >= 0 || (brim.tiles[y]?.[x] ?? -1) >= 0,
    );
    if (pass) {
      const icon = this.add.image(0, 0, iconTextureKey(itemIconName(thing.itemId)));
      this.planetPass = { view: new PlanetPassView(this, { sighting, pass, says, thing: icon, still: this.reducedMotion }), left };
    }
  }

  /** The walk the compass points along to a tile, this one first, as far as the first doorway in it. */
  private walkAheadTo(tile: GridPosition): GridPosition[] {
    const field = this.routeField(tile);
    const costs = this.routeCosts();
    const walk: GridPosition[] = [this.currentTile];
    for (let here = this.currentTile, facing = this.facing; here.x !== tile.x || here.y !== tile.y; ) {
      const corner = aheadOnWalk(field, here, tile, undefined, facing, costs);
      if (corner.x === here.x && corner.y === here.y) {
        break;
      }
      facing = facingToward(here, corner);
      while (here.x !== corner.x || here.y !== corner.y) {
        here = { x: here.x + Math.sign(corner.x - here.x), y: here.y + Math.sign(corner.y - here.y) };
        walk.push(here);
      }
    }
    return walk;
  }

  /** This raid's patch of shimmering grass, while nothing has been through it (`world/shimmer.ts`). */
  private shimmerHere(): { readonly x: number; readonly y: number } | undefined {
    const session = this.runSession;
    const shimmer = session?.plan?.shimmer;
    return shimmer && !session?.shimmerMet && session?.plan?.insertion.mapId === this.currentMap.id
      ? shimmer.position
      : undefined;
  }

  /**
   * The glitter over the shimmering grass: seen from the path, which is the
   * whole of what says it is there.
   */
  private createShimmer(): void {
    const tile = this.shimmerHere();
    if (!tile) {
      return;
    }
    const x = tile.x * TILE_SIZE + TILE_SIZE / 2;
    const y = tile.y * TILE_SIZE + TILE_SIZE / 2;
    for (const glint of SHIMMER_GLINTS) {
      // A four-pointed twinkle: two crossed white bars with a dark rim and a
      // pale gold heart, drawn as the prize's light is rather than loaded.
      // The rim is what reads from across a screen: five-pixel crosses in pale
      // yellow, and then white ones, could not be found on the vale's grass in
      // a picture by somebody who knew where to look.
      const twinkle = this.add.graphics().setDepth(overTheTrees(tile.y));
      drawShimmerGlint(twinkle, SHIMMER_GLINT_LEAST);
      twinkle.setPosition(x + glint.dx, y + glint.dy).setAlpha(SHIMMER_GLINT_DIM);
      // It grows as it lights, a whole pixel at a time: scaled, its bars were
      // drawn in fractions of a pixel (`world/twinkle.ts`).
      let reach = SHIMMER_GLINT_LEAST;
      this.tweens.add({
        targets: twinkle,
        alpha: { from: SHIMMER_GLINT_DIM, to: 1 },
        onUpdate: () => {
          const now = twinkleReach(SHIMMER_GLINT_REACH, SHIMMER_GLINT_LEAST, litFromAlpha(twinkle.alpha, SHIMMER_GLINT_DIM));
          if (now !== reach) {
            reach = now;
            drawShimmerGlint(twinkle.clear(), reach);
          }
        },
        duration: SHIMMER_GLINT_MS,
        delay: glint.delayMs,
        yoyo: true,
        repeat: -1,
        repeatDelay: SHIMMER_REST_MS,
        ease: 'Sine.easeInOut',
      });
      this.mapObjects.push(twinkle);
    }
  }

  /**
   * Stepping into the shimmering grass: its place's rarest Pokemon, at once
   * and with no roll about whether, and the one wild meeting with better than
   * the wild's odds of a shiny (`world/shimmer.ts`). Met once: the session
   * keeps that, because the world is rebuilt after the fight.
   */
  private tryShimmer(): boolean {
    const session = this.runSession;
    const shimmer = session?.plan?.shimmer;
    const tile = this.shimmerHere();
    if (!session || !shimmer || !tile || tile.x !== this.currentTile.x || tile.y !== this.currentTile.y) {
      return false;
    }
    session.shimmerMet = true;
    audioManager.play('encounter');
    this.transitionToBattle({
      wild: { speciesId: shimmer.speciesId, level: shimmer.level, shiny: rollShimmerShiny(session.shinyRng) },
      teachingBattle: false,
    });
    return true;
  }

  /**
   * X marks the spot (`treasure/treasureMap.ts`): the chart's own red X,
   * painted on the sand over the chest for a raid that set out with the chart
   * whole, so the tile the chart points at is the tile that looks dug for.
   * Kept with the prize gleams, which is what takes it off when the chest
   * comes up (`takeLootMarksOff`).
   */
  private createTreasureCross(loot: WorldLoot): void {
    const cross = this.add.graphics().setDepth(atRow(MARKER_BAND, loot.position.y));
    const x = loot.position.x * TILE_SIZE;
    const y = loot.position.y * TILE_SIZE;
    // Two strokes corner to corner, two pixels thick, over a dark edge so it reads on sand.
    for (const [ink, grow] of [[0x601008, 1], [0xc83020, 0]] as const) {
      cross.fillStyle(ink, 1);
      for (let d = 3; d <= 12; d += 1) {
        cross.fillRect(x + d - grow, y + d - grow, 2 + grow * 2, 1 + grow * 2);
        cross.fillRect(x + 14 - d - grow, y + d - grow, 2 + grow * 2, 1 + grow * 2);
      }
    }
    cross.fillStyle(0xf05838, 1);
    for (let d = 3; d <= 12; d += 1) {
      cross.fillRect(x + d, y + d, 1, 1);
      cross.fillRect(x + 15 - d, y + d, 1, 1);
    }
    this.mapObjects.push(cross);
    this.prizeGleams.set(loot.id, cross);
  }

  /**
   * What makes a rare find a decision rather than a surprise: a light over it
   * and its name beside it, both readable from across a clearing.
   *
   * The gleam is drawn in `CANOPY_BAND`, the one band above the figures, which
   * is deliberate and is the whole reason it works in a wood: the light shows
   * over a tree crown, so a Leaf Stone in the withy beds is a thing you notice
   * from the bank rather than a thing you tread on. It is the only mark in that
   * band that is not a crown, and it is two tiles of nothing being taken from
   * the map - the icon under it is still the thing.
   *
   * The caption speaks with the `prize` voice, so unlike every other name on
   * the map it does not wait to be walked up to (`ui/captionReveal.ts`).
   */
  private createPrizeGleam(loot: WorldLoot, x: number, y: number): void {
    // A four-pointed star: two crossed bars and a bright centre, drawn rather
    // than loaded, because it is four rectangles and an asset for it would be
    // an asset to keep in provenance for no gain.
    const gleam = this.add.graphics().setDepth(overTheTrees(loot.position.y));
    drawPrizeGleam(gleam, PRIZE_GLEAM_REACH);
    gleam.setPosition(x, y - TILE_SIZE / 2 - 2);
    // It draws in as its light fades, a whole pixel at a time: scaled, its
    // two-pixel bars were drawn 1.2 pixels wide (`world/twinkle.ts`).
    let reach = PRIZE_GLEAM_REACH;
    this.tweens.add({
      targets: gleam,
      alpha: { from: 1, to: PRIZE_GLEAM_DIM },
      onUpdate: () => {
        const now = twinkleReach(PRIZE_GLEAM_REACH, PRIZE_GLEAM_LEAST, litFromAlpha(gleam.alpha, PRIZE_GLEAM_DIM));
        if (now !== reach) {
          reach = now;
          drawPrizeGleam(gleam.clear(), reach);
        }
      },
      duration: PRIZE_GLEAM_PULSE_MS,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.mapObjects.push(gleam);
    this.prizeGleams.set(loot.id, gleam);

    const label = new WorldLabel(this, {
      subject: prizeRect(loot.position),
      text: prizeWords(loot).toUpperCase(),
      tone: LABEL_TONES.prize,
      depth: atRow(CAPTION_BAND, loot.position.y),
      speech: { voice: 'prize', tiles: [loot.position] },
    });
    this.worldLabels.push(label);
    this.prizeLabels.set(loot.id, label);
  }

  /**
   * Every prize on this map that the camera can currently see, remembered for
   * the rest of the raid, and chimed for the first time it comes into view.
   *
   * Seeing is the camera's view rather than the survey disc: the survey is what
   * the drop-in map lights and is deliberately tighter than a screen, and a
   * prize the player has looked straight at but not walked within four tiles of
   * has still been seen.
   */
  private notePrizesInView(): void {
    if (!this.isLootAvailable()) {
      return;
    }
    const view = this.cameras.main.worldView;
    for (const loot of getVisibleLoot(
      this.lootForCurrentMap(),
      true,
      this.collectedLootIds,
    )) {
      if (!isPrize(loot) || this.seenPrizeIds.has(loot.id)) {
        continue;
      }
      // The raid's stake is known from the first frame: it is what the raid is for.
      if (isStake(loot)) {
        this.seenPrizeIds.add(loot.id);
        continue;
      }
      const x = loot.position.x * TILE_SIZE + TILE_SIZE / 2;
      const y = loot.position.y * TILE_SIZE + TILE_SIZE / 2;
      if (x >= view.left && x <= view.right && y >= view.top && y <= view.bottom) {
        this.seenPrizeIds.add(loot.id);
        audioManager.play('prizeSighted');
      }
    }
  }

  private createPois(): void {
    if (!this.isLootAvailable()) {
      return;
    }

    for (const poi of this.poisHere()) {
      // An opened cache stands until every piece of it is in somebody's pack:
      // walked away from half searched, it is still there to come back to.
      if (this.activatedPoiIds.has(poi.id) && this.piecesLeftIn(poi) === 0) {
        continue;
      }
      this.createPoi(poi);
    }
  }

  /**
   * This map's caches as the raid finds them: the map's own landmarks, and
   * every bag a beaten trainer dropped on it (`world/trainerBags.ts`), which
   * is searched exactly as a cache is.
   */
  private poisHere(): readonly WorldPoi[] {
    const bags = Object.values(this.runSession?.trainerBags ?? {}).filter(
      (bag): bag is TrainerBag => bag !== null && bag.mapId === this.currentMap.id,
    );
    return bags.length === 0
      ? this.currentMap.pois
      : [...this.currentMap.pois, ...bags.map((bag) => (bag.id === LOST_HAUL_BAG_ID ? lostHaulPoi(bag) : bagAsPoi(bag)))];
  }

  /**
   * Every trainer this raid has beaten drops their bag where they stood, once
   * (`world/trainerBags.ts`). Asked on every rebuild of the world, which is
   * how a fight returns here, so the bag of the trainer just beaten is rolled
   * now and every bag rolled before is left as it is.
   */
  private dropBeatenTrainersBags(): void {
    for (const encounter of this.trainerEncounters) {
      // TEAM PLANET go up with everything they have on them (`planetLaunch.ts`).
      if (!this.defeatedTrainerIds.has(encounter.trainer.id) || isPlanetStandoff(encounter)) {
        continue;
      }
      this.dropBag(this.bagOwnerOf(encounter), encounter.mapId, () => {
        const fell = this.whereTrainerFell(encounter);
        // Beside somebody who is still there, never under them.
        return fell && this.soreLoserOn(fell) ? this.bagRestingTile(fell) : fell;
      });
    }
  }

  /**
   * What the last raid lost lies where the player fell, in a bag of their own
   * things (`run/lostHaul.ts`): laid the first time this raid's world is built
   * on its map, and kept with the trainers' bags from then, so a fight never
   * moves it. Never in a guard's reach: fallen to one, the nearest step out of
   * it (`unguardedRestNear`).
   */
  private layLostHaul(): void {
    const session = this.runSession;
    const haul = session?.lostHaul;
    if (!session || !haul || haul.mapId !== this.currentMap.id || session.trainerBags?.[LOST_HAUL_BAG_ID] !== undefined) {
      return;
    }
    const mission = session.plan?.guidedMission;
    const outFor = mission?.cache === LOST_HAUL_BAG_ID ? mission.itemId : undefined;
    const fell = this.bagRestingTile(haul.position) ?? haul.position;
    const guarded = guardedTiles(this.guardsHere(), (tile) => this.guardGroundBlocked(tile));
    const here = this.currentTile;
    const resting = guarded.some((tile) => tile.x === fell.x && tile.y === fell.y)
      ? (unguardedRestNear(
          haul.position,
          guarded,
          (tile) => this.boulderMayRest(tile) && !(tile.x === here.x && tile.y === here.y),
          (tile) => this.isBlocked(tile),
        ) ?? fell)
      : fell;
    (session.trainerBags ??= {})[LOST_HAUL_BAG_ID] = lostHaulBag(haul, resting, outFor);
  }

  /**
   * The Pokemon the last raid lost were waiting by its things: they come back
   * as the bag is opened, into the pack as a catch does, so one there is no
   * room for waits on and comes when the bag is opened again with room made.
   * What is said of each, in order.
   */
  private welcomeBackLostPokemon(): string[] {
    const session = this.runSession;
    const haul = session?.lostHaul;
    if (!session || !haul || haul.pokemon.length === 0) {
      return [];
    }
    const lines: string[] = [];
    const left: unknown[] = [];
    for (const saved of haul.pokemon) {
      const pokemon = deserializePokemon(saved);
      if (!pokemon) {
        continue;
      }
      // The player's own is never refused for room: the pack puts down what
      // must go where they stand, as it does for a mission's thing
      // (`thingsToPutDownForPokemon`), and says what.
      const putDown = this.makeRoomForAWaitingPokemon(pokemon);
      const room = clearPackRoomForPokemon(this.bag, pokemon);
      if (!room.fits) {
        left.push(saved);
        lines.push(packFullForPokemonLine(pokemon, this.bag));
        continue;
      }
      session.manager.registerReturnedPokemon(pokemon);
      syncPackCargo(this.bag, session.manager.snapshot());
      this.packReseated = this.packReseated || room.reseated;
      if (this.party.pokemon.length < PARTY_LIMIT) {
        this.party.addPokemon(pokemon);
      } else {
        this.caughtPokemonStash.push(pokemon);
      }
      lines.push(`${waitingLine(pokemon.name.toUpperCase())}${putDown ? ` ${madeRoomLine(putDown, 'it')}` : ''}`);
    }
    session.lostHaul = { ...haul, pokemon: left };
    if (left.length < haul.pokemon.length) {
      audioManager.play('catchSuccess');
      this.goOnAir();
    }
    const ride = this.aPidgeyCallsTheRide();
    if (ride) {
      lines.push(ride);
    }
    return lines;
  }

  /**
   * A beaten hunter as the bag they drop is rolled for. Only the first hunter
   * a raid beats carries at a hunter's odds: there is one in every district,
   * and a bag of signature gear behind every one of them would make the
   * raid's danger its vending machine.
   */
  private hunterBagOwner(hunter: Pick<PackHunter, 'id' | 'rivalId'>): BagOwner {
    // A hunter's bag that found no tile to fall on is not one: the raid's
    // hunter-odds bag is still to come.
    const huntersBagged = Object.entries(this.runSession?.trainerBags ?? {}).some(([id, bag]) => bag !== null && isHunterBagId(id));
    return {
      id: hunter.id,
      name: hunterRival(hunter.rivalId).name,
      kit: HUNTER_KITS[hunter.rivalId],
      standing: huntersBagged ? 'veteran' : 'hunter',
    };
  }

  /**
   * Where a beaten trainer's bag falls: where the fight was. A watching
   * trainer walks up to whoever steps into the watch and stops one tile short
   * of them (`trainerApproach.ts`), so on the way back from that fight the
   * player is standing in the trainer's line, and the bag falls on the tile
   * beside them towards the post. A trainer spoken to never left their post.
   */
  private whereTrainerFell(encounter: RunTrainerEncounter): GridPosition | undefined {
    const post = encounter.position;
    const player = this.currentTile;
    const inLine = encounter.mapId === this.currentMap.id && (post.x === player.x || post.y === player.y);
    const away = Math.abs(post.x - player.x) + Math.abs(post.y - player.y);
    if (!inLine || away <= 1) {
      return post;
    }
    const step = { x: Math.sign(post.x - player.x), y: Math.sign(post.y - player.y) };
    return this.bagRestingTile({ x: player.x + step.x, y: player.y + step.y }) ?? post;
  }

  /** A trainer as the bag they would drop is rolled for: their kit, and their standing on this raid. */
  private bagOwnerOf(encounter: RunTrainerEncounter): BagOwner {
    const boss = encounter.bossId !== undefined;
    return {
      id: encounter.trainer.id,
      name: encounter.trainer.name,
      kit: kitFor(encounter.design),
      standing: boss
        ? 'boss'
        : // A new save's first raids: the first bags a player ever opens are what
          // sells them on bags, so they always hold a find, roadside or not.
          this.runSession?.plan?.stagedChase === true || this.runSession?.plan?.pidgeyMission === true
          ? 'newcomer'
          : this.runSession?.plan?.roadsideTrainers?.includes(encounter.trainer.id)
            ? 'roadside'
            : standingOf(encounter.trainer.party.map((pokemon) => pokemon.level), false),
    };
  }

  /**
   * Whether this trainer's bag, if beaten, holds a rare find or a treasure.
   * The roll is the raid's from the moment it deploys, so it can be shown
   * before the fight - as a glint over the trainer, never as what it is - and
   * the fight becomes a choice: that fisherman is worth the detour.
   */
  private trainerBagGlints(encounter: RunTrainerEncounter): boolean {
    const seed = this.runSession?.seed;
    if (seed === undefined || !this.isLootAvailable() || isPlanetStandoff(encounter)) {
      return false;
    }
    const best = rollBagContents(this.bagOwnerOf(encounter), seed)?.best;
    return best === 'rare' || best === 'treasure';
  }

  /**
   * The mark over a trainer whose bag is worth the fight: FireRed's emote
   * bubble - the same cream bubble and tail as the "!" a trainer shows when
   * they spot you - with a little bag in it, bobbing over their head. A
   * thought rather than a thing: the bag's own icon hung over a figure read
   * as a bag lying on the ground a tile north of them, and the shiny stars
   * already mean a shiny Pokemon.
   */
  private createTrainerGlint(encounter: RunTrainerEncounter): void {
    if (!this.add?.graphics) {
      return;
    }
    const mark = this.add.graphics().setDepth(overTheTrees(encounter.position.y, 0.1));
    this.paintBagMark(mark);
    this.placeSpottedMark(mark, encounter.position.x, encounter.position.y, Number.POSITIVE_INFINITY);
    this.tweens?.add?.({
      targets: mark,
      y: mark.y - TRAINER_GLINT_BOB,
      duration: 260,
      yoyo: true,
      hold: 120,
      repeat: -1,
      repeatDelay: TRAINER_GLINT_EVERY_MS,
      ease: 'Sine.easeOut',
    });
    this.trainerGlints.set(encounter.trainer.id, mark);
    this.mapObjects.push(mark);
  }

  /** The bag-in-a-bubble mark, a pixel at a time like the spotted "!", in the dropped bag's own leather. */
  private paintBagMark(mark: Phaser.GameObjects.Graphics): void {
    const box = (color: number, x: number, y: number, w: number, h: number) =>
      mark.fillStyle(color, 1).fillRect(x, y, w, h);
    box(SPOTTED_INK, 0, 0, 11, 13);
    box(SPOTTED_CREAM, 1, 1, 9, 11);
    box(SPOTTED_INK, 4, 13, 3, 1);
    box(SPOTTED_CREAM, 5, 13, 1, 1);
    box(SPOTTED_INK, 5, 14, 1, 1);
    // The bag: a strap over a body, a flap of lighter leather and a buckle.
    box(SPOTTED_INK, 4, 2, 3, 1);
    box(SPOTTED_INK, 3, 3, 1, 1);
    box(SPOTTED_INK, 7, 3, 1, 1);
    box(SPOTTED_INK, 2, 4, 7, 6);
    box(BAG_MARK_LIGHT, 3, 5, 5, 2);
    box(BAG_MARK_LEATHER, 3, 7, 5, 2);
    box(BAG_MARK_BUCKLE, 5, 6, 1, 1);
  }

  /**
   * Hides a trainer's mark while the player stands beside them. It hangs over
   * the tile above the trainer's head, which is where somebody walking up
   * from the north stands, and drawn over a face it is a smudge; by then the
   * choice it was there for has been made.
   */
  private tendTrainerGlints(): void {
    if (!this.trainerGlints || this.trainerGlints.size === 0) {
      return;
    }
    const near = (tile: GridPosition | null, at: GridPosition): boolean =>
      tile !== null && Math.abs(tile.x - at.x) <= 1 && Math.abs(tile.y - at.y) <= 1;
    for (const encounter of this.trainersForCurrentMap()) {
      // And under a roof the player is not under: the mark is drawn over the
      // lid, so from outside it would float on the hillside.
      const roofedAway =
        (interiorAt(this.currentMap.id, encounter.position)?.id ?? null) !== (this.currentInterior?.id ?? null);
      this.trainerGlints
        .get(encounter.trainer.id)
        ?.setVisible(!roofedAway && !near(this.currentTile, encounter.position) && !near(this.targetTile, encounter.position));
    }
  }

  /** Takes a trainer's mark down as they come for the player: it would hang over the tile they left. */
  private dropTrainerGlint(trainerId: string): void {
    this.trainerGlints?.get(trainerId)?.destroy();
    this.trainerGlints?.delete(trainerId);
  }

  /**
   * Rolls one owner's bag and lays it, the first time they are beaten this
   * raid; a later beating (a hunter back for the enrage) drops nothing more.
   * A bag that lands on the map in view falls on to its tile.
   */
  private dropBag(owner: BagOwner, mapId: WorldMapId, restsOn: () => GridPosition | undefined): void {
    const session = this.runSession;
    const id = bagIdFor(owner.id);
    if (!session || session.seed === undefined || session.trainerBags?.[id] !== undefined) {
      return;
    }
    const contents = rollBagContents(owner, session.seed);
    const position = contents ? restsOn() : undefined;
    const bag: TrainerBag | null =
      contents && position ? { id, mapId, position: { ...position }, label: bagLabel(owner), ...contents } : null;
    (session.trainerBags ??= {})[id] = bag;
    if (mapId !== this.currentMap.id || !this.isLootAvailable()) {
      return;
    }
    if (!contents) {
      // Said, so a trainer who had nothing is not mistaken for a bag that
      // failed to drop - and so a player learns who travels light.
      this.bagLines.push(travellingLightLine(owner.name));
      return;
    }
    if (!bag) {
      return;
    }
    // Drawn by `createPois` with every other cache, and seen to fall once it is.
    this.bagsFalling.push(bag);
  }

  /**
   * Lets the bags dropped by the fight just won fall on to their tiles, once
   * the fade back from it has cleared - seen to fall, rather than found
   * already lying there.
   */
  private letBagsFall(): void {
    for (const bag of this.bagsFalling) {
      const sprite = this.poiSprites.get(bag.id);
      if (!sprite) {
        continue;
      }
      // Drawn whole from the first frame and only its fall animated: the
      // tween clock runs slow on a long frame, and a bag that waited on it to
      // be seen at all was a bag nobody found (playtest, 25 Nov 2026).
      sprite.setY(bag.position.y * TILE_SIZE);
      this.tweens?.add?.({
        targets: sprite,
        y: bag.position.y * TILE_SIZE + TILE_SIZE / 2,
        delay: BAG_DROP_DELAY_MS,
        duration: 300,
        ease: 'Bounce.easeOut',
        onStart: () => audioManager.play('bagDropped'),
      });
    }
    this.bagsFalling = [];
  }

  /** Whether a dropped bag holds a rare find or a treasure, which its caption gives away. */
  private bagGlints(poi: WorldPoi): boolean {
    const taken = this.searchStateOf(poi).taken;
    return searchPieces(poi.reward).some((piece, index) => isPrizeFind(piece) && !taken.includes(index));
  }

  /**
   * Where a beaten hunter's bag falls: a step beyond where they stood, away
   * from the player. A hunter is beaten from the tile touching the player, and
   * a bag laid there read as dropped on the player's feet (fresh-player
   * playtest, 2 Dec 2026); a step back it reads as theirs, let go as they gave
   * up. Where that step is not a place a bag can lie, the nearest that is.
   */
  private hunterBagTile(stood: GridPosition): GridPosition | undefined {
    return this.bagRestingTile(stepBeyond(this.currentTile, stood)) ?? this.bagRestingTile(stood);
  }

  /**
   * Where a bag dropped on `tile` comes to rest: that tile if nothing a raid
   * is for is on it, else the nearest that is, a tile or two away - a hunter
   * can be beaten on an exit or beside a cache. Undefined if nowhere near is
   * free, and then it drops nothing.
   */
  private bagRestingTile(tile: GridPosition): GridPosition | undefined {
    for (let reach = 0; reach <= 2; reach += 1) {
      for (let dy = -reach; dy <= reach; dy += 1) {
        for (let dx = -reach; dx <= reach; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== reach) {
            continue;
          }
          const spot = { x: tile.x + dx, y: tile.y + dy };
          if (this.boulderMayRest(spot) && !(spot.x === this.currentTile.x && spot.y === this.currentTile.y)) {
            return spot;
          }
        }
      }
    }
    return undefined;
  }

  /** A landmark's figure and caption, as it stands now. */
  private createPoi(poi: WorldPoi): void {
    // A landmark a banked contract finished with for good. It still stands -
    // taking it off the map would leave the player nothing to read their own
    // work off - but it is drawn done: the finished icon, the quiet tone, and
    // a caption saying what it is now rather than what working it would open.
    const worked = isLandmarkWorked(poi.id, this.completedContracts);
    const x = poi.position.x * TILE_SIZE + TILE_SIZE / 2;
    const at = cratePlace(poi, this.isHeldOpen(poi));
    const station = this.add.container(x, at.y).setDepth(at.depth);
    // A landmark that opens an exit and a landmark that holds supplies are
    // different objects, so they are drawn as different things rather than
    // one shared box. Every map now has one of each.
    station.add(
      this.add.image(
        0,
        0,
        iconTextureKey(worked ? WORLD_ICONS.landmarkWorked : crateIcon(poi, this.activatedPoiIds.has(poi.id) ? 'open' : 'shut')),
      ),
    );
    const label = new WorldLabel(this, {
      subject: tileRect(poi.position),
      // Oak's Field Station is both a sealed exit and a cache, so the label
      // has to say so - the mast art can only show one of the two.
      text: this.poiCaption(poi, worked),
      tone: worked ? LABEL_TONES.worked : LABEL_TONES.station,
      depth: atRow(CAPTION_BAND, poi.position.y),
      speech: { voice: 'name', tiles: [poi.position] },
    });
    this.worldLabels.push(label);
    this.poiLabels.set(poi.id, label);
    this.poiSprites.set(poi.id, station);
    this.mapObjects.push(station);
  }

  /** What a landmark's caption says, as it stands now. */
  private poiCaption(poi: WorldPoi, worked: ReturnType<typeof isLandmarkWorked>): string {
    // Its guard, while it stands, is named on it: who, and what it sits on.
    const guard = this.guardsHere().find((candidate) => candidate.guards.poiId === poi.id);
    return worked
      ? workedLandmarkCaption(poi, worked)
      : this.activatedPoiIds.has(poi.id)
        ? `${poi.label}\n${openedCacheLine(this.piecesLeftIn(poi))}${this.bagGlints(poi) ? `\n${BAG_GLINT_LINE}` : ''}`
        : `${poi.label}\n${poi.effect === 'unlock-extraction'
          ? `${poi.unlockedExtractionLabel ?? 'EXIT'}: SEALED${poi.reward.length > 0 ? ' + CACHE' : ''}`
          : // A locked crate keeps what is in it to itself: the lock is the
            // line. So does every cache now - what is in one is found by
            // searching it (`cacheSearch.ts`) - but how many things it holds
            // is known from the lid, as the search's own rows show it.
            poi.locked
            ? 'LOCKED: NEEDS A LOCKPICK'
            : guard
              ? // While its guard stands, who that is and what it has is the
                // line: what else is inside is found once it is beaten, and a
                // third line found no seat in the corner of a fenced yard.
                guardedCaptionLine(guard, this.unbankedHoardName(poi.id))
              : `${isBagId(poi.id) ? 'BAG' : 'CACHE'}: ${this.piecesLeftIn(poi)} TO FIND${this.bagGlints(poi) ? `\n${BAG_GLINT_LINE}` : ''}`}`;
  }

  /** Takes a landmark's figure and caption off the map. */
  private removePoi(poiId: string): void {
    this.poiSprites.get(poiId)?.destroy();
    this.poiSprites.delete(poiId);
    this.removeWorldLabel(this.poiLabels.get(poiId));
    this.poiLabels.delete(poiId);
  }

  /**
   * The one route on the map only the player has, named so it is not guessed at.
   *
   * A bank is drawn all over these maps and none of the others may be hopped,
   * so the one that may says so - and says the only thing that matters about
   * it, which is that there is no way back up. It speaks like any other name:
   * within five walking steps, or on a held look.
   */
  private createLedgeLabels(): void {
    for (const ledge of ledgesForMap(this.currentMap.id)) {
      for (const tile of ledge.brow) {
        this.paintLedgeMark(tile, ledge.drop);
      }
      // The bank rather than the brow, because the brow is the tile the player
      // is standing on when the caption speaks - and a caption gives the player
      // room while any other seat is clear, so one named after the ground under
      // their feet has nowhere left to sit. Seated on the far side of the drop,
      // it is on the ground the hop lands on: exactly what it is about.
      const tiles = [...ledge.brow, ...ledge.brow.flatMap((from) => ledgeHopTiles(ledge, from).slice(0, -1))];
      const left = Math.min(...tiles.map((tile) => tile.x));
      const top = Math.min(...tiles.map((tile) => tile.y));
      this.worldLabels.push(
        new WorldLabel(this, {
          subject: {
            x: left * TILE_SIZE,
            y: top * TILE_SIZE,
            width: (Math.max(...tiles.map((tile) => tile.x)) - left + 1) * TILE_SIZE,
            height: (Math.max(...tiles.map((tile) => tile.y)) - top + 1) * TILE_SIZE,
          },
          text: ledgeCaption(ledge),
          tone: LABEL_TONES.ledge,
          depth: atRow(CAPTION_BAND, top),
          placement: ledge.drop === 'up' ? 'above' : 'below',
          speech: { voice: 'name', tiles: ledge.brow },
        }),
      );
    }
  }

  /** Two chevrons on the brow, pointing the way the drop goes (`world/groundMarks.ts`). */
  private paintLedgeMark(tile: GridPosition, drop: Direction): void {
    this.layGroundMark(ledgeMark(drop), tile, atRow(MARKER_BAND, tile.y));
  }

  /** Every raid boundary names where it leads, so no route has to be guessed. */
  private createRouteTransitionLabels(): void {
    const session = this.runSession;
    if (!session) {
      return;
    }
    const contract = session.plan?.contract;

    for (const warp of this.currentMap.warps) {
      // A way through to another place of this same map is a door, named by
      // the place it leads into (`createDoorwayLabels`).
      if (warp.destinationMapId === this.currentMap.id) {
        continue;
      }
      // While a first contract is running, only the areas it needs are named,
      // so a new player is never invited deeper than their objective.
      if (
        contract &&
        warp.destinationMapId !== contract.mapId &&
        warp.destinationMapId !== session.plan?.insertion.mapId
      ) {
        continue;
      }
      this.worldLabels.push(
        new WorldLabel(this, {
          // A boundary is two tiles wide and is named from between them.
          subject: { ...tileRect(warp.source), width: TILE_SIZE * 2 },
          text: `${worldMapName(warp.destinationMapId).toUpperCase()} ${this.warpArrow(warp)}`,
          tone: LABEL_TONES.route,
          depth: atRow(CAPTION_BAND, warp.source.y),
          speech: {
            voice: 'name',
            tiles: [warp.source, { x: warp.source.x + 1, y: warp.source.y }],
          },
        }),
      );
    }
  }

  /**
   * Names every way through on a map made of several places by where it
   * leads: the house's name over its door, the street's over the mat inside,
   * with the way to press. A door is a name like any other, spoken once the
   * player has walked up to it - from across a street every front door saying
   * what it is would bury the street.
   */
  private createDoorwayLabels(): void {
    const areas = this.currentMap.areas;
    if (!this.runSession || !areas) {
      return;
    }
    const doorways: { readonly spec: WorldLabelSpec; readonly key: string }[] = [];
    for (const warp of this.currentMap.warps) {
      if (
        warp.destinationMapId !== this.currentMap.id ||
        warp.activation !== 'push' ||
        !warp.toward ||
        warp.secondary
      ) {
        continue;
      }
      const leadsTo = placedAreaAt(areas, warp.destination);
      if (!leadsTo) {
        continue;
      }
      const doorway = nextTileFromDirection(warp.source, warp.toward);
      // The doorway, the tile it is gone through from, and what is drawn to
      // go through it: the caption sits by the whole of it - beside a
      // stairwell, not on its steps - rather than on the person standing at it.
      const art = warp.art ?? { x: doorway.x, y: doorway.y, width: 1, height: 1 };
      const left = Math.min(warp.source.x, doorway.x, art.x);
      const top = Math.min(warp.source.y, doorway.y, art.y);
      const right = Math.max(warp.source.x, doorway.x, art.x + art.width - 1);
      const bottom = Math.max(warp.source.y, doorway.y, art.y + art.height - 1);
      // Named for the place it comes out in, as the plate that rises there
      // will name it: the room, or the district outside its door.
      const text = `${districtAt(this.currentMap.id, warp.destination)?.name ?? leadsTo.name.toUpperCase()} ${PRESS_ARROWS[warp.toward]}`;
      doorways.push({
        key: `doors:${placedAreaAt(areas, warp.source)?.id ?? ''}:${text}`,
        spec: {
          subject: {
            x: left * TILE_SIZE,
            y: top * TILE_SIZE,
            width: (right - left + 1) * TILE_SIZE,
            height: (bottom - top + 1) * TILE_SIZE,
          },
          text,
          tone: LABEL_TONES.route,
          depth: atRow(CAPTION_BAND, warp.source.y),
          // On the near side of the doorway, so it never covers the door or
          // the stairs it names: under the tile in front of a door, over a mat.
          placement: warp.toward === 'down' ? 'above' : 'below',
          speech: { voice: 'name', tiles: [warp.source] },
        },
      });
    }
    // Two doors into the same room side by side are one sentence, said once
    // when both are on screen, as one keeper's two gates are: a building you
    // can walk into has two doors (`buildingInsides.ts`), and captioned one
    // each the street read THE PRESS HOUSE twice.
    for (const { spec, key } of doorways) {
      const together = doorways.filter((other) => other.key === key);
      if (together.length < 2) {
        this.worldLabels.push(new WorldLabel(this, spec));
        continue;
      }
      this.worldLabels.push(new WorldLabel(this, { ...spec, grouping: { group: key } }));
      if (together[0].spec === spec) {
        this.worldLabels.push(
          new WorldLabel(this, {
            ...spec,
            speech: { voice: 'name', tiles: together.flatMap((door) => door.spec.speech.tiles) },
            grouping: { speaksFor: key },
          }),
        );
      }
    }
  }

  // -- races ---------------------------------------------------------------------
  // A townsperson who races the player across the map (`world/races.ts`). The
  // rules and the words are there; this is only the figure, the countdown, the
  // line and the pay.

  /** The race this raid, and its course, while either is on this map. */
  private raceHere(): { readonly race: RaceState; readonly course: RaceCourse } | null {
    const race = this.runSession?.race;
    const course = race ? courseById(race.courseId) : undefined;
    return race && course && course.mapId === this.currentMap.id ? { race, course } : null;
  }

  /**
   * A judge holding the stopwatch keeps quiet from the agreement to the line:
   * his bubble would stand over the finish just as the player runs in.
   */
  private judgeTiming(entity: WorldEntity): boolean {
    const here = this.raceHere();
    if (!here || here.race.phase === 'over') return false;
    const at = here.course.judge.at;
    return entity.position.x === at.x && entity.position.y === at.y;
  }

  /**
   * What a racer calls out once the save has beaten them (`RaceCourse.beatenCalls`):
   * a rematch, not "Nobody beats me!". Read once a world, not every frame.
   */
  private racerCalls(entity: WorldEntity): readonly string[] | undefined {
    const course = this.courseOfPerson(entity);
    if (!course) return undefined;
    this.raceRecordsSeen ??= new SaveManager().load()?.raidProgress.races ?? {};
    const record = this.raceRecordsSeen[course.id];
    return record && record.wins > 0 ? course.beatenCalls(record) : undefined;
  }

  /** Whether the racers stand this raid: in every raid, never in a maker's try. */
  private racersStand(): boolean {
    return this.runSession !== undefined && !currentTry();
  }

  /** Whether they race: never on the raid for a PIDGEY, nor on the staged chase after it, which nothing crowds. */
  private racesOffered(): boolean {
    return this.racersStand() && this.runSession?.plan?.stagedChase !== true && this.runSession?.plan?.pidgeyMission !== true;
  }

  /** The course a map person is the racer for, if they are one and stand this raid. */
  private courseOfPerson(entity: WorldEntity): RaceCourse | undefined {
    return entity.kind === 'npc' && !entity.pokemon ? courseStartedAt(this.currentMap.id, entity.position) : undefined;
  }

  /**
   * A racer's map figure is out of the way: on a raid they do not stand, and on
   * one whose race has been agreed, when the race's own figure stands in for them.
   */
  private racerAway(entity: WorldEntity): boolean {
    const course = this.courseOfPerson(entity);
    return course !== undefined && (!this.racersStand() || this.runSession?.race?.courseId === course.id);
  }

  /**
   * The racer's line from where they stand, over this map as it is now
   * (`raceLine.ts`): their road, or the reeds' dry way once they have learned it.
   */
  private freshRaceLine(course: RaceCourse, knows: boolean): readonly GridPosition[] {
    const figures = [
      ...this.currentMap.entities.flatMap((entity) => [entity.position, ...(entity.idle?.roam ?? [])]),
      ...this.trainersForCurrentMap().flatMap(trainerStandsOn),
    ].filter((tile) => !(tile.x === course.racer.stands.x && tile.y === course.racer.stands.y));
    const ground = raceGround(this.currentMap, figures);
    const line = knows
      ? knowingLine(ground, course.racer.stands, course.finish.tiles, course.racer.keepsOff, course.racer.waits)
      : racerLine(ground, course.racer.stands, course.finish.tiles, course.racer.waits);
    return line ?? [course.racer.stands];
  }

  /** The racer's figure and the line on the planks, drawn as a world is built. */
  private createRaceFigures(): void {
    this.finishTape = undefined;
    if (!this.racersStand()) {
      return;
    }
    for (const course of RACE_COURSES.filter((one) => one.mapId === this.currentMap.id)) {
      this.drawFinishLine(course);
    }
    const here = this.raceHere();
    if (here) {
      this.readRaceRecord(here.course);
      if (here.race.phase === 'countdown' || here.race.phase === 'running') this.createRaceGhost();
      if (!this.raceStarted(here.race)) this.drawChalkMark(here.course);
      this.hangFinishTape(here.course, here.race);
      const place = this.racerNow(here.race);
      // Gone home is gone: not stood back up at the line when a fight rebuilds the world.
      if (here.race.outcome !== 'late') {
        this.createFigure(RACER_FIGURE_ID, place.tile, place.facing, 'npc', here.course.racer.design);
      }
    }
  }

  /**
   * The line: a chequered strip the width of a tile across the planks, under
   * every figure, and a pennant on a pole at its end, over them - so it is seen
   * from up the path and not hidden by whoever is standing on it.
   */
  private drawFinishLine(course: RaceCourse): void {
    const mark = this.add.graphics().setDepth(MARKER_BAND);
    for (const tile of course.finish.tiles) {
      const left = tile.x * TILE_SIZE + 2;
      const top = tile.y * TILE_SIZE;
      for (let row = 0; row < TILE_SIZE / 4; row += 1) {
        for (let column = 0; column < 3; column += 1) {
          mark.fillStyle((row + column) % 2 === 0 ? 0xf8f8f0 : 0x1c2028, 0.92);
          mark.fillRect(left + column * 4, top + row * 4, 4, 4);
        }
      }
    }
    this.mapObjects.push(mark);
    // The pole stands off the planks, at the head of the line against the
    // house front, and the pennant flies from its head: the chequer again,
    // small, above whoever is crossing rather than out of their back.
    const head = course.finish.tiles[0];
    // A column west of the line, so it never stands over whoever is on it.
    const poleX = (head.x - 1) * TILE_SIZE + 8;
    const poleFoot = head.y * TILE_SIZE;
    const flag = this.add.graphics().setDepth(atRow(FIGURE_BAND, head.y - 1));
    flag.fillStyle(0x3a2a1a, 1);
    flag.fillRect(poleX, poleFoot - 30, 2, 30);
    for (let row = 0; row < 3; row += 1) {
      for (let column = 0; column < 4; column += 1) {
        flag.fillStyle((row + column) % 2 === 0 ? 0xf8f8f0 : 0x1c2028, 1);
        flag.fillRect(poleX + 2 + column * 3, poleFoot - 30 + row * 3, 3, 3);
      }
    }
    this.mapObjects.push(flag);
  }

  /** The tape across the line for this race: up, or on the ground if somebody has been through it. */
  private hangFinishTape(course: RaceCourse, race: RaceState): void {
    if (!FINISH_TAPE) {
      return;
    }
    const down = race.phase === 'over' || race.clockMs >= race.racerMs;
    const line = race.outcome === 'won' ? [ghostPlace(race.trail, trailTime(race.trail))] : race.line;
    const through = down ? line.find((tile) => crossesLine(course, tile)) : undefined;
    const comesFrom = course.racer.mark.x - course.finish.tiles[0].x;
    this.finishTape = new FinishTape(this, course.finish.tiles, comesFrom, through && feetOn(through.x, through.y));
    this.mapObjects.push(...this.finishTape.parts);
  }

  /** Every frame: the player and the racer at the tape, and it going with whoever is through it. */
  private tendFinishTape(deltaMs: number): void {
    const here = this.finishTape && this.raceHere();
    if (!this.finishTape || !here) {
      return;
    }
    if (this.finishTape.update(deltaMs, this.runnersInRace(here.race))) {
      this.hearTheTape();
    }
  }

  /** The player, then the racer: where their feet are, part-way through a step or not. */
  private runnersInRace(race: RaceState): readonly Runner[] {
    const { tile, next, between } = this.racerNow(race);
    return [
      feetOn(this.player.x / TILE_SIZE, (this.player.y - PLAYER_SPRITE_Y_OFFSET) / TILE_SIZE),
      feetOn(tile.x + (next.x - tile.x) * between, tile.y + (next.y - tile.y) * between),
    ];
  }

  /** It goes with a snap, for whoever is near enough to see it go. */
  private hearTheTape(): void {
    const line = this.raceHere()?.course.finish.tiles[0];
    if (line && Math.abs(line.x - this.currentTile.x) + Math.abs(line.y - this.currentTile.y) <= RACER_EARSHOT_TILES * 2) {
      audioManager.play('tapeBreaks');
    }
  }

  /** Where the racer is now: at the start until GO, on their line after. */
  private racerNow(race: RaceState): RacerPlace {
    return racerPlace(race.line, STEP_DURATION_MS, this.raceStarted(race) ? race.clockMs : 0);
  }

  /** The best time and run on a course, read once a world rather than every frame. */
  private readRaceRecord(course: RaceCourse): void {
    const record = new SaveManager().load()?.raidProgress.races?.[course.id];
    this.raceBestMs = record?.bestMs;
    this.raceMedalHeld = record?.medal;
    this.racePerfectHeld = record?.perfect === true;
    // A best run that set off from anywhere but the mark (saved before there
    // was one) would race from a different start: it is not shown.
    const ghost = record?.ghost;
    this.raceGhost = ghost && ghost[0] === course.racer.mark.x && ghost[1] === course.racer.mark.y ? ghost : undefined;
  }

  /** The see-through you of the best run, in what the player is wearing now. */
  private createRaceGhost(): void {
    if (!this.raceGhost || this.raceGhostSprite) {
      return;
    }
    const start = ghostPlace(this.raceGhost, 0);
    this.raceGhostSprite = this.add
      .sprite(start.x * TILE_SIZE, start.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET, this.walkingTexture(), getIdleFrame(start.facing))
      .setOrigin(0, 0)
      .setAlpha(GHOST_ALPHA)
      // A cool wash, so on bright grass it reads as a memory and not a person.
      .setTint(GHOST_TINT)
      .setDepth(atRow(FIGURE_BAND, start.y) - 0.0002);
    this.mapObjects.push(this.raceGhostSprite);
  }

  /** The best run where the race clock puts it; it fades once it is over the line. */
  private drawRaceGhost(race: RaceState): void {
    const sprite = this.raceGhostSprite;
    if (!sprite || !this.raceGhost) {
      return;
    }
    const clockMs = this.raceStarted(race) ? race.clockMs : 0;
    const place = ghostPlace(this.raceGhost, clockMs);
    const fade = place.done ? Math.max(0, 1 - (clockMs - trailTime(this.raceGhost)) / GHOST_FADE_MS) : 1;
    sprite
      .setPosition(place.x * TILE_SIZE, place.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET)
      .setDepth(atRow(FIGURE_BAND, place.y) - 0.0002)
      .setFrame(place.stepping && (place.x + place.y) % 1 < 0.5 ? getWalkFrames(place.facing)[0] : getIdleFrame(place.facing))
      .setAlpha(GHOST_ALPHA * fade)
      .setVisible(fade > 0 && race.phase !== 'over');
  }

  /** Whether the race has gone: past the chalk mark and the count. */
  private raceStarted(race: RaceState): boolean {
    return race.phase === 'running' || race.phase === 'over';
  }

  /** The chalk mark while the player is wanted on it: a white box on the ground, under every figure. */
  private drawChalkMark(course: RaceCourse | null): void {
    this.raceMark?.destroy();
    this.raceMark = undefined;
    if (!course) {
      return;
    }
    const { x, y } = course.racer.mark;
    this.raceMark = this.add.graphics().setDepth(MARKER_BAND);
    this.raceMark.lineStyle(2, 0xf8f8f0, 0.95).strokeRect(x * TILE_SIZE + 2, y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
    this.mapObjects.push(this.raceMark);
  }

  /**
   * A step arrived on, at the moment it arrived: the race clock was charged the
   * whole frame before the step was walked, and the step ended `overflowMs`
   * before the frame did. Stamped here rather than read on the next frame, so a
   * run's trail - and its time over the line - is the same at any frame rate.
   */
  private noteRaceArrival(overflowMs: number): void {
    const race = this.raceHere()?.race;
    if (race?.phase === 'running') {
      race.trail = trailWith(race.trail, this.currentTile, Math.max(0, race.clockMs - overflowMs));
    }
  }

  /** On the chalk mark with nothing on screen: "On your marks..." and the count. */
  private tryToeTheMark(): boolean {
    const here = this.raceHere();
    const mark = here?.course.racer.mark;
    if (!here || here.race.phase !== 'lining-up' || !mark || mark.x !== this.currentTile.x || mark.y !== this.currentTile.y) {
      return false;
    }
    here.race.phase = 'countdown';
    here.race.countdownMs = 0;
    this.createRaceGhost();
    return true;
  }

  /** How far from the mark a player lining up may wander before the race is off. */
  private wanderedOff(course: RaceCourse): boolean {
    const { x, y } = course.racer.mark;
    return Math.abs(this.currentTile.x - x) + Math.abs(this.currentTile.y - y) > LINE_UP_REACH_TILES;
  }

  /**
   * The race called off before it started - asked to, or walked away from: as
   * if it had never been agreed, so the racer stands to be asked again and the
   * bike is the player's again.
   */
  private callOffRace(course: RaceCourse): void {
    if (!this.runSession) return;
    this.runSession.race = undefined;
    this.npcSprites.get(RACER_FIGURE_ID)?.destroy();
    this.npcSprites.delete(RACER_FIGURE_ID);
    this.npcAppearances.delete(RACER_FIGURE_ID);
    this.raceGhostSprite?.destroy();
    this.raceGhostSprite = undefined;
    this.finishTape?.destroy();
    this.finishTape = undefined;
    this.drawChalkMark(null);
    const person = this.currentMap.entities.find((entity) => this.courseOfPerson(entity) === course);
    if (person && !this.npcSprites.has(person.id)) {
      this.createFigure(person.id, person.position, person.facing, 'npc', person.design);
    }
    recordAction(`Called off the race with ${course.racer.name}`);
  }

  /** Talked to while lining up: where the mark is, or call it off. */
  private askCallItOff(course: RaceCourse): void {
    this.trainerPrompt = new ChoicePrompt(this, {
      ...speechBox(this.scale),
      lines: [callItOffQuestion(course)],
      options: CALL_IT_OFF_ANSWERS,
      selected: 0,
      onChoose: (index) => {
        this.trainerPrompt?.destroy();
        this.trainerPrompt = undefined;
        if (index === 1) {
          audioManager.play('cancel');
          this.callOffRace(course);
          this.dialogBox.showMessage(calledOffLine(course));
        }
      },
    });
  }

  /** Every frame: the racer where the clock puts them, striding while they run. */
  private drawRace(): void {
    const here = this.raceHere();
    if (!here || !this.npcSprites.has(RACER_FIGURE_ID)) {
      return;
    }
    this.drawRaceGhost(here.race);
    const place = this.racerNow(here.race);
    const x = place.tile.x + (place.next.x - place.tile.x) * place.between;
    const y = place.tile.y + (place.next.y - place.tile.y) * place.between;
    // A stride on the first half of every other tile: a run, not a glide.
    const striding = !place.home && place.between < 0.5;
    this.placeFigure(RACER_FIGURE_ID, x, y, place.home ? 'down' : place.facing, { striding });
  }

  /** Whether the racer is standing on this tile, and so in the way: at the start, or home. */
  private racerStandsOn(tile: GridPosition): boolean {
    const here = this.raceHere();
    if (!here) {
      return false;
    }
    if (here.race.outcome === 'late') {
      return false;
    }
    const place = this.racerNow(here.race);
    return (!this.raceStarted(here.race) || place.home) && place.tile.x === tile.x && place.tile.y === tile.y;
  }

  /** The racer asks: who, where, what for - and then Olly's question. */
  private offerRace(course: RaceCourse): void {
    if (!this.racesOffered()) {
      this.dialogBox.showMessages(raceNotYetLines(course));
      return;
    }
    const record = new SaveManager().load()?.raidProgress.races?.[course.id];
    this.dialogBox.showMessages(
      raceOfferLines(course, record, this.purseTakenToday(record), this.shortcutOpen(course), this.raceAsked),
    );
    this.raceAsked = true;
    this.pendingRaceAsk = course;
  }

  /** Whether the shortcut that stays the player's is open: its door's tile is not a wall. */
  private shortcutOpen(course: RaceCourse): boolean {
    const door = course.racer.keepsOff;
    return this.collisionData[door.y]?.[door.x] === false;
  }

  private purseTakenToday(record: RaceRecord | undefined): boolean {
    return record?.purseDay === raceDay(new Date());
  }

  private askToRace(course: RaceCourse): void {
    this.trainerPrompt = new ChoicePrompt(this, {
      ...speechBox(this.scale),
      lines: [raceQuestion(course)],
      options: RACE_ANSWERS,
      selected: 0,
      clickArmingMs: 300,
      onChoose: (index) => {
        this.trainerPrompt?.destroy();
        this.trainerPrompt = undefined;
        if (index !== 0) {
          audioManager.play('cancel');
          this.dialogBox.showMessage(raceDeclinedLine(course));
          return;
        }
        this.startRace(course);
      },
    });
  }

  /** YES: the racer's map figure becomes the race's, off the bike, and the countdown. */
  private startRace(course: RaceCourse): void {
    if (!this.runSession || this.runSession.race) {
      return;
    }
    const knows = racerKnowsTheWay(new SaveManager().load()?.raidProgress.races?.[course.id], this.shortcutOpen(course));
    this.runSession.race = newRace(course, this.freshRaceLine(course, knows), knows);
    const wasRiding = this.riding;
    this.setRiding(false);
    // Everybody goes from the same chalk mark, whichever side they asked from:
    // on it already, the count; otherwise they are asked to step on to it.
    const mark = course.racer.mark;
    const onMark = mark.x === this.currentTile.x && mark.y === this.currentTile.y;
    if (!onMark) {
      this.runSession.race.phase = 'lining-up';
    }
    this.drawChalkMark(course);
    this.hangFinishTape(course, this.runSession.race);
    // On the mark, the count starts at once - "ON YOUR MARKS" is its first word,
    // not a box to read, so a direction held through it goes on GO. Only a rider
    // is told first that the bike is going away.
    if (!onMark) {
      this.dialogBox.showMessage(toeTheLineLine(course, wasRiding));
    } else if (wasRiding) {
      this.dialogBox.showMessage(offTheBikeLine(course));
    }
    const person = this.currentMap.entities.find((entity) => this.courseOfPerson(entity) === course);
    if (person) {
      this.npcSprites.get(person.id)?.destroy();
      this.npcSprites.delete(person.id);
      this.npcAppearances.delete(person.id);
    }
    this.createFigure(RACER_FIGURE_ID, course.racer.stands, 'down', 'npc', course.racer.design);
    this.countdownWordShown = null;
    this.readRaceRecord(course);
    if (onMark) this.createRaceGhost();
    recordAction(`Agreed to race ${course.racer.name}`);
  }

  /**
   * Still counting: true, and the count owns the frame. On GO it is false, and
   * the frame goes on to read the keys - a direction held through the count
   * begins its step on the GO frame itself, at race clock 0, at any frame rate.
   */
  private advanceRaceCountdown(race: RaceState, deltaMs: number): boolean {
    race.countdownMs += deltaMs;
    const word = countdownWord(race.countdownMs);
    if (word === null) {
      race.phase = 'running';
      race.clockMs = 0;
      this.drawChalkMark(null);
      race.trail = trailWith([], this.currentTile, 0);
      this.showRaceWord('GO!');
      audioManager.play('raceGo');
      this.time.delayedCall(GO_SHOWN_MS, () => this.showRaceWord(null));
      return false;
    }
    if (word !== this.countdownWordShown) {
      // ON YOUR MARKS is said, not counted: three beeps, then GO.
      const counted = word !== COUNTDOWN_WORDS[0];
      this.showRaceWord(word);
      if (counted) audioManager.play('raceBeep');
    }
    return true;
  }

  /** The big word over the middle of the screen, or none: stamped as the Raid Arena's are (`stampedWord`). */
  private showRaceWord(word: string | null): void {
    this.countdownWordShown = word;
    this.raceWord?.destroy();
    this.raceWord = undefined;
    if (word === null) {
      return;
    }
    const size = stampedWord(this, RACE_WORD_TEXTURE, word, { fontSize: TITLE_FONT_SIZE, depthPx: 3, ...FIRE_LETTERING });
    // Its left edge on a whole pixel, so no column of it is split between two.
    this.raceWord = this.add
      .image(Math.floor((this.scale.width - size.width) / 2), Math.round(this.scale.height / 2) - 24, RACE_WORD_TEXTURE)
      .setOrigin(0, Math.floor(size.height / 2) / size.height)
      .setScrollFactor(0)
      .setDepth(RACE_WORD_DEPTH);
  }

  /** The race clock, charged what the raid clock is (`advanceRunClock`); and the racer giving up. */
  private chargeRace(clockMs: number): void {
    const here = this.raceHere();
    if (!here) {
      return;
    }
    // Beaten, they still run in: the clock goes on until they are home.
    if (here.race.phase === 'over' && here.race.outcome === 'won' && !this.racerNow(here.race).home) {
      here.race.clockMs += clockMs;
      return;
    }
    if (here.race.phase !== 'running') {
      return;
    }
    here.race.clockMs += clockMs;
    // Off made ground, bar the verge the race was asked from: off her road.
    const { x, y } = this.currentTile;
    const atStart = Math.abs(x - here.course.racer.stands.x) + Math.abs(y - here.course.racer.stands.y) <= 1;
    if (!atStart && !RACER_GROUND.has(this.currentMap.terrain[y]?.[x] ?? 'grass')) {
      here.race.offRoad = true;
    }
    const off = here.course.racer.keepsOff;
    if (x >= off.x && y >= off.y && x < off.x + off.width && y < off.y + off.height) {
      here.race.tookShortcut = true;
    }
    // Never gone home on a player whose step onto the line is under way: the
    // clock was charged for this frame before the step that lands there.
    const landing = this.targetTile !== null && crossesLine(here.course, this.targetTile);
    if (here.race.clockMs >= here.race.racerMs + FINISH_WAIT_MS && !landing) {
      // Gone home, and gone: their figure with them.
      here.race.phase = 'over';
      here.race.outcome = 'late';
      this.npcSprites.get(RACER_FIGURE_ID)?.destroy();
      this.npcSprites.delete(RACER_FIGURE_ID);
      this.npcAppearances.delete(RACER_FIGURE_ID);
      here.race.notice = [goneHomeLine(here.course)];
    }
  }

  /**
   * What the race has to say that is not an answer to a key: the racer running
   * in behind a winner, or giving up. Said the first moment nothing else is on
   * screen and, for the racer's words, while the player is in earshot.
   */
  private sayRaceNotice(): boolean {
    const here = this.raceHere();
    if (this.dialogBox.visible || this.trainerPrompt || this.targetTile) {
      return false;
    }
    if (here?.race.notice) {
      this.dialogBox.showMessages(here.race.notice);
      here.race.notice = undefined;
      return true;
    }
    if (!here?.race.arrivalWords || !this.racerNow(here.race).home) {
      return false;
    }
    const place = this.racerNow(here.race).tile;
    if (Math.abs(place.x - this.currentTile.x) + Math.abs(place.y - this.currentTile.y) > RACER_EARSHOT_TILES) {
      return false;
    }
    const dx = this.currentTile.x - place.x;
    const dy = this.currentTile.y - place.y;
    this.faceFigure(RACER_FIGURE_ID, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy < 0 ? 'up' : 'down');
    this.interrupt(here.race.arrivalWords, [place]);
    here.race.arrivalWords = undefined;
    return true;
  }

  /**
   * Over the line, at rest on it: who was first, the mark, and the pay. Asked
   * where the player comes to rest with nothing on screen, as an exit is.
   */
  private tryCrossRaceLine(): boolean {
    const here = this.raceHere();
    if (!here || here.race.phase !== 'running' || !crossesLine(here.course, this.currentTile)) {
      return false;
    }
    const { race, course } = here;
    // Over the line at the moment the step onto it arrived, not at the end of the frame.
    const last = race.trail.length - 3;
    const arrived = last >= 0 && race.trail[last] === this.currentTile.x && race.trail[last + 1] === this.currentTile.y;
    const timeMs = arrived ? race.trail[last + 2] : race.clockMs;
    const outcome: RaceOutcome = raceOutcome(timeMs, race.racerMs);
    const medal = raceMedal(course, timeMs, outcome === 'won');
    const trail = trailWith(race.trail, this.currentTile, timeMs);
    const perfect = medal === 'gold' && isPerfect(course, timeMs);
    const was = new SaveManager().recordRace(course.id, timeMs, outcome === 'won', medal, trail, perfect);
    const prize = racePrize(outcome, medal, {
      purseTakenToday: this.purseTakenToday(was),
      trophyBanked: was?.trophy === true,
    });
    race.phase = 'over';
    race.outcome = outcome;
    race.playerMs = timeMs;
    // First over it and it still up: they came at the line from behind it.
    if (outcome === 'won' && this.finishTape?.takenBy(0, this.runnersInRace(race))) {
      this.hearTheTape();
    }
    race.purseToPick = prize.purse;
    audioManager.play(medal === 'gold' ? 'raceGold' : outcome === 'won' ? 'raceWon' : 'raceLost');
    recordAction(`Crossed ${course.finish.name} ${outcome === 'won' ? 'first' : 'second'} in ${formatRaceTime(timeMs)}`);
    const input = {
      outcome,
      timeMs,
      racerMs: race.racerMs,
      fightMs: race.fightMs,
      foughtWild: race.foughtWild,
      offRoad: race.offRoad,
      racerKnew: race.racerKnew,
      tookShortcut: race.tookShortcut,
      shortcutOpen: this.shortcutOpen(course),
      firstGold: was?.medal !== 'gold',
      ...(was?.bestMs !== undefined ? { bestMs: was.bestMs } : {}),
      // How the run went, read off where it went: a step over the floor, or a slow start.
      ...raceRunShape(trail),
      hadPerfect: was?.perfect === true,
      beatenBefore: (was?.wins ?? 0) > 0,
      medal,
      // A first run is not a best of anything: it is the time to beat.
      // Judged on the tenth shown: 0:10.3 is not a new best on 0:10.3.
      newBest: was?.bestMs !== undefined && shownTenths(timeMs) < shownTenths(was.bestMs),
      prize,
    };
    // The judge calls a win; the racer, still out on the course, is heard from
    // as they run in. A loss the racer says themselves: they are here.
    const lines = outcome === 'won' ? judgeLines(course, input) : racerWonLines(course, input);
    const speaker = outcome === 'won' ? course.judge.at : this.racerNow(race).tile;
    if (outcome === 'won') {
      race.arrivalWords = racerArrivesLines(course, input);
    }
    this.showRaceWord(raceLineWord(course, { medal, timeMs }));
    this.time.delayedCall(LINE_WORD_MS, () => this.showRaceWord(null));
    // The first PERFECT a raid gets home: the rarest thing in the house.
    const perfectTrophy = perfect && was?.perfectTrophy !== true;
    const handed: { itemId: ItemId; quantity: number }[] = [
      { itemId: 'money', quantity: prize.money },
      ...(prize.trophy ? [{ itemId: course.trophy, quantity: 1 }] : []),
      ...(perfectTrophy ? [{ itemId: course.perfectTrophy, quantity: 1 }] : []),
    ];
    if (perfectTrophy) {
      lines.push(
        perfectTrophyLine(course, getItemById(course.perfectTrophy)?.displayName ?? course.perfectTrophy, was?.perfect === true),
      );
    }
    if (prize.trophy && medal) {
      // Under SILVER before and still no trophy at home: a wipe took the last one.
      const again = was?.bestMs !== undefined && was.bestMs < course.silverMs;
      lines.push(trophyLine(course, getItemById(course.trophy)?.displayName ?? course.trophy, again));
    }
    const named = [...lines];
    if (!this.handOver(race, course, handed)) {
      lines.push(heldPrizeLine(course, outcome === 'won'));
    }
    if (outcome === 'won') {
      this.prizesToHoldUp(race, course, handed, named);
    }
    // Seated clear of whoever is talking: the judge by his door, or the racer at the line.
    this.interrupt(lines, [speaker]);
    // The mark and time keep out of the box's way: under it when it is at the top.
    this.raceWord?.setY(Math.round(this.dialogRaised ? this.scale.height * 0.86 : this.scale.height / 2 - 24));
    this.pendingRacePurse = prize.purse;
    return true;
  }

  /** Into the pack what will go; the rest the racer holds. False when anything is held. */
  private handOver(race: RaceState, course: RaceCourse, prizes: readonly { itemId: ItemId; quantity: number }[]): boolean {
    let all = true;
    for (const prize of prizes) {
      if (prize.quantity <= 0) continue;
      if (this.collectRunItem(prize.itemId, prize.quantity)) {
        this.bankRacePrize(race, course, prize.itemId);
        continue;
      }
      all = false;
      race.held.push({ ...prize });
    }
    return all;
  }

  /**
   * What a winner is paid goes across from the judge and is held up as the line
   * that names it is read (`holdUpWhatIsSaid`), each on its own line. What the
   * pack had no room for is still his.
   */
  private prizesToHoldUp(race: RaceState, course: RaceCourse, prizes: readonly { itemId: ItemId; quantity: number }[], lines: readonly string[]): void {
    if (!PRIZES_HELD_UP) {
      return;
    }
    for (const { itemId, quantity } of prizes) {
      const name = itemId === 'money' ? formatMoney(quantity) : (getItemById(itemId)?.displayName ?? itemId).toUpperCase();
      const line = lines.find((each) => each.includes(name));
      if (line && quantity > 0 && !race.held.some((held) => held.itemId === itemId)) {
        this.toHoldUp?.push({ itemId, line, from: course.judge.at });
      }
    }
  }

  /** A purse stone or the trophy in the pack is written down if the raid gets it home. */
  private bankRacePrize(race: RaceState, course: RaceCourse, itemId: ItemId): void {
    if (PURSE_STONES.includes(itemId)) {
      race.bank.purseDay = raceDay(new Date());
    }
    if (itemId === course.trophy) {
      race.bank.trophy = true;
    }
    if (itemId === course.perfectTrophy) {
      race.bank.perfectTrophy = true;
    }
  }

  /** The day's purse: the player names the stone. */
  private askPurseStone(course: RaceCourse): void {
    // Where the call was: clear of the judge who is asking.
    this.seatDialog([course.judge.at]);
    this.trainerPrompt = new ChoicePrompt(this, {
      ...speechBox(this.scale),
      y: this.dialogBox.y,
      lines: [pursePickLine(course)],
      options: PURSE_STONES.map((stone) => this.stoneAnswer(stone)),
      selected: 0,
      clickArmingMs: 300,
      onChoose: (index) => {
        this.trainerPrompt?.destroy();
        this.trainerPrompt = undefined;
        const here = this.raceHere();
        if (!here) return;
        here.race.purseToPick = false;
        const stone = PURSE_STONES[index];
        const name = getItemById(stone)?.displayName ?? stone;
        if (this.handOver(here.race, course, [{ itemId: stone, quantity: 1 }])) {
          audioManager.play('itemObtained');
          const received = `You received a ${name.toUpperCase()}!`;
          this.prizesToHoldUp(here.race, course, [{ itemId: stone, quantity: 1 }], [received]);
          this.dialogBox.showMessage(`${received}${this.reseatNote()}`);
        } else {
          this.dialogBox.showMessage(heldPrizeLine(course, true));
        }
      },
    });
  }

  /** A stone as the purse offers it: its name, and which of the team it would evolve. */
  private stoneAnswer(stone: ItemId): string {
    const name = (getItemById(stone)?.displayName ?? stone).replace(/ Stone$/, '').toUpperCase();
    const who = this.party.pokemon.find((pokemon) => evolutionByStone(pokemon.base.id, stone));
    return who ? `${name} - ${who.base.name.toUpperCase()}` : name;
  }

  /**
   * Spoken to once the race is run: her piece if she has not said it, a prize
   * she holds, or a word. A winner's prizes are the judge's to hold.
   */
  private talkToRacerAfter(course: RaceCourse, race: RaceState): void {
    this.faceFigure(RACER_FIGURE_ID, OPPOSITE_DIRECTION[this.facing]);
    if (race.arrivalWords) {
      this.dialogBox.showMessages(race.arrivalWords);
      race.arrivalWords = undefined;
      return;
    }
    if (race.outcome !== 'won' && !this.giveHeld(race, course, course.racer.name)) {
      return;
    }
    this.dialogBox.showMessages(afterRaceLines(course, race.outcome ?? null));
  }

  /**
   * The judge spoken to after a race this raid: the purse still to choose, a
   * winner's prize held for want of room, or the time, for the pride of hearing it.
   */
  private talkToJudge(course: RaceCourse, race: RaceState): void {
    if (race.outcome === 'won' && race.purseToPick) {
      this.askPurseStone(course);
      return;
    }
    if (race.outcome === 'won' && !this.giveHeld(race, course, course.judge.name)) {
      return;
    }
    this.dialogBox.showMessages(judgeAfterLines(course, race.playerMs));
  }

  /** Hands over what is held, if anything: true when there was nothing to hand over. */
  private giveHeld(race: RaceState, course: RaceCourse, who: string): boolean {
    if (race.held.length > 0) {
      const held = race.held.splice(0);
      const names = held.map((prize) =>
        prize.itemId === 'money' ? formatMoney(prize.quantity) : getItemById(prize.itemId)?.displayName ?? prize.itemId,
      );
      if (this.handOver(race, course, held)) {
        audioManager.play('itemObtained');
        const handsOver = `${who} hands over ${names.join(' and ')}.`;
        // One line for all of it, so it is the best of it that is held up: a trophy is kept back after the money.
        this.toHoldUp?.push(...(PRIZES_HELD_UP && race.outcome === 'won' ? [{ itemId: held[held.length - 1].itemId, line: handsOver, from: nextTileFromDirection(this.currentTile, this.facing) }] : []));
        this.dialogBox.showMessage(`${handsOver}${this.reseatNote()}`);
      } else {
        this.dialogBox.showMessage(heldPrizeLine(course, race.outcome === 'won'));
      }
      return false;
    }
    return true;
  }

  /** The race chip, while the race is on. */
  private raceChip(): readonly string[] | null {
    const here = this.raceHere();
    if (!here || here.race.phase === 'over') {
      return null;
    }
    const { race, course } = here;
    const place = this.racerNow(race);
    const home = race.phase === 'running' && race.clockMs >= race.racerMs;
    // Lining up, the chip points at the chalk mark; racing, at the line.
    const target = race.phase === 'lining-up' ? course.racer.mark : course.finish.tiles[0];
    const bearing = compassBearing(this.currentTile, target);
    return raceChipLines({
      course,
      clockMs: this.raceStarted(race) ? race.clockMs : 0,
      liningUp: race.phase === 'lining-up',
      racerPlace: districtAt(this.currentMap.id, place.tile)?.name ?? null,
      racerHomeMs: home ? race.racerMs : null,
      waitLeftMs: home ? race.racerMs + FINISH_WAIT_MS - race.clockMs : null,
      bearing,
      tilesToLine: Math.abs(target.x - this.currentTile.x) + Math.abs(target.y - this.currentTile.y),
      bestMs: this.raceBestMs,
      // The floor to chase, until it has been run.
      ...(this.raceMedalHeld === 'gold' && !this.racePerfectHeld ? { perfectMs: course.perfectMs } : {}),
    });
  }

  /** On the way out: what the race paid that is only won by getting it home. */
  private bankRace(): void {
    const race = this.runSession?.race;
    const course = race && courseById(race.courseId);
    if (race && course) {
      new SaveManager().bankRaceWinnings(race.courseId, raceWinningsHome(race.bank, course, (itemId) => this.bag.count(itemId) > 0));
    }
  }

  private warpArrow(warp: MapWarp): string {
    if (warp.source.y === 0) return PRESS_ARROWS.up;
    if (warp.source.y === this.currentMap.height - 1) return PRESS_ARROWS.down;
    return warp.source.x === 0 ? PRESS_ARROWS.left : PRESS_ARROWS.right;
  }

  private createHunterSprite(): void {
    if (!this.isHunterOnCurrentMap()) {
      return;
    }
    // Drawn as this raid's rival (`hunters.ts`) - Blue, Misty and the rest are
    // their own FireRed art, which is what tells the hunter from everybody else
    // on the map now that it no longer wears the red tint.
    this.createFigure(
      HUNTER_FIGURE_ID,
      this.hunterState.position!,
      this.hunterFacing,
      'hunter',
      this.hunterRival().design,
    );
    this.hunterDrawnAs = this.hunterRival().id;
  }

  /**
   * Every figure that is not the player is made here, so which sheet it is
   * drawn from and how its facing becomes a frame are decided once - by
   * `getWorldCharacterAppearance` - and `faceFigure` can turn it later without
   * knowing which sheet that was.
   */
  private createFigure(
    id: string,
    position: GridPosition,
    facing: Direction,
    role: WorldCharacterRole,
    design?: CharacterDesignId,
  ): void {
    const appearance = getWorldCharacterAppearance(role, design);
    const sprite = this.add
      .sprite(
        position.x * TILE_SIZE,
        position.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET,
        appearance.textureKey,
        worldCharacterIdleFrame(appearance, facing),
      )
      .setOrigin(0, 0)
      .setTint(appearance.tint ?? NO_TINT)
      .setDepth(atRow(FIGURE_BAND, position.y));
    this.npcSprites.set(id, sprite);
    this.npcAppearances.set(id, appearance);
    this.mapObjects.push(sprite);
  }

  /**
   * Whether an authored figure is on this tile right now.
   *
   * A sign and a trainer are where they were put; a townsperson with a beat may
   * have shifted a tile, and owns the tile they are stepping off until the step
   * has finished drawing.
   */
  private entityHolds(entity: WorldEntity, tile: GridPosition): boolean {
    // Where it could be at all, before the dearer question of whether it is there.
    const figure = this.idleFigureOf(entity.id);
    const on = (stood: GridPosition): boolean => stood.x === tile.x && stood.y === tile.y;
    const could = figure ? idleHeldTiles(figure).some(on) : on(entity.position) || (entity.boulder !== undefined && on(this.boulderAt(entity)));
    return could && this.entityHeldTiles(entity).some(on);
  }

  /**
   * The entities holding a tile now, in the map's own order. The answer is
   * `entityHolds` asked of every entity on the map, asked instead of only the
   * few that could be there: those put on the tile, the boulders, and the
   * townsfolk whose beat has them on it now.
   */
  private entitiesHolding(tile: GridPosition): WorldEntity[] {
    const places = this.entityPlacesNow();
    const key = placeKey(tile);
    const holding: WorldEntity[] = [];
    const ask = (entity: WorldEntity): void => {
      if (!holding.includes(entity) && this.entityHolds(entity, tile)) {
        holding.push(entity);
      }
    };
    places.at.get(key)?.forEach(ask);
    places.boulders.forEach(ask);
    this.idleFigureIndexNow().byTile.get(key)?.forEach((id) => places.byId.get(id)?.forEach(ask));
    return holding.length > 1 ? holding.sort((a, b) => places.order.get(a)! - places.order.get(b)!) : holding;
  }

  private entityPlacesNow(): NonNullable<WorldScene['entityPlaces']> {
    const entities = this.currentMap.entities;
    const kept = this.entityPlaces;
    if (kept && kept.of === entities) {
      return kept;
    }
    const places: NonNullable<WorldScene['entityPlaces']> = { of: entities, at: new Map(), boulders: [], byId: new Map(), order: new Map() };
    entities.forEach((entity, index) => {
      const key = placeKey(entity.position);
      places.at.set(key, [...(places.at.get(key) ?? []), entity]);
      places.byId.set(entity.id, [...(places.byId.get(entity.id) ?? []), entity]);
      places.order.set(entity, index);
      if (entity.boulder) {
        places.boulders.push(entity);
      }
    });
    this.entityPlaces = places;
    return places;
  }

  /** The townsperson keeping a beat under this id, if one is. */
  private idleFigureOf(id: string): IdleFigure | undefined {
    return this.idleFigureIndexNow().byId.get(id);
  }

  private idleFigureIndexNow(): NonNullable<WorldScene['idleFigureIndex']> {
    const kept = this.idleFigureIndex;
    if (kept && kept.of === this.idleFigures) {
      return kept;
    }
    const index: NonNullable<WorldScene['idleFigureIndex']> = { of: this.idleFigures, byId: new Map(), byTile: new Map() };
    for (const figure of this.idleFigures) {
      index.byId.set(figure.id, figure);
      for (const tile of idleHeldTiles(figure)) {
        const key = placeKey(tile);
        const here = index.byTile.get(key);
        if (here) {
          here.push(figure.id);
        } else {
          index.byTile.set(key, [figure.id]);
        }
      }
    }
    this.idleFigureIndex = index;
    return index;
  }

  /**
   * The standing Pokemon the player just ran from, stood where it was fought
   * and following them (`world/fledPursuit.ts`): asked once, as the world is
   * rebuilt after the fight. One beaten or caught is met, and stands nowhere.
   */
  private pursuerFromTheFight(): IdleFigure[] {
    const session = this.runSession;
    const fought = session?.standingFought;
    if (!session || !fought) {
      return [];
    }
    delete session.standingFought;
    const entity = this.currentMap.entities.find((candidate) => candidate.id === fought.id);
    if (!entity || this.wasMet(entity)) {
      return [];
    }
    return [pursuingFigure(entity.id, entity.position, fought.at, facingTowards(fought.at, this.currentTile) ?? entity.facing)];
  }

  /** Every tile a figure stands on now: none once it is out of the way, two mid-step. */
  private entityHeldTiles(entity: WorldEntity): readonly GridPosition[] {
    if (this.wasMet(entity) || this.racerAway(entity) || this.inTheBath(entity)) {
      return [];
    }
    if (entity.boulder) {
      return [this.boulderAt(entity)];
    }
    if (entity.barrier && this.barrierIsOpen(entity.barrier.id)) {
      return [];
    }
    const figure = this.idleFigureOf(entity.id);
    return figure ? idleHeldTiles(figure) : [entity.position];
  }

  /**
   * Moves the townsfolk on their own small schedules.
   *
   * It is driven by the frame rather than by the raid clock, and it runs before
   * any of `update`'s early returns so a figure mid-step still finishes it while
   * the player is reading - but the beats themselves stop dead while anything is
   * on screen to read, because a person who walked off mid-sentence would leave
   * their own words hanging in the air. Nothing here spends raid time, and
   * nothing here touches the run's own randomness, so a seed plays the same raid
   * whatever the street happens to be doing.
   */
  private advanceIdleFigures(deltaMs: number): void {
    // The first raid's Pidgey to catch stands still once it is still, so the
    // compass's target stays put and OK pressed at it meets it: wandered off a
    // step, the first OK met the empty square and the partner sang (the
    // fresh-phone hunt, 2 Dec 2026, finding 21).
    const held = this.firstCatchFigure();
    if (this.idleFigures.length > 0) {
      const frozen =
        this.isWarping ||
        this.pendingHubTransition ||
        this.trainerPrompt !== undefined ||
        this.dialogBox.visible;
      const before = this.idleFigures;
      const after = holdingStill(
        before,
        advanceIdleFigures(before, {
          deltaMs,
          frozen,
          isTileFree: (tile) => !this.isBlocked(tile) && !this.isPlayerOn(tile),
          random: Math.random,
          player: this.currentTile,
          mayFollowOnto: (tile) => this.boulderMayRest(tile) && !this.isPlayerOn(tile),
          keepsOff: this.keptClear(),
        }),
        held?.id,
      );
      this.idleFigures = frozen ? after : waitingBeside(before, after, this.pokemonBeside(), this.currentTile);
      for (const frame of idleFrames(this.idleFigures)) {
        this.placeFigure(frame.id, frame.x, frame.y, frame.facing, { striding: frame.striding });
      }
    }
    this.markFirstCatch(held, deltaMs);
  }

  /** The ground round the player's own things, while there is something of theirs in them still to have (`AdvanceIdleOptions.keepsOff`). */
  private keptClear(): ((tile: GridPosition) => boolean) | undefined {
    const things = this.poisHere().find((poi) => poi.id === LOST_HAUL_BAG_ID);
    if (!things || (this.activatedPoiIds.has(things.id) && this.piecesLeftIn(things) === 0)) {
      return undefined;
    }
    const { x, y } = things.position;
    return (tile) => Math.max(Math.abs(tile.x - x), Math.abs(tile.y - y)) <= 1;
  }

  /** The standing Pokemon on the four tiles round the player, by id. */
  private pokemonBeside(): readonly string[] {
    return Object.values(DIRECTION_DELTAS).flatMap(({ x, y }) =>
      this.entitiesHolding({ x: this.currentTile.x + x, y: this.currentTile.y + y })
        .filter((entity) => entity.pokemon)
        .map((entity) => entity.id),
    );
  }

  /**
   * FireRed's "!" over the Pidgey a first raid catches, bobbing, so it is not
   * one more of the square's scenery Pidgey that only cry (the fresh-phone
   * hunt, finding 21). Gone the moment it is met.
   */
  private markFirstCatch(held: WorldEntity | undefined, deltaMs: number): void {
    if (!held || this.wasMet(held)) {
      this.firstCatchMark?.setVisible(false);
      return;
    }
    if (!this.firstCatchMark || !this.firstCatchMark.active) {
      this.firstCatchMark = this.add.graphics();
      this.paintSpottedMark(this.firstCatchMark);
      this.mapObjects.push(this.firstCatchMark);
      this.firstCatchMarkMs = 0;
    }
    this.firstCatchMarkMs += deltaMs;
    const figure = this.idleFigureOf(held.id);
    const at = figure ? idleFrames([figure])[0] : held.position;
    // Up a pixel and down again, slowly: a mark that is waiting, not a fright.
    const bob = Math.floor(this.firstCatchMarkMs / FIRST_CATCH_MARK_BOB_MS) % 2;
    this.placeSpottedMark(this.firstCatchMark, at.x, at.y, FIRST_CATCH_MARK_SETTLED_MS, this.pokemonSoles.get(held.id));
    this.firstCatchMark
      .setY(this.firstCatchMark.y - bob)
      .setDepth(overTheTrees(at.y, 0.1))
      .setVisible(true);
  }

  /** The two tiles the player owns: the one they are on, and the one they are crossing to. */
  private isPlayerOn(tile: GridPosition): boolean {
    return (
      (this.currentTile.x === tile.x && this.currentTile.y === tile.y) ||
      (this.targetTile !== null && this.targetTile.x === tile.x && this.targetTile.y === tile.y)
    );
  }

  /**
   * Puts one figure on the map, in fractional tiles.
   *
   * The one place a figure that is not the player is positioned, sorted and
   * posed, so a cutscene's actor and a townsperson keeping their own schedule
   * are moved by the same code: both answer in fractional tiles, and both of
   * them walk a tile on elapsed milliseconds rather than on a tween, which is
   * what makes a 100ms test-mode frame play the same as six 16ms ones.
   */
  private placeFigure(
    id: string,
    x: number,
    y: number,
    facing: Direction,
    options: { readonly visible?: boolean; readonly striding?: boolean } = {},
  ): void {
    const sprite = this.npcSprites.get(id);
    if (!sprite) {
      return;
    }
    // A Pokemon keeping a beat is its icon, feet on the tile's last row and one
    // facing, turned to the way it is going (`createPokemonFigure`).
    const pokemonSole = this.pokemonSoles?.get(id);
    if (pokemonSole !== undefined) {
      if (facing === 'left' || facing === 'right') {
        sprite.setFlipX(facing === 'right');
      }
      sprite
        .setPosition(x * TILE_SIZE + TILE_SIZE / 2, (y + 1) * TILE_SIZE + pokemonSole)
        .setDepth(atRow(FIGURE_BAND, y))
        .setVisible(options.visible ?? true);
      return;
    }
    sprite
      .setPosition(x * TILE_SIZE, y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET)
      .setDepth(atRow(FIGURE_BAND, y))
      .setVisible(options.visible ?? true);
    const appearance = this.npcAppearances.get(id);
    if (!appearance) {
      return;
    }
    // One stride frame rather than an animation: a shift of a single tile is
    // one pace, and a looping cycle on it reads as somebody jogging on the spot.
    const frame = options.striding
      ? getWalkFrames(facing, appearance.sheetColumns)[0]
      : worldCharacterIdleFrame(appearance, facing);
    // Set only when it is another: setting a frame sizes the sprite again, and
    // this runs for every townsperson on the map every frame. A sheet's frames
    // are named by number, which Phaser's types call a string; a stand-in
    // scene's sprite has no frame, and is always set.
    if (Number(sprite.frame?.name) !== frame) {
      sprite.setFrame(frame);
    }
  }

  /**
   * A Pokemon a map maker stood in the world: its party icon, bobbing between
   * its two frames as FireRed's party menu draws it, standing on its tile with
   * its feet where a person's are. It is solid like a person - the map's
   * entities already block their tiles - and never turns, because an icon has
   * one facing. A sleeper (`isAsleep`) lies still on its first frame: it is the
   * bob that says a Pokemon is awake.
   */
  /**
   * The tint a secret's figure wears while it stands: its other colours, where
   * the Pokemon it is about to be is one in them (`Secret.figureTint`).
   */
  private otherColours(entity: WorldEntity): number | undefined {
    const reward = this.openSecret(entity.secret)?.reward;
    return reward?.kind === 'meet' && reward.shiny ? secretById(entity.secret!)?.figureTint : undefined;
  }

  /**
   * Whether a secret's figure is about to be met in its other colours: THE
   * PINK ONE, while the raid is led by what it comes down the ride for. It
   * gives off a shiny's stars where it stands (`base/shinyGlint.ts`), as one
   * does in the garden at home, so it is seen for what it is from across the
   * ride and not only by its tint.
   */
  private standsShiny(entity: WorldEntity): boolean {
    const reward = this.openSecret(entity.secret)?.reward;
    return reward?.kind === 'meet' && reward.shiny === true;
  }

  private createPokemonFigure(
    id: string,
    position: GridPosition,
    species: FigureSpeciesId,
    asleep = false,
    tint?: number,
    shiny = false,
  ): void {
    const [first, second] = pokemonIconFrames(species);
    const key = `pokemon-icon-${species}`;
    if (!this.anims.exists(key)) {
      this.anims.create({
        key,
        frames: [
          { key: POKEMON_ICON_TEXTURE, frame: first },
          { key: POKEMON_ICON_TEXTURE, frame: second },
        ],
        frameRate: 1000 / POKEMON_ICON_FRAME_MS,
        repeat: -1,
      });
    }
    const sprite = this.add
      .sprite(
        position.x * TILE_SIZE + TILE_SIZE / 2,
        (position.y + 1) * TILE_SIZE + pokemonSoleDrop(species),
        POKEMON_ICON_TEXTURE,
        first,
      )
      .setOrigin(0.5, 1)
      .setDepth(atRow(FIGURE_BAND, position.y));
    if (!asleep) {
      sprite.play(key);
    }
    if (tint !== undefined) {
      sprite.setTint(tint);
    }
    if (shiny) {
      // Each one out of step with the last, and with the follower (`glintHeadStart`).
      this.figureGlints.push({ glints: new ShinyGlints(this, glintHeadStart(this.figureGlints.length + 1)), sprite, species });
    }
    this.npcSprites.set(id, sprite);
    this.pokemonSoles.set(id, pokemonSoleDrop(species));
    this.mapObjects.push(sprite);
    // Fetched as it is stood up, so the cry it gives when spoken to is its own
    // rather than the stand-in tone a sample still on its way sounds.
    const dexId = getSpeciesById(species)?.dexId;
    if (dexId !== undefined) {
      void audioManager.loadCries([dexId]);
    }
  }

  /**
   * A berry tree a map maker planted: Emerald's own tree, standing on its tile
   * with its feet on the tile's last row and its crown in the tile above, as a
   * person's head is. Ripe, it sways between its two berried frames; picked
   * this raid, it stands bare.
   */
  private createBerryTree(id: string, position: GridPosition, berry: BerryId): void {
    const frames = berryTreeFrames(berry);
    const key = `berry-tree-${berry}`;
    if (!this.anims.exists(key)) {
      this.anims.create({
        key,
        frames: frames.ripe.map((frame) => ({ key: BERRY_TREE_TEXTURE, frame })),
        frameRate: 1000 / BERRY_TREE_SWAY_MS,
        repeat: -1,
      });
    }
    const sprite = this.add
      .sprite(
        position.x * TILE_SIZE + TILE_SIZE / 2,
        (position.y + 1) * TILE_SIZE,
        BERRY_TREE_TEXTURE,
        frames.bare,
      )
      .setOrigin(0.5, 1)
      .setDepth(atRow(FIGURE_BAND, position.y));
    if (!this.wasPicked(id)) {
      sprite.play(key);
    }
    this.npcSprites.set(id, sprite);
    this.mapObjects.push(sprite);
  }

  /**
   * A Strength boulder: FireRed's own, off the town sheet, drawn as a figure
   * rather than a tile because it moves.
   */
  private createBoulder(id: string, position: GridPosition): void {
    const texture = this.textures.get(TOWN_SHEET_SOURCE.source.textureKey);
    if (!texture.has(BOULDER_FRAME)) {
      const piece = TOWN_PIECES.strengthBoulder;
      texture.add(BOULDER_FRAME, 0, piece.column * TILE_SIZE, piece.row * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }
    const sprite = this.add
      .sprite(
        position.x * TILE_SIZE + TILE_SIZE / 2,
        position.y * TILE_SIZE + TILE_SIZE / 2,
        TOWN_SHEET_SOURCE.source.textureKey,
        BOULDER_FRAME,
      )
      .setDepth(atRow(FIGURE_BAND, position.y));
    this.npcSprites.set(id, sprite);
    this.mapObjects.push(sprite);
  }

  /** Where a boulder stands this raid: where it was pushed to, else where the map put it. */
  private boulderAt(entity: WorldEntity): GridPosition {
    return this.runSession?.bouldersMoved?.[entity.id] ?? entity.position;
  }

  /** Whether a berry tree has been picked this raid. */
  private wasPicked(id: string): boolean {
    return (this.runSession?.berriesPicked ?? []).includes(id);
  }

  /**
   * A berry tree faced and spoken to: picked into the pack like a find, or
   * left on the tree with the pack's refusal when there is no room - the tree
   * keeps it, and is still ripe when the player comes back with a square free.
   */
  private pickBerry(entity: WorldEntity, berry: BerryId): readonly string[] {
    if (!this.runSession || this.wasPicked(entity.id)) {
      return berryTreeLines(berry, true);
    }
    const itemId = berryItemId(berry);
    const fillBefore = this.packFillNow();
    if (!this.collectRunItem(itemId, 1)) {
      audioManager.play('denied');
      this.reactions?.refuse(`tree:${entity.id}`, [], itemIconName(itemId), this.overTile({ x: entity.position.x, y: entity.position.y - 1 }));
      this.refusedFind(itemId, fillBefore);
      return [];
    }
    (this.runSession.berriesPicked ??= []).push(entity.id);
    audioManager.play('grassRustle');
    audioManager.play('lootPickup');
    const sprite = this.npcSprites.get(entity.id);
    sprite?.stop();
    sprite?.setFrame(berryTreeFrames(berry).bare);
    const crown = { ...tileFoot(entity.position), y: entity.position.y * TILE_SIZE - BERRY_CROWN_RISE_PX };
    this.reactions?.shakeTree(`tree:${entity.id}`, sprite, crown, BERRY_TREE_LEAVES[berry]);
    // It is off the tree and into the pack, as a find off the ground is. Only
    // a pack that moved the player's things round to take it says so in a box.
    this.popFind(itemId, 1, fillBefore, this.onTheGlass(crown.x, crown.y));
    const note = this.reseatNote();
    return note ? [`You picked the ${berryName(berry).toUpperCase()}!${note}`] : [];
  }

  /**
   * Walking into a boulder with a Pokemon that knows Strength pushes it a
   * tile, exactly as FireRed does - and is refused, as a bump, where it would
   * come to rest on anything a raid is for, and with a line where it would
   * wall the player off from every way out (`boulders.ts`).
   */
  private tryPushBoulder(facing: Direction): boolean {
    const target = nextTileFromDirection(this.currentTile, facing);
    const boulder = this.currentMap.entities.find(
      (entity) => entity.boulder && this.entityHolds(entity, target),
    );
    if (!boulder || !this.runSession || !fieldMoveUser(this.party.pokemon, 'strength')) {
      return false;
    }
    // A boulder that has fallen onto its switch stays there, as Victory Road's
    // does: pushed off again it could be walked to the next switch, and a
    // floor of switches would be one boulder's work.
    if (this.boulderIsSeated(boulder)) {
      return false;
    }
    const destination = boulderDestination(target, facing);
    if (!this.boulderMayRest(destination)) {
      return false;
    }
    const goals = this.reachableExitPositions();
    const blockedWith = (standing: GridPosition) => (tile: GridPosition) =>
      this.collisionData[tile.y][tile.x] ||
      (tile.x === standing.x && tile.y === standing.y) ||
      this.barredExitAt(tile) !== undefined ||
      this.currentMap.entities.some(
        (entity) => entity.id !== boulder.id && this.entityHolds(entity, tile),
      );
    const doorways = this.currentMap.warps.filter(
      (warp) => warp.destinationMapId === this.currentMap.id,
    );
    if (
      canStillReach(this.currentTile, goals, this.bounds, blockedWith(target), doorways) &&
      !canStillReach(this.currentTile, goals, this.bounds, blockedWith(destination), doorways)
    ) {
      audioManager.play('denied');
      this.facing = facing;
      this.dialogBox.showMessage(
        "The boulder won't go that way: it would wall off every way out.",
      );
      return true;
    }
    // The raid's first push says who did it, as FireRed's does: a boulder that
    // slid without a word read as the map moving by itself (AI playtest, 22 Nov
    // 2026). Read off the raid's own record of moved boulders, so a rebuilt
    // world does not say it again.
    const firstPush = Object.keys(this.runSession.bouldersMoved ?? {}).length === 0;
    this.runSession.bouldersMoved = { ...this.runSession.bouldersMoved, [boulder.id]: destination };
    this.facing = facing;
    this.pushingAgainst = null;
    this.player.setFrame(this.playerIdleFrame(facing));
    const sprite = this.npcSprites.get(boulder.id);
    if (sprite) {
      sprite.setDepth(atRow(FIGURE_BAND, Math.max(target.y, destination.y)));
      this.tweens.add({
        targets: sprite,
        x: destination.x * TILE_SIZE + TILE_SIZE / 2,
        y: destination.y * TILE_SIZE + TILE_SIZE / 2,
        duration: STEP_DURATION_MS,
        onComplete: () => sprite.setDepth(atRow(FIGURE_BAND, destination.y)),
      });
    }
    audioManager.play('bump');
    if (firstPush) {
      this.dialogBox.showMessage(strengthUsedLine(fieldMoveUser(this.party.pokemon, 'strength')!.name));
    }
    const plate = switchAt(this.switchesHere(), destination);
    if (plate?.kind === 'plate' && !this.switchThrown(plate)) {
      this.time.delayedCall(STEP_DURATION_MS, () => this.throwSwitch(plate));
    }
    return true;
  }

  /** The switches of the map the raid is on. */
  private switchesHere(): readonly WorldSwitch[] {
    return switchesOn(this.currentMap.id);
  }

  private switchThrown(thrown: WorldSwitch): boolean {
    return (this.runSession?.switchesThrown ?? []).includes(thrown.id);
  }

  /** Whether a barrier stands open this raid: every switch that opens it thrown. */
  private barrierIsOpen(barrier: string): boolean {
    return isBarrierOpen(barrier, this.switchesHere(), this.runSession?.switchesThrown ?? []);
  }

  /** Whether a boulder stands on a floor switch it has thrown, where it stays. */
  private boulderIsSeated(boulder: WorldEntity): boolean {
    const plate = switchAt(this.switchesHere(), this.boulderAt(boulder));
    return plate?.kind === 'plate' && this.switchThrown(plate);
  }

  /**
   * Throws a switch for the rest of the raid, and lifts every barrier that was
   * waiting on it last: the rock goes with FireRed's crack and nothing else,
   * because Victory Road's barrier lifts without a word.
   */
  private throwSwitch(thrown: WorldSwitch): void {
    if (!this.runSession || this.switchThrown(thrown)) {
      return;
    }
    const before = this.runSession.switchesThrown ?? [];
    const opened = barriersOpenedBy(thrown, this.switchesHere(), before);
    this.runSession.switchesThrown = [...before, thrown.id];
    this.refreshLiftLabels();
    if (opened.length === 0) {
      audioManager.play('select');
      return;
    }
    if (thrown.kind === 'key') {
      // A door opened with its card slides back; nothing cracks.
      audioManager.play('landmarkWorked');
    } else {
      audioManager.play('barrierLifts');
      this.cameras.main.shake(120, 0.003);
    }
    for (const entity of this.currentMap.entities) {
      if (entity.barrier && opened.includes(entity.barrier.id)) {
        const sprite = this.npcSprites.get(entity.id);
        sprite?.destroy();
        this.npcSprites.delete(entity.id);
      }
    }
  }

  /**
   * Victory Road's floor switches, drawn on the floor under everything that
   * stands: a plate is ground a boulder is pushed onto, never a figure.
   */
  private createSwitchPlates(): void {
    const plates = this.switchesHere().filter((candidate) => candidate.kind === 'plate');
    if (plates.length === 0) {
      return;
    }
    const texture = this.textures.get(AREA_SHEET_SOURCE.source.textureKey);
    if (!texture.has(SWITCH_UP_FRAME)) {
      const piece = AREA_PIECES['cave.switch'];
      texture.add(SWITCH_UP_FRAME, 0, piece.column * TILE_SIZE, piece.row * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }
    for (const plate of plates) {
      const sprite = this.add
        .sprite(
          plate.position.x * TILE_SIZE + TILE_SIZE / 2,
          plate.position.y * TILE_SIZE + TILE_SIZE / 2,
          AREA_SHEET_SOURCE.source.textureKey,
          SWITCH_UP_FRAME,
        )
        .setDepth(atRow(MARKER_BAND, plate.position.y));
      this.mapObjects.push(sprite);
    }
  }

  /**
   * One tile of a barrier: a rock barrier's top on its first row and its foot
   * below, or the cell of the hideout's shutter it is.
   */
  private createBarrier(
    id: string,
    position: GridPosition,
    top: boolean,
    shutterCell?: { readonly dx: number; readonly dy: number },
  ): void {
    if (shutterCell) {
      const sheet = this.textures.get(HIDEOUT_SHEET_SOURCE.source.textureKey);
      const frame = SHUTTER_FRAME(shutterCell.dx, shutterCell.dy);
      if (!sheet.has(frame)) {
        const piece = HIDEOUT_PIECES['hideout.shutter'];
        sheet.add(
          frame,
          0,
          (piece.column + shutterCell.dx) * TILE_SIZE,
          (piece.row + shutterCell.dy) * TILE_SIZE,
          TILE_SIZE,
          TILE_SIZE,
        );
      }
      const sprite = this.add
        .sprite(
          position.x * TILE_SIZE + TILE_SIZE / 2,
          position.y * TILE_SIZE + TILE_SIZE / 2,
          HIDEOUT_SHEET_SOURCE.source.textureKey,
          frame,
        )
        // The shutter is a door in the floor, not a figure: drawn under them.
        .setDepth(atRow(MARKER_BAND, position.y));
      this.npcSprites.set(id, sprite);
      this.mapObjects.push(sprite);
      return;
    }
    const texture = this.textures.get(AREA_SHEET_SOURCE.source.textureKey);
    if (!texture.has(BARRIER_TOP_FRAME)) {
      const piece = AREA_PIECES['cave.barrier'];
      texture.add(BARRIER_TOP_FRAME, 0, piece.column * TILE_SIZE, piece.row * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      texture.add(BARRIER_FOOT_FRAME, 0, piece.column * TILE_SIZE, (piece.row + 1) * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }
    const sprite = this.add
      .sprite(
        position.x * TILE_SIZE + TILE_SIZE / 2,
        position.y * TILE_SIZE + TILE_SIZE / 2,
        AREA_SHEET_SOURCE.source.textureKey,
        top ? BARRIER_TOP_FRAME : BARRIER_FOOT_FRAME,
      )
      .setDepth(atRow(FIGURE_BAND, position.y));
    this.npcSprites.set(id, sprite);
    this.mapObjects.push(sprite);
  }

  /**
   * Leaving a cave puts its boulders back where they started, as FireRed's
   * are put back whenever a map is loaded again - all but those that fell onto
   * a switch - so a floor pushed wrong is a walk out and back in, never a raid
   * lost. Nobody is in the place left behind to see it.
   */
  private resetBouldersLeftIn(area: PlacedArea | null): void {
    const moved = this.runSession?.bouldersMoved;
    if (!area || !moved) {
      return;
    }
    const inside = (tile: GridPosition) =>
      tile.x >= area.rect.x &&
      tile.y >= area.rect.y &&
      tile.x < area.rect.x + area.rect.width &&
      tile.y < area.rect.y + area.rect.height;
    const kept: Record<string, GridPosition> = {};
    for (const entity of this.currentMap.entities) {
      const at = moved[entity.id];
      if (!entity.boulder || !at) {
        continue;
      }
      const hunterOnStart =
        this.isHunterOnCurrentMap() &&
        this.hunterState.position!.x === entity.position.x &&
        this.hunterState.position!.y === entity.position.y;
      if (!inside(entity.position) || this.boulderIsSeated(entity) || hunterOnStart) {
        kept[entity.id] = at;
        continue;
      }
      this.npcSprites
        .get(entity.id)
        ?.setPosition(entity.position.x * TILE_SIZE + TILE_SIZE / 2, entity.position.y * TILE_SIZE + TILE_SIZE / 2)
        .setDepth(atRow(FIGURE_BAND, entity.position.y));
    }
    this.runSession!.bouldersMoved = kept;
  }

  /**
   * Where a boulder may come to rest: open ground nobody is standing on, and
   * nothing a raid is for - an exit, a drop-in, an item, a landmark, a door, a
   * warp - because a boulder parked on one of those is that thing gone.
   */
  private boulderMayRest(tile: GridPosition): boolean {
    if (
      tile.x < 0 ||
      tile.y < 0 ||
      tile.x >= this.bounds.width ||
      tile.y >= this.bounds.height ||
      this.isBlocked(tile)
    ) {
      return false;
    }
    const here = (spot: GridPosition): boolean => spot.x === tile.x && spot.y === tile.y;
    return !(
      this.extractionPointsForCurrentMap().some((point) => here(point.position)) ||
      insertionsOn(this.currentMap.id).some((insertion) => here(insertion.position)) ||
      getVisibleLoot(this.lootForCurrentMap(), true, this.collectedLootIds).some((loot) =>
        here(loot.position),
      ) ||
      this.poisHere().some((poi) => here(poi.position)) ||
      this.currentMap.gates.some((gate) => gate.tiles.some(here)) ||
      this.currentMap.warps.some((warp) => here(warp.source))
    );
  }

  /** This map's barred exits, open or shut, read once per map. */
  private barredExitsHere(): readonly ExtractionPoint[] {
    if (this.barredExits?.mapId !== this.currentMap.id) {
      this.barredExits = {
        mapId: this.currentMap.id,
        points: extractionPointsOn(this.currentMap.id).filter(isBarredExit),
      };
    }
    return this.barredExits.points;
  }

  /**
   * An exit still barred on this tile - under its rubble, or behind a gate its
   * key has not opened: a wall until it is opened.
   */
  private barredExitAt(tile: GridPosition): ExtractionPoint | undefined {
    // The map's barred exits are read once per map rather than once per tile,
    // and a map with none answers before anything else is looked at.
    return this.barredExitsHere().find(
      (point) =>
        point.position.x === tile.x &&
        point.position.y === tile.y &&
        !this.isExtractionOpen(point),
    );
  }

  /**
   * A barred exit faced with the interact key: rubble dug out with a Pickaxe,
   * or a locked gate opened with its own key. Either way the exit is open for
   * the rest of this raid - not for good, so the tool is worth its squares
   * every raid it is carried on, and neither is used up. Null where there is
   * no barred exit.
   */
  private tryOpenBarredExitAt(tile: GridPosition): readonly string[] | null {
    const point = this.barredExitAt(tile);
    const opener = point ? itemThatOpens(point) : undefined;
    if (!point || !opener || !this.runSession) {
      return null;
    }
    const marker = this.extractionMarkers.find((candidate) => candidate.point.label === point.label);
    if (this.bag.count(opener) === 0) {
      // Something solid was walked into, and it did not give.
      audioManager.play('landThud');
      this.wantsAnOpener(`exit:${point.label}`, [marker?.barrier], point.position, opener, isDugExit(point)
        ? RUBBLE_WORDS
        : // Where its key comes from, as the rubble says Bill trades its tool:
          // a key is never sold, it is a prize laid on its own gate's map, and
          // a player who did not know that went looking for it at Bill's.
          this.keyWords(opener));
      return [];
    }
    this.runSession.exitsOpened = [...(this.runSession.exitsOpened ?? []), point.label];
    audioManager.play('landmarkWorked');
    if (isDugExit(point)) {
      this.cameras.main.shake(120, 0.004);
    }
    this.refreshExtractionMarkers();
    // What opened it nods over the dust it left, and its ride comes in behind.
    this.reactions?.accept(`exit:${point.label}`, itemIconName(opener), this.overTile(point.position), tileFoot(point.position));
    this.sayInTheCorner(`${point.label} IS OPEN`, itemIconName(opener));
    return [];
  }

  /**
   * Where this raid's exits are that a player can walk into now: every exit
   * but a barred one nobody has opened, which is a wall. The hunter and a
   * pushed boulder are both told these, never a gate the player cannot open.
   */
  private reachableExitPositions(): GridPosition[] {
    return this.extractionPointsForCurrentMap()
      .filter((point) => !isBarredExit(point) || this.isExtractionOpen(point))
      .map((point) => point.position);
  }

  /**
   * Open water faced with the interact key: a cast with the best rod in the
   * pack, or a rod shaking no over the water, as a pickaxe does over rubble, and
   * where theirs is. The box said BILL trades rods to somebody whose GOOD ROD was
   * at home (playtest, 22 Dec 2026). Anything else in front of the player is
   * left alone.
   */
  private tryFishAt(tile: GridPosition): void {
    if (!this.runSession || !isFishingWater(this.currentMap, tile)) {
      return;
    }
    const rod = bestRod((itemId) => this.bag.count(itemId));
    if (!rod) {
      const saved = new SaveManager().load();
      const atHome = saved && bestRod((itemId) => spareAtBase(saved, itemId));
      const words = atHome ? `YOUR ${ITEMS[atHome].displayName.toUpperCase()} IS AT HOME` : 'BILL TRADES RODS';
      this.wantsAnOpener('water', [], tile, atHome ?? 'old-rod', words);
      return;
    }
    const rng = this.runSession.rng;
    const cast = planCast(rng === undefined ? undefined : () => rng.next());
    // A secret's water bites on the first cast of a raid it is open: the clue
    // promised something there, and "not this time" would be a lie.
    const secret = this.secretOnTheLine(tile);
    const plan = secret ? { ...cast, bites: true } : cast;
    const { far, tile: lands, room } = comesDown(tile, this.facing, (at) => isFishingWater(this.currentMap, at));
    const isDrawn = THE_CAST && Boolean(this.textures);
    const float = isDrawn ? undefined : this.drawFloat(tile);
    this.theCast?.destroy();
    this.theCast = undefined;
    if (isDrawn) {
      this.theCast = new TheCast(this, { stands: this.currentTile, facing: this.facing, rod, far, room, bites: plan.bites, endsAt: castDurationMs(plan) }, this.reducedMotion);
    }
    this.fishing = {
      rod,
      water: fishingWaterAt(this.currentMap.id, tile),
      ...(secret ? { secret } : {}),
      plan,
      float,
      floatY: float?.y ?? 0,
      elapsedMs: 0,
      dots: 0,
    };
    this.showIdlePose();
    if (!isDrawn || this.reducedMotion) {
      audioManager.play('rodCast');
    }
    // The float is what a cast is watched on, so the box goes to the top
    // rather than over it when the water is low on the screen.
    this.seatDialog(isDrawn ? [tile, lands] : [tile]);
    this.dialogBox.showProgress('');
  }

  /**
   * The float, on the water the line went into: red over white, as these games
   * draw one, a pixel of bob while it waits and under the surface on a bite.
   */
  private drawFloat(tile: GridPosition): Phaser.GameObjects.Graphics {
    return paintFloat(this.add.graphics(), false)
      .setPosition(tile.x * TILE_SIZE + TILE_SIZE / 2, tile.y * TILE_SIZE + TILE_SIZE / 2)
      .setDepth(atRow(MARKER_BAND, tile.y));
  }

  /**
   * One frame of a cast: the dots come up a third of a second apart after a
   * second's cast, and when the last is up the water answers - nothing, or a
   * Pokemon on the hook, whose fight starts when the line is read.
   */
  private advanceFishing(deltaMs: number): void {
    const cast = this.fishing;
    if (!cast) {
      return;
    }
    cast.elapsedMs += deltaMs;
    const dots = dotsShown(cast.plan, cast.elapsedMs);
    if (dots !== cast.dots) {
      cast.dots = dots;
      this.dialogBox.showProgress(Array.from({ length: dots }, () => '·').join(' '));
    }
    cast.float?.setY(cast.floatY + (Math.floor(cast.elapsedMs / 400) % 2));
    if (cast.elapsedMs < castDurationMs(cast.plan)) {
      return;
    }
    if (!cast.plan.bites) {
      this.stopFishing('wound in', fishingTable(cast.water, cast.rod).entries[0].speciesId);
      this.dialogBox.showMessages([NOT_EVEN_A_NIBBLE]);
      return;
    }
    const rng = this.runSession?.rng;
    const rolled = rollEncounter(
      fishingTable(cast.water, cast.rod),
      rng === undefined ? undefined : () => rng.next(),
    );
    const wild = cast.secret
      ? {
          speciesId: cast.secret.reward.speciesId,
          level: cast.secret.reward.level,
          ...(cast.secret.reward.shiny ? { shiny: true } : {}),
          secret: rewardKey(secretById(cast.secret.id)!, cast.secret.reward),
        }
      : rolled;
    if (cast.secret && this.runSession) {
      (this.runSession.pokemonMet ??= []).push(secretMetKey(cast.secret.id));
    }
    if (cast.float) {
      paintFloat(cast.float.clear(), true).setY(cast.floatY);
    }
    if (this.theCast && !this.reducedMotion) {
      // Before the bite is heard: its chirp would cut that off.
      this.partner?.hop();
    }
    audioManager.play('fishBite');
    this.cameras.main.shake(90, 0.003);
    this.fishing = undefined;
    // The float stays under until the fight takes the screen; the line is read
    // first, and the fight follows it as a standing Pokemon's does.
    if (cast.float) {
      this.mapObjects.push(cast.float);
    }
    this.pendingWildBattle = wild ?? undefined;
    if (this.theCast && wild) {
      this.theCast.bites(wild.speciesId);
      // Feet apart, holding on to it.
      if (!this.riding) {
        this.player.setFrame(getWalkFrames(this.facing)[0]);
      }
    }
    this.writeQueuedWild();
    this.dialogBox.showMessages(cast.secret ? [secretById(cast.secret.id)!.foundLine] : [ON_THE_HOOK]);
  }

  /**
   * Puts a cast away unanswered: the float out of the water and the box down. The
   * rod is wound in behind what is said next, with what there is most of down there
   * up for a look at them, or gone at once where something else has the screen.
   */
  private stopFishing(rod: 'wound in' | 'gone' = 'gone', missedBy?: string): void {
    if (!this.fishing) {
      return;
    }
    this.fishing.float?.destroy();
    if (rod === 'wound in') {
      this.theCast?.comesIn(missedBy);
    } else {
      this.theCast?.destroy();
      this.theCast = undefined;
    }
    this.fishing = undefined;
    this.dialogBox.setVisible(false);
  }

  private faceFigure(id: string, facing: Direction): void {
    const appearance = this.npcAppearances.get(id);
    if (appearance) {
      this.npcSprites.get(id)?.setFrame(worldCharacterIdleFrame(appearance, facing));
    }
  }

  private createSign(entity: WorldEntity): void {
    // Map art rather than a figure: a signpost that outranked a caption put its
    // post through the middle of the cache list beside it. A secret's bell
    // rope is the drowned spire it hangs from, standing up out of the sea;
    // every other secret's sign is a notice, and drawn as one.
    const rope = entity.secret !== undefined && secretById(entity.secret)?.bellRope === true;
    const sign = this.add
      .image(
        entity.position.x * TILE_SIZE + TILE_SIZE / 2,
        entity.position.y * TILE_SIZE + TILE_SIZE / 2,
        iconTextureKey(rope ? WORLD_ICONS.bellRope : WORLD_ICONS.signPost),
      )
      .setDepth(atRow(MARKER_BAND, entity.position.y));
    this.mapObjects.push(sign);
  }

  private createPlayer(): void {
    this.player = this.add
      .sprite(0, 0, this.walkingTexture(), getIdleFrame(this.facing))
      .setOrigin(0, 0);
    this.hatOn = this.wearsTheHat();
    // Dressed on foot; `settleRiding` puts a rider back on straight after.
    this.riding = false;
    this.playerHeadMark =
      this.paintPlayerMark(PLAYER_MARKER_HEAD_LAYERS).setDepth(PLAYER_MARKER_DEPTH);
    this.setPlayerPosition(
      this.currentTile.x * TILE_SIZE,
      this.currentTile.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET,
    );
  }

  /**
   * The marker is painted a pixel at a time so it stays as crisp as the sprite
   * art it sits against. Its layers are authored in `characterPresentation.ts`;
   * this only puts them on screen.
   */
  private paintPlayerMark(layers: readonly MarkerLayer[]): Phaser.GameObjects.Graphics {
    const mark = this.add.graphics();

    for (const layer of layers) {
      mark.fillStyle(layer.colour, layer.alpha);
      for (const rect of layer.rects) {
        mark.fillRect(rect.x, rect.y, rect.width, rect.height);
      }
    }

    return mark;
  }

  /**
   * The one place the player moves. The head mark is positioned with the sprite
   * rather than chased in `update`, so it can never lag a step behind.
   */
  private setPlayerPosition(x: number, y: number): void {
    this.player.setPosition(x, y);
    // Sorted into the same `2 + tile y / 1000` band as every other figure, so
    // an NPC to the south is drawn in front of the player and one to the north
    // behind. A flat depth left the player behind every NPC on the map.
    const row = (y - PLAYER_SPRITE_Y_OFFSET) / TILE_SIZE;
    // At the cloud's very edge the head reaches up over it, and is drawn
    // whole rather than cut by it, as at the harbour's (`FIGURES_OVER_THE_CLOUD`).
    const underTheCloud = this.raidCloudView?.over({ x: Math.round(x / TILE_SIZE - 0.5), y: Math.ceil(row) - 1 }) === true;
    const depth = underTheCloud ? RAID_CLOUD_DEPTH + FIGURES_OVER_THE_CLOUD : atRow(FIGURE_BAND, row);
    this.player.setDepth(depth);
    this.playerHeadMark.setPosition(x, y + this.headDrop());
  }

  /**
   * The chevron gives way to anybody standing in the tile above the player,
   * where it would be drawn over their face (`headMarkCoversSomebody`). Asked
   * every frame, after the step and the townsfolk have moved, so a trainer
   * walking up or a neighbour stepping in is cleared the frame they arrive.
   */
  private settleHeadMark(): void {
    if (!this.player || !this.playerHeadMark) {
      return;
    }
    const figures: { readonly x: number; readonly y: number }[] = [];
    for (const id of this.npcAppearances.keys()) {
      const sprite = this.npcSprites.get(id);
      if (sprite?.visible) {
        figures.push(sprite);
      }
    }
    // A Pokemon stood there has a face too, and its icon hangs from its feet rather than from its head.
    this.pokemonSoles?.forEach((sole, id) => {
      const sprite = this.npcSprites.get(id);
      if (sprite?.visible) {
        figures.push({ x: sprite.x - TILE_SIZE / 2, y: sprite.y - sole - TILE_SIZE + PLAYER_SPRITE_Y_OFFSET });
      }
    });
    // And to what is held up over their head, which it was drawn over the foot of.
    this.playerHeadMark.setAlpha(this.snorlax?.isWaking || this.heldUp || this.badgeWon || headMarkCoversSomebody(this.player, figures, TILE_SIZE) ? 0 : 1);
  }

  // -- the partner -----------------------------------------------------------

  /** Who walks at the player's heel as the raid now stands (`world/raidFollower.ts`). */
  private followerNow(): RaidFollower | null {
    return raidFollower({
      party: this.party.pokemon,
      ...(this.runSession?.partner === undefined ? {} : { partner: this.runSession.partner }),
    });
  }

  /**
   * The follower, at the player's side (`arrivalPlace`). Dropping in, it comes
   * out of its ball after them; back from a fight, it is simply there, as the
   * player is.
   */
  private createPartner(fadeIn: boolean): void {
    const who = this.followerNow();
    if (!who) {
      return;
    }
    // Nobody walked in: back from a fight it comes to the player's side, never
    // onto the tile of the trainer just beaten in front of them, and landing
    // it comes to their side too, never onto the row above a player who fell
    // in facing down, where it sat on their head (`arrivalPlace`'s `besideFirst`).
    // Never on a friend either, who comes down at the player's other side.
    const place = arrivalPlace(
      this.currentTile,
      this.facing,
      (tile) => this.partnerCanStandAmongFriends(tile),
      true,
    );
    this.partner = new PartnerFigure(this, this.partnerHost(), who, place, { fadeIn });
  }

  /** Where a follower may arrive in a room: never on a friend, nor on the square one is about to come down on. */
  private partnerCanStandAmongFriends(tile: GridPosition): boolean {
    const rooms = friendRoom();
    if (rooms?.room?.mapId !== this.currentMap.id) {
      return this.partnerCanStand(tile);
    }
    return (
      this.partnerCanStand(tile) &&
      !rooms.figuresOn(this.currentMap.id).some((friend) => friend.tile.x === tile.x && friend.tile.y === tile.y) &&
      !isSeat(tile, insertionsOn(this.currentMap.id).map(({ position }) => position))
    );
  }

  /** The player, as the partner reads them (`PartnerHost`). */
  private partnerHost(): PartnerHost {
    return {
      playerTile: () => this.currentTile,
      playerStepping: () => this.targetTile !== null,
      stepProgress: () => this.stepProgress,
      player: this.player,
      riding: () => (this.riding ? this.facing : null),
      playerHeadMark: this.playerHeadMark,
      reading: () => this.dialogBox.visible,
      standingAbout: () => this.targetTile === null && !this.isWarping,
      quiet: () => this.cutscene !== undefined || this.trainerPrompt !== undefined,
    };
  }

  /**
   * Ground the follower may arrive on: on the map, open, nobody on it, and not
   * a doorway - a building is drawn over whoever stands in one.
   */
  private partnerCanStand(tile: GridPosition): boolean {
    return (
      tile.x >= 0 &&
      tile.y >= 0 &&
      tile.x < this.bounds.width &&
      tile.y < this.bounds.height &&
      !this.isBlocked(tile) &&
      getWarpAt(this.currentMap, tile, 'step') === undefined
    );
  }

  /** Through a door or off a warp: the follower stands beside the player on the far side. */
  private standPartnerBesidePlayer(): void {
    if (this.partner) {
      this.partner.standAt(arrivalPlace(this.currentTile, this.facing, (tile) => this.partnerCanStand(tile), false, this.partner.species));
    }
  }

  /** The stars of the standing Pokemon about to be met shiny, a frame on (`standsShiny`). */
  private tendFigureGlints(deltaMs: number): void {
    for (const { glints, sprite, species } of this.figureGlints) {
      glints.update(deltaMs);
      if (sprite.visible) {
        glints.placeOverIcon(sprite, species);
      } else {
        glints.hide();
      }
    }
  }

  /**
   * The follower's frame. Who it is is asked again first, so a party put in
   * a new order, an evolution or a gift changes it on the spot; and it gets
   * out of the way of anybody who steps onto its tile - the hunter, a
   * townsperson keeping their beat - by going after the player into theirs.
   */
  private updatePartner(deltaMs: number): void {
    if (this.boardedAtMs !== null) {
      return;
    }
    const who = this.followerNow();
    const current = this.partner;
    if (!sameFollower(who, current && { pokemon: current.pokemon, species: current.species })) {
      const place = current?.place;
      current?.destroy();
      this.partner = who
        ? new PartnerFigure(
          this,
          this.partnerHost(),
          who,
          place?.out
            ? place
            : arrivalPlace(this.currentTile, this.facing, (tile) => this.partnerCanStand(tile), this.arrivedFromBattle, who.species),
        )
        : null;
    }
    const partner = this.partner;
    if (!partner) {
      return;
    }
    if (partner.place.out && !partner.tucking && !partner.isRiding && this.isBlocked(partner.place.tile)) {
      partner.tuckIn();
    }
    // Hurt, it trails a step behind that: out from under anybody coming through there.
    const trailingAt = partner.trailingAt;
    if (trailingAt && this.isBlocked(trailingAt)) {
      partner.closeUp();
    }
    const wants = this.medicineItWants(partner);
    if (wants === null) {
      this.wantedMedicineAtMs = undefined;
    } else {
      this.wantedMedicineAtMs ??= this.time.now;
    }
    // It can wait for as long as RUFUS's MANKEY takes to sit down on him: it thought of it right over them.
    partner.thinkOf(this.hisMankey?.sat === false ? null : wants);
    partner.update(deltaMs);
  }

  /**
   * The medicine in the pack that would put a hurt follower right, until the
   * player has opened the pack once and knows it is there: it stands in a
   * thought over the follower's head and PACK is lit beside the game. A fight
   * says nothing of medicine, as FireRed's does not, and a scripted newcomer
   * walked a Bulbasaur on 4 HP into the next one with two Potions in the pack
   * (scenario loop, 22 Nov 2026).
   */
  private medicineItWants(follower: PartnerFigure): ItemId | null {
    if (isPlaytestRun() || this.keysLearned.has('bag') || !follower.shown || wearOf(follower.pokemon) === 'fine') {
      return null;
    }
    const healer = usableBattleItems(this.bag).find((item) => item.effect.type === 'heal' && this.bag.count(item.id) > 0);
    return (healer?.id as ItemId | undefined) ?? null;
  }

  private createDialogBox(): void {
    this.speaking = new TalkingFigure(this, this.reducedMotion);
    this.dialogBox = new DialogBox(this, {
      ...speechBox(this.scale),
      // The same window the raid HUD and the map captions are drawn with, so the
      // overworld has one frame rather than a rounded bubble beside them. Text
      // metrics are untouched: authored narration still wraps exactly as before.
      // The pop-up window every question and list is drawn in too (`uiPalette.ts`).
      framedWindow: true,
      backgroundColor: UI.paper.value,
      // The same face as the battle's dialogue and the map's captions. It is
      // narrower than the browser monospace it replaces at every size, so
      // authored narration wraps to the same lines or fewer, never more.
      textStyle: { fontFamily: GAME_FONT, color: UI.ink.css },
      indicatorStyle: { fontFamily: GAME_FONT, fontSize: '12px', color: UI.cursor.css },
      onComplete: () => this.handleRunResolutionComplete(),
    }).setScrollFactor(0, 0, true);
  }

  /**
   * The screen resizes with the browser window, so anything anchored to an edge
   * has to be re-anchored rather than left where it was built. The dialogue box
   * is rebuilt because its frame is drawn at a fixed width.
   */
  private layoutForStage(): void {
    if (!this.dialogBox) {
      return;
    }
    this.dialogBox.fit(speechBox(this.scale));
    // A room stands in the middle of the window there is, as many times over as fits it.
    if (this.currentArea()?.kind === 'inside') {
      this.configureCamera();
    }
    this.refreshRunTimerHud();
  }

  /**
   * The harbour's hint line, in the raid (`ui/hintLine.ts`): what the interact
   * key works on the tile faced, offered on the controls bar beside the game
   * only while the player stands with nothing else on screen to read, and never
   * written on the map itself, as FireRed's overworld names no key.
   */
  private refreshHint(): void {
    const busy = Boolean(
      this.dialogBox.visible ||
        this.trainerPrompt ||
        this.cutscene ||
        this.fishing ||
        this.search ||
        this.isWarping ||
        this.arrival ||
        this.targetTile,
    );
    this.momentLine = busy ? '' : this.hintHere();
  }

  /**
   * What SPACE works on the tile faced, named as the harbour names a thing: a
   * way out with a lock or rubble in it, a night track, a field move's
   * obstacle, a lever, a door with a card lock, a cache or landmark that has
   * something left in it, or - facing nobody - a piece on the tile stood on
   * (`lootUnderfoot`). Asked of the same lookups `tryInteract` answers from,
   * so the line is never offered where the press would say nothing. The one
   * line that is not a SPACE is a guard's (`world/guards.ts`): watching from a
   * few steps off, it names itself and what it guards before it comes.
   */
  private hintHere(): string {
    // Within a guard's reach SPACE is answered by the guard (`tryInteract`), so
    // that is what the line offers, whatever else is faced.
    const beside = chargingGuard(this.guardsHere(), this.currentTile, (tile: GridPosition) => this.guardGroundBlocked(tile));
    if (beside) {
      return guardFightHint(beside);
    }
    const faced = nextTileFromDirection(this.currentTile, this.facing);
    const barred = this.barredExitAt(faced);
    if (barred && itemThatOpens(barred)) {
      return spaceHint(barred.label);
    }
    const gates = this.currentMap.gates;
    const track = nightGateAt(gates, faced);
    if (track && !isGateOpen(track, this.openedDoorKeys())) {
      return spaceHint(track.label);
    }
    const clouded = cloudGateAt(gates, faced);
    if (clouded && !isGateOpen(clouded, this.openedDoorKeys())) {
      return spaceHint('CLOUD');
    }
    const gate = fieldMoveGateAt(gates, faced);
    if (gate && !isGateOpen(gate, this.openedDoorKeys())) {
      return spaceHint(gate.label);
    }
    const lever = switchAt(this.switchesHere(), faced);
    if (lever?.kind === 'lever' && !this.switchThrown(lever)) {
      return spaceHint('LEVER');
    }
    const poi = this.poisHere().find(
      (candidate) =>
        candidate.position.x === faced.x &&
        candidate.position.y === faced.y &&
        !isLandmarkWorked(candidate.id, this.completedContracts),
    );
    if (poi && this.isLootAvailable() && (!this.activatedPoiIds.has(poi.id) || this.piecesLeftIn(poi) > 0)) {
      return spaceHint(poi.label);
    }
    const door = this.entitiesHolding(faced).find((entity) => entity.barrier);
    const lock = door?.barrier
      ? this.switchesHere().find((candidate) => candidate.kind === 'key' && candidate.opens === door.barrier!.id)
      : undefined;
    if (lock && !this.switchThrown(lock)) {
      return spaceHint('LOCKED DOOR');
    }
    const nobody =
      this.entitiesHolding(faced).length === 0 &&
      this.trainerStoodOn(faced) === undefined &&
      !this.soreLoserOn(faced);
    const underfoot = this.lootUnderfoot();
    if (underfoot && nobody) {
      return spaceHint(findName(underfoot.itemId, underfoot.quantity));
    }
    const ride = nobody ? this.rideInReach(faced) : undefined;
    if (ride && this.isExtractionOpen(ride)) {
      return spaceHint(RIDE_NOUNS[rideOnMap(this.currentMap, ride.position).vehicle]);
    }
    // A guard watching says so before it comes, which is how a first one is
    // read as a guard and not as a Pokemon that happened to be in the way.
    const guard = watchingGuard(this.guardsHere(), this.currentTile, (tile: GridPosition) => this.guardGroundBlocked(tile));
    return guard ? guardHint(guard) : '';
  }

  /**
   * Where the player, the people, the finds and the landmarks stand on the
   * screen now, for the raid's chips to be seen through over them (`RaidHud`):
   * a figure stood behind the clock showed only its feet under it.
   */
  private figuresOnScreen(): Rect[] {
    const view = this.cameras.main.worldView;
    const zoom = this.cameras.main.zoom ?? 1;
    const things: (Phaser.GameObjects.Sprite | Phaser.GameObjects.Image | Phaser.GameObjects.Container | undefined)[] = [
      this.player,
      this.raceGhostSprite,
      ...this.npcSprites.values(),
      ...this.planetFigures(),
      ...this.lootSprites.values(),
      ...this.poiSprites.values(),
    ];
    const seen: Rect[] = [];
    for (const thing of things) {
      // A tile's slack either way covers a figure's origin; anything further off is not on screen.
      if (
        !thing?.visible ||
        typeof thing.getBounds !== 'function' ||
        thing.x < view.left - TILE_SIZE * 2 ||
        thing.x > view.right + TILE_SIZE * 2 ||
        thing.y < view.top - TILE_SIZE * 2 ||
        thing.y > view.bottom + TILE_SIZE * 2
      ) {
        continue;
      }
      const bounds = thing.getBounds();
      const rect = worldRectOnScreen(bounds, view, zoom);
      if (rect.x + rect.width > 0 && rect.y + rect.height > 0 && rect.x < view.width * zoom && rect.y < view.height * zoom) {
        seen.push(rect);
      }
    }
    return seen;
  }

  /**
   * Everybody on the map standing under the clock's corner, pixel for pixel,
   * for the compass to be drawn round rather than over (`RaidHud.placeCompass`):
   * the player, the partner at their heel, the people and the Pokémon stood
   * about, and TEAM PLANET, who are drawn by themselves and so were the one
   * figure on the map with a needle across their face (22 Dec 2026). Only
   * those under `near` are read.
   */
  private peopleUnderTheCorner(near: readonly Rect[]): Silhouette[] {
    if (near.length === 0) {
      return [];
    }
    const view = this.cameras.main.worldView;
    const sprites = [this.player, this.raceGhostSprite, this.partner?.figure, ...this.planetFigures()];
    for (const [id, sprite] of this.npcSprites) {
      if (this.npcAppearances.has(id) || this.pokemonSoles.has(id)) {
        sprites.push(sprite);
      }
    }
    const people: Silhouette[] = [];
    for (const sprite of sprites) {
      const silhouette = spriteSilhouette(sprite, view, near, this.cameras.main.zoom ?? 1);
      if (silhouette) {
        people.push(silhouette);
      }
    }
    return people;
  }

  private createRunTimerHud(): void {
    if (!this.runSession || this.runSession.manager.phase !== RunPhase.InRun) {
      return;
    }

    this.raidHud = new RaidHud(this);
    this.hunterGlow = new HunterEdgeGlow(this);
    this.colourDrain = new ColourDrain(this);
    this.wayOutLights = [];
    this.raidEnding = 0;
    this.dangerDark = new DangerDark(this);
    this.heart = new Heart();
    this.heartAtMs = this.time.now;
    this.searchPanel = new SearchPanel(this);
    this.listenForSearchDrag();
    this.noteDistrict(this.arrivedFromBattle);
    this.surveyGround();
    this.refreshRunTimerHud();
  }

  /**
   * Keeps track of the district the player is standing in, and raises its name
   * when they walk into it. Dropping into a raid is an arrival; coming back
   * from a fight is not - the scene is rebuilt after every battle, and a plate
   * naming the place the player never left would be an announcement of nothing.
   */
  private noteDistrict(silently = false): void {
    const district = districtAt(this.currentMap.id, this.currentTile);
    if (!district || district.id === this.districtId) {
      return;
    }
    this.districtId = district.id;
    this.placeName = district.name;
    this.placePlateMs = silently ? 0 : PLACE_PLATE_MS;
    recordAction(`Walked into ${district.name}`);
  }

  /**
   * Whether losing the window would cost this raid anything: a raid being
   * walked, with its clock running. Not while the pack, the party or the field
   * guide has the world paused (the clock is already stopped), and not once
   * the raid has ended and is on its way to the result screen.
   */
  public canPauseForWindow(): boolean {
    return (
      this.windowPausePlate === null &&
      this.sys.isActive() &&
      this.runSession?.manager.phase === RunPhase.InRun &&
      !this.pendingHubTransition
    );
  }

  /**
   * Stops the raid where it stands - the clock, the hunter, every tween and
   * timer the scene owns, because a paused scene is not stepped at all - and
   * puts the plate over it. The plate is drawn before the pause, and a paused
   * scene is still drawn.
   */
  public pauseForWindow(): void {
    this.windowPausePlate = new PausePlate(this, WINDOW_PAUSE_TITLE, WINDOW_PAUSE_LINES, this.onTheGlass(this.player.x, this.player.y).y);
    recordAction('Paused: the window lost focus');
    // At once, not through `this.scene.pause()`: that is queued for the next
    // frame, and a window that has gone to the back may not draw one until it
    // is in front again - which left the raid unpaused under its plate.
    this.sys.pause();
  }

  public resumeFromWindowPause(): void {
    this.windowPausePlate?.destroy();
    this.windowPausePlate = null;
    if (this.sys.isPaused()) {
      recordAction('Resumed the raid');
      this.sys.resume();
    }
  }

  /** Where the raid is, for a feedback message. See `feedback/feedbackContext.ts`. */
  /**
   * What the raid is showing, in a few words, for the flight recorder
   * (`feedback/flightRecorder.ts`): asked after every frame, so only fields.
   * A search that opens and shuts in one frame is a change of this line.
   */
  public screenLine(): string {
    let line = `${this.currentMap?.id ?? ''} ${this.currentTile?.x},${this.currentTile?.y} ${this.facing}`;
    if (this.targetTile) line += ' walking';
    if (this.isWarping) line += ' warping';
    if (this.cutscene) line += ' cutscene';
    if (this.dialogBox?.visible) line += ' talking';
    if (this.trainerPrompt) line += ' asked';
    if (this.search) line += ` searching ${this.searchTitle(this.search)}`;
    if (this.mapScreen) line += ' map';
    return line;
  }

  /** Whether the raid as written down is the raid on screen: nobody mid-step, no box, no beat. */
  public flightSteady(): boolean {
    return !this.targetTile && !this.isWarping && !this.cutscene && !this.dialogBox?.visible && !this.trainerPrompt && !this.search;
  }

  /** The team and the pack, for the flight recorder's snapshot every few seconds. Species, never nicknames. */
  public flightSnapshot(): Readonly<Record<string, unknown>> {
    return {
      team: (this.party?.pokemon ?? []).map((pokemon) => `${pokemon.base.name} Lv${pokemon.level} ${pokemon.currentHp}/${pokemon.maxHp}`),
      pack: this.bag ? describeBag(this.bag.toJSON()) : {},
    };
  }

  public feedbackContext(): readonly FeedbackDetail[] {
    const manager = this.runSession?.manager;
    const snapshot = manager?.snapshot();
    return [
      { label: 'Map', value: worldMapName(this.currentMap.id) },
      ...(this.placeName ? [{ label: 'Place', value: this.placeName }] : []),
      { label: 'Tile', value: `${this.currentTile.x}, ${this.currentTile.y}` },
      ...(manager && snapshot
        ? [
            {
              label: 'Raid clock',
              value: raidClockView(
                snapshot.remainingMs,
                manager.isEnraged,
                snapshot.enrageGraceRemainingMs,
                isPlaytestRun(),
                raidLight(this.runSession?.plan),
                raidDawn(this.runSession?.plan),
              ).label,
            },
          ]
        : []),
    ];
  }

  /**
   * Where every hunter on this map stands that a player could meet: the one
   * hunter, and each of the pack's that is out. A pack hunter still waiting to
   * come out stands at its post undrawn, and test mode's readout called it "on
   * screen" beside every landing on the vale, so the AI playtesters were told a
   * hunter stood two tiles off from the first second (break-it test, 23 Nov 2026).
   */
  private huntersOnTheMap(): GridPosition[] {
    return [
      ...(this.isHunterOnCurrentMap() && this.hunterState.position ? [this.hunterState.position] : []),
      ...(this.hunterPackHere()?.hunters ?? []).filter(isAbroad).map((hunter) => hunter.position),
    ];
  }

  /**
   * The raid as a program playing it reads it, in test mode only
   * (`dev/testDescribe.ts`): where the player stands, what is on screen near
   * them, what the box says, the clock, the way the arrow points, the team and
   * the pack. Only what a player could see or has been told - the arrow's
   * target, the exits' captions - and never the run plan's hidden loot.
   */
  /**
   * The raid's keys for the touch pad (`input/touchShortcuts.ts`): OAK, LOOK,
   * PACK and TEAM always, SAY and PING in a raid room, and the phrases while
   * the room's list is open, which are then the only keys that mean anything.
   */
  /** The raid's party, for the team on the controls bar (`ui/controlsBar.ts`). */
  public barTeam(): readonly BarTeamMember[] {
    return this.runSession ? this.party.pokemon : [];
  }

  public touchShortcuts(): readonly TouchShortcut[] {
    // A box that is only words is taken down by PACK, TEAM and MAP, which then
    // open (`openPastTheBox`); under one something waits on, and under a beat,
    // a cast or a question, they are dead. OAK and LOOK answer under anything.
    const held = Boolean(this.dialogBox?.visible || this.cutscene || this.fishing || this.trainerPrompt) && !this.boxIsOnlyWords();
    // PACK shakes and is lit while the one at the player's heel wants what is in it (`medicineItWants`).
    const wanting = this.wantedMedicineAtMs === undefined ? undefined : this.time.now - this.wantedMedicineAtMs < OAK_RING_SHAKE_MS ? ('ring' as const) : ('lit' as const);
    // Oak's key is lit while a ring of his is unanswered, and shakes for the second it rings.
    const sinceRang = this.runSession?.oak?.ringing === undefined || this.hunterHasTheStage() ? undefined : this.time.now - this.oakRangAtMs;
    const ringing = sinceRang === undefined ? undefined : sinceRang >= 0 && sinceRang < OAK_RING_SHAKE_MS ? ('ring' as const) : ('lit' as const);
    const standing = RAID_KEY_WORDS.map(([id, word]) => ({
      ...letterShortcut(RAID_KEY_LETTERS[id], word),
      ...(held && (id === 'bag' || id === 'party' || id === 'map') ? { inert: true } : {}),
      ...(id === 'objectives' && ringing ? { ringing } : {}),
      ...(id === 'bag' && wanting ? { ringing: wanting } : {}),
    }));
    const rooms = friendRoom();
    const inRoom = Boolean(rooms?.room && rooms.room.mapId === this.currentMap?.id && this.runSession);
    // What SPACE works on here is offered beside the game, since the map names no key.
    const moment = [...shortcutsInHint(this.momentLine), ...spaceInHint(this.momentLine)];
    if (!inRoom) {
      return withMoment(standing, moment);
    }
    if (this.talkOpenMs > 0) {
      const phrases = shortcutsInHint(phraseListLines(ROOM_PHRASES).join('\n')).map((phrase, index) => (index === 0 ? { ...phrase, ringing: 'lit' as const } : phrase));
      return withMoment([letterShortcut(ROOM_KEY_LETTERS.talk, 'SHUT')], phrases);
    }
    return withMoment([...standing, letterShortcut(ROOM_KEY_LETTERS.talk, 'SAY'), letterShortcut(ROOM_KEY_LETTERS.ping, 'PING')], moment);
  }

  public describeForTest(): SceneDescription {
    const session = this.runSession;
    const snapshot = session?.manager.snapshot();
    const view = viewTiles(this.cameras.main.worldView, TILE_SIZE);
    const onScreen = (tile: GridPosition): boolean => inView(tile, view);
    const way = this.raidWay();
    const busy = this.cutscene
      ? 'cutscene'
      : this.isWarping
        ? 'warping'
        : this.pendingTrainerBattle || this.pendingWildBattle
          ? 'fight-queued'
          : this.fishing
            ? 'fishing'
            : this.pendingHubTransition
              ? 'leaving'
              : null;
    const people = this.currentMap.entities.flatMap((entity) => {
      const at = this.entityHeldTiles(entity)[0];
      if (!at || !onScreen(at)) {
        return [];
      }
      const kind = entity.kind === 'sign'
        ? 'sign'
        : entity.boulder
          ? 'boulder'
          : entity.barrier
            ? 'barrier'
            : entity.berry
              ? 'berry-tree'
              : entity.pokemon
                ? 'pokemon'
                : 'person';
      return [{ kind, tile: tileOf(at), ...(entity.pokemon ? { pokemon: entity.pokemon } : {}) }];
    });
    const trainers = this.trainersForCurrentMap()
      .flatMap((encounter) => trainerStandsOn(encounter).map((stood) => ({ encounter, stood })))
      .filter(({ stood }) => onScreen(stood))
      .map(({ encounter, stood }) => ({
        name: encounter.trainer.name,
        tile: tileOf(stood),
        beaten: this.defeatedTrainerIds.has(encounter.trainer.id),
        ...(encounter.bossId ? { boss: encounter.bossId } : {}),
      }));
    const loot = this.lootForCurrentMap()
      .filter((piece) => this.lootSprites.has(piece.id) && !this.collectedLootIds.has(piece.id) && onScreen(piece.position))
      .map((piece) => ({ item: getItemById(piece.itemId)?.displayName ?? piece.itemId, tile: tileOf(piece.position) }));
    const landmarks = this.poisHere()
      .filter((poi) => onScreen(poi.position) && !(this.activatedPoiIds.has(poi.id) && this.piecesLeftIn(poi) === 0))
      .map((poi) => ({ label: poi.label, tile: tileOf(poi.position), searched: this.activatedPoiIds.has(poi.id) }));
    const captions = this.worldLabels
      .filter((label) => label.shown() !== undefined)
      .map((label) => ({ text: label.caption.replace(/\s+/g, ' ').trim(), tile: label.tiles[0] ? tileOf(label.tiles[0]) : null }));
    const hunters = this.huntersOnTheMap().map(tileOf).filter(onScreen);
    return {
      busy,
      // Whether the last time this raid was written down it was (`run/raidResume.ts`).
      raidWritten: this.raidWritten,
      map: this.currentMap.id,
      mapName: worldMapName(this.currentMap.id),
      place: this.placeName,
      inside: this.currentInterior?.label ?? null,
      tile: tileOf(this.currentTile),
      facing: this.facing,
      walking: this.targetTile !== null,
      // What SPACE works on the tile faced, as the controls bar offers it (never drawn on the map).
      hint: this.momentLine || null,
      // THE MAP on M, while it is open: how many tiles it shows in colour, once drawn.
      chart: this.mapScreen ? { known: this.mapScreen.knownTiles } : null,
      // Oak's wireless, while it is up: its keys, the one it is tuned to, and what he says of it.
      wireless: this.wireless?.describe() ?? null,
      dialogue: this.dialogBox.visible
        ? {
            text: this.dialogBox.shownText.replace(/\s+/g, ' ').trim(),
            complete: this.dialogBox.isCurrentMessageComplete,
            boxesLeft: this.dialogBox.boxesLeft,
          }
        : null,
      choice: this.trainerPrompt
        ? { question: this.trainerPrompt.question.join(' '), options: this.trainerPrompt.optionLabels, selected: this.trainerPrompt.selected }
        : null,
      // The answer the last question was confirmed with, numbered (`lastPromptAnswer`).
      answered: lastPromptAnswer(this),
      // A cache being searched: its panel is canvas text over the map, which
      // the AI playtester's screen did not show in the world, so it waited on
      // caches it never knew to take from (veteran playtest, 20 Nov 2026).
      search: this.search ? this.searchForTest(this.search) : null,
      // The last find said in the corner rather than a box, numbered so two alike are two (`popFind`).
      found: this.lastFind ? { words: this.lastFind.words, n: this.lastFind.n } : null,
      // A race under way or run this raid (`world/races.ts`): where the racer is
      // and what the clock says, which the chip shows a player.
      race: (() => {
        const here = this.raceHere();
        if (!here) return null;
        const place = this.racerNow(here.race);
        return {
          course: here.course.id,
          phase: here.race.phase,
          clockMs: Math.round(here.race.clockMs),
          racerMs: here.race.racerMs,
          racer: tileOf(place.tile),
          ...(here.race.outcome ? { outcome: here.race.outcome } : {}),
          ...(here.race.playerMs !== undefined ? { playerMs: Math.round(here.race.playerMs) } : {}),
          held: here.race.held.length,
          purseToPick: here.race.purseToPick,
        };
      })(),
      raid:
        session && snapshot
          ? {
              elapsedMs: Math.round(snapshot.elapsedMs),
              remainingMs: Math.round(snapshot.remainingMs),
              enraged: session.manager.isEnraged,
              enrageGraceMs: Math.round(snapshot.enrageGraceRemainingMs),
              contract: session.plan?.contract?.name ?? null,
              // A guided mission's thing and where it lies, and whether the ride home has been called (`missionRideHeld`).
              mission: session.plan?.pidgeyMission
                ? {
                    item: FIRST_CATCH_SPECIES,
                    tile: (() => {
                      const figure = this.catchComesNext();
                      const at = figure && this.entityHeldTiles(figure)[0];
                      return at ? tileOf(at) : null;
                    })(),
                    rideCalled: session.missionRideCalled === true,
                  }
                : session.plan?.guidedMission
                ? {
                    item: session.plan.guidedMission.itemId,
                    tile: (() => {
                      const at = this.guidedMissionWhere();
                      return at ? tileOf(at) : null;
                    })(),
                    rideCalled: session.missionRideCalled === true,
                  }
                : null,
              stopsLeft: session.plan?.contract
                ? remainingMarkers(session.plan.contract, snapshot.contractSteps).map((marker) => ({
                    label: marker.label.replace(/\s+/g, ' ').trim(),
                    ...(this.currentMap.id === session.plan?.contract?.mapId ? { tile: tileOf(marker.position) } : {}),
                  }))
                : [],
              // What the compass points at, in tiles; the mark is in world pixels, at a tile's centre.
              way: way.mark
                ? {
                    cue: way.cue ?? null,
                    toward: { x: Math.floor(way.mark.target.x / TILE_SIZE), y: Math.floor(way.mark.target.y / TILE_SIZE) },
                    // The tile ahead on the walk there: reachable on foot even when the target is through a door.
                    next: { x: Math.floor(way.mark.aim.x / TILE_SIZE), y: Math.floor(way.mark.aim.y / TILE_SIZE) },
                    out: way.mark.out,
                    // The thing it is after, by its key on Oak's wireless, and whether the player asked for it.
                    thing: way.asked?.id ?? way.errand ?? null,
                    asked: way.asked !== undefined,
                    // The point of the compass's sixteen the needle is drawn at (0 is north).
                    needle: compassPoint(this.currentTile, { x: Math.floor(way.mark.lead.x / TILE_SIZE), y: Math.floor(way.mark.lead.y / TILE_SIZE) }),
                  }
                : way.cue
                  ? { cue: way.cue }
                  : null,
              // The news Oak's key is lit for and not yet answered (`objectives/oakRings.ts`), and all he has rung about.
              oakRinging: session.oak?.ringing ?? null,
              // His face over the raid while he rings, or the line he was answered for (`ui/oakCall.ts`).
              oakCall: this.oakCall?.describe() ?? null,
              oakRang: [...(session.oak?.rang ?? [])],
              exits: (session.plan?.extractionPoints ?? [])
                .filter((point) => point.mapId === this.currentMap.id)
                .map((point) => ({
                  label: point.label,
                  tile: tileOf(point.position),
                  open: this.isExtractionOpen(point),
                  steps: Math.abs(point.position.x - this.currentTile.x) + Math.abs(point.position.y - this.currentTile.y),
                }))
                .sort((a, b) => a.steps - b.steps),
              hunter: {
                coming: this.hunterState.spawned && !this.hunterState.defeated,
                beaten: this.hunterState.defeated,
                ...(hunters.length > 0 ? { here: hunters } : {}),
              },
              found: snapshot.foundItems.map((stack) => `${getItemById(stack.itemId)?.displayName ?? stack.itemId} x${stack.quantity}`),
              caught: snapshot.caughtPokemon.map((pokemon) => pokemon.name),
            }
          : null,
      near: { people, trainers, loot, landmarks, captions },
      team: describeTeam(this.party.pokemon),
      bag: describeBag(this.bag.toJSON()),
    };
  }

  /** The weather of the district the player is standing in, or null. */
  private currentWeather(): WeatherId | null {
    return weatherAt(this.currentMap.id, this.currentTile);
  }

  /**
   * Writes the ground round the player into this raid's survey, which is what
   * the drop-in screen's picture of the map is drawn from.
   *
   * A disc rather than the camera's view: what the screen shows is most of a
   * district at once, and a map uncovered a screen at a time is uncovered in
   * two raids and never dark again. A disc the width of the shading a trainer
   * watches follows the road the player actually took, which is what makes the
   * picture at base a record of a journey rather than of a rectangle.
   */
  private surveyGround(): void {
    const session = this.runSession;
    if (!session || session.manager.phase !== RunPhase.InRun) {
      return;
    }
    const index = this.currentTile.y * this.currentMap.width + this.currentTile.x;
    if (this.surveyedFrom === index) {
      return;
    }
    this.surveyedFrom = index;
    (session.trodden ??= new Set<number>()).add(index);
    this.surveyAround(this.currentTile);
    this.noteTheWalk();
  }

  /** A step for the pit to remember: only outdoors, because an inside is not on its picture. */
  private noteTheWalk(): void {
    const session = this.runSession;
    const areas = this.currentMap.areas;
    if (!session || (areas && placedAreaAt(areas, this.currentTile) !== areas[0])) {
      return;
    }
    session.walk ??= newWalk();
    noteWalked(session.walk, this.currentTile, session.manager.snapshot().elapsedMs);
  }

  /**
   * A step of the hunter after the player, for the pit's replay to run behind
   * the walk (`world/raidMemory.ts` `replayAt`): written as the walk is, a tile
   * at a time and outdoors only, whichever hunter it is.
   */
  private noteTheChase(lead: { readonly position: GridPosition; readonly rivalId: string } | null): void {
    const session = this.runSession;
    const areas = this.currentMap.areas;
    const at = lead?.position;
    if (!session || !lead || !at || (areas && placedAreaAt(areas, at) !== areas[0])) {
      return;
    }
    const chased = (session.chased ??= newWalk());
    if (chased.last && chased.last.x === at.x && chased.last.y === at.y) {
      return;
    }
    session.chasedBy = lead.rivalId;
    session.chaserBeaten = false;
    noteWalked(chased, at, session.manager.snapshot().elapsedMs);
  }

  /** The survey's disc round one tile, kept to the place of the map that tile is in. */
  private surveyAround(centre: GridPosition): void {
    const session = this.runSession;
    if (!session || session.manager.phase !== RunPhase.InRun) {
      return;
    }
    const surveyed = session.surveyed ?? new Set<number>();
    session.surveyed = surveyed;
    // Only the place the tile is in: on a map of several places laid side by
    // side, a disc round someone standing in a house would otherwise reach
    // across the dark into the edge of the outdoors.
    const areas = this.currentMap.areas;
    const area = areas ? (placedAreaAt(areas, centre) ?? areas[0])?.rect : undefined;
    const width = this.currentMap.width;
    for (const tile of tilesAround(
      centre,
      SURVEY_RADIUS,
      this.currentMap.width,
      this.currentMap.height,
    )) {
      if (area) {
        const x = tile % width;
        const y = (tile - x) / width;
        if (x < area.x || y < area.y || x >= area.x + area.width || y >= area.y + area.height) {
          continue;
        }
      }
      surveyed.add(tile);
    }
  }

  /** The name of a hunter right behind the player as they get out, in sight of them (`HunterPack.onTail`), if there is one. */
  private hunterOnTail(): string | null {
    const tail = this.hunterPackHere()?.onTail(this.packWorld());
    return tail ? hunterRival(tail.rivalId).name : null;
  }

  /**
   * Closes this raid's entry in the record kept at base: how it ended, and the
   * ground it walked. Called from every ending, because a raid lost on the last
   * step surveyed exactly as much ground as one that got home.
   */
  private recordRaid(outcome: 'extracted' | 'wiped', exitLabel?: string, closeCall: string | null = null): void {
    this.surveyGround();
    new SaveManager().recordRaidEnded(
      this.currentMap.id,
      outcome,
      {
        width: this.currentMap.width,
        walked: this.runSession?.surveyed ?? [],
        trodden: this.runSession?.trodden ?? [],
      },
      {
        beaten: stayingAwayNext(this.currentMap.entities, this.runSession?.pokemonMet),
        walk: this.runSession?.walk,
        ending: outcome === 'extracted' ? { kind: 'out', line: closeCall ?? outLine(exitLabel ?? 'the way out') } : { kind: 'fell', line: clockLine() },
        chased: {
          walk: this.runSession?.chased,
          by: this.runSession?.chasedBy,
          gasped: this.runSession?.gasped,
          beaten: this.runSession?.chaserBeaten,
        },
      },
      this.runSession?.manager.snapshot().elapsedMs,
      this.runSession?.raidId,
    );
    // The pack is laid out in the field as much as at base - a find is seated
    // in the room that is left and moved where the player wants it - so the
    // layout comes home with the raid, however the raid ended. It is seats and
    // never contents: a wipe still takes what it takes.
    new SaveManager().recordContainerArrangements(this.bag.arrangement);
  }

  /**
   * Redraws the corner chips from the raid's own state.
   *
   * Everything the player has to be able to answer at a glance - what am I
   * doing, how long have I got, where is the hunter - is a corner chip sized to
   * its own text. The panel this replaced was a 164x37 slab pinned over the
   * top-left of the map, which is exactly where the road ahead is.
   */
  private refreshRunTimerHud(deltaMs = 0): void {
    const hud = this.raidHud;
    const session = this.runSession;
    const manager = session?.manager;
    if (!hud || !session || !manager || manager.phase !== RunPhase.InRun) {
      return;
    }

    const snapshot = manager.snapshot();
    // The plate's time is reading time. A raid opens on its briefing, and a
    // plate that ran out behind that box had named the Landing to nobody.
    if (deltaMs > 0 && !this.dialogBox.visible) {
      this.placePlateMs = Math.max(0, this.placePlateMs - deltaMs);
    }
    this.noteDistrict();
    this.noteInterior();
    this.surveyGround();
    this.notePrizesInView();
    this.warnOfHardHunter();
    this.tendHunterSigns();
    this.listenForOakNews(snapshot.remainingMs, snapshot.contractSteps);

    if (manager.isEnraged) {
      if (this.timerThreat !== 'enraged') {
        this.timerThreat = 'enraged';
        flashScreen(this.cameras.main, 160, [239, 68, 68]);
        audioManager.play('clockEnraged');
      }
    } else {
      const tier = raidClockAlertTier(snapshot.remainingMs);
      if (tier !== this.timerThreat) {
        this.timerThreat = tier;
        flashScreen(this.cameras.main, 120, [251, 191, 36]);
        audioManager.play('clockUrgent');
        // The whole house holds its breath.
        if (tier === 'urgent') {
          this.standsCry('hush');
        }
      }
    }

    // A box drawn across the top of the screen is drawn over the chips, which
    // stuck out either side of it half cut; while one is up they stand aside.
    // A question raised to the top is a box over them too: chips half under it
    // peeked out either side ("STAKE" and "THE LAS" round the race's stone choice).
    const looking = isLooking(this.lookMs, this.controls.look.isDown);
    // THE MAP over the raid is a box over all of them, its own clock in its
    // heading: the chip's last digit stood out past the map's X (the
    // fresh-phone hunt, 2 Dec 2026, finding 18).
    const dialogOver = this.boxesOverTheCorners();
    const knocked = this.clockKnocked(snapshot.remainingMs, manager.isEnraged);
    const wound = this.clockWinding(snapshot.remainingMs);
    const clockView = this.withTryHint(
      raidClockView(
        // Never both: it is wound up at a landing, and knocked after a fight.
        knocked?.shownMs ?? wound?.shownMs ?? snapshot.remainingMs,
        manager.isEnraged,
        snapshot.enrageGraceRemainingMs,
        isPlaytestRun(),
        raidLight(this.runSession?.plan),
        raidDawn(this.runSession?.plan),
      ),
    );
    hud.render(
      {
        clock: this.outForAPidgey() ? null : clockView,
        clockBlow: this.clockBlow(knocked),
        clockWound: wound && { ...wound, gift: this.clockGiftInTheAir(wound) },
        // Which way the raid is going, with no words, under the clock.
        compass: this.raidCompassView(),
        // What BLUE said comes at 0:00, with no words, beside the clock -
        // once he has said it, and while the cutscene that says it is still
        // talking it waits for his line to end, then flies there off him.
        ace: this.cutscene && this.pendingTrainerBattle?.isHunter && !this.aceFlight ? null : this.rivalAceNow(clockView.tone, manager.isEnraged),
        aceArriving: this.aceArriving(),
        // Not while a far place's own name is up, or about to be: said once, and big.
        place: this.farIsNew || this.farAir?.naming ? null : placePlate(this.placeName, this.placePlateMs),
        // Read off the tile rather than remembered with the district name: the
        // chip and the fight that is about to start have to be reading the same
        // thing, and `transitionToBattle` reads the tile too. Said while the
        // player looks: rain is drawn falling (`ui/rainfall.ts`), and the fight says the rest.
        weather: looking ? weatherChipLine(this.currentWeather()) : null,
        friend: this.friendChip(),
        race: this.raceChip(),
        stands: standsChip(this.standsHeard, this.time.now),
        found: findChip(this.lastFind, this.time.now),
        behind: this.figuresOnScreen(),
        people: this.peopleUnderTheCorner(hud.instruments),
      },
      this.time.now,
      dialogOver,
    );
    const stepsAway = this.hunterState.defeated ? null : this.hunterStepsAway();
    const lostYou = this.hunterLostYou();
    const squeeze = DANGER_HEART ? this.beatHeart(lostYou ? null : stepsAway, this.scale.width) : undefined;
    this.hunterGlow?.render(
      hunterWarningStrength({
        nowMs: this.time.now,
        arrivedAtMs: Math.max(this.hunterArrived?.atMs ?? Number.NEGATIVE_INFINITY, this.packCameOutAtMs) > Number.NEGATIVE_INFINITY
          ? Math.max(this.hunterArrived?.atMs ?? Number.NEGATIVE_INFINITY, this.packCameOutAtMs)
          : null,
        stepsAway,
        lostYou,
        reducedMotion: prefersReducedMotion(),
        ...(squeeze === undefined ? {} : { squeeze }),
      }),
      this.scale.width,
      this.scale.height,
    );
    this.drawLastSeconds(snapshot, hud.painted);
    this.renderSearch();
  }

  /** The heart, one frame on: its beat heard, its dark drawn. Says how much of the beat is left, for the red rim to beat with. */
  private beatHeart(stepsAway: number | null, width: number): number {
    const now = this.time.now;
    const beat = this.heart.advance(Math.max(0, now - this.heartAtMs), stepsAway, prefersReducedMotion(), this.dialogBox?.visible === true);
    this.heartAtMs = now;
    if (beat.beat !== null) {
      audioManager.play('heartbeat', { loudness: beat.beat });
    }
    this.dangerDark?.render(beat.dark, width, this.scale.height);
    return beat.squeeze;
  }

  /**
   * Back from a hunter the player got away from: what it cost is seen to go,
   * off the clock, once the world is on the screen. Read off the raid's own
   * count, which the fight has already charged, before the breakaway is
   * settled and forgotten.
   */
  private noteTheGetaway(): void {
    const raid = this.runSession?.manager.snapshot();
    if (this.hunterState.pendingBreakaway && raid && raid.hunterFlees > 0) {
      this.clockKnock = { costMs: hunterFleePenaltyMs(raid.hunterFlees - 1, raid.durationMs), atMs: null, heard: false };
    }
  }

  /**
   * The third raid's landing: the clock is the full one from here on, and is
   * seen to become it. Nothing on any other raid, nor in an explorer run or a
   * maker's try, which have clocks of their own.
   */
  private growTheClock(): void {
    const progress = new SaveManager().load()?.raidProgress;
    if (!progress || !this.runSession || activeSaveSlot() !== 'normal') {
      return;
    }
    const gainMs = clockGrownBy(progress, this.runSession.manager.snapshot().durationMs);
    if (gainMs > 0) {
      this.clockGrows = { gainMs, atMs: null, heard: false };
      // The chips are already up, and drew the full clock: a frame of 5:00 on the way down gave it away.
      this.refreshRunTimerHud();
    }
  }

  /**
   * Starts the price falling a beat after the world's first frame. Not as it is
   * built: until that frame the scene's clock still reads what it did when the
   * fight shut it down, and the whole drop was over before anybody saw it.
   */
  private startTheClockKnock(): void {
    if (this.clockKnock?.atMs === null) {
      this.clockKnock.atMs = this.time.now + GETAWAY_BEAT_MS;
      this.gotAwayAtMs = this.clockKnock.atMs;
    }
  }

  /** The clock while a price is coming off it (`knockedClock`), or null when none is. */
  private clockKnocked(remainingMs: number, enraged: boolean): KnockedClock | null {
    const knock = this.clockKnock;
    if (!knock) {
      return null;
    }
    const ageMs = knock.atMs === null ? -1 : this.time.now - knock.atMs;
    if (ageMs >= PRICE_SHOWN_MS) {
      this.clockKnock = null;
      return null;
    }
    if (ageMs >= 0 && !knock.heard) {
      knock.heard = true;
      audioManager.play('statDown');
    }
    const knocked = knockedClock(remainingMs, knock.costMs, ageMs, prefersReducedMotion());
    // Paid with the last of the clock: it is at 0:00 and says so, and only the price falls.
    return enraged ? { ...knocked, shownMs: remainingMs } : knocked;
  }

  /** What is happening to the clock this frame, for the HUD to draw: a price coming off it, or its last minute striking. */
  private clockBlow(knocked: KnockedClock | null): ClockBlow | null {
    const price =
      knocked && knocked.fallen !== null && this.clockKnock
        ? { words: `-${formatRaidClock(this.clockKnock.costMs)}`, fallen: knocked.fallen }
        : null;
    const struck = this.minuteStruck;
    const age = struck ? this.time.now - struck.atMs : -1;
    const words = age >= 0 ? this.minuteWords() : null;
    if (!knocked && words === null && (age < 0 || age >= REACTION_MS)) {
      return null;
    }
    return {
      swell: thumpSwell(age, prefersReducedMotion()),
      red: knocked?.red ?? false,
      price,
      words,
    };
  }

  /**
   * The words by the clock at a save's first last minute, for as long as they
   * are up. They have to stand their time with nothing over the game before
   * they count as said: a fight, a box read or a raid ended inside those few
   * seconds, and a later raid says them again.
   */
  private minuteWords(): string | null {
    const struck = this.minuteStruck;
    if (!struck || struck.wordsFromMs === null || this.runSession?.manager.isEnraged) {
      return null;
    }
    if (this.dialogBox?.visible) {
      struck.wordsFromMs = this.time.now;
    } else if (this.time.now - struck.wordsFromMs >= MINUTE_WORDS_MS) {
      struck.wordsFromMs = null;
      new SaveManager().hearFirstWords('enraged');
      return null;
    }
    return FIRST_WORDS.enraged.lines[0];
  }

  /**
   * The clock as it winds up, or null when it is not winding. It waits for the
   * raid to be the player's: Oak's word on landing is read first, over a clock
   * still standing at what the last raid's stood at.
   */
  private clockWinding(remainingMs: number): WoundClock | null {
    const grows = this.clockGrows;
    if (!grows) {
      return null;
    }
    if (grows.atMs === null && !this.arrival && !this.dialogBox.visible && !this.cutscene) {
      grows.atMs = this.time.now;
    }
    const ageMs = grows.atMs === null ? -1 : this.time.now - grows.atMs;
    if (ageMs >= CLOCK_WINDS_MS) {
      this.clockGrows = undefined;
      return null;
    }
    if (!grows.heard && ageMs >= (this.reducedMotion ? 0 : GIFT_LANDS_MS)) {
      grows.heard = true;
      audioManager.play('clockWound');
    }
    return woundClock(remainingMs, grows.gainMs, ageMs, this.reducedMotion);
  }

  /** The time the clock is being given, over the player's head or in the air to it. */
  private clockGiftInTheAir(wound: WoundClock): { readonly words: string; readonly from: { readonly x: number; readonly y: number }; readonly flown: number } | null {
    if (!wound.gift || !this.clockGrows) {
      return null;
    }
    const head = this.headOnScreen();
    return { words: `+${formatRaidClock(this.clockGrows.gainMs)}`, from: { x: head.x, y: head.y + CLOCK_GIFT_DROP_PX - wound.gift.risen }, flown: wound.gift.flown };
  }

  /**
   * The last ten seconds, drawn: the colour gone out of everything but the
   * player's own ground, the clock and the ways out, and a light on each of
   * those that is open.
   */
  private drawLastSeconds(snapshot: RunSnapshot, instruments: PaintedCorner): void {
    const held = this.zeroHour ? zeroHour(this.zeroHour.ms, this.zeroHour.from) : null;
    this.raidEnding =
      held?.share ??
      (this.zeroHour === null
        ? 1
        : lastSeconds({
            remainingMs: snapshot.remainingMs,
            enraged: snapshot.isEnraged,
            graceRemainingMs: snapshot.enrageGraceRemainingMs,
            graceMs: ENRAGE_GRACE_MS,
          }));
    if (this.raidEnding <= 0 && this.wayOutLights.length === 0) {
      this.colourDrain?.render(0, [], null);
      return;
    }
    const open = this.extractionMarkers.filter(({ point }) => this.isExtractionOpen(point)).map(({ point }) => ({ x: (point.position.x + 0.5) * TILE_SIZE, y: (point.position.y + 0.5) * TILE_SIZE }));
    const light = wayOutLight(this.raidEnding, this.time.now, prefersReducedMotion());
    open.forEach(({ x, y }, index) => {
      const glow = (this.wayOutLights[index] ??= this.createWayOutLight());
      glow.setPosition(x, y).setAlpha(light).setVisible(light > 0);
    });
    this.wayOutLights.slice(open.length).forEach((glow) => glow.setVisible(false));
    const view = this.cameras.main.worldView;
    const zoom = this.cameras.main.zoom ?? 1;
    // It stays closed in until he has come, or it sprang back for the one frame before he did.
    const round = held?.round ?? (this.zeroHour === null && this.owesHisWord() ? ONLY_YOU : 1);
    // BLUE and who he brought are the other colour in it, from when he has been seen to keep his word.
    const his = this.runSession?.rivalAceCame === true && this.aceAtHeel?.sprite.visible ? this.npcSprites.get(this.aceAtHeel.hunterId) : undefined;
    const kept = [
      { x: (this.player.x + TILE_SIZE / 2 - view.x) * zoom, y: (this.player.y + this.player.height / 2 - view.y) * zoom, radius: KEPT_ROUND_THE_PLAYER_PX * zoom * round },
      ...open.map(({ x, y }) => ({ x: (x - view.x) * zoom, y: (y - view.y) * zoom, radius: (WAY_OUT_GLOW.width / 2) * zoom })),
    ];
    // The nearest three: more than that are never on one screen.
    kept.splice(1, kept.length, ...kept.slice(1).sort((a, b) => Math.hypot(a.x - kept[0].x, a.y - kept[0].y) - Math.hypot(b.x - kept[0].x, b.y - kept[0].y)).slice(0, 3));
    if (his?.visible) {
      kept.splice(1, kept.length, { x: (his.x + TILE_SIZE / 2 - view.x) * zoom, y: (his.y + his.height / 2 - view.y) * zoom, radius: KEPT_ROUND_HIM_PX * zoom }, ...kept.slice(1, 3));
    }
    this.colourDrain?.render(colourGone(this.raidEnding), kept, instruments);
  }

  private createWayOutLight(): Phaser.GameObjects.Image {
    ensureTexture(this, WAY_OUT_LIGHT_TEXTURE, () => {
      const { width, height } = WAY_OUT_GLOW;
      const data = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          data.set([0xff, 0xd8, 0x60, wayOutGlowAt(x, y)], (y * width + x) * 4);
        }
      }
      return { width, height, data };
    });
    // On the ground: over the tiles, under the ride and everybody on it.
    return this.add.image(0, 0, WAY_OUT_LIGHT_TEXTURE).setDepth(MARKER_BAND);
  }

  /**
   * What is left of the window a fled hunter stays blind for, or null when no
   * hunter is in it. On a raid alone it is the nearest hunter of the pack that
   * was fled from, and only while no other is after the player.
   */
  private hunterBlindMs(): number | null {
    const pack = this.hunterPackHere();
    if (!pack) {
      return isHunterSearching(this.hunterState) ? this.hunterState.searchRemainingMs ?? 0 : null;
    }
    if (pack.lead(this.currentTile)) {
      return null;
    }
    const blind = pack.hunters.find(
      (hunter) =>
        hunter.mode === 'stunned' &&
        Math.abs(hunter.position.x - this.currentTile.x) + Math.abs(hunter.position.y - this.currentTile.y) <= 24,
    );
    return blind ? blind.timerMs : null;
  }

  /** Whether the hunter on the player's trail has lost them for now: the flee window, or off the scent under a roof. */
  private hunterLostYou(): boolean {
    return isHunterSearching(this.hunterState) || (this.playerIsHidden() && isHunterOffTheScent(this.hunterState, this.currentTile));
  }

  /** Steps to the hunter who is after the player, or null with nobody after them. */
  private hunterStepsAfter(): number | null {
    return this.hunterState.defeated || this.hunterLostYou() ? null : this.hunterStepsAway();
  }

  /** Steps to the hunter, or null when it is not on this map. */
  private hunterStepsAway(): number | null {
    const pack = this.hunterPackHere();
    if (pack) {
      // The pack measures its own: the walk the hunter after you is taking.
      const lead = pack.lead(this.currentTile);
      if (!lead) {
        return null;
      }
      return lead.gap !== null
        ? lead.gap + 1
        : Math.abs(lead.position.x - this.currentTile.x) + Math.abs(lead.position.y - this.currentTile.y);
    }
    if (!this.isHunterOnCurrentMap() || !this.hunterState.position) {
      return null;
    }
    // The walk through the doors when it is in another place: a hunter on the
    // doorstep of the room the player is in is a step away, however far along
    // the grid the room happens to be laid.
    return stepsTowards(this.currentMap, this.currentTile, this.hunterState.position);
  }

  /**
   * GIOVANNI, when he keeps a patch of this map and is not beaten, and how
   * far off he is as the crow flies. Out or still to come out, because Oak's
   * radio warns of the patch before the man is in it.
   */
  private hardHunterHere(): { readonly hunter: PackHunter; readonly distance: number } | null {
    const pack = this.hunterPackHere();
    const here = this.currentTile;
    const hard = pack?.hunters
      .filter((hunter) => hunter.mode !== 'beaten' && isHardHunter(hunter.rivalId))
      .map((hunter) => ({ hunter, distance: Math.abs(hunter.position.x - here.x) + Math.abs(hunter.position.y - here.y) }))
      .sort((a, b) => a.distance - b.distance)[0];
    return hard ?? null;
  }

  /**
   * GIOVANNI's sting, once as he comes within `HARD_HUNTER_WARN_STEPS`,
   * whether or not he has seen the player: the world's warning of the one
   * hunter who does not go easy, with no box to stop them (an arrival never
   * does, `hunterWarning.ts`). Heard again once he has been
   * `HARD_HUNTER_REWARN_STEPS` off.
   */
  private warnOfHardHunter(): void {
    const hard = this.hardHunterHere();
    const out = hard !== null && isAbroad(hard.hunter);
    if (out && hard.distance <= HARD_HUNTER_WARN_STEPS && !this.hardHunterWarned) {
      this.hardHunterWarned = true;
      audioManager.play('hardHunterNear');
    } else if (!out || hard.distance > HARD_HUNTER_REWARN_STEPS) {
      this.hardHunterWarned = false;
    }
  }

  /**
   * Which way to go for a tile: straight at it, or on a map of several places
   * at the door the walk there goes through (`areaRoutes.ts`).
   */
  private headingTo(target: GridPosition): string {
    return directionTo(this.currentTile, wayTowards(this.currentMap, this.currentTile, target));
  }

  private destroyRunTimerHud(): void {
    this.raidHud?.destroy();
    this.raidHud = undefined;
    this.hunterGlow?.destroy();
    this.hunterGlow = undefined;
    this.dangerDark?.destroy();
    this.dangerDark = undefined;
    this.hunterEdges?.forEach((edge) => edge.destroy());
    this.hunterEdges = undefined;
    this.searchPanel?.destroy();
    this.searchPanel = undefined;
  }

  private bindControls(): void {
    if (!this.input.keyboard) {
      throw new Error('Keyboard input is not available.');
    }

    const cursors = this.input.keyboard.createCursorKeys();
    const wasdKeys = this.input.keyboard.addKeys('W,A,S,D') as Record<
      'W' | 'A' | 'S' | 'D',
      Phaser.Input.Keyboard.Key
    >;
    this.input.keyboard.addCapture([
      Phaser.Input.Keyboard.KeyCodes.SPACE,
      Phaser.Input.Keyboard.KeyCodes.ENTER,
      Phaser.Input.Keyboard.KeyCodes[RAID_KEY_LETTERS.party],
      Phaser.Input.Keyboard.KeyCodes[RAID_KEY_LETTERS.bag],
      Phaser.Input.Keyboard.KeyCodes[RAID_KEY_LETTERS.map],
    ]);
    // No K: it saved the free-roam game, and a raid saves itself (`saveGame`
    // returns at once while one is running), so it was a key captured and
    // swallowed for nothing (the navigation audit, 25 Nov 2026).
    this.input.keyboard.on?.(`keydown-${MUTE_KEY}`, () => audioManager.toggleMute());

    this.controls = {
      up: cursors.up,
      down: cursors.down,
      left: cursors.left,
      right: cursors.right,
      w: wasdKeys.W,
      a: wasdKeys.A,
      s: wasdKeys.S,
      d: wasdKeys.D,
      // The four letters the chip names are bound from the table it names them
      // from (`input/keyBindings.ts`), so a hint can never teach the wrong key.
      party: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[RAID_KEY_LETTERS.party]),
      bag: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[RAID_KEY_LETTERS.bag]),
      objectives: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[RAID_KEY_LETTERS.objectives]),
      map: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[RAID_KEY_LETTERS.map]),
      // Never captured: an overlay above the world must keep its own Escape.
      back: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC, false),
      look: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[RAID_KEY_LETTERS.look]),
      talk: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[ROOM_KEY_LETTERS.talk]),
      phrases: (['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'] as const).map((digit) =>
        this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes[digit]),
      ),
      ping: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[ROOM_KEY_LETTERS.ping]),
      // Never captured: an overlay above the world must keep its own shift.
      run: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT, false),
      interact: [
        this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER),
      ],
    };
    this.latchDirectionPresses();
    this.keyPresses.watch([
      ...this.directionKeys,
      ...this.controls.interact,
      this.controls.party,
      this.controls.bag,
      this.controls.objectives,
      this.controls.map,
      this.controls.back,
      // The pad's LOOK is a tap, down and up inside one frame when a frame is
      // slow, and the glance it buys was lost with it.
      this.controls.look,
      this.controls.talk,
      this.controls.ping,
      ...this.controls.phrases,
    ]);
  }

  private configureCamera(): void {
    // Following the player afresh, and in close on nothing.
    this.closeUp = undefined;
    this.ownLean = undefined;
    const area = this.currentArea();
    let zoom = CAMERA_ZOOM;
    if (area) {
      zoom = this.frameArea(area);
    } else {
      const worldWidth = this.currentMap.width * TILE_SIZE;
      const worldHeight = this.currentMap.height * TILE_SIZE;
      this.cameras.main.setBounds(0, 0, worldWidth, worldHeight);
    }
    this.cameras.main.setZoom(zoom);
    this.cameras.main.setRoundPixels(true);
    this.cameras.main.startFollow(this.player, true);
    this.screenCamera?.fit(zoom);
    // The whole map's figures and marks are on the scene's list; the camera
    // draws the ones it could show (`display/viewCulling.ts`).
    drawOnlyWhatCouldShow(this.cameras);
  }

  /**
   * The place of the map the player is in, on a map made of several - the
   * outdoors, or the inside of a building - and null on a map that is one.
   */
  private currentArea(): PlacedArea | null {
    const areas = this.currentMap.areas;
    if (!areas) {
      return null;
    }
    return placedAreaAt(areas, this.currentTile) ?? areas[0];
  }

  /**
   * Frames one place of a map made of several: the camera keeps to it, a room
   * smaller than the screen stands still in the middle of it the way a FireRed
   * room does (and the way the base's rooms already do), and everything outside
   * it is dark - the places are laid side by side in one grid, and the house
   * next door must never show through the gap. A small room is drawn twice over
   * (`display/roomZoom.ts`): answers how many times this one is.
   */
  private frameArea(area: PlacedArea): number {
    const camera = this.cameras.main;
    const outdoors = area.kind === 'outdoors';
    const size = { width: area.rect.width * TILE_SIZE, height: area.rect.height * TILE_SIZE };
    const zoom = outdoors ? CAMERA_ZOOM : CAMERA_ZOOM * roomZoom(size, this.scale);
    const view = { width: this.scale.width / zoom, height: this.scale.height / zoom };
    const { bounds, slabs } = areaFrame(area.rect, view, outdoors, zoom > CAMERA_ZOOM ? TILE_SIZE : 0);
    camera.setBackgroundColor(0x000000);
    camera.setBounds(bounds.x, bounds.y, bounds.width, bounds.height);
    // Four slabs of dark round the place, each reaching a screen past it, so
    // nothing of the grid beyond it is drawn whatever the camera does.
    this.areaDark.forEach((slab) => slab.destroy());
    this.areaDark = slabs.map((slab) =>
      this.add
        .rectangle(slab.x, slab.y, slab.width, slab.height, 0x000000, 1)
        .setOrigin(0, 0)
        .setDepth(AREA_DARK_DEPTH),
    );
    return zoom;
  }

  /** The corner of the world the screen's own corner is over, and how many times over the world is drawn. */
  private viewNow(): ViewCorner & { readonly zoom: number } {
    const camera = this.cameras.main;
    return { ...viewCorner(camera), zoom: camera.zoom ?? 1 };
  }

  /** A point of the world, where it is on the screen. */
  private onTheGlass(x: number, y: number): { readonly x: number; readonly y: number } {
    const { left, top, zoom } = this.viewNow();
    return { x: Math.round((x - left) * zoom), y: Math.round((y - top) * zoom) };
  }

  /**
   * Goes through a doorway, if the player is standing at one and pressing into
   * it: a building's door from the tile in front of it, or the edge of a room
   * from its mat. It is FireRed's rule for a door mat, and on a player's map it
   * is how every way through is gone through (`mapAreas.ts`). Somebody standing
   * on the far side is a wall like anyone else - unless it is the hunter, and
   * walking into the hunter, through a door or not, is being caught.
   */
  private tryPushThrough(facing: Direction): boolean {
    const warp = getWarpAt(this.currentMap, this.currentTile, 'push', facing);
    if (!warp) {
      return false;
    }
    // A hunter standing just through the door is walked into, as one standing
    // beside the player is (`tryWalkIntoHunter`): the price is the fight, never
    // a door that will not open. A pack hunter parked on the landing outside
    // Ember Isle's lava tube shut the player in it for the rest of the raid
    // (the later-missions hunt, 7 Dec 2026).
    const pack = this.hunterPackHere();
    if (pack) {
      const packHunter = pack.hunterAt(warp.destination);
      if (packHunter) {
        this.facing = facing;
        this.catchByPack(pack, packHunter);
        return true;
      }
    }
    const hunter = this.isHunterOnCurrentMap() ? this.hunterState.position : undefined;
    if (hunter && hunter.x === warp.destination.x && hunter.y === warp.destination.y) {
      this.facing = facing;
      this.catchPlayer(hunter);
      return true;
    }
    if (this.isBlocked(warp.destination)) {
      return false;
    }
    this.facing = facing;
    this.pushingAgainst = null;
    this.warp(warp);
    return true;
  }

  /**
   * A direction counts if its key is down, or went down in the events this frame
   * processed - see `PressLatch` for the tap that was otherwise never seen.
   */
  private readInput(): GridInputState {
    const frame = this.currentFrame();
    const held = (key: Phaser.Input.Keyboard.Key): boolean => this.spentPresses.isFreshlyDown(key);
    const tapped = (direction: Direction): boolean =>
      this.directionPresses.wasPressedOn(direction, frame);
    return {
      up: held(this.controls.up) || held(this.controls.w) || tapped('up'),
      down: held(this.controls.down) || held(this.controls.s) || tapped('down'),
      left: held(this.controls.left) || held(this.controls.a) || tapped('left'),
      right: held(this.controls.right) || held(this.controls.d) || tapped('right'),
    };
  }

  private get directionKeys(): readonly Phaser.Input.Keyboard.Key[] {
    const { up, down, left, right, w, a, s, d } = this.controls;
    return [up, down, left, right, w, a, s, d];
  }

  private currentFrame(): number {
    return this.game.loop.frame;
  }

  private latchDirectionPresses(): void {
    const keys: Record<Direction, readonly Phaser.Input.Keyboard.Key[]> = {
      up: [this.controls.up, this.controls.w],
      down: [this.controls.down, this.controls.s],
      left: [this.controls.left, this.controls.a],
      right: [this.controls.right, this.controls.d],
    };
    for (const direction of Object.keys(keys) as Direction[]) {
      for (const key of keys[direction]) {
        key.on('down', () => {
          this.directionPresses.press(direction, this.currentFrame());
          // A key mid-step is dropped for walking, and still calls a tapped walk off.
          this.callOffTappedWalk();
        });
      }
    }
    this.controls.back.on('down', () => this.callOffTappedWalk());
    this.controls.interact.forEach((key) => key.on('down', () => this.notePress()));
  }

  /** SPACE went down, or a box was tapped on: the time of it, for `pressOnRide` to tell a press of its own from the end of a run. */
  private notePress(): void {
    this.pressedBeforeMs = this.pressedAtMs;
    this.pressedAtMs = this.time.now;
  }

  private isInteractionPressed(): boolean {
    return this.controls.interact.some((key) => this.keyPresses.justPressed(key));
  }

  /**
   * Every dialogue advances on the interact keys or a click, and on nothing else.
   * A challenge the player did not open - the hunter's capture, a trainer's line
   * of sight - used to advance on a direction key too, because trying to walk away
   * is what a player does when something they did not ask for lands in front of
   * them, and a key that does nothing reads as the game having frozen. But an arrow
   * then did two jobs, and Oak's radio, a sign or a person did not answer it (the
   * navigation audit, 25 Nov 2026: arrows only move). So a direction key under any
   * line answers by naming the key that reads on (`DialogBox.nudge`).
   */
  private isDialogAdvancePressed(): boolean {
    const clicked = this.boxClicked;
    this.boxClicked = false;
    if (this.isInteractionPressed() || clicked) {
      return true;
    }
    if (this.directionKeys.some((key) => this.keyPresses.justPressed(key))) {
      this.dialogBox.nudge();
    }
    return false;
  }

  private handleDialogInput(): void {
    // ESC is past everything still to be said, as it is at base, where every
    // talk with more to come says [ESC] SKIP: a friend who learnt it there
    // pressed it on the first raid's briefing and nothing happened (persona
    // playtest, 23 Nov 2026). What waits on the box - a trainer's fight, the
    // hunter's - waits on its closing, not on its last line, so it still starts.
    if (this.keyPresses.justPressed(this.controls.back)) {
      this.spentPresses.spendHeld(this.directionKeys);
      audioManager.play('textAdvance');
      this.dialogBox.dismiss();
      this.seatDialog([]);
      return;
    }
    if (!this.isDialogAdvancePressed()) {
      return;
    }

    // The press that answers a dialogue is spent on answering it: a direction
    // key still held when the box closes must not also walk a tile.
    this.spentPresses.spendHeld(this.directionKeys);

    this.snorlax?.straightUp();
    if (this.dialogBox.isCurrentMessageComplete) {
      audioManager.play('textAdvance');
      this.dialogBox.advance();
      if (!this.dialogBox.visible) {
        // Back to the bottom, where every line the player asks for is said.
        this.seatDialog([]);
      }
      return;
    }

    this.dialogBox.skip();
  }

  /**
   * Whether the box up is words and nothing more: no beat, cast, question or
   * warp waits on it, and closing it starts nothing (`handleRunResolutionComplete`
   * starts each thing this names). Only under such a box do PACK, TEAM and MAP
   * answer (`openPastTheBox`).
   */
  private boxIsOnlyWords(): boolean {
    return (
      this.dialogBox?.visible === true &&
      !this.cutscene &&
      !this.fishing &&
      !this.trainerPrompt &&
      !this.wireless &&
      !this.mapScreen &&
      !this.isWarping &&
      !this.pendingResultScreen &&
      !this.pendingHubTransition &&
      this.pendingTrainerBattle === undefined &&
      this.pendingWildBattle === undefined &&
      this.pendingGiftNickname === undefined &&
      this.pendingRaceAsk === undefined &&
      !this.pendingRacePurse
    );
  }

  /**
   * PACK, TEAM or MAP pressed under a box that is only words takes the box
   * down, as BACK does, and opens what it names. Oak's "CHARMANDER's hurt! PACK
   * has a POTION." greyed out the very PACK it named, so a newcomer's first tap
   * on it did nothing until OK had closed the box (the first-hour tester, 7 Dec
   * 2026). Under a box something waits on, the press would start the fight or
   * the walk home rather than open anything, so there the keys stay dead.
   */
  private openPastTheBox(): boolean {
    if (!this.boxIsOnlyWords()) {
      return false;
    }
    const pressed = (['bag', 'party', 'map'] as const).find((key) => this.keyPresses.justPressed(this.controls[key]));
    if (pressed === undefined) {
      return false;
    }
    this.spentPresses.spendHeld(this.directionKeys);
    this.dialogBox.dismiss();
    this.seatDialog([]);
    this.learnKey(pressed);
    if (pressed === 'bag') {
      this.openBag();
    } else if (pressed === 'party') {
      this.openParty();
    } else if (this.targetTile) {
      // Opened at the end of the step, as M pressed mid-step is.
      this.mapDue = true;
    } else {
      this.openMap();
    }
    return true;
  }

  /**
   * Raises a dialogue the player did not ask for, seated clear of who it is about.
   *
   * @param about Tiles of the people the line is about. The box is seated clear
   * of them by `placeDialog` - the hunter's arrival used to be announced by a
   * box drawn over the hunter.
   */
  private interrupt(lines: readonly WorldLine[], about: readonly GridPosition[] = this.pidgeySpokenOf(lines)): void {
    // Whatever landed in front of the player takes the box the cast was using,
    // and the cast with it: a line that arrives unasked is read, not fished past.
    this.stopFishing();
    this.seatDialog(about);
    this.raised = lines;
    this.dialogBox.showMessages(
      lines.map(wordsOf),
      (index) => {
        const line = lines[index];
        const said = typeof line === 'string' ? undefined : line;
        this.putOnTheCall(said?.caller);
        if (said?.obtained) {
          audioManager.play('itemObtained');
          this.dialogBox.hold(OBTAINED_HOLD_MS);
        }
        if (said?.gives) {
          this.stampTheMission(said.gives);
        }
      },
    );
  }

  /**
   * Puts whoever says this line on the caller's plate over the box, or takes
   * the plate down for a line that is nobody's call. Put through to somebody
   * new, the plate rings with Oak's own ring (`objectives/oakRings.ts`).
   */
  private putOnTheCall(caller: CharacterDesignId | undefined): void {
    if (caller === undefined) {
      this.callerPlate?.hide();
      return;
    }
    // Just under the box, so it stands up out of it and never covers a word.
    this.callerPlate ??= new CallerPlate(this, this.dialogBox.depth - 1, this.reducedMotion);
    if (this.callerPlate.show(caller, this.callerSeat())) {
      audioManager.play('oakRings');
    }
  }

  /** The box the caller's plate stands on, as it is seated now. */
  private callerSeat(): { readonly x: number; readonly y: number; readonly height: number; readonly raised: boolean } {
    return { ...speechGround(this.scale, this.dialogBox), raised: this.dialogRaised };
  }

  /**
   * A mission given out here: its ribbon comes down on the screen with a thump
   * as the line that gives it goes up, as the harbour stamps one a keeper
   * gives there (`BaseScene.stampTheMission`), and goes on its own. The raid
   * is not held for it: the player reads on, or walks, under it.
   */
  private stampTheMission(mission: MissionTitle & { readonly icon: string }): void {
    this.missionStamp?.destroy();
    this.missionStamp = new MissionStamp(
      this,
      mission,
      () => {
        audioManager.play('missionGiven');
        if (!this.reducedMotion) {
          this.cameras.main.shake(MISSION_STAMP_SHAKE_MS, MISSION_STAMP_SHAKE_PX / this.scale.height);
        }
      },
      () => {
        this.missionStamp = null;
      },
      this.reducedMotion,
      [...(this.raidHud?.instruments ?? [])],
    );
  }

  /** A frame of the call's plate, which goes with the box it stands on, and of a mission's stamp. */
  private tendCall(deltaMs: number): void {
    this.missionStamp?.update(deltaMs);
    const plate = this.callerPlate;
    const caller = plate?.current();
    if (!plate || caller === undefined) {
      return;
    }
    if (!this.dialogBox?.visible) {
      plate.hide();
      return;
    }
    plate.show(caller, this.callerSeat());
    plate.update(deltaMs);
  }

  /**
   * The PIDGEY these lines send the player to, for the box to be seated clear of:
   * "There's a PIDGEY! Face it, press SPACE!" was typed over the bottom half of
   * the one it meant (MISSION 1's first pictures, 22 Dec 2026).
   */
  private pidgeySpokenOf(lines: readonly WorldLine[]): readonly GridPosition[] {
    const pidgey = lines.some(sendsThemToAPidgey) ? this.catchComesNext() : undefined;
    return pidgey ? [pidgey.position] : [];
  }

  /**
   * Seated against the camera's own scroll and not its `worldView`, which is only
   * brought up to date as it is drawn: a raid lands, and the world comes back from
   * a fight, with something to say before its first frame.
   */
  private seatDialog(about: readonly GridPosition[]): void {
    this.speaking?.with(about);
    if (about.length === 0 && !this.dialogRaised) {
      return;
    }
    const view = this.viewNow();
    const box = speechBox(this.scale);
    const seat = placeDialog({
      viewHeight: this.scale.height,
      box,
      margin: box.margin,
      // Clear of SETTINGS and HELP where they stand over the game's corner.
      top: topRightCornerReserved() + 1,
      about: about.map((tile) => worldRectOnScreen(figureRect(tile), view, view.zoom)),
    });
    this.dialogBox.setY(seat.y);
    this.dialogRaised = seat.edge === 'top';
  }

  /** What a finger or a mouse on the raid's canvas does: reads on, answers the landing, or walks. */
  private listenForTaps(): void {
    // A click moves a box on as the key does. A question's answers take their own.
    const clicked = (pointer: Phaser.Input.Pointer, over: readonly Phaser.GameObjects.GameObject[]): void => {
      const reading = this.dialogBox.visible || this.wireless !== undefined;
      this.boxClicked = reading && over.length === 0;
      if (this.boxClicked) {
        this.notePress();
      }
      // An answer's own tap is its question's, and the question may be gone by now.
      if (reading || over.length > 0) {
        this.tapRun.spend({ x: pointer.x, y: pointer.y, atMs: this.time.now });
      }
      // A mouse clicked into the window is not a try at the landing.
      this.moment?.hurry();
      if (this.arrival) {
        const thumb = pointer.wasTouch === true || touchPlay();
        this.arrival[thumb ? 'tapped' : 'hurried'] = true;
      }
    };
    // Nor is any key but its own: it is somebody who would sooner be there.
    const hurried = (event: KeyboardEvent): void => {
      if (!isSkipKey(event)) {
        return;
      }
      this.moment?.hurry();
      if (this.arrival) {
        this.arrival.hurried = true;
      }
    };
    this.input.keyboard?.on?.('keydown', hurried);
    this.events?.once?.(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off?.('keydown', hurried));
    this.input.on?.('pointerdown', clicked);
    this.events?.once?.(Phaser.Scenes.Events.SHUTDOWN, () => this.input.off?.('pointerdown', clicked));
    // A tap on a thing walks up to it, as THE RAID ARENA's hall does; a finger on the ground walks there.
    const tapped = (pointer: Phaser.Input.Pointer, over: readonly Phaser.GameObjects.GameObject[]): void => {
      if (over.length === 0 && !this.tapRun.goesOn({ x: pointer.x, y: pointer.y, atMs: this.time.now })) {
        // Through the camera that draws the world: a pointer's own world point
        // is only brought up to date where something interactive was hit-tested.
        const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        this.walkToTapped(
          { x: Math.floor(world.x / TILE_SIZE), y: Math.floor(world.y / TILE_SIZE) },
          pointer.wasTouch === true || touchPlay(),
          { x: pointer.x, y: pointer.y },
        );
      }
    };
    this.input.on?.('pointerdown', tapped);
    this.events?.once?.(Phaser.Scenes.Events.SHUTDOWN, () => this.input.off?.('pointerdown', tapped));
  }

  /**
   * Whether a tap may start a walk now: the raid is the player's, with nothing
   * on screen to read or answer and nothing about to happen to them.
   */
  private mayTakeATap(): boolean {
    return (
      !this.arrival &&
      !this.search &&
      this.wireless === undefined &&
      !this.dialogBox.visible &&
      !this.trainerPrompt &&
      !this.cutscene &&
      !this.fishing &&
      !this.isWarping &&
      !this.pendingHubTransition &&
      this.pendingTrainerBattle === undefined &&
      this.pendingWildBattle === undefined
    );
  }

  /** Whether OK would answer something on this tile: a piece lying there, a landmark, a person, a trainer, a lever. */
  private answersATap(tile: GridPosition): boolean {
    const on = (at: GridPosition): boolean => at.x === tile.x && at.y === tile.y;
    return (
      this.lootForCurrentMap().some((loot) => on(loot.position) && !this.collectedLootIds.has(loot.id)) ||
      this.poisHere().some((poi) => on(poi.position) && !isLandmarkWorked(poi.id, this.completedContracts)) ||
      this.entitiesHolding(tile).length > 0 ||
      this.trainerStoodOn(tile) !== undefined ||
      this.soreLoserOn(tile) ||
      this.theirsToWalkRound(tile) ||
      switchAt(this.switchesHere(), tile)?.kind === 'lever' ||
      this.atEmptyCounter(tile) ||
      (this.raceHere() !== null && this.racerStandsOn(tile))
    );
  }

  /** Whether this tile is the front of a Center's counter nobody is behind (`emptyCounters.ts`). */
  private atEmptyCounter(tile: GridPosition): boolean {
    return this.currentMap.emptyCounters?.some((at) => at.x === tile.x && at.y === tile.y) === true;
  }

  /** The front of the empty counter a tap over it is meant for: a finger goes for where JOY would be stood. */
  private counterTapped(tile: GridPosition): GridPosition | undefined {
    return this.currentMap.emptyCounters?.find((at) => at.x === tile.x && tile.y <= at.y && tile.y >= at.y - BEHIND_COUNTER_ROWS);
  }

  /**
   * A tap in the raid. On a thing: walk up beside it, face it and do what OK
   * does there, as THE RAID ARENA's hall walks up to what it is tapped on - a
   * player who learned to tap in the hall was ignored in the raid (the
   * missions tester's phone pass, 6 Dec 2026). On the ground, by a finger:
   * walk there the shortest way round, or up to it if it is solid - tapping
   * where to go was a phone player's very first move, and it did nothing (the
   * launch morning, 11 Dec 2026). A ring lands where the walk is going; a spot
   * nobody can get to gets a red cross and the refusal, and nobody moves. A
   * mouse on the ground does nothing: the keys walk, and a click into the
   * window must not set anybody off.
   */
  private walkToTapped(tapped: GridPosition, byTouch: boolean, screen: { readonly x: number; readonly y: number }): void {
    const tile = this.counterTapped(tapped) ?? tapped;
    // The clock and the compass are read, not walked to: a tap on them is not
    // a tap on the ground drawn under them (`RaidHud.holds`).
    if (this.raidHud?.holds(screen)) {
      return;
    }
    // Oak's face is tapped to hear him, as his key is, and his line to put it away.
    if (this.oakCall?.holds(screen)) {
      this.answerOaksRing();
      return;
    }
    // An open search says WALK AWAY TO LEAVE, and the pad's arrow does: so
    // does a finger anywhere but on the panel, whose rows are its own to answer.
    if (this.search && byTouch && this.searchAnswersPointer() && !this.onSearchPanel(screen)) {
      this.closeSearch();
      // Walked away from: not opened again under a player whose step is refused.
      this.searchShutAt = { ...this.currentTile };
    }
    if (!this.mayTakeATap()) {
      return;
    }
    const answers = this.answersATap(tile);
    if (!answers && !byTouch) {
      return;
    }
    // Mid-step, the walk is planned from where the step is going.
    const from = this.targetTile ?? this.currentTile;
    // A way through is tapped on its picture, and gone through from the tile in front of it, or on it.
    const way = answers ? undefined : this.wayThroughDrawnAt(tile);
    const goal = way?.source ?? tile;
    const walk = this.planTappedWalk(from, goal, answers);
    this.walkMarker ??= new WalkMarker(this, this.reducedMotion);
    if (!walk) {
      this.tappedWalk = null;
      audioManager.play('denied');
      this.walkMarker.refuse(tile);
      return;
    }
    this.tappedWalk = { ...walk, answers, through: way?.toward ?? null, at: from, replannedFrom: null };
    this.walkMarker.headFor(tile);
  }

  /**
   * The doorway pressed into whose picture this tile is part of: a room's mat,
   * a staircase, a door. A mat is stood on, so a walk onto it ended facing
   * nothing and went nowhere: tapped again and again in MILLBROOK's POKéMON
   * CENTER with the clock running, it let nobody out (the new-phone testers,
   * 22 Dec 2026). Of a wide one, the tile of it tapped, or its own.
   */
  private wayThroughDrawnAt(tile: GridPosition): MapWarp | undefined {
    const drawn = this.currentMap.warps.filter(
      ({ activation, art }) =>
        activation === 'push' &&
        art !== undefined &&
        tile.x >= art.x && tile.x < art.x + art.width && tile.y >= art.y && tile.y < art.y + art.height,
    );
    return drawn.find(({ source }) => source.x === tile.x && source.y === tile.y) ?? drawn.find(({ secondary }) => !secondary);
  }

  /** Whether a point on the screen is on the search panel while it is up. */
  private onSearchPanel(screen: { readonly x: number; readonly y: number }): boolean {
    const panel = this.searchPanel?.occupied;
    return (
      panel !== null &&
      panel !== undefined &&
      screen.x >= panel.x &&
      screen.x < panel.x + panel.width &&
      screen.y >= panel.y &&
      screen.y < panel.y + panel.height
    );
  }

  private planTappedWalk(from: GridPosition, tile: GridPosition, answers: boolean): TapWalk | null {
    const blocked = (at: GridPosition): boolean => this.isBlocked(at);
    return answers ? planTapWalk(from, tile, this.bounds, blocked) : planGroundWalk(from, tile, this.bounds, blocked);
  }

  /** A tapped walk stops where it is: a key, a box, a fight or the hunter took the player's attention. */
  private callOffTappedWalk(): void {
    this.tappedWalk = null;
    this.walkMarker?.clear();
  }

  /**
   * OK with nothing in front of the player goes to the nearest thing that is
   * plainly beside them, as a finger on it would (`world/besideYou.ts`). Not one
   * that is hidden, which would give it away, in somebody's hands, or under a
   * guard, who is walked up to on purpose.
   */
  private goToWhatIsBeside(): boolean {
    if (!this.isLootAvailable()) {
      return false;
    }
    const guarded = new Set(this.guardsHere().map((guard) => guard.guards.poiId));
    const lying = this.lootForCurrentMap().filter(
      (loot) => !loot.hidden && !this.collectedLootIds.has(loot.id) && !this.isStillHeld(loot),
    );
    const caches = this.poisHere().filter(
      (poi) =>
        !guarded.has(poi.id) &&
        !isLandmarkWorked(poi.id, this.completedContracts) &&
        (!this.activatedPoiIds.has(poi.id) || this.piecesLeftIn(poi) > 0),
    );
    const walk = walkToWhatIsBeside(
      this.currentTile,
      [...caches, ...lying].map((thing) => thing.position),
      this.bounds,
      (tile) => this.isBlocked(tile),
    );
    if (!walk) {
      return false;
    }
    this.tappedWalk = { ...walk, answers: true, through: null, at: { ...this.currentTile }, replannedFrom: null };
    this.walkMarker ??= new WalkMarker(this, this.reducedMotion);
    this.walkMarker.headFor(walk.target);
    return true;
  }

  /**
   * The input a tapped walk gives this frame: its next step, while no key is
   * down - any key calls it off and is answered instead. Once there, it faces
   * the thing and does what OK would, or stands on the ground tapped - or, at a
   * door or a mat it was tapped on, goes through it - and the frame is spent (null).
   */
  private followTappedWalk(input: GridInputState): GridInputState | null {
    let walk = this.tappedWalk;
    if (!walk) {
      return input;
    }
    if (input.up || input.down || input.left || input.right) {
      this.callOffTappedWalk();
      return input;
    }
    if (walk.at.x !== this.currentTile.x || walk.at.y !== this.currentTile.y) {
      // The ground carried the player on - ice, a roll - or a step was turned
      // aside: the rest is planned again from here, once a tile.
      const stuck = walk.replannedFrom?.x === this.currentTile.x && walk.replannedFrom?.y === this.currentTile.y;
      const again = stuck ? null : this.planTappedWalk(this.currentTile, walk.target, walk.answers);
      if (!again) {
        this.callOffTappedWalk();
        return input;
      }
      walk = { ...again, answers: walk.answers, through: walk.through, at: { ...this.currentTile }, replannedFrom: { ...this.currentTile } };
      this.tappedWalk = walk;
    }
    const step = walk.steps.shift();
    if (step) {
      const next = nextTileFromDirection(this.currentTile, step);
      // A step refused on the way - somebody walked into it - ends the walk where it is.
      if (this.isBlocked(next)) {
        this.callOffTappedWalk();
        return input;
      }
      walk.at = next;
      return { up: step === 'up', down: step === 'down', left: step === 'left', right: step === 'right' };
    }
    this.tappedWalk = null;
    if (walk.facing) {
      this.facing = walk.facing;
      this.showIdlePose();
    }
    if (walk.answers) {
      this.walkMarker?.clear();
      this.tryInteract(true);
      return null;
    }
    this.walkMarker?.arrive();
    // A door, a staircase or a mat tapped on is gone through, as the key into it would.
    const toward = walk.through ?? walk.facing;
    if (toward && getWarpAt(this.currentMap, this.currentTile, 'push', toward)) {
      this.tryPushThrough(toward);
    }
    return null;
  }

  /**
   * OK, pressed standing about: whatever is in front of the player, but not
   * somebody whose words they have only just put away from this very place
   * (`input/pressedAgain.ts`). People and signs alone: a line cast again, or a
   * find with no room for it tried again, is a press that is meant.
   */
  private pressOk(): void {
    if (this.planetHat?.reachedFor(this.currentTile)) {
      return;
    }
    const { x, y } = this.currentTile;
    const spot = `${this.currentMap.id}:${x},${y}:${this.facing}`;
    if (this.sameWords.isFor(spot, this.time.now)) {
      return;
    }
    const spokenTo = this.entitiesHolding(nextTileFromDirection(this.currentTile, this.facing)).some(
      (entity) => entity.kind === 'npc' || entity.kind === 'sign',
    );
    this.tryInteract();
    if (spokenTo && this.dialogBox.visible && !this.trainerPrompt) {
      this.sameWords.answered(spot);
    } else {
      this.sameWords.forget();
    }
  }

  /**
   * SPACE, on whatever the player faces. `tapped` is a finger's walk up to a
   * thing instead, which is for that thing and never for a ride home beside it:
   * somebody tapped may have walked off by the time the player is there.
   */
  private tryInteract(tapped = false): void {
    // His MANKEY has the thing up over its head. Pressed for, it is thrown there and then.
    if (this.hisMankey?.gives === false) {
      this.hisMankey.hurry();
      return;
    }
    // Within a guard's reach the interact key is answered by the guard, whatever
    // it was pressed at: a player back beside it from a fight they ran from
    // faces the landmark it guards, and the landmark is had by beating it.
    if (this.tryGuardCharge()) {
      return;
    }
    const targetTile = nextTileFromDirection(this.currentTile, this.facing);
    const warp = getWarpAt(this.currentMap, targetTile, 'interact');
    if (warp) {
      this.warp(warp);
      return;
    }
    // A boat off a jetty, before the water it lies in is fished.
    if (this.tryBoard(this.facing, true)) {
      return;
    }
    if (this.tryRideLift(this.facing, true)) {
      return;
    }

    const picked = this.tryCollectLootAt(targetTile);
    if (picked !== null) {
      if (picked.length > 0) {
        this.sayWhatWasFound(picked);
      }
      return;
    }
    const worked = this.tryActivatePoiAt(targetTile);
    if (worked !== null) {
      if (worked.length > 0) {
        this.dialogBox.showMessages([...worked]);
      }
      return;
    }
    const opened = this.tryFieldMoveAt(targetTile);
    if (opened !== null) {
      this.dialogBox.showMessages([...opened]);
      return;
    }
    const unbarred = this.tryOpenBarredExitAt(targetTile);
    if (unbarred !== null) {
      if (unbarred.length > 0) {
        this.dialogBox.showMessages([...unbarred]);
      }
      return;
    }
    const lever = switchAt(this.switchesHere(), targetTile);
    if (lever?.kind === 'lever') {
      if (!this.switchThrown(lever)) {
        // A lever that runs a lift is the generator that powers it, and says so.
        const powers = (this.currentMap.lifts ?? []).some((lift) => lift.id === lever.opens);
        this.dialogBox.showMessages(powers ? [...LIFT_RUNNING_LINES] : [...LEVER_LINES]);
        this.throwSwitch(lever);
      }
      return;
    }

    const entity = this.currentMap.entities.find((candidate) =>
      this.entityHolds(candidate, targetTile),
    );
    const trainer = this.trainerStoodOn(targetTile);
    if (this.theirsToWalkRound(targetTile)) {
      if (this.planetFishing) {
        // A tap on the shoulder, and they need no words for it. The box is left where it is.
        if (this.runSession) {
          this.runSession.planetSeen = true;
        }
        this.planetFishing.startle();
        return;
      }
      if (this.planetCrows) {
        const said = this.planetCrows.answer();
        if (said.length > 0) {
          this.dialogBox.showMessages([...said]);
        }
        return;
      }
      this.dialogBox.showMessages([...(this.planetBounce?.says ?? this.planetHat?.says ?? (this.runSession?.planetSeen ? HOLE_AFTER : HOLE_SAYS))]);
      return;
    }
    const hut = this.hutHere();
    if (this.hermitHut && hut && hutTiles(hut.position).some((tile) => tile.x === targetTile.x && tile.y === targetTile.y)) {
      this.dialogBox.showMessages([...this.hermitHut.says]);
      return;
    }
    if (entity?.kind === 'sign' && entity.dialogLines[0] === HONESTY_BOX && this.bounceHere() && this.runSession?.planetSeen) {
      this.dialogBox.showMessages([HONESTY_BOX, HONESTY_NOTE]);
      return;
    }
    if (this.soreLoserOn(targetTile)) {
      // He has said it. He says it again, into the ground.
      const holder = this.lostToThePlayer()?.heldBy;
      if (holder) {
        this.dialogBox.showMessages([stillSays(holder)]);
      }
      return;
    }
    const race = this.raceHere();
    if (!entity && !trainer && race && this.racerStandsOn(targetTile)) {
      if (race.race.phase === 'over') {
        this.talkToRacerAfter(race.course, race.race);
      } else if (race.race.phase === 'running') {
        this.faceFigure(RACER_FIGURE_ID, OPPOSITE_DIRECTION[this.facing]);
        this.dialogBox.showMessage(`${race.course.racer.name}: Over the line first, then talk!`);
      } else if (race.race.phase === 'lining-up') {
        this.faceFigure(RACER_FIGURE_ID, OPPOSITE_DIRECTION[this.facing]);
        this.askCallItOff(race.course);
      }
      return;
    }
    if (!entity && !trainer) {
      // Facing nobody, SPACE searches a pile or an opened cache the player
      // stands on, even one just walked away from by a step that was refused.
      if (this.openSearchUnderfoot(true)) {
        return;
      }
      // And takes a piece lying there on its own (`lootUnderfoot`).
      const underfoot = this.lootUnderfoot() ? this.tryCollectLootAt(this.currentTile) : null;
      if (underfoot !== null) {
        if (underfoot.length > 0) {
          this.sayWhatWasFound(underfoot);
        }
        return;
      }
      if (this.atEmptyCounter(targetTile)) {
        this.dialogBox.showMessage(EMPTY_COUNTER_LINE);
        return;
      }
      const ride = tapped ? undefined : this.rideInReach(targetTile);
      if (ride) {
        this.pressOnRide(ride);
        return;
      }
      // Nor is anything in front: the thing at their corner, or a step off, is what they mean.
      if (!tapped && !isFishingWater(this.currentMap, targetTile) && this.goToWhatIsBeside()) {
        return;
      }
      // Nothing at all is there, and nobody is after them: it is their partner who answers.
      if (!tapped && !isFishingWater(this.currentMap, targetTile) && this.raidEnding === 0 && this.hunterStepsAfter() === null) {
        this.partner?.showOff();
        return;
      }
      this.tryFishAt(targetTile);
      return;
    }

    if (trainer) {
      this.faceFigure(trainer.trainer.id, OPPOSITE_DIRECTION[this.facing]);
      this.faceFigure(alongsideId(trainer.trainer.id), OPPOSITE_DIRECTION[this.facing]);
      this.askForTrainerChallenge(trainer);
      return;
    }

    // Whoever is stood there is who answers.
    this.speaking?.with([targetTile]);
    if (entity?.kind === 'npc') {
      this.faceFigure(entity.id, OPPOSITE_DIRECTION[this.facing]);
    }
    const judged = entity !== undefined && race !== null && race.course.judge.at.x === entity.position.x && race.course.judge.at.y === entity.position.y;
    if (judged && race && race.race.phase === 'over') {
      this.talkToJudge(race.course, race.race);
      return;
    }
    const raceOffered = entity ? this.courseOfPerson(entity) : undefined;
    if (raceOffered && !this.runSession?.race) {
      this.offerRace(raceOffered);
      return;
    }

    // A Pokemon spoken to cries as its line goes up, as one stood in FireRed's
    // world does - fought or not, it is the same Pokemon saying the same thing.
    // A sleeper says nothing and is not woken by being spoken to: only what
    // its secret waits for wakes it (`Secret.shutLines`).
    if (entity?.pokemon && this.isAsleep(entity)) {
      if (this.isSnorlaxAsleep(entity)) {
        this.snorlax?.prodded();
      }
      this.dialogBox.showMessages([...(secretById(entity.secret!)?.shutLines ?? [])]);
      return;
    }
    const cryOf = entity?.pokemon ? getSpeciesById(entity.pokemon)?.dexId : undefined;
    // What wakes a secret's Pokemon is heard before it cries: the flute.
    const wakes = entity?.pokemon ? this.openSecret(entity.secret) : undefined;
    const sound = wakes ? secretById(wakes.id)?.foundSound : undefined;
    if (sound) {
      audioManager.play(sound);
    }
    // SNORLAX has to be woken before there is a cry to hear.
    if (entity && wakes && this.snorlax && this.isSnorlaxAsleep(entity)) {
      this.playToSnorlax(entity, cryOf);
    } else if (cryOf !== undefined) {
      audioManager.play('cry', { species: cryOf });
    }

    if (entity?.berry) {
      const said = this.pickBerry(entity, entity.berry);
      if (said.length > 0) {
        this.dialogBox.showMessages([...said]);
      }
      return;
    }
    // FireRed's rock barrier is scenery: facing it says nothing. A door with
    // a lock in it is a door: faced, it asks for its card.
    if (entity?.barrier) {
      const lock = this.switchesHere().find(
        (candidate) => candidate.kind === 'key' && candidate.opens === entity.barrier!.id,
      );
      if (lock && !this.switchThrown(lock)) {
        this.turnKeyIn(lock, targetTile);
      }
      return;
    }
    if (entity?.boulder) {
      this.dialogBox.showMessages([
        ...(this.boulderIsSeated(entity)
          ? SEATED_BOULDER_LINES
          : fieldMoveLines('strength', fieldMoveUser(this.party.pokemon, 'strength'))),
      ]);
      return;
    }

    const firstCatch = entity !== undefined && this.firstCatchFigure()?.id === entity.id;
    // Out for a PIDGEY, that is who there is to fight: anybody else only says who they are.
    if (entity?.pokemon && (firstCatch || (entity.wildLevel !== undefined && !this.outForAPidgey()))) {
      this.meetPokemon(entity, entity.pokemon, entity.wildLevel ?? FIRST_CATCH_LEVEL, firstCatch);
      return;
    }

    // A secret's bell rope calls its Pokemon up while it is open, at this
    // moment of the raid; any other time it reads as what it is, its clue.
    if (entity?.kind === 'sign' && entity.secret !== undefined && this.summonFrom(entity.secret)) {
      return;
    }

    // A secret's person gives only while it is open (`world/secrets.ts`); on
    // any other raid they say their own lines, which are its clue.
    const secretGift = entity?.secret ? this.secretGift(entity.secret) : undefined;
    if (secretGift) {
      this.dialogBox.showMessages([...this.speakForGift(secretGift, secretGift.after)]);
      return;
    }

    if (entity?.local) {
      this.tellTale(entity, entity.local.name);
      return;
    }

    const gift = entity ? giftGivenBy(entity.id) : undefined;
    if (gift) {
      this.dialogBox.showMessages([...this.speakForGift(gift, entity!.dialogLines)]);
      return;
    }

    // The village talks about a race the save has won (`world/races.ts`).
    const gossip = raceGossipAt(
      this.currentMap.id,
      entity!.position,
      new SaveManager().load()?.raidProgress.races,
      entity!.dialogLines,
    );
    if (gossip) {
      this.dialogBox.showMessages(gossip);
      return;
    }
    this.dialogBox.showMessages(spokenLines(linesSpoken(entity!, this.defeatedBosses), this.hunterRival().name));
  }

  /** The places of this map whose local this save has heard to the end. */
  private placesHeard(): readonly string[] {
    return new SaveManager().load()?.raidProgress.placesOnMap?.[this.currentMap.id] ?? [];
  }

  // -- on air ---------------------------------------------------------------

  /**
   * The pit's beam comes down on the player: they have lifted what the raid
   * went down for, and the stands are watching from here on (`world/onAir.ts`).
   * Every lift is its own moment, so a second prize brings the beam down again.
   */
  private goOnAir(): void {
    const session = this.runSession;
    if (!session) {
      return;
    }
    session.onAir = true;
    this.liftedAtMs = this.time.now;
    this.standsCry('ooh');
  }

  /** The stands shout, heard on the radio - but only once the raid is on air. */
  private standsCry(cry: StandsCry): void {
    if (this.runSession?.onAir !== true) {
      return;
    }
    this.standsHeard = { cry, atMs: this.time.now };
    if (cry === 'gasp' && this.runSession) {
      // For the pit's replay to say whose it was (`base/replayReading.ts`).
      this.runSession.gasped = true;
    }
    const sound = STANDS_SOUNDS[cry];
    if (sound) {
      audioManager.play(sound);
    }
  }

  /** The beam's picture at a strength, drawn once and kept (`beamPixels`). */
  private beamTexture(strength: number): string {
    const key = `on-air-beam-${strength}`;
    if (this.textures.exists(key)) {
      return key;
    }
    const texture = this.textures.createCanvas(key, BEAM_WIDTH, BEAM_HEIGHT);
    if (!texture) {
      return key;
    }
    const image = texture.context.createImageData(BEAM_WIDTH, BEAM_HEIGHT);
    for (const pixel of beamPixels(strength)) {
      const ink = BEAM_INKS[pixel.ink];
      const at = (pixel.y * BEAM_WIDTH + pixel.x) * 4;
      image.data[at] = (ink >> 16) & 0xff;
      image.data[at + 1] = (ink >> 8) & 0xff;
      image.data[at + 2] = ink & 0xff;
      image.data[at + 3] = 0xff;
    }
    texture.context.putImageData(image, 0, 0);
    texture.refresh();
    return key;
  }

  /**
   * The pit's beam on the player while the raid is on air: bright for the
   * moment of a lift, then faint for the rest of the raid, and out of doors
   * only, since a room has no sky. The column down to their head is drawn over
   * everything behind them, and the part behind their body just under them,
   * so they stand in it (`ON_AIR_BEAM_DEPTH`).
   */
  private drawOnAirBeam(): void {
    // Nor across somebody who is in the bath: it comes down when his curtain does (`tendHermitHut`). Nor on a thief behind three people's backs.
    const shown = this.runSession?.onAir === true && this.ridePlace() === 'outdoors' && this.player.visible && this.hermitHut?.openToView !== true && this.planetFishing?.robbed !== true;
    if (!shown) {
      this.onAirBeam?.sky.setVisible(false);
      this.onAirBeam?.foot.setVisible(false);
      this.onAirBeam?.motes.clear();
      return;
    }
    const sinceLift = this.liftedAtMs === null ? null : this.time.now - this.liftedAtMs;
    const strength = beamStrength(sinceLift);
    // Settled for good: nothing after this frame depends on when it was lifted.
    if (sinceLift !== null && sinceLift > BEAM_GROW_MS && strength === BEAM_STAYS) {
      this.liftedAtMs = null;
    }
    const key = this.beamTexture(BEAM_DRAWN);
    const body = FIGURE_HEIGHT;
    if (!this.onAirBeam) {
      // The middle column on a whole pixel: the beam is an odd number wide.
      const across = (BEAM_WIDTH - 1) / 2 / BEAM_WIDTH;
      this.onAirBeam = {
        sky: this.add.image(0, 0, key).setOrigin(across, 1).setDepth(ON_AIR_BEAM_DEPTH),
        foot: this.add.image(0, 0, key).setOrigin(across, 1),
        motes: this.add.graphics().setDepth(ON_AIR_BEAM_DEPTH),
      };
    }
    const { sky, foot, motes } = this.onAirBeam;
    sky.setAlpha(beamOpacity(strength));
    foot.setAlpha(beamOpacity(strength));
    sky.setCrop(0, 0, BEAM_WIDTH, BEAM_HEIGHT - body);
    foot.setCrop(0, BEAM_HEIGHT - body, BEAM_WIDTH, body);
    // Its last row on the player's feet, its middle column on theirs.
    const x = Math.round(this.player.x + TILE_SIZE / 2);
    const y = Math.round(this.player.y + CHARACTER_FEET_PIXEL_Y + 1);
    sky.setPosition(x, y).setVisible(true);
    foot.setPosition(x, y).setVisible(true).setDepth(this.player.depth - 0.0005);
    motes.clear();
    if (strength > BEAM_STAYS) {
      const head = y - body;
      motes.fillStyle(BEAM_INKS.core, 1);
      for (const mote of beamMotes(this.time.now, Math.max(0, head - this.cameras.main.worldView.y))) {
        motes.fillRect(x + mote.x, head + mote.y - 2, 1, 2);
      }
    }
  }

  /**
   * A place's local tells their tale (`world/locals.ts`), and the first time it
   * is heard to the end they fill the whole place in on the player's map. It is
   * written down the moment that last box is up, held for a beat like any
   * thing given, so a tale skipped with ESC puts nothing on the map, and one
   * heard puts it there for good, whatever happens to the raid after. Another
   * tab having heard it first is the place on the map all the same.
   */
  private tellTale(entity: WorldEntity, name: string): void {
    const place = placeOfLocal(this.currentMap.id, entity.position);
    const known = place === undefined || this.placesHeard().includes(place.name);
    const lines = taleLines(name, entity.dialogLines, place?.name ?? '', known);
    this.dialogBox.showMessages(lines, (index) => {
      if (known || !place || index !== lines.length - 1) {
        return;
      }
      new SaveManager().putPlaceOnMap(this.currentMap.id, place.name);
      if (!this.placesHeard().includes(place.name)) {
        return;
      }
      audioManager.play('landmarkWorked');
      this.dialogBox.hold(PLACE_ON_MAP_HOLD_MS);
      this.revealDue = place.name;
    });
  }

  /**
   * A standing Pokemon that fights: it cries, and when the line is read the
   * fight begins, as a wild one. Beaten or caught, it is not there again this
   * raid (`ActiveRunSession.pokemonMet`, written by the fight); run from, it
   * stays, follows the player a little way and goes home (`fledPursuit.ts`,
   * Olly, 16 Dec 2026: the Sleeper on B3F vanished when he ran). The
   * first raid's catch, a legend and a secret's Pokemon are still marked met
   * as the fight is promised, gone whatever comes of it: each has its own
   * after (the other Pidgey, the sky, the secret found).
   */
  private meetPokemon(entity: WorldEntity, species: FigureSpeciesId, level: number, firstCatch = false): void {
    const stays = !firstCatch && !entity.legendary && entity.secret === undefined;
    if (this.runSession) {
      if (stays) {
        this.runSession.standingFought = { id: entity.id, at: this.idleFigureOf(entity.id)?.position ?? entity.position };
      } else {
        (this.runSession.pokemonMet ??= []).push(entity.id);
      }
      if (firstCatch) {
        const session = this.runSession;
        const landing = session.plan?.insertion.position;
        const figures = landing ? firstCatchFigures(this.currentMap.entities, landing).map(({ id }) => id) : [];
        const before = session.firstCatch?.tried ?? [];
        // One may be knocked out, and OAK says to go gently. The next hangs on: a slow
        // player who kept to FIGHT knocked out seven running, five and a half minutes of it (22 Dec 2026).
        const hangsOn = this.outForAPidgey() && (session.firstCatch?.knockedOut === true || session.firstCatch?.hangsOn === true);
        // Nobody meets MISSION 1's PIDGEY with nothing to throw, whatever they packed.
        if (this.outForAPidgey() && carriedBalls(this.bag).length === 0) {
          this.bag.add('poke-ball', 1);
        }
        const tried = session.plan?.pidgeyMission ? triedForThePidgey(figures, before, entity.id) : [...before, entity.id];
        // Whichever is to be tried again stands up again, as the world is drawn after the fight.
        session.pokemonMet = (session.pokemonMet ?? []).filter((id) => !figures.includes(id) || tried.includes(id));
        session.firstCatch = {
          tried,
          caughtBefore: this.runSession.manager.snapshot().caughtPokemon.length,
          answered: false,
          caught: false,
          ...(hangsOn ? { hangsOn: true as const } : {}),
        };
      }
    }
    const secret = this.openSecret(entity.secret);
    this.pendingWildBattle = {
      speciesId: species,
      level,
      // The first raid's catch teaches itself (`world/firstCatch.ts`).
      ...(firstCatch ? { lesson: 'catch' as const, ...(this.runSession?.firstCatch?.hangsOn ? { hangsOn: true as const } : {}) } : {}),
      // A legend is a boss you can keep: no ball until it is beaten, then one.
      ...(entity.legendary ? { legendary: true, legendMisses: this.legendMissesOf(species) } : {}),
      ...(secret?.reward?.kind === 'meet' && secret.reward.shiny ? { shiny: true } : {}),
      ...(secret?.reward?.kind === 'meet' ? { secret: rewardKey(secretById(secret.id)!, secret.reward) } : {}),
      ...(stays ? { standing: entity.id } : {}),
    };
    this.writeQueuedWild();
    // A secret's Pokemon is met with the words of finding it.
    const found = secret ? secretById(secret.id)?.foundLine : undefined;
    // The square's Pidgey is scenery on any other raid, whose second line says
    // it will not fight: on the first it cries, and it fights.
    const lines = firstCatch ? entity.dialogLines.slice(0, 1) : entity.dialogLines;
    this.dialogBox.showMessages(found ? [found, ...lines] : [...lines]);
  }

  /**
   * The square's Pidgey a new save's first raid is waiting on, if any
   * (`world/firstCatch.ts`): the nearest to the landing, then - once that one
   * is fought and not caught - the other, and then none.
   */
  private firstCatchFigure(): WorldEntity | undefined {
    const session = this.runSession;
    const plan = session?.plan;
    if (!session || !offersTheFirstCatch(plan) || !plan?.insertion || this.currentMap?.id !== plan.insertion.mapId || session.firstCatch?.caught) {
      return undefined;
    }
    const tried = session.firstCatch?.tried ?? [];
    return firstCatchFigures(this.currentMap.entities, plan.insertion.position).find(
      (figure) => !tried.includes(figure.id),
    );
  }

  /**
   * The Pidgey a raid is sent to first: the square's, while the catch is still
   * the next thing to do. It is not once Oak has sent the player to something
   * else - the ride he has just called for the mission's thing, or their own
   * things lying where they fell. A new player who ran past the PIDGEY found
   * JOY's MEDICINE BAG and heard "The bike's coming to WESTWARD ROAD!" with the
   * compass back on the PIDGEY, the other way, until a minute was left; and
   * down with the bag, was sent past it to the PIDGEY by the next raid (22 Dec
   * 2026, `docs/screens/compass-follows-oak/`). What Oak says, the compass, his
   * wireless and a ride that shakes no all ask this, so they cannot disagree.
   * The Pidgey itself still fights, and the catch is offered again next raid.
   */
  private catchComesNext(): WorldEntity | undefined {
    const figure = this.firstCatchFigure();
    const session = this.runSession;
    if (!figure || session?.missionRideCalled === true || session?.plan?.guidedMission?.cache === LOST_HAUL_BAG_ID) {
      return undefined;
    }
    return this.carryingTheMissionThing() ? undefined : figure;
  }

  /**
   * Whether the first raid's choice is still the player's to make: the catch is
   * made, and since it they have not walked towards the stake and away from the
   * way out. The critic's third pass: Oak said "your call" while the chip had
   * already made it, pointing at the money. Asked by distance alone, a catch
   * made nearer the stake than the exit still pointed at the money the moment
   * Oak stopped talking (the fifth play-through, the second Pidgey caught).
   */
  private choosingAfterTheCatch(exit: GridPosition, stake: GridPosition): boolean {
    const state = this.runSession?.firstCatch;
    if (state?.caught !== true) {
      return false;
    }
    return this.stillChoosing(state.caughtAt ?? this.currentTile, exit, stake);
  }

  /**
   * Whether a free-play mission's thing is in the pack and the player has not
   * since walked towards the stake and away from the way out. The pickup says
   * "Walk out with it", and the compass used to go on to the money: home from
   * mission 9 the newcomer bug hunt followed it to ₽25 and ₽60 with the
   * Reader's book in the pack, and LANCE took the lot (5 Dec 2026). Where it
   * was got is kept on the session, because a fight rebuilds the world.
   */
  private choosingAfterTheThing(exit: GridPosition, stake: GridPosition): boolean {
    const session = this.runSession;
    const mission = session?.plan?.guidedMission;
    if (!session || !mission || mission.held || !this.carryingTheMissionThing()) {
      return false;
    }
    session.missionThingTakenAt ??= { ...this.currentTile };
    return this.stillChoosing(session.missionThingTakenAt, exit, stake);
  }

  /** The raid is out for a guided mission, and its thing is in the pack: what is left is the way home. */
  private carryingTheMissionThing(): boolean {
    const mission = this.runSession?.plan?.guidedMission;
    return mission !== undefined && this.bag.count(mission.itemId) > 0;
  }

  /** Whether, since `from`, the player has not walked towards the stake and away from the way out. */
  private stillChoosing(from: GridPosition, exit: GridPosition, stake: GridPosition): boolean {
    const exitField = this.wayField(exit);
    const stakeField = this.wayField(stake);
    const toExit = exitField[this.currentTile.y]?.[this.currentTile.x] ?? -1;
    const toStake = stakeField[this.currentTile.y]?.[this.currentTile.x] ?? -1;
    if (toExit < 0) {
      return false;
    }
    if (toStake < 0) {
      return true;
    }
    const fromExit = exitField[from.y]?.[from.x] ?? toExit;
    const fromStake = stakeField[from.y]?.[from.x] ?? toStake;
    return !(toStake < fromStake && toExit > fromExit);
  }

  /**
   * The square's second Pidgey on a first raid, until the first has been fought:
   * two on the landing screen made a newcomer guess which one Oak meant (the
   * critic's third pass). It is the retry, and stands up after the first fight.
   */
  private heldBackForTheCatch(entity: WorldEntity): boolean {
    const session = this.runSession;
    const plan = session?.plan;
    if (!session || !offersTheFirstCatch(plan) || !plan?.insertion || this.currentMap?.id !== plan.insertion.mapId) {
      return false;
    }
    if (firstCatchFigures(this.currentMap.entities, plan.insertion.position)[1]?.id !== entity.id) {
      return false;
    }
    // It stands up only for a retry: after the first was knocked out or left,
    // never after a catch, when Oak is saying get out (the critic's fourth pass).
    const state = session.firstCatch;
    const caught = state !== undefined && session.manager.snapshot().caughtPokemon.length > state.caughtBefore;
    return state === undefined || state.caught || caught;
  }

  /**
   * The clock strikes its last minute, once a raid: it thumps twice, like a
   * heart, as it turns yellow, and the needle under it goes round and lands on
   * the way out (`COMPASS_TURNS_OUT_MS`). Whatever Oak's wireless was left on
   * is let go of, so the needle does go; asked for again, it is followed until
   * the clock turns red. The first time a save ever gets here three words stand
   * by the clock, because a clock that runs out ends most games by sending you
   * home, and this one does not (`FIRST_WORDS.enraged`). It was a box of Oak's
   * across the bottom of the game, read with the minute running.
   */
  private strikeTheMinute(remainingMs: number): void {
    const session = this.runSession;
    const inTheLastMinute = remainingMs > 0 && remainingMs <= COMPASS_TURNS_OUT_MS;
    if (!session || session.enrageWarned || isPlaytestRun() || !inTheLastMinute) {
      return;
    }
    // Not while a mission's ride waits at anchor for its thing: on a first
    // raid's short clock that is until half a minute, and there is no way out
    // for the needle to go to, nor to be told to be out by. The clock is yellow
    // from its minute all the same, and strikes as the ride comes in.
    if (this.rideIsHeld()) {
      return;
    }
    session.enrageWarned = true;
    if (session.oak) {
      session.oak = oakFollowing(session.oak);
    }
    const now = this.time.now;
    // A getaway that cost the raid its last minute but one: the price comes off, and then it strikes.
    const waits = this.clockKnock ? GETAWAY_BEAT_MS + PRICE_SHOWN_MS : 0;
    const owed = !this.onARideThatTakesThem() && !new SaveManager().hasHeardFirstWords('enraged');
    this.minuteStruck = { atMs: now + waits, wordsFromMs: owed ? now + waits : null };
    if (waits === 0) {
      this.compassSwitchedAtMs = now;
    }
    for (const beat of [0, REACTION_MS / 2]) {
      this.time.delayedCall(waits + beat, () => audioManager.play('landThud'));
    }
  }

  /**
   * Whether the player stands on a way out that will take them as soon as
   * nothing is on screen to read. What 0:00 does is a rule said once a save
   * (`FIRST_WORDS.enraged`), and there the raid is about to end, so it is kept
   * for a raid where it is still news: a newcomer on the bike a mission's
   * minute had just called read "Head for an exit!" from on top of one, and was
   * never told it again (missions first-hour playtest, 6 Dec 2026).
   * A ride said NO to takes nobody.
   */
  private onARideThatTakesThem(): boolean {
    const ride = this.exitUnderPlayer();
    return ride !== undefined && this.isExtractionOpen(ride) && this.declinedRide !== ride.label;
  }

  /**
   * What the world says as it comes up: the doors a fight opened and a beaten
   * guard's bag, else - on a raid taken up after its page went - where it
   * stands and whatever the page going cut short (`pickUpTheTalk`), else -
   * back from a fight - Oak on the first catch. One line at a time, so none
   * replaces another.
   */
  private sayOnArrival(data: WorldSceneData, openedGates: readonly WorldLine[]): void {
    // What a beaten guard gave up is said by `update` once the box is free, so
    // a line raised as the world comes back (a bag's drop) never replaces it.
    const bagLines = this.bagLines;
    this.bagLines = [];
    // A raid taken up after its page went, between the first catch's fight
    // and the world coming back, never came back from that fight: settled
    // only there, the catch was in the team while the compass said CATCH THE
    // PIDGEY at an empty tile for the rest of the raid (the softlock hunt,
    // 3 Dec 2026).
    const catchSettled = data.resumed ? this.settleFirstCatch() : undefined;
    if (openedGates.length > 0 || bagLines.length > 0) {
      // Said on the return from the fight that won it, and raised as an
      // interruption so the key already held walks the player at the door.
      this.interrupt([...openedGates, ...bagLines]);
    } else if (data.resumed && this.runSession) {
      this.pickUpTheTalk(data, this.runSession, catchSettled);
    } else if (data.returnLocation !== undefined) {
      this.sayFirstCatchOutcome();
    }
  }

  /**
   * A raid taken up after its page went says where it stands, and then goes on
   * from the line that was cut off and no earlier (`run/cutOffTalk.ts`): Oak's
   * word half read, or what he never got to say because the page went before
   * the world came back from the fight or down out of the cloud. A tab closed
   * on the first catch's nickname used to lose the question, "Let's get PIDGEY
   * to JOY!", JOY on the line for her MEDICINE BAG and mission 1's ribbon,
   * every word of why the raid was on (the veteran of 22 Dec 2026, finding 5;
   * Olly's yes to saying a cut-off line again, 22 Dec 2026).
   */
  private pickUpTheTalk(data: WorldSceneData, session: ActiveRunSession, catchSettled: FirstCatchSettled | undefined): void {
    const cutOff = data.cutOff ?? [];
    const afterTheCatch = this.pidgeyOutcome(catchSettled) ?? (catchSettled ? this.firstCatchOutcome(catchSettled) : null);
    // Still falling out of the cloud when the page went: the raid's first word is still to be said.
    const briefing = this.landingBriefing() ?? [];
    this.briefingSaid = [...cutOff.map(wordsOf), ...briefing];
    const rest = (): readonly WorldLine[] => [...cutOff, ...(afterTheCatch?.() ?? []), ...briefing];
    // The way out he was naming is shown as he names it, as it was to be the first time (`glanceAtTheRide`).
    const exit = session.missionRideCalled === true ? this.nearestExitCue() : undefined;
    const call = exit && cutOff.map(wordsOf).find((words) => words.includes(`coming to ${exit.label.toUpperCase()}!`));
    this.rideGlanceDue = exit && call ? { line: call, exit: exit.position } : undefined;
    const stands = raidTakenUpLine(session.manager.snapshot().remainingMs);
    if (data.unnamed && data.unnamed.nickname === null) {
      // Named first, as a catch is, so Oak calls it by its name.
      this.pendingGiftNickname = data.unnamed;
      this.saidAfterNaming = rest;
      this.interrupt([stands]);
    } else {
      this.interrupt([stands, ...rest()]);
    }
    // Raised by the raid on its first frame, as the briefing is, so as free.
    this.openingBriefingOpen = true;
  }

  /**
   * The first raid's catch, once its fight is over and only once: caught, it
   * is marked so, with the step and the tile it was made on - the hunter who
   * heard it and the choice after it are counted from there - and the compass
   * turns from the Pidgey. Answers what the fight left (the Pidgey caught, if
   * it was), or nothing when there was no catch to settle.
   */
  private settleFirstCatch(): FirstCatchSettled | undefined {
    const session = this.runSession;
    const state = session?.firstCatch;
    if (!session || !state || state.answered) {
      return undefined;
    }
    state.answered = true;
    // On the raid clock, for the backstop chase (`firstRaidBackstopDue`): the
    // Pidgey met, caught or not, is the player getting on with the raid.
    state.settledAtMs = session.manager.snapshot().elapsedMs;
    const caught = session.manager.snapshot().caughtPokemon.slice(state.caughtBefore);
    const pidgey = caught.find((pokemon) => pokemon.base.id === FIRST_CATCH_SPECIES);
    if (pidgey) {
      state.caught = true;
      // The hunter comes a few steps after Oak's last word, never under it.
      state.caughtAtStep = session.stepsTaken ?? 0;
      // Where the choice is put, so the chip offers both ways until the player makes it.
      state.caughtAt = { ...this.currentTile };
    }
    return { pidgey };
  }

  /**
   * Oak, on the way back from the first raid's catch: caught - the pack, the
   * risk and the choice, and the hunter sent; knocked out or left - the other
   * Pidgey, while there is one. Answers whether anything was said.
   */
  private sayFirstCatchOutcome(): boolean {
    const settled = this.settleFirstCatch();
    const outcome = this.pidgeyOutcome(settled) ?? (settled ? this.firstCatchOutcome(settled) : null);
    if (!outcome) {
      return false;
    }
    this.interrupt(outcome());
    return true;
  }

  /**
   * Back from a fight on MISSION 1: a PIDGEY in the ball is what the raid went down
   * for, and the bike comes for it at once. Knocked out or run from, there is
   * another hopping about the square, and always will be (`triedForThePidgey`).
   */
  private pidgeyOutcome(settled: FirstCatchSettled | undefined): (() => readonly WorldLine[]) | null {
    if (!this.rideWaitsForPidgey()) {
      return null;
    }
    if (this.pidgeyAboard()) {
      return () => {
        const line = this.aPidgeyCallsTheRide();
        return line ? [line] : [];
      };
    }
    return settled ? () => [firstCatchAgainLine(this.runSession?.firstCatch?.knockedOut !== false)] : null;
  }

  /**
   * The lines `sayFirstCatchOutcome` says, or null when there is nothing to
   * say of it. Worked out as they are said, because a catch may be given its
   * nickname in between (`pickUpTheTalk`).
   */
  private firstCatchOutcome(settled: FirstCatchSettled): (() => readonly WorldLine[]) | null {
    const { pidgey } = settled;
    if (pidgey) {
      const guided = this.guidedMissionThing();
      const exit = this.nearestExitCue()?.label;
      return () => (guided ? firstCatchCaughtForMissionLines(missionThingSaid(guided.itemId)) : firstCatchCaughtLines(pidgey.name, exit));
    }
    const another = this.catchComesNext();
    const next = afterAMissedCatch({
      anotherStands: another !== undefined,
      // MISSION 1's is met with one to throw, whatever is left in the pack (`meetPokemon`).
      ballInPack: this.outForAPidgey() || carriedBalls(this.bag).length > 0,
    });
    if (next === 'again') {
      // A raid written down before the fight's ending was kept says what it always did.
      const line = firstCatchAgainLine(this.runSession?.firstCatch?.knockedOut !== false);
      return () => [line];
    }
    if (next === 'no-ball' && another && this.runSession?.firstCatch) {
      // Nothing to throw at the other one: it is passed over as tried, so the
      // compass and the chip turn to the raid's own way.
      this.runSession.firstCatch.tried = [...this.runSession.firstCatch.tried, another.id];
      return () => [FIRST_CATCH_NO_BALL_LINE];
    }
    return null;
  }

  /**
   * The guards standing on this map this raid (`world/guards.ts`): every
   * standing Pokemon that guards something and has not been beaten or caught.
   * Asked several times a frame, so worked out again only when the map or the
   * raid's list of Pokemon met changes.
   */
  private guardsHere(): readonly Guard[] {
    const session = this.runSession;
    const metCount = session?.pokemonMet?.length ?? 0;
    const cached = this.guardsCache;
    if (cached && cached.map === this.currentMap && cached.session === session && cached.metCount === metCount) {
      return cached.guards;
    }
    const guards = this.currentMap.entities.flatMap((entity): Guard[] =>
      !this.outForAPidgey() && entity.pokemon && entity.guards && entity.wildLevel !== undefined && !this.wasMet(entity)
        ? [{ id: entity.id, position: entity.position, species: entity.pokemon, level: entity.wildLevel, guards: entity.guards }]
        : [],
    );
    this.guardsCache = { map: this.currentMap, session, metCount, guards };
    return guards;
  }

  /** Solid ground, for a guard's reach and watch: terrain only, as a trainer's sight is. */
  private guardGroundBlocked(tile: GridPosition): boolean {
    // The map's own grid, which `collisionData` is a working copy of: a guard
    // is read off the ground as drawn, never off what stands on it.
    return this.currentMap.collision?.[tile.y]?.[tile.x] !== false;
  }

  /** Back from beating or catching a guard: what it has given up, said once. */
  private sayGuardBeaten(): void {
    const session = this.runSession;
    const id = session?.guardBeaten;
    // Kept until the box is free, so a line already up does not swallow it:
    // asked again every frame (`update`) until it is said.
    if (!session || id === undefined || this.dialogBox?.visible || this.cutscene) {
      return;
    }
    const caught = session.guardCaught === true;
    delete session.guardBeaten;
    delete session.guardCaught;
    const entity = this.currentMap.entities.find((candidate) => candidate.id === id);
    if (!entity?.pokemon || !entity.guards) {
      return;
    }
    const landmark = this.currentMap.pois.find((poi) => poi.id === entity.guards?.poiId);
    const turn = landmark ? turnToTheOpenedLandmark(this.currentTile, landmark.position) : null;
    if (turn) {
      this.facing = turn;
      this.player.setFrame(this.playerIdleFrame(turn));
    }
    this.dialogBox.showMessages([guardBeatenLine(entity.pokemon, entity.guards.name, this.unbankedHoardName(entity.guards.poiId), caught)]);
    if (!caught) {
      this.sendPacking(entity);
    }
  }

  /** Up off its back and away, as its going is said (`feel/sentPacking.ts`). */
  private sendPacking({ pokemon, position }: WorldEntity): void {
    if (!SENT_PACKING || this.reducedMotion || !pokemon || !isFollowerSpecies(pokemon) || !this.textures?.exists(followerTextureKey(pokemon))) {
      return;
    }
    this.sentPacking = new SentPackingView(this, {
      species: pokemon,
      at: position,
      player: this.currentTile,
      way: wayOff(this.collisionData, position, this.currentTile, (tile) => this.isBlocked(tile)),
      raiseMark: (tile) => this.raiseMarkOver(tile),
      kick: (from, to) => this.kickGround(from, to),
    });
  }

  /** Nothing waits for it, and its line read, it is off there and then. */
  private seeItPacking(deltaMs: number): void {
    if (!this.sentPacking) {
      return;
    }
    if (!this.dialogBox.visible) {
      this.sentPacking.read();
    }
    if (!this.sentPacking.update(deltaMs)) {
      this.sentPacking = undefined;
    }
  }

  /**
   * Whether a piece is in somebody's hands this raid: its holder stands on it,
   * unbeaten (`world/heldThings.ts`). A raid without him - one generated before
   * he was - finds it on the ground, as ever. Or up in the air, with TEAM PLANET
   * (`world/planetBell.ts`), or over his own MANKEY's head (`feel/hisMankey.ts`).
   */
  private isStillHeld(loot: WorldLoot): boolean {
    if (loot.id === this.upInTheAir) {
      return true;
    }
    if (!loot.heldBy) {
      return false;
    }
    if (this.hisMankey?.gives === false) {
      return true;
    }
    const id = heldTrainerId(loot.id);
    return !this.defeatedTrainerIds.has(id) && this.trainerEncounters.some((encounter) => encounter.trainer.id === id);
  }

  /**
   * Back from beating whoever held a thing on this map: his own MANKEY throws it
   * over (`feel/hisMankey.ts`), and it goes into the pack as if found - the pack making
   * room for it as for any errand's thing. Asked every frame until the box is
   * free (`update`), as a guard's line is; taken once, it is never asked again,
   * so a reload after the fight hands it over then.
   */
  private handOverHeldThing(): void {
    if (this.dialogBox?.visible || this.cutscene || this.isWarping || !this.isLootAvailable()) {
      return;
    }
    const loot = this.lootForCurrentMap().find(
      (piece) => piece.heldBy !== undefined && !this.collectedLootIds.has(piece.id) && this.defeatedTrainerIds.has(heldTrainerId(piece.id)),
    );
    // It is seen over his MANKEY's head first, and it is there to be thrown.
    if (!loot || this.hisMankey?.gives === false) {
      return;
    }
    const lines = this.collectLootHere(loot, false, true);
    if (lines === null) {
      return;
    }
    if (this.hisMankey && this.collectedLootIds.has(loot.id)) {
      const { x, y } = this.hisMankey.hands;
      const from = { x: x / TILE_SIZE - 0.5, y: (y - 4) / TILE_SIZE };
      this.toHoldUp = this.toHoldUp.map((each) => (each.itemId === loot.itemId ? { ...each, from } : each));
      this.hisMankey.give();
    }
    this.dialogBox.showMessages([...lines]);
  }

  /** What somebody on this map held and has been beaten for, handed over yet or not. */
  private lostToThePlayer(): WorldLoot | undefined {
    return this.lootForCurrentMap().find(({ id, heldBy }) => heldBy !== undefined && this.defeatedTrainerIds.has(heldTrainerId(id)));
  }

  /**
   * Whoever held a thing does not go off the map beaten, as other trainers do:
   * his last words came out of nowhere. He has them where the fight left him,
   * and stamps off from there, away from the player, to where he can be seen;
   * where that is is written down with the raid, so the world rebuilt after
   * another fight finds him there still. He is as solid as he ever was, so he
   * stops only where every tile round him is open ground, as he was seated
   * (`openAllRound` in `runGeneration.ts`), with nothing in his way there.
   */
  private keepTheSoreLoser(): void {
    const lost = TANTRUM && this.runSession && !this.runSession.soreLoserAt ? this.lostToThePlayer() : undefined;
    const encounter = lost && this.trainerEncounters.find(({ trainer }) => trainer.id === heldTrainerId(lost.id));
    if (!lost || !encounter || !this.runSession) {
      return;
    }
    const isOpen = (tile: GridPosition): boolean => this.collisionData[tile.y]?.[tile.x] === false && !this.isBlocked(tile);
    const around = [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => ({ x, y })));
    const mayLie = (tile: GridPosition): boolean =>
      !this.poisHere().some(({ position }) => position.x === tile.x && position.y === tile.y) &&
      around.every(({ x, y }) => isOpen({ x: tile.x + x, y: tile.y + y }));
    for (const from of [this.whereTrainerFell(encounter), encounter.position]) {
      if (!from || (from.x === this.currentTile.x && from.y === this.currentTile.y)) {
        continue;
      }
      const tile = stampsOffTo(from, directionTowards(this.currentTile, from, encounter.facing), isOpen, mayLie);
      if (tile) {
        this.runSession.soreLoserAt = { mapId: this.currentMap.id, ...tile, from: { x: from.x, y: from.y } };
        return;
      }
    }
  }

  /** Where he is on this map, if he is on it. */
  private soreLoserHere(): ActiveRunSession['soreLoserAt'] {
    const at = this.runSession?.soreLoserAt;
    return TANTRUM && at?.mapId === this.currentMap.id ? at : undefined;
  }

  private soreLoserOn(tile: GridPosition): boolean {
    const at = this.soreLoserHere();
    return at?.x === tile.x && at.y === tile.y;
  }

  private createSoreLoser(): void {
    const [at, lost] = [this.soreLoserHere(), this.lostToThePlayer()];
    const encounter = lost && this.trainerEncounters.find(({ trainer }) => trainer.id === heldTrainerId(lost.id));
    if (!at || !lost || !encounter) {
      return;
    }
    const { id } = encounter.trainer;
    const { from } = at;
    const faces = directionTowards(from, this.currentTile, encounter.facing);
    this.createFigure(id, at, faces, 'trainer', encounter.design);
    const [figure, appearance] = [this.npcSprites.get(id), this.npcAppearances.get(id)];
    if (figure && appearance) {
      this.tantrum = new Tantrum(this, { figure, columns: appearance.sheetColumns, tile: at, from }, {
        begun: this.collectedLootIds.has(lost.id),
        faces,
        still: this.reducedMotion,
        kicks: (off, to) => this.kickGround(off, to),
      });
      const beside = HIS_MANKEY && this.textures?.exists(HIS_MANKEY_SHEET)
        ? standsBeside(from, this.currentTile, at, (tile) => this.collisionData[tile.y]?.[tile.x] === false && !this.isBlocked(tile))
        : undefined;
      if (beside) {
        const given = this.collectedLootIds.has(lost.id);
        this.hisMankey = new HisMankey(this, beside, this.tantrum, { belt: given ? null : iconTextureKey(itemIconName(lost.itemId)), still: this.reducedMotion });
      }
    }
  }

  /** He takes it out on the ground from when the thing leaves his hands, for as long as the raid lasts. */
  private tendTantrum(deltaMs: number): void {
    const lost = this.tantrum && this.lostToThePlayer();
    if (!this.tantrum || !lost) {
      return;
    }
    // He has his say first: it is still to be held up over the player's head.
    if (this.collectedLootIds.has(lost.id) && !(this.dialogBox.visible && this.toHoldUp.some(({ itemId }) => itemId === lost.itemId))) {
      this.tantrum.begin();
    }
    const { x, y } = this.currentTile;
    this.tantrum.update(deltaMs, Math.hypot(this.tantrum.tile.x - x, this.tantrum.tile.y - y) <= TANTRUM_HEARD);
    this.hisMankey?.update(deltaMs, this.dialogBox.visible);
    if (this.gladOnceTheyAreGone && this.hisMankey?.sat) {
      this.partner?.gladOf(this.gladOnceTheyAreGone);
      this.gladOnceTheyAreGone = undefined;
    }
  }

  /** The player stands within a guard's reach: it comes at them. */
  private tryGuardCharge(): boolean {
    const guard = chargingGuard(this.guardsHere(), this.currentTile, (tile: GridPosition) => this.guardGroundBlocked(tile));
    if (!guard) {
      return false;
    }
    this.chargeWith(guard);
    return true;
  }

  /**
   * A guard's fight, promised: the beat plays, and the fight is queued behind
   * it. It is recorded met only by the fight, and only if it is beaten or
   * caught (`BattleScene`), so a guard fled from is still there - and comes at
   * the player again with only a stamp and its lunge, the introduction made.
   */
  private chargeWith(guard: Guard): void {
    const session = this.runSession;
    const again = (session?.guardsCharged ?? []).includes(guard.id);
    if (session && !again) {
      (session.guardsCharged ??= []).push(guard.id);
    }
    // Mission 2's MEOWTH, at what it took: TEAM PLANET's, as the POLICEMAN says (`hub/errands.ts`).
    const planets = guard.species === 'meowth' && session?.plan?.guidedMission?.cache === guard.guards.poiId;
    this.pendingWildBattle = { speciesId: guard.species, level: guard.level, guard: guard.id, ...(planets ? { whose: 'TEAM PLANET' } : {}) };
    this.playCutscene(guardChargeCutscene(guard, this.currentTile, again));
  }

  /**
   * A guard that could reach the player within a few steps faces them and
   * hops on the spot, every `GUARD_WATCH_HOP_MS`; the rest stand as any
   * Pokemon does. Asked every frame, because the player's tile is what it reads
   * and the sprite is all it changes.
   */
  private tendGuards(deltaMs: number): void {
    if (this.cutscene) {
      return;
    }
    this.guardWatchMs = (this.guardWatchMs + deltaMs) % GUARD_WATCH_HOP_MS;
    const watcher = watchingGuard(this.guardsHere(), this.currentTile, (tile: GridPosition) => this.guardGroundBlocked(tile));
    for (const guard of this.guardsHere()) {
      const sprite = this.npcSprites.get(guard.id);
      const sole = this.pokemonSoles.get(guard.id);
      if (!sprite || sole === undefined) {
        continue;
      }
      const watching = watcher?.id === guard.id;
      sprite.setFlipX(watching && this.currentTile.x > guard.position.x);
      sprite.setY((guard.position.y + 1) * TILE_SIZE + sole - (watching ? guardHopLift(this.guardWatchMs) : 0));
    }
  }

  /** A secret open this raid (`world/secrets.ts`), with what its nook holds next. */
  private openSecret(id: string | undefined): OpenSecret | undefined {
    return id === undefined ? undefined : this.runSession?.plan?.secrets.find((secret) => secret.id === id);
  }

  /**
   * The gift a secret's person holds this raid: open, and the gift is its
   * reward. Once a raid has banked it they still have their after-lines, which
   * `speakForGift` says for a gift already given.
   */
  private secretGift(id: string): PokemonGift | undefined {
    const secret = secretById(id);
    const open = this.openSecret(id);
    const reward = secret?.rewards.find((each) => each.kind === 'gift');
    if (!secret || !open || reward?.kind !== 'gift') {
      return undefined;
    }
    return { ...reward.gift, offer: [secret.foundLine, ...reward.gift.offer] };
  }

  /**
   * Works a secret's `summons` nook: when the secret is open at this moment of
   * the raid (its stretch of the clock read against the time gone by, as its
   * clue says, never the tide; its stretch of standing still against how long
   * the player has stood) and its Pokemon is
   * not met yet this raid, says the finding, sounds it and promises the fight.
   * False when nothing answers, and the nook reads as its clue.
   */
  private summonFrom(id: string): boolean {
    const secret = secretById(id);
    const open = this.openSecret(id);
    const conditions = this.runSession?.plan?.conditions;
    if (
      secret?.nook !== 'summons' ||
      open?.reward?.kind !== 'meet' ||
      conditions === undefined ||
      !secretOpenAt(secret, conditions, {
        elapsedMs: this.runSession!.manager.snapshot().elapsedMs,
        stillMs: this.stoodStillMs,
        waded: this.runSession!.wadedGrass === true,
      }) ||
      (this.runSession?.pokemonMet ?? []).includes(secretMetKey(id))
    ) {
      return false;
    }
    const reward = open.reward;
    (this.runSession!.pokemonMet ??= []).push(secretMetKey(id));
    this.pendingWildBattle = {
      speciesId: reward.speciesId,
      level: reward.level,
      ...(reward.shiny ? { shiny: true } : {}),
      secret: rewardKey(secret, reward),
    };
    this.writeQueuedWild();
    if (secret.foundSound) {
      audioManager.play(secret.foundSound);
    }
    this.dialogBox.showMessages([secret.foundLine]);
    return true;
  }

  /**
   * Whether a standing Pokemon is a secret's sleeper this raid: standing, shut,
   * and waiting for what wakes it (`RunPlan.sleeping`).
   */
  private isAsleep(entity: WorldEntity): boolean {
    return entity.secret !== undefined && (this.runSession?.plan?.sleeping ?? []).includes(entity.secret);
  }

  /**
   * The secret on the end of a line cast at `tile`: one open this raid whose
   * nook is the water of a place that holds the tile, met on the first bite.
   */
  private secretOnTheLine(tile: GridPosition): { readonly id: string; readonly reward: SecretMeet } | undefined {
    for (const open of this.runSession?.plan?.secrets ?? []) {
      const secret = secretById(open.id);
      if (
        secret?.nook !== 'line' ||
        open.reward?.kind !== 'meet' ||
        (this.runSession?.pokemonMet ?? []).includes(secretMetKey(open.id))
      ) {
        continue;
      }
      const inPlace = districtsForMap(this.currentMap.id).some(
        (district) =>
          district.name === secret.place &&
          district.areas.some(
            (area) => tile.x >= area.x && tile.x < area.x + area.width && tile.y >= area.y && tile.y < area.y + area.height,
          ),
      );
      if (inPlace) {
        return { id: open.id, reward: open.reward };
      }
    }
    return undefined;
  }

  /**
   * Whether a standing Pokemon is not there: fought already this raid, beaten
   * by the road on the last one (`world/stayingAway.ts`), or a legend this save
   * has caught, which never stands again.
   */
  private wasMet(entity: WorldEntity): boolean {
    return (
      entity.pokemon !== undefined &&
      ((this.runSession?.pokemonMet ?? []).includes(entity.id) ||
        (this.runSession?.plan?.stayingAway ?? []).includes(entity.id) ||
        this.heldBackForTheCatch(entity) ||
        legendCaught(entity, this.caughtLegends) ||
        // A secret's Pokemon stands only on a raid it is open, until it is had -
        // or, a sleeper, on every raid until it is had.
        (entity.secret !== undefined && this.openSecret(entity.secret)?.reward?.kind !== 'meet' && !this.isAsleep(entity)))
    );
  }

  /**
   * The field-move door in front of the player, worked or refused.
   *
   * Null when the tile is not one - every other reading of the interact key is
   * unaffected - and a pair of lines otherwise: what is in the way, and either
   * who moved it or why nobody could. An already-open door is not one of these,
   * because there is nothing left to do to it and the caption over it says OPEN.
   *
   * **The door opens for good, here, on this press.** It is written to the save
   * the moment it is worked rather than at extraction, exactly as a boss's win
   * is (`SaveManager.recordOpenedGates`), because a gate is the map changing and
   * not loot being carried out - a raid that cuts the wood and is then lost to
   * the hunter has still cut it. The list the scene then acts on is its own,
   * never a read-back from storage, so the door opens in the raid that opened it
   * even in a browser that cannot save.
   */
  private tryFieldMoveAt(tile: GridPosition): readonly string[] | null {
    // A night track pressed at by daylight is the other door here a press is
    // answered at: it says why there is no way through, and when there is one.
    const track = nightGateAt(this.currentMap.gates, tile);
    if (track && !isGateOpen(track, this.openedDoorKeys())) {
      return NIGHT_TRACK_LINES;
    }
    // And the cloud, which gives when pressed at as when walked into.
    const clouded = cloudGateAt(this.currentMap.gates, tile);
    if (clouded && !isGateOpen(clouded, this.openedDoorKeys())) {
      this.raidCloudView?.bumped(tile);
      return CLOUD_DOOR_LINES;
    }
    const gate = fieldMoveGateAt(this.currentMap.gates, tile);
    if (!gate || isGateOpen(gate, this.openedDoorKeys())) {
      return null;
    }
    const user = fieldMoveUser(this.party.pokemon, gate.fieldMove);
    const lines = fieldMoveLines(gate.fieldMove, user, gate.obstacle);
    if (!user) {
      audioManager.play('denied');
      return lines;
    }
    this.openedGates = [...new Set([...this.openedGates, gate.id])];
    new SaveManager().recordOpenedGates([gate.id]);
    // The same sound a landmark makes: the world changed because the player
    // did something to it, which is the whole of what these two events share.
    audioManager.play('landmarkWorked');
    // The map is a different map now: rebuilt from its sketch in the new gate
    // state, with the player left standing exactly where they were.
    this.currentMap = this.mapFor(this.currentMap.id);
    this.rebuildMapInPlace();
    // The scene test doubles have no textures, as they have no tween manager.
    if (WAY_OPENS && !this.reducedMotion && this.textures) {
      (this.waysOpening ??= new WaysOpening(this, this.currentMap.tileset)).fell(gate, lines[0]);
    }
    return [...lines, fieldMoveOpenedLine(gate.label)];
  }

  /**
   * What a giver says, handing the Pokemon over the first time. It goes into the
   * raid's pack like a catch - into the party while there is room, otherwise
   * the raid's stash - and is recorded as received only when the raid banks it.
   */
  private speakForGift(gift: PokemonGift, after: readonly string[]): readonly string[] {
    const carried = this.runSession?.manager.snapshot().giftIds ?? [];
    const banked = new SaveManager().load()?.raidProgress.giftsReceived ?? [];
    if (!this.runSession || isGiftSpoken(gift, banked, carried)) {
      return after;
    }
    const pokemon = createGiftPokemon(gift);
    // A gift costs pack squares exactly as a catch does. With none to spare the
    // hand-over does not happen at all: the giver says so, nothing is recorded,
    // and they still have it when the player comes back with room.
    // Where only the arrangement was in the way the pack re-packs itself rather
    // than turning the gift away: a refusal has to mean there is no room.
    const room = clearPackRoomForPokemon(this.bag, pokemon);
    if (!room.fits) {
      audioManager.play('denied');
      return [
        ...gift.offer.slice(0, -1),
        `${packFullForPokemonLine(pokemon)} ${gift.offerNoRoomLine}`,
      ];
    }
    this.runSession.manager.registerGiftedPokemon(gift.id, pokemon);
    this.pendingGiftNickname = pokemon;
    this.packReseated = this.packReseated || room.reseated;
    syncPackCargo(this.bag, this.runSession.manager.snapshot());
    audioManager.play('catchSuccess');
    if (this.party.pokemon.length < PARTY_LIMIT) {
      this.party.addPokemon(pokemon);
      return room.reseated
        ? [...gift.offer.slice(0, -1), `${gift.offer[gift.offer.length - 1]}${this.reseatNote()}`]
        : gift.offer;
    }
    this.caughtPokemonStash.push(pokemon);
    return [...gift.offer.slice(0, -1), gift.offerPackLine];
  }

  /** The team, stood round the bag: the one place, with the cursor on them (`BagScene`). */
  private openParty(): void {
    this.openBag('team');
  }

  /**
   * THE MAP over the raid (`ui/MapScreen.ts`). The world is not paused under it,
   * as it is under the pack: Olly asked for the raid clock to keep
   * running while the map is open (25 Nov 2026), and a clock that runs while
   * the hunter stands still would be a pause by another name. So the player
   * stands where they are, the clock is drawn on the map, and the map is
   * closed by anything the world raises (`keepMapOpen`).
   */
  private openMap(): void {
    if (this.mapScreen) {
      return;
    }
    this.showIdlePose();
    const map = this.currentMap;
    const saved = knownOnChart(map.id, map.width, new SaveManager().load()?.raidProgress);
    const walking = this.runSession?.trodden;
    const isKnown = (tile: GridPosition): boolean => {
      const index = tile.y * map.width + tile.x;
      return saved.has(index) || walking?.has(index) === true;
    };
    // However the world goes - a scene started without a door or a warp to say
    // so - the map goes with it rather than staying up over the next screen.
    const shutDown = (): void => this.mapScreen?.close();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, shutDown);
    this.mapScreen = new MapScreen(
      this,
      {
        subject: chartOfMap(map.id),
        isKnown,
        standing: chartTileOf(map, this.currentTile),
        ...(this.runSession ? { clockMs: this.runSession.manager.remainingMs() } : {}),
        goal: this.compassGoalOnChart(),
        lost: this.lostHaulOnChart(),
        purses: pursesOn(
          map.id,
          [...(new SaveManager().load()?.raidProgress.trainersPaid ?? []), ...(this.runSession?.trainersPaid ?? [])],
          isKnown,
        ),
      },
      () => {
        this.mapScreen = null;
        this.events.off(Phaser.Scenes.Events.SHUTDOWN, shutDown);
        // A direction let go while the map was up was never heard going down.
        this.spentPresses.spendHeld(this.directionKeys);
      },
    );
  }

  /** Where the last raid's things lie, as a tile of THE MAP (`MapScreenView.lost`), until the bag is empty. */
  private lostHaulOnChart(): GridPosition | null {
    const bag = this.runSession?.trainerBags?.[LOST_HAUL_BAG_ID];
    if (!bag || bag.mapId !== this.currentMap.id) {
      return null;
    }
    const emptied = this.activatedPoiIds.has(bag.id) && this.piecesLeftIn(lostHaulPoi(bag)) === 0 && (this.runSession?.lostHaul?.pokemon.length ?? 0) === 0;
    return emptied ? null : chartTileOf(this.currentMap, bag.position);
  }

  /** Where the compass points, as a tile of THE MAP (`MapScreenView.goal`): a room's thing is pinned at its door. */
  private compassGoalOnChart(): { readonly tile: GridPosition; readonly out: boolean } | null {
    const mark = this.raidWay().mark;
    const tile = mark && chartTileOf(this.currentMap, { x: Math.floor(mark.target.x / TILE_SIZE), y: Math.floor(mark.target.y / TILE_SIZE) });
    return mark && tile ? { tile, out: mark.out } : null;
  }

  /**
   * A place a local has just filled in comes up out of the fog on THE MAP
   * (`world/chartReveal.ts`): the map opens on the whole place as it was, the
   * square flashes and fills in, its name goes up, and the map goes away by
   * itself. It is a moment the game plays rather than one the player spends,
   * so the world is paused under it, as under the pack: no clock, no hunter.
   */
  private revealPlace(placeName: string): void {
    const map = this.currentMap;
    const district = districtsForMap(map.id).find(
      (each) => each.name === placeName && placeOfLocal(map.id, each.areas[0] ?? { x: -1, y: -1 }) === each,
    );
    const rect = district?.areas[0];
    if (!rect) {
      return;
    }
    const progress = new SaveManager().load()?.raidProgress;
    const walking = this.runSession?.trodden;
    const after = knownOnChart(map.id, map.width, progress);
    const before = knownOnChart(
      map.id,
      map.width,
      progress && {
        ...progress,
        placesOnMap: {
          ...progress.placesOnMap,
          [map.id]: (progress.placesOnMap?.[map.id] ?? []).filter((name) => name !== placeName),
        },
      },
    );
    const known =
      (set: ReadonlySet<number>) =>
      (tile: GridPosition): boolean => {
        const index = tile.y * map.width + tile.x;
        return set.has(index) || walking?.has(index) === true;
      };
    this.showIdlePose();
    this.events.once(Phaser.Scenes.Events.RESUME, () => {
      this.input.keyboard?.resetKeys();
      this.spentPresses.spendHeld(this.directionKeys);
    });
    this.raidHud?.standAside();
    this.scene.pause();
    this.revealScreen = new MapScreen(
      this,
      {
        subject: chartOfMap(map.id),
        isKnown: known(after),
        standing: chartTileOf(map, this.currentTile),
        reveal: { name: placeName, rect, wasKnown: known(before) },
      },
      () => {
        this.revealScreen = null;
        this.scene.resume();
      },
    );
  }

  /**
   * One frame of the raid with the map open: the clock and the world have
   * already moved on above, so this only keeps the clock on the map in step,
   * and closes the map the moment the world wants the screen - a box to read,
   * a fight, a door, the clock running out, the hunter arriving at the
   * player's side. Returns whether the map is still open, and owns the frame.
   */
  private keepMapOpen(deltaMs: number): boolean {
    const screen = this.mapScreen;
    if (!screen) {
      return false;
    }
    const wanted = Boolean(
      this.pendingHubTransition ||
      this.isWarping ||
      this.trainerPrompt !== undefined ||
      this.cutscene !== undefined ||
      this.fishing !== undefined ||
      this.dialogBox.visible ||
      this.pendingVoyage ||
      this.voyaging ||
      this.pendingTrainerBattle !== undefined ||
      this.pendingWildBattle !== undefined,
    );
    if (wanted) {
      screen.close();
      return false;
    }
    if (this.runSession) {
      screen.setClock(this.runSession.manager.remainingMs());
    }
    // The map opens only at rest, but the world may still move the player under
    // it (a slide on ice runs on by itself): a step begun is finished.
    if (this.targetTile) {
      this.advanceStep(deltaMs);
    }
    // What reaches the player standing still reaches them under the map too: the
    // hunter at their side, and a way out opening under their feet.
    if (this.tryStartHunterBattle() || this.tryExtractWhereStanding()) {
      screen.close();
    }
    return this.mapScreen !== null;
  }

  /** The pack is put down where the player stands, and the raid stops round it. */
  private openBag(at: 'bag' | 'team' = 'bag'): void {
    audioManager.play('menuOpen');
    // The pack is what a search's "no room" sent them to: asked again if it still holds.
    // What is left in it lies in front of the bag, so its own list is not left behind it.
    if (this.search) {
      this.search.said = null;
      this.searchPanel?.hide();
    }
    // The clock is on the bag's own screen while it stands still.
    this.raidHud?.standAside();
    this.scene.pause();
    const session = this.runSession;
    this.scene.launch('bag', {
      at,
      bag: this.bag,
      party: this.party,
      onItemUsed: () => {
        // A Bicycle put down on the pack screen is not ridden away on.
        this.settleRiding();
        this.saveGame();
      },
      onItemDropped: (itemId: string, quantity: number) => this.putDownHere(itemId as ItemId, quantity),
      keeps: somebodysThings(new SaveManager().load()?.raidProgress?.errands),
      bike: { riding: this.riding, toggle: () => this.toggleBike() },
      repel: { spray: (item: ItemDefinition) => this.sprayRepel(item) },
      finds: this.findsUnderThePack(),
      ground: this.groundUnderfoot(),
      ...(session?.secureSlot.partner ? { partner: session.secureSlot.partner } : {}),
      ...(session?.packItemId === undefined ? {} : { packItemId: session.packItemId }),
      ...(session && !this.outForAPidgey() ? { clock: formatRaidClock(Math.max(0, session.manager.remainingMs())) } : {}),
    } satisfies BagSceneData);
  }

  /** The ground the player is on, as the map draws it. */
  private groundUnderfoot(): GroundTile | undefined {
    const { layers, tileset } = this.currentMap;
    return groundTileRound(this.textures, tileset.sources, { ground: layers.ground.tiles, overlay: layers.overlay.tiles }, this.currentTile, (x, y) => this.collisionData[y]?.[x] === false);
  }

  /** What a screen that can be opened anywhere stands on, and who with (`ui/roomFigures.ts`). */
  public hereWithYou(): RoomPlace {
    return {
      ground: this.groundUnderfoot(),
      player: this.walkingTexture(),
      partner: this.partner?.figureTexture,
      partnerIs: this.partner ? getSpeciesById(this.partner.species) : undefined,
    };
  }

  /**
   * Something put down out of the pack lies on the tile the player is standing
   * on for the rest of the raid, as ordinary ground loot (`droppedPiece`): drawn
   * at once, because the world is paused under the pack rather than rebuilt,
   * and picked up again by stepping back onto it.
   */
  private putDownHere(itemId: ItemId, quantity: number): void {
    const session = this.runSession;
    if (!session) {
      return;
    }
    session.manager.registerDroppedItem(itemId, quantity);
    this.putDownAt = { ...this.currentTile };
    const piece = layDroppedPiece((session.droppedOnTheGround ??= {}), this.currentMap.id, itemId, quantity, this.currentTile);
    if (!this.isLootAvailable()) {
      return;
    }
    const marker = this.add
      .image(
        piece.position.x * TILE_SIZE + TILE_SIZE / 2,
        piece.position.y * TILE_SIZE + TILE_SIZE / 2,
        iconTextureKey(itemIconName(itemId)),
      )
      .setDepth(atRow(MARKER_BAND, piece.position.y));
    this.lootSprites.set(piece.id, marker);
    this.mapObjects.push(marker);
  }

  /**
   * O while Oak rings: his one line comes up beside his face and the raid goes
   * on under it - no set, no standing still, not a frame of the walk lost
   * (`ui/oakCall.ts`). O again puts the line away, as it does the set; with
   * nothing ringing O brings the set up, which then opens on what he said.
   * False when there was nothing of his to answer, and O is the set's.
   */
  private answerOaksRing(): boolean {
    if (this.oakCall?.saying) {
      this.oakCall.dismiss();
      audioManager.play('menuClose');
      return true;
    }
    const session = this.runSession;
    const news = session?.oak?.ringing;
    if (!session || news === undefined || session.manager.phase !== RunPhase.InRun || this.pendingHubTransition || this.wireless || this.radioBusy()) {
      return false;
    }
    const things = buildWireless(session, this.askedContext(session));
    const about = ringOpensOn(news, things);
    const thing = things.find((each) => each.id === about);
    if (!thing) {
      return false;
    }
    session.oak = { ...withRingAnswered(session.oak ?? { calls: 0 }), asked: thing.id };
    audioManager.play('select');
    this.oaksCall().say({
      // The set heads the clock with YOU, which is no answer on its own: there the player's own face says it.
      ...(thing.figure === 'player' ? {} : { name: thing.name }),
      ...(thing.tone === 'red' || thing.tone === 'green' ? { tone: thing.tone } : {}),
      picture:
        thing.figure === 'player'
          ? { face: { key: this.walkingTexture(), frame: getIdleFrame('down'), headY: CHARACTER_HEAD_PIXEL_Y } }
          : this.compassPicture(thing),
      say: thing.say,
    });
    return true;
  }

  /** Oak's call, made the first time he rings or is answered. */
  private oaksCall(): OakCall {
    this.oakCall ??= new OakCall(this, this.reducedMotion);
    return this.oakCall;
  }

  /** A frame of Oak's call: under a box, a screen or a scene change it waits, and a ring answered some other way is over. */
  private tendOaksCall(deltaMs: number): void {
    const call = this.oakCall;
    if (!call) {
      return;
    }
    if (call.ringing && this.runSession?.oak?.ringing === undefined) {
      call.hide();
      return;
    }
    // Ringing already as a hunter comes: he goes down for them, and is back once they are gone.
    const hunted = this.hunterHasTheStage();
    if (hunted && call.ringing) {
      this.oakStoodAside = true;
      call.hide();
      return;
    }
    if (!hunted && this.oakStoodAside) {
      this.oakStoodAside = false;
      if (this.runSession?.oak?.ringing !== undefined && !call.saying) {
        call.ring();
      }
    }
    call.update(deltaMs, this.radioBusy() || this.wireless !== undefined || Boolean(this.mapScreen || this.revealScreen) || this.pendingHubTransition);
  }

  /**
   * O in a raid: Oak's wireless comes up (`callOak`), and O again puts it
   * away. Pressed while something else is being read it does nothing: the box
   * on screen is what is being answered.
   */
  private answerRadioKey(): void {
    if (this.wireless) {
      this.hangUp();
      return;
    }
    // The screen is already going dark for a fight or a door, or a box is up: nothing to open over it.
    if (this.radioBusy()) {
      return;
    }
    if (this.targetTile) {
      this.radioDue = true;
      return;
    }
    this.callOak();
  }

  /** Whether something on screen already owns the box or the frame. */
  private radioBusy(): boolean {
    return (
      this.dialogBox.visible ||
      this.trainerPrompt !== undefined ||
      this.cutscene !== undefined ||
      this.fishing !== undefined ||
      this.isWarping ||
      this.pendingVoyage !== undefined ||
      this.voyaging !== undefined ||
      this.pendingTrainerBattle !== undefined ||
      this.pendingWildBattle !== undefined
    );
  }

  /**
   * Calls Professor Oak: his wireless comes up over the bottom of the raid
   * with a key for each thing out here, tuned to what the compass is after -
   * or to the way home, while the compass is on that (`objectives/oakWireless.ts`).
   */
  private callOak(): void {
    const session = this.runSession;
    if (!session || session.manager.phase !== RunPhase.InRun || this.pendingHubTransition || this.wireless || this.radioBusy()) {
      return;
    }
    const context = this.askedContext(session);
    const built = buildWireless(session, context);
    const asked = session.oak?.asked;
    // A ring answered: the set opens on what the news was about.
    const rung = session.oak?.ringing === undefined ? undefined : ringOpensOn(session.oak.ringing, built);
    // Faced and asked: the set opens on what is in front of the player (`withFaced`).
    const faced = rung === undefined ? this.facedForOak(session, built) : undefined;
    const front = faced ? withFaced(built, faced, session, context) : undefined;
    const things = front?.things ?? built;
    audioManager.play('menuOpen');
    this.showIdlePose();
    this.wireless = new OakWireless(this, {
      things,
      // The first call opens on what the compass is after; a later one on what was asked last, while it is still out here.
      opensOn: rung ?? front?.opensOn ?? (!context.compassOut && asked !== undefined && things.some((thing) => thing.id === asked) ? asked : wirelessOpensOn(things, context)),
      mast: context.mast,
      sweep: (session.oak?.calls ?? 0) === 0,
      // The player as they are dressed, facing the screen.
      player: { key: this.walkingTexture(), frame: getIdleFrame('down'), headY: CHARACTER_HEAD_PIXEL_Y },
      onAsk: (thing) => this.askedOak(thing),
    });
    this.wirelessTuned = false;
    // What the compass was sent after is kept: a set looked at again changes nothing.
    session.oak = { ...withRingAnswered(session.oak ?? {}), calls: (session.oak?.calls ?? 0) + 1, asked: this.wireless.current().id };
  }

  /**
   * What Oak is told when he is asked something. Every way he names - in his
   * words and on the set's dial - is the way the needle under the clock would
   * point for it: a few steps along the walk there, round the cliff rather
   * than at it. Worked out from the straight line, Oak said "A bike, to the
   * west" while the needle pointed north up the road, and four of five fresh
   * players were sent two ways (usability retest, 15 Dec 2026). Asked only as
   * he answers: the compass asks the set what it is after every step, and
   * needs only where things are.
   */
  private askedContext(session: ActiveRunSession): WirelessContext {
    return { ...this.wirelessContext(session), towards: (target: GridPosition) => this.needleLeadTo(target) };
  }

  /**
   * What the player stands facing, for a call made at it (`WirelessFaced`): a
   * boss's shut gate, a locked box, the glittering grass or a way out's ride
   * on the tile in front, a guard or its cache within a few tiles ahead, or
   * anything else the set already has a key for on that tile.
   */
  private facedForOak(session: ActiveRunSession, things: readonly WirelessThing[]): WirelessFaced | undefined {
    const mapId = this.currentMap.id;
    const guards = this.guardsHere();
    const pois = this.poisHere();
    let tile = this.currentTile;
    for (let step = 1; step <= OAK_FACED_GUARD_REACH; step += 1) {
      tile = nextTileFromDirection(tile, this.facing);
      const at = tile;
      const here = (other: GridPosition): boolean => other.x === at.x && other.y === at.y;
      const guard = guards.find((each) => here(each.position) || pois.some((poi) => poi.id === each.guards.poiId && here(poi.position)));
      if (guard) {
        return { kind: 'guard', at, name: pokemonName(guard.species).toUpperCase() };
      }
      if (step === 1) {
        const shimmer = session.plan?.shimmer;
        if (shimmer && !session.shimmerMet && session.plan?.insertion.mapId === mapId && here(shimmer.position)) {
          return { kind: 'glitter', at };
        }
        const exit = (session.plan?.extractionPoints ?? []).find((point) => point.mapId === mapId && here(point.position));
        if (exit) {
          return { kind: 'ride', at, label: exit.label, vehicle: rideOnMap(this.currentMap, exit.position).vehicle, open: this.isExtractionOpen(exit) };
        }
        const doors = this.openedDoorKeys();
        const gate = gatesForMap(mapId).find((each) => each.bossId !== undefined && each.tiles.some(here) && !isGateOpen(each, doors));
        if (gate) {
          const keeper = this.trainerEncounters.find((encounter) => encounter.bossId === gate.bossId && encounter.mapId === mapId);
          const badge = gate.bossId === undefined ? undefined : gymOf(gate.bossId)?.badge;
          return { kind: 'gate', at, label: gate.label, ...(keeper ? { keeper: keeper.position } : {}), ...(badge ? { badge: badge.toUpperCase() } : {}) };
        }
        const known = things.find((thing) => thing.at !== undefined && here(thing.at));
        if (known) {
          return { kind: 'thing', id: known.id };
        }
        if (pois.some((poi) => poi.locked === true && here(poi.position) && !this.activatedPoiIds.has(poi.id) && !isLandmarkWorked(poi.id, this.completedContracts))) {
          return { kind: 'box', at };
        }
      }
      if (this.isBlocked(at)) {
        return undefined;
      }
    }
    return undefined;
  }

  /**
   * Oak rings (`objectives/oakRings.ts`): the hunters have come out, the job
   * is done and wants taking home, or there is a minute left. His key beside
   * the game lights and rings once (`touchShortcuts`), his face comes up in the
   * corner with it (`ui/oakCall.ts`), and the raid goes on; O then has him say
   * it (`answerOaksRing`). Each rings once a raid, and waits while the set or
   * a box is up, or a hunter is what is happening (`hunterHasTheStage`).
   */
  private listenForOakNews(remainingMs: number, contractSteps: readonly string[]): void {
    const session = this.runSession;
    if (!session || this.wireless || this.radioBusy() || this.hunterHasTheStage()) {
      return;
    }
    const contract = session.plan?.contract;
    const pack = this.hunterPackHere();
    const news = oakNewsDue(
      {
        hunterOut: pack ? pack.cameOut === true : this.hunterArrived !== null,
        jobDone: contract !== undefined && remainingMarkers(contract, contractSteps).length === 0,
        remainingMs,
        enraged: session.manager.isEnraged,
      },
      session.oak?.rang,
    );
    if (news === undefined) {
      return;
    }
    session.oak = withRing(session.oak ?? { calls: 0 }, news);
    this.oakRangAtMs = this.time.now;
    audioManager.play('oakRings');
    this.oaksCall().ring();
  }

  /**
   * Whether a hunter is what is happening: coming out, being looked at, or
   * close on the player's heels, which is whenever the screen's edge is red
   * (`world/hunterWarning.ts`). Oak's news keeps until it is not, so his gold
   * and their red are never up together.
   */
  private hunterHasTheStage(): boolean {
    if (this.moment || this.eyesDue) {
      return true;
    }
    const cameOutAtMs = Math.max(this.hunterArrived?.atMs ?? Number.NEGATIVE_INFINITY, this.packCameOutAtMs);
    return this.time.now - cameOutAtMs < HUNTER_WARNING_ARRIVAL_MS || (!this.hunterState.defeated && !this.hunterLostYou() && trailStrength(this.hunterStepsAway()) > 0);
  }

  /** A key, a pin or an arrow tuned the set to another thing: a click, and a hunter close by is heard. */
  private askedOak(thing: WirelessThing): void {
    audioManager.play(thing.hot ? 'hunterNear' : 'select');
    this.wirelessTuned = true;
    if (this.runSession?.oak) {
      this.runSession.oak = { ...this.runSession.oak, asked: thing.id };
    }
  }

  /** The set's keys: left and right tune it, and OK or BACK puts it away. A click off the set puts it away too. */
  private workWireless(deltaMs: number): void {
    const set = this.wireless;
    if (!set) {
      return;
    }
    set.advance(deltaMs);
    const clickedAway = this.boxClicked;
    this.boxClicked = false;
    if (
      this.keyPresses.justPressed(this.controls.left) ||
      this.keyPresses.justPressed(this.controls.a) ||
      this.keyPresses.justPressed(this.controls.up) ||
      this.keyPresses.justPressed(this.controls.w)
    ) {
      set.step(-1);
      return;
    }
    if (
      this.keyPresses.justPressed(this.controls.right) ||
      this.keyPresses.justPressed(this.controls.d) ||
      this.keyPresses.justPressed(this.controls.down) ||
      this.keyPresses.justPressed(this.controls.s)
    ) {
      set.step(1);
      return;
    }
    if (clickedAway || this.keyPresses.justPressed(this.controls.back) || this.isInteractionPressed()) {
      this.hangUp();
    }
  }

  /**
   * The save's progress for the wireless, read again only when the stored save
   * has changed: the compass asks the set what it is after at every step, and
   * a whole save is not parsed for a step.
   */
  private progressForWireless(): RaidProgress | undefined {
    const saves = new SaveManager();
    const stamp = saves.stamp();
    if (!this.progressRead || this.progressRead.stamp !== stamp) {
      this.progressRead = { stamp, progress: saves.load()?.raidProgress };
    }
    return this.progressRead.progress;
  }

  /**
   * Everything Oak's wireless is told about the raid as it stands (`objectives/oakWireless.ts` says what he makes of it).
   * `way` is where the compass is going: the raid's own, unless the compass itself is asking (`raidWay`).
   */
  private wirelessContext(session: ActiveRunSession, way: RaidWay = this.raidWay()): WirelessContext {
    const map = this.currentMap;
    const progress = this.progressForWireless();
    // A place is named once the player has stood in it, or a local has filled it in on THE MAP.
    const named = new Set<string>();
    for (const index of [...knownOnChart(map.id, map.width, progress), ...(session.trodden ?? [])]) {
      const name = districtAt(map.id, { x: index % map.width, y: Math.floor(index / map.width) })?.name;
      if (name) {
        named.add(name);
      }
    }
    const snapshot = session.manager.snapshot();
    const standing = (this.party?.pokemon ?? []).filter((pokemon) => !pokemon.isFainted);
    const yours = standing.length === 0 ? undefined : Math.max(...standing.map((pokemon) => pokemon.level));
    const stepsTo = walkingStepsFrom(this.currentTile, this.collisionData, playerLinks(map));
    const gym = gymOutOfTheCloud(this.nextGymHere(), (session.plan?.clouded?.length ?? 0) > 0, stepsTo);
    const leader = gym ? nextGym([...(session.plan?.defeatedBosses ?? []), ...this.bossesBeatenThisRaid()]) : undefined;
    const hard = this.hardHunterHere();
    const hardRival = hard ? hunterRival(hard.hunter.rivalId) : undefined;
    // Written as the catch begins (`recordHunterMet`), so one who caught the player this raid is met already.
    const met = (rivalId: string): boolean => progress?.huntersMet?.includes(rivalId) === true;
    const first = this.catchComesNext();
    const firstAt = first && this.entityHeldTiles(first)[0];
    const hunter = this.hunterForWireless(session, yours, met);
    return {
      currentMapId: map.id,
      currentPosition: this.currentTile,
      // Headings across a door point at the door (`areaRoutes.ts`).
      towards: (target: GridPosition) => wayTowards(map, this.currentTile, target),
      stepsTo,
      place: (tile: GridPosition) => {
        const place = placeAt(map.id, tile);
        return place ? { ...(named.has(place.name) ? { name: place.name } : {}), ...(place.look ? { look: place.look } : {}) } : undefined;
      },
      activatedPoiIds: new Set(this.activatedPoiIds),
      favoursInHand: favoursInHand(progress),
      carried: (itemId: string) => this.bag.count(itemId),
      ...this.nearestOpenExitHere(),
      ride: (exit: GridPosition) => rideOnMap(map, exit).vehicle,
      ...(() => {
        const held = this.missionRideHeld();
        return this.rideWaitsForPidgey() ? { rideWaitsFor: 'a PIDGEY' } : held === undefined ? {} : { rideWaitsFor: missionThingSaid(held) };
      })(),
      ...(() => {
        const mission = session.plan?.guidedMission;
        const at = mission?.cache === undefined ? undefined : this.guidedMissionWhere();
        return mission && at ? { keptThing: { itemId: mission.itemId, position: at } } : {};
      })(),
      nextStop: (stops) => nearestByWalk(map, this.currentTile, stops),
      ...(gym && leader
        ? {
            nextGym: {
              building: gym.building,
              ...(gym.design ? { design: gym.design } : {}),
              inside: gym.inside,
              met: progress?.gymsMet?.includes(leader.bossId) === true,
              possessive: leader.possessive,
              ...(gym.levels ? { levels: gym.levels } : {}),
            },
          }
        : {}),
      ...(hard && hardRival
        ? {
            hardHunter: {
              name: hardRival.name,
              position: { ...hard.hunter.position },
              design: hardRival.design,
              possessive: hardRival.possessive,
              met: met(hardRival.id),
            },
          }
        : {}),
      ...(way.stake ? { stake: { words: prizeWords(way.stake), position: way.stake.position, itemId: way.stake.itemId } } : {}),
      ...(first && firstAt ? { firstCatch: { name: getSpeciesById(FIRST_CATCH_SPECIES)?.name ?? FIRST_CATCH_SPECIES, position: firstAt } } : {}),
      compassOut: way.mark?.out === true,
      ...(way.gym ? { gymLeads: true } : {}),
      ...(hunter ? { hunter } : {}),
      mast: hasHunterIntel(session.workshopUpgrades),
      you: {
        remainingMs: session.manager.remainingMs(),
        enraged: session.manager.isEnraged,
        packEmpty: snapshot.foundItems.length === 0 && snapshot.caughtPokemon.length === 0,
        packFull: !this.bag.wouldTakeFind('potion'),
        shortClock: session.manager.snapshot().durationMs <= OPENING_RAID_DURATION_MS,
        hurt: standing.length > 0 && standing.every((pokemon) => pokemon.currentHp * 2 < pokemon.maxHp),
      },
    };
  }

  /**
   * Whoever is after the player, for the wireless: where they are, how near,
   * and the team they would field against the party as it stands. With nobody
   * on the trail and nobody just shaken off it is the nearest hunter out on
   * the map, who has not seen the player. Nothing while none is out, and
   * nothing once the raid's hunter is beaten.
   */
  private hunterForWireless(session: ActiveRunSession, yours: number | undefined, met: (rivalId: string) => boolean): WirelessHunter | undefined {
    if (this.hunterState.defeated) {
      return undefined;
    }
    const distance = this.hunterStepsAway();
    const lostForMs = this.hunterBlindMs();
    const offTheScent = this.playerIsHidden() && isHunterOffTheScent(this.hunterState, this.currentTile);
    const here = this.currentTile;
    const idle = distance === null && lostForMs === null && !offTheScent;
    // GIOVANNI has a key of his own.
    const prowler = idle
      ? this.hunterPackHere()
          ?.hunters.filter((each) => isAbroad(each) && !isHardHunter(each.rivalId))
          .sort(
            (one, other) =>
              Math.abs(one.position.x - here.x) + Math.abs(one.position.y - here.y) - Math.abs(other.position.x - here.x) - Math.abs(other.position.y - here.y),
          )[0]
      : undefined;
    if (idle && !prowler) {
      return undefined;
    }
    const rival = prowler ? hunterRival(prowler.rivalId) : this.hunterRival();
    const at = prowler ? prowler.position : distance === null ? null : (this.hunterPackHere()?.lead(this.currentTile)?.position ?? this.hunterState.position);
    const team = session.plan?.hunter ? this.hunterFight(rival).party.filter((pokemon) => !pokemon.isFainted) : [];
    return {
      name: rival.name,
      design: rival.design,
      possessive: rival.possessive,
      met: met(rival.id),
      ...(at ? { position: { ...at } } : {}),
      distance,
      ...(prowler ? { prowling: true } : {}),
      alertDistance: HUNTER_ALERT_DISTANCE,
      ...(lostForMs === null ? {} : { lostForMs }),
      ...(offTheScent ? { offTheScent: true } : {}),
      ...(session.manager.isEnraged ? { enraged: true } : {}),
      grassTellsMs: isTallGrassInMap(this.currentMap, this.currentTile) ? (this.hunterPackHere()?.trampledLeftMs(this.currentTile) ?? null) : null,
      ...(team.length > 0 ? { team: { species: team.map((pokemon) => pokemon.base.id), level: Math.max(...team.map((pokemon) => pokemon.level)) } } : {}),
      ...(yours === undefined ? {} : { yours }),
    };
  }

  /**
   * The compass under the clock (`world/raidCompass.ts`): gold to where the
   * raid is going and green to the way out (`raidWay`), its needle a few steps
   * along the walk there. The moment it changes from one to the other the
   * needle spins once round the dial and the rim lights, so the switch is seen
   * without a word. Null with nowhere to point, and while anything is being read.
   */
  private raidCompassView(): CompassView | null {
    const hidden = this.cutscene !== undefined || this.trainerPrompt !== undefined || this.isWarping || this.runSession?.manager.phase !== RunPhase.InRun;
    const mark = hidden ? null : this.raidWay().mark;
    if (!mark) {
      return null;
    }
    const way = this.raidWay();
    const thing = this.compassThingFor(way);
    // Red to a hunter the player asked about: where not to go.
    const mode: CompassMode = mark.out ? 'out' : way.asked?.tone === 'red' ? 'hunter' : 'job';
    // The needle spins when what it is for changes, and when it is sent after another thing.
    if (this.compassMode !== undefined && (this.compassMode !== mode || this.compassThingId !== thing?.id)) {
      this.compassSwitchedAtMs = this.time.now;
    }
    this.compassMode = mode;
    this.compassThingId = thing?.id;
    const point = compassPoint(this.currentTile, { x: Math.floor(mark.lead.x / TILE_SIZE), y: Math.floor(mark.lead.y / TILE_SIZE) });
    const since = this.compassSwitchedAtMs === null ? null : this.time.now - this.compassSwitchedAtMs;
    const still = prefersReducedMotion();
    // The switch's spin draws the needle itself; any other turn is a swing.
    const spinning = point !== null && !still && since !== null && since < COMPASS_SWITCH_MS;
    if (spinning) {
      this.compassNeedle.hold(point);
    }
    return {
      mode,
      point: point === null ? null : spinning ? compassNeedlePoint(point, since, still) : this.compassNeedle.aim(point, this.time.now, still),
      ...(since !== null && since < COMPASS_FLASH_MS ? { flash: true } : {}),
      ...(thing ? { picture: this.compassPicture(thing) } : {}),
    };
  }

  /**
   * The thing the compass is after, for its picture: what the player asked
   * for, else the raid's own errand as it stands on Oak's wireless. The set is
   * only asked again when the errand or where it lies has changed, never for
   * a step along the way to it.
   */
  private compassThingFor(way: RaidWay): WirelessThing | undefined {
    if (way.asked) {
      return way.asked;
    }
    const session = this.runSession;
    if (!session || !way.mark || way.errand === undefined) {
      return undefined;
    }
    const key = `${this.currentMap.id}:${way.errand}:${way.mark.target.x},${way.mark.target.y}`;
    // A fight rebuilds the world's grid, and may have changed the picture: a leader met has a face.
    if (this.errandThing?.key !== key || this.errandThing.grid !== this.collisionData) {
      this.errandThing = { key, grid: this.collisionData, thing: compassThing(this.wirelessThings(session, way), way.errand, undefined).thing };
    }
    return this.errandThing.thing;
  }

  /** A thing's picture for the compass: the one it has on Oak's wireless (`OakWireless.dress`). */
  private compassPicture(thing: WirelessThing): CompassPicture {
    if (thing.unmet) {
      return { pin: thing.tone ?? 'red' };
    }
    if (thing.figure && thing.figure !== 'player') {
      return { face: { key: characterDesignTextureKey(thing.figure), frame: 0, headY: getCharacterDesign(thing.figure).headPixelY } };
    }
    return { icon: thing.icon ?? 'poke-ball' };
  }

  /**
   * Where the raid is going, worked out once for the compass and Oak's radio
   * alike, so the two can never send a player two ways. The six-character
   * playtest of 1 Nov found the faults this closes, when the job chip and the
   * gold arrow it was later replaced by each worked it out: the chip named a
   * job's stop or an exit while the arrow went off after money, and a stake the
   * pack had refused kept the arrow on it until the clock ran out.
   *
   * A job carried on this raid is the way: stop by stop, then out by the exit
   * that banks it, because a job is what Oak's board and Bill's standing are paid
   * in. With no job it is the next gym, or the stake, by the money on the way to
   * it, for as long as the pack would take it and nobody is after the player;
   * once it is taken, cannot go in, or is run from - or there is nothing else -
   * it is the nearest way out, and on every raid in its last minute
   * (`compassLeaving`). Worked out again only when the tile, the pack or the
   * job has changed.
   */
  private raidWay(): RaidWay {
    if (!this.runSession || this.runSession.manager.phase !== RunPhase.InRun) {
      return NO_WAY;
    }
    // Called for as the thing is lifted, the ride is on the compass as Oak says so (`letThemHoldIt`).
    if (this.rideToBeSaid) {
      return this.wayCache ?? NO_WAY;
    }
    const hunted = this.isHunted();
    // At 0:00 the hunters are ENRAGED and there are 15 seconds to get out: no
    // job, stake or gym can be finished in that, and the arrow then kept pointing at
    // them - from one step beside WESTWARD ROAD it said STAKE 1: E, away from
    // the exit, while the red chip counted down (scenario loop, 23 Nov 2026).
    const enraged = this.runSession.manager.isEnraged;
    // In the last minute the compass is for the way out, and in the last thirty
    // seconds for nothing else whatever is asked, as it is through the enrage
    // (`world/raidCompass.ts`).
    // But never to a ride still at anchor for a mission's thing (`missionRideHeld`).
    const clock = { remainingMs: this.runSession.manager.remainingMs(), enraged };
    const rideWaits = this.rideIsHeld();
    const leaving = !rideWaits && compassLeaving(clock);
    const heldOut = !rideWaits && compassHeldOut(clock);
    const exit = this.nearestExitCue();
    const contractSteps = this.runSession.manager.snapshot().contractSteps;
    const follows = this.runSession.oak?.follows;
    const key = [
      this.currentMap.id,
      `${this.currentTile.x},${this.currentTile.y}`,
      // The step ahead keeps to the way the player is facing while that still shortens the walk (`aheadOnWalk`).
      this.facing,
      hunted,
      leaving,
      heldOut,
      this.collectedLootIds.size,
      exit?.label,
      contractSteps.length,
      this.activatedPoiIds.size,
      this.bag.revision,
      // The square's Pidgey walks about, and the compass follows it.
      (() => {
        const figure = this.catchComesNext();
        const at = figure && this.entityHeldTiles(figure)[0];
        return figure ? `${figure.id}@${at?.x},${at?.y}` : '';
      })(),
      // The catch made, which puts the choice after it (`choosingAfterTheCatch`).
      // A catch on the retry changes nothing above - both of the square's
      // Pidgey are tried before the fight, so the figure was gone already -
      // and the compass kept the money it had found before Oak said the catch
      // was made: TAKE ₽10 ON THE WAY TO ₽75, east, while Oak said WESTWARD
      // ROAD, and the hunter came (first-hour playtest, 2 Dec 2026).
      this.runSession.firstCatch?.caught === true,
      // The guided mission's ride called in, which turns the compass from its thing to the way home.
      this.runSession.missionRideCalled === true,
      // What the player sent the compass after; a hunter walks while the player stands, so that is asked four times a second.
      follows ?? '',
      follows === 'hunter' || follows === 'hard-hunter' ? Math.floor(this.time.now / 250) : '',
    ].join(':');
    if (key === this.wayCacheKey && this.wayFieldsGrid === this.collisionData && this.wayBag === this.bag) {
      return this.wayCache;
    }
    if (this.wayFieldsGrid !== this.collisionData) {
      this.wayFieldsGrid = this.collisionData;
      this.wayFields.clear();
      this.routeFields.clear();
    }
    this.wayCacheKey = key;
    this.wayBag = this.bag;
    // A raid out for a guided mission is for its thing and then home, whatever
    // job it carries: Oak has just said which way the ride is, and a compass
    // turning to the job instead sent the player the other way (key raid, 5 Dec 2026).
    const job = this.runSession.plan?.guidedMission ? undefined : this.contractTarget(contractSteps);
    let cue: string | undefined;
    let tile: GridPosition | undefined;
    let out = false;
    let after: WorldLoot | undefined;
    let toGym = false;
    let errand: CompassErrand = 'home';
    // Carrying a mission's thing, a gym's door is passed by: Ship's Bell in
    // the pack, the compass turned at CERULEAN GYM's door, led in to MISTY,
    // and back in again from every step out of the door (newcomer bug hunt,
    // 5 Dec 2026). Walked in anyway, the leader is still pointed to inside.
    const gymDoor = hunted || leaving || this.carryingTheMissionThing() ? undefined : this.gymDoorNear();
    const leader = hunted || leaving || gymDoor ? undefined : this.leaderHere();
    const catchFigure = hunted || leaving || gymDoor || leader ? undefined : this.catchComesNext();
    // The mission's thing the raid is out for is the way until it is got,
    // whoever is after the player: only the last minute turns it for home.
    // Turned once a hunter was nearer than the thing, it sent a raid in two
    // home without BILL's OLD AMBER, three minutes and more still on the clock
    // and nobody ever caught up (985 raids played through, 22 Dec 2026).
    const guided = leaving || catchFigure ? undefined : this.guidedMissionThing();
    if (leaving) {
      cue = exit ? `OUT NOW VIA ${exit.label.toUpperCase()}: ${exit.heading}` : undefined;
      tile = exit?.position;
      out = true;
    } else if (gymDoor) {
      ({ cue, tile } = gymDoor);
      toGym = true;
      errand = 'gym';
    } else if (leader) {
      // Inside, the leader is what the walk here was for, and the needle
      // points at them across the room: the room is the gym's own puzzle, and
      // its trainers stand on the ways through it.
      ({ cue, tile } = leader);
      errand = 'gym';
    } else if (catchFigure) {
      // A new save's first raid begins with a catch (`world/firstCatch.ts`), until Oak sends them on (`catchComesNext`).
      tile = this.entityHeldTiles(catchFigure)[0] ?? catchFigure.position;
      cue = `${FIRST_CATCH_CUE}: ${this.headingTo(tile)}`;
      errand = 'catch';
    } else if (guided) {
      tile = guided.position;
      cue = `${ITEMS[guided.itemId].displayName.toUpperCase()}: ${this.headingTo(tile)}`;
      errand = `favour:${guided.itemId}`;
    } else if (job) {
      ({ cue, tile, out } = job);
      errand = out ? 'home' : 'job';
    } else {
      const trail = this.lootForCurrentMap().filter((loot) => isStakeTrail(loot));
      // A raid out for a held mission is for its thing: once that is got, the compass is on the ride home it called.
      const stake = hunted || this.runSession.plan?.guidedMission?.held ? undefined : this.stakeAhead(trail);
      if (
        stake &&
        exit &&
        (this.choosingAfterTheCatch(exit.position, stake.stake.position) || this.choosingAfterTheThing(exit.position, stake.stake.position))
      ) {
        // Just after the catch, with Oak sending the player out, or with a
        // mission's thing just got: the cue says both, and the compass is on
        // the way out until the player walks towards the money.
        cue = `OUT: ${exit.heading} · OR ${prizeWords(stake.stake).toUpperCase()}: ${this.headingTo(stake.stake.position)}`;
        tile = exit.position;
        out = true;
      } else if (stake) {
        cue = `${stakeWayWords(stake.stake, stake.onTheWay)}: ${this.headingTo(stake.stake.position)}`;
        tile = stake.onTheWay?.position ?? stake.stake.position;
        after = stake.stake;
        errand = 'prize';
      } else {
        // Nothing left to be out for, or a hunter after you: the way out.
        tile = exit?.position;
        out = true;
      }
    }
    const own: RaidWay = {
      ...(cue === undefined ? {} : { cue }),
      errand,
      mark: tile ? this.wayMarkTo(tile, out) : null,
      ...(after === undefined ? {} : { stake: after }),
      ...(toGym ? { gym: true as const } : {}),
    };
    // The last thirty seconds are for the way out, and a new save's first catch for the catch, whatever was asked.
    const held = heldOut || catchFigure !== undefined;
    this.wayCache = follows !== undefined && !held ? this.wayAsked(this.runSession, own, follows) : own;
    return this.wayCache;
  }

  /** Everything on Oak's wireless as the raid stands, for the compass: the set's own list, worked out against `way`. */
  private wirelessThings(session: ActiveRunSession, way: RaidWay): readonly WirelessThing[] {
    return buildWireless(session, this.wirelessContext(session, way));
  }

  /**
   * The raid's own way, turned to what the player tuned Oak's wireless to and
   * put it away on (`compassThing`). A thing asked for that is got or gone is
   * forgotten, and the compass is the raid's own again.
   */
  private wayAsked(session: ActiveRunSession, own: RaidWay, follows: string): RaidWay {
    const { thing, asked } = compassThing(this.wirelessThings(session, own), own.errand, follows);
    if (asked && thing?.at) {
      return {
        ...own,
        cue: `${thing.name}: ${this.headingTo(thing.at)}`,
        // Green to a way out, whichever one was asked for.
        mark: this.wayMarkTo(thing.at, thing.tone === 'green'),
        asked: thing,
      };
    }
    if (session.oak) {
      session.oak = oakFollowing(session.oak);
    }
    return own;
  }

  /**
   * The chip's line inside the next gym, while its leader is still to beat: who
   * to find and which way. The arrow led a friend up to FUCHSIA GYM and, the
   * moment they were through the door, turned green and pointed back out of it
   * to the nearest exit, with KOGA standing at the end of the room (persona
   * playtest, 23 Nov 2026).
   */
  private leaderHere(): { readonly cue: string; readonly tile: GridPosition } | undefined {
    const gym = nextGym([...(this.runSession?.plan?.defeatedBosses ?? []), ...this.bossesBeatenThisRaid()]);
    const room = gym && this.currentMap.areas?.find((area) => area.name === gym.building);
    if (!gym || !room || this.currentArea() !== room) {
      return undefined;
    }
    const boss = this.trainerEncounters.find(
      (encounter) => encounter.trainer.id === gym.bossId && encounter.mapId === this.currentMap.id,
    );
    if (!boss || this.defeatedTrainerIds.has(boss.trainer.id)) {
      return undefined;
    }
    return { cue: `${gym.leader.toUpperCase()}: ${this.headingTo(boss.position)}`, tile: boss.position };
  }

  /**
   * The next gym, while its door is a few steps off - or from anywhere it can be
   * walked to, on a raid that carries no job: what the compass is after
   * there, whatever else the raid is for, until the player walks on. A raid
   * with no job is out for the gym, and the friends of the 22 Nov AI playtests
   * who went out with NO JOB were sent after coins while they hunted for it.
   * A raid that carries a job keeps the compass on the job until the door is
   * near: led to the gym the whole way once the first jobs were banked (#688),
   * three of the retest's five friends were walked off a job they held, a
   * sealed dispatch among them. A new save's first raid carries no job and is
   * Oak's walk-through (`RunPlan.stagedChase`), so it is left to its stake. The radio
   * names the gym by a compass bearing, and the last of the walk is where it
   * failed: on GULL STRAND the caption over the front showed from several
   * tiles, only one of them is the door, and seven of tester 3's sessions
   * hunted for it, three giving up (AI playtest, 22 Nov 2026). Aimed at a tile
   * inside, so the mark leads to the doorstep and then points into the door
   * (`wayMarkTo`, `doorwayTowards`).
   */
  private gymDoorNear(): { readonly cue: string; readonly tile: GridPosition } | undefined {
    const gym = this.nextGymHere();
    if (!gym) {
      return undefined;
    }
    // Counted to the doorstep, not into the room: the walk inside is the gym's own.
    const doorway = doorwayTowards(this.currentMap, this.currentTile, gym.inside);
    if (!doorway) {
      return undefined;
    }
    const plan = this.runSession?.plan;
    // A raid out for a mission is out for its thing, not the gym: carrying no
    // job, the parcel's raid was sent to CERULEAN GYM from the landing (free
    // play's playtest, 5 Dec 2026).
    const outForTheGym = plan !== undefined && !plan.contract && !plan.guidedMission && !plan.pidgeyMission && plan.stagedChase !== true;
    // Near means the gym's own door. The first door on the walk can be a cave
    // between: on a job, measured to GREYSTONE CAVES' mouth the gym won outside
    // it and the job won inside, and the arrow walked the critic in and out of
    // that door until the clock ran out (critic's review, 6.12, 25 Nov 2026).
    const areas = this.currentMap.areas ?? [];
    if (!outForTheGym && placedAreaAt(areas, doorway.arrives) !== placedAreaAt(areas, gym.inside)) {
      return undefined;
    }
    const steps = this.wayField(doorway.stand)[this.currentTile.y]?.[this.currentTile.x] ?? -1;
    const reach = outForTheGym ? Number.POSITIVE_INFINITY : GYM_DOOR_NEAR_STEPS;
    if (steps < 0 || steps > reach) {
      return undefined;
    }
    return { cue: `${gym.building.toUpperCase()}: ${this.headingTo(gym.inside)}`, tile: gym.inside };
  }

  /**
   * The stake still to take and the next piece of the trail on the way to it, or
   * undefined once it is taken or the pack would not take it as it stands. What
   * would not go in is never what the compass is after: it lets go and points out,
   * and stepping onto it says how many squares to free.
   */
  private stakeAhead(trail: readonly WorldLoot[]): { readonly stake: WorldLoot; readonly onTheWay?: WorldLoot } | undefined {
    const left = trail.filter((loot) => !this.collectedLootIds.has(loot.id) && this.bag.wouldTakeFind(loot.itemId, loot.quantity));
    const stake = left.find((loot) => isStake(loot));
    if (!stake) {
      return undefined;
    }
    const field = this.wayField(stake.position);
    const here = field[this.currentTile.y]?.[this.currentTile.x] ?? -1;
    // The next piece still ahead: never back for money walked past.
    const ahead = left
      .filter((loot) => !isStake(loot) && (field[loot.position.y]?.[loot.position.x] ?? -1) >= 0 && (here < 0 || field[loot.position.y][loot.position.x] < here))
      .sort((one, other) => field[other.position.y][other.position.x] - field[one.position.y][one.position.x]);
    return ahead[0] ? { stake, onTheWay: ahead[0] } : { stake };
  }

  /** The tile the compass's needle would point at for `target` from here (`wayMarkTo`'s lead), or `target` itself stood on it. */
  private needleLeadTo(target: GridPosition): GridPosition {
    const mark = this.wayMarkTo(target, false);
    return mark ? { x: Math.floor(mark.lead.x / TILE_SIZE), y: Math.floor(mark.lead.y / TILE_SIZE) } : target;
  }

  /** The way mark to a tile, from a room or a cave by the door that leads to it; none when the player is on it. */
  private wayMarkTo(tile: GridPosition, out: boolean): RaidWay['mark'] {
    if (tile.x === this.currentTile.x && tile.y === this.currentTile.y) {
      return null;
    }
    const worldTile = (at: GridPosition): GridPosition => ({
      x: at.x * TILE_SIZE + TILE_SIZE / 2,
      y: at.y * TILE_SIZE + TILE_SIZE / 2,
    });
    // Through another place's doorway, the walk goes to where it is pressed
    // from, and stood there the compass points into it (`doorwayTowards`).
    const doorway = doorwayTowards(this.currentMap, this.currentTile, tile);
    const links = playerLinks(this.currentMap);
    // Along the cheapest walk, which keeps to the road and off the grass
    // where it can (`world/compassRoute.ts`).
    const costs = this.routeCosts();
    const aim = !doorway
      ? aheadOnWalk(this.routeField(tile), this.currentTile, tile, links, this.facing, costs)
      : this.currentTile.x === doorway.stand.x && this.currentTile.y === doorway.stand.y
        ? doorway.into
        : aheadOnWalk(this.routeField(doorway.stand), this.currentTile, doorway.stand, links, this.facing, costs);
    // The compass looks a few steps along the same walk, so it points round a
    // cliff rather than into it; with no walk from here, straight at the thing.
    const ahead = !doorway
      ? aheadAlongWalk(this.routeField(tile), this.currentTile, undefined, costs)
      : this.currentTile.x === doorway.stand.x && this.currentTile.y === doorway.stand.y
        ? doorway.into
        : aheadAlongWalk(this.routeField(doorway.stand), this.currentTile, undefined, costs);
    const lead = ahead.x === this.currentTile.x && ahead.y === this.currentTile.y ? (doorway?.stand ?? tile) : ahead;
    return {
      target: worldTile(tile),
      aim: worldTile(aim),
      lead: worldTile(lead),
      out,
    };
  }

  /**
   * Whether a step onto `next` goes the compass's way: one step shorter on
   * the walk to what it is after, read off the walk the compass already keeps
   * (`wayField`). Asked as the step starts (`world/arrowRoutes.ts`).
   */
  private stepShortensArrowWalk(next: GridPosition): boolean {
    const mark = this.runSession ? this.raidWay().mark : null;
    if (!mark) {
      return false;
    }
    const field = this.routeField({ x: Math.floor(mark.target.x / TILE_SIZE), y: Math.floor(mark.target.y / TILE_SIZE) });
    const here = field[this.currentTile.y]?.[this.currentTile.x] ?? -1;
    const there = field[next.y]?.[next.x] ?? -1;
    return here > 0 && there >= 0 && there < here;
  }

  /**
   * What each tile costs the compass's walk on this map now: grass dearer, and
   * dearest the shimmering patch and the ground every guard still standing
   * above a fresh team's level holds (`outlevelsAFreshTeam`), its own tile and
   * its reach (`guardedTiles`). Priced only by grass, the needle led mission
   * 4's team from the front door into THE POWDER STORE's level 11 ONIX, a
   * certain loss for the team a friend has there, and the walk ahead it reports
   * (`next`, which the playtester walks) took mission 8's WATERING CAN out
   * under THE APPLE CART's DODUO with a lane as short a row north (the mid-game
   * look, 10 Dec 2026; `world/missionWalk.ts`). So it leads round such a guard
   * wherever there is a way round, and through only where there is none; a
   * guard met is gone, and the walk is priced again without it. A gentle guard
   * stays on the road, to teach the rule with a fight every starter wins.
   */
  private routeCosts(): StepCosts {
    const shimmer = this.shimmerHere();
    const guards = this.guardsHere().filter((guard) => outlevelsAFreshTeam(guard.level));
    // The patch and the guards still standing, by name: the world rebuilt after
    // a fight lists the same guards afresh, and the compass must not search the
    // whole map again for that (`consecutiveRaids.test.ts`), only once somebody
    // has been met.
    const avoid = `${shimmer ? `${shimmer.x},${shimmer.y}` : ''}|${guards.map((guard) => guard.id).join(',')}`;
    const known = this.routeCostsFor;
    if (known && known.grid === this.collisionData && known.avoid === avoid) {
      return known.costs;
    }
    const guarded = guardedTiles(guards, (tile) => this.guardGroundBlocked(tile));
    const costs = compassStepCosts(this.currentMap.tallGrass, this.collisionData[0]?.length ?? 0, [...(shimmer ? [shimmer] : []), ...guarded]);
    this.routeCostsFor = { grid: this.collisionData, avoid, costs };
    this.routeFields.clear();
    return costs;
  }

  /** The cheapest walk to a tile from anywhere in its place (`routeDistances`): what the compass points along. */
  private routeField(tile: GridPosition): readonly Int32Array[] {
    const costs = this.routeCosts();
    const key = `${tile.x},${tile.y}`;
    const known = this.routeFields.get(key);
    if (known) {
      return known;
    }
    const field = routeDistances(this.collisionData, tile, costs, playerLinks(this.currentMap));
    if (this.routeFields.size >= WAY_FIELDS_KEPT) {
      this.routeFields.clear();
    }
    this.routeFields.set(key, field);
    return field;
  }

  /** Walking steps to a tile from anywhere in its place, kept for the raid's handful of targets. */
  private wayField(tile: GridPosition): readonly Int32Array[] {
    const key = `${tile.x},${tile.y}`;
    const known = this.wayFields.get(key);
    if (known) {
      return known;
    }
    // Over the map's doorways too: a walk that only goes through a cave does
    // not reach the player otherwise, and the compass points at the target
    // across the cliffs (`aheadOnWalk`).
    const field = stepDistances(this.collisionData, tile, new Set(), playerLinks(this.currentMap));
    if (this.wayFields.size >= WAY_FIELDS_KEPT) {
      this.wayFields.clear();
    }
    this.wayFields.set(key, field);
    return field;
  }

  /** O, OK, BACK or a click off the set: it goes at once, and the walk picks up where it stopped. */
  private hangUp(): void {
    this.putWirelessAway();
    this.spentPresses.spendHeld(this.directionKeys);
    audioManager.play('menuClose');
  }

  /**
   * Takes the set down, however it came to go. Tuned to a thing and put away,
   * the compass under the clock follows that thing from here (`compassThing`);
   * left on one with nowhere to point at - YOU - it goes back to the raid's
   * own errand. A set only looked at changes nothing.
   */
  private putWirelessAway(): void {
    const left = this.wireless?.current();
    // A thing only in front of the player (`FACED_ID`) is not somewhere to be sent: the compass keeps what it had.
    if (left && left.id !== FACED_ID && this.wirelessTuned && this.runSession?.oak) {
      this.runSession.oak = oakFollowing(this.runSession.oak, left.at ? left.id : undefined);
      this.wayCacheKey = '';
    }
    this.wirelessTuned = false;
    this.wireless?.destroy();
    this.wireless = undefined;
  }

  /**
   * The open exit the fewest walking steps away and which way it is, for the
   * compass. The compass is drawn every frame and the search walks the
   * whole map, so it is asked again only when the player's tile, the map or
   * which exits are open has changed.
   */
  private nearestExitCue(): { readonly label: string; readonly heading: string; readonly position: GridPosition } | undefined {
    const exits = (this.runSession?.plan?.extractionPoints ?? []).filter((point) => point.mapId === this.currentMap.id);
    const open = exits.filter((point) => this.isExtractionOpen(point)).map((point) => point.label).join('|');
    const key = `${this.currentMap.id}:${this.currentTile.x},${this.currentTile.y}:${open}`;
    if (this.exitCueKey !== key || this.exitCueGrid !== this.collisionData) {
      this.exitCueKey = key;
      this.exitCueGrid = this.collisionData;
      const exit = this.nearestOpenExitHere().nearestOpenExit;
      this.exitCue = exit ? { label: exit.label, heading: this.headingTo(exit.position), position: exit.position } : undefined;
    }
    return this.exitCue;
  }

  /** The open exit the fewest walking steps from the player, for Oak's wireless. */
  private nearestOpenExitHere(): { readonly nearestOpenExit?: { readonly label: string; readonly position: GridPosition } } {
    const exit = nearestOpenExit(
      (this.runSession?.plan?.extractionPoints ?? []).filter((point) => point.mapId === this.currentMap.id),
      this.currentTile,
      this.collisionData,
      (point) => this.isExtractionOpen(point),
      this.currentMap.links,
    );
    return exit ? { nearestOpenExit: { label: exit.label, position: exit.position } } : {};
  }

  /**
   * Where a carried job sends the player, and how the corner chip says it: the
   * next contract stop and which way it is, or - once every stop is made - the
   * exit that actually banks the contract. A contract that only banks one way
   * must say so on the map, not only in the guide, because the temptation is a
   * gate the player is walking past. The compass follows it (`raidWay`), and
   * turns green for the walk out.
   */
  private contractTarget(contractSteps: readonly string[]): JobWay | undefined {
    const contract = this.runSession?.plan?.contract;
    if (!contract) {
      return undefined;
    }
    if (this.currentMap.id !== contract.mapId) {
      return { cue: `TRAVEL TO ${worldMapName(contract.mapId).toUpperCase()}`, out: false };
    }
    const outstanding = remainingMarkers(contract, contractSteps);
    if (outstanding.length === 0) {
      if (contract.requiredExitLabel) {
        return this.requiredExitTarget(contract.requiredExitLabel);
      }
      // The job is done and only walking out banks it, so the way names the
      // way out - with an empty pack it fell through to FIND LOOT, THEN
      // EXTRACT, which sends a player holding a finished survey off looking.
      const exit = this.nearestExitCue();
      return exit
        ? { cue: `BANK VIA ${exit.label.toUpperCase()}: ${exit.heading}`, tile: exit.position, out: true }
        : { cue: 'GET OUT TO BANK THE JOB', out: true };
    }
    // A box the pack cannot fill is passed by, and a job whose every stop is
    // one leaves the compass to the raid's other ends: with no Poké Balls on a
    // POKé BALL RUN it pointed at OAK'S BOX from the landing, and once there
    // said HERE for the rest of the raid while the box refused (the new-player
    // hunt, 6 Dec 2026). A ball picked up on the way turns it back.
    const fillable = outstanding.filter(
      (marker) => missingCarryIn(marker.carriedIn ?? [], (itemId) => this.bag.count(itemId)).length === 0,
    );
    if (fillable.length === 0) {
      return undefined;
    }
    // The stop the player is closest to, so the compass changes as they move:
    // straight within one place, the walk through the doors from a room, cave
    // or tunnel (`areaRoutes.ts`) - counted straight along the grid, a player
    // in a room was sent to whichever stop lay nearest the column it is laid at.
    const next = nearestByWalk(this.currentMap, this.currentTile, fillable)!;
    const remaining = outstanding.length > 1 ? ` (${outstanding.length} LEFT)` : '';
    return { cue: `${next.cue}: ${this.headingTo(next.position)}${remaining}`, tile: next.position, out: false };
  }

  /**
   * The way once a contract's stops are made and only one exit banks it: which
   * way that exit is, or - while a landmark still seals it - which way the
   * landmark is, because walking to a shut gate with the job in hand is the
   * one wrong turn this contract is built round.
   */
  private requiredExitTarget(label: string): JobWay {
    const exit = this.extractionPointsForCurrentMap().find((point) => point.label === label);
    if (!exit) {
      return { cue: `BANK VIA ${label}`, out: true };
    }
    const seal = exit.requirement;
    const sealedBy =
      seal?.kind === 'poi-activated' && !this.isExtractionOpen(exit)
        ? this.currentMap.pois.find((poi) => poi.id === seal.poiId)
        : undefined;
    if (sealedBy) {
      return { cue: `${sealedBy.label}: ${this.headingTo(sealedBy.position)}, THEN ${label}`, tile: sealedBy.position, out: false };
    }
    return { cue: `BANK VIA ${label}: ${this.headingTo(exit.position)}`, tile: exit.position, out: true };
  }

  /**
   * A new save's first landing is looked at before it is talked over: a town, and
   * a PIDGEY hopping by, for `LANDING_BREATH_MS` with nothing new on the screen and
   * the clock standing still (`advanceRunClock`). Oak rings when it is over, or as
   * soon as they have taken a step. His box was typing over the bottom of the town
   * half a second after the best fall in the game (the first ten minutes watched as
   * one film, 22 Dec 2026).
   */
  private breatheOnLanding(deltaMs: number): void {
    if (this.landingBreathMs === undefined || this.targetTile || this.dialogBox.visible) {
      return;
    }
    this.landingBreathMs -= deltaMs;
    if (this.landingBreathMs > 0 && !this.runSession?.stepsTaken) {
      return;
    }
    this.landingBreathMs = undefined;
    this.showFirstDeploymentBriefing();
  }

  private showFirstDeploymentBriefing(): void {
    const briefing = this.landingBriefing();
    if (briefing === null) {
      return;
    }
    this.openingBriefingOpen = true;
    // Clear of the player, who is read against it: a landing by the map's
    // bottom edge (THE STRAND) stands where the camera cannot centre them, and
    // the box at the bottom hid them for the whole briefing.
    this.seatDialog([this.currentTile, ...this.pidgeySpokenOf(briefing)]);
    this.dialogBox.showMessages([...briefing]);
  }

  /** The word this raid opens on, once: null when there is none, or it has been said. */
  private landingBriefing(): readonly string[] | null {
    const session = this.runSession;
    const contract = session?.plan?.contract;
    // The raid for a PIDGEY carries no job, and Oak says the one thing to do on it.
    // The one after it, JOY's bag and the first fright, opens on nothing at all: she
    // has just said what she wants, to their face. The first raid of a save with no
    // missions is told what a raid is instead.
    const firstRaid = session?.plan?.pidgeyMission === true || (session?.plan?.stagedChase === true && !session.plan.guidedMission);
    // A guided mission's raid lands on Oak's word about it (`Errand.landing`):
    // mission 2's, that the MEOWTH has the key and the compass goes to it.
    // Lost with the last raid, the thing is in the bag where the player fell, and Oak says so.
    const mission = session?.plan?.guidedMission;
    // A save that lost its first raid without a catch is taught it again, and
    // the catch is the first thing to do: its mission is named once it is made
    // (`firstCatchCaughtForMissionLines`), as on the first raid. Their own
    // things lying where they fell come before it (`catchComesNext`).
    const catchAgain = !firstRaid && session?.plan?.catchLesson === true && this.catchComesNext() !== undefined;
    const missionLanding =
      firstRaid || !mission
        ? undefined
        : mission.cache === LOST_HAUL_BAG_ID
          ? [haulLandingLine(missionThingSaid(mission.itemId))]
          : ERRANDS.find((errand) => errand.id === mission.errandId)?.landing;
    const landing = catchAgain && !contract ? FIRST_CATCH_LANDING_LINES : missionLanding;
    if (!session || (!contract && !firstRaid && !landing) || session.firstDeploymentBriefingShown) {
      return null;
    }
    session.firstDeploymentBriefingShown = true;
    this.briefingSaid = landing ?? (contract ? this.contractBriefing(contract, catchAgain) : this.catchComesNext() ? FIRST_CATCH_LANDING_LINES : FIRST_RAID_BRIEFING);
    return this.briefingSaid;
  }

  /** A job's own word as its raid lands: what it is, and what the pack is short of for it. */
  private contractBriefing(contract: RaidContract, catchAgain: boolean): readonly string[] {
    // A contract that needs supplies out of the pack says so before the first
    // step, because arriving at the drop without them wastes the whole raid -
    // after the briefing, never instead of it, or the raid opens without saying
    // where the drop is or which key is Oak (playtest 47).
    // The catch taught again comes first, because the compass goes to it first.
    // The compass passes a drop the pack cannot fill (`contractTarget`), so Oak
    // says so, and never first that it points there: "The compass points to
    // it." followed by "Until you have them, the compass passes it by." told
    // the player two things about one compass (free-play hunt, 6 Dec 2026).
    const missing = missingCarryIn(contractCarryIn(contract), (itemId) => this.bag.count(itemId));
    return [
      ...(catchAgain ? FIRST_CATCH_LANDING_LINES : []),
      ...(missing.length === 0
        ? [contract.deploymentBriefing]
        : [contract.deploymentBriefingShort ?? contract.deploymentBriefing, shortOfTheDropLine(missing)]),
    ];
  }

  /**
   * What stops a trainer seeing further. Terrain only: a figure standing in the
   * lane is not cover, because a rule the player cannot see is not a rule they
   * can play around, and the shaded ground has to stay true whoever is on it.
   */
  private isSightBlocked(tile: GridPosition): boolean {
    return this.collisionData[tile.y]?.[tile.x] !== false;
  }

  /**
   * The price of walking a watched route. The player turns to face whoever
   * caught them and the fight starts from the intro lines, which is the same
   * path as speaking to a trainer - what differs is who started it.
   */
  private tryTrainerChallengeAt(tile: GridPosition, lead: readonly string[] = []): boolean {
    const watcher = findWatchingTrainer(this.trainersForCurrentMap(), tile, (candidate) =>
      this.isSightBlocked(candidate),
    );
    if (!watcher) {
      return false;
    }

    this.dropTrainerGlint(watcher.trainer.id);
    if (isPlanetStandoff(watcher)) {
      this.planetGranny?.comeInTwo();
      this.planetNet?.throwIt();
    }
    const noFight = this.findNoMeowth(watcher);
    if (!noFight) {
      this.pendingTrainerBattle = {
        trainer: this.asFought(watcher),
        introLines: watcher.introLines,
        isHunter: false,
      };
    }
    const lines = noFight ? lead : [...lead, ...watcher.introLines];
    if (watcher.alongside) {
      // Whichever of the two has the player in their look comes up to them, and the other one with them.
      const { caughtBy = 0, walks } = standoffApproach(watcher, tile, (candidate) => this.isBlocked(candidate), standoffOf(watcher)?.net);
      const ids = [watcher.trainer.id, alongsideId(watcher.trainer.id)];
      const [from, ...path] = walks[caughtBy];
      const other = caughtBy === 0 ? 1 : 0;
      const [otherFrom, ...otherPath] = walks[other];
      if (noFight) {
        this.emptyBallDue = walks.map((walk) => walk[walk.length - 1]);
      }
      this.playCutscene(
        trainerApproachCutscene(ids[caughtBy], from, watcher.facing, tile, lines, { from, path, facing: watcher.facing }, { id: ids[other], from: otherFrom, path: otherPath }),
      );
      return true;
    }
    this.playCutscene(
      trainerApproachCutscene(
        watcher.trainer.id,
        watcher.position,
        watcher.facing,
        tile,
        lines,
        planTrainerApproach(watcher.position, watcher.facing, tile, watcher.sightRange ?? 0),
      ),
    );
    return true;
  }

  /**
   * Starts an authored beat, on the tick that called for it.
   *
   * Nothing is posed here by hand: the cutscene's own first instant is played
   * immediately, with no time passing, so the turn and the sting land on the
   * tick the player was caught on rather than a frame later - and an opening
   * pose can never disagree with the sequence that owns it. A second cutscene
   * is refused rather than queued: there is no beat in this game a player can
   * reach while another is playing, and a queue would be a way to hold the
   * frame twice.
   */
  private playCutscene(cutscene: Cutscene): boolean {
    if (this.cutscene) {
      return false;
    }
    this.cutscene = {
      player: new CutscenePlayer(cutscene),
      marks: new Map(),
      waitingForPlayer: false,
    };
    this.advanceCutscene(0);
    return true;
  }

  /**
   * Plays one tick of the live cutscene.
   *
   * @returns whether the cutscene still owns this frame. It gives it back while
   * it waits on a line to be read, so `update()` falls through to the dialogue
   * box, and for good once the last beat is done - unless something was held
   * behind that beat, which has this frame: a hunter still beside the player
   * caught them again under the question it had just asked (`askToHandOver`).
   */
  private advanceCutscene(deltaMs: number): boolean {
    const running = this.cutscene;
    if (!running) {
      return false;
    }
    // The box the cutscene raised has been read and closed, which is the answer
    // the waiting beat was waiting for.
    if (running.waitingForPlayer && !this.dialogBox.visible) {
      running.player.dialogueClosed();
    }
    const frame = running.player.advance(deltaMs);
    for (const [actorId, actor] of frame.actors) {
      this.placeCutsceneActor(running.marks, actorId, actor);
    }
    for (const effect of frame.sounds) {
      audioManager.play(effect);
    }
    if (frame.fade) {
      const { to, durationMs } = frame.fade;
      if (to === 'black') {
        this.cameras.main.fadeOut(durationMs, 0, 0, 0);
      } else {
        this.cameras.main.fadeIn(durationMs, 0, 0, 0);
      }
    }
    if (frame.speech) {
      this.interrupt(frame.speech.lines, frame.speech.about);
    }
    for (const flight of frame.flights) {
      this.sendFlying(flight);
    }
    this.tendStampDust(running, frame.landings, deltaMs);
    running.waitingForPlayer = frame.waitingForPlayer;
    if (frame.done) {
      this.endCutscene();
      // A guard's beat ends on its lunge and not on a line, so there is no box
      // to close for the fight queued behind it to start on.
      if (running.resolutionHeld || (this.pendingWildBattle && !this.dialogBox.visible)) {
        this.handleRunResolutionComplete();
        return true;
      }
      return false;
    }
    return !frame.waitingForPlayer;
  }

  /**
   * The ground under somebody stamping: a thud, a pixel's shake, and the dust
   * of the player's own landing thrown up round their feet (`dustAt`).
   */
  private tendStampDust(running: NonNullable<typeof this.cutscene>, landings: readonly GridPosition[], deltaMs: number): void {
    if (running.dust) {
      running.dust.sinceMs += deltaMs;
    }
    const landed = landings.at(-1);
    if (landed) {
      audioManager.play('landThud');
      if (prefersReducedMotion()) {
        return;
      }
      this.cameras.main.shake(STAMP_SHAKE_MS, STAMP_SHAKE_PX / this.scale.height);
      if (!running.dust) {
        const graphics = this.add.graphics();
        this.mapObjects.push(graphics);
        running.dust = { graphics, sinceMs: 0, at: landed };
      }
      running.dust.sinceMs = 0;
      running.dust.at = landed;
    }
    const dust = running.dust;
    if (!dust) {
      return;
    }
    dust.graphics.clear().setDepth(atRow(FIGURE_BAND, dust.at.y) + 0.0005);
    for (const puff of dustAt(dust.sinceMs, true)) {
      dust.graphics.fillStyle(puff.light ? DUST_LIGHT_INK : DUST_DARK_INK, 1);
      dust.graphics.fillRect((dust.at.x + 0.5) * TILE_SIZE + puff.x, (dust.at.y + 1) * TILE_SIZE - 2 + puff.y, puff.size, puff.size);
    }
  }

  /**
   * A picture a beat sends off an actor to its seat on the raid's screen: off
   * the actor's head, where the figure is drawn, to wherever the HUD seats it.
   */
  private sendFlying(flight: CutsceneFlight): void {
    const figure = this.npcSprites.get(flight.actor);
    const bounds = figure?.visible && typeof figure.getBounds === 'function' ? figure.getBounds() : null;
    const from = bounds ? this.onTheGlass(bounds.centerX, bounds.top) : this.onTheGlass((flight.from.x + 0.5) * TILE_SIZE, flight.from.y * TILE_SIZE);
    if (flight.picture === 'rival-ace') {
      this.aceFlight = { from, atMs: this.time.now, durationMs: flight.durationMs };
    }
  }

  /** BLUE's starter's face in the air, how far along, while it is (`RaidHudState.aceArriving`). */
  private aceArriving(): { readonly from: { readonly x: number; readonly y: number }; readonly progress: number } | null {
    const flight = this.aceFlight;
    if (!flight) {
      return null;
    }
    const progress = (this.time.now - flight.atMs) / flight.durationMs;
    return progress >= 0 && progress < 1 ? { from: flight.from, progress } : null;
  }

  /** One actor, this instant: where it stands, which way it looks, its mark. */
  private placeCutsceneActor(
    marks: Map<string, Phaser.GameObjects.Graphics>,
    actorId: string,
    actor: CutsceneActorFrame,
  ): void {
    if (actorId === PLAYER_ACTOR) {
      // A cutscene may only turn the player - see `checkCutscene` - so their
      // tile is untouched here and only the pose changes.
      this.facing = actor.facing;
      this.showIdlePose();
    } else {
      // Through the one place figures are stood, so a Pokemon in a beat - a
      // guard's charge - stands on its icon's feet and not a person's.
      const lift = prefersReducedMotion() ? 0 : (actor.lift ?? 0);
      this.placeFigure(actorId, actor.x, actor.y - lift, actor.facing, { visible: actor.visible });
    }
    if (!actor.emote) {
      marks.get(actorId)?.destroy();
      marks.delete(actorId);
      return;
    }
    let mark = marks.get(actorId);
    if (!mark) {
      mark = this.add.graphics().setDepth(overTheTrees(actor.y, 0.1));
      this.mapObjects.push(mark);
      this.paintSpottedMark(mark);
      marks.set(actorId, mark);
    }
    this.placeSpottedMark(mark, actor.x, actor.y, actor.emote.elapsedMs, this.pokemonSoles?.get(actorId));
  }

  /**
   * The beat is over - or the thing it was leading to has taken over: a battle,
   * the result screen, the next raid on this same scene instance. Either way
   * the marks come down and nothing is left holding the frame.
   */
  private endCutscene(): void {
    for (const mark of this.cutscene?.marks.values() ?? []) {
      mark.destroy();
    }
    this.cutscene?.dust?.graphics.destroy();
    this.cutscene = undefined;
  }

  /** Drawn a pixel at a time, like the player's own marks, so it stays as crisp as the art. */
  private paintSpottedMark(mark: Phaser.GameObjects.Graphics): void {
    for (const { colour, x, y, width, height } of SPOTTED_BOXES) {
      mark.fillStyle(colour, 1).fillRect(x, y, width, height);
    }
  }

  /** Over the trainer's head; it pops up three pixels high and settles. */
  private placeSpottedMark(
    mark: Phaser.GameObjects.Graphics,
    tileX: number,
    tileY: number,
    elapsedMs: number,
    /**
     * A Pokemon's, whose icon hangs from its feet and stands lower than a
     * person: its mark sits on its own head, not at a person's height beside
     * it, where a guard's mark beside the player read as the player's own.
     */
    pokemonSole?: number,
  ): void {
    const pop = elapsedMs < 90 ? 3 : 0;
    mark.setPosition(
      tileX * TILE_SIZE + TILE_SIZE / 2 - 5,
      pokemonSole === undefined
        ? tileY * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET - 14 - pop
        : (tileY + 1) * TILE_SIZE + pokemonSole - POKEMON_MARK_ABOVE_SOLE - pop,
    );
  }

  /**
   * The interact key at a trainer opens a question, not a fight.
   *
   * Speaking to an authored trainer used to commit the player silently: two
   * lines of flavour and then a battle with no exit, discovered from inside it.
   * The commitment is kept - see `../world/trainerEngagement` for why a trainer
   * that could be declined mid-fight would make every route it prices free -
   * and what is added is the sentence before it.
   */
  private askForTrainerChallenge(encounter: RunTrainerEncounter): void {
    const prompt = trainerChallengePrompt(this.namedOnSight(encounter), standoffOf(encounter)?.spokenTo ?? encounter.introLines[spokenLineIndex(encounter.introLines)]);
    this.trainerPrompt = new ChoicePrompt(this, {
      ...speechBox(this.scale),
      lines: prompt.lines,
      options: prompt.options,
      selected: prompt.selected,
      onChoose: (index) => this.resolveTrainerChallenge(encounter, index === 0),
    });
  }

  /** In a try, the clock chip also says how to leave it for the map maker. */
  /** BLUE's starter by the clock, if he has said it comes (`rivalAceView`). */
  private rivalAceNow(tone: RaidClockTone, enraged: boolean): RivalAceView | null {
    return rivalAceView({
      starter: this.runSession?.plan?.hunter?.rivalStarter,
      shown: this.rivalAceShown,
      tone,
      cameAndWent: enraged && this.hunterState.defeated && this.hunterState.enrageAnswered === true,
    });
  }

  private withTryHint(view: RaidClockView): RaidClockView {
    const attempt = currentTry();
    return attempt ? { ...view, label: tryClockLabel(view.label, attempt.rules) } : view;
  }

  /** Escape in a try: back to the map maker, asked first (`maker/tryIt.ts`). */
  private askToLeaveTry(): void {
    this.showIdlePose();
    this.trainerPrompt = new ChoicePrompt(this, {
      ...speechBox(this.scale),
      lines: LEAVE_TRY_PROMPT.lines,
      options: LEAVE_TRY_PROMPT.options,
      selected: LEAVE_TRY_PROMPT.selected,
      onChoose: (index) => {
        this.trainerPrompt?.destroy();
        this.trainerPrompt = undefined;
        if (index !== 1) {
          audioManager.play('cancel');
          return;
        }
        // Nothing of a try is kept but the walk, and this one did not walk
        // out: the maker takes the try down as it opens (`MapMakerScene.create`).
        this.isWarping = true;
        this.cameras.main.fadeOut(180, 0, 0, 0);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          this.scene.start('mapmaker', { tried: true });
        });
      },
    });
  }

  private askGiftNickname(pokemon: Pokemon): void {
    this.pendingGiftNickname = undefined;
    this.beingNamed = pokemon;
    const prompt = giftNicknamePrompt(pokemon.base.name);
    this.trainerPrompt = new ChoicePrompt(this, {
      ...speechBox(this.scale),
      lines: prompt.lines,
      options: prompt.options,
      selected: prompt.selected,
      onChoose: (index) => this.answerGiftNickname(pokemon, index === 0),
    });
  }

  /**
   * The naming screen is a menu over the world, so the world waits under it as
   * it does under the pack: no clock, no hunter, while a name is typed.
   */
  private answerGiftNickname(pokemon: Pokemon, naming: boolean): void {
    this.trainerPrompt?.destroy();
    this.trainerPrompt = undefined;
    if (!naming) {
      audioManager.play('cancel');
      this.nameSettled();
      return;
    }
    this.scene.pause();
    openNamingScreen(this, { pokemon }, (typed) => {
      pokemon.giveNickname(typed);
      this.scene.resume();
      this.nameSettled();
    });
  }

  /** The nickname question is over with: on with what a raid taken up was still to say. */
  private nameSettled(): void {
    this.beingNamed = undefined;
    const lines = this.saidAfterNaming?.() ?? [];
    this.saidAfterNaming = undefined;
    if (lines.length > 0) {
      this.interrupt(lines);
    }
  }

  private resolveTrainerChallenge(encounter: RunTrainerEncounter, accepted: boolean): void {
    this.trainerPrompt?.destroy();
    this.trainerPrompt = undefined;
    if (!accepted) {
      // Backing away says nothing: the box closing is the answer, and the
      // player walks on with the next key.
      audioManager.play('cancel');
      return;
    }

    audioManager.play('trainerSpotted');
    this.dropTrainerGlint(encounter.trainer.id);
    if (this.findNoMeowth(encounter)) {
      this.emptyBallDue = trainerStandsOn(encounter);
      return;
    }
    this.pendingTrainerBattle = {
      trainer: this.asFought(encounter),
      introLines: encounter.introLines,
      isHunter: false,
    };
    // The spoken line was the question; the rest is said before the fight.
    const asked = standoffOf(encounter)?.spokenTo ? -1 : spokenLineIndex(encounter.introLines);
    if (isPlanetStandoff(encounter)) {
      this.planetGranny?.comeInTwo();
      this.planetNet?.throwIt();
      this.planetTug?.stop();
    }
    const rest = encounter.introLines.filter((_, index) => index !== asked);
    if (rest.length > 0) {
      this.dialogBox.showMessages([...rest]);
    } else {
      this.handleRunResolutionComplete();
    }
  }

  private handleTrainerPromptInput(): void {
    const prompt = this.trainerPrompt;
    if (!prompt) {
      return;
    }
    if (
      this.keyPresses.justPressed(this.controls.left) ||
      this.keyPresses.justPressed(this.controls.a) ||
      this.keyPresses.justPressed(this.controls.up) ||
      this.keyPresses.justPressed(this.controls.w)
    ) {
      if (prompt.moveSelection(-1)) {
        audioManager.play('select');
      }
      return;
    }
    if (
      this.keyPresses.justPressed(this.controls.right) ||
      this.keyPresses.justPressed(this.controls.d) ||
      this.keyPresses.justPressed(this.controls.down) ||
      this.keyPresses.justPressed(this.controls.s)
    ) {
      if (prompt.moveSelection(1)) {
        audioManager.play('select');
      }
      return;
    }
    if (this.promptAnswersFrom !== undefined && this.time.now < this.promptAnswersFrom) {
      return;
    }
    if (this.promptBacksTo !== undefined && this.keyPresses.justPressed(this.controls.back)) {
      prompt.answer(this.promptBacksTo);
      return;
    }
    if (this.isInteractionPressed()) {
      prompt.confirm();
    }
  }

  private isBlocked(tile: GridPosition): boolean {
    return (
      this.collisionData[tile.y][tile.x] ||
      this.barredExitAt(tile) !== undefined ||
      this.entitiesHolding(tile).length > 0 ||
      this.trainerStoodOn(tile) !== undefined ||
      this.soreLoserOn(tile) ||
      this.theirsToWalkRound(tile) ||
      (this.isHunterOnCurrentMap() &&
        this.hunterState.position!.x === tile.x &&
        this.hunterState.position!.y === tile.y) ||
      this.hunterPackHere()?.hunterAt(tile) !== undefined ||
      this.racerStandsOn(tile)
    );
  }

  /**
   * Whether this step is a run. Only ever true in an explorer run: a map that
   * is 64 by 72 is a long way at 150ms a tile when what you are there to do is
   * look at the far corner of it, and the raid clock is charged for the time
   * either way - so outside that mode this is a lever on difficulty and is not
   * offered.
   */
  private isRunning(): boolean {
    return isPlaytestRun() && this.controls?.run?.isDown === true;
  }

  private beginStep(targetTile: GridPosition): void {
    this.stepFollowsArrow = this.stepShortensArrowWalk(targetTile);
    this.kickHeels(targetTile);
    this.targetTile = targetTile;
    this.stepProgress = 0;
    // A ridden tile is quicker and is still one step: the hunter, the grass
    // and the watch all pay for it as they pay for a walked one.
    this.stepDurationMs = stepDurationFor(this.riding, this.isRunning() ? PLAYTEST_RUN_DIVISOR : null);
    this.hopping = false;
    this.partner?.follow(this.currentTile, targetTile);

    this.stepStart.set(
      this.currentTile.x * TILE_SIZE,
      this.currentTile.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET,
    );
    this.stepEnd.set(targetTile.x * TILE_SIZE, targetTile.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET);

    this.player.play(this.playerWalkKey(), true);
    this.beginLastStep(targetTile);
  }

  /**
   * Slows the world for a step on to a ride that will take the player home: open,
   * and with nothing to ask first. Never in a friend's room, whose clock is
   * everybody's.
   */
  private beginLastStep(target: GridPosition): void {
    if (!LAST_STEP || this.reducedMotion || this.runSession?.manager.phase !== RunPhase.InRun || friendRoom()?.room) {
      return;
    }
    const point = this.extractionPointsForCurrentMap().find(({ position }) => position.x === target.x && position.y === target.y);
    if (!point || !this.isExtractionOpen(point) || this.wrongRideQuestion(point) !== null) {
      return;
    }
    this.lastStep = new LastStep(this.stepDurationMs);
    audioManager.play('lastStep');
    // Any press lets it go. The key walked in on is still held, and only repeats.
    const letGo = (event?: KeyboardEvent): void => {
      if (event?.repeat) {
        return;
      }
      this.endLastStep();
      this.input?.keyboard?.off('keydown', letGo);
      this.input?.off?.('pointerdown', tapped);
    };
    const tapped = (): void => letGo();
    this.input?.keyboard?.on?.('keydown', letGo);
    this.input?.on?.('pointerdown', tapped);
  }

  /** The world's own time for this frame: all of it, but for the last step of a raid. */
  private slowedForLastStep(deltaMs: number): number {
    if (!this.lastStep) {
      return deltaMs;
    }
    const worldMs = this.lastStep.advance(deltaMs);
    if (this.lastStep.over) {
      this.endLastStep();
    } else {
      this.paceTheWorld(this.lastStep.pace);
    }
    return worldMs;
  }

  private endLastStep(): void {
    if (this.lastStep) {
      this.lastStep = null;
      this.paceTheWorld(1);
    }
  }

  private paceTheWorld(pace: number): void {
    if (this.player?.anims) {
      this.player.anims.timeScale = pace;
    }
    if (this.tweens) {
      this.tweens.timeScale = pace;
    }
  }

  /**
   * Goes over a ledge, if the player is standing on one facing the way down.
   *
   * It is a whole step of the raid - the clock is charged for the time it
   * takes, the landing rolls tall grass and works whatever it lands on exactly
   * as a walked tile does - and it is refused the moment anything is standing
   * where it would land. What it is not is reversible: `ledgeHopAt` only ever
   * answers the authored direction, so walking back up the bank is the wall it
   * has always been.
   */
  private tryLedgeHop(facing: Direction): boolean {
    const hop = ledgeHopAt(this.currentMap.id, this.currentTile, facing);
    if (!hop) {
      return false;
    }
    if (
      hop.landing.x < 0 ||
      hop.landing.y < 0 ||
      hop.landing.x >= this.bounds.width ||
      hop.landing.y >= this.bounds.height ||
      this.isBlocked(hop.landing)
    ) {
      return false;
    }
    this.facing = facing;
    this.pushingAgainst = null;
    // Nobody stands behind a ledge's landing but the bank, so the partner goes
    // after the player into the brow and comes out again on their next step.
    this.partner?.tuckIn();
    this.beginStep(hop.landing);
    this.stepDurationMs = LEDGE_HOP_DURATION_MS;
    this.hopping = true;
    audioManager.play('ledgeHop');
    return true;
  }

  /**
   * What a step sounds of. The player's own feet, now and then (`feel/ownFeet.ts`);
   * something louder over them in the last ten seconds; and stepping *into* tall
   * grass rustles, because that is the step that puts a risk under your feet.
   * Never every step: that is the kind of thing Olly turned the music off
   * to be rid of. Anything the step goes on to find - loot, a wild Pokemon, a
   * door - takes the rustle's channel and is heard instead of it.
   */
  private soundFootstep(from: GridPosition): void {
    const heard = stepHeard(this.raidEnding, this.runSession?.stepsTaken ?? 0);
    if (heard !== null) {
      audioManager.play('lastSteps', { loudness: heard });
    }
    // Every other step in the last ten seconds, as those are.
    if (OWN_FEET && this.runSession && (heard !== null || this.raidEnding === 0)) {
      const foot = (this.ownFeet ??= new OwnFeet()).step({
        ground: this.currentMap.terrain[this.currentTile.y]?.[this.currentTile.x],
        stoodMs: this.setOffAfterMs,
        hunted: this.hunterStepsAfter() !== null,
        riding: this.riding,
        last: heard !== null,
      });
      this.setOffAfterMs = 0;
      if (foot) {
        audioManager.play(foot.name, { loudness: foot.loudness, pitch: foot.pitch });
      }
    }
    if (
      entersTallGrass(
        isTallGrassInMap(this.currentMap, from),
        isTallGrassInMap(this.currentMap, this.currentTile),
      )
    ) {
      audioManager.play('grassRustle');
    }
  }

  private advanceStep(deltaMs: number): void {
    const tick = advanceStepClock(this.stepProgress, deltaMs, this.stepDurationMs);
    this.stepProgress = tick.progress;

    // A hop leaves the ground: the same straight line between the two tiles,
    // lifted over its middle, so the figure goes over the bank rather than
    // sliding through it.
    const rise = this.hopping ? Math.sin(this.stepProgress * Math.PI) * LEDGE_HOP_RISE : 0;
    this.setPlayerPosition(
      Phaser.Math.Linear(this.stepStart.x, this.stepEnd.x, this.stepProgress),
      Phaser.Math.Linear(this.stepStart.y, this.stepEnd.y, this.stepProgress) - rise,
    );

    if (this.stepProgress < 1 || !this.targetTile) {
      return;
    }

    this.stepCarryMs = tick.overflowMs;
    const steppedFrom = this.currentTile;
    this.currentTile = { ...this.targetTile };
    this.targetTile = null;
    this.noteRaceArrival(tick.overflowMs);
    this.boatAwayToldAt = null;
    this.partner?.arrived();
    if (this.runSession) {
      this.runSession.stepsTaken = (this.runSession.stepsTaken ?? 0) + 1;
      this.runSession.repel = stepRepel(this.runSession.repel);
    }
    this.noteWading();
    // A step is the hunter's step: standing still starts counting again from here.
    this.hunterStillMs = 0;
    this.setPlayerPosition(this.stepEnd.x, this.stepEnd.y);
    this.showIdlePose();
    this.saveGame();
    this.soundFootstep(steppedFrom);

    // A race's line is crossed the moment the step onto it lands - before the
    // hunter's catch below, which this same step would otherwise make first and
    // charge to the race (its fight is game time the racer runs on).
    if (this.tryCrossRaceLine()) {
      return;
    }

    // A guard comes at the step that puts the player beside it, before
    // anything on that tile is taken or worked - or gone through: what it
    // guards is had by beating it, never by being quick (`world/guards.ts`).
    if (this.tryGuardCharge()) {
      return;
    }

    const warp = getWarpAt(this.currentMap, this.currentTile, 'step');
    if (warp) {
      this.warp(warp);
      return;
    }

    // Taking something off a watched tile is still being seen taking it: the
    // pickup lands, and the challenge follows it in the same dialogue. Without
    // this the collection returned early and the road could be walked free by
    // whichever tile a generated cache happened to land on.
    //
    // Standing on a landmark works it too, as well as facing it from beside it.
    // Movement has no free turn onto walkable ground, so a landmark whose only
    // approach lane is a dead end could never be faced at all: the Sluice Wheel
    // sits between a hedge and the leat, and the West Culvert it opens had
    // therefore never been openable. Reaching a landmark is the cost of it, not
    // standing on the correct side of it - and it is on the same footing as a
    // pickup here, so a watched landmark cannot be worked for free either.
    //
    // Two things or more on one tile are a pile, searched from the panel once
    // the player stands on it (`openSearchUnderfoot`) rather than picked up
    // whole by the step: what would not fit was refused in the same line as
    // what did, under whichever picture lay on top (Olly, 1 Dec 2026).
    const onAPile = this.isLootAvailable() && isPile(this.pileHere());
    const alone = (line: string | null): readonly string[] | null => (line === null ? null : [line]);
    // A find taken with nothing to read is a step like any other: the hunter
    // still moves on it (`popFind`).
    const picked = onAPile ? null : this.tryCollectLootAt(this.currentTile, true);
    const pickup =
      (picked !== null && picked.length > 0 ? picked : null) ??
      alone(this.tryMakeContractStopAt(this.currentTile)) ??
      alone(this.tryReachDropInAt(this.currentTile));
    const spoken = pickup ?? this.tryActivatePoiAt(this.currentTile, true);
    if (spoken !== null && spoken.length > 0) {
      if (!this.tryTrainerChallengeAt(this.currentTile, spoken)) {
        this.sayWhatWasFound(spoken);
      }
      return;
    }
    // A cache opened with nothing to say: the search panel speaks for it, and
    // a watch over the cache is still a watch.
    if (spoken !== null) {
      this.tryTrainerChallengeAt(this.currentTile);
      return;
    }

    if (this.tryStartHunterBattle()) {
      return;
    }
    this.advanceHunterPursuit();
    if (this.tryStartHunterBattle()) {
      return;
    }

    // Extraction is a deliberate destination, so it beats a random roll. Several
    // authored exits stand in tall grass, and rolling first used to resolve the
    // raid and then start a wild battle in the same tick: the scene the result
    // screen was scheduled on was torn down for the battle, so the raid banked
    // but the player came back to a dead world with no way out of it.
    if (this.tryExtract()) {
      return;
    }

    // A trainer who saw you coming is authored content and beats a dice roll,
    // so the challenge is resolved before the tall grass is.
    if (this.tryTrainerChallengeAt(this.currentTile)) {
      return;
    }

    // Ice carries a step on until something stops it (`slidingFloor.ts`), and
    // nothing rolls for a wild Pokemon until it has.
    if (this.trySlideOn()) {
      return;
    }

    // The shimmering grass is a meeting the player walked to, so it comes
    // before the grass's own roll and takes its place.
    if (this.tryShimmer()) {
      return;
    }

    // The step a Repel runs out on is said and rolls nothing, as FireRed's
    // step script stops the step there.
    if (this.runSession && repelWoreOff(this.runSession.repel)) {
      delete this.runSession.repel;
      this.dialogBox.showMessages([REPEL_WORE_OFF_LINE]);
      return;
    }

    const encounters = this.outForAPidgey() ? undefined : this.encountersAtCurrentTile();
    if (stepRolls(this.currentMap, this.currentTile) && encounters) {
      const rng = this.runSession?.rng;
      // The authored teaching fight replaces the first roll of a first-contract
      // raid, so a new player's opening battle is winnable and explicable.
      const teaching = consumeTeachingEncounter(this.runSession);
      // The fight repeats while the contract is open; the lesson does not. A
      // player who lost their first raid met the same Pidgey with the same
      // three lines explaining a screen they had just spent a raid reading.
      const teachingBattle = teaching !== null && new SaveManager().claimBattleLesson();
      // A step along the compass's way in the places that were nothing but RUN
      // rolls at two thirds of their rate (`world/arrowRoutes.ts`).
      const table = tableForStep(encounters, this.currentMap.id, this.currentTile, this.stepFollowsArrow);
      // FireRed's breather after a fight, and its buff on a long quiet walk
      // (`world/encounterCooldown.ts`): without them a cave stopped a player on
      // the very next step as often as on the twentieth.
      const step =
        teaching === null
          ? rollStepEncounter(
              table,
              this.runSession?.wildCooldown,
              repelWorking(this.runSession?.repel),
              rng === undefined ? undefined : () => rng.next(),
            )
          : null;
      const rolled = teaching ?? step?.wild ?? null;
      // A Repel turns back what is weaker than the lead; the teaching fight is
      // authored, and is met whatever is sprayed.
      const wild =
        rolled && teaching === null && repelKeepsAway(this.runSession?.repel, rolled.level, this.party.pokemon)
          ? null
          : rolled;
      if (this.runSession && step) {
        this.runSession.wildCooldown = step.cooldown;
      }
      if (wild && this.runSession) {
        this.runSession.wildCooldown = FRESH_COOLDOWN;
      }
      if (wild) {
        audioManager.play('encounter');
        this.transitionToBattle({ wild, teachingBattle });
      }
    }
  }

  /**
   * Carries the step just finished on across ice, if it landed on ice and the
   * next tile the same way can be walked onto: a whole step of the raid, taken
   * standing, as FireRed's player slides. Whatever the landing worked, opened
   * or started has already had its turn - a slide only ever continues a step
   * that nothing stopped.
   */
  private trySlideOn(): boolean {
    const terrain = this.currentMap.terrain;
    // A spin begins on an arrow and goes on over plain floor until it stops.
    const spinning = this.spin !== null || spinsOn(terrain[this.currentTile.y]?.[this.currentTile.x]) !== undefined;
    const carried = carriedOn(terrain, this.currentTile, this.spin?.heading ?? this.facing, spinning);
    const next = carried === null ? null : nextTileFromDirection(this.currentTile, carried);
    if (
      carried === null ||
      next === null ||
      next.x < 0 ||
      next.y < 0 ||
      next.x >= this.bounds.width ||
      next.y >= this.bounds.height ||
      this.isBlocked(next)
    ) {
      // Stopped: on a plate, against something, or never carried at all. A
      // spin leaves the player facing the way it was carrying them.
      if (this.spin) {
        this.facing = this.spin.heading;
        this.showIdlePose();
        this.spin = null;
      }
      return false;
    }
    if (spinning) {
      // FireRed's player turns round and round while an arrow carries them,
      // and the spin says so as it starts (`PlaySpinSound`).
      const turn = (this.spin?.turn ?? -1) + 1;
      if (this.spin === null || this.spin.heading !== carried) {
        audioManager.play('spin');
      }
      this.spin = { heading: carried, turn };
      this.facing = carried;
      this.beginStep(next);
      this.player.stop();
      this.player.setFrame(this.playerIdleFrame(SPIN_TURNS[turn % SPIN_TURNS.length]));
      return true;
    }
    this.beginStep(next);
    this.player.stop();
    this.player.setFrame(this.playerIdleFrame(this.facing));
    return true;
  }

  private showIdlePose(): void {
    this.player.stop();
    // Turned to watch their partner's trick while it lasts, and still facing the way they face.
    this.player.setFrame(this.playerIdleFrame(this.partner?.watchedFrom ?? this.facing));
  }

  // -- the Bicycle -----------------------------------------------------------

  /**
   * The sheet the player walks in: what they wore out of the door
   * (`look/look.ts`), or the classic figure, with the raid's pack on their back
   * (`look/wornPack.ts`) and their gym honours on (`look/gymHonours.ts`). On
   * the Bicycle the rider is FireRed's own (`world/bicycle.ts`), and the pack
   * and the honours ride with them.
   */
  private walkingTexture(inTheHat = this.wearsTheHat()): string {
    return lookTexture(this, readLook(this.runSession?.look), this.runSession?.packItemId, this.wornHonours(), inTheHat);
  }

  private ridingTexture(inTheHat = this.wearsTheHat()): string {
    return bikeTexture(this, this.runSession?.packItemId, this.wornHonours(), inTheHat);
  }

  /** The sun hat is on for as long as it is carried, once it has come down (`feel/hatWorn.ts`). */
  private wearsTheHat(): boolean {
    if (!HAT_WORN || !((this.bag?.count(SUN_HAT) ?? 0) > 0)) {
      return false;
    }
    const isToCome = this.dialogBox?.visible === true && this.toHoldUp?.some(({ itemId }) => itemId === SUN_HAT);
    return !isToCome && !(this.heldUp?.itemId === SUN_HAT && !this.heldUp.shown.landed);
  }

  /** Puts it on them or takes it off as it lands, or leaves the pack. Asked every frame, and nearly always nothing to do. */
  private settleTheHat(): void {
    const on = this.wearsTheHat();
    if (!this.player || on === (this.hatOn ?? false)) {
      return;
    }
    this.hatOn = on;
    // They turn round in it as it lands, whichever way they were going.
    const lands = on && this.heldUp?.itemId === SUN_HAT;
    this.player.setTexture(this.riding ? this.ridingTexture() : this.walkingTexture(), this.playerIdleFrame(lands ? 'down' : this.facing));
    this.playerHeadMark.setY(this.player.y + this.headDrop());
    if (this.targetTile) {
      this.player.play(this.playerWalkKey(), true);
    }
    if (lands && !this.reducedMotion) {
      this.partner?.hop();
    }
  }

  /** The hat found comes down on to them from where it is held, `y` in the world. Nothing else does anything. */
  private whatItDoes(itemId: ItemId, y: number): Doing | null {
    if (PAPER_BIRDS && itemId === LIBRARY_BOOK) {
      return bookFallsOpen();
    }
    if (!HAT_WORN || itemId !== SUN_HAT) {
      return null;
    }
    const drop = this.riding ? bikeHeadDrop(this.ridingTexture(true)) : lookHeadDrop(this.walkingTexture(true));
    return hatComesDown(this.player.y + CHARACTER_HEAD_PIXEL_Y + drop + HAT_CROWN - y);
  }

  /** It is up over their head. The library's book is heard to come open, and what comes out of it. */
  private caughtIt(itemId: ItemId): void {
    if (PAPER_BIRDS && itemId === LIBRARY_BOOK) {
      audioManager.play('pageTurn');
      audioManager.play('flockUp');
    }
    // It is on their shelf for good, and the first there is of its kind.
    if (isRaceTrophy(itemId)) {
      audioManager.play('itemObtained');
      this.partner?.gladOf({ emote: 'heart', quiet: true });
    }
  }

  /**
   * The honours worn out of the door, and any won on this raid: a leader beaten
   * puts theirs on the player there and then, so they walk out of the gym in it.
   */
  private wornHonours(): readonly HonourId[] {
    return orderedHonours([...(this.runSession?.honours ?? []), ...honoursEarned(this.bossesBeatenThisRaid())]);
  }

  /** How far the chevron over the player sits below the classic head: the Bicycle's rider, or this look's head. */
  private headDrop(): number {
    return this.riding ? bikeHeadDrop(this.ridingTexture()) : lookHeadDrop(this.walkingTexture());
  }

  /** The player's standing frame, on foot or on the Bicycle. */
  private playerIdleFrame(facing: Direction): number {
    return this.riding ? getIdleFrame(facing, BIKE_SHEET_COLUMNS) : getIdleFrame(facing);
  }

  /** The player's walk - or pedal - cycle for the way they face. */
  private playerWalkKey(): string {
    return this.riding ? getWalkAnimationKey(this.facing, this.ridingTexture()) : lookWalkKey(this.walkingTexture(), this.facing);
  }

  /** Where riding stands, as `world/bicycle.ts` asks it. */
  private rideState(): RideState {
    return { riding: this.riding, carried: this.bag.count(BICYCLE_ITEM_ID) > 0, place: this.ridePlace() };
  }

  private ridePlace(): RidePlace {
    return this.currentArea()?.kind ?? 'outdoors';
  }

  /**
   * Gets the player off the Bicycle if they may not be on it any more - through
   * a door into a room, or with the Bicycle out of the pack - and dresses the
   * figure either way. Asked wherever either can have changed.
   */
  private settleRiding(): void {
    this.setRiding(stillRiding(this.rideState()));
  }

  private setRiding(riding: boolean): void {
    const changed = this.riding !== riding;
    this.riding = riding;
    if (this.runSession) {
      this.runSession.riding = riding;
    }
    if (!changed || !this.player) {
      return;
    }
    this.player.setTexture(riding ? this.ridingTexture() : this.walkingTexture(), this.playerIdleFrame(this.facing));
    // The ridden frame is two tiles wide: a quarter in is the middle of the tile.
    this.player.setOrigin(riding ? BIKE_ORIGIN_X : 0, 0);
    this.playerHeadMark.setY(this.player.y + this.headDrop());
    if (this.targetTile) {
      this.player.play(this.playerWalkKey(), true);
    }
  }

  /**
   * The pack's USE or WALK on the Bicycle. Null when it was done and the pack
   * should close, as FireRed's does; otherwise the line to say there.
   */
  private toggleBike(): string | null {
    const racing = this.runSession?.race;
    if (!this.riding && racing?.phase === 'lining-up') {
      return `${courseById(racing.courseId)?.racer.name ?? 'The racer'}'s waiting for you at the chalk mark. Talk to her to call the race off first.`;
    }
    if (!this.riding && racing && racing.phase !== 'over') {
      return 'On foot, no wheels - not until the race is over.';
    }
    const answer = toggleBike(this.rideState());
    if (answer.kind === 'refused') {
      return answer.message;
    }
    if (answer.kind === 'mount') {
      audioManager.play('bikeBell');
    }
    this.setRiding(answer.kind === 'mount');
    this.saveGame();
    return null;
  }

  /**
   * The pack's USE on a Repel: whether it was sprayed, and what to say. One
   * still working is refused and not spent (`world/repel.ts`).
   */
  private sprayRepel(item: ItemDefinition): { readonly used: boolean; readonly message: string } {
    const session = this.runSession;
    const sprayed = session ? sprayRepel(session.repel, item) : null;
    if (!session || !sprayed) {
      return { used: false, message: REPEL_LINGERED_LINE };
    }
    session.repel = sprayed;
    this.saveGame();
    return { used: true, message: repelSprayedLine(item) };
  }

  private warp(warp: MapWarp): void {
    if (warp.destinationMapId === this.currentMap.id) {
      this.walkThrough(warp);
      return;
    }
    audioManager.play('warp');
    this.isWarping = true;
    this.player.stop();
    this.partner?.tuckIn();
    this.cameras.main.fadeOut(180, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.clearMap();
      this.currentMap = this.mapFor(warp.destinationMapId);
      this.runSession?.manager.setMap(this.currentMap.id);
      this.currentTile = { ...warp.destination };
      this.facing = warp.facing;
      this.targetTile = null;
      // A landing is a tile stood on, as the end of a step is.
      this.noteWading();
      this.createMap();
      this.ensureHunterPack();
      this.moveHunterToCurrentMap();
      this.createEntities();
      this.setPlayerPosition(
        this.currentTile.x * TILE_SIZE,
        this.currentTile.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET,
      );
      this.settleRiding();
      this.showIdlePose();
      this.standPartnerBesidePlayer();
      this.configureCamera();
      this.saveGame();
      this.cameras.main.fadeIn(180, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => {
        this.isWarping = false;
      });
    });
  }

  /** The door in front of a tile that goes in at it, or null for a tile with none before it. */
  private doorBefore(tile: GridPosition): GridPosition | null {
    const way = this.currentMap.warps.find(({ source, toward, art }) => toward === 'up' && art !== undefined && source.x === tile.x && source.y === tile.y);
    return way ? { x: tile.x, y: tile.y - 1 } : null;
  }

  /** The door the player is coming up to or stood at stands open, and shuts once they are gone (`feel/doorOpens.ts`). */
  private tendDoors(deltaMs: number): void {
    // A scene under test draws nothing.
    if (!DOORS_OPEN || !this.textures?.createCanvas) {
      return;
    }
    const door = this.facing === 'up' ? this.doorBefore(this.targetTile ?? this.currentTile) : null;
    if (door || this.openingDoors) {
      this.doorsHere().update(deltaMs, door ? [door] : [], this.reducedMotion);
    }
  }

  private doorsHere(): OpeningDoors {
    this.openingDoors ??= new OpeningDoors(this, this.currentMap.tileset.sources, this.currentMap.layers.detail);
    return this.openingDoors;
  }

  /** Out of a building and on its step: its door is open behind them, and goes to. */
  private cameOutOfADoor(): void {
    const door = !DOORS_OPEN || !this.textures?.createCanvas ? null : this.doorBefore(this.currentTile);
    if (door) {
      this.doorsHere().cameOut(door);
    }
  }

  /** Going in at a door is a step up into it, taken while the screen goes dark. */
  private stepIntoTheDark(warp: MapWarp): void {
    if (!DOORS_OPEN || this.reducedMotion || !this.textures?.createCanvas || warp.toward !== 'up' || !this.doorBefore(warp.source)) {
      return;
    }
    this.player.play(this.playerWalkKey(), true);
    this.doorStep = this.tweens.add({ targets: this.player, y: this.player.y - DOOR_STEP_IN_PX, duration: DOOR_FADE_MS });
  }

  /**
   * Goes through a doorway into another place of the same map: the screen goes
   * dark, the player is stood on the far side facing away from it, and the
   * screen comes back on the place they are now in. Nothing is rebuilt - every
   * place of a player's map is already in the one grid (`mapAreas.ts`) - so the
   * hunter, the loot and everything else carry on exactly where they were, and
   * a hunter on the player's heels comes through the same door after them.
   *
   * The clock runs through the fade, as it runs through every step: a door is
   * walked through, not a pause.
   */
  private walkThrough(warp: MapWarp): void {
    audioManager.play('warp');
    this.isWarping = true;
    this.player.stop();
    this.showIdlePose();
    this.partner?.tuckIn();
    this.stepIntoTheDark(warp);
    this.cameras.main.fadeOut(DOOR_FADE_MS, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      // The screen is dark a frame before the step into it is done, and a step
      // still going drew the player back out in the street: nobody stood in
      // the room until they next moved (22 Dec 2026).
      this.doorStep?.remove();
      this.doorStep = undefined;
      const left = this.currentArea();
      this.currentTile = { ...warp.destination };
      // A door that lands in tall grass wets the boots, as a step into it does
      // (the Revenue House's, in the Coast: the gyms playtest of 14 Nov 2026).
      this.noteWading();
      if (this.currentArea() !== left) {
        this.resetBouldersLeftIn(left);
      }
      this.facing = warp.facing;
      this.targetTile = null;
      this.setPlayerPosition(
        this.currentTile.x * TILE_SIZE,
        this.currentTile.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET,
      );
      // Through a door into a room is off the Bicycle, as a FireRed warp into a
      // map with no cycling is; and coming back out is on foot too.
      this.settleRiding();
      this.showIdlePose();
      this.standPartnerBesidePlayer();
      // The key that would take the player straight back through is spent:
      // coming out of a doorway with it still held must not walk them back in.
      const back = nextTileFromDirection({ x: 0, y: 0 }, warp.facing);
      this.spentPresses.spendHeld(
        back.y > 0 ? [this.controls.up, this.controls.w]
        : back.y < 0 ? [this.controls.down, this.controls.s]
        : back.x > 0 ? [this.controls.left, this.controls.a]
        : [this.controls.right, this.controls.d],
      );
      this.cameOutOfADoor();
      this.configureCamera();
      this.cameras.main.centerOn(this.player.x, this.player.y);
      this.saveGame();
      this.noteDistrict();
      this.surveyGround();
      this.refreshRunTimerHud();
      this.cameras.main.fadeIn(DOOR_FADE_MS, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => {
        this.isWarping = false;
      });
    });
  }

  /**
   * Starts a fight. The caller names only the fight; what the raid carries
   * through it is packed here, once, for every kind of battle - a payload
   * written out per call site is how a wild fight came to forget the hunter.
   */
  private transitionToBattle(encounter: BattleEncounter): void {
    // Whatever beat was playing has been overtaken by the fight it was leading
    // to, so it lets go of the frame before the world is torn down.
    this.endCutscene();
    // Any fight on a mission leaves the grass quiet after it (`world/encounterCooldown.ts`).
    if (this.runSession?.plan?.guidedMission) {
      this.runSession.wildCooldown = MISSION_BREATHER;
    }
    // A room is told: a player in a fight is nobody's quarry and nobody's
    // keeper, and while it is the hunter's own fight the hunter holds still.
    const rooms = friendRoom();
    if (rooms?.room && rooms.room.mapId === this.currentMap.id && this.runSession) {
      const withHunter = 'hunterBattle' in encounter && encounter.hunterBattle;
      rooms.fighting = withHunter ? 'hunter' : 'wild';
      rooms.sayHunter({ kind: 'busy', from: rooms.room.me, busy: true, withHunter });
    }
    // A gym leader met is written as the fight starts, won or lost: from then on
    // they spar in THE RAID ARENA with this same team, for nothing.
    if ('trainer' in encounter && this.runSession && gymOf(encounter.trainer.id)) {
      new SaveManager().recordGymMet(encounter.trainer.id);
    }
    // Weather is not carried through the fight the way the hunter and the pack
    // are: it is a fact about the tile the player is standing on, so it is read
    // fresh here and never stored. A fight is fought in the weather of the
    // place it started in, whichever kind of fight it is.
    const data: BattleSceneData = {
      ...this.raidCarriage(),
      ...encounter,
      // Every wild Pokemon is met here, whatever produced it - the grass, a
      // cave floor, a Pokemon a map maker stood in the world - so this is the
      // one place its shininess is rolled, on the raid's own shiny stream.
      ...('wild' in encounter
        ? { wild: { ...encounter.wild, shiny: encounter.wild.shiny ?? rollShiny(this.runSession?.shinyRng) } }
        : {}),
      weather: this.currentWeather(),
      // And in the dark of the place it started in, as the world was drawing it.
      wash: this.fightWash(),
      greyed: this.greyed(),
    };
    // Its music comes in with the wipe, as the grass or the last word lets go.
    raidMusic.leave();
    void audioManager.startTheme(fightTheme(data));
    // The fight's first line can be a cry - a wild Pokemon appearing - so the
    // cast's cries are fetched now, while the screen fades, rather than by the
    // battle once its first line is already up.
    const cast = [...this.party.pokemon, ...(data.trainer?.party ?? [])].map((pokemon) => pokemon.base.dexId);
    const wildDexId = data.wild ? getSpeciesById(data.wild.speciesId)?.dexId : undefined;
    void audioManager.loadCries(wildDexId === undefined ? cast : [...cast, wildDexId]);
    // And a wild shiny's colours, the moment it is rolled one: the battle draws
    // without waiting for them, so the fade is their head start.
    const wildSpecies = data.wild?.shiny ? getSpeciesById(data.wild.speciesId) : undefined;
    if (wildSpecies) {
      void fetchTextures(this.textures, shinyTexturesFor([{ shiny: true, base: wildSpecies }]));
    }
    // Written down before the fade, shininess and all: a reload from here on
    // is this fight, never the tile before it.
    writeRaidResume(new SaveManager(), 'battle', data);
    this.isWarping = true;
    this.player.stop();
    // Never written down with the fight: one taken up after a reload is lost without it.
    const wayUp = this.wayUpFromHere();
    const fight = () => this.scene.start('battle', { ...data, ...(wayUp ? { wayUp } : {}) });
    // A player who asks for less motion is spared the flashes and the rings.
    if (prefersReducedMotion()) {
      this.cameras.main.fadeOut(180, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, fight);
      return;
    }
    this.battleWipe = {
      wipe: battleWipeFor(encounter),
      from: { ...this.currentTile },
      elapsedMs: 0,
      graphics: this.add.graphics().setScrollFactor(0).setDepth(BATTLE_WIPE_DEPTH),
    };
    // On the scene's own clock, as the wipe is drawn: a stepped loop and a slow
    // frame both see it end on the frame it is black.
    this.time.delayedCall(BATTLE_WIPE_MS, fight);
  }

  /**
   * Draws the wipe this far in (`world/battleWipe.ts`): a black square on each
   * map tile on screen, as big as its ring's turn has made it, and the flash
   * over all of it. The squares sit on the map's own grid, so the world goes
   * to pieces along the lines it is built on.
   */
  private drawBattleWipe(deltaMs: number): void {
    const wiping = this.battleWipe;
    if (!wiping) {
      return;
    }
    wiping.elapsedMs += deltaMs;
    const { width, height } = this.scale;
    // A tile as it is on the glass, twice the size in a room drawn twice over.
    const seen = this.viewNow();
    const size = TILE_SIZE * seen.zoom;
    const left = Math.round(seen.left * seen.zoom);
    const top = Math.round(seen.top * seen.zoom);
    const view = {
      left: Math.floor(left / size),
      top: Math.floor(top / size),
      right: Math.floor((left + width - 1) / size),
      bottom: Math.floor((top + height - 1) / size),
    };
    const farthest = wipeFarthest(wiping.from, view);
    const graphics = wiping.graphics.clear().fillStyle(WIPE_INK, 1);
    for (let y = view.top; y <= view.bottom; y += 1) {
      for (let x = view.left; x <= view.right; x += 1) {
        const ring = wipeRing(wiping.wipe, x - wiping.from.x, y - wiping.from.y, farthest);
        const side = wipeSquare(wiping.elapsedMs, ring, farthest, size);
        if (side > 0) {
          const inset = (size - side) / 2;
          graphics.fillRect(x * size - left + inset, y * size - top + inset, side, side);
        }
      }
    }
    const flash = wipeFlashAlpha(wiping.elapsedMs);
    if (flash > 0) {
      graphics.fillStyle(wiping.wipe.flashInk, flash).fillRect(0, 0, width, height);
    }
  }

  /**
   * What beating this trainer will pay into the pack (`world/prizeMoney.ts`).
   * Nothing outside a raid, nothing for the second hunter a raid beats, and
   * nothing from a trainer who has paid this save before.
   */
  private prizeMoneyFor(trainer: RunTrainerEncounter['trainer'], isHunter: boolean): number {
    const session = this.runSession;
    if (!session || session.manager.phase !== RunPhase.InRun) {
      return 0;
    }
    const levels = trainer.party.map((pokemon) => pokemon.level);
    if (isHunter) {
      // The prize is reckoned off the last of the party, and one met again has whoever was beaten at the back of it
      // (`run/hunterTeams.ts`): strongest first, as it was first shown, so getting away never raises it.
      levels.sort((a, b) => b - a);
      return session.hunterPrizePaid ? 0 : prizeDue(trainer.id, { levels, hunter: true });
    }
    const encounter = this.trainerEncounters.find((each) => each.trainer.id === trainer.id);
    return prizeDue(
      trainer.id,
      { levels, design: encounter?.design, boss: encounter?.bossId !== undefined },
      [...(new SaveManager().load()?.raidProgress.trainersPaid ?? []), ...(session.trainersPaid ?? [])],
    );
  }

  /** Whether this trainer has paid this save or this raid their prize already, so the win can say why it pays nothing. */
  private prizePaidBefore(trainer: RunTrainerEncounter['trainer'], isHunter: boolean): boolean {
    const session = this.runSession;
    if (!session || isHunter || session.manager.phase !== RunPhase.InRun) {
      return false;
    }
    if (this.trainerEncounters.find((each) => each.trainer.id === trainer.id)?.bossId !== undefined) {
      return false;
    }
    return [...(new SaveManager().load()?.raidProgress.trainersPaid ?? []), ...(session.trainersPaid ?? [])].includes(trainer.id);
  }

  /** How many times this kind of legend has got away from the throw on this save (`legendWear`). */
  private legendMissesOf(speciesId: string): number {
    const dexId = getSpeciesById(speciesId)?.dexId;
    return dexId === undefined ? 0 : (new SaveManager().load()?.raidProgress.legendMisses?.[String(dexId)] ?? 0);
  }

  /** The raid state that exists only on this scene - see `RaidCarriage`. */
  private raidCarriage(): RaidCarriage {
    return {
      party: this.party,
      // The raid's own supplies go into the fight with the party. A battle
      // that had to reach for the persisted bag instead would be spending an
      // inventory this raid never deployed with.
      bag: this.bag,
      caughtPokemonStash: this.caughtPokemonStash,
      runSession: this.runSession,
      defeatedTrainerIds: [...this.defeatedTrainerIds],
      unclaimedBossGear: this.unclaimedBossGear,
      collectedLootIds: [...this.collectedLootIds],
      seenPrizeIds: [...this.seenPrizeIds],
      activatedPoiIds: [...this.activatedPoiIds],
      hunterState: this.hunterState,
      rivalAceShown: this.rivalAceShown,
      // A fight starts having caught nothing.
      packedCatch: null,
      joy: null,
      returnLocation: this.returnLocation(),
    };
  }

  /**
   * Redraws the map the player is already standing on, in the gate state it has
   * just changed into.
   *
   * The same three calls a warp makes, minus everything about arriving
   * somewhere: the player keeps their tile, their facing and their step, and
   * the hunter, the loot already taken and the beaten trainers are all rebuilt
   * from the lists the scene is holding. A field move is the one thing that
   * changes a map's collision without a battle or a warp between, so this is
   * the one place that has to say so.
   */
  private rebuildMapInPlace(): void {
    this.clearMap();
    this.createMap();
    this.createEntities();
    this.liftBeatenWatches();
    this.standWonDoors();
    this.configureCamera();
  }

  private clearMap(): void {
    this.openingDoors?.clear();
    this.openingDoors = undefined;
    this.waysOpening?.destroy();
    this.waysOpening = undefined;
    this.snorlax?.destroy();
    this.snorlax = undefined;
    this.sentPacking?.destroy();
    this.sentPacking = undefined;
    this.reactions?.clear();
    this.chunkStream.clear();
    this.chunkAnchor = null;
    this.mapObjects.forEach((object) => object.destroy());
    this.mapObjects = [];
    this.trainerGlints.clear();
    this.worldLabels.forEach((label) => label.destroy());
    this.worldLabels = [];
    this.lookAnswer?.clear();
    this.watchedGround = [];
    this.figureGlints.forEach(({ glints }) => glints.destroy());
    this.figureGlints = [];
    this.hiddenGlints?.destroy();
    this.hiddenGlints = null;
    this.planet?.destroy();
    this.planet = null;
    this.planetPass?.view.destroy();
    this.planetPass = undefined;
    this.planetLaunch?.destroy();
    this.planetLaunch = undefined;
    this.planetBall?.destroy();
    this.planetBall = undefined;
    this.planetHole?.destroy();
    this.planetHole = undefined;
    this.planetFishing?.destroy();
    this.planetFishing = undefined;
    this.planetGranny?.destroy();
    this.planetGranny = undefined;
    this.planetTug?.destroy();
    this.planetTug = undefined;
    this.planetNet?.destroy();
    this.planetNet = undefined;
    this.upInTheAir = undefined;
    this.planetCrows?.destroy();
    this.planetCrows = undefined;
    this.planetBounce?.destroy();
    this.planetBounce = undefined;
    this.planetHat?.destroy();
    this.planetHat = undefined;
    this.hermitHut?.destroy();
    this.hermitHut = undefined;
    this.planetCat?.destroy();
    this.planetCat = null;
    this.aceAtHeel?.sprite.destroy();
    this.aceAtHeel = undefined;
    this.standoffWatch = undefined;
    this.tantrum?.destroy();
    this.tantrum = undefined;
    this.hisMankey?.destroy();
    this.hisMankey = undefined;
    this.npcSprites.clear();
    this.npcAppearances.clear();
    this.birdsAloft = undefined;
    this.idleFigures = [];
    this.lootSprites.clear();
    this.prizeLabels.clear();
    this.prizeGleams.clear();
    this.poiSprites.clear();
    this.poiLabels.clear();
    this.contractMarkers.clear();
    this.dropInLabels.clear();
    this.extractionMarkers = [];
    this.boats = [];
  }

  private removeWorldLabel(label: WorldLabel | undefined): void {
    if (!label) {
      return;
    }
    label.destroy();
    this.worldLabels = this.worldLabels.filter((candidate) => candidate !== label);
  }

  /**
   * Asks every caption whether it speaks this frame, and seats the ones that do.
   *
   * Two rules, in two files. `captionReveal.ts` decides whether a caption is on
   * the screen at all - almost none of them are, almost all of the time - and
   * `labelPlacement.ts` seats what is left, against the view's edges, the raid
   * HUD's chips, the map art, the canopy, the player and each other. Both are
   * asked again every frame because the player, the view and the chips all move.
   */
  /**
   * The part of the screen a caption may be seated in: all of it, or on a map
   * made of several places only the part over the place the player is in -
   * the rest is the dark round it, and a caption seated there is a caption
   * drawn under the dark. Whatever stands in another place has no seat at all.
   */
  private captionGround(view: Phaser.Geom.Rectangle): Rect {
    const whole = { x: view.left, y: view.top, width: view.width, height: view.height };
    const area = this.currentArea()?.rect;
    if (!area) {
      return whole;
    }
    const left = Math.max(whole.x, area.x * TILE_SIZE);
    const top = Math.max(whole.y, area.y * TILE_SIZE);
    const right = Math.min(whole.x + whole.width, (area.x + area.width) * TILE_SIZE);
    const bottom = Math.min(whole.y + whole.height, (area.y + area.height) * TILE_SIZE);
    return { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  }

  private containWorldLabels(): void {
    if (this.worldLabels.length === 0 && !this.lookAnswer?.waiting) {
      return;
    }
    const looking = isLooking(this.lookMs, this.controls.look.isDown);
    const audience = {
      player: this.currentTile,
      looking,
      raidRemainingMs: this.runSession?.manager.snapshot().remainingMs ?? Number.POSITIVE_INFINITY,
      // The raid is FireRed's screen too: nothing on the map writes itself until L (`settings/mapTooltips.ts`).
      quiet: !mapTooltipsOn(),
    };
    this.worldLabels.forEach((label) => label.describe(audience));
    const view = this.cameras.main.worldView;
    const bounds: Rect = this.captionGround(view);
    // The HUD is pinned to the screen and the captions live in the world, so
    // the chips are translated into world space before they are avoided.
    // The dialogue box is pinned to the screen in the same way, and it is drawn
    // over the captions: a trainer's CANNOT BE FLED came out half under the
    // drop-in briefing. While a box is up it is ground no caption may take.
    const dialog = this.dialogBox?.visible
      ? [speechGround(this.scale, this.dialogBox)]
      : [];
    const furniture = [...this.screenFurniture(), ...dialog].map((chip) => screenRectOnWorld(chip, view, this.cameras.main.zoom ?? 1));
    const surroundings: CaptionSurroundings = {
      bounds,
      furniture,
      keepClear: this.captionKeepClear(),
      canopy: [...this.canopyInView(bounds), ...this.lidsInView()],
      player: this.captionPlayer(),
      follower: this.partner?.shown ? [this.partner.rect()] : [],
    };
    const placements = placeCaptions(
      this.worldLabels.map((label) => label.request()),
      surroundings,
    );
    this.worldLabels.forEach((label, index) => label.seat(placements[index]));
    this.seatedCaptions = placements.flatMap((placement, index) => {
      const { width, height } = this.worldLabels[index].request();
      return placement.visible ? [{ x: placement.x, y: placement.y, width, height }] : [];
    });
    if (this.lookAnswer?.waiting) {
      this.lookAnswer.answer({
        looking,
        // The weather's chip comes up for a look as the names do.
        named: this.seatedCaptions.length > 0 || weatherChipLine(this.currentWeather()) !== null,
        player: { x: this.player.x, y: this.player.y + CHARACTER_HEAD_PIXEL_Y, width: TILE_SIZE, height: FIGURE_HEIGHT },
        surroundings,
      });
      const said = this.lookAnswer.shown();
      if (said) {
        this.seatedCaptions.push(said);
      }
    }
    this.veilPartnerUnderCaptions(placements);
  }

  /**
   * The follower gives way to writing rather than the other way round: a
   * caption that had nowhere to sit but behind it is read through it.
   */
  private veilPartnerUnderCaptions(placements: readonly CaptionPlacement[]): void {
    const partner = this.partner;
    if (!partner) {
      return;
    }
    partner.setVeiled(
      seatedOver(
        placements,
        this.worldLabels.map((label) => label.request()),
        partner.rect(),
      ),
    );
  }

  /**
   * The canopy a caption could end up under: every crown and walk-under span in
   * the camera's view, as one rectangle per unbroken run along a row. A wooded
   * map has hundreds of crowns and this is asked every frame, so it is worked
   * out again only when the view crosses onto a different tile.
   */
  private canopyInView(view: Rect): readonly Rect[] {
    const canopy = this.currentMap.layers.canopy.tiles;
    const left = Math.max(0, Math.floor(view.x / TILE_SIZE));
    const top = Math.max(0, Math.floor(view.y / TILE_SIZE));
    const right = Math.min(this.currentMap.width - 1, Math.floor((view.x + view.width) / TILE_SIZE));
    const bottom = Math.min(this.currentMap.height - 1, Math.floor((view.y + view.height) / TILE_SIZE));
    const key = `${this.currentMap.id}|${this.openedDoorKeys().join('+')}|${left},${top},${right},${bottom}`;
    if (this.canopyInViewCache?.key === key) {
      return this.canopyInViewCache.runs;
    }
    const runs: Rect[] = [];
    for (let y = top; y <= bottom; y += 1) {
      let start = -1;
      for (let x = left; x <= right + 1; x += 1) {
        const covered = x <= right && (canopy[y]?.[x] ?? -1) >= 0;
        if (covered && start < 0) {
          start = x;
        } else if (!covered && start >= 0) {
          runs.push({
            x: start * TILE_SIZE,
            y: y * TILE_SIZE,
            width: (x - start) * TILE_SIZE,
            height: TILE_SIZE,
          });
          start = -1;
        }
      }
    }
    runs.push(...brimRuns(this.currentMap.layers, { left, top, right, bottom }, TILE_SIZE));
    this.canopyInViewCache = { key, runs };
    return runs;
  }

  /**
   * The lids that are down, as the captions' seating sees them.
   *
   * A lid is drawn above the captions exactly as a tree's crown is, so it is
   * ground a caption may not take by the same rule - a mouth's own name came
   * out half washed out under the hillside it was naming. The one the player is
   * standing in is left out, because a lifted lid covers nothing.
   */
  private lidsInView(): Rect[] {
    return this.currentMap.interiors
      .filter((interior) => interior.id !== this.currentInterior?.id)
      .map((interior) => ({
        x: interior.roof.x * TILE_SIZE,
        y: interior.roof.y * TILE_SIZE,
        width: interior.roof.width * TILE_SIZE,
        height: interior.roof.height * TILE_SIZE,
      }));
  }

  /**
   * What stands on this map that a caption may not cover, beyond the things the
   * captions themselves name: signs, crates, the ground a trainer watches, and
   * everyone standing still - the hunter among them. It walks, but it is
   * placed a whole tile at a time, so a caption it walks into moves once per
   * step rather than chasing it; left out, a landmark's name was drawn straight
   * across the hunter standing beside it (playtest 45). The player walks too,
   * and is `captionPlayer()`'s business rather than this list's, because a
   * caption gives the player room only while it has somewhere else to sit.
   */
  private captionKeepClear(): Rect[] {
    const signs = this.signRects();
    const crates = [...this.lootSprites.values()].map((crate) => ({
      x: crate.x - TILE_SIZE / 2,
      y: crate.y - TILE_SIZE / 2,
      width: TILE_SIZE,
      height: TILE_SIZE,
    }));
    const standing = [...this.npcSprites.entries()]
      .filter(([, sprite]) => sprite.visible)
      .map(([id, sprite]) => {
        // A Pokemon's icon hangs from its feet at the middle of its tile
        // (`createPokemonFigure`), not from a person's top-left corner: read as
        // a person's, its ground sat half a tile right and a tile low, and the
        // cache caption beside a guard was seated over the guard.
        const sole = this.pokemonSoles?.get(id);
        return sole === undefined
          ? { x: sprite.x, y: sprite.y + CHARACTER_HEAD_PIXEL_Y, width: TILE_SIZE, height: FIGURE_HEIGHT }
          : { x: sprite.x - TILE_SIZE / 2, y: sprite.y - sole - TILE_SIZE, width: TILE_SIZE, height: TILE_SIZE };
      });
    // A door, a staircase or a mat is the thing its caption names, and writing
    // seated over it hides it.
    const doorways = this.currentMap.warps.flatMap((warp) =>
      warp.art
        ? [
            {
              x: warp.art.x * TILE_SIZE,
              y: warp.art.y * TILE_SIZE,
              width: warp.art.width * TILE_SIZE,
              height: warp.art.height * TILE_SIZE,
            },
          ]
        : [],
    );
    // A boat at its jetty is the thing its caption names too.
    const boats = (this.boats ?? [])
      .filter(({ sprite }) => sprite.visible)
      .map(({ sprite }) => ({
        x: sprite.x - sprite.width / 2,
        y: sprite.y - sprite.height / 2,
        width: sprite.width,
        height: sprite.height,
      }));
    return [...signs, ...crates, ...standing, ...this.watchedGround, ...doorways, ...boats];
  }

  /**
   * Where the player is, as captions see them: the figure and its chevron on
   * the tile they stand on, and on the tile they are stepping to. Whole tiles
   * rather than the sprite's own position, so the answer changes when a step
   * begins and not on every frame of it - a caption in the way moves once, as
   * the player sets off towards it, instead of sliding along ahead of them.
   */
  private captionPlayer(): Rect[] {
    return [this.currentTile, ...(this.targetTile ? [this.targetTile] : []), ...this.steppingAshore()].map(
      landingRect,
    );
  }

  /**
   * The jetty a voyage's last step is walking the player onto. That step is
   * not a `targetTile` - the voyage owns it - so without this the far jetty's
   * own caption, which names that very tile, was seated across the head of the
   * player stepping off the boat until the frame after they landed.
   */
  private steppingAshore(): GridPosition[] {
    const trip = this.voyaging;
    return trip && trip.index === trip.tiles.length - 2 ? [trip.tiles[trip.tiles.length - 1]] : [];
  }

  private isLootAvailable(): boolean {
    return this.runSession?.manager.phase === RunPhase.InRun;
  }

  /**
   * Collects what is on a tile and returns what to say about it, or null if
   * there was nothing. The caller shows the line, because a step can also be
   * the step a trainer challenges on, and then both facts have to be said in
   * one dialogue rather than one of them overwriting the other.
   */
  private tryCollectLootAt(position: GridPosition, stepped = false): readonly string[] | null {
    // A tile can hold a piece already taken and one put down on it since, so
    // only what is still there is asked about - and every piece on it is, each
    // on its own: a pile behind one thing that would not fit stayed on the
    // ground however often it was stepped on, and the P35 under a Radio valve
    // could only be had back by dropping more (AI playtest, 22 Nov 2026).
    // A thing in somebody's hands is had by beating him, never lifted off
    // him: OK at the one holding it is him spoken to (`world/heldThings.ts`).
    const pieces = this.lootForCurrentMap().filter(
      (candidate) =>
        candidate.position.x === position.x &&
        candidate.position.y === position.y &&
        !this.collectedLootIds.has(candidate.id) &&
        !this.isStillHeld(candidate),
    );
    const answers = pieces.flatMap((loot) => {
      const lines = this.tryCollectOnePiece(loot, stepped);
      return lines === null ? [] : [lines];
    });
    const said = answers.filter((lines) => lines.length > 0);
    // Taken with nothing to read (`popFind`): an empty answer rather than
    // none, so a press that took it is spent on it rather than carried on to
    // the water or the person beyond.
    if (said.length === 0) {
      return answers.length > 0 ? [] : null;
    }
    // Every piece's find in one box, as ever; anything said after a find - Oak
    // calling a ride - in boxes of its own once the finds are read.
    return [said.map(([find]) => find).join(' '), ...said.flatMap(([, ...after]) => after)];
  }

  /**
   * A piece still on the tile the player stands on: one the pack had no room
   * for when it was walked onto, or one just put down. The refusal sends the
   * player to the PACK to make room, and back from it SPACE takes the piece
   * where they stand (`tryInteract`). It took a step off and back on: a friend
   * made room, pressed SPACE on the medicine bag at their feet and nothing
   * happened (first-hour playtest, 26 Nov 2026).
   */
  private lootUnderfoot(): WorldLoot | undefined {
    if (!this.isLootAvailable()) {
      return undefined;
    }
    const { x, y } = this.currentTile;
    return this.lootForCurrentMap().find(
      (loot) => loot.position.x === x && loot.position.y === y && !this.collectedLootIds.has(loot.id) && loot.id !== this.upInTheAir,
    );
  }

  private tryCollectOnePiece(loot: WorldLoot, stepped = false): readonly string[] | null {
    // The room's ground is picked up by whoever the database says was first
    // (`raidRoom/roomLoot.ts`): a step onto a piece nobody holds yet is the
    // claim, and the piece is collected on the frame the answer is this
    // player's (`settleRoomLoot`). Held by somebody else, it is already gone.
    if (this.isSharedLoot(loot) && this.isLootAvailable() && !this.collectedLootIds.has(loot.id)) {
      const rooms = friendRoom()!;
      if (rooms.loot.holder(loot.id) === undefined) {
        // One the pack has no room for is refused where it lies and never
        // claimed: a claim takes it off everybody's map, and a full pack
        // walking a wood took every find in it from three friends and kept none.
        if (this.packWouldRefuse(loot)) {
          return this.collectLootHere(loot, stepped);
        }
        rooms.claimLoot(loot.id);
      }
      // A room that has closed under this raid answers at once: the piece is
      // this player's, picked up on this step (`FriendRoom.claimLoot`).
      if (!rooms.loot.collects(loot.id, rooms.room!.me)) {
        return null;
      }
      // Tried here, so the next frame's `settleRoomLoot` does not say it again.
      rooms.loot.firstTry(loot.id);
    }
    return this.collectLootHere(loot, stepped);
  }

  /**
   * The room's phrases and ping (`raidRoom/roomTalk.ts`): T opens the list,
   * a number says a phrase from it, G marks the tile the player stands on.
   * Nothing here pauses the world or costs the clock anything but the press.
   */
  private talkInTheRoom(deltaMs: number): void {
    const rooms = friendRoom();
    if (!rooms?.room || this.pendingHubTransition) {
      return;
    }
    this.talkOpenMs = Math.max(0, this.talkOpenMs - deltaMs);
    if (this.keyPresses.justPressed(this.controls.talk)) {
      this.learnKey('talk');
      this.talkOpenMs = this.talkOpenMs > 0 ? 0 : TALK_LIST_OPEN_MS;
      audioManager.play('select');
    }
    if (this.talkOpenMs > 0) {
      const phrase = this.controls.phrases.findIndex((key) => this.keyPresses.justPressed(key));
      if (phrase >= 0) {
        this.sayInTheRoom(phrase);
      }
    }
    if (this.keyPresses.justPressed(this.controls.ping)) {
      this.learnKey('ping');
      audioManager.play(rooms.ping(this.currentTile) ? 'confirm' : 'denied');
    }
  }

  /** Says a phrase off the open list to the room, and shuts it. */
  private sayInTheRoom(phrase: number): void {
    this.talkOpenMs = 0;
    audioManager.play(friendRoom()?.say(phrase) ? 'confirm' : 'denied');
  }

  /**
   * A friend beat a boss: its doors open in this raid too, now. The map is
   * rebuilt in the new gate state under a player who has not moved, as a
   * field move rebuilds it, and the keeper is no longer standing in the lane.
   */
  private openRoomDoors(): void {
    const doors = this.roomDoors();
    const key = doors.join();
    if (key === this.roomDoorsBuilt || this.isWarping || this.pendingHubTransition || this.targetTile) {
      return;
    }
    const opened = doors.filter((bossId) => !this.roomDoorsBuilt.split(',').includes(bossId));
    this.roomDoorsBuilt = key;
    this.currentMap = this.mapFor(this.currentMap.id);
    this.rebuildMapInPlace();
    const rooms = friendRoom();
    // One line a keeper, by the keeper's name: a keeper can hold two doors, and
    // which ones is what the map now shows.
    for (const bossId of opened) {
      const winner = rooms?.bossesWon.get(bossId);
      const keeper = this.trainerEncounters.find((encounter) => encounter.bossId === bossId)?.trainer.name;
      audioManager.play('landmarkWorked');
      rooms?.tell(`${(winner && rooms.nameOf(winner)) ?? 'A FRIEND'} BEAT ${(keeper ?? 'A KEEPER').toUpperCase()}`);
    }
  }

  /**
   * The ground a friend walks is ground this raid has seen: the same disc
   * round them as round the player, written with the raid's own survey when it
   * ends, so the drop-in map's dark lifts over everywhere the room went.
   */
  private surveyWithFriends(figures: readonly { readonly id: string; readonly tile: GridPosition }[]): void {
    for (const figure of figures) {
      const index = figure.tile.y * this.currentMap.width + figure.tile.x;
      if (this.friendSurveyed.get(figure.id) !== index) {
        this.friendSurveyed.set(figure.id, index);
        this.surveyAround(figure.tile);
      }
    }
  }

  /** Every ping still showing, drawn on its tile: a ring above the canopy, so it shows in a wood. */
  private drawPings(): void {
    const rooms = friendRoom();
    const showing = rooms?.room ? rooms.talk.pings(this.time.now) : new Map<string, GridPosition>();
    for (const [id, drawn] of this.pingMarks) {
      const tile = showing.get(id);
      if (!tile || `${tile.x},${tile.y}` !== drawn.tile) {
        drawn.mark.destroy();
        this.pingMarks.delete(id);
      }
    }
    for (const [id, tile] of showing) {
      if (this.pingMarks.has(id)) {
        continue;
      }
      const mark = this.add.graphics().setDepth(overTheTrees(tile.y));
      mark.lineStyle(2, PING_COLOUR, 1).strokeCircle(0, 0, TILE_SIZE / 2 + 2);
      mark.fillStyle(PING_COLOUR, 1).fillRect(-1, -TILE_SIZE, 2, TILE_SIZE / 2);
      mark.setPosition(tile.x * TILE_SIZE + TILE_SIZE / 2, tile.y * TILE_SIZE + TILE_SIZE / 2);
      this.tweens.add({ targets: mark, alpha: { from: 1, to: 0.3 }, duration: 500, yoyo: true, repeat: -1 });
      this.pingMarks.set(id, { tile: `${tile.x},${tile.y}`, mark });
    }
  }

  /** Whether the pack has no room for this find, however it is packed. Somebody's lost thing always goes in (`makeRoomForAnErrand`). */
  private packWouldRefuse(loot: WorldLoot): boolean {
    return (
      !this.bag.wouldTakeFind(loot.itemId, loot.quantity) &&
      openErrandForItem(loot.itemId, new SaveManager().load()?.raidProgress?.errands) === undefined
    );
  }

  /** Whether a piece of loot is the room's shared ground rather than this raid's own. */
  private isSharedLoot(loot: WorldLoot): boolean {
    const room = friendRoom()?.room;
    return (
      room !== null &&
      room !== undefined &&
      room.mapId === this.currentMap.id &&
      (this.runSession?.plan?.roomLootIds?.includes(loot.id) ?? false)
    );
  }

  /**
   * Each frame of a raid with friends: a piece this player won is collected,
   * once, wherever they have walked to since (they were first, and that is
   * what counts); a piece somebody else holds is taken off the map; and losing
   * a race is said on the friend chip.
   */
  private settleRoomLoot(): void {
    const rooms = friendRoom();
    const room = rooms?.room;
    const ids = this.runSession?.plan?.roomLootIds;
    if (!rooms || !room || !ids || room.mapId !== this.currentMap.id || !this.isLootAvailable()) {
      return;
    }
    for (const loot of this.lootForCurrentMap()) {
      if (this.collectedLootIds.has(loot.id) || !ids.includes(loot.id)) {
        continue;
      }
      const holder = rooms.loot.holder(loot.id);
      if (holder === undefined) {
        continue;
      }
      // Won in this raid. One this player took in an earlier raid in the room
      // is gone like anybody else's (`LootLedger.takenBefore`).
      if (rooms.loot.collects(loot.id, room.me)) {
        // Asked only once nothing is on screen, so a win answered while a line
        // is up is collected when the line is read rather than spent unseen.
        if (!this.dialogBox.visible && !this.pendingHubTransition && rooms.loot.firstTry(loot.id)) {
          const said = this.collectLootHere(loot);
          if (said && said.length > 0) {
            this.dialogBox.showMessages([...said]);
          }
        }
        continue;
      }
      this.takeLootOffTheMap(loot);
      if (rooms.loot.lostTheRace(loot.id)) {
        audioManager.play('denied');
        rooms.tell(`${rooms.nameOf(holder) ?? 'A FRIEND'} GOT THERE FIRST`);
      }
    }
  }

  /** A piece nobody here will pick up any more: its mark, its gleam and its caption go. */
  private takeLootOffTheMap(loot: WorldLoot): void {
    this.collectedLootIds.add(loot.id);
    this.takeLootMarksOff(loot.id);
  }

  /**
   * A piece's icon or a hidden one's glint, and a prize's gleam and caption.
   * The gleam pulses on a tween of its own, so it is stopped as well as
   * destroyed: left behind, it shone over an empty tile until the next fight
   * rebuilt the map.
   */
  private takeLootMarksOff(lootId: string): void {
    this.lootSprites.get(lootId)?.destroy();
    this.lootSprites.delete(lootId);
    this.hiddenGlints?.remove(lootId);
    const gleam = this.prizeGleams.get(lootId);
    if (gleam) {
      this.tweens.killTweensOf(gleam);
      gleam.destroy();
      this.mapObjects = this.mapObjects.filter((object) => object !== gleam);
      this.prizeGleams.delete(lootId);
    }
    this.removeWorldLabel(this.prizeLabels.get(lootId));
    this.prizeLabels.delete(lootId);
  }

  /**
   * Collects a piece of loot into the pack and returns what to say, a box a
   * line, as `tryCollectLootAt` always has. A piece the pack refused when walked
   * onto (`stepped`) says so in the corner and the walk goes on; SPACE always
   * answers in a box.
   */
  /** Whether a hunter of the pack is after the player: its "!", its run, the enrage. */
  private isHunted(): boolean {
    return this.hunterPackHere()?.lead(this.currentTile) !== undefined;
  }

  /** Whether the raid is down to getting out: its last minute, and the enrage after it (`compassLeaving`). */
  private inTheLastMinute(): boolean {
    const manager = this.runSession?.manager;
    return manager !== undefined && compassLeaving({ remainingMs: manager.remainingMs(), enraged: manager.isEnraged });
  }

  private collectLootHere(loot: WorldLoot | undefined, stepped = false, handedOver = false): readonly string[] | null {
    const takeable = loot !== undefined && this.isLootAvailable() && !this.collectedLootIds.has(loot.id);
    // How full the pack was, for the jar on the find's chip to fill from (`ui/packJar.ts`).
    const fillBefore = takeable ? this.packFillNow() : 0;
    // Somebody's lost thing is never refused for room: the pack puts down what it must first.
    const putDown = takeable && !isDroppedPiece(loot) ? this.makeRoomForAnErrand(loot.itemId, loot.quantity) : null;
    const result = tryCollectLoot(
      loot,
      this.isLootAvailable(),
      this.collectedLootIds,
      (itemId, quantity) =>
        loot && isDroppedPiece(loot) ? this.pickBackUp(itemId, quantity) : this.collectRunItem(itemId, quantity),
    );
    if (result === 'unavailable') {
      return null;
    }
    if (result === 'bag-full') {
      const firstRefusal = !this.refusedLootIds.has(loot!.id);
      this.refusedLootIds.add(loot!.id);
      audioManager.play('denied');
      // A piece walked onto that will not go in never stops the walk: its icon
      // shakes no over the head and the corner says what the search panel
      // says, naming the key that opens the pack (`searchRefusal`). It was a
      // box of eighteen words that named no key and came back word for word:
      // four of five fresh players stalled on it, one left a SUPER POTION
      // behind with the clock running, and one tried I and Tab before B
      // (usability test, 12 Dec 2026). The stake is the one exception the
      // first time it is walked onto - what the raid went down for is a choice
      // worth the box - and SPACE on any piece still answers in full.
      if (stepped && !(isStake(loot!) && firstRefusal)) {
        this.refusedFind(loot!.itemId, fillBefore);
        this.shakeRefusedFind(loot!.itemId);
        return null;
      }
      // The Tarkov moment, and the whole point of a pack with squares in it:
      // the thing is still on the ground, so the choice is what comes out to
      // make room for it. It names both so the choice can be made from here.
      return [lootRefusalLine(loot!.itemId, loot!.quantity, this.bag.count(loot!.itemId))];
    }

    flashScreen(this.cameras.main, 100, [250, 204, 21]);
    audioManager.play('lootPickup');
    this.takeLootMarksOff(loot!.id);
    // Somebody heard that, and whoever is coming does not wait for a box to be read.
    if (isStake(loot!)) {
      this.sendHunterForPlayer();
    }
    const item = ITEMS[loot!.itemId];
    // Picking up what was put down is no find: nothing is recorded but the drop
    // taken back, and an errand's thing is not found a second time.
    if (isDroppedPiece(loot!)) {
      const amount = findName(item.id, loot!.quantity);
      const note = this.reseatNote();
      if (!note) {
        this.popFind(item.id, loot!.quantity, fillBefore);
        return [];
      }
      return [`You picked up ${isCurrency(item.id) ? amount : `the ${amount}`} again.${note}`];
    }
    // What the raid went down for: the pit's beam comes down (`world/onAir.ts`).
    // The money on the way to a stake keeps its light and its chip, but nobody
    // is watching yet: its first coin is laid in sight of the landing, and it
    // put every raid on air seven steps in, long before IVY'S WATERING CAN
    // (the first session's look, 9 Dec 2026; decision 6, "Before the lift,
    // nobody is watching").
    if (isStake(loot!) || (isPrize(loot!) && !isStakeMoney(loot!))) {
      this.goOnAir();
    }
    // Somebody at base is waiting on this one (`hub/errands.ts`). That it was
    // picked up is written now, as a beaten boss is, so the giver knows to ask
    // after it whichever way the raid ends.
    const errandFound = this.errandThingFound(item.id, putDown, handedOver);
    if (errandFound) {
      const [find, ...after] = errandFound;
      return [`${find}${this.reseatNote()}`, ...after];
    }
    // A secret's find is said as the clue promised it, and is only the
    // player's once it is carried home (`world/secrets.ts`).
    const secret = loot!.secret !== undefined ? secretById(loot!.secret) : undefined;
    if (secret?.rewards.some((reward) => reward.kind === 'item' && reward.itemId === item.id)) {
      this.goOnAir();
      return [`${secret.foundLine} ${foundLine(item.id, 1)} It is only yours once you carry it home.${this.reseatNote()}`];
    }
    // An ordinary find goes into the pack and the walk goes on (`world/loot.ts`
    // `FIND_CHIP_MS`). What the raid went down for is still a box, and so is a
    // hidden one and a find the pack moved things round to fit.
    // Money is found as a sum, the way these games pay it out: "You found ₽40!".
    // A hidden spot keeps its box, as FireRed's does: nothing but a glint now and then said it was there.
    // But with a hunter after the player, a prize or a hidden find walked over
    // goes in as any other does: its box was a stop they never chose on the
    // shortest way to the ride, and the hunter had it. Both of round 3's raids
    // were caught that way, raid 1 at "You found a TM28 DIG!" and mission 2
    // at "You found ₽30!" eleven steps from the bike, each walking straight
    // for the ride (first-session critic, round 3, 9 Dec 2026). And so in the
    // raid's last minute, when the clock is what is after them: reading
    // "You found a POKé BALL!" took seven of the last forty seconds (a
    // non-gamer's playtest, 22 Dec 2026).
    const note = this.reseatNote();
    if (!note && !isStake(loot!) && ((!isPrize(loot!) && !loot!.hidden) || this.isHunted() || this.inTheLastMinute())) {
      this.popFind(item.id, loot!.quantity, fillBefore);
      return [];
    }
    return [`${foundLine(item.id, loot!.quantity)}${note}`];
  }

  /**
   * A find said without a box: its icon flies off the player's head into the
   * pack on the corner's chip, which fills like a jar, and the chip names it
   * for a moment (`findChip`, `ui/packJar.ts`), while the walk goes on. The
   * chime and the gold flash have already played. It used to rise off the head
   * and fade, and nothing said where it had gone or that the pack had a
   * bottom: "full?? I've only got berries" (usability re-test, 15 Dec 2026).
   */
  private popFind(itemId: ItemId, quantity: number, fillBefore: number, from = this.headOnScreen()): void {
    this.lastFind = {
      words: findChipWords(itemId, quantity),
      icon: itemIconName(itemId),
      atMs: this.time.now,
      n: (this.lastFind?.n ?? 0) + 1,
      jar: {
        pack: wornPackId(this.runSession?.packItemId),
        fill: { before: fillBefore, after: this.packFillNow() },
        // With less motion asked for, it is in the pack at once.
        ...(this.reducedMotion ? {} : { from }),
      },
    };
  }

  /** A find there is no room for, on its chip: the key that opens the pack, and the pack, as full as it is, shaking its head. */
  private refusedFind(itemId: ItemId, fill: number): void {
    this.lastFind = {
      words: searchRefusal(itemId),
      icon: itemIconName(itemId),
      atMs: this.time.now,
      n: (this.lastFind?.n ?? 0) + 1,
      jar: { pack: wornPackId(this.runSession?.packItemId), fill: { before: fill, after: fill }, refused: true },
    };
  }

  /**
   * A Pokémon the fight just put into the pack, going in as a find does: off
   * the player's head into the pack on the corner, which fills by the squares
   * it takes - four, six or nine - with nothing to read but its name. Mo found
   * it "odd" that a catch cramped the pack, and Hana's MEOWTH was refused for
   * room in a pack that looked roomy (usability re-test, 15 Dec 2026). A
   * moment after the world is back, so it is not spent on the first frame.
   */
  private showCatchPacked(caught: PackedCatch): void {
    this.lastFind = {
      words: `+ ${caught.name}`,
      icon: '',
      pokemon: caught.speciesId,
      // Off the loop's time, which the scene's clock takes at its next update:
      // in `create` after a fight the clock still holds its last update before
      // the fight, so a chip timed off it was a whole fight old on the first
      // frame and never shown (the catch's flight, played in a browser).
      atMs: this.game.loop.now + CATCH_PACKED_AFTER_MS,
      n: (this.lastFind?.n ?? 0) + 1,
      jar: {
        pack: wornPackId(this.runSession?.packItemId),
        fill: { before: caught.fillBefore, after: this.packFillNow() },
        ...(this.reducedMotion ? {} : { from: this.headOnScreen() }),
      },
    };
  }

  /** How full the raid's pack is, 0 to 1, Pokémon carried home included. */
  private packFillNow(): number {
    const layout = this.bag.layout();
    return packFill(layout.cellsUsed, layout.cellsTotal);
  }

  /**
   * The point over the player's head on the screen, where a find leaves for
   * the pack: off the camera's own scroll, which `startFollow` sets at once
   * where its `worldView` waits for the first draw.
   */
  private headOnScreen(): { readonly x: number; readonly y: number } {
    return this.onTheGlass(this.player.x + TILE_SIZE / 2, this.player.y - REFUSED_FIND_RISE_PX);
  }

  /**
   * A find the full pack would not take, said without a box: its icon pops up
   * over the player's head, shakes no and fades, while the corner names the
   * key that opens the pack, and the walk goes on. SPACE on it still says what
   * it needs (`lootUnderfoot`).
   */
  private shakeRefusedFind(itemId: ItemId): void {
    const x = Math.round(this.player.x + TILE_SIZE / 2);
    const y = Math.round(this.player.y - REFUSED_FIND_RISE_PX);
    const icon = this.add
      .image(x, y, iconTextureKey(itemIconName(itemId)))
      .setDepth(atRow(FIGURE_BAND, this.currentTile.y) + 0.001);
    this.mapObjects.push(icon);
    this.tweens.add({
      targets: icon,
      x: { from: x - 2, to: x + 2 },
      duration: REFUSED_FIND_SHAKE_MS,
      yoyo: true,
      repeat: 2,
      onUpdate: () => icon.setX(Math.round(icon.x)),
      onComplete: () => icon.setX(x),
    });
    this.tweens.add({
      targets: icon,
      alpha: 0,
      delay: REFUSED_FIND_SHOWN_MS,
      duration: REFUSED_FIND_FADE_MS,
      onComplete: () => {
        this.mapObjects = this.mapObjects.filter((object) => object !== icon);
        icon.destroy();
      },
    });
  }

  /**
   * Works a landmark and returns what to say about it, or null if there was
   * nothing to work. Lines rather than a boolean for the same reason
   * `tryCollectLootAt` does it: a landmark can stand on ground a trainer is
   * watching, and then both facts belong in one dialogue.
   *
   * A landmark with a cache is not paid out: it is opened and then searched
   * (`world/cacheSearch.ts`), and the search panel is what speaks for it, so a
   * cache opened with nothing else to say returns no lines at all. Coming back
   * to one walked away from half searched carries on the search.
   */
  private tryActivatePoiAt(position: GridPosition, steppedOn = false): readonly string[] | null {
    const poi = this.poisHere().find(
      (candidate) =>
        candidate.position.x === position.x &&
        candidate.position.y === position.y &&
        // A landmark this save finished with hands out nothing and opens
        // nothing: its exit is already open and its cache is already empty, so
        // standing on it must not say either of those things again.
        !isLandmarkWorked(candidate.id, this.completedContracts),
    );
    // The last raid's Pokemon were waiting by its things (`run/lostHaul.ts`),
    // and come back whenever the bag is opened with room for them.
    const lostHaul = poi?.id === LOST_HAUL_BAG_ID && !(steppedOn && this.activatedPoiIds.has(poi.id));
    const welcomed = lostHaul && this.isLootAvailable() ? this.welcomeBackLostPokemon() : [];
    if (poi && this.isLootAvailable() && this.activatedPoiIds.has(poi.id) && this.piecesLeftIn(poi) > 0) {
      // A bag lies where a trainer stood, often in a lane: one left half
      // searched for want of room is walked over on the way through, and
      // should not stop the walk on every pass. Faced and asked for, it opens,
      // and so it does for a player who stops on it (`openSearchUnderfoot`).
      if (steppedOn && isBagId(poi.id)) {
        return null;
      }
      this.beginSearch(poi);
      return welcomed;
    }
    const result = openPoi(
      poi,
      this.isLootAvailable(),
      this.activatedPoiIds,
      { count: () => this.bag.count('lockpick'), spend: () => this.bag.remove('lockpick', 1) },
    );
    if (result === 'unavailable') {
      return welcomed.length > 0 ? welcomed : null;
    }
    if (result === 'locked') {
      // What is in it rattles, and it stays shut.
      audioManager.play('bagDropped');
      this.lookIntoTheCrate(poi!);
      this.wantsAnOpener(`poi:${poi!.id}`, [this.poiSprites.get(poi!.id)], poi!.position, 'lockpick', LOCKED_CRATE_WORDS, (now) =>
        // Seen rattling, until it is done or the player walks on.
        this.standCrate(poi!, now && this.isStoodOn(poi!)),
      );
      return [];
    }

    // A cache opens; a landmark is worked. They are different deeds on the
    // map, so they are different sounds - and a landmark lights the sky, where
    // a cache is seen to open (`openCrateAt`).
    if (poi!.effect === 'unlock-extraction') {
      flashScreen(this.cameras.main, 140, [56, 189, 248]);
      audioManager.play('landmarkWorked');
    } else {
      audioManager.play('cacheOpen');
    }
    if (this.cacheReward(poi!).length > 0) {
      this.beginSearch(poi!);
      this.openCrateAt(poi!);
    } else if (!(lostHaul && (this.runSession?.lostHaul?.pokemon.length ?? 0) > 0)) {
      // Kept while a Pokemon of the last raid's still waits by it for room.
      this.removePoi(poi!.id);
    }
    if (poi!.effect === 'unlock-extraction') {
      const exit = poi!.unlockedExtractionLabel ?? 'A NEW EXIT';
      this.refreshExtractionMarkers();
      // A raid nobody hunts on (`isHunterEligible`) has no forecast to give.
      return [`${poi!.label}: ${exit} is open.`, ...(this.isHunterEligible() ? [this.rangerForecast()] : [])];
    }
    return welcomed;
  }

  /** Where this raid's search of a cache has got to (`ActiveRunSession.cachesSearched`). */
  private searchStateOf(poi: WorldPoi): CacheSearchState {
    return this.runSession?.cachesSearched?.[poi.id] ?? FRESH_SEARCH;
  }

  /** The pieces still in a cache this raid has opened, or all of them if it has not. */
  private piecesLeftIn(poi: WorldPoi): number {
    return searchPieces(this.cacheReward(poi)).length - this.searchStateOf(poi).taken.length;
  }

  /**
   * What a cache pays this raid: what it is authored to, less a guard's hoard
   * this save has already banked (`world/guards.ts`), which is had once.
   * Read off the save as the raid's world is built, so it never changes under
   * a search in progress.
   */
  private cacheReward(poi: WorldPoi): WorldPoi['reward'] {
    // What an errand left in it this raid comes to light first (`RunPlan.cacheFinds`): it is what the walk here was for.
    const finds = this.runSession?.plan?.cacheFinds?.[poi.id] ?? [];
    const pays = rewardThisRaid(poi.reward, this.hoardIn(poi.id), this.hoardBanked(poi.id));
    const surprise = this.surpriseIn(poi);
    return [...finds, ...pays, ...(surprise ? [{ itemId: surprise, quantity: 1 }] : [])] as WorldPoi['reward'];
  }

  /**
   * What is under a hiding place's usual things this raid, if it is one of the
   * six (`world/cacheSurprise.ts`): last, so it is the last ??? to come to
   * light. Never in a trainer's bag or the last raid's, which are rolled
   * already, nor anywhere on a raid led by the hand to one thing.
   */
  private surpriseIn(poi: WorldPoi): ItemId | undefined {
    const plan = this.runSession?.plan;
    if (plan?.seed === undefined || plan.stagedChase || plan.pidgeyMission || plan.guidedMission?.held || poi.reward.length === 0 || isBagId(poi.id)) {
      return undefined;
    }
    return cacheSurprise(plan.seed, poi.id, poi.reward);
  }

  /**
   * The name of what a landmark's guard still sits on, for its caption: the
   * guided mission's thing while it is kept there and still in it (MEOWTH Lv 5
   * HAS THE BOLTHOLE KEY), or else the stone it sits on this save.
   */
  private unbankedHoardName(poiId: string): string | undefined {
    const mission = this.runSession?.plan?.guidedMission;
    const thing = this.guidedMissionThing();
    if (mission?.cache === poiId && thing) {
      return missionThingSaid(thing.itemId);
    }
    const hoard = this.hoardIn(poiId);
    return hoard && !this.hoardBanked(poiId) ? getItemById(hoard)?.displayName : undefined;
  }

  /** What a landmark's guard sits on, if one does (`MapFilePokemon.sitsOn`). */
  private hoardIn(poiId: string): ItemId | undefined {
    return this.currentMap.entities.find((entity) => entity.guards?.poiId === poiId)?.guards?.hoard;
  }

  /** Whether this save has banked the hoard of the guard on a landmark, by its stable key (`guards.key`). */
  private hoardBanked(poiId: string): boolean {
    const key = this.currentMap.entities.find((entity) => entity.guards?.poiId === poiId)?.guards?.key;
    return key !== undefined && this.guardHoardsBanked?.has(key) === true;
  }

  /** The guards' hoards this raid has taken out of their landmarks, by their stable keys, for the save to bank (`hoardTaken`). */
  private hoardsTaken(): string[] {
    return this.currentMap.entities.flatMap((entity) => {
      const guarded = entity.guards;
      const poi = guarded && this.currentMap.pois.find((candidate) => candidate.id === guarded.poiId);
      return guarded?.hoard && poi && !this.guardHoardsBanked?.has(guarded.key) &&
        hoardTaken(searchPieces(this.cacheReward(poi)), this.searchStateOf(poi).taken, guarded.hoard)
        ? [guarded.key]
        : [];
    });
  }

  /**
   * Opens the search panel on a cache, carrying on from wherever this raid left it.
   *
   * The arrow that walked the player onto it is spent here: a direction closes
   * a search, and a player walking onto a trainer's bag is holding one, so the
   * panel flashed up and was gone on the next frame - and a bag once opened is
   * not opened again by a passing step, so what was in it could not be seen at
   * all (Olly, Cerulean Gym, 29 Nov 2026). Walking away is a fresh press.
   */
  private beginSearch(poi: WorldPoi): void {
    recordAction(`Search opened: ${poi.label}`);
    this.searchPanelInMs = 0;
    this.spentPresses.spendHeld(this.directionKeys);
    this.search = { kind: 'cache', poi, pieces: searchPieces(this.cacheReward(poi)), takingAll: false, said: null, foundSaid: null };
    this.lookIntoTheCrate(poi);
    this.refreshPoiCaption(poi);
    this.renderSearch();
  }

  /**
   * A crate opened for the first time is seen to open: it hops, its lid comes
   * up, and the panel follows. The search is on from the press, so the beat is
   * time spent searching and no more, and a press inside it is the search's
   * own (`handleSearchInput`). A lock is seen to take its pick: it goes in,
   * turns and snaps, and the corner says it is spent.
   */
  private openCrateAt(poi: WorldPoi): void {
    if (poi.effect === 'unlock-extraction') {
      return;
    }
    const foot = tileFoot(poi.position);
    const down = this.isStoodOn(poi) ? CRATE_IN_FRONT_PX : 0;
    if (!prefersReducedMotion()) {
      this.searchPanelInMs = CRATE_OPEN_MS + (poi.locked ? PICK_TURNS_MS : 0);
      this.renderSearch();
    }
    this.reactions?.openCrate(
      `poi:${poi.id}`,
      {
        foot: { ...foot, y: foot.y + down },
        pose: ({ rise, lid }) => {
          // Emptied or walked away from in the meantime, it is as it was last drawn.
          const station = this.poiSprites.get(poi.id);
          if (!station) {
            return;
          }
          this.standCrate(poi, this.isHeldOpen(poi), rise);
          (station.list[0] as Phaser.GameObjects.Image | undefined)?.setTexture(iconTextureKey(crateIcon(poi, lid)));
        },
        ...(poi.locked ? { pick: { icon: itemIconName('lockpick'), at: { ...foot, y: foot.y + down - 5 } } } : {}),
      },
      () => audioManager.play('bagDropped'),
    );
    if (poi.locked) {
      this.sayInTheCorner(LOCKPICK_SPENT_WORDS, itemIconName('lockpick'));
    }
  }

  private isStoodOn(poi: WorldPoi): boolean {
    return !this.targetTile && isSameTile(this.currentTile, poi.position);
  }

  /** Searched from the tile it stands on: in front of whoever has it open, rather than under their feet. */
  private isHeldOpen(poi: WorldPoi): boolean {
    return this.search?.kind === 'cache' && this.search.poi.id === poi.id && this.isStoodOn(poi);
  }

  /** Puts a crate in front of whoever stands on it, or back under them, and so far off the ground. */
  private standCrate(poi: WorldPoi, inFront: boolean, rise = 0): void {
    const station = this.poiSprites.get(poi.id);
    const at = cratePlace(poi, inFront);
    station?.setY(at.y - rise);
    if (station && station.depth !== at.depth) {
      station.setDepth(at.depth);
    }
  }

  /** A crate stood on comes up in front of the player, so they turn to it: stepped onto from below, they had their back to it. */
  private lookIntoTheCrate(poi: WorldPoi): void {
    if (this.isStoodOn(poi)) {
      this.facing = 'down';
      this.showIdlePose();
    }
  }

  /** A few words in the corner beside a thing's picture, where a find is named, gone by themselves (`world/loot.ts` `findChip`). */
  private sayInTheCorner(words: string, icon: string): void {
    this.lastFind = { words, icon, atMs: this.time.now, n: (this.lastFind?.n ?? 0) + 1 };
  }

  /**
   * No, not without this: the thing rattles, the picture of what opens it
   * shakes no over it, and the corner names it and says the one thing a
   * picture cannot - where one is to be had.
   */
  private wantsAnOpener(
    key: string,
    things: readonly (Movable | undefined)[],
    at: GridPosition,
    opener: ItemId,
    words: string,
    answering?: (now: boolean) => void,
  ): void {
    audioManager.play('denied');
    this.reactions?.refuse(key, things.filter((thing) => thing !== undefined), itemIconName(opener), this.overTile(at), answering);
    this.sayInTheCorner(words, itemIconName(opener));
  }

  /** Where a key that opens something is to be had: a prize of its own map, or only its name. */
  private keyWords(key: ItemId): string {
    const name = ITEMS[key].displayName.toUpperCase();
    return this.currentMap.loot.some((loot) => loot.itemId === key) ? `THE ${name} IS ON THIS MAP` : `NEEDS THE ${name}`;
  }

  /** Where a picture over a tile hangs: off the top of what stands there, or over the player's head where they are in the way. */
  private overTile(at: GridPosition): Above {
    const inTheWay = this.currentTile.x === at.x && (this.currentTile.y === at.y || this.currentTile.y === at.y - 1);
    return { x: (at.x + 0.5) * TILE_SIZE, y: inTheWay ? Math.round(this.player.y) : at.y * TILE_SIZE, row: at.y };
  }

  /**
   * The search, `clockMs` further on: charged exactly as the raid clock is, so
   * a fight's opening beat or a cutscene searches nothing, and everything else
   * - reading a line, standing still with the hunter coming - is search time.
   */
  private advanceSearch(clockMs: number): void {
    const search = this.search;
    const session = this.runSession;
    // A pile is lying in the open: nothing in it waits to come to light.
    if (!search || search.kind === 'pile' || !session || clockMs <= 0) {
      return;
    }
    const was = this.searchStateOf(search.poi);
    const now = searchOn(was, search.pieces, clockMs);
    if (now === was) {
      return;
    }
    (session.cachesSearched ??= {})[search.poi.id] = now;
    const revealedBefore = piecesRevealed(search.pieces, was.searchedMs);
    if (piecesRevealed(search.pieces, now.searchedMs) > revealedBefore) {
      // A bag's rare find or treasure comes to light with the one bright
      // sound the raid keeps for a prize; anything else with a tick.
      const cameToLight = search.pieces.slice(revealedBefore, piecesRevealed(search.pieces, now.searchedMs));
      const prize = cameToLight.find(isPrizeFind);
      audioManager.play(prize ? 'prizeSighted' : 'select');
      if (prize) {
        this.rareLeaking = false;
        this.rareRisen = { at: search.poi.position, tier: prize.find, itemId: prize.itemId, ms: 0 };
      }
      // TAKE ALL takes what is left as it comes to light.
      if (search.takingAll) {
        this.takeSearched(piecesToTake(now, search.pieces));
      }
    }
  }

  /**
   * Takes pieces out of the cache being searched into the pack, one at a
   * time, until one will not go in. Each goes in as a find does
   * (`collectRunItem`), so it is at risk until extraction like any other, and a
   * cache whose last piece is taken is spent and leaves the map.
   */
  private takeSearched(indices: readonly number[]): void {
    const search = this.search;
    const session = this.runSession;
    if (search?.kind === 'pile') {
      this.takeFromPile(search, indices);
      return;
    }
    if (!search || !session) {
      return;
    }
    const roomMade: string[] = [];
    let errandFound: readonly string[] | null = null;
    // Room made before the find is said before it; room made for the rest after.
    let roomMadeBeforeFind = 0;
    for (const index of indices) {
      const state = this.searchStateOf(search.poi);
      const taken = takePiece(state, search.pieces, index);
      if (!taken) {
        continue;
      }
      const itemId = search.pieces[index].itemId;
      let madeRoom = this.collectRunItem(itemId, 1) ? 0 : this.makeRoomWithMoney(search.pieces[index]);
      if (madeRoom) {
        roomMade.push(madeRoomLine(formatMoney(madeRoom), `the ${ITEMS[itemId].displayName.toUpperCase()}`));
      }
      // Somebody's lost thing is never refused for room either (`world/roomForErrand.ts`).
      let errandRoom: string | null = null;
      if (madeRoom === null) {
        const putDown = this.makeRoomForAnErrand(itemId, 1);
        if (putDown && this.collectRunItem(itemId, 1)) {
          errandRoom = putDown;
          madeRoom = 0;
        }
      }
      if (madeRoom === null) {
        audioManager.play('denied');
        search.takingAll = false;
        search.said = searchRefusal(itemId);
        break;
      }
      (session.cachesSearched ??= {})[search.poi.id] = taken;
      audioManager.play('lootPickup');
      // A prize, or the things the last raid lost (`run/lostHaul.ts`): what the raid went down for.
      if (isPrizeFind(search.pieces[index]) || search.poi.id === LOST_HAUL_BAG_ID) {
        this.goOnAir();
      }
      // Said in the panel rather than a line: the search is still open.
      search.said = madeRoom > 0 ? searchMadeRoom(formatMoney(madeRoom)) : this.packReseated ? SEARCH_RESEATED : null;
      this.packReseated = false;
      // An errand's thing kept here (`RunPlan.cacheFinds`) is the walk's whole
      // point, and a guided mission's calls the ride: it is said in the box,
      // and the search closes for it. TAKE ALL finishes taking first: SPACE
      // ALL on MEOWTH'S HOARD took the BOLTHOLE KEY alone, Oak broke in about
      // the bike, and a second SPACE took the rest - three of five first-hour
      // players stopped on it (usability test, 12 Dec 2026). A number key
      // takes one row, so only what was asked for is taken. Stood on still,
      // the cache opens again on whatever is left once the box is read
      // (`openSearchUnderfoot`).
      const found = this.errandThingFound(itemId, errandRoom);
      if (found) {
        errandFound = found;
        roomMadeBeforeFind = roomMade.length;
        continue;
      }
      if (errandRoom) {
        roomMade.push(madeRoomLine(errandRoom, `the ${ITEMS[itemId].displayName.toUpperCase()}`));
      }
    }
    const after = this.searchStateOf(search.poi);
    if (errandFound) {
      search.foundSaid = [...roomMade.slice(0, roomMadeBeforeFind), ...errandFound, ...roomMade.slice(roomMadeBeforeFind)];
      roomMade.length = 0;
    }
    // TAKE ALL pressed before the rest has come to light holds the find's box
    // until the rest is in too, or the pack refuses a piece.
    if (search.foundSaid && !(search.takingAll && !searchFinished(after, search.pieces))) {
      const said = [...search.foundSaid, ...roomMade];
      search.foundSaid = null;
      // A bag emptied still lies there while a Pokemon of the last raid waits by it for room.
      if (cacheEmptied(after, search.pieces) && !this.lostPokemonWaitBy(search.poi)) {
        this.removePoi(search.poi.id);
      } else {
        this.refreshPoiCaption(search.poi);
      }
      this.closeSearch();
      this.interrupt(said);
      return;
    }
    if (cacheEmptied(after, search.pieces) && !this.lostPokemonWaitBy(search.poi)) {
      this.removePoi(search.poi.id);
      this.closeSearch();
      if (roomMade.length > 0) {
        this.interrupt(roomMade);
      }
      return;
    }
    this.refreshPoiCaption(search.poi);
  }

  /**
   * A prize must never block a reward: a find worth the name (a bag's rare or
   * treasure) the pack has no room for goes in by putting down just enough
   * money, which lies where the player stands to take back. Koga's ₽1800 filled
   * the pack, and the TM40 AERIAL ACE in his pouch said NO ROOM (gyms playtest,
   * 26 Nov 2026). The amount put down, or null when it still would not go in.
   */
  private makeRoomWithMoney(piece: SearchPiece): number | null {
    if (!isPrizeFind(piece)) {
      return null;
    }
    const amount = this.bag.leastToMakeRoom(CURRENCY_ITEM_ID, piece.itemId, 1);
    if (!amount || !this.bag.remove(CURRENCY_ITEM_ID, amount)) {
      return null;
    }
    if (!this.collectRunItem(piece.itemId, 1)) {
      this.bag.add(CURRENCY_ITEM_ID, amount);
      return null;
    }
    this.putDownHere(CURRENCY_ITEM_ID, amount);
    return amount;
  }

  /**
   * Makes room in the pack for an errand's thing - a mission's, or a favour's
   * - that would not go in, by putting down what must go where the player
   * stands (`world/roomForErrand.ts`), and answers what went, named as a
   * line says it (`the MOORING ROPE`): the find says it after itself
   * (`errandThingFound`). Null when the thing is no errand's, goes in as it
   * is, or would not go in whatever was put down.
   */
  private makeRoomForAnErrand(itemId: ItemId, quantity: number): string | null {
    const errands = new SaveManager().load()?.raidProgress?.errands;
    if (!openErrandForItem(itemId, errands)) {
      return null;
    }
    return this.putDownToMakeRoom(thingsToPutDown(this.bag, itemId, quantity, (id) => openErrandForItem(id, errands) !== undefined));
  }

  /**
   * Makes room in the pack for a Pokemon the last raid lost, waiting by its
   * things, by the same rule as a mission's thing: never another favour's
   * thing. What was put down, as it is said, or null when nothing was.
   */
  private makeRoomForAWaitingPokemon(pokemon: Pokemon): string | null {
    const errands = new SaveManager().load()?.raidProgress?.errands;
    return this.putDownToMakeRoom(
      thingsToPutDownForPokemon(this.bag, pokemonCargo('incoming', pokemon), (id) => openErrandForItem(id, errands) !== undefined),
    );
  }

  /** Puts these down where the player stands, and names them as the box says it; null when there are none. */
  private putDownToMakeRoom(putDown: readonly { readonly itemId: string; readonly quantity: number }[] | null): string | null {
    if (!putDown || putDown.length === 0) {
      return null;
    }
    for (const line of putDown) {
      this.bag.remove(line.itemId, line.quantity);
      this.putDownHere(line.itemId as ItemId, line.quantity);
    }
    const names = putDown.map((line) => (line.quantity === 1 && line.itemId !== CURRENCY_ITEM_ID ? `the ${findName(line.itemId as ItemId, 1)}` : findName(line.itemId as ItemId, line.quantity)));
    return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  }

  /** Redraws a cache's caption to say how much is left in it - if it is drawn at all. */
  private refreshPoiCaption(poi: WorldPoi): void {
    if (!this.poiSprites.has(poi.id)) {
      return;
    }
    this.removePoi(poi.id);
    this.createPoi(poi);
  }

  /**
   * The one mouse rule for a search (Olly, 28 Nov 2026,
   * `ui/menuDrag.ts`): a piece's row is pressed and dragged out of the panel
   * onto the controls bar's PACK tile, which is lit while one is carried, and
   * the drop takes it exactly as its number key does - a refusal for room
   * included. Let go anywhere else, it stays in the cache. The bar is the
   * page's and not the canvas's, so the drag is followed on the page's own
   * pointer events; a click on a row takes nothing.
   */
  private listenForSearchDrag(): void {
    // A game with no canvas (the suite's stand-in) has no pointer to drag with.
    const canvas = this.game.canvas as HTMLCanvasElement | undefined;
    if (!canvas?.addEventListener) {
      return;
    }
    const PACK_TILE = `.controls-bar [data-key="Key${RAID_KEY_LETTERS.bag}"]`;
    let pressed: { readonly index: number; readonly itemId: string; readonly x: number; readonly y: number } | null = null;
    let ghost: HTMLImageElement | null = null;
    const packTile = (): HTMLElement | null => document.querySelector<HTMLElement>(PACK_TILE);
    const overPack = (x: number, y: number): boolean => {
      const tile = packTile();
      return tile !== null && document.elementFromPoint(x, y)?.closest(PACK_TILE) === tile;
    };
    const end = (): void => {
      ghost?.remove();
      ghost = null;
      pressed = null;
      packTile()?.classList.remove('is-drag-target', 'is-drag-over');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    const move = (event: PointerEvent): void => {
      if (!pressed) {
        return;
      }
      if (!ghost) {
        if (Math.abs(event.clientX - pressed.x) <= DRAG_SLOP_PX && Math.abs(event.clientY - pressed.y) <= DRAG_SLOP_PX) {
          return;
        }
        // The piece's own icon, as big as the panel draws it.
        const size = (canvas.getBoundingClientRect().width / this.scale.width) * 16;
        ghost = document.createElement('img');
        ghost.src = iconUrl(itemIconName(pressed.itemId));
        ghost.alt = '';
        ghost.className = 'pixel-ui search-drag-ghost';
        ghost.style.width = `${size}px`;
        ghost.style.height = `${size}px`;
        document.body.append(ghost);
        packTile()?.classList.add('is-drag-target');
      }
      ghost.style.left = `${event.clientX}px`;
      ghost.style.top = `${event.clientY}px`;
      packTile()?.classList.toggle('is-drag-over', overPack(event.clientX, event.clientY));
    };
    const up = (event: PointerEvent): void => {
      const was = pressed;
      const carried = ghost !== null;
      const onPack = overPack(event.clientX, event.clientY);
      end();
      if (!was || !carried) {
        return;
      }
      if (onPack && this.search) {
        this.takeSearchRow(was.index);
      } else {
        audioManager.play('denied');
      }
    };
    const down = (event: PointerEvent): void => {
      if (event.button !== 0 || !this.search || !this.searchPanel) {
        return;
      }
      const box = canvas.getBoundingClientRect();
      const row = this.searchPanel.rowAt(
        ((event.clientX - box.left) / box.width) * this.scale.width,
        ((event.clientY - box.top) / box.height) * this.scale.height,
      );
      if (!row) {
        return;
      }
      // A finger has no number keys and no PACK tile under it to drag to: the
      // row tapped is the row taken, as a question's answer is
      // (`ui/ChoicePrompt.ts`). Olly, 1 Dec 2026: "I obviously can't
      // press those on a mobile."
      if (!fromMouse(event)) {
        event.preventDefault();
        if (this.searchAnswersPointer()) {
          this.takeSearchRow(row.index);
        }
        return;
      }
      event.preventDefault();
      pressed = { ...row, x: event.clientX, y: event.clientY };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    };
    canvas.addEventListener('pointerdown', down);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      canvas.removeEventListener('pointerdown', down);
      end();
    });
  }

  /**
   * Whether a tap on the search panel is the panel's to answer: nothing else
   * is on screen to read or answer.
   */
  private searchAnswersPointer(): boolean {
    return Boolean(
      this.search &&
        !this.dialogBox.visible &&
        !this.trainerPrompt &&
        !this.cutscene &&
        !this.isWarping &&
        !this.pendingHubTransition &&
        this.scene.isActive(),
    );
  }

  /**
   * Takes what one row of the open search lists: a row is a thing, however
   * many of it there are, so its number key, tap or drag takes all of it that
   * has come to light - as many as the pack will hold.
   */
  private takeSearchRow(row: number): void {
    if (this.search) {
      this.takeSearched(this.searchView(this.search).rows[row]?.takes ?? []);
    }
  }

  /**
   * What lies where the pack is put down: the rows of the search it was opened
   * over, to make room, taken from there exactly as their number keys take them
   * here - and whatever else is on the player's own tile, what they have just
   * put down out of the pack before anything. A row that takes the last of a
   * search, or finds what somebody asked for, is the world's again: the pack
   * shuts on it.
   */
  private findsUnderThePack(): BagFinds {
    const { search } = this;
    const searched = (): readonly WaitingFind[] =>
      search && this.search === search
        ? this.searchView(search).rows.flatMap(({ itemId, takes }, row) =>
            itemId === null || takes.length === 0
              ? []
              : [{ row, itemId, quantity: search.kind === 'pile' ? takes.reduce((sum, index) => sum + this.pilePieces(search)[index].loot.quantity, 0) : takes.length }],
          )
        : [];
    // One row a kind, and a kind keeps its row however many times it is put down and taken back.
    const kinds: ItemId[] = [];
    const lying = (): readonly WaitingFind[] => {
      const pieces = this.lyingHere();
      for (const { itemId } of pieces) {
        if (!kinds.includes(itemId)) {
          kinds.push(itemId);
        }
      }
      return kinds.flatMap((itemId, index) => {
        const quantity = pieces.reduce((sum, piece) => sum + (piece.itemId === itemId ? piece.quantity : 0), 0);
        return quantity > 0 ? [{ row: LYING_ROWS_FROM + index, itemId, quantity }] : [];
      });
    };
    const left = (): readonly WaitingFind[] => [...searched(), ...lying()];
    const amount = (): number => left().reduce((sum, { quantity }) => sum + quantity, 0);
    const take: BagFinds['take'] = (row) => {
      const before = amount();
      if (row >= LYING_ROWS_FROM) {
        return this.takeLying(kinds[row - LYING_ROWS_FROM]) ? 'over' : amount() < before ? 'taken' : 'refused';
      }
      if (!search) {
        return 'refused';
      }
      this.takeSearchRow(row);
      if (this.search !== search) {
        return 'over';
      }
      // Said on the pack, where it was pressed: the panel is not on screen to say it.
      search.said = null;
      return amount() < before ? 'taken' : 'refused';
    };
    return {
      title: search ? this.searchTitle(search) : PILE_TITLE,
      left,
      take: (row) => {
        const answer = take(row);
        if (answer !== 'over') {
          // The raid stands still behind the bag, and the gold of a pick-up would stand with it.
          endFlash(this.cameras.main);
        }
        return answer;
      },
    };
  }

  /**
   * What lies on the player's own tile that no open search already lists. A
   * piece the room has still to settle, or in somebody's hands, is not theirs
   * to pick up from here.
   */
  private lyingHere(): readonly WorldLoot[] {
    if (!this.isLootAvailable() || this.search?.kind === 'pile') {
      return [];
    }
    return this.pileHere().filter((piece) => !this.isStillHeld(piece) && !this.isSharedLoot(piece));
  }

  /** Picks up every piece of a kind lying here that will go in. True when the world has something to say about one of them. */
  private takeLying(itemId: ItemId | undefined): boolean {
    const notes: string[] = [];
    for (const loot of this.lyingHere().filter((piece) => piece.itemId === itemId)) {
      const worthABox = this.isWorthABox(loot);
      const line = this.tryCollectOnePiece(loot);
      if (!this.collectedLootIds.has(loot.id)) {
        break;
      }
      if (worthABox && line) {
        notes.push(...line);
      }
    }
    if (notes.length > 0) {
      this.interrupt(notes);
    }
    return notes.length > 0;
  }

  /** Whether what is picked up has a line of its own that a list or a picture of it cannot say: an errand's thing, a secret's. */
  private isWorthABox(loot: WorldLoot): boolean {
    return !isDroppedPiece(loot) && (loot.secret !== undefined || openErrandForItem(loot.itemId, new SaveManager().load()?.raidProgress?.errands) !== undefined);
  }

  /** Puts the search panel away; the cache keeps what was not taken. */
  private closeSearch(): void {
    const search = this.search;
    if (search) {
      recordAction(`Search shut: ${this.searchTitle(search)}`);
    }
    this.search = null;
    this.searchPanel?.hide();
    // Put back where it stands, its lid still up.
    if (search?.kind === 'cache') {
      this.refreshPoiCaption(search.poi);
    }
    // Walked away from while TAKE ALL waited on the rest: the find is still said.
    if (search?.kind === 'cache' && search.foundSaid) {
      this.interrupt(search.foundSaid);
    }
  }

  /** The pieces still lying where the player stands (`world/groundPile.ts`). */
  private pileHere(): WorldLoot[] {
    return piecesOnTile(this.lootForCurrentMap(), this.currentTile, this.collectedLootIds);
  }

  /**
   * Opens the search of what the player is standing on, if there is one to
   * open and none is: a pile on the ground, or a cache this raid has already
   * opened that still holds something - a beaten trainer's bag left half
   * searched included. Asked on every frame the player stands still with
   * nothing on screen to read, and so never while a direction is held: a bag
   * in a lane is walked over on the way through, as it always was, and opens
   * for whoever stops on it. Stepping back on to a bag offered nothing at all
   * (Olly, 1 Dec 2026). `asked` is SPACE: it opens one walked away
   * from by a step that was refused, too. True when a search was opened.
   */
  /** A cache this raid has opened, under the player, with something still in it or a Pokemon of the last raid waiting by it. */
  private cacheOpenedUnderfoot(): WorldPoi | undefined {
    const here = this.currentTile;
    return this.poisHere().find(
      (poi) =>
        poi.position.x === here.x &&
        poi.position.y === here.y &&
        this.activatedPoiIds.has(poi.id) &&
        !isLandmarkWorked(poi.id, this.completedContracts) &&
        (this.piecesLeftIn(poi) > 0 || this.lostPokemonWaitBy(poi)),
    );
  }

  /**
   * Whether the search under a player standing still is about to open again
   * (`openSearchUnderfoot`): shut for a box said over it - a mission's find and
   * Oak's call of the ride - and opening on what is left once the box is read.
   * Between the box and the search is a frame with neither on screen, and the
   * lift's hunter was sent in it: MEOWTH'S HOARD opened again on its furniture,
   * the player chose a cushion, and LORELEI's "!" and head start ran out while
   * they did, so she stood a tile off as the hoard shut and the run for the
   * ride was a fight on the spot (first-session critic, round 3, 9 Dec 2026).
   */
  private searchReopensUnderfoot(): boolean {
    if (this.search || !this.isLootAvailable()) {
      return false;
    }
    const here = this.currentTile;
    if (this.searchShutAt && this.searchShutAt.x === here.x && this.searchShutAt.y === here.y) {
      return false;
    }
    const pieces = this.cacheOpenedUnderfoot();
    return (isPile(this.pileHere()) && !this.onlyWhatWasPutDown()) || (pieces !== undefined && this.piecesLeftIn(pieces) > 0);
  }

  /** Whether all that lies here is what the player has just put down here themselves (`putDownAt`). */
  private onlyWhatWasPutDown(): boolean {
    const here = this.currentTile;
    if (this.putDownAt && (this.putDownAt.x !== here.x || this.putDownAt.y !== here.y)) {
      this.putDownAt = undefined;
    }
    return this.putDownAt !== undefined && this.pileHere().every((piece) => isDroppedPiece(piece));
  }

  private openSearchUnderfoot(asked = false): boolean {
    if (this.search || !this.isLootAvailable()) {
      return false;
    }
    const here = this.currentTile;
    if (this.searchShutAt && (this.searchShutAt.x !== here.x || this.searchShutAt.y !== here.y)) {
      this.searchShutAt = null;
    }
    if (!asked) {
      const input = this.readInput();
      if (this.searchShutAt || input.up || input.down || input.left || input.right) {
        return false;
      }
    }
    this.searchShutAt = null;
    const pile = this.pileHere();
    if (isPile(pile) && (asked || !this.onlyWhatWasPutDown())) {
      recordAction(`Search opened: ${PILE_TITLE}`);
      this.search = { kind: 'pile', tile: { ...here }, lootIds: pile.map((piece) => piece.id), said: null };
      audioManager.play('select');
      this.renderSearch();
      return true;
    }
    const opened = this.cacheOpenedUnderfoot();
    if (!opened) {
      return this.openWhatWasNeverOpenedUnderfoot(asked);
    }
    // The last raid's Pokemon waiting by its things come whenever the bag is
    // opened, and stood on is opened: they came only to a player facing it
    // from beside it, so one refused for room never came at all to a player
    // who had walked on to the bag (missions first-hour playtest, 6 Dec 2026).
    const welcomed = this.lostPokemonWaitBy(opened) ? this.welcomeBackLostPokemon() : [];
    if (this.piecesLeftIn(opened) > 0) {
      this.beginSearch(opened);
    } else {
      // Nothing to search: asked once, until the player steps off and back.
      this.searchShutAt = { ...here };
    }
    if (welcomed.length > 0) {
      this.dialogBox.showMessages(welcomed);
    }
    return true;
  }

  /**
   * A bag the player stands on that was never opened. The step that lands on a
   * bag opens it, but a fight that comes on that same step takes its turn: a
   * guard beside the bag the last raid lost (the bag lies where the player
   * fell, and that is beside MEOWTH'S HOARD for whoever lost to its guard)
   * left them standing on it after the fight with the compass saying HERE and
   * SPACE answering nothing, and a raid taken up on its tile did the same (the
   * softlock-picker pass, 6 Dec 2026). Opened here as the step would have
   * opened it. True when it was.
   *
   * A box or a landmark was the same, and is opened when it is `asked` for: run
   * from MEOWTH, walk on to its hoard, beat it there, and SPACE did nothing on
   * the BOLTHOLE KEY until the player stepped off and back (22 Dec 2026). Not
   * while its guard is still there, who is what stands between them.
   */
  private openWhatWasNeverOpenedUnderfoot(asked: boolean): boolean {
    const here = this.currentTile;
    const unopened = this.poisHere().some(
      (poi) =>
        poi.position.x === here.x &&
        poi.position.y === here.y &&
        !this.activatedPoiIds.has(poi.id) &&
        (isBagId(poi.id) || (asked && !this.guardsHere().some((guard) => guard.guards.poiId === poi.id))),
    );
    if (!unopened) {
      return false;
    }
    const said = this.tryActivatePoiAt(here);
    if (said === null) {
      return false;
    }
    if (said.length > 0) {
      this.dialogBox.showMessages([...said]);
    }
    return true;
  }

  /** Whether a Pokemon the last raid lost still waits by this bag for room (`run/lostHaul.ts`). */
  private lostPokemonWaitBy(poi: WorldPoi): boolean {
    return poi.id === LOST_HAUL_BAG_ID && (this.runSession?.lostHaul?.pokemon.length ?? 0) > 0;
  }

  /**
   * An open pile as the panel lists it: every piece it was opened on, the
   * ones picked up since marked taken, and anything put down on it meanwhile
   * - the pack is opened over the panel to make room - added at the end.
   */
  private pilePieces(search: PileSearchOpen): PilePiece[] {
    const { x, y } = search.tile;
    const here = this.lootForCurrentMap().filter((loot) => loot.position.x === x && loot.position.y === y);
    for (const loot of here) {
      if (!search.lootIds.includes(loot.id) && !this.collectedLootIds.has(loot.id)) {
        search.lootIds.push(loot.id);
      }
    }
    return search.lootIds.flatMap((id) => {
      const loot = here.find((piece) => piece.id === id);
      return loot ? [{ loot, taken: this.collectedLootIds.has(id) }] : [];
    });
  }

  /**
   * Picks pieces of a pile up, one at a time, until one will not go in - said
   * in the panel, as a cache says it, with the way to the pack. Each goes in
   * exactly as stepping on it alone would have put it in (`tryCollectOnePiece`):
   * a dropped piece back, a find as a find, a room's piece by its claim. What
   * the panel cannot say - an errand's thing found, a secret's - is said in a
   * box once the pile is gone; a plain find needs no box, its row says TAKEN.
   */
  private takeFromPile(search: PileSearchOpen, indices: readonly number[]): void {
    const notes: string[] = [];
    for (const index of indices) {
      const piece = this.pilePieces(search)[index];
      if (!piece || piece.taken) {
        continue;
      }
      const { loot } = piece;
      const worthABox = this.isWorthABox(loot);
      const line = this.tryCollectOnePiece(loot);
      if (!this.collectedLootIds.has(loot.id)) {
        // Refused for room (a room's piece still being claimed says nothing).
        if (line !== null) {
          search.said = searchRefusal(loot.itemId);
          break;
        }
        continue;
      }
      search.said = line?.some((said) => said.includes(RESEAT_NOTE)) ? SEARCH_RESEATED : null;
      if (worthABox && line) {
        notes.push(...line);
      }
    }
    if (pileToTake(this.pilePieces(search)).length === 0) {
      this.closeSearch();
    }
    if (notes.length > 0) {
      this.interrupt(notes);
    }
  }

  /** What the panel is headed with: the cache's name, or the ground. */
  private searchTitle(search: CacheSearchOpen | PileSearchOpen): string {
    return search.kind === 'cache' ? search.poi.label : PILE_TITLE;
  }

  /**
   * What the keys do while a search is open, asked with nothing else on
   * screen to read. A number takes that row's thing, the interact key takes every
   * piece that has come to light and every one still to come, and any
   * direction pressed since it opened is walking away (one still held from
   * the step onto it is spent, `beginSearch`) - the search closes and the step is taken, so
   * leaving costs nothing but what was left behind. BACK closes it where they
   * stand, as it shuts every other box: a new phone player pressed it over
   * their own lost bag and nothing happened (22 Dec 2026). True when the key
   * was the search's.
   */
  private handleSearchInput(): boolean {
    const search = this.search;
    if (!search) {
      return false;
    }
    if (this.keyPresses.justPressed(this.controls.back)) {
      audioManager.play('cancel');
      this.closeSearch();
      // Shut by its player: it opens again when they press OK, or step off and back.
      this.searchShutAt = { ...this.currentTile };
      return true;
    }
    const numbered = this.controls.phrases.findIndex((key) => this.keyPresses.justPressed(key));
    if (numbered >= 0 && this.talkOpenMs === 0) {
      this.searchPanelInMs = 0;
      this.takeSearchRow(numbered);
      return true;
    }
    if (this.isInteractionPressed()) {
      this.searchPanelInMs = 0;
      if (search.kind === 'pile') {
        this.takeSearched(pileToTake(this.pilePieces(search)));
        return true;
      }
      search.takingAll = true;
      this.takeSearched(piecesToTake(this.searchStateOf(search.poi), search.pieces));
      return true;
    }
    const input = this.readInput();
    if (input.up || input.down || input.left || input.right) {
      this.closeSearch();
      // Walked away from: not opened again under a player whose step is refused.
      this.searchShutAt = { ...this.currentTile };
    }
    return false;
  }

  /**
   * What is drawn over the screen's corners just now - THE MAP or a place
   * coming up on it, the dialogue box, a trainer's question, Oak's wireless -
   * which the HUD's chips and the search panel stand aside for rather than
   * peeking out from under; null while nothing is. The wireless was missing:
   * O pressed with MEOWTH'S HOARD's search open drew the set over the list, and
   * its rows and keys stuck out on both sides of it ("TAKEN", "LL", "VE";
   * the cheat-sheet pass, 7 Dec 2026).
   */
  private boxesOverTheCorners(): Rect | readonly Rect[] | null {
    if (this.mapScreen || this.revealScreen) {
      return { x: 0, y: 0, width: this.scale.width, height: this.scale.height };
    }
    const boxes: Rect[] = [];
    if (this.dialogBox.visible) {
      boxes.push(speechGround(this.scale, this.dialogBox));
    } else if (this.trainerPrompt) {
      boxes.push(...this.trainerPrompt.rects);
    }
    if (this.wireless) {
      boxes.push(this.wireless.bounds());
    }
    return boxes.length === 0 ? null : boxes.length === 1 ? boxes[0] : boxes;
  }

  /**
   * The search panel's words as the search now stands: a cache's, or a pile's.
   * Played by touch, the footer says to tap a row rather than naming its key.
   */
  private searchView(search: CacheSearchOpen | PileSearchOpen): SearchPanelView {
    if (search.kind === 'pile') {
      const pieces = this.pilePieces(search);
      return { title: PILE_TITLE, rows: pileRows(pieces), footer: pileFooter(pieces, search.said, touchPlay()) };
    }
    const state = this.searchStateOf(search.poi);
    return {
      title: search.poi.label,
      rows: searchRows(state, search.pieces),
      footer: searchFooter(state, search.pieces, search.takingAll, search.said, touchPlay()),
    };
  }

  /** The search panel's words, for `describeForTest`: what `renderSearch` draws. */
  private searchForTest(search: CacheSearchOpen | PileSearchOpen): { readonly title: string; readonly rows: readonly string[]; readonly footer: readonly string[] } {
    const view = this.searchView(search);
    return {
      title: view.title,
      rows: view.rows.map((row) => (row.key ? `[${row.key}] ${row.text}` : row.text)),
      footer: view.footer,
    };
  }

  /** Draws the search panel as the search now stands, or nothing while none is open. */
  private renderSearch(): void {
    const search = this.search;
    // A crate just opened is seen to open first (`openCrateAt`).
    if (!search || this.searchPanelInMs > 0) {
      this.searchPanel?.hide();
      return;
    }
    // A line said while searching - BLUE coming round the corner at VILLAGE
    // PUMP - is a box over the panel: the panel stands aside until it is read,
    // as the clock does, where its edge stuck out past the box (the phone hunt,
    // 6 Dec 2026).
    this.searchPanel?.render(this.searchView(search), this.boxesOverTheCorners());
  }

  private restoreSavedGame(savedGame: RestoredGame | undefined): void {
    if (!savedGame) {
      return;
    }

    this.party = savedGame.party;
    this.bag = savedGame.bag;
    this.currentMap = this.mapFor(savedGame.mapId);
    this.currentTile = { ...savedGame.position };
  }

  private saveGame(): void {
    if (this.runSession) {
      return;
    }
    const saveManager = new SaveManager();
    const existingGame = saveManager.load();
    saveManager.save({
      party: this.party,
      mapId: this.currentMap.id,
      position: this.currentTile,
      bag: this.bag,
      stash: existingGame?.stash,
      // A free-roam save only owns the party, position and bag. Everything else
      // has to be carried through verbatim or it is silently reset: contract
      // progress, the chosen starter, and recovery time already booked.
      raidProgress: existingGame?.raidProgress,
      starterSpeciesId: existingGame?.starterSpeciesId,
      pendingRecoveryMs: existingGame?.pendingRecoveryMs,
    });
  }

  /**
   * Makes a contract stop by standing on it, and - as `tryCollectLootAt` -
   * returns what to say about it so the caller can merge that line with a
   * trainer challenge on the same tile rather than one silencing the other.
   *
   * A drop that asks for supplies takes them out of the bag here, and refuses
   * the stop when they are not there: the warden's resupply is a delivery, so
   * arriving without the Potions has to be a readable "not yet" rather than a
   * silent nothing. It still returns a line, because the player did stop for it
   * and an encounter roll on the same tick would bury the message.
   */
  private tryMakeContractStopAt(position: GridPosition): string | null {
    const session = this.runSession;
    const contract = session?.plan?.contract;
    if (!contract || contract.mapId !== this.currentMap.id) {
      return null;
    }

    const steps = session.manager.snapshot().contractSteps;
    const marker = contract.markers.find(
      (candidate) =>
        !steps.includes(candidate.id) &&
        candidate.position.x === position.x &&
        candidate.position.y === position.y,
    );
    if (!marker) {
      return null;
    }

    const carriedIn = marker.carriedIn ?? [];
    if (missingCarryIn(carriedIn, (itemId) => this.bag.count(itemId)).length > 0) {
      audioManager.play('denied');
      return marker.shortMessage ?? 'You are not carrying what this drop needs.';
    }
    for (const { itemId, quantity } of carriedIn) {
      this.bag.remove(itemId, quantity);
    }

    session.manager.registerContractStep(marker.id);
    const drawn = this.contractMarkers.get(marker.id);
    drawn?.image.destroy();
    this.removeWorldLabel(drawn?.label);
    this.contractMarkers.delete(marker.id);
    flashScreen(this.cameras.main, 120, [96, 165, 250]);
    audioManager.play('contractStop');
    this.refreshRunTimerHud();
    this.saveGame();
    return contractStopMessage(contract, marker, session.manager.snapshot().contractSteps);
  }

  private returnLocation(): RaidLocation {
    return createBattleReturnLocation({
      mapId: this.currentMap.id,
      position: { ...this.currentTile },
      facing: this.facing,
    });
  }

  private extractionPointsForCurrentMap(): readonly ExtractionPoint[] {
    return (
      this.runSession?.plan?.extractionPoints ??
      withWorkedExitsOpen(extractionPointsOn(this.currentMap.id), this.completedContracts)
    ).filter((point) => point.mapId === this.currentMap.id);
  }

  private trainersForCurrentMap(): readonly RunTrainerEncounter[] {
    // A keeper beaten by somebody in the room steps aside for the rest of the
    // raid, so the door that win opened is a door and not a keeper in a lane.
    // A leader waiting on a badge stands once it is won, this raid or before
    // (`isChallenging`): Misty beaten, Koga is in his hall.
    const roomDoors = this.roomDoors();
    return this.trainerEncounters.filter(
      (trainer) =>
        trainer.mapId === this.currentMap.id &&
        !this.defeatedTrainerIds.has(trainer.trainer.id) &&
        isChallenging(trainer, this.defeatedBosses) &&
        !(trainer.bossId !== undefined && roomDoors.includes(trainer.bossId)) &&
        // TEAM PLANET's pair, run off from what they stood over (`tendStandoff`).
        !(this.runSession?.planetSeen === true && isPlanetStandoff(trainer)),
    );
  }

  /** The trainer stood on this tile, or with somebody alongside them who is. */
  private trainerStoodOn(tile: GridPosition): RunTrainerEncounter | undefined {
    return this.trainersForCurrentMap().find((trainer) => trainerStandsOn(trainer).some((stood) => stood.x === tile.x && stood.y === tile.y));
  }

  private lootForCurrentMap(): readonly WorldLoot[] {
    const laid = this.runSession?.plan?.loot[this.currentMap.id] ?? this.currentMap.loot;
    const dropped = this.runSession?.droppedOnTheGround?.[this.currentMap.id];
    return dropped?.length ? [...laid, ...dropped] : laid;
  }

  /** The wildlife of the place being stood in, then of the map it is on. */
  private encountersAtCurrentTile() {
    return encounterTableAt(
      this.currentMap.id,
      this.currentTile,
      this.runSession?.plan?.encounters[this.currentMap.id] ?? this.currentMap.encounters,
      this.runSession?.plan?.districtEncounters,
    );
  }

  /**
   * A held mission's thing while the ride home waits for it (`RunPlan.guidedMission.held`):
   * every ride stays at anchor until it is picked up or the clock is down to
   * its last fifth (`missionRideCalledMs`), so the way home is the reward for
   * finding it (the guided-missions plan, 4 Dec 2026). Undefined once called,
   * and on every raid not out for one of the ladder's first two.
   */
  private missionRideHeld(): ItemId | undefined {
    const session = this.runSession;
    const mission = session?.plan?.guidedMission;
    return mission?.held && !session?.missionRideCalled && !isPlaytestRun() ? mission.itemId : undefined;
  }

  /** Whether this is MISSION 1's raid (`RunPlan.pidgeyMission`): one thing to do on it, and no way to lose it. */
  private outForAPidgey(): boolean {
    return this.runSession?.plan?.pidgeyMission === true;
  }

  /**
   * MISSION 1's own: the ride home waits for a PIDGEY (`RunPlan.pidgeyMission`) as
   * a held mission's waits for its thing, until one is caught.
   */
  private rideWaitsForPidgey(): boolean {
    return this.outForAPidgey() && this.runSession?.missionRideCalled !== true;
  }

  /** Whether every ride home is still at anchor for what the raid went down for. */
  private rideIsHeld(): boolean {
    return this.rideWaitsForPidgey() || this.missionRideHeld() !== undefined;
  }

  /** A PIDGEY this raid is carrying home: caught in it, or come back from where the last one fell. */
  private pidgeyAboard(): Pokemon | undefined {
    return this.runSession?.manager.snapshot().caughtPokemon.find((pokemon) => pokemon.base.id === FIRST_CATCH_SPECIES);
  }

  /** Out for a PIDGEY and one is aboard: Oak has the bike sent at once, and says so. Null when it is not that. */
  private aPidgeyCallsTheRide(): string | null {
    const pidgey = this.rideWaitsForPidgey() ? this.pidgeyAboard() : undefined;
    return pidgey ? this.callTheMissionRide(true, gotPidgeyWords(pidgey.name)) : null;
  }

  /**
   * The thing of the mission this raid is out for, on this map, while it is
   * still to be had: lying on the ground, or still in the search of the
   * landmark it is kept in (`RunPlan.guidedMission.cache`), or the bag the last
   * raid lost, at whose tile it is. A held mission's only while its ride waits: called in at the minute, the
   * raid is for getting home.
   */
  private guidedMissionThing(): { readonly itemId: ItemId; readonly position: GridPosition } | undefined {
    const mission = this.runSession?.plan?.guidedMission;
    if (!mission || (mission.held && this.missionRideHeld() === undefined)) {
      return undefined;
    }
    if (mission.cache !== undefined) {
      // A landmark, or the bag the last raid lost (`run/lostHaul.ts`), searched as a cache is.
      const poi = this.poisHere().find((candidate) => candidate.id === mission.cache);
      return poi && !hoardTaken(searchPieces(this.cacheReward(poi)), this.searchStateOf(poi).taken, mission.itemId)
        ? { itemId: mission.itemId, position: poi.position }
        : undefined;
    }
    const id = `errand-${mission.errandId}`;
    return this.lootForCurrentMap().find((loot) => loot.id === id && !this.collectedLootIds.has(loot.id));
  }

  /** Where the guided mission's thing was put this raid, taken or not: for the test handle. */
  private guidedMissionWhere(): GridPosition | undefined {
    const plan = this.runSession?.plan;
    const mission = plan?.guidedMission;
    if (!plan || !mission) {
      return undefined;
    }
    if (mission.cache !== undefined) {
      return this.poisHere().find((poi) => poi.id === mission.cache)?.position;
    }
    return Object.values(plan.loot).flat().find((piece) => piece.id === `errand-${mission.errandId}`)?.position;
  }

  /**
   * Somebody at base is waiting on this (`hub/errands.ts`): that it was found
   * is written now, as a beaten boss is, so the giver knows to ask after it
   * whichever way the raid ends, and a guided mission's thing calls the ride
   * home in (`missionRideHeld`). What is said of it, or null for anything else:
   * found, or got from whoever held it (`handedOver`, `world/heldThings.ts`).
   */
  private errandThingFound(itemId: ItemId, putDown: string | null = null, handedOver = false): readonly string[] | null {
    const errand = openErrandForItem(itemId, new SaveManager().load()?.raidProgress?.errands);
    if (!errand) {
      return null;
    }
    // Somebody's own thing: the one they lost, never "a" one - and no "the"
    // at all when its name says it is the giver's, as the hand-over says it:
    // "You found BROCK'S CRATE!" (the first session's look, 9 Dec 2026).
    // The find first, and then what made room for it: the MEDICINE BAG was
    // found at the end of a box about a rope (missions first-hour playtest,
    // 6 Dec 2026).
    const found = `You ${handedOver ? 'got' : 'found'} ${isTheGiversOwn(errand) ? '' : 'the '}${findName(itemId, 1)}!${putDown ? ` ${madeRoomLine(putDown, 'it')}` : ''}`;
    this.toHoldUp?.push({ itemId, line: found, from: handedOver ? nextTileFromDirection(this.currentTile, this.facing) : null });
    new SaveManager().recordErrandFound(itemId);
    if (this.runSession?.plan?.guidedMission?.itemId === itemId) {
      raidMusic.lifted();
    }
    this.goOnAir();
    const called = this.missionRideHeld() === itemId ? this.callTheMissionRide(true) : null;
    this.liftIsHeard(itemId);
    // Oak's call is his own box: run on after the find, two voices shared one
    // (missions first-hour playtest, 6 Dec 2026).
    // Said as Oak's wireless says it ("Get it home."): "Walk out with it and
    // the CAPTAIN gets it back." explained the raid rather than said it (the
    // AI-stank hunt, 7 Dec 2026).
    return called ? [found, called] : [`${found} Get ${errandIt(errand)} home to ${errandKeeperSaid(errand)}!`];
  }

  /** What this raid went down for, picked up, is heard on every mission and not only where a ride waits for it (`world/liftChase.ts`). */
  private liftIsHeard(itemId: ItemId): void {
    if (this.runSession?.plan?.guidedMission?.itemId === itemId) {
      this.runSession.liftHeard = true;
    }
  }

  /** Whether the guided mission's thing is in the bag: the raid is the way home from here. */
  private carryingWhatTheyCameFor(): boolean {
    const mission = this.runSession?.plan?.guidedMission;
    return mission !== undefined && this.bag.count(mission.itemId) > 0;
  }

  /** What a held ride's caption says it waits for: the guided mission's thing, by its name. */
  private missionRideWaitsFor(): string | undefined {
    const held = this.missionRideHeld();
    return this.rideWaitsForPidgey() ? FIRST_CATCH_SPECIES : held === undefined ? undefined : ITEMS[held].displayName;
  }

  /**
   * What a mission sent them for, or a beaten boss was carrying, comes up into the
   * player's hands and is held over their head as the box names it, and is put
   * away when the box goes on (`feel/handedOver.ts`): the bag a whole first raid
   * is for went into nothing in a flash, and they stood there with empty hands.
   */
  private holdUpWhatIsSaid(deltaMs: number): void {
    if (!this.heldUp && !this.toHoldUp?.length) {
      return;
    }
    // A long line is read in more than one box, and one may have a note of the pack's after it.
    const box = this.dialogBox.boxText.replace(/\s+/g, ' ');
    const isSaid = (line: string): boolean => box !== '' && (line.includes(box) || box.startsWith(line));
    if (this.heldUp) {
      // Kept up while what is said next waits to come in (`letThemHoldIt`).
      if (!isSaid(this.heldUp.line) && !this.dialogBox.unseen) {
        this.heldUp.shown.putAway();
      }
      if (!this.heldUp.shown.update(deltaMs)) {
        const { itemId } = this.heldUp;
        this.heldUp = null;
        if (itemId === SUN_HAT && this.hatOn && !this.targetTile) {
          this.player.setFrame(this.playerIdleFrame(this.facing));
        }
      }
      return;
    }
    const next = this.toHoldUp.find(({ line }) => isSaid(line));
    // Not over the heads of the three they have just had it from: it goes up when the words for it do.
    if (!next || (this.planetFishing?.robbed && this.dialogBox.unseen)) {
      return;
    }
    this.toHoldUp = this.toHoldUp.filter((each) => each !== next);
    const hands = (tile: GridPosition, y = 4): { readonly x: number; readonly y: number } => ({ x: tile.x * TILE_SIZE + TILE_SIZE / 2, y: tile.y * TILE_SIZE + y });
    const on = hands(this.currentTile);
    // Out to one side of somebody in the bath, who is what there is to look at.
    const to = { x: on.x + (next.itemId === LIBRARY_BOOK ? (this.hermitHut?.heldAside(this.currentTile) ?? 0) : 0), y: on.y };
    const from = next.from ? hands(next.from) : hands(this.currentTile, TILE_SIZE - 2);
    const shown = HANDED_OVER ? HandedOver.of(this, [{ itemId: next.itemId, quantity: 1 }], from, to, { x: to.x, y: to.y - HELD_OVER_HEAD }, this.reducedMotion, () => this.caughtIt(next.itemId), this.whatItDoes(next.itemId, to.y - HELD_OVER_HEAD), this.player.depth - 0.0001) : null;
    this.heldUp = shown && { shown, line: next.line, itemId: next.itemId };
    if (shown && this.raceWord) {
      // The mark and the time a race was run in hang right where it is held.
      this.showRaceWord(null);
    }
  }

  /**
   * What the raid went down for is theirs for a moment. Its box read, it stays over
   * their head for `HOLDS_IT_MS` with nothing new on the screen and the clock
   * standing still, and only then does Oak say the ride is coming, the compass turn
   * to it and the view go to see it. All of it at once, each good thing wiped out
   * the one before (the first ten minutes watched as one film, 22 Dec 2026). Asked
   * straight after the raid's own frame, so Oak's box is never seen to blink.
   */
  private letThemHoldIt(): void {
    const call = this.rideToBeSaid;
    if (!call) {
      return;
    }
    if (!this.dialogBox.visible) {
      // Said once the search it came out of is shut; never said at all, there is nothing to wait for.
      this.rideToBeSaid = this.search ? call : undefined;
      return;
    }
    if (!this.boxSays(call.line)) {
      return;
    }
    if (!call.waited) {
      this.rideToBeSaid = { ...call, waited: true };
      this.dialogBox.comeInAfter(HOLDS_IT_MS);
    } else if (!this.dialogBox.unseen) {
      this.rideToBeSaid = undefined;
    }
  }

  /** Whether the box up now is this line, or a part of it. */
  private boxSays(line: string): boolean {
    const box = this.dialogBox.boxText.replace(/\s+/g, ' ').trim();
    return box !== '' && line.replace(/\s+/g, ' ').includes(box);
  }

  /**
   * Calls the guided mission's ride in, once: when its thing is picked up, or
   * at a minute left without it. Answers Oak's line about it, null if the ride
   * was not waiting. `got` is what he says first of a PIDGEY, which nobody comes
   * after and nobody holds over their head.
   */
  private callTheMissionRide(found: boolean, got?: string): string | null {
    const session = this.runSession;
    if (!session || !this.rideIsHeld()) {
      return null;
    }
    session.missionRideCalled = true;
    // Lifted, it is heard: a hunter comes once the lines about it are read (`liftChaseDue`).
    session.liftHeard = session.liftHeard === true || (found && got === undefined);
    this.refreshExtractionMarkers();
    const exit = this.nearestExitCue();
    const ride = exit ? rideWords(rideOnMap(this.currentMap, exit.position).vehicle).the : 'Your ride';
    // Said as a sentence: "The bike's coming - WESTWARD ROAD, west!" read as a
    // label and a heading filled into a line (the first-missions hunt, 6 Dec 2026);
    // two sentences, as a dash before the heading wrapped to begin the box's second row.
    // Standing on the way out already, there is nowhere to head: a player
    // who walked out with the key forgotten waited on WESTWARD ROAD for the
    // minute and was told "Head here!" (missions first-hour playtest, 6 Dec 2026).
    const standingOnIt = exit !== undefined && this.currentTile?.x === exit.position.x && this.currentTile.y === exit.position.y;
    const coming = !exit
      ? `${ride}'s on its way!`
      : standingOnIt
        ? `${ride}'s here at ${exit.label.toUpperCase()}!`
        : `${ride}'s coming to ${exit.label.toUpperCase()}!`;
    // At the minute without it, the compass has just turned from the thing to
    // the ride, green, with a spin and a flash: on the way, Oak says to follow
    // it (Olly, 8 Dec 2026: the message "telling you where to get out
    // should also remind you to follow the compass"). Stood on the ride there
    // is nothing to follow.
    const follow = !exit || standingOnIt ? '' : ' Follow the compass!';
    const line = found ? `OAK: ${got ? `${got} ` : ''}${coming}` : `OAK: Leave it - get home safe! ${coming}${follow}`;
    // The way out he names is shown as he names it (`glanceAtTheRide`).
    this.rideGlanceDue = exit && !standingOnIt ? { line, exit: exit.position } : undefined;
    this.rideToBeSaid = found && got === undefined ? { line, waited: false } : undefined;
    return line;
  }

  /** How much clock is left when a held mission's ride comes in without its thing: a minute, or half of one on a first raid's short clock. */
  private missionRideDueMs(): number {
    return missionRideCalledMs(this.runSession?.manager.snapshot().durationMs ?? RAID_DURATION_MS);
  }

  /** At a minute left without the guided mission's thing, Oak calls its ride in anyway: the raid is never lost to it. */
  private callTheMissionRideAtTheMinute(remainingMs: number): void {
    if (!this.rideIsHeld() || remainingMs > this.missionRideDueMs()) {
      return;
    }
    // Asked before the minute strikes (`strikeTheMinute`): called in under the
    // player's feet, the ride is open by then, and the words are kept.
    const line = this.callTheMissionRide(false);
    if (line) {
      this.interrupt([line]);
    }
  }

  private isExtractionOpen(point: ExtractionPoint): boolean {
    // Everything is open in an explorer run, doors included: what is being
    // looked at is the ground behind them.
    if (isPlaytestRun()) {
      return true;
    }
    if (this.rideIsHeld()) {
      return false;
    }
    return isExtractionAvailable(
      point,
      this.runSession?.manager.snapshot().elapsedMs ?? 0,
      this.activatedPoiIds,
      new Set(this.runSession?.exitsOpened ?? []),
    );
  }

  private rangerForecast(): string {
    const elapsedMs = this.runSession?.manager.snapshot().elapsedMs ?? 0;
    const spawnDelayMs = this.runSession?.plan?.hunter.spawnDelayMs ?? HUNTER_SPAWN_MS;
    // Where a pack keeps the map (`HunterPack`) the lone hunter's state is
    // never touched, and read off it the radio counted down to hunters who
    // had been out on their patches for minutes.
    const pack = this.hunterPackHere();
    return hunterForecastLine({
      spawned: pack ? pack.cameOut : this.hunterState.spawned,
      defeated: pack ? pack.hunters.every((hunter) => hunter.mode === 'beaten') : this.hunterState.defeated,
      returnsForEnrage: pack ? !pack.enrageAnswered : !this.hunterState.enrageAnswered,
      ...(pack ? { onPatches: true } : {}),
      rivalName: this.hunterRival().name,
      msUntilSpawn: spawnDelayMs - elapsedMs,
    });
  }

  /** The exit the player is standing on, if this raid offers one there. */
  private exitUnderPlayer(): ExtractionPoint | undefined {
    if (!this.runSession || this.runSession.manager.phase !== RunPhase.InRun) {
      return undefined;
    }
    return this.extractionPointsForCurrentMap().find(
      (candidate) =>
        candidate.position.x === this.currentTile.x && candidate.position.y === this.currentTile.y,
    );
  }

  /**
   * A ride held for the mission's thing, walked onto or pressed too early: it
   * pulls up in front of the player - or stands up where it is, if they are
   * only beside it - and shakes no, and so does what comes first - the
   * PIDGEY, then the thing - over them. The compass is on that already.
   */
  private rideShakesNo(point: ExtractionPoint, waits: ItemId | undefined): void {
    const ride = this.extractionMarkers.find((marker) => marker.point.label === point.label)?.ride;
    // With no thing to wait for it is MISSION 1's, which waits for a PIDGEY.
    const catchFirst = waits === undefined || this.catchComesNext() !== undefined;
    const icon = waits === undefined ? 'poke-ball' : itemIconName(waits);
    audioManager.play('denied');
    const onIt = point.position.x === this.currentTile.x && point.position.y === this.currentTile.y;
    ride?.refuse(this.time.now, WANTED_SHOWN_MS, { still: this.reducedMotion, onIt });
    this.reactions?.refuse(`exit:${point.label}`, ride ? [ride.shaken] : [], catchFirst ? PIDGEY_PICTURED : icon, this.overTile(point.position));
    this.sayInTheCorner(rideHeldWords(waits === undefined ? undefined : missionThingSaid(waits), catchFirst), catchFirst ? 'poke-ball' : icon);
  }

  /**
   * @returns Whether this step ended the raid, or was spent on a locked exit,
   *   so the caller stops rather than rolling anything else into the same tick.
   */
  private tryExtract(): boolean {
    // A step was taken, so a NO said on the tile before it is spent.
    this.declinedRide = undefined;
    const point = this.exitUnderPlayer();
    if (!point) {
      return false;
    }
    this.getOnRide(point);
    return true;
  }

  /** The player gets on a ride home, walked onto or pressed for: it goes, or says why not. */
  private getOnRide(point: ExtractionPoint): void {
    if (!this.isExtractionOpen(point)) {
      const waits = this.missionRideHeld();
      if (waits !== undefined || this.rideWaitsForPidgey()) {
        this.rideShakesNo(point, waits);
        return;
      }
      audioManager.play('denied');
      this.dialogBox.showMessage(
        `${point.label} is LOCKED: ${extractionRequirementText(point, this.runSession?.manager.snapshot().elapsedMs ?? 0)}.`,
      );
      return;
    }
    if (!this.askBeforeWrongRide(point)) {
      this.extractThrough(point);
    }
  }

  /**
   * The ride home SPACE is for, from here (`world/rideReach.ts`). Water faced
   * with a rod in the pack is for fishing, unless it is the ride's own tile.
   */
  private rideInReach(faced: GridPosition): ExtractionPoint | undefined {
    if (!this.runSession || this.runSession.manager.phase !== RunPhase.InRun) {
      return undefined;
    }
    const ride = rideInReach(
      this.currentTile,
      this.extractionPointsForCurrentMap(),
      (tile) => this.collisionData[tile.y]?.[tile.x] !== false || this.barredExitAt(tile) !== undefined,
    );
    const facingIt = ride?.position.x === faced.x && ride.position.y === faced.y;
    return !facingIt && isFishingWater(this.currentMap, faced) && bestRod((itemId) => this.bag.count(itemId)) ? undefined : ride;
  }

  /**
   * SPACE at a ride home the player is touching, with nothing they face wanting
   * the press: what walking on to it does, whether it goes or says why not.
   *
   * A press that is only the end of tapping through a box, a crate or a fight
   * is let go (`input/tapRun.ts`), because a raid left by accident cannot be
   * gone back to. It does not count as a press itself, so somebody hammering
   * SPACE beside the ride is on it within half a second.
   */
  private pressOnRide(point: ExtractionPoint): void {
    const sinceMs = this.time.now - Math.max(this.pressedBeforeMs, this.time.startTime);
    this.pressedAtMs = this.pressedBeforeMs;
    if (sinceMs < TAP_RUN_MS) {
      return;
    }
    const across = point.position.x - this.currentTile.x;
    const down = point.position.y - this.currentTile.y;
    if (across !== 0 || down !== 0) {
      this.facing = across < 0 ? 'left' : across > 0 ? 'right' : down < 0 ? 'up' : 'down';
      this.showIdlePose();
    }
    // Pressed for, so a NO said to it before is asked again.
    this.declinedRide = undefined;
    this.getOnRide(point);
  }

  /**
   * An exit that opens under the player takes them, exactly as stepping onto it
   * open would have. Waiting on a timed exit is the natural thing to do - its
   * locked line counts the seconds down - and extraction used to be asked only
   * when a step finished, so a raid was lost to the clock by someone standing on
   * the Ferry Dock under a green EXTRACT OPEN. It is the rule for every exit
   * rather than a timer's special case: Brock's beacon opens on the
   * insertion tile, and a battle can hand the raid back on one. `update()` asks
   * only while the player is at rest with nothing on screen to read, so the
   * locked line is never talked over.
   *
   * @returns Whether the raid ended.
   */
  private tryExtractWhereStanding(): boolean {
    const point = this.exitUnderPlayer();
    if (!point || !this.isExtractionOpen(point)) {
      return false;
    }
    if (this.askBeforeWrongRide(point)) {
      return this.trainerPrompt !== undefined;
    }
    this.extractThrough(point);
    return true;
  }

  /**
   * With the case (or Oak's box) in hand, a ride that cannot carry it asks
   * before it leaves (`wrongRidePrompt`), the cursor on NO. A NO keeps the
   * player in the raid, standing on the ride, until they step off it.
   *
   * @returns Whether the question was asked, or already answered NO here.
   */
  private askBeforeWrongRide(point: ExtractionPoint): boolean {
    const prompt = this.wrongRideQuestion(point);
    if (prompt === null) {
      return false;
    }
    if (this.declinedRide === point.label) {
      return true;
    }
    this.player.stop();
    this.showIdlePose();
    this.trainerPrompt = new ChoicePrompt(this, {
      ...speechBox(this.scale),
      lines: prompt.lines,
      options: prompt.options,
      selected: prompt.selected,
      onChoose: (index) => {
        this.trainerPrompt?.destroy();
        this.trainerPrompt = undefined;
        if (index !== 0) {
          audioManager.play('cancel');
          this.declinedRide = point.label;
          return;
        }
        this.extractThrough(point);
      },
    });
    return true;
  }

  /** What a ride asks before it leaves with the wrong thing in hand, or null where there is nothing to ask. */
  private wrongRideQuestion(point: ExtractionPoint): ReturnType<typeof wrongRidePrompt> {
    const contract = this.runSession?.plan?.contract;
    return this.runSession && contract
      ? wrongRidePrompt(contract, this.runSession.manager.snapshot(), point.label, RIDE_NOUNS[rideOnMap(this.currentMap, point.position).vehicle])
      : null;
  }

  /** @returns Whether a waiting piece of gear was handed over and spoken for. */
  private tryClaimWaitingBossGear(): boolean {
    const owed = this.unclaimedBossGear.length;
    const lines = this.claimBossGear();
    if (this.unclaimedBossGear.length === owed) {
      return false;
    }
    // An interruption, because the player did not ask for it and the key they
    // are already holding has to be able to answer it. The gear line sounds
    // its own jingle as it is put up.
    this.interrupt(lines);
    return true;
  }

  /**
   * The player gets on the exit's ride and it leaves with them, in the beat the
   * world stands before the result screen: they and their partner step out of
   * sight under the flash, and the ride goes the way it faces.
   */
  private boardRide(point: ExtractionPoint): void {
    const marker = this.extractionMarkers.find((candidate) => candidate.point.label === point.label);
    if (!marker) {
      return;
    }
    this.boardedAtMs = this.time.now;
    if (point.position.x !== this.currentTile.x || point.position.y !== this.currentTile.y) {
      this.boardedFrom = { x: this.player.x, y: this.player.y };
    }
    marker.ride.setVisible(true);
    marker.ride.depart(this.boardedAtMs);
    // Its name has said what it had to; it goes with the ride.
    marker.label.destroy();
    this.worldLabels = this.worldLabels.filter((label) => label !== marker.label);
    this.playerHeadMark?.setVisible(false);
    this.partner?.destroy();
    this.partner = null;
  }

  /**
   * The ride home a raid got out of goes by (`homeward/rideHome.ts`), or null
   * where there is none: a map maker's try, whose player goes back to their map;
   * a raid another tab settled, which brings nothing home; and with less motion
   * asked for, where the result comes as it always did.
   */
  private ridesHome(point: ExtractionPoint, settledElsewhere: boolean): RidesHome | null {
    const marker = this.extractionMarkers.find((candidate) => candidate.point.label === point.label);
    const session = this.runSession;
    if (!marker || !session || settledElsewhere || currentTry() || prefersReducedMotion() || !this.scene.manager.keys['ride-home']) {
      return null;
    }
    const { vehicle } = marker.ride.ride;
    const pedals = vehicle === 'bike';
    const texture = pedals ? this.ridingTexture() : this.walkingTexture();
    const snapshot = session.manager.snapshot();
    return {
      ride: vehicle,
      sky: raidLight(session.plan),
      you: {
        texture,
        frames: pedals ? getWalkFrames('up', BIKE_SHEET_COLUMNS) : [getIdleFrame('up')],
        headTop: CHARACTER_HEAD_PIXEL_Y + (pedals ? bikeHeadDrop(texture) : lookHeadDrop(texture)),
      },
      ...ridingHome({
        party: snapshot.loadout?.party ?? [],
        ...(session.partner ? { partner: session.partner } : {}),
        secured: session.secureSlot.pokemon ?? [],
        caught: snapshot.caughtPokemon,
      }),
    };
  }

  private extractThrough(point: ExtractionPoint): void {
    if (!this.runSession) {
      return;
    }
    this.runSession.manager.resolveEscape();
    this.endLastStep();
    this.destroyRunTimerHud();
    this.boardRide(point);
    flashScreen(this.cameras.main, 240, [134, 239, 172]);
    this.cameras.main.shake(120, 0.004);
    audioManager.play('extract');
    raidMusic.leave();
    void audioManager.startTheme('gettingOut');
    if (LAST_STEP) {
      // The stands saw it: on their feet for one on air or cut fine, and glad of any.
      const fine = this.runSession.manager.snapshot().remainingMs <= CUT_FINE_MS || this.hunterOnTail() !== null;
      audioManager.play(this.runSession.onAir === true || fine ? 'crowdRoar' : 'crowdCheer');
    }
    const snapshot = this.runSession.manager.snapshot();
    const contract = this.runSession.plan?.contract;
    // Whether this exit banks the contract, not merely whether its stops were
    // made: the cordon ledger is finished by leaving the right way, so walking
    // out of the South Gate with it in hand completes nothing.
    const banksContract = contract !== undefined && isContractBankable(contract, snapshot, point.label);
    // Contract rewards are granted by the save, once and permanently, rather
    // than as a repeatable per-run objective item.
    const objectiveRewards = contract
      ? []
      : completedObjectiveRewards(this.runSession.objectives, snapshot);
    // Loot found in the field is already in the bag, so it comes home through
    // the settlement's supply delta. Only rewards granted at base are banked
    // separately, or the same antidote would arrive twice.
    const runResult = {
      pokemon: snapshot.caughtPokemon,
      items: objectiveRewards,
      gifts: snapshot.giftIds,
      hoards: this.hoardsTaken(),
    };
    // What the raid itself cost, settled the same way whichever ending fires.
    const settlement = buildRaidSettlement(
      this.runSession.broughtPokemonIds,
      snapshot,
      this.bag.toJSON(),
    );
    // Written before the banking, which reloads the save it writes back: the
    // record and the survey are part of what this raid did, and banking must
    // carry them out rather than overwrite them.
    // Past the raid's end there is no clock left to read, only the hunters' grace.
    const clockLeftMs = Math.max(0, snapshot.remainingMs);
    const onTail = this.hunterOnTail();
    const closeCall = closeCallLine(
      { ms: clockLeftMs, reads: formatRaidClock(clockLeftMs), pastTheEnd: snapshot.remainingMs <= 0 },
      onTail,
    );
    // How close it was, as only the raid can say, for the raid log and the
    // man at THE RAID ARENA's door who tells it back (`base/gymGuide.ts`).
    // `remainingMs` stops at 0:00; this goes on below it, into the hunters' grace.
    const tale = { leftMs: snapshot.durationMs - snapshot.elapsedMs, ...(onTail ? { onTail } : {}) };
    // Asked before anything is written: a raid another tab has already settled
    // has nothing to bank, and every write below refuses it anyway.
    const raidId = this.runSession.raidId;
    const settledElsewhere = !new SaveManager().ownsRaid(raidId);
    this.recordRaid('extracted', point.label, closeCall);
    const trainersPaid = this.runSession.trainersPaid ?? [];
    const bank = () => {
      const banked = banksContract
        ? new SaveManager().bankContract(contract, runResult, settlement, snapshot.elapsedMs, raidId, tale)
        : { saved: new SaveManager().bankRun(runResult, settlement, snapshot.elapsedMs, raidId, tale), granted: false };
      // The prizes came home, so the trainers who paid them have paid this
      // save (`world/prizeMoney.ts`); a raid that never got here owes nothing.
      if (banked.saved) {
        new SaveManager().recordPaidTrainers(trainersPaid);
      }
      return banked;
    };
    const contractResult = bank();
    if (contractResult.saved && !settledElsewhere) {
      this.bankRace();
    }
    // Storage refused it: tried again at base, so the raid is not settled there
    // as abandoned when it was walked out of (`run/unsavedEnding.ts`).
    if (!contractResult.saved && !settledElsewhere) {
      holdUnsavedEnding(() => bank().saved, () => new SaveManager().ownsRaid(raidId));
    }
    this.pendingHubTransition = true;
    const contractPaid = contractResult.granted
      ? { pokemon: rewardPokemon(contract!.reward), items: contract!.reward.items }
      : { pokemon: [], items: [] };
    this.showRunResult(
      buildExtractionReport({
        outcome: 'ESCAPED',
        snapshot,
        durationMs: snapshot.durationMs,
        // A thing found for a favour that is done is nobody's errand (`favoursInHand`).
        favoursInHand: favoursInHand(new SaveManager().load()?.raidProgress),
        pidgeyMission: this.outForAPidgey(),
        exitLabel: point.label,
        ...(closeCall ? { closeCall } : {}),
        // Only when the line is about them, and not the clock.
        hunter: onTail && closeCall?.includes(onTail.toUpperCase()) ? hunterCalled(onTail) : undefined,
        bossesBeaten: this.bossesBeatenThisRaid(),
        // The contract's payout is granted by the save rather than by the run,
        // so the report is handed exactly what the stash received. Field loot
        // arrives as the settlement's own positive delta rather than as the
        // pickups the run recorded: a Potion found and then drunk left the
        // stash no better off, and listing it as banked beside the line that
        // says it was spent is the screen disagreeing with itself.
        banked: {
          // A standing contract can pay in Pokemon, and those arrive at base
          // beside the ones the raid caught.
          pokemon: [
            ...runResult.pokemon,
            ...contractPaid.pokemon,
          ],
          items: [
            ...settlement.supplies.filter(({ quantity }) => quantity > 0),
            ...objectiveRewards,
            ...contractPaid.items,
          ],
        },
        contractPaid,
        ...(contract
          ? {
            contract: ((outcome) => {
              const gate = missedGate(contract, outcome);
              const only = this.runSession?.plan?.extractionPoints.find(
                (each) => each.mapId === this.currentMap.id && each.label === contract.requiredExitLabel,
              );
              const unpaid = only ? missedRideLine(contract, outcome, RIDE_NOUNS[rideOnMap(this.currentMap, only.position).vehicle]) : null;
              return {
                description: contract.description,
                complete: banksContract,
                reward: contractReportLine(contract, outcome),
                name: contract.name.toUpperCase(),
                icon: jobPicture(contract).icon,
                ...(gate === null ? {} : { missedGate: gate }),
                ...(unpaid === null ? {} : { unpaid }),
              };
            })({
              banked: banksContract,
              granted: contractResult.granted,
              stopsComplete: areContractStopsComplete(contract, snapshot.contractSteps),
              exitLabel: point.label,
              progressAfter: this.progressAfterRaid(),
            }),
          }
          : {}),
        carriedOut: this.bag.toJSON(),
        // Out before the first hunter could have come pays for no healing
        // (`SaveManager.resolvedBy`), and the player is told so.
        ...(snapshot.elapsedMs < DAY_CARE_LEAST_RAID_MS
          ? { recoveryStillOwedMs: new SaveManager().load()?.pendingRecoveryMs ?? 0 }
          : {}),
        saved: contractResult.saved,
        ...elsewhereFacts(settledElsewhere, raidId, new SaveManager()),
      }),
      { home: this.ridesHome(point, settledElsewhere) },
    );
  }

  /**
   * What the next board will be dealt from: the save as this raid left it, and
   * where nothing can be saved, the bosses this raid is already acting on.
   */
  private progressAfterRaid(): StandingBoardProgress {
    return (
      new SaveManager().load()?.raidProgress ?? {
        ...DEFAULT_RAID_PROGRESS,
        defeatedBosses: this.defeatedBosses,
      }
    );
  }

  /** The friend is told how this raid ended as it ends, to wave to or see lifted away (`raidRoom/friendGoing.ts`). Another window's ending is that window's to say. */
  private tellRoomItIsOver(report: ExtractionReport): void {
    if (!report.settledElsewhere) {
      friendRoom()?.over(report.outcome === 'ESCAPED' ? 'home' : 'lost');
    }
  }

  /**
   * Hands a finished raid to the result screen. The world is left standing for a
   * beat first, which is the only reason this is delayed: the extraction flash
   * and the wipe shake have to land on the map they happened on, and a raid the
   * clock ran out on has its fade to black to finish. One that got out goes by
   * way of `home`, the ride there, which it leaves on sooner.
   */
  private showRunResult(report: ExtractionReport, {
    home = null,
    goesUp,
    delayMs = home ? ABOARD_MS : RUN_RESULT_DELAY_MS,
  }: { readonly home?: RidesHome | null; readonly goesUp?: (leaves: () => void) => RaidMoment; readonly delayMs?: number } = {}): void {
    // The clock can expire while a sign is still on screen. Retiring the dialogue
    // here stops its next advance from completing into the old hub hand-off and
    // skipping the result the raid just earned.
    this.pendingResultScreen = true;
    // The way home is a few seconds of its own: closed on it, the result is still to be read.
    keepResult(new SaveManager(), report);
    this.tellRoomItIsOver(report);
    this.stopFishing();
    this.dialogBox.setVisible(false);
    this.time.delayedCall(delayMs, () => {
      if (this.scene.manager.keys.extraction) {
        // A raid that got out takes the place with it (`handOverWithThePlace`).
        if (report.outcome === 'ESCAPED') {
          this.handOverWithThePlace(report, home);
          return;
        }
        if (goesUp) {
          this.moment = goesUp(() => this.scene.start('extraction', { report }));
          return;
        }
        this.scene.start('extraction', { report });
        return;
      }
      this.scene.start(
        this.scene.manager.keys.base ? 'base' : 'title',
        this.scene.manager.keys.base ? { arrival: 'raid', room: 'raid-arena' } : undefined,
      );
    });
  }

  /**
   * Hands a raid that got out to its result with a picture of where it got
   * out: the stage it opens on stands in that place, gone dim, rather than in
   * a black room (Olly, 26 Nov 2026: "We still need to improve on the
   * overall screen"; `ExtractionScene`). The picture is the frame the world
   * draws next, with everything pinned to the screen - the clock, the chips, a
   * line of dialogue - left out of it, since none of that is the place. A
   * render loop that is stopped never answers, so the hand-over does not wait
   * on it for long, and goes without the place rather than not at all.
   */
  private handOverWithThePlace(report: ExtractionReport, home: RidesHome | null = null): void {
    let handed = false;
    const hand = (place?: HTMLImageElement): void => {
      if (handed) {
        return;
      }
      handed = true;
      const shown = place ? { report, place } : { report };
      if (home) {
        this.scene.start('ride-home', { ...home, ...shown });
      } else {
        this.scene.start('extraction', shown);
      }
    };
    try {
      // The night's wash and the rain are pinned to the screen too, under all of that, and they are the place: without
      // them a raid that got out by night turned to broad day as it was left, with the crowns of its trees still dark.
      this.screenCamera?.putAway();
      this.cameras.main.ignore(
        this.children.list.filter((child) => {
          const { scrollFactorX, depth = 0 } = child as { scrollFactorX?: number; depth?: number };
          return scrollFactorX === 0 && depth > RAIN_DEPTH;
        }),
      );
      // Nor the beam: it is the stands watching a raid that is over, and a
      // column of light over the line-up it no longer stands on.
      if (this.onAirBeam) {
        this.cameras.main.ignore([this.onAirBeam.sky, this.onAirBeam.foot, this.onAirBeam.motes]);
      }
      this.game.renderer.snapshot((image) => hand(image instanceof HTMLImageElement ? image : undefined));
    } catch {
      hand();
      return;
    }
    this.time.delayedCall(PLACE_PICTURE_WAIT_MS, () => hand());
  }

  private advanceRunClock(deltaMs: number): void {
    if (!this.runSession || this.runSession.manager.phase !== RunPhase.InRun) {
      return;
    }

    // A battle is free of the raid clock, and the challenge that announces one is
    // the battle's first beat rather than the world's last. Billing the player for
    // reading "FOUND YOU." is billing them for being caught twice: the hunter's
    // capture is not a dialogue they chose to open, they cannot walk out of it, and
    // watching the clock drain behind it is the only thing the box lets them do.
    //
    // The deployment briefing is free for a plainer reason. Dialogue costs time
    // because opening it is a choice; this box is raised by the raid itself on
    // its first frame, to teach the controls, and the chip read 4:58 before it
    // had finished typing. The raid starts when the player can first act in it.
    //
    // A cutscene is that argument a third time, and the rule it settles on is
    // the one that cannot be gamed: the raid is charged for time the player can
    // spend and never for time the world spends on itself. A beat that runs
    // itself - a mark, a walk, a held breath - is bounded by its own authored
    // duration (`CUTSCENE_TIMED_CAP_MS`) and the player cannot act inside it,
    // so it is free. A beat that waits on a key is bounded by nothing, so it is
    // billed exactly as any other dialogue is and there is no authored way to
    // stop the clock.
    //
    // And a name is a moment to enjoy, not a cost: the naming screen has always
    // held the raid, and the question before it did not (a veteran, 22 Dec 2026).
    //
    // And so is a breath the world takes: the first landing's, and a box that has
    // yet to come in (`DialogBox.comeInAfter`).
    //
    // A raid out for a PIDGEY cannot be lost, so its clock stops short of anything a
    // clock does, and is not on the screen: what one is for is the next raid's to show.
    this.openingBriefingOpen = this.openingBriefingOpen && this.dialogBox.visible;
    const cutsceneRunning = this.cutscene !== undefined && !this.cutscene.waitingForPlayer;
    // The wipe into a fight is the fight's first beat too (`world/battleWipe.ts`), so it is free.
    const clockMs =
      this.pendingTrainerBattle ||
      this.pendingWildBattle ||
      this.battleWipe !== undefined ||
      this.openingBriefingOpen ||
      this.landingBreathMs !== undefined ||
      this.dialogBox.unseen ||
      this.beingNamed !== undefined ||
      this.wireless !== undefined ||
      this.rideGlance !== undefined ||
      this.clockGrows !== undefined ||
      cutsceneRunning ||
      this.runSession.race?.phase === 'countdown'
        ? 0
        : this.outForAPidgey()
          ? Math.min(deltaMs, Math.max(0, this.runSession.manager.remainingMs() - PIDGEY_CLOCK_KEPT_MS))
          : deltaMs;
    const snapshot = this.runSession.manager.tick(clockMs);
    this.chargeRace(clockMs);
    this.advanceSearch(clockMs);
    if (snapshot.isEnraged) {
      this.hunterState = hunterAtEnrage(this.hunterState);
    }
    this.advanceHunterSearch(clockMs);
    this.advanceHunterWhileStill(clockMs);
    this.countStandingStill(clockMs);
    this.placeHunterIfDue(snapshot.elapsedMs);
    this.advanceHunterPack(clockMs, snapshot.elapsedMs);
    this.callTheMissionRideAtTheMinute(snapshot.remainingMs);
    this.strikeTheMinute(snapshot.remainingMs);
    this.refreshExtractionMarkers();
    this.refreshBoats();
    this.refreshRunTimerHud(deltaMs);
    raidMusic.tend(deltaMs, () => ({
      carrying: this.carryingWhatTheyCameFor(),
      heldUp: Boolean(this.heldUp),
      heardIt: this.runSession?.liftHeard === true && this.runSession.liftChaseCome !== true,
      remainingMs: snapshot.remainingMs,
      durationMs: snapshot.durationMs,
      enraged: snapshot.isEnraged,
      hunterSteps: this.hunterStepsAfter(),
      planetAbout: this.planetIsAbout(),
      // Nor for the one frame between the nothing at 0:00 and BLUE.
      hushed: (Boolean(this.eyesDue) && this.owesHisWord()) || Object.values(HUNTER_SIGNS).some(({ hushes, edge }) => hushes === true && edge !== undefined && this.hunterEdges?.get(edge)?.up === true),
    }));
    if (snapshot.isEnraged && this.runSession.manager.isEnrageGraceExpired) {
      this.endRaidOutOfTime();
    }
  }

  /**
   * The enrage's fifteen seconds are up and the player is still inside. With
   * the last stand on (`run/lastStand.ts`) the raid ends in its fight; as it
   * ships, the world fades to black and the raid is lost to the clock. A door
   * the player is half through is let finish first, or its own fade back in
   * lifted the black off a raid that was already over.
   */
  private endRaidOutOfTime(): void {
    if (isLastStandOn()) {
      if (!this.makeLastStand()) {
        this.resolveExpiredRun();
      }
      return;
    }
    if (!this.isWarping) {
      this.resolveExpiredRun();
    }
  }

  /**
   * The enrage's fifteen seconds are up: the raid ends in a fight with the
   * hunter after the player - or the keeper of where they stand - brought to
   * their side, not on a timer screen. Played only while the last stand is on
   * (`run/lastStand.ts`), which it is not at launch: the raid fades to black
   * instead (`resolveExpiredRun`). "A fight I can win is drama. The clock
   * ran out is admin" (critic's review, problem 14; the lead's call, 26 Nov
   * 2026). Won, the player fights their way out by the nearest open exit; lost
   * or fled, the raid is lost as it always was. Answers whether it has the
   * raid in hand, so the clock does not also end it.
   */
  private makeLastStand(): boolean {
    const session = this.runSession;
    if (!session || this.pendingHubTransition) {
      return false;
    }
    if (session.lastStand === 'fighting') {
      // The catch beat is playing, or the fight is on: it ends the raid.
      return true;
    }
    if (session.lastStand === 'won') {
      const exit = nearestOpenExit(
        this.extractionPointsForCurrentMap(),
        this.currentTile,
        this.collisionData,
        (point) => this.isExtractionOpen(point),
        this.currentMap.links,
      );
      if (!exit) {
        return false;
      }
      this.extractThrough(exit);
      return true;
    }
    if (session.lastStand === 'lost' || isPlaytestRun()) {
      return false;
    }
    // A line still up, a question, a beat playing or a fight on its way is finished first,
    // and then the hunter comes: refused here, the clock ended the raid on its
    // timer screen instead, and a box left open was enough to stand through
    // 0:15 with nobody sent (night raid critic, 26 Nov 2026). The clock has
    // run out, so nothing is lost by waiting.
    if (this.cutscene || this.dialogBox.visible || this.trainerPrompt || this.pendingTrainerBattle || this.pendingWildBattle || this.isWarping) {
      return true;
    }
    const pack = this.hunterPackHere();
    if (!pack) {
      return false;
    }
    const near = (hunter: PackHunter): number =>
      Math.abs(hunter.position.x - this.currentTile.x) + Math.abs(hunter.position.y - this.currentTile.y);
    const hunter =
      pack.hunters.filter((each) => each.enraged && isAbroad(each)).sort((one, other) => near(one) - near(other))[0] ??
      pack.hunters.find((each) => isAbroad(each) && each.mode !== 'stunned' && inGround(each.ground, this.currentTile));
    const beside = hunter && this.lastStandTile(hunter.position);
    if (!hunter || !beside) {
      return false;
    }
    hunter.position = beside;
    hunter.next = null;
    hunter.enraged = true;
    session.lastStand = 'fighting';
    this.catchByPack(pack, hunter);
    return true;
  }

  /** Where the last stand's hunter stands: where it is if that is beside the player, else the first free tile beside them. */
  private lastStandTile(at: GridPosition): GridPosition | null {
    if (Math.abs(at.x - this.currentTile.x) + Math.abs(at.y - this.currentTile.y) === 1) {
      return { ...at };
    }
    const blocked = this.hunterBlocker();
    const pack = this.hunterPackHere();
    return (
      (['up', 'down', 'left', 'right'] as const)
        .map((direction) => nextTileFromDirection(this.currentTile, direction))
        .find(
          (tile) =>
            tile.x >= 0 &&
            tile.y >= 0 &&
            tile.y < this.collisionData.length &&
            tile.x < (this.collisionData[0]?.length ?? 0) &&
            !blocked(tile) &&
            pack?.hunterAt(tile) === undefined,
        ) ?? null
    );
  }

  // -- boats -------------------------------------------------------------------

  /** A boat's state at this point in the raid; every boat sails in an explorer run, as every door is open. */
  private sailingStateNow(sailing: MapSailing): ReturnType<typeof sailingState> {
    return isPlaytestRun() ? 'sailing' : sailingState(sailing, this.tideMs());
  }

  /**
   * The raid's time as the tides are drawn against it: the elapsed clock plus
   * however much the Pokemon Center took off this raid's (`authoredTimeIn`),
   * so a boat sails as far before the end of a short raid as of a full one.
   */
  private tideMs(): number {
    return (this.runSession?.manager.snapshot().elapsedMs ?? 0) + (this.runSession?.plan?.clockShortfallMs ?? 0);
  }

  /** The Seagallop, FireRed's own ferry, off the town sheet: drawn as a figure because it moves. */
  private boatSprite(at: GridPosition, moored?: Direction, craft?: MapSailing['craft']): Phaser.GameObjects.Image {
    if (craft === 'punt') {
      const punt = this.add.image(0, 0, PUNT_TEXTURE);
      this.placeBoat(punt, at.x, at.y, moored, craft);
      return punt;
    }
    const texture = this.textures.get(TOWN_SHEET_SOURCE.source.textureKey);
    if (!texture.has(BOAT_FRAME)) {
      const piece = TOWN_PIECES.seagallop;
      // The piece's top row is empty: the boat is the three below it.
      texture.add(BOAT_FRAME, 0, piece.column * TILE_SIZE, (piece.row + 1) * TILE_SIZE, piece.width * TILE_SIZE, (piece.height - 1) * TILE_SIZE);
    }
    const sprite = this.add.image(0, 0, TOWN_SHEET_SOURCE.source.textureKey, BOAT_FRAME);
    this.placeBoat(sprite, at.x, at.y, moored);
    return sprite;
  }

  /**
   * Stands a boat on a tile of water: its deck level with the tile's top, so a
   * boat off a jetty lies below the boards rather than over them, and its bow
   * and stern out either side.
   */
  private placeBoat(sprite: Phaser.GameObjects.Image, x: number, y: number, moored?: Direction, craft?: MapSailing['craft']): void {
    // Moored, the boat lies out from its jetty, its side to the boards rather
    // than across them: off a jetty's west side it lies west of the tile it is
    // boarded at, off its east side east, and off its head or its foot it is
    // centred on it, deck to the boards.
    const half = sprite.width / 2;
    const across = moored === 'left' ? TILE_SIZE - half : moored === 'right' ? half : TILE_SIZE / 2;
    const down = moored === 'up' ? TILE_SIZE - sprite.height / 2 + BOAT_RIDE_Y : sprite.height / 2 - BOAT_RIDE_Y;
    if (craft === 'punt') {
      // Under whoever stands in it, its deck about their feet.
      sprite.setPosition(x * TILE_SIZE + across, y * TILE_SIZE + PUNT_DECK_Y).setDepth(atRow(FIGURE_BAND, y - 1));
      return;
    }
    sprite
      .setPosition(x * TILE_SIZE + across, y * TILE_SIZE + down)
      .setDepth(atRow(FIGURE_BAND, moored === 'up' ? y : y + 2));
  }

  private createBoats(): void {
    if (!this.runSession) {
      return;
    }
    for (const sailing of this.currentMap.sailings ?? []) {
      for (const end of [0, 1] as const) {
        const jetty = sailing.ends[end];
        const sprite = this.boatSprite(jetty.boat, jetty.toward, sailing.craft);
        const label = new WorldLabel(this, {
          subject: tileRect(jetty.landing),
          text: sailing.name.toUpperCase(),
          tone: LABEL_TONES.boat,
          depth: atRow(CAPTION_BAND, jetty.landing.y),
          speech: { voice: 'name', tiles: [jetty.landing, jetty.boat] },
        });
        this.mapObjects.push(sprite);
        this.worldLabels.push(label);
        this.boats.push({ sailing, end, sprite, label });
      }
    }
    this.refreshBoats();
  }

  /**
   * Every lift door on the map, captioned with FireRed's word for it and,
   * while its generator is off, that it has no power - read from in front of
   * the door, as a boat's is.
   */
  private createLiftLabels(): void {
    this.liftLabels = [];
    for (const lift of this.currentMap.lifts ?? []) {
      for (const stop of lift.stops) {
        const door = { x: stop.landing.x, y: stop.landing.y - 1 };
        const label = new WorldLabel(this, {
          subject: { x: (door.x - 1) * TILE_SIZE, y: (door.y - 1) * TILE_SIZE, width: TILE_SIZE * 3, height: TILE_SIZE * 2 },
          text: 'ELEVATOR',
          tone: LABEL_TONES.boat,
          depth: atRow(CAPTION_BAND, door.y),
          speech: { voice: 'name', tiles: [stop.landing] },
        });
        this.worldLabels.push(label);
        this.liftLabels.push({ lift, label });
      }
    }
    this.refreshLiftLabels();
  }

  private refreshLiftLabels(): void {
    for (const { lift, label } of this.liftLabels ?? []) {
      const running = this.liftIsRunning(lift);
      label.setText(running ? 'ELEVATOR' : 'ELEVATOR\nNO POWER', running ? LABEL_TONES.boat : LABEL_TONES.gateShut);
    }
  }

  private refreshBoats(): void {
    const elapsedMs = this.tideMs();
    // A harness that never built the map has no boats to show.
    for (const { sailing, end, sprite, label } of this.boats ?? []) {
      const state = this.sailingStateNow(sailing);
      const away = this.voyaging?.sailing === sailing && this.voyaging.from === end;
      sprite.setVisible(state === 'sailing' && !away);
      label.setText(
        `${sailing.name.toUpperCase()}\n${isPlaytestRun() ? 'SAILING' : boatCaption(sailing, state, elapsedMs)}`,
        state === 'sailing' ? LABEL_TONES.boat : LABEL_TONES.gateShut,
      );
    }
  }

  /**
   * A door with a lock in it, faced: FireRed's Card Key opens it for the rest
   * of the raid (`Text_CardKeyOpenedDoor`), the card nodding over it, and is not used
   * up; without one it clanks and shakes no, as a locked gate does.
   */
  private turnKeyIn(lock: WorldSwitch, at: GridPosition): void {
    const key = `door:${lock.opens}`;
    if (this.bag.count(MAP_FILE_EXIT_KEY) === 0) {
      const door = this.currentMap.entities.filter((entity) => entity.barrier?.id === lock.opens);
      audioManager.play('landThud');
      this.wantsAnOpener(key, door.map((cell) => this.npcSprites.get(cell.id)), at, MAP_FILE_EXIT_KEY, this.keyWords(MAP_FILE_EXIT_KEY));
      return;
    }
    this.throwSwitch(lock);
    this.reactions?.accept(key, itemIconName(MAP_FILE_EXIT_KEY), this.overTile(at), tileFoot(at));
    this.sayInTheCorner('THE DOOR IS OPEN', itemIconName(MAP_FILE_EXIT_KEY));
  }

  /** Whether a lift runs this raid: its generator thrown, or it needs none. */
  private liftIsRunning(lift: MapLift): boolean {
    return liftRuns(lift.id, this.switchesHere(), this.runSession?.switchesThrown ?? []);
  }

  /**
   * A lift's door pressed into from the tile in front of it: FireRed's floor
   * panel, the cursor on this floor, every floor offered. A dead lift says so
   * when asked - pressed into, or faced with the interact key - and is a wall
   * to a held key, as a boat away from its jetty is.
   */
  private tryRideLift(facing: Direction, asked: boolean): boolean {
    const found = liftAt(this.currentMap.lifts, this.currentTile, facing);
    if (!found) {
      return false;
    }
    if (!this.liftIsRunning(found.lift)) {
      if (!asked) {
        return false;
      }
      this.facing = facing;
      this.showIdlePose();
      audioManager.play('denied');
      this.dialogBox.showMessages([...DEAD_LIFT_LINES]);
      return true;
    }
    this.facing = facing;
    this.pushingAgainst = null;
    this.showIdlePose();
    const prompt = floorPrompt(found.lift, found.stop);
    // The floors stand in the answer window, two abreast, so a tall lift is not a tower over the map.
    const columns = 2;
    this.trainerPrompt = new ChoicePrompt(this, {
      ...speechBox(this.scale),
      lines: prompt.lines,
      options: prompt.options,
      selected: prompt.selected,
      columns,
      onChoose: (index) => this.answerLift(found.lift, found.stop, index),
    });
    return true;
  }

  /** The floor chosen at the panel: the same floor or EXIT is nothing; another floor is the ride. */
  private answerLift(lift: MapLift, here: number, chosen: number): void {
    this.trainerPrompt?.destroy();
    this.trainerPrompt = undefined;
    const to = lift.stops[chosen];
    if (!to || chosen === here) {
      audioManager.play('cancel');
      return;
    }
    // The doors shut and the car shakes, as FireRed's does, and the doors open
    // on the floor chosen: the player steps out facing away from them.
    this.isWarping = true;
    this.player.stop();
    this.showIdlePose();
    audioManager.play('lift');
    this.cameras.main.shake(LIFT_RIDE_MS, 0.004);
    this.time.delayedCall(LIFT_RIDE_MS, () =>
      this.walkThrough({
        source: lift.stops[here].landing,
        destinationMapId: this.currentMap.id,
        destination: to.landing,
        facing: 'down',
        activation: 'push',
        toward: 'up',
      }),
    );
  }

  /**
   * Pressing out to sea from a jetty: a question while the boat sails, and
   * while it does not, when it sails - on the interact key every time, and on
   * a push the first time a visit to the jetty presses out, because pressing
   * out to sea is what a newcomer does and a silent bump told them nothing.
   * After that a push is a bump, as pushing into the water is.
   */
  private tryBoard(facing: Direction, asked: boolean): boolean {
    const found = boatAt(this.currentMap.sailings, this.currentTile, facing);
    if (!found) {
      return false;
    }
    const state = this.sailingStateNow(found.sailing);
    if (state !== 'sailing') {
      const told =
        this.boatAwayToldAt?.x === this.currentTile.x && this.boatAwayToldAt.y === this.currentTile.y;
      if (!asked && told) {
        return false;
      }
      this.boatAwayToldAt = { ...this.currentTile };
      this.facing = facing;
      this.pushingAgainst = null;
      this.showIdlePose();
      this.dialogBox.showMessages([
        ...boatAwayLines(found.sailing, state, this.tideMs()),
      ]);
      return true;
    }
    this.facing = facing;
    this.pushingAgainst = null;
    this.showIdlePose();
    const far = found.sailing.ends[1 - found.from].landing;
    const prompt = boardingPrompt(found.sailing, this.placeNameAt(far));
    this.trainerPrompt = new ChoicePrompt(this, {
      ...speechBox(this.scale),
      lines: prompt.lines,
      options: prompt.options,
      selected: prompt.selected,
      onChoose: (index) => this.answerBoarding(found.sailing, found.from, index === 0),
    });
    return true;
  }

  private answerBoarding(sailing: MapSailing, from: 0 | 1, sailingAway: boolean): void {
    this.trainerPrompt?.destroy();
    this.trainerPrompt = undefined;
    if (!sailingAway) {
      audioManager.play('cancel');
      return;
    }
    this.pendingVoyage = { sailing, from };
    this.dialogBox.showMessages([castOffLine(sailing)]);
  }

  /**
   * Casts off: the player goes aboard and is carried along the course a tile a
   * step, at walking pace, so the trip costs the raid clock exactly what
   * walking that far would. The figure is the boat until it puts in.
   */
  private castOff(): void {
    const voyageNow = this.pendingVoyage;
    this.pendingVoyage = undefined;
    if (!voyageNow) {
      return;
    }
    const tiles = voyage(voyageNow.sailing, voyageNow.from);
    const boat = this.boatSprite(tiles[0], undefined, voyageNow.sailing.craft);
    this.mapObjects.push(boat);
    // The shore the player was already across the water from, if any, and
    // otherwise the one they are putting out from: afloat, that is where the
    // hunter is left (`hunterArrivesFrom`).
    const shoreBefore =
      this.runSession?.shoreLeftBehind?.mapId === this.currentMap.id
        ? this.runSession.shoreLeftBehind.position
        : undefined;
    const boardedAt = voyageNow.sailing.ends[voyageNow.from].landing;
    if (this.runSession) {
      this.runSession.shoreLeftBehind = { mapId: this.currentMap.id, position: { ...(shoreBefore ?? boardedAt) } };
    }
    this.voyaging = { ...voyageNow, tiles, index: 0, progress: 0, boat, shoreBefore };
    this.partner?.tuckIn();
    // Aboard the ferry nobody is on deck; in a punt there is nowhere else to be.
    if (voyageNow.sailing.craft !== 'punt') {
      this.player.setVisible(false);
    }
    this.playerHeadMark.setVisible(false);
    this.currentTile = { ...tiles[0] };
    this.setPlayerPosition(tiles[0].x * TILE_SIZE, tiles[0].y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET);
    this.refreshBoats();
    audioManager.play('warp');
  }

  /**
   * One frame of the voyage. Each tile of water is a step of the raid; the last
   * step is ashore, onto the far jetty, facing away from the water. Nothing on
   * land can reach a player on the water: no hunter, no wild Pokemon, no door.
   */
  private advanceVoyage(deltaMs: number): void {
    const trip = this.voyaging;
    if (!trip) {
      return;
    }
    trip.progress += deltaMs / STEP_DURATION_MS;
    while (trip.progress >= 1 && trip.index < trip.tiles.length - 1) {
      trip.progress -= 1;
      trip.index += 1;
      this.currentTile = { ...trip.tiles[trip.index] };
      if (this.runSession) {
        this.runSession.stepsTaken = (this.runSession.stepsTaken ?? 0) + 1;
      }
      this.hunterStillMs = 0;
    }
    const last = trip.tiles.length - 1;
    if (trip.index >= last) {
      this.putIn(trip);
      return;
    }
    const from = trip.tiles[trip.index];
    const to = trip.tiles[trip.index + 1];
    const heading = stepDirection(from, to) ?? this.facing;
    if (trip.index < last - 1) {
      // Afloat: the boat carries the player, its bow the way it goes.
      const t = Math.min(1, trip.progress);
      this.placeBoat(trip.boat, from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, undefined, trip.sailing.craft);
      if (heading === 'left' || heading === 'right') {
        trip.boat.setFlipX(heading === 'right');
      }
      this.facing = heading;
      this.setPlayerPosition(
        Phaser.Math.Linear(from.x, to.x, t) * TILE_SIZE,
        Phaser.Math.Linear(from.y, to.y, t) * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET,
      );
    } else {
      // The last step is ashore: the boat lies at the far jetty and the
      // player walks off it onto the boards.
      this.player.setVisible(true);
      this.playerHeadMark.setVisible(true);
      this.facing = heading;
      this.player.play(this.playerWalkKey(), true);
      this.setPlayerPosition(
        Phaser.Math.Linear(from.x, to.x, trip.progress) * TILE_SIZE,
        Phaser.Math.Linear(from.y, to.y, trip.progress) * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET,
      );
    }
  }

  private putIn(trip: NonNullable<WorldScene['voyaging']>): void {
    trip.boat.destroy();
    this.mapObjects = this.mapObjects.filter((object) => object !== trip.boat);
    this.voyaging = undefined;
    const ashore = trip.sailing.ends[1 - trip.from];
    this.currentTile = { ...ashore.landing };
    // Ashore: across the water from the shore left behind, or back on ground
    // the hunter can walk to from it, and so nothing left behind at all.
    if (this.runSession) {
      const shore = shoreLeftBehind(
        this.currentMap,
        trip.shoreBefore,
        trip.sailing.ends[trip.from].landing,
        ashore.landing,
      );
      this.runSession.shoreLeftBehind = shore ? { mapId: this.currentMap.id, position: shore } : undefined;
    }
    this.facing = OPPOSITE_DIRECTION[ashore.toward];
    this.player.setVisible(true);
    this.playerHeadMark.setVisible(true);
    this.setPlayerPosition(this.currentTile.x * TILE_SIZE, this.currentTile.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET);
    this.showIdlePose();
    this.standPartnerBesidePlayer();
    this.refreshBoats();
    this.saveGame();
    this.noteDistrict();
    this.surveyGround();
    // The key that boarded is still down: it must not walk the player straight
    // back off the jetty they have just been put down on.
    this.spentPresses.spendHeld(this.directionKeys);
  }

  /** The named place a tile is in, as the arrival plate would say it. */
  private placeNameAt(tile: GridPosition): string | undefined {
    return districtAt(this.currentMap.id, tile)?.name;
  }

  /** The rubble or locked gate standing in front of a barred exit that is still shut. */
  private exitBarrier(point: ExtractionPoint, isOpen: boolean): Phaser.GameObjects.Image | undefined {
    const key = isOpen ? undefined : barrierIconKey(point);
    if (!key) {
      return undefined;
    }
    return this.add
      .image(point.position.x * TILE_SIZE + TILE_SIZE / 2, point.position.y * TILE_SIZE + TILE_SIZE / 2, key)
      .setDepth(atRow(MARKER_BAND, point.position.y));
  }

  /** Got on from beside it: the player crosses to the ride's tile as they step out of sight, `along` the way there. */
  private stepAcrossToRide(along: number): void {
    const from = this.boardedFrom;
    const ride = this.extractionMarkers.find(({ ride: each }) => each.leaving)?.point.position;
    if (!from || !ride) {
      return;
    }
    const to = { x: ride.x * TILE_SIZE, y: ride.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET };
    this.setPlayerPosition(Math.round(from.x + (to.x - from.x) * along), Math.round(from.y + (to.y - from.y) * along));
  }

  /** Poses every ride in view for this frame: rocking, beating its wings, coming in or leaving. */
  private animateExitRides(): void {
    if (this.extractionMarkers.length === 0) {
      return;
    }
    const now = this.time.now;
    // On the scene's clock rather than a tween's, which keeps the wall clock.
    if (this.boardedAtMs !== null) {
      const along = Math.min(1, (now - this.boardedAtMs) / BOARDING_MS);
      this.player.setAlpha(1 - along);
      this.stepAcrossToRide(along);
    }
    const view = this.cameras.main.worldView;
    const margin = 3 * TILE_SIZE;
    // A ride Oak is about to name waits for him to name it - the find is read
    // first, with the box up - and, gone to see it come in (`glanceAtTheRide`),
    // for the view to get there.
    const glance = this.rideGlance;
    const due = this.rideGlanceDue;
    const waitingAt = [
      glance && rideGlanceFrame(glance.elapsedMs, glance.from, glance.to, glance.travelMs).phase === 'out' ? glance.exit : undefined,
      due && this.dialogBox.visible ? due.exit : undefined,
    ];
    for (const { point, ride } of this.extractionMarkers) {
      const at = ride.rect;
      if (
        !ride.leaving &&
        (at.x > view.right + margin ||
          at.x + at.width < view.x - margin ||
          at.y > view.bottom + margin ||
          at.y + at.height < view.y - margin)
      ) {
        continue;
      }
      const waits = waitingAt.some((exit) => exit !== undefined && exit.x === point.position.x && exit.y === point.position.y);
      const seen = !waits && this.rideSeenIn(view, at);
      if (ride.update(now, seen)) {
        // Called while it was out of sight, it comes in where the player is
        // watching, and says so (`RIDE_ARRIVAL_SOUNDS`).
        const session = this.runSession;
        if (session?.ridesComing) {
          const key = rideKey(point);
          session.ridesComing = session.ridesComing.filter((each) => each !== key);
        }
        const sound = RIDE_ARRIVAL_SOUNDS[ride.ride.vehicle];
        if (sound) {
          audioManager.play(sound);
        }
      }
    }
  }

  /**
   * Oak's line calling the mission's ride to a way out by name, shown as it is
   * said (`world/rideGlance.ts`): once its box is up, the view glides from the
   * player to the ride, which comes in there as the view arrives, holds on it
   * and glides back to exactly where it was. The box waits for it, and the
   * raid's clock stands still for it (`advanceRunClock`).
   */
  private glanceAtTheRide(deltaMs: number): void {
    const camera = this.cameras.main;
    const glance = this.rideGlance;
    if (glance) {
      glance.elapsedMs += deltaMs;
      const frame = rideGlanceFrame(glance.elapsedMs, glance.from, glance.to, glance.travelMs);
      camera.centerOn(frame.view.x, frame.view.y);
      if (frame.done) {
        this.rideGlance = undefined;
        camera.startFollow(this.player, true);
        camera.setFollowOffset(glance.offset.x, glance.offset.y);
        return;
      }
      this.dialogBox.hold(rideGlanceMs(glance.travelMs) - glance.elapsedMs);
      return;
    }
    const due = this.rideGlanceDue;
    if (!due || this.closeUp) {
      return;
    }
    const marker = this.extractionMarkers.find(({ point }) => point.position.x === due.exit.x && point.position.y === due.exit.y);
    // Come in already, or not coming: there is nothing to go and see.
    if (!marker?.ride.onItsWay) {
      this.rideGlanceDue = undefined;
      return;
    }
    // Waits for the box that says it: the find is read first, and held a moment (`letThemHoldIt`).
    if (!this.boxSays(due.line) || this.dialogBox.unseen) {
      return;
    }
    this.rideGlanceDue = undefined;
    const areas = this.currentMap.areas;
    const view = camera.worldView;
    const from = { x: Math.round(camera.midPoint.x), y: Math.round(camera.midPoint.y) };
    const to = rideGlanceTarget(marker.ride.rect, view, camera.getBounds());
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    if (
      !glancesAtTheRide({
        coming: true,
        distance,
        view,
        samePlace: !areas || placedAreaAt(areas, due.exit) === placedAreaAt(areas, this.currentTile),
        riddenBefore: riddenHome(new SaveManager().load()?.raidProgress),
        still: this.reducedMotion,
      })
    ) {
      return;
    }
    this.rideGlance = {
      elapsedMs: 0,
      from,
      to,
      travelMs: rideGlanceTravelMs(distance),
      exit: { ...due.exit },
      offset: { x: camera.followOffset.x, y: camera.followOffset.y },
    };
    camera.stopFollow();
    this.dialogBox.hold(rideGlanceMs(this.rideGlance.travelMs));
  }

  /**
   * MISSION 1's PIDGEY aboard and the bike come for them: a player no nearer it after
   * a while is shown the way by the PIDGEY itself (`world/pidgeyKnowsTheWay.ts`).
   * Held still under anything being read or chosen, and gone back in its ball under
   * a roof, which it cannot fly out of.
   */
  private tendTheWayHome(deltaMs: number): void {
    const session = this.runSession;
    if (!session || !this.outForAPidgey() || session.missionRideCalled !== true) {
      return;
    }
    if (this.radioBusy() || this.rideGlance || this.wireless || this.mapScreen || this.search || this.pendingHubTransition) {
      return;
    }
    const exit = this.boardedAtMs === null && this.ridePlace() === 'outdoors' ? this.nearestExitCue() : undefined;
    const pidgey = exit && this.pidgeyAboard();
    if (!exit || !pidgey) {
      this.wayHome?.destroy();
      this.wayHome = undefined;
      return;
    }
    const costs = this.routeCosts();
    const walk = this.routeField(exit.position);
    const view = this.cameras.main.worldView;
    const onScreen = ({ x, y }: GridPosition, spare: number): boolean =>
      x - spare >= view.x / TILE_SIZE && x + 1 + spare <= view.right / TILE_SIZE && y - spare >= view.y / TILE_SIZE && y + 1 + spare <= view.bottom / TILE_SIZE;
    const foot = footOf(this.player);
    this.wayHome ??= new PidgeyKnowsTheWayView(this, pidgey.shiny);
    this.wayHome.update(
      deltaMs,
      { tile: this.currentTile, at: { x: foot.x / TILE_SIZE - 0.5, y: foot.y / TILE_SIZE - 1 } },
      {
        toRide: ({ x, y }) => walk[y]?.[x] ?? -1,
        along: (from, steps) => aheadAlongWalk(walk, from, steps, costs),
        // A row more above it, for what it is thinking of.
        lands: ({ x, y }) => onScreen({ x, y }, 1) && onScreen({ x, y: y - 1 }, 1) && this.partnerCanStand({ x, y }),
        seen: (tile) => onScreen(tile, 0),
      },
      RIDE_ICONS[rideOnMap(this.currentMap, exit.position).vehicle],
    );
  }

  /**
   * Whether a ride is on screen with a tile to spare round it, so the whole of
   * its coming in is watched - except along the map's own edge, where the
   * camera stops and a way out stands right against the side of the screen.
   */
  private rideSeenIn(view: { readonly x: number; readonly y: number; readonly right: number; readonly bottom: number }, at: Rect): boolean {
    const mapWidth = (this.collisionData[0]?.length ?? 0) * TILE_SIZE;
    const mapHeight = this.collisionData.length * TILE_SIZE;
    const left = view.x <= 0 ? view.x : view.x + TILE_SIZE;
    const top = view.y <= 0 ? view.y : view.y + TILE_SIZE;
    const right = view.right >= mapWidth ? view.right : view.right - TILE_SIZE;
    const bottom = view.bottom >= mapHeight ? view.bottom : view.bottom - TILE_SIZE;
    return at.x >= left && at.x + at.width <= right && at.y >= top && at.y + at.height <= bottom;
  }

  private refreshExtractionMarkers(): void {
    for (const marker of this.extractionMarkers) {
      const { point, ride, label } = marker;
      const isOpen = this.isExtractionOpen(point);
      // Rubble dug out or a gate unlocked gives way to the ride behind it,
      // which comes in as any ride does when its exit opens.
      if (marker.barrier && isOpen) {
        marker.barrier.destroy();
        marker.barrier = undefined;
        ride.setVisible(true);
      }
      ride.setOpen(isOpen);
      // Called while out of sight: on its way until it is seen, across any fight in between.
      const key = rideKey(point);
      const coming = this.runSession?.ridesComing ?? [];
      if (this.runSession && ride.onItsWay && !coming.includes(key)) {
        this.runSession.ridesComing = [...coming, key];
      }
      label.setText(
        extractionCaption(point, isOpen, this.runSession?.manager.snapshot().elapsedMs ?? 0, this.missionRideWaitsFor()),
        isOpen ? LABEL_TONES.exitOpen : LABEL_TONES.exitShut,
      );
      // An exit that has just opened is now a way out rather than a locked
      // sign, which is what lets it call for itself in the last of the raid.
      label.setOpen(isOpen);
    }
  }

  /**
   * The raid lost where the player stands: out of time, or given up from the
   * title (`ui/titleMenu.ts` `giveUpMenu`), which is this very same loss - the
   * pack, what is in THE LOCKER, the haul left waiting where they were - so
   * that giving up is never cheaper than losing, nor dearer.
   */
  private resolveExpiredRun(cause: 'timer' | 'given-up' = 'timer'): void {
    if (!this.runSession || this.pendingHubTransition) {
      return;
    }

    // The grey valley with their bag in it has nothing playing over it: what lost has to say comes with the card.
    raidMusic.leave();
    audioManager.stopTheme();
    // A question nobody answered goes with the raid it was asked in.
    this.trainerPrompt?.destroy();
    this.trainerPrompt = undefined;
    this.askedFor?.destroy();
    this.askedFor = null;
    const settledElsewhere = !new SaveManager().ownsRaid(this.runSession.raidId);
    const carriedOut = this.bag.toJSON();
    const result = this.runSession.manager.resolveWipe(undefined, carriedOut);
    const snapshot = this.runSession.manager.snapshot();
    // Out of time and nowhere near out: the world fades to black under the
    // clock's last bell, and the lost raid's card comes up out of the black
    // (`ExtractionScene` fades in from it). No flash and no shake: those are
    // a hit, and nothing hit the player - they simply did not make it. The
    // clock is left up, at GET OUT 0:00, to go into the black with the world
    // that ran out of it; the scene's shutdown takes it down.
    //
    // Out of doors that is what the fade is: they are lifted out of a valley
    // going black, in the same time (`moments/theRise.ts`).
    const wayUp = cause === 'timer' && !settledElsewhere ? this.wayUpFromHere() : null;
    if (!wayUp) {
      this.cameras.main.fadeOut(TIME_UP_FADE_MS, 0, 0, 0);
    }
    if (cause === 'timer') {
      audioManager.play('clockExpired');
    }
    // The pack the clock ran out on is what divides the loss: only a secured
    // supply still in it comes home, and only what is still in it was lost with
    // the raid. Anything missing from it was spent, and is reported as spent.
    const wipe = buildWipeSettlement(snapshot.secureSlot.items ?? [], carriedOut);
    this.recordRaid('wiped');
    const session = this.runSession;
    // Caught this raid and not secured: what was secured comes home anyway.
    const caughtAndLost = snapshot.caughtPokemon.filter((pokemon) => !result.bankedPokemon.includes(pokemon));
    const waiting = pokemonThatWait(caughtAndLost, snapshot);
    // What the raid had found waits where the clock ran out on it, for the
    // next raid only (`run/lostHaul.ts`).
    const lostHaul = lostHaulOf(
      this.currentMap.id,
      this.currentTile,
      wipe.destroyedItems,
      session.broughtItems,
      waiting.map(serializePokemon),
    );
    const settle = () =>
      new SaveManager().settleWipe(
        session.broughtPokemonIds,
        session.broughtItems,
        { ...session.stashSecureSlot, items: wipe.securedItems, caught: snapshot.caughtPokemon.filter((pokemon) => !caughtAndLost.includes(pokemon)) },
        // A secured Pokemon comes home in the state the raid left it in.
        deployedRaidCondition(session.broughtPokemonIds, snapshot),
        // The pack the clock ran out on goes with the raid. It was never in the bag -
        // it is the bag - so nothing in the accounting above can name it, and the
        // secure container cannot protect it either.
        session.packItemId,
        session.raidId,
        // How it ended, and how much clock it had used, for the raid log (`run/raidLog.ts`).
        cause === 'timer' ? 'clock' : 'walked-away',
        snapshot.elapsedMs,
        lostHaul,
      );
    const { saved, restocked } = settle();
    // Storage refused it: tried again at base, so the raid is not settled there
    // as abandoned when the clock ran out on it (`run/unsavedEnding.ts`).
    if (!saved && !settledElsewhere) {
      holdUnsavedEnding(() => settle().saved, () => new SaveManager().ownsRaid(session.raidId));
    }
    this.pendingHubTransition = true;
    this.showRunResult(
      buildExtractionReport({
        outcome: 'WIPED',
        cause,
        ...elsewhereFacts(settledElsewhere, session.raidId, new SaveManager()),
        ...(this.runSession?.plan?.contract
          ? { contract: wipedContractReport(this.runSession.plan.contract, this.progressAfterRaid()) }
          : {}),
        snapshot,
        durationMs: snapshot.durationMs,
        // A thing found for a favour that is done is nobody's errand (`favoursInHand`).
        favoursInHand: favoursInHand(new SaveManager().load()?.raidProgress),
        bossesBeaten: this.bossesBeatenThisRaid(),
        lost: { pokemon: result.lostPokemon, items: wipe.destroyedItems },
        // What of it waits where the clock ran out, one raid: the haul this raid wrote.
        ...(lostHaul && !settledElsewhere ? { waiting: { pokemon: waiting, items: lostHaul.items, at: { mapId: lostHaul.mapId, tile: lostHaul.position } } } : {}),
        carriedOut,
        fitToRaid: fitToRaidOnceHome(new SaveManager().load()),
        restocked,
        saved,
      }),
      wayUp
        ? {
            delayMs: 0,
            goesUp: (leaves) => {
              // The grey of the last seconds is painted by it from here, so they go up out of it in their own colours.
              this.colourDrain?.render(0, [], null);
              this.raidHud?.goesDark(ARRIVAL_CLOUD_DEPTH, riseTimes(true).darkens);
              return goUp(this, wayUp, { depth: ARRIVAL_CLOUD_DEPTH, left: lostHaul !== undefined, outOfTime: true, kept: wipe.securedItems.map(({ itemId }) => itemIconName(itemId)), leaves });
            },
          }
        : { delayMs: TIME_UP_FADE_MS + TIME_UP_BLACK_MS },
    );
  }

  private handleRunResolutionComplete(): void {
    if (this.pendingResultScreen) {
      return;
    }
    // A beat that goes on after its line plays out before what was queued
    // behind it: started as the box closed, BLUE's fight tore the world down
    // with his starter's face still on him, and it never flew to the clock
    // (the usability re-test's fix, played in a browser). The beat's end comes
    // back here (`advanceCutscene`).
    if (this.cutscene?.player.goesOnAfterTheLine) {
      this.cutscene.resolutionHeld = true;
      return;
    }

    if (this.pendingTrainerBattle) {
      const battle = this.pendingTrainerBattle;
      this.pendingTrainerBattle = undefined;
      const fight = (): void =>
        this.transitionToBattle({
          trainer: battle.trainer,
          hunterBattle: battle.isHunter,
          prizeMoney: this.prizeMoneyFor(battle.trainer, battle.isHunter),
          prizePaidBefore: this.prizePaidBefore(battle.trainer, battle.isHunter),
        });
      if (!battle.isHunter || !this.askToHandOver(fight)) {
        fight();
      }
      return;
    }

    if (this.pendingWildBattle) {
      const wild = this.pendingWildBattle;
      this.pendingWildBattle = undefined;
      audioManager.play('encounter');
      this.transitionToBattle({ wild, teachingBattle: false });
      return;
    }

    if (this.pendingGiftNickname) {
      this.askGiftNickname(this.pendingGiftNickname);
      return;
    }

    if (this.pendingRaceAsk) {
      const course = this.pendingRaceAsk;
      this.pendingRaceAsk = undefined;
      this.askToRace(course);
      return;
    }

    if (this.pendingRacePurse) {
      this.pendingRacePurse = false;
      const here = this.raceHere();
      if (here?.race.purseToPick) {
        this.askPurseStone(here.course);
      }
      return;
    }

    if (!this.pendingHubTransition) {
      return;
    }

    const home = homeAfterRaid();
    if (this.scene.manager.keys[home.key]) {
      this.cameras.main.fadeOut(180, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.start(home.key, home.data);
      });
      return;
    }
    this.scene.start('title');
  }

  /**
   * Where the hunter's arrival is measured from: the player, or the jetty they
   * last put out from while they are across the water from it - on the water
   * included, so a hunter due mid-voyage waits on the shore it was left on.
   */
  private hunterArrivesFrom(): GridPosition {
    const shore = this.runSession?.shoreLeftBehind;
    return shore && shore.mapId === this.currentMap.id ? shore.position : this.currentTile;
  }

  /**
   * Brings the hunter into the raid, and re-places one that arrived somewhere unfair.
   *
   * Both cases retry every tick rather than settle for a bad tile: the spawn search
   * only comes up empty in a pocket too small to hold a fair arrival, and the player
   * walking out of that pocket is what fixes it.
   */
  private placeHunterIfDue(elapsedMs: number): void {
    // A room's hunter is brought in by its keeper, and only drawn here; a raid
    // alone is hunted by the pack, which comes out by its own rule.
    if (this.huntRoleWas === 'follower' || this.hunterPackHere()) {
      return;
    }
    if (
      !this.runSession ||
      this.runSession.manager.phase !== RunPhase.InRun ||
      this.hunterState.defeated
    ) {
      return;
    }
    const awaitingSpawn =
      !this.hunterState.spawned &&
      this.isHunterEligible() &&
      hasPlayerSetOff(this.runSession.stepsTaken) &&
      elapsedMs >= (this.runSession.plan?.hunter.spawnDelayMs ?? HUNTER_SPAWN_MS);
    const awaitingPlacement =
      this.hunterState.spawned &&
      this.hunterState.mapId === this.currentMap.id &&
      !this.hunterState.position;
    if (!awaitingSpawn && !awaitingPlacement) {
      return;
    }
    const position = this.findHunterSpawnTile();
    if (!position) {
      return;
    }
    const returning = this.hunterState.returning === true;
    this.hunterState = {
      ...this.hunterState,
      spawned: true,
      defeated: false,
      returning: false,
      mapId: this.currentMap.id,
      position,
    };
    this.createHunterSprite();
    if (awaitingSpawn) {
      // A beaten hunter back for the enrage says so: it is the one return
      // there is (`hunterAtEnrage`).
      this.hunterArrives(returning);
    }
  }

  /**
   * The hunter coming on to the map, said without stopping anybody: the
   * arrival sting, the edge glow's pulses and the radio saying who it is
   * (`hunterWarning.ts`). It used to be the rival's line in a dialogue box,
   * which froze the player at the moment they most wanted to move.
   */
  private hunterArrives(returning: boolean): void {
    this.callOffTappedWalk();
    audioManager.play('hunterArrival');
    this.hunterArrived = { atMs: this.time.now, returning };
  }

  /** Who is hunting this raid - a face and lines, never a fight (`hunters.ts`). */
  private hunterRival(): HunterRival {
    // On a raid alone, whichever hunter is after you - or last saw you, or was
    // last fled from - is the one the radio and the glow are about.
    const pack = this.hunterPackHere();
    if (pack) {
      const lost = this.packLost && this.time.now - this.packLost.atMs < HUNTER_SHOUT_MS ? this.packLost.hunter : null;
      const who =
        pack.lead(this.currentTile) ??
        lost ??
        this.packShouter ??
        pack.hunters.find((hunter) => hunter.mode === 'stunned');
      // With nobody after you the radio names the raid's own rival.
      return hunterRival(who?.rivalId ?? this.runSession?.plan?.hunter.rivalId ?? FIRST_HUNTER_RIVAL);
    }
    // In a room the hunter is everybody's, so it is whoever the room first
    // heard hunting: one face, one set of lines, one lead (`groupHunter.ts`).
    const shared = this.huntRoleWas === 'solo' ? undefined : friendRoom()?.hunters.latest?.hunter.rivalId;
    return hunterRival(shared ?? this.runSession?.plan?.hunter.rivalId ?? FIRST_HUNTER_RIVAL);
  }

  private isHunterEligible(): boolean {
    return (
      hunterComes() &&
      // The raid for a PIDGEY is a quiet one (`hub/pidgeyMission.ts`).
      !this.outForAPidgey() &&
      isHunterEligibleForFirstContract(
        this.currentMap.id,
        this.runSession?.plan?.contract?.mapId,
        this.activatedPoiIds.size > 0,
      )
    );
  }

  private findHunterSpawnTile(): GridPosition | null {
    const rng = this.runSession?.rng;
    return findHunterSpawnTile(
      // The hunter cannot sail: for a player across the water it comes in on
      // the shore they put out from, never beside them (`shoreLeftBehind`).
      this.hunterArrivesFrom(),
      this.bounds,
      this.hunterBlocker(),
      // Wrapped rather than passed by reference so the RNG keeps its own `this`.
      rng ? (candidates) => rng.pick(candidates) : undefined,
      HUNTER_SPAWN_DISTANCE,
      // This raid's own exits, so the hunter never arrives in the one lane
      // between the player and every way out (the breakaway reads them too).
      this.reachableExitPositions(),
    );
  }

  /**
   * Re-places the hunter after a warp. Must run once the destination map's collision
   * is loaded, or the spawn search reads the map the player just left.
   */
  private moveHunterToCurrentMap(): void {
    if (!this.hunterState.spawned || this.hunterState.defeated) {
      return;
    }
    this.hunterState = {
      ...this.hunterState,
      mapId: this.currentMap.id,
      position: this.findHunterSpawnTile() ?? undefined,
    };
  }

  private isHunterOnCurrentMap(): boolean {
    return (
      this.runSession?.manager.phase === RunPhase.InRun &&
      this.hunterState.spawned &&
      !this.hunterState.defeated &&
      this.hunterState.mapId === this.currentMap.id &&
      this.hunterState.position !== undefined
    );
  }

  /**
   * One step of the hunter's chase, paid for by a step of whoever it is after:
   * this player (`stepper` left out) or, for a room's keeper, the friend it is
   * chasing (`stepForFriends`). A step by anybody else moves it nowhere.
   */
  private advanceHunterPursuit(stepper?: string): void {
    if (!this.isHunterOnCurrentMap() || !this.hunterState.position) {
      return;
    }
    // A hunter that lost the trail holds where the player slipped away from it.
    if (isHunterSearching(this.hunterState)) {
      return;
    }
    // A room's hunter is walked by its keeper, and holds where it stands while
    // anybody fights it.
    if (this.huntRoleWas === 'follower' || (this.huntRoleWas === 'keeper' && friendRoom()?.hunters.hunterHeld)) {
      return;
    }
    const chased = this.groupQuarry();
    const me = friendRoom()?.room?.me;
    if (chased && chased.id !== (stepper ?? me)) {
      return;
    }
    if (chased && chased.id !== me) {
      this.chaseFriend(chased.tile);
      return;
    }
    const aggression = this.runSession?.plan?.hunter.aggressionStepsPerPlayerStep
      ?? DEFAULT_HUNTER_TUNING.aggressionStepsPerPlayerStep;
    const steps = this.runSession?.manager.isEnraged
      ? Math.max(aggression, HUNTER_ENRAGED_STEPS_PER_PLAYER_STEP)
      : aggression;
    let position = this.hunterState.position;
    // What it is walking towards is what it can see: out in the open that is
    // the player and the sighting is recorded, and under a roof it is the last
    // tile it knew them on (`interiors.ts`). Contact below is still asked of
    // the player's real tile, because a hunter standing next to you has found
    // you whatever it believes.
    const quarry = hunterQuarry(this.hunterState, this.currentTile, this.playerIsHidden());
    this.hunterState = quarry.state;
    // The player holds still for the whole tick, so one search covers every step it takes.
    const path = findHunterPursuitPath(position, quarry.target, this.bounds, this.hunterBlocker());
    for (let index = 0; index < steps && index < path.length; index += 1) {
      this.hunterFacing = bearingFrom(position, path[index]) ?? this.hunterFacing;
      position = path[index];
      if (isHunterContactingPlayer(position, this.currentTile)) {
        break;
      }
    }
    this.hunterState = { ...this.hunterState, position };
    const moved = Math.min(steps, path.length);
    const proximity = nextHunterProximity(
      this.hunterNear,
      path.length === 0 ? null : path.length - moved,
    );
    this.hunterNear = proximity.near;
    // Contact has its own sting on this same tick; the warning is for the
    // steps before it.
    if (proximity.warn && !isHunterContactingPlayer(position, this.currentTile)) {
      audioManager.play('hunterNear');
    }
    // Placed a tile at a time and turned the way it went: until the hunters
    // had faces it stood facing down for the whole raid, gliding sideways.
    this.placeFigure(HUNTER_FIGURE_ID, position.x, position.y, this.hunterFacing);
  }

  /** The keeper's hunter, a step towards a friend: their own browser makes the catch when it gets there. */
  private chaseFriend(target: GridPosition): void {
    let position = this.hunterState.position!;
    const aggression = this.runSession?.plan?.hunter.aggressionStepsPerPlayerStep
      ?? DEFAULT_HUNTER_TUNING.aggressionStepsPerPlayerStep;
    const steps = this.runSession?.manager.isEnraged
      ? Math.max(aggression, HUNTER_ENRAGED_STEPS_PER_PLAYER_STEP)
      : aggression;
    const path = findHunterPursuitPath(position, target, this.bounds, this.hunterBlocker());
    for (let index = 0; index < steps && index < path.length; index += 1) {
      if (isHunterContactingPlayer(position, target)) {
        break;
      }
      this.hunterFacing = bearingFrom(position, path[index]) ?? this.hunterFacing;
      position = path[index];
    }
    this.hunterState = { ...this.hunterState, position };
    this.placeFigure(HUNTER_FIGURE_ID, position.x, position.y, this.hunterFacing);
  }

  /**
   * Moves a hunter the player just escaped from onto its fallback tile.
   *
   * BattleScene marks the escape but cannot choose the tile: only the rebuilt world
   * knows the map's collision. Running before createEntities() means the sprite is
   * built where the hunter now stands, never where the battle left it.
   */
  private applyPendingHunterBreakaway(): void {
    if (!this.hunterState.pendingBreakaway || !this.hunterState.position || this.hunterPackHere()) {
      return;
    }
    if (this.hunterState.mapId !== this.currentMap.id) {
      this.hunterState = { ...this.hunterState, pendingBreakaway: false };
      return;
    }
    this.hunterState = applyHunterBreakaway(
      this.hunterState,
      findHunterBreakawayTile(
        this.hunterState.position,
        this.currentTile,
        this.bounds,
        this.hunterBlocker(),
        HUNTER_BREAKAWAY_DISTANCE,
        // The way the player was walking when they were caught is the only read the
        // world has on where they are going, and it is enough to keep the hunter from
        // falling back onto the ground they are about to cross.
        this.facing,
        // And this raid's own exits, so the retreat is never through the one neck
        // between the player and every way out of the raid. Read off the plan
        // rather than the markers, which are not built until createEntities().
        this.reachableExitPositions(),
      ),
    );
  }

  /**
   * A step that ends in tall grass is the raid's boots wet, for good: what a
   * secret that waits for dry boots is asked (`dry-boots`, `world/secrets.ts`).
   * Kept on the session, because a fight in that very grass rebuilds the world.
   */
  private noteWading(): void {
    if (this.runSession && this.currentMap.tallGrass[this.currentTile.y]?.[this.currentTile.x] === true) {
      this.runSession.wadedGrass = true;
    }
  }

  /**
   * How long the player has stood without a step or a turn, in raid clock: what
   * a secret that waits for stillness is asked against (`stood-still`,
   * `world/secrets.ts`). Reading a box is standing still, and is charged for.
   */
  private countStandingStill(chargedMs: number): void {
    const stance = `${this.currentTile.x},${this.currentTile.y},${this.facing}`;
    if (this.targetTile || stance !== this.stoodAs) {
      this.stoodAs = stance;
      this.stoodStillMs = 0;
      return;
    }
    this.stoodStillMs += chargedMs;
  }

  /**
   * The step a hunter takes on a player who is standing still, every
   * `HUNTER_IDLE_STEP_MS` of raid clock (`hunterIdleSteps`). It is the same
   * step a player's step pays for, so it moves as far, sounds as near and is
   * as enraged. The catch it can make is asked by `update()` the first moment
   * nothing is on screen to read: the hunter may walk up while a box is being
   * read, because the clock is being charged for that box, but a fight never
   * starts underneath one.
   */
  private advanceHunterWhileStill(chargedMs: number): void {
    if (this.huntRoleWas === 'follower') {
      this.hunterStillMs = 0;
      return;
    }
    if (
      this.targetTile ||
      !this.isHunterOnCurrentMap() ||
      !this.hunterState.position ||
      isHunterSearching(this.hunterState) ||
      isHunterContactingPlayer(this.hunterState.position, this.currentTile)
    ) {
      this.hunterStillMs = 0;
      return;
    }
    const idle = hunterIdleSteps(this.hunterStillMs, chargedMs);
    this.hunterStillMs = idle.stillMs;
    for (let step = 0; step < idle.steps; step += 1) {
      if (isHunterContactingPlayer(this.hunterState.position, this.currentTile)) {
        return;
      }
      // Whoever it is after: standing still is standing still, whoever it is.
      this.advanceHunterPursuit(this.groupQuarry()?.id);
    }
  }

  private advanceHunterSearch(deltaMs: number): void {
    if (!isHunterSearching(this.hunterState)) {
      return;
    }
    this.hunterState = tickHunterSearch(this.hunterState, deltaMs);
    if (isHunterSearching(this.hunterState)) {
      return;
    }
    // The same flash-and-warning language the raid timer uses for a threat change,
    // rather than a dialogue box that would freeze the player exactly as pursuit resumes.
    flashScreen(this.cameras.main, 120, [251, 191, 36]);
    audioManager.play('hunterResume');
  }

  /**
   * What stops the hunter, as one question a search can ask of every tile it
   * reaches: the ground, and every barred exit, figure and trainer standing on
   * it now, gathered once. Asked tile by tile instead - every figure on the
   * map, every trainer, every barred exit, for every tile a search touched -
   * one search of Greystone Vale cost a tenth of a second, and a chase pays
   * one for every step the player takes (`hunterChase.test.ts`).
   */
  private hunterBlocker(): (tile: GridPosition) => boolean {
    const collision = this.collisionData;
    const width = this.bounds.width;
    const standing = new Set<number>();
    const stand = (tile: GridPosition): void => {
      standing.add(tile.y * width + tile.x);
    };
    for (const entity of this.currentMap.entities) {
      this.entityHeldTiles(entity).forEach(stand);
    }
    this.trainersForCurrentMap().flatMap(trainerStandsOn).forEach(stand);
    const loser = this.soreLoserHere();
    if (loser) {
      stand(loser);
    }
    this.barredExitsHere()
      .filter((point) => !this.isExtractionOpen(point))
      .forEach((point) => stand(point.position));
    return (tile) => collision[tile.y][tile.x] || standing.has(tile.y * width + tile.x);
  }

  private tryStartHunterBattle(): boolean {
    const pack = this.hunterPackHere();
    if (pack) {
      const catcher = pack.catcher(this.currentTile);
      if (!catcher) {
        return false;
      }
      this.catchByPack(pack, catcher);
      return true;
    }
    if (
      this.hunterFightingSomebodyElse() ||
      !this.isHunterOnCurrentMap() ||
      !this.hunterState.position ||
      isHunterSearching(this.hunterState) ||
      !isHunterContactingPlayer(this.hunterState.position, this.currentTile)
    ) {
      return false;
    }
    this.catchPlayer(this.hunterState.position);
    return true;
  }

  /**
   * Walking into the hunter, which is being caught by it.
   *
   * A figure is collision, and a hunter that has lost the trail holds its tile
   * blind for `HUNTER_SEARCH_MS` - so for that whole window it was a thing that
   * would neither fight the player nor get out of their way, and in a neck that
   * is a door with nobody's hand on it. Olly played into one on
   * 2026-09-19 and could not move: "it wouldn't attack me or do anything. It's
   * just in my way and I was stuck in an area."
   *
   * The answer is not to let the player pass through a person. It is that this
   * particular person is the one chasing them, so the tile they are standing on
   * is a tile the player may always step into and the price of stepping into it
   * is the fight - the same `hunterCatchCutscene` a pursuit contact plays,
   * because it is the same event arrived at from the other side. That makes the
   * trap impossible by construction rather than unlikely: no arrangement of the
   * two figures can be a wall, on any map, in any gate state, whatever the
   * search window is doing. `findHunterBreakawayTile` keeps it from arising in
   * the first place where the map gives it any choice; this is what holds where
   * the map gives none.
   *
   * It is deliberately not conditional on the search: during a pursuit the catch
   * has already fired on the step that made the two adjacent, so this can only
   * ever be reached by a player pushing into a hunter that is holding still.
   */
  private tryWalkIntoHunter(facing: Direction): boolean {
    const pack = this.hunterPackHere();
    if (pack) {
      const hunter = pack.hunterAt(nextTileFromDirection(this.currentTile, facing));
      // One on their way off with what they were handed has no more to say.
      if (!hunter || hunter.mode === 'leaving') {
        return false;
      }
      this.facing = facing;
      this.catchByPack(pack, hunter);
      return true;
    }
    if (this.hunterFightingSomebodyElse() || !this.isHunterOnCurrentMap() || !this.hunterState.position) {
      return false;
    }
    const into = nextTileFromDirection(this.currentTile, facing);
    if (into.x !== this.hunterState.position.x || into.y !== this.hunterState.position.y) {
      return false;
    }
    this.facing = facing;
    this.catchPlayer(this.hunterState.position);
    return true;
  }

  /** Whether a room's hunter is in a fight with another player, and so catches nobody else until it is over. */
  private hunterFightingSomebodyElse(): boolean {
    return this.huntRoleWas !== 'solo' && (friendRoom()?.hunters.hunterHeld ?? false);
  }

  // -- the pack: a hunter in every district -----------------------------------

  /**
   * This map's hunters on a raid alone (`world/hunterPack.ts`), or undefined:
   * a room shares one hunter by its own rule (`raidRoom/groupHunter.ts`), and
   * a world with no raid has none. Built by `ensureHunterPack`, never here, so
   * asking costs nothing.
   */
  private hunterPackHere(): HunterPack | undefined {
    if (friendRoom()?.room) {
      return undefined;
    }
    return this.runSession?.hunterPacks?.get(this.currentMap.id);
  }

  /**
   * Builds this map's pack the first time a raid alone is on it: a hunter to
   * every big district, each the rival `rivalsForGrounds` gives it, the raid's
   * own rival keeping the district the raid lands in.
   */
  private ensureHunterPack(): void {
    const session = this.runSession;
    const plan = session?.plan;
    // Nobody hunts a raid out for a PIDGEY, so nobody is stood in its valley to.
    if (!session || !plan || friendRoom()?.room || this.outForAPidgey()) {
      return;
    }
    const map = this.currentMap;
    if (session.hunterPacks?.has(map.id)) {
      return;
    }
    const grounds = huntingGroundsOn(map);
    const landing = plan.insertion.mapId === map.id ? plan.insertion.position : this.currentTile;
    session.hunterPacks ??= new Map();
    session.hunterPacks.set(
      map.id,
      new HunterPack(
        createHunterPack(
          grounds,
          rivalsForGrounds(
            grounds,
            plan.hunter.rivalId,
            landing,
            plan.hunter.hardRivalId ? { rivalId: plan.hunter.hardRivalId, seed: plan.seed } : undefined,
          ),
        ),
      ),
    );
  }

  /**
   * What the pack reads of the world this frame: the ground and every figure
   * standing on it, what can be seen through, and where the player is and is
   * going. Built once a frame however many hunters ask.
   */
  private packWorld(): PackWorld {
    const frame = this.game?.loop?.frame ?? -1;
    if (this.packWorldCache && this.packWorldCache.frame === frame && frame >= 0) {
      return this.packWorldCache.world;
    }
    const map = this.currentMap;
    const width = map.width;
    const collision = this.collisionData;
    // Who stands where is gathered the first time a hunter asks, which on
    // most frames - every hunter far off, or none out yet - is never.
    let standing: Set<number> | null = null;
    const figures = (): Set<number> => {
      if (standing) {
        return standing;
      }
      standing = new Set<number>();
      for (const entity of map.entities) {
        for (const tile of this.entityHeldTiles(entity)) {
          standing.add(tile.y * width + tile.x);
        }
      }
      const loser = this.soreLoserHere();
      for (const stood of [...this.trainersForCurrentMap().flatMap(trainerStandsOn), ...this.theirGround(), ...(loser ? [loser] : [])]) {
        standing.add(stood.y * width + stood.x);
      }
      for (const point of this.barredExitsHere()) {
        if (!this.isExtractionOpen(point)) {
          standing.add(point.position.y * width + point.position.x);
        }
      }
      return standing;
    };
    const areas = map.areas;
    const placeOf = (tile: GridPosition): PlacedArea | null =>
      areas ? placedAreaAt(areas, tile) ?? areas[0] : null;
    const world: PackWorld = {
      width,
      height: map.height,
      links: map.links,
      blocked: (index) => collision[(index / width) | 0][index % width] || figures().has(index),
      opaque: (index) => {
        const y = (index / width) | 0;
        const x = index % width;
        return collision[y][x] && !SEE_THROUGH.has(map.terrain[y]?.[x] ?? '');
      },
      player: { ...this.currentTile },
      heading: { ...(this.targetTile ?? this.currentTile) },
      playerMoving: this.targetTile !== null,
      // Grass round a fight just heard hides nobody (`HunterPack.grassHides`).
      playerInGrass: isTallGrassInMap(map, this.currentTile) && (this.hunterPackHere()?.grassHides(this.currentTile) ?? true),
      // Under a roof that hides you, or out on the water: nobody on the shore
      // can follow a boat.
      playerHidden: this.playerIsHidden() || this.runSession?.shoreLeftBehind?.mapId === map.id,
      samePlace: (a, b) => placeOf(a) === placeOf(b),
      enraged: this.runSession?.manager.isEnraged === true,
    };
    this.packWorldCache = { frame, world };
    return world;
  }

  /**
   * The pack's frame, on the raid clock: they come out once the raid's grace
   * is up (the same rule the one hunter arrived by), turn on the player for
   * the enrage, and walk, look and run for as long as the clock is charged -
   * a fight, a cutscene and the briefing stop them with it.
   */
  private advanceHunterPack(clockMs: number, elapsedMs: number): void {
    const pack = this.hunterPackHere();
    const session = this.runSession;
    if (!pack || !session || session.manager.phase !== RunPhase.InRun) {
      return;
    }
    const world = this.packWorld();
    // The raid with the first fright in it, out for a mission's thing has nobody on the map
    // until the thing is lifted (`liftChaseDue`): one thing at a time, and the
    // first hunter met is the one the find sends.
    const outForAHeldMission = session.plan?.guidedMission?.held === true && !isPlaytestRun();
    const packHeldForTheLift = session.plan?.stagedChase === true && outForAHeldMission && this.missionRideHeld() !== undefined;
    if (
      pack.waiting() &&
      !packHeldForTheLift &&
      this.isHunterEligible() &&
      hasPlayerSetOff(session.stepsTaken) &&
      elapsedMs >= (session.plan?.hunter.spawnDelayMs ?? HUNTER_SPAWN_MS) &&
      pack.arrive(world) &&
      !pack.cameOut
    ) {
      // Out on to their patches, none of them in sight of you: the sting and
      // the edges say so, and nobody is named until one of them sees you.
      pack.cameOut = true;
      this.packCameOutAtMs = this.time.now;
      this.callOffTappedWalk();
      audioManager.play('hunterArrival');
    }
    // A new save's first raid is chased, once, wherever the patrols happen to be.
    if (
      session.plan?.stagedChase &&
      !session.stagedChaseCome &&
      stagedChaseDue({
        elapsedMs,
        spawnDelayMs: session.plan.hunter.spawnDelayMs,
        stepsTaken: session.stepsTaken ?? 0,
        caughtAtStep: session.firstCatch?.caughtAtStep,
        reading: this.dialogBox.visible,
        outForAHeldMission,
      }) &&
      hasPlayerSetOff(session.stepsTaken) &&
      this.ridePlace() === 'outdoors'
    ) {
      session.stagedChaseCome = this.sendHunterForPlayer();
    }
    // Out for a held mission, a player who never gets on with it - stood
    // still, walked off from the keys, or wandering - is chased anyway
    // (`firstRaidBackstopDue`), set off or not, rather than left to meet the
    // enrage at 0:00.
    if (
      session.plan?.stagedChase &&
      outForAHeldMission &&
      firstRaidBackstopDue({
        elapsedMs,
        settledAtMs: session.firstCatch?.settledAtMs,
        lifted: session.liftHeard === true,
        come: session.stagedChaseCome === true,
        reading: this.dialogBox.visible,
      }) &&
      this.ridePlace() === 'outdoors'
    ) {
      session.stagedChaseCome = this.sendHunterForPlayer();
    }
    // The mission's thing lifted and its ride called: somebody heard (`liftChaseDue`).
    // What is on screen is asked only between the lift and the chase, so the
    // search underfoot is not looked for on every frame of every raid.
    const liftHeard = session.liftHeard === true;
    const liftChaseCome = session.liftChaseCome === true;
    // Lifted under a roof, the steps are counted from the door: nobody comes in after them, and nobody is stood on the step.
    const reading =
      liftHeard && !liftChaseCome && (this.dialogBox.visible || Boolean(this.search) || this.searchReopensUnderfoot() || this.ridePlace() !== 'outdoors');
    const steps = session.stepsTaken ?? 0;
    if (reading || (liftHeard && !this.liftReadAt)) {
      this.liftReadAt = { step: steps, ms: elapsedMs };
    }
    if (
      liftChaseDue({
        liftHeard,
        come: liftChaseCome,
        reading,
        stepsSince: steps - (this.liftReadAt?.step ?? steps),
        msSince: elapsedMs - (this.liftReadAt?.ms ?? elapsedMs),
      })
    ) {
      const mission = session.plan?.guidedMission;
      const chase = liftChaseOf(mission?.errandId, mission?.cache === LOST_HAUL_BAG_ID);
      session.liftChaseCome = this.sendHunterForPlayer(chase.inSight ? LIFT_CHASE_HEAD_START_MS : chase.setsOffMs, chase.inSight, chase);
      // On a new save's first raid this is its one staged chase.
      session.stagedChaseCome = session.stagedChaseCome === true || (session.plan?.stagedChase === true && session.liftChaseCome);
    }
    if (session.manager.isEnraged && !pack.enrageAnswered) {
      if (this.comesAsHeSaid(pack)) {
        this.callOffTappedWalk();
        this.zeroHour = { ms: 0, from: this.raidEnding };
        return;
      }
      this.sendHunterForEnrage(pack, world);
    }
    if (clockMs <= 0) {
      return;
    }
    for (const event of pack.advance(world, clockMs)) {
      this.onPackEvent(event);
    }
    const lead = pack.lead(this.currentTile);
    this.noteTheChase(lead ?? null);
    const proximity = nextHunterProximity(this.hunterNear, lead ? lead.gap : null);
    this.hunterNear = proximity.near;
    if (proximity.warn) {
      audioManager.play('hunterNear');
    }
  }

  /**
   * A hunter comes for the player now (`HunterPack.comeFor`), whoever else is
   * still to come out coming with it; `inSight` brings it on to the screen, its
   * "!" held until the player's first step (the lift's chase). Answers whether
   * that is settled: false only when there is nowhere for it to come from yet,
   * so it is asked again.
   */
  private sendHunterForPlayer(headStartMs = 0, inSight = false, chase?: ChaseShape): boolean {
    const pack = this.hunterPackHere();
    if (!pack || !this.isHunterEligible()) {
      return true;
    }
    const world = this.packWorld();
    if (pack.waiting() && pack.arrive(world) && !pack.cameOut) {
      pack.cameOut = true;
      this.packCameOutAtMs = this.time.now;
      this.callOffTappedWalk();
      audioManager.play('hunterArrival');
    }
    if (pack.lead(this.currentTile)) {
      return true;
    }
    // Every way out open on this map: the one nearest now is not always the one they run for.
    // While the rides wait for a held mission's thing, the thing is what they run for.
    const guided = this.missionRideHeld() === undefined ? undefined : this.guidedMissionThing();
    const ways = guided
      ? [guided.position]
      : this.extractionPointsForCurrentMap()
          .filter((point) => this.isExtractionOpen(point))
          .map((point) => point.position);
    const events = pack.comeFor(this.packWorld(), ways, headStartMs, inSight ? this.packSight() : undefined, chase);
    events.forEach((event) => this.onPackEvent(event));
    return events.length > 0;
  }

  /**
   * The tiles a hunter may come in sight on: wholly on the screen, a tile in
   * from every edge so the figure is never cut by one, and below the top row
   * the clock and the compass stand over - and never one where something is
   * drawn over a figure (`figureCoveredAt`), so it is seen whole.
   */
  private packSight(): PackSight {
    const view = this.cameras.main.worldView;
    return {
      left: Math.ceil(view.left / TILE_SIZE) + 1,
      top: Math.ceil(view.top / TILE_SIZE) + 2,
      right: Math.floor(view.right / TILE_SIZE) - 2,
      bottom: Math.floor(view.bottom / TILE_SIZE) - 2,
      covered: (tile) => this.figureCoveredAt(tile),
    };
  }

  /**
   * Whether a figure standing on this tile would be drawn behind something: a
   * crown, a brim or a lid over its tile or the tile its head reaches into,
   * or anybody - a person, a Pokemon, a berry tree - standing on the row in
   * front, whose picture reaches up over its body (`depths.ts`).
   */
  private figureCoveredAt(tile: GridPosition): boolean {
    const { layers } = this.currentMap;
    const over = [layers.canopy, layers.brim, layers.roofGround, layers.roof];
    for (const y of [tile.y, tile.y - 1]) {
      if (over.some((layer) => (layer.tiles[y]?.[tile.x] ?? -1) >= 0)) {
        return true;
      }
    }
    const front = { x: tile.x, y: tile.y + 1 };
    const at = (held: GridPosition): boolean => held.x === front.x && held.y === front.y;
    return (
      this.currentMap.entities.some((entity) => this.entityHeldTiles(entity).some(at)) ||
      this.trainerStoodOn(front) !== undefined ||
      this.soreLoserOn(front)
    );
  }

  /**
   * What the pack did that the screen says: a hunter seeing you is FireRed's
   * "!" and its sting, and the radio saying who. A catch is not answered
   * here - `update` asks for one the first moment nothing is being read, as
   * it always has, so a fight never starts under a box.
   */
  private onPackEvent(event: PackEvent): void {
    if (event.kind === 'snagged') {
      // The tile it lost, heard as well as seen: a scuff on the corner.
      audioManager.play('hunterSnag');
      return;
    }
    if (event.kind === 'gave-up') {
      // Only a hunter that was after the player gives up, so this is always a getaway.
      this.packLost = { hunter: event.hunter, atMs: this.time.now };
      return;
    }
    if (event.kind === 'heard') {
      // It heard the fight and is on its way: the wireless says who, and the edges warn.
      this.packShouter = event.hunter;
      audioManager.play('hunterNear');
      return;
    }
    if (event.kind !== 'noticed') {
      return;
    }
    this.callOffTappedWalk();
    const id = event.hunter.id;
    this.packMarks.get(id)?.mark.destroy();
    const mark = this.add.graphics();
    this.paintSpottedMark(mark);
    this.mapObjects.push(mark);
    this.packMarks.set(id, { mark, atMs: this.time.now });
    audioManager.play('trainerSpotted');
    this.packShouter = event.hunter;
    this.hunterArrived = { atMs: this.time.now, returning: false };
    // The stands saw it first.
    this.standsCry('gasp');
    this.eyesDue = id;
  }

  /**
   * The enrage sends one hunter, once, from the same walk off wherever the
   * player stands (`HunterPack.enrage`): the arrival sting, the red edges and
   * the radio naming who - 'is back!' for a keeper beaten earlier. On a new
   * save's first raid it comes on to the screen instead, at the player's pace.
   */
  private sendHunterForEnrage(pack: HunterPack, world: PackWorld): void {
    const ways = this.extractionPointsForCurrentMap()
      .filter((point) => this.isExtractionOpen(point))
      .map((point) => point.position);
    const gently = this.runSession?.plan?.stagedChase === true;
    const sent = pack.enrage(world, ways, {
      sight: gently ? this.packSight() : undefined,
      promised: this.rivalAceShown ? 'blue' : undefined,
    });
    if (!sent) {
      return;
    }
    if (gently) {
      this.onPackEvent({ kind: 'noticed', hunter: sent.hunter });
    }
    this.callOffTappedWalk();
    this.packShouter = sent.hunter;
    this.hunterArrived = { atMs: this.time.now, returning: sent.back };
    audioManager.play('hunterArrival');
    this.standsCry('gasp');
  }

  /**
   * The world back from a fight. The hunter the player fought is settled by
   * how it ended - beaten is gone, fled from is thrown back behind them
   * (`findHunterBreakawayTile`, with this raid's exits) and blind for the
   * search window - and every other hunter that was after them heard it and
   * comes on (`afterFight`), never into touching distance.
   */
  private settlePackAfterFight(fromBattle: boolean): void {
    const pack = this.hunterPackHere();
    if (!pack) {
      return;
    }
    const outcome = this.hunterState;
    const engaged = pack.hunters.find((hunter) => hunter.id === pack.engagedId);
    pack.engagedId = null;
    if (this.runSession?.lastStand === 'fighting' && fromBattle) {
      this.runSession.lastStand = engaged && outcome.defeated ? 'won' : 'lost';
    }
    if (engaged && outcome.defeated) {
      pack.beaten(engaged);
      const session = this.runSession;
      // Beaten, not got away from: should they come back it is with a new team.
      delete session?.hunterTeams?.[engaged.rivalId];
      if (session && engaged.rivalId === session.chasedBy) {
        session.chaserBeaten = true;
      }
      // A new save's first raid has one hunter: once it is beaten the rest go
      // home, and the staged chase has nobody left to send (`HunterPack.standDown`).
      if (session?.plan?.stagedChase === true) {
        pack.standDown(engaged);
        session.stagedChaseCome = true;
      }
      if (fromBattle) {
        this.standsCry('roar');
      }
      this.dropBag(this.hunterBagOwner(engaged), this.currentMap.id, () => this.hunterBagTile(engaged.position));
    } else if (engaged && outcome.pendingBreakaway) {
      const ground = this.hunterBlocker();
      const fallback = findHunterBreakawayTile(
        engaged.position,
        this.currentTile,
        this.bounds,
        (tile) => {
          const other = pack.hunterAt(tile);
          return ground(tile) || (other !== undefined && other !== engaged);
        },
        HUNTER_BREAKAWAY_DISTANCE,
        this.facing,
        this.reachableExitPositions(),
      );
      pack.fledFrom(engaged, fallback, outcome.searchRemainingMs ?? HUNTER_SEARCH_MS);
    }
    // The pack is the record; the one hunter's state only carried the fight.
    this.hunterState = createHunterState();
    if (fromBattle) {
      pack.afterFight(this.packWorld(), engaged);
      // Any other fight is loud: the patch's keeper comes to look, and the grass round it hides nobody for a while.
      if (!engaged) {
        pack.heardFight(this.currentTile).forEach((event) => this.onPackEvent(event));
      }
    }
  }

  /** Caught by a hunter of the pack: its fight, its lines, its catch beat. */
  private catchByPack(pack: HunterPack, hunter: PackHunter): void {
    // Caught mid-stride it stands where it was: the step it had not finished is not taken.
    hunter.next = null;
    hunter.stepMs = 0;
    pack.engagedId = hunter.id;
    this.packShouter = hunter;
    const rival = hunterRival(hunter.rivalId);
    // Met as the catch begins, won or lost: from then on Oak's wireless knows their name and face.
    new SaveManager().recordHunterMet(rival.id);
    this.hunterState = {
      spawned: true,
      defeated: false,
      mapId: this.currentMap.id,
      position: { ...hunter.position },
    };
    const introLines = this.hunterBringsTheFight(rival);
    const sendsAce = this.warnsOfAceNow(rival);
    this.drawHunterPack();
    this.playCutscene(hunterCatchCutscene(hunter.id, hunter.position, this.currentTile, this.facing, introLines, sendsAce));
  }

  /**
   * The pack on screen: each hunter near enough to be seen, walking between
   * tiles at its own pace, shaking on the spot through a snag, with its "!"
   * up for a moment after it sees you (come in sight, until your first
   * step). Those further off are hidden, and a figure is made the first time
   * its hunter comes near.
   */
  private drawHunterPack(): void {
    const pack = this.hunterPackHere();
    // The catch beat owns its figure until the fight takes over.
    if (this.cutscene) {
      return;
    }
    if (!pack) {
      // A room's one hunter is drawn by the room, and wears the same "?".
      const at = this.isHunterOnCurrentMap() ? this.hunterState.position : undefined;
      this.drawSearchMark({ id: HUNTER_FIGURE_ID, mode: at && isHunterSearching(this.hunterState) ? 'stunned' : 'waiting' }, at ?? this.currentTile);
      return;
    }
    for (const hunter of pack.hunters) {
      const id = hunter.id;
      const near =
        isAbroad(hunter) &&
        Math.abs(hunter.position.x - this.currentTile.x) <= PACK_DRAW_RANGE &&
        Math.abs(hunter.position.y - this.currentTile.y) <= PACK_DRAW_RANGE;
      const hard = isHardHunter(hunter.rivalId);
      if (!near) {
        this.npcSprites.get(id)?.setVisible(false);
        this.packSearchMarks.get(id)?.setVisible(false);
        if (hard) {
          this.hardHunterRing?.setVisible(false);
        }
        if (id === this.aceAtHeel?.hunterId) {
          this.aceAtHeel.sprite.setVisible(false);
        }
        continue;
      }
      if (!this.npcSprites.has(id)) {
        this.createFigure(id, hunter.position, hunter.facing, 'hunter', hunterRival(hunter.rivalId).design);
      }
      const at = drawnAt(hunter);
      // Got away from, it looks about it for as long as it is lost.
      const facing = hunter.mode === 'stunned' ? this.lostFacing(hunter.facing) : hunter.facing;
      // A snag is a stumble: a pixel's shake on the spot, for the tile it costs.
      const shake = hunter.snagged && hunter.timerMs > 0 ? ((Math.floor(this.time.now / 50) % 2) * 2 - 1) / TILE_SIZE : 0;
      this.placeFigure(id, at.x + shake, at.y, facing, { striding: at.striding });
      if (hard) {
        this.drawHardHunterRing(at);
      }
      this.drawAceAtHeel(hunter);
      this.drawSearchMark(hunter, at);
      const marked = this.packMarks.get(id);
      if (marked) {
        const elapsed = this.time.now - marked.atMs;
        // Come in sight, its "!" stays up for as long as it stands waiting for your first step.
        if (elapsed >= PACK_MARK_MS && hunter.holdsTillYouMove !== true) {
          marked.mark.destroy();
          this.packMarks.delete(id);
        } else {
          marked.mark.setDepth(overTheTrees(at.y, 0.1));
          this.placeSpottedMark(marked.mark, at.x, at.y, elapsed);
        }
      }
    }
  }

  /**
   * BLUE's starter at his heels, from the moment the clock runs out
   * (`aceAtHeel.ts`). He keeps more than one patch of the vale, so it is with
   * the BLUE who came for the player, and stays with him.
   */
  private drawAceAtHeel(hunter: PackHunter): void {
    if (hunter.id === this.aceAtHeel?.hunterId) {
      this.aceAtHeel.draw(hunter);
      return;
    }
    const starter = this.runSession?.plan?.hunter?.rivalStarter;
    if (hunter.rivalId !== 'blue' || starter === undefined || !isFollowerSpecies(starter) || !this.pastTime() || !this.textures?.exists(followerTextureKey(starter))) {
      return;
    }
    if (!this.aceAtHeel && this.hunterPackHere()?.lead(this.currentTile) === hunter) {
      this.aceAtHeel = new AceAtHeel(this, starter, hunter, (tile) => !this.isBlocked(tile));
    }
  }

  /**
   * The ground GIOVANNI stands on, darkened and ringed in TEAM ROCKET's red,
   * pulsing slowly: the one hard hunter looks like nobody else on the map from
   * the moment he is on screen, before he is near (held still under reduced
   * motion). Drawn under the figures, on the marker band.
   */
  private drawHardHunterRing(at: { readonly x: number; readonly y: number }): void {
    if (!this.hardHunterRing) {
      this.hardHunterRing = this.add.graphics();
      this.mapObjects.push(this.hardHunterRing);
    }
    const ring = this.hardHunterRing;
    const pulse = prefersReducedMotion() ? 1 : 0.75 + 0.25 * Math.sin(this.time.now / 260);
    const cx = (at.x + 0.5) * TILE_SIZE;
    const cy = (at.y + 0.85) * TILE_SIZE;
    ring.clear();
    ring.fillStyle(0x16100f, 0.45 * pulse);
    ring.fillEllipse(cx, cy, TILE_SIZE * 1.5, TILE_SIZE * 0.7);
    ring.lineStyle(2, 0xd8261c, 0.9 * pulse);
    ring.strokeEllipse(cx, cy, TILE_SIZE * 1.5, TILE_SIZE * 0.7);
    ring.setVisible(true).setDepth(atRow(MARKER_BAND, at.y));
  }

  /** Which way a hunter that has lost the player is looking this moment: a quarter-turn at a time, and round again. */
  private lostFacing(from: Direction): Direction {
    const round: readonly Direction[] = ['up', 'right', 'down', 'left'];
    const turns = prefersReducedMotion() ? 0 : Math.floor(this.time.now / LOST_LOOK_MS);
    return round[(round.indexOf(from) + turns) % round.length];
  }

  /**
   * A "?" over a hunter while it stands where it lost the player, looking
   * about, or for as long as it is blind after the player got away from it in
   * a fight: the chase has broken, and it is the moment to be somewhere else.
   * Drawn the way the "!" is, in the same frame.
   */
  private drawSearchMark(hunter: Pick<PackHunter, 'id' | 'mode'>, at: { readonly x: number; readonly y: number }): void {
    let mark = this.packSearchMarks.get(hunter.id);
    if (hunter.mode !== 'search' && hunter.mode !== 'stunned') {
      mark?.setVisible(false);
      return;
    }
    if (!mark) {
      mark = this.add.graphics();
      this.paintSearchMark(mark);
      this.mapObjects.push(mark);
      this.packSearchMarks.set(hunter.id, mark);
    }
    mark.setVisible(true).setDepth(overTheTrees(at.y, 0.1));
    const sinceGotAway = this.gotAwayAtMs === null ? Number.POSITIVE_INFINITY : this.time.now - this.gotAwayAtMs;
    this.placeSpottedMark(mark, at.x, at.y, sinceGotAway);
    if (sinceGotAway < GETAWAY_SEEN_MS && hunter.mode === 'stunned') {
      // Thrown back six tiles, it may stand a row above the screen: at first
      // its "?" is held at the edge, so it is seen, and which way it is.
      const view = this.cameras.main.worldView;
      mark.setPosition(
        Math.min(Math.max(mark.x, view.left + 2), view.right - 13),
        Math.min(Math.max(mark.y, view.top + 2), view.bottom - 17),
      );
    }
  }

  /** The "!" bubble with a question in it, a pixel at a time. */
  private paintSearchMark(mark: Phaser.GameObjects.Graphics): void {
    const box = (color: number, x: number, y: number, w: number, h: number) =>
      mark.fillStyle(color, 1).fillRect(x, y, w, h);
    box(SPOTTED_INK, 0, 0, 11, 13);
    box(SPOTTED_CREAM, 1, 1, 9, 11);
    box(SPOTTED_INK, 4, 13, 3, 1);
    box(SPOTTED_CREAM, 5, 13, 1, 1);
    box(SPOTTED_INK, 5, 14, 1, 1);
    box(SEARCH_MARK, 3, 2, 5, 1);
    box(SEARCH_MARK, 2, 3, 2, 2);
    box(SEARCH_MARK, 7, 3, 2, 2);
    box(SEARCH_MARK, 6, 5, 2, 1);
    box(SEARCH_MARK, 5, 6, 2, 2);
    box(SEARCH_MARK, 5, 9, 2, 2);
  }

  /**
   * Whether a hunter met now brings their best team and their late lines: once
   * the clock has run out, but never on a new save's first raid
   * (`RunPlan.stagedChase`). There the enrage still sends the hunter, with the
   * one easy Pokemon the staged chase brings: left alone at 0:00, a newcomer's
   * very first raid was lost to BLUE's best team, a Lv 8 Squirtle against a Lv 5
   * Charmander (the distracted player, 10 Dec 2026 playtest). That one is his
   * starter all the same (`pastTime`), because he has said it comes.
   */
  private bestTeamOut(): boolean {
    return this.pastTime() && this.runSession?.plan?.stagedChase !== true;
  }

  /** Whether the raid clock has run out, which is when BLUE's starter comes (`createHunterTrainer`). */
  private pastTime(): boolean {
    return this.runSession?.manager.isEnraged === true;
  }

  /**
   * Who the hunter's team is matched against: the party - one of theirs for
   * each of yours still standing - except on a new save's first raid, at
   * 0:00 too (`bestTeamOut`), where it brings one, against the strongest. Two on the
   * first raid meant a tutorial that could take the bird it had just taught
   * the player to catch (the critic's second pass, 25 Nov 2026).
   */
  private hunterFaces(): readonly Pokemon[] {
    const party = this.party.pokemon;
    if (this.runSession?.plan?.stagedChase !== true) {
      return party;
    }
    const strongest = party.filter((pokemon) => pokemon.currentHp > 0).sort((one, other) => other.level - one.level)[0];
    return strongest ? [strongest] : party;
  }

  /**
   * The fight a hunter brings now. The first time this raid it is matched to
   * the party that can fight at this moment: one Pokemon for each of theirs
   * still standing, so a raid that lost two on the way meets fewer. Got away
   * from and met again, it is the same team, as hurt as it was left
   * (`run/hunterTeams.ts`), whoever is left to face it.
   */
  private hunterFight(rival: HunterRival): TrainerBattle {
    const session = this.runSession!;
    const pastTime = this.pastTime();
    const trainer = createHunterTrainer(
      session.manager.snapshot().elapsedMs,
      this.bestTeamOut(),
      { ...(session.plan?.hunter ?? DEFAULT_HUNTER_TUNING), rivalId: rival.id },
      this.hunterFaces(),
      pastTime,
    );
    const again = hunterTeamAgain(session.hunterTeams, rival.id, pastTime);
    return again ? { ...trainer, party: again } : trainer;
  }

  /** Caught: the fight is queued, their team is remembered from here on, and what they say as it starts comes back. */
  private hunterBringsTheFight(rival: HunterRival): readonly string[] {
    const session = this.runSession!;
    const pastTime = this.pastTime();
    const again = hunterTeamAgain(session.hunterTeams, rival.id, pastTime) !== null;
    const trainer = this.hunterFight(rival);
    session.hunterTeams = { ...session.hunterTeams, [rival.id]: { late: pastTime, party: trainer.party, gotAway: again } };
    const introLines = caughtLines(rival, pastTime, session.plan?.hunter?.rivalStarter, again, this.bestTeamOut());
    this.pendingTrainerBattle = { trainer, introLines, isHunter: true };
    return introLines;
  }

  /**
   * Hand something over, or fight (`world/handItOver.ts`): the thing they are
   * after is held up over the player's head, and one press decides it. False
   * when there is nothing to ask for, and the fight comes as it always has.
   */
  private askToHandOver(fight: () => void): boolean {
    const session = this.runSession;
    const pack = this.hunterPackHere();
    const hunter = pack?.hunters.find((each) => each.id === pack.engagedId);
    if (!session || !pack || !hunter || !asksFirst(session.plan?.guidedMission?.errandId, this.pastTime())) {
      return false;
    }
    const wanted = this.thingTheyWant();
    if (!wanted) {
      return false;
    }
    const hands = (tile: GridPosition, y: number): { readonly x: number; readonly y: number } => ({ x: tile.x * TILE_SIZE + TILE_SIZE / 2, y: tile.y * TILE_SIZE + y });
    // Over the player's head, and over the hunter's too where that is who stands there.
    const theirHead = hunter.position.x === this.currentTile.x && hunter.position.y < this.currentTile.y ? TILE_SIZE : 0;
    const over = hands(this.currentTile, 4 - HELD_OVER_HEAD - theirHead);
    const things = [{ itemId: wanted, quantity: 1 }];
    this.askedFor = HandedOver.of(this, things, hands(this.currentTile, TILE_SIZE - 2), hands(this.currentTile, 4), over, this.reducedMotion);
    this.promptBacksTo = HANDS_IT_OVER;
    this.promptAnswersFrom = this.time.now + HAND_OVER_ARMING_MS;
    this.trainerPrompt = new ChoicePrompt(this, {
      ...speechBox(this.scale),
      lines: [handOverQuestion(hunterRival(hunter.rivalId).name, findName(wanted, 1))],
      options: HAND_OVER_ANSWERS,
      selected: 0,
      clickArmingMs: HAND_OVER_ARMING_MS,
      onChoose: (index) => {
        this.trainerPrompt?.destroy();
        this.trainerPrompt = undefined;
        this.promptBacksTo = undefined;
        this.promptAnswersFrom = undefined;
        this.askedFor?.destroy();
        this.askedFor = null;
        if (index !== HANDS_IT_OVER || !this.bag.remove(wanted, 1)) {
          fight();
          return;
        }
        session.manager.registerHandedOver(wanted);
        // They stand for it to land in their hands, and then they are off.
        pack.engagedId = null;
        delete session.hunterTeams?.[hunter.rivalId];
        this.hunterState = createHunterState();
        pack.paidOff(hunter, this.packWorld());
        hunter.timerMs = ACROSS_MS + HANDED_OVER_BEAT_MS;
        recordAction(`Handed ${hunterRival(hunter.rivalId).name} the ${findName(wanted, 1)}`);
        // It is gone whatever happens to the page now.
        this.writeRaid();
        audioManager.play('bagDropped');
        this.askedFor = HandedOver.of(this, things, over, hands(hunter.position, 4), null, this.reducedMotion);
      },
    });
    return true;
  }

  /** The one thing in the pack a hunter would take, or null. */
  private thingTheyWant(): ItemId | null {
    const session = this.runSession!;
    const errands = new SaveManager().load()?.raidProgress?.errands;
    const kept = new Set<string>([
      ...(session.secureSlot.items ?? []).map(({ itemId }) => itemId),
      ...(session.plan?.contract ? contractCarryIn(session.plan.contract) : []).map(({ itemId }) => itemId),
      ...(session.plan?.guidedMission ? [session.plan.guidedMission.itemId] : []),
    ]);
    return whatTheyWant({
      items: this.bag.toJSON(),
      found: session.manager.snapshot().foundItems.map(({ itemId }) => itemId),
      keep: (itemId) => kept.has(itemId) || openErrandForItem(itemId, errands) !== undefined,
      hurt: this.party.pokemon.some((pokemon) => pokemon.currentHp < pokemon.maxHp),
    });
  }

  /** The thing held up while a hunter waits for it, and on its way into their hands. */
  private drawAskedFor(deltaMs: number): void {
    if (this.askedFor && !this.askedFor.update(deltaMs)) {
      this.askedFor = null;
    }
  }

  /** The one catch: the fight is queued, and the beat that hands it over plays. */
  private catchPlayer(hunter: GridPosition): void {
    // Whichever way the two of them met, the hunter has the player: a search
    // window left running would have it blind to someone it is already holding.
    this.hunterState = { ...this.hunterState, searchRemainingMs: 0 };
    new SaveManager().recordHunterMet(this.hunterRival().id);
    const introLines = this.hunterBringsTheFight(this.hunterRival());
    const sendsAce = this.warnsOfAceNow(this.hunterRival());
    this.playCutscene(
      hunterCatchCutscene(
        HUNTER_FIGURE_ID,
        hunter,
        this.currentTile,
        this.facing,
        introLines,
        sendsAce,
      ),
    );
  }

  /**
   * Whether this catch has BLUE say his starter comes at 0:00, marked
   * before the line is shown (`RaidCarriage.rivalAceShown`), and whether it is
   * the first time this raid - when its face flies off him to the clock as the
   * line closes, unless less motion was asked for, when it is simply there.
   */
  private warnsOfAceNow(rival: HunterRival): boolean {
    const first = !this.rivalAceShown;
    if (this.pastTime() && rival.id === 'blue') {
      // Met before there was room to see him come: it has been met, all the same.
      this.runSession!.rivalAceCame = true;
    }
    this.rivalAceShown ||= warnsOfAce(rival, this.pastTime(), this.runSession!.plan?.hunter?.rivalStarter);
    return first && this.rivalAceShown && !this.reducedMotion;
  }
}

/**
 * What stands in front of a barred exit's ride: the rubble it is buried under,
 * or the padlocked gate a key opens. Both are walls, so neither is drawn as a
 * ride waiting to be boarded - a ride would read as somewhere to stand and wait.
 */
function barrierIconKey(point: ExtractionPoint): string | undefined {
  if (isDugExit(point)) {
    return iconTextureKey(WORLD_ICONS.rubble);
  }
  if (point.requirement?.kind === 'key') {
    return iconTextureKey(WORLD_ICONS.lockedGate);
  }
  return undefined;
}

/** A cache's picture with its lid so. A bag spills where it lies and a mast has no lid, so those are always the one picture. */
function crateIcon(poi: WorldPoi, lid: CratePose['lid']): string {
  if (isBagId(poi.id)) {
    return WORLD_ICONS.trainerBag;
  }
  if (poi.effect === 'unlock-extraction') {
    return WORLD_ICONS.radioMast;
  }
  const crate = poi.locked ? LOCKED_CRATE_ICONS : SUPPLY_CACHE_ICONS;
  return crate[lid];
}

const SUPPLY_CACHE_ICONS = { shut: WORLD_ICONS.supplyCache, ajar: WORLD_ICONS.supplyCacheAjar, open: WORLD_ICONS.supplyCacheOpen } as const;
const LOCKED_CRATE_ICONS = { shut: WORLD_ICONS.lockedCrate, ajar: WORLD_ICONS.lockedCrateAjar, open: WORLD_ICONS.lockedCrateOpen } as const;

/** Where a crate is drawn: on its own tile, under whoever walks over it, or down it and in front of whoever is working it from there. */
const cratePlace = (poi: WorldPoi, inFront: boolean): { readonly y: number; readonly depth: number } => ({
  y: (poi.position.y + 0.5) * TILE_SIZE + (inFront ? CRATE_IN_FRONT_PX : 0),
  depth: inFront ? atRow(FIGURE_BAND, poi.position.y) + 0.0004 : atRow(MARKER_BAND, poi.position.y),
});

const isSameTile = (one: GridPosition, other: GridPosition): boolean => one.x === other.x && one.y === other.y;

/** The ground a thing on a tile stands on, in the map's pixels. */
const tileFoot = (at: GridPosition): Above => ({ x: (at.x + 0.5) * TILE_SIZE, y: (at.y + 1) * TILE_SIZE - 2, row: at.y });

const unionRect = (a: Rect, b: Rect): Rect => {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
};

/** The frame name the Strength boulder is cut as on the town sheet's texture. */
const BOULDER_FRAME = 'strength-boulder';
/** And Victory Road's floor switch and rock barrier, on the area sheet's. */
const SWITCH_UP_FRAME = 'floor-switch';
/** The way a spinning figure turns, a facing a tile, as FireRed's does. */
const SPIN_TURNS: readonly Direction[] = ['down', 'left', 'up', 'right'];
/** The Rocket Hideout's shutter, a frame a cell. */
const SHUTTER_FRAME = (dx: number, dy: number): string => `hideout-shutter-${dx}-${dy}`;
/** How long the lift's car shakes before its doors open on another floor, as FireRed's `AnimateElevator`. */
const LIFT_RIDE_MS = 900;
const BARRIER_TOP_FRAME = 'rock-barrier-top';
const BARRIER_FOOT_FRAME = 'rock-barrier-foot';
/** The Seagallop's frame on the town sheet, cut the first time a boat is drawn. */
const BOAT_FRAME = 'seagallop-boat';
/** How far the Seagallop's deck rises above the top of the tile it lies on. */
const BOAT_RIDE_Y = 4;
/** How far down its tile a punt's middle lies, which stands whoever is in it on its deck. */
const PUNT_DECK_Y = 12;

/**
 * What the result screen says about the contract, including the case the whole
 * cordon ledger exists for: every stop made and the wrong gate taken.
 */

function contractMarkerIcon(marker: ContractMarker): string {
  return marker.icon === 'supply-cache' ? WORLD_ICONS.supplyCache : marker.icon === 'oak-post' ? WORLD_ICONS.oakPost : WORLD_ICONS.fieldKit;
}

/**
 * The way to something, in full - EAST, NORTH-EAST - for a chip that names
 * where its thing is. Written E, a chip read "CATCH THE PIDGEY: E", and E is
 * the next tab on every menu, so it read as a key to press (the cynic's menu
 * teardown, 28 Nov 2026, row 13).
 */
function directionTo(from: GridPosition, to: GridPosition): string {
  const point = compassBearing(from, to);
  return point ? compassWord(point).toUpperCase() : 'HERE';
}

