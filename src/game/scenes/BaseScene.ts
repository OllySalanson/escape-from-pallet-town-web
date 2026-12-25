import { addKeyedLine, type KeyedLine } from '../ui/keyedLine';
import type { BarTeamMember } from '../ui/controlsBar';
import { honoursWorn, type HonourId } from '../look/gymHonours';
import Phaser from 'phaser';
import { thingLine } from '../base/thingLine';
import type { FeedbackDetail } from '../feedback/feedbackContext';
import {
  DIRECTION_DELTAS,
  nextTileFromDirection,
  planNextGridStep,
  type Direction,
  type GridBounds,
  type GridInputState,
  type GridPosition,
  type GridStepDecision,
} from '../movement/gridMovement';
import { KeyPresses } from '../input/KeyPresses';
import { PressedAgain } from '../input/pressedAgain';
import { PressLatch } from '../input/pressLatch';
import { STEP_DURATION_MS, advanceStepClock } from '../movement/stepClock';
import { activeSaveSlot, isPlaytestRun, PLAYTEST_RUN_DIVISOR } from '../dev/playtestMode';
import { countPlay } from '../analytics/playCounter';
import {
  CHARACTER_FEET_PIXEL_Y,
  CHARACTER_HEAD_PIXEL_Y,
  getIdleFrame,
  getWalkFrames,
} from '../playerFrames';
import {
  getWorldCharacterAppearance,
  NO_TINT,
  PLAYER_MARKER_DEPTH,
  PLAYER_MARKER_HEAD_LAYERS,
  SHARED_CHARACTER_TEXTURE,
  worldCharacterIdleFrame,
  type MarkerLayer,
} from '../world/characterPresentation';
import { getCharacterDesign, type CharacterDesignId } from '../world/characterDesigns';
import { CHEST_BEATS, CHEST_OPENS } from '../feel/chestOpens';
import { DOORS_OPEN } from '../feel/doorOpens';
import { BEDTIME } from '../feel/bedtime';
import { BedtimeView, FITS_ON_THE_BED } from '../base/bedtimeView';
import { BAG_COMES_HOME } from '../feel/bagComesHome';
import { TREE_LIGHTS } from '../feel/treeLights';
import { TreeLightsView } from '../base/treeLightsView';
import { BOOKCASE_GIVES } from '../feel/bookcaseGives';
import { BookcaseGives } from '../ui/BookcaseGives';
import { boardLook, CHART_PINNED, looksTowards, type BoardLook } from '../feel/chartPinned';
import { ChartPinned } from '../ui/ChartPinned';
import { TILE_SIZE, type TileLayer } from '../worldMap';
import { DialogBox } from '../ui/DialogBox';
import { WORLD_ICONS, iconTextureKey, itemIconName } from '../ui/icons';
import { THOUGHT_HEIGHT, THOUGHT_WIDTH, thoughtBubble } from '../ui/thoughtBubble';
import { audioManager } from '../audio/AudioManager';
import { nextBump } from '../audio/worldSounds';
import { SpentPresses } from '../world/spentPresses';
import { SaveManager, raidsDeployed, traderCounterFor, type RestoredGame } from '../save/SaveManager';
import { startNewGame } from '../save/newGame';
import { getStarterSpecies, STARTER_SPECIES, type StarterSpeciesId, type StashedPokemon } from '../stash';
import {
  ballAt,
  ballLookedAt,
  ballByAThumb,
  ballsLeftFor,
  ballTile,
  CHOOSING_ROOM,
  OAK_AT_THE_RAIL,
  OAK_BROUGHT_THEM_ROUND,
  OAK_THAT_CAN_WAIT,
  CHOOSING_HINT,
  OAK_DONT_GO,
  OAK_GO_ON,
  oakOpeningLines,
  receivedLine,
  rivalStarterFor,
  rivalTakesItLine,
  starterQuestion,
  oakNotYet,
} from '../base/starterTable';
import { PartnersAtTheRail, standsOnTheRail } from '../ui/PartnersAtTheRail';
import { TheOtherTwo } from '../ui/TheOtherTwo';
import { standsAt } from '../feel/partnerWaits';
import { roundTheirLegs, ZOOMIES, zoomiesWay } from '../feel/zoomies';
import { JOYS_BALL, ON_THE_MACHINE_MS, OPENS_MS } from '../feel/joysBall';
import { JOY_WAS_ROBBED } from '../feel/joyWasRobbed';
import { MEOWTH_HAS_YOUR_KEY, thiefsWay } from '../feel/meowthHasYourKey';
import { GOES_DOWN_MS, LINE_AFTER_MS, PARTNER_ARRIVES } from '../feel/partnerArrives';
import { PartnerArrival } from '../ui/PartnerArrival';
import { HANDED_OVER, HELD_OVER_HEAD, HELD_OVER_PARTNER, PUT_AWAY_MS } from '../feel/handedOver';
import { HAT_WORN, SUN_HAT } from '../feel/hatWorn';
import { CAME_BACK, headGoes } from '../feel/cameBack';
import { comesOutAt, HELD_HIGHER, heldUp, looksAt, NEW_FRIEND, turnsTo } from '../feel/newFriend';
import { FRIEND_MIDDLE_Y, NewFriend } from '../ui/NewFriend';
import { handsOut, looksBetween, standsBeside, TRADED_ACROSS } from '../feel/tradedAcross';
import { sendForColours, TradedAcross, walkingPicture, type Trader } from '../ui/TradedAcross';
import { HandedOver, type Stack } from '../ui/HandedOver';
import { JoysBall } from '../ui/JoysBall';
import { TalkingFigure } from '../ui/TalkingFigure';
import { ballMiddle, type Point } from '../base/partnerSendOut';
import {
  ERRANDS,
  FAVOUR_ANSWERS,
  declineErrand,
  errandLines,
  rewardLines,
  errandRecord,
  errandSpeakerName,
  errandToSay,
  giftUntoldLines,
  harbourGiver,
  oakRemindsOf,
  errandPlace,
  saidWhereItIs,
  waitsWhereYouFell,
  withErrandTold,
  handedOverLine,
  withErrandAsked,
  type AskedErrand,
  type Errand,
  type ErrandBeat,
  type ErrandGiver,
  type ErrandReward,
} from '../hub/errands';
import { lookKey, readLook } from '../look/look';
import { lookHeadDrop, lookTexture, lookWalkKey } from '../look/lookTexture';
import type { BoutiqueSceneData } from './BoutiqueScene';
import type { LibraryBookSceneData } from './LibraryBookScene';
import type { GameCornerSceneData } from './GameCornerScene';
import type { DojoChoice, DojoCounterSceneData } from './DojoCounterScene';
import { dojoBag, dojoParty } from '../arena/boutRules';
import { DOJO_RECEPTIONIST } from '../arena/dojoCounter';
import { dojoFoe, foeTrainer, settlementLine } from '../arena/classes';
import { classOf, shownClass } from '../arena/dojoRecord';
import { readDojoRun, runBout, stampRun, type DojoRun, type DojoRunMode } from '../arena/arenaRuns';
import { dojoYieldStake, hallYieldStake } from '../arena/yieldStake';
import { timeBoardLines } from '../minigames/gameCornerTalk';
import {
  HOME_KEY_LETTERS,
  RAID_KEY_LETTERS,
  ARENA_KEY_LETTERS,
  TELESCOPE_KEY_LETTERS,
  ROOM_KEY_LETTERS,
  MUTE_KEY,
  POKEDEX_KEY,
  coinKeyHint,
  houseKeyHintLine,
  yardKeyHintLine,
  YARD_KEY_WORDS,
  yardKeysInUse,
  type LearnableKeyId,
  type YardKeyId,
} from '../input/keyBindings';
import { WorldLabel, type WorldLabelTone } from '../ui/WorldLabel';
import { captionBoundsOverRoom, placeCaptions, placeDialog, seatedOver, type CaptionSurroundings, type Rect } from '../ui/labelPlacement';
import { advanceLookMs, isLooking } from '../ui/captionReveal';
import { LookAnswer } from '../ui/lookAnswer';
import { GAME_FONT } from '../ui/gameFont';
import { WINDOW_PAPER, WINDOW_INK, drawPixelWindow } from '../ui/pixelWindow';
import { UI } from '../ui/uiPalette';
import { viewportSize } from '../display/viewport';
import { HINT_MARGIN, HINT_PADDING_X, HINT_PADDING_Y } from '../ui/hintLine';
import { CHIP_FONT_SIZE } from '../ui/screenType';
import { speechBox, speechGround } from '../ui/speechBox';
import {
  CANOPY_BAND,
  CAPTION_BAND,
  FIGURES_OVER_THE_CLOUD,
  FIGURE_BAND,
  HARBOUR_CLOUD_DEPTH,
  MARKER_BAND,
  TERRAIN_DEPTH,
  atRow,
} from '../world/depths';
import type { TileSource } from '../world/tileset/catalogue';
import { brimRuns, type MapLayers } from '../world/tiles';
import { ARENA_RUNNER, BASE_PLACE_NAME, BASE_SIGNS, BASE_SPAWN, COIN_TELESCOPE, HOME_SIGN, MOORED_ROWING_BOATS, NOTICE_BOARD, SQUARE_MAP, getBaseMapFor, squareMapLines } from '../base/baseMap';
import { noticeFor } from '../base/harbourNotices';
import { dayNumber, rumourFrom, type RumourSource } from '../world/rumours';
import { amberWeeps, fossilAwake, fossilMachineLines, fossilsForTheMachine } from '../hub/fossils';
import { TRADER_ID, traderLines, type TradeMade } from '../hub/trades';
import {
  BEACH_BOTTLE,
  BOTTLE_FOUND_LINES,
  bottleOnTheBeach,
  CHART_ROOM_ARRIVAL_LINES,
  chartBoardLines,
  chartWhole,
  CHEST_CONTENTS,
  CHEST_POKEMON,
  chestOpenedLines,
  huntStage,
  MARLOW,
  marlowLibraryLines,
  marlowRoomLines,
  NO_TREASURE_HUNT,
  piecesToPin,
  PIN_QUESTION,
  pinnedLines,
  wholeChartLines,
  PLAYTEST_PIECES_LINE,
  type TreasureHunt,
} from '../treasure/treasureMap';
import { chartLeads } from '../treasure/chartTable';
import { courseOnBoard, loosePiece } from '../treasure/chartWall';
import { BASE_TILESET, type BasePropName } from '../base/baseTileset';
import { BASE_DOORS, BATTLE_ARENA_LOT, HOUSE_DOOR_ID, doorAt, doorFace, doorNamed, doorstep, isHouseDoor, type BaseDoor, type BaseScreen } from '../base/doors';
import type { SceneDescription } from '../dev/testDescribe';
import { describeBag, describeTeam, inView, tileOf, viewTiles } from '../dev/describeParts';
import { doorStatusLine } from '../base/doorStatus';
import { mapTooltipsOn } from '../settings/mapTooltips';
import { GYM_GUIDE_REEL_QUESTION, gymGuideHonourNews, gymGuideLines, gymGuideWatches, raidToWelcome } from '../base/gymGuide';
import { ARENA_INTRO_ENDS_ON, ARENA_INTRO_SHOWN, arenaIntroViewing } from '../cutscene/arenaIntro';
import { BASE_SHEET_SOURCE } from '../base/baseSheet';
import { BASE_PIECES } from '../base/generated/basePieces';
import {
  HOME_BED_AT,
  FESTIVE_TREE_SPOT,
  BASE_ROOMS,
  buildRoom,
  ARENA_STATION_NAMES,
  CHART_WALL,
  END_BOOKCASE,
  LIBRARY_CHART_STAIR,
  homeFloorPlans,
  SEA_CHEST_AT,
  oakWaitsAtTheRail,
  roomNamed,
  servesFrom,
  stairArrival,
  stairAt,
  flightAt,
  type BaseRoom,
  ERRAND_DISPLAY,
  type BuiltRoom,
  type RoomPerson,
  type RoomSprite,
  type RoomThing,
} from '../base/rooms';
import { fixtureAt, fixtureTiles, standingFixtures, type BaseFixture } from '../base/fixtures';
import { placedAt, placedLine, placingCaption, placingHint, STANDS_BY_ITSELF_MS, standToSee, startPlacing, stepPlacing, type Placing, type PlacingAsk } from '../base/fixturePlacing';
import { drawFixture, fixtureArt } from '../ui/fixturePicture';
import { COURSE_GATE_FRONT, HARBOUR_LANDMARKS, landmarkFaced, landmarkHint, OUTDOOR_GAME_LANDMARKS, type OutdoorGameId } from '../base/landmarks';
import { BagComesHomeView } from '../base/bagComesHomeView';
import { BAY_SHADOW_BANK } from '../base/bayShadow';
import { BayShadowView } from '../base/bayShadowView';
import { BELT_BANK, BELT_HOOK, beltIsHome } from '../base/championBelt';
import { IVYS_SCARECROW_BANK } from '../base/ivysScarecrow';
import { IvysScarecrowView } from '../base/ivysScarecrowView';
import { PLANET_SCARECROWS_TEXTURE } from '../world/planetScarecrows';
import { PLANET_TUG_CELL, PLANET_TUG_TEXTURE } from '../world/planetTug';
import { HarbourLifeFigures } from '../base/harbourLifeFigures';
import { HomeGardenFigures } from '../base/homeGardenFigures';
import { FOLLOWER_ART } from '../base/generated/followerArt';
import { GLINT_OVER, PEN_GLINT_PLACE, ShinyGlints, glintHeadStart } from '../base/shinyGlint';
import { gardenLines, gardenPokemon, gardenQuestion } from '../base/homeGarden';
import {
  COURSE_KEEPER_ID,
  HARBOUR_PEOPLE,
  harbourBeatTiles,
  harbourLifeAt,
  wardenLines,
  READER_ID,
  readerLines,
  PORTER_ID,
  porterHasNews,
  porterLines,
  type HarbourFigure,
  type HarbourPerson,
  TRADER_POSITION,
} from '../base/harbourLife';
import { HARBOUR_PLACES, harbourPlaceAt } from '../base/harbourPlaces';
import { PlaceNameSign } from '../base/placeNameSign';
import { FloatingBoats } from '../base/floatingBoats';
import { anglerLines, harbourBite, harbourTable, openWater, reeledInLines, type HarbourBite } from '../base/harbourFishing';
import { sawThemGoOver, spyglassLines } from '../base/spyglass';
import { seagallopLines } from '../base/seagallopLog';
import { paintFloat } from '../world/fishingFloat';
import { TheCast } from '../ui/TheCast';
import { ReeledIn } from '../ui/ReeledIn';
import { comesDown, THE_CAST } from '../feel/theCast';
import { REELED_IN } from '../feel/reeledIn';
import { ALL_SPECIES, getSpeciesById } from '../pokemon/species';
import { wearOf } from '../pokemon/wear';
import {
  NOT_EVEN_A_NIBBLE,
  ON_THE_HOOK,
  bestRod,
  castDurationMs,
  dotsShown,
  planCast,
  type CastPlan,
} from '../world/fishing';
import { HarbourNight, WASH_DEPTH } from '../base/harbourNight';
import { BOLTHOLE_CHIMNEY, ChimneySmoke, hearthLit } from '../base/chimneySmoke';
import { byTheWayOut, partnerBed, pathToBed, pathToHeel } from '../base/partnerBed';
import { harbourWash, lightsAreOn } from '../base/harbourLight';
import {
  CLOUD_BANK_COUNT,
  CLOUD_BANKS,
  cloudBankIndex,
  cloudBankIndexAt,
  cloudBanksEarned,
  cloudBanksLifted,
  figuresOverTheCloud,
  hasLifted,
  isUnderCloud,
  type FigureAtTheCloud,
  whereToSeeIt,
  type TileRect,
} from '../base/harbourCloud';
import { HarbourCloudView, type StandingInTheSpill } from '../base/harbourCloudView';
import { paintCloudLying, standingArt } from '../base/harbourCloudPaint';
import { BANK_MISSIONS, GUIDED_MISSIONS, beforeTheKeeper, keeperAtTheShore, keeperHasAWord, missionAskedFor, missionOfBank, missionTitle, missionWantedBy, withJoysMission, withMissionsGiven, type BankMission } from '../base/bankMissions';
import { CAUGHT_IN_THE_HALL_STEPS, WALKS_PAST_STEPS, comesIntoSight, isFreeRoam, mayGoOut, whatComesFirst, whoComesBeforeThePit } from '../base/firstChapter';
import { bossFilmOwed, missionsDone, posterOn, postersAreUp, type WantedPoster } from '../base/wantedPosters';
import { WantedPostersView } from '../base/wantedPostersView';
import { MISSION_STAMP_SHAKE_MS, MISSION_STAMP_SHAKE_PX, MissionStamp, STAMP_LEAST_MS, STAMP_WIND_UP_MS, type StampedMission } from '../base/missionStamp';
import { BoltholeDoor } from '../base/boltholeDoor';
import { NamePlate, plateOver } from '../base/namePlate';
import { plateOnStage, plateView } from '../base/plateView';
import { blueReadsTheRaid, oakSeesTheChase, pitPlaysTheRaidBack } from '../base/replayReading';
import { MEET_HOP_MS, besideYouAtTheRail, whoMeetsYouAtTheRail } from '../base/railMeeting';
import { closestZoom, closeUpFrame, closeUpView, COMES_IN_MS, type CloseUp, type CloseView } from '../base/closeUp';
import { JOY_STEP_MS, OAK_WANTS_A_PIDGEY, joysWords, outOfTheCloseUp, type PidgeyFlight } from '../base/pidgeyFindsJoy';
import { JoyWasRobbedView } from '../base/joyWasRobbedView';
import { MeowthHasYourKeyView } from '../base/meowthHasYourKeyView';
import { PidgeyFindsJoyView } from '../base/pidgeyFindsJoyView';
import { ZoomiesView } from '../base/zoomiesView';
import { oneBall } from '../base/pidgeyFigure';
import { PIDGEY_DEX, PIDGEY_MISSION, isPidgeyRaid, pidgeyStep } from '../hub/pidgeyMission';
import {
  ESCORT_RUN_MS,
  escortPaceMs,
  ESCORT_STEP_MS,
  JOY_HOME,
  BROCK_HOME,
  brockComeAndSee,
  OAK_DESIGN,
  OAK_COME_AND_FIND_ME,
  OAK_SENDS_YOU_IN,
  OAK_SHOWS_THE_KEY,
  OAK_TO_THE_DOOR,
  joyComeWithMe,
  joyHasHerBag,
  joyHealed,
  joySeesToIt,
  joyTakesThemForTheMachine,
  joyWelcomesYouBack,
  oakAtJoysDoor,
  oakAtTheRail,
  oakComeAndSee,
  oakSendsYouToJoy,
  oakShortTourDue,
  oakTakesYou,
  oakTakesYouOn,
  oakTakesYouToTheCenter,
  oakTourDue,
  oakGoodbye,
  saidBy,
  oakStandsAside,
  leadWay,
  planEscort,
  type EscortPlan,
  straightestPath,
} from '../base/oakEscort';
import { ScriptedWalker } from '../base/scriptedWalker';
import {
  BAG_DOWN_MS,
  BAG_ON_THE_COUNTER,
  BAG_TO_JOY_MS,
  BALL_SET_DOWN_MS,
  BEFORE_JOY,
  MACHINE_CHIMES,
  MACHINE_CHIME_MS,
  MACHINE_DONE_MS,
  TOGETHER_AGAIN_MS,
  MACHINE_FLASH_MS,
  MACHINE_SLOTS,
  ON_ITS_LIGHT,
  ballsOnTheMachine,
  machineBallTexture,
} from '../base/joysCounter';
import { REPLAY_MS } from '../world/raidMemory';
import { facingToward } from '../world/guards';
import { HarbourBird } from '../base/harbourBird';
import { isDawn, windowLight } from '../base/homeClock';
import { dreamtHunter, partnerRug, WAKING_WORDS } from '../base/homeLines';
import { TILE_ANIMATIONS_BY_TILE, animatedTileAt } from '../world/tileAnimation';
import type { Material } from '../world/tileset/materials';
import {
  CABINET_UNITS,
  EMPTY_CABINET_LINE,
  ODDITY_ART,
  ODDITY_HEIGHT,
  ODDITY_INK,
  cratesLine,
  firstOddityAt,
  nextOddity,
  unitTiles,
  type PlacedOddity,
} from '../base/cabinet';
import { oddityLabel } from '../hub/traderCabinet';
import { wallMapPoster } from '../base/wallMap';
import { fitPicture, type PaintedPicture } from '../world/minimap';
import { mapPictureSize } from '../hub/dropIn';
import {
  followerTextureKey,
  isFollowerSpecies,
  PARTNER_FEET_PIXEL_Y,
  PARTNER_FRAME,
  partnerFrame,
  PARTNER_THROUGH_THE_DOOR_MS,
  arrivalPlace,
  throughTheDoorPlace,
  directionBetween,
  isPartnerSpecies,
  sameTile,
  partnerOf,
  partnerReaction,
  type PartnerEmote,
  type PartnerPlace,
  type PartnerSpeciesId,
} from '../base/partner';
import {
  BUBBLE_HEIGHT,
  BUBBLE_WIDTH,
  HEALS_MS,
  PARTNER_VEILED_ALPHA,
  PartnerFigure,
  drawEmoteBubble,
  type PartnerHost,
  PARTNER_GLINT_DROP,
} from '../base/partnerFigure';
import { WAVE_SHOWN_MS } from '../harbour/harbourLink';
import { DAY_CARE_KEEPER, DAY_CARE_PEN, FEED_SACK_FOOT, FEED_SACK_FRAME, FEED_SACK_STANDS, PEN_HOME, PEN_RESIDENTS, backToTheSack, munching, nextPenTile } from '../base/dayCarePen';
import {
  checkOnLines,
  DAY_CARE_OFFER_LINES,
  dayCareTurnedAway,
  dayCareReport,
  dayCareStatusLine,
  leftLines,
  NOT_TAKEN_BACK_LINE,
  raidsCompleted,
  takeBackQuestion,
  takenBackReport,
  takenElsewhereLine,
} from '../hub/dayCare';
import { POKEMON_ICON_FRAME_MS } from '../world/pokemonFigures';
import type { ConsoleSceneData } from './ConsoleScene';
import type { HubSceneData } from './HubScene';
import type { ArenaIntroSceneData } from './ArenaIntroScene';
import { ARENA_DARK_BELOW, ARENA_DOOR_STEP, ARENA_FRIEND_BOARD, ARENA_MAT, ARENA_MAT_REACH, ARENA_STATIONS, ARENA_TELESCOPES, DOOR_OPENING, PIT_RIM, STATION_PLATE_RISE, acrossOval, arenaStationAt, arenaTelescopeAt, isOuterWall, isTunnel, railBeside, type ArenaStationId } from '../base/arenaHall';
import { PEEK_AFTER_MS, PEEK_FIGURE_LEAN, drawnLean, hallFrame, hallViewAt, heldHallView, peekDepth, peekWay, withinReach, type HallView } from '../base/hallCamera';
import { OPENING_MS, openingFrame, opensWithAFirstLook, type OpeningRest } from '../base/hallOpening';
import { cloudPassLanded, cloudPassUp } from '../ui/cloudPass';
import { colosseumCrowdLayer, crowdShare, crowdTakesTheView, lapLine, moodAsTheyGo, moodOnTheRail, standsBehind, type CrowdMood } from '../base/arenaCrowd';
import { RAID_ARENA_CROWD_SHEET } from '../base/raidArenaSheet';
import { doorsBar, doorsWelcome } from '../base/arenaDoors';
import { ArenaDoorsView } from '../base/arenaDoorsView';
import { AtTheEdge, type EdgePresses } from '../base/atTheEdge';
import { STANDS_MS } from '../base/overTheShoulder';
import { GATEWAY, beforeTheGate, isGateTile, onTheGate } from '../base/railGate';
import { RailGateView } from '../base/railGateView';
import {
  RIVAL_TILE,
  boutBag,
  boutParty,
  boutTrainer,
  ladderLine,
  rivalGreeting,
  rivalUp,
  BOUT_QUESTION,
  nearTheRival,
} from '../base/arenaBouts';
import {
  nobodyToSparLine,
  practiceLeaders,
  practiceTrainer,
  PRACTICE_QUESTION,
  type PracticeLeader,
} from '../base/gymPractice';
import { gymOf, MISTY_BOSS_ID, type ValeGym } from '../world/valeQuarters';
import { openedDoors } from '../world/gates';
import type { BoutRecord } from '../base/boutLadder';
import type { BattleSceneData } from './BattleScene';
import { PokemonParty } from '../pokemon';
import type { DeploymentFlow } from '../hub/deploymentFlow';
import { hunterRival, type OrdinaryHunterRival, type OrdinaryRivalId } from '../world/hunters';
import { rescueBoard } from '../base/rescueShown';
import { roomPeopleSeen } from '../base/roomPeople';
import { CURRENCY_ITEM_ID as TRADER_CURRENCY_ITEM_ID, getItemById, isFoundOnly, isPack, type ItemId, type PackItemId } from '../items/items';
import { FALLBACK_PACK_ID, STARTING_PACK_ID, bestPackIn, packSquares } from '../items/packs';
import { COIN_EVERY_MS, COIN_HINT_AFTER_MS, COIN_PLINK_MS, COIN_PRICE, GIFT_FLIGHT_MS, PIT_GIFT_TILE, giftAt, giftLines, giftWaiting, type PitGift } from '../base/pitCoins';
import { ArenaView } from '../base/arenaView';
import { SLIDE_AFTER_MS, slideRound } from '../base/arenaWalk';
import { ValeOverviewView } from '../base/valeOverviewView';
import { SeaTelescopeView } from '../base/seaTelescopeView';
import { landingJumpedFrom, landingToOpenOn, type LastLanding } from '../base/edgeShown';
import { everyGymBeatenDue, everyGymBeatenLines, valeBadges } from '../base/everyGymBeaten';
import { CheerView, everyGymBeatenShow, harbourAwakeShow, type CheerShow } from '../base/cheerView';
import { endingDue, endingSeen, harbourAwakeDue, OAK_AT_THE_END, THINGS_UP } from '../base/harbourAwake';
import { PIKACHU_ZOOM, heldClearOfHim, stepsBack, wayToThem } from '../base/pikachuHome';
import { PikachuHomeView } from '../base/pikachuHomeView';
import { firstGymDue, GYM_TELESCOPE, gymOnTheGlass, OAK_TO_THE_TELESCOPE, OAK_WAITS_IN_THE_HALL } from '../base/firstGym';
import { vaultOf } from '../hub/nextStep';
import { seaHourAt, turnBehind } from '../base/seaTelescope';
import { DockView } from '../moments/dockView';
import { SITS_AFTER_MS, atTheEndOfThePier } from '../moments/theDock';
import { wayInCards } from '../base/wayInCard';
import { isNightRaid } from '../world/nightRaids';
import { ArenaFurniture } from '../base/arenaFurniture';
import { MAX_RUN_PARTY, RIM_REFUSED_TITLE } from '../hub/deploymentFlow';
import { NO_AIM } from '../hub/raidAim';
import { RaidOutlook } from '../hub/raidOutlook';
import { benchToKeep, flowForGame, heldRoomMapId, offeredInsertions, teamOnTheBar, type ArenaKit } from '../base/arenaKit';
import { ArenaDiveView } from '../base/arenaDiveView';
import { ArenaPortalView, PORTAL_SIGN_DEPTH } from '../base/arenaPortalView';
import { PORTAL_OPEN_MS, portalShapeFor, REPLAY_ZOOM_MS } from '../base/arenaPortal';
import { RunnerWayMarks, type ScreenRect, YardWayMark } from '../base/wayMark';
import { flashScreen } from '../ui/screenFlash';
import { BREATH_LISTENS_AFTER_MS, betOf, breathTimes, railStamps, wordsUpAt, type AtRisk, type BreathTimes, type RailBet, type StakeThing } from '../base/heldBreath';
import { STANDS_HEIGHT, STANDS_ORIGIN, STANDS_WIDTH } from '../base/arenaStands';
import { ARENA_RIM, RUNNER_AT_THE_RAIL, fenceBeside, isAtRim, landingBelow, rimTileOver, type RimLanding } from '../base/arenaRim';
import { missionToRemindOf, whatOakOwes, whereHeGoesOnTo } from '../base/comingBack';
import { joyForTheFaintedPartner, type JoyFor } from '../base/faintedPartner';
import { whereContinueOpens } from '../base/continueAtTheRail';
import { atTheBallTaken, rivalStillToGoIn } from '../base/rivalGoesFirst';
import {
  FOG_APPROACH_MS,
  FOG_LIFT_LEAST_GAIN,
  FOG_LIFT_STEPS,
  steered,
  FOG_STEP_MS,
  SHARE_SAID_FROM_MISSION,
  FOG_HOLD_MS,
  VALE_OPEN_HOLD_MS,
  VALE_OPEN_STEP_MS,
  VALE_OPEN_STEPS,
  FALL_MS,
  JUMP_MS,
  TURN_BACK_MS,
  HOP_MS,
  facingTowards,
  jumpPose,
} from '../base/arenaDive';
import { wallMapPicture } from '../base/wallMap';
import { landingPlace, requireInsertion, runInsertion, type RunInsertionId } from '../run/runGeneration';
import type { ArenaPanel } from './HubScene';
import { nextPendingMoveOffer } from '../hub/pendingMoves';
import type { WorldSceneData } from './WorldScene';
import { getWorldMap, worldMapName, type WorldMapId } from '../worldMap';
import { MapScreen, chartOfMap } from '../ui/MapScreen';
import { homeChartMap, knownOnChart } from '../world/chartKnown';
import { chartTileOf } from '../world/chart';
import { pursesOn } from '../world/purses';
import { FIRST_WORDS, hasHeard, heldLandingNews, mapsMovedNews, namedLines, spokenLines, type FirstWordsId } from '../hub/firstWords';
import { firstJumpPlates, isFirstRaid, kitWords, showsTheWayToTheArena, yardWayMarkDoor } from '../hub/firstRaid';
import { benchOffer, benchOfferAnswers } from '../hub/benchOffer';
import { centerOffer, healedLine, NOT_HEALED_LINE } from '../hub/centerCounter';
import { brockFromTheMat } from '../hub/workshopTalk';
import { BROCKS_FIRST, WORKSHOP_UPGRADES } from '../hub/workshop';
import { bayArea } from '../base/chalk';
import { BEFORE_BROCK, BrocksShow, planBrocksShow } from '../base/brocksShow';
import { keeperGreeting, OAK_POKEDEX_QUESTION } from '../hub/keeperGreetings';
import {
  billQuote,
  DEAL_NOT_SAVED_LINE,
  dealtLine,
  NOT_DEALT_LINE,
  SEE_THE_LIST_QUESTION,
  type BillGood,
} from '../hub/billTalk';
import { roomPosterPicture } from '../base/roomPosters';
import { billIsOpen, goodsOnShelves } from '../base/billGoods';
import type { GoodShown } from '../base/billShown';
import { inTheBag, packWhatWasBought } from '../base/boughtIntoBag';
import { RELEASE_ARMING_MS } from '../ui/spatialFocus';
import { dueMilestone, milestoneWords, pokedexLookLines, pokedexOwned } from '../hub/pokedex';
import { oakBeforeHisBoard, surveyOakGives } from '../base/labBoard';
import { corkBoard } from '../base/corkBoard';
import { openCorkBoard } from '../ui/CorkBoardOverlay';
import { friendRoom, friendRoomsOffered, raidName, type ReadyLook } from '../raidRoom/friendRoom';
import { roomRefused } from '../raidRoom/roomRefused';
import { backAtTheLab, backInTheRoom } from '../raidRoom/backInRoom';
import { abandonedRaidLines, awayOnRaid, boutHeartbeat, raidHeartbeat } from '../run/raidInFlight';
import { retryUnsavedEnding, settleAtBase } from '../run/unsavedEnding';
import { takenUpStart, takeUpRaid } from '../run/raidResume';
import { unreadResult } from '../run/resultKept';
import { ABANDONED_BOUT_LINE, newBoutId, type BoutUnderWay } from '../arena/boutUnderWay';
import { homeLayoutOf, isHomeRoom, ownedFurniture, standWhatCameHome, type Placement } from '../home/arrangement';
import { STORAGE_CHEST_SHEET } from '../home/furniture';
import { DecorateMode, type DecorateHost } from '../base/decorateMode';
import { givenUpPlayerName, loadPlayerName } from '../console/playerName';
import { houseTitle } from '../home/houseName';
import { openNamePlate } from '../ui/NamePlateOverlay';
import { openNameScreen, type NameScreenEnd } from '../ui/PlayerNameOverlay';
import { nameMayBeAsked } from '../names/nameDue';
import { nameService } from '../names/nameService';
import { harbour, harbourHouses, type HarbourWhere } from '../harbour/harbour';
import { HouseVisitWatch } from '../harbour/houseVisit';
import type { HarbourHouse, KnockAtTheDoor } from '../harbour/houseService';
import { houseSnapshot, readHouseSnapshot } from '../home/houseSnapshot';
import {
  KNOCK_SIGN_LINE,
  LET_IN,
  NOT_NOW,
  knockGoneLine,
  knockQuestion,
  SEE_OUT,
  seenOutLine,
  visitEndedLine,
  visitorQuestion,
  notYoursLine,
  notYoursToMoveLine,
  visitWelcomeLines,
  visitorThingName,
} from '../home/knocking';
import { openKnockScreen, type LetIn } from '../ui/KnockOverlay';
import { feedbackTabOverGame } from '../feedback/feedbackTabCover';
import { ChoicePrompt, lastPromptAnswer, type ChoicePicture, type ChoicePromptOptions } from '../ui/ChoicePrompt';
import { drawKitPlates } from '../ui/kitPlates';
import { openChestMoment } from '../ui/ChestMoment';
import { CameBack } from '../ui/CameBack';
import { openFossilMoment } from '../ui/FossilMoment';
import { openDayCare } from '../ui/DayCarePage';
import { openTrader } from '../ui/TraderPage';
import { openFavourRoom } from '../ui/FavourRoomOverlay';
import { openFriendRoom } from '../ui/FriendRoomPage';
import { heelTexture } from '../base/heelTexture';
import { groundTileRound } from '../ui/groundTile';
import type { RoomPlace } from '../ui/roomFigures';
import {
  PLAYTEST_BOARD_NAME,
  PLAYTEST_BOARD_NOTE,
  PLAYTEST_BOARD_TILE,
  placeLanding,
  practiceSpot,
  type PlaytestBoardAction,
} from '../dev/playtestBoard';
import { openPlaytestBoard } from '../dev/PlaytestBoardOverlay';
import { playtestHour, setPlaytestHour } from '../dev/playtestClock';
import { PLAYTEST_GAMES, practiceToLoseBench, withNewDay } from '../dev/playtestKit';
import type { ThingsSceneData } from './ThingsScene';
import type { RescueSceneData } from './RescueScene';
import type { WorkshopSceneData } from './WorkshopScene';
import type { BillSceneData } from './BillScene';
import type { TeamSceneData } from './TeamScene';
import type { PokedexSceneData } from './PokedexScene';
import { PanelLean } from '../ui/sidePanel';
import { ROOM_MARGIN, WIDE_ROOM_MARGIN, harbourZoom, placeSpan, roomDown } from '../base/harbourZoom';
import { isInTheStreet, streetUnder } from '../base/streetOutside';
import { StreetOutsideView } from '../base/streetOutsideView';
import { ScreenCamera, screenRectOnWorld, viewCorner, worldRectOnScreen, type ZoomRect } from '../display/screenCamera';
import { favourEntries } from '../hub/favourList';
import { housePlace, SHARED_HARBOUR_ROOMS, type HarbourPlace } from '../harbour/harbourProtocol';
import { HarbourFigures } from '../base/harbourFigures';
import { OWN_SPEAKER, harbourTalk } from '../base/harbourTalk';
import { SpeechBubble, overlaps, type BubbleBox } from '../base/speechBubble';
import { WalkingTale } from '../base/arenaTale';
import { HARBOUR_PHRASES, type HarbourPhraseId } from '../harbour/harbourPhrases';
import { asExtra, letterShortcut, shortcutsInHint, withMoment, type TouchShortcut } from '../input/touchShortcuts';
import { sourceText } from '../input/touchWords';
import { TapRun } from '../input/tapRun';
import { touchPlay } from '../input/touchPlay';
import { planGroundWalk } from '../world/tapWalk';
import { WalkMarker } from '../world/walkMarker';
import { OpeningDoors } from '../ui/OpeningDoors';
import { PhrasePicker } from '../ui/PhrasePicker';
import { harbourRegulars, regularsClock, type RegularsWatcher } from '../base/harbourRegulars';
import { filmsAreShown, requestedTestMode } from '../dev/testMode';
import { THINGS_TAKEN } from '../base/planetHeist';
import { COMES_BACK_FROM, FILM_ARMING_MS, type FilmEnd } from '../film/film';
import { filmIsReady } from '../film/filmSheets';
import { FILMS, type FilmId, type FilmTold } from '../film/films';
import type { FilmSceneData } from './FilmScene';
import type { MenuOverlay } from '../ui/MenuOverlay';
import { furnitureDepth, furnitureImage, furnitureRect } from '../base/furnitureArt';

/**
 * THE HARBOUR: the base, walked rather than chosen off a list - and the four
 * rooms inside its buildings.
 *
 * Everything the four base screens do is untouched - they are `HubScene`
 * exactly as they were. What this scene replaces is the lobby that used to sit
 * in front of them: instead of four cards on one page, the player stands in
 * their own base, walks through a door and finds the keeper inside. The reason
 * is not navigation. It is that a base you can see is a base that can *fill
 * up*: every rung of Brock's ladder stands somewhere in the yard
 * (`base/fixtures.ts`) and in his workshop (`base/rooms.ts`), so the reward for
 * a raid is a thing in a place rather than a row going grey.
 *
 * One scene, two kinds of place. The yard and a room are both a drawn map the
 * player walks on, so they share every line of the walking, the drawing and the
 * captions; what differs is only what a door does and who is standing where.
 * Going through a door starts this scene again in the other place, the way a
 * FireRed door is a fade and a new map.
 *
 * It is deliberately not `WorldScene`. A raid scene carries a clock, a hunter, a
 * pack, wild encounters, loot, contracts, extraction, trainer watches, cutscenes
 * and a settlement, and the base has exactly none of those - Olly's one
 * hard rule for it is that it is safe. What the two do share is the walking and
 * the drawing, and those are shared as modules (`movement/`, `world/tiles`,
 * `world/characterPresentation`, `ui/WorldLabel`) rather than by inheritance.
 *
 * Walking is never a toll, because the base is crossed many times an hour: a
 * doorway opens the moment it is stepped on, and inside, the interact key on
 * the door mat starts the keeper talking without crossing the room. Nothing
 * spends a line of dialogue on the way in.
 */

const CAMERA_ZOOM = 1;
/** How long the view takes to stand back from a room being arranged, and to come in again. */
const STAND_BACK_MS = 220;
/** Whether this page has counted a walk into the harbour yet (`analytics/playCounter.ts`). */
let harbourCounted = false;
const PLAYER_SPRITE_Y_OFFSET = TILE_SIZE - CHARACTER_FEET_PIXEL_Y;
/**
 * The camera's follow offset, so it is the middle of the tile the player
 * stands on that is the middle of the screen, as every test of what is in the
 * window reckons it (`harbourLooks.test.ts`, `doorCaptions.test.ts`). Phaser
 * follows a sprite's position, which for the player is its frame's top-left:
 * the view stood half a tile west and more than a tile north of that, and on
 * the smallest screen a new visit's lab door was under the FEEDBACK tab at
 * the right edge (playtest, 14 Nov 2026).
 */
const FOLLOW_TILE = { x: -TILE_SIZE / 2, y: PLAYER_SPRITE_Y_OFFSET - TILE_SIZE / 2 } as const;
/** How many rows of the figure are its head, for the telescope's map to show whose it is. */
const TOWN_MAP_HEAD_ROWS = 11;
const FIGURE_HEIGHT = CHARACTER_FEET_PIXEL_Y - CHARACTER_HEAD_PIXEL_Y + 1;

/** The rim tile this page last jumped from: where a raid's ending puts the player back. */
let lastJumpedFrom: GridPosition | null = null;
/** The way in this page last went by, and what for: what the hall next opens on (`landingToOpenOn`). */
let lastLandedBy: LastLanding | null = null;
/** What the keys do at the edge, for the controls bar (`base/atTheEdge.ts`). */
const EDGE_HINT = '[SPACE] JUMP   [P] TEAM   [B] BAG   [ESC] BACK';
const NO_EDGE_PRESSES: EdgePresses = { left: false, right: false, up: false, down: false, jump: false, back: false, team: false, things: false };
/**
 * The room whose keeper has a favour to say as the player comes back into it
 * from their screen (`BaseScene.oweFavour`): taken, and so forgotten, by the
 * next room the base starts in, whichever it is.
 */
let favourOwed: string | null = null;
/**
 * Whether THE RAID ARENA's great doors stand open: from the push until the player
 * walks out of the hall by its mat. A raid, a bout or a panel coming back to the
 * hall finds them as they were left; only coming in from the harbour finds them shut.
 */
let hallDoorsOpen = false;
/** Whether a raid has come home since the player was last out in the harbour: the Seagallop ties up when they get there. */
let boatDueHome = false;
/**
 * A new game has not been told the harbour's name yet: it walks out of Oak's door
 * rather than arriving off the title, so it is said the first time they do.
 */
let harbourToBeNamed = false;

/**
 * Where Oak stands outside the POKéMON CENTER while Joy sees to the player
 * inside with her bag or to a fainted partner (`oakWalksOnToJoysDoor`), or
 * outside BROCK'S WORKSHOP while Brock shows them what he builds
 * (`keeperLeadsYouIn`), set as they go in: out of that door again, he
 * is there, and walks them on to whoever wants the next thing
 * (`oakMeetsYouAtTheDoor`).
 * Kept only while the page is: come back to with the title's CONTINUE, he is
 * at the player's side to walk them on instead (`oakIsAtTheirSide`).
 */
let oakWaitsOutside: { readonly door: string; readonly at: GridPosition } | null = null;
/**
 * Where Oak stands beside THE BOLTHOLE's door once he has sent the player in
 * (`oakGivesHisOwn`), his own want - the parcel - still to say. The house is
 * the opening's payoff and is had whole; the next raid is said as they come
 * back out to him, or walk off the doorstep, where the way to THE RAID ARENA
 * starts (`oakCallsYouBack`). Said between the key turning and "In you go",
 * the parcel was lost in the house's reveal, and the room a newcomer walked
 * into next said nothing of what came after it (the first-session critic,
 * round 3, 9 Dec 2026). Kept only while the page is: come back to with the
 * title's CONTINUE, he is at the player's side to say it (`oakIsAtTheirSide`).
 */
let oakWaitsAtTheHouseDoor: GridPosition | null = null;
/**
 * Which of Oak's walks round waits on the player in the yard and cannot be
 * worked out from the save: on to whoever wants the next thing
 * (`oakWalksYouOn`), or to THE BOLTHOLE's door (`oakToTheDoor`). The yard is
 * the player's while he comes over (`walkingWithOak`), its doors and all, so a
 * room gone into on the way has him standing there when they come back out
 * (`oakWaitsThere`). The walk to the keeper whose thing came home is the
 * save's own (`tourKeeperWaits`). Kept only while the page is: come back to
 * with the title's CONTINUE, what he owes is read off the save
 * (`base/comingBack.ts`).
 */
let oakWaitsFor: { readonly leg: 'on' | 'door'; readonly bank: BankMission['bank'] } | null = null;
/**
 * Where whoever wants the next thing stands at THE RAID ARENA's rail, having run
 * over to say so (`base/railMeeting.ts`), so they are still there when BAG or TEAM
 * hands the hall back. Forgotten out in the yard, where they are at their own shore.
 */
let standsAtTheRail: GridPosition | null = null;
/**
 * Where at the rail BROCK took the player from to see his workshop, and which way
 * they faced: done there, that is where they are back to. Walked out of his door
 * instead, it is forgotten and the harbour is theirs.
 */
let backToTheRail: { readonly at: GridPosition; readonly facing: Direction } | null = null;
/**
 * Whether Joy has asked to heal a fainted partner since the last raid came home
 * or the game was opened: from then on it is the player's to leave them down,
 * and Oak at the rail walks nobody back to her (`BaseScene.oakTakesYouTo`).
 */
let joyHasAsked = false;
/** How long the view looks round at the crowd on coming home, and how far towards them. */
const CROWD_LOOK_MS = 1700;
/** How long THE CHEST stands open before its screen comes up: long enough to see the lid go. */
const CHEST_LID_MS = 260;
const CROWD_LOOK_SHARE = 0.8;
/** How far short of the bottom of the dark under the stands the look on coming home stops: the seats are in view by then. */
const CROWD_LOOK_STOPS_SHORT = 28;
/** What had been got ready when the player went off to a bout, for when they come back. */
let flowAcrossABout: DeploymentFlow | null = null;
/** The quickest lap of the ring this page has seen. */
let bestLapMs: number | null = null;
/** How long after the plink, for what came back to come. */
const PIT_GIFT_WAIT_MS = 1200;
/** How long a raid's fog lifts before a key can cut it short. */
const FOG_LISTENS_AFTER_MS = 200;
/** How long the camera takes to go to a place come home, and to come back: two milliseconds a pixel more than the least, and never more than the most. */
const CLOUD_LOOK_LEAST_PAN_MS = 500;
const CLOUD_LOOK_PAN_MS = 1_100;
/** How long it stays on the place once it is awake, its name up, before it comes back. */
const CLOUD_LOOK_HOLD_MS = 1_600;
/** How long the end of the replay stays on the floor before the view comes back to the hall. */
const REPLAY_HOLD_MS = 900;
/** How often a held raid room is told this player is getting ready, and asked who else is. */
const HALL_ROOM_TICK_MS = 250;

/** How far above the player's head their own hand goes up when they wave: clear of the chevron over it. */
const OWN_WAVE_LIFT = 6;

/** What the hint line says facing another player in the shared harbour. */
const WAVE_HINT = '[SPACE] WAVE';
/** Said facing the bottle on THE BEACH while it lies there (`placeBeachBottle`). */
export const BOTTLE_HINT = '[SPACE] A BOTTLE';

/** What the hint line says while the quick-phrase list is open. */
const PHRASE_LIST_HINT = `[ARROWS] choose · [SPACE] say · [${ROOM_KEY_LETTERS.talk}] close`;
const figureRect = (tile: GridPosition): Rect => ({
  x: tile.x * TILE_SIZE,
  y: tile.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET + CHARACTER_HEAD_PIXEL_Y,
  width: TILE_SIZE,
  height: FIGURE_HEIGHT,
});

/** The rectangle a planted landmark covers, read off the art rather than typed. */
const propsRect = (props: readonly { name: BasePropName; x: number; y: number }[]): Rect =>
  boxRect(
    props.map((prop) => {
      const art = BASE_TILESET.props[prop.name];
      return { x: prop.x, y: prop.y, right: prop.x + art.width, bottom: prop.y + art.height };
    }),
  );

/** A rectangle of tiles, in pixels. */
const tileRect = (box: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }): Rect =>
  boxRect([{ x: box.x, y: box.y, right: box.x + box.width, bottom: box.y + box.height }]);

const tilesRect = (tiles: readonly GridPosition[]): Rect =>
  boxRect(tiles.map((tile) => ({ x: tile.x, y: tile.y, right: tile.x + 1, bottom: tile.y + 1 })));

function boxRect(boxes: readonly { x: number; y: number; right: number; bottom: number }[]): Rect {
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.right));
  const bottom = Math.max(...boxes.map((box) => box.bottom));
  return {
    x: left * TILE_SIZE,
    y: top * TILE_SIZE,
    width: (right - left) * TILE_SIZE,
    height: (bottom - top) * TILE_SIZE,
  };
}

/**
 * The base's two caption tones. A door is the warm one, because it is somewhere
 * to go; a thing you built is the quiet slate the raid maps use for a landmark
 * that has been worked - it is a fact about the place now, not something to do.
 */
/** The texture the wall map is painted into, one per visit to the lab. */
const WALL_MAP_TEXTURE = 'base-wall-map';

/**
 * A door, in the pop-ups' own paper and navy line: the menus it opens onto are
 * that cream, and the brown-and-gold box it was stood beside them on the yard
 * as the one window of another game (critic sweep, 25 Nov 2026).
 */
const DOOR_TONE: WorldLabelTone = { fill: UI.paper.value, border: UI.frameLine.value, ink: UI.ink.css };
/** The least time between two waves heard lapping at the quay; the most is twice it. */
const WAVE_EVERY_MS = 4200;
/** How many steps off the sea can still be heard. */
const WAVE_EARSHOT = 5;
/** The least time between two of the S.S. Anne's horns; the most is twice it. */
const HORN_EVERY_MS = 95_000;
/** The Seagallop's sailor by the jetty, who keeps her log (`base/seagallopLog.ts`). */
const SAILOR_ID = 'seagallop-sailor';
/** The S.S. Anne's captain on the long pier, who lends his spyglass (`base/spyglass.ts`). */
const CAPTAIN_ID = 'ss-anne-captain';
/** How many looks through the captain's glass this sitting: the sights go round in order. */
let spyglassLooks = 0;
/** The angler on the cove's jetty, who lends his rod (`base/harbourFishing.ts`). */
const ANGLER_ID = 'cove-angler';
/** How near anybody in Oak's walk to Joy a regular may be drawn while it plays (`onTheEscortsStage`). */
const ESCORT_STAGE_REACH = 2;

/** The Gym Guide at the Raid Arena's door, who has a word on the raid just had (`base/gymGuide.ts`). */
const GYM_GUIDE_ID = 'gym-guide';
/** The Safari Warden above THE COVE, who can be understood once his GOLD TEETH are back (`hub/errands.ts`). */
const WARDEN_ID = 'safari-warden';
/**
 * Whether the angler has lent his rod this sitting. Kept for the page rather
 * than the scene, which is started again through every door; a player who has
 * caught anything has it for good (`hasHarbourRod`).
 */
let harbourRodLent = false;
const FIXTURE_TONE: WorldLabelTone = { fill: 0x221d1e, border: 0x8c8486, ink: '#e7e6ea' };
/** The harbour's own landmarks (`base/landmarks.ts`): white on the sea's own deep blue. */
const LANDMARK_TONE: WorldLabelTone = { fill: 0x221d1e, border: 0xffc823, ink: '#ffffff' };
/** The label on the one oddity being looked at: brass, like the case it is in. */
const ODDITY_TONE: WorldLabelTone = { fill: 0x2b1d0e, border: 0xd8b070, ink: '#f4efe2' };
/** The frame round the oddity being looked at. */
const ODDITY_MARK = 0xf7d36b;

/**
 * Somebody else's house, stepped into after they answered a knock with a yes
 * (`home/knocking.ts`): whose it is, and their house as their snapshot reads
 * through the save loader (`home/houseSnapshot.ts`).
 */
export interface HouseVisit {
  readonly ownerId: string;
  readonly ownerName: string;
  readonly game: RestoredGame;
}

export interface BaseSceneData {
  /**
   * Out in the yard to choose where one of Brock's builds stands, sent by
   * BROCK'S WORKSHOP's BUILD or MOVE (`base/fixturePlacing.ts`).
   */
  readonly placing?: PlacingAsk;
  /** Back in from the yard without putting it down: BROCK'S WORKSHOP opens again on this one. */
  readonly build?: string;
  /** One of BROCK's builds has just been put down out here: taken in by him from the rail, that is where they go back to. */
  readonly putDown?: boolean;
  /** In somebody else's house, as a visitor who was let in. */
  readonly visit?: HouseVisit;
  readonly savedGame?: RestoredGame;
  /** The door the player is coming back out of, into the yard. */
  readonly from?: string;
  /** The room the player is in: walked into, or backed out of a screen into. */
  readonly room?: string;
  /**
   * Walked through a door or down a flight of stairs, rather than put back
   * after a screen, a fight or a raid: the partner comes through behind the
   * player (`createPartner`).
   */
  readonly throughDoor?: boolean;
  /** Set by the result screen: a raid puts the player back on THE RAID ARENA's rim. */
  readonly arrival?: 'raid';
  /**
   * Out of THE RAID ARENA behind Oak (`base/oakEscort.ts`): home from the first
   * raid, on the way to Joy at the shore (true), or home with the partner
   * fainted, on the way to her Center's door ('center'), or home with a
   * mission's thing from the third on, on his short walk to its keeper ('tour').
   * Or into it with him, home from the first raid, for him to lead them up the
   * hall to the rail ('rail', `oakLeadsYouUpTheHall`), or the harbour awake, to
   * its telescope (`base/firstGym.ts`).
   */
  readonly escort?: true | JoyFor | 'tour' | 'rail';
  /** Walked in through Joy's door by Oak: she speaks to the player first (`walkToJoysDoor`). */
  readonly joySeesYou?: boolean;
  /**
   * Led in through her door by Joy with her MEDICINE BAG, on the first
   * mission's homecoming: at her counter it is handed over, the team healed on
   * her machine, and the Leftovers given (`joyTakesHerBag`).
   */
  readonly joysBag?: boolean;
  /**
   * Led in through his door by Brock with his crate home: at his bench he
   * shows them what he builds, and his screen opens on it (`brockShowsYouRound`).
   */
  readonly brocksShow?: boolean;
  /**
   * At the rail still, the town's film over or back from BROCK's workshop
   * (`base/railMeeting.ts`): whoever wants the next thing is there, and says so.
   * The hall is built again for it, with what was paid in the bag and the next
   * thing on the pit's floor, and comes up out of the light it was left in.
   */
  readonly nextAtTheRail?: FilmEnd;
  /** What the crowd made of the raid that has just ended, handed over by the result screen. */
  readonly raidMood?: CrowdMood;
  /** How close a raid out was, when it was, said on the board in front of the crowd. */
  readonly closeCall?: string;
  /** How a bout for show has just gone (`base/arenaBouts.ts`), handed back by the fight, which wrote nothing. */
  readonly bout?: { readonly rival: OrdinaryRivalId; readonly won: boolean; readonly boutId?: string };
  /**
   * How a practice against a gym leader's real team has just gone
   * (`base/gymPractice.ts`): their boss id. Nothing is written for it, not even
   * the ladder: it is the leader's to say something about, and nobody's to keep.
   */
  readonly practice?: { readonly leader: string; readonly won: boolean };
  /** How a bout in THE BATTLE ARENA has just gone (`arena/dojoCounter.ts`): the dojo's counter writes it down. */
  readonly dojoBout?: { readonly opponent: string; readonly won: boolean; readonly run?: DojoRun; readonly boutId?: string };
  /**
   * Where in the room to stand, facing up, instead of on the mat: backing out
   * of a screen opened from something in the room - the wall map - puts the
   * player back in front of it rather than at the door.
   */
  readonly at?: GridPosition;
  /** Which way to face there, when it is not up: a bay is asked about from any side. */
  readonly facing?: Direction;
  /**
   * The room the player has just come up or down the stairs from: they are put
   * down on this room's stair mat that leads back there, facing away from it.
   */
  readonly stairsFrom?: string;
  /**
   * What whoever the player has just dealt with says as they come back: a
   * screen, or a heal, hands the words to the room rather than saying them over
   * itself (`said`, in `create`), so they are always in the room's own box.
   */
  readonly said?: readonly string[];
  /**
   * Who in the yard says `said`, when it is somebody out there rather than a
   * room's keeper: the TRADER, after his list. Absent is the Day-Care Man. In a
   * room with no keeper, whatever `said` is about, for the box to keep clear of.
   */
  readonly saidBy?: GridPosition;
  /** A trade just made, seen to be made while `said` is read (`feel/tradedAcross.ts`). */
  readonly traded?: TradeMade;
  /** Taken back from THE DAY-CARE, and seen to come while `said` is read (`feel/cameBack.ts`). */
  readonly cameBack?: Pick<TradeMade['got'], 'speciesId' | 'isShiny'>;
  /**
   * Opened by the title's CONTINUE: the game is picked up where it was left,
   * which for a game whose next step is the jump is at THE RAID ARENA's rail
   * rather than out in the harbour (`base/continueAtTheRail.ts`), and out there
   * is with Oak beside them while he still owes them a walk (`base/comingBack.ts`).
   */
  readonly continued?: boolean;
  /** GIVE UP RAID on the title, answered yes: the raid still out is lost, where it stands (`run/raidResume.ts`). */
  readonly givesUpRaid?: boolean;
  /** A new game, with nothing written yet: this is Oak at THE RAID ARENA's rail with all three balls on it (`base/starterTable.ts`). */
  readonly choosing?: boolean;
  /** The ball just taken off that rail, so Oak hands it over and says what a raid is. */
  readonly chose?: StarterSpeciesId;
  /** The partner BLUE has still to go in ahead of, where the page closed on him the last time (`base/rivalGoesFirst.ts`). */
  readonly rivalDue?: StarterSpeciesId;
  /**
   * The hall's camera as it stood at YES, so the hall built again with the
   * partner in it comes back under the very same view (`partnerSendOut.ts`).
   */
  readonly heldView?: HallView;
}

interface BaseControls {
  readonly up: Phaser.Input.Keyboard.Key;
  readonly down: Phaser.Input.Keyboard.Key;
  readonly left: Phaser.Input.Keyboard.Key;
  readonly right: Phaser.Input.Keyboard.Key;
  readonly w: Phaser.Input.Keyboard.Key;
  readonly a: Phaser.Input.Keyboard.Key;
  readonly s: Phaser.Input.Keyboard.Key;
  readonly d: Phaser.Input.Keyboard.Key;
  readonly look: Phaser.Input.Keyboard.Key;
  readonly run: Phaser.Input.Keyboard.Key;
  readonly interact: readonly Phaser.Input.Keyboard.Key[];
  readonly back: Phaser.Input.Keyboard.Key;
  /** O: the favours list (`hub/favourList.ts`), on the key Oak's wireless is on in a raid. */
  readonly favours: Phaser.Input.Keyboard.Key;
  /** B: BAG (`scenes/ThingsScene.ts`), on the key the raid's pack is on. */
  readonly things: Phaser.Input.Keyboard.Key;
  /** P: TEAM (`scenes/TeamScene.ts`), on the key the raid's party is on. */
  readonly team: Phaser.Input.Keyboard.Key;
  /** X: THE POKéDEX (`scenes/PokedexScene.ts`). The key the house puts a piece away with, which is read only while decorating. */
  readonly dex: Phaser.Input.Keyboard.Key;
  /** M: THE MAP (`ui/MapScreen.ts`), on the key a raid's is on. */
  readonly map: Phaser.Input.Keyboard.Key;
  /** THE BOLTHOLE's keys (`HOME_KEY_LETTERS`): decorating, and what it is done with. */
  readonly decorate: Phaser.Input.Keyboard.Key;
  readonly turn: Phaser.Input.Keyboard.Key;
  readonly boxBack: Phaser.Input.Keyboard.Key;
  readonly boxNext: Phaser.Input.Keyboard.Key;
  readonly putAway: Phaser.Input.Keyboard.Key;
  /** T: the quick-phrase list (`harbour/harbourPhrases.ts`), on the key a raid room's is on. */
  readonly talk: Phaser.Input.Keyboard.Key;
  /** C: a coin over the rail of THE RAID ARENA (`base/pitCoins.ts`). */
  readonly coin: Phaser.Input.Keyboard.Key;
  readonly closer: Phaser.Input.Keyboard.Key;
}

/**
 * The one thing on Bill's shelves being looked at, and what is looking: the
 * arrow keys, which hold the player at the cabinet until they are done, or the
 * pointer resting on it, which holds nobody.
 */
interface Inspecting {
  readonly index: number;
  readonly by: 'keys' | 'pointer';
}

/** What the scene is standing the player in this visit. */
interface Place {
  readonly width: number;
  readonly height: number;
  readonly layers: MapLayers;
  readonly collision: readonly boolean[][];
  readonly sources: readonly TileSource[];
  /** Null in the yard. */
  readonly room: BuiltRoom | null;
}

/** What Oak says once an ending's fireworks are done, from where, and what happens when his box is put away. */
interface CheerWords {
  readonly lines: () => readonly string[];
  readonly from: readonly GridPosition[];
  readonly then?: () => void;
}

export class BaseScene extends Phaser.Scene {
  private readonly saveManager = new SaveManager();
  private savedGame!: RestoredGame;
  /** The sheet the player is drawn from: their look's, or the classic figure. */
  private playerTexture: string = SHARED_CHARACTER_TEXTURE;
  private place!: Place;
  private bounds: GridBounds = { width: 0, height: 0 };
  private collision: boolean[][] = [];
  private player!: Phaser.GameObjects.Sprite;
  private playerHeadMark!: Phaser.GameObjects.Graphics;
  private dialogBox!: DialogBox;
  private hintFrame!: Phaser.GameObjects.Graphics;
  private hintText!: Phaser.GameObjects.Text;
  /** The hint as it is drawn: its keys as keycaps (`ui/keyedLine.ts`), over `hintText`, which is what is measured and read. */
  private hintLine?: KeyedLine;
  private hintShown = '';
  /** Where the hint's plate stands on the screen while one is drawn: the way mark's edge arrow keeps off it (`tendTheWayMarks`). */
  private hintPlate: ScreenRect | null = null;
  /**
   * What the keys do here and now (`hintHere`), whether or not it is drawn. The
   * harbour is FireRed's screen and writes no key on it (`showMoment`), so this
   * is what the controls bar beside the game offers instead (`touchShortcuts`).
   */
  private momentLine = '';
  private controls!: BaseControls;
  private readonly keyPresses = new KeyPresses(() => this.currentFrame());
  private readonly directionPresses = new PressLatch<Direction>();
  private readonly spentPresses = new SpentPresses<Phaser.Input.Keyboard.Key>();
  private readonly figures = new Map<string, Phaser.GameObjects.Sprite>();
  /** The pictures of the save hung in this room (`hangPicture`), so a room drawn again hangs them afresh. */
  private hungPictures: Phaser.GameObjects.Image[] = [];
  /** When this visit's room was drawn: drawn again, it is drawn as of then (`redrawRoom`). */
  private roomBuiltAt = new Date();
  private worldLabels: WorldLabel[] = [];
  /** What a look that names nothing says instead (`ui/lookAnswer.ts`). */
  private lookAnswer: LookAnswer | null = null;
  /**
   * The screen's own camera, while the place is drawn twice over
   * (`base/harbourZoom.ts`): it draws, at the screen's size, everything fixed
   * to the screen - the dialogue box, the hint, the place's board - which the
   * main camera would draw twice over with the world.
   */
  private readonly screenCamera = new ScreenCamera(this);
  private fixtures: readonly BaseFixture[] = [];
  private currentTile: GridPosition = BASE_SPAWN;
  private targetTile: GridPosition | null = null;
  private facing: Direction = 'up';
  private stepProgress = 0;
  private stepDurationMs = STEP_DURATION_MS;
  private stepCarryMs: number | null = null;
  /** The fewest steps the player has been from whoever has still to ask for the next thing, out in the yard (`wentPastThem`). */
  private nearestToThem: number | undefined = undefined;
  /** The "!" over the player as somebody they walked past calls and comes running (`theyComeAfterYou`). */
  private startled: Phaser.GameObjects.Graphics | undefined = undefined;
  private pushingAgainst: Direction | null = null;
  private lookMs = 0;
  private leaving = false;
  /** True while the screen is dark for a sleep in the player's own bed. */
  private resting = false;
  private inspecting: Inspecting | null = null;
  /** Where one of Brock's builds is being put, while it is (`base/fixturePlacing.ts`). */
  private placing: Placing | null = null;
  /** The build as it would stand in the place on show, and its gold ring. */
  private placingGhost: Phaser.GameObjects.Image | null = null;
  private placingRing: Phaser.GameObjects.Graphics | null = null;
  /** Every other place the build could stand, ringed faintly while it is dragged. */
  private placingTargets: Phaser.GameObjects.Graphics | null = null;
  /** A drag of the build under way: held near an edge, the yard scrolls under it (`edgeScrollPlacing`). */
  private placingDragged: ((pointer: Phaser.Input.Pointer) => void) | null = null;
  private inspectLabel: WorldLabel | null = null;
  private inspectMark: Phaser.GameObjects.Graphics | null = null;
  /**
   * False until `create` has finished building this visit. Phaser keeps one
   * instance per scene key and runs `update` whatever `create` decided, so a
   * visit that handed straight back to the title screen would otherwise walk
   * the previous visit's map.
   */
  private ready = false;
  private readonly stepStart = new Phaser.Math.Vector2();
  private readonly stepEnd = new Phaser.Math.Vector2();
  /** The partner walking at the player's heel, or null when nobody is (`base/partner.ts`). */
  private partner: PartnerFigure | null = null;
  /**
   * The Pokemon walking about the Day-Care Man's pen while the player is in the
   * yard: his own little ones (`PEN_RESIDENTS`), and whoever he is raising.
   */
  private penPokemon: PenPokemon[] = [];
  /** How long a key has been pressed against a stair of the hall's curve from standing (`roundTheStair`). */
  private pressedAtStairMs = 0;
  /** The place's tiles, kept so a room can be drawn again where it stands - a piece of furniture moved. */
  private tilemap: Phaser.Tilemaps.Tilemap | null = null;
  /** The player's furniture standing in this room (`home/furniture.ts`). */
  private furnitureImages: Phaser.GameObjects.Image[] = [];
  /** Between the chest's lid opening and its screen: a second press is not a second chest. */
  private chestOpening = false;
  /** THE CHEST as it is drawn in this room, if it stands here: its lid opens when it is. */
  private chestImage: Phaser.GameObjects.Image | null = null;
  /** Decorating THE BOLTHOLE, while it is being decorated (`base/decorateMode.ts`). */
  private decor: DecorateMode | null = null;
  /** YOUR NAME?, while it asks (`askOnThePlate`): nobody walks about until it has an answer. */
  private namePrompt: MenuOverlay | null = null;
  /** Everybody else in the shared harbour, drawn where they walk (`harbour/`). */
  private harbourFigures: HarbourFigures | null = null;
  /** This player's own hand while it is up (`waveAt`). */
  private ownWave: { readonly bubble: Phaser.GameObjects.Graphics; ms: number } | null = null;
  /** The quick-phrase list, while it is open (`ui/PhrasePicker.ts`). */
  private phrasePicker: PhrasePicker | null = null;
  /**
   * A list asked for with a step under way, opened when the step ends. A step
   * is 150ms and these keys were only read between steps, so a tap walking
   * along was lost nearly every time and nothing said why.
   */
  /** THE MAP, while it is open over the harbour. */
  private mapScreen: MapScreen | null = null;
  /** The yard's keys with something behind them, for the save they were worked out from (`yardKeysInUse`). */
  private keysInUse: { readonly game: RestoredGame; readonly ids: ReadonlySet<YardKeyId> } | null = null;
  private listAskedMidStep: 'favours' | 'things' | 'team' | 'dex' | 'map' | 'talk' | null = null;
  /** What this player is saying, over their head while they say it. */
  private ownBubble: SpeechBubble | null = null;
  /** The game time of this frame, which the harbour's talk is paced by. */
  private frameTime = 0;
  /**
   * Every tile on the map that FireRed animates (`world/tileAnimation.ts`) -
   * the sea, the surf on the cove, the flowers - with the still tile it was
   * laid as, and the clock they all move on.
   */
  private animatedTiles: { readonly tile: Phaser.Tilemaps.Tile; readonly still: number }[] = [];
  private tileAnimationMs = 0;
  /** What the yard's ground is made of, for hearing the sea from it; null in a room. */
  private terrain: readonly (readonly Material[])[] | null = null;
  /** The yard's sea a line can go into (`openWater`), and nothing in a room. */
  private fishable: readonly (readonly boolean[])[] | null = null;
  /** Until the sea is next heard lapping at the quay. */
  private untilWaveMs = WAVE_EVERY_MS;
  /** Until the S.S. Anne next sounds her horn, out in the harbour. */
  private untilHornMs = HORN_EVERY_MS;
  /**
   * Whether the browser asks for reduced motion, as the title screen asks
   * (`TitleScene.still`): the harbour's own movement - the sea, the boats on
   * the swell, the bird, the harbour light's sweep - then holds still. The
   * people still walk, because they are how the harbour is played.
   */
  private still = false;
  /** THE HARBOUR after dark (`base/harbourNight.ts`), outdoors only. */
  private night: HarbourNight | null = null;
  /** THE HARBOUR's shut places under the portal's cloud, out in the yard (`base/harbourCloudView.ts`). */
  private cloud: HarbourCloudView | null = null;
  /** The figures drawn over the cloud this frame, and the depth each had (`keepFiguresWholeAtTheCloud`). */
  private readonly wholeAtTheCloud = new Map<Phaser.GameObjects.Sprite | Phaser.GameObjects.Image, { readonly was: number; readonly lifted: number }>();
  /**
   * How many banks of the cloud are open to walk on (`base/harbourCloud.ts`):
   * the save's own count, and one more as each breath takes its bank off. Every
   * bank in a room, where there is no cloud.
   */
  private cloudOpen = CLOUD_BANK_COUNT;
  /** Whether the player has wondered at the cloud yet this visit, with the "?" over their head. */
  private cloudWondered = false;
  /**
   * Somebody waiting at the cloud's edge for their bank to wake, what they
   * want in a thought bubble over them (`base/bankMissions.ts`).
   */
  private shoreKeeper: { readonly mission: BankMission; readonly sprite: Phaser.GameObjects.Sprite; readonly bubble: Phaser.GameObjects.Container } | null = null;
  /** The boats on the water, riding the swell (`base/floatingBoats.ts`), outdoors only. */
  private boats: FloatingBoats | null = null;
  /**
   * The rowing boats along the quay, riding it too. Kept apart from the ships:
   * the night looks for portholes in every one of `boats` (`harbourNight.ts`),
   * and a rowing boat's oars are not windows.
   */
  private rowingBoats: FloatingBoats | null = null;
  /** THE BOLTHOLE's chimney, smoking once the house is out of the cloud (`base/chimneySmoke.ts`). */
  private hearth: ChimneySmoke | null = null;
  private arena: ArenaView | null = null;
  /** The pit seen whole, while the player looks down into it (`base/arenaPortalView.ts`). */
  private portal: ArenaPortalView | null = null;
  /** The view over the player's shoulder, while they stand at the edge about to jump (`base/atTheEdge.ts`). */
  private edge: AtTheEdge | null = null;
  /** They have walked into the gate, and how long they have stood in it: a moment, and the edge is what they are looking at. */
  private inTheGateMs: number | null = null;
  /** What the player is getting ready with in THE RAID ARENA's hall (`base/arenaKit.ts`). */
  private kit: ArenaKit | null = null;
  /** Who is on the bench and what is on the rack, where they can be seen. */
  private furniture: ArenaFurniture | null = null;
  /** The great doors at the head of the hall's tunnel in (`base/arenaDoors.ts`). */
  private hallDoors: ArenaDoorsView | null = null;
  /** The hall's gate through the rail into the pit (`base/railGate.ts`). */
  private railGate: RailGateView | null = null;
  /** The panel open over the hall, if any: the hall burns on behind it and the player stands still. */
  private arenaPanel: ArenaPanel | null = null;
  /** Counts the times the base has opened, so an answer that comes back after it opened again is dropped. */
  private visits = 0;
  /** Somebody's eye to one of the hall's telescopes (`base/valeOverviewView.ts`). */
  private telescope: ValeOverviewView | null = null;
  /** Somebody's eye to THE POINT's coin telescope, out over the sea (`base/seaTelescopeView.ts`). */
  private seaGlass: SeaTelescopeView | null = null;
  /** Sat on the end of the ferry pier (`moments/theDock.ts`), and how long they have stood there doing nothing: less than none once they have got up from it. */
  private dock: DockView | null = null;
  private pierMs = 0;
  /**
   * The yard's fireworks for an ending, while they are up: every gym in the
   * vale beaten (`base/everyGymBeaten.ts`), or the last of the harbour's cloud
   * (`base/harbourAwake.ts`).
   */
  private cheer: CheerView | null = null;
  /** PIKACHU out of the last of the light and onto the player's head, and who came running for him (`base/pikachuHome.ts`), until the pair of them have run off to play. */
  private pikachuHome: { readonly view: PikachuHomeView; then?: () => void } | undefined;
  /** The last mission's keeper, whose girl it is: he stays to see it, and goes home as they run off. */
  private herFather: { readonly figure: ScriptedWalker; readonly goesHome: () => void } | undefined;
  /** TEAM PLANET's posters of the player on the walls, once they are up. */
  private posters: WantedPostersView | null = null;
  /** What Oak says once the fireworks are done, from where, and what happens when his box is put away. */
  private cheerWords: CheerWords | null = null;
  /** The ending, put off while the camera is away watching a bank of cloud lift: it plays once the view is back. */
  private cheerAfterTheLook = false;
  /** Oak, put off the same way on a game come back to: at the player's side once the view is back (`oakIsAtTheirSide`). */
  private oakAfterTheLook = false;
  /**
   * The camera gone to watch a bank of THE HARBOUR's cloud lift, and what it
   * went to see, until it is back on the player: they are held while it is
   * away, as they are while Oak walks them to Joy.
   */
  private cloudLook: { readonly to: { readonly x: number; readonly y: number }; readonly offset: { readonly x: number; readonly y: number }; back: boolean; readonly panMs: number } | null = null;
  /** The way in the player is stood over, or has under the cursor. */
  private aimed: RimLanding | null = null;
  /** The rail tile whose way in has had its say: a way in chosen from here stays chosen until a step is taken. */
  private railTileRead: GridPosition | null = null;
  /** Where the hall's camera has got to (`base/hallCamera.ts`). */
  private hallView: HallView = hallViewAt({ x: 0, y: 0 });
  /** How lit the hall's stone is, in sixteenths, and every tile of it with the tint it was drawn with (`lightTheHallStone`). */
  private hallStoneLit = 16;
  private hallStoneTiles: { readonly tile: Phaser.Tilemaps.Tile; readonly tint: number }[] | null = null;
  /** How long the key towards the pit has been held at the fence, from standing (`leanOverTheRail`). */
  private peekPressMs = 0;
  /** Whether the key towards the pit is held at the fence this frame: the view goes out over it. */
  private peeking = false;
  /** Whether it has been held long enough for the figure to lean over the fence (`PEEK_AFTER_MS`). */
  private leaningOver = false;
  /** Whether it had last frame: the draught out of the pit is heard as they lean out. */
  private wasLeaningOver = false;
  /**
   * A new game's first look at the hall, while it is coming down from over the
   * pit to the rail (`base/hallOpening.ts`); `tapped` is a tap on the screen,
   * which ends it as a key does.
   */
  private opening: { elapsedMs: number; readonly rest: OpeningRest; tapped: boolean } | null = null;
  /** A jump over the fence, while one is going on. */
  private jump: {
    elapsedMs: number;
    readonly world: WorldSceneData;
    hopped: boolean;
    leaving: boolean;
    /** What falls and what goes past (`arenaDiveView.ts`). */
    readonly dive: ArenaDiveView | null;
    /** How far the arrow keys have drifted whoever is falling. */
    steer: { readonly x: number; readonly y: number };
    /** On the rail, before the hop, with the hall holding its breath (`base/heldBreath.ts`). */
    breath: { elapsedMs: number; readonly times: BreathTimes; cut: boolean } | null;
    /** How big a bet the house takes this for. */
    bet: RailBet;
  } | null = null;
  /** The cloud lifting off ground a raid has just walked (`ArenaView.liftFogFromLastRaid`). */
  private fogLift: {
    /** From when the cloud starts to go: below nothing for as long as the view is turned to the crowd. */
    elapsedMs: number;
    /** Since coming home at all. */
    heldMs: number;
    steps: number;
    /** How many steps it lifts in, how long each takes, and how long the view stays: longer when the vale opens. */
    readonly of: number;
    readonly stepMs: number;
    readonly ms: number;
    /** A step of the portal's cloud rolling back off the vale: the house rises as it goes (`pitHeldCloud.ts`). */
    readonly opening: boolean;
    readonly sign: PlaceNameSign;
    /** What the board over it says, or null for none: the first homecomings show it and say nothing (`SHARE_SAID_FROM_MISSION`). */
    readonly line: string | null;
    /** What waits in the ground the vale opened, stood on its spot in the pit (`HeldOpening.waiting`). */
    readonly waiting: { readonly texture: string; readonly floorPixel: { readonly x: number; readonly y: number } } | null;
  } | null = null;
  /**
   * The last raid played back in the pit on coming home, once the cloud has
   * lifted off it (`world/raidMemory.ts` `replayAt`, drawn in the portal):
   * from when it starts, and since coming home at all. `listensAfterMs` is how
   * long a key does nothing to it. The first one a save is to have talked over
   * waits as a film does (`FILM_ARMING_MS`), because a key pressed on the way
   * in from the result - an ENTER or ESC still in the hand - cut it, and the
   * save never saw it (the veteran hunt, 2 Dec 2026). No key cut it at all
   * until a tired player pressed SPACE at it forty times in ten seconds (the
   * non-gamer playtest, 22 Dec 2026).
   */
  private replay: { elapsedMs: number; heldMs: number; readonly downAtMs: number; readonly listensAfterMs: number } | null = null;
  /** The replay played out and its last frame held in the portal while Oak names the red line in it (`afterTheReplay`). */
  private redLineHeld = false;
  /** How much longer the view stays turned to the crowd, on coming home. A key takes it back at once. */
  private crowdLookMs = 0;
  /** How long the player has stood at the rail with nothing else going on. */
  private railStandMs = 0;
  /** What the crowd last made of a raid, until a lap has been run for it. */
  private lastCrowdMood: CrowdMood | null = null;
  /** The board that says a lap's time. */
  private hallSign: PlaceNameSign | null = null;
  /** How many raids in a row have got out, on the rail by the runner. */
  /** The rival on the far floor, and who it is. */
  private rivalFigure: Phaser.GameObjects.Sprite | null = null;
  private rivalHere: OrdinaryHunterRival | null = null;
  /** Where they stand: under the hall's banner (`RIVAL_TILE`). */
  private rivalAt: GridPosition = RIVAL_TILE;
  /** Gym leaders the player has met, waiting on the far floor to spar with their real team. */
  private leaderFigures: Phaser.GameObjects.Sprite[] = [];
  private leadersHere: readonly PracticeLeader[] = [];
  /** How long until another coin can go over, and until something comes back for the last. */
  private pitCoinMs = 0;
  private pitGiftDueMs = 0;
  /** What has come back, on its way or lying by the runner. */
  private pitGiftImage: Phaser.GameObjects.Image | null = null;
  private pitGiftFlight: { ms: number } | null = null;
  /**
   * Walking somewhere the pointer asked for: the steps left, and what to do on
   * getting there. `ground` marks a walk a finger asked for onto open ground,
   * which stops where it is if somebody steps into its way.
   */
  private walkPlan: { readonly steps: Direction[]; readonly then: () => void; readonly ground?: true; readonly again?: () => void; readonly led?: true } | null = null;
  /** The ring on the ground where a tapped walk is going (`world/walkMarker.ts`), and the walk it marks. */
  private walkMarker: WalkMarker | null = null;
  private markedPlan: BaseScene['walkPlan'] = null;
  private roomTickMs = 0;
  /** The friend's way in the hall was last opened on, and what of everybody's the edge has been shown (`landWithFriends`). */
  private landingFollowed: string | null = null;
  private landingsShown = '';
  /** The code of the room the edge was last drawn with. */
  private roomShown: string | null = null;
  /** The rod, its line and what is on it, and then what it was, held up (`feel/theCast.ts`, `feel/reeledIn.ts`). */
  private theCast: TheCast | undefined;
  private reeledIn: ReeledIn | undefined;
  /** The hall's furniture and its caption, to say again when a panel closes. */
  private readonly stationLabels = new Map<RoomThing, WorldLabel>();
  /** The bird that glides over the harbour now and then (`base/harbourBird.ts`), outdoors by day only. */
  private bird: HarbourBird | null = null;
  /** The bottle on THE BEACH and its glint, while it lies there (`placeBeachBottle`). */
  private beachBottle: Phaser.GameObjects.Image[] = [];
  /** FireRed's map-name board (`base/placeNameSign.ts`): the harbour's parts outdoors, a room's name in it. */
  private placeSign: PlaceNameSign | null = null;
  /** The part of the harbour the player was last in (`base/harbourPlaces.ts`). */
  private placeId: string | null = null;
  /**
   * A line in the harbour's water, not yet answered (`base/harbourFishing.ts`):
   * where it went in, the cast as FireRed plans one, the float, and how far in.
   */
  private fishing: {
    readonly tile: GridPosition;
    /** Where the float came down: what a box about it keeps clear of. */
    readonly lands: GridPosition;
    readonly plan: CastPlan;
    /** The float by itself, where the rod and the line are not drawn (`feel/theCast.ts`). */
    readonly float: Phaser.GameObjects.Graphics | undefined;
    readonly floatY: number;
    elapsedMs: number;
    dots: number;
  } | null = null;
  /** The harbour's own townspeople and Pokemon (`base/harbourLife.ts`), outdoors only. */
  private harbourLife: HarbourLifeFigures | null = null;
  /** The big one in THE COVE, once its cloud has gone (`base/bayShadow.ts`). */
  private bayShadow: BayShadowView | undefined;
  /** What TEAM PLANET left standing by her beans, once her cloud has gone (`base/ivysScarecrow.ts`). */
  private ivysScarecrow: IvysScarecrowView | undefined;
  /** The CHAMPION BELT, on its hook over THE BATTLE ARENA's door (`base/championBelt.ts`). */
  private championBelt: Phaser.GameObjects.Image | undefined;
  /** The Pokémon walking about THE BOLTHOLE's garden (`base/homeGarden.ts`), outdoors only. */
  private garden: HomeGardenFigures | null = null;
  /** The plate across the PLAYTEST BOARD, in the explorer run's yard only. */
  /** Somebody else's house this player is looking round, let in at the door. */
  private visit: HouseVisit | null = null;
  /** The visit is over and the visitor is being told so, on their way out. */
  private visitEnding = false;
  /** The knock screen, while it is up (`ui/KnockOverlay.ts`). */
  private knockScreen: MenuOverlay | null = null;
  /** FAVOURS, while it is up (`ui/FavourRoomOverlay.ts`); a board or the playtest's own, the same way. */
  private favoursScreen: MenuOverlay | null = null;
  private panelLeanValue: PanelLean | undefined;
  /** The street past the front of the room being stood in (`openTheFront`). */
  private street: StreetOutsideView | undefined;
  /** Somebody knocking at this player's own door, being asked about. */
  private knockPrompt: { readonly prompt: ChoicePrompt; readonly knock: KnockAtTheDoor } | null = null;
  /** A question asked YES or NOT NOW at the foot of what somebody said (`askInBox`): a favour, or a heal. */
  private boxQuestion: { readonly prompt: ChoicePrompt; readonly answer: (yes: boolean) => void; readonly keysFrom?: number } | null = null;
  /** Whether the box up is somebody speaking to the player, seated clear of them both: the hall's view holds still under it. */
  private talkingWithSomebody = false;
  /** Who the box was last seated clear of (`seatSpeech`), so a stage laid out again under it seats it clear of them again. */
  private seatedClearOf: readonly GridPosition[] = [];
  /** The pointer came down while a box was up: read as the key that moves it on. */
  private boxClicked = false;
  /** The taps that went on what is being said, so the one just past the last box is not a walk. */
  private tapRun = new TapRun();
  /** What OK was last answered with, so that tapping it away does not ask for it again (`input/pressedAgain.ts`). */
  private sameWords = new PressedAgain();
  /** The "!" over a keeper who has something to say about their favour. */
  private keeperMark: Phaser.GameObjects.Graphics | null = null;
  /** There is a partner to choose at the rail, and no game in storage yet (`base/starterTable.ts`). */
  private choosing = false;
  /** The three there are to choose from, each out of its ball while it is looked at. */
  private railPartners: PartnersAtTheRail | null = null;
  /** The ball the pointer is resting on, which only asks what is in it. */
  private pointedBall: StarterSpeciesId | null = null;
  /** The three balls on the rail while there is one to choose, each as drawn: the one looked at is open (`settleRailPartners`). */
  private railBalls = new Map<StarterSpeciesId, Phaser.GameObjects.Image>();
  /** Until the first raid has begun, what shows the way to it: over the Arena's door, and up the hall's runner. */
  private yardWayMark: YardWayMark | null = null;
  /** The walk to the way mark's spot last searched for, and the ground and tiles it was searched on (`theWalkToTheWayMark`). */
  private wayMarkWalk: { readonly ground: boolean[][]; readonly from: GridPosition; readonly to: GridPosition; readonly walk: readonly GridPosition[] | null } | null = null;
  /** Whether a push into an arch stood on goes through it: not until the key that came through is let go. */
  private archReady = false;
  private runnerWayMarks: RunnerWayMarks | null = null;
  /** Led into the hall by Oak home from the first raid: the runner's floor arrows run up to the rail for them as they did the first time. */
  private ledToTheRail = false;
  /** Led up the hall by Oak to the telescope instead, to be shown the first gym (`base/firstGym.ts`): until the glass opens. */
  private ledToTheGlass = false;
  /**
   * Oak leading the player up the hall to his place at the rail
   * (`oakLeadsYouUpTheHall`): the walker, the figure who stands there once he
   * is, and how far up he is - on his way to the great doors, at them while
   * they swing, and on up the runner.
   */
  private hallWalk: {
    readonly oak: ScriptedWalker;
    readonly seated: Phaser.GameObjects.Sprite;
    readonly toTheDoors: readonly GridPosition[];
    readonly upTheRunner: readonly GridPosition[];
    /** Whether his place at the rail was solid before it was cleared for him to walk onto. */
    readonly solid: boolean;
    leg: 'to-the-doors' | 'at-the-doors' | 'up';
  } | null = null;
  /**
   * The player's steps up the runner to the rail, taken for them behind Oak
   * (`walkUpTheHall`), and him: until they stand at its top, whether or not he
   * is in his place yet.
   */
  private upTheHall: { readonly oak: ScriptedWalker; readonly trail: GridPosition[] } | null = null;
  /** Oak's tale of THE RAID ARENA on the walk he is walking the player on (`tellTheTale`): which walk, the tale on it, and the bubble it is said in. */
  private tale: { readonly walk: readonly GridPosition[]; readonly teller: WalkingTale; bubble: SpeechBubble | null } | null = null;
  private wayMarkMs = 0;
  /** The ball the question in the box is about. */
  private askedBall: StarterSpeciesId | null = null;
  /**
   * BLUE at the rail: in a new game's hand-over, walking up for the starter
   * that beats the partner and over the fence with it (`rivalTakesHisBall`),
   * and up out of the pit to read the first replay (`rivalReadsTheReplay`).
   * While he is, nothing is the player's to do.
   */
  private rivalAtTheRail: { readonly sprite: Phaser.GameObjects.Sprite; readonly ball: Phaser.GameObjects.Image | null } | null = null;
  /** The two that were not chosen, out on the sill to see who was: BLUE's until he comes for it, and the one OAK keeps. */
  private otherTwo: TheOtherTwo | null = null;
  /** The partner on its way up off the rail, until its line goes up. Nothing is the player's to do meanwhile. */
  private sendOut: { elapsedMs: number; readonly then: () => void } | null = null;
  /** What was last handed over, from one pair of hands to the other's and until it is put away (`feel/handedOver.ts`). */
  private handed: HandedOver | null = null;
  /** JOY jumping for joy at her bag, held up over the player's head (`feel/bagComesHome.ts`). */
  private joyIsGlad: BagComesHomeView | undefined;
  /** A Pokemon somebody is giving away, out of its ball beside them. */
  private newFriend: NewFriend | undefined;
  private tradedAcross: TradedAcross | undefined;
  /** The library's end bookcase, sticking and then giving, and what is to happen once it stands open. */
  private bookcase: { readonly shown: BookcaseGives; whenOpen: (() => void) | undefined } | undefined;
  /** Asleep in their own bed, and what is said once they are in it (`feel/bedtime.ts`). */
  private abed: { readonly shown: BedtimeView; lines: { readonly said: readonly string[]; readonly about: readonly GridPosition[] } | null } | undefined;
  /** December's tree in THE BOLTHOLE, once its lights are on (`feel/treeLights.ts`). */
  private treeLights: TreeLightsView | undefined;
  private cameBack: CameBack | undefined;
  /** A piece of the treasure map going up on its board, and the line on it running once it is whole (`feel/chartPinned.ts`). */
  private chartGoesUp:
    | {
        readonly shown: ChartPinned;
        /** Nothing more of it to see, and only the view to come back. */
        isOver: boolean;
        whenPinned: (() => void) | undefined;
        /** How far up to the board the view goes, and how far it is. */
        readonly look: BoardLook;
        looking: number;
      }
    | undefined;
  /** The partner going on JOY's machine and coming off it, while her counter has the player (`feel/joysBall.ts`). */
  private joysBall: JoysBall | null = null;
  /** Whether Joy has the team, so nobody healed is let out before she hands them back. */
  private teamOnTheMachine = false;
  /** Whoever is speaking, moving as they do (`feel/talking.ts`). */
  private speaking: TalkingFigure | null = null;
  /** The new partner up in its light, from YES until it is down at the player's heel (`feel/partnerArrives.ts`). */
  private arrival: { readonly shown: PartnerArrival; readonly place: PartnerPlace } | null = null;
  /**
   * From YES until the player's first step: the hall's view stays lifted for
   * the box along the foot, as it was while choosing, so the box Oak hands the
   * partner over in comes up where the question was rather than over the
   * stands; and the player is drawn as they chose, the pack going on their back
   * with the turn of that first step rather than popping on as the hall is built
   * again (`beginStep`).
   */
  private handingOver = false;
  /** Where the partner just chosen will stand, once it has leapt up at the player. */
  private partnerChosen: PartnerPlace | null = null;
  /**
   * Through a door with the partner still behind it: how long the player has
   * stood still since, until it comes out beside them by itself
   * (`partnerFollowsThroughTheDoor`). Null once it is out, or with no door.
   */
  private partnerBehindTheDoorMs: number | null = null;
  /**
   * Oak is to take the player to Joy (`base/oakEscort.ts`): home from the first
   * raid, to her at the shore; home with the partner fainted, to her Center's door.
   */
  private escortDue: OutWithOak | null = null;
  /** Oak walking the player to Joy's door, and then in through it (`walkToJoysDoor`). */
  private toJoysDoor: DoorEscort | null = null;
  /** The step being taken is into Joy's door behind Oak, so she speaks first inside (`enterRoom`). */
  private intoJoysDoor = false;
  /**
   * Joy has said "Come with me!", or Brock "Come in", and gone in ahead with
   * the thing home, and the player is walked in after them
   * (`keeperLeadsYouIn`). Whose door, and where Oak stands to wait for them,
   * once they are in (`oakWaitsOutside`).
   */
  private followingIn: { readonly door: string; readonly oakWaits: GridPosition | null } | null = null;
  /** In through Brock's door after him with his crate home: his bench is walked up to, and he shows them his workshop there (`brockShowsYouRound`). */
  private brocksShowWaits = false;
  /**
   * Somebody is at the rail with something to say (`base/railMeeting.ts`), once
   * whatever coming home holds the view for is done: whose thing has come `home`,
   * or whoever wants the `next`.
   */
  private railMeeting: 'home' | 'next' | undefined = undefined;
  /** What MISSION 1 has still to happen in the hall this time in it: Oak's word, or JOY's coming in behind the PIDGEY. */
  private pidgeyBeat: 'catch' | 'joy' | undefined;
  /** The PIDGEY out of its ball, until JOY speaks (`base/pidgeyFindsJoyView.ts`). */
  private pidgeyOut: PidgeyFindsJoyView | null = null;
  /** What was done to JOY, for as long as she is telling it (`feel/joyWasRobbed.ts`). */
  private joyTells: JoyWasRobbedView | null = null;
  /** MEOWTH going by with the player's key, as the POLICEMAN says so (`feel/meowthHasYourKey.ts`). */
  private meowth: MeowthHasYourKeyView | null = null;
  /** The hall's view in close (`base/closeUp.ts`), and what on, in hall pixels: nothing, and it steps back. */
  private closeUp: CloseUp | null = null;
  private closeUpOn: { readonly x: number; readonly y: number } | null = null;
  /** Let into the house for the first time, the partner is about to go off, and what it kicks up as it does (`feel/zoomies.ts`). */
  private zoomiesDue = false;
  private zoomies: ZoomiesView | null = null;
  /** What the last film left the screen (`showFilm`). */
  private filmEndedIn: FilmEnd = 'black';
  /** In from the yard with his workshop about to open again on the build that was not put down (`BaseSceneData.build`). */
  private workshopOpens: boolean | undefined;
  /** Brock's show playing at his bench, and nobody walks off mid-beat (`brockShows`). */
  private brocksShow: BrocksShow | null = null;
  /** In through her door after her with her bag: her counter is walked up to, and she takes it there (`joyTakesHerBag`). */
  private joysBagWaits = false;
  /** The Poké Balls on Joy's counter, waiting to be treated: onto her machine they go (`joysMachine`). */
  private counterBalls: Phaser.GameObjects.Image[] = [];
  /** Joy taking her bag at her counter: it set down, her machine and the Leftovers, and nobody walks off mid-beat (`handJoyHerBag`). */
  private atJoysCounter = false;
  /**
   * Oak has just sent the player in at THE BOLTHOLE's door he opened, and the
   * way to THE RAID ARENA waits until they have been through a door: it came
   * up over the house's roof as he said "In you go - it's yours!", pointing
   * past the door he meant (missions first-hour playtest, 6 Dec 2026).
   */
  private sentIn = false;
  /** Oak on his way to stand at his lab's cloud as its keeper, his own thing in a thought over his head (`oakToHisShore`). */
  private oakGoingHome: {
    readonly oak: ScriptedWalker;
    readonly mission: BankMission;
    readonly thought: Phaser.GameObjects.Container;
  } | null = null;
  /** How long since the free way mark was last worked out (`settleTheWayOn`). */
  private wayOnCheckMs = WAY_ON_CHECK_MS;
  /**
   * Oak beside THE BOLTHOLE's door with his own want still to say
   * (`oakWaitsAtTheHouseDoor`), and the doorstep he sent the player in from:
   * off it, or spoken to, he says it (`oakCallsYouBack`).
   */
  private oakAtTheHouseDoor: { readonly oak: ScriptedWalker; readonly mission: BankMission; readonly doorstep: GridPosition } | null = null;
  /**
   * Oak walking the player down FOSSIL AVENUE to Joy, and her healing that
   * breathes the square's cloud away (`walkToJoy`): while it plays, the
   * player is taken, and nothing is theirs to do but read.
   */
  private escort: Escort | null = null;
  /** People a script is walking about the yard: Oak and Joy, while they go to and from the shore. */
  private walkers: ScriptedWalker[] = [];
  /**
   * The harbour's people a script has taken off their beat (`HARBOUR_PEOPLE`'s
   * ids): the POLICEMAN, from the key's handover until he is back on it. While
   * they are walking, the yard's own copy of them is not drawn.
   */
  private offTheirBeat = new Set<string>();
  /** A mission's ribbon, stamped on the screen as Oak's tour gives it (`base/missionStamp.ts`). */
  private missionStamp: MissionStamp | null = null;
  /** THE BOLTHOLE's door, opened with its key at the end of Oak's second tour, while it stands open. */
  private boltholeDoor: BoltholeDoor | null = null;
  /** The plate over their own front door, out in the yard, and the view in close on it while their name goes up. */
  private namePlate?: NamePlate;
  private houseLabel?: WorldLabel;
  private plateLook?: PlateLook;
  /** The yard's other doors standing open (`feel/doorOpens.ts`), once somebody has been at one. */
  private openingDoors: OpeningDoors | undefined;
  /** The "!" over each person about the harbour with a favour to ask, by their id: it walks their beat with them. */
  private harbourMarks = new Map<string, Phaser.GameObjects.Graphics>();
  /**
   * What each mission's giver in sight is thinking of while it is in hand: the
   * thing in a thought bubble over them, never a "!" (Olly, 1 Dec 2026:
   * nobody spoken to about a part of the map wears one; `missionWantedBy`). By
   * harbour person, or `ROOM_THOUGHT` for the keeper of the room stood in.
   */
  private thoughts = new Map<string, Phaser.GameObjects.Container>();
  /** What to do once the dialogue box now up has been read to its end (`say`). */
  private afterSaid: (() => void) | null = null;
  /**
   * Whether the front door has told the harbour this player is home, and the
   * furniture it told it about, so a change is told again. (A save that has
   * never decorated has no layout at all, so the two are kept apart.)
   */
  private doorTold = false;
  private doorLayout: unknown = undefined;

  /**
   * The four doors and the four rooms behind them, reachable from outside the
   * bundle.
   *
   * A playtest driver cannot import a module, and the alternative - a table of
   * tiles copied into `tools/playtest/` - is how a driver comes to walk to
   * where a door used to be. It reads these instead, the same way it reads
   * `WorldScene`'s collision. See `tools/playtest/README.md`.
   */
  public readonly doors = BASE_DOORS;
  public readonly rooms = BASE_ROOMS;
  public readonly arenaStations = ARENA_STATIONS;
  /** Where the great doors are pushed from, for a driver walking the hall. */
  public readonly arenaDoorStep = ARENA_DOOR_STEP;
  public readonly arenaTelescopes = ARENA_TELESCOPES;
  public readonly arenaRim = ARENA_RIM;

  /** The camera moved over for the favours' side panel (`ui/sidePanel.ts`). The hall's is `settleHallCamera`. */
  private get panelLean(): PanelLean {
    this.panelLeanValue ??= new PanelLean(() => this.cameras.main, FOLLOW_TILE);
    return this.panelLeanValue;
  }

  public constructor() {
    super('base');
  }

  /** The room the player is standing in, or null in the yard. */
  public get room(): BaseRoom | null {
    return this.place?.room?.room ?? null;
  }

  /**
   * The harbour as a program playing it reads it, in test mode only
   * (`dev/testDescribe.ts`): where the player stands, the doors and things on
   * screen, what the box says or asks, the hint line, and the team and vault.
   */
  /**
   * The harbour's keys for the touch pad (`input/touchShortcuts.ts`): the
   * yard's own, then whatever the hint line names now - DECORATE in the house,
   * the decorating keys while it is, a coin at the arena's rail. Choosing a
   * partner, decorating and the phrase list are moments with keys of their
   * own and none of the yard's.
   */
  /** The save the bar's team was last read from, and that team: read again only when the save is. */
  private barTeamOf: { readonly game: RestoredGame; readonly team: readonly BarTeamMember[] } | undefined;

  /** The team, for the controls bar (`ui/controlsBar.ts`): the next raid's, fainted ones in their place (`teamOnTheBar`). */
  public barTeam(): readonly BarTeamMember[] {
    const game = this.savedGame;
    if (!game) {
      return [];
    }
    if (this.kit) {
      return teamOnTheBar(game, this.kit.flow);
    }
    if (this.barTeamOf?.game !== game) {
      this.barTeamOf = { game, team: teamOnTheBar(game) };
    }
    return this.barTeamOf.team;
  }

  public touchShortcuts(): readonly TouchShortcut[] {
    // Placing a build is a moment with keys of its own: the bar offered LOOK,
    // FAVOURS and the rest, and nothing a mouse could build it with. BUILD IT
    // here is the confirm a drag never stands in for (`listenToPlacingPointer`).
    // The arrows step the build between its places too, so a mouse reaches a
    // place that is off the screen, where no drag can.
    if (this.placing) {
      return this.placing.byItself ? [] : asExtra([
        ...(this.placing.fixture.places.length > 1
          ? [{ code: 'ArrowLeft', label: 'PLACE' }, { code: 'ArrowRight', label: 'PLACE' }]
          : []),
        { code: 'Enter', label: this.placing.mode === 'build' ? 'BUILD IT' : 'PUT IT' },
        { code: 'Escape', label: 'BACK' },
      ]);
    }
    // The glass is a moment with keys of its own and none of the yard's: the
    // pad offered LOOK, FAVOURS and the rest, dead, and no ZOOM or NEXT.
    if (this.telescope) {
      return asExtra(shortcutsInHint(this.telescope.padKeys()));
    }
    // At the edge the pad's own OK jumps and its arrows choose; these are the rest of it.
    if (this.edge) {
      return asExtra([letterShortcut('P', 'TEAM'), letterShortcut('B', 'BAG'), { code: 'Escape', label: 'BACK' }]);
    }
    if (this.seaGlass) {
      return asExtra(shortcutsInHint(this.seaGlass.padKeys()));
    }
    // Decorating, only part of the line is drawn (`decorateHost`).
    const moment = shortcutsInHint(this.hintText?.visible && !this.decor ? sourceText(this.hintText) : this.momentLine);
    if (this.choosing || this.decor || this.phrasePicker) {
      return asExtra(moment);
    }
    // While a line waits to be read, or a YES/NO box, a knock, a line in the
    // water or a thing looked at waits on an answer, the yard's lists are not
    // opened (`updateWalking` returns before it reads them): the pad showed
    // them lit and a finger pressed them for nothing. They stay in their
    // places, dimmed, as the raid's do. LOOK is read before all of that and
    // still answers. So is a beat the player is taken through (`watchingABeat`).
    const held = Boolean(
      this.dialogBox?.visible ||
        this.boxQuestion ||
        this.knockPrompt ||
        this.fishing ||
        this.inspecting?.by === 'keys' ||
        this.homecomingHeld ||
        this.watchingABeat,
    );
    const inUse = this.yardKeysInUse();
    const standing = YARD_KEY_WORDS.filter(([id]) => id !== 'walk' && inUse.has(id)).map(([id, key, word]) => ({
      ...letterShortcut(key, word),
      ...(held && id !== 'look' ? { inert: true } : {}),
    }));
    return withMoment(standing, moment);
  }

  /** The yard's keys with something behind them yet (`yardKeysInUse`), worked out again only when the save changes. */
  private yardKeysInUse(): ReadonlySet<YardKeyId> {
    const game = this.savedGame;
    if (this.keysInUse?.game !== game) {
      const lifted = cloudBanksLifted(game.raidProgress);
      const favours = favourEntries(
        game.raidProgress,
        (itemId) => game.stash.itemCount(itemId),
        raidsDeployed(game.raidProgress),
        (tile) => !isUnderCloud(tile, lifted),
      ).length;
      this.keysInUse = {
        game,
        ids: yardKeysInUse({ raidsDeployed: raidsDeployed(game.raidProgress), kindsOwned: game.raidProgress.pokedexOwned?.length ?? 0, favours }),
      };
    }
    return this.keysInUse.ids;
  }

  public describeForTest(): SceneDescription {
    const view = viewTiles(this.cameras.main.worldView, TILE_SIZE);
    const onScreen = (tile: GridPosition): boolean => inView(tile, view);
    const question = this.boxQuestion?.prompt ?? this.knockPrompt?.prompt;
    const room = this.place?.room;
    const busy = !this.ready
      ? 'loading'
      : this.leaving
        ? 'leaving'
        : this.jump
          ? 'jumping'
          : this.sendOut
            ? 'sending-out'
            : this.seaGlass && !this.seaGlass.looking
            ? 'telescope'
            : this.walkPlan
            ? 'walking-on-its-own'
            : null;
    const stash = this.savedGame?.stash;
    const vault = stash ? stash.listPokemon().map((stored) => stored.pokemon) : [];
    return {
      busy,
      place: room ? room.room.name : (harbourPlaceAt(this.currentTile)?.name ?? null),
      room: room?.room.id ?? null,
      tile: tileOf(this.currentTile),
      facing: this.facing,
      walking: this.targetTile !== null,
      dialogue: this.dialogBox?.visible
        ? {
            text: this.dialogBox.shownText.replace(/\s+/g, ' ').trim(),
            complete: this.dialogBox.isCurrentMessageComplete,
            boxesLeft: this.dialogBox.boxesLeft,
          }
        : null,
      choice: question ? { question: question.question.join(' '), options: question.optionLabels, selected: question.selected } : null,
      // The answer the last question was confirmed with, numbered (`lastPromptAnswer`).
      answered: lastPromptAnswer(this),
      // What the keys do here, drawn or not: the harbour draws it only for a newcomer (`showMoment`).
      hint: this.momentLine ? this.momentLine.replace(/\s+/g, ' ').trim() : null,
      hintDrawn: this.hintText?.visible === true,
      // THE MAP on M, while it is open: how many tiles it shows in colour, once drawn.
      chart: this.mapScreen ? { known: this.mapScreen.knownTiles } : null,
      // THE RAID ARENA's telescope, while somebody is looking through it.
      telescope: this.telescope?.describeForTest() ?? null,
      // THE POINT's coin telescope, while somebody is looking out to sea through it.
      seaTelescope: this.seaGlass?.describeForTest() ?? null,
      // The view over their shoulder at the pit's edge, while they are about to jump.
      edge: this.edge?.describeForTest() ?? null,
      // TEAM PLANET's posters of the player, once they are on the walls.
      posters: this.posters !== null,
      // The yard's fireworks for every gym beaten, while they are up.
      cheer: this.cheer?.describeForTest() ?? null,
      // PIKACHU come home onto their head, until he runs off to play.
      pikachuHome: this.pikachuHome?.view.describeForTest() ?? null,
      // THE BOLTHOLE while it is being decorated: what is in hand, and why it will not go down.
      decorating: this.decor?.describeForTest() ?? null,
      near: {
        doors: room
          ? []
          : this.doors
              .filter((door) => door.tiles.some(onScreen))
              .map((door) => ({ id: door.id, name: door.name, tile: tileOf(door.tiles[0]) })),
        things: room
          ? room.things
              .filter((thing) => thing.tiles.some(onScreen))
              .map((thing) => ({ name: thing.name, tile: tileOf(thing.tiles[0]), ...this.usedFrom(thing) }))
          : [],
        // The harbour's own people and Pokémon out of doors: the SAILOR, the
        // GYM GUIDE and the rest give errands, leads and news, and the AI
        // playtester could not see a single one of them (scenario loop, 23 Nov 2026).
        // In a room: its keeper and people, and the hall's rival and gym leaders.
        people: room
          ? roomPeopleSeen(
              {
                keeper: room.room.keeper,
                people: room.people ?? [],
                rival: this.rivalHere ? { name: this.rivalHere.name, tile: this.rivalAt } : null,
                leaders: this.leadersHere ?? [],
              },
              onScreen,
            )
          : (this.harbourLife?.present() ?? [])
              .filter((figure) => onScreen(figure.tile))
              .map((figure) => ({
                kind: figure.kind,
                name: figure.name,
                ...(figure.species ? { pokemon: figure.species } : {}),
                tile: tileOf(figure.tile),
              })),
        exit: room?.room.mat ? tileOf(room.room.mat) : null,
        // An arch through to another room, as THE CHART ROOM's behind the
        // library's end bookcase: the AI playtester saw only the mat's way out
        // and pushed at the bookcase beside the arch (veteran playtest, 20 Nov 2026).
        ways: room
          ? room.room.stairs
              // Only an arch that is there: until MARLOW opens it a bookcase
              // stands on the library's, and listed anyway it sent the AI
              // playtester pushing at a shut bookcase (22 Nov 2026).
              .filter((stair) => onScreen(stair.tile) && !this.isBlocked(stair.tile))
              .map((stair) => ({ to: roomNamed(stair.to)?.name ?? stair.to, tile: tileOf(stair.tile), ...(stair.push ? { push: stair.push.key } : {}) }))
          : [],
        // THE RAID ARENA's rim, where a raid is jumped into: the nearest tile of it.
        rim:
          room?.room.id === 'raid-arena'
            ? tileOf(
                [...this.arenaRim].sort(
                  (a, b) =>
                    Math.abs(a.x - this.currentTile.x) + Math.abs(a.y - this.currentTile.y) -
                    (Math.abs(b.x - this.currentTile.x) + Math.abs(b.y - this.currentTile.y)),
                )[0] ?? this.currentTile,
              )
            : null,
        captions: this.worldLabels
          .filter((label) => label.shown() !== undefined)
          .map((label) => ({ text: label.caption.replace(/\s+/g, ' ').trim(), tile: label.tiles[0] ? tileOf(label.tiles[0]) : null })),
      },
      team: describeTeam(vault.slice(0, 6)),
      vaultPokemon: vault.length,
      vault: stash ? describeBag(stash.listItems()) : {},
    };
  }

  /**
   * Where a thing in a room can be used from: the nearest open tile beside it
   * (or beside a tile that answers for it, across a desk), and which way to
   * face from there. Absent when nothing beside it is open.
   */
  private usedFrom(thing: RoomThing): { use?: { stand: GridPosition; face: Direction } } {
    const faced = [...thing.tiles, ...(thing.alsoFaced ?? [])];
    const steps: readonly [Direction, number, number][] = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
    const spots = faced.flatMap((tile) =>
      steps
        .map(([face, dx, dy]) => ({ stand: { x: tile.x - dx, y: tile.y - dy }, face }))
        .filter(({ stand }) => !faced.some((each) => each.x === stand.x && each.y === stand.y) && !this.isBlocked(stand)),
    );
    const here = this.currentTile;
    const nearest = spots.sort(
      (a, b) => Math.abs(a.stand.x - here.x) + Math.abs(a.stand.y - here.y) - (Math.abs(b.stand.x - here.x) + Math.abs(b.stand.y - here.y)),
    )[0];
    return nearest ? { use: nearest } : {};
  }

  /** Which room the player stands in, for a feedback message. See `feedback/feedbackContext.ts`. */
  public feedbackContext(): readonly FeedbackDetail[] {
    return [{ label: 'Room', value: this.place?.room?.room.name ?? 'The yard' }];
  }

  /** Whether the harbour as stored is the harbour on screen: nobody walking, jumping, talking or leaving. */
  public flightSteady(): boolean {
    return this.ready && !this.targetTile && !this.jump && !this.leaving && !this.dialogBox?.visible && !this.boxQuestion && !this.knockPrompt;
  }

  /** Where the player stands in the harbour and what is open, for the flight recorder. Only fields: asked every frame. */
  public screenLine(): string {
    let line = `${this.place?.room?.room.id ?? 'yard'} ${this.currentTile?.x},${this.currentTile?.y} ${this.facing}`;
    if (this.targetTile) line += ' walking';
    if (this.dialogBox?.visible) line += ' talking';
    if (this.boxQuestion || this.knockPrompt) line += ' asked';
    if (this.jump) line += ' jumping';
    if (this.mapScreen) line += ' map';
    if (this.leaving) line += ' leaving';
    return line;
  }

  /**
   * The scene as it is to open: as asked, except that the title's CONTINUE on
   * a game whose next step is the jump opens at THE RAID ARENA's rail with Oak,
   * and not out on FOSSIL AVENUE (`base/continueAtTheRail.ts`). Closed before
   * BLUE had been, it opens at the ball that was taken, for him to walk up again
   * (`base/rivalGoesFirst.ts`). Nothing of Oak's walks this page remembers is a
   * game's that is picked up again.
   */
  private whereItOpens(opened: BaseSceneData): BaseSceneData {
    if (opened.continued !== true) {
      return opened;
    }
    oakWaitsFor = null;
    oakWaitsOutside = null;
    oakWaitsAtTheHouseDoor = null;
    standsAtTheRail = null;
    backToTheRail = null;
    joyHasAsked = false;
    const game = this.saveManager.load() ?? opened.savedGame;
    // The next want is given as the harbour opens, a moment from now: asked of the save as it will be.
    const progress = game && { ...game.raidProgress, errands: withMissionsGiven(game.raidProgress) };
    const landing = game && progress ? whereContinueOpens(progress, whatOakOwes({ ...game, raidProgress: progress }, isPlaytestRun())) : null;
    const rivalDue = landing && game ? rivalStillToGoIn(game) : null;
    return landing ? { ...opened, ...landing, ...(rivalDue ? { at: atTheBallTaken(rivalDue), rivalDue } : {}) } : opened;
  }

  public create(opened: BaseSceneData = {}): void {
    const data = this.whereItOpens(opened);
    this.ready = false;
    // Every raid ending comes home to the base, so a raid this page was
    // playing is over by now and has nothing left to keep alive.
    raidHeartbeat.stop();
    // A raid that never reached an ending - the tab closed, a reload, a crash -
    // is settled here, before anything in the base can spend what it carried:
    // the pack is lost with everything in it and the team comes home
    // (`run/raidInFlight.ts`). One still being played in another tab is left
    // to that tab.
    // A raid this page saw end, whose ending storage refused, is written now
    // as it ended - and while storage still refuses it, it is not this page's
    // to settle as abandoned (`run/unsavedEnding.ts`).
    // But first, a raid that was written down as it was played is not
    // abandoned at all: it is taken up where it stood (`run/raidResume.ts`).
    // Not by a page holding an ending storage would not take: that raid is over.
    if (retryUnsavedEnding() !== 'unsaved') {
      const taken = takeUpRaid(this.saveManager, (raidId) => raidHeartbeat.liveElsewhere(raidId));
      if (taken) {
        this.leaving = true;
        // Played with friends, it is taken up in the same room. Given up, there is nobody to go back to.
        if (data.givesUpRaid !== true) {
          backInTheRoom(taken);
        }
        // Given up from the title, it is taken up only to be lost, as any raid is.
        const start = takenUpStart(taken, data.givesUpRaid === true);
        this.scene.start(start.key, start.data);
        return;
      }
    }
    // Closed on the way home from a raid, or on its result: the card is come back
    // to, and home goes on from it as it would have (`run/resultKept.ts`).
    const unread = data.continued === true ? unreadResult(this.saveManager) : null;
    if (unread) {
      this.leaving = true;
      this.scene.start('extraction', { report: unread, again: true });
      return;
    }
    // Nobody is left alone in a room whose page went while it was getting ready.
    backAtTheLab();
    const abandoned = settleAtBase(() =>
      this.saveManager.settleAbandonedRaid((raidId) => raidHeartbeat.liveElsewhere(raidId)),
    );
    if (abandoned && activeSaveSlot() !== 'try-it') {
      countPlay({ kind: 'raid-end', detail: 'abandoned' });
    }
    this.settleOnceTheBrowserSays();
    // Once a sitting: how many of the times the game is opened reach the harbour.
    if (!harbourCounted) {
      harbourCounted = true;
      countPlay({ kind: 'harbour' });
    }
    // Every bout comes back to the base too, so one this page was fighting is over.
    boutHeartbeat.stop();
    // How a bout went is the hall's to write down, and the one thing about it that is.
    const boutWent = data.bout ? this.saveManager.recordBout(data.bout.rival, data.bout.won, data.bout.boutId) : null;
    // And a bout in THE BATTLE ARENA is its counter's to write down.
    const dojoWent = data.dojoBout && !data.dojoBout.run
      ? this.saveManager.recordDojoBout(data.dojoBout.opponent, data.dojoBout.won, new Date(), data.dojoBout.boutId)
      : null;
    // A bout of a cup or rental run is settled with its run (`arena/arenaRuns.ts`).
    const dojoRun = data.dojoBout?.run ? readDojoRun(data.dojoBout.run) : undefined;
    const runWent = data.dojoBout && dojoRun
      ? this.saveManager.recordArenaRun(dojoRun, data.dojoBout.opponent, data.dojoBout.won, new Date(), data.dojoBout.boutId)
      : null;
    // A bout that started and never came back - a reload mid-fight - is the loss
    // it was walked away from (`arena/boutUnderWay.ts`), unless another tab is
    // still fighting it.
    const boutAbandoned = this.saveManager.settleBoutUnderWay((boutId) => boutHeartbeat.liveElsewhere(boutId));
    // Into THE RAID ARENA's hall with nobody left standing while Joy's Center is
    // still under the harbour's cloud: Oak brings them round at the rail, as
    // FireRed brings round a player who whites out (`SaveManager`). Before the
    // hall reads the team, so its bench has them back on their feet.
    const revived =
      data.room === CHOOSING_ROOM && data.choosing !== true && data.visit === undefined && this.saveManager.reviveWhileTheCenterIsShut();
    // The want of the next bank of the harbour's cloud is in hand from the
    // moment it comes next, before anything is shown (`base/bankMissions.ts`).
    if (data.choosing !== true && data.visit === undefined) {
      this.saveManager.giveMissions();
    }
    const loaded = this.saveManager.load() ?? data.savedGame;
    if (!loaded) {
      // A browser with no storage that has also lost the payload: the title
      // screen is the fallback everywhere else in the game and is here too.
      this.leaving = true;
      this.scene.start('title');
      return;
    }
    this.savedGame = loaded;
    this.playHome();
    // Phaser keeps one instance per scene key, so everything a previous visit
    // left behind is cleared here rather than guarded at each read.
    this.leaving = false;
    this.resting = false;
    this.targetTile = null;
    this.stepCarryMs = null;
    this.pushingAgainst = null;
    this.nearestToThem = undefined;
    this.startled = undefined;
    this.lookMs = 0;
    this.hintShown = '';
    this.hintPlate = null;
    this.momentLine = '';
    this.figures.clear();
    this.worldLabels = [];
    this.lookAnswer = new LookAnswer(this, CANOPY_BAND + 0.19);
    this.screenCamera.forget();
    this.inspecting = null;
    this.placing = null;
    this.placingGhost = null;
    this.placingRing = null;
    this.placingTargets = null;
    this.placingDragged = null;
    this.inspectLabel = null;
    this.inspectMark = null;
    this.partner = null;
    this.penPokemon = [];
    this.pressedAtStairMs = 0;
    this.tilemap = null;
    this.furnitureImages = [];
    this.decor = null;
    this.namePrompt = null;
    this.harbourFigures = null;
    this.ownWave = null;
    this.phrasePicker = null;
    this.listAskedMidStep = null;
    this.mapScreen = null;
    this.ownBubble = null;
    this.harbourLife = null;
    this.bayShadow = undefined;
    this.ivysScarecrow = undefined;
    this.championBelt = undefined;
    this.fishing = null;
    this.theCast = undefined;
    this.reeledIn = undefined;
    this.knockScreen = null;
    this.favoursScreen = null;
    this.knockPrompt = null;
    this.boxQuestion = null;
    this.keeperMark = null;
    // Destroyed with the scene that drew him.
    this.rivalAtTheRail = null;
    this.otherTwo = null;
    this.sendOut = null;
    this.arrival = null;
    this.handed = null;
    this.joyIsGlad = undefined;
    this.newFriend = undefined;
    this.cameBack = undefined;
    this.chartGoesUp = undefined;
    this.tradedAcross = undefined;
    this.bookcase = undefined;
    this.abed = undefined;
    this.treeLights = undefined;
    this.joysBall = null;
    this.teamOnTheMachine = false;
    this.handingOver = false;
    this.partnerChosen = null;
    this.harbourMarks = new Map();
    this.thoughts = new Map();
    this.afterSaid = null;
    this.boxClicked = false;
    this.tapRun = new TapRun();
    this.sameWords = new PressedAgain();
    this.doorTold = false;
    this.doorLayout = undefined;
    this.visit = null;
    this.visitEnding = false;
    this.kit = null;
    this.furniture = null;
    this.arenaPanel = null;
    this.telescope = null;
    this.seaGlass = null;
    this.dock = null;
    this.pierMs = 0;
    this.cheer = null;
    this.cheerWords = null;
    this.cheerAfterTheLook = false;
    this.pikachuHome = undefined;
    this.herFather = undefined;
    this.oakAfterTheLook = false;
    this.cloudLook = null;
    this.aimed = null;
    this.portal = null;
    this.edge = null;
    this.inTheGateMs = null;
    this.railTileRead = null;
    this.jump = null;
    this.opening = null;
    this.fogLift = null;
    this.replay = null;
    this.redLineHeld = false;
    this.escortDue = null;
    this.escort = null;
    this.ledToTheRail = false;
    this.ledToTheGlass = false;
    this.hallWalk = null;
    this.upTheHall = null;
    // Its bubble went with the scene before.
    this.tale = null;
    this.toJoysDoor = null;
    this.intoJoysDoor = false;
    this.sentIn = false;
    this.oakGoingHome = null;
    this.wayOnCheckMs = WAY_ON_CHECK_MS;
    this.oakAtTheHouseDoor = null;
    this.followingIn = null;
    this.joysBagWaits = false;
    this.brocksShowWaits = false;
    this.forgetWhoStoodHere();
    this.brocksShow = null;
    this.atJoysCounter = false;
    this.counterBalls = [];
    this.walkers = [];
    this.offTheirBeat = new Set();
    this.missionStamp = null;
    this.boltholeDoor = null;
    this.namePlate = undefined;
    this.houseLabel = undefined;
    this.plateLook = undefined;
    this.openingDoors = undefined;
    this.walkPlan = null;
    // Its picture went with the scene before.
    this.walkMarker = null;
    this.markedPlan = null;
    this.roomTickMs = 0;
    this.landingFollowed = null;
    this.landingsShown = '';
    this.roomShown = null;
    this.pointedBall = null;
    this.railBalls = new Map();
    this.askedBall = null;
    this.railPartners = null;

    const room = data.room === undefined ? undefined : roomNamed(data.room);
    // Never over a game that exists: another tab may have started one since.
    this.choosing = data.choosing === true && room?.id === CHOOSING_ROOM && this.saveManager.load() === null;
    // A visit is to somebody's house and nowhere else: their house is drawn
    // from their snapshot, read as any save is, and everything in it is
    // theirs by name.
    this.visit = room && data.visit && isHomeRoom(room.id) ? data.visit : null;
    this.keepVisitWatch();
    if (room) {
      const visit = this.visit;
      this.roomBuiltAt = new Date();
      // Oak stands at the rail with the balls while a new game chooses its
      // partner there, while he hands it over (`base/starterTable.ts`), and
      // while his lab is under the harbour's cloud (`base/harbourCloud.ts`).
      const drawn = buildRoom(room, visit ? visit.game : loaded, this.roomBuiltAt, {
        choosing: this.choosing,
        oakAtTheRail: this.oakStandsAtTheRail(data, visit ? visit.game : loaded, visit !== null),
      });
      const built = visit
        ? {
            ...drawn,
            things: drawn.things.map((thing: RoomThing) => ({ ...thing, name: visitorThingName(thing.name, visit.ownerName) })),
          }
        : drawn;
      this.place = {
        width: room.width,
        height: room.height,
        layers: built.layers,
        collision: built.collision,
        sources: built.sources,
        room: built,
      };
      this.fixtures = [];
      this.terrain = null;
      this.fishable = null;
      // In through the door, onto the mat, facing the keeper - or back where
      // they were standing, if a screen opened from inside the room is what
      // they have just backed out of - or on the stair mat they have just
      // climbed to, facing away from the stairs.
      const climbedTo =
        data.stairsFrom === undefined ? undefined : stairArrival(data.stairsFrom as BaseRoom['id'], room);
      // Home from a raid is back on the rim, where it left from.
      const fromTheRaid = data.arrival === 'raid' ? (lastJumpedFrom ?? RUNNER_AT_THE_RAIL) : undefined;
      const standing =
        data.at !== undefined && built.collision[data.at.y]?.[data.at.x] === false
          ? data.at
          : (fromTheRaid ?? climbedTo ?? room.mat ?? room.stairs[0]?.tile ?? { x: 0, y: room.height - 1 });
      this.currentTile = { ...standing };
      const fence = fromTheRaid ? fenceBeside(fromTheRaid) : null;
      this.facing = fence ? facingTowards(standing, fence) : climbedTo ? 'down' : (data.facing ?? 'up');
      this.archReady = false;
    } else {
      const map = getBaseMapFor(loaded.raidProgress);
      this.place = {
        width: map.width,
        height: map.height,
        layers: map.layers,
        collision: map.collision,
        sources: BASE_TILESET.sources,
        room: null,
      };
      this.fixtures = standingFixtures(loaded.raidProgress.workshopUpgrades, loaded.raidProgress.fixturePlaces);
      this.terrain = map.terrain;
      this.fishable = openWater(map);
      const returning = data.from === undefined ? undefined : doorNamed(data.from);
      // Backing out of the Day-Care's screen stands the player back where they
      // spoke to him, still facing him.
      const standing =
        data.at !== undefined && map.collision[data.at.y]?.[data.at.x] === false ? data.at : undefined;
      this.currentTile = standing
        ? { ...standing }
        : returning
          ? { ...returning.returnTo }
          : { ...BASE_SPAWN };
      // Put in front of a build just placed, facing it (`putItHere`).
      this.facing = standing
        ? (data.facing ?? directionBetween(standing, DAY_CARE_KEEPER.position) ?? 'up')
        : returning
          ? 'down'
          : 'up';
    }
    this.bounds = { width: this.place.width, height: this.place.height };
    this.collision = this.place.collision.map((row) => [...row]);
    // THE HARBOUR's shut places lie under the portal's cloud, and cloud is not
    // walked on (`base/harbourCloud.ts`). Anybody who would arrive in it - a
    // save that stood there before the cloud came in - arrives on the avenue.
    this.cloudOpen = this.place.room ? CLOUD_BANK_COUNT : cloudBanksLifted(loaded.raidProgress);
    this.cloudWondered = false;
    this.shutTheCloud();
    if (!this.place.room && isUnderCloud(this.currentTile, this.cloudOpen)) {
      this.currentTile = { ...BASE_SPAWN };
      this.facing = 'up';
    }

    this.still =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    const detail = this.drawMap();
    this.openTheFront(loaded);
    this.raisePlaytestBoard();
    // Out in the harbour for the first time since a raid, the boat that brought
    // it all home ties up and says so.
    const boatHome = !this.place.room && boatDueHome;
    if (data.arrival === 'raid') {
      boatDueHome = true;
    } else if (boatHome) {
      boatDueHome = false;
    }
    this.boats = null;
    this.rowingBoats = null;
    this.hearth = null;
    this.lightTheHearth();
    if (detail && !this.place.room) {
      this.boats = new FloatingBoats(
        this,
        detail,
        HARBOUR_LANDMARKS.flatMap((landmark) =>
          landmark.floats ? [{ props: landmark.props, ...landmark.floats }] : [],
        ),
        detail.depth + 0.001,
        boatHome && !this.still,
      );
      this.rowingBoats = new FloatingBoats(
        this,
        detail,
        // Each on a swell of its own, by where she is tied up, so no two rise together.
        MOORED_ROWING_BOATS.map((boat) => ({ props: [boat], swellMs: 2_300 + ((boat.x * 137) % 900) })),
        detail.depth + 0.001,
        false,
      );
    }
    // THE RAID ARENA's stands, as full as the save has earned
    // (`colosseumCrowdLayer`): the crowd is its own picture over the
    // colosseum's, so the building is drawn once and the house fills.
    const arenaDoor = doorNamed('raid-arena');
    if (detail && !this.place.room && arenaDoor) {
      const face = doorFace(arenaDoor);
      this.add
        .image(face.x * TILE_SIZE, face.y * TILE_SIZE, RAID_ARENA_CROWD_SHEET.textureKey, colosseumCrowdLayer(loaded.raidProgress.raidRecord))
        .setOrigin(0, 0)
        .setDepth(detail.depth + 0.0005);
    }
    this.hangTheNamePlate();
    this.night = null;
    if (this.tilemap && !this.place.room) {
      const beacon = this.fixtures.find((fixture) => fixture.upgradeId === 'beacon')?.props[0];
      this.night = new HarbourNight(this, {
        now: new Date(),
        map: this.tilemap,
        buildings: [
          ...BASE_DOORS.map((door) => [{ ...door.building, name: door.building.prop }]),
          ...HARBOUR_LANDMARKS.filter((landmark) => !landmark.floats).map((landmark) => landmark.props),
        ],
        boats: this.boats,
        crowns: this.crownBoxes(),
        // The quay's lamps, and FOSSIL AVENUE's fire bowls, which burn day and night.
        lanterns: new Set([...(BASE_TILESET.props.promenadeLamp.brim?.tiles ?? []), ...(BASE_TILESET.props.fireBowl.brim?.tiles ?? [])]),
        // The lamp in the harbour light's glass, under its cap
        // (`harbourLight` in `scripts/draw-promenade.mjs`).
        beacon: beacon
          ? { x: (beacon.x + BASE_TILESET.props[beacon.name].width / 2) * TILE_SIZE, y: beacon.y * TILE_SIZE + 12 }
          : null,
      });
    }
    // Over every layer of the town, and taking the night's wash as the crowns do.
    this.cloud?.destroy();
    this.cloud = null;
    if (this.tilemap && !this.place.room && this.cloudOpen < CLOUD_BANK_COUNT) {
      this.cloud = new HarbourCloudView(this, this.cloudOpen, {
        wash: harbourWash(new Date()),
        still: this.still,
        standing: this.standingInTheSpill(this.tilemap),
      });
      const cloud = this.cloud;
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        cloud.destroy();
        if (this.cloud === cloud) {
          this.cloud = null;
        }
      });
    }
    this.drawSprites();
    this.drawFurniture();
    this.drawOddities();
    this.drawWallMap();
    this.hallDoors = null;
    this.railGate = null;
    this.hallStoneLit = 16;
    this.hallStoneTiles = null;
    this.arena = this.place.room?.pit ? this.openTheHall(loaded) : null;
    // Every room is walked by a finger, and answers a pointer on what is in it; the hall listens for itself (`openTheHall`).
    if (this.place.room && !this.place.room.pit) {
      this.listenForPointerInRoom();
    }
    if (!this.place.room) {
      this.listenForPointerInYard();
    }
    this.rivalFigure = null;
    this.rivalHere = null;
    this.rivalAt = RIVAL_TILE;
    this.leaderFigures = [];
    this.leadersHere = [];
    this.pitCoinMs = 0;
    this.railStandMs = 0;
    this.pitGiftDueMs = 0;
    this.pitGiftImage = null;
    this.pitGiftFlight = null;
    this.createFigures();
    this.handingOver = data.chose !== undefined;
    this.createPlayer();
    this.posters = null;
    this.putThePostersUp();
    // Somebody else's partner arrives where this player's own could, and never on top of it.
    this.harbourFigures = new HarbourFigures(
      this,
      undefined,
      (tile) => this.partnerCanStand(tile) && !this.partnerAt(tile),
      () => this.collision[0].length * TILE_SIZE,
    );
    this.createPartner(data);
    this.zoomies = null;
    this.zoomiesDue = this.partnerCannotBelieveIt(data);
    if (data.throughDoor && this.place.room === null) {
      this.doorsHere()?.cameOut(nextTileFromDirection(this.currentTile, 'up'));
    }
    harbour()?.stand(
      this.harbourWhere(),
      this.currentTile,
      this.facing,
      houseName(),
      partnerOf(this.savedGame.stash)?.species ?? null,
      readLook(this.savedGame.raidProgress.look),
      this.wornPack(),
      shownClass(this.savedGame.raidProgress.dojo),
      this.wornHonours(),
    );
    this.createCaptions();
    this.createDialogBox();
    this.createHint();
    this.railPartners = this.choosing ? new PartnersAtTheRail(this, this.still, () => this.railPartnersStandAt()) : null;
    this.bindControls();
    // A direction still held from the step that came through the door is not
    // a step in here: it has to be let go and pressed again. That is what
    // stops the key that walked in off the mat walking straight back out.
    this.spentPresses.spendHeld(this.directionKeys());
    this.configureCamera();
    // Built again at YES with the partner in it, the hall comes back under the
    // view it was left under, lifted for the box along the foot as it was.
    this.hallView = data.heldView ?? hallViewAt({ x: 0, y: 0 });
    this.peekPressMs = 0;
    this.peeking = false;
    this.leaningOver = false;
    this.wasLeaningOver = false;
    this.settleHallCamera(0, data.heldView === undefined);
    // A new game's first look at the hall comes down to that view from over the pit.
    if (opensWithAFirstLook({ choosing: this.choosing, held: data.heldView !== undefined, hasPit: this.arena !== null, still: this.still })) {
      const camera = this.cameras.main;
      this.opening = {
        elapsedMs: 0,
        rest: { view: { x: camera.scrollX + Math.floor(camera.width / 2), y: camera.scrollY + Math.floor(camera.height / 2) }, eye: this.figureMiddle() },
        tapped: false,
      };
      this.showOpening(0);
    }
    // Phaser works the camera's view out as it draws, so until the first frame
    // `worldView` is wherever the camera was before it was placed: a box said on
    // arriving (Oak's first words at the rail) was seated clear of nobody and
    // came down over the player. Worked out now, it is what the first frame shows.
    this.cameras.main.preRender();
    // The dialogue box and the hint are anchored to the screen, and the camera
    // centres a small room in it, so a resized window re-does both.
    const relayout = (): void => this.layoutForStage();
    this.scale.on(Phaser.Scale.Events.RESIZE, relayout);
    // A room drawn twice over sends each thing to the camera that draws it (`ScreenCamera.route`), every frame.
    const route = (): void => this.screenCamera.route();
    this.events.on(Phaser.Scenes.Events.PRE_RENDER, route);
    const clicked = (pointer: Phaser.Input.Pointer, over: readonly Phaser.GameObjects.GameObject[]): void => this.clickOnWords(pointer, over);
    this.input.on('pointerdown', clicked);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off('pointerdown', clicked);
      this.scale.off(Phaser.Scale.Events.RESIZE, relayout);
      this.events.off(Phaser.Scenes.Events.PRE_RENDER, route);
      // Decorating listens on the canvas itself, which outlives the scene.
      this.decor?.release();
      this.decor = null;
      // The name screen is a page element, which outlives the scene too.
      this.namePrompt?.destroy();
      this.namePrompt = null;
      this.seaGlass?.destroy();
      this.seaGlass = null;
      this.dock?.destroy();
      this.dock = null;
      this.cheer?.destroy();
      this.cheer = null;
      // Through a door the harbour hears where the player is again in a moment;
      // to a menu or a raid, it says they are not standing anywhere.
      harbour()?.away();
      this.harbourFigures?.destroy();
      this.harbourFigures = null;
      // Out of the house - or only up or down its stairs, which the door
      // does not count as going out (`harbour/houseDoor.ts`).
      if (this.doorTold) {
        harbourHouses()?.door.out();
      }
      this.railPartners?.destroy();
      this.railPartners = null;
      this.knockScreen?.destroy();
      this.knockScreen = null;
      this.favoursScreen?.destroy();
      this.favoursScreen = null;
      this.panelLean.setCover(0);
      this.knockPrompt?.prompt.destroy();
      this.knockPrompt = null;
      this.boxQuestion?.prompt.destroy();
      this.boxQuestion = null;
      this.furniture?.destroy();
      this.furniture = null;
      this.yardWayMark?.destroy();
      this.yardWayMark = null;
      this.runnerWayMarks?.destroy();
      this.runnerWayMarks = null;
      this.arena?.destroy();
      this.portal?.destroy();
      this.portal = null;
      this.jump?.dive?.destroy();
      this.edge?.destroy();
      this.edge = null;
      this.fogLift?.sign.destroy();
      this.fogLift = null;
      this.replay = null;
      this.redLineHeld = false;
      this.hallSign?.destroy();
      this.hallSign = null;
      this.closeHallPanel();
      if (typeof document !== 'undefined') {
        this.game.canvas.style.cursor = '';
      }
    });
    // Built again under the view it was left under, it is the same picture: nothing to
    // fade. Come in through the title's cloud, the cloud clearing is its fade.
    if (data.nextAtTheRail !== undefined && data.nextAtTheRail !== 'black') {
      this.cameras.main.fadeIn(FILM_BACK_MS, ...COMES_BACK_FROM[data.nextAtTheRail]);
    } else if (!data.heldView && !cloudPassUp()) {
      this.cameras.main.fadeIn(160, 0, 0, 0);
    }
    this.ready = true;
    // Come in from the title through the cloud, it clears once this has drawn.
    cloudPassLanded();
    // Home from a raid, the boat says so.
    if (boatHome) {
      audioManager.play('shipHorn');
    }
    this.ledToTheGlass = this.arena !== null && this.oakShowsTheFirstGym(data, this.savedGame);
    this.ledToTheRail = this.arena !== null && data.escort === 'rail' && !this.visit && !this.ledToTheGlass;
    this.showTheWayToTheArena();
    if (this.ledToTheRail || this.ledToTheGlass) {
      this.oakLeadsYouUpTheHall();
    }
    this.layThePitGift();
    this.standTheRival(data.bout ? hunterRival(data.bout.rival) : undefined);
    // The rival and the leaders stand after the partner arrived: one that came
    // in on a tile of theirs steps off it (the playtest board stands the player
    // facing a leader, which is where a partner arrives in front of them).
    const arrived = this.partner as PartnerFigure | null;
    const arrivedOn = arrived?.standingTile();
    if (arrived && arrivedOn && this.isBlocked(arrivedOn)) {
      arrived.standAt(arrivalPlace(this.currentTile, this.facing, (tile) => this.partnerCanStand(tile), false, arrived.species));
    }
    this.hangTheBanner();
    if (data.bout) {
      this.tellTheBout(data.bout, boutWent);
    }
    if (data.practice) {
      this.tellThePractice(data.practice);
    }
    // Home from the first raid, Oak takes the player to Joy, and home with the
    // partner fainted, to her door (`base/oakEscort.ts`), once whatever coming
    // home holds the view for is done.
    this.railMeeting = this.arena !== null && !this.choosing && data.chose === undefined ? this.whoIsAtTheRail(data) : undefined;
    // Sent for a PIDGEY, or home with it: MISSION 1 is all there is in the hall until JOY has run in (`hub/pidgeyMission.ts`).
    this.pidgeyBeat = this.whatThePidgeyIsFor(data);
    this.escortDue = this.arena !== null && !this.railMeeting && !this.visit && !this.choosing && data.chose === undefined ? this.oakTakesYouTo(data) : null;
    if (this.arena && data.arrival === 'raid') {
      this.crowdHeardFrom(data.raidMood);
      if (data.closeCall) {
        this.hallSign ??= new PlaceNameSign(this, undefined, () => this.portal?.rimOnScreen() ?? null);
        this.hallSign.show(data.closeCall);
      }
      const gotOut = data.raidMood !== 'groan';
      this.beginFogLift(gotOut);
      // A raid with nobody in it is nothing to play back, and JOY is on her way.
      if (this.pidgeyBeat === undefined) {
        this.beginReplay(gotOut);
      }
    }
    // Arriving in the harbour - off the title or off the boat, not out of a
    // door - it says its name, as a FireRed town does.
    if (!room && ((data.from === undefined && data.at === undefined) || harbourToBeNamed)) {
      this.placeSign?.show(BASE_PLACE_NAME.toUpperCase());
      harbourToBeNamed = false;
    }
    // And walking in through a door, or up or down the stairs, a room says its
    // own: a small room stood in a black field with nothing to say where you
    // were (the cynic's row 31). Not when put back after a screen or a fight.
    // Opened in one off the title, it says it as the harbour does.
    // Not over the chalk BROCK is about to fill, which it stood across on a small phone: his slate has its name on it.
    if (room && !data.brocksShow && (data.throughDoor === true || data.continued === true)) {
      this.placeSign?.show(room.name.toUpperCase());
    }
    // Back from a keeper's screen, they turn to you with their favour, after
    // whatever the screen handed back to say (`oweFavour`).
    const turnsToYou = this.favourOwedIn(room);
    const gift = data.continued === true && !this.visit && !abandoned && !boutAbandoned ? this.giftToTell() : [];
    if (this.choosing) {
      // Once the first look has come down to the rail, if there is one.
      if (!this.opening) {
        this.oakOpens();
      }
    } else if (data.chose) {
      const chose = data.chose;
      this.sendOutPartner(chose, () => this.handOverPartner(chose, [OAK_AT_THE_RAIL]));
    } else if (data.rivalDue) {
      // Heard as he gets there: no box is up for him to wait behind.
      this.rivalTakesHisBall(rivalStarterFor(data.rivalDue), () => this.oakSendsForAPidgey())();
    } else if (revived) {
      this.say([OAK_BROUGHT_THEM_ROUND], [OAK_AT_THE_RAIL]);
    } else if (abandoned) {
      this.say(abandonedRaidLines(abandoned), []);
    } else if (boutAbandoned) {
      this.say([ABANDONED_BOUT_LINE], []);
    } else if (gift.length > 0) {
      // Closed on the box that said what came back for a thing: said now, and then the way on.
      this.tellTheGift(gift, () => {
        if (room) {
          this.remindOfTheMission();
          return;
        }
        this.theEndIfItHasCome(true);
        this.walkOnInTheYard(data);
      });
    } else if (data.dojoBout && dojoRun) {
      // What she owes comes after the bout's word: at once, or as her counter
      // closes again if the run carries on to its next bout.
      const carryOn = (mode: DojoRunMode): void => {
        if (room && turnsToYou) {
          this.oweFavour(room, 'battle-arena');
        }
        this.openDojoCounter(mode);
      };
      this.say(
        [runWent?.line ?? (data.dojoBout.won ? 'You won the bout!' : 'You lost the bout.')],
        [DOJO_RECEPTIONIST.position],
        runWent?.carriesOn ? () => carryOn(dojoRun.mode) : turnsToYou,
      );
    } else if (data.dojoBout) {
      this.say(
        [settlementLine(dojoFoe(data.dojoBout.opponent, classOf(dojoWent?.record)), data.dojoBout.won, dojoWent)],
        [DOJO_RECEPTIONIST.position],
        turnsToYou,
      );
    } else if (room && data.joysBag && room.id === JOY_HOME) {
      // Led in by Joy with her bag: she is at her counter, and they walk up to it.
      this.joyTakesHerBag();
    } else if (room && data.brocksShow && room.id === BROCK_HOME) {
      // Led in by Brock with his crate home: he is at his bench, and they walk up to it.
      this.brockShowsYouRound();
    } else if (room && data.joySeesYou && room.screen) {
      // Walked to her door by Oak, the partner fainted: she speaks as they come in.
      this.speakToKeeper(room, room.screen);
    } else if (data.said?.length) {
      const speaker = room ? (room.keeper?.position ?? data.saidBy) : (data.saidBy ?? DAY_CARE_KEEPER.position);
      const rail = data.putDown ? backToTheRail : null;
      if (data.traded && speaker) {
        this.sayTraded(data.said, speaker, data.traded, turnsToYou);
      } else if (data.cameBack && speaker) {
        this.sayCameBack(data.said, speaker, data.cameBack, turnsToYou);
      } else {
        this.say(data.said, speaker ? [speaker] : [], rail ? () => this.backFromBrocks(rail) : turnsToYou);
      }
    } else if (turnsToYou) {
      turnsToYou();
    } else if (!room && !this.visit && !isPlaytestRun() && everyGymBeatenDue(this.savedGame.raidProgress)) {
      // Two big moments never at once: a bank of cloud lifting on the way out
      // is watched first, and the ending plays when the view is back.
      if (cloudBanksEarned(this.savedGame.raidProgress) > cloudBanksLifted(this.savedGame.raidProgress)) {
        this.cheerAfterTheLook = true;
      } else {
        this.beginCheer();
      }
    } else if (this.theEndIfItHasCome(data.continued)) {
      // It has the yard to itself.
    } else if (!room && !this.visit && mapsMovedNews(this.savedGame.raidProgress)) {
      this.hearFirstWords('moved');
      this.say(FIRST_WORDS.moved.lines, []);
    } else if (!room && !this.visit && heldLandingNews(this.savedGame.raidProgress)) {
      const news = heldLandingNews(this.savedGame.raidProgress)!;
      this.hearFirstWords(news);
      this.say(FIRST_WORDS[news].lines, []);
    } else if (this.ledToTheGlass && data.escort !== 'rail') {
      // Walked in on their own, and there he is on the mat: he says where before he goes.
      this.say(namedLines(FIRST_WORDS.firstGym, FIRST_WORDS.firstGym.lines), []);
    }
    if (this.visit) {
      if (data.stairsFrom === undefined) {
        this.say(visitWelcomeLines(this.visit.ownerName), []);
      }
    }
    if (data.placing && !room && !this.visit) {
      this.beginPlacing(data.placing);
    }
    this.workshopOpens = data.build !== undefined && room?.screen === 'workshop';
    if (data.build !== undefined && this.workshopOpens) {
      const { build } = data;
      this.time.delayedCall(0, () => this.openWorkshop(build));
    }
    // Back in Brock's workshop from his screen, or healed in Joy's, with Oak waiting outside: the way out to him is shown.
    const doneHere = room?.id === BROCK_HOME ? !data.brocksShow : room?.id === JOY_HOME && data.said !== undefined;
    if (doneHere && oakWaitsOutside?.door === room?.id) {
      this.showTheWayOutToOak();
    }
    if (room && data.continued === true && gift.length === 0) {
      // In the hall by the rail, where the first two missions' games are come back to (`base/continueAtTheRail.ts`).
      this.remindOfTheMission();
    }
    if (!room) {
      standsAtTheRail = null;
      if (!data.placing && !data.putDown) {
        backToTheRail = null;
      }
      // The square's cloud waits for Joy's healing while she is the one to see,
      // and the house's for its key handed to the POLICEMAN (`base/oakEscort.ts`):
      // with Oak, out of the hall, he walks them to the keeper now, and back in
      // the yard any other way, Oak is waiting there with them.
      if (gift.length === 0) {
        this.walkOnInTheYard(data);
      }
      // Out of Joy's or Brock's door with the thing handed over: Oak waited there, and walks them on.
      const oakWaits = oakWaitsOutside;
      oakWaitsOutside = null;
      // Out of hers with her bag still in hand, walked out before she took it, he has gone: she takes it when spoken to.
      const bagStillInHand = oakWaits?.door === JOY_HOME && this.favourHere('stash')?.kind === 'thanks';
      if (oakWaits && data.from === oakWaits.door && !this.visit && !this.escort && !this.toJoysDoor && !bagStillInHand) {
        this.oakMeetsYouAtTheDoor(oakWaits.at, oakWaits.door);
      }
      // Back in the yard, out of THE BOLTHOLE or from a screen: Oak waited by its door with his own want.
      const oakAtTheDoor = oakWaitsAtTheHouseDoor;
      oakWaitsAtTheHouseDoor = null;
      if (oakAtTheDoor && !this.visit && !this.escort && !this.toJoysDoor) {
        this.oakMeetsYouAtTheHouseDoor(oakAtTheDoor);
      }
      // Back in the yard from a room gone into on one of his walks round: he waited there.
      const waits = oakWaitsFor;
      if (waits && !this.visit && !this.escort && !this.toJoysDoor) {
        const stillThere =
          waits.leg === 'door'
            ? hasLifted('bolthole', cloudBanksLifted(this.savedGame.raidProgress)) && this.oakAtTheHouseDoor === null
            : this.shoreKeeper?.mission.bank === waits.bank;
        if (stillThere) {
          this.oakWaitsThere(waits.leg);
        } else {
          oakWaitsFor = null;
        }
      }
    }
    // Somebody waving at this player: a hand over them, and a "hi!" to say so.
    harbour()?.link.whenWavedAt(() => audioManager.play('harbourWave'));
    // Another player's browser saying it knocked here: look at the door now.
    // Or, from the owner of the house this player is visiting, that the visit
    // may have changed: ask about it now.
    harbour()?.link.whenNudged((from, gone) => {
      const houses = harbourHouses();
      if (gone) {
        houses?.door.withdrawn(gone);
      } else if (houses?.visit?.ownerId === from) {
        houses.visit.nudged();
      } else {
        houses?.door.knocked();
      }
    });
  }

  public update(time: number, deltaMs: number): void {
    if (!this.ready) {
      return;
    }
    // A walk dropped for any reason - a key, a door, a box - takes its ring with it.
    if (this.walkMarker?.heading && this.walkPlan !== this.markedPlan) {
      this.walkMarker.clear();
    }
    this.walkMarker?.update(deltaMs);
    this.frameTime = time;
    const shared = harbour();
    shared?.tick(time, deltaMs);
    const talk = harbourTalk();
    talk.tick(time);
    // The harbour's regulars (`base/harbourBots.ts`) keep the clock wherever
    // the player is, and are drawn beside the real players out in the yard,
    // saying whatever they said back to this player (`base/harbourTalk.ts`).
    const regulars = harbourRegulars();
    const watcher = this.regularsWatcher();
    regulars?.tick(regularsClock(deltaMs, requestedTestMode() !== 'off'), deltaMs, watcher);
    this.watchFrontDoor(time);
    this.watchVisit(time);
    this.tickHeldRoom(time, deltaMs);
    if (this.jump) {
      this.advanceJump(deltaMs);
      this.animateTiles(deltaMs);
      return;
    }
    if (this.opening) {
      this.advanceOpening(deltaMs);
      this.animateTiles(deltaMs);
      return;
    }
    if (!this.place.room?.pit) {
      this.panelLean.settle(deltaMs);
    }
    this.updateWalkers(deltaMs);
    this.thoughtGoesWithOak();
    if (this.arrival && !this.arrival.shown.update(deltaMs)) {
      this.arrival = null;
    }
    if (this.otherTwo && !this.otherTwo.update(deltaMs)) {
      this.otherTwo = null;
    }
    if (this.handed && !this.handed.update(deltaMs)) {
      this.handed = null;
    }
    if (this.joyTells && !this.joyTells.update(deltaMs)) {
      this.joyTells = null;
    }
    this.tendTheBed(deltaMs);
    this.treeLights?.update(deltaMs);
    if (this.meowth && !this.meowth.update(deltaMs)) {
      this.meowth = null;
    }
    this.newFriend?.update(deltaMs);
    this.tradedAcross?.update(deltaMs);
    if (this.cameBack?.update(deltaMs) === false) {
      this.cameBack = undefined;
    }
    if (this.theCast && !this.theCast.update(deltaMs, !this.dialogBox.visible)) {
      this.theCast = undefined;
    }
    if (this.reeledIn && !this.reeledIn.update(deltaMs)) {
      this.reeledIn = undefined;
    }
    this.joysBall?.update(deltaMs);
    if (this.joyIsGlad && !this.joyIsGlad.update(deltaMs)) {
      this.joyIsGlad = undefined;
    }
    this.tendTheHallWalk();
    this.missionStamp?.update(deltaMs);
    this.posters?.update(deltaMs);
    this.boltholeDoor?.update(deltaMs, this.currentTile);
    if (this.boltholeDoor?.gone) {
      this.boltholeDoor = null;
    }
    this.namePlate?.update(deltaMs);
    this.lookAtThePlate(deltaMs);
    this.watchPikachuHome(deltaMs);
    this.updateWalking(deltaMs);
    this.tendDoors(deltaMs);
    this.tellTheTale(deltaMs);
    this.clearThoughtsOffThePlayer();
    // After the walk, so every figure and name is seated against where this
    // player is this frame rather than where they were last frame.
    if (shared || regulars) {
      if (this.harbourFigures) {
        this.harbourFigures.namesShown = mapTooltipsOn() || isLooking(this.lookMs, this.controls.look.isDown);
      }
      this.harbourFigures?.update(
        [
          ...(shared?.figuresHere() ?? []),
          ...(watcher ? (regulars?.figures(watcher.place) ?? []) : []).map((figure) => {
            // Nobody talks over a box being read, as nobody walks off during
            // one: a call half under the box could not be read either (the
            // veteran hunt of 2 Dec 2026, "CUTE POKéMON!" under Joy's words).
            const saying = this.dialogBox.visible ? undefined : talk.saying(figure.id, time);
            return saying ? { ...figure, saying } : figure;
          }),
        ]
          .filter((figure) => !this.underCloud(figure.tile) && !(figure.toward && this.underCloud(figure.toward)))
          // Nobody walks into Joy's healing: a regular's Venusaur stood on the
          // line before her for the whole of it (fresh-player playtest, 2 Dec 2026).
          .filter((figure) => !this.onTheEscortsStage(figure.tile) && !(figure.behind && this.onTheEscortsStage(figure.behind)))
          // Somebody just out of the cloud has their partner arrive beside them,
          // not trail out of a shut bank with half of it poking over the edge.
          .map((figure) => (figure.behind && this.underCloud(figure.behind) ? { ...figure, behind: null } : figure)),
        this.player,
        this.harbourLife?.standing('person') ?? [],
      );
    }
    this.animateTiles(deltaMs);
    this.listenToTheSea(deltaMs);
    this.noticePlace(deltaMs);
    this.watchThePit(deltaMs);
    if (!this.still) {
      this.boats?.update(deltaMs);
      this.rowingBoats?.update(deltaMs);
      this.hearth?.update(deltaMs);
      this.night?.update(deltaMs);
    }
    // The square the first breath left grey wakes at the player's first step on
    // it - or from Joy, when her healing is what breathed it (`advanceEscort`).
    if (this.cloud?.frozen && !this.escort && cloudBankIndexAt(this.currentTile) === 0) {
      this.cloud.stepped(this.currentTile);
    }
    this.cloud?.update(deltaMs);
    this.settleRailPartners(deltaMs);
    this.settleHeadMark();
    this.settleOwnWave(deltaMs);
    this.settleOwnBubble();
    this.bird?.update(deltaMs);
    this.partnerOutOfItsBall();
    this.partnerFollowsThroughTheDoor(deltaMs);
    this.sendThePartnerToBed();
    this.partnerGoesRoundYou();
    this.partner?.update(deltaMs);
    if (this.zoomies && this.partner && !this.zoomies.update(deltaMs, this.partner.place.tile, this.partner.wayToBed.length > 0, this.partner.flyingLeap)) {
      this.zoomies = null;
    }
    this.wanderPen(deltaMs);
    this.garden?.update(deltaMs, this.dialogBox.visible || this.boxQuestion !== null, (tile) => this.someoneElseOn(tile));
    // The harbour's people keep their beats, and stand still while anything
    // is being read: somebody who walked off mid-sentence leaves their words
    // hanging in the air.
    this.bayShadow?.update(deltaMs);
    this.ivysScarecrow?.update(deltaMs);
    this.harbourLife?.update(
      deltaMs,
      this.dialogBox.visible ||
        this.boxQuestion !== null ||
        (this.cloud?.frozen ?? false) ||
        this.leaving ||
        this.namePrompt !== null ||
        this.knockScreen !== null ||
        this.favoursScreen !== null,
      (tile) => this.someoneElseOn(tile),
      this.guideWatching(),
    );
    this.placeHarbourMarks();
    // Seated last, against this frame's figures: seated before the partner's
    // frame, a bubble it had just put up was a frame late into the seating and
    // a caption was drawn across it for that frame.
    this.containWorldLabels();
    // And the way mark after them, against this frame's captions: placed
    // before, it stood on a caption for the frame that caption arrived.
    this.tendTheWayMarks(deltaMs);
    this.speaking?.update(deltaMs, this.dialogBox, this.player);
    // Last of all, against where every figure stands this frame.
    this.keepFiguresWholeAtTheCloud();
  }

  private updateWalking(deltaMs: number): void {
    if (this.placing) {
      this.edgeScrollPlacing(deltaMs);
      this.handlePlacingInput();
      return;
    }
    const stepCarryMs = this.stepCarryMs;
    this.stepCarryMs = null;
    // Leaning over the fence lasts only as long as a frame asks for it (`leanOverTheRail`).
    const peekPressedMs = this.peekPressMs;
    this.peekPressMs = 0;
    this.peeking = false;
    this.leaningOver = false;
    const looked = this.keyPresses.justPressed(this.controls.look);
    if (looked) {
      this.learnKey('look');
      this.lookAnswer?.ask();
    }
    this.lookMs = advanceLookMs(this.lookMs, looked, deltaMs);
    this.dialogBox.update(deltaMs);
    // A box seated at the top takes the place's board down rather than cover half of it.
    const talking = this.dialogBox.visible ? speechGround(this.scale, this.dialogBox) : null;
    this.placeSign?.giveWayTo(talking);
    this.hallSign?.giveWayTo(talking);
    this.missionStamp?.giveWayTo(talking);
    // And so does the quick-phrase list, which goes wide and short to keep off the player.
    const phrases = this.phrasePicker?.rect ?? null;
    this.placeSign?.giveWayTo(phrases);
    this.hallSign?.giveWayTo(phrases);

    if (this.leaving || this.resting || this.namePrompt || this.plateLook || this.knockScreen || this.favoursScreen || this.arenaPanel) {
      this.closePhrases();
      return;
    }

    if (this.telescope) {
      this.closePhrases();
      this.advanceTelescope(deltaMs);
      return;
    }

    if (this.seaGlass) {
      this.closePhrases();
      this.advanceSeaGlass(deltaMs);
      return;
    }

    if (this.dock) {
      this.closePhrases();
      if (!this.dock.update()) {
        this.dock = null;
        this.pierMs = Number.NEGATIVE_INFINITY;
        this.spentPresses.spendHeld(this.directionKeys());
        this.showMoment();
      }
      return;
    }

    // At the edge, until they jump or step away: and as the view goes, the hall has its keys back.
    if (this.edge) {
      this.closePhrases();
      this.advanceEdge(this.edge, deltaMs);
      if (this.edge && !this.edge.leaving) {
        return;
      }
    }

    if (this.tendTheBookcase(deltaMs) || this.tendTheChart(deltaMs)) {
      this.closePhrases();
      return;
    }

    if (this.cheer && this.advanceCheer(deltaMs)) {
      this.closePhrases();
      return;
    }

    // The partner coming out of its ball at the rail: the player watches.
    if (this.sendOut) {
      this.closePhrases();
      this.advanceSendOut(deltaMs);
      return;
    }

    // Words said on arriving are read first (the first-hour plan: "Today's
    // result card first ... and Oak gets his parcel. Then the pit plays the raid
    // back"): the cloud and the replay wait under them, and go on after.
    if (this.homecomingHeld && !this.dialogBox.visible) {
      const cut = this.advanceHomecoming(deltaMs);
      // Put away with it the frame it ends, so nothing it opened on to stands under a SKIP.
      this.showBeatSkip();
      if (this.homecomingHeld) {
        return;
      }
      // The press that took the view back is also what it was pressed for: home,
      // SPACE, ENTER is the whole cost of going again, new ground or not - unless
      // somebody is about to speak, whose words would open over the card.
      if (cut === 'interact' && !this.somebodyIsDue) {
        this.tryInteract();
        return;
      }
    }

    if (this.phrasePicker) {
      if (this.dialogBox.visible || this.knockPrompt || this.boxQuestion || this.fishing || this.decor || this.targetTile) {
        this.closePhrases();
      } else {
        this.handlePhraseInput();
        return;
      }
    }

    if (this.knockPrompt) {
      this.handleKnockPromptInput();
      return;
    }

    if (this.boxQuestion) {
      this.sameWords.stillUp(this.time.now);
      const { prompt, answer, keysFrom = 0 } = this.boxQuestion;
      // ESC is NOT NOW, as B is NO on FireRed's YES/NO box.
      this.steerPrompt(prompt, () => answer(false), this.time.now >= keysFrom);
      return;
    }

    if (this.fishing) {
      this.advanceFishing(deltaMs);
      return;
    }

    if (this.dialogBox.visible) {
      this.sameWords.stillUp(this.time.now);
      // What the step ended on is being read, and that is not what the key asked for.
      this.listAskedMidStep = null;
      this.showTalkHint();
      this.handleDialogInput();
      return;
    }

    // BLUE taking his ball off the rail: the player watches.
    if (this.rivalAtTheRail) {
      return;
    }

    // The camera away watching a part of the harbour wake: the player waits for it.
    if (this.cloudLook) {
      return;
    }

    // The crowd has the view and somebody is waiting to speak: a press is done with
    // the crowd and nothing more, and it is their turn (`somebodyIsDue`).
    if (this.somebodyIsDue && this.crowdLookMs > 0) {
      if (this.anyKeyPressed()) {
        this.crowdLookMs = 0;
      }
      return;
    }

    // Home from the first raid, or with the partner fainted, Oak takes the player to Joy, and they are taken.
    if (this.escortDue && !this.leaving && this.crowdLookMs <= 0) {
      const to = this.escortDue;
      this.escortDue = null;
      this.oakTakesYouToJoy(to);
      return;
    }
    // Home with somebody's thing, or back from BROCK's, and they are at the rail to be spoken to.
    if (this.railMeeting && !this.leaving && this.crowdLookMs <= 0) {
      const about = this.railMeeting;
      this.railMeeting = undefined;
      this.metAtTheRail(about);
      return;
    }
    // Sent for a PIDGEY, or home with it.
    if (this.pidgeyBeat && !this.leaving && this.crowdLookMs <= 0) {
      const beat = this.pidgeyBeat;
      this.pidgeyBeat = undefined;
      if (beat === 'catch') {
        this.oakSendsForAPidgey();
      } else {
        this.pidgeyFindsJoy();
      }
      return;
    }
    // The PIDGEY out of its ball, and JOY on her way in behind it: the player watches.
    if (this.pidgeyOut) {
      this.pidgeyOut.update(deltaMs);
      return;
    }
    // And for the half second the view takes to step back, or a jump cut it short.
    if (this.closeUp && !this.closeUpOn) {
      return;
    }
    // Shown his workshop, and his screen put down: back to the rail he took them from.
    if (backToTheRail && this.place.room?.room.id === BROCK_HOME && !this.brocksShowWaits && !this.brocksShow && !this.workshopOpens && !this.leaving) {
      this.backFromBrocks(backToTheRail);
      return;
    }
    // Walking up to Oak where he waits, the frame goes on to the player's own keys (`walkingWithOak`); walked by him, it does not.
    if (this.escort && !this.advanceEscort(deltaMs)) {
      return;
    }
    if (this.toJoysDoor) {
      this.advanceDoorEscort(this.toJoysDoor, deltaMs);
      return;
    }
    // Up the hall behind Oak: their steps are his to take until they are at the rail (`walkUpTheHall`).
    if (this.upTheHall) {
      this.walkUpTheHall(deltaMs);
      return;
    }
    if (this.brocksShow) {
      this.brocksShow.update(deltaMs);
      return;
    }
    if (this.atJoysCounter) {
      return;
    }

    if (this.inspecting?.by === 'keys') {
      this.handleInspectInput();
      return;
    }

    if (this.decor) {
      this.updateDecorating();
      return;
    }

    this.dropWalkPlanOnBack();

    // What is left of this frame for walking, and the game time a step that
    // finished part-way through a frame hands to the step that follows it.
    let frameLeftMs = deltaMs;
    let carriedMs = stepCarryMs;
    if (this.targetTile) {
      if (this.keyPresses.justPressed(this.controls.favours)) {
        this.listAskedMidStep = 'favours';
      } else if (this.keyPresses.justPressed(this.controls.things)) {
        this.listAskedMidStep = 'things';
      } else if (this.keyPresses.justPressed(this.controls.team)) {
        this.listAskedMidStep = 'team';
      } else if (this.keyPresses.justPressed(this.controls.dex)) {
        this.listAskedMidStep = 'dex';
      } else if (this.keyPresses.justPressed(this.controls.map)) {
        this.listAskedMidStep = 'map';
      } else if (this.keyPresses.justPressed(this.controls.talk)) {
        this.listAskedMidStep = 'talk';
      }
      this.advanceStep(deltaMs);
      // A step that ends part-way through a frame walks straight on into the
      // next one in the same frame, as `WorldScene` does and for the same
      // reason: begun on the following frame, a held walk judders once a tile.
      // A door the step went through owns the frame, and so would anything
      // else the guards above answer first.
      if (this.targetTile || this.stepCarryMs === null || this.leaving || this.dialogBox.visible || (this.escort && !this.walkingWithOak())) {
        return;
      }
      carriedMs = this.stepCarryMs;
      this.stepCarryMs = null;
      frameLeftMs = 0;
    }

    if (this.stoodInTheGate(deltaMs)) {
      return;
    }

    this.showMoment();

    if (this.isInteractionPressed()) {
      this.pressOk();
      return;
    }

    const asked = this.listAskedMidStep;
    this.listAskedMidStep = null;
    if (this.keyPresses.justPressed(this.controls.favours) || asked === 'favours') {
      this.openFavours();
      return;
    }

    if (this.keyPresses.justPressed(this.controls.things) || asked === 'things') {
      this.openThings();
      return;
    }

    if (this.keyPresses.justPressed(this.controls.team) || asked === 'team') {
      this.openTeam();
      return;
    }

    if (this.keyPresses.justPressed(this.controls.dex) || asked === 'dex') {
      this.openPokedex();
      return;
    }

    if (this.keyPresses.justPressed(this.controls.map) || asked === 'map') {
      this.openMap();
      return;
    }

    if (this.keyPresses.justPressed(this.controls.talk) || asked === 'talk') {
      this.openPhrases();
      return;
    }

    if (this.keyPresses.justPressed(this.controls.decorate) && this.place.room?.home) {
      this.decorateHere();
      return;
    }

    if (this.keyPresses.justPressed(this.controls.coin) && this.arena) {
      this.tossACoin();
    }

    const held = this.readInput();
    // An arch is only gone back through once the key that came through it is let go.
    if (!held.up && !held.down && !held.left && !held.right) {
      this.archReady = true;
    }
    const input = this.followWalkPlan(held);
    if (input === null) {
      return;
    }
    const room = this.place.room?.room;
    // The way out of a room is the way out of every FireRed room: down off
    // the mat, into the dark the door is in.
    if (room && input.down && this.onMat(room)) {
      this.leaveRoom(room);
      return;
    }
    // An arch is gone through the same way, by a push into the wall it is cut in.
    const arch = room ? stairAt(room, this.currentTile) : undefined;
    if (room && arch?.push && this.archReady && input[arch.push.key]) {
      this.climb(room, arch.to);
      return;
    }
    const planned = planNextGridStep({
      position: this.currentTile,
      facing: this.facing,
      input,
      bounds: this.bounds,
      isBlocked: (tile) => this.isBlocked(tile),
    });
    // The key towards the pit at the fence leans over it: no step, no slide round, and no bump.
    if (this.leanOverTheRail(planned, input, carriedMs !== null, peekPressedMs + deltaMs)) {
      this.facing = planned.facing;
      this.player.stop();
      this.player.setFrame(getIdleFrame(this.facing));
      return;
    }
    if (this.sitsOnThePier(planned, input, deltaMs)) {
      return;
    }
    const round = this.roundTheStair(planned, input, carriedMs !== null, deltaMs);
    const decision = round.side
      ? { facing: round.side, target: nextTileFromDirection(this.currentTile, round.side) }
      : planned;
    // The hall's great doors, shut, are not walked into but pushed: the step waits
    // where it is while they swing, and goes on through once they are back.
    if (decision.target && this.hallDoorsBar(decision.target)) {
      this.facing = decision.facing;
      this.pushingAgainst = null;
      this.walkPlan?.steps.unshift(decision.facing);
      this.pushTheDoors();
      this.player.stop();
      this.player.setFrame(getIdleFrame(this.facing));
      return;
    }
    // A step onto the partner swaps places with it, as a follower does: a
    // first press that only turned the player to face it read as being walled
    // in, at doors and in THE BEACH's corner (AI playtests, 22 Nov 2026).
    const pushing = input.up || input.down || input.left || input.right;
    // Into the staircase drawn beside a stair's mat: up it, or down it, as
    // stepping onto the mat is - once the key that came down or up is let go.
    const flight = room && !decision.target && pushing && this.archReady ? flightAt(room, nextTileFromDirection(this.currentTile, decision.facing)) : undefined;
    if (room && flight) {
      this.facing = decision.facing;
      this.player.stop();
      this.player.setFrame(getIdleFrame(this.facing));
      this.climb(room, flight.to);
      return;
    }
    const bump = nextBump(this.pushingAgainst, !decision.target && pushing && !round.waiting ? decision.facing : null);
    this.pushingAgainst = bump.pushingAgainst;
    if (bump.thud) {
      audioManager.play('bump');
      const into = nextTileFromDirection(this.currentTile, decision.facing);
      if (this.underCloud(into)) {
        this.wonderAtTheCloud(into);
      }
    }
    this.facing = decision.facing;

    if (decision.target) {
      this.beginStep(decision.target);
      if (carriedMs !== null) {
        this.advanceStep(frameLeftMs + carriedMs);
      }
      return;
    }

    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
  }

  /**
   * In the hall, the key that points into the pit from the fence (`peekWay`),
   * pressed from standing, is the player leaning over the rail to look down: the
   * camera glides out over the pit for as long as it is held (`base/hallCamera.ts`),
   * and once it has been held `PEEK_AFTER_MS` the figure leans with it, so a tap
   * still only turns them.
   * Walking on into the fence from the last step goes round a curve as it always
   * has (`roundTheStair`), so this never stops a walk. Says whether it was that key.
   */
  private leanOverTheRail(planned: GridStepDecision, input: GridInputState, walkingOn: boolean, heldMs: number): boolean {
    const pressed = input.up || input.down || input.left || input.right;
    if (!this.arena || walkingOn || this.walkPlan || planned.target || !pressed || planned.facing !== peekWay(this.currentTile)) {
      return false;
    }
    this.peekPressMs = heldMs;
    this.peeking = true;
    this.leaningOver = heldMs >= PEEK_AFTER_MS;
    return true;
  }

  /**
   * In the hall, a key held against a stair of its curve goes on round it
   * (`base/arenaWalk.ts`). Walking on from the last step goes straight round; from
   * standing it waits a moment, so a tap only turns the player. `waiting` is that
   * moment, which is no bump: the player is not stopped against anything.
   */
  private roundTheStair(
    planned: GridStepDecision,
    input: GridInputState,
    walkingOn: boolean,
    deltaMs: number,
  ): { readonly side: Direction | null; readonly waiting: boolean } {
    const pressed = input.up || input.down || input.left || input.right;
    const free = pressed && !planned.target && !this.walkPlan;
    const blocked = (tile: GridPosition): boolean => this.isBlocked(tile);
    const side = free && this.arena ? slideRound(this.currentTile, planned.facing, blocked, (tile) => this.personOn(tile)) : null;
    if (!side) {
      this.pressedAtStairMs = 0;
      return { side: null, waiting: false };
    }
    this.pressedAtStairMs += deltaMs;
    if (walkingOn || this.pressedAtStairMs >= SLIDE_AFTER_MS) {
      return { side, waiting: false };
    }
    return { side: null, waiting: true };
  }

  /** Whether the hall's great doors stand shut across this tile. */
  private hallDoorsBar(tile: GridPosition): boolean {
    return this.hallDoors !== null && doorsBar(tile, this.hallDoors.open);
  }

  /**
   * A push at the great doors: they swing back on a creak, once, and as they come
   * to rest the house beyond greets whoever is coming through as much as their
   * record has filled it (`doorsWelcome`). A push while they swing does nothing.
   */
  private pushTheDoors(): void {
    if (!isTunnel(this.currentTile) && this.staysInTheHall() && this.oakFetchesYou()) {
      return;
    }
    if (!this.hallDoors?.push(() => this.doorsSwungOpen())) {
      return;
    }
    audioManager.play('arenaDoors');
  }

  /**
   * Whether the pit is still the whole of the game to them, and the great doors
   * stay shut on the way out (`mayGoOut`). Never to a player whose partner Oak has
   * to take out to Joy, and never on the way in.
   */
  private staysInTheHall(): boolean {
    if (this.visit || isPlaytestRun()) {
      return false;
    }
    return this.choosing || (!mayGoOut(this.savedGame.raidProgress) && joyForTheFaintedPartner(this.savedGame) === null);
  }

  /**
   * At the great doors before there is anything out there for them: Oak calls,
   * runs down from the rail and walks them back up to it, where the gate opens as
   * they come (`oakLeadsYouUpTheHall`). So the doors say no to nobody: they are
   * where he comes and gets you. With a partner still to choose he only calls, as
   * FireRed's does. Says whether he has: with no Oak at the rail, or no way for him
   * to them, the doors open, and nobody is ever shut in.
   */
  private oakFetchesYou(): boolean {
    if (this.escort || this.upTheHall || this.hallWalk) {
      return true;
    }
    if (this.choosing) {
      this.standStill();
      this.say([OAK_DONT_GO], [OAK_AT_THE_RAIL]);
      return true;
    }
    const seated = this.figures.get('prof-oak');
    const beside = this.besideForTheWalkUp();
    const way = seated && beside && straightestPath(OAK_AT_THE_RAIL, 'down', beside, (tile) => !sameTile(tile, OAK_AT_THE_RAIL) && (this.isBlocked(tile) || sameTile(tile, this.currentTile) || (this.partner?.standsOn(tile) ?? false)));
    const mission = BANK_MISSIONS[0];
    if (!seated || !beside || !way || !mission) {
      return false;
    }
    this.walkPlan = null;
    this.stepCarryMs = null;
    this.standStill();
    this.escort = { phase: 'talking', pause: null, oak: null, spot: null, arrive: () => undefined, mission, joy: null };
    this.say([saidBy('OAK', COMES_AFTER_YOU)], [], () => {
      seated.setVisible(false);
      const oak = ScriptedWalker.standing(this, OAK_DESIGN, OAK_AT_THE_RAIL, 'down', ESCORT_RUN_MS);
      this.walkers.push(oak);
      this.turnToward(OAK_AT_THE_RAIL);
      this.startle();
      oak.walk(way, () => {
        this.caughtUp();
        oak.face(facingToward(oak.tile, this.currentTile));
        this.turnToward(oak.tile);
        this.say([oakNotYet(whatComesFirst(this.savedGame.raidProgress))], [oak.tile], () => {
          oak.destroy();
          seated.setVisible(true);
          this.escort = null;
          this.oakLeadsYouUpTheHall();
          this.showMoment();
        });
      });
    });
    return true;
  }

  private doorsSwungOpen(): void {
    hallDoorsOpen = true;
    const through = { x: DOOR_OPENING.left + DOOR_OPENING.width / 2, y: DOOR_OPENING.faceTop };
    this.arena?.crowdReacts(doorsWelcome(crowdShare(this.savedGame.raidProgress.raidRecord)), through);
  }

  /**
   * Whether somebody stands on a tile of the hall: one the player would press
   * into to speak to, or one walking there. Nobody is slid round: held behind
   * Oak while he waits at the great doors, a player slid round him and went up
   * the hall beside him rather than behind him (the first-session critic's
   * tenth round, 10 Dec 2026).
   */
  private personOn(tile: GridPosition): boolean {
    const keeper = this.place.room?.room.keeper?.position;
    return (
      (keeper !== undefined && sameTile(keeper, tile)) ||
      this.rivalOn(tile) ||
      this.leaderOn(tile) !== undefined ||
      // The three there are to choose from, and OAK beside them: held along the rail to SQUIRTLE, a key went
      // on round him and a step back from it, and there was SQUIRTLE gone again (23 Dec 2026).
      (this.choosing && ballAt(tile) !== null) ||
      (this.place.room?.people ?? []).some((person) => sameTile(person.tile, tile)) ||
      this.walkers.some((walker) => walker.holds(tile))
    );
  }

  // -- the map ---------------------------------------------------------------

  /**
   * Every tile a crown is drawn on over the figures, in pixels: what a night
   * wash lays over again. A brim is washed through its own art instead
   * (`HarbourNight.washBrims`): it is rarely a whole tile, and a box of wash
   * round a lamp's head darkened the quay behind it.
   */
  private crownBoxes(): { x: number; y: number; width: number; height: number }[] {
    const { canopy } = this.place.layers;
    const boxes: { x: number; y: number; width: number; height: number }[] = [];
    canopy.tiles.forEach((row, y) =>
      row.forEach((tile, x) => {
        if (tile >= 0) {
          boxes.push({ x: x * TILE_SIZE, y: y * TILE_SIZE, width: TILE_SIZE, height: TILE_SIZE });
        }
      }),
    );
    return boxes;
  }

  // -- THE RAID ARENA ----------------------------------------------------------

  /**
   * Into the hall: what the player gets ready with, for as long as they are in
   * it, and the pit with the ways in they may take. While a raid room is held the
   * pit shows the room's map and only its ways in, whatever else this save has.
   */
  private openTheHall(game: RestoredGame): ArenaView {
    const acrossABout = flowAcrossABout;
    const flow = acrossABout ?? flowForGame(game);
    flowAcrossABout = null;
    flow.packSomebodyIfBenchEmpty();
    const held = heldRoomMapId();
    // With a friend it opens where it would alone, as long as that is on the
    // room's map: nearest the mission, for one on a mission, which is where
    // everybody else in the room then opens too (`landWithFriends`).
    const opens = acrossABout ? flow.insertionId : landingToOpenOn({ game, flow, picks: {} }, lastLandedBy);
    const ways = held ? offeredInsertions(game.raidProgress).filter(({ mapId }) => mapId === held) : [];
    const there = ways.find(({ id }) => id === opens)?.id ?? ways[0]?.id ?? opens;
    if (there !== flow.insertionId) {
      flow.chooseInsertion(there);
    }
    if (held) {
      friendRoom()?.atLab();
    }
    this.kit = {
      game,
      flow,
      picks: {},
      close: () => this.closeHallPanel(),
      refused: (line) => this.nobodyJumps(line),
      dress: () => this.dressPlayer(),
      jump: (world) => this.beginJump(world),
    };
    const mapId = requireInsertion(flow.insertionId).mapId;
    const view = new ArenaView(this, game, this.still, mapId, this.landingsOn(mapId, game));
    this.portal = new ArenaPortalView(this, this.still);
    // Anybody already through the doors - home from a raid on the rim, back from a
    // bout on the far floor - came through them open, once they open to them at all.
    if (!isTunnel(this.currentTile)) {
      hallDoorsOpen = !this.staysInTheHall();
    }
    this.hallDoors = new ArenaDoorsView(this, hallDoorsOpen, this.still);
    this.railGate = new RailGateView(this, this.still, this.currentTile, this.choosing || this.handingOver, this.whoComesFirst() !== null);
    this.furniture = new ArenaFurniture(this, () => this.howTheyLook());
    this.furniture.show(flow, partnerOf(game.stash)?.id ?? null);
    // A pointer can walk the room too: the rest of the harbour is walked with the
    // keys, but everything a raid is got ready with should answer a click.
    const pressed = (pointer: Phaser.Input.Pointer): void => {
      if (this.telescope) {
        this.telescope.pointerDown(pointer.x, pointer.y);
      } else if (this.edge && !this.jump) {
        this.pointAtTheEdge(pointer);
      } else {
        this.pointAtHall(pointer, pointer.wasTouch === true || touchPlay());
      }
    };
    const moved = (pointer: Phaser.Input.Pointer): void => {
      if (this.telescope) {
        this.telescope.pointerMove(pointer.x, pointer.y, pointer.isDown);
      } else if (this.edge) {
        this.game.canvas.style.cursor = !this.arenaPanel && !this.jump && this.edge.at(pointer.x, pointer.y) ? 'pointer' : '';
      } else {
        this.hoverOverHall(pointer);
      }
    };
    const released = (pointer: Phaser.Input.Pointer): void => this.telescope?.pointerUp(pointer.x, pointer.y);
    const wheeled = (pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number): void =>
      this.telescope?.wheel(pointer.x, pointer.y, dy);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, pressed);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, moved);
    this.input.on(Phaser.Input.Events.POINTER_UP, released);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, released);
    this.input.on(Phaser.Input.Events.POINTER_WHEEL, wheeled);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off(Phaser.Input.Events.POINTER_DOWN, pressed);
      this.input.off(Phaser.Input.Events.POINTER_MOVE, moved);
      this.input.off(Phaser.Input.Events.POINTER_UP, released);
      this.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, released);
      this.input.off(Phaser.Input.Events.POINTER_WHEEL, wheeled);
      this.telescope?.destroy();
      this.telescope = null;
    });
    return view;
  }

  /**
   * The ways in on a map this save can take, as the rim knows them: those out
   * of doors, inside the size its picture will be - asked without drawing it,
   * because drawing the vale's was a sixth of a second of a phone's NEW GAME
   * at a quarter of a laptop's speed, a frame before the hall drew it again.
   */
  private landingsOn(mapId: WorldMapId, game: RestoredGame = this.savedGame): readonly RimLanding[] {
    const { width, height } = mapPictureSize(mapId);
    return offeredInsertions(game.raidProgress)
      .filter(
        (insertion) =>
          insertion.mapId === mapId && insertion.position.x < width && insertion.position.y < height,
      )
      .map((insertion) => ({ id: insertion.id, tile: insertion.position }));
  }

  /** A held room says it is here, and asks who else is. */
  private tickHeldRoom(time: number, deltaMs: number): void {
    if (!this.arena || !heldRoomMapId()) {
      return;
    }
    this.roomTickMs += deltaMs;
    if (this.roomTickMs >= HALL_ROOM_TICK_MS) {
      friendRoom()?.looks(this.readyForFriends());
      friendRoom()?.tick(time, this.roomTickMs);
      this.roomTickMs = 0;
      this.landWithFriends();
      // Another room for another go (`raidRoom/nextRoom.ts`), or none once everybody has gone: the edge says whose it is.
      const code = friendRoom()?.room?.code ?? null;
      if (code !== this.roomShown) {
        this.roomShown = code;
        this.edge?.refresh();
      }
    }
  }

  /**
   * Friends come down side by side (`raidRoom/friendAims.ts`): the room is told
   * which way in this player is stood over, and a player no mission sends
   * anywhere opens on their friend's, each time that is another one. What they
   * choose with the arrows after it is theirs.
   */
  private landWithFriends(): void {
    const { kit } = this;
    const rooms = friendRoom();
    if (!kit || !rooms || this.jump) {
      return;
    }
    const { raidProgress } = this.savedGame;
    const sent = !isFreeRoam(raidProgress);
    rooms.aimFor(kit.flow.insertionId, sent);
    const there = rooms.landingToFollow;
    if (there !== this.landingFollowed) {
      this.landingFollowed = there;
      const theirs = offeredInsertions(raidProgress).find(({ id }) => id === there);
      if (theirs && theirs.id !== kit.flow.insertionId) {
        kit.flow.chooseInsertion(theirs.id);
        rooms.aimFor(theirs.id, sent);
      }
    }
    const shown = JSON.stringify([kit.flow.insertionId, rooms.friendAims()]);
    if (shown !== this.landingsShown) {
      this.landingsShown = shown;
      this.edge?.refresh();
    }
  }

  /** What the way in under this player is called on screen. */
  private landingName(landing: RimLanding): string {
    const insertion = runInsertion(landing.id);
    return (insertion ? landingPlace(insertion) : '').toUpperCase();
  }

  /**
   * THE RAID ARENA's pit, for this frame: its layers slid for where the player
   * stands (`arenaView.ts`), the way in they are stood over marked in it, and the
   * camera come round to whatever there is to look at.
   */
  private watchThePit(deltaMs: number): void {
    if (!this.arena) {
      return;
    }
    const middle = {
      x: this.player.x + TILE_SIZE / 2,
      y: this.player.y - PLAYER_SPRITE_Y_OFFSET + TILE_SIZE / 2,
    };
    this.arena.hush(Boolean(this.arenaPanel) || Boolean(this.telescope) || this.dialogBox.visible || Boolean(this.jump));
    this.arena.leanOver(peekDepth(this.hallView));
    this.arena.update(deltaMs, middle, isAtRim(this.targetTile ?? this.currentTile), middle);
    this.lightTheHallStone(this.arena.stoneLight);
    this.hallDoors?.update(deltaMs);
    this.railGate?.update(deltaMs, this.targetTile ?? this.currentTile, this.choosing, this.whoComesFirst() !== null, this.hallStoneTint);
    this.tellTheLap(middle);
    this.watchThePitGift(deltaMs);
    this.hallSign?.update(deltaMs);
    // Walking off, leaning over the fence, or anything else asked of the view, takes it back from the crowd.
    this.crowdLookMs = this.targetTile || this.peeking || this.arenaPanel || this.dialogBox.visible ? 0 : Math.max(0, this.crowdLookMs - deltaMs);
    this.railStandMs = this.targetTile || this.arenaPanel || this.dialogBox.visible || !isAtRim(this.currentTile) ? 0 : this.railStandMs + deltaMs;
    this.settleAim();
    this.settleHallCamera(deltaMs, false);
    this.goInBehindThem();
    this.comeInClose(deltaMs);
    this.leanTheFigure();
    this.keepThePortal(deltaMs);
  }

  /**
   * The hall's stone dimmed a step or two as the player comes to the rail, so
   * the pit is the bright thing on the screen (`base/pitGlow.ts`): whole
   * sixteenths of its light, as the GBA's own darken steps a screen, over the
   * tint each tile was drawn with. Asked only when it changes, a few times on
   * the walk up to the rail.
   */
  private lightTheHallStone(sixteenths: number): void {
    if (sixteenths === this.hallStoneLit || !this.tilemap) {
      return;
    }
    this.hallStoneLit = sixteenths;
    this.hallStoneTiles ??= this.tilemap.layers.flatMap((layer) =>
      layer.data.flat().filter((tile) => tile.index >= 0).map((tile) => ({ tile, tint: tile.tint })),
    );
    const share = sixteenths / 16;
    const dim = (channel: number): number => Math.round(channel * share);
    for (const { tile, tint } of this.hallStoneTiles) {
      tile.tint = (dim((tint >> 16) & 0xff) << 16) | (dim((tint >> 8) & 0xff) << 8) | dim(tint & 0xff);
    }
  }

  /** The hall stone's light as a tint, for what stands in it and is no tile of it. */
  private get hallStoneTint(): number {
    const channel = Math.round((255 * this.hallStoneLit) / 16);
    return (channel << 16) | (channel << 8) | channel;
  }

  /**
   * Leaning over the fence, the figure leans with the view: a whole pixel or two
   * towards the pit, drawn and nothing more, so the camera, the tile and every
   * figure seated against the player stay where they are. The air coming up out
   * of the pit is heard as they lean out.
   */
  private leanTheFigure(): void {
    if (this.leaningOver && !this.wasLeaningOver) {
      audioManager.play('pitDraught');
    }
    this.wasLeaningOver = this.leaningOver;
    const lean = this.leaningOver ? PEEK_FIGURE_LEAN : 0;
    const way = DIRECTION_DELTAS[this.facing];
    this.player.setDisplayOrigin(-way.x * lean, -way.y * lean);
  }

  /**
   * The portal is up for as long as coming home from a raid is looked back on:
   * the cloud lifting off what it walked, and the raid played back.
   */
  private keepThePortal(deltaMs: number): void {
    const portal = this.portal;
    const arena = this.arena;
    if (!portal || !arena) {
      return;
    }
    // Home from a raid, the cloud lifts off what it walked in the portal too, once the crowd has had its look,
    // and then the raid is played back in it.
    // Played out, it stays down on the walk while Oak names the red line in it.
    const lifting = (this.fogLift !== null && this.fogLift.elapsedMs >= 0) || (this.replay?.elapsedMs ?? -1) >= 0 || this.redLineHeld;
    const region = { left: 0, top: 0, width: this.scale.width, height: this.scale.height };
    const wanted = lifting && portalShapeFor(region) !== null;
    if (wanted && !portal.open) {
      portal.show(arena.portalSource(), {
        region,
        pitOnScreen: arena.holeOnScreen(),
        player: this.figureMiddle(),
        pitMiddle: arena.pitMiddle,
        facing: this.facing,
        playerTexture: this.playerTexture,
        partnerTexture: this.partner?.figureTexture ?? null,
      });
    } else if (!wanted && portal.open) {
      portal.hide();
    }
    portal.moveTo(region);
    portal.trackPit(arena.holeOnScreen());
    portal.aim(this.aimed?.id ?? null, this.aimed ? this.landingName(this.aimed) : '');
    portal.update(deltaMs);
    arena.marksElsewhere(portal.showing);
    // Stood on the portal's edge, they are not also stood faintly at the rail under it,
    // and nor is anything the pit marks, which the portal marks itself. So it is
    // over their shoulder too.
    const away = portal.covers || this.edge?.covers === true;
    arena.coveredByThePortal(away);
    // Up on a starting block in the friend room, they are not at its board as well.
    const elsewhere = away || this.favoursScreen?.root.classList.contains('friend-room') === true;
    this.player.setAlpha(elsewhere ? 0 : 1);
    this.partner?.setOutOfSight(elsewhere);
    this.playerHeadMark.setAlpha(elsewhere ? 0 : 1);
  }

  /**
   * Which way in is under the player. In the gate and at the head of the runner
   * before it, it is the one last chosen: the gate is where every raid goes from,
   * so it is over no one way in more than another.
   */
  private settleAim(): void {
    const arena = this.arena;
    const kit = this.kit;
    if (!arena || !kit || this.telescope) {
      return;
    }
    if (this.targetTile) {
      this.railTileRead = null;
    }
    if (this.choosing) {
      // A partner still on the rail: nothing can be jumped into yet, and the
      // way in's name plate over the pit stood behind the ball's card on a
      // phone, its last three letters peeking out (newcomer bug hunt, 6 Dec 2026).
      this.aimed = null;
    } else if (this.edge || this.arenaPanel === 'rim' || (!this.targetTile && beforeTheGate(this.currentTile) && !this.homecomingHeld)) {
      // At the edge, or on the way up to it with the moves somebody could learn asked first (`askTheMoves`).
      this.aimed = arena.share.landings.find((landing) => landing.id === kit.flow.insertionId) ?? null;
      this.railTileRead = this.currentTile;
    } else if (this.dialogBox.visible) {
      // Being spoken to on the way to the gate: a way in chosen on the way here is still the one chosen.
    } else if (this.railTileRead) {
      // Back from the edge without a step: not yet keeps the way in it was on.
    } else if (!this.targetTile && isAtRim(this.currentTile) && !this.homecomingHeld) {
      const below = landingBelow(this.currentTile, arena.share);
      if (below && below.id !== this.aimed?.id) {
        kit.flow.chooseInsertion(below.id as RunInsertionId);
      }
      this.aimed = below;
    } else if (!isAtRim(this.targetTile ?? this.currentTile)) {
      this.aimed = null;
    }
    arena.aimAt(this.aimed, this.aimed ? this.landingName(this.aimed) : '');
    // Never while the portal is down over the hall: it names what is in it, and
    // the hall's own plate stood faintly through its dimming on a phone, OUT BY
    // and all, while Oak named the red line in the replay's last frame (the first
    // session's critic, round 2, item 10; the look, 7 Dec 2026). And never over
    // somebody talking, or waiting for an answer: home from a loss on a tall
    // phone, YOUR THINGS ARE HERE was up while Oak was still asking, two of
    // them at once and he is the one to hear.
    arena.atTheRail(!this.dialogBox.visible && !this.boxQuestion && !this.arenaPanel && !this.edge && !this.homecomingHeld && !this.portal?.showing && isAtRim(this.currentTile));
  }

  /** How much of the canvas a panel over the hall covers, in game pixels from the right and from the foot. */
  private panelCover(): { readonly right: number; readonly bottom: number } {
    if (!this.favoursScreen || typeof document === 'undefined' || this.panelLean.covering === 0) {
      return { right: 0, bottom: 0 };
    }
    const element = document.querySelector<HTMLElement>('#screens .favour-menu');
    const panel = element?.getBoundingClientRect();
    const canvas = this.game.canvas.getBoundingClientRect();
    if (!element || !panel || canvas.width === 0) {
      return { right: 0, bottom: 0 };
    }
    const scale = canvas.width / this.scale.width;
    return panel.left > canvas.left + 1
      ? { right: Math.max(0, (canvas.right - panel.left) / scale), bottom: 0 }
      : { right: 0, bottom: Math.max(0, (canvas.bottom - panel.top) / scale) };
  }

  /**
   * The hall's camera (`base/hallCamera.ts`). It leans in over the pit from
   * wherever the player stands, by their pixel and never their tile, right out
   * over it while they lean over the fence, and keeps them in what a panel leaves of
   * the screen. A spring behind a lead, so it is a person looking somewhere: it
   * starts and stops gently, and only cuts on arriving or for reduced motion.
   */
  private settleHallCamera(deltaMs: number, snap: boolean): void {
    if (!this.arena || this.jump) {
      return;
    }
    // While somebody is speaking or asking, the view holds where it was when
    // the box was seated clear of them: eased on round to the stands under it,
    // MISTY and the player slid down beneath the question (the gyms playtest
    // of 14 Nov 2026, her on her own tile on the far floor).
    if (this.talkingWithSomebody && (this.dialogBox?.visible || this.boxQuestion)) {
      if (!snap) {
        this.hallView = heldHallView(this.hallView);
        return;
      }
    } else {
      this.talkingWithSomebody = false;
    }
    const middle = {
      x: this.player.x + TILE_SIZE / 2,
      y: this.player.y - PLAYER_SPRITE_Y_OFFSET + TILE_SIZE / 2,
    };
    const cover = this.panelCover();
    // While a new game chooses at the rail, Oak's box and its question come up
    // along the foot as FireRed's do, with whoever is out of their ball stood on
    // the rail over it: lifted by half the box's band, the player stands clear of
    // it by the lean's own limit, so the box is never sent up over the rail to
    // keep off them.
    // And from YES until the first step, so the box the partner is handed over
    // in comes up where the question was rather than over the stands.
    const box = speechBox(this.scale);
    const band = this.choosing || this.handingOver ? box.height + box.margin * 2 : 0;
    const seen = { width: this.scale.width - cover.right, height: this.scale.height - cover.bottom };
    // The crowd and the rival are looked round at only as far as keeps the player on the screen.
    const stands =
      !this.edge && !this.peeking && (this.crowdLookMs > 0 || (this.rivalHere && !this.targetTile && nearTheRival(this.currentTile, this.rivalAt)))
        ? this.halfwayToTheStands(middle)
        : null;
    const kept = stands ? withinReach({ x: stands.x - middle.x, y: stands.y - middle.y }, seen) : null;
    this.hallView = hallFrame(this.hallView, {
      player: middle,
      seen,
      shift: { x: cover.right / 2, y: (cover.bottom + band) / 2 },
      lookedAt: kept ? { x: middle.x + kept.x, y: middle.y + kept.y } : null,
      peeking: this.peeking,
      deltaMs,
      cut: snap || this.still,
    });
    // Both whole, each rounded alone, so walking moves the player on the screen
    // only as the lean changes: rounded together they each land a pixel either
    // side of the other from frame to frame, and the figure shakes as it walks.
    const lean = drawnLean(this.hallView);
    const camera = this.cameras.main;
    camera.setScroll(
      Math.round(this.player.x) + TILE_SIZE / 2 + lean.x - Math.floor(camera.width / 2),
      Math.round(this.player.y) - PLAYER_SPRITE_Y_OFFSET + TILE_SIZE / 2 + lean.y - Math.floor(camera.height / 2),
    );
  }

  /**
   * Every gym in the vale beaten, the first time out in the yard after: the
   * badges rise over the player and fireworks go up, then Oak comes on the
   * radio (`base/everyGymBeaten.ts`). Heard as it starts, so a reload is never
   * shown it twice.
   */
  private beginCheer(): void {
    this.hearFirstWords('gymsBeaten');
    this.startCheer(everyGymBeatenShow(this, valeBadges()), {
      lines: () => everyGymBeatenLines(this.savedGame.raidProgress, vaultOf(this.savedGame.stash)),
      from: [],
    });
  }

  /**
   * The last of the harbour's cloud, its last thing handed over: every
   * mission's thing rises over the player and fireworks go up over the
   * harbour (`base/harbourAwake.ts`). Oak says it himself where his last walk
   * ends (`from` is where he stands, `then` sends him home); anywhere else he
   * is on the radio. Heard as it starts, as the gyms' is.
   */
  private beginHarbourAwake(oak?: { readonly from: GridPosition; readonly lines: readonly string[]; readonly then: () => void }): void {
    this.hearFirstWords('harbourAwake');
    this.startCheer(harbourAwakeShow(), {
      lines: () => oak?.lines ?? [...FIRST_WORDS.harbourAwake.lines, ...(firstGymDue(this.savedGame.raidProgress) ? [OAK_WAITS_IN_THE_HALL] : [])],
      from: oak ? [oak.from] : [],
      ...(oak ? { then: oak.then } : {}),
    });
  }

  private startCheer(show: CheerShow, words: CheerWords): void {
    this.standStill();
    this.cheerWords = words;
    this.cheer = new CheerView(
      this,
      show,
      () => {
        const y = this.player.y + 3;
        return { x: this.player.x + this.player.displayWidth / 2, y: this.pikachuHome ? y - heldClearOfHim(y - THINGS_UP, this.cameras.main.worldView.y) : y };
      },
      this.still,
    );
  }

  /**
   * A frame of the celebration. Answers whether it still holds the player:
   * until Oak speaks it does, and then his box does, with the things kept up
   * over the player's head until it is put away.
   */
  private advanceCheer(deltaMs: number): boolean {
    const cheer = this.cheer!;
    // Read for a skip only until Oak speaks: a press read here is spent, and
    // after that every press is his box's.
    const cut = !cheer.hasSpoken && cheer.listening && (this.isInteractionPressed() || this.anyKeyPressed());
    if (cheer.advance(deltaMs, cut)) {
      const lines = this.cheerWords?.lines() ?? [];
      if (lines.length === 0) {
        // Nothing to say about it: straight on, with the things still up under whatever he says next.
        const then = this.cheerWords?.then;
        this.cheerWords = null;
        then?.();
        return true;
      }
      this.say([...lines], [...(this.cheerWords?.from ?? [])], () => this.endCheer());
      return true;
    }
    if (cheer.hasSpoken && !this.dialogBox.visible) {
      // Oak's box is put away, whatever was said after it.
      this.endCheer();
      return false;
    }
    return !cheer.hasSpoken;
  }

  private endCheer(): void {
    const then = this.cheerWords?.then;
    this.cheer?.destroy();
    this.cheer = null;
    this.cheerWords = null;
    this.theyRunOffToPlay();
    then?.();
  }

  /** Stands the player still, facing the way they are facing, for something that has taken over. */
  private standStill(): void {
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
  }

  /**
   * The eye to the glass: the whole of the map at the bottom of the pit, and the
   * only way to see it all at once. Nothing here starts a raid: the two presses
   * that do are at the rail, and never come through this.
   */
  private lookThroughTelescope(swingsToGym = false): void {
    const arena = this.arena;
    if (!arena || this.telescope || !this.kit) {
      return;
    }
    const telescope = ARENA_TELESCOPES.find((each) => sameTile(each.stance, this.currentTile) || this.adjacent(each.tile));
    if (telescope) {
      this.facing = facingTowards(this.currentTile, telescope.tile);
    }
    this.walkPlan = null;
    this.standStill();
    audioManager.play('select');
    this.telescope = new ValeOverviewView(this, arena.overviewSource(), {
      chosenId: this.kit.flow.insertionId,
      cardFor: wayInCards(this.savedGame.raidProgress, isNightRaid(new Date())),
      still: this.still,
      gym: isPlaytestRun() ? undefined : gymOnTheGlass(this.savedGame.raidProgress, getWorldMap(arena.mapId)),
      swingsToGym,
      from: { x: this.player.x - this.cameras.main.scrollX, y: this.player.y - this.cameras.main.scrollY },
      figure: {
        texture: this.playerTexture,
        frame: getIdleFrame('down'),
        headTop: CHARACTER_HEAD_PIXEL_Y + lookHeadDrop(this.playerTexture),
        headRows: TOWN_MAP_HEAD_ROWS,
      },
    });
  }

  /**
   * An eye to THE POINT's coin telescope: the camera comes down behind the
   * player and in through the eyepiece, out over the sea, where a kind held in
   * the middle of the glass is SEEN in the Pokédex (`base/seaTelescope.ts`).
   */
  private lookOutToSea(): void {
    if (this.seaGlass || this.leaving) {
      return;
    }
    this.facing = facingTowards(this.currentTile, COIN_TELESCOPE);
    this.walkPlan = null;
    this.standStill();
    this.showHint('');
    audioManager.play('select');
    this.seaGlass = new SeaTelescopeView(this, {
      hour: seaHourAt(new Date()),
      turn: turnBehind(this.facing),
      still: this.still,
      figure: {
        texture: this.playerTexture,
        frame: getIdleFrame('up'),
        headTop: CHARACTER_HEAD_PIXEL_Y + lookHeadDrop(this.playerTexture),
      },
      orbiting: endingSeen(this.savedGame.raidProgress),
      see: (dexId) => {
        const fresh = this.saveManager.registerSeen([dexId]).length > 0;
        this.savedGame = this.saveManager.load() ?? this.savedGame;
        return fresh;
      },
    });
  }

  /**
   * At the end of the ferry pier (`moments/theDock.ts`), a push on off it is
   * sitting down on it, and so is standing there a while doing nothing. Once
   * they have got up, only another push sits them down again, till they have
   * walked away from it.
   */
  private sitsOnThePier(planned: GridStepDecision, input: GridInputState, deltaMs: number): boolean {
    if (this.place.room || !atTheEndOfThePier(this.currentTile)) {
      this.pierMs = 0;
      return false;
    }
    const pressed = input.up || input.down || input.left || input.right;
    this.pierMs = pressed && this.pierMs > 0 ? 0 : this.pierMs + deltaMs;
    const pushedOff = input.down && !planned.target;
    if (this.still || this.leaving || !this.savedGame || !(pushedOff || this.pierMs >= SITS_AFTER_MS)) {
      return false;
    }
    this.walkPlan = null;
    this.facing = 'down';
    this.standStill();
    this.showHint('');
    this.dock = new DockView(this, PORTAL_SIGN_DEPTH + 1, {
      map: getBaseMapFor(this.savedGame.raidProgress),
      tile: this.currentTile,
      light: windowLight(new Date()),
      you: { sprite: this.player, facing: this.facing, frame: (facing) => getIdleFrame(facing) },
      team: teamOnTheBar(this.savedGame).flatMap(({ base, shiny }) => {
        if (!isFollowerSpecies(base.id)) {
          return [];
        }
        const own = followerTextureKey(base.id, shiny);
        return [{ texture: this.textures.exists(own) ? own : followerTextureKey(base.id), frame: (facing: Direction, step: number) => partnerFrame(facing, step === 0 ? 0 : 1) }];
      }),
    });
    return true;
  }

  /** For a playtest driver: the coin telescope's glass while it is up (`tools/playtest/seaTelescope.mjs`). */
  public get seaGlassForDriver(): SeaTelescopeView | null {
    return this.seaGlass;
  }

  /** The keys while somebody is looking out to sea, and the harbour back once they step away. */
  private advanceSeaGlass(deltaMs: number): void {
    const glass = this.seaGlass;
    if (!glass) {
      return;
    }
    const { controls } = this;
    glass.update(deltaMs, {
      held: {
        x: Number(controls.right.isDown || controls.d.isDown) - Number(controls.left.isDown || controls.a.isDown),
        y: Number(controls.down.isDown || controls.s.isDown) - Number(controls.up.isDown || controls.w.isDown),
      },
      back: this.keyPresses.justPressed(controls.back),
      zoom: this.keyPresses.justPressed(controls.closer),
    });
    if (!glass.finished) {
      return;
    }
    glass.destroy();
    this.seaGlass = null;
    this.spentPresses.spendHeld(this.directionKeys());
    this.showMoment();
  }

  private adjacent(tile: GridPosition): boolean {
    return Math.abs(tile.x - this.currentTile.x) + Math.abs(tile.y - this.currentTile.y) === 1;
  }

  /** The keys while somebody is looking, and what happens once they step back. */
  private advanceTelescope(deltaMs: number): void {
    const view = this.telescope;
    if (!view) {
      return;
    }
    const { controls } = this;
    const pressed = (...keys: readonly Phaser.Input.Keyboard.Key[]): boolean => keys.some((key) => this.keyPresses.justPressed(key));
    const [space, enter] = controls.interact;
    view.update(deltaMs, {
      held: {
        x: Number(controls.right.isDown || controls.d.isDown) - Number(controls.left.isDown || controls.a.isDown),
        y: Number(controls.down.isDown || controls.s.isDown) - Number(controls.up.isDown || controls.w.isDown),
      },
      // OK drops and BACK steps back, as OK and BACK mean everywhere else. SPACE
      // used to step back and only ENTER dropped, and the pad, whose one OK is
      // SPACE, could not drop at all (the navigation audit, 25 Nov 2026).
      stepBack: pressed(controls.back),
      go: pressed(space, enter),
      wayBack: pressed(controls.boxBack),
      wayNext: pressed(controls.boxNext),
      closer: pressed(controls.closer),
    });
    const ended = view.finished;
    if (!ended) {
      return;
    }
    view.destroy();
    this.telescope = null;
    audioManager.play('menuClose');
    this.spentPresses.spendHeld(this.directionKeys());
    if (ended.kind === 'go') {
      // Round to the stretch of rim over the way in chosen, because the rim is
      // where a way in is chosen: stood at the rail beside the telescope, the
      // way in under the player took over from the one picked through the
      // glass, and THE ARMOURY RACK and back - or ENTER on Mill Square - left
      // the rim on OLD QUAY (veteran playtest, 20 Nov 2026).
      const here = ARENA_TELESCOPES.find((each) => sameTile(each.stance, this.currentTile) || this.adjacent(each.tile));
      const over = this.arena ? rimTileOver(ended.landing.id, this.arena.share, this.currentTile) : null;
      const rail = over ? [over] : here ? railBeside(here) : [this.currentTile];
      this.walkThen(rail, null, () => {
        if (this.kit) {
          this.kit.flow.chooseInsertion(ended.landing.id as RunInsertionId);
          // By way of the gym's badge, the raid is for the gym: the pit said THREE POSTS (playtest, 22 Dec 2026).
          if (ended.forTheGym) {
            this.kit.picks = { ...this.kit.picks, aim: NO_AIM };
          }
        }
        this.lookDown();
      });
    }
  }

  /** Whether the player is stood at a telescope, on its plate or facing it from beside it. */
  private atTelescope(facing: GridPosition): boolean {
    return (
      !this.visit &&
      this.arena !== null &&
      (arenaTelescopeAt(facing) !== undefined || ARENA_TELESCOPES.some((each) => sameTile(each.stance, this.currentTile)))
    );
  }

  /** A panel of the hall: the hall stays on screen beside it and the player stands where they are. */
  private openHallPanel(view: ArenaPanel, straightOver = false): void {
    const kit = this.kit;
    if (!kit || this.arenaPanel || this.leaving) {
      return;
    }
    // The bench is TEAM, on the hall's own choices: one screen for who
    // goes, wherever it is asked (the round-3 look, 25 Nov 2026).
    if (view === 'bench') {
      this.walkPlan = null;
      this.standStill();
      this.openTeam();
      return;
    }
    // The rack is BAG, on the hall's own choices: one screen for what
    // the next raid carries, wherever it is asked (the pack flow of 26 Nov 2026).
    if (view === 'rack') {
      this.walkPlan = null;
      this.standStill();
      this.openThings();
      return;
    }
    // Who comes home whatever happens is chosen on the player themselves: the
    // friend put up on their cap (Olly, 22 Dec 2026, "do it on the cap").
    if (view === 'locker') {
      this.walkPlan = null;
      this.standStill();
      this.openRescue(kit);
      return;
    }
    this.walkPlan = null;
    this.arenaPanel = view;
    this.standStill();
    if (!straightOver) {
      audioManager.play('menuOpen');
    }
    this.scene.launch('hub', {
      view,
      kit,
      from: this.place.room?.room.id,
      straightOver,
    } satisfies HubSceneData);
  }

  /**
   * Who the bench was left holding is the next raid's team until it is changed,
   * written as TEAM and the garden write it (`SaveManager.chooseBench`):
   * the hall builds its bench afresh from the save each time it is walked into,
   * so a Pokemon added there and not written was quietly back in its box once
   * the player stepped out to ARENA SQUARE and in again (veteran playtest,
   * 20 Nov 2026).
   */
  private keepTheBench(flow: DeploymentFlow): void {
    const changed = benchToKeep(flow, this.saveManager.load()?.raidProgress.lastBench);
    if (changed) {
      this.saveManager.chooseBench(changed);
    }
    // The pack, for the same reason: the rack is built afresh from the save too.
    this.saveManager.choosePack(flow.packToKeep, flow.leftOut, flow.packedForYou, flow.packWorn);
  }

  /** Back from a panel: what was chosen in it now stands in the room. */
  private closeHallPanel(quietly = false): void {
    if (!this.arenaPanel) {
      return;
    }
    this.arenaPanel = null;
    this.scene.stop('hub');
    if (!this.kit) {
      return;
    }
    // The panel kept every key to itself, so one the hall saw go down before it
    // opened never came back up here.
    this.input.keyboard?.resetKeys();
    this.spentPresses.spendHeld(this.directionKeys());
    this.keepTheBench(this.kit.flow);
    this.savedGame = this.saveManager.load() ?? this.kit.game;
    this.dressPlayer();
    this.furniture?.show(this.kit.flow, partnerOf(this.savedGame.stash)?.id ?? null);
    this.sayStationNotes();
    if (!quietly) {
      audioManager.play('menuClose');
    }
  }

  /**
   * What each station's caption says under its name: the state of it, so the
   * loadout can be read from across the room.
   */
  private stationNote(id: ArenaStationId): string {
    const flow = this.kit?.flow;
    if (!flow) {
      return '';
    }
    if (id === 'bench') {
      const [only] = flow.party;
      if (!only) {
        return 'Nobody yet';
      }
      return flow.party.length === 1 ? `${only.pokemon.name.toUpperCase()} is coming` : `${flow.party.length} of ${MAX_RUN_PARTY} coming`;
    }
    if (id === 'rack') {
      return `${flow.packName} · ${flow.bagCells.used}/${flow.bagCells.total} squares`;
    }
    const [friend, other] = flow.securedPokemon;
    if (friend) {
      return other ? `${flow.securedPokemon.length} friends safe` : `${friend.pokemon.name.toUpperCase()} is safe`;
    }
    const things = flow.securedItems.reduce((sum, { quantity }) => sum + quantity, 0);
    return things > 0 ? `${things} ${things === 1 ? 'thing' : 'things'} safe` : 'Nobody yet';
  }

  private sayStationNotes(): void {
    for (const [thing, label] of this.stationLabels) {
      if (thing.opens && thing.opens in ARENA_STATION_NAMES) {
        label.setText(`${thing.name}\n${this.stationNote(thing.opens as ArenaStationId)}`, DOOR_TONE);
      }
    }
  }

  /**
   * THE MARSHAL, spoken to: her greeting, and nothing opens after it, because
   * everything the hall is for stands on its floor. She used to say what the
   * BENCH, the RACK and the LOCKER are for, then the one thing wrong with the
   * raid being got ready, then ask about raiding with a friend (the harbour
   * audit, 27 Nov 2026): the stations say what they hold on their captions,
   * the gate says what is wrong, and the friend board opens its own
   * room (`askAtTheFriendBoard`).
   */
  private speakToMarshal(room: BaseRoom): void {
    const keeper = room.keeper;
    if (!keeper) {
      return;
    }
    this.standStill();
    this.say([keeperGreeting('arena')], [keeper.position]);
  }

  // -- over the fence ----------------------------------------------------------

  /** Over the fence: the raid is committed to, and what remains is getting there. */
  private beginJump(world: WorldSceneData): void {
    const arena = this.arena;
    if (!arena || this.jump) {
      return;
    }
    // The held breath, the horn and the wind have it to themselves until the ground (`raidMusic.begin`).
    audioManager.stopTheme();
    this.arenaPanel = null;
    this.scene.stop('hub');
    this.walkPlan = null;
    arena.rememberBelow();
    // Home again they stand before the gate and not in it: in it, the edge is what they are looking at.
    lastJumpedFrom = isGateTile(this.currentTile) ? { x: this.currentTile.x, y: this.currentTile.y + 1 } : { ...this.currentTile };
    lastLandedBy = this.kit ? landingJumpedFrom(this.kit) : null;
    const fence = fenceBeside(this.currentTile) ?? nextTileFromDirection(this.currentTile, this.facing);
    this.facing = facingTowards(this.currentTile, fence);
    this.standStill();
    this.dialogBox.setVisible(false);
    // Nobody can be asked to sit through it who asked for less movement.
    if (this.still) {
      audioManager.play('deploy');
      this.leaving = true;
      this.cameras.main.fadeOut(180, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('world', world));
      this.jump = {
        elapsedMs: 0,
        world,
        hopped: true,
        leaving: true,
        dive: null,
        steer: { x: 0, y: 0 },
        breath: null,
        bet: 'nothing',
      };
      return;
    }
    // Over the edge from the view over their shoulder: it is up already, unless a jump came some other way.
    this.edge ??= this.standAtTheEdge();
    arena.hideTheMarks();
    this.shoreKeeper?.bubble.setVisible(false);
    this.jump = {
      elapsedMs: 0,
      world,
      hopped: false,
      leaving: false,
      dive: new ArenaDiveView(this),
      steer: { x: 0, y: 0 },
      breath: null,
      bet: 'nothing',
    };
    const hunter = world.runSession?.plan?.hunter;
    if (hunter) {
      this.jump.dive?.pursuedBy(hunterRival(hunter.rivalId));
    }
    const risk = this.stakesGoingOver();
    const jumpsBefore = raidsDeployed(this.savedGame.raidProgress);
    const words = risk ? railStamps(risk, jumpsBefore) : [];
    this.jump.bet = risk ? betOf(risk) : 'nothing';
    const lines = this.jump.dive?.stakesAre(words, feedbackTabOverGame(this.game?.canvas, this.scale?.gameSize)) ?? words.length;
    const times = breathTimes(words.slice(0, lines), jumpsBefore);
    if (times.overMs > 0) {
      this.jump.breath = { elapsedMs: 0, times, cut: false };
      arena.holdBreath(true);
    }
    // The house gets to its feet for a big bet whether or not it is spelt out.
    const rising = moodOnTheRail(this.jump.bet);
    if (rising) {
      arena.crowdReacts(rising, this.figureMiddle());
    }
    this.playerHeadMark.setVisible(false);
  }

  /**
   * The kit as a picture (`hub/firstRaid.ts`): who and what goes over safe,
   * what a lost raid would take, and what stays at home. Asked with the catch
   * offered at the rail (`hub/benchOffer.ts`), the first time anything the
   * player chose is at risk.
   */
  private kitPicture(kit: ArenaKit, asked?: string): ChoicePicture {
    const flow = kit.flow;
    const stash = kit.game.stash;
    const packId = flow.packItemId;
    const packAtRisk = packId !== undefined && packId !== FALLBACK_PACK_ID;
    const member = ({ id, pokemon }: { readonly id: string; readonly pokemon: { readonly name: string; readonly base: { readonly id: string } } }) => ({
      id,
      name: pokemon.name,
      species: pokemon.base.id,
    });
    const going = new Set(flow.party.map(({ id }) => id));
    const packed = flow.packedContents;
    const plates = firstJumpPlates({
      safePokemon: [...(flow.partnerOnRaid ? [flow.partnerOnRaid] : []), ...flow.securedPokemon].map(member),
      riskedPokemon: flow.riskedPokemon.map(member),
      packAtRisk,
      packIcon: itemIconName(packId ?? FALLBACK_PACK_ID),
      secured: flow.securedItems,
      risked: flow.riskedItems,
      homePokemon: stash.listPokemon().filter(({ id }) => !going.has(id)).map(member),
      home: Object.entries(stash.listItems())
        .filter(([itemId]) => !isPack(itemId) && !isFoundOnly(itemId))
        .map(([itemId, quantity]) => ({ itemId, quantity: quantity - (packed[itemId] ?? 0) })),
      itemName: (itemId) => getItemById(itemId)?.displayName ?? itemId,
      itemIcon: itemIconName,
      asked,
    });
    return {
      draw: (room) => drawKitPlates(this, plates, room),
      says: kitWords(plates, packAtRisk ? flow.packName : null),
    };
  }

  /** What is going over the fence and would not come back, and what would. */
  private stakesGoingOver(): AtRisk | null {
    const flow = this.kit?.flow;
    if (!flow) {
      return null;
    }
    const packId = flow.packItemId;
    const partner = flow.partnerOnRaid;
    const stack = ({ itemId, quantity }: { readonly itemId: ItemId; readonly quantity: number }): StakeThing => ({
      name: (getItemById(itemId)?.displayName ?? itemId).toUpperCase(),
      picture: { icon: itemIconName(itemId) },
      count: quantity,
    });
    const member = ({ pokemon }: StashedPokemon): StakeThing => ({ name: pokemon.name.toUpperCase(), picture: { pokemon: pokemon.base.id }, count: 1 });
    const biggestFirst = (stacks: readonly { readonly itemId: ItemId; readonly quantity: number }[]) => [...stacks].sort((one, other) => other.quantity - one.quantity);
    return {
      // Never the partner: it has a place of its own beside the container.
      pokemon: flow.riskedPokemon.map(({ pokemon }) => ({ name: pokemon.name, level: pokemon.level, species: pokemon.base.id })),
      // Nobody is ever left without a Satchel, so it is no stake.
      pack: packId === undefined || packId === FALLBACK_PACK_ID ? null : { name: flow.packName, icon: itemIconName(packId) },
      packIsBetter: packId !== undefined && packSquares(packId) > packSquares(STARTING_PACK_ID),
      items: biggestFirst(flow.riskedItems).map(stack),
      // Room kept for what might be found is not a thing that is safe yet.
      safe: [
        ...(partner === undefined ? [] : [member(partner)]),
        ...flow.securedPokemon.map(member),
        ...biggestFirst(flow.securedItems).map(stack),
      ],
    };
  }

  /** Any of the keys a person would press to get on with it. */
  /** Oak at the rail, to a new game: the first thing anybody says. */
  private oakOpens(): void {
    this.say(oakOpeningLines(), [OAK_AT_THE_RAIL]);
  }

  /** The first look coming down, a frame on; any key or a tap and it is at the rail. */
  private advanceOpening(deltaMs: number): void {
    const opening = this.opening;
    if (!opening) {
      return;
    }
    // Held looking down the pit until the cloud the title came in through has cleared off it.
    if (!cloudPassUp()) {
      opening.elapsedMs += deltaMs;
    }
    const cut = this.anyKeyPressed() || opening.tapped;
    this.showOpening(cut ? OPENING_MS : opening.elapsedMs, deltaMs);
  }

  /**
   * Whether a key cuts short the beat the player is watching: coming home to
   * the cloud lifting and the raid played back, from the moment one would (a
   * first replay's `listensAfterMs`). Everything else watched is a second or
   * so (a new game's first look is `OPENING_MS`), over before a SKIP could be read.
   */
  private get beatCanBeCut(): boolean {
    if (this.dialogBox.visible) {
      return false;
    }
    const held = this.fogLift ?? this.replay;
    return Boolean(held && (this.homecomingListensAfterMs <= FOG_LISTENS_AFTER_MS || held.heldMs > this.homecomingListensAfterMs));
  }

  /** How long into coming home a key pressed on the way in is let go by, and does nothing. */
  private get homecomingListensAfterMs(): number {
    return this.replay?.listensAfterMs ?? FOG_LISTENS_AFTER_MS;
  }

  /**
   * The key that cuts it is drawn while it can be: two of five fresh players
   * watched these with ESC working and nothing on screen ever saying so, one
   * of them thinking the game had frozen (usability test, 12 Dec 2026). On the
   * touch pad it reads [BACK], the pad's own key, as every drawn hint does. It
   * stands over the portal's dimming, as the portal's own sign does.
   */
  private showBeatSkip(): void {
    this.showHint(this.beatCanBeCut ? BEAT_SKIP_HINT : '');
    const over = this.hintShown === BEAT_SKIP_HINT;
    this.hintFrame.setDepth(over ? PORTAL_SIGN_DEPTH : CANOPY_BAND + 0.2);
    this.hintLine?.container.setDepth(over ? PORTAL_SIGN_DEPTH + 0.01 : CANOPY_BAND + 0.21);
  }

  /** The first look as it stands `ms` in (`base/hallOpening.ts`), and the hall's own view, and Oak, once it is done. */
  private showOpening(ms: number, deltaMs = 0): void {
    const opening = this.opening;
    const arena = this.arena;
    if (!opening || !arena) {
      return;
    }
    const frame = openingFrame(ms, opening.rest);
    const camera = this.cameras.main;
    camera.setScroll(frame.view.x - Math.floor(camera.width / 2), frame.view.y - Math.floor(camera.height / 2));
    const onTheRim = isAtRim(this.currentTile);
    arena.heistReaches(ms);
    arena.update(deltaMs, this.figureMiddle(), onTheRim, frame.eye);
    this.lightTheHallStone(arena.stoneLight);
    if (frame.done) {
      this.opening = null;
      this.settleHallCamera(0, true);
      arena.update(0, this.figureMiddle(), onTheRim);
      this.oakOpens();
    }
  }

  private anyKeyPressed(): boolean {
    return (
      this.isInteractionPressed() ||
      this.keyPresses.justPressed(this.controls.back) ||
      this.keyPresses.justPressed(this.controls.up) ||
      this.keyPresses.justPressed(this.controls.down) ||
      this.keyPresses.justPressed(this.controls.left) ||
      this.keyPresses.justPressed(this.controls.right)
    );
  }

  /** On the rail: the words go up, and the hop waits until they are read or a key says to get on with it. */
  private holdTheBreath(jump: NonNullable<BaseScene['jump']>, deltaMs: number): void {
    const breath = jump.breath;
    if (!breath) {
      return;
    }
    breath.elapsedMs += deltaMs;
    const up = wordsUpAt(breath.elapsedMs, breath.times);
    jump.dive?.stakesUp(up.count, up.newestMs);
    const pressed = this.anyKeyPressed();
    if (breath.cut || breath.elapsedMs >= breath.times.overMs || (pressed && breath.elapsedMs > BREATH_LISTENS_AFTER_MS)) {
      jump.breath = null;
      jump.dive?.stakesGone();
      this.arena?.holdBreath(false);
      this.spentPresses.spendHeld(this.directionKeys());
    }
  }

  private advanceJump(deltaMs: number): void {
    const jump = this.jump;
    const arena = this.arena;
    if (!jump || jump.leaving || !arena) {
      return;
    }
    const before = jump.elapsedMs;
    this.holdTheBreath(jump, deltaMs);
    // The view comes back whatever the breath is doing, and then the hop waits for it.
    jump.elapsedMs = jump.breath ? Math.min(TURN_BACK_MS, jump.elapsedMs + deltaMs) : jump.elapsedMs + deltaMs;
    if (!jump.hopped && !jump.breath && jump.elapsedMs >= TURN_BACK_MS) {
      jump.hopped = true;
      audioManager.play('arenaHorn');
      arena.sendOff({ x: this.player.x, y: this.player.y });
      // The house goes up as they go over, as far as the bet deserves, and the hall shakes with it.
      arena.crowdReacts(moodAsTheyGo(jump.bet), this.figureMiddle());
      flashScreen(this.cameras.main, LEAP_FLASH_MS, [255, 236, 176]);
      this.cameras.main.shake(LEAP_SHAKE_MS, LEAP_SHAKE_PX / this.scale.height);
      this.partner?.leaveForJump();
      audioManager.play('ledgeHop');
    }
    if (before < TURN_BACK_MS + HOP_MS + FALL_MS && jump.elapsedMs >= TURN_BACK_MS + HOP_MS + FALL_MS) {
      audioManager.play('diveWind');
    }
    const pose = jumpPose(jump.elapsedMs, { x: 0, y: 0 });
    arena.burn(deltaMs);
    // Off the sill and out over the vale, each a beat after the last; once
    // each is at the top of its hop it is the fall's to draw (`arenaDiveView.ts`).
    if (jump.dive) {
      this.edge?.leap(jump.elapsedMs, deltaMs, jump.dive);
    }
    const held = {
      x: Number(this.controls.right.isDown) - Number(this.controls.left.isDown),
      y: Number(this.controls.down.isDown) - Number(this.controls.up.isDown),
    };
    jump.steer = steered(jump.steer, held, deltaMs);
    jump.dive?.frame(jump.elapsedMs, pose, this.scale.width, this.scale.height, jump.steer);
    this.partner?.update(deltaMs);
    if (jump.elapsedMs >= JUMP_MS) {
      jump.leaving = true;
      this.leaving = true;
      this.scene.start('world', { ...jump.world, droppedIn: true });
    }
  }

  // -- home again --------------------------------------------------------------

  /**
   * Home from a raid: the cloud that was over whatever it walked is laid back
   * over it and taken away, with the view gone round to look. Any key cuts it
   * short, and with nothing new to lift it is simply the hall. After a way out
   * only the vale opening is watched: a player with a thing in their hands and a
   * town to see asked of the ring over the pit "What am I looking at?" (22 Dec 2026).
   */
  private beginFogLift(gotOut: boolean): void {
    const lifted = this.arena?.liftFogFromLastRaid();
    if (!lifted) {
      return;
    }
    // A corner of new ground is not worth the view: it clears, and the rim is
    // there. The vale opening always is.
    if (!lifted.opened && (gotOut || lifted.gained < FOG_LIFT_LEAST_GAIN)) {
      this.arena?.endFog();
      return;
    }
    const sign = new PlaceNameSign(this, PORTAL_SIGN_DEPTH, () => this.portal?.rimOnScreen() ?? null);
    this.standStill();
    const opening = lifted.opened !== null;
    // Only the whole vale takes long enough to open to be watched for longer than a walk's cloud.
    const whole = lifted.opened?.whole === true;
    const of = whole ? VALE_OPEN_STEPS : FOG_LIFT_STEPS;
    const stepMs = whole ? VALE_OPEN_STEP_MS : FOG_STEP_MS;
    // After the look round at the crowd, if there is one to look at.
    this.fogLift = {
      elapsedMs: -this.crowdLookMs,
      steps: 0,
      of,
      stepMs,
      ms: FOG_APPROACH_MS + of * stepMs + (whole ? VALE_OPEN_HOLD_MS : FOG_HOLD_MS),
      opening,
      sign,
      heldMs: 0,
      line:
        cloudBanksEarned(this.savedGame.raidProgress) >= SHARE_SAID_FROM_MISSION && lifted.gained >= FOG_LIFT_LEAST_GAIN
          ? `+${lifted.gained}% OF ${worldMapName(this.arena!.mapId).toUpperCase()} SEEN`
          : null,
      waiting: lifted.opened?.waiting && lifted.waitsAt ? { texture: iconTextureKey(itemIconName(lifted.opened.waiting.itemId)), floorPixel: lifted.waitsAt } : null,
    };
  }

  /**
   * Home from a raid, the pit plays it back (the first-hour plan's "the pit
   * replays the raid from above: Sam's route in yellow, and a red one a step
   * behind it all the way"), after the crowd's look and whatever cloud lifts off
   * it. A raid that kept no times to play it by is not played, and nor is one got
   * out of (`pitPlaysTheRaidBack`).
   */
  private beginReplay(gotOut: boolean): void {
    if (!this.arena?.hasReplay || !pitPlaysTheRaidBack(gotOut)) {
      return;
    }
    this.arena.prepareReplay();
    this.standStill();
    // In step with the cloud lifting, if it does: both wait for the crowd's look,
    // and the portal goes down to the walk once the cloud is off it, or once it is open.
    const { raidProgress } = this.savedGame;
    const talkedOver = !hasHeard(raidProgress.firstWordsHeard, 'replay') && blueReadsTheRaid(raidProgress.raidMemory, this.arena.mapId) !== null;
    this.replay = {
      elapsedMs: -this.crowdLookMs,
      heldMs: 0,
      downAtMs: this.fogLift ? this.fogLift.ms : PORTAL_OPEN_MS,
      listensAfterMs: talkedOver ? FILM_ARMING_MS : FOG_LISTENS_AFTER_MS,
    };
  }

  /** Whether coming home still holds the view: the cloud lifting, or the raid being played back. */
  private get homecomingHeld(): boolean {
    return Boolean(this.fogLift ?? this.replay);
  }

  /**
   * Whether somebody is about to speak to a player just home: Oak, to walk them
   * to Joy, or whoever is at the rail for their thing. They wait for the crowd's
   * look and for the name, and nothing pressed meanwhile is for the pit: home with
   * a haul the house roared at, SPACE opened the next jump over them: a raid with
   * no mission, and their thing not taken until the one after (22 Dec 2026).
   */
  private get somebodyIsDue(): boolean {
    return !this.leaving && Boolean(this.escortDue || this.railMeeting || this.pidgeyBeat);
  }

  /**
   * Whether the player is being taken through a beat they only watch: somebody
   * about to speak to them, Oak's walk and Joy's, BLUE at the rail, the partner
   * out of its ball, the camera away at a part of the harbour waking, the
   * harbour's last cheer, a door or the bed going dark. Every frame of one ends before the yard's lists are
   * read (`updateWalking`), so BAG, TEAM and the rest stood lit on the pad
   * all through Oak's walks and a finger on them opened nothing (the phone
   * hunt, 8 Dec 2026).
   */
  private get watchingABeat(): boolean {
    return Boolean(
      this.somebodyIsDue ||
        (this.escort && !this.walkingWithOak()) ||
        this.upTheHall ||
        this.toJoysDoor ||
        this.atJoysCounter ||
        this.walkPlan?.led ||
        this.brocksShow ||
        this.rivalAtTheRail ||
        this.pidgeyOut ||
        this.sendOut ||
        this.chartGoesUp?.shown.isGoingUp ||
        this.cloudLook ||
        this.cheer ||
        this.plateLook ||
        this.bookcase ||
        this.leaving ||
        this.resting,
    );
  }

  /**
   * A frame of coming home: the cloud lifting off what the raid walked and the
   * raid played back over it, in the one view at once rather than one after
   * the other. A key cuts both short, and is answered.
   */
  private advanceHomecoming(deltaMs: number): 'interact' | 'other' | null {
    // Words said on arriving put off the look round at the crowd: what waited on it goes on at once.
    if (this.crowdLookMs === 0) {
      for (const held of [this.fogLift, this.replay]) {
        if (held && held.elapsedMs < 0) {
          held.elapsedMs = 0;
        }
      }
    }
    if (this.fogLift) {
      const cut = this.advanceFogLift(deltaMs);
      if (cut) {
        this.endReplay();
        return cut;
      }
      // The lift listens for the keys while it is up.
      this.advanceReplay(deltaMs, false);
      return null;
    }
    return this.advanceReplay(deltaMs, true);
  }

  /** A frame of the replay; played to its end, BLUE has been watching too (`afterTheReplay`). */
  private advanceReplay(deltaMs: number, listening: boolean): 'interact' | 'other' | null {
    const replay = this.replay;
    if (!replay) {
      return null;
    }
    replay.elapsedMs += deltaMs;
    replay.heldMs += deltaMs;
    // Down to the walk first; it starts once the portal is there.
    const walkMs = replay.elapsedMs - replay.downAtMs - REPLAY_ZOOM_MS;
    this.arena?.playReplay(replay.elapsedMs >= replay.downAtMs ? walkMs : null);
    // The key that left the result screen is still on its way up as this starts.
    const cut =
      !listening || replay.heldMs <= replay.listensAfterMs ? null : this.isInteractionPressed() ? 'interact' : this.anyKeyPressed() ? 'other' : null;
    if (cut) {
      this.endReplay();
      return cut;
    }
    if (walkMs >= REPLAY_MS + REPLAY_HOLD_MS) {
      // Oak says "See the red?" of the line as it stands, so the portal stays
      // down on its last frame until he has: cleared first, and the view back
      // up at the rail, he pointed at an empty floor (fresh-player playtest,
      // 2 Dec 2026).
      this.endReplay(true);
      const seen = (): void => {
        this.redLineHeld = false;
        this.arena?.playReplay(null);
      };
      this.redLineHeld = true;
      if (!this.afterTheReplay(seen)) {
        seen();
      }
    }
    return null;
  }

  /** The replay over; `keepTheLastFrame` leaves its picture in the pit for whoever clears it. */
  private endReplay(keepTheLastFrame = false): void {
    if (!keepTheLastFrame) {
      this.arena?.playReplay(null);
    }
    this.replay = null;
    this.crowdLookMs = 0;
  }

  /**
   * The first replay a save watches to its end is talked over, once (the
   * first-hour plan: 'Oak: "That gasp was him." BLUE climbs out of the pit and
   * reads it like homework: "Market, fountain, south lane. Predictable." That
   * is the only warning.'): Oak names the red line, if there was one and he is
   * at the rail to see it, and BLUE reads the walk (`base/replayReading.ts`).
   * A replay cut short is not talked over, and the next one is. True when Oak
   * talks over the red line, and `seen` is called once he has said it.
   */
  private afterTheReplay(seen: () => void): boolean {
    const arena = this.arena;
    const { raidProgress } = this.savedGame;
    if (!arena || hasHeard(raidProgress.firstWordsHeard, 'replay')) {
      return false;
    }
    const reading = blueReadsTheRaid(raidProgress.raidMemory, arena.mapId);
    if (!reading) {
      return false;
    }
    const oakHere = (this.place.room?.people ?? []).some((person) => person.id === 'prof-oak');
    const oak = oakHere ? oakSeesTheChase(raidProgress.raidMemory) : null;
    this.hearFirstWords('replay');
    if (oak) {
      this.say([oak], [OAK_AT_THE_RAIL], () => {
        seen();
        this.rivalReadsTheReplay(reading);
      });
      return true;
    }
    this.rivalReadsTheReplay(reading);
    return false;
  }

  /**
   * BLUE climbs out of the pit beside the player and reads the raid just played
   * back like homework: up over the fence where he vaulted it in a new game's
   * hand-over (`rivalTakesHisBall`), a look down at the pit, his line, and back
   * over it. Where the rail beside the player has no room for him, the line is
   * only said.
   */
  private rivalReadsTheReplay(reading: string): void {
    const stand = this.railBesideThePlayer();
    if (!stand) {
      this.say([reading], []);
      return;
    }
    const appearance = getWorldCharacterAppearance('npc', 'blue');
    const floorY = stand.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET;
    const sprite = this.add
      .sprite(stand.x * TILE_SIZE, floorY - TILE_SIZE * 3, appearance.textureKey, worldCharacterIdleFrame(appearance, 'down'))
      .setOrigin(0, 0)
      .setTint(appearance.tint ?? NO_TINT)
      .setDepth(atRow(FIGURE_BAND, stand.y))
      .setAlpha(0);
    this.rivalAtTheRail = { sprite, ball: null };
    audioManager.play('ledgeHop');
    const over = (then: () => void): void => {
      sprite.setFrame(worldCharacterIdleFrame(appearance, 'up'));
      audioManager.play('diveRush');
      this.tweens.add({
        targets: sprite,
        y: floorY - TILE_SIZE * 2,
        duration: 260,
        ease: 'Quad.easeOut',
        onComplete: () =>
          this.tweens.add({ targets: sprite, y: floorY - TILE_SIZE * 3, alpha: 0, duration: 320, ease: 'Quad.easeIn', onComplete: then }),
      });
    };
    // The vault the other way: up out of the pit on to the fence, and down on to the floor.
    this.tweens.add({
      targets: sprite,
      y: floorY - TILE_SIZE * 2,
      alpha: 1,
      duration: 320,
      ease: 'Quad.easeOut',
      onComplete: () =>
        this.tweens.add({
          targets: sprite,
          y: floorY,
          duration: 260,
          ease: 'Quad.easeIn',
          onComplete: () => {
            audioManager.play('landThud');
            // A look back down at it first.
            sprite.setFrame(worldCharacterIdleFrame(appearance, 'up'));
            this.time.delayedCall(RIVAL_READS_MS, () => {
              sprite.setFrame(worldCharacterIdleFrame(appearance, facingToward(stand, this.currentTile)));
              this.say([reading], [stand], () =>
                over(() => {
                  sprite.destroy();
                  this.rivalAtTheRail = null;
                }),
              );
            });
          },
        }),
    });
  }

  /**
   * Whether the hall draws Oak at the rail as the scene starts: while a new
   * game chooses there and he hands the partner over (`base/starterTable.ts`);
   * while his lab is under the cloud and he is not waiting at its edge with his
   * own parcel (`oakWaitsAtTheRail`); and home from a raid with somewhere to
   * take them - a mission's thing from the third on (`oakShortTourDue`), the
   * partner fainted (`joyForTheFaintedPartner`) - since that is said and walked
   * from here, and his place at his cloud is put away while he walks
   * (`oakLeavesHisShore`). Never while he is out in the yard waiting on a walk
   * of his (`oakWaitsThere`): there is one of him. Home from THE BOLTHOLE with
   * its key turned, he stood at the rail and at his lab's cloud by the Pokémon
   * Center at once (Olly, 12 Dec 2026).
   */
  private oakStandsAtTheRail(data: BaseSceneData, game: RestoredGame, visiting: boolean): boolean {
    if (this.choosing || data.chose !== undefined) {
      return true;
    }
    if (visiting) {
      return oakWaitsAtTheRail(game);
    }
    const progress = game.raidProgress;
    const meetsTheRaid = data.arrival === 'raid' && !this.homeIsMetAtTheRail(data, game) && (oakShortTourDue(progress) || this.oakTakesYouTo(data) !== null);
    return (
      this.oakShowsTheFirstGym(data, game) ||
      this.oakHasAWordAtTheRail(data, game) ||
      ((oakWaitsAtTheRail(game) || meetsTheRaid) && oakWaitsFor === null && !(oakTourDue(progress) && data.arrival !== 'raid'))
    );
  }

  /**
   * Whether Oak leads this player up the hall to the telescope, to be shown the
   * first gym (`base/firstGym.ts`): in at the hall's own door, with him or
   * without, the first time after the harbour's ending. Never home from a raid,
   * where the rail has its own things to say.
   */
  private oakShowsTheFirstGym(data: BaseSceneData, game: RestoredGame): boolean {
    return data.room === CHOOSING_ROOM && data.throughDoor === true && data.arrival !== 'raid' && !data.visit && !isPlaytestRun() && firstGymDue(game.raidProgress);
  }

  /**
   * Where Oak is to take a player arriving in the hall (`base/oakEscort.ts`):
   * out to the keeper whose thing came home while one of the first
   * homecomings is owed - straight home from the raid only, since one walked
   * back into the hall on the way finds him waiting by that keeper in the yard
   * (`oakWaitsThere`) - to Joy when the partner is fainted, else nowhere. That
   * is owed whenever they walk in with him at the rail, and not only straight
   * home from the raid, until she has asked to heal them: whoever says NOT NOW
   * to her may jump without.
   */
  private oakTakesYouTo(data: BaseSceneData): OutWithOak | null {
    const progress = this.savedGame.raidProgress;
    if (oakTourDue(progress)) {
      return data.arrival === 'raid' ? 'shore' : null;
    }
    // Only straight home from the raid: back in the yard any other way, he is waiting there with them (`walkOnInTheYard`).
    if (data.arrival === 'raid' && oakShortTourDue(progress) && keeperAtTheShore(progress)?.bank === missionOfBank(cloudBanksLifted(progress))?.bank) {
      return 'tour';
    }
    if (data.arrival === 'raid') {
      joyHasAsked = false;
    } else if (joyHasAsked || data.escort === 'rail' || oakWaitsFor !== null || !oakWaitsAtTheRail(this.savedGame)) {
      return null;
    }
    return joyForTheFaintedPartner(this.savedGame, isPlaytestRun());
  }

  /**
   * Whoever's thing the raid brought home, met at the rail rather than walked out
   * to (`base/railMeeting.ts`). Never with the partner fainted: Oak walks them to
   * Joy, and the keeper is where they always were.
   */
  private homeIsMetAtTheRail(data: BaseSceneData, game: RestoredGame): BankMission | null {
    return data.arrival === 'raid' && joyForTheFaintedPartner(game, isPlaytestRun()) === null ? whoMeetsYouAtTheRail(game.raidProgress) : null;
  }

  /**
   * Whether Oak is at the rail with his one word about the job on his board still
   * to say (`oakGoodbye`): said once a save, as he left the player at the end of a
   * walk round, and where there is no walk round he has run over to say it.
   */
  private oakHasAWordAtTheRail(data: BaseSceneData, game: RestoredGame): boolean {
    return data.nextAtTheRail !== undefined && oakGoodbye(game.raidProgress, true).hears !== undefined;
  }

  /** Stands whoever is at the rail as the hall is built, so they are there from its first frame, and says whether they are to be heard. */
  private whoIsAtTheRail(data: BaseSceneData): 'home' | 'next' | undefined {
    if (data.arrival === 'raid') {
      standsAtTheRail = null;
      const met = this.homeIsMetAtTheRail(data, this.savedGame);
      return met && this.standAtTheRail(met) ? 'home' : undefined;
    }
    const next = data.nextAtTheRail || standsAtTheRail ? keeperAtTheShore(this.savedGame.raidProgress) : null;
    return next && this.standAtTheRail(next) && data.nextAtTheRail ? 'next' : undefined;
  }

  /** Whoever stood here was drawn in the scene before this one: left, they would still hold the tile they had. */
  private forgetWhoStoodHere(): void {
    this.railMeeting = undefined;
    this.pidgeyBeat = undefined;
    this.pidgeyOut = null;
    this.joyTells = null;
    this.meowth = null;
    this.closeUp = null;
    this.closeUpOn = null;
    this.filmEndedIn = 'black';
    this.shoreKeeper = null;
  }

  /** Stands a keeper beside the player at the rail, where the last to stand there was if they can. Says whether there was a place free. */
  private standAtTheRail(mission: BankMission): boolean {
    this.dropShoreKeeper();
    const free = (tile: GridPosition): boolean => !this.isBlocked(tile) && !this.someoneElseOn(tile);
    const tile = standsAtTheRail && free(standsAtTheRail) ? standsAtTheRail : besideYouAtTheRail(this.currentTile, this.facing, free);
    if (!tile) {
      return false;
    }
    standsAtTheRail = { ...tile };
    this.standTheKeeper({ ...mission, shore: tile, facing: facingToward(tile, this.currentTile) }, CANOPY_BAND + 0.15);
    return true;
  }

  /**
   * The player and whoever is beside them at the rail turn to each other, and
   * they say it: the thing taken and the town waking, or what TEAM PLANET took.
   * Nobody walks anywhere (`base/railMeeting.ts`).
   */
  private metAtTheRail(about: 'home' | 'next'): void {
    const keeper = this.shoreKeeper;
    if (!keeper) {
      return;
    }
    const pit = this.facing;
    this.standStill();
    this.facing = facingToward(this.currentTile, keeper.mission.shore);
    this.player.setFrame(getIdleFrame(this.facing));
    const escort: Escort = { phase: 'talking', pause: null, oak: null, spot: null, arrive: () => undefined, mission: keeper.mission, joy: null };
    this.escort = escort;
    if (!this.still) {
      this.hopFigure(keeper.sprite);
    }
    escort.pause = { leftMs: this.still ? 0 : MEET_HOP_MS, then: () => (about === 'home' ? this.takenAtTheRail(escort, pit) : this.askedAtTheRail(escort, pit)) };
  }

  /** Their thing handed over, in their own words, and the film of their piece of the town waking. */
  private takenAtTheRail(escort: Escort, pit: Direction): void {
    const { errand, shore } = escort.mission;
    this.shoreKeeper?.bubble.setVisible(false);
    const wakes = (): void => this.theTownWakes(errand.id, () => this.nextAtTheRail(escort, pit));
    const beat = this.favourHere(errand.giver);
    if (beat?.kind === 'thanks' && beat.errand.id === errand.id) {
      this.sayFavour(beat, [shore], wakes, () => undefined, (line) => saidBy(errandSpeakerName(errand), line));
    } else {
      wakes();
    }
  }

  /**
   * The film of the town coming home, seen from the hall. Written down as woken
   * once it is over, for the reason the yard's is (`breatheTheCloudIn`): seen
   * twice is better than never. Shown no film, they hear the cloud go.
   */
  private theTownWakes(broughtHome: Errand['id'], then: () => void): void {
    const { raidProgress } = this.savedGame;
    const earned = cloudBanksEarned(raidProgress);
    const woken = (): void => {
      this.saveManager.recordCloudLifted(earned);
      this.savedGame = this.saveManager.load() ?? this.savedGame;
      this.playHome();
      this.showTheBoss(broughtHome, then);
    };
    if (!this.showFilm('homecoming', { bank: earned - 1, progress: raidProgress, player: this.playerTexture }, woken)) {
      audioManager.play('cloudBreath');
      woken();
    }
  }

  /** The town woken: BROCK takes them to see what his crate is for, and anybody else has made way for whoever wants the next thing. */
  private nextAtTheRail(escort: Escort, pit: Direction): void {
    const at = { ...this.currentTile };
    if (escort.mission.bank === 'workshop') {
      this.say([brockComeAndSee()], [escort.mission.shore], () => {
        backToTheRail = { at, facing: pit };
        this.goTo({ savedGame: this.savedGame, room: BROCK_HOME, throughDoor: true, brocksShow: true }, 'interiorEnter');
      });
      return;
    }
    this.leaving = true;
    this.partner?.tuckIn();
    this.scene.start('base', { savedGame: this.savedGame, room: CHOOSING_ROOM, at, facing: pit, nextAtTheRail: this.filmEndedIn } satisfies BaseSceneData);
  }

  /** What MISSION 1 has to happen in the hall as it opens: Oak to send them for a PIDGEY, or JOY to come in behind it. */
  private whatThePidgeyIsFor(data: BaseSceneData): 'catch' | 'joy' | undefined {
    if (this.arena === null || this.visit || this.choosing || data.chose !== undefined || data.rivalDue !== undefined || isPlaytestRun()) {
      return undefined;
    }
    const step = pidgeyStep(this.savedGame.raidProgress);
    // Sent once, as the game is come back to or home from a raid with none: every other time he is there to be asked.
    return step === 'joy' || (step === 'catch' && (data.continued === true || data.arrival === 'raid')) ? step : undefined;
  }

  /** Oak wants a PIDGEY, and does not say why: his one line, and MISSION 1's ribbon with the player already free to jump. */
  private oakSendsForAPidgey(): void {
    if (isPlaytestRun() || !isPidgeyRaid(this.savedGame.raidProgress)) {
      return;
    }
    this.say([OAK_WANTS_A_PIDGEY], [OAK_AT_THE_RAIL], () => this.putTheRibbonUp({ ...PIDGEY_MISSION, icon: 'poke-ball' }));
  }

  /**
   * Home with a PIDGEY: out of its ball, out of the door into the cloud where
   * everybody is lost, and back with JOY running behind it (`base/pidgeyFindsJoy.ts`).
   * With no PIDGEY at base - a save from before it was MISSION 1 - or less motion
   * asked for, she comes in by herself or is simply there. Nothing is written down
   * until she has said what she wants, so a page closed on it sees it again.
   */
  private pidgeyFindsJoy(): void {
    const pit = this.facing;
    this.standStill();
    const free = (tile: GridPosition): boolean => !this.isBlocked(tile) && !this.someoneElseOn(tile);
    const stand = besideYouAtTheRail(this.currentTile, pit, free) ?? { x: this.currentTile.x + 1, y: this.currentTile.y };
    const pidgey = this.savedGame.stash.listPokemon().find(({ pokemon }) => pokemon.base.dexId === PIDGEY_DEX)?.pokemon;
    // From just past the bottom of the view, so nobody is seen to come out of nowhere: the close one, with a PIDGEY to come in on.
    const outOfSight =
      pidgey && !this.still
        ? outOfTheCloseUp({ x: this.currentTile.x, y: this.currentTile.y + 1 }, this.scale.height / closestZoom(this.scale) / TILE_SIZE)
        : Math.ceil(this.cameras.main.worldView.bottom / TILE_SIZE) + 1;
    const way = this.still ? null : this.walkUpTheHallTo(stand, Math.max(RIVAL_WALK_STEPS, outOfSight - this.currentTile.y));
    const joy = (): ScriptedWalker => {
      const walker = ScriptedWalker.standing(this, 'nurse-joy', way?.[0] ?? stand, way ? 'up' : facingToward(stand, this.currentTile), JOY_STEP_MS);
      this.walkers.push(walker);
      return walker;
    };
    const comesIn = (then: () => void): void => {
      const walker = joy();
      this.facing = 'down';
      this.player.setFrame(getIdleFrame(this.facing));
      const there = (): void => {
        walker.face(facingToward(stand, this.currentTile));
        this.facing = facingToward(this.currentTile, stand);
        this.player.setFrame(getIdleFrame(this.facing));
        then();
      };
      if (way) {
        walker.walk(way, there);
      } else {
        there();
      }
    };
    if (!way || !pidgey) {
      comesIn(() => this.joyAsks(stand, pit, pidgey !== undefined, null));
      return;
    }
    // The PIDGEY has the eye, and nothing over anybody's head takes it.
    this.partner?.hush();
    // Off the runner, which is JOY's way up, and never on the partner.
    const { x, y } = this.currentTile;
    const partner = this.partner?.standingTile() ?? null;
    const from = [{ x: x - 1, y: y + 1 }, { x: x - 1, y }, { x: x - 2, y: y + 1 }].find((tile) => free(tile) && !(partner && sameTile(partner, tile))) ?? { x: x - 1, y: y + 1 };
    const flight: PidgeyFlight = { from, looks: facingToward(from, { x, y: from.y }), outOfSightY: outOfSight, joyRunsMs: (way.length - 1) * JOY_STEP_MS };
    this.facing = 'down';
    this.player.setFrame(getIdleFrame(this.facing));
    const out: PidgeyFindsJoyView = new PidgeyFindsJoyView(this, {
      flight,
      player: this.currentTile,
      shiny: pidgey.shiny,
      joyComes: () => comesIn(() => this.joyAsks(stand, pit, true, out)),
    });
    this.pidgeyOut = out;
  }

  /**
   * JOY beside the player: who she is, her last POTION for a team that needs it, and
   * her MEDICINE BAG, which is MISSION 2 from her last word on. Her words over, it is
   * all written down at once (`SaveManager.joyAsksForHerBag`), and she waits there.
   */
  private joyAsks(at: GridPosition, pit: Direction, foundByPidgey: boolean, pidgey: PidgeyFindsJoyView | null): void {
    const mission = missionOfBank(0)!;
    const { errand } = mission;
    const hurt = this.savedGame.stash.listPokemon().some(({ pokemon }) => pokemon.currentHp < pokemon.maxHp);
    const { lines, potionAt, takenAt, wentAt } = joysWords({ foundByPidgey, hurt, asks: errand.asks });
    this.pidgeyOut = null;
    this.say(
      lines,
      [at],
      () => {
        const written = this.saveManager.joyAsksForHerBag();
        const loaded = written ? this.saveManager.load() : null;
        // Storage would not have it: she has still asked, for as long as this page is open.
        this.savedGame = loaded ?? { ...this.savedGame, raidProgress: { ...this.savedGame.raidProgress, errands: withJoysMission(this.savedGame.raidProgress.errands) } };
        this.handed?.putAway();
        this.theHallAsItIsNow();
        this.partnerOutOfItsBall(null);
        pidgey?.goesBackIn();
        this.closeUpOn = null;
        this.walkers.forEach((walker) => sameTile(walker.tile, at) && walker.destroy());
        this.walkers = this.walkers.filter((walker) => !walker.gone);
        this.standTheKeeper({ ...mission, shore: at, facing: facingToward(at, this.currentTile) }, CANOPY_BAND + 0.15);
        standsAtTheRail = { ...at };
        this.facing = pit;
        this.player.setFrame(getIdleFrame(pit));
        this.showMoment();
        this.putTheRibbonUp({ ...missionTitle(errand)!, icon: itemIconName(errand.itemId) });
      },
      (index) => {
        if (index === potionAt) {
          this.joysLastPotion(at);
        } else if (JOY_WAS_ROBBED && index === takenAt) {
          this.joyWasRobbed(at, pit, pidgey);
        } else if (JOY_WAS_ROBBED && index === wentAt) {
          this.theyWentThatWay(pit);
        }
      },
    );
  }

  /** Out of her hands and over to the partner, which is mended by it: the last of it is gone as it smiles, where the smile goes. */
  private joysLastPotion(from: GridPosition): void {
    const mended = (): void => {
      audioManager.play('joyHeals');
      this.partnerOutOfItsBall(null);
      this.partner?.healed();
      const potion = this.handed;
      this.time.delayedCall(HEALS_MS - PUT_AWAY_MS, () => potion?.putAway());
    };
    if (JOY_WAS_ROBBED) {
      this.handAcross([{ itemId: 'potion', quantity: 1 }], from, 'partner', mended);
    }
    if (!this.handed || this.still) {
      mended();
    }
  }

  /** What was done to her, seen as she says it (`feel/joyWasRobbed.ts`): nobody is grinning, and everybody is looking at her. */
  private joyWasRobbed(at: GridPosition, pit: Direction, pidgey: PidgeyFindsJoyView | null): void {
    this.handed?.putAway();
    this.partner?.hush();
    this.partner?.lookAt(at);
    const joy = this.walkers.find((walker) => sameTile(walker.tile, at));
    if (joy && !this.still) {
      this.joyTells = new JoyWasRobbedView(this, { joy, at, pit, pidgey });
    }
  }

  /** Where they went with it: everybody turns to the pit, and the partner is ready to go. */
  private theyWentThatWay(pit: Direction): void {
    this.joyTells?.ranOff();
    if (this.still) {
      return;
    }
    const { x, y } = DIRECTION_DELTAS[pit];
    this.facing = pit;
    this.player.setFrame(getIdleFrame(pit));
    const partner = this.partner?.standingTile();
    if (partner) {
      this.partner?.lookAt({ x: partner.x + x, y: partner.y + y });
      this.partner?.showBubble('exclaim');
      this.partner?.hop();
    }
  }

  /**
   * What the hall is holding, over the save as it now stands: everybody JOY has
   * just mended, and the PIDGEY on the bench. Left as it was, the edge drew them
   * hurt and the raid would have taken them so.
   */
  private theHallAsItIsNow(): void {
    const { kit } = this;
    if (!kit) {
      return;
    }
    const { stash, raidProgress } = this.savedGame;
    kit.game = this.savedGame;
    kit.flow.rebase(stash);
    for (const id of raidProgress.lastBench ?? []) {
      if (!kit.flow.party.some((stored) => stored.id === id)) {
        kit.flow.togglePokemon(id);
      }
    }
    this.furniture?.show(kit.flow, partnerOf(stash)?.id ?? null);
    this.sayStationNotes();
  }

  /**
   * What TEAM PLANET took and where it is, in the words said at their own shore;
   * and then the player is their own, facing the pit, as the ribbon comes down.
   */
  private askedAtTheRail(escort: Escort, pit: Direction): void {
    const { errand, shore } = escort.mission;
    const name = (errand.called ?? errand.name).toUpperCase();
    const over = (): void => {
      this.escort = null;
      this.facing = pit;
      this.player.setFrame(getIdleFrame(pit));
      this.showMoment();
      const title = missionTitle(errand);
      if (title) {
        this.putTheRibbonUp({ ...title, icon: itemIconName(errand.itemId) });
      }
    };
    this.say(errand.asks.map((line) => saidBy(name, line)), [shore], () => {
      this.tellMission(errand.id);
      const { lines, hears } = oakGoodbye(this.savedGame.raidProgress, true);
      if (!hears) {
        over();
        return;
      }
      // Oak with the job on his board still to tell of, once a save (`oakHasAWordAtTheRail`).
      this.say(lines, [OAK_AT_THE_RAIL], () => {
        this.hearFirstWords(hears);
        over();
      });
    });
  }

  /** Out of BROCK's workshop and back to the rail he took them from, where whoever wants the next thing has got to. */
  private backFromBrocks({ at, facing }: { readonly at: GridPosition; readonly facing: Direction }): void {
    backToTheRail = null;
    this.goTo({ savedGame: this.savedGame, room: CHOOSING_ROOM, at, facing, nextAtTheRail: 'black' }, 'interiorLeave');
  }

  /**
   * The partner is at base fainted, Joy's Center is out of the cloud and she
   * has not asked yet: a walk of Oak's ends at her door (`base/faintedPartner.ts`).
   */
  private partnerOwedJoy(): boolean {
    return !joyHasAsked && joyForTheFaintedPartner(this.savedGame, isPlaytestRun()) === 'center';
  }

  /**
   * Oak at the rail (`base/oakEscort.ts`): out through the hall's door they go
   * together. On a walk to the keeper whose thing came home, his one line is
   * said out at the door, where the yard is theirs (`walkToJoy`); on any
   * other, here.
   */
  private oakTakesYouToJoy(to: OutWithOak, from: GridPosition = OAK_AT_THE_RAIL): void {
    this.standStill();
    const out = (): void => {
      hallDoorsOpen = false;
      this.goTo(
        { savedGame: this.savedGame, from: CHOOSING_ROOM, throughDoor: true, escort: to === 'shore' ? true : to },
        'interiorLeave',
      );
    };
    if (to === 'shore') {
      out();
      return;
    }
    const home = keeperAtTheShore(this.savedGame.raidProgress);
    const line =
      to !== 'tour'
        ? oakTakesYouToTheCenter(this.partnerName() ?? 'your Pokémon')
        : home
          ? oakComeAndSee(home.errand)
          : oakAtTheRail(this.savedGame.raidProgress, this.hurtAtBase());
    this.say([line], [from], out);
  }

  /**
   * Out of THE RAID ARENA with Oak, the partner fainted: he leads the player to
   * the Pokémon Center's door, a step ahead with them beside him, as he walked
   * them to Joy at the shore after their first raid (`planEscort`). There he
   * sends them in, and she speaks first (`joySeesYou`). With no clear way to
   * the door, they are left to walk it.
   */
  private walkToJoysDoor(): void {
    const door = doorNamed(JOY_HOME);
    const oakFrom = this.besideThePlayer();
    // The door is met from below, as every door in the harbour is: its middle tile.
    const doorway = door?.tiles[Math.floor(door.tiles.length / 2)];
    const plan = doorway && oakFrom ? this.escortPlan(oakFrom, doorway, 'up') : null;
    if (!door || !doorway || !oakFrom || !plan || plan.front.x !== doorway.x || plan.front.y !== doorway.y + 1) {
      return;
    }
    const oak = ScriptedWalker.standing(this, OAK_DESIGN, oakFrom, this.facing, ESCORT_STEP_MS);
    this.walkers.push(oak);
    // Home with the partner fainted while his parcel is the mission in hand,
    // he stood at his lab's cloud with it in his thoughts as well as walking
    // them to Joy (the first session's look, 9 Dec 2026: two PROF. OAKs).
    this.oakLeavesHisShore();
    this.standStill();
    this.toJoysDoor = {
      pause: { leftMs: this.still ? 0 : ESCORT_SET_OFF_MS, then: () => oak.walk(plan.oak, undefined, this.oaksPaceMs) },
      oak,
      trail: plan.player.slice(),
      doorway,
      sentIn: false,
      tells: true,
    };
  }

  /** A frame of the walk to Joy's door: a pause, the walk beside Oak, and in through it once he has said so. */
  private advanceDoorEscort(walk: DoorEscort, deltaMs: number): void {
    const pause = walk.pause;
    if (pause) {
      pause.leftMs -= deltaMs;
      if (pause.leftMs > 0) {
        return;
      }
      walk.pause = null;
      pause.then();
      return;
    }
    // Behind JOY or BROCK, at the pace they lead them in at.
    const stepMs = walk.tells ? this.oaksPaceMs : ESCORT_STEP_MS;
    this.walkWithOak({ oak: walk.oak, trail: walk.trail, stepMs }, deltaMs, () => {
      if (walk.sentIn) {
        return;
      }
      walk.sentIn = true;
      this.facing = 'up';
      this.player.setFrame(getIdleFrame(this.facing));
      const oak = walk.oak;
      if (!oak) {
        return;
      }
      oak.face(facingToward(oak.tile, this.currentTile));
      const hurt = (walk.withHerBag ? this.hurtAtBase() : undefined) ?? this.partnerName() ?? 'your Pokémon';
      this.say([oakAtJoysDoor(hurt)], [oak.tile], () => {
        oak.face(facingToward(oak.tile, walk.doorway));
        // The step up into the doorway is what takes them in (`enterRoom`).
        if (walk.withHerBag) {
          this.followingIn = { door: JOY_HOME, oakWaits: { ...oak.tile } };
        } else {
          this.intoJoysDoor = true;
          oakWaitsOutside = walk.waits ? { door: JOY_HOME, at: { ...oak.tile } } : null;
        }
        walk.trail.push(walk.doorway);
      });
    });
  }

  /**
   * Out of THE RAID ARENA with Oak: at its door he says his one line, where
   * they are off to, and walks them there - the keeper whose thing came home
   * waits at the cloud's edge, and Oak leads a step ahead with the player's
   * steps taken for them behind him (`setOffWithOak`, `oakWalksThePlayer`,
   * `planEscort`), telling his tale of THE RAID ARENA as they go (Olly,
   * 12 Dec 2026: "I think Oak should just walk you"). His short walk from the
   * third mission on said its line at the rail, or says it here to a game come
   * back to (`continued`). The same walk takes them to Joy with the partner
   * fainted and her Center still under the cloud (`mendingOnly`), and she mends
   * them where she stands. With no clear way to her - somebody
   * standing round her - the cloud lifts as it did before anybody took them.
   */
  private walkToJoy(short = false, continued = false, mendingOnly = false): void {
    const keeper = this.shoreKeeper;
    const oakFrom = this.besideThePlayer(true);
    const plan = keeper && oakFrom ? this.escortPlan(oakFrom, keeper.mission.shore, keeper.mission.facing) : null;
    if (!keeper || !oakFrom || !plan) {
      this.breatheTheCloudIn();
      return;
    }
    const oak = ScriptedWalker.standing(this, OAK_DESIGN, oakFrom, this.facing, ESCORT_STEP_MS);
    this.walkers.push(oak);
    this.standStill();
    // His own want, the parcel: there is one of him, and he is the one walking.
    this.oakLeavesHisShore();
    const setOff = (): void => {
      if (!short && !mendingOnly) {
        this.oakSaysWhereTo(escort, oak, plan);
      } else if (continued) {
        const line = mendingOnly ? oakTakesYouToTheCenter(this.partnerName() ?? 'your Pokémon') : oakComeAndSee(keeper.mission.errand);
        this.say([line], [oak.tile], () => this.setOffWithOak(escort, oak, plan));
      } else {
        this.setOffWithOak(escort, oak, plan);
      }
    };
    const escort: Escort = {
      meets: continued,
      mendingOnly,
      phase: 'walking',
      pause: { leftMs: this.still ? 0 : ESCORT_SET_OFF_MS, then: setOff },
      oak,
      spot: plan.front,
      heel: plan.beside,
      arrive: () => this.arriveAtJoy(escort),
      mission: keeper.mission,
      joy: null,
    };
    this.escort = escort;
    this.turnToOak(escort, oak);
    // Out in front of them while they look round and he says where they are off to.
    this.oakStepsOutInFront(escort, oak, plan);
  }

  /**
   * Into the yard, with a walk of Oak's owed or not: the square's cloud waits
   * for Joy's healing while she is the one to see, the house's for its key
   * handed to the POLICEMAN, and from the third mission on each piece's for its
   * thing handed to its keeper (`base/oakEscort.ts`). Out of the hall with Oak,
   * he walks them there now, and so he does on the title's CONTINUE, from their
   * side (`oakIsAtTheirSide`); back in the yard out of a room gone into on the
   * way, he is waiting there with them. Come back to after mission 9, the READER
   * stood at her cloud's edge with no mark at all, the piece woken round her and his walk
   * gone (the first session's look, 10 Dec 2026).
   */
  private walkOnInTheYard(data: Pick<BaseSceneData, 'escort' | 'continued'>): void {
    const keeperWaits = !this.visit && this.tourKeeperWaits();
    const shortWalkWaits = !this.visit && this.shortTourKeeperWaits();
    const continued = data.continued === true;
    if (keeperWaits && (data.escort === true || continued)) {
      this.walkToJoy(false, continued);
    } else if (shortWalkWaits && (data.escort === 'tour' || continued)) {
      // From the third mission on, his short walk.
      this.walkToJoy(true, continued);
    } else if (keeperWaits || shortWalkWaits) {
      this.oakWaitsThere('tour');
    } else {
      const breathing = this.breatheTheCloudIn();
      // A bank lifting is watched first, and the walk waits under it (`cloudLook`).
      if (data.escort === 'center') {
        this.walkToJoysDoor();
      } else if (data.escort === 'cloud-edge') {
        this.walkToJoy(false, false, true);
      } else if (continued && breathing) {
        this.oakAfterTheLook = true;
      } else if (continued) {
        this.bossAndThenOak();
      }
    }
  }

  /**
   * A game come back to with the title's CONTINUE while Oak still has somewhere
   * to take the player (`whatOakOwes`): he is standing right beside them, says
   * so, and walks them on from there. In to Joy with her bag still in their
   * hands or the partner fainted, to THE BOLTHOLE's door, on to whoever wants
   * the next thing, to the telescope and the first gym - or nowhere, when the next thing is his own, or it is the end of it all
   * and he is there to see it with them. He used to be left where the walk
   * was going, up to 29 steps away and off the screen, or was nowhere at all
   * (Olly, 22 Dec 2026: "oak can go beside the player on continue").
   */
  private oakIsAtTheirSide(): void {
    // The harbour's ending playing as they come back is its own moment, and says where he is waiting.
    const owes = this.visit || this.cheer ? null : whatOakOwes(this.savedGame, isPlaytestRun());
    if (owes === null) {
      this.remindOfTheMission();
      return;
    }
    if (owes === 'joy-at-the-shore') {
      this.walkToJoy(false, true, true);
      return;
    }
    const at = this.besideThePlayer(true);
    const bank = owes === 'joys-counter' || owes === 'joys-door' ? 'center' : owes === 'house' ? 'bolthole' : this.shoreKeeper?.mission.bank;
    // The missions all done, the walk to the first gym carries the last of them.
    const mission = owes === 'first-gym' || owes === 'the-end' ? BANK_MISSIONS[BANK_MISSIONS.length - 1] : BANK_MISSIONS.find((each) => each.bank === bank);
    if (owes === 'the-end' && this.cheerAfterTheLook) {
      // Two big moments never at once: after every gym beaten, it is there the next time they are out here.
      return;
    }
    if (owes === 'the-end' && !at) {
      this.theEndIfItHasCome();
      return;
    }
    if (!at || !mission) {
      return;
    }
    const oak = ScriptedWalker.standing(this, OAK_DESIGN, at, facingToward(at, this.currentTile), ESCORT_STEP_MS);
    this.walkers.push(oak);
    this.oakLeavesHisShore();
    this.standStill();
    const escort: Escort = {
      meets: true,
      phase: 'farewell',
      pause: null,
      oak,
      spot: null,
      arrive: () => undefined,
      mission,
      joy: owes === 'workshop' ? this.brockComesForThem(at) : null,
    };
    const walkOn = (): void => {
      if (escort.joy) {
        this.keeperLeadsYouIn(escort, BROCK_HOME, brockComeAndSee());
      } else if (owes === 'joys-counter') {
        this.oakWalksYouInWithHerBag(escort, oak);
      } else if (owes === 'joys-door') {
        // Joy first, and then wherever his walk had still to go: he waits outside for them.
        const onTo = whereHeGoesOnTo(this.savedGame.raidProgress);
        if (!this.oakWalksOnToJoysDoor(escort, oak, onTo === 'house' || onTo === 'workshop' || onTo === 'next-keeper')) {
          this.escort = null;
          this.oakGoesHome(oak);
        }
      } else if (owes === 'house') {
        this.oakToTheDoor(escort, oak);
      } else if (owes === 'the-end') {
        this.oakGoesBack(escort, oak);
      } else if (owes === 'own-want') {
        this.oakSaysHisOwn(escort, oak);
      } else if (owes === 'first-gym') {
        this.oakWalksYouToTheRail(escort, oak, { lines: namedLines(FIRST_WORDS.firstGym, FIRST_WORDS.firstGym.lines), read: () => undefined }, () => {
          this.escort = null;
          this.oakGoesHome(oak);
        });
      } else {
        this.oakWalksYouOn(escort, oak);
      }
    };
    escort.pause = { leftMs: this.still ? 0 : ESCORT_SET_OFF_MS, then: walkOn };
    this.escort = escort;
    this.turnToOak(escort, oak);
  }

  /**
   * BROCK, for a player who closed the tab between his crate coming home and
   * his workshop being shown them: beside them with Oak, to lead them in as he
   * was about to (`keeperLeadsYouIn`). Null with nowhere for him to stand, and
   * Oak walks them on.
   */
  private brockComesForThem(oak: GridPosition): ScriptedWalker | null {
    const at = this.besideThePlayer(true, [oak]);
    if (!at) {
      return null;
    }
    const brock = ScriptedWalker.standing(this, 'brock', at, facingToward(at, this.currentTile), ESCORT_STEP_MS);
    this.walkers.push(brock);
    return brock;
  }

  /** The keeper's thanks for the last thing handed over and what they gave, if the tab closed before it was said (`RaidProgress.giftUntold`). */
  private giftToTell(): readonly string[] {
    const { raidProgress, stash } = this.savedGame;
    return raidProgress.giftUntold ? giftUntoldLines(raidProgress.giftUntold, stash.partner()?.pokemon.name, saidBy) : [];
  }

  private tellTheGift(lines: readonly string[], then: () => void): void {
    const giver = this.giverComesBack();
    this.say(
      lines,
      giver ? [giver.walker.tile] : [],
      () => {
        this.giftTold();
        this.giverGoesHome(giver, then);
      },
      // On what they gave, after their thanks, as the first time (`sayFavour`).
      (index) => {
        if (index === lines.length - 1) {
          audioManager.play('itemObtained');
        }
      },
    );
  }

  /**
   * Whoever was thanking them when the tab closed, stood beside them in the yard
   * to say it: the box said DOCK WORKER: "Her bell!" outside THE RAID ARENA with
   * nobody there, and the quay out of sight (playtest, 22 Dec 2026). In a room it
   * is its keeper's to say, who is there already.
   */
  private giverComesBack(): { readonly walker: ScriptedWalker; readonly mission: BankMission } | null {
    const untold = this.savedGame.raidProgress.giftUntold;
    const mission = this.place.room ? undefined : BANK_MISSIONS.find(({ errand }) => errand.id === untold?.errand);
    const at = mission && this.besideThePlayer(true);
    if (!mission || !at) {
      return null;
    }
    // One of the harbour's own people is not also at the end of their street.
    const person = harbourPersonOf(mission.errand.giver);
    if (person) {
      this.offTheirBeat.add(person.id);
      this.restockHarbourLife();
    }
    const walker = ScriptedWalker.standing(this, mission.errand.speaker, at, facingToward(at, this.currentTile), ESCORT_STEP_MS);
    this.walkers.push(walker);
    this.turnToward(at);
    return { walker, mission };
  }

  /**
   * Off home once it is said, and then the way on. Thanked by OAK, the way on is
   * often OAK's too: he is the one who takes them, from where he stands, and not a
   * second one beside the first.
   */
  private giverGoesHome(giver: { readonly walker: ScriptedWalker; readonly mission: BankMission } | null, then: () => void): void {
    if (giver?.mission.errand.speaker === OAK_DESIGN) {
      const { tile } = giver.walker;
      giver.walker.destroy();
      this.walkers = this.walkers.filter((walker) => walker !== giver.walker);
      then();
      if (!this.escort) {
        const oak = ScriptedWalker.standing(this, OAK_DESIGN, tile, facingToward(tile, this.currentTile), ESCORT_STEP_MS);
        this.walkers.push(oak);
        this.oakGoesHome(oak);
      }
      return;
    }
    if (giver) {
      this.walkBackToTheirBeat(giver.walker, giver.mission);
    }
    then();
  }

  /** The gift's last box is read: a tab closed from here on has nothing left to say about it. */
  private giftTold(): void {
    if (this.saveManager.giftHasBeenTold()) {
      this.savedGame = this.saveManager.load() ?? this.savedGame;
    }
  }

  /** On a game come back to, the player looks at Oak where he stands to say his line (`Escort.meets`). */
  private turnToOak(escort: Escort, oak: ScriptedWalker): void {
    if (escort.meets && !this.targetTile) {
      this.turnToward(oak.tile);
    }
  }

  /** The player, standing, turned to look at a tile. */
  private turnToward(tile: GridPosition): void {
    this.facing = facingToward(this.currentTile, tile);
    this.player.setFrame(getIdleFrame(this.facing));
  }

  /** Oak's own want, said from beside the player: its ribbon comes down, and he goes to stand at his lab's cloud with it. */
  private oakSaysHisOwn(escort: Escort, oak: ScriptedWalker): void {
    const { errand } = escort.mission;
    escort.phase = 'talking';
    this.say(errand.asks.map((line) => saidBy('OAK', line)), [oak.tile], () => {
      this.tellMission(errand.id);
      this.stampTheMission(escort, () => {
        this.escort = null;
        this.oakToHisShore(oak);
      });
    });
  }

  /**
   * Out at THE RAID ARENA's door, Oak turns to the player and says where they
   * are off to: his one line home (`oakAtTheRail`).
   */
  private oakSaysWhereTo(escort: Escort, oak: ScriptedWalker, plan: EscortPlan): void {
    // Stepping out in front of them, he turns back to them once he is there (`oakAtTheFront`).
    if (oak.standing) {
      oak.face(facingToward(oak.tile, this.currentTile));
    }
    this.say([oakAtTheRail(this.savedGame.raidProgress, this.hurtAtBase())], [oak.tile], () => this.setOffWithOak(escort, oak, plan));
  }

  /**
   * At the cloud's edge for the first time, with the town still all under it,
   * Oak says whose it is, and after them (`FIRST_WORDS.lab`): the game's
   * premise, said with the cloud filling half the screen and a beat before the
   * first of it goes. At the rail, before the first jump, ten players in two
   * tests took it for a figure of speech (12 and 15 Dec 2026); at THE RAID
   * ARENA's door the cloud was a screen away down the avenue, and one who does
   * not play games looked round for it and found none (22 Dec 2026). True once,
   * and `then` follows either way.
   */
  private oakSaysWhoseCloud(escort: Escort, then: () => void): void {
    const progress = this.savedGame.raidProgress;
    const oak = escort.oak;
    if (!oak || cloudBanksLifted(progress) > 0 || hasHeard(progress.firstWordsHeard, 'lab')) {
      then();
      return;
    }
    oak.face(facingToward(oak.tile, this.currentTile));
    this.say(namedLines(FIRST_WORDS.lab, FIRST_WORDS.lab.lines), [oak.tile], () => {
      // Heard once it is read: closed under it, CONTINUE has him say it again.
      this.hearFirstWords('lab');
      oak.face(facingToward(oak.tile, escort.mission.shore));
      then();
    });
  }

  /**
   * Oak waiting in the yard where a walk of his was going, come back to from a
   * room gone into on the way: he stands in his place beside the
   * spot, turned to whoever it is for, and the floor arrow is on the spot
   * - the keeper whose thing came home (`tourKeeperWaits`, or on his short
   * walk `shortTourKeeperWaits`), whoever wants the next
   * thing, or THE BOLTHOLE's door (`oakWaitsFor`). Nothing, and his walk
   * forgotten, with no place to stand.
   */
  private oakWaitsThere(leg: 'tour' | 'on' | 'door'): void {
    const keeper = this.shoreKeeper;
    const doorway = leg === 'door' ? doorNamed(HOUSE_DOOR_ID)?.tiles[0] : undefined;
    const mission = leg === 'door' ? BANK_MISSIONS.find((each) => each.bank === 'bolthole') : keeper?.mission;
    const target = leg === 'door' ? doorway : keeper?.mission.shore;
    const facing = leg === 'door' ? 'up' : keeper?.mission.facing;
    const plan = target && facing ? this.escortPlan(this.currentTile, target, facing) : null;
    if (!mission || !target || !plan || (doorway && !sameTile(plan.front, { x: doorway.x, y: doorway.y + 1 }))) {
      oakWaitsFor = null;
      return;
    }
    // His place on their way in to the spot, he waits a step off it until they are on it (`oakStandsAside`).
    const aside = this.oakStandsAsideFor(plan);
    const standing = aside?.wait ?? plan.aside;
    const oak = ScriptedWalker.standing(this, OAK_DESIGN, standing, facingToward(standing, target), ESCORT_STEP_MS);
    this.walkers.push(oak);
    this.oakLeavesHisShore();
    const escort: Escort = {
      phase: 'walking',
      pause: null,
      oak,
      spot: plan.front,
      heel: plan.beside,
      from: { ...this.currentTile },
      stepIn: aside?.stepIn ?? null,
      arrive: () =>
        leg === 'tour' ? this.arriveAtJoy(escort) : leg === 'on' ? this.keeperGivesTheMission(escort, oak) : this.theKeyTurns(escort, oak, doorway!),
      mission,
      joy: null,
    };
    this.escort = escort;
    this.showTheWayTo(plan.front, plan.face);
  }

  /**
   * Whether the keeper at the shore is the one whose thing has come home and
   * whose piece Oak's tour is to wake (`oakTourDue`): Joy with her bag, the
   * POLICEMAN with the key.
   */
  private tourKeeperWaits(): boolean {
    const progress = this.savedGame.raidProgress;
    const mission = this.shoreKeeper?.mission;
    return oakTourDue(progress) && mission !== undefined && mission.bank === missionOfBank(cloudBanksLifted(progress))?.bank;
  }

  /** The same, for Oak's short walk from the third mission on (`oakShortTourDue`). */
  private shortTourKeeperWaits(): boolean {
    const progress = this.savedGame.raidProgress;
    const mission = this.shoreKeeper?.mission;
    return oakShortTourDue(progress) && mission !== undefined && mission.bank === missionOfBank(cloudBanksLifted(progress))?.bank;
  }

  /**
   * How long each of them takes over a tile on a walk of Oak's (`escortPaceMs`):
   * at a walk to JOY the first time, and at a run on every walk after it.
   */
  private get oaksPaceMs(): number {
    return escortPaceMs(this.savedGame.raidProgress);
  }

  /**
   * Joy at the shore, spoken to by a player who came down to her on their own
   * while she is the one to see (no way for Oak to walk them there): she
   * sees to the team herself, and the cloud goes all the same.
   */
  private joySeesYouAlone(mission: BankMission, mendingOnly = false): void {
    this.standStill();
    const escort: Escort = { phase: 'talking', pause: null, oak: null, spot: null, arrive: () => undefined, mission, joy: null, mendingOnly };
    this.escort = escort;
    this.talkWithJoy(escort);
  }

  /**
   * A frame of the walk to Joy and what follows it: a pause running down, the
   * player walked to the spot behind Oak (`oakWalksThePlayer`) or on their own
   * feet up to him where he waits (`oakWaitsThere`), or the square's cloud
   * being watched until it is grey. True only while they walk up to him
   * themselves: then the frame goes on to their keys, as anywhere in the yard.
   */
  private advanceEscort(deltaMs: number): boolean {
    const escort = this.escort;
    if (!escort) {
      return true;
    }
    const pause = escort.pause;
    if (pause) {
      pause.leftMs -= deltaMs;
      if (pause.leftMs > 0) {
        return false;
      }
      escort.pause = null;
      pause.then();
      return false;
    }
    if (escort.phase === 'walking') {
      if (escort.from === undefined) {
        return false;
      }
      if (escort.reached || (!this.targetTile && escort.spot !== null && sameTile(this.currentTile, escort.spot))) {
        this.thereWithOak(escort);
        return false;
      }
      if (escort.trail) {
        this.oakWalksThePlayer(escort, deltaMs);
        return false;
      }
      return true;
    }
    // The breath has gone up the avenue and left the square grey: Joy's healing
    // wakes it, from where she stands.
    if (escort.phase === 'breath' && this.cloud?.frozen) {
      escort.phase = 'flash';
      escort.pause = {
        leftMs: this.still ? 0 : ESCORT_GREY_MS,
        then: () => this.cloud?.stepped(escort.joy?.tile ?? escort.mission.shore),
      };
    }
    return false;
  }

  /**
   * The player walking up on their own feet to where Oak waits for them, the
   * floor arrow on where they are to stand and every key of the yard theirs
   * (`oakWaitsThere`: come back to a walk of his from a room).
   * Null on a walk he walks them on himself (`oakWalksThePlayer`), where their
   * keys move nothing.
   */
  private walkingWithOak(): Escort | null {
    const escort = this.onOaksWalk();
    return escort && escort.trail === undefined ? escort : null;
  }

  /** On a walk with Oak to the spot, walked by him or on their own feet: from his setting off until they are there. */
  private onOaksWalk(): Escort | null {
    const escort = this.escort;
    return escort && escort.phase === 'walking' && escort.pause === null && escort.spot !== null && escort.from !== undefined && !escort.reached
      ? escort
      : null;
  }

  /**
   * Oak walks the player to the spot (Olly, 12 Dec 2026: "I think Oak
   * should just walk you. You shouldn't have control over the keys, he'd take
   * you to the place"): their steps are taken for them, behind him along the
   * way he leads (`leadWay`), as FireRed's Oak walks the player from the
   * long grass to his lab. They wait while he steps out in front, and for any
   * tile he is on; stood in their way at his place, he is walked round. Their
   * keys move nothing, and his tale is told as they go (`tellTheTale`).
   */
  private oakWalksThePlayer(escort: Escort, deltaMs: number): void {
    const trail = escort.trail;
    const oak = escort.oak && !escort.oak.gone ? escort.oak : null;
    if (!trail || (escort.lead && !escort.lead.atTheFront)) {
      return;
    }
    const next = trail[0];
    if (!this.targetTile && next && oak?.standing && oak.holds(next) && escort.spot) {
      // He is at his place, and it is on their way: round him to the spot.
      const round = straightestPath(this.currentTile, this.facing, escort.spot, (tile) => this.leadBlocks(oak)(tile) || oak.holds(tile));
      if (round) {
        trail.splice(0, trail.length, ...round.slice(1));
      }
    }
    this.walkWithOak({ oak, trail, stepMs: this.oaksPaceMs }, deltaMs, () => undefined);
  }

  /**
   * Oak sets off and walks the player to the spot: a step ahead of them all
   * the way (`ScriptedWalker.leads`, `LEAD_REACH`), their steps taken for them
   * behind him along the way he leads (`oakWalksThePlayer`). Olly's
   * homecoming (10 Dec 2026): "Oak should lead you to the policeman"; and on
   * 12 Dec: "Oak should just walk you. You shouldn't have control over the
   * keys". A walk that is not the keeper whose thing came home's is
   * remembered past a room gone into (`oakWaitsFor`).
   */
  private setOffWithOak(escort: Escort, oak: ScriptedWalker, plan: EscortPlan, leg?: 'on' | 'door'): void {
    oak.patient = true;
    escort.from = { ...this.currentTile };
    if (escort.lead === undefined) {
      this.oakStepsOutInFront(escort, oak, plan);
    }
    const spot = escort.spot;
    // Behind him along the way he leads, which is the way they would walk (`leadWay`).
    escort.trail = (spot ? straightestPath(this.currentTile, this.facing, spot, this.leadBlocks(oak))?.slice(1) : undefined) ?? plan.player.slice();
    oak.leads = () => (this.escort === escort && !escort.reached && spot ? { them: this.targetTile ?? this.currentTile, to: spot } : null);
    // Gone round him and on ahead, on the way he has still to walk: straight to his place instead.
    const place = escort.lead?.to ?? escort.oakWay?.at(-1) ?? null;
    oak.overtaken = place ? () => this.oakStraightTo(oak, place, spot) : null;
    if (escort.lead) {
      // Out in front already, he leads on now; on his way there, he does once he is (`oakAtTheFront`).
      if (escort.lead.atTheFront) {
        this.oakLeadsOn(escort, oak);
      }
    } else if (escort.oakWay) {
      oak.walk(escort.oakWay);
      escort.oakWay = null;
    }
    if (leg) {
      oakWaitsFor = { leg, bank: escort.mission.bank };
    }
  }

  /**
   * Oak steps out in front of the player as he says where they are off to
   * (`leadWay`): onto their walk to the spot, two tiles along it, and turned
   * back to them once there. Beside them, at their own pace, he could never get
   * ahead of them (the first-session critic's tenth round, 10 Dec 2026: set off
   * at once beside them, he was level or behind them on most of the way, and
   * behind them all the way to a keeper whose line he ends at the back of). He
   * leads on from there once the walk is theirs (`oakLeadsOn`). Where he cannot
   * lead, he stays where he is, and goes straight to his place when it is.
   */
  private oakStepsOutInFront(escort: Escort, oak: ScriptedWalker, plan: EscortPlan): void {
    oak.pace(this.oaksPaceMs);
    const aside = this.oakStandsAsideFor(plan, oak);
    escort.stepIn = aside?.stepIn ?? null;
    const to = aside?.wait ?? plan.aside;
    const lead = this.leadWayFor(plan, oak, to);
    escort.lead = lead ? { on: lead.on, to, atTheFront: false } : null;
    escort.oakWay = lead ? null : (aside?.oak ?? plan.oak);
    if (lead) {
      oak.walk(lead.toTheFront, () => this.oakAtTheFront(escort, oak));
    }
  }

  /** Out in front of them: turned back to them while his line is said, or on at once if the walk is already theirs. */
  private oakAtTheFront(escort: Escort, oak: ScriptedWalker): void {
    if (this.escort !== escort || !escort.lead) {
      return;
    }
    escort.lead.atTheFront = true;
    if (escort.from === undefined) {
      oak.face(facingToward(oak.tile, this.currentTile));
      this.turnToOak(escort, oak);
    } else {
      this.oakLeadsOn(escort, oak);
    }
  }

  /**
   * On along their walk ahead of them (`leadWay`): a step ahead, no more than
   * `LEAD_REACH` from them (`ScriptedWalker.leads`). Where they set off before
   * he was out in front and are further on than he is, he goes straight to
   * where he stands instead, rather than walking their way behind them.
   */
  private oakLeadsOn(escort: Escort, oak: ScriptedWalker): void {
    const lead = escort.lead;
    if (!lead || !escort.spot) {
      return;
    }
    escort.lead = null;
    const them = this.targetTile ?? this.currentTile;
    const spot = escort.spot;
    const toTheSpot = (tile: GridPosition): number => Math.abs(tile.x - spot.x) + Math.abs(tile.y - spot.y);
    if (toTheSpot(them) < toTheSpot(oak.tile)) {
      this.oakStraightTo(oak, lead.to, spot);
      return;
    }
    oak.walk(lead.on);
  }

  /** Oak straight to where he stands, round the player and off the spot they are walking to: led no further. */
  private oakStraightTo(oak: ScriptedWalker, to: GridPosition, spot: GridPosition | null): void {
    const them = this.targetTile ?? this.currentTile;
    const blocked = this.leadBlocks(oak);
    oak.walk(straightestPath(oak.tile, oak.facing, to, (tile) => blocked(tile) || sameTile(tile, them) || (spot !== null && sameTile(tile, spot))) ?? [oak.tile]);
  }

  /** What Oak does not walk through to lead them: anything solid but himself, and a doorway. */
  private leadBlocks(oak: ScriptedWalker): (tile: GridPosition) => boolean {
    return (tile) => (this.isBlocked(tile) && !oak.holds(tile)) || doorAt(tile) !== undefined;
  }

  /** Oak's way out in front of the player and along their walk to `to` (`leadWay`), round the line and their partner. */
  private leadWayFor(plan: EscortPlan, oak: ScriptedWalker, to: GridPosition): ReturnType<typeof leadWay> {
    const partner = this.partner?.standingTile() ?? null;
    const inTheWay = (tile: GridPosition): boolean =>
      sameTile(tile, plan.front) || sameTile(tile, plan.beside) || (partner !== null && sameTile(tile, partner));
    return leadWay(this.currentTile, this.facing, plan.front, oak.tile, to, this.leadBlocks(oak), inTheWay);
  }

  /**
   * On the spot, or speaking to whoever they were walking to: they stand, and
   * once Oak is beside them too - or can get no nearer for somebody in his
   * way - the walk is over and the beat it was for goes on (`escort.arrive`).
   * The way mark goes back to whatever it showed in the yard before.
   */
  private thereWithOak(escort: Escort): void {
    escort.reached = true;
    this.standStill();
    const oak = escort.oak && !escort.oak.gone ? escort.oak : null;
    // Waiting a step off their way in, he steps into his place now they are on the spot.
    if (oak && escort.stepIn && oak.standing) {
      oak.walk(escort.stepIn);
      escort.stepIn = null;
    }
    if (oak && (!oak.standing || escort.stepIn) && !oak.held) {
      return;
    }
    escort.stepIn = null;
    oakWaitsFor = null;
    if (oak) {
      oak.halt();
      oak.patient = false;
      oak.pace(ESCORT_STEP_MS);
    }
    this.yardWayMark?.destroy();
    this.yardWayMark = null;
    this.showTheWayToTheArena();
    this.partnerStepsBeside(escort.heel);
    escort.arrive();
  }

  /**
   * Come straight down onto the spot, the partner at their heel stood on the
   * player's head, or over their feet from below (`over` in
   * `base/oakEscort.ts`): it trots round to its place in the line beside them,
   * as Oak's walk put it when it walked them there.
   */
  private partnerStepsBeside(heel: GridPosition | undefined): void {
    const partner = this.partner;
    const at = partner?.standingTile();
    if (!partner || !heel || !at || at.x !== this.currentTile.x || Math.abs(at.y - this.currentTile.y) !== 1) {
      return;
    }
    const here = { ...this.currentTile };
    const way = straightestPath(at, 'down', heel, (tile) => this.isBlocked(tile) || sameTile(tile, here));
    if (way && way.length > 1) {
      partner.comeToHeel(way.slice(1));
    }
  }

  /**
   * The player beside Oak, at his pace, as FireRed walks two people by a
   * script: never into a tile he stands on or is stepping onto, waiting for
   * him if he is in the way. A step that ends part way through a frame begins
   * the next in it (`movement/stepClock.ts`).
   */
  private walkWithOak(
    escort: { readonly oak: ScriptedWalker | null; readonly trail: GridPosition[]; readonly stepMs: number },
    deltaMs: number,
    arrive: () => void,
    shut: (tile: GridPosition) => boolean = () => false,
  ): void {
    const oak = escort.oak;
    // Nobody walked by a script is walked into - Oak, Joy ahead of them, a keeper going home - and nothing shut is.
    const mayStepInto = (tile: GridPosition): boolean =>
      !shut(tile) &&
      [oak, ...this.walkers].every((walker) => {
        if (!walker || walker.gone) {
          return true;
        }
        const toward = walker.toward;
        return !(toward && sameTile(toward, tile)) && !(toward === null && sameTile(walker.tile, tile));
      });
    let leftMs = deltaMs;
    for (;;) {
      if (this.targetTile) {
        this.advanceStep(leftMs);
        if (this.targetTile || this.leaving) {
          return;
        }
        leftMs = this.stepCarryMs ?? 0;
        this.stepCarryMs = null;
      }
      const next = escort.trail[0];
      if (!next || !mayStepInto(next)) {
        break;
      }
      escort.trail.shift();
      this.facing = facingTowards(this.currentTile, next);
      this.beginStep(next);
      this.stepDurationMs = escort.stepMs;
      if (leftMs <= 0) {
        return;
      }
    }
    this.standStill();
    if (escort.trail.length === 0 && (!oak || oak.gone || oak.standing)) {
      arrive();
    }
  }

  /** There: the player faces Joy, Oak looks her way along the line, and Joy turns to them. */
  private arriveAtJoy(escort: Escort): void {
    escort.phase = 'talking';
    const joy = escort.mission.shore;
    // At his own lab's cloud with his parcel, Oak is the one it is handed to: they turn to each other.
    const oaksOwn = escort.mission.errand.speaker === OAK_DESIGN && escort.oak !== null;
    const toward = oaksOwn && escort.oak ? escort.oak.tile : joy;
    this.facing = directionBetween(this.currentTile, toward) ?? this.facing;
    this.player.setFrame(getIdleFrame(this.facing));
    if (escort.oak) {
      escort.oak.face(facingToward(escort.oak.tile, oaksOwn ? this.currentTile : joy));
    }
    const keeper = this.shoreKeeper;
    if (keeper) {
      const toward = directionBetween(joy, this.currentTile) ?? keeper.mission.facing;
      keeper.sprite.setFrame(worldCharacterIdleFrame(getWorldCharacterAppearance('npc', keeper.mission.errand.speaker), toward));
    }
    this.oakSaysWhoseCloud(escort, () => this.talkWithJoy(escort));
  }

  /**
   * Joy at the shore. Home with her bag, she sees it and says so in one box,
   * and the square wakes from where she stands; then she leads them in to her
   * counter (`keeperLeadsYouIn`). With no bag yet - a Pokémon at base fainted
   * before any raid came home - she mends the team where she stands, and the
   * partner shines with each chime of her jingle.
   */
  private talkWithJoy(escort: Escort): void {
    if (escort.mission.bank !== 'center') {
      this.handOverTheThing(escort);
      return;
    }
    const joy = escort.mission.shore;
    if (!escort.mendingOnly) {
      // Her bag: the thought bubble it was in goes, and she lights up.
      this.shoreKeeper?.bubble.setVisible(false);
      const keeper = this.shoreKeeper;
      // A town clouded again over a bag handed over long ago: no bag, only them.
      const bagHome = this.favourHere(escort.mission.errand.giver)?.kind === 'thanks';
      if (bagHome && BAG_COMES_HOME) {
        this.bagComesHome(escort.mission);
      } else if (keeper && !this.still) {
        this.hopFigure(keeper.sprite);
      }
      audioManager.play('partnerHappy');
      this.say([bagHome ? joyHasHerBag() : joyWelcomesYouBack()], [joy], () => {
        this.handed?.putAway();
        this.joyIsGlad?.read();
        this.keeperWakesThePlace(escort);
      });
      return;
    }
    const partner = this.faintedAtBase() ?? this.partnerName() ?? 'your Pokémon';
    // She is thinking of the team now, not of what she lent.
    this.shoreKeeper?.bubble.setVisible(false);
    this.say([joySeesToIt(partner, escort.oak !== null)], [joy], () => {
      this.saveManager.healAtTheShore();
      this.savedGame = this.saveManager.load() ?? this.savedGame;
      audioManager.play('joyHeals');
      // Out of its ball if it had fainted, to shine with the jingle.
      this.partnerOutOfItsBall(null);
      this.partner?.healed();
      escort.phase = 'healing';
      escort.pause = { leftMs: this.still ? 0 : ESCORT_HEAL_MS, then: () => this.joyHasHealed(escort) };
    });
  }

  /**
   * Her bag held up over the player's head as she says it is hers, and her
   * jumping for joy at it, the partner with her (`feel/bagComesHome.ts`). It is
   * under their arm again once it is read: they carry it in to her counter.
   */
  private bagComesHome({ shore, errand }: BankMission): void {
    this.handAcross([{ itemId: errand.itemId, quantity: 1 }], this.currentTile);
    this.partner?.gladOf({ emote: 'heart', quiet: true });
    const joy = this.shoreKeeper?.sprite;
    if (joy && !this.still) {
      this.joyIsGlad = new BagComesHomeView(this, { joy, appearance: getWorldCharacterAppearance('npc', errand.speaker), at: shore, them: this.towardThePlayer(shore) });
    }
  }

  /**
   * Mended at the shore, with no raid home yet to earn the square: she says so
   * as FireRed's Joy does, and is the keeper at the shore again, thinking of
   * her bag. Walked to her by Oak, they go back to the rail with him.
   */
  private joyHasHealed(escort: Escort): void {
    const joy = escort.mission.shore;
    const { errand } = escort.mission;
    const asks = saidWhereItIs(errand.asks, errand, this.savedGame.raidProgress);
    const { oak } = escort;
    this.say(oak ? [joyHealed(true), ...asks.map((line) => saidBy('JOY', line))] : [joyHealed(false), ...asks], [joy], () => {
      this.shoreKeeper?.bubble.setVisible(true);
      const keeper = this.shoreKeeper;
      if (keeper) {
        const appearance = getWorldCharacterAppearance('npc', keeper.mission.errand.speaker);
        keeper.sprite.setFrame(worldCharacterIdleFrame(appearance, keeper.mission.facing));
      }
      if (oak) {
        this.oakGoesBack(escort, oak);
        return;
      }
      this.escort = null;
    });
  }

  /** Somebody standing who lights up at what they see: a little hop on the spot. */
  private hopFigure(sprite: Phaser.GameObjects.Sprite): void {
    const y = sprite.y;
    this.tweens.add({ targets: sprite, y: y - 3, duration: 90, yoyo: true, ease: 'Quad.easeOut', onComplete: () => sprite.setY(y) });
  }

  /**
   * The thing handed over, the keeper at the shore is somebody walking, and
   * the pit breathes their piece's cloud in: it wakes from where they stand.
   */
  private keeperWakesThePlace(escort: Escort): void {
    const keeper = this.shoreKeeper;
    const at = escort.mission.shore;
    if (keeper) {
      keeper.bubble.destroy();
      escort.joy = new ScriptedWalker(keeper.sprite, keeper.mission.errand.speaker, at, directionBetween(at, this.currentTile) ?? keeper.mission.facing, ESCORT_STEP_MS);
      this.walkers.push(escort.joy);
      this.shoreKeeper = null;
      // One of the harbour's own people walks home to their beat, and is not
      // stood on it twice while they do (`walkBackToTheirBeat`).
      const person = harbourPersonOf(keeper.mission.errand.giver);
      if (person) {
        this.offTheirBeat.add(person.id);
      }
    }
    escort.phase = 'breath';
    if (!this.breatheTheCloudIn(() => this.joyWokeTheSquare(escort))) {
      this.joyAndOakGoHome(escort);
    }
  }

  /**
   * Home with the key, at the POLICEMAN's shore: Oak shows him, and he takes it
   * as a FireRed keeper takes a thing asked for, and the house wakes.
   */
  private handOverTheThing(escort: Escort): void {
    // Oak's own want is said by him, beside them, rather than from the shore.
    const at = escort.mission.errand.speaker === OAK_DESIGN && escort.oak ? escort.oak.tile : escort.mission.shore;
    this.shoreKeeper?.bubble.setVisible(false);
    const beat = this.favourHere(escort.mission.errand.giver);
    const handOver = (): void => {
      if (beat?.kind === 'thanks' && beat.errand.id === escort.mission.errand.id) {
        // Named, as the asks were at the shore: Oak has just spoken, and "The
        // BOLTHOLE KEY! The house is yours now." came next in nobody's voice
        // (the first-missions hunt, 6 Dec 2026).
        const { errand } = escort.mission;
        this.sayFavour(beat, [at], () => this.keeperWakesThePlace(escort), () => undefined, (line) => saidBy(errandSpeakerName(errand), line));
      } else {
        this.keeperWakesThePlace(escort);
      }
    };
    if (escort.oak && escort.mission.bank === 'bolthole') {
      this.say([OAK_SHOWS_THE_KEY], [at, escort.oak.tile], handOver);
    } else {
      handOver();
    }
  }

  /**
   * The square is awake, and Joy goes home to it. Whatever showed it to them has
   * been looked at, so nothing is waited for but the picture to come back, or the
   * next film: straight after this one, TEAM PLANET's was up under a second into
   * the sparkle.
   */
  private joyWokeTheSquare(escort: Escort): void {
    if (this.escort !== escort) {
      return;
    }
    escort.phase = 'awake';
    const { raidProgress } = this.savedGame;
    // Out of the last of it PIKACHU is still on his way down, and is not waited for.
    const seen = harbourAwakeDue(raidProgress) ? 0 : bossFilmOwed(raidProgress) === null ? FILM_BACK_MS : ESCORT_AWAKE_MS;
    escort.pause = { leftMs: this.still ? 0 : seen, then: () => this.showTheBoss(escort.mission.errand.id, () => this.joyAndOakGoHome(escort)) };
  }

  /**
   * A mission's thing handed over, and whoever sent TEAM PLANET feels it, once a
   * save each (`bossFilmOwed`). Then the harbour goes on where it was.
   */
  private showTheBoss(broughtHome: Errand['id'], then: () => void): void {
    if (BANK_MISSIONS.some(({ errand }) => errand.id === broughtHome)) {
      this.showWhoSentThem(then);
    } else {
      then();
    }
  }

  /** The film of him that is owed, if there is one: after the one with the posters in it, they go up in the town. */
  private showWhoSentThem(then: () => void): void {
    const { raidProgress } = this.savedGame;
    const home = ERRANDS.filter(({ id }) => errandRecord(raidProgress.errands, id)?.status === 'completed').map(({ itemId }) => itemId as string);
    const stillTaken = THINGS_TAKEN.map(({ icon }) => icon).filter((icon) => !home.includes(icon));
    const film = bossFilmOwed(raidProgress);
    const goOn = (): void => {
      this.putThePostersUp(true);
      then();
    };
    const shown =
      film === 'turn'
        ? this.showFilm('turn', { stillTaken, home: missionsDone(raidProgress), player: this.playerTexture, name: houseName() }, goOn, true)
        : film === 'boss' && this.showFilm('boss', { stillTaken }, goOn, true);
    if (!shown) {
      goOn();
    }
  }

  /**
   * A game come back to with nothing left to watch lift: the film of whoever
   * sent TEAM PLANET first, if the tab was closed on the way to it or in it
   * (the veteran of 22 Dec 2026, finding 2), and then Oak at their side.
   */
  private bossAndThenOak(): void {
    const film = bossFilmOwed(this.savedGame.raidProgress);
    const oak = (): void => this.oakIsAtTheirSide();
    if (this.visit || this.cheer || this.cheerAfterTheLook || isPlaytestRun() || film === null || !this.canShowFilm(film)) {
      oak();
      return;
    }
    // Seen from out of the title's cloud, and never over something being read.
    this.time.delayedCall(this.still ? 0 : FILM_AFTER_LOADING_MS, () => (this.dialogBox.visible ? oak() : this.showWhoSentThem(oak)));
  }

  /**
   * Out in the yard with everything home and the end of it not seen: for a
   * player who was not out here when the last thing was handed over (a reload,
   * or a room), or who had it all home before there was an ending. Says whether
   * there was one to show. With the harbour's celebration still to come, a game
   * `continued` has Oak beside them for it, as he is for whoever stays
   * (`oakIsAtTheirSide`).
   */
  private theEndIfItHasCome(continued = false): boolean {
    if (this.place.room || this.visit || isPlaytestRun()) {
      return false;
    }
    if (harbourAwakeDue(this.savedGame.raidProgress)) {
      if (!continued) {
        this.theEnding(() => this.beginHarbourAwake());
      }
      return true;
    }
    if (endingDue(this.savedGame.raidProgress)) {
      this.theEnding(() => this.theyRunOffToPlay());
      return true;
    }
    return false;
  }

  /**
   * The last thing taken is home and handed over: PIKACHU back
   * (`pikachuComesHome`), and then how TEAM PLANET lose, and everybody out
   * (`film/ending.ts`), once a save; and then the harbour's own celebration, or
   * whatever `then` is.
   */
  private theEnding(then: () => void): void {
    this.pikachuComesHome(() => this.theirLastFilm(then));
  }

  private theirLastFilm(then: () => void): void {
    const goOn = (): void => {
      this.posters?.destroy();
      this.posters = null;
      this.putThePostersUp();
      this.pikachuHome?.view.together();
      if (this.plateLook) {
        // The view stepped back while nobody was looking.
        this.plateLook = undefined;
        this.configureCamera();
      }
      then();
    };
    const figure = this.partner?.figureTexture;
    const partner = figure ? ({ kind: 'player', textureKey: figure } as const) : null;
    if (this.showFilm('ending', { progress: this.savedGame.raidProgress, player: this.playerTexture, name: houseName(), partner }, goOn, true)) {
      return;
    }
    if (this.plateLook) {
      this.plateLook = { ...this.plateLook, staysMs: 0, then };
    } else {
      then();
    }
  }

  /**
   * PIKACHU home (`base/pikachuHome.ts`): out of the sky onto the player's head,
   * the view in close, and onto his girl's when she gets there. `then` follows with
   * the view still in. With no way for her to them he does not come, and nothing
   * waits for him.
   */
  private pikachuComesHome(then: () => void): void {
    const camera = this.cameras.main;
    const you = { ...this.currentTile };
    const view = viewTiles(camera.worldView, TILE_SIZE);
    const free = (tile: GridPosition): boolean => !this.isBlocked(tile) && !this.someoneElseOn(tile) && !this.underCloud(tile);
    const wayFor = (open: (tile: GridPosition) => boolean) => wayToThem(you, open, (tile) => inView(tile, view));
    let way = this.place.room || this.visit || !this.textures.exists(followerTextureKey('pikachu')) ? null : wayFor(free);
    const father = this.herFather?.figure;
    const back = !way && father ? stepsBack(father.tile, you, free) : null;
    if (father && back) {
      // Her place is where he is stood: he sees who is coming, and makes room.
      way = wayFor((tile) => sameTile(tile, back[0]) || (free(tile) && !back.some((each) => sameTile(tile, each))));
      if (way) {
        father.walk(back, () => father.face(facingToward(father.tile, you)));
      }
    }
    if (!way) {
      then();
      return;
    }
    this.walkPlan = null;
    this.facing = 'down';
    this.standStill();
    this.placeSign?.takeDown();
    this.partner?.hush();
    // The one on the sand by day is her, and she is off to play with him for as long as they are out here.
    this.offTheirBeat.add(HIS_GIRL);
    if (HARBOUR_PEOPLE.some(({ id, position }) => id === HIS_GIRL && inView(position, view))) {
      this.restockHarbourLife();
    }
    const shown = new PikachuHomeView(this, {
      you,
      head: { x: this.player.x + TILE_SIZE / 2, y: this.player.y + CHARACTER_HEAD_PIXEL_Y + lookHeadDrop(this.playerTexture) },
      way,
      close: { across: this.scale.width / PIKACHU_ZOOM / TILE_SIZE, down: this.scale.height / PIKACHU_ZOOM / TILE_SIZE },
      lands: () => this.landedOn(),
      still: this.still,
    });
    this.pikachuHome = { view: shown, then };
    const own = { zoom: camera.zoom, middle: { x: camera.midPoint.x, y: camera.midPoint.y } };
    camera.stopFollow();
    this.plateLook = { close: null, on: shown.middle, zoom: PIKACHU_ZOOM, own, then: () => undefined };
  }

  /** Something the size of PIKACHU, on their head: they give at the knees, and their partner jumps. */
  private landedOn(): void {
    const { y } = this.player;
    this.tweens.add({ targets: this.player, y: y + 2, duration: 70, yoyo: true, ease: 'Quad.easeOut', onComplete: () => this.player.setY(y) });
    this.partner?.hop();
  }

  /** A frame of it: seen to its end, or for as long as somebody with a key down has the patience for. */
  private watchPikachuHome(deltaMs: number): void {
    const home = this.pikachuHome;
    if (!home) {
      return;
    }
    home.view.update(deltaMs);
    if (home.then && home.view.over(this.anyKeyPressed())) {
      const { then } = home;
      home.then = undefined;
      then();
    }
    if (home.view.gone) {
      home.view.destroy();
      this.pikachuHome = undefined;
    }
  }

  /** It has all been seen and said: PIKACHU and his girl are off, and her father goes home after them. */
  private theyRunOffToPlay(): void {
    this.pikachuHome?.view.runOff();
    this.herFather?.goesHome();
    this.herFather = undefined;
  }

  /** TEAM PLANET's posters of the player, on the town's walls once they have been dropped (`base/wantedPosters.ts`): `arriving` ones go up as they look. */
  private putThePostersUp(arriving = false): void {
    if (this.place.room || this.visit || this.posters || !postersAreUp(this.savedGame.raidProgress)) {
      return;
    }
    this.posters = new WantedPostersView(this, this.playerTexture, { arriving: arriving && !this.still, ours: endingSeen(this.savedGame.raidProgress) });
  }

  /** The poster of the player on this tile of wall, where there is one to be seen. */
  private posterAt(tile: GridPosition): WantedPoster | undefined {
    return this.posters && !this.underCloud(tile) ? posterOn(tile) : undefined;
  }

  /** Reads one: it is held up over the box, face and all, for as long as the box is up. */
  private readPoster(poster: WantedPoster, target: GridPosition): void {
    this.say([poster.says], [target], () => this.posters?.putDown());
    this.posters?.read(poster, { top: this.dialogBox.y, bottom: this.dialogBox.y + speechBox(this.scale).height });
  }

  /**
   * A film over the harbour, and on to `then` where the player was standing.
   * Says whether it is showing one (`canShowFilm`): a `onceASave` one is not
   * shown again once it has been seen to its end or skipped.
   */
  private showFilm<Id extends FilmId>(film: Id, told: FilmTold<Id>, then: () => void, onceASave = false): boolean {
    if (this.leaving || !this.canShowFilm(film) || (onceASave && this.saveManager.hasSeenFilm(film))) {
      return false;
    }
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    this.events.once(Phaser.Scenes.Events.RESUME, () => {
      this.input.keyboard?.resetKeys();
      // The key that skipped it was spent on it, not on a step.
      this.spentPresses.spendHeld(this.directionKeys());
      const { endsIn } = FILMS[film];
      this.filmEndedIn = endsIn === 'picture' ? 'black' : endsIn;
      this.cameras.main.fadeIn(FILM_BACK_MS, ...COMES_BACK_FROM[this.filmEndedIn]);
      then();
      // What the film brought home is in the tune from there on, and is not taken out of it while the cloud goes.
      this.playHome(film === 'homecoming' ? cloudBanksEarned(this.savedGame.raidProgress) : undefined);
    });
    const data: FilmSceneData<Id> = {
      film,
      told,
      then: (shown) => {
        if (onceASave && this.saveManager.filmHasBeenSeen(film)) {
          this.savedGame = this.saveManager.load() ?? this.savedGame;
        }
        shown.scene.stop();
        this.scene.resume();
      },
    };
    this.scene.pause();
    this.scene.launch('film', data);
    return true;
  }

  /** The harbour's tune, in the yard and in every room of it: as many are playing as have come home (`audio/music/tunes/home.ts`). */
  private playHome(home = cloudBanksLifted(this.savedGame.raidProgress)): void {
    void audioManager.startTheme('home', { home });
  }

  /** Whether there is a film to show: a stepped test game has none, and neither has one whose pictures have not come. */
  private canShowFilm(film: FilmId): boolean {
    return filmsAreShown() && filmIsReady(this.textures, FILMS[film].needs);
  }

  /**
   * Joy goes home to her Center, in through its door, and then Oak back up
   * the avenue to the rail: the player is their own again as he goes.
   */
  private joyAndOakGoHome(escort: Escort): void {
    escort.phase = 'farewell';
    const joy = escort.joy;
    // Home with the key: the POLICEMAN goes back to his beat, and Oak on to
    // the door. From the third mission on, the keeper goes home and Oak walks
    // them on to whoever wants the next thing - but Brock, whose workshop is
    // what his crate unlocks, leads them in to see it first (Olly, 16
    // Dec 2026: "just like with the bolt hole, you should be taken into
    // Brock's pad").
    if (escort.mission.bank === 'workshop') {
      this.keeperLeadsYouIn(escort, BROCK_HOME, brockComeAndSee());
      return;
    }
    if (escort.mission.bank !== 'center') {
      if (joy && !joy.gone) {
        const goesHome = (): void => this.walkBackToTheirBeat(joy, escort.mission);
        if (escort.oak && harbourAwakeDue(this.savedGame.raidProgress)) {
          // It is his girl's PIKACHU: he is not walking off from it.
          this.herFather = { figure: joy, goesHome };
        } else {
          goesHome();
        }
      }
      escort.joy = null;
      if (escort.oak && !escort.oak.gone) {
        if (escort.mission.bank === 'bolthole') {
          this.oakToTheDoor(escort, escort.oak);
        } else {
          this.oakWalksYouOn(escort, escort.oak);
        }
      } else {
        this.escort = null;
      }
      return;
    }
    this.keeperLeadsYouIn(escort, JOY_HOME, joyComeWithMe());
  }

  /**
   * Her square awake, Joy leads them in (Olly, 6 Dec 2026: "and then
   * you all walk together into the Pokemon Center"): she sets off for her
   * door, Oak walks behind her to stand aside at it and wait there
   * (`oakWaitsOutside`), and the player is walked in after her, their keys
   * moving nothing, as Oak's walks are (Olly, 12 Dec 2026). Walked in a step behind her, the first
   * homecoming outlasted the raid before it, two judges in a row naming it
   * where they would have closed the tab (the first-session critic's rounds 4
   * and 5, 9 Dec 2026; the lead's call: pace only, every line kept). Inside,
   * she is at her counter (`joyTakesHerBag`). With no clear way, she goes home
   * and Oak walks them on, as he did before she led anybody in. Brock leads
   * them into his workshop the same way, with his crate home, to show them
   * what he builds (`brockShowsYouRound`).
   */
  private keeperLeadsYouIn(escort: Escort, home: string, comeWithMe: string): void {
    const joy = escort.joy && !escort.joy.gone ? escort.joy : null;
    const oak = escort.oak && !escort.oak.gone ? escort.oak : null;
    const doorway = middleDoorway(home);
    const front = doorway ? { x: doorway.x, y: doorway.y + 1 } : null;
    const partner = this.partner?.standingTile() ?? null;
    // Her way in goes round whoever is standing about, as theirs goes after her.
    const standing = (tile: GridPosition): boolean =>
      this.isBlocked(tile) ||
      sameTile(tile, this.currentTile) ||
      (oak !== null && sameTile(tile, oak.tile)) ||
      (partner !== null && sameTile(tile, partner));
    const joysWay = joy && doorway ? straightestPath(joy.tile, joy.facing, doorway, standing) : null;
    let trail: GridPosition[] | null = null;
    let oaksWay: readonly GridPosition[] | null = null;
    if (front && doorway) {
      if (oak) {
        // Before the door, met from below as every door in the harbour is: the player at its foot, the partner and Oak beside.
        const plan = this.escortPlan(oak.tile, doorway, 'up');
        if (plan && sameTile(plan.front, front)) {
          trail = plan.player.slice();
          oaksWay = plan.oak;
        }
      } else {
        trail = straightestPath(this.currentTile, this.facing, front, this.escortBlocks())?.slice(1) ?? null;
      }
    }
    if (!joy || !joysWay || !doorway || !trail || !front || (trail.length > 0 && !sameTile(trail[trail.length - 1], front))) {
      const oakGoes = (): void => {
        if (!oak) {
          this.escort = null;
          return;
        }
        this.oakWalksYouOn(escort, oak);
      };
      if (joy) {
        this.walkThroughDoor(joy, home, oakGoes);
      } else {
        oakGoes();
      }
      return;
    }
    this.escort = null;
    const walked = [...trail, doorway];
    joy.face(facingToward(joy.tile, this.currentTile));
    this.say([comeWithMe], [joy.tile], () => {
      joy.walk(joysWay, () => joy.fadeOut());
      if (oak && oaksWay) {
        oak.followsBehind = joy;
        oak.walk(oaksWay, () => oak.face(facingToward(oak.tile, doorway)));
      }
      this.followingIn = { door: home, oakWaits: oak ? { ...(oaksWay?.[oaksWay.length - 1] ?? oak.tile) } : null };
      // In behind her, walked as Oak's walks are: the step up into her doorway is what takes them in (`enterRoom`).
      this.toJoysDoor = { pause: null, oak: joy, trail: walked, doorway, sentIn: true, tells: false };
    });
  }

  /**
   * Out of Joy's door with her bag handed over and the team healed, or out of
   * Brock's having been shown his workshop: Oak is where he stood to wait,
   * turns to them, and walks them on to whoever wants the next thing
   * (`oakWalksYouOn`), whose ribbon is stamped.
   */
  private oakMeetsYouAtTheDoor(at: GridPosition, door: string): void {
    const mission = BANK_MISSIONS.find((each) => each.bank === (door === BROCK_HOME ? 'workshop' : 'center'));
    if (!mission || this.isBlocked(at) || sameTile(at, this.currentTile)) {
      return;
    }
    const oak = ScriptedWalker.standing(this, OAK_DESIGN, at, facingToward(at, this.currentTile), ESCORT_STEP_MS);
    this.walkers.push(oak);
    this.standStill();
    const onTo = whereHeGoesOnTo(this.savedGame.raidProgress);
    // Out of JOY's with BROCK's workshop still to be shown: he is there too. Out of his own, it has been.
    const brock = onTo === 'workshop' && door !== BROCK_HOME ? this.brockComesForThem(at) : null;
    const escort: Escort = { phase: 'farewell', pause: null, oak, spot: null, arrive: () => undefined, mission, joy: brock };
    const house = BANK_MISSIONS.find((each) => each.bank === 'bolthole');
    const walkOn = (): void => {
      if (brock) {
        this.keeperLeadsYouIn(escort, BROCK_HOME, brockComeAndSee());
      } else if (house && onTo === 'house') {
        this.oakToTheDoor({ ...escort, mission: house }, oak);
      } else {
        this.oakWalksYouOn(escort, oak);
      }
    };
    escort.pause = { leftMs: this.still ? 0 : ESCORT_SET_OFF_MS, then: walkOn };
    this.escort = escort;
  }

  /**
   * Followed in by the player with her bag (Olly, 6 Dec 2026: "you give
   * the bag to her, she puts it on the table, then she heals your Squirtle for
   * you, and then she gives you the leftovers"). She went in ahead and is at
   * her counter as they come in, and they walk up to it themselves, the
   * floor arrow on the tile before her: stepping onto it, or speaking to her
   * from anywhere in the room, hands it over (`joyTakesItHere`). With no way
   * up to it, she is spoken to as anybody coming in speaks to her.
   */
  private joyTakesHerBag(): void {
    const room = this.place.room?.room;
    if (!straightestPath(this.currentTile, 'up', BEFORE_JOY, (tile) => this.isBlocked(tile))) {
      if (room?.screen) {
        this.speakToKeeper(room, room.screen);
      }
      return;
    }
    // She has seen her bag: she is not thinking of it now, she is waiting for it.
    this.thoughts.get(ROOM_THOUGHT)?.destroy();
    this.thoughts.delete(ROOM_THOUGHT);
    this.joysBagWaits = true;
    this.showTheWayTo(BEFORE_JOY, 'up');
  }

  /**
   * Off out of her door with her bag still under their arm: she calls, and they
   * walk it up to her counter, the keys resting. Walked out with, it went on being
   * hers while the POLICEMAN sent them for the next thing, and OAK had gone (Olly,
   * 22 Dec 2026: "you should be forced to ... only interact with the missions").
   */
  private joyCallsYouBack(): void {
    this.standStill();
    const at = this.place.room?.room.keeper?.position;
    this.say([saidBy('JOY', COMES_AFTER_YOU)], at ? [at] : [], () =>
      this.walkThen(
        [BEFORE_JOY],
        'up',
        () => {
          // Stepping onto it hands it over (`advanceStep`), and it is handed over once.
          if (this.joysBagWaits) {
            this.joyTakesItHere();
          }
        },
        true,
      ),
    );
  }

  /** Up to Joy's counter with her bag, or speaking to her with it: what happens there is said and played out by `handJoyHerBag`. */
  private joyTakesItHere(): void {
    this.joysBagWaits = false;
    this.yardWayMark?.destroy();
    this.yardWayMark = null;
    this.standStill();
    this.atJoysCounter = true;
    this.handJoyHerBag();
  }

  /**
   * Followed in by the player with his crate home (Olly, 16 Dec 2026:
   * "The whole purpose is for you to learn about that thing"): Brock went in
   * ahead and is at his bench as they come in, and they walk up to it
   * themselves, the floor arrow on the tile before him, as Joy's counter is
   * walked up to; stepping onto it, or speaking to him from anywhere in the
   * room, starts his show (`brockShows`). With no way up to it, he is spoken
   * to as anybody coming in speaks to him.
   */
  private brockShowsYouRound(): void {
    const room = this.place.room?.room;
    if (!straightestPath(this.currentTile, 'up', BEFORE_BROCK, (tile) => this.isBlocked(tile))) {
      if (room?.screen) {
        this.speakToKeeper(room, room.screen);
      }
      return;
    }
    this.thoughts.get(ROOM_THOUGHT)?.destroy();
    this.thoughts.delete(ROOM_THOUGHT);
    this.brocksShowWaits = true;
    this.showTheWayTo(BEFORE_BROCK, 'up');
  }

  /**
   * At his bench: shown, never told (`base/brocksShow.ts`). The parts his next
   * build takes hop out of his crate one by one into the bay he has chalked
   * for it, the chalk flashing as each lands, he lights up when the last is
   * in - and then his screen opens on that build, as it does from his mat,
   * with what it does and what it takes. With nothing left chalked, or no
   * bay for it, the screen opens at once.
   */
  private brockShows(): void {
    this.brocksShowWaits = false;
    this.yardWayMark?.destroy();
    this.yardWayMark = null;
    this.standStill();
    this.facing = 'up';
    this.player.setFrame(getIdleFrame(this.facing));
    const room = this.place.room?.room;
    if (!room?.screen) {
      return;
    }
    const screen = room.screen;
    // The parts that hop out of it are theirs, and all of them are for the one machine.
    this.saveManager.openBrocksCrate();
    const { stash, raidProgress } = this.freshGame();
    const next = raidProgress.workshopUpgrades.length === 0 ? BROCKS_FIRST : brockFromTheMat({ stash }, raidProgress.workshopUpgrades).upgradeId;
    const upgrade = WORKSHOP_UPGRADES.find((each) => each.id === next);
    const chalk = this.place.room?.things.find((thing) => thing.chalked !== undefined && thing.chalked === next);
    let over = false;
    const open = (): void => {
      over = true;
      this.brocksShow = null;
      this.oweFavour(room, screen);
      this.openWorkshop(next);
    };
    if (!upgrade || !chalk) {
      open();
      return;
    }
    const bay = bayArea(chalk.tiles);
    const crate = ERRAND_DISPLAY['brocks-crate'];
    const plan = planBrocksShow({ x: crate.x, y: crate.y }, bay, upgrade.cost.supplies);
    const brock = room.keeper ? this.figures.get(room.keeper.id) : undefined;
    const show = new BrocksShow(this, plan, bay, atRow(MARKER_BAND, bay.y + bay.height), this.still, {
      landed: () => audioManager.play('machineBall'),
      flashed: () => {
        audioManager.play('placeFilledIn');
        if (brock && !this.still) {
          this.hopFigure(brock);
        }
      },
      done: open,
    });
    if (!over) {
      this.brocksShow = show;
    }
  }

  /**
   * What is given goes across from whoever stands at `from`, to the player, or to
   * the partner for what it is given to hold, and is held up until its words are
   * read. For `them` it goes the other way, and is theirs. `caught` as it gets
   * there, where that is more than the partner's hop.
   */
  private handAcross(stacks: readonly Stack[], from: GridPosition | undefined, who: 'player' | 'partner' | 'them' = 'player', caught?: () => void): void {
    if (!HANDED_OVER || !from || stacks.length === 0) {
      return;
    }
    const hands = (tile: GridPosition): Point => ({ x: tile.x * TILE_SIZE + TILE_SIZE / 2, y: tile.y * TILE_SIZE + 4 });
    const partner = who === 'partner' && this.partner?.shown ? this.partner : null;
    const [giver, taker] = who === 'them' ? [this.currentTile, from] : [from, partner?.place.tile ?? this.currentTile];
    const to = hands(taker);
    this.handed?.destroy();
    this.handed = HandedOver.of(this, stacks, hands(giver), to, who === 'them' ? null : { x: to.x, y: to.y - (partner ? HELD_OVER_PARTNER : HELD_OVER_HEAD) }, this.still, caught ?? (() => partner?.hop()));
  }

  /** A Pokemon somebody is giving away, tossed out of its ball beside them as they say so (`feel/newFriend.ts`). */
  private friendComesOut(speciesId: string | undefined, them: GridPosition | undefined): void {
    const species = speciesId === undefined ? undefined : getSpeciesById(speciesId);
    if (!NEW_FRIEND || !them || !species || !isFollowerSpecies(species.id) || !this.textures.exists(followerTextureKey(species.id))) {
      return;
    }
    const you = this.currentTile;
    const tile = comesOutAt(them, you, (at) => !this.isBlocked(at) && !this.someoneElseOn(at));
    if (!tile) {
      return;
    }
    this.newFriend?.destroy();
    this.newFriend = new NewFriend(
      this,
      {
        species: species.id,
        dexId: species.dexId,
        ball: { texture: BASE_SHEET_SOURCE.source.textureKey, frame: this.ballFrame() },
        from: { x: them.x * TILE_SIZE, y: them.y * TILE_SIZE - 4 },
        tile,
        them: looksAt(tile, them),
        you: turnsTo(tile, them, you),
      },
      this.still,
    );
  }

  /** And it is the player's: up it jumps from wherever it has got to, and is held up as anything given is. */
  private friendJumpsUp(speciesId: string | undefined, them: GridPosition | undefined, isShiny = false): void {
    if (!NEW_FRIEND || !HANDED_OVER || !them || speciesId === undefined || !isFollowerSpecies(speciesId) || !this.textures.exists(followerTextureKey(speciesId))) {
      return;
    }
    const you = this.currentTile;
    const to = { x: you.x * TILE_SIZE + TILE_SIZE / 2, y: you.y * TILE_SIZE + 4 };
    const from = this.newFriend?.at ?? this.tradedAcross?.at ?? { x: them.x * TILE_SIZE + TILE_SIZE / 2, y: them.y * TILE_SIZE + 4 };
    this.newFriend?.destroy();
    this.newFriend = undefined;
    this.tradedAcross?.destroy();
    this.tradedAcross = undefined;
    this.handed?.destroy();
    this.handed = HandedOver.somebody(
      this,
      {
        texture: walkingPicture(this, { species: speciesId, isShiny }),
        frameAt: (up) => {
          const { facing, pose } = heldUp(up, looksAt(you, them), from.x > to.x ? 'left' : 'right');
          return partnerFrame(facing, pose);
        },
        middle: FRIEND_MIDDLE_Y / PARTNER_FRAME,
      },
      from,
      to,
      { x: to.x, y: to.y - HELD_OVER_HEAD - HELD_HIGHER },
      this.still,
      () => {
        this.partner?.hop();
      },
    );
  }

  /** A trade with THE TRADER, seen to be made as he says so: one goes, and one comes, and on the last line it is held up (`feel/tradedAcross.ts`). */
  private sayTraded(said: readonly string[], him: GridPosition, traded: TradeMade, then?: () => void): void {
    this.tradeStands(him, traded);
    // The one at the player's heel is the one in the air.
    this.partner?.setOutOfSight(traded.isPartner);
    this.say(
      said,
      [him],
      () => {
        this.handed?.putAway();
        this.partner?.setOutOfSight(false);
        then?.();
      },
      (index) => {
        if (index === said.length - 1) {
          this.friendJumpsUp(traded.got.speciesId, him, traded.got.isShiny);
          audioManager.play(traded.comesBack ? 'evolved' : 'itemObtained');
        }
      },
    );
  }

  private tradeStands(him: GridPosition, { gave, got, comesBack }: TradeMade): void {
    const [mine, theirs] = [gave, got].map(({ speciesId, isShiny }) => {
      const species = getSpeciesById(speciesId);
      return species && isFollowerSpecies(species.id) && this.textures.exists(followerTextureKey(species.id)) ? { species: species.id, dexId: species.dexId, isShiny } : null;
    });
    const you = this.currentTile;
    const tile = standsBeside(you, him, (at) => !this.isBlocked(at) && !this.someoneElseOn(at));
    if (!mine || !theirs || !tile) {
      return;
    }
    this.tradedAcross = new TradedAcross(
      this,
      {
        gave: mine,
        got: theirs,
        ball: { texture: BASE_SHEET_SOURCE.source.textureKey, frame: this.ballFrame() },
        tile,
        seat: { ground: { x: tile.x * TILE_SIZE, y: tile.y * TILE_SIZE }, hands: handsOut(him, tile, TILE_SIZE), ...looksBetween(tile, him, you), comesBack },
      },
      this.still,
    );
  }

  /** One taken back from THE DAY-CARE, over the fence and on to you as he says so (`feel/cameBack.ts`). */
  private sayCameBack(said: readonly string[], him: GridPosition, back: NonNullable<BaseSceneData['cameBack']>, then?: () => void): void {
    this.comesOverTheFence(him, back);
    this.say(
      said,
      [him],
      () => {
        this.cameBack?.letsYouUp();
        then?.();
      },
      (index) => {
        if (index > 0) {
          this.cameBack?.lands();
        }
      },
    );
  }

  private comesOverTheFence(him: GridPosition, { speciesId, isShiny }: NonNullable<BaseSceneData['cameBack']>): void {
    const species = getSpeciesById(speciesId);
    if (!CAME_BACK || !species || !isFollowerSpecies(species.id) || !this.textures.exists(followerTextureKey(species.id))) {
      return;
    }
    const you = this.currentTile;
    const isOpen = (tile: GridPosition): boolean => !this.isBlocked(tile) && !this.someoneElseOn(tile);
    // Standing by you and nobody knocked over, with less motion asked for.
    const from = this.still ? standsBeside(you, him, isOpen) : PEN_HOME;
    if (!from) {
      return;
    }
    const onTheGround = (tile: GridPosition) => ({ x: tile.x * TILE_SIZE + TILE_SIZE / 2, y: (tile.y + 1) * TILE_SIZE });
    this.cameBack = new CameBack(
      this,
      {
        who: { species: species.id, dexId: species.dexId, isShiny },
        seat: {
          from: onTheGround(from),
          you: onTheGround(you),
          fenceX: (you.x < DAY_CARE_PEN.x ? DAY_CARE_PEN.x + 0.5 : DAY_CARE_PEN.x + DAY_CARE_PEN.width - 0.5) * TILE_SIZE,
          head: headGoes(you, PEN_HOME.x, isOpen),
        },
        player: {
          texture: this.playerTexture,
          setVisible: (visible) => this.player.setVisible(visible),
        },
        onLanding: () => this.partner?.hop(),
      },
      this.still,
    );
  }

  /** Joy behind her counter: her figure, turned to look one way. */
  private joyTurns(facing: Direction): void {
    const keeper = this.place.room?.room.keeper;
    const sprite = keeper ? this.figures.get(keeper.id) : undefined;
    if (keeper && sprite) {
      sprite.setFrame(worldCharacterIdleFrame(getWorldCharacterAppearance('npc', keeper.design), facing));
    }
  }

  /**
   * At her counter: the bag goes up out of the player's hands to her, and is
   * handed over - written down, and its Leftovers given, in one write before
   * a word is said, as every favour is (`sayFavour`) - and she turns and sets
   * it down on the counter at her right hand, where it stays
   * (`ERRAND_DISPLAY`). Then her machine.
   */
  private handJoyHerBag(): void {
    this.facing = 'up';
    this.player.setFrame(getIdleFrame(this.facing));
    const room = this.place.room?.room;
    const joy = room?.keeper?.position;
    const beat = this.favourHere('stash');
    const errand = beat?.kind === 'thanks' && beat.errand.mission === 'center' ? beat.errand : null;
    const done = errand ? this.saveManager.completeErrand(errand.id) : null;
    if (!room || !joy || !errand || !done) {
      this.joysMachine(null);
      return;
    }
    this.savedGame = this.saveManager.load() ?? this.savedGame;
    // She has the team from here, so they are healed in the save from here: her
    // machine is the show of it (`joysMachine`). Closed as she took them, they
    // came back as hurt as they went in, her bag gone (22 Dec 2026). One that
    // came home fainted stays in its ball until she gives it back, all the same.
    this.saveManager.healAtTheShore();
    this.teamOnTheMachine = true;
    this.stopThinkingOf(errand);
    this.clearKeeperMark();
    const bag = this.add
      .image(this.player.x, this.player.y + 2, iconTextureKey(itemIconName(errand.itemId)))
      .setOrigin(0, 0)
      .setDepth(atRow(FIGURE_BAND, this.currentTile.y + 1));
    const inHerHands = { x: joy.x * TILE_SIZE, y: joy.y * TILE_SIZE + 6 };
    const setDown = (): void => {
      this.joyTurns('right');
      const land = (): void => {
        bag.setPosition(BAG_ON_THE_COUNTER.x, BAG_ON_THE_COUNTER.y).setDepth(atRow(MARKER_BAND, Math.floor(BAG_ON_THE_COUNTER.y / TILE_SIZE)));
        audioManager.play('bagDropped');
        this.time.delayedCall(this.still ? 0 : BAG_DOWN_MS, () => {
          this.joyTurns('down');
          this.joysMachine(done.reward, done.heldBy);
        });
      };
      if (this.still) {
        land();
        return;
      }
      this.tweens.add({ targets: bag, x: BAG_ON_THE_COUNTER.x, y: BAG_ON_THE_COUNTER.y, duration: BAG_DOWN_MS, ease: 'Quad.easeIn', onComplete: land });
    };
    // Seen, it is not said as well: only a hand-over with no picture of it has a box (`errandLines`).
    const inHand = (): void => (HANDED_OVER ? setDown() : this.say([handedOverLine(errand)], [joy], setDown));
    if (this.still) {
      bag.setPosition(inHerHands.x, inHerHands.y);
      inHand();
      return;
    }
    audioManager.play('confirm');
    this.tweens.add({
      targets: bag,
      x: inHerHands.x,
      y: inHerHands.y,
      duration: BAG_TO_JOY_MS,
      ease: 'Quad.easeOut',
      onComplete: inHand,
    });
  }

  /**
   * Joy's machine, as FireRed's nurse works it: the partner goes back into its ball, she turns to the machine and sets a
   * ball down on it for each of them, the jingle plays with the balls flashing
   * white on each chime, and she takes them off and turns back - and the
   * partner is out at the player's side again with a hop. Then the Leftovers,
   * if the bag was handed over: put on the partner in one box of hers
   * (`ErrandReward.putOnThePartner`), so the next fight shows what they do.
   */
  private joysMachine(reward: ErrandReward | null, heldBy?: string): void {
    // Her partner seen going on the machine and coming back off it, she says neither
    // (the judge of the first ten minutes, 22 Dec 2026); with less motion she does.
    const seen = JOYS_BALL && !this.still;
    const room = this.place.room?.room;
    const joy = room?.keeper?.position;
    if (!joy) {
      return;
    }
    // The one who is hurt, by name, as Oak named them at the rail - a hurt PIDGEY is not
    // the partner (missions tester, 6 Dec 2026) - and the whole team when more than one is.
    const partner = this.onlyOneHurt() ?? 'your Pokémon';
    const balls = ballsOnTheMachine(this.savedGame.stash.listPokemon().length);
    const texture = machineBallTexture(this);
    const set: Phaser.GameObjects.Image[] = [];
    const after = (ms: number, then: () => void): void => {
      this.time.delayedCall(this.still ? 0 : ms, then);
    };
    const healed = (): void => {
      set.forEach((ball) => ball.destroy());
      this.joyTurns('down');
      // Out of its ball, beside them where there is room, with a hop. Seen
      // bursting out of it, it has no bubble as well: that lay over the present.
      this.teamOnTheMachine = false;
      const wasOut = this.partner !== null;
      this.partnerOutOfItsBall(seen ? null : 'happy');
      const { partner: back, joysBall } = this;
      const place = back && !wasOut ? back.place : arrivalPlace(this.currentTile, this.facing, (tile) => this.partnerCanStand(tile), true);
      if (back && joysBall && place.out) {
        joysBall.comesOff(ON_ITS_LIGHT, this.ballAtTheFeetOf(place.tile));
        back.comeOutOfItsBall(place, OPENS_MS);
        after(OPENS_MS, () => {
          audioManager.play('sendOut');
          back.hop();
        });
      } else if (back && wasOut) {
        back.standAt(place);
        audioManager.play('partnerAppear');
        back.hop();
      }
      // Her thanks was said on the road; here she heals them, then gives the
      // Leftovers, put on the partner as she hands it back (`ErrandReward.putOnThePartner`).
      // Named, as every keeper's own words are; anything only received is the game's narration, as FireRed's is.
      const given = reward ? rewardLines(reward, (said) => said.map((line) => saidBy('JOY', line)), heldBy) : [];
      const lines = seen && given.length > 0 ? given : [joyHealed(true), ...given];
      const receivedAt = given.length > 0 ? lines.length - given.length : -1;
      const speaks = (): void => {
        this.say(
          lines,
          [joy],
          () => {
            this.handed?.putAway();
            this.giftTold();
            this.atJoysCounter = false;
            this.showMoment();
            this.showTheWayOutToOak();
          },
          (index) => {
            if (index === receivedAt) {
              this.handAcross(reward?.items ?? [], joy, heldBy === undefined ? 'player' : 'partner');
              audioManager.play('itemObtained');
            }
          },
        );
      };
      if (seen) {
        after(TOGETHER_AGAIN_MS, speaks);
      } else {
        speaks();
      }
    };
    const flash = (): void => {
      this.saveManager.healAtTheShore();
      this.savedGame = this.saveManager.load() ?? this.savedGame;
      audioManager.play('joyHeals');
      this.joysBall?.chimes();
      for (let chime = 0; chime < MACHINE_CHIMES; chime += 1) {
        after(chime * MACHINE_CHIME_MS, () => set.forEach((ball) => ball.setTintFill(0xffffff)));
        after(chime * MACHINE_CHIME_MS + MACHINE_FLASH_MS, () => set.forEach((ball) => ball.clearTint()));
      }
      after((MACHINE_CHIMES - 1) * MACHINE_CHIME_MS + MACHINE_DONE_MS, healed);
    };
    // One beat between balls, and one more after the last before the machine runs.
    const putOn = (index: number): void => {
      const slot = MACHINE_SLOTS[index];
      set.push(this.add.image(slot.x, slot.y, texture).setOrigin(0, 0).setDepth(atRow(MARKER_BAND, 2)));
      audioManager.play('machineBall');
    };
    // The partner's own ball is the first, and gets there by itself (`feel/joysBall.ts`).
    let flown = false;
    const setDown = (index: number): void => {
      if (index > 0 || !flown) {
        putOn(index);
      }
      after(BALL_SET_DOWN_MS, index + 1 < balls ? () => setDown(index + 1) : flash);
    };
    const takesThem = (): void => {
      // Back into its ball, as the team is handed over; and those waiting on the counter go on the machine with it.
      this.teamOnTheMachine = true;
      flown = this.partnerGoesOnTheMachine();
      if (flown) {
        after(ON_THE_MACHINE_MS, () => putOn(0));
      } else {
        this.partner?.tuckIn();
      }
      this.counterBalls.forEach((ball) => ball.destroy());
      this.counterBalls = [];
      this.joyTurns('left');
      after(BALL_SET_DOWN_MS, () => setDown(0));
    };
    if (seen) {
      takesThem();
    } else {
      this.say([joyTakesThemForTheMachine(partner)], [joy], takesThem);
    }
  }

  /** Into its ball where it stands, and over the counter. False for one with nowhere to be seen going from, as a fainted one in its ball already. */
  private partnerGoesOnTheMachine(): boolean {
    if (!JOYS_BALL || this.still) {
      return false;
    }
    this.joysBall?.destroy();
    this.joysBall = new JoysBall(this, {
      ball: { texture: BASE_SHEET_SOURCE.source.textureKey, frame: this.ballFrame() },
      small: machineBallTexture(this),
      depth: atRow(FIGURE_BAND, this.currentTile.y + 1.5),
    });
    const tile = this.partner?.place.tile;
    const figure = this.partner?.leaveForJump();
    if (!tile || !figure) {
      return false;
    }
    audioManager.play('ballOpen');
    this.joysBall.goesOn(figure, this.ballAtTheFeetOf(tile), ON_ITS_LIGHT);
    return true;
  }

  /** The middle of a ball lying on `tile`. */
  private ballAtTheFeetOf(tile: GridPosition): Point {
    return ballMiddle({ x: tile.x * TILE_SIZE, y: tile.y * TILE_SIZE });
  }

  /** One ball off the base's own sheet, cut the first time it is wanted. */
  private ballFrame(): string {
    return oneBall(this).frame;
  }

  /**
   * The tour's last beat (the guided-missions plan, section 7): Oak says who
   * wants a word, and walks the player to whoever waits at the next cloud's
   * edge (`setOffWithOak`); they say what they want, its ribbon is stamped
   * on the screen, and Oak goes back to the rail. With nobody there, or no
   * way to them, he goes back at once.
   */
  private oakWalksYouOn(escort: Escort, oak: ScriptedWalker): void {
    const keeper = this.shoreKeeper;
    const plan = keeper ? this.escortPlan(oak.tile, keeper.mission.shore, keeper.mission.facing) : null;
    if (!keeper || !plan || !missionTitle(keeper.mission.errand)) {
      this.oakGoesBack(escort, oak);
      return;
    }
    const { errand } = keeper.mission;
    const onward: Escort = {
      meets: escort.meets,
      phase: 'walking',
      pause: null,
      oak,
      spot: plan.front,
      heel: plan.beside,
      arrive: () => this.keeperGivesTheMission(onward, oak),
      mission: keeper.mission,
      joy: null,
    };
    this.escort = onward;
    // Out in front of them as he says who wants a word.
    this.oakStepsOutInFront(onward, oak, plan);
    this.say([oakTakesYouOn(errand)], [oak.tile], () => this.setOffWithOak(onward, oak, plan, 'on'));
  }

  /** There: the keeper turns to them, says what they want in their own two boxes, and its ribbon comes down. */
  private keeperGivesTheMission(escort: Escort, oak: ScriptedWalker): void {
    escort.phase = 'talking';
    const { shore, errand } = escort.mission;
    this.facing = directionBetween(this.currentTile, shore) ?? this.facing;
    this.player.setFrame(getIdleFrame(this.facing));
    oak.face(facingToward(oak.tile, shore));
    const keeper = this.shoreKeeper;
    const appearance = getWorldCharacterAppearance('npc', errand.speaker);
    keeper?.sprite.setFrame(worldCharacterIdleFrame(appearance, directionBetween(shore, this.currentTile) ?? escort.mission.facing));
    const name = (errand.called ?? errand.name).toUpperCase();
    this.say(
      errand.asks.map((line) => saidBy(name, line)),
      [shore, oak.tile],
      () => {
        this.tellMission(errand.id);
        keeper?.sprite.setFrame(worldCharacterIdleFrame(appearance, escort.mission.facing));
        this.stampTheMission(escort, () => this.oakGoesBack(escort, oak), true);
      },
      (index) => {
        if (errand.id !== 'bolthole-key') {
          return;
        }
        if (index === 0) {
          this.meowthHasYourKey(shore, (tile) => {
            oak.face(facingToward(oak.tile, tile));
            keeper?.sprite.setFrame(worldCharacterIdleFrame(appearance, facingToward(shore, tile)));
          });
        } else if (index === errand.asks.length - 1) {
          this.meowth?.legsIt();
        }
      },
    );
  }

  /** What the POLICEMAN is on about goes by with it (`feel/meowthHasYourKey.ts`): everybody there watches it, and so do `they`. */
  private meowthHasYourKey(keeper: GridPosition, they: (tile: GridPosition) => void): void {
    const way = MEOWTH_HAS_YOUR_KEY && !this.still && this.textures.exists(followerTextureKey('meowth')) ? thiefsWay(keeper, ARENA_RUNNER, (tile) => !this.isBlocked(tile) && !this.someoneElseOn(tile)) : null;
    if (!way) {
      return;
    }
    this.partner?.hush();
    let caughtOut = false;
    this.meowth = new MeowthHasYourKeyView(this, way, (tile, stopped) => {
      // Told where it went and off already, they are looking where they are going.
      if (!this.targetTile) {
        this.facing = facingToward(this.currentTile, tile);
        this.player.setFrame(getIdleFrame(this.facing));
        this.partner?.lookAt(tile);
      }
      if (this.dialogBox?.visible) {
        they(tile);
      }
      if (stopped && !caughtOut) {
        caughtOut = true;
        this.partner?.showBubble('exclaim');
        this.partner?.hop(true);
      }
    });
  }

  /** A mission's keeper has said what they want, to the end of it: written down, so nobody is walked to them for it again. */
  private tellMission(id: string): void {
    if (this.saveManager.tellErrand(id)) {
      this.savedGame = this.saveManager.load() ?? this.savedGame;
      return;
    }
    // Storage would not have it: they have still asked, and nobody asks twice in one sitting for it.
    const { raidProgress } = this.savedGame;
    this.savedGame = { ...this.savedGame, raidProgress: { ...raidProgress, errands: withErrandTold(raidProgress.errands, id) } };
  }

  /**
   * Oak says he is going, and goes back up the avenue to the rail - unless the
   * partner came home fainted, when the walk goes on to Joy's door. A tour
   * home used to end here regardless, and the next raid went over with only
   * the Pidgey (newcomer bug hunt, 5 Dec 2026: mission 5 came home with
   * CHARMANDER fainted, Oak walked on to BILL and back, and mission 6 was lost
   * in its first minute).
   */
  private oakGoesBack(escort: Escort, oak: ScriptedWalker): void {
    if (this.partnerOwedJoy() && this.oakWalksOnToJoysDoor(escort, oak)) {
      return;
    }
    escort.phase = 'farewell';
    const home = (): void => {
      this.oakGoesHome(oak);
      this.escort = null;
    };
    // The last thing handed over and the last cloud gone: the harbour's ending, with him there for it. They have
    // just watched it, so he says nothing about that and one box about them.
    if (harbourAwakeDue(this.savedGame.raidProgress)) {
      // And no gym beaten yet, he walks them to the telescope from it (`base/firstGym.ts`), saying so on the way out.
      this.theEnding(() =>
        this.beginHarbourAwake({
          from: oak.tile,
          lines: [],
          then: () => {
            if (firstGymDue(this.savedGame.raidProgress) && !this.visit) {
              this.oakWalksYouToTheRail(escort, oak, { lines: [OAK_TO_THE_TELESCOPE], read: () => undefined, ifAlone: [OAK_AT_THE_END] }, home);
            } else {
              this.say([OAK_AT_THE_END], [oak.tile], home);
            }
          },
        }),
      );
      return;
    }
    const labAwake = hasLifted('lab', cloudBanksLifted(this.savedGame.raidProgress));
    const goodbye = oakGoodbye(this.savedGame.raidProgress, labAwake);
    // Heard once read, so a page that goes on it is told again.
    const read = (): void => {
      if (goodbye.hears) {
        this.hearFirstWords(goodbye.hears);
      }
    };
    // His lab still under the cloud, "To the rail!" is where they are both
    // going: he walks them back to it rather than going alone.
    if (labAwake || this.visit) {
      this.say(goodbye.lines, [oak.tile], () => {
        read();
        home();
      });
      return;
    }
    this.oakWalksYouToTheRail(escort, oak, { lines: goodbye.lines, read }, home);
  }

  /**
   * Home from the first raid, the POLICEMAN's want said: Oak leads the player
   * back to the rail and they jump back in (Olly's homecoming, 10 Dec
   * 2026: "Oak leads you back to the rail and you jump back in"). To THE RAID
   * ARENA's door it is a walk like his others (`setOffWithOak`) - and in they
   * go together, as they came out; up the hall he walks them, to the top of
   * the runner (`oakLeadsYouUpTheHall`), and the jump is the player's to take
   * when they choose. With no clear way to the door he goes alone, as he did.
   *
   * The harbour awake, it is the way to the telescope and the first gym too,
   * and theirs to take or leave as every walk of his since the third mission
   * is: let go of, he waits on the hall's mat (`oakShowsTheFirstGym`).
   */
  private oakWalksYouToTheRail(
    escort: Escort,
    oak: ScriptedWalker,
    goodbye: { readonly lines: readonly string[]; readonly read: () => void; readonly ifAlone?: readonly string[] },
    alone: () => void,
  ): void {
    const door = doorNamed(CHOOSING_ROOM);
    const doorway = door?.tiles[Math.floor((door.tiles.length - 1) / 2)];
    const plan = doorway ? this.escortPlan(oak.tile, doorway, 'up') : null;
    if (!doorway || !plan || !sameTile(plan.front, { x: doorway.x, y: doorway.y + 1 })) {
      this.say(goodbye.ifAlone ?? goodbye.lines, [oak.tile], () => {
        goodbye.read();
        alone();
      });
      return;
    }
    const toTheRail: Escort = {
      phase: 'walking',
      pause: null,
      oak,
      spot: plan.front,
      heel: plan.beside,
      arrive: () => this.inToTheHallWithOak(),
      mission: escort.mission,
      joy: null,
    };
    this.escort = toTheRail;
    // Out in front of them as he says "To the rail!".
    this.oakStepsOutInFront(toTheRail, oak, plan);
    this.say(goodbye.lines, [oak.tile], () => {
      goodbye.read();
      this.setOffWithOak(toTheRail, oak, plan);
    });
  }

  /** On THE RAID ARENA's doorstep with Oak: in they go together, as they came out of it. */
  private inToTheHallWithOak(): void {
    this.escort = null;
    this.standStill();
    this.goTo({ savedGame: this.savedGame, room: CHOOSING_ROOM, throughDoor: true, escort: 'rail' }, 'interiorEnter');
  }

  /**
   * In the hall with Oak, home from the first raid: he went in ahead of them,
   * and stands on the runner two tiles in front of the mat, and leads them up
   * it a step ahead (`leadWay`, `ScriptedWalker.leads`), pushing the great
   * doors open if they are shut, and off it at the top to his place at the rail.
   * The player is walked up behind him to the top of the runner
   * (`walkUpTheHall`), and the jump is theirs. No box: his "To the rail!" was
   * said in the yard, and his tale goes on over his head. Nothing, and he is at the
   * rail as he always is, with no way up for him.
   *
   * To be shown the first gym (`ledToTheGlass`) it is the same walk, on past
   * his place to the telescope beside it: he stops there and turns to the
   * glass, and they are walked round him to it and look.
   */
  private oakLeadsYouUpTheHall(): void {
    const seated = this.figures.get('prof-oak');
    const partner = this.partner?.standingTile() ?? null;
    const from = this.besideForTheWalkUp();
    if (!seated || !from) {
      return;
    }
    // His place at the rail is somebody standing there: clear for him to step onto.
    const seat = OAK_AT_THE_RAIL;
    const solidBut = (tile: GridPosition): boolean => !sameTile(tile, seat) && this.isBlocked(tile);
    // Up the runner in front of them, to its top at the rail, and off it to his place (`leadWay`).
    const toTheGlass = this.ledToTheGlass;
    const top = toTheGlass ? GYM_TELESCOPE.stance : RUNNER_AT_THE_RAIL;
    const lead = leadWay(this.currentTile, 'up', top, from, seat, solidBut, (tile) => partner !== null && sameTile(tile, partner));
    // He went in at the door ahead of them, as he led them to it: there is no
    // line here to step out in front of them during, and from beside them a
    // player who walks at once is up the runner before he is in front of them.
    const path = lead?.on ?? straightestPath(from, 'up', seat, (tile) => solidBut(tile) || sameTile(tile, this.currentTile));
    if (!path) {
      return;
    }
    const shut = this.hallDoors !== null && !this.hallDoors.open;
    const atDoors = shut ? path.findIndex((tile) => this.hallDoorsBar(tile)) : -1;
    seated.setVisible(false);
    // Where he stands is solid while he stands there; open for him until he does.
    const solid = this.collision[seat.y]?.[seat.x] === true;
    if (solid) {
      this.collision[seat.y][seat.x] = false;
    }
    const oak = ScriptedWalker.standing(this, OAK_DESIGN, path[0], 'up', this.oaksPaceMs);
    oak.patient = true;
    this.walkers.push(oak);
    const upTheRunner = atDoors > 0 ? path.slice(atDoors - 1) : [];
    // Theirs up the runner behind him, to its top at the rail: through the great doors, which are shut to them until they swing.
    // Up the runner itself, behind him: he is no wall, but somebody to wait behind.
    // To the glass they go round his place, never through him in it.
    const trail =
      straightestPath(this.currentTile, 'up', top, (tile) => (toTheGlass && sameTile(tile, seat)) || (this.isBlocked(tile) && !oak.holds(tile)))?.slice(1) ?? [];
    const walk: NonNullable<BaseScene['hallWalk']> = {
      oak,
      seated,
      toTheDoors: atDoors > 0 ? path.slice(0, atDoors) : path,
      upTheRunner,
      solid,
      leg: upTheRunner.length > 0 ? 'to-the-doors' : 'up',
    };
    this.upTheHall = trail.length > 0 ? { oak, trail } : null;
    this.hallWalk = walk;
    // A step ahead of them up the hall, as he led them to its door.
    oak.leads = () => (this.hallWalk === walk ? { them: this.targetTile ?? this.currentTile, to: top } : null);
    // Gone round him and on ahead, on the way he has still to walk: straight to his place instead.
    oak.overtaken = () => {
      const them = this.targetTile ?? this.currentTile;
      walk.leg = 'up';
      oak.walk(straightestPath(oak.tile, oak.facing, seat, (tile) => solidBut(tile) || sameTile(tile, them) || sameTile(tile, top)) ?? [oak.tile], () => {
        oak.face('left');
        this.oakSeatedAtTheRail(walk);
      });
    };
    oak.walk(walk.toTheDoors, () => {
      if (walk.upTheRunner.length > 0) {
        walk.leg = 'at-the-doors';
        oak.face('up');
      } else {
        oak.face('left');
        this.oakSeatedAtTheRail(walk);
      }
    });
  }

  /** Where Oak sets off up the hall from: beside the player, or in front of them. */
  private besideForTheWalkUp(): GridPosition | undefined {
    const partner = this.partner?.standingTile() ?? null;
    return [1, -1]
      .map((across) => ({ x: this.currentTile.x + across, y: this.currentTile.y }))
      .concat([{ x: this.currentTile.x, y: this.currentTile.y - 1 }])
      .find((tile) => !this.isBlocked(tile) && !sameTile(tile, this.currentTile) && !(partner && sameTile(tile, partner)));
  }

  /** Oak walking the player, on whichever walk he is: to a keeper or a door, to Joy's door, or up the hall. Null on none. */
  private oaksWalkWithTheTale(): { readonly oak: ScriptedWalker; readonly trail: readonly GridPosition[] } | null {
    const escort = this.onOaksWalk();
    if (escort?.trail && escort.oak && !escort.oak.gone) {
      return { oak: escort.oak, trail: escort.trail };
    }
    const door = this.toJoysDoor;
    if (door?.tells && door.pause === null && !door.sentIn && door.oak && !door.oak.gone) {
      return { oak: door.oak, trail: door.trail };
    }
    const hall = this.upTheHall;
    return hall && !hall.oak.gone ? hall : null;
  }

  /**
   * Oak's tale of THE RAID ARENA, said over his head as he walks the player
   * (`base/arenaTale.ts`): a line while there is walk enough left to read it,
   * the next after a breath, and the rest on his next walk. OK puts up the
   * next line at once; the walk goes on regardless. Nothing is said over a box,
   * and the line up goes when the walk is over.
   */
  private tellTheTale(deltaMs: number): void {
    const walk = this.dialogBox.visible || this.leaving ? null : this.oaksWalkWithTheTale();
    if (!walk) {
      this.endTheTale();
      return;
    }
    if (this.tale?.walk !== walk.trail) {
      this.endTheTale();
      this.tale = { walk: walk.trail, teller: new WalkingTale(this.saveManager.load()?.raidProgress.arenaTaleTold ?? 0, this.oaksPaceMs < ESCORT_STEP_MS), bubble: null };
    }
    const tale = this.tale;
    const leftMs = walk.trail.length * this.oaksPaceMs + (this.targetTile ? (1 - this.stepProgress) * this.stepDurationMs : 0);
    const skipped = tale.teller.line !== null && this.isInteractionPressed();
    if (skipped ? tale.teller.skip(leftMs) : tale.teller.frame(deltaMs, leftMs)) {
      this.saveManager.tellArenaTale(tale.teller.told);
    }
    const line = tale.teller.line;
    if (line === null) {
      tale.bubble?.destroy();
      tale.bubble = null;
      return;
    }
    tale.bubble ??= new SpeechBubble(this);
    tale.bubble.say(line);
    const at = walk.oak.drawnAt;
    const centreX = at.x + TILE_SIZE / 2;
    const width = this.collision[0].length * TILE_SIZE;
    const seated = this.harbourFigures?.bubbleRects() ?? [];
    // Over his head, unless that is over the player's or their partner's,
    // walking behind him down the screen: then it hangs under his feet.
    const over = tale.bubble.wouldSit(centreX, at.y + CHARACTER_HEAD_PIXEL_Y - 2, width, seated);
    const box = this.overTheWalkers(over)
      ? tale.bubble.placeUnder(centreX, at.y + CHARACTER_FEET_PIXEL_Y + 2, width)
      : tale.bubble.place(centreX, at.y + CHARACTER_HEAD_PIXEL_Y - 2, width, seated);
    this.harbourFigures?.clearNamesUnder(box);
  }

  /** Whether a box drawn over the world covers the player, or their partner while it is out. */
  private overTheWalkers(box: BubbleBox): boolean {
    const player = { x: this.player.x, y: this.player.y + CHARACTER_HEAD_PIXEL_Y, width: TILE_SIZE, height: FIGURE_HEIGHT };
    const place = this.partner?.place;
    const partner = place?.out ? { x: place.tile.x * TILE_SIZE, y: (place.tile.y - 1) * TILE_SIZE, width: TILE_SIZE, height: TILE_SIZE * 2 } : null;
    return overlaps(box, player) || (partner !== null && overlaps(box, partner));
  }

  /** The tale's walk over: the line up goes with it. */
  private endTheTale(): void {
    this.tale?.teller.end();
    this.tale?.bubble?.destroy();
    this.tale = null;
  }

  /**
   * A frame of the player walked up the hall behind Oak: a step behind him up
   * the runner, never into him, and held at the great doors while they are shut
   * and swinging. At the top the rail is theirs, and the jump.
   */
  private walkUpTheHall(deltaMs: number): void {
    const walk = this.upTheHall;
    if (!walk) {
      return;
    }
    this.walkWithOak({ oak: walk.oak.gone ? null : walk.oak, trail: walk.trail, stepMs: this.oaksPaceMs }, deltaMs, () => undefined, (tile) => this.hallDoorsBar(tile));
    if (walk.trail.length === 0 && !this.targetTile) {
      this.upTheHall = null;
      if (this.ledToTheGlass) {
        this.lookAtTheFirstGym();
        return;
      }
      this.showMoment();
    }
  }

  /**
   * At the telescope with Oak: the eye goes to the glass, and it swings to the
   * first gym by itself (`base/firstGym.ts`). Heard now, once it is there to
   * see, so a reload on the way up is walked again.
   */
  private lookAtTheFirstGym(): void {
    this.lookThroughTelescope(true);
    this.ledToTheGlass = false;
    if (this.telescope) {
      this.hearFirstWords('firstGym');
    }
  }

  /** A frame of Oak's walk up the hall (`oakLeadsYouUpTheHall`): the great doors pushed open for him, and on up the runner. */
  private tendTheHallWalk(): void {
    const walk = this.hallWalk;
    if (!walk) {
      return;
    }
    if (walk.oak.gone) {
      this.oakSeatedAtTheRail(walk);
      return;
    }
    if (walk.leg === 'at-the-doors') {
      if (this.hallDoors?.open ?? true) {
        walk.leg = 'up';
        walk.oak.walk(walk.upTheRunner, () => {
          walk.oak.face('left');
          this.oakSeatedAtTheRail(walk);
        });
      } else if (!this.hallDoors?.swinging) {
        this.pushTheDoors();
      }
    }
  }

  /** Oak at the rail, the walk up the hall over: the figure who stands there in place of the walker. */
  private oakSeatedAtTheRail(walk: NonNullable<BaseScene['hallWalk']>): void {
    if (this.hallWalk !== walk) {
      return;
    }
    this.hallWalk = null;
    if (!walk.oak.gone) {
      walk.oak.destroy();
    }
    if (walk.solid) {
      this.collision[OAK_AT_THE_RAIL.y][OAK_AT_THE_RAIL.x] = true;
    }
    walk.seated.setVisible(true);
    if (this.ledToTheGlass) {
      walk.seated.setFrame(worldCharacterIdleFrame(getWorldCharacterAppearance('npc', OAK_DESIGN), 'right'));
    }
  }

  /**
   * The end of a tour with the partner fainted: Oak says so, and walks them on
   * to Joy's door as he would have from the rail (`walkToJoysDoor`). False, and
   * nothing said, with no clear way there. With his walk not over, he `waits`
   * outside for them to come out and walks them on (`oakMeetsYouAtTheDoor`).
   */
  private oakWalksOnToJoysDoor(escort: Escort, oak: ScriptedWalker, waits = false): boolean {
    const door = doorNamed(JOY_HOME);
    const doorway = door?.tiles[Math.floor(door.tiles.length / 2)];
    const plan = doorway ? this.escortPlan(oak.tile, doorway, 'up') : null;
    if (!doorway || !plan || plan.front.x !== doorway.x || plan.front.y !== doorway.y + 1) {
      return false;
    }
    escort.phase = 'farewell';
    this.say([oakTakesYouToTheCenter(this.partnerName() ?? 'your Pokémon')], [oak.tile], () => {
      this.escort = null;
      this.toJoysDoor = { pause: null, oak, trail: plan.player.slice(), doorway, sentIn: false, tells: true, waits };
      oak.walk(plan.oak, undefined, this.oaksPaceMs);
    });
    return true;
  }

  /**
   * Joy's square awake and her bag still in the player's hands, closed on the
   * way in after her: Oak walks them to her door, waits outside it as he does
   * when she leads them in (`keeperLeadsYouIn`), and she takes it at her counter
   * (`joyTakesHerBag`). With no clear way there, he goes home.
   */
  private oakWalksYouInWithHerBag(escort: Escort, oak: ScriptedWalker): void {
    const doorway = middleDoorway(JOY_HOME);
    const plan = doorway ? this.escortPlan(oak.tile, doorway, 'up') : null;
    if (!doorway || !plan || !sameTile(plan.front, { x: doorway.x, y: doorway.y + 1 })) {
      this.escort = null;
      this.oakGoesHome(oak);
      return;
    }
    escort.phase = 'farewell';
    this.say([oakTakesYou(this.hurtAtBase())], [oak.tile], () => {
      this.escort = null;
      this.toJoysDoor = { pause: null, oak, trail: plan.player.slice(), doorway, sentIn: false, tells: true, withHerBag: true };
      oak.walk(plan.oak, undefined, this.oaksPaceMs);
    });
  }

  /** Oak walks home: to his lab once it is out of the cloud, else back up the avenue to the rail. */
  private oakGoesHome(oak: ScriptedWalker): void {
    this.walkThroughDoor(oak, hasLifted('lab', cloudBanksLifted(this.savedGame.raidProgress)) ? OAK_LAB_DOOR : CHOOSING_ROOM);
  }

  /**
   * A mission given: its ribbon comes down on the screen with a thump, and is
   * read and goes in its own time (`base/missionStamp.ts`). Whatever is next
   * goes on under it: the player's feet as it lands, or, with somebody `speaking`
   * next, their words once it has been seen. It was the only thing happening,
   * near three seconds with nothing to press (the judge of the first ten
   * minutes, 22 Dec 2026).
   */
  private stampTheMission(escort: Escort, then: () => void, speaking = false): void {
    const title = missionTitle(escort.mission.errand);
    if (!title) {
      then();
      return;
    }
    escort.phase = 'stamp';
    escort.pause = { leftMs: this.still ? 0 : STAMP_WIND_UP_MS + (speaking ? STAMP_LEAST_MS : 0), then };
    this.putTheRibbonUp({ ...title, icon: itemIconName(escort.mission.errand.itemId) });
  }

  /**
   * A game come back to with a mission in hand and nobody to walk them
   * anywhere: its ribbon comes down again, with where its thing is on a slip
   * under it, and goes on its own. It holds nobody up: they can walk off under
   * it. They came back alone, facing away, with no word of what they had been
   * doing, five times out of five (the veteran of 22 Dec 2026, finding 11).
   */
  private remindOfTheMission(): void {
    const { raidProgress } = this.savedGame;
    const mission = this.visit || isPlaytestRun() ? null : missionToRemindOf(raidProgress);
    const title = mission && missionTitle(mission.errand);
    if (!mission || !title) {
      return;
    }
    const place = waitsWhereYouFell(mission.errand, raidProgress) ? 'WHERE YOU FELL' : errandPlace(mission.errand);
    // From out of the title's cloud, and never over something begun since.
    this.time.delayedCall(this.still ? 0 : FILM_AFTER_LOADING_MS, () => {
      if (!this.leaving && !this.dialogBox.visible && !this.escort && !this.missionStamp) {
        this.putTheRibbonUp({ ...title, icon: itemIconName(mission.errand.itemId), place });
      }
    });
  }

  private putTheRibbonUp(mission: StampedMission): void {
    this.missionStamp?.destroy();
    this.missionStamp = new MissionStamp(
      this,
      mission,
      () => {
        audioManager.play('missionGiven');
        if (!this.still) {
          this.cameras.main.shake(MISSION_STAMP_SHAKE_MS, MISSION_STAMP_SHAKE_PX / this.scale.height);
        }
      },
      () => {
        this.missionStamp = null;
      },
      this.still,
    );
  }

  /**
   * The house awake: Oak walks the player the last few steps to its doorstep
   * (`setOffWithOak`), to stand before it with the key. With no clear way, he
   * gives his own want where he stands.
   */
  private oakToTheDoor(escort: Escort, oak: ScriptedWalker): void {
    const doorway = doorNamed(HOUSE_DOOR_ID)?.tiles[0];
    const plan = doorway ? this.escortPlan(oak.tile, doorway, 'up') : null;
    if (!doorway || !plan || !sameTile(plan.front, { x: doorway.x, y: doorway.y + 1 })) {
      this.standWhatCameHome();
      this.oakGivesHisOwn(escort, oak);
      return;
    }
    const toTheDoor: Escort = {
      meets: escort.meets,
      phase: 'walking',
      pause: null,
      oak,
      spot: plan.front,
      heel: plan.beside,
      arrive: () => this.theKeyTurns(toTheDoor, oak, doorway),
      mission: escort.mission,
      joy: null,
    };
    this.escort = toTheDoor;
    this.oakStepsOutInFront(toTheDoor, oak, plan);
    this.say([OAK_TO_THE_DOOR], [oak.tile], () => this.setOffWithOak(toTheDoor, oak, plan, 'door'));
  }

  /**
   * What came home with the key stands in the house before its door opens
   * (`home/arrangement.ts`, `standWhatCameHome`), written as decorating writes.
   * Written with nothing to stand as well: a house with a layout is one whose
   * key has turned (`base/comingBack.ts`).
   */
  private standWhatCameHome(): void {
    const game = this.saveManager.load() ?? this.savedGame;
    const layout = homeLayoutOf(game.raidProgress);
    this.savedGame = this.saveManager.arrangeHome(standWhatCameHome(homeFloorPlans(game), layout, ownedFurniture(game)) ?? layout) ?? this.savedGame;
  }

  /** The show: the key turns in THE BOLTHOLE's door, and it opens. */
  private theKeyTurns(escort: Escort, oak: ScriptedWalker, doorway: GridPosition): void {
    escort.phase = 'show';
    this.facing = 'up';
    this.player.setFrame(getIdleFrame(this.facing));
    oak.face(facingToward(oak.tile, doorway));
    audioManager.play('keyTurns');
    this.standWhatCameHome();
    this.boltholeDoor?.destroy();
    this.boltholeDoor = new BoltholeDoor(this, doorway, this.still);
    // And the plate over it is bare: their name goes up on it before he sends them in.
    escort.pause = {
      leftMs: this.still ? 0 : KEY_TURN_MS,
      then: () => {
        if (!this.nameIsDueAtTheDoor() || !this.askOnThePlate(() => this.oakGivesHisOwn(escort, oak))) {
          this.oakGivesHisOwn(escort, oak);
        }
      },
    };
  }

  /**
   * The house is theirs, and they are sent in: "In you go - it's yours!". His
   * own want, the parcel, waits beside the door for them to come back out
   * (`oakWaitsAtTheHouseDoor`); with nothing of his to say, he goes to stand
   * at his lab's cloud now.
   */
  private oakGivesHisOwn(escort: Escort, oak: ScriptedWalker): void {
    escort.phase = 'talking';
    oak.face(facingToward(oak.tile, this.currentTile));
    const keeper = this.shoreKeeper;
    const done = (): void => {
      this.escort = null;
      this.oakToHisShore(oak);
    };
    if (!keeper || keeper.mission.errand.speaker !== OAK_DESIGN) {
      this.sentIn = true;
      this.say([OAK_SENDS_YOU_IN], [oak.tile], done);
      return;
    }
    // His own want waits until the house has been had: in they go first, and
    // he says it as they come back out to him (`oakWaitsAtTheHouseDoor`).
    const fainted = this.faintedAtBase();
    // Sent to Joy instead, the way to the arena is no less wrong a way.
    this.sentIn = true;
    this.say([fainted ? oakSendsYouToJoy(fainted) : OAK_SENDS_YOU_IN], [oak.tile], () => {
      this.escort = null;
      this.oakAtTheHouseDoor = { oak, mission: keeper.mission, doorstep: { ...this.currentTile } };
      oakWaitsAtTheHouseDoor = { ...oak.tile };
    });
  }

  /**
   * Back in the yard with Oak's own want still to say (`oakWaitsAtTheHouseDoor`):
   * he is where he stood by THE BOLTHOLE's door, turned to them, and after a
   * breath he calls them back (`oakCallsYouBack`). Nothing, if his want is no
   * longer the one waiting, or his tile is taken.
   */
  private oakMeetsYouAtTheHouseDoor(at: GridPosition): void {
    const mission = keeperAtTheShore(this.savedGame.raidProgress);
    if (!mission || mission.errand.speaker !== OAK_DESIGN || this.isBlocked(at) || sameTile(at, this.currentTile)) {
      // Whoever waits at the shore is drawn there after all.
      this.placeShoreKeeper();
      return;
    }
    const oak = ScriptedWalker.standing(this, OAK_DESIGN, at, facingToward(at, this.currentTile), ESCORT_STEP_MS);
    this.walkers.push(oak);
    // There is one of him: the one at his lab's cloud is not there yet.
    this.shoreKeeper?.sprite.setVisible(false);
    this.shoreKeeper?.bubble.setVisible(false);
    this.standStill();
    this.oakAtTheHouseDoor = { oak, mission, doorstep: { ...this.currentTile } };
    const escort: Escort = { phase: 'farewell', pause: null, oak, spot: null, arrive: () => undefined, mission, joy: null };
    escort.pause = {
      leftMs: this.still ? 0 : ESCORT_SET_OFF_MS,
      then: () => {
        this.escort = null;
        this.oakCallsYouBack();
      },
    };
    this.escort = escort;
  }

  /**
   * Out of the house, off its doorstep or spoken to (`oakWaitsAtTheHouseDoor`):
   * Oak says to come and find him, in one box, beside them
   * (`OAK_COME_AND_FIND_ME`; it was that they were free to explore, which is said
   * once they are, `oakGoodbye`). Then he goes to stand at his lab's cloud
   * with his own want, the parcel, in his thought bubble, said when they walk
   * up to him (`speakToShoreKeeper`), rather than called after them here with
   * its ribbon (Olly's homecoming, 10 Dec 2026: the parcel waits as a
   * mission, not on the doorstep). The player has their feet as he turns to go,
   * his parcel over his head all the way and the way mark ahead of him at his
   * shore, so they walk after him. The view used to go with him and come back,
   * seven seconds with nothing to press and nothing to say why (the judge of
   * the first ten minutes, 22 Dec 2026).
   */
  private oakCallsYouBack(): void {
    const waiting = this.oakAtTheHouseDoor;
    this.oakAtTheHouseDoor = null;
    oakWaitsAtTheHouseDoor = null;
    if (!waiting || waiting.oak.gone) {
      return;
    }
    const { oak, mission } = waiting;
    this.walkPlan = null;
    this.standStill();
    oak.face(facingToward(oak.tile, this.currentTile));
    const escort: Escort = { phase: 'talking', pause: null, oak, spot: null, arrive: () => undefined, mission, joy: null };
    this.escort = escort;
    this.say([OAK_COME_AND_FIND_ME], [oak.tile], () => {
      this.sentIn = false;
      if (this.partnerOwedJoy() && this.oakWalksOnToJoysDoor(escort, oak)) {
        return;
      }
      this.escort = null;
      this.oakToHisShore(oak);
    });
  }

  /**
   * Oak walks from the door to his lab's cloud, his own thing in a thought over
   * his head, and stands there as the keeper at the shore: he is taken off it
   * while he walks, so there is one of him. The player is free all the while,
   * and he goes at their pace, so whoever follows him walks with him; the way
   * mark is at his shore before he is (`theWayOnWhenFree`), and the cloud's
   * edge stirs as he gets there.
   */
  private oakToHisShore(oak: ScriptedWalker): void {
    const mission = this.shoreKeeper?.mission;
    if (!mission || mission.errand.speaker !== OAK_DESIGN) {
      this.walkThroughDoor(oak, CHOOSING_ROOM);
      return;
    }
    this.dropShoreKeeper();
    const path = straightestPath(oak.tile, oak.facing, mission.shore, (tile) => this.isBlocked(tile) || sameTile(tile, this.currentTile));
    oak.patient = false;
    this.oakGoingHome = { oak, mission, thought: this.thinkingOf(mission.errand.itemId, HARBOUR_CLOUD_DEPTH + 0.02) };
    this.thoughtGoesWithOak();
    const stand = (): void => {
      this.oakGoingHome?.thought.destroy();
      this.oakGoingHome = null;
      oak.destroy();
      if (!this.shoreKeeper && keeperAtTheShore(this.savedGame.raidProgress) === mission) {
        this.placeShoreKeeper();
      }
      this.cloud?.bumped(CLOUD_BANKS[cloudBankIndex('lab')].look);
    };
    if (!path) {
      oak.fadeOut(stand);
      return;
    }
    oak.walk(path, stand, ESCORT_STEP_MS);
  }

  /** His parcel over Oak's head, where he is this frame (`oakToHisShore`). */
  private thoughtGoesWithOak(): void {
    const going = this.oakGoingHome;
    if (going) {
      this.seatThought(going.thought, going.oak.drawnAt, OAK_DESIGN);
    }
  }

  /**
   * One of the harbour's own people, taken off their beat by the tour, walks
   * back to it; there they are the yard's own again (`offTheirBeat`).
   */
  private walkBackToTheirBeat(walker: ScriptedWalker, mission: BankMission): void {
    const person = harbourPersonOf(mission.errand.giver);
    const home = person ? harbourBeatTiles(person)[0] : undefined;
    const back = (): void => {
      walker.destroy();
      if (person) {
        this.offTheirBeat.delete(person.id);
        this.restockHarbourLife();
      }
    };
    const path = home ? straightestPath(walker.tile, walker.facing, home, (tile) => this.isBlocked(tile) || sameTile(tile, this.currentTile)) : null;
    if (!path) {
      walker.fadeOut(back);
      return;
    }
    walker.walk(path, back);
  }

  /**
   * Oak's walk from where he stands to somebody or something facing
   * `facing`, with the player beside him (`planEscort`): null when there is
   * no clear way, or somebody stands round it.
   */
  private escortPlan(oakFrom: GridPosition, target: GridPosition, facing: Direction): ReturnType<typeof planEscort> {
    const here = { ...this.currentTile };
    const blocked = this.escortBlocks();
    // Under a crown, or behind a fire bowl's fire, a person is hidden: nobody stops there.
    const { canopy, brimDepth } = this.place.layers;
    const tall = (tile: GridPosition): boolean =>
      (canopy.tiles[tile.y]?.[tile.x] ?? -1) >= 0 || (brimDepth[tile.y]?.[tile.x] ?? 0) > 0;
    return planEscort(here, oakFrom, target, facing, blocked, tall);
  }

  /** What nobody on an escort walks into: anything solid, the player, and a doorway. */
  private escortBlocks(): (tile: GridPosition) => boolean {
    const here = { ...this.currentTile };
    return (tile) => this.isBlocked(tile) || sameTile(tile, here) || doorAt(tile) !== undefined;
  }

  /**
   * Where Oak waits off the player's way in to the spot, when his place in the
   * line is on it (`oakStandsAside`): their way worked out as if he were not
   * there, since he is the one who moves.
   */
  private oakStandsAsideFor(plan: EscortPlan, oak?: ScriptedWalker): ReturnType<typeof oakStandsAside> {
    const { canopy, brimDepth } = this.place.layers;
    const tall = (tile: GridPosition): boolean =>
      (canopy.tiles[tile.y]?.[tile.x] ?? -1) >= 0 || (brimDepth[tile.y]?.[tile.x] ?? 0) > 0;
    const blocked = (tile: GridPosition): boolean => (this.isBlocked(tile) && !(oak?.holds(tile) ?? false)) || doorAt(tile) !== undefined;
    return oakStandsAside(plan, this.currentTile, blocked, tall, this.facing);
  }

  /**
   * Where Oak stands to set off with the player: the tile ahead of them, else
   * at their side - or at their side first, out of the way they are going,
   * when they are to go first (`walkToJoy`).
   */
  private besideThePlayer(aside = false, taken: readonly GridPosition[] = []): GridPosition | undefined {
    const blocked = this.escortBlocks();
    const across: readonly Direction[] = this.facing === 'up' || this.facing === 'down' ? ['left', 'right'] : ['up', 'down'];
    return (aside ? [...across, this.facing] : [this.facing, 'left', 'right'])
      .map((direction) => nextTileFromDirection(this.currentTile, direction as Direction))
      .find((tile) => !blocked(tile) && !(this.partner?.standsOn(tile) ?? false) && !taken.some((each) => sameTile(each, tile)));
  }

  /**
   * Somebody walked home through a door, fading as they go in: round the player,
   * and the tile they are stepping to, and waiting on nobody any more. Oak, let
   * go of on his short walk, stayed as patient as he leads: he said "Off you
   * go, then!" and stood against the player until they moved (22 Dec 2026).
   */
  private walkThroughDoor(walker: ScriptedWalker, doorId: string, then?: () => void): void {
    walker.patient = false;
    const players = [this.currentTile, ...(this.targetTile ? [this.targetTile] : [])];
    const door = doorNamed(doorId);
    const doorway = door
      ? [...door.tiles].sort((a, b) => Math.abs(a.x - walker.tile.x) + Math.abs(a.y - walker.tile.y) - (Math.abs(b.x - walker.tile.x) + Math.abs(b.y - walker.tile.y)))[0]
      : undefined;
    const path = doorway
      ? straightestPath(walker.tile, walker.facing, doorway, (tile) => this.isBlocked(tile) || players.some((at) => sameTile(at, tile)))
      : null;
    walker.walk(path ?? [walker.tile], () => walker.fadeOut(then));
  }

  /**
   * The people a script is walking (`ScriptedWalker`), a frame of their walks:
   * before the player's own, so a player stepping behind one sees where they
   * have got to this frame. Nobody walks into anybody.
   */
  private updateWalkers(deltaMs: number): void {
    if (this.walkers.length === 0) {
      return;
    }
    const taken = (tile: GridPosition): boolean =>
      this.isBlocked(tile) || sameTile(tile, this.currentTile) || (this.targetTile !== null && sameTile(tile, this.targetTile));
    for (const walker of this.walkers) {
      const kept = this.oakGoingHome?.oak === walker ? this.oakGoingHome.mission.shore : null;
      walker.update(deltaMs, kept ? (tile) => !sameTile(tile, kept) && taken(tile) : taken);
    }
    this.walkers = this.walkers.filter((walker) => !walker.gone);
  }

  /** A tile of the rail beside the player that BLUE can climb out on to, nearest first: not Oak's, nor their partner's. */
  private railBesideThePlayer(): GridPosition | null {
    const partner = this.partner?.standingTile() ?? null;
    for (const across of [1, -1, 2, -2, 3, -3]) {
      const tile = { x: this.currentTile.x + across, y: this.currentTile.y };
      const taken = sameTile(tile, OAK_AT_THE_RAIL) || (partner !== null && sameTile(tile, partner));
      if (isAtRim(tile) && !taken && !this.isBlocked(tile)) {
        return tile;
      }
    }
    return null;
  }

  /** The crowd takes the raid that has just come home, with the view gone round to look at them. */
  private crowdHeardFrom(mood: CrowdMood | undefined): void {
    if (!mood || !this.arena) {
      return;
    }
    this.lastCrowdMood = mood;
    this.arena.crowdReacts(mood, this.figureMiddle());
    // Heard every time; only a raid the house really has an opinion of takes the view.
    this.crowdLookMs = this.still || !crowdTakesTheView(mood) ? 0 : CROWD_LOOK_MS;
  }

  private figureMiddle(): { readonly x: number; readonly y: number } {
    return {
      x: this.player.x + TILE_SIZE / 2,
      y: this.player.y - PLAYER_SPRITE_Y_OFFSET + TILE_SIZE / 2,
    };
  }

  /** Far enough towards the nearest seats to see them, and not so far as to lose the player. */
  private halfwayToTheStands(middle: { readonly x: number; readonly y: number }): { readonly x: number; readonly y: number } {
    const stands = standsBehind(middle);
    const y = middle.y + (stands.y - middle.y) * CROWD_LOOK_SHARE;
    return {
      x: middle.x + (stands.x - middle.x) * CROWD_LOOK_SHARE,
      y: this.crowdLookMs > 0 ? Math.min(y, this.cameras.main.getBounds().bottom - this.scale.height / 2 - CROWD_LOOK_STOPS_SHORT) : y,
    };
  }

  private canTossACoin(): boolean {
    return this.savedGame.stash.itemCount(TRADER_CURRENCY_ITEM_ID) >= COIN_PRICE;
  }

  // -- bouts for show -----------------------------------------------------------

  private rivalNow(): OrdinaryHunterRival {
    return rivalUp(this.savedGame.raidProgress.bouts, raidsDeployed(this.savedGame.raidProgress));
  }

  /** Whoever is due stands on the far floor; handed one, it is whoever the player has just fought. */
  private standTheRival(who?: OrdinaryHunterRival): void {
    this.rivalFigure?.destroy();
    this.rivalFigure = null;
    this.rivalHere = null;
    this.rivalAt = RIVAL_TILE;
    if (!this.arena || this.visit) {
      return;
    }
    const rival = who ?? this.rivalNow();
    const appearance = getWorldCharacterAppearance('npc', rival.design);
    const at = RIVAL_TILE;
    this.rivalHere = rival;
    this.rivalAt = at;
    this.rivalFigure = this.add
      .sprite(at.x * TILE_SIZE, at.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET, appearance.textureKey, worldCharacterIdleFrame(appearance, 'down'))
      .setOrigin(0, 0)
      .setTint(appearance.tint ?? NO_TINT)
      .setDepth(atRow(FIGURE_BAND, at.y));
    this.standTheLeaders();
  }

  /**
   * The gym leaders this save has met, each on their own tile of the far floor,
   * there to spar with their real gym team (`base/gymPractice.ts`).
   */
  private standTheLeaders(): void {
    this.leaderFigures.forEach((figure) => figure.destroy());
    this.leaderFigures = [];
    this.leadersHere = [];
    if (!this.arena || this.visit) {
      return;
    }
    this.leadersHere = practiceLeaders(this.savedGame.raidProgress);
    this.leaderFigures = this.leadersHere.map(({ gym, tile }) => {
      const appearance = getWorldCharacterAppearance('npc', gym.design);
      return this.add
        .sprite(tile.x * TILE_SIZE, tile.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET, appearance.textureKey, worldCharacterIdleFrame(appearance, 'down'))
        .setOrigin(0, 0)
        .setTint(appearance.tint ?? NO_TINT)
        .setDepth(atRow(FIGURE_BAND, tile.y));
    });
  }

  /** Whether today's rival stands on a tile. */
  private rivalOn(tile: GridPosition): boolean {
    // A scene a test builds without `create` has stood nobody up.
    return Boolean(this.rivalHere) && sameTile(this.rivalAt, tile);
  }

  /** The leader waiting on a tile, if one is. */
  private leaderOn(tile: GridPosition): PracticeLeader | undefined {
    // A scene a test builds without `create` has stood nobody up.
    return this.leadersHere?.find((leader) => sameTile(leader.tile, tile));
  }

  /** A leader on the far floor: their offer, the question, and the sand. */
  private speakToLeader(gym: ValeGym): void {
    const kit = this.kit;
    const at = this.leadersHere.find((leader) => leader.gym.bossId === gym.bossId)?.tile ?? this.rivalAt;
    if (!kit) {
      return;
    }
    this.standStill();
    if (kit.flow.party.length === 0) {
      this.say([nobodyToSparLine(gym.leader.toUpperCase(), kit.flow.everyoneFainted)], [at]);
      return;
    }
    this.say([gym.practice.offer], [at], () =>
      this.askInBox(PRACTICE_QUESTION, (yes) => {
        if (yes) {
          this.startPractice(gym);
        }
      }),
    );
  }

  /** On to the sand against a leader's real gym team, on copies of the bench, writing nothing. */
  private startPractice(gym: ValeGym): void {
    const kit = this.kit;
    const trainer = practiceTrainer(gym.bossId);
    if (!kit || !trainer) {
      return;
    }
    const party = boutParty(kit.flow.party.map((stored) => stored.pokemon));
    const data: BattleSceneData = {
      party: new PokemonParty(party),
      bag: boutBag(kit.flow.packedContents),
      trainer,
      hunterBattle: true,
      exhibition: { at: { ...this.currentTile }, facing: this.facing, practice: gym.bossId },
    };
    flowAcrossABout = kit.flow;
    this.leaving = true;
    audioManager.play('battleStart');
    this.cameras.main.fadeOut(220, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('battle', data));
  }

  /** Back from a practice: the crowd, and what the leader makes of it. Nothing is written. */
  private tellThePractice(practice: NonNullable<BaseSceneData['practice']>): void {
    const gym = gymOf(practice.leader);
    if (!this.arena || !gym) {
      return;
    }
    this.arena.crowdReacts(practice.won ? 'cheer' : 'clap', this.figureMiddle());
    const at = this.leadersHere.find((leader) => leader.gym.bossId === gym.bossId)?.tile ?? this.rivalAt;
    this.say([practice.won ? gym.practice.won : gym.practice.lost], [at]);
  }

  private hangTheBanner(): void {
    const ladders = this.savedGame.raidProgress.bouts?.ladders ?? 0;
    if (this.arena && ladders > 0) {
      this.arena.hangPlayerBanner(ladders, houseName() ?? 'CHAMPION');
    }
  }

  /** Back from a bout: the crowd, the board, what the rival makes of it, and then whoever is next. */
  private tellTheBout(bout: NonNullable<BaseSceneData['bout']>, went: { readonly record: BoutRecord; readonly ladderDone: boolean } | null): void {
    if (!this.arena) {
      return;
    }
    const rival = hunterRival(bout.rival);
    this.arena.crowdReacts(bout.won ? (went?.ladderDone ? 'roar' : 'cheer') : 'clap', this.figureMiddle());
    if (went) {
      this.hallSign ??= new PlaceNameSign(this);
      this.hallSign.show(ladderLine(went.record, went.ladderDone, bout.won));
    }
    this.say([bout.won ? rival.hall.sulk : rival.hall.gloat], [this.rivalAt], () => this.standTheRival());
  }

  /** The rival on the far floor: what they make of the last raid, and the question. */
  private speakToRival(): void {
    const kit = this.kit;
    const rival = this.rivalHere;
    if (!kit || !rival) {
      return;
    }
    this.standStill();
    if (kit.flow.party.length === 0) {
      this.say([nobodyToSparLine(rival.name, kit.flow.everyoneFainted)], [this.rivalAt]);
      return;
    }
    const lastRaid = this.savedGame.raidProgress.raidMemory?.marks.at(-1)?.kind;
    this.say([rivalGreeting(rival, lastRaid), rival.hall.offer], [this.rivalAt], () =>
      this.askInBox(BOUT_QUESTION, (yes) => {
        if (yes) {
          this.startBout(rival);
          return;
        }
        this.say([rival.hall.later], [this.rivalAt]);
      }),
    );
  }

  /**
   * Writes a bout about to start as under way (`arena/boutUnderWay.ts`) and
   * keeps its pulse, so a reload mid-bout is a loss rather than nothing and a
   * bout in another tab is left alone. The id, or undefined if it could not
   * be written - then the bout is fought unmarked, as before.
   */
  private markBout(bout: (id: string) => BoutUnderWay): string | undefined {
    const id = newBoutId();
    if (!this.saveManager.startBout(bout(id))) {
      return undefined;
    }
    boutHeartbeat.start(id, () => new SaveManager().boutUnderWayId() === id);
    return id;
  }

  /** On to the sand, on copies of the bench, with nothing riding on it. */
  private startBout(rival: OrdinaryHunterRival): void {
    const kit = this.kit;
    if (!kit) {
      return;
    }
    const party = boutParty(kit.flow.party.map((stored) => stored.pokemon));
    const boutId = this.markBout((id) => ({ id, kind: 'hall', rival: rival.id }));
    const stake = hallYieldStake(this.freshGame().raidProgress.bouts);
    const data: BattleSceneData = {
      party: new PokemonParty(party),
      bag: boutBag(kit.flow.packedContents),
      trainer: boutTrainer(rival, party),
      hunterBattle: true,
      exhibition: { rival: rival.id, at: { ...this.currentTile }, facing: this.facing, ...(boutId ? { boutId } : {}), ...(stake ? { stake } : {}) },
    };
    // What has been got ready is the same when the player comes back: nothing was spent.
    flowAcrossABout = kit.flow;
    this.leaving = true;
    audioManager.play('battleStart');
    this.cameras.main.fadeOut(220, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('battle', data));
  }

  /** A coin over the rail, and now and then, a long way on, something comes back. */
  private tossACoin(): void {
    if (!isAtRim(this.currentTile) || this.pitCoinMs > 0 || this.visit) {
      return;
    }
    const before = giftWaiting(this.savedGame.raidProgress.pit);
    const game = this.saveManager.tossCoin();
    if (!game) {
      return;
    }
    this.savedGame = game;
    this.pitCoinMs = COIN_EVERY_MS;
    this.learnKey('coin');
    this.arena?.tossCoin(this.figureMiddle(), game.raidProgress.pit?.fed ?? 0);
    if (!before && giftWaiting(game.raidProgress.pit)) {
      this.pitGiftDueMs = COIN_PLINK_MS + PIT_GIFT_WAIT_MS;
    }
    this.showMoment();
  }

  /** The thing that has come back, on its way up or lying by the runner, and picking it up. */
  private watchThePitGift(deltaMs: number): void {
    this.pitCoinMs = Math.max(0, this.pitCoinMs - deltaMs);
    if (this.pitGiftDueMs > 0) {
      this.pitGiftDueMs -= deltaMs;
      if (this.pitGiftDueMs <= 0) {
        this.sendThePitGift();
      }
      return;
    }
    const flight = this.pitGiftFlight;
    if (flight && this.pitGiftImage) {
      flight.ms += deltaMs;
      const at = giftAt(flight.ms);
      this.pitGiftImage.setPosition(at.x, at.y);
      if (flight.ms >= GIFT_FLIGHT_MS) {
        this.pitGiftFlight = null;
        this.pitGiftImage.setDepth(atRow(FIGURE_BAND, PIT_GIFT_TILE.y) - 0.001);
        audioManager.play('landThud');
      }
      return;
    }
    if (
      this.pitGiftImage &&
      !this.targetTile &&
      !this.dialogBox.visible &&
      this.currentTile.x === PIT_GIFT_TILE.x &&
      this.currentTile.y === PIT_GIFT_TILE.y
    ) {
      const taken = this.saveManager.takePitGift();
      this.pitGiftImage.destroy();
      this.pitGiftImage = null;
      if (taken) {
        this.savedGame = taken.game;
        audioManager.play('confirm');
        this.say(giftLines(taken.gift), []);
      }
    }
  }

  /** A gift's picture: what it is, or a bundle if it is something to wear. */
  private pitGiftPicture(gift: PitGift): Phaser.GameObjects.Image {
    return this.add.image(0, 0, iconTextureKey(gift.kind === 'item' ? itemIconName(gift.id) : WORLD_ICONS.supplyCrate));
  }

  /** Up out of the pit and over to the floor by the runner. Somebody who asked for less movement finds it there. */
  private sendThePitGift(): void {
    const gift = giftWaiting(this.savedGame.raidProgress.pit);
    if (!gift || this.pitGiftImage) {
      return;
    }
    audioManager.play('pitGives');
    this.pitGiftImage = this.pitGiftPicture(gift).setDepth(CANOPY_BAND + 0.02);
    const start = giftAt(this.still ? GIFT_FLIGHT_MS : 0);
    this.pitGiftImage.setPosition(start.x, start.y);
    if (this.still) {
      this.pitGiftImage.setDepth(atRow(FIGURE_BAND, PIT_GIFT_TILE.y) - 0.001);
    } else {
      this.pitGiftFlight = { ms: 0 };
    }
    this.hallSign ??= new PlaceNameSign(this);
    this.hallSign.show('SOMETHING CAME UP OUT OF THE PIT');
  }

  /** Whatever came back and has not been picked up is still lying there, on any visit. */
  private layThePitGift(): void {
    const gift = giftWaiting(this.savedGame.raidProgress.pit);
    if (gift && this.arena) {
      const at = giftAt(GIFT_FLIGHT_MS);
      this.pitGiftImage = this.pitGiftPicture(gift).setPosition(at.x, at.y).setDepth(atRow(FIGURE_BAND, PIT_GIFT_TILE.y) - 0.001);
    }
  }

  /** Whether the tile faced is the hall's outer wall, with the stands behind it. */
  private facesTheStands(facing: GridPosition): boolean {
    if (!this.arena || this.visit) {
      return false;
    }
    return isOuterWall(facing) && !this.thingFaced(facing);
  }

  /** A hand up to the stands, and whoever is nearest waves back. */
  private waveAtTheStands(): void {
    this.ownWave?.bubble.destroy();
    this.ownWave = { bubble: drawEmoteBubble(this, 'wave'), ms: 0 };
    this.placeOwnWave();
    audioManager.play('harbourWave');
    this.arena?.crowdWaves(this.figureMiddle());
    audioManager.play('crowdCheer');
  }

  /** Round the ring and back to where they started: the house gets up, and the board says how long it took. */
  private tellTheLap(middle: { readonly x: number; readonly y: number }): void {
    const lapMs = this.arena?.lap.lapMs ?? null;
    if (lapMs === null) {
      return;
    }
    const honour = this.lastCrowdMood === 'roar' || this.lastCrowdMood === 'cheer';
    const best = bestLapMs === null || lapMs < bestLapMs;
    bestLapMs = best ? lapMs : bestLapMs;
    this.lastCrowdMood = null;
    this.arena?.crowdCheersLap(middle, honour);
    this.hallSign ??= new PlaceNameSign(this);
    this.hallSign.show(lapLine(lapMs, honour, best));
  }

  private advanceFogLift(deltaMs: number): 'interact' | 'other' | null {
    const lift = this.fogLift;
    if (!lift) {
      return null;
    }
    const before = lift.elapsedMs;
    lift.elapsedMs += deltaMs;
    lift.heldMs += deltaMs;
    if (before <= 0 && lift.elapsedMs > 0) {
      // One board at a time: whatever the crowd was shown has had its moment.
      this.hallSign?.destroy();
      this.hallSign = null;
      if (lift.line !== null) {
        lift.sign.show(lift.line);
      }
      // What waits in the ground that opens comes out from under the cloud on its own spot.
      if (lift.waiting) {
        this.portal?.pinAt(lift.waiting.floorPixel, lift.waiting.texture);
      }
      // The portal's cloud draws breath as it starts to roll back off the vale.
      if (lift.opening) {
        audioManager.play('cloudBreath');
      }
    }
    lift.sign.update(deltaMs);
    const due = Math.min(lift.of, Math.max(0, Math.floor((lift.elapsedMs - FOG_APPROACH_MS) / lift.stepMs)));
    while (lift.steps < due) {
      lift.steps += 1;
      const lifted = this.arena?.thinTheFog(lift.of) ?? null;
      // The vale's cloud rolls back with no glint: the lighter vale coming out from under it is the show.
      this.portal?.refreshFloor(!lift.opening, lifted);
      // Off the last of it, the vale rings and the house is on its feet.
      if (lift.opening && lift.steps === lift.of) {
        audioManager.play('cloudFlash');
        this.arena?.crowdReacts('roar', this.figureMiddle());
      }
    }
    // The key that left the result screen is still on its way up as this starts,
    // and is not a request to skip what it has just opened on.
    const listening = lift.heldMs > this.homecomingListensAfterMs;
    const cut = !listening ? null : this.isInteractionPressed() ? 'interact' : this.anyKeyPressed() ? 'other' : null;
    if (lift.elapsedMs >= lift.ms || cut) {
      // Cut short, the rest of the cloud goes at once, off the portal's floor as well as the pit's.
      const rest = this.arena?.liftTheRest() ?? null;
      if (rest) {
        this.portal?.refreshFloor(false, rest);
      }
      lift.sign.destroy();
      if (lift.waiting) {
        this.portal?.pinAt(null);
      }
      this.fogLift = null;
      this.crowdLookMs = 0;
    }
    return cut;
  }

  // -- walking the hall with the pointer ---------------------------------------

  /** What a pointer is over in the hall: a station, the gate, the light of a way in, or the pit. */
  private hallThingAt(
    pointer: Phaser.Input.Pointer,
  ): { readonly station?: ArenaStationId; readonly telescope?: boolean; readonly landing?: RimLanding; readonly rail?: 'gate' | 'any' } | null {
    const arena = this.arena;
    if (!arena) {
      return null;
    }
    const tile = { x: Math.floor(pointer.worldX / TILE_SIZE), y: Math.floor(pointer.worldY / TILE_SIZE) };
    const station = arenaStationAt(tile) ?? arenaStationAt({ x: tile.x, y: tile.y + 1 });
    if (station) {
      return { station: station.id };
    }
    // Its tube and its plate as well as the tile it stands on: it is a big thing to miss.
    if (this.telescopeUnder(pointer)) {
      return { telescope: true };
    }
    // Whoever stands in it is asked before it is.
    if (onTheGate(pointer.worldX, pointer.worldY) && !this.answersAPointer(tile)) {
      return { rail: 'gate' };
    }
    // Everything past the fence is the pit.
    if (this.collision[tile.y]?.[tile.x] !== true || !insideThePit(pointer.worldX, pointer.worldY)) {
      return null;
    }
    const near = arena.share.landings
      .map((landing) => {
        const point = arena.pointOfLanding(landing);
        return { landing, away: Math.hypot(point.x - pointer.worldX, point.y - pointer.worldY) };
      })
      .sort((a, b) => a.away - b.away)[0];
    // Only a finger on its light asks for a way in: any tap in the pit was once for the nearest one, however
    // far off, and a tap on the gate from the door walked off round the hall (a phone player, 22 Dec 2026).
    return near && near.away <= LIGHT_REACH ? { landing: near.landing } : { rail: 'any' };
  }

  /** The telescope a point of the hall is on, its tube and its plate as well as the tile it stands on. */
  private telescopeUnder(pointer: Phaser.Input.Pointer): (typeof ARENA_TELESCOPES)[number] | undefined {
    return ARENA_TELESCOPES.find((telescope) => {
      const left = Math.min(telescope.tile.x, telescope.stance.x) * TILE_SIZE - TILE_SIZE;
      const right = (Math.max(telescope.tile.x, telescope.stance.x) + 2) * TILE_SIZE;
      const bottom = (Math.max(telescope.tile.y, telescope.stance.y) + 1) * TILE_SIZE;
      return pointer.worldX >= left && pointer.worldX < right && pointer.worldY >= (telescope.tile.y - 2) * TILE_SIZE && pointer.worldY < bottom;
    });
  }

  private canTakeAPointer(): boolean {
    return (
      // A tap on a new game's first look only brings it to the rail.
      !this.opening &&
      !this.telescope &&
      !this.edge &&
      !this.arenaPanel &&
      !this.jump &&
      !this.homecomingHeld &&
      !this.somebodyIsDue &&
      !this.leaving &&
      !this.dialogBox.visible &&
      !this.boxQuestion &&
      !this.phrasePicker &&
      !this.plateLook
    );
  }

  /**
   * A click moves a box on as the key does, so nobody who got here is ever
   * stranded on a line. A question's answers take their own clicks.
   */
  private clickOnWords(pointer: Phaser.Input.Pointer, over: readonly Phaser.GameObjects.GameObject[]): void {
    this.boxClicked = this.dialogBox.visible && over.length === 0;
    if (this.dialogBox.visible || this.boxQuestion || this.phrasePicker) {
      this.spendTap(pointer);
    }
    if (this.opening) {
      this.opening.tapped = true;
    }
  }

  /** This tap went on what is being said or asked, and the rest of its run asks for nothing. */
  private spendTap({ x, y }: { readonly x: number; readonly y: number }): void {
    this.tapRun.spend({ x, y, atMs: this.time.now });
  }

  /**
   * The finger that answered a question or picked a phrase, which is gone by
   * the time the ground under it is asked: NOT NOW, tapped, walked the player
   * to where NOT NOW had been.
   */
  private spendAnsweringTap(): void {
    const pointer = this.input?.activePointer;
    if (pointer?.isDown) {
      this.spendTap(pointer);
    }
  }

  /** Whether this tap is only the rest of the run that read a box to its end (`TapRun`): not a walk, nor asking them again. */
  private stillTappingThrough(pointer: Phaser.Input.Pointer): boolean {
    return this.tapRun.goesOn({ x: pointer.x, y: pointer.y, atMs: this.time.now });
  }

  /**
   * A room answers a pointer as the hall does: a click on a bay, a thing on a
   * shelf, what is on the wall or the keeper walks up to it and asks, and a click
   * on the mat goes out. What the keepers used to deal over was a screen a
   * mouse could work, and the mouse must not lose it by the deal moving into the
   * room - Joy's heal and BILL'S PC included.
   */
  private listenForPointerInRoom(): void {
    const pressed = (pointer: Phaser.Input.Pointer): void => {
      if (this.canTakeAPointer() && !this.stillTappingThrough(pointer)) {
        this.pointInRoom(this.tileUnder(pointer), pointer.wasTouch === true || touchPlay());
      }
    };
    const moved = (pointer: Phaser.Input.Pointer): void => {
      const tile = this.tileUnder(pointer);
      this.game.canvas.style.cursor = this.canTakeAPointer() && this.answersAPointer(tile) ? 'pointer' : '';
      // Resting on a ball asks what is in it, and asking commits nothing.
      this.pointedBall = this.choosing ? ballAt(tile) : null;
    };
    this.input.on(Phaser.Input.Events.POINTER_DOWN, pressed);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, moved);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off(Phaser.Input.Events.POINTER_DOWN, pressed);
      this.input.off(Phaser.Input.Events.POINTER_MOVE, moved);
      this.game.canvas.style.cursor = '';
    });
  }

  /**
   * The yard answers a tap as the hall, the keepers' rooms and the raid do: a
   * tap on a person, a door, a sign or anything else SPACE answers walks up
   * beside it, turns to it and does what SPACE does there (the lead, 6 Dec
   * 2026: "same rule everywhere" - a phone player who learned to tap in the
   * hall tapped a keeper in the yard and nothing happened). Bare ground,
   * tapped by a finger, is walked to (`walkToGround`); a mouse on it does
   * nothing, as the keys walk.
   */
  private listenForPointerInYard(): void {
    const pressed = (pointer: Phaser.Input.Pointer): void => {
      if (this.canTakeAPointer() && !this.seaGlass && !this.stillTappingThrough(pointer)) {
        this.pointInYard(this.tileUnder(pointer), pointer.wasTouch === true || touchPlay());
      }
    };
    const moved = (pointer: Phaser.Input.Pointer): void => {
      this.game.canvas.style.cursor = this.canTakeAPointer() && !this.seaGlass && this.yardAnswersAPointer(this.tileUnder(pointer)) ? 'pointer' : '';
    };
    this.input.on(Phaser.Input.Events.POINTER_DOWN, pressed);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, moved);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off(Phaser.Input.Events.POINTER_DOWN, pressed);
      this.input.off(Phaser.Input.Events.POINTER_MOVE, moved);
      this.game.canvas.style.cursor = '';
    });
  }

  /** Whether SPACE, faced at this tile of the yard, would answer: the same things `tryInteract` asks after. */
  private yardAnswersAPointer(tile: GridPosition): boolean {
    if (this.underCloud(tile)) {
      return false;
    }
    return (
      doorAt(tile) !== undefined ||
      this.barePlateAt(tile) ||
      this.harbourLife?.at(tile) !== undefined ||
      this.otherPlayerAt(tile) ||
      sameTile(tile, DAY_CARE_KEEPER.position) ||
      (this.shoreKeeper !== null && sameTile(tile, this.shoreKeeper.mission.shore)) ||
      (this.beachBottle.length > 0 && sameTile(tile, BEACH_BOTTLE)) ||
      this.garden?.at(tile) !== undefined ||
      this.fixtures.some((standing) => sameTile(standing.at, tile)) ||
      COURSE_GATE_FRONT.some((each) => sameTile(each, tile)) ||
      sameTile(tile, COIN_TELESCOPE) ||
      this.posterAt(tile) !== undefined ||
      HARBOUR_LANDMARKS.some((each) => landmarkFaced(each, tile))
    );
  }

  private pointInYard(clicked: GridPosition, byTouch = false): void {
    // Their bare plate is pressed to put a name on it, and the door under it to go in.
    const house = this.namePlate?.doorway;
    if (house && this.plateIsBare() && (this.barePlateAt(clicked) || sameTile(clicked, house))) {
      const door = doorAt(clicked);
      this.walkThen([{ x: house.x, y: house.y + 1 }], null, () => {
        if (!this.onTheirDoorstep()) {
          return;
        }
        if (door) {
          this.enterRoom(door);
        } else {
          this.askOnThePlate(() => this.showMoment());
        }
      });
      return;
    }
    if (!this.yardAnswersAPointer(clicked)) {
      if (byTouch) {
        this.walkToGround(clicked);
      }
      return;
    }
    const fronts = (['up', 'down', 'left', 'right'] as const)
      .map((direction) => nextTileFromDirection(clicked, direction))
      .filter((tile) => !this.isBlocked(tile));
    this.walkThen(fronts, null, () => {
      if (Math.abs(clicked.x - this.currentTile.x) + Math.abs(clicked.y - this.currentTile.y) === 1) {
        this.facing = facingTowards(this.currentTile, clicked);
        this.player.setFrame(getIdleFrame(this.facing));
        this.tryInteract();
      }
    });
  }

  private tileUnder(pointer: Phaser.Input.Pointer): GridPosition {
    // Through the camera that draws the world: a pointer's own world point is
    // whichever camera Phaser asked last, and a room drawn twice over has two.
    const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    return { x: Math.floor(world.x / TILE_SIZE), y: Math.floor(world.y / TILE_SIZE) };
  }

  /** The ball a pointer is on at the rail, or else the one whose Pokemon it is on: each stands over its neighbours' balls, and those come first. */
  private ballUnder(pointer: Phaser.Input.Pointer): StarterSpeciesId | null {
    return ballAt(this.tileUnder(pointer)) ?? this.railPartners?.over(this.cameras.main.getWorldPoint(pointer.x, pointer.y)) ?? null;
  }

  /** Whether somebody or something on this tile of the room would answer SPACE, faced: the same things `tryInteract` asks after. */
  private roomAnswersAt(room: BaseRoom, tile: GridPosition): boolean {
    return (
      this.thingFaced(tile) !== undefined ||
      servesFrom(room, tile) ||
      this.rivalOn(tile) ||
      this.leaderOn(tile) !== undefined ||
      this.otherPlayerAt(tile)
    );
  }

  /**
   * The way out of the room drawn on this tile - its mat, the street past it, a
   * staircase or an arch cut in its wall - and what going out by it does, or null.
   */
  private wayOutAt(room: BaseRoom, tile: GridPosition): { readonly from: GridPosition; readonly go: () => void } | null {
    const { mat } = room;
    if (mat && ((Math.abs(tile.x - mat.x) <= 1 && tile.y === mat.y) || (!this.place.room?.pit && isInTheStreet(room, tile)))) {
      return { from: mat, go: () => this.leaveRoom(room) };
    }
    const stair = flightAt(room, tile) ?? stairAt(room, tile);
    return stair ? { from: stair.tile, go: () => this.climb(room, stair.to) } : null;
  }

  /** Whether a click on this tile would do anything but walk. */
  private answersAPointer(tile: GridPosition): boolean {
    const room = this.place.room?.room;
    return room !== undefined && (this.roomAnswersAt(room, tile) || this.wayOutAt(room, tile) !== null);
  }

  /**
   * Walks up to what was clicked and asks it, by the same key press a player
   * would make; a click on the way out goes out by it. Every room answers alike:
   * there was a list of the rooms that did, and a room nobody had added to it -
   * the player's own house - walked a finger up to THE CHEST and onto the mat and
   * stopped there, shut in (the new-phone testers, 22 Dec 2026).
   */
  private pointInRoom(clicked: GridPosition, byTouch = false): void {
    const room = this.place.room?.room;
    if (!room || !this.mayWalkOnATap()) {
      return;
    }
    if (!this.answersAPointer(clicked)) {
      if (byTouch) {
        this.walkToGround(clicked);
      }
      return;
    }
    const way = this.roomAnswersAt(room, clicked) ? null : this.wayOutAt(room, clicked);
    if (way) {
      this.walkThen([way.from], null, way.go);
      return;
    }
    // A keeper behind a counter is walked up to across it, as the key asks them.
    const answering =
      this.thingFaced(clicked)?.tiles ??
      (servesFrom(room, clicked) && room.keeper ? [room.keeper.position, ...room.counter] : [clicked]);
    const fronts = answering.flatMap((tile) =>
      (['up', 'down', 'left', 'right'] as const).map((direction) => nextTileFromDirection(tile, direction)),
    );
    this.walkThen(
      fronts.filter((tile) => !this.isBlocked(tile)),
      null,
      () => {
        const beside = answering.find((tile) => Math.abs(tile.x - this.currentTile.x) + Math.abs(tile.y - this.currentTile.y) === 1);
        if (beside) {
          this.facing = facingTowards(this.currentTile, beside);
          this.player.setFrame(getIdleFrame(this.facing));
          this.tryInteract();
        }
      },
    );
  }

  private hoverOverHall(pointer: Phaser.Input.Pointer): void {
    if (this.phrasePicker) {
      // The list's own rows say what the pointer may do.
      return;
    }
    if (this.choosing) {
      // While a new game chooses at the rail, the balls are all there is to
      // point at: resting on one asks what is in it, and asking commits nothing.
      const ball = this.ballUnder(pointer);
      this.pointedBall = ball;
      this.game.canvas.style.cursor = this.canTakeAPointer() && ball ? 'pointer' : '';
      return;
    }
    this.game.canvas.style.cursor =
      this.canTakeAPointer() && (this.hallThingAt(pointer) || this.answersAPointer(this.tileUnder(pointer))) ? 'pointer' : '';
  }

  /**
   * A click in the hall walks the player to what it was on, and opens it when
   * they get there: a station from its front, the gate from the head of the
   * runner, a way in's light from the nearest stretch of rim over it, and the
   * rest of the pit from the rail nearest the player. Whoever stands there, the
   * friend board and the mat answer as they do in any other room (`pointInRoom`).
   */
  private pointAtHall(pointer: Phaser.Input.Pointer, byTouch = false): void {
    if (this.jump?.breath) {
      this.jump.breath.cut = true;
      return;
    }
    // As a key does: done with the crowd, and whoever is waiting speaks.
    if (this.somebodyIsDue && !this.homecomingHeld) {
      this.crowdLookMs = 0;
      return;
    }
    if (!this.canTakeAPointer()) {
      return;
    }
    if (this.stillTappingThrough(pointer)) {
      return;
    }
    if (this.choosing) {
      // A click on a ball walks up to the floor in front of it and asks, by the
      // press a player would make; anywhere else, nothing.
      const ball = this.ballUnder(pointer) ?? (byTouch ? ballByAThumb(this.tileUnder(pointer)) : null);
      if (ball) {
        const { x, y } = ballTile(ball);
        this.walkThen([{ x, y: y + 1 }], 'up', () => this.askForBall(ball));
      }
      return;
    }
    const over = this.hallThingAt(pointer);
    if (over?.station) {
      const id = over.station;
      const tiles = this.place.room?.things.find((thing) => thing.opens === id)?.tiles ?? [];
      const fronts = tiles.map((tile) => ({ x: tile.x, y: tile.y + 1 }));
      this.walkThen(fronts, 'up', () => this.openHallPanel(id));
      return;
    }
    if (over?.telescope) {
      const telescope = this.telescopeUnder(pointer);
      if (telescope) {
        this.walkThen([telescope.stance], null, () => this.lookThroughTelescope());
      }
      return;
    }
    const arena = this.arena;
    if (over?.landing && arena) {
      const { landing } = over;
      const standing = rimTileOver(landing.id, arena.share, this.currentTile);
      if (standing) {
        this.walkThen([standing], null, () => {
          this.kit?.flow.chooseInsertion(landing.id as RunInsertionId);
          this.lookDown();
        });
      }
      return;
    }
    if (over?.rail && arena) {
      this.toTheRail(arena, over.rail === 'gate');
      return;
    }
    if (!over) {
      this.pointInRoom(this.tileUnder(pointer), byTouch);
    }
  }

  /** Up to the rail, or to the gate in it, and over the edge of it to look. */
  private toTheRail(arena: ArenaView, gate: boolean): void {
    const rail = isGateTile(this.currentTile) ? [this.currentTile] : gate ? ARENA_RIM.filter(beforeTheGate) : ARENA_RIM;
    this.walkThen(rail, null, () => {
      const below = beforeTheGate(this.currentTile) ? null : landingBelow(this.currentTile, arena.share);
      if (below) {
        this.kit?.flow.chooseInsertion(below.id as RunInsertionId);
      }
      this.lookDown();
    });
  }

  /**
   * Whether a finger on the ground may set the player walking: the pointer's
   * own rule, and nothing else on screen or under way that the walk would
   * walk out of - a build being placed, the house being decorated, a walk
   * Oak or Joy is leading, a line, a fish on.
   */
  private mayWalkOnATap(): boolean {
    return (
      this.canTakeAPointer() &&
      !this.choosing &&
      !this.decor &&
      !this.placing &&
      !this.seaGlass &&
      !this.sendOut &&
      !this.chartGoesUp?.shown.isGoingUp &&
      !this.cheer &&
      !this.bookcase &&
      !this.resting &&
      !this.namePrompt &&
      !this.knockPrompt &&
      !this.knockScreen &&
      !this.favoursScreen &&
      !this.fishing &&
      !this.rivalAtTheRail &&
      !this.cloudLook &&
      !this.escort &&
      !this.toJoysDoor &&
      !this.atJoysCounter &&
      !this.brocksShow &&
      // Looked along with the keys; a pointer resting on Bill's shelves holds nobody.
      this.inspecting?.by !== 'keys'
    );
  }

  /**
   * A finger on open ground in the harbour, a room or the hall: walk there the
   * shortest way round, or up beside it and facing it if it is solid, as the
   * raid does (`WorldScene.walkToTapped`). A ring lands where the walk is
   * going; a spot nobody can get to gets a red cross and the refusal.
   */
  private walkToGround(tile: GridPosition): void {
    if (!this.mayWalkOnATap()) {
      return;
    }
    // Mid-step, the walk is planned from where the step is going.
    const from = this.targetTile ?? this.currentTile;
    const walk = planGroundWalk(from, tile, this.bounds, (at) => this.isBlocked(at));
    this.walkMarker ??= new WalkMarker(this, this.still);
    if (!walk) {
      this.walkPlan = null;
      audioManager.play('denied');
      this.walkMarker.refuse(tile);
      return;
    }
    const marker = this.walkMarker;
    const plan = {
      steps: [...walk.steps],
      ground: true as const,
      then: () => {
        if (walk.facing) {
          this.facing = walk.facing;
          this.player.setFrame(getIdleFrame(walk.facing));
        }
        marker.arrive();
      },
    };
    this.walkPlan = plan;
    this.markedPlan = plan;
    marker.headFor(tile);
  }

  /** Plans the walk to the nearest of these tiles, then does this; the keys take over the moment one is pressed. */
  private walkThen(goals: readonly GridPosition[], facing: Direction | null, then: () => void, led = false): void {
    const key = (tile: GridPosition): string => `${tile.x},${tile.y}`;
    const wanted = new Set(goals.map(key));
    const came = new Map<string, { readonly from: GridPosition; readonly step: Direction } | null>([[key(this.currentTile), null]]);
    const queue: GridPosition[] = [this.currentTile];
    const directions: readonly Direction[] = ['up', 'down', 'left', 'right'];
    let reached: GridPosition | null = wanted.has(key(this.currentTile)) ? this.currentTile : null;
    while (queue.length > 0 && !reached) {
      const at = queue.shift()!;
      for (const step of directions) {
        const next = nextTileFromDirection(at, step);
        if (came.has(key(next)) || this.isBlocked(next)) {
          continue;
        }
        came.set(key(next), { from: at, step });
        if (wanted.has(key(next))) {
          reached = next;
          break;
        }
        queue.push(next);
      }
    }
    if (!reached) {
      audioManager.play('denied');
      return;
    }
    const steps: Direction[] = [];
    for (let link = came.get(key(reached)); link; link = came.get(key(link.from))) {
      steps.unshift(link.step);
    }
    this.walkPlan = {
      steps,
      then: () => {
        if (facing) {
          this.facing = facing;
          this.player.setFrame(getIdleFrame(facing));
        }
        then();
      },
      again: () => this.walkThen(goals, facing, then, led),
      ...(led ? { led } : {}),
    };
  }

  /** ESC calls off a walk the pointer asked for, and what it was on its way to open. The step under way finishes. One they are led on is not theirs to call off. */
  private dropWalkPlanOnBack(): void {
    if (this.walkPlan && !this.walkPlan.led && this.keyPresses.justPressed(this.controls.back)) {
      this.walkPlan = null;
    }
  }

  /**
   * The next step of a walk the pointer asked for, as the keys would have asked
   * for it; or the keys themselves, the moment one is held. Null when the walk
   * has just ended in opening something, which takes the frame.
   */
  private followWalkPlan(input: GridInputState): GridInputState | null {
    const plan = this.walkPlan;
    if (!plan) {
      return input;
    }
    if (!plan.led && (input.up || input.down || input.left || input.right)) {
      this.walkPlan = null;
      return input;
    }
    const step = plan.steps.shift();
    if (!step) {
      this.walkPlan = null;
      plan.then();
      return null;
    }
    // Somebody stepped into a finger's walk: it stops where it is.
    if (plan.ground && this.isBlocked(nextTileFromDirection(this.currentTile, step))) {
      this.walkPlan = null;
      return input;
    }
    // And a walk to a door or to somebody goes round them, from here: the step
    // was spent on walking into them, and all the rest of it came out a tile to
    // one side, with nothing in front of the player to open.
    if (plan.again && this.isBlocked(nextTileFromDirection(this.currentTile, step))) {
      this.walkPlan = null;
      plan.again();
      return this.followWalkPlan(input);
    }
    return { up: step === 'up', down: step === 'down', left: step === 'left', right: step === 'right' };
  }

  /**
   * A raid left unsettled because its pulse looked live may have been left by
   * a page that crashed. The browser is asked (`RaidHeartbeat.stillLiveElsewhere`),
   * and when that page is gone the base opens again where the player stands,
   * which settles the raid and says so - rather than leaving the pack's
   * contents in the vault to be spent until the pulse goes stale.
   */
  private settleOnceTheBrowserSays(): void {
    const raid = this.saveManager.load()?.raidInFlight;
    if (!raid) {
      return;
    }
    const visit = ++this.visits;
    void raidHeartbeat.stillLiveElsewhere(raid.id).then((live) => {
      if (live || visit !== this.visits || this.leaving || !this.sys.isActive()) {
        return;
      }
      const room = this.place?.room?.room.id;
      this.scene.restart(room ? { room, at: { ...this.currentTile }, facing: this.facing } : {});
    });
  }

  /**
   * Whether they have walked into the gate and stopped there, and the edge has
   * been stepped up to for it: the carpet runs out through the gate to the pit,
   * so standing at the end of it is looking down, with no key to be told of.
   * Walked through on the way to somewhere else, nothing happens.
   */
  private stoodInTheGate(deltaMs: number): boolean {
    if (this.inTheGateMs === null) {
      return false;
    }
    if (this.targetTile || this.walkPlan || !this.arena || this.choosing || this.handingOver || !isGateTile(this.currentTile)) {
      if (!isGateTile(this.targetTile ?? this.currentTile)) {
        this.inTheGateMs = null;
      }
      return false;
    }
    this.inTheGateMs += deltaMs;
    if (this.inTheGateMs < STANDS_MS) {
      return false;
    }
    // Once for each time they walk in: put away, it is not back until they have been out of the gate.
    this.inTheGateMs = null;
    this.lookDown();
    return true;
  }

  /**
   * Up to the edge, facing the pit: what the raid is and who goes, over the
   * player's shoulder, and the jump (`base/atTheEdge.ts`). What has to be asked
   * first is asked first: a move somebody could learn, and somebody at base who
   * has never been.
   */
  private lookDown(): void {
    const first = this.whoComesFirst();
    if (first) {
      this.theyComeAfterYou(first);
      return;
    }
    const fence = fenceBeside(this.currentTile);
    if (fence) {
      this.facing = facingTowards(this.currentTile, fence);
      this.player.setFrame(getIdleFrame(this.facing));
    }
    const kit = this.kit;
    if (!kit) {
      return;
    }
    const nobody = kit.flow.notReady;
    if (nobody !== undefined) {
      if (!kit.flow.everyoneFainted || !this.oakTakesTheFaintedToJoy()) {
        this.nobodyJumps(`${RIM_REFUSED_TITLE}: ${nobody}`);
      }
      return;
    }
    this.learnKey('rail');
    if (this.aMoveToLearn) {
      this.askTheMoves(() => this.lookDown());
      return;
    }
    // A Pokemon at base that has never raided, while the team has room: asked
    // once each (`hub/benchOffer.ts`).
    const offer = isFirstRaid(this.savedGame.raidProgress) ? undefined : benchOffer(this.savedGame.raidProgress, kit.flow.party, kit.game.stash.listPokemon());
    if (!offer) {
      this.edge = this.standAtTheEdge();
      return;
    }
    const ask = (): void => {
      // Asked as the kit would go over with the catch along: the locker fills
      // itself with Pokemon first, so its medicine may move to AT RISK, and
      // that is shown before YES rather than found on the wipe. On NOT NOW it
      // is as it would go over without them, and they are first on the plate they
      // are on either way: a full plate drew EEVEE as "+1" and the same whatever
      // the cursor was on, so nobody could see they would be SAFE (22 Dec 2026).
      const along = kit.flow.withPokemonToggled(offer.id, () => this.kitPicture(kit, offer.id));
      const without = this.kitPicture(kit, offer.id);
      this.askInBox(
        '',
        (yes) => {
          this.noteBenchAsked(offer.id);
          if (yes) {
            kit.flow.togglePokemon(offer.id);
            this.keepTheBench(kit.flow);
          }
          audioManager.play('select');
          this.edge = this.standAtTheEdge();
        },
        { options: benchOfferAnswers(offer), picture: [along, without] },
      );
    };
    // Oak's reason is for a lone Pokemon, said once; to a team it is only the question.
    if (kit.flow.party.length === 1) {
      this.sayFirstWords('benchCatch', [], ask);
    } else {
      ask();
    }
  }

  /** The view over their shoulder, from where they stand. */
  private standAtTheEdge(): AtTheEdge | null {
    const { kit, arena } = this;
    if (!kit || !arena) {
      return null;
    }
    this.walkPlan = null;
    this.standStill();
    // A ribbon still up from the rail has been read: this is what comes of it.
    this.missionStamp?.destroy();
    this.missionStamp = null;
    // The arrow still held from walking in is not a press on the view: it opened a row on.
    this.directionKeys().forEach((key) => this.keyPresses.justPressed(key));
    kit.game = this.savedGame;
    return new AtTheEdge({
      scene: this,
      kit,
      you: () => this.howTheyLook(),
      onTheCarpet: isGateTile(this.currentTile),
      get touch() {
        return touchPlay();
      },
      still: this.still,
      raids: raidsDeployed(this.savedGame.raidProgress),
      lay: (mapId) => arena.showMap(mapId, this.landingsOn(mapId)),
      floor: () => ({ mapId: arena.mapId, point: (tile) => arena.floorPixelOf(tile) }),
      floorPicture: () => arena.floorPicture(),
      jumps: () => this.openHallPanel('rim', true),
      stepsAway: () => this.stepBackFromTheEdge(),
      team: () => this.openTeam(),
      things: () => this.openThings(),
    });
  }

  private advanceEdge(edge: AtTheEdge, deltaMs: number): void {
    const { controls } = this;
    const pressed = (...keys: readonly Phaser.Input.Keyboard.Key[]): boolean => keys.some((key) => this.keyPresses.justPressed(key));
    if (edge.leaving) {
      edge.update(deltaMs, NO_EDGE_PRESSES);
    } else {
      // On the controls bar and never drawn: the view has its one button in it.
      this.showHint(EDGE_HINT, false);
      edge.update(deltaMs, {
        left: pressed(controls.left, controls.a),
        right: pressed(controls.right, controls.d),
        up: pressed(controls.up, controls.w),
        down: pressed(controls.down, controls.s),
        jump: this.isInteractionPressed(),
        back: pressed(controls.back),
        team: pressed(controls.team),
        things: pressed(controls.things),
      });
    }
    if (edge.left) {
      edge.destroy();
      if (this.edge === edge) {
        this.edge = null;
      }
    }
  }

  /** The player as they are drawn now, or in the texture given, and the row of their frame their head starts at. */
  private howTheyLook(texture = this.playerTexture): { readonly texture: string; readonly headTop: number } {
    return { texture, headTop: CHARACTER_HEAD_PIXEL_Y + lookHeadDrop(texture) };
  }

  /** Who comes home whatever happens, written down as BAG writes it. */
  private keepTheRescue(flow: DeploymentFlow): void {
    this.saveManager.recordContainerArrangements(flow.bagArrangement, flow.secureArrangement);
    this.saveManager.recordSecurePreference(flow.securePreference);
    this.savedGame = this.saveManager.load() ?? this.savedGame;
    this.furniture?.show(flow, partnerOf(this.savedGame.stash)?.id ?? null);
    this.sayStationNotes();
  }

  private pointAtTheEdge(pointer: Phaser.Input.Pointer): void {
    if (!this.arenaPanel && !this.leaving && !this.dialogBox.visible) {
      this.edge?.press(pointer.x, pointer.y);
    }
  }

  /** Not yet: out of the gate by the step that came into it, so walking up again is looking down again. */
  private stepBackFromTheEdge(): void {
    this.spentPresses.spendHeld(this.directionKeys());
    this.railTileRead = this.currentTile;
    if (isGateTile(this.currentTile)) {
      this.walkPlan = { steps: ['down'], then: () => undefined };
    }
  }

  /**
   * At the edge with nobody left standing, JOY told NOT NOW: Oak walks them to
   * her again, as he did the first time, and she asks again. The hall said
   * "Nobody can jump yet" and which way her door was: the one place on this road
   * where a no was said by nobody (playtest, 22 Dec 2026). From the rail when he
   * is there; his lab long awake, he comes in at the door after them. Says
   * whether he has.
   */
  private oakTakesTheFaintedToJoy(): boolean {
    const to = this.visit ? null : joyForTheFaintedPartner(this.savedGame, isPlaytestRun());
    if (to === null) {
      return false;
    }
    joyHasAsked = false;
    const beside = this.besideThePlayer(true);
    if (this.figures.has(OAK_DESIGN) || !beside) {
      this.oakTakesYouToJoy(to);
      return true;
    }
    this.walkPlan = null;
    this.stepCarryMs = null;
    this.standStill();
    this.escort = { phase: 'talking', pause: null, oak: null, spot: null, arrive: () => undefined, mission: BANK_MISSIONS[0], joy: null };
    // The view holds from the first word: easing on round, it slid the two of them under the box on a small phone.
    this.say([saidBy('OAK', COMES_AFTER_YOU)], [this.currentTile], () => {
      this.startle();
      const way = comesIntoSight(this.theirWay(ARENA_MAT, 'up', beside) ?? [beside], (tile) => this.onScreen(tile));
      const oak = ScriptedWalker.standing(this, OAK_DESIGN, way[0], facingToward(way[0], this.currentTile), ESCORT_RUN_MS);
      this.walkers.push(oak);
      this.turnToward(way[0]);
      oak.walk(way, () => {
        this.caughtUp();
        this.turnToward(oak.tile);
        oak.face(facingToward(oak.tile, this.currentTile));
        this.oakTakesYouToJoy(to, oak.tile);
      });
    });
    return true;
  }

  /** The hall says no to a jump, in the box, with the edge put away behind it. */
  private nobodyJumps(line: string): void {
    this.closeHallPanel(true);
    this.edge?.destroy();
    this.edge = null;
    audioManager.play('denied');
    this.say([line], [this.currentTile]);
  }

  /** Whether somebody at base has a move waiting to be learned that was not put off (`hub/pendingMoves.ts`). */
  private get aMoveToLearn(): boolean {
    const away = awayOnRaid(this.savedGame);
    const home = this.savedGame.stash.listPokemon().filter(({ id }) => !away.has(id));
    return nextPendingMoveOffer(home, raidsDeployed(this.savedGame.raidProgress)) !== undefined;
  }

  /** The moves somebody at base could learn, asked one at a time on the screen for it (`HubScene`), and then on. */
  private askTheMoves(then: () => void): void {
    const kit = this.kit;
    if (!kit || this.arenaPanel || this.leaving) {
      return;
    }
    this.walkPlan = null;
    this.standStill();
    this.arenaPanel = 'rim';
    this.scene.launch('hub', {
      view: 'rim',
      kit: {
        ...kit,
        close: () => {
          this.closeHallPanel(true);
          then();
        },
      },
      from: this.place.room?.room.id,
      movesOnly: true,
    } satisfies HubSceneData);
  }

  /**
   * The view in close on the PIDGEY as it goes and comes back, and on JOY while she
   * says who she is (`base/closeUp.ts`), and back out as MISSION 2 comes down. What
   * is fixed to the screen is drawn at its own size all the while (`ScreenCamera`).
   * Gone over the edge in the middle of it, the edge has the camera.
   */
  private comeInClose(deltaMs: number): void {
    if (this.pidgeyOut) {
      this.closeUpOn = this.pidgeyOut.watched();
    }
    if (!this.closeUp && !this.closeUpOn) {
      return;
    }
    const camera = this.cameras.main;
    this.closeUp = this.edge || this.jump || this.leaving ? null : closeUpFrame(this.closeUp, this.closeUpOn, deltaMs);
    if (!this.closeUp) {
      this.closeUpOn = null;
      if (!this.edge?.goingIn) {
        camera.setZoom(1);
      }
      this.screenCamera.fit(1);
      return;
    }
    const { zoom, middle } = closeUpView(this.closeUp, { x: camera.scrollX + camera.width / 2, y: camera.scrollY + camera.height / 2 }, closestZoom(this.scale));
    camera.setZoom(zoom);
    camera.setScroll(middle.x - camera.width / 2, middle.y - camera.height / 2);
    this.screenCamera.fit(zoom);
  }

  /**
   * The hall's view goes in behind them on the way to being over their shoulder:
   * closer, and square on to them.
   */
  private goInBehindThem(): void {
    const camera = this.cameras.main;
    const going = this.edge?.goingIn ?? null;
    if (!going) {
      if (camera.zoom !== 1 && (!this.edge || this.edge.covers)) {
        camera.setZoom(1);
      }
      return;
    }
    const middle = { x: camera.scrollX + camera.width / 2, y: camera.scrollY + camera.height / 2 };
    const back = { x: this.player.x + TILE_SIZE / 2, y: this.player.y + CHARACTER_HEAD_PIXEL_Y - 12 };
    camera.setZoom(going.zoom);
    camera.setScroll(
      middle.x + (back.x - middle.x) * going.round - camera.width / 2,
      middle.y + (back.y - middle.y) * going.round - camera.height / 2,
    );
  }

  /**
   * What stands up out of the cloud's spill in the yard as it is built
   * (`standingArt`): the detail layer's art on solid tiles, read off the
   * sheets' own pixels a tile at a time, and a word for the town it is.
   */
  private standingInTheSpill(map: Phaser.Tilemaps.Tilemap): StandingInTheSpill {
    const { detail } = this.place.layers;
    const collision = this.place.collision;
    let hash = 0x811c9dc5;
    detail.tiles.forEach((row, ty) =>
      row.forEach((index, tx) => {
        if (index < 0 || collision[ty]?.[tx] !== true) return;
        for (const part of [ty * this.place.width + tx, index, detail.flips[ty]?.[tx] ? 1 : 0]) {
          hash = Math.imul(hash ^ part, 0x01000193) >>> 0;
        }
      }),
    );
    const masks = new Map<number, Uint8ClampedArray | null>();
    const mask = (index: number): Uint8ClampedArray | null => {
      if (masks.has(index)) return masks.get(index) ?? null;
      const tileset = map.tilesets.find((each) => each.containsTileIndex(index));
      const at = tileset?.getTileTextureCoordinates(index) as { x: number; y: number } | null | undefined;
      const source = tileset?.image?.getSourceImage() as CanvasImageSource | undefined;
      let pixels: Uint8ClampedArray | null = null;
      if (at && source) {
        const canvas = document.createElement('canvas');
        canvas.width = TILE_SIZE;
        canvas.height = TILE_SIZE;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (context) {
          context.drawImage(source, at.x, at.y, TILE_SIZE, TILE_SIZE, 0, 0, TILE_SIZE, TILE_SIZE);
          pixels = context.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;
        }
      }
      masks.set(index, pixels);
      return pixels;
    };
    return {
      key: hash.toString(36),
      at: standingArt(
        detail,
        collision,
        (index, x, y) => (mask(index)?.[(y * TILE_SIZE + x) * 4 + 3] ?? 0) > 0,
        getBaseMapFor(this.savedGame.raidProgress).planted.map((thing) => ({
          x: thing.x,
          y: thing.y,
          width: BASE_TILESET.props[thing.name].width,
          height: BASE_TILESET.props[thing.name].height,
        })),
      ),
    };
  }

  /** Lays the map's tile layers, and hands back the detail layer landmarks are drawn on. */
  private drawMap(): Phaser.Tilemaps.TilemapLayer | null {
    this.tilemap?.destroy();
    this.animatedTiles = [];
    const map = this.make.tilemap({
      width: this.place.width,
      height: this.place.height,
      tileWidth: TILE_SIZE,
      tileHeight: TILE_SIZE,
    });
    const sheets = this.place.sources.map((source) => {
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
    const { ground, overlay, detail, canopy, brim } = this.place.layers;
    for (const [name, layer, depth] of [
      ['base-ground', ground, atRow(TERRAIN_DEPTH, 0)],
      ['base-overlay', overlay, atRow(TERRAIN_DEPTH, 1)],
      ['base-detail', detail, atRow(TERRAIN_DEPTH, 2)],
      ['base-canopy', canopy, CANOPY_BAND],
      ['base-brim', brim, CANOPY_BAND],
    ] as const) {
      this.createTileLayer(map, sheets, name, layer, depth);
    }
    this.tilemap = map;
    return map.getLayer('base-detail')?.tilemapLayer ?? null;
  }

  /** The street outside a room's own door, past its front wall and its sides (`base/streetOutside.ts`). */
  private openTheFront(game: RestoredGame): void {
    const built = this.place.room;
    const under = built && !built.pit ? streetUnder(built.room, roomNamed) : null;
    this.street = undefined;
    if (!built || !under) {
      return;
    }
    // Painted once the camera knows how much of it can be seen (`configureCamera`).
    const street = new StreetOutsideView(this, {
      room: built,
      under,
      harbour: { ...getBaseMapFor(game.raidProgress), sources: BASE_TILESET.sources },
      cloudOver: (area) => paintCloudLying(cloudBanksLifted(game.raidProgress), area),
      wash: harbourWash(new Date()),
    });
    this.street = street;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => street.destroy());
  }

  /** A panel covers this much of the right of the game, and the camera leans out from under it. */
  private coverTheView(gamePixels: number): void {
    this.panelLean.setCover(gamePixels);
    if (gamePixels > 0) {
      this.street?.leanOut();
    }
  }

  /**
   * The player's furniture, in the player's own house: each piece the way it
   * is turned, a rug over the floor and everything else sorted in among the
   * figures (`base/furnitureArt.ts`).
   */
  private drawFurniture(): void {
    this.furnitureImages.forEach((image) => image.destroy());
    this.furnitureImages = [];
    this.chestImage = null;
    const placed = this.place.room?.home?.placed ?? [];
    for (const piece of placed) {
      const image = furnitureImage(this, piece.definition.facings[piece.facing], piece.x, piece.y).setDepth(
        furnitureDepth(piece, placed),
      );
      if (piece.definition.opens === 'chest') {
        this.chestImage = image;
      }
      this.furnitureImages.push(image);
    }
  }

  private createTileLayer(
    map: Phaser.Tilemaps.Tilemap,
    sheets: Phaser.Tilemaps.Tileset[],
    name: string,
    layer: TileLayer,
    depth: number,
  ): void {
    const created = map.createBlankLayer(name, sheets);
    if (!created) {
      throw new Error(`Tilemap layer '${name}' failed to initialize.`);
    }
    created.putTilesAt(
      layer.tiles.map((row) => [...row]),
      0,
      0,
    );
    created.setDepth(depth);
    created.forEachTile((tile) => {
      const tint = layer.tints[tile.y]?.[tile.x] ?? -1;
      if (tint >= 0) {
        tile.tint = tint;
      }
      if (layer.flips[tile.y]?.[tile.x]) {
        tile.flipX = true;
      }
      if (TILE_ANIMATIONS_BY_TILE.has(tile.index)) {
        this.animatedTiles.push({ tile, still: tile.index });
      }
    });
  }

  /**
   * Whether a rod reaches `tile`: open sea in front of the player outdoors -
   * never a boat or a hull on it - with the angler's rod lent or one of the
   * player's own in the vault.
   */
  private canFishAt(tile: GridPosition): boolean {
    return this.fishable?.[tile.y]?.[tile.x] === true && (harbourRodLent || this.hasHarbourRod());
  }

  /** A rod of the player's own, or the angler's tally showing he has lent his. */
  private hasHarbourRod(): boolean {
    return (
      (this.savedGame.raidProgress.harbourCatches?.length ?? 0) > 0 ||
      bestRod((itemId) => this.savedGame.stash.itemCount(itemId)) !== null
    );
  }

  /** The kinds in the angler's book, by name, in Pokédex order. */
  private harbourCatchNames(): string[] {
    return (this.savedGame.raidProgress.harbourCatches ?? []).flatMap((dexId) => {
      const species = ALL_SPECIES.find((each) => each.dexId === dexId);
      return species ? [species.name.toUpperCase()] : [];
    });
  }

  /** Casts into `tile`: FireRed's cast, its dots, then the water's answer. */
  private castInto(tile: GridPosition): void {
    const plan = planCast();
    const { far, tile: lands, room } = comesDown(tile, this.facing, (at) => this.fishable?.[at.y]?.[at.x] === true);
    this.theCast?.destroy();
    this.reeledIn?.destroy();
    this.reeledIn = undefined;
    // His rod is a plain one, until they have a better of their own.
    const rod = bestRod((itemId) => this.savedGame.stash.itemCount(itemId)) ?? 'old-rod';
    this.theCast = THE_CAST ? new TheCast(this, { stands: this.currentTile, facing: this.facing, rod, far, room, bites: plan.bites, endsAt: castDurationMs(plan) }, this.still) : undefined;
    const float = this.theCast
      ? undefined
      : paintFloat(this.add.graphics(), false)
          .setPosition(tile.x * TILE_SIZE + TILE_SIZE / 2, tile.y * TILE_SIZE + TILE_SIZE / 2)
          .setDepth(atRow(MARKER_BAND, tile.y));
    const floatsOn = this.theCast ? lands : tile;
    this.fishing = { tile, lands: floatsOn, plan, float, floatY: float?.y ?? 0, elapsedMs: 0, dots: 0 };
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    if (!this.theCast || this.still) {
      audioManager.play('rodCast');
    }
    this.say([], [tile, floatsOn]);
    this.dialogBox.showProgress('');
  }

  /**
   * One frame of a cast: the dots, then nothing - or a bite, reeled in and let
   * go, and the angler's book the richer for a new kind.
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
    this.fishing = null;
    const bite = cast.plan.bites ? harbourBite(cast.tile) : null;
    if (!bite) {
      cast.float?.destroy();
      this.theCast?.comesIn(harbourTable(cast.tile).entries[0].speciesId);
      this.say([NOT_EVEN_A_NIBBLE], [cast.tile, cast.lands]);
      return;
    }
    if (cast.float) {
      paintFloat(cast.float.clear(), true).setY(cast.floatY);
    }
    if (this.theCast) {
      this.theCast.bites(bite.speciesId);
      if (!this.still) {
        // Feet apart, holding on to it. The partner's chirp goes first: it would cut the bite off.
        this.player.setFrame(getWalkFrames(this.facing)[0]);
        this.partner?.hop();
      }
    }
    audioManager.play('fishBite');
    this.cameras.main.shake(90, 0.003);
    const fresh = this.saveManager.recordHarbourCatch(bite.dexId);
    const caught = this.savedGame.raidProgress.harbourCatches ?? [];
    if (fresh) {
      this.savedGame = {
        ...this.savedGame,
        raidProgress: {
          ...this.savedGame.raidProgress,
          harbourCatches: [...caught, bite.dexId].sort((a, b) => a - b),
        },
      };
    }
    this.say(
      [ON_THE_HOOK, ...reeledInLines(bite, fresh, caught.length + (fresh ? 1 : 0))],
      [cast.tile, cast.lands],
      () => {
        cast.float?.destroy();
        this.theCast?.comesIn();
        this.reeledIn?.letGo();
      },
      (line) => {
        // The line after the one that says something is on the hook says what it is.
        if (line === 1) {
          this.reelIn(bite, fresh);
        }
      },
    );
  }

  /** Out of the water, in its own colours, and up over the player's head (`feel/reeledIn.ts`). */
  private reelIn(bite: HarbourBite, isNew: boolean): void {
    const water = this.theCast?.landed;
    if (!REELED_IN || !water || !isFollowerSpecies(bite.speciesId) || !this.textures.exists(followerTextureKey(bite.speciesId))) {
      return;
    }
    this.theCast?.comesIn();
    this.player.setFrame(getIdleFrame(this.facing));
    // Nothing is in the water to keep clear of now: it is over their head.
    this.seatSpeech([{ x: this.currentTile.x, y: this.currentTile.y - 1 }]);
    this.reeledIn = new ReeledIn(this, { species: bite.speciesId, dexId: bite.dexId, water, you: this.currentTile, isNew }, this.still);
  }

  /**
   * The player's head mark gives way to anybody standing in the tile above
   * them, as it does on a raid (`headMarkCoversSomebody`): that is where a
   * player stands to talk to someone, and the mark sat on their face for the
   * whole conversation. The player is drawn in front of them there, so
   * nothing is lost. Nor does it stand on the arrow in THE RAID ARENA's gate:
   * the arrow is what they are to do next (`RunnerWayMarks.overThePlayer`).
   */
  private settleHeadMark(): void {
    const above = { x: this.currentTile.x, y: this.currentTile.y - 1 };
    const keeper = this.place.room ? this.place.room.room.keeper?.position : DAY_CARE_KEEPER.position;
    // Served across a counter, the keeper stands two rows up and the mark would sit on them, over the counter between.
    const acrossTheCounter = { x: above.x, y: above.y - 1 };
    const covered =
      this.targetTile === null &&
      ((keeper !== undefined && sameTile(keeper, above)) ||
        (keeper !== undefined && sameTile(keeper, acrossTheCounter) && this.isBlocked(above)) ||
        this.rivalOn(above) ||
        this.leaderOn(above) !== undefined ||
        // Whoever else stands in a room: MARLOW in THE CHART ROOM, the
        // librarian, the Game Corner's regulars.
        (this.place.room?.people ?? []).some((person) => sameTile(person.tile, above)) ||
        (this.garden?.holds(above) ?? false) ||
        this.partnerAt(above) ||
        // Whoever waits at a cloud's edge, and whoever a beat walks - Oak,
        // Joy with her bag, the POLICEMAN - stood still: Oak's tour stops the
        // player under the keeper, and the mark sat on BROCK's face all through
        // him asking for his crate (the first session's look, 9 Dec 2026).
        (this.shoreKeeper !== null && this.shoreKeeper.sprite.visible && sameTile(this.shoreKeeper.mission.shore, above)) ||
        this.walkers.some((walker) => !walker.gone && walker.toward === null && sameTile(walker.tile, above)) ||
        // One of TEAM PLANET's posters: it is the player's own face, and the mark was its nose.
        this.posterAt(above) !== undefined ||
        // A picture on the wall the player is reading - the dojo's class board,
        // the Game Corner's HIGH SCORES - wore the mark over its writing (playtest wave 3).
        (this.place.room?.posters ?? []).some(
          ({ area }) => above.x >= area.x && above.x < area.x + area.width && above.y >= area.y && above.y < area.y + area.height,
        ) ||
        [...(this.harbourLife?.standing('person') ?? []), ...(this.harbourLife?.standing('pokemon') ?? [])].some(
          (tile) => sameTile(tile, above),
        ));
    this.playerHeadMark.setVisible(!covered && !this.abed && !this.handed?.isOver((this.currentTile.x + 0.5) * TILE_SIZE) && !this.cameBack?.hasYouDown && !this.pidgeyOut && !this.plateLook && this.startled === undefined && this.runnerWayMarks?.overThePlayer !== true && !this.railPartners?.out && !this.headMarkOnAThought());
  }

  /** Where the player's head mark is drawn, in the world. A Graphics has no bounds of its own: the chevron's are its painted rectangles. */
  private headMarkBounds(): Phaser.Geom.Rectangle {
    const rects = PLAYER_MARKER_HEAD_LAYERS.flatMap((layer) => layer.rects);
    const left = Math.min(...rects.map((rect) => rect.x));
    const top = Math.min(...rects.map((rect) => rect.y));
    return new Phaser.Geom.Rectangle(
      this.playerHeadMark.x + left,
      this.playerHeadMark.y + top,
      Math.max(...rects.map((rect) => rect.x + rect.width)) - left,
      Math.max(...rects.map((rect) => rect.y + rect.height)) - top,
    );
  }

  /** The player and their head mark where the screen shows them, in game pixels: what the phrase list keeps off. */
  private playerOnScreen(): { x: number; y: number; width: number; height: number } {
    const camera = this.cameras.main;
    const view = camera.worldView;
    const both = Phaser.Geom.Rectangle.Union(this.player.getBounds(), this.headMarkBounds());
    return {
      x: (both.x - view.x) * camera.zoom,
      y: (both.y - view.y) * camera.zoom,
      width: both.width * camera.zoom,
      height: both.height * camera.zoom,
    };
  }

  /**
   * Whether the head mark would be drawn over somebody's thought bubble: the
   * bubble is what is being said, and the player standing beside it is plain
   * to see (the veteran hunt of 2 Dec 2026: the mark sat on the corner of Joy's
   * medicine bag).
   */
  private headMarkOnAThought(): boolean {
    const mark = this.headMarkBounds();
    return [...this.thoughts.values(), ...(this.shoreKeeper ? [this.shoreKeeper.bubble] : [])].some(
      (thought) =>
        thought.visible &&
        thought.alpha > 0 &&
        Phaser.Geom.Intersects.RectangleToRectangle(new Phaser.Geom.Rectangle(thought.x, thought.y, THOUGHT_WIDTH, THOUGHT_HEIGHT), mark),
    );
  }

  /**
   * Walking from one part of the harbour into another puts its name up
   * (`base/harbourPlaces.ts`), the way a raid map names its districts.
   */
  private noticePlace(deltaMs: number): void {
    if (!this.placeSign) {
      return;
    }
    // A room's board says the room's name and nothing more as you walk in it.
    if (this.place.room) {
      this.placeSign.update(deltaMs);
      return;
    }
    const here = harbourPlaceAt(this.currentTile);
    if (here && here.id !== this.placeId) {
      this.placeId = here.id;
      this.placeSign.show(here.name);
    }
    this.placeSign.update(deltaMs);
  }

  /**
   * Now and then, while there is sea within earshot of the player, the sound
   * of it lapping at the quay - and once in a long while, from anywhere in the
   * harbour, the S.S. Anne's horn. Never in a room, never while anything is
   * being read, and never on a beat anybody could count.
   */
  private listenToTheSea(deltaMs: number): void {
    const terrain = this.terrain;
    if (!terrain || this.dialogBox.visible || this.leaving) {
      return;
    }
    this.untilHornMs -= deltaMs;
    if (this.untilHornMs <= 0) {
      this.untilHornMs = HORN_EVERY_MS + Math.random() * HORN_EVERY_MS;
      audioManager.play('distantHorn');
    }
    this.untilWaveMs -= deltaMs;
    if (this.untilWaveMs > 0) {
      return;
    }
    this.untilWaveMs = WAVE_EVERY_MS + Math.random() * WAVE_EVERY_MS;
    const { x, y } = this.currentTile;
    for (let dy = -WAVE_EARSHOT; dy <= WAVE_EARSHOT; dy += 1) {
      for (let dx = -WAVE_EARSHOT; dx <= WAVE_EARSHOT; dx += 1) {
        if (Math.abs(dx) + Math.abs(dy) <= WAVE_EARSHOT && terrain[y + dy]?.[x + dx] === 'water') {
          audioManager.play('waveLap');
          return;
        }
      }
    }
  }

  /**
   * FireRed's moving ground, a frame at a time: each animated tile shows the
   * frame the one shared clock is on, set only when it changes.
   */
  private animateTiles(deltaMs: number): void {
    if (this.animatedTiles.length === 0 || this.still) {
      return;
    }
    this.tileAnimationMs += deltaMs;
    for (const animated of this.animatedTiles) {
      const index = animatedTileAt(animated.still, this.tileAnimationMs);
      if (animated.tile.index !== index) {
        animated.tile.index = index;
      }
    }
  }

  /**
   * What a room sets on its furniture rather than into it: the Poké Balls on
   * Joy's counter. Each is a frame of the base's own sheet, named by the piece
   * it is. Bill's oddities are drawn by `drawOddities`.
   */
  private drawSprites(): void {
    // A finished errand's thing, as its own icon on the giver's furniture.
    for (const icon of this.place.room?.icons ?? []) {
      // A thing stood on a piece of furniture is drawn on top of it, whose
      // own row is the one its feet are on (half a row on, past the furniture).
      const row = icon.standsOnRow === undefined ? Math.floor(icon.y / TILE_SIZE) : icon.standsOnRow + 0.5;
      this.add
        .image(icon.x, icon.y, iconTextureKey(icon.icon ?? itemIconName(icon.itemId)))
        .setOrigin(0, 0)
        .setDepth(atRow(MARKER_BAND, row));
    }
    const sprites: readonly RoomSprite[] = this.place.room?.sprites ?? [];
    if (sprites.length === 0) {
      return;
    }
    const texture = this.textures.get(BASE_SHEET_SOURCE.source.textureKey);
    for (const sprite of sprites) {
      const piece = BASE_PIECES[sprite.piece];
      if (!texture.has(sprite.piece)) {
        texture.add(
          sprite.piece,
          0,
          piece.column * TILE_SIZE,
          piece.row * TILE_SIZE,
          piece.width * TILE_SIZE,
          piece.height * TILE_SIZE,
        );
      }
      const image = this.add
        .image(sprite.x * TILE_SIZE, sprite.y * TILE_SIZE, texture.key, sprite.piece)
        .setOrigin(0, 0)
        .setDepth(atRow(MARKER_BAND, sprite.y));
      if (sprite.piece === 'ball.one' || sprite.piece === 'ball.two') {
        this.counterBalls.push(image);
      }
      const ball = this.choosing ? ballAt(sprite) : null;
      if (ball) {
        this.railBalls.set(ball, image);
      }
    }
  }

  /**
   * Everything on Bill's shelves, each as the miniature `base/cabinet.ts`
   * draws it (`oddityFrame`). Each answers the pointer: resting on one is
   * asking what it is, and while the keys are looking along the shelves the
   * pointer moves the look rather than taking it over.
   */
  private drawOddities(): void {
    const placed = this.place.room?.cabinet?.layout.placed ?? [];
    for (const oddity of placed) {
      const { key, frame } = this.oddityFrame(oddity.oddity.itemId);
      const image = this.add
        .image(oddity.x, oddity.y, key, frame)
        .setOrigin(0, 0)
        .setDepth(atRow(MARKER_BAND, CABINET_UNITS[oddity.unit].y));
      // The whole seat, a pixel proud all round: four pixels of lamp is a
      // hard thing to rest a pointer on.
      image.setInteractive(
        new Phaser.Geom.Rectangle(-1, -1, oddity.width + 2, oddity.height + 2),
        (area: Phaser.Geom.Rectangle, x: number, y: number) =>
          Phaser.Geom.Rectangle.Contains(area, x, y),
      );
      image.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () => {
        if (!this.leaving) {
          this.inspect({ index: oddity.index, by: this.inspecting?.by === 'keys' ? 'keys' : 'pointer' });
        }
      });
      image.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => {
        if (this.inspecting?.by === 'pointer' && this.inspecting.index === oddity.index) {
          this.inspect(null);
        }
      });
    }
    // Phaser hears the pointer only over the canvas, so leaving the game's
    // frame is no pointer-out on anything: the label the pointer put up stayed,
    // and every other caption in the room stayed hidden behind it.
    if (placed.length > 0) {
      this.input.on(Phaser.Input.Events.GAME_OUT, () => {
        if (this.inspecting?.by === 'pointer') {
          this.inspect(null);
        }
      });
    }
  }

  /**
   * Every miniature, painted once into one texture with a transparent pixel
   * round each. The gutter is not tidiness: drawn from frames exactly their
   * own size, every miniature came out a column wider under WebGL, its last
   * column repeated, and three crates on a shelf ran together into one plank.
   * Each frame now takes the gutter to its right and below, so whatever the
   * edge repeats is a pixel of nothing.
   */
  private oddityFrame(itemId: string): { readonly key: string; readonly frame: string } {
    const key = 'bill-oddities';
    const frame = Object.hasOwn(ODDITY_ART, itemId) ? itemId : 'curio';
    if (this.textures.exists(key)) {
      return { key, frame };
    }
    const kinds = Object.entries(ODDITY_ART);
    const width = kinds.reduce((sum, [, art]) => sum + art[0].length + 2, 0);
    const texture = this.textures.createCanvas(key, width, ODDITY_HEIGHT + 2);
    if (!texture) {
      throw new Error("Could not make a texture for Bill's shelves.");
    }
    const context = texture.getContext();
    let left = 0;
    for (const [kind, art] of kinds) {
      art.forEach((row, y) =>
        [...row].forEach((ink, x) => {
          if (ink === '.') return;
          context.fillStyle = `#${ODDITY_INK[ink].toString(16).padStart(6, '0')}`;
          context.fillRect(left + 1 + x, 1 + y, 1, 1);
        }),
      );
      texture.add(kind, 0, left + 1, 1, art[0].length + 1, ODDITY_HEIGHT + 1);
      left += art[0].length + 2;
    }
    texture.refresh();
    return { key, frame };
  }

  /**
   * Looks at one oddity, or at none: the frame round it and the one label that
   * says what it is. Only one is ever up, and while it is every other caption
   * in the room keeps quiet, so the shelf is read a thing at a time.
   */
  private inspect(next: Inspecting | null): void {
    const placed = this.place.room?.cabinet?.layout.placed ?? [];
    const target = next === null ? undefined : placed[next.index];
    this.inspectLabel?.destroy();
    this.inspectLabel = null;
    this.inspectMark?.destroy();
    this.inspectMark = null;
    this.inspecting = target && next ? next : null;
    if (!target) {
      return;
    }
    const around = { x: target.x - 1, y: target.y - 1, width: target.width + 2, height: target.height + 2 };
    this.inspectMark = this.add
      .graphics()
      .lineStyle(1, ODDITY_MARK, 1)
      .strokeRect(around.x + 0.5, around.y + 0.5, around.width - 1, around.height - 1)
      .setDepth(atRow(MARKER_BAND, CABINET_UNITS[target.unit].y) + 0.0005);
    const label = oddityLabel(target.oddity, new Date());
    this.inspectLabel = new WorldLabel(this, {
      // Seated against the whole unit rather than the thing, which is four
      // pixels tall: a label sat on the thing covers the shelf above it, and
      // the frame already says which thing on the unit it means.
      subject: tilesRect(unitTiles(target.unit)),
      text: `${label.name}\n${label.note}`,
      tone: ODDITY_TONE,
      depth: atRow(CAPTION_BAND, this.place.height),
      // Speaks for as long as it is up, wherever the player is standing.
      speech: { voice: 'name', tiles: [], near: Number.POSITIVE_INFINITY },
    });
  }

  /** Out in the yard with a build to put down: the camera on its first place, the player still. */
  private beginPlacing(ask: PlacingAsk): void {
    const placing = startPlacing(ask, this.savedGame.raidProgress.fixturePlaces);
    if (!placing) {
      return;
    }
    this.placing = placing;
    this.player.stop();
    this.cameras.main.stopFollow();
    this.showPlacing('snap');
    if (placing.byItself) {
      this.time.delayedCall(STANDS_BY_ITSELF_MS, () => this.putItHere(placing));
      return;
    }
    this.listenToPlacingPointer();
  }

  /**
   * The one mouse rule in the yard (Olly, 28 Nov 2026): press on the
   * build and drag it onto another of its places, and the release chooses that
   * place - as the arrows do - or, let go anywhere else, puts it back where it
   * was. Choosing never builds: parts are spent by ENTER, or by the BUILD IT
   * tile on the controls bar, as before. A click on its own does nothing.
   */
  private listenToPlacingPointer(): void {
    // Read through the camera every time: `worldX` is only brought up to date
    // where something interactive is hit-tested, and in the scrolled yard it
    // was still the screen's own position.
    const tileOf = (pointer: Phaser.Input.Pointer): GridPosition => {
      const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      return { x: Math.floor(world.x / TILE_SIZE), y: Math.floor(world.y / TILE_SIZE) };
    };
    let drag: { readonly from: number; readonly start: GridPosition; moved: boolean } | null = null;
    const down = (pointer: Phaser.Input.Pointer): void => {
      const placing = this.placing;
      if (!placing || !pointer.leftButtonDown() || this.leaving) {
        return;
      }
      const tile = tileOf(pointer);
      drag = this.placeIndexAt(placing, tile) === placing.index ? { from: placing.index, start: tile, moved: false } : null;
    };
    const move = (pointer: Phaser.Input.Pointer): void => {
      const placing = this.placing;
      if (!placing || !drag) {
        return;
      }
      const tile = tileOf(pointer);
      if (!drag.moved && tile.x === drag.start.x && tile.y === drag.start.y) {
        return;
      }
      drag.moved = true;
      this.placingDragged = move;
      const over = this.placeIndexAt(placing, tile);
      if (over !== undefined && over !== placing.index) {
        audioManager.play('select');
        this.placing = { ...placing, index: over };
        this.showPlacing('stay');
      }
      this.drawPlacingTargets(over);
    };
    const up = (pointer: Phaser.Input.Pointer | null): void => {
      const placing = this.placing;
      const was = drag;
      drag = null;
      this.placingDragged = null;
      this.drawPlacingTargets(undefined, false);
      if (!placing || !was?.moved) {
        return;
      }
      const over = pointer ? this.placeIndexAt(placing, tileOf(pointer)) : undefined;
      if (over === undefined) {
        // Let go on no place: back where it was.
        audioManager.play('denied');
        this.placing = { ...placing, index: was.from };
      }
      this.showPlacing('pan');
    };
    const upOutside = (): void => up(null);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, down);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, move);
    this.input.on(Phaser.Input.Events.POINTER_UP, up);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, upOutside);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off(Phaser.Input.Events.POINTER_DOWN, down);
      this.input.off(Phaser.Input.Events.POINTER_MOVE, move);
      this.input.off(Phaser.Input.Events.POINTER_UP, up);
      this.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, upOutside);
    });
  }

  /**
   * Its places are often a screen apart, so a build dragged to the edge of
   * the view brings the yard round under it, a few pixels a frame, the way a
   * map is scrolled in any game; let go, the camera brings it back round.
   */
  private edgeScrollPlacing(deltaMs: number): void {
    const dragged = this.placingDragged;
    if (!dragged) {
      return;
    }
    const pointer = this.input.activePointer;
    const camera = this.cameras.main;
    const edge = TILE_SIZE * 2 * camera.zoom;
    const step = (deltaMs / 1000) * TILE_SIZE * 12;
    const dx = pointer.x < edge ? -step : pointer.x > camera.width - edge ? step : 0;
    const dy = pointer.y < edge ? -step : pointer.y > camera.height - edge ? step : 0;
    if (dx === 0 && dy === 0) {
      return;
    }
    camera.setScroll(camera.scrollX + dx, camera.scrollY + dy);
    // The pointer is over different ground now, though it has not moved.
    dragged(pointer);
  }

  /** Which of the build's places a tile of the yard is inside, if any. */
  private placeIndexAt(placing: Placing, tile: GridPosition): number | undefined {
    const index = placing.fixture.places.findIndex((_place, at) =>
      fixtureTiles(fixtureAt(placing.fixture, at)).some((each) => each.x === tile.x && each.y === tile.y),
    );
    return index < 0 ? undefined : index;
  }

  /** While the build is dragged, every place it could go is ringed faintly, the one under the pointer stronger. */
  private drawPlacingTargets(over: number | undefined, dragging = true): void {
    const placing = this.placing;
    this.placingTargets ??= this.add.graphics();
    this.placingTargets.clear().setDepth(atRow(CAPTION_BAND, this.place.height) - 0.001);
    if (!placing || !dragging) {
      return;
    }
    placing.fixture.places.forEach((_place, at) => {
      if (at === placing.index) {
        return;
      }
      const tiles = fixtureTiles(fixtureAt(placing.fixture, at));
      const left = Math.min(...tiles.map((tile) => tile.x));
      const top = Math.min(...tiles.map((tile) => tile.y));
      const right = Math.max(...tiles.map((tile) => tile.x)) + 1;
      const bottom = Math.max(...tiles.map((tile) => tile.y)) + 1;
      this.placingTargets!.lineStyle(at === over ? 2 : 1, 0xffffff, at === over ? 1 : 0.7);
      this.placingTargets!.strokeRect(left * TILE_SIZE - 1, top * TILE_SIZE - 1, (right - left) * TILE_SIZE + 2, (bottom - top) * TILE_SIZE + 2);
    });
  }

  /**
   * The build drawn in the place on show, ringed in gold, the camera brought
   * round to it - snapped there, panned, or left still under a drag, where a
   * moving camera would move the yard out from under the pointer.
   */
  private showPlacing(camera: 'snap' | 'pan' | 'stay' = 'pan'): void {
    const placing = this.placing;
    if (!placing) {
      return;
    }
    const fixture = placedAt(placing);
    const art = fixtureArt(placing.upgradeId);
    const key = `placing-${placing.upgradeId}`;
    if (art && !this.textures.exists(key)) {
      const canvas = document.createElement('canvas');
      drawFixture(canvas, art, (sheet) => (this.textures.exists(sheet) ? (this.textures.get(sheet).getSourceImage() as CanvasImageSource) : undefined));
      this.textures.addCanvas(key, canvas);
    }
    const tiles = fixtureTiles(fixture);
    const left = Math.min(...tiles.map((tile) => tile.x));
    const top = Math.min(...tiles.map((tile) => tile.y));
    const right = Math.max(...tiles.map((tile) => tile.x)) + 1;
    const bottom = Math.max(...tiles.map((tile) => tile.y)) + 1;
    const foot = atRow(FIGURE_BAND, bottom - 1) + 0.0005;
    if (art) {
      const artTop = bottom * TILE_SIZE - art.height;
      this.placingGhost ??= this.add.image(0, 0, key).setOrigin(0, 0).setAlpha(0.85);
      this.placingGhost.setPosition(left * TILE_SIZE, artTop).setDepth(foot);
    }
    this.placingRing ??= this.add.graphics();
    this.placingRing.clear().setDepth(foot + 0.0001);
    // A gold ring round the ground it would take, as the workshop rings its bay.
    this.placingRing.lineStyle(2, 0xf8c840, 1);
    this.placingRing.strokeRect(left * TILE_SIZE - 1, top * TILE_SIZE - 1, (right - left) * TILE_SIZE + 2, (bottom - top) * TILE_SIZE + 2);
    // Its name and the place's, as the only caption up: the one slot a thing
    // looked at has (`inspectLabel`), so every other caption steps aside.
    this.inspectLabel?.destroy();
    this.inspectLabel = new WorldLabel(this, {
      subject: { x: left * TILE_SIZE, y: (art ? bottom * TILE_SIZE - art.height : top * TILE_SIZE), width: (right - left) * TILE_SIZE, height: art ? art.height : (bottom - top) * TILE_SIZE },
      text: placingCaption(placing),
      tone: FIXTURE_TONE,
      depth: atRow(CAPTION_BAND, this.place.height),
      speech: { voice: 'name', tiles: [], near: Number.POSITIVE_INFINITY },
    });
    const x = ((left + right) / 2) * TILE_SIZE;
    const y = ((top + bottom) / 2) * TILE_SIZE;
    if (camera === 'snap') {
      this.cameras.main.centerOn(x, y);
    } else if (camera === 'pan') {
      this.cameras.main.pan(x, y, 220, 'Sine.easeInOut');
    }
    this.showHint(placing.byItself ? '' : placingHint(placing));
  }

  /** The arrows step round the places, ENTER puts it there, ESC goes back to the workshop. */
  private handlePlacingInput(): void {
    const placing = this.placing;
    if (!placing || this.leaving) {
      return;
    }
    const pressed = (keys: Phaser.Input.Keyboard.Key[]) => keys.some((key) => this.keyPresses.justPressed(key));
    if (this.keyPresses.justPressed(this.controls.back)) {
      audioManager.play('cancel');
      this.leavePlacing();
      return;
    }
    if (this.isInteractionPressed()) {
      this.putItHere(placing);
      return;
    }
    if (placing.byItself) {
      return;
    }
    const by = pressed([this.controls.left, this.controls.a, this.controls.up, this.controls.w])
      ? -1
      : pressed([this.controls.right, this.controls.d, this.controls.down, this.controls.s])
        ? 1
        : 0;
    if (by !== 0 && placing.fixture.places.length > 1) {
      audioManager.play('select');
      this.placing = stepPlacing(placing, by);
      this.showPlacing();
    }
  }

  /**
   * Builds it in the place on show, spending its parts now and not before, or
   * moves it there for nothing; then puts the player in front of it to see.
   */
  private putItHere(placing: Placing): void {
    if (this.placing !== placing || this.leaving) {
      return;
    }
    if (placing.mode === 'build') {
      const built = this.saveManager.buildWorkshopUpgrade(placing.upgradeId, placing.index);
      if (!built.ok || !built.saved) {
        audioManager.play('cancel');
        this.placing = null;
        this.say([built.ok ? 'It would not save, so nothing was spent.' : built.message], [], () => this.leavePlacing(placing.upgradeId));
        return;
      }
      // Two knocks of Brock's hammer, as on his screen.
      this.time.delayedCall(140, () => audioManager.play('bump'));
    } else if (!this.saveManager.placeFixture(placing.upgradeId, placing.index)) {
      audioManager.play('cancel');
      this.placing = null;
      this.say(['It would not save, so it has not moved.'], [], () => this.leavePlacing(placing.upgradeId));
      return;
    }
    const game = this.saveManager.load() ?? this.savedGame;
    const fixture = placedAt(placing);
    const map = getBaseMapFor(game.raidProgress);
    const stand = standToSee(fixture, (tile) => map.collision[tile.y]?.[tile.x] === false);
    this.goTo(
      {
        savedGame: game,
        ...(stand ? { at: stand, facing: facingTowards(stand, fixture.at) } : {}),
        said: [placedLine(placing)],
        saidBy: fixture.at,
        putDown: true,
      },
      'confirm',
    );
  }

  /** Back into BROCK'S WORKSHOP, on the build that was being placed. */
  private leavePlacing(upgradeId = this.placing?.upgradeId): void {
    this.placing = null;
    this.goTo({ savedGame: this.freshGame(), room: BROCK_HOME, ...(upgradeId ? { build: upgradeId } : {}) }, 'interiorEnter');
  }

  /**
   * Looking along the shelves with the keys: the arrows walk from thing to
   * thing (`nextOddity`), and the interact key or Escape puts the player back
   * in charge of their feet.
   */
  private handleInspectInput(): void {
    this.showHint('[ARROWS] look along · [SPACE] done');
    const current = this.inspecting;
    if (!current) {
      return;
    }
    if (this.isInteractionPressed() || this.keyPresses.justPressed(this.controls.back)) {
      audioManager.play('cancel');
      this.spentPresses.spendHeld(this.directionKeys());
      this.inspect(null);
      return;
    }
    const placed = this.place.room?.cabinet?.layout.placed ?? [];
    const pressed = (keys: Phaser.Input.Keyboard.Key[]) =>
      keys.some((key) => this.keyPresses.justPressed(key));
    const direction: Direction | null = pressed([this.controls.left, this.controls.a])
      ? 'left'
      : pressed([this.controls.right, this.controls.d])
        ? 'right'
        : pressed([this.controls.up, this.controls.w])
          ? 'up'
          : pressed([this.controls.down, this.controls.s])
            ? 'down'
            : null;
    if (direction === null) {
      return;
    }
    const index = nextOddity(placed, current.index, direction);
    if (index === current.index) {
      audioManager.play('bump');
      return;
    }
    audioManager.play('select');
    this.inspect({ index, by: 'keys' });
  }

  /**
   * The wall map in Oak's Lab, painted from the save onto the stretch of wall
   * the room keeps for it (`base/wallMap.ts`). A texture made fresh on every
   * visit, because what it is a picture of - where the player has walked, who
   * they have beaten - changes between visits and a room is rebuilt on each.
   */
  private drawWallMap(game: RestoredGame = this.savedGame): void {
    // A room restarted has none of last visit's pictures left (`redrawPicturesAndPeople` clears its own first).
    this.hungPictures = [];
    const area = this.place.room?.wallMap;
    if (area) {
      this.hangPicture(WALL_MAP_TEXTURE, wallMapPoster(game, area), area);
    }
    // The other pictures of the save a room keeps wall for: Oak's cork board,
    // and THE BOLTHOLE's badge case and its pennants, painted fresh on every
    // visit for the same reason the wall map is.
    (this.place.room?.posters ?? []).forEach((poster, index) => {
      this.hangPicture(`base-poster-${index}-${poster.kind}`, roomPosterPicture(game, poster), poster.area);
    });
  }

  /** A picture of the save, painted into a texture of its own and hung on its stretch of wall. */
  private hangPicture(key: string, picture: PaintedPicture, area: Rect): void {
    if (this.textures.exists(key)) {
      this.textures.remove(key);
    }
    const texture = this.textures.createCanvas(key, picture.width, picture.height);
    if (!texture) {
      return;
    }
    texture.context.putImageData(new ImageData(picture.data, picture.width, picture.height), 0, 0);
    texture.refresh();
    this.hungPictures.push(
      this.add
        .image(area.x * TILE_SIZE, area.y * TILE_SIZE, key)
        .setOrigin(0, 0)
        .setDepth(atRow(MARKER_BAND, area.y + area.height - 1)),
    );
  }

  /**
   * The keeper of the room the player is in. The house has nobody standing in
   * it, and the yard has only the Day-Care Man at his pen and whoever he is
   * raising inside it.
   */
  private createFigures(): void {
    this.beachBottle = [];
    if (!this.place.room) {
      // Nobody stands under the harbour's cloud, and nothing lies about there.
      if (!this.underCloud(BEACH_BOTTLE)) {
        this.placeBeachBottle();
      }
      if (!this.underCloud(DAY_CARE_KEEPER.position)) {
        this.createDayCare();
      }
      const life = this.harbourLifeOutOfTheCloud();
      this.harbourLife = new HarbourLifeFigures(this, life);
      this.markHarbourGivers(life);
      this.putOutWhatTheyLeft();
      this.placeShoreKeeper();
      this.plantGarden();
      this.placeSign = new PlaceNameSign(this);
      // Nothing flies over the harbour at night.
      this.bird =
        windowLight(new Date()) === 'night' || this.still
          ? null
          : new HarbourBird(this, { width: this.place.width * TILE_SIZE, height: this.place.height * TILE_SIZE });
      this.placeId = harbourPlaceAt(this.currentTile)?.id ?? null;
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.harbourLife?.destroy();
        this.harbourLife = null;
        this.bayShadow?.destroy();
        this.bayShadow = undefined;
        this.ivysScarecrow?.destroy();
        this.ivysScarecrow = undefined;
        this.championBelt = undefined;
        this.dropShoreKeeper();
        this.garden?.destroy();
        this.garden = null;
        this.placeSign?.destroy();
        this.placeSign = null;
        this.bird?.destroy();
        this.bird = null;
      });
      return;
    }
    // FireRed's map-name board in a room too, for the room's own name on the way in.
    this.placeSign = new PlaceNameSign(this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.placeSign?.destroy();
      this.placeSign = null;
    });
    // Whoever else stands in the room: THE BATTLE ARENA's fighters in their lines.
    this.createRoomPeople(this.place.room.people ?? []);
    const keeper = this.place.room.room.keeper;
    if (!keeper) {
      return;
    }
    const appearance = getWorldCharacterAppearance('npc', keeper.design);
    const sprite = this.add
      .sprite(
        keeper.position.x * TILE_SIZE,
        keeper.position.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET,
        appearance.textureKey,
        worldCharacterIdleFrame(appearance, keeper.facing),
      )
      .setOrigin(0, 0)
      .setTint(appearance.tint ?? NO_TINT)
      .setDepth(atRow(FIGURE_BAND, keeper.position.y));
    this.figures.set(keeper.id, sprite);
    this.markKeeper(this.place.room.room);
  }

  /** Whoever stands in a room besides its keeper, each in their own look: THE BATTLE ARENA's fighters, the regulars at THE GAME CORNER's cabinets. */
  private createRoomPeople(people: readonly RoomPerson[]): void {
    for (const person of people) {
      // In their own clothes, or - a Black Belt - in the design their kind is drawn in.
      const [texture, frame] =
        'design' in person
          ? ((appearance) => [appearance.textureKey, worldCharacterIdleFrame(appearance, person.facing)] as const)(
              getWorldCharacterAppearance('npc', person.design),
            )
          : ([lookTexture(this, person.look, person.pack ?? null, person.honours), getIdleFrame(person.facing)] as const);
      const sprite = this.add
        .sprite(person.tile.x * TILE_SIZE, person.tile.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET, texture, frame)
        .setOrigin(0, 0)
        .setDepth(atRow(FIGURE_BAND, person.tile.y));
      this.figures.set(person.id, sprite);
    }
  }

  /**
   * A room drawn again, back from a game over it: what is painted from the save
   * (THE GAME CORNER's HIGH SCORES board and cabinet lamps) is painted afresh,
   * and whoever stands in it is stood where the new drawing has them, so the
   * figures and the floor they block cannot disagree.
   */
  private redrawPicturesAndPeople(game: RestoredGame, before: BuiltRoom, after: BuiltRoom): void {
    (this.hungPictures ?? []).forEach((picture) => picture.destroy());
    this.hungPictures = [];
    this.drawWallMap(game);
    for (const person of before.people ?? []) {
      this.figures.get(person.id)?.destroy();
      this.figures.delete(person.id);
    }
    this.createRoomPeople(after.people ?? []);
  }

  private createDayCare(): void {
    const keeper = DAY_CARE_KEEPER;
    const appearance = getWorldCharacterAppearance('npc', keeper.design);
    const sprite = this.add
      .sprite(
        keeper.position.x * TILE_SIZE,
        keeper.position.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET,
        appearance.textureKey,
        worldCharacterIdleFrame(appearance, keeper.facing),
      )
      .setOrigin(0, 0)
      .setTint(appearance.tint ?? NO_TINT)
      .setDepth(atRow(FIGURE_BAND, keeper.position.y));
    this.figures.set(keeper.id, sprite);

    // What they are fed, and his own little ones at it, each going off for a wander at its own moment.
    if (this.textures?.exists(PLANET_TUG_TEXTURE)) {
      this.add
        .image(FEED_SACK_FOOT.x, FEED_SACK_FOOT.y, PLANET_TUG_TEXTURE, FEED_SACK_FRAME)
        .setOrigin(FEED_SACK_STANDS.x / PLANET_TUG_CELL, FEED_SACK_STANDS.y / PLANET_TUG_CELL)
        .setDepth(atRow(FIGURE_BAND, Math.floor(FEED_SACK_FOOT.y / TILE_SIZE) - 1));
    }
    PEN_RESIDENTS.forEach(({ species, home, facing }, index) => {
      this.putInThePen({ species, isShiny: false }, home, false, PEN_EATS_FOR_MS + index * PEN_STEP_SPREAD_MS, facing);
    });
    const base = this.savedGame.stash.dayCare()?.pokemon;
    const species = base?.base.id;
    if (!species || !isFollowerSpecies(species)) {
      return;
    }
    this.putInThePen({ species, isShiny: base.shiny }, PEN_HOME, true, PEN_STEP_EVERY_MS);
  }

  /** A Pokemon in the pen, in the picture it walks in: the one left there is seen to be the one that comes back over the fence (`feel/cameBack.ts`). */
  private putInThePen(who: Pick<Trader, 'species' | 'isShiny'>, home: GridPosition, lodger: boolean, nextStepMs: number, eats?: Direction): void {
    const tile = { ...home };
    sendForColours(this, who);
    const sprite = this.add
      .sprite(...this.penPoint(tile), walkingPicture(this, who), partnerFrame('down', 0))
      .setOrigin(0.5, PARTNER_FEET_PIXEL_Y / PARTNER_FRAME)
      .setDepth(atRow(FIGURE_BAND, tile.y));
    const glints = who.isShiny ? new ShinyGlints(this, glintHeadStart(PEN_GLINT_PLACE)) : null;
    this.penPokemon.push({ sprite, species: who.species, isShiny: who.isShiny, lodger, glints, tile, facing: eats ?? 'down', bobMs: nextStepMs, nextStepMs, sack: eats && { tile: home, facing: eats }, potters: 0 });
  }

  /** Where one stands on a tile of the pen: in the middle, its feet on the tile's last row. */
  private penPoint(tile: GridPosition): [number, number] {
    return [tile.x * TILE_SIZE + TILE_SIZE / 2, (tile.y + 1) * TILE_SIZE];
  }

  /**
   * The Pokemon in the pen potters about: a tile at a time, every few seconds,
   * never out of the fence. It is the yard's own life, so it is off the
   * player's clock, and it waits while a line is being read.
   */
  private wanderPen(deltaMs: number): void {
    for (const pen of this.penPokemon) {
      this.wanderInThePen(pen, deltaMs);
    }
  }

  private wanderInThePen(pen: PenPokemon, deltaMs: number): void {
    pen.bobMs += deltaMs;
    pen.sprite.setTexture(walkingPicture(this, pen), partnerFrame(pen.facing, Math.floor(pen.bobMs / POKEMON_ICON_FRAME_MS) % 2 === 0 ? 0 : 1));
    pen.glints?.update(deltaMs);
    pen.glints?.place(pen.sprite.x, pen.sprite.y - PARTNER_FEET_PIXEL_Y + FOLLOWER_ART[pen.species].topPixelY + PARTNER_GLINT_DROP, pen.sprite.depth + GLINT_OVER);
    const atTheSack = pen.sack !== undefined && pen.potters === 0 && pen.tile.x === pen.sack.tile.x && pen.tile.y === pen.sack.tile.y;
    if (pen.sack) {
      const { towards, down } = atTheSack && !this.still ? munching(pen.bobMs) : { towards: 0, down: 0 };
      pen.sprite.setOrigin(0.5 - (pen.sack.facing === 'left' ? -towards : towards) / PARTNER_FRAME, (PARTNER_FEET_PIXEL_Y - down) / PARTNER_FRAME);
    }
    if (this.dialogBox.visible) {
      return;
    }
    pen.nextStepMs -= deltaMs;
    if (pen.nextStepMs > 0) {
      return;
    }
    pen.nextStepMs = PEN_STEP_EVERY_MS + Math.random() * PEN_STEP_SPREAD_MS;
    const others = this.penPokemon.filter((other) => other !== pen).map((other) => other.tile);
    if (atTheSack) {
      pen.potters = PEN_POTTERS_FOR;
    }
    const to = pen.sack && pen.potters === 0 ? backToTheSack(pen.tile, pen.sack.tile, others) : nextPenTile(pen.tile, Math.random(), others, pen.sack !== undefined);
    pen.potters = Math.max(0, pen.potters - 1);
    if (to.x === pen.tile.x && to.y === pen.tile.y) {
      return;
    }
    pen.facing = directionBetween(pen.tile, to) ?? pen.facing;
    pen.tile = to;
    const [x, y] = this.penPoint(to);
    pen.sprite.setDepth(atRow(FIGURE_BAND, to.y));
    this.tweens.add({ targets: pen.sprite, x, y, duration: STEP_DURATION_MS * 2 });
    if (pen.sack && pen.potters === 0 && to.x === pen.sack.tile.x && to.y === pen.sack.tile.y) {
      pen.facing = pen.sack.facing;
      pen.nextStepMs = PEN_EATS_FOR_MS + Math.random() * PEN_STEP_SPREAD_MS;
    }
  }

  private createPlayer(): void {
    // The player is drawn in what they wear (`look/look.ts`); a save that has
    // never been to the boutique wears the classic figure the game always drew.
    this.playerTexture = lookTexture(this, readLook(this.savedGame.raidProgress.look), this.wornPack(), this.wornHonours(), this.wearsTheHat());
    this.player = this.add
      .sprite(0, 0, this.playerTexture, getIdleFrame(this.facing))
      .setOrigin(0, 0);
    this.playerHeadMark = this.paintPlayerMark(PLAYER_MARKER_HEAD_LAYERS).setDepth(
      PLAYER_MARKER_DEPTH,
    );
    this.setPlayerPosition(
      this.currentTile.x * TILE_SIZE,
      this.currentTile.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET,
    );
  }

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

  private setPlayerPosition(x: number, y: number): void {
    this.player.setPosition(x, y);
    const depth = atRow(FIGURE_BAND, (y - PLAYER_SPRITE_Y_OFFSET) / TILE_SIZE);
    this.player.setDepth(depth);
    // On the head this look has: a FireRed cap starts lower than the classic crop.
    this.playerHeadMark.setPosition(x, y + lookHeadDrop(this.playerTexture));
  }

  /**
   * In the yard, one caption per door and one per thing the player has built.
   * In a room, one over the keeper - who they are and what is waiting, the
   * line the door said outside - and one over each thing in it, which speaks
   * only while the player is standing beside it, because a room is small
   * enough that everything in it is within the yard's five steps of the mat.
   * All of them speak while the look key is held, the same rule the raid maps
   * follow, so the base is read the way the rest of the game is.
   */
  private createCaptions(): void {
    const built = this.place.room;
    if (built) {
      this.createRoomCaptions(built);
      return;
    }
    // Nothing under the harbour's cloud is named: it is cloud.
    for (const door of BASE_DOORS.filter((each) => !this.underCloud(each.tiles[0]))) {
      /*
       * Seated against the whole building, so it stands over its roof or under
       * its front and never on it. It used to be seated against the building's
       * **frontage** - its bottom row - which put it over the lower wall: the
       * caption covered the lab's own front on arrival (playtest 47).
       *
       * The frontage was the answer to a whole footprint that could not seat a
       * caption anywhere near it: a caption is about eight tiles wide, these
       * buildings stand two tiles apart, and in the order the doors were made
       * every ordinary seat was taken and the lab ended up captioned four rows
       * away, down on the quay. Names are seated nearest first now
       * (`labelPlacement.ts`), so the door being walked to takes the seat over
       * its own roof; `doorCaptions.test.ts` holds both.
       */
      const label = new WorldLabel(this, {
        subject: tileRect(doorFace(door)),
        // Two lines, and no more. The name says what the building is and
        // the second line says what is waiting inside today, which is the
        // whole of what the lobby's four cards carried
        // (`base/doorStatus.ts`). A third line saying what the building is
        // *for* was tried and thrown away: the yard is four rows deep, two
        // of these speak at once from the middle of it, and at three lines
        // each there was no base left to look at. What each keeper does is
        // said once, on the harbour's own board by the jetty.
        text: this.doorWords(door),
        tone: DOOR_TONE,
        depth: atRow(CAPTION_BAND, door.tiles[0].y),
        speech: { voice: 'name', tiles: door.tiles },
      });
      this.worldLabels.push(label);
      if (isHouseDoor(door)) {
        this.houseLabel = label;
      }
    }
    if (!this.underCloud(DAY_CARE_KEEPER.position)) this.worldLabels.push(
      new WorldLabel(this, {
        subject: figureRect(DAY_CARE_KEEPER.position),
        text: `${DAY_CARE_KEEPER.name}\n${dayCareStatusLine(
          this.savedGame.stash,
          raidsCompleted(this.savedGame.raidProgress, this.savedGame.raidInFlight),
        )}`,
        tone: DOOR_TONE,
        depth: atRow(CAPTION_BAND, DAY_CARE_KEEPER.position.y),
        speech: { voice: 'name', tiles: [DAY_CARE_KEEPER.position] },
      }),
    );
    if (isPlaytestRun()) {
      this.worldLabels.push(
        new WorldLabel(this, {
          subject: tilesRect([PLAYTEST_BOARD_TILE]),
          text: `${PLAYTEST_BOARD_NAME}\n${PLAYTEST_BOARD_NOTE}`,
          tone: LANDMARK_TONE,
          depth: atRow(CAPTION_BAND, PLAYTEST_BOARD_TILE.y),
          speech: { voice: 'name', tiles: [PLAYTEST_BOARD_TILE] },
        }),
      );
    }
    for (const landmark of HARBOUR_LANDMARKS.filter((each) => !this.underCloud(each.at))) {
      this.worldLabels.push(
        new WorldLabel(this, {
          subject: propsRect(landmark.props),
          text: `${landmark.name}\n${landmark.note}`,
          tone: LANDMARK_TONE,
          depth: atRow(CAPTION_BAND, landmark.at.y),
          speech: { voice: 'name', tiles: landmark.near ?? [landmark.at] },
        }),
      );
    }
    for (const fixture of this.fixtures.filter((each) => !this.underCloud(each.at))) {
      this.worldLabels.push(
        new WorldLabel(this, {
          subject: propsRect(fixture.props),
          text: `${fixture.name}\n${fixture.note}`,
          tone: FIXTURE_TONE,
          depth: atRow(CAPTION_BAND, fixture.at.y),
          speech: { voice: 'name', tiles: [fixture.at] },
        }),
      );
    }
  }

  private createRoomCaptions(built: BuiltRoom): void {
    const { room } = built;
    const { keeper } = room;
    if (keeper) {
      const door = doorNamed(room.id);
      const status = door && !this.choosing ? doorStatusLine(door, this.savedGame) : '';
      this.worldLabels.push(
        new WorldLabel(this, {
          subject: figureRect(keeper.position),
          text: status ? `${keeper.name}\n${status}` : keeper.name,
          tone: DOOR_TONE,
          depth: atRow(CAPTION_BAND, keeper.position.y),
          // Said as the player walks up, not from the mat: the hint line already
          // names the keeper there, and a caption said from the door sits over
          // the very room the player has walked in to look at.
          speech: { voice: 'name', tiles: [keeper.position], near: 2 },
        }),
      );
    }
    this.stationLabels.clear();
    for (const thing of built.things.filter((each) => !each.quiet)) {
      const station = thing.opens && thing.opens in ARENA_STATION_NAMES ? (thing.opens as ArenaStationId) : null;
      const standsUp = station !== null || thing.opens === 'telescope' || thing.opens === 'friend';
      const label = new WorldLabel(this, {
        subject: standsUp ? risenRect(thing.tiles, station ? STATION_PLATE_RISE : STATION_RISE) : tilesRect(thing.tiles),
        text: `${thing.name}\n${station ? this.stationNote(station) : thing.note}`,
        tone: standsUp ? DOOR_TONE : FIXTURE_TONE,
        depth: atRow(CAPTION_BAND, Math.max(...thing.tiles.map((tile) => tile.y))),
        // The hall's furniture names itself as it is walked up to, from further
        // off than a thing in a room does, because the hall is that much bigger.
        speech: { voice: 'name', tiles: thing.tiles, near: standsUp ? STATION_NAMED_WITHIN : 1 },
      });
      this.worldLabels.push(label);
      if (station) {
        this.stationLabels.set(thing, label);
      }
    }
  }

  private createDialogBox(): void {
    this.speaking = new TalkingFigure(this, this.still);
    this.dialogBox = new DialogBox(this, {
      ...speechBox(this.scale),
      // The same drawn window and the same face as the raid's dialogue, so the
      // base speaks in the game's one voice.
      // The pop-up window every question and list is drawn in too (`uiPalette.ts`).
      framedWindow: true,
      backgroundColor: UI.paper.value,
      textStyle: { fontFamily: GAME_FONT, color: UI.ink.css },
      indicatorStyle: { fontFamily: GAME_FONT, fontSize: '12px', color: UI.cursor.css },
    }).setScrollFactor(0, 0, true);
  }

  /**
   * The line along the foot of the screen that says what the keys do where
   * the player is standing: which key speaks to the keeper, and - on the mat -
   * which way is out. It is the room's whole tutorial, and it is only shown
   * where it is true.
   */
  private createHint(): void {
    // The scene is one instance for every start: the last start's line went with its display list.
    this.hintLine = undefined;
    this.hintFrame = this.add.graphics().setScrollFactor(0).setDepth(CANOPY_BAND + 0.2);
    this.hintText = this.add
      .text(0, 0, '', { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: WINDOW_INK })
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(CANOPY_BAND + 0.21)
      // Measured and read, never seen: the keyed line is drawn over it.
      .setAlpha(0)
      // Empty, so not up: `showHint('')` changes nothing it is already
      // showing, and a text is made visible, so until the first line was drawn
      // the touch pad read this empty text rather than the moment's line, and a
      // phone in THE BOLTHOLE had no DECORATE (the phone hunt, 6 Dec 2026).
      .setVisible(false);
    this.showHint('');
  }

  /** The yard's own keys, with nothing faced. On the touch pad they are its tray, so the line teaches only the d-pad. */
  private yardKeysHint(): string {
    return yardKeyHintLine(new Set(this.savedGame.raidProgress.keysLearned ?? []), isFirstRaid(this.savedGame.raidProgress) || touchPlay(), this.yardKeysInUse());
  }

  private hintHere(): string {
    const room = this.place.room?.room;
    const facing = nextTileFromDirection(this.currentTile, this.facing);
    if (this.choosing) {
      const ball = ballLookedAt(this.currentTile, facing);
      if (ball) {
        return `[SPACE] ${getStarterSpecies(ball).name.toUpperCase()}`;
      }
      return room?.keeper && servesFrom(room, facing) ? `[SPACE] ${room.keeper.name}` : CHOOSING_HINT;
    }
    // Facing the partner is the one thing the yard says a key does, because
    // turning to face it is the only way anybody would find out.
    const partner = this.partner && this.partnerAt(facing) ? `[SPACE] ${this.partner.name}` : undefined;
    // Another player faced is waved at, and the same goes for them: facing
    // somebody is the only way anybody would find that out (playtest 49).
    // In the player's own house, whoever is faced is a visitor, asked about by name.
    const visitor = !partner ? this.visitorAt(facing) : undefined;
    const wave = visitor ? `[SPACE] ${visitor.name}` : !partner && this.otherPlayerAt(facing) ? WAVE_HINT : undefined;
    if (!room) {
      // Nothing else to say in the yard: the keys this save has not used yet
      // (`input/keyBindings.ts`). A newcomer arrives here first, and the first
      // control hint used to be inside Oak's Lab (playtest 43).
      if (wave) {
        return wave;
      }
      // Nor does the line name what the cloud still hides.
      if (!partner && this.underCloud(facing)) {
        return this.yardKeysHint();
      }
      if (!partner && sameTile(facing, DAY_CARE_KEEPER.position)) {
        return `[SPACE] ${DAY_CARE_KEEPER.name}`;
      }
      const local = partner ? undefined : this.harbourLife?.at(facing);
      if (local) {
        return `[SPACE] ${local.name}`;
      }
      // The bottle answers SPACE faced, as everything else in the yard that
      // does says so: a small grey shape at the tide line that the hint line
      // ignored was walked past by both AI playtesters (20 Nov 2026).
      if (!partner && this.beachBottle.length > 0 && sameTile(facing, BEACH_BOTTLE)) {
        return BOTTLE_HINT;
      }
      if (!partner && this.posterAt(facing)) {
        return '[SPACE] WANTED!';
      }
      if (!partner && this.onTheirDoorstep() && this.facing === 'up' && this.plateIsBare()) {
        return '[SPACE] YOUR NAME';
      }
      // A landmark faced says its name, as a keeper does: THE DIG's sign was
      // walked round by AI playtesters pressing SPACE everywhere but at it,
      // because the line under them said only [ARROWS] WALK (22 Nov 2026).
      const landmark = partner ? undefined : landmarkHint(facing);
      if (landmark) {
        return landmark;
      }
      if (!partner && sameTile(facing, COIN_TELESCOPE)) {
        return '[SPACE] TELESCOPE';
      }
      if (!partner && this.canFishAt(facing)) {
        return '[SPACE] FISH';
      }
      return partner ?? this.yardKeysHint();
    }
    const keeper = room.keeper ? `[SPACE] ${room.keeper.name}` : '';
    // Stood in an arch, the way through it is said as a mat's way out is.
    const arch = stairAt(room, this.currentTile)?.push;
    if (arch) {
      const through = `[${arch.key.toUpperCase()}] ${arch.says}`;
      return partner ? `${partner}   ${through}` : through;
    }
    if (this.onMat(room) && room.screen === 'arena') {
      // The first time in, the way out is not the thing to say: the way on is up the runner.
      if (isFirstRaid(this.savedGame.raidProgress)) {
        return partner ?? '';
      }
      return partner ? `${partner}   [DOWN] OUT` : '[DOWN] OUT';
    }
    if (this.onMat(room)) {
      // The player's own house has nobody to speak to from the mat, so it
      // names its own key there instead: the mat is where everybody arrives,
      // and the house's keys went unsaid until they stepped off it
      // (playtest 48). The decorate key comes before the partner, who is
      // always beside the mat on the way in and took the line from it, so
      // furniture bought or found came home to a house that never said how
      // to put it out (Olly, 7 Nov 2026).
      // A keeper is spoken to from the mat whoever is in front of them.
      const speak = (wave ? undefined : this.houseKeys()) || ((this.keeperFromMat(room) ? keeper : partner) ?? wave ?? keeper);
      return speak ? `${speak}   [DOWN] OUT` : '[DOWN] OUT';
    }
    if (partner) {
      return partner;
    }
    if (servesFrom(room, facing)) {
      return keeper;
    }
    if (wave) {
      return wave;
    }
    // Something in the room that opens a screen says so where it can be
    // opened from, exactly as the keeper does: a board on a wall that answers
    // a key nobody was told about is a board nobody reads.
    if (this.atTelescope(facing)) {
      return '[SPACE] LOOK THROUGH THE TELESCOPE';
    }
    if (this.hallDoorsBar(facing) && !this.hallDoors?.swinging && (isTunnel(this.currentTile) || !this.staysInTheHall())) {
      return '[SPACE] PUSH THE DOORS';
    }
    const faced = this.thingFaced(facing);
    if (faced?.opens || faced?.reads || faced?.chalked || faced?.good) {
      return `[SPACE] ${faced.name}`;
    }
    // Somebody standing in a room says so, as everybody out in the harbour
    // does: the librarian and MARLOW showed nothing (the harbour re-critic,
    // 26 Nov 2026).
    if (faced && (this.place.room?.people ?? []).some((person) => faced.tiles.some((tile) => sameTile(tile, person.tile)))) {
      return `[SPACE] ${faced.name}`;
    }
    // The cabinet is looked into rather than read off, so it says it can be.
    const unit = faced?.cabinetUnit;
    if (unit !== undefined && this.oddityToStartAt(facing, unit) !== undefined) {
      return '[SPACE] LOOK CLOSER';
    }
    if (this.rivalHere && this.rivalOn(facing)) {
      return `[SPACE] ${this.rivalHere.name}`;
    }
    const leaderFaced = this.leaderOn(facing);
    if (leaderFaced) {
      return `[SPACE] PRACTISE WITH ${leaderFaced.gym.leader.toUpperCase()}`;
    }
    if (this.facesTheStands(facing)) {
      return '[SPACE] WAVE TO THE CROWD';
    }
    // Anywhere on the rim is over a way in, and the hint says which.
    if (this.arena && isAtRim(this.currentTile)) {
      // Found by somebody stood looking over the rail, rather than advertised beside the way in.
      const coin = this.canTossACoin() && this.railStandMs >= COIN_HINT_AFTER_MS ? coinKeyHint(new Set(this.savedGame.raidProgress.keysLearned ?? [])) : '';
      // SPACE looks down over their own shoulder: that is what it does from
      // every rail, so that is what it says (the jump is a press on from there).
      // In front of the gate it says what they are there to do.
      const line = beforeTheGate(this.currentTile) ? GATE_HINT : RAIL_HINT;
      return coin && this.railKeyLearned() ? `${line}   ${coin}` : line;
    }
    // A thing at home with something to say says SPACE, beside the house's
    // own key: the calendar, the bed, the pennants and the bookcase answered a
    // key the hint line never named (the harbour re-critic).
    if (faced && this.place.room?.home && !faced.quiet && ((faced.lines?.length ?? 0) > 0 || faced.does !== undefined)) {
      const house = this.houseKeys();
      return house ? `[SPACE] ${faced.name}   ${house}` : `[SPACE] ${faced.name}`;
    }
    // The player's own house always says where its furniture is.
    return this.houseKeys();
  }

  /** The key the player's own house answers (`houseKeyHintLine`), or nothing anywhere else. */
  private houseKeys(): string {
    return this.place.room?.home && !this.visit ? houseKeyHintLine() : '';
  }

  /** Whether another player in the shared harbour stands (or is stepping) onto this tile: Space waves at them. */
  /** Another player standing on `tile` in this player's own house, who can only be there visiting. */
  private visitorAt(tile: GridPosition): { readonly id: string; readonly name: string } | undefined {
    if (!this.place.room?.home || this.visit) {
      return undefined;
    }
    return harbour()?.figuresHere().find((figure) => sameTile(figure.toward ?? figure.tile, tile));
  }

  private otherPlayerAt(tile: GridPosition): boolean {
    return harbour()?.figuresHere().some((figure) => sameTile(figure.toward ?? figure.tile, tile)) ?? false;
  }

  private thingFaced(facing: GridPosition): RoomThing | undefined {
    return this.place.room?.things.find((candidate: RoomThing) =>
      [...candidate.tiles, ...(candidate.alsoFaced ?? [])].some((tile) => tile.x === facing.x && tile.y === facing.y),
    );
  }

  private oddityToStartAt(facing: GridPosition, unit: number): number | undefined {
    const placed: readonly PlacedOddity[] = this.place.room?.cabinet?.layout.placed ?? [];
    return firstOddityAt(placed, facing, unit, TILE_SIZE);
  }

  /** Whether this save has looked down from the rail with SPACE (or by any way) before. */
  private railKeyLearned(): boolean {
    return this.savedGame.raidProgress.keysLearned?.includes('rail') === true;
  }

  /**
   * Whether the rail's `[SPACE] LOOK DOWN` is drawn on the screen: at once until
   * the save has looked down and through its second raid's way in, and from then
   * on for anybody who has stood there a moment - a rail with nothing on it on
   * the third jump left a phone player tapping about for what to press
   * (22 Dec 2026). In front of the gate it is `[SPACE] JUMP`, through the first
   * two raids and no longer: walking on is looking down there, and from then on
   * the arrow says so by itself (`runnerShowsTheWay`). Not while BLUE is there,
   * who goes first.
   */
  private railHintDrawn(): boolean {
    if (this.rivalAtTheRail) {
      return false;
    }
    const newToIt = raidsDeployed(this.savedGame.raidProgress) < RAIL_HINT_DRAWN_THROUGH_RAIDS;
    return newToIt || (!beforeTheGate(this.currentTile) && (!this.railKeyLearned() || this.stoodAtTheRail));
  }

  /** Whether they have stood at the rail long enough to be wondering what to press. */
  private get stoodAtTheRail(): boolean {
    return this.railStandMs >= RAIL_STOOD_MS;
  }

  /**
   * A key used for the first time on this save, so the yard stops naming it.
   * The scene's copy of the game learns it too: every door and room hands that
   * copy to the next scene.
   */
  private learnKey(key: LearnableKeyId): void {
    const progress = this.savedGame.raidProgress;
    if (progress.keysLearned?.includes(key)) {
      return;
    }
    this.saveManager.learnKeys([key]);
    this.savedGame = {
      ...this.savedGame,
      raidProgress: { ...progress, keysLearned: [...(progress.keysLearned ?? []), key] },
    };
  }

  /**
   * While somebody is talking and there is more to come, the one key that gets
   * past all of it is named just clear of the box: favours run to eight presses
   * for a player who only came for the keeper's screen.
   */
  private showTalkHint(): void {
    // Offered on the controls bar, never written beside the box: FireRed's
    // dialogue has no key under it, and neither has this one.
    this.showHint(this.dialogBox.boxesLeft <= 1 && !this.afterSaid ? '' : TALK_SKIP_HINT, false);
  }

  /**
   * What the keys do where the player stands, offered on the controls bar and
   * not written on the screen. FireRed's overworld names no key: a sign is read
   * by walking up to it and pressing A, and a keeper is spoken to the same way.
   * The one exception is a newcomer's: the starter table's line while choosing,
   * and [ARROWS] WALK until the first door has been walked through.
   */
  private showMoment(): void {
    const line = this.hintHere();
    // The rail's SPACE is drawn too until the second jump: a player who had
    // only ever been taken over by Oak stood at the rail of their second raid
    // with nothing anywhere saying what to press (fresh-player playtest, 2 Dec
    // 2026), and drawn only until the first press, it had gone by the second
    // rail, where Mo pressed SPACE only from memory and Bev said a newcomer who
    // forgot would be stuck (usability retest, 15 Dec 2026). The bar beside
    // the game has no room for a SPACE tile.
    // Only its own key: a coin's, offered to somebody stood looking over the
    // rail a while, stays on the bar, found rather than advertised.
    const railKey = [GATE_HINT, RAIL_HINT].find((hint) => line.startsWith(hint));
    const rail = railKey && this.railHintDrawn() ? railKey : undefined;
    const newcomer = this.choosing || line === yardKeyHintLine(new Set(), true);
    // In the house, only its own key is drawn, never the mat's way out beside it.
    this.showHint(line, this.firstLookRoundTheHouse(line) ? this.houseKeys() : (rail ?? newcomer));
  }

  /**
   * The house's one key is drawn on screen through the player's first visit,
   * as the starter table's SPACE and the rail's are: three of five fresh
   * players loved THE BOLTHOLE, walked round it and left without ever finding
   * decorating, with H named only on the bar beside the game (usability test,
   * 12 Dec 2026). Pressing it, or walking out of the house, puts it back on the
   * bar alone (`leaveRoom`). On the touch pad it is the tray's own DECORATE
   * key, lit as a key of the moment, so nothing is drawn over the game.
   */
  private firstLookRoundTheHouse(line: string): boolean {
    const house = this.houseKeys();
    return house !== '' && line.includes(house) && !touchPlay() && this.savedGame.raidProgress.keysLearned?.includes('decorate') !== true;
  }

  /**
   * The hint centred along the foot of the screen; `drawn` false keeps it for
   * the controls bar only (`momentLine`), and a line draws only that part of it.
   */
  private showHint(said: string, drawn: boolean | string = true): void {
    this.momentLine = said;
    const text = typeof drawn === 'string' ? drawn : drawn ? said : '';
    if (text === this.hintShown) {
      return;
    }
    this.hintShown = text;
    this.hintFrame.clear();
    this.hintLine?.container.destroy();
    this.hintLine = undefined;
    this.hintText.setText(text).setVisible(text !== '');
    this.hintPlate = null;
    if (text === '') {
      return;
    }
    const line = addKeyedLine(this, 0, 0, text, { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: WINDOW_INK, capFill: UI.ink.value, capInk: '#ffffff', fingertip: true });
    line.container.setScrollFactor(0, 0, true).setDepth(CANOPY_BAND + 0.21);
    this.hintLine = line;
    // As wide as the line drawn, keycaps and all. Sized by the read text too,
    // whose keys are typed out in brackets, the plate ran half as far again
    // past SPACE's cap as it stood before the words, on the first screen a new
    // game shows (missions first-hour playtest, 6 Dec 2026).
    const width = line.width + HINT_PADDING_X * 2;
    const height = Math.ceil(this.hintText.height) + HINT_PADDING_Y * 2;
    const { x, y } = this.hintPlace(width, height);
    this.hintPlate = { left: x, top: y, width, height };
    drawPixelWindow(this.hintFrame, { x, y, width, height }, { fill: WINDOW_PAPER });
    this.hintText.setPosition(x + HINT_PADDING_X, y + HINT_PADDING_Y);
    line.container.setPosition(x + HINT_PADDING_X, y + HINT_PADDING_Y);
  }

  /**
   * Where the hint stands: along the foot of the screen, unless the player is
   * down there. A room as tall as the screen has its door mat under the foot, and
   * the hint put up on arriving was drawn over whoever had just arrived.
   */
  private hintPlace(width: number, height: number): { readonly x: number; readonly y: number } {
    const foot = this.scale.height - height - HINT_MARGIN;
    // A watched beat's SKIP keeps to the corner, off the figures at the rail and the pit being watched.
    if (this.hintShown === BEAT_SKIP_HINT) {
      return { x: this.scale.width - width - HINT_MARGIN, y: foot };
    }
    const centred = Math.round((this.scale.width - width) / 2);
    // The top is the panel's while decorating, and the player is read through: put up there
    // as the camera stood back, the keys lay across what the panel said.
    if (this.decor) {
      return { x: centred, y: foot };
    }
    // The player's tile where it is drawn on the screen, which in a room drawn twice over is twice the size.
    const standing = this.worldOnScreen({ x: this.currentTile.x * TILE_SIZE, y: this.currentTile.y * TILE_SIZE, width: TILE_SIZE, height: TILE_SIZE });
    const under = standing.y + standing.height > foot;
    if (!under) {
      return { x: centred, y: foot };
    }
    // Along the foot beside them, where it fits: sent to the top it lay over
    // the top of the room, the Battle Arena's class board under it (playtest 50).
    // The side away from the partner first, so it stands clear of both of them.
    const partner = this.partner?.standingTile();
    const left = standing.x;
    const right = left + standing.width;
    const westOf = { x: left - HINT_MARGIN - width, y: foot };
    const eastOf = { x: right + HINT_MARGIN, y: foot };
    const sides = partner && partner.x < this.currentTile.x ? [eastOf, westOf] : [westOf, eastOf];
    const fits = sides.find(({ x }) => x >= HINT_MARGIN && x + width <= this.scale.width - HINT_MARGIN);
    return fits ?? { x: centred, y: HINT_MARGIN };
  }

  private layoutForStage(): void {
    if (!this.dialogBox) {
      return;
    }
    this.dialogBox.fit(speechBox(this.scale));
    const hint = this.hintShown;
    const moment = this.momentLine;
    this.hintShown = '\u0000';
    this.showHint(hint);
    this.momentLine = moment;
    this.configureCamera();
    // `fit` stood it along the foot, whoever it had been seated clear of.
    if (this.dialogBox.visible) {
      // Where the camera has them on this stage, before it has drawn one.
      this.cameras.main.preRender();
      this.seatSpeech(this.seatedClearOf);
    }
  }

  /**
   * The yard is bigger than the screen and the camera follows the player
   * across it. A room smaller than the screen stands still, its back wall
   * along the top and the street outside below it and to its sides
   * (`base/streetOutside.ts`): the bounds are widened to the view, so the
   * camera cannot scroll and the room lands on whole pixels. `eased` goes to
   * a new size in a moment rather than at once.
   */
  private configureCamera(eased = false): void {
    const camera = this.cameras.main;
    const was = camera.zoom;
    const width = this.place.width * TILE_SIZE;
    const height = this.place.height * TILE_SIZE;
    // The harbour on a phone held upright is drawn twice over, and so is a small room on any window (`base/harbourZoom.ts`):
    // a room that still fits stands in the middle as before, the yard and a bigger room follow.
    // Arranged, it is stood back from until the whole of it is in view: a chair cannot be dragged to a wall that is off the screen.
    // The window, not the game's screen: an SE's screen is wider than tall over its pad.
    const held = typeof window === 'undefined' ? this.scale : viewportSize();
    const zoom = CAMERA_ZOOM * harbourZoom(held, { hall: this.place.room?.pit === true, room: this.place.room && !this.decor ? { width, height } : null }, this.scale);
    const viewWidth = this.scale.width / zoom;
    const viewHeight = this.scale.height / zoom;
    camera.setBackgroundColor(0x000000);
    if (this.place.room?.pit) {
      // The hall's stands stand outside its own grid (`arenaStands.ts`).
      camera.setBounds(STANDS_ORIGIN.x, STANDS_ORIGIN.y, STANDS_WIDTH, Math.max(STANDS_HEIGHT, height + ARENA_DARK_BELOW - STANDS_ORIGIN.y));
    } else {
      // A room bigger than the view is followed a little way out past its
      // walls, so a player at one is never at the screen's edge; the yard's
      // edges are drawn ground, and it is held to them.
      const upright = held.height > held.width;
      const margin = !this.place.room ? { across: 0, down: 0 } : zoom > 1 && !upright ? WIDE_ROOM_MARGIN : ROOM_MARGIN;
      const across = placeSpan(width, viewWidth, margin.across);
      // Arranged, it stands in the middle, to be got at from every side.
      const down = this.place.room && !this.decor ? roomDown(height, viewHeight, margin.down) : placeSpan(height, viewHeight, margin.down);
      camera.setBounds(across.start, down.start, across.length, down.length);
      this.street?.look({ x: across.start, y: down.start, width: across.length, height: down.length });
    }
    this.panelLean.boundsWereSet();
    camera.setRoundPixels(true);
    if (eased && was !== zoom && !this.still) {
      // The screen's own camera is there until it is needed no more.
      this.screenCamera.fit(Math.max(was, zoom));
      camera.zoomTo(zoom, STAND_BACK_MS, 'Sine.easeInOut', true, (_camera: Phaser.Cameras.Scene2D.Camera, share: number) => {
        if (share >= 1) {
          this.screenCamera.fit(zoom);
        }
      });
    } else {
      camera.setZoom(zoom);
      this.screenCamera.fit(zoom);
    }
    // The hall's camera is placed by hand, a whole pixel from a whole pixel
    // (`settleHallCamera`), because it leans as well as follows.
    if (this.cloudLook) {
      // Away at a place that has come home: it stays there, still in the
      // middle, and is not put back on the player. A phone's stage is measured
      // again as the film gives it back, and as its address bar slides, and
      // the building won was in the picture for a fifth of a second.
      if (!this.cloudLook.back && !camera.panEffect.isRunning) {
        camera.centerOn(this.cloudLook.to.x, this.cloudLook.to.y);
      }
    } else if (this.plateLook) {
      // In close on the plate: this is only where it steps back to.
      this.plateLook.own = { zoom, middle: { x: this.player.x - FOLLOW_TILE.x, y: this.player.y - FOLLOW_TILE.y } };
    } else if (!this.place.room?.pit) {
      camera.startFollow(this.player, true);
      camera.setFollowOffset(FOLLOW_TILE.x, FOLLOW_TILE.y);
    }
  }

  private containWorldLabels(): void {
    if (this.worldLabels.length === 0 && !this.lookAnswer?.waiting) {
      return;
    }
    // Decorating is looking at the room itself: no caption over it. Nor over the
    // hall with a panel up: the panel is saying it. Nor over their own door as their name goes up on it.
    if (this.decor || this.arenaPanel || this.telescope || this.plateLook) {
      this.worldLabels.forEach((label) => label.hide());
      this.lookAnswer?.clear();
      // Decorating, the partner is read through, as the player is.
      this.partner?.setVeiled(this.decor !== null);
      return;
    }
    const audience = {
      player: this.currentTile,
      looking: isLooking(this.lookMs, this.controls.look.isDown),
      raidRemainingMs: Number.POSITIVE_INFINITY,
      quiet: !mapTooltipsOn(),
    };
    // Looking at one thing on Bill's shelves takes every other caption in the
    // room off the screen - and out of the seating, where a quiet caption is
    // still ground a label may not sit on - so the label on it is the only
    // writing there is.
    const labels = this.inspectLabel ? [this.inspectLabel] : this.worldLabels;
    if (this.inspectLabel) {
      this.worldLabels.forEach((label) => label.hide());
    }
    labels.forEach((label) => label.describe(audience));
    const view = this.cameras.main.worldView;
    const room = this.place.room?.room;
    // A room stands in the dark in the middle of the screen, and its captions
    // stay over it, a tile's overhang at most: seated against the screen's
    // edge, THE END BOOKCASE's ran off the library across the black (playtest 51, finding 10).
    const bounds: Rect = room ? captionBoundsOverRoom(view, this.place.width * TILE_SIZE) : { x: view.left, y: view.top, width: view.width, height: view.height };
    const partner = this.partner?.place.out ? this.partner : null;
    const bubble = partner ? partner.bubbleRect() : null;
    const surroundings: CaptionSurroundings = {
      bounds,
      // The dialogue box is drawn over the captions, as the hint line is, so
      // while one is up it is ground no caption may take - the raid's rule
      // (`WorldScene`), which the base had not been told: a caption came out
      // half under the box whenever anything here was spoken to.
      furniture: [
        // Each drawn on the screen, so each is the world under it (`screenOnWorld`).
        ...(this.hintShown ? [this.hintRect()] : []),
        ...this.placeSignIn(),
        ...this.feedbackTabIn(),
        // The quick-phrase list (T), drawn over the corner: THE RAID ARENA's
        // door caption came out under it, cut at "Every raid starts her"
        // (persona playtest, 23 Nov 2026).
        ...(this.phrasePicker ? [this.screenOnWorld(this.phrasePicker.rect)] : []),
        // The favours' side panel, so a caption is never half under it.
        ...(this.panelLean.covering > 0
          ? [this.screenOnWorld({ x: this.scale.width - this.panelLean.covering, y: 0, width: this.panelLean.covering, height: this.scale.height })]
          : []),
        ...(this.dialogBox.visible ? [this.screenOnWorld(speechGround(this.scale, this.dialogBox))] : []),
        // And so is a question asked in its frame - a favour's YES or NOT
        // NOW, or a knock at the door - which is up while the box is down.
        ...[this.boxQuestion?.prompt, this.knockPrompt?.prompt]
          .filter((prompt): prompt is ChoicePrompt => prompt !== undefined)
          .map(({ bounds }) => this.screenOnWorld(bounds)),
      ],
      keepClear: [
        ...(room?.keeper ? [figureRect(room.keeper.position)] : []),
        ...(room ? [] : [figureRect(DAY_CARE_KEEPER.position)]),
        ...this.penPokemon.map((pen) => figureRect(pen.tile)),
        // And the garden's, as the pen's: a name seated across six of them hid the garden.
        ...(this.garden?.standing() ?? []).map((tile) => figureRect(tile)),
        // The harbour's people (`base/harbourLife.ts`), as the Day-Care man
        // is: a caption seated across a person reads as their head stuck on
        // a sign.
        ...(this.harbourLife?.standing('person') ?? []).map((tile) => figureRect(tile)),
        // What the other players are saying: a caption seated over it would be read as said.
        ...(this.harbourFigures?.bubbleRects() ?? []),
        // This player's own hand while it is up.
        ...(this.ownWave ? [{ x: this.ownWave.bubble.x, y: this.ownWave.bubble.y, width: BUBBLE_WIDTH, height: BUBBLE_HEIGHT }] : []),
        // And what they are saying.
        ...(this.ownBubble?.box ? [{ ...this.ownBubble.box }] : []),
        // And the "!" over anybody with a favour on their mind.
        ...[...(this.keeperMark ? [this.keeperMark] : []), ...this.harbourMarks.values()].map((mark) => ({
          x: mark.x,
          y: mark.y,
          width: BUBBLE_WIDTH,
          height: BUBBLE_HEIGHT,
        })),
        // And what anybody waiting on a mission is thinking of, at the shore or at home.
        ...[...this.thoughts.values(), ...(this.shoreKeeper ? [this.shoreKeeper.bubble] : [])].map((thought) => ({
          x: thought.x,
          y: thought.y,
          width: THOUGHT_WIDTH,
          height: THOUGHT_HEIGHT,
        })),
        // What the partner is saying: a door's name seated across its bubble hid
        // the heart it answers a word with, on the quay and at the Day-Care.
        ...(bubble ? [bubble] : []),
        // A piece of furniture is drawn among the figures, over any caption under it.
        ...(this.place.room?.home?.placed ?? [])
          .filter((piece) => piece.definition.layer !== 'floor')
          .map(furnitureRect),
      ],
      canopy: this.canopyInView(bounds),
      player: [figureRect(this.currentTile), figureRect(this.targetTile ?? this.currentTile)],
      // The partner itself is company, as it is on a raid: a caption would
      // rather sit clear of it, but never goes unseated for it, and it goes
      // faint under one instead. Kept clear outright, it tucked in under the
      // player on THE BOLTHOLE's step - where everybody comes out - and took
      // the house's name away, with the trees over the roof and the workshop
      // beside it already taken.
      // The harbour's Pokemon are company the same way, and small enough
      // that a name seated over one still reads.
      follower: [
        ...(partner ? [partner.rect()] : []),
        ...(this.harbourLife?.standing('pokemon') ?? []).map((tile) => figureRect(tile)),
        // And the partners walking at other players' heels.
        ...(this.harbourFigures?.heelRects() ?? []),
        // And the other players themselves, and the regulars: somebody
        // standing about beside a door never takes its name away. A regular
        // knocking at the Pokémon Center had the only seat its name has from
        // the doorstep, and the favour on it went unread for as long as they
        // stood there. A name that has to sit across them is read through
        // them (`HarbourFigures.veilUnder`).
        ...(this.harbourFigures?.rects() ?? []),
      ],
    };
    const placements = placeCaptions(
      labels.map((label) => label.request()),
      surroundings,
    );
    labels.forEach((label, index) => label.seat(placements[index]));
    if (this.lookAnswer?.waiting) {
      this.lookAnswer.answer({
        looking: audience.looking,
        // The other players' names come up for a look as the places' do.
        named: placements.some(({ visible }) => visible) || (this.harbourFigures?.plateRects() ?? []).some((plate) => overlaps(plate, view)),
        player: { x: this.player.x, y: this.player.y + CHARACTER_HEAD_PIXEL_Y, width: TILE_SIZE, height: FIGURE_HEIGHT },
        surroundings,
      });
    }
    this.harbourFigures?.veilUnder(
      placements.flatMap((placement, index) => {
        const { width, height } = labels[index].request();
        return placement.visible ? [{ x: placement.x, y: placement.y, width, height }] : [];
      }),
    );
    this.partner?.setVeiled(
      partner !== null &&
        seatedOver(
          placements,
          labels.map((label) => label.request()),
          partner.rect(),
        ),
    );
  }

  /** The place-name board while it is up, in world space: ground no caption may take. */
  private placeSignIn(): Rect[] {
    const sign = this.placeSign?.rect();
    return sign ? [this.screenOnWorld(sign)] : [];
  }

  /** The FEEDBACK tab where it stands over the yard, in world space (`feedbackTabCover.ts`). */
  private feedbackTabIn(): Rect[] {
    const tab = feedbackTabOverGame(this.game?.canvas, this.scale?.gameSize);
    return tab ? [this.screenOnWorld(tab)] : [];
  }

  private hintRect(): Rect {
    const height = Math.ceil(this.hintText.height) + HINT_PADDING_Y * 2;
    const width = Math.ceil(this.hintText.width) + HINT_PADDING_X * 2;
    const at = this.hintPlace(width, height);
    return this.screenOnWorld({ x: 0, y: at.y, width: this.scale.width, height: height + HINT_MARGIN });
  }

  /**
   * A rect drawn on the screen, in the world's pixels under it: the same place,
   * a second camera's way, while the harbour is drawn twice over (`base/harbourZoom.ts`).
   */
  private screenOnWorld(rect: ZoomRect): ZoomRect {
    const camera = this.cameras.main;
    return screenRectOnWorld(rect, camera.worldView, camera.zoom);
  }

  /** A rect of the world, where it is drawn on the screen. */
  private worldOnScreen(rect: ZoomRect): ZoomRect {
    const camera = this.cameras.main;
    return worldRectOnScreen(rect, camera.worldView, camera.zoom);
  }

  /** Every crown in view, as one rectangle a row, and the tops of them: writing may not sit under one. */
  private canopyInView(view: Rect): readonly Rect[] {
    const canopy = this.place.layers.canopy.tiles;
    const left = Math.max(0, Math.floor(view.x / TILE_SIZE));
    const right = Math.min(this.place.width - 1, Math.ceil((view.x + view.width) / TILE_SIZE));
    const top = Math.max(0, Math.floor(view.y / TILE_SIZE));
    const bottom = Math.min(this.place.height - 1, Math.ceil((view.y + view.height) / TILE_SIZE));
    const runs: Rect[] = [];
    for (let y = top; y <= bottom; y += 1) {
      let start: number | null = null;
      for (let x = left; x <= right + 1; x += 1) {
        const drawn = x <= right && canopy[y]?.[x] >= 0;
        if (drawn && start === null) {
          start = x;
        } else if (!drawn && start !== null) {
          runs.push({
            x: start * TILE_SIZE,
            y: y * TILE_SIZE,
            width: (x - start) * TILE_SIZE,
            height: TILE_SIZE,
          });
          start = null;
        }
      }
    }
    runs.push(...brimRuns(this.place.layers, { left, top, right, bottom }, TILE_SIZE));
    return runs;
  }

  // -- input -----------------------------------------------------------------

  private bindControls(): void {
    if (!this.input.keyboard) {
      throw new Error('Keyboard input is not available.');
    }
    const cursors = this.input.keyboard.createCursorKeys();
    const wasd = this.input.keyboard.addKeys('W,A,S,D') as Record<
      'W' | 'A' | 'S' | 'D',
      Phaser.Input.Keyboard.Key
    >;
    this.input.keyboard.addCapture([
      Phaser.Input.Keyboard.KeyCodes.SPACE,
      Phaser.Input.Keyboard.KeyCodes.ENTER,
    ]);
    this.input.keyboard.on?.(`keydown-${MUTE_KEY}`, () => audioManager.toggleMute());
    this.controls = {
      up: cursors.up,
      down: cursors.down,
      left: cursors.left,
      right: cursors.right,
      w: wasd.W,
      a: wasd.A,
      s: wasd.S,
      d: wasd.D,
      look: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[RAID_KEY_LETTERS.look]),
      run: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT, false),
      interact: [
        this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER),
      ],
      back: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC, false),
      favours: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[RAID_KEY_LETTERS.objectives], false),
      things: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[RAID_KEY_LETTERS.bag], false),
      team: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[RAID_KEY_LETTERS.party], false),
      dex: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[POKEDEX_KEY], false),
      map: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[RAID_KEY_LETTERS.map], false),
      decorate: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[HOME_KEY_LETTERS.decorate], false),
      turn: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[HOME_KEY_LETTERS.turn], false),
      boxBack: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[HOME_KEY_LETTERS.boxBack], false),
      boxNext: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[HOME_KEY_LETTERS.boxNext], false),
      putAway: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[HOME_KEY_LETTERS.putAway], false),
      talk: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[ROOM_KEY_LETTERS.talk], false),
      coin: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[ARENA_KEY_LETTERS.coin], false),
      closer: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes[TELESCOPE_KEY_LETTERS.closer], false),
    };
    this.latchDirectionPresses();
    // Each key once: the Pokédex and the house's PUT AWAY are one key, which
    // Phaser hands back as one object, and a key watched twice latches twice.
    this.keyPresses.watch([
      ...new Set([
        ...this.directionKeys(),
        ...this.controls.interact,
        this.controls.look,
        this.controls.back,
        this.controls.favours,
        this.controls.things,
        this.controls.team,
        this.controls.dex,
        this.controls.map,
        this.controls.decorate,
        this.controls.coin,
        this.controls.closer,
        this.controls.turn,
        this.controls.boxBack,
        this.controls.boxNext,
        this.controls.putAway,
        this.controls.talk,
      ]),
    ]);
  }

  private directionKeys(): Phaser.Input.Keyboard.Key[] {
    return [
      this.controls.up,
      this.controls.down,
      this.controls.left,
      this.controls.right,
      this.controls.w,
      this.controls.a,
      this.controls.s,
      this.controls.d,
    ];
  }

  private latchDirectionPresses(): void {
    const watch = (key: Phaser.Input.Keyboard.Key, direction: Direction): void => {
      key.on('down', () => this.directionPresses.press(direction, this.currentFrame()));
    };
    watch(this.controls.up, 'up');
    watch(this.controls.w, 'up');
    watch(this.controls.down, 'down');
    watch(this.controls.s, 'down');
    watch(this.controls.left, 'left');
    watch(this.controls.a, 'left');
    watch(this.controls.right, 'right');
    watch(this.controls.d, 'right');
  }

  private currentFrame(): number {
    return this.game.loop.frame;
  }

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

  private isInteractionPressed(): boolean {
    return this.controls.interact.some((key) => this.keyPresses.justPressed(key));
  }

  // -- walking ---------------------------------------------------------------

  /** Whether a tile can be walked onto: the map, and whoever is standing on it. */
  /** Marks every tile still under the harbour's cloud as not to be walked on (`base/harbourCloud.ts`). */
  private shutTheCloud(): void {
    if (this.place.room || this.cloudOpen >= CLOUD_BANK_COUNT) {
      return;
    }
    for (let y = 0; y < this.collision.length; y += 1) {
      for (let x = 0; x < this.collision[y].length; x += 1) {
        if (isUnderCloud({ x, y }, this.cloudOpen)) {
          this.collision[y][x] = true;
        }
      }
    }
  }

  /** Whether a tile of the yard is under the harbour's cloud, where nobody is seen. */
  private underCloud(tile: GridPosition): boolean {
    return !this.place.room && isUnderCloud(tile, this.cloudOpen);
  }

  /**
   * Out in the harbour after a raid come home from: the pit breathes in the
   * banks of cloud the save has earned and the player has not watched go
   * (`base/harbourCloudView.ts`). Written down as lifted once it is off the
   * ground: written before it was shown, a tab closed as it rolled lost the
   * moment every fresh player of 15 Dec 2026 named as the one the game made
   * sense at. Seen twice is better than never.
   *
   * It is a film now (`film/homecoming.ts`), and the breath is what a player who
   * is shown none has in its place. The film is the look: it shows the place come
   * out of the cloud, so once it is over the harbour is theirs, or somebody's turn
   * to speak, with the place sparkling as they go. The view slid over to show the
   * same building again, three seconds every time with nothing to press (the judge
   * of the first ten minutes, 22 Dec 2026).
   */
  private breatheTheCloudIn(woke?: () => void): boolean {
    const cloud = this.cloud;
    if (!cloud || this.visit) {
      return false;
    }
    const progress = this.savedGame.raidProgress;
    const earned = cloudBanksEarned(progress);
    const lifted = cloudBanksLifted(progress);
    if (earned <= lifted) {
      return false;
    }
    const banks = Array.from({ length: earned - lifted }, (_, index) => lifted + index);
    const last = banks[banks.length - 1];
    const opened = (gone: readonly number[]): void => {
      this.saveManager.recordCloudLifted(earned);
      this.playHome(earned);
      this.openTheCloud(Math.max(...gone) + 1);
    };
    const goOn = (): void => {
      woke?.();
      this.afterTheLook();
    };
    // Its name up and its people looking round, all of it is seen before the
    // player is let go: nobody has shown it to them.
    const awake = (woken: readonly number[]): void => {
      if (!this.cloudLook) {
        this.lookAtThePlace(last, woke !== undefined || this.oakAfterTheLook || this.cheerAfterTheLook);
      }
      this.wakeTheCloudedPlace(woken);
      if (!this.cloudLook) {
        goOn();
        return;
      }
      this.time.delayedCall(CLOUD_LOOK_HOLD_MS, () => this.lookBackFromTheCloud(woke));
    };
    this.time.delayedCall(this.still ? 0 : FILM_AFTER_LOADING_MS, () => {
      if (this.cloud !== cloud) {
        return;
      }
      const seen = (woken: readonly number[]): void => {
        this.wakeTheCloudedPlace(woken);
        goOn();
      };
      if (this.showFilm('homecoming', { bank: last, progress, player: this.playerTexture }, () => cloud.clear(banks, { opened, awake: seen }))) {
        return;
      }
      audioManager.play('cloudBreath');
      if (!this.still) {
        this.cameras.main.shake(900, 0.0025);
      }
      // Joy's own breath, the square's, is watched where it happens: from beside her.
      if (!this.escort) {
        this.lookAtThePlace(last);
      }
      cloud.breathe(banks, { opened, awake });
    });
    return true;
  }

  /**
   * The camera goes to the place that has come home, if the whole of what
   * stands there is not in the picture (`whereToSeeIt`), so the player sees
   * what they won back rather than reading its name in the corner. Where it is,
   * it is looked at from where the player stands if something waits on the
   * look (`waitedOn`), and otherwise they walk on under its sparkle. Answers
   * how long it takes to get there: nothing where it stays, and with less
   * movement asked for, where it is there at once.
   */
  private lookAtThePlace(bank: number, waitedOn = false): number {
    const camera = this.cameras.main;
    if (this.place.room || this.cloudLook) {
      return 0;
    }
    const { worldView: view } = camera;
    const to = whereToSeeIt(bank, view, { x: 0, y: 0, width: this.place.width * TILE_SIZE, height: this.place.height * TILE_SIZE });
    if (!to && !waitedOn) {
      return 0;
    }
    this.standStill();
    const from = { x: camera.midPoint.x, y: camera.midPoint.y };
    const panMs = to ? Math.min(CLOUD_LOOK_PAN_MS, CLOUD_LOOK_LEAST_PAN_MS + Math.hypot(to.x - from.x, to.y - from.y) * 2) : 0;
    this.cloudLook = { to: to ?? from, offset: { x: camera.followOffset.x, y: camera.followOffset.y }, back: false, panMs };
    camera.stopFollow();
    if (!to) {
      return 0;
    }
    if (this.still) {
      camera.centerOn(to.x, to.y);
      return 0;
    }
    camera.pan(to.x, to.y, panMs, 'Sine.easeInOut');
    return panMs;
  }

  /** Whether a tile of the yard is in the picture. */
  private onScreen(tile: GridPosition): boolean {
    const view = this.cameras.main.worldView;
    const x = (tile.x + 0.5) * TILE_SIZE;
    const y = (tile.y + 0.5) * TILE_SIZE;
    return x > view.x && x < view.right && y > view.y && y < view.bottom;
  }

  /** Back to the player from the place that woke, and the harbour is theirs again; `then` once the camera is home. */
  private lookBackFromTheCloud(then?: () => void): void {
    const look = this.cloudLook;
    if (!look || look.back) {
      then?.();
      return;
    }
    look.back = true;
    const camera = this.cameras.main;
    const home = (): void => {
      camera.startFollow(this.player, true);
      camera.setFollowOffset(look.offset.x, look.offset.y);
      this.cloudLook = null;
      this.afterTheLook();
      then?.();
    };
    // Where following them puts it, in the picture as it is now.
    const to = { x: this.player.x - look.offset.x, y: this.player.y - look.offset.y };
    if (this.still || look.panMs === 0) {
      camera.centerOn(to.x, to.y);
      home();
      return;
    }
    camera.pan(to.x, to.y, look.panMs, 'Sine.easeInOut', true, (_camera: Phaser.Cameras.Scene2D.Camera, progress: number) => {
      if (progress >= 1) {
        home();
      }
    });
  }

  /** Whatever waited for the cloud: the ending, if it is due, or Oak, for a game come back to with him still owed. */
  private afterTheLook(): void {
    if (this.oakAfterTheLook) {
      this.oakAfterTheLook = false;
      this.bossAndThenOak();
    }
    if (this.cheerAfterTheLook) {
      this.cheerAfterTheLook = false;
      this.beginCheer();
    }
  }

  /**
   * The breath has taken these banks' cloud off: their ground is walked on, and
   * whoever lives there, their captions and the builds standing there are back.
   * On the first breath they stand still in the grey until the flash.
   */
  private openTheCloud(open: number): void {
    this.cloudOpen = Math.max(this.cloudOpen, open);
    this.collision = this.place.collision.map((row) => [...row]);
    this.shutTheCloud();
    this.lightTheHearth();
    // The next bank's want comes due as this one wakes, and its keeper is at the shore.
    this.saveManager.giveMissions();
    this.savedGame = this.saveManager.load() ?? this.savedGame;
    this.placeShoreKeeper();
    this.restockHarbourLife();
    this.garden?.destroy();
    this.plantGarden();
    if (!this.figures.has(DAY_CARE_KEEPER.id) && !this.underCloud(DAY_CARE_KEEPER.position)) {
      this.createDayCare();
    }
    if (this.beachBottle.length === 0 && !this.underCloud(BEACH_BOTTLE)) {
      this.placeBeachBottle();
    }
    this.worldLabels.forEach((label) => label.destroy());
    this.worldLabels = [];
    this.createCaptions();
  }

  /**
   * THE BOLTHOLE's fire, which the cloud showed smoking from its chimney while
   * the house was under it (`CLOUD_TEASES`), stays lit once the house is out:
   * the one chimney in the harbour that smokes is the player's own.
   */
  private lightTheHearth(): void {
    if (this.hearth || this.place.room || !this.tilemap || !hearthLit(this.cloudOpen)) {
      return;
    }
    this.hearth = new ChimneySmoke(this, BOLTHOLE_CHIMNEY, HARBOUR_CLOUD_DEPTH + 0.003, TILE_SIZE);
  }

  /** The harbour's own people drawn again, as the cloud has them and nobody's script does: their marks and thoughts with them. */
  private restockHarbourLife(): void {
    this.harbourLife?.destroy();
    this.harbourMarks.forEach((mark) => mark.destroy());
    this.harbourMarks.clear();
    this.thoughts.forEach((thought) => thought.destroy());
    this.thoughts.clear();
    const life = this.harbourLifeOutOfTheCloud();
    this.harbourLife = new HarbourLifeFigures(this, life);
    this.markHarbourGivers(life);
    this.putOutWhatTheyLeft();
  }

  /** What TEAM PLANET left behind them: on the end of a line in the bay (`base/bayShadow.ts`), and by IVY's beds (`base/ivysScarecrow.ts`). */
  private putOutWhatTheyLeft(): void {
    if (!this.bayShadow && hasLifted(BAY_SHADOW_BANK, this.cloudOpen)) {
      this.bayShadow = new BayShadowView(this, this.still);
    }
    if (!this.ivysScarecrow && this.textures?.exists(PLANET_SCARECROWS_TEXTURE) && hasLifted(IVYS_SCARECROW_BANK, this.cloudOpen)) {
      this.ivysScarecrow = new IvysScarecrowView(this, this.still);
    }
    this.hangTheBelt();
  }

  /** Over the door, and over the building it is on: nobody walks behind it, so it never has to go behind anybody. */
  private hangTheBelt(): void {
    const texture = iconTextureKey(itemIconName('champion-belt'));
    if (this.championBelt || !this.textures?.exists(texture) || !hasLifted(BELT_BANK, this.cloudOpen) || !beltIsHome(this.savedGame.raidProgress)) {
      return;
    }
    this.championBelt = this.add.image(BELT_HOOK.x, BELT_HOOK.y, texture).setDepth(atRow(FIGURE_BAND, BATTLE_ARENA_LOT.door.y - 1));
  }

  /**
   * The place has woken: its name goes up, everybody in it looks round, and it
   * rings. Its name is a sign for where they are looking, so not over a player
   * stood somewhere else who was shown it in a film: THE PROMENADE was up over
   * FOSSIL AVENUE (the veteran of 22 Dec 2026, finding 10).
   */
  private wakeTheCloudedPlace(banks: readonly number[]): void {
    const { name, look } = CLOUD_BANKS[banks[banks.length - 1]];
    if (this.escort || this.cloudLook || this.onScreen(look)) {
      this.placeSign?.show(name);
    }
    audioManager.play('cloudFlash');
    for (const figure of this.harbourLifeOutOfTheCloud()) {
      const home = harbourBeatTiles(figure)[0];
      const bank = home ? cloudBankIndexAt(home) : null;
      if (figure.kind !== 'person' || bank === null || !banks.includes(bank) || this.harbourMarks.has(figure.id)) {
        continue;
      }
      const mark = drawEmoteBubble(this, 'exclaim');
      this.harbourMarks.set(figure.id, mark);
      this.time.delayedCall(1_100, () => {
        if (this.harbourMarks.get(figure.id) === mark) {
          mark.destroy();
          this.harbourMarks.delete(figure.id);
        }
      });
    }
    this.placeHarbourMarks();
  }

  /**
   * The keeper of the next bank of the cloud, waiting at its shore while their
   * mission is in hand, what they want in a thought bubble over them
   * (`base/bankMissions.ts`). Nobody in a room, and nobody on a visit.
   */
  private placeShoreKeeper(): void {
    this.dropShoreKeeper();
    const mission = this.place.room || this.visit ? null : keeperAtTheShore(this.savedGame.raidProgress);
    if (!mission) {
      return;
    }
    // Over the cloud, so it reads against it: the bubble is what they want, not where they are.
    this.standTheKeeper(mission, HARBOUR_CLOUD_DEPTH + 0.02);
    const { errand } = mission;
    // Oak, while he is walking the player round: there is one of him, and he
    // is beside them until he goes to stand there (`oakToHisShore`).
    if (
      errand.speaker === OAK_DESIGN &&
      ((this.escort?.oak && !this.escort.oak.gone) || (this.toJoysDoor?.oak && !this.toJoysDoor.oak.gone) || this.oakAtTheHouseDoor || oakWaitsAtTheHouseDoor)
    ) {
      this.oakLeavesHisShore();
    }
  }

  /** A mission's keeper stood on their `shore`, facing as it says, thinking of their thing. */
  private standTheKeeper(mission: BankMission, bubbleDepth: number): void {
    const { shore, facing, errand } = mission;
    const appearance = getWorldCharacterAppearance('npc', errand.speaker);
    const sprite = this.add
      .sprite(shore.x * TILE_SIZE, shore.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET, appearance.textureKey, worldCharacterIdleFrame(appearance, facing))
      .setOrigin(0, 0)
      .setTint(appearance.tint ?? NO_TINT)
      .setDepth(atRow(FIGURE_BAND, shore.y));
    const bubble = this.thinkingOf(errand.itemId, bubbleDepth);
    this.seatThought(bubble, { x: sprite.x, y: sprite.y }, errand.speaker);
    this.shoreKeeper = { mission, sprite, bubble };
  }

  /**
   * There is one of him: Oak waiting at his lab's cloud with his own want is
   * not drawn there while he is beside the player, walking them somewhere.
   * Nothing for any other keeper.
   */
  private oakLeavesHisShore(): void {
    const keeper = this.shoreKeeper;
    if (keeper?.mission.errand.speaker === OAK_DESIGN) {
      keeper.sprite.setVisible(false);
      keeper.bubble.setVisible(false);
    }
  }

  private dropShoreKeeper(): void {
    this.shoreKeeper?.sprite.destroy();
    this.shoreKeeper?.bubble.destroy();
    this.shoreKeeper = null;
  }

  /**
   * The keeper at the shore, spoken to: they turn, and say what they want and
   * where it is - or, with it home already, take it there and then.
   */
  private speakToShoreKeeper(mission: BankMission, at: GridPosition): void {
    // Spoken to by the player Oak is walking to them: they are there.
    const walk = this.walkingWithOak();
    if (walk?.spot && walk.mission === mission && Math.abs(walk.spot.x - at.x) + Math.abs(walk.spot.y - at.y) === 1) {
      this.thereWithOak(walk);
      return;
    }
    const toward = this.towardThePlayer(at);
    const appearance = getWorldCharacterAppearance('npc', mission.errand.speaker);
    this.shoreKeeper?.sprite.setFrame(worldCharacterIdleFrame(appearance, toward));
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    // Joy, while she is the one to see after a raid (`base/oakEscort.ts`): she
    // heals the team, and the cloud goes. Or the POLICEMAN, home with his key.
    if (!this.escort && this.tourKeeperWaits()) {
      this.joySeesYouAlone(mission);
      return;
    }
    // Joy, to a player whose Pokémon fainted before her Center was out of the
    // cloud - a save from before the cloud came in: she heals it where she
    // stands, and then says what she wants. The cloud waits for a raid.
    if (!this.escort && mission.bank === 'center' && this.faintedAtBase()) {
      this.joySeesYouAlone(mission, true);
      return;
    }
    const beat = this.favourHere(mission.errand.giver);
    const back = (): void => {
      this.shoreKeeper?.sprite.setFrame(worldCharacterIdleFrame(appearance, mission.facing));
    };
    // Oak's own want carries his name, as every other line of his does: "My
    // PARCEL's lost on HIGH MOOR." with no name on it was taken for "the blond
    // man with the parcel bubble" by two of five first-hour players, and one of
    // them then thought OAK'S PARCEL was somebody else's (the usability
    // re-test, 15 Dec 2026). The keepers at their own doors are known by them.
    const spoken = mission.errand.speaker === OAK_DESIGN ? (line: string): string => saidBy('OAK', line) : undefined;
    if (beat && beat.kind !== 'ask') {
      this.sayFavour(beat, [at], () => {
        back();
        this.placeShoreKeeper();
      }, () => undefined, spoken);
      return;
    }
    // Said again while it is in hand, it ends on where the thing is - and a
    // thing the last raid lost is where the player fell, not in the hoard.
    const where = saidWhereItIs(mission.errand.asks, mission.errand, this.savedGame.raidProgress);
    const lines = spoken ? where.map(spoken) : where;
    // Oak's own, the first time he is walked up to with it: its ribbon comes down.
    if (mission.errand.speaker === OAK_DESIGN && !this.escort && missionTitle(mission.errand) && !this.missionTold(mission)) {
      const escort: Escort = { phase: 'talking', pause: null, oak: null, spot: null, arrive: () => undefined, mission, joy: null };
      this.escort = escort;
      this.say(lines, [at], () => {
        this.tellMission(mission.errand.id);
        this.stampTheMission(escort, () => {
          this.escort = null;
          back();
        });
      });
      return;
    }
    this.say(lines, [at], () => {
      this.tellMission(mission.errand.id);
      back();
    });
  }

  /** Whether this keeper has said what they want: the save's to know, so CONTINUE does not have it said again. */
  private missionTold(mission: BankMission): boolean {
    return errandRecord(this.savedGame.raidProgress.errands, mission.errand.id)?.told === true;
  }

  /** The harbour's people, but nobody whose beat is still under the cloud. */
  private harbourLifeOutOfTheCloud(): ReturnType<typeof harbourLifeAt> {
    return harbourLifeAt(windowLight(new Date())).filter(
      (figure) => !this.offTheirBeat.has(figure.id) && !harbourBeatTiles(figure).some((tile) => this.underCloud(tile)),
    );
  }

  /**
   * Walking into the cloud: it gives a little, and the first time, the player
   * wonders what is in there. Nothing says it is shut.
   */
  private wonderAtTheCloud(tile: GridPosition): void {
    this.cloud?.bumped(tile);
    if (this.cloudWondered || this.still) {
      return;
    }
    this.cloudWondered = true;
    const bubble = drawEmoteBubble(this, 'question');
    const place = (): void => {
      bubble.setPosition(Math.round(this.player.x + TILE_SIZE / 2 - BUBBLE_WIDTH / 2), Math.round(this.player.y - BUBBLE_HEIGHT + 2));
    };
    place();
    const follow = (): void => place();
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, follow);
    this.time.delayedCall(1_200, () => {
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, follow);
      bubble.destroy();
    });
  }

  public isBlocked(tile: GridPosition): boolean {
    const keeper = this.place.room ? this.place.room.room.keeper?.position : DAY_CARE_KEEPER.position;
    return (
      (this.collision[tile.y]?.[tile.x] ?? true) ||
      (this.railGate?.blocks(tile) ?? false) ||
      this.rivalOn(tile) ||
      this.leaderOn(tile) !== undefined ||
      (keeper !== undefined && keeper.x === tile.x && keeper.y === tile.y) ||
      (this.harbourLife?.holds(tile) ?? false) ||
      (this.garden?.holds(tile) ?? false) ||
      (this.shoreKeeper ? sameTile(tile, this.shoreKeeper.mission.shore) : false) ||
      // His own place, kept for Oak while he walks to it: nobody is stood on it when he gets there.
      (this.oakGoingHome ? sameTile(tile, this.oakGoingHome.mission.shore) : false) ||
      this.walkers.some((walker) => walker.holds(tile))
    );
  }

  /**
   * Whether the player, their partner or the Day-Care man has this tile, for a
   * townsperson deciding where to drift: nobody steps into the player.
   */
  private someoneElseOn(tile: GridPosition): boolean {
    const partnerTile = this.partner?.place.out ? this.partner.place.tile : null;
    return (
      sameTile(tile, this.currentTile) ||
      (this.targetTile !== null && sameTile(tile, this.targetTile)) ||
      (partnerTile !== null && sameTile(tile, partnerTile)) ||
      sameTile(tile, DAY_CARE_KEEPER.position) ||
      this.walkers.some((walker) => walker.holds(tile))
    );
  }

  private onMat(room: BaseRoom): boolean {
    if (room.mat === null || this.currentTile.y !== room.mat.y) {
      return false;
    }
    return Math.abs(this.currentTile.x - room.mat.x) <= (room.screen === 'arena' ? ARENA_MAT_REACH : 0);
  }

  private beginStep(targetTile: GridPosition): void {
    if (this.handingOver) {
      this.handingOver = false;
      this.dressPlayer();
    }
    this.targetTile = targetTile;
    this.stepProgress = 0;
    this.stepDurationMs =
      isPlaytestRun() && this.controls.run.isDown
        ? STEP_DURATION_MS / PLAYTEST_RUN_DIVISOR
        : STEP_DURATION_MS;
    this.stepStart.set(
      this.currentTile.x * TILE_SIZE,
      this.currentTile.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET,
    );
    this.stepEnd.set(targetTile.x * TILE_SIZE, targetTile.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET);
    this.player.play(lookWalkKey(this.playerTexture, this.facing), true);
    this.partner?.follow(this.currentTile, targetTile);
    harbour()?.stepped(targetTile, this.facing);
  }

  private advanceStep(deltaMs: number): void {
    const tick = advanceStepClock(this.stepProgress, deltaMs, this.stepDurationMs);
    this.stepProgress = tick.progress;
    this.setPlayerPosition(
      Phaser.Math.Linear(this.stepStart.x, this.stepEnd.x, this.stepProgress),
      Phaser.Math.Linear(this.stepStart.y, this.stepEnd.y, this.stepProgress),
    );
    if (this.stepProgress < 1 || !this.targetTile) {
      return;
    }
    this.currentTile = this.targetTile;
    this.targetTile = null;
    this.stepCarryMs = tick.overflowMs;
    this.partner?.arrived();
    const room = this.place.room?.room;
    if (this.arena) {
      this.inTheGateMs = isGateTile(this.currentTile) ? 0 : null;
    }
    if (room) {
      if (this.joysBagWaits && sameTile(this.currentTile, BEFORE_JOY)) {
        this.joyTakesItHere();
        return;
      }
      if (this.brocksShowWaits && sameTile(this.currentTile, BEFORE_BROCK)) {
        this.brockShows();
        return;
      }
      const stair = stairAt(room, this.currentTile);
      if (stair) {
        this.climb(room, stair.to);
        return;
      }
      this.wentPastThem();
      return;
    }
    // Onto the spot Oak is walking them to: they stop on it, held keys and all (`thereWithOak`).
    const walk = this.walkingWithOak();
    if (walk?.spot && sameTile(this.currentTile, walk.spot)) {
      this.stepCarryMs = null;
      this.thereWithOak(walk);
      return;
    }
    const door = doorAt(this.currentTile);
    if (door) {
      this.enterRoom(door);
      return;
    }
    // A game from before there was a plate, up to its own front door for the first time since.
    if (this.onTheirDoorstep() && !this.oakAtTheHouseDoor && this.nameIsDueAtTheDoor()) {
      this.facing = 'up';
      this.player.setFrame(getIdleFrame(this.facing));
      this.askOnThePlate(() => this.showMoment());
      return;
    }
    // Off THE BOLTHOLE's doorstep without going in, Oak's own want still to say: "Wait!"
    if (this.oakAtTheHouseDoor && !sameTile(this.currentTile, this.oakAtTheHouseDoor.doorstep)) {
      this.oakCallsYouBack();
      return;
    }
    if (this.wentPastThem()) {
      return;
    }
    this.pickUpBottle(this.currentTile);
  }

  // -- the first chapter, one thing at a time --------------------------------

  /** Whoever has still to ask for the next thing before the player's next raid (`base/firstChapter.ts`), or null with the pit open to them. */
  private whoComesFirst(): BankMission | null {
    const progress = this.savedGame?.raidProgress;
    return !progress || this.visit || isPlaytestRun() ? null : whoComesBeforeThePit(progress);
  }

  /**
   * A step taken with somebody still to ask for the next thing. Out in the yard
   * they are at their shore, and a player going the other way has taken a wrong
   * turning once they are `WALKS_PAST_STEPS` further from them than they have been;
   * in THE RAID ARENA's hall they have gone in without them. Either way they are
   * come after. Says whether they are.
   */
  private wentPastThem(): boolean {
    const mission = this.escort || this.toJoysDoor || this.upTheHall || this.leaving ? null : this.whoComesFirst();
    if (!mission) {
      this.nearestToThem = undefined;
      return false;
    }
    if (this.place.room) {
      return this.arena !== null && Math.abs(this.currentTile.y - ARENA_MAT.y) >= CAUGHT_IN_THE_HALL_STEPS && this.theyComeAfterYou(mission);
    }
    if (this.shoreKeeper?.mission !== mission || !this.shoreKeeper.sprite.visible) {
      return false;
    }
    const steps = straightestPath(this.currentTile, this.facing, mission.shore, (tile) => this.isBlocked(tile))?.length;
    if (steps === undefined) {
      return false;
    }
    this.nearestToThem = Math.min(steps, this.nearestToThem ?? steps);
    return steps > this.nearestToThem + WALKS_PAST_STEPS && this.theyComeAfterYou(mission);
  }

  /** Called after, and not yet caught up with: the "!" over the player, which their green mark gives way to (`settleHeadMark`). */
  private startle(): void {
    this.startled = drawEmoteBubble(this, 'exclaim').setPosition(
      Math.round(this.player.x + TILE_SIZE / 2 - BUBBLE_WIDTH / 2),
      Math.round(this.player.y + CHARACTER_HEAD_PIXEL_Y + lookHeadDrop(this.playerTexture) - BUBBLE_HEIGHT),
    );
  }

  /** Whoever called has caught up with them. */
  private caughtUp(): void {
    this.startled?.destroy();
    this.startled = undefined;
  }

  /**
   * "Hey! Wait!": whoever the player went past runs up to them and asks, as
   * FireRed's Oak runs after a player walking out of PALLET TOWN without him. So
   * nobody is turned back: the way they were going is the way on, and by the time
   * they get there it is open (Olly, 22 Dec 2026, down in the valley for OAK'S
   * PARCEL with OAK still standing in the street with it to ask for).
   *
   * They come from their shore, or in at the hall's door, seen from just off the
   * screen, and go back when they have said it. With nowhere for them to stand they
   * are heard and not seen, and with no way for them to walk they are there: they
   * have always asked by the end of it, so the gate always opens.
   */
  private theyComeAfterYou(mission: BankMission): true {
    const { errand } = mission;
    const name = errandSpeakerName(errand);
    this.walkPlan = null;
    this.stepCarryMs = null;
    this.nearestToThem = undefined;
    this.standStill();
    const escort: Escort = { phase: 'talking', pause: null, oak: null, spot: null, arrive: () => undefined, mission, joy: null };
    this.escort = escort;
    const beside = this.besideThePlayer(true);
    const inTheHall = this.place.room !== null;
    const ask = (walker: ScriptedWalker | null): void => {
      this.caughtUp();
      if (walker) {
        this.turnToward(walker.tile);
        walker.face(facingToward(walker.tile, this.currentTile));
      }
      this.say(errand.asks.map((line) => saidBy(name, line)), walker ? [walker.tile] : [], () => {
        this.tellMission(errand.id);
        this.escort = null;
        this.showMoment();
        if (walker) {
          this.backWhereTheyWait(walker, mission);
        }
        const title = missionTitle(errand);
        if (title) {
          this.putTheRibbonUp({ ...title, icon: itemIconName(errand.itemId) });
        }
      });
    };
    this.say([saidBy(name, COMES_AFTER_YOU)], [], () => {
      if (!beside) {
        ask(null);
        return;
      }
      this.startle();
      const from = inTheHall ? ARENA_MAT : mission.shore;
      const way = this.theirWay(from, inTheHall ? 'up' : mission.facing, beside) ?? [beside];
      const seen = comesIntoSight(way, (tile) => this.onScreen(tile));
      // There is one of them: nobody is left standing at the shore.
      this.dropShoreKeeper();
      const walker = ScriptedWalker.standing(this, errand.speaker, seen[0], facingToward(seen[0], this.currentTile), ESCORT_RUN_MS);
      this.walkers.push(walker);
      this.turnToward(seen[0]);
      walker.walk(seen, () => ask(walker));
    });
    return true;
  }

  /** Having asked, back to where they wait for it: their own shore, or out at the hall's door to it. */
  private backWhereTheyWait(walker: ScriptedWalker, mission: BankMission): void {
    const inTheHall = this.place.room !== null;
    const to = inTheHall ? ARENA_MAT : mission.shore;
    const stands = (): void => {
      if (!inTheHall && !this.shoreKeeper && keeperAtTheShore(this.savedGame.raidProgress) === mission) {
        walker.destroy();
        this.placeShoreKeeper();
      }
    };
    // Held up on their way for so long that they went, they are where they wait.
    if (walker.gone) {
      stands();
      return;
    }
    const way = this.theirWay(walker.tile, walker.facing, to);
    // Back at their shore they stand there; out at the hall's door, or with no way back, they go.
    walker.walk(way ?? [walker.tile], () => (way && !inTheHall ? stands() : walker.fadeOut(stands)), ESCORT_STEP_MS);
  }

  /** The way somebody walks to the player or from them: round them, and round their partner if there is a way round. */
  private theirWay(from: GridPosition, facing: Direction, to: GridPosition): readonly GridPosition[] | null {
    const solid = (tile: GridPosition): boolean => this.isBlocked(tile) || sameTile(tile, this.currentTile);
    return (
      straightestPath(from, facing, to, (tile) => solid(tile) || (this.partner?.standsOn(tile) ?? false)) ??
      straightestPath(from, facing, to, solid)
    );
  }

  // -- the partner -----------------------------------------------------------

  /**
   * The partner, if this save still has one, standing where it would have
   * walked in: behind the player, else beside them (`arrivalPlace`). It fades
   * in with a hop rather than standing there from the first frame, because it
   * has just come in after them - and coming home from a raid, or opening the
   * game, it says hello.
   *
   * Through a door it is not there yet: it comes through after the player, and
   * steps out of the doorway onto the tile they leave with their first step,
   * as a following Pokémon does in the games. Put anywhere at the moment of
   * arrival, it stood in front of them on every mat - the tile behind is the
   * door - and the first step walked through it (the harbour audit, 27 Nov 2026).
   *
   * Fainted, it is in its ball, as a raid's fainted partner is
   * (`world/raidFollower.ts`), and comes out once it is healed
   * (`partnerOutOfItsBall`): walking about green and bright at the rim with the
   * whole team fainted, it said nothing of the wipe (first-hour playtest, 3 Dec 2026).
   */
  private createPartner(data: BaseSceneData): void {
    this.partnerBehindTheDoorMs = data.throughDoor ? 0 : null;
    const partner = partnerOf(this.savedGame.stash);
    if (!partner || partner.pokemon.isFainted) {
      return;
    }
    const place = data.throughDoor
      ? throughTheDoorPlace(this.currentTile, this.facing)
      : arrivalPlace(this.currentTile, this.facing, (tile) => this.partnerCanStand(tile), false, partner.species);
    const fromARaid = data.arrival === 'raid';
    const greeting: PartnerEmote | null =
      fromARaid || data.chose || data.continued || (data.from === undefined && data.room === undefined && data.at === undefined)
        ? partner.pokemon.currentHp * 4 <= partner.pokemon.maxHp || data.raidMood === 'groan'
          ? 'ellipsis'
          : fromARaid
            ? 'heart'
            : 'happy'
        : null;
    // Just chosen at the rail, it is on its way up at the player (`sendOutPartner`). That is hello enough: its
    // smile stood over one of the two on the sill watching it.
    if (data.chose && data.heldView) {
      this.partnerChosen = place;
      return;
    }
    // Home from a raid the house has the floor, and the chirp would talk over it.
    this.partner = new PartnerFigure(this, this.partnerHost(), partner, place, { greeting, quietGreeting: fromARaid });
  }

  /**
   * Through a door, the partner comes behind the player and their first step
   * brings it out (`throughTheDoorPlace`). A player who stands still instead -
   * reading Oak's word on THE BOLTHOLE's step, looking round a room - has it
   * walk out from behind them onto a tile beside them after a breath, so it is
   * never left on the far side of the door (usability test, 12 Dec 2026).
   */
  private partnerFollowsThroughTheDoor(deltaMs: number): void {
    const partner = this.partner;
    if (this.partnerBehindTheDoorMs === null || !partner) {
      return;
    }
    if (partner.place.out || partner.tucking) {
      this.partnerBehindTheDoorMs = null;
      return;
    }
    if (this.targetTile !== null || this.leaving || this.jump) {
      this.partnerBehindTheDoorMs = 0;
      return;
    }
    this.partnerBehindTheDoorMs += deltaMs;
    if (this.partnerBehindTheDoorMs < PARTNER_THROUGH_THE_DOOR_MS) {
      return;
    }
    const place = arrivalPlace(this.currentTile, this.facing, (tile) => this.partnerCanStand(tile), false, partner.species);
    if (place.out) {
      partner.comeOut(place);
      this.partnerBehindTheDoorMs = null;
    }
  }

  /**
   * A partner that was in its ball because it had fainted comes out beside the
   * player the moment it is healed - by Joy at the shore or her counter, by a
   * bed in the ward, by anything that heals it - with a hop. Asked every frame
   * while no partner is out, so no way of healing it can forget to.
   */
  private partnerOutOfItsBall(greeting: PartnerEmote | null = 'happy'): void {
    if (this.partner || this.leaving || this.jump || this.sendOut || this.arrival || this.partnerChosen || this.teamOnTheMachine) {
      return;
    }
    const partner = partnerOf(this.savedGame.stash);
    if (!partner || partner.pokemon.isFainted) {
      return;
    }
    // Beside them where there is room: in front, the player at a counter hides it.
    const place = arrivalPlace(this.currentTile, this.facing, (tile) => this.partnerCanStand(tile), true);
    this.partner = new PartnerFigure(this, this.partnerHost(), partner, place, { greeting });
  }

  /** The player, as the partner reads them (`PartnerHost`). */
  private partnerHost(): PartnerHost {
    return {
      playerTile: () => this.currentTile,
      playerStepping: () => this.targetTile !== null,
      stepProgress: () => this.stepProgress,
      player: this.player,
      playerHeadMark: this.playerHeadMark,
      reading: () => this.dialogBox.visible,
      standingAbout: () => this.targetTile === null && !this.leaving,
      quiet: () => this.inspecting !== null,
      health: () => partnerOf(this.savedGame.stash)?.pokemon ?? null,
    };
  }

  /**
   * Ground a partner may arrive on: inside the place, not solid, nobody on it,
   * and somewhere it can be seen. A doorway is none of the last two - the
   * building's own art is drawn over whoever stands in it, which is what makes
   * walking into one read as going inside - so a partner put there arrived
   * invisible and stayed so until the player moved.
   */
  private partnerCanStand(tile: GridPosition): boolean {
    return (
      tile.x >= 0 &&
      tile.y >= 0 &&
      tile.x < this.bounds.width &&
      tile.y < this.bounds.height &&
      !this.isBlocked(tile) &&
      (this.place.room !== null || doorAt(tile) === undefined) &&
      (this.place.layers.canopy.tiles[tile.y]?.[tile.x] ?? -1) < 0
    );
  }

  /**
   * Out in the harbour, the tile of somebody with a word for the player - a
   * "!" or a thought bubble over them, or the Gym Guide while he turns to
   * watch them (`guideWatching`) - standing just past the partner the player
   * is facing: the key is for them. The partner at heel steps in between as
   * the player walks up, and the Gym Guide was answered by CHARMANDER
   * (fresh-player playtest, 2 Dec 2026).
   */
  private waitingPastThePartner(): GridPosition | undefined {
    const next = nextTileFromDirection(this.currentTile, this.facing);
    if (this.place.room || !this.partnerAt(next)) {
      return undefined;
    }
    const past = nextTileFromDirection(next, this.facing);
    if (this.shoreKeeper && sameTile(past, this.shoreKeeper.mission.shore)) {
      return past;
    }
    const local = this.harbourLife?.at(past);
    if (local?.kind !== 'person') {
      return undefined;
    }
    const wantsAWord = this.harbourMarks.has(local.id) || this.thoughts.has(local.id) || (local.id === GYM_GUIDE_ID && this.guideWatching() !== undefined);
    return wantsAWord ? past : undefined;
  }

  /**
   * The way somebody on `tile` turns to face the player: straight back along
   * the player's facing when the partner stands between them
   * (`waitingPastThePartner`).
   */
  private towardThePlayer(tile: GridPosition): Direction {
    const back: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };
    return directionBetween(tile, this.currentTile) ?? back[this.facing];
  }

  /**
   * Whether `tile` is within two steps of anybody in Oak's walk to Joy and her
   * healing - the player, Oak, Joy, or the shore she waits at - while it plays:
   * the harbour's regulars keep a clock of their own and walk where they walk,
   * so one there is left out of the picture until it is over.
   */
  private onTheEscortsStage(tile: GridPosition): boolean {
    const escort = this.escort;
    if (!escort) {
      return false;
    }
    const cast = [this.currentTile, escort.mission.shore, ...(escort.oak ? [escort.oak.tile] : []), ...(escort.joy ? [escort.joy.tile] : [])];
    return cast.some((at) => Math.abs(at.x - tile.x) <= ESCORT_STAGE_REACH && Math.abs(at.y - tile.y) <= ESCORT_STAGE_REACH);
  }

  /**
   * Home, the partner's bed is its BALL CUSHION (`base/partnerBed.ts`): out in
   * a room of the player's own house with the cushion on the floor, it trots
   * ahead to it, turns round on it and settles, and rests there while the
   * player moves about. The cushion moved, it goes to where it is now; put
   * away, it is at the player's heel on their next step. On the door mat or
   * by the stairs it gets up and trots back to their heel, and goes out with
   * them as it does from anywhere (`tuckIn`).
   */
  private sendThePartnerToBed(): void {
    const partner = this.partner;
    const room = this.place.room;
    if (!partner || !room) {
      return;
    }
    const bed = this.visit ? null : partnerBed(room.home?.placed ?? []);
    const current = partner.bedTile;
    if (!bed) {
      if (current) {
        partner.leaveBed();
      }
      return;
    }
    if (!partner.place.out || partner.tucking || partner.appearing || partner.goingItsOwnWay || this.leaving) {
      return;
    }
    const player = this.targetTile ?? this.currentTile;
    const blocked = (tile: GridPosition): boolean => !this.partnerCanStand(tile);
    if (byTheWayOut(player, room.room)) {
      const path = current ? pathToHeel(partner.place.tile, blocked, player) : null;
      if (path) {
        partner.comeToHeel(path);
      }
      return;
    }
    if (current && sameTile(current, bed)) {
      return;
    }
    const zooming = this.zoomiesDue ? zoomiesWay(partner.place.tile, bed, room.home?.placed ?? [], blocked, player) : null;
    const path = zooming ?? pathToBed(partner.place.tile, bed, blocked, player);
    if (!path) {
      return;
    }
    this.zoomiesDue = false;
    partner.goToBed(bed, path, zooming !== null);
    if (zooming) {
      audioManager.play('partnerHappy');
      this.zoomies = new ZoomiesView(this, this.place, partner.place.tile);
    }
  }

  /** In by the front door on the player's first visit to their own house, with a run in it. */
  private partnerCannotBelieveIt(data: BaseSceneData): boolean {
    const { partner } = this;
    const firstVisit = this.houseKeys() !== '' && this.savedGame.raidProgress.keysLearned?.includes('decorate') !== true;
    return ZOOMIES && !this.still && firstVisit && data.stairsFrom === undefined && data.at === undefined && partner !== null && wearOf(partner.pokemon) !== 'spent';
  }

  /** On its way to its bed with the player in its way, it goes round them. */
  private partnerGoesRoundYou(): void {
    const { partner } = this;
    const rest = partner?.wayToBed ?? [];
    if (!partner || rest.length === 0) {
      return;
    }
    const legs = [this.currentTile, ...(this.targetTile ? [this.targetTile] : [])];
    const round = roundTheirLegs(partner.place.tile, rest, legs, (tile) => !this.partnerCanStand(tile));
    if (round) {
      partner.goRound(round);
    }
  }

  /** Whether the partner is out and standing on `tile`. */
  private partnerAt(tile: GridPosition): boolean {
    return this.partner?.standsOn(tile) ?? false;
  }

  /** Whether the interact key on this room's mat is its keeper's, whoever stands in front. */
  private keeperFromMat(room: BaseRoom): boolean {
    return !this.choosing && room.screen !== null && room.screen !== 'arena' && room.keeper !== null && this.onMat(room);
  }

  /**
   * Facing the partner and pressing the interact key: it turns to the player,
   * says how it is - in its own words, with the bubble over its head - and
   * hops if it has the energy.
   */
  private talkToPartner(): void {
    const partner = this.partner;
    if (!partner) {
      return;
    }
    const place = this.place.room?.room.id ?? 'yard';
    const reaction = partnerReaction(partner.pokemon, place, Math.random());
    partner.lookAtPlayer();
    // Its trick for them, and then how it is over its head: or a hop, where it has no time for one.
    if (!reaction.hops || !partner.showOff(reaction.emote)) {
      if (reaction.hops) {
        partner.hop();
      }
      partner.showBubble(reaction.emote);
    }
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.say([reaction.line], [partner.place.tile]);
  }

  // -- the doors, the rooms and the keepers ----------------------------------

  /**
   * Speaking to whatever is in front of the player.
   *
   * In a room the keeper is spoken to across their counter or face to face,
   * and from the door mat whichever way the player is facing: that is the
   * one-key way to a screen, and nothing else in a room is on the mat. In the
   * yard a door opens from the tile in front of it, so a player who walks *at*
   * a building rather than *into* it is not left pressing keys at a wall.
   * Everything else answers with what it is.
   */
  // -- decorating -------------------------------------------------------------

  /**
   * H in a house: the player's own is picked up to decorate, and somebody
   * else's says why it cannot be - a key that did nothing at all left a
   * visitor wondering whether it was broken (playtest 48).
   */
  private decorateHere(): void {
    if (this.visit) {
      this.say([notYoursToMoveLine(this.visit.ownerName)], []);
      return;
    }
    this.startDecorating();
  }

  /**
   * Picks the house up to decorate it (`base/decorateMode.ts`): the player
   * stands where they are and a cursor takes over, starting on the tile they
   * were facing.
   */
  private startDecorating(): void {
    const built = this.place.room;
    if (!built?.home || this.decor) {
      return;
    }
    this.learnKey('decorate');
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    const faced = nextTileFromDirection(this.currentTile, this.facing);
    const inRoom = faced.x >= 0 && faced.y >= 0 && faced.x < this.place.width && faced.y < this.place.height;
    const layout: Placement[] = built.home.house.map(({ id, room, x, y, facing }) => ({ id, room, x, y, facing }));
    this.decor = new DecorateMode(this.decorateHost(), layout, inRoom ? faced : this.currentTile);
    // Its first line was placed before it was known to be decorating (`hintPlace`).
    this.hintShown = '\u0000';
    this.decor.draw();
    this.readThroughFigures(true);
    this.configureCamera(true);
  }

  /**
   * Decorating, the player and their mark are read through: the cursor starts
   * on the tile they face, which a figure standing below it covers, and a desk
   * put down there was hidden behind their head - the box's count went down
   * and nothing else changed (newcomer bug hunt, 6 Dec 2026).
   */
  private readThroughFigures(through: boolean): void {
    const alpha = through ? PARTNER_VEILED_ALPHA : 1;
    this.player.setAlpha(alpha);
    this.playerHeadMark.setAlpha(alpha);
    this.partner?.setVeiled(through);
  }

  private decorateHost(): DecorateHost {
    const withLayout = (layout: readonly Placement[]): RestoredGame => ({
      ...this.savedGame,
      raidProgress: { ...this.savedGame.raidProgress, homeLayout: [...layout] },
    });
    return {
      scene: this,
      built: () => this.place.room!,
      standing: () => this.currentTile,
      owned: () => ownedFurniture(this.savedGame),
      show: (layout) => this.redrawRoom(withLayout(layout)),
      keep: (layout) => {
        // Written as it lands. With nowhere to write it, the house still
        // stands as arranged for as long as the page is open.
        this.savedGame = this.saveManager.arrangeHome(layout) ?? withLayout(layout);
        this.redrawRoom(this.savedGame);
      },
      // Under a finger every key but OK is on the pad by name already, so only what OK does is drawn.
      showHint: (text) => this.showHint(text, touchPlay() ? (/^\[SPACE\] .*?(?= {2}|$)/.exec(text)?.[0] ?? '') : true),
    };
  }

  /** One frame of decorating: the keys read and handed over, until it is done. */
  private updateDecorating(): void {
    const decor = this.decor;
    if (!decor) {
      return;
    }
    const pressed = (...keys: Phaser.Input.Keyboard.Key[]): boolean =>
      keys.some((key) => this.keyPresses.justPressed(key));
    const move = pressed(this.controls.left, this.controls.a)
      ? { dx: -1, dy: 0 }
      : pressed(this.controls.right, this.controls.d)
        ? { dx: 1, dy: 0 }
        : pressed(this.controls.up, this.controls.w)
          ? { dx: 0, dy: -1 }
          : pressed(this.controls.down, this.controls.s)
            ? { dx: 0, dy: 1 }
            : undefined;
    const going = decor.update({
      move,
      press: this.isInteractionPressed(),
      turn: pressed(this.controls.turn),
      box: pressed(this.controls.boxNext) ? 1 : pressed(this.controls.boxBack) ? -1 : undefined,
      putAway: pressed(this.controls.putAway),
      back: pressed(this.controls.back),
      done: pressed(this.controls.decorate),
    });
    if (!going) {
      decor.destroy();
      this.decor = null;
      this.readThroughFigures(false);
      this.configureCamera(true);
      // A direction still held from moving the cursor is not a step.
      this.spentPresses.spendHeld(this.directionKeys());
      this.showMoment();
    }
  }

  /**
   * The room drawn again where it stands, from this game: a piece of furniture
   * has been picked up or put down. The tiles, the furniture, the collision and
   * the captions all follow, and a partner left standing inside a piece steps
   * out of it.
   */
  private redrawRoom(game: RestoredGame): void {
    const current = this.place.room;
    if (!current) {
      return;
    }
    // At the moment the visit began: whoever was at THE GAME CORNER's cabinets
    // stays for the visit, never stepping onto the tile the player stands on.
    const built = buildRoom(current.room, game, this.roomBuiltAt);
    this.place = { ...this.place, layers: built.layers, collision: built.collision, sources: built.sources, room: built };
    this.collision = built.collision.map((row) => [...row]);
    this.drawMap();
    this.drawFurniture();
    // Not in the player's own house, which is drawn again for every piece of
    // furniture moved, and whose pictures nothing done while decorating changes.
    if (!isHomeRoom(current.room.id)) {
      this.redrawPicturesAndPeople(game, current, built);
    }
    this.worldLabels.forEach((label) => label.destroy());
    this.worldLabels = [];
    this.createRoomCaptions(built);
    // Out of anything put down where it stood - but not off its own bed, a
    // cushion nobody else may stand on (`sendThePartnerToBed`).
    const partnerTile = this.partner?.standingTile();
    const bed = this.visit ? null : partnerBed(built.home?.placed ?? []);
    if (this.partner && partnerTile && this.isBlocked(partnerTile) && !(bed && sameTile(bed, partnerTile))) {
      this.partner.standAt(arrivalPlace(this.currentTile, this.facing, (tile) => this.partnerCanStand(tile), false, this.partner.species));
    }
  }

  /**
   * Opens the quick-phrase list (`harbour/harbourPhrases.ts`): anywhere in the
   * harbour, alone or not, because a regular may answer and so may anybody who
   * walks up while the bubble is still there.
   */
  private openPhrases(): void {
    if (this.choosing) {
      return;
    }
    this.learnKey('talk');
    audioManager.play('select');
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    // An arrow still held from the walk is not a press on the list: unread,
    // it moved the cursor the moment the list opened.
    const { up, down, left, right, w, a, s, d } = this.controls;
    [up, down, left, right, w, a, s, d].forEach((key) => this.keyPresses.justPressed(key));
    this.phrasePicker = new PhrasePicker(
      this,
      HARBOUR_PHRASES.map((phrase) => phrase.words),
      (index) => this.sayPhrase(HARBOUR_PHRASES[index].id),
      // Its keys along its own foot, never on the screen's, where the line
      // stood over the player (the cynic's row 11); the controls bar and the
      // pad still take its letter keys from the hint, kept undrawn.
      PHRASE_LIST_HINT,
      // The one about to speak stays in sight while choosing what to say.
      this.playerOnScreen(),
    );
    this.showHint(PHRASE_LIST_HINT, false);
  }

  private closePhrases(): void {
    this.phrasePicker?.destroy();
    this.phrasePicker = null;
    this.spendAnsweringTap();
  }

  /** The list open: the arrows walk it, SPACE or ENTER says, T or ESC shuts it. */
  private handlePhraseInput(): void {
    const picker = this.phrasePicker!;
    this.showHint(PHRASE_LIST_HINT, false);
    const pressed = (keys: readonly Phaser.Input.Keyboard.Key[]): boolean =>
      keys.some((key) => this.keyPresses.justPressed(key));
    if (pressed([this.controls.talk, this.controls.back])) {
      this.closePhrases();
      audioManager.play('select');
      return;
    }
    if (pressed(this.controls.interact)) {
      picker.say();
      return;
    }
    const direction: Direction | null = pressed([this.controls.left, this.controls.a])
      ? 'left'
      : pressed([this.controls.right, this.controls.d])
        ? 'right'
        : pressed([this.controls.up, this.controls.w])
          ? 'up'
          : pressed([this.controls.down, this.controls.s])
            ? 'down'
            : null;
    if (direction && picker.move(direction)) {
      audioManager.play('select');
    }
  }

  /**
   * Says a phrase: up over this player at once, to everybody else in the place
   * (`HarbourLink.say`), and maybe answered by the nearest regular. Too soon
   * after the last and it is not said, and the list stays open to say so.
   */
  private sayPhrase(phrase: HarbourPhraseId): void {
    const talk = harbourTalk();
    if (!talk.say(phrase, this.frameTime)) {
      audioManager.play('denied');
      return;
    }
    harbour()?.say(phrase);
    const watcher = this.regularsWatcher();
    if (watcher) {
      talk.answer(
        phrase,
        this.frameTime,
        (harbourRegulars()?.figures(watcher.place) ?? []).map((figure) => ({
          id: figure.id,
          steps: Math.abs(figure.tile.x - this.currentTile.x) + Math.abs(figure.tile.y - this.currentTile.y),
        })),
        Math.random,
      );
    }
    audioManager.play('confirm');
    this.closePhrases();
    this.showMoment();
  }

  /**
   * This player's own phrase over their head while it is up: over their own
   * hand if that is up too, and lifted clear of every name plate and bubble
   * beside them, as their hand is (`placeOwnWave`).
   */
  private settleOwnBubble(): void {
    const saying = harbourTalk().saying(OWN_SPEAKER, this.frameTime);
    if (!saying) {
      this.ownBubble?.destroy();
      this.ownBubble = null;
      return;
    }
    this.ownBubble ??= new SpeechBubble(this);
    this.ownBubble.say(saying);
    const centreX = this.player.x + TILE_SIZE / 2;
    const head = this.player.y + CHARACTER_HEAD_PIXEL_Y + lookHeadDrop(this.playerTexture);
    // Over the chevron that marks this player, as their hand is.
    const tipY = Math.round(this.ownWave ? this.ownWave.bubble.y - 1 : head - OWN_WAVE_LIFT - 1);
    const width = this.collision[0].length * TILE_SIZE;
    // And clear of the note or heart over a partner standing beside them.
    const emote = this.partner?.bubbleRect();
    const box = this.ownBubble.place(centreX, tipY, width, [...(this.harbourFigures?.bubbleRects() ?? []), ...(emote ? [emote] : [])]);
    // And no name is drawn under it: their own bubble over anybody's plate is the plate's to give up.
    this.harbourFigures?.clearNamesUnder(box);
  }

  /**
   * Waves at another player standing on `target` in the shared harbour: a hand
   * goes up over this player, and over them on every screen in the place
   * (`HarbourLink.wave`). Facing somebody, the key is for them, so it is spent
   * even while the last wave is still up.
   */
  private waveAt(target: GridPosition): boolean {
    const shared = harbour();
    const other = shared?.figuresHere().find((figure) => sameTile(figure.toward ?? figure.tile, target));
    if (!shared || !other) {
      return false;
    }
    if (shared.wave(other.id)) {
      this.ownWave?.bubble.destroy();
      this.ownWave = { bubble: drawEmoteBubble(this, 'wave'), ms: 0 };
      this.placeOwnWave();
      audioManager.play('harbourWave');
    }
    return true;
  }

  /**
   * Where the harbour's regulars can be seen from: the yard, or a keeper's
   * room they call in - never the player's own house, nor somebody else's.
   */
  private regularsWatcher(): RegularsWatcher | null {
    const room = this.place.room?.room;
    if (this.visit) {
      return null;
    }
    if (!room) {
      return { place: 'yard', player: this.currentTile };
    }
    if (!room.mat || !(SHARED_HARBOUR_ROOMS as readonly string[]).includes(room.id)) {
      return null;
    }
    return {
      place: room.id as RegularsWatcher['place'],
      player: this.currentTile,
      room: { collision: this.place.collision, mat: room.mat },
    };
  }

  /**
   * This player's own hand, up over their head while it is up - and lifted
   * over the name plate of whoever they are waving at, which stands over the
   * tile next door and is wider than it: the hand covered the first letters
   * of the name it was waving at.
   */
  private placeOwnWave(): void {
    if (!this.ownWave) {
      return;
    }
    const x = Math.round(this.player.x + TILE_SIZE / 2 - BUBBLE_WIDTH / 2);
    let y = Math.round(this.player.y + CHARACTER_HEAD_PIXEL_Y + lookHeadDrop(this.playerTexture) - BUBBLE_HEIGHT - OWN_WAVE_LIFT);
    for (const plate of this.harbourFigures?.plateRects() ?? []) {
      const across = x < plate.x + plate.width && x + BUBBLE_WIDTH > plate.x;
      if (across && y < plate.y + plate.height && y + BUBBLE_HEIGHT > plate.y) {
        y = plate.y - BUBBLE_HEIGHT;
      }
    }
    this.ownWave.bubble.setPosition(x, y);
  }

  private settleOwnWave(deltaMs: number): void {
    if (!this.ownWave) {
      return;
    }
    this.ownWave.ms += deltaMs;
    if (this.ownWave.ms >= WAVE_SHOWN_MS) {
      this.ownWave.bubble.destroy();
      this.ownWave = null;
      return;
    }
    this.placeOwnWave();
  }

  private tryInteract(): void {
    const room = this.place.room?.room;
    const target = this.waitingPastThePartner() ?? nextTileFromDirection(this.currentTile, this.facing);
    if (this.readPlaytestBoard(target)) {
      return;
    }
    // The partner first - facing it is facing it on purpose, so a key pressed
    // at it is meant for it - except on a keeper's mat. The partner arrives in
    // front of the player there, so nobody turned to it, and the keeper is one
    // key from the door: on the prize window's mat the first SPACE went to the
    // partner, and threw (found by tools/playtest/prizeWindow.mjs).
    if (this.partnerAt(target) && !(room && this.keeperFromMat(room))) {
      this.talkToPartner();
      return;
    }
    // Oak by THE BOLTHOLE's door, his own want still to say: spoken to, he says it.
    if (this.oakAtTheHouseDoor && sameTile(target, this.oakAtTheHouseDoor.oak.tile)) {
      this.oakCallsYouBack();
      return;
    }
    if (room && this.choosing) {
      this.chooseAt(room, target);
      return;
    }
    if (room) {
      if (room.screen === 'arena') {
        // Nobody's screen opens from the mat in here: the room is the screen.
        if (servesFrom(room, target)) {
          this.speakToMarshal(room);
          return;
        }
      } else if (room.screen && (this.onMat(room) || servesFrom(room, target))) {
        this.speakToKeeper(room, room.screen);
        return;
      }
      if (this.rivalOn(target)) {
        this.speakToRival();
        return;
      }
      const leader = this.leaderOn(target);
      if (leader) {
        this.speakToLeader(leader.gym);
        return;
      }
      if (this.askAboutVisitor(target) || this.waveAt(target)) {
        return;
      }
      if (this.facesTheStands(target)) {
        this.waveAtTheStands();
        return;
      }
      if (this.atTelescope(target)) {
        this.lookThroughTelescope();
        return;
      }
      if (this.hallDoorsBar(target)) {
        this.pushTheDoors();
        return;
      }
      const thing = this.thingFaced(target);
      // A visitor looks round and touches nothing that is the owner's to use -
      // asked before anything opens, because MY PC opened the visitor's own
      // boxes and closing them took the visitor home, ending the visit without
      // a word (the multiplayer bug hunt of 12 Nov 2026).
      if (
        this.visit &&
        thing &&
        (thing.does !== undefined ||
          thing.opens === 'games' ||
          thing.opens === 'wardrobe' ||
          thing.opens === 'chest')
      ) {
        this.say([notYoursLine(this.visit.ownerName)], [target]);
        return;
      }
      if (thing?.opens === 'bench' || thing?.opens === 'rack' || thing?.opens === 'locker') {
        this.openHallPanel(thing.opens);
        return;
      }
      // Off in the explorer run and a map maker's TRY IT, where there is no
      // room service to ask: the board is read as any thing is.
      if (thing?.opens === 'friend' && friendRoomsOffered() && !this.visit) {
        this.askAtTheFriendBoard();
        return;
      }
      // Somebody standing at the rail is spoken to before the rail is looked
      // over: Oak beside the runner answered with the jump's question.
      if (thing?.lines && this.place.room?.people?.some((person) => sameTile(person.tile, target))) {
        // Oak waiting at the rail says his line, then shows his board as it stands.
        if (thing.reads === 'board') {
          this.readTheBoard([target], thing.lines);
          return;
        }
        this.say(thing.lines, [target]);
        return;
      }
      // Anywhere on the rim, whichever way along it the player happens to be
      // facing: they turn to the fence and look over.
      if (this.arena && isAtRim(this.currentTile)) {
        this.lookDown();
        return;
      }
      const cabinet = this.place.room?.cabinet;
      if (thing?.opens === 'wall-map') {
        this.openWallMap(room);
        return;
      }
      if (thing?.opens === 'chest') {
        this.openChest();
        return;
      }
      if (thing?.reads === 'board') {
        this.readTheBoard([target]);
        return;
      }
      if (thing?.opens === 'ladder') {
        this.openWorkshop();
        return;
      }
      if (thing?.opens === 'list') {
        this.openBillsShop();
        return;
      }
      // A chalked bay is the workshop with its machine between the two of them.
      if (thing?.chalked) {
        this.openWorkshop(thing.chalked);
        return;
      }
      if (thing?.good) {
        this.billNames(thing.good, [target]);
        return;
      }
      if (thing?.cabinetUnit !== undefined) {
        const index = this.oddityToStartAt(target, thing.cabinetUnit);
        if (index === undefined) {
          this.say([EMPTY_CABINET_LINE], [target]);
          return;
        }
        audioManager.play('select');
        this.player.stop();
        this.player.setFrame(getIdleFrame(this.facing));
        this.inspect({ index, by: 'keys' });
        return;
      }
      if (thing?.crated && cabinet) {
        this.say([cratesLine(cabinet.layout, cabinet.oddities, new Date())], [target]);
        return;
      }
      if (thing?.does === 'sleep') {
        this.sleep(thing.lines ?? [], [target]);
        return;
      }
      if (thing?.does === 'tree' && TREE_LIGHTS) {
        this.lightTheTree(thing.lines ?? [], target);
        return;
      }
      if (thing?.does === 'fossil') {
        this.workFossilMachine([target]);
        return;
      }
      if (thing?.does === 'chart-keeper') {
        this.speakToMarlow(room, [target]);
        return;
      }
      if (thing?.does === 'chart-wall') {
        this.workChartWall([target]);
        return;
      }
      if (thing?.opens === 'games') {
        this.openGames();
        return;
      }
      if (thing?.opens === 'wardrobe') {
        this.openBoutique('wardrobe');
        return;
      }
      if (thing?.opens === 'pokemon-jump') {
        this.openGameCorner('jump');
        return;
      }
      if (thing?.opens === 'berry-picking') {
        this.openMinigame('berry-picking');
        return;
      }
      if (thing?.opens === 'book' && thing.book) {
        this.openBook(thing.book);
        return;
      }
      if (thing?.opens === 'pokedex') {
        this.openPokedex();
        return;
      }
      if (thing) {
        this.say(thing.lines ?? [thingLine(thing.name, thing.note)], [target]);
      }
      return;
    }
    // Nobody answers out of the cloud, and nothing in it is read or opened: it
    // gives, as it does walked into. The DAY-CARE MAN did business through it a
    // mission before anybody had seen him (playtest, 22 Dec 2026).
    if (this.underCloud(target)) {
      this.wonderAtTheCloud(target);
      return;
    }
    if (this.waveAt(target)) {
      return;
    }
    if (this.pickUpBottle(target)) {
      return;
    }
    const door = doorAt(target);
    if (door && isHouseDoor(door) && this.plateIsBare() && this.askOnThePlate(() => this.showMoment())) {
      return;
    }
    if (door) {
      this.enterRoom(door);
      return;
    }
    if (this.shoreKeeper && sameTile(target, this.shoreKeeper.mission.shore)) {
      // With the ribbon they have just given still up, one more OK is for that, and not to be told it all again.
      if (this.missionStamp && this.missionStamp.given === missionTitle(this.shoreKeeper.mission.errand)?.number) {
        return;
      }
      this.speakToShoreKeeper(this.shoreKeeper.mission, target);
      return;
    }
    const local = this.harbourLife?.at(target);
    // A favour first: somebody who wants something fetched says so before
    // anything else they have to say.
    if (local?.kind === 'person' && this.speakForFavour(local, target)) {
      return;
    }
    // THE TRADER says what he is after, and his mat is who he has for it.
    if (local?.id === TRADER_ID) {
      this.harbourLife?.face(local.id, this.towardThePlayer(target));
      this.say(traderLines(this.freshGame().raidProgress.tradesMade ?? []), [target], () =>
        this.openTrader(),
      );
      return;
    }
    if (local?.id === SAILOR_ID) {
      this.harbourLife?.face(local.id, this.towardThePlayer(target));
      const log = seagallopLines(this.savedGame.raidProgress.raidRecord);
      const rumour = this.hearRumour('sailor');
      const told = rumour ? [...log, rumour] : log;
      this.say(told, [target]);
      return;
    }
    if (local?.id === CAPTAIN_ID) {
      this.harbourLife?.face(local.id, this.towardThePlayer(target));
      // After dark the glass also catches something nobody can explain (`world/rumours.ts`).
      const light = windowLight(new Date());
      const sighting = light === 'night' ? this.hearRumour('spyglass') : undefined;
      const sights = spyglassLines(light, spyglassLooks, isDawn(new Date()), sawThemGoOver(missionsDone(this.savedGame.raidProgress), this.savedGame.raidProgress.trainersPaid));
      this.say(sighting ? [...sights, sighting] : sights, [target]);
      spyglassLooks += 1;
      return;
    }
    if (local?.id === GYM_GUIDE_ID) {
      this.harbourLife?.face(local.id, this.towardThePlayer(target));
      const lines = gymGuideLines(this.savedGame.raidProgress);
      // A new gym honour, noticed once (`look/gymHonours.ts`), said in place of
      // his word on the raid, as first words are: once he opens his mouth.
      const noticed = gymGuideHonourNews(this.savedGame.raidProgress);
      if (noticed) {
        this.hearFirstWords(noticed);
      }
      // And he has had his word on the raid: he stops watching the player go
      // by until the next one, and says the same again if asked.
      const raid = raidToWelcome(this.savedGame.raidProgress);
      if (raid) {
        this.welcomeHome(raid.at);
      }
      this.say(lines, [target], () => this.offerTheReel());
      return;
    }
    if (local?.id === PORTER_ID) {
      this.harbourLife?.face(local.id, this.towardThePlayer(target));
      // His "!" goes once his first line is up, read to the end or not.
      this.say(porterLines(this.beachBottle.length > 0, this.raidsGoneOn()), [target], undefined, () => this.clearHarbourMark(PORTER_ID));
      return;
    }
    if (local?.id === WARDEN_ID) {
      this.harbourLife?.face(local.id, this.towardThePlayer(target));
      const teeth = errandRecord(this.savedGame.raidProgress.errands, 'gold-teeth')?.status === 'completed';
      this.say(wardenLines(teeth), [target]);
      return;
    }
    if (local?.id === READER_ID) {
      this.harbourLife?.face(local.id, this.towardThePlayer(target));
      const bookBack = errandRecord(this.savedGame.raidProgress.errands, 'library-book')?.status === 'completed';
      this.say(readerLines(bookBack), [target]);
      return;
    }
    if (local?.id === COURSE_KEEPER_ID) {
      this.harbourLife?.face(local.id, this.towardThePlayer(target));
      // Spoken to, he opens the course at once: who goes round, and what it
      // asks, are the course's own first moments (the harbour audit, 27 Nov 2026).
      this.openMinigame('field-course');
      return;
    }
    if (local?.id === ANGLER_ID) {
      this.harbourLife?.face(local.id, this.towardThePlayer(target));
      const lines = anglerLines(harbourRodLent || this.hasHarbourRod(), this.harbourCatchNames());
      harbourRodLent = true;
      const rumour = this.hearRumour('angler');
      this.say(rumour ? [...lines, rumour] : lines, [target]);
      return;
    }
    if (local) {
      // Spoken to, a person turns to look back; a Pokemon cries first.
      if (local.kind === 'person') {
        this.harbourLife?.face(local.id, this.towardThePlayer(target));
      } else {
        this.harbourLife?.cry(local);
      }
      this.say(local.lines, [target]);
      return;
    }
    const kept = this.garden?.at(target);
    if (kept) {
      this.meetGardenPokemon(kept, target);
      return;
    }
    if (sameTile(target, DAY_CARE_KEEPER.position)) {
      this.speakToDayCareMan(target);
      return;
    }
    const fixture = this.fixtures.find(
      (standing) => standing.at.x === target.x && standing.at.y === target.y,
    );
    if (fixture) {
      this.say([thingLine(fixture.name, fixture.note)], [target]);
      return;
    }
    // THE FIELD-MOVE COURSE's gate runs the course, and its TIME BOARD is read.
    if (COURSE_GATE_FRONT.some((tile) => sameTile(tile, target))) {
      this.openMinigame('field-course');
      return;
    }
    // THE POINT's coin telescope is looked through, out to sea.
    if (!this.place.room && sameTile(target, COIN_TELESCOPE)) {
      this.lookOutToSea();
      return;
    }
    const poster = this.posterAt(target);
    if (poster) {
      this.readPoster(poster, target);
      return;
    }
    const landmark = HARBOUR_LANDMARKS.find((each) => landmarkFaced(each, target));
    // THE PROMENADE's outdoor games: facing a game's board plays it.
    if (landmark && OUTDOOR_GAME_LANDMARKS.includes(landmark)) {
      this.openMinigame(landmark.id as OutdoorGameId);
      return;
    }
    if (landmark?.id === 'time-board') {
      this.say(timeBoardLines(this.freshGame().raidProgress, new Date()), [target]);
      return;
    }
    if (landmark) {
      this.say([thingLine(landmark.name, landmark.note)], [target]);
      return;
    }
    if (this.canFishAt(target)) {
      this.castInto(target);
      return;
    }
    const sign = BASE_SIGNS.find((each) => each.x === target.x && each.y === target.y);
    if (sign?.knocks && harbourHouses()) {
      this.readKnockSign(target);
      return;
    }
    if (sign) {
      // The harbour's board has today's notice pinned on top of its own words,
      // so a player back from a raid reads what is new before what they know.
      // Under it, a rumour about one of the vale's secrets (`world/rumours.ts`).
      const rumour = sign === NOTICE_BOARD ? this.hearRumour('board') : undefined;
      // The town map board names only what is out of the cloud.
      const lines =
        sign === NOTICE_BOARD
          ? [`TODAY'S NOTICE: ${noticeFor(new Date())}`, ...(rumour ? [rumour] : []), ...sign.lines]
          : sign === SQUARE_MAP
            ? squareMapLines((tile) => !this.underCloud(tile))
            : sign.lines;
      this.say(lines, [target]);
      return;
    }
    // Nothing in front, and the partner beside or behind: it is who the key is
    // for. A step onto it swaps places now rather than turning to face it
    // (AI playtests, 22 Nov 2026), so it is mostly at the player's back.
    const partnerTile = this.partner?.standingTile();
    if (partnerTile && Math.abs(partnerTile.x - this.currentTile.x) + Math.abs(partnerTile.y - this.currentTile.y) === 1) {
      this.talkToPartner();
    }
  }

  /**
   * OK, pressed standing about: whatever is in front of the player, but not the
   * words they have only just put away from this very place. Tapped through, JOY
   * said hello fourteen times on her mat and the partner went on for twenty
   * boxes, with no way to tell what was holding them (`input/pressedAgain.ts`).
   */
  private pressOk(): void {
    const { x, y } = this.currentTile;
    const spot = `${this.place.room?.room.id ?? 'yard'}:${x},${y}:${this.facing}`;
    if (this.sameWords.isFor(spot, this.time.now)) {
      return;
    }
    this.tryInteract();
    if (this.dialogBox.visible || this.boxQuestion) {
      this.sameWords.answered(spot);
    } else {
      this.sameWords.forget();
    }
  }

  /**
   * The same two-beat rule the raid's dialogue has: the first press finishes
   * the line being typed, the second moves on. The press that answers a box is
   * spent on answering it, so a direction key still held when it closes does
   * not also walk a tile.
   */
  private handleDialogInput(): void {
    if (this.keyPresses.justPressed(this.controls.back)) {
      this.skipTalk();
      return;
    }
    const clicked = this.boxClicked;
    this.boxClicked = false;
    if (!this.isInteractionPressed() && !clicked) {
      return;
    }
    this.spentPresses.spendHeld(this.directionKeys());
    if (this.dialogBox.isCurrentMessageComplete) {
      audioManager.play('textAdvance');
      this.dialogBox.advance();
      const then = this.dialogBox.visible ? null : this.afterSaid;
      if (then) {
        this.afterSaid = null;
        then();
      }
      return;
    }
    this.dialogBox.skip();
  }

  /** ESC, past everything still to be said: on to whatever the talk was on its way to. */
  private skipTalk(): void {
    this.spentPresses.spendHeld(this.directionKeys());
    audioManager.play('textAdvance');
    this.dialogBox.dismiss();
    const then = this.afterSaid;
    this.afterSaid = null;
    then?.();
  }

  /**
   * Puts lines up in the dialogue box; `then` runs once the last of them has
   * been read and the box is down - a sign that opens something after it has
   * spoken (the knock sign's list of players).
   */
  private say(
    lines: readonly string[],
    about: readonly GridPosition[],
    then?: () => void,
    onLineShown?: (index: number) => void,
  ): void {
    this.afterSaid = then ?? null;
    this.talkingWithSomebody = about.length > 0;
    this.speaking?.with(about);
    this.seatSpeech(about);
    this.dialogBox.showMessages([...lines], onLineShown);
  }

  /** The box where it covers nobody and nothing it is about, if either end of the screen can. */
  private seatSpeech(about: readonly GridPosition[]): void {
    this.seatedClearOf = about;
    const box = speechBox(this.scale);
    const seat = placeDialog({
      viewHeight: this.scale.height,
      box,
      margin: box.margin,
      // The player is always one of the two in a conversation: the box keeps
      // clear of them as well as of whoever it is about, where each is drawn.
      about: [...about, this.currentTile].map((tile) => this.worldOnScreen(figureRect(tile))),
    });
    this.dialogBox.setY(seat.y);
  }

  /**
   * FAVOURS (`ui/favourRoom.ts`), over a harbour that stands still while it is
   * up: everybody who has asked for something comes up round the player on the
   * very ground they are on, looked at when the player wants to rather than
   * said at them.
   */
  private openFavours(): void {
    if (this.leaving || this.favoursScreen || this.choosing) {
      return;
    }
    this.learnKey('favours');
    this.placeSign?.takeDown();
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    audioManager.play('menuOpen');
    const game = this.savedGame;
    // Nobody under the harbour's cloud is listed, even from inside a room.
    const lifted = cloudBanksLifted(game.raidProgress);
    const entries = favourEntries(
      game.raidProgress,
      (itemId) => game.stash.itemCount(itemId),
      raidsDeployed(game.raidProgress),
      (tile) => !isUnderCloud(tile, lifted),
    );
    this.favoursScreen = openFavourRoom(
      this,
      entries,
      () => {
        this.favoursScreen = null;
        // The screen kept every key to itself, so a key the yard saw go down
        // before it opened never came back up here.
        this.input.keyboard?.resetKeys();
        this.spentPresses.spendHeld(this.directionKeys());
        audioManager.play('menuClose');
        this.showMoment();
      },
      this.hereWithYou(),
    );
  }

  /** The ground the player is on, what they have on and who is at their heel, for a screen that is stood there (`ui/roomFigures.ts`). */
  public hereWithYou(at: GridPosition = this.currentTile): RoomPlace {
    const { sources, layers } = this.place;
    return {
      ground: groundTileRound(this.textures, sources, { ground: layers.ground.tiles, overlay: layers.overlay.tiles }, at, (x, y) => this.collision[y]?.[x] === false),
      player: this.playerTexture,
      partner: this.partner?.figureTexture,
      partnerIs: this.partner ? getSpeciesById(this.partner.species) : undefined,
    };
  }

  /**
   * The PLAYTEST BOARD (`dev/playtestBoard.ts`), in the explorer run only: a
   * sign stamped on the lawn by the landing and made solid while it stands.
   */
  private raisePlaytestBoard(): void {
    if (this.place.room || !isPlaytestRun()) {
      return;
    }
    const { x, y } = PLAYTEST_BOARD_TILE;
    this.collision[y][x] = true;
    // FireRed's TRAINER TIPS board, which no other sign in the yard is, named
    // by a caption seated as every other is: a plate nailed over it hid the
    // board, read as a player's name and covered the Pokémon Center's caption
    // (playtest 50).
    const sign = BASE_TILESET.props.playtestBoard.cells[0];
    this.tilemap?.getLayer('base-detail')?.tilemapLayer?.putTileAt(sign.tile, x, y);
  }

  /** Whether the tile faced is the PLAYTEST BOARD, and if it is, its screen goes up. */
  private readPlaytestBoard(target: GridPosition): boolean {
    if (this.place.room || !isPlaytestRun() || !sameTile(target, PLAYTEST_BOARD_TILE) || this.favoursScreen) {
      return false;
    }
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    audioManager.play('menuOpen');
    // It stands in the favours list's slot: one side panel over the yard at a
    // time, held still under it the same way (and the class the lean measures).
    this.favoursScreen = openPlaytestBoard(
      this,
      playtestHour(),
      (action) => this.actOnPlaytestBoard(action),
      () => {
        this.favoursScreen = null;
        this.input.keyboard?.resetKeys();
        this.spentPresses.spendHeld(this.directionKeys());
        audioManager.play('menuClose');
        this.showMoment();
      },
      { covers: (gamePixels) => this.coverTheView(gamePixels), frame: () => undefined },
    );
    return true;
  }

  /** What a row of the PLAYTEST BOARD does: every one but PLAY starts the harbour again where it sends the player. */
  private actOnPlaytestBoard(action: PlaytestBoardAction): void {
    const here = (savedGame: RestoredGame): BaseSceneData => ({ savedGame, at: { ...this.currentTile } });
    switch (action.kind) {
      case 'game': {
        const game = PLAYTEST_GAMES.find((each) => each.id === action.game);
        if (
          game?.opens === 'berry-picking' ||
          game?.opens === 'field-course' ||
          game?.opens === 'derby' ||
          game?.opens === 'dig' ||
          game?.opens === 'fishing-derby'
        ) {
          this.openMinigame(game.opens);
        } else if (game) {
          this.openGameCorner(game.opens);
        }
        return;
      }
      case 'hour':
        setPlaytestHour(action.hour);
        this.goTo(here(this.freshGame()), 'confirm');
        return;
      case 'new-day': {
        const game = this.freshGame();
        const next: RestoredGame = { ...game, raidProgress: withNewDay(game.raidProgress) };
        this.saveManager.save(next);
        this.goTo(here(next), 'confirm');
        return;
      }
      case 'room':
        this.goTo({ savedGame: this.freshGame(), room: action.room }, 'interiorEnter');
        return;
      case 'stand': {
        if (action.bench === 'weak') this.saveManager.chooseBench(practiceToLoseBench(this.freshGame().stash));
        const game = this.freshGame();
        this.goTo({ savedGame: game, room: action.room, at: action.at ?? practiceSpot(game.raidProgress), facing: action.facing }, 'interiorEnter');
        return;
      }
      case 'place': {
        const place = HARBOUR_PLACES.find((each) => each.id === action.place);
        if (place) {
          const game = this.freshGame();
          this.goTo({ savedGame: game, at: placeLanding(place, game.raidProgress.workshopUpgrades) }, 'confirm');
        }
        return;
      }
    }
  }

  /**
   * THE CHEST in THE BOLTHOLE: its lid thrown back for a moment, then what it
   * holds, on the screen B opens anywhere, what never leaves home as well. The
   * lid shuts again as the screen closes.
   */
  private openChest(): void {
    if (this.leaving || this.choosing || this.chestOpening) {
      return;
    }
    this.chestOpening = true;
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    audioManager.play('cacheOpen');
    this.chestImage?.setFrame(STORAGE_CHEST_SHEET.open);
    this.time.delayedCall(CHEST_LID_MS, () => {
      this.chestOpening = false;
      this.openThings(true);
    });
  }

  /**
   * BAG (`scenes/ThingsScene.ts`): the pack hung open over the chest, on B
   * anywhere in the harbour, at the hall's rack and off RESCUE's board. In the
   * hall it is the pack the rack has out. Coming back, the save is read again,
   * because a disc or a stone may have been used.
   */
  private openThings(chest = false): void {
    if (this.leaving || this.choosing) {
      return;
    }
    this.learnKey('things');
    this.placeSign?.takeDown();
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    audioManager.play('menuOpen');
    this.events.once(Phaser.Scenes.Events.RESUME, () => {
      this.chestImage?.setFrame(STORAGE_CHEST_SHEET.shut);
      this.input.keyboard?.resetKeys();
      this.spentPresses.spendHeld(this.directionKeys());
      this.savedGame = this.saveManager.load() ?? this.savedGame;
      // In the hall what was packed stands on the rack and the pack chosen is
      // on the player's back, as it does after the hall's own panels.
      if (this.kit) {
        this.dressPlayer();
        this.furniture?.show(this.kit.flow, partnerOf(this.savedGame.stash)?.id ?? null);
        this.sayStationNotes();
      }
      this.edge?.refresh();
      this.showMoment();
      // P on the bag, or its TEAM board, goes on to TEAM; its other board to
      // RESCUE.
      if (thenTeam) {
        this.time.delayedCall(0, () => this.openTeam({ chest, give: giveOnTeam }));
      } else if (thenRescue) {
        this.time.delayedCall(0, () => this.openHallPanel('locker'));
      }
    });
    let thenTeam = false;
    let thenRescue = false;
    // U on a piece of gear: TEAM opens with it in hand.
    let giveOnTeam: string | undefined;
    this.scene.pause();
    this.scene.launch('things', {
      pausedBase: true,
      openTeam: (give) => {
        thenTeam = true;
        giveOnTeam = give;
      },
      ...(this.kit ? { flow: this.kit.flow } : {}),
      ...this.rescueOnTheRail(chest, () => {
        thenRescue = true;
      }),
      ...(chest ? { chest } : {}),
    } satisfies ThingsSceneData);
  }

  /**
   * TEAM (`scenes/TeamScene.ts`): who is coming, on the bench by the gate, and
   * everybody at home on the lawn, on P anywhere in the harbour, at the hall's
   * bench and off BAG's and RESCUE's boards. In the hall it is the bench itself,
   * so it is stood with whoever was chosen on the way back. `chest` is that it
   * was come to from THE CHEST at home, whose lid stays up, and `give` something
   * out of the bag to be given to one of them.
   */
  private openTeam({ chest = false, give }: { readonly chest?: boolean; readonly give?: string } = {}): void {
    if (this.leaving || this.choosing) {
      return;
    }
    this.learnKey('team');
    this.placeSign?.takeDown();
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    audioManager.play('menuOpen');
    if (chest) {
      this.chestImage?.setFrame(STORAGE_CHEST_SHEET.open);
    }
    this.events.once(Phaser.Scenes.Events.RESUME, () => {
      this.chestImage?.setFrame(STORAGE_CHEST_SHEET.shut);
      this.input.keyboard?.resetKeys();
      this.spentPresses.spendHeld(this.directionKeys());
      this.savedGame = this.saveManager.load() ?? this.savedGame;
      if (this.kit) {
        this.furniture?.show(this.kit.flow, partnerOf(this.savedGame.stash)?.id ?? null);
        // THE BENCH's caption says who is coming as it now stands: it still
        // named the old team after TEAM closed (the harbour critic tour).
        this.sayStationNotes();
      }
      this.edge?.refresh();
      // Opened in the yard, the garden beside the house is who was left out there.
      if (this.garden) {
        this.plantGarden();
      }
      this.showMoment();
      if (next) {
        this.time.delayedCall(0, next);
      }
    });
    let next: (() => void) | undefined;
    this.scene.pause();
    this.scene.launch('team', {
      pausedBase: true,
      openBag: () => {
        next = () => this.openThings(chest);
      },
      // The partner swap BILL'S PC used to offer: on the hub's own screen for it.
      openSwap: () => {
        next = () => this.openHub({ savedGame: this.savedGame, view: 'reselect', from: this.place.room?.room.id, at: { ...this.currentTile } });
      },
      ...this.rescueOnTheRail(chest, () => {
        next = () => this.openHallPanel('locker');
      }),
      ...(this.kit ? { flow: this.kit.flow } : {}),
      ...(chest ? { chest } : {}),
      ...(give ? { give } : {}),
    } satisfies TeamSceneData);
  }

  /**
   * RESCUE's board for BAG and TEAM to hang, and whether this is the first time
   * it is there (`rescueBoard`), written down before it is seen. Not from the
   * edge of the pit, where the friend on the cap is already in the picture, nor
   * at THE CHEST at home, which has no looking glass by it.
   */
  private rescueOnTheRail(chest: boolean, openRescue: () => void): { readonly openRescue?: () => void; readonly rescueArrives?: boolean } {
    const board = this.kit && !this.edge && !chest ? rescueBoard(this.savedGame) : 'away';
    if (board === 'away') {
      return {};
    }
    this.learnKey('rescue');
    return { openRescue, rescueArrives: board === 'arrives' };
  }

  /**
   * RESCUE (`scenes/RescueScene.ts`): who comes home whatever happens, on the
   * player's own cap, at the looking glass in the hall and off BAG's and TEAM's
   * boards. The glass shows them as they were stood on the way back.
   */
  private openRescue(kit: ArenaKit): void {
    if (this.leaving || this.choosing) {
      return;
    }
    this.showHint('');
    audioManager.play('menuOpen');
    kit.game = this.savedGame;
    const { flow } = kit;
    let next: (() => void) | undefined;
    this.events.once(Phaser.Scenes.Events.RESUME, () => {
      this.input.keyboard?.resetKeys();
      this.spentPresses.spendHeld(this.directionKeys());
      if (next) {
        this.time.delayedCall(0, next);
      }
    });
    this.scene.pause();
    this.placeSign?.takeDown();
    this.scene.launch('rescue', {
      pausedBase: true,
      flow,
      // The pack is off their back and stood in front of them.
      you: this.howTheyLook(lookTexture(this, readLook(this.savedGame.raidProgress.look), null, this.wornHonours())),
      floor: () => this.arena?.floorPicture() ?? null,
      sky: new RaidOutlook(kit.game, kit.picks).light,
      keeps: () => this.keepTheRescue(flow),
      openTeam: () => {
        next = () => this.openTeam();
      },
      openBag: () => {
        next = () => this.openThings();
      },
    } satisfies RescueSceneData);
  }

  /**
   * THE MAP at home (`ui/MapScreen.ts`): the raid's map, never the harbour's
   * (Olly, 26 Nov 2026: "we don't want the map of the harbour, we just
   * want the map of the raid"). It is the place the next raid's landings are
   * on, in colour wherever the player has ever stood there, with nobody on it.
   * Nothing runs at home, so the harbour waits under it as it does under the
   * Pokédex.
   */
  private openMap(): void {
    if (this.leaving || this.choosing) {
      return;
    }
    const game = new SaveManager().load();
    if (!game) {
      return;
    }
    this.learnKey('map');
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    const mapId = homeChartMap(game.raidProgress);
    const map = getWorldMap(mapId);
    const walked = knownOnChart(mapId, map.width, game.raidProgress);
    const isKnown = (tile: GridPosition): boolean => walked.has(tile.y * map.width + tile.x);
    this.scene.pause();
    this.mapScreen = new MapScreen(
      this,
      {
        subject: chartOfMap(mapId),
        isKnown,
        standing: null,
        purses: pursesOn(mapId, game.raidProgress.trainersPaid ?? [], isKnown),
        lost: game.raidProgress.lostHaul?.mapId === mapId ? chartTileOf(map, game.raidProgress.lostHaul.position) : null,
      },
      () => {
        this.mapScreen = null;
        this.scene.resume();
        this.input.keyboard?.resetKeys();
        this.spentPresses.spendHeld(this.directionKeys());
        this.showMoment();
      },
    );
  }

  /**
   * THE POKéDEX (`scenes/PokedexScene.ts`): all 151, the whole window over the
   * paused harbour, on X anywhere in it and from Oak's PC in his lab. It only
   * looks, so nothing is read back when it closes.
   */
  private openPokedex(): void {
    if (this.leaving || this.choosing) {
      return;
    }
    this.learnKey('dex');
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    audioManager.play('menuOpen');
    this.events.once(Phaser.Scenes.Events.RESUME, () => {
      this.input.keyboard?.resetKeys();
      this.spentPresses.spendHeld(this.directionKeys());
      this.showMoment();
    });
    this.scene.pause();
    this.scene.launch('pokedex', { pausedBase: true } satisfies PokedexSceneData);
  }

  /**
   * Every door somebody is at stands open: the player, coming up to it or in
   * it, and anybody being walked in at one. The house's own opens by itself the
   * day its key is turned (`BoltholeDoor`).
   */
  private tendDoors(deltaMs: number): void {
    const going = this.targetTile ?? this.currentTile;
    const wanted = this.place.room !== null ? [] : [
      ...(this.facing === 'up' ? [going, nextTileFromDirection(going, 'up')] : []),
      ...this.walkers.map(({ tile, toward }) => toward ?? tile),
    ].filter((tile) => doorAt(tile) !== undefined && !this.underCloud(tile) && !(this.boltholeDoor && doorAt(tile)?.id === HOUSE_DOOR_ID));
    if (wanted.length > 0 || this.openingDoors) {
      this.doorsHere()?.update(deltaMs, wanted, this.still);
    }
  }

  private doorsHere(): OpeningDoors | undefined {
    // A scene under test draws nothing.
    if (!DOORS_OPEN || !this.textures?.createCanvas) {
      return undefined;
    }
    this.openingDoors ??= new OpeningDoors(this, this.place.sources, this.place.layers.detail);
    return this.openingDoors;
  }

  /** Through a door: the same scene, started again inside the room behind it. */
  private enterRoom(door: BaseDoor): void {
    // Through a door is the yard's lesson done: the room's own hint takes over.
    this.learnKey('walk');
    // THE RAID ARENA's trailer plays the first time through this door once a raid
    // has been gone on, so it stands between nobody and their first (`hub/firstRaid.ts`),
    // and ends in its great hall (`cutscene/arenaIntro.ts`). After that this is a door
    // like any other, and the Gym Guide beside it will run the reel again for anybody who asks.
    // Shelved for now (`ARENA_INTRO_SHOWN`), when it is a door like any other on every save.
    if (
      ARENA_INTRO_SHOWN &&
      door.screen === 'arena' &&
      arenaIntroViewing(this.savedGame.raidProgress) === 'first' &&
      !isFirstRaid(this.savedGame.raidProgress)
    ) {
      this.openArenaIntro({ savedGame: this.savedGame, hall: { savedGame: this.savedGame, room: door.id } });
      return;
    }
    const joySeesYou = this.intoJoysDoor && door.id === JOY_HOME;
    const following = this.followingIn?.door === door.id ? this.followingIn : null;
    const joysBag = following !== null && door.id === JOY_HOME;
    const brocksShow = following !== null && door.id === BROCK_HOME;
    if (following) {
      oakWaitsOutside = following.oakWaits ? { door: door.id, at: following.oakWaits } : null;
    }
    this.intoJoysDoor = false;
    this.followingIn = null;
    this.goTo(
      {
        savedGame: this.savedGame,
        room: door.id,
        throughDoor: true,
        ...(joySeesYou ? { joySeesYou } : {}),
        ...(joysBag ? { joysBag } : {}),
        ...(brocksShow ? { brocksShow } : {}),
      },
      'interiorEnter',
    );
  }

  /**
   * A lie-down in the player's own bed: the screen goes dark for a moment, and
   * the bed's lines - the dream and the waking - are said as it comes back.
   * Nothing else happens, on purpose: healing is Nurse Joy's, priced in raid
   * time, and a free bed at home would price her at nothing.
   */
  private sleep(lines: readonly string[], about: readonly GridPosition[]): void {
    this.resting = true;
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    if (BEDTIME) {
      this.goToBed(lines);
      return;
    }
    const camera = this.cameras.main;
    camera.fadeOut(SLEEP_FADE_MS, 0, 0, 0);
    camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.time.delayedCall(SLEEP_DARK_MS, () => {
        if (this.leaving) {
          return;
        }
        camera.fadeIn(SLEEP_FADE_MS, 0, 0, 0);
        this.resting = false;
        this.say(lines, about);
      });
    });
  }

  /** Into it, and what they dream over it as they read (`feel/bedtime.ts`). */
  private goToBed(lines: readonly string[]): void {
    const { partner } = this;
    const art = partner && FOLLOWER_ART[partner.species];
    const comesToo = partner !== null && art !== null && partner.shown && !partner.goingItsOwnWay && partner.bedTile === null && art.bottomPixelY - art.topPixelY + 1 <= FITS_ON_THE_BED;
    const hunter = dreamtHunter(this.savedGame);
    const appearance = hunter && getWorldCharacterAppearance('npc', hunterRival(hunter).design);
    this.abed = {
      shown: new BedtimeView(this, {
        bed: HOME_BED_AT,
        player: this.player,
        texture: this.playerTexture,
        partner: comesToo ? { figure: partner.figure, tile: partner.place.tile, hide: (away) => partner.setOutOfSight(away) } : null,
        dream: { chasedBy: appearance && { texture: appearance.textureKey, columns: appearance.sheetColumns } },
        still: this.still,
      }),
      // The box keeps off the bed, and off the dream beside it.
      lines: { said: lines, about: [HOME_BED_AT, { x: HOME_BED_AT.x + 8, y: HOME_BED_AT.y + 2 }] },
    };
  }

  /** The bed, a frame at a time: in, and then the words, and then up again as the last of them is read. */
  private tendTheBed(deltaMs: number): void {
    const { abed } = this;
    if (!abed) {
      return;
    }
    if (abed.shown.isGettingIn && (this.isInteractionPressed() || this.anyKeyPressed())) {
      abed.shown.straightIn();
    }
    const isStillAbed = abed.shown.update(deltaMs, this.dialogBox.boxText.endsWith(WAKING_WORDS) && this.dialogBox.isCurrentMessageComplete);
    if (!isStillAbed) {
      this.abed = undefined;
      return;
    }
    if (abed.lines && !abed.shown.isGettingIn && !this.leaving) {
      const { said, about } = abed.lines;
      abed.lines = null;
      this.resting = false;
      const up = (): void => {
        // Read before they were quite out of it: they are stood beside it.
        this.abed?.shown.destroy();
        this.abed = undefined;
      };
      this.say(said, about, up, (index) => {
        if (index === said.length - 1) {
          abed.shown.getsUp();
        } else if (index === 1) {
          abed.shown.dreams();
        }
      });
    }
  }

  /** December's tree: its lights on, and the star out of the ball for as long as it is read about (`feel/treeLights.ts`). */
  private lightTheTree(lines: readonly string[], target: GridPosition): void {
    if (this.treeLights) {
      this.treeLights.again();
    } else {
      this.treeLights = new TreeLightsView(this, FESTIVE_TREE_SPOT, this.still, () => {
        if (this.partner?.shown) {
          this.partner.lookAt(FESTIVE_TREE_SPOT);
          this.partner.showBubble('happy');
          if (!this.still) {
            this.partner.hop(true);
          }
        }
      });
    }
    // The star is up over the tile above the tree.
    this.say(lines, [target, { x: FESTIVE_TREE_SPOT.x, y: FESTIVE_TREE_SPOT.y - 1 }], () => this.treeLights?.read());
  }

  /** Onto a stair mat: the same scene, started again on the floor it leads to. */
  private climb(room: BaseRoom, to: string): void {
    this.goTo(
      { savedGame: this.savedGame, room: to, stairsFrom: room.id, throughDoor: true, ...(this.visit ? { visit: this.visit } : {}) },
      'interiorEnter',
    );
  }

  /**
   * Healed at Joy's counter with Oak waiting outside to walk them on, the way
   * out is shown, with no words: the floor arrow on the Center's mat, pointing out.
   * Joy's last line gave the LEFTOVERS and the room went quiet, with Oak out
   * of sight on the step and nothing in it saying there was anywhere to be
   * (the real-speed first-hour tester, 9 Dec 2026). It goes with the room.
   */
  private showTheWayOutToOak(): void {
    const room = this.place.room?.room;
    const mat = room?.mat;
    if (!mat || oakWaitsOutside?.door !== room?.id || this.yardWayMark) {
      return;
    }
    this.yardWayMark = new YardWayMark(this, mat, 'down', TILE_SIZE, this.still);
  }

  /**
   * The way up the hall's runner and through its gate, with no words
   * (`base/wayMark.ts`): there from the start, lit when `runnerShowsTheWay`.
   * The yard's way mark is `settleTheWayOn`'s.
   */
  private showTheWayToTheArena(): void {
    if (this.choosing || this.visit || !this.arena) {
      return;
    }
    this.runnerWayMarks ??= new RunnerWayMarks(this, GATEWAY.y * TILE_SIZE + TILE_SIZE / 2, this.still);
  }

  /**
   * Whether the runner's arrows are lit: all the way up it the first time, and
   * as Oak leads them back to it, and in the gate from either side
   * of it, which is where the left and the right ball are chosen from: a
   * newcomer who had just taken one stood there with no arrow and no words
   * (a new phone player, 22 Dec 2026); up the runner for anybody the yard's way
   * mark brought to the door (`showsTheWayToTheArena`), once whoever has the
   * mission has had their word; and at any raid, the one in the
   * gate for somebody stood a moment in front of it. Walking on through is
   * looking down, so for them that is the whole of what the gate has
   * to say. BLUE goes through it first, and then it is theirs.
   */
  private runnerShowsTheWay(): boolean {
    if (this.rivalAtTheRail) {
      return false;
    }
    const { raidProgress } = this.savedGame;
    const onTheRunner = this.currentTile.x === ARENA_MAT.x;
    const atTheGate = beforeTheGate(this.currentTile);
    const shown = showsTheWayToTheArena(raidProgress);
    if (isFirstRaid(raidProgress) || (this.ledToTheRail && shown)) {
      return onTheRunner || atTheGate;
    }
    return atTheGate ? this.stoodAtTheRail : onTheRunner && shown && !this.somebodyHasAWordFirst();
  }

  /**
   * Whether whoever has the mission in hand is still to be spoken to before a
   * raid is the next thing: with it told or its thing home, as at the shore
   * (`theWayOnWhenFree`), but not for the first two, which are told on the way.
   */
  private somebodyHasAWordFirst(): boolean {
    const mission = keeperAtTheShore(this.savedGame.raidProgress);
    if (!mission) {
      return false;
    }
    const told = this.missionTold(mission) || cloudBankIndex(mission.bank) < GUIDED_MISSIONS;
    return keeperHasAWord(told, this.favourHere(mission.errand.giver)?.kind === 'thanks');
  }

  /**
   * Where the yard's way mark stands while the player is free - nobody leading
   * them, nothing being said - and the way to face there: before the keeper at
   * the shore while they have a word to say (`keeperHasAWord`), so whoever has
   * the next mission is the next thing shown; else, for a newcomer, THE RAID
   * ARENA's door (`showsTheWayToTheArena`), or Joy's while she is the only way
   * on (`yardWayMarkDoor`). Null for nothing to show, and anywhere but the yard.
   */
  private theWayOnWhenFree(): { readonly spot: GridPosition; readonly face: Direction } | null {
    if (this.place.room || this.arena || this.choosing || this.visit) {
      return null;
    }
    // Oak on his way to his shore is waiting there already, as far as the way to him goes.
    const mission = this.oakGoingHome?.mission ?? (this.shoreKeeper?.sprite.visible ? this.shoreKeeper.mission : undefined);
    if (mission) {
      if (keeperHasAWord(this.missionTold(mission), this.favourHere(mission.errand.giver)?.kind === 'thanks')) {
        const before = beforeTheKeeper(mission, (tile) => !this.isBlocked(tile) && !this.underCloud(tile) && doorAt(tile) === undefined);
        if (before) {
          return { spot: before.tile, face: before.face };
        }
      }
    }
    const progress = this.savedGame.raidProgress;
    if (!showsTheWayToTheArena(progress)) {
      return null;
    }
    const away = awayOnRaid(this.savedGame);
    const home = this.savedGame.stash.listPokemon().filter((stored) => !away.has(stored.id));
    const nobodyCanFight = home.length > 0 && home.every((stored) => stored.pokemon.isFainted);
    const goesTo = yardWayMarkDoor(nobodyCanFight, hasLifted('center', cloudBanksLifted(progress)));
    const tiles = BASE_DOORS.find((each) => each.screen === goesTo)?.tiles ?? [];
    const door = tiles[Math.floor((tiles.length - 1) / 2)];
    return door ? { spot: doorstep(door), face: 'up' } : null;
  }

  /**
   * The player free in the yard, the way mark is put where `theWayOnWhenFree`
   * says, a few times a second: a keeper told or a thing handed over moves it
   * on, to the next keeper or to THE RAID ARENA's door. While somebody leads
   * them it is left where the walk put it.
   */
  private settleTheWayOn(deltaMs: number): void {
    this.wayOnCheckMs += deltaMs;
    if (this.wayOnCheckMs < WAY_ON_CHECK_MS) {
      return;
    }
    this.wayOnCheckMs = 0;
    const led =
      this.escort !== null || this.toJoysDoor !== null || this.sentIn || this.oakAtTheHouseDoor !== null || (this.cloud?.frozen ?? false);
    if (led || this.place.room || this.arena) {
      return;
    }
    const way = this.theWayOnWhenFree();
    const mark = this.yardWayMark;
    if (mark && way && sameTile(mark.spot, way.spot) && mark.face === way.face) {
      return;
    }
    mark?.destroy();
    this.yardWayMark = way ? new YardWayMark(this, way.spot, way.face, TILE_SIZE, this.still, harbourSigns()) : null;
  }

  /**
   * The floor arrow on one tile, pointing the way to face there, in place of
   * wherever it pointed: before the keeper Oak walks the player to, before
   * Joy's door as she leads them in and before her counter once they are in
   * (`keeperLeadsYouIn`, `joyTakesHerBag`).
   */
  private showTheWayTo(tile: GridPosition, face: Direction): void {
    this.yardWayMark?.destroy();
    this.yardWayMark = new YardWayMark(this, tile, face, TILE_SIZE, this.still, this.place.room ? [] : harbourSigns());
  }

  /** A rect on the screen, in the world's pixels under it. */
  private onTheWorld(rect: ScreenRect): ScreenRect {
    const world = this.screenOnWorld({ x: rect.left, y: rect.top, width: rect.width, height: rect.height });
    return { left: world.x, top: world.y, width: world.width, height: world.height };
  }

  private tendTheWayMarks(deltaMs: number): void {
    this.settleTheWayOn(deltaMs);
    if (!this.yardWayMark && !this.runnerWayMarks) {
      return;
    }
    this.wayMarkMs += deltaMs;
    const reading = this.dialogBox.visible || this.boxQuestion !== null || this.leaving;
    // While Oak or Joy lead the player somewhere, the way mark does not point
    // another way - and walking there with Oak, it points where they are going.
    const led = (this.escort !== null && !this.walkingWithOak()) || this.toJoysDoor !== null || this.sentIn || (this.cloud?.frozen ?? false);
    // The edge arrow clear of every caption on show, as the raid's is
    // (`WorldScene.settleWayMark`), and of the hint's plate: at the foot of the
    // screen the chevron stood on the hint's own words.
    const plate = this.hintPlate && this.hintText.visible ? [this.onTheWorld(this.hintPlate)] : [];
    const captions = this.yardWayMark ? [...this.worldLabels, ...(this.inspectLabel ? [this.inspectLabel] : [])].flatMap((label) => label.shown() ?? []).concat(plate) : [];
    this.yardWayMark?.frame(this.wayMarkMs, { x: this.player.x + TILE_SIZE / 2, y: this.player.y }, reading || led, captions, () => this.theWalkToTheWayMark());
    this.runnerWayMarks?.frame(
      this.wayMarkMs,
      { x: this.player.x + TILE_SIZE / 2, y: this.player.y - PLAYER_SPRITE_Y_OFFSET + TILE_SIZE / 2 },
      reading || this.arenaPanel !== null || this.telescope !== null || this.edge !== null || Boolean(this.pidgeyOut) || !this.runnerShowsTheWay(),
    );
  }

  /**
   * The walk from where the player stands to the way mark's spot, over the
   * ground as it is now and through no door: where it leaves the screen is
   * where the edge arrow stands (`whereTheWalkLeaves`). Searched once a tile,
   * and again when the ground is rebuilt - a bank of cloud lifting opens a
   * way. Null with no way, and the arrow points at the spot as it did.
   */
  private theWalkToTheWayMark(): readonly GridPosition[] | null {
    const mark = this.yardWayMark;
    if (!mark) {
      return null;
    }
    const from = this.currentTile;
    const kept = this.wayMarkWalk;
    if (kept && kept.ground === this.collision && sameTile(kept.from, from) && sameTile(kept.to, mark.spot)) {
      return kept.walk;
    }
    const inTheYard = !this.place.room;
    const walk = straightestPath(
      from,
      this.facing,
      mark.spot,
      (tile) => (this.collision[tile.y]?.[tile.x] ?? true) || (inTheYard && doorAt(tile) !== undefined),
      WAY_MARK_WALK_LIMIT,
    );
    this.wayMarkWalk = { ground: this.collision, from: { ...from }, to: { ...mark.spot }, walk };
    return walk;
  }

  /** The name screen kept every key to itself, so a key this scene saw go down before it opened never came back up here. */
  private nameScreenEnded(): void {
    this.namePrompt = null;
    this.input.keyboard?.resetKeys();
    this.spentPresses.spendHeld(this.directionKeys());
  }

  /** The partner walking with the player, as the shared harbour shows it to everybody else: one of the starters' lines, or nobody. */
  private partnerSpecies(): PartnerSpeciesId | null {
    const species = this.partner?.species;
    return species !== undefined && isPartnerSpecies(species) ? species : null;
  }

  /** Named, the player can be seen in the harbour from now on. */
  private takeTheName(name: string): void {
    nameThisSitting = name;
    harbour()?.stand(
      this.harbourWhere(),
      this.currentTile,
      this.facing,
      name,
      this.partnerSpecies(),
      readLook(this.savedGame.raidProgress.look),
      this.wornPack(),
      shownClass(this.savedGame.raidProgress.dojo),
      this.wornHonours(),
    );
  }

  /** The plate over THE BOLTHOLE's door, out in the yard: their name, or bare for want of one (`base/namePlate.ts`). */
  private hangTheNamePlate(): void {
    const doorway = this.place.room ? undefined : doorNamed(HOUSE_DOOR_ID)?.tiles[0];
    if (doorway) {
      this.namePlate = new NamePlate(this, doorway, houseName(), { lit: lightsAreOn(new Date()), still: this.still });
    }
  }

  /** A plate of their own with nobody's name on it: the house is home, and they have not said what they are called. */
  private plateIsBare(): boolean {
    return this.namePlate?.bare === true && !this.visit && !isPlaytestRun() && nameService() !== null && !this.underCloud(this.namePlate.doorway);
  }

  /** What a building's caption says: whose it is, and what is waiting inside today. */
  private doorWords(door: BaseDoor): string {
    return [isHouseDoor(door) ? houseTitle(houseName()) : door.name, doorStatusLine(door, this.savedGame)].filter(Boolean).join('\n');
  }

  /** The row of the house their bare plate is on, for a finger. */
  private barePlateAt(tile: GridPosition): boolean {
    const door = this.namePlate?.doorway;
    return door !== undefined && tile.y === door.y - 1 && tile.x >= door.x - 1 && tile.x <= door.x + 3 && this.plateIsBare();
  }

  private onTheirDoorstep(): boolean {
    const door = this.namePlate?.doorway;
    return door !== undefined && sameTile(this.currentTile, { x: door.x, y: door.y + 1 });
  }

  /**
   * Whether the name is asked for at the door without their asking: once, ever
   * (`names/nameDue.ts`) - as the key turns in it, or for a game from before
   * there was a plate, the first time they come up to it.
   */
  private nameIsDueAtTheDoor(): boolean {
    return this.plateIsBare() && nameMayBeAsked(this.savedGame.raidProgress);
  }

  /**
   * YOUR NAME?, on the plate over their own front door: the view goes in close,
   * and what they type is nailed up a letter at a time (`feel/nameGoesUp.ts`),
   * the partner hopping at each. It was a brown form over JOY getting her bag
   * back (the judge of the first ten minutes, 22 Dec 2026). `then` is what comes
   * next, once the view is back. Says whether it could be asked.
   */
  private askOnThePlate(then: () => void): boolean {
    const plate = this.namePlate;
    if (!plate || this.namePrompt || this.plateLook) {
      return false;
    }
    this.walkPlan = null;
    this.standStill();
    this.stepCarryMs = null;
    this.showHint('');
    const camera = this.cameras.main;
    const look: PlateLook = { close: null, on: null, zoom: camera.zoom, own: { zoom: camera.zoom, middle: { x: camera.midPoint.x, y: camera.midPoint.y } }, then };
    this.plateLook = look;
    camera.stopFollow();
    const old = givenUpPlayerName() ?? '';
    plate.name.asking = true;
    plate.name.type(old);
    this.namePrompt = openNamePlate(
      this,
      {
        service: nameService(),
        value: old,
        seenIn: (clear) => {
          const board = plateOver(plate.doorway);
          const view = plateView(board, this.scale, clear);
          look.on = view.middle;
          look.zoom = view.zoom;
          return plateOnStage(board, this.scale, view);
        },
        typed: (name) => {
          const more = plate.name.type(name);
          if (more !== 0) {
            audioManager.play(more > 0 ? 'nameLetter' : 'nameLetterOff');
          }
          if (more > 0) {
            this.partner?.hop(true);
          }
        },
        refused: () => {
          plate.name.refuse();
          audioManager.play('denied');
        },
      },
      (end) => this.nameIsUp(plate, look, end),
    );
    return true;
  }

  /** Theirs: the light runs along it, the partner jumps for joy, and only then does the view step back. LATER takes down what was typed. */
  private nameIsUp(plate: NamePlate, look: PlateLook, end: NameScreenEnd): void {
    this.nameScreenEnded();
    plate.name.asking = false;
    if (typeof end === 'object') {
      plate.name.type(end.name);
      plate.name.shine();
      audioManager.play('nameUp');
      this.partner?.hop(true);
      this.takeTheName(end.name);
      this.houseLabel?.setText(this.doorWords(doorNamed(HOUSE_DOOR_ID)!), DOOR_TONE);
      look.staysMs = this.still ? 0 : NAME_UP_MS;
    } else {
      plate.name.type('');
      this.nameAskedLater();
      look.staysMs = 0;
    }
  }

  /** A frame of the view in close on the plate, and back to following them after it (`base/plateView.ts`). */
  private lookAtThePlate(deltaMs: number): void {
    const look = this.plateLook;
    if (!look) {
      return;
    }
    if (look.staysMs !== undefined) {
      look.staysMs -= deltaMs;
      if (look.staysMs <= 0) {
        look.on = null;
      }
    }
    look.close = closeUpFrame(look.close, look.on, this.still ? COMES_IN_MS : deltaMs);
    if (!look.close) {
      if (look.on || look.staysMs !== undefined) {
        this.plateLook = undefined;
        this.configureCamera();
        look.then();
      }
      return;
    }
    const camera = this.cameras.main;
    const { zoom, middle } = closeUpView(look.close, look.own.middle, look.zoom, look.own.zoom);
    camera.setZoom(zoom);
    camera.setScroll(middle.x - camera.width / 2, middle.y - camera.height / 2);
    this.screenCamera.fit(zoom);
  }

  /** LATER, written down in storage and in this scene's copy of the game (`names/nameDue.ts`). */
  private nameAskedLater(): void {
    const missions = missionsDone(this.savedGame.raidProgress);
    this.saveManager.nameAskedLater(missions);
    this.savedGame = { ...this.savedGame, raidProgress: { ...this.savedGame.raidProgress, nameLaterAt: missions } };
  }

  /** Where the shared harbour has the player: the yard, a keeper's room, or their own house. */
  private harbourWhere(): HarbourWhere {
    const room = this.place.room?.room;
    if (!room) {
      return 'yard';
    }
    if (this.visit) {
      return { visiting: this.visit.ownerId, upstairs: room.id === 'bolthole-upstairs' };
    }
    if (room.id === 'bolthole') {
      return 'home';
    }
    if (room.id === 'bolthole-upstairs') {
      return 'home-upstairs';
    }
    return (SHARED_HARBOUR_ROOMS as readonly string[]).includes(room.id)
      ? room.id
      : 'yard';
  }

  /** The other players drawn here, the tiles they stand on and the partner at their heel, for a playtest to read. */
  public get harbourFiguresShown(): readonly {
    readonly name: string;
    readonly tile: GridPosition;
    readonly partner: string | null;
    readonly waving: boolean;
    /** What they wear, as `lookKey` names it: `classic` for the figure everybody starts in. */
    readonly look: string;
    /** The words in their speech bubble, if any (`harbour/harbourPhrases.ts`). */
    readonly saying: string | null;
    /** The class ball on their name plate, if they have fought in THE BATTLE ARENA. */
    readonly dojoClass: string | null;
  }[] {
    if (!this.harbourFigures) {
      return [];
    }
    return (harbour()?.figuresHere() ?? []).map((figure) => ({
      name: figure.name,
      tile: { ...figure.tile },
      partner: figure.partner ?? null,
      waving: figure.waving === true,
      look: lookKey(figure.look ?? null),
      saying: figure.saying ?? null,
      dojoClass: figure.dojoClass ?? null,
    }));
  }

  /** The harbour's regulars drawn here (`base/harbourRegulars.ts`), for a playtest to read. */
  public get harbourRegularsShown(): readonly {
    readonly name: string;
    readonly tile: GridPosition;
    readonly partner: string | null;
    readonly waving: boolean;
    /** What they are saying now: to the harbour at large, or back to this player (`base/harbourTalk.ts`). */
    readonly saying: string | null;
    /** What they are about (`base/harbourActivities.ts`). */
    readonly activity: string;
  }[] {
    const watcher = this.regularsWatcher();
    if (!this.harbourFigures || !watcher) {
      return [];
    }
    return (harbourRegulars()?.figures(watcher.place) ?? []).map((figure) => ({
      name: figure.name,
      tile: { ...figure.tile },
      partner: figure.partner ?? null,
      waving: figure.waving === true,
      saying: harbourTalk().saying(figure.id, this.frameTime) ?? figure.saying ?? null,
      activity: figure.activity,
    }));
  }

  /** What this player is saying, and whether the phrase list is open, for a playtest to read. */
  public get talking(): { readonly saying: string | null; readonly listOpen: boolean } {
    return { saying: harbourTalk().saying(OWN_SPEAKER, this.frameTime), listOpen: this.phrasePicker !== null };
  }

  /** Whether this player's own hand is up, for a playtest to read. */
  public get waving(): boolean {
    return this.ownWave !== null;
  }

  /** Where the partners at other players' heels are drawn, for a playtest to read. */
  public get harbourHeelsShown(): readonly Rect[] {
    return this.harbourFigures?.heelRects() ?? [];
  }

  // -- knocking --------------------------------------------------------------

  /**
   * The player's own front door (`harbour/houseDoor.ts`): told the player is
   * home once they are standing in their house and can be heard in the
   * harbour, told again whenever the furniture moves, and asked each frame
   * whether anybody is knocking - who is asked about once nothing else is on
   * the screen.
   */
  private watchFrontDoor(time: number): void {
    const houses = harbourHouses();
    if (!houses) {
      return;
    }
    houses.door.tick(time);
    const ownHome = this.place.room?.home && !this.visit;
    if (!ownHome || !harbour()?.seenAs) {
      return;
    }
    const layout = this.savedGame.raidProgress.homeLayout;
    if (!this.doorTold || this.doorLayout !== layout) {
      this.doorTold = true;
      this.doorLayout = layout;
      houses.door.inside(houseSnapshot(this.savedGame));
    }
    // A question about a knock that is no longer at the door - the knocker
    // stopped, or the minute ran out - is taken down rather than answered.
    if (this.knockPrompt && !houses.door.stillAtTheDoor(this.knockPrompt.knock.knockId)) {
      this.knockerWentAway(this.knockPrompt.knock);
    }
    const knock = houses.door.atTheDoor;
    if (
      knock &&
      !this.knockPrompt &&
      !this.knockScreen &&
      !this.namePrompt &&
      // Not held for decorating, which can go on for minutes: the knocker
      // was told nobody came while the owner was home and busy (playtest 49).
      // The question pauses the decorating, which carries on once it is answered.
      !this.resting &&
      !this.leaving &&
      !this.targetTile &&
      !this.dialogBox.visible
    ) {
      this.askToLetIn(knock);
    }
  }

  /** Somebody at the door: let them in, or not now - which is where the cursor starts. */
  private askToLetIn(knock: KnockAtTheDoor): void {
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    audioManager.play('menuOpen');
    this.knockPrompt = {
      knock,
      prompt: new ChoicePrompt(this, {
        ...speechBox(this.scale),
        lines: [knockQuestion(knock.knockerName)],
        options: [LET_IN, NOT_NOW],
        selected: 1,
        onChoose: (index) => this.answerKnock(knock, index === 0),
      }),
    };
  }

  private handleKnockPromptInput(): void {
    const asking = this.knockPrompt;
    if (asking) {
      this.steerPrompt(asking.prompt, () => this.answerKnock(asking.knock, false));
    }
  }

  /** One frame of a question in the dialogue box: the cursor moves, the key answers, ESC says no. */
  private steerPrompt(prompt: ChoicePrompt, no: () => void, okArmed = true): void {
    const pressed = (keys: readonly Phaser.Input.Keyboard.Key[]): boolean =>
      keys.some((key) => this.keyPresses.justPressed(key));
    if (pressed([this.controls.left, this.controls.up, this.controls.a, this.controls.w])) {
      if (prompt.moveSelection(-1)) {
        audioManager.play('select');
      }
    } else if (pressed([this.controls.right, this.controls.down, this.controls.d, this.controls.s])) {
      if (prompt.moveSelection(1)) {
        audioManager.play('select');
      }
    } else if (pressed(this.controls.interact)) {
      // A press before the answers are armed is spent on nothing: the tap that closed the last line.
      if (okArmed) {
        prompt.confirm();
      }
    } else if (pressed([this.controls.back])) {
      no();
    }
  }

  private answerKnock(knock: KnockAtTheDoor, letIn: boolean): void {
    this.knockPrompt?.prompt.destroy();
    this.knockPrompt = null;
    // The keys of the question were spent on it, not on a step.
    this.spentPresses.spendHeld(this.directionKeys());
    void harbourHouses()?.door.answer(knock.knockId, letIn);
    audioManager.play(letIn ? 'confirm' : 'cancel');
    this.say(
      [letIn ? `You open the door to ${knock.knockerName}.` : `You leave ${knock.knockerName} on the step.`],
      [],
      () => this.decor?.draw(),
    );
  }

  /**
   * Facing somebody visiting the player's own house: asked whether to see them
   * out, with the cursor on NOT NOW - the key that asked is still down.
   * A visit lasts until the visitor walks out or this, never for a set time.
   */
  private askAboutVisitor(target: GridPosition): boolean {
    const visitor = this.visitorAt(target);
    const houses = harbourHouses();
    if (!visitor || !houses) {
      return false;
    }
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.askInBox(
      visitorQuestion(visitor.name),
      (seeOut) => {
        if (!seeOut) {
          audioManager.play('menuClose');
          return;
        }
        // The visitor's browser hears it within a few seconds anyway; the
        // nudge is so it hears at once.
        void houses.service.showOut(visitor.id).then(
          (shown) => shown && harbour()?.link.nudge(visitor.id),
          () => undefined,
        );
        audioManager.play('confirm');
        this.say([seenOutLine(visitor.name)], [target]);
      },
      { startOnNotNow: true, options: [SEE_OUT, NOT_NOW] },
    );
    return true;
  }

  /**
   * The visit this player is on keeps the clock (`harbour/houseVisit.ts`), and
   * once it is over - seen out, the owner gone from the harbour, or over on
   * the database's word - the visitor is told why and walked out to their own
   * step, as soon as nothing else is on the screen.
   */
  private watchVisit(time: number): void {
    const watch = harbourHouses()?.visit;
    const visit = this.visit;
    if (!visit || !watch || watch.ownerId !== visit.ownerId) {
      return;
    }
    watch.tick(time);
    const ending = watch.ended;
    if (!ending || this.visitEnding || this.leaving || this.dialogBox.visible || this.boxQuestion || this.targetTile) {
      return;
    }
    this.visitEnding = true;
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.closePhrases();
    audioManager.play('cancel');
    this.say([visitEndedLine(ending, visit.ownerName)], [], () =>
      this.goTo({ savedGame: this.savedGame, from: 'bolthole', throughDoor: true }, 'interiorLeave'),
    );
  }

  /**
   * One watch for one visit, across the scene starting again up and down the
   * stairs: begun on stepping into somebody's house, and let go - the
   * database told the visitor has left - on standing anywhere else.
   */
  private keepVisitWatch(): void {
    const houses = harbourHouses();
    if (!houses) {
      return;
    }
    const owner = this.visit?.ownerId;
    if (houses.visit && houses.visit.ownerId !== owner) {
      houses.visit.leave();
      houses.visit = null;
    }
    if (owner && !houses.visit) {
      houses.visit = new HouseVisitWatch(houses.service, owner, () => harbour()?.standing(owner) ?? null);
    }
  }

  private knockerWentAway(knock: KnockAtTheDoor): void {
    this.knockPrompt?.prompt.destroy();
    this.knockPrompt = null;
    this.spentPresses.spendHeld(this.directionKeys());
    audioManager.play('cancel');
    this.say([knockGoneLine(knock.knockerName)], [], () => this.decor?.draw());
  }

  /**
   * THE BOLTHOLE's garden sign, read while the shared harbour is up: it asks
   * whose door to knock on in the ordinary text box, and once that is read the
   * list of players comes up (`ui/KnockOverlay.ts`). A player nobody can see
   * yet is told why nobody would answer instead.
   */
  private readKnockSign(sign: GridPosition): void {
    // The sign's own words first: knocking used to replace them, so "Home.
    // Nobody hunts you here." was never read while the harbour was shared.
    const own = HOME_SIGN.lines.slice(1);
    if (!harbour()?.seenAs) {
      // And the way to a name, here: "Give your house a name first" pointed at
      // nothing in the yard, the only way being CONTINUE on the title (the
      // harbour critic tour, 26 Nov 2026).
      this.say([...own, 'Nobody answers a knock from a stranger.'], [sign], () =>
        this.askInBox('Put your name on your door?', (yes) => {
          if (yes) {
            this.askOnThePlate(() => this.showMoment());
          }
        }),
      );
      return;
    }
    this.say([...own, KNOCK_SIGN_LINE], [sign], () => this.openKnock());
  }

  /**
   * The knock screen (`ui/KnockOverlay.ts`), over a yard that stands still
   * while it is up. A yes is a walk through somebody else's front door; any
   * other ending is back where the player stood, facing the sign.
   */
  private openKnock(): void {
    const houses = harbourHouses();
    if (!houses || this.leaving) {
      return;
    }
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    audioManager.play('menuOpen');
    this.knockScreen = openKnockScreen(
      this,
      houses.service,
      (owner, gone) => harbour()?.link.nudge(owner, gone),
      (letIn) => this.knocked(letIn),
      // This scene goes on running under it, so its own frame moves the view.
      { covers: (gamePixels) => this.coverTheView(gamePixels), frame: () => undefined },
      () => playersAbout(harbour()?.link.othersPresent()),
    );
  }

  private knocked(letIn: LetIn | null): void {
    this.knockScreen = null;
    this.input.keyboard?.resetKeys();
    this.spentPresses.spendHeld(this.directionKeys());
    if (!letIn) {
      audioManager.play('menuClose');
      return;
    }
    const game = readHouseSnapshot(letIn.snapshot);
    if (!game) {
      this.say([`You couldn't see into ${letIn.ownerName}'s house. Try again in a moment.`], []);
      return;
    }
    this.goTo(
      { savedGame: this.savedGame, room: 'bolthole', visit: { ownerId: letIn.ownerId, ownerName: letIn.ownerName, game } },
      'interiorEnter',
    );
  }

  /** Down off the mat: back out into the yard, on the step outside. */
  private leaveRoom(room: BaseRoom): void {
    if (this.choosing) {
      this.say([OAK_DONT_GO], [OAK_AT_THE_RAIL]);
      return;
    }
    if (this.joysBagWaits && !isFreeRoam(this.savedGame.raidProgress)) {
      this.joyCallsYouBack();
      return;
    }
    if (this.brocksShowWaits) {
      this.saveManager.workshopWalkedOutOn();
      this.freshGame();
    }
    // Taken in from the rail, his door is the way back to it: whoever wants the next thing is there, and nobody is in the yard.
    if (backToTheRail) {
      this.backFromBrocks(backToTheRail);
      return;
    }
    if (room.screen === 'arena') {
      hallDoorsOpen = false;
    }
    // One whole visit with the house's key drawn is its showing (`firstLookRoundTheHouse`).
    if (this.houseKeys() !== '') {
      this.learnKey('decorate');
    }
    this.goTo({ savedGame: this.savedGame, from: room.id, throughDoor: true }, 'interiorLeave');
  }

  private goTo(data: BaseSceneData, sound: 'interiorEnter' | 'interiorLeave' | 'heal' | 'confirm', fade = true): void {
    if (this.leaving) {
      return;
    }
    this.leaving = true;
    this.player.stop();
    this.showHint('');
    this.partner?.tuckIn();
    audioManager.play(sound);
    if (!fade) {
      this.scene.start('base', data);
      return;
    }
    this.cameras.main.fadeOut(120, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
      this.scene.start('base', data),
    );
  }

  /**
   * The wall map, read on a screen. Backing out of it puts the player back on
   * the tile they read it from, facing it, rather than at the door.
   */
  private openWallMap(room: BaseRoom): void {
    this.openHub({ savedGame: this.savedGame, view: 'wallmap', from: room.id, at: { ...this.currentTile } });
  }

  /**
   * The console and its telly, over the house rather than instead of it: the
   * house pauses where it stands and carries on from there when the player
   * comes back, facing the telly.
   */
  private openGames(): void {
    if (this.leaving) {
      return;
    }
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    audioManager.play('menuOpen');
    this.events.once(Phaser.Scenes.Events.RESUME, () => {
      // The menu and the game kept every key to themselves, so a key the
      // house saw go down before it paused never came back up here.
      this.input.keyboard?.resetKeys();
      this.playHome();
      this.showMoment();
      // The console can change the player's name: the harbour hears it now,
      // not at the next door.
      harbour()?.stand(
        this.harbourWhere(),
        this.currentTile,
        this.facing,
        houseName(),
        this.partnerSpecies(),
        readLook(this.savedGame.raidProgress.look),
        this.wornPack(),
        shownClass(this.savedGame.raidProgress.dojo),
        this.wornHonours(),
      );
    });
    this.scene.pause();
    // The games on it have sounds of their own, on a set in the corner of a bedroom.
    audioManager.stopTheme();
    this.scene.launch('console', { pausedBase: true, place: { ...this.hereWithYou(), rug: partnerRug(this.savedGame) } } satisfies ConsoleSceneData);
  }

  /** What a keeper or somebody about the harbour has to say about their favour, if anything (`hub/errands.ts`). */
  private favourHere(giver: ErrandGiver): ErrandBeat | undefined {
    const game = this.savedGame;
    return errandToSay(
      giver,
      game.raidProgress,
      (itemId) => game.stash.itemCount(itemId),
      raidsDeployed(game.raidProgress),
    );
  }

  /**
   * Speaking to a keeper, which is what the key on the door mat does: one box,
   * their greeting, the same every visit and in every save
   * (`hub/keeperGreetings.ts`), and then what they keep opens - Oak's question
   * about the Pokédex, Joy's heal with its price in it, Bill's list, Brock's
   * screen, a counter or a window - as a FireRed clerk or nurse greets and
   * serves. A favour they have to ask, a thing to take or a loss to hear about
   * comes after that, never in front of it (`sayFavourIfAny`, `favourOwed`).
   * ESC is past the greeting to what it opens (`skipTalk`). Nothing is ever said
   * over a screen.
   */
  private speakToKeeper(room: BaseRoom, screen: BaseScreen): void {
    const about = room.keeper ? [room.keeper.position] : [];
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    const greet = (then?: () => void): void => this.say([keeperGreeting(screen)], about, then);
    switch (screen) {
      case 'lab':
        greet(() => this.oakAsksAfterThePokedex(about));
        return;
      case 'stash':
        // Followed in with her bag: she takes it, wherever in the room she is spoken to from.
        if (this.joysBagWaits) {
          this.joyTakesItHere();
          return;
        }
        greet(() => this.joyOffers(about));
        return;
      case 'workshop':
        // Followed in with his crate home: he shows them, wherever in the room he is spoken to from.
        if (this.brocksShowWaits) {
          this.brockShows();
          return;
        }
        // His screen opens on the next thing he would build (`hub/workshopTalk.ts`).
        greet(() => {
          const { stash, raidProgress } = this.freshGame();
          this.oweFavour(room, screen);
          this.openWorkshop(brockFromTheMat({ stash }, raidProgress.workshopUpgrades).upgradeId);
        });
        return;
      case 'trader':
        greet(() => this.billOffersHisList(room, about));
        return;
      case 'boutique':
        greet(() => this.openBoutique('shop'));
        return;
      // THE GAME CORNER's attendant has nothing to open: her greeting is the
      // place, and the cabinets are walked up to.
      case 'game-corner':
        greet(() => this.sayFavourIfAny('game-corner', about));
        return;
      // The clerk sells the POKé FLUTE, and knows what one is for: her rumour
      // is said once, as the window closes (`world/rumours.ts`). Before it,
      // she pointed at a flute the shelf had not shown yet (the harbour
      // critic tour, 26 Nov 2026).
      case 'prizes':
        greet(() =>
          this.openGameCorner('prizes', () => {
            const rumour = this.hearRumour('clerk', { once: true });
            if (rumour) this.say([rumour], about);
          }),
        );
        return;
      case 'battle-arena':
        // A favour owed is said back in the room, as Brock's is.
        greet(() => {
          this.oweFavour(room, screen);
          this.openDojoCounter();
        });
        return;
      // The hall's marshal is `speakToMarshal`: everything in it is on the floor.
      case 'arena':
        return;
    }
  }

  /**
   * What a keeper has to say about their favour, said once what they keep is
   * done with - after the question is answered, or as their screen closes back
   * into the room - and then `then`. Said in front of it, a favour asked
   * stacked three boxes and a second question before the heal, the list or
   * the build the player came in for (the harbour audit, 27 Nov 2026).
   */
  private sayFavourIfAny(screen: BaseScreen, about: readonly GridPosition[], then: () => void = () => undefined): void {
    const beat = this.favourHere(screen);
    if (!beat) {
      then();
      return;
    }
    this.sayFavour(beat, about, then, () => this.clearKeeperMark());
  }

  /**
   * Remembers, as a keeper's screen opens, that they have a favour to say when
   * the player is back in their room (`create`). The room is started afresh
   * when a screen closes, so it is kept beside the scene, as `lastJumpedFrom` is.
   */
  private oweFavour(room: BaseRoom, screen: BaseScreen): void {
    favourOwed = this.favourHere(screen) ? room.id : null;
  }

  /**
   * The favour a keeper's screen left owed to this room, as the way to say it,
   * if the base has just started in that room; taken either way, so it is said
   * once and never in another room.
   */
  private favourOwedIn(room: BaseRoom | undefined): (() => void) | undefined {
    const screen = room && favourOwed === room.id && !this.visit ? room.screen : null;
    favourOwed = null;
    return room && screen ? () => this.sayFavourIfAny(screen, room.keeper ? [room.keeper.position] : []) : undefined;
  }

  /** A key pressed at THE RAID ARENA's rail while there is a partner to choose (`base/starterTable.ts`). */
  private chooseAt(room: BaseRoom, target: GridPosition): void {
    const ball = ballLookedAt(this.currentTile, target);
    if (ball) {
      // Stood in front of it and looking along the rail, they turn to it.
      this.facing = 'up';
    }
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    const thing = this.thingFaced(target);
    if (ball) {
      this.askForBall(ball);
    } else if (sameTile(target, OAK_AT_THE_RAIL) || servesFrom(room, target) || this.onMat(room)) {
      this.say([OAK_GO_ON], [OAK_AT_THE_RAIL]);
    } else if (thing) {
      // The stations, the telescopes and the friend board all want a game to
      // open onto: there is none until a partner is chosen.
      this.say(thing.lines ?? [OAK_THAT_CAN_WAIT], thing.lines ? [target] : [OAK_AT_THE_RAIL]);
    }
  }

  /** The picture goes up with the question, and YES is under the cursor, as FireRed's is: SPACE, SPACE takes the ball in front of you. */
  private askForBall(starter: StarterSpeciesId): void {
    this.askedBall = starter;
    this.askInBox(
      starterQuestion(getStarterSpecies(starter)),
      (yes) => {
        this.askedBall = null;
        if (yes) {
          this.takeBall(starter);
        }
      },
    );
  }

  /** YES: the game is written now and not before, and the room comes back with a partner in it. */
  private takeBall(starter: StarterSpeciesId): void {
    // A game started in another tab while this table stood open is the game now.
    // Written over, everything played in it was gone.
    const madeElsewhere = this.saveManager.load();
    if (madeElsewhere) {
      this.goTo({ savedGame: madeElsewhere, room: CHOOSING_ROOM, at: { ...this.currentTile }, facing: this.facing }, 'confirm');
      return;
    }
    const savedGame = startNewGame(this.saveManager, starter);
    if (!savedGame) {
      this.leaving = true;
      this.scene.start('starter', { refused: true });
      return;
    }
    countPlay({ kind: 'starter', detail: starter });
    harbourToBeNamed = true;
    // No fade: the hall is built again with the partner in it under the very view
    // it was chosen under, and the ball is tossed down out of it (`partnerSendOut.ts`).
    this.goTo(
      { savedGame, room: CHOOSING_ROOM, at: { ...this.currentTile }, facing: this.facing, chose: starter, heldView: this.hallView },
      'confirm',
      false,
    );
  }

  /**
   * YES at the rail: the gate behind the balls swings open, and the one that was
   * stood there leaps up at the player off the very spot it was picked from
   * (`feel/partnerArrives.ts`), then `then`, as soon as it has been seen. The
   * other two are out on the sill to watch it go (`feel/otherTwoWatch.ts`). A
   * partner with nowhere to stand is simply out.
   */
  private sendOutPartner(starter: StarterSpeciesId, then: () => void): void {
    const due = this.partnerChosen;
    this.partnerChosen = null;
    const [left] = ballsLeftFor(starter);
    const hands = { x: OAK_AT_THE_RAIL.x * TILE_SIZE + TILE_SIZE / 2, y: (OAK_AT_THE_RAIL.y + 1) * TILE_SIZE - 4 };
    this.otherTwo = new TheOtherTwo(this, [rivalStarterFor(starter), left], { who: left, to: hands }, this.still);
    const partner = partnerOf(this.savedGame.stash);
    if (due?.out && partner && this.partnerLeapsUp(starter, due)) {
      this.sendOut = { elapsedMs: 0, then };
      return;
    }
    if (due && partner) {
      this.partner = new PartnerFigure(this, this.partnerHost(), partner, due);
    }
    then();
  }

  /** The partner on its way up, on the scene's clock, until there has been long enough to look at it. */
  private advanceSendOut(deltaMs: number): void {
    const out = this.sendOut;
    if (!out) {
      return;
    }
    out.elapsedMs += deltaMs;
    if (out.elapsedMs >= LINE_AFTER_MS) {
      this.sendOut = null;
      out.then();
    }
  }

  /** Off the rail and up at the player, in its own light (`feel/partnerArrives.ts`). False where it is simply there. */
  private partnerLeapsUp(starter: StarterSpeciesId, place: PartnerPlace): boolean {
    const texture = `pokemon-front-${getStarterSpecies(starter).dexId}`;
    if (!PARTNER_ARRIVES || this.still || !this.textures.exists(texture)) {
      return false;
    }
    // Off the camera's own scroll: this is asked before the hall it is in has been drawn once.
    const onScreen = ({ x, y }: Point) => (): Point => {
      const camera = this.cameras.main;
      const at = worldRectOnScreen({ x, y, width: 0, height: 0 }, viewCorner(camera), camera.zoom);
      return { x: at.x, y: at.y };
    };
    const heel = ballMiddle({ x: place.tile.x * TILE_SIZE, y: place.tile.y * TILE_SIZE });
    const box = speechBox(this.scale);
    const scale = this.railPartnersStandAt();
    const stood = { at: onScreen(standsOnTheRail(starter, scale)), scale };
    this.arrival = { shown: new PartnerArrival(this, starter, texture, box.height + box.margin * 2, stood, onScreen(heel)), place };
    audioManager.play('partnerAppear');
    return true;
  }

  /** Its line read, it drops to the player's heel, and is the one that follows them from there. */
  private partnerDropsToHeel({ shown, place }: NonNullable<BaseScene['arrival']>): void {
    const partner = partnerOf(this.savedGame.stash);
    shown.sendDown();
    if (!partner || this.partner) {
      return;
    }
    this.partner = new PartnerFigure(this, this.partnerHost(), partner, place, { outOfItsBall: true, inMs: GOES_DOWN_MS });
  }

  /**
   * The ball handed over, with the fanfare and its first cry, and what a raid is:
   * this is the first thing the game ever says about one, so it is said here
   * rather than left for a newcomer to walk back and ask.
   */
  private handOverPartner(starter: StarterSpeciesId, about: readonly GridPosition[]): void {
    const species = getStarterSpecies(starter);
    void audioManager.loadCries([species.dexId]);
    audioManager.play('itemObtained');
    audioManager.play('cry', { species: species.dexId });
    // At the rail already, with the pit in front of them, and over they go -
    // after BLUE, who takes the starter that beats it and goes first (the
    // first-hour plan's NEW GAME). Oak says nothing more here: whose the
    // cloud over the town is, he says at its edge after the first raid
    // (`oakSaysWhoseCloud`). With BLUE in ahead of them he sends them for a
    // PIDGEY, which is MISSION 1 and all anybody wants of them yet
    // (`hub/pidgeyMission.ts`).
    // He sets off as the box goes up, so nobody stands waiting for him to walk once it is read.
    const hearHim = this.rivalTakesHisBall(rivalStarterFor(starter), () => this.oakSendsForAPidgey());
    this.say([receivedLine(houseName(), species)], about, () => {
      if (this.arrival) {
        this.partnerDropsToHeel(this.arrival);
      }
      this.otherTwo?.cheer();
      hearHim();
    });
  }

  /**
   * BLUE comes up the hall to the rail for the starter that beats the partner,
   * as FireRed's rival takes his from Oak's table, says so, and leaps through the
   * open gate into the pit ahead of the player: he jumps first. `then` follows,
   * with BLUE gone and his ball with him. A hall with nowhere for him to walk
   * from goes straight on.
   *
   * He walks at once, behind whatever box is up; he says his line when the
   * function handed back is called, or when he gets there if that is later.
   */
  private rivalTakesHisBall(rival: StarterSpeciesId, then: () => void): () => void {
    const at = ballTile(rival);
    const stand = { x: at.x, y: at.y + 1 };
    const handed = { x: stand.x * TILE_SIZE + TILE_SIZE / 2, y: (stand.y + 1) * TILE_SIZE - 4 };
    const path = this.walkUpTheHallTo(stand, RIVAL_WALK_STEPS);
    if (!path) {
      this.otherTwo?.goesTo(rival, handed);
      return () => {
        this.saveManager.rivalHasGoneIn();
        then();
      };
    }
    // Out on the sill and watching, or still in its ball there for somebody who comes back to him (`base/rivalGoesFirst.ts`).
    let ball: Phaser.GameObjects.Image | null = null;
    if (!this.otherTwo) {
      this.ballFrame();
      ball = this.add
        .image(at.x * TILE_SIZE, at.y * TILE_SIZE, BASE_SHEET_SOURCE.source.textureKey, 'ball.one')
        .setOrigin(0, 0)
        .setDepth(atRow(MARKER_BAND, at.y));
    }
    const appearance = getWorldCharacterAppearance('npc', 'blue');
    const [from] = path;
    const sprite = this.add
      .sprite(from.x * TILE_SIZE, from.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET, appearance.textureKey, worldCharacterIdleFrame(appearance, 'up'))
      .setOrigin(0, 0)
      .setTint(appearance.tint ?? NO_TINT)
      .setDepth(atRow(FIGURE_BAND, from.y));
    this.rivalAtTheRail = { sprite, ball };
    const step = (index: number): void => {
      if (index >= path.length) {
        takeIt();
        return;
      }
      const next = path[index];
      const frames = getWalkFrames(facingTowards(path[index - 1], next), appearance.sheetColumns);
      sprite.setFrame(frames[index % frames.length]);
      this.tweens.add({
        targets: sprite,
        x: next.x * TILE_SIZE,
        y: next.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET,
        duration: RIVAL_STEP_MS,
        onComplete: () => {
          sprite.setDepth(atRow(FIGURE_BAND, next.y));
          step(index + 1);
        },
      });
    };
    let there = false;
    let listening = false;
    const takeIt = (): void => {
      ball?.destroy();
      this.otherTwo?.goesTo(rival, handed);
      audioManager.play('lootPickup');
      sprite.setFrame(worldCharacterIdleFrame(appearance, facingToward(stand, this.currentTile)));
      there = true;
      if (listening) {
        haveHisSay();
      }
    };
    const haveHisSay = (): void => {
      this.say([rivalTakesItLine(rival)], [stand], () => {
        // Read: from here a tab closed is not a stranger in the raid (`base/rivalGoesFirst.ts`).
        this.saveManager.rivalHasGoneIn();
        sprite.setFrame(worldCharacterIdleFrame(appearance, 'up'));
        audioManager.play('diveRush');
        // Up through the open gate, and off its edge into the pit.
        this.tweens.add({
          targets: sprite,
          y: sprite.y - TILE_SIZE * 2,
          duration: 260,
          ease: 'Quad.easeOut',
          onComplete: () =>
            this.tweens.add({
              targets: sprite,
              y: sprite.y - TILE_SIZE,
              alpha: 0,
              duration: 320,
              ease: 'Quad.easeIn',
              onComplete: () => {
                sprite.destroy();
                this.rivalAtTheRail = null;
                this.showMoment();
                then();
              },
            }),
        });
      });
    };
    step(1);
    return () => {
      listening = true;
      if (there) {
        haveHisSay();
      }
    };
  }

  /**
   * Somebody's walk up the hall to the rail, BLUE's to his ball or JOY's behind the
   * PIDGEY: from a tile `steps` down the floor from where they are going, round the
   * player, Oak and anybody standing, the way first and the rail last. Null where
   * the hall has no such walk.
   */
  private walkUpTheHallTo(stand: GridPosition, steps: number): readonly GridPosition[] | null {
    const key = (tile: GridPosition): string => `${tile.x},${tile.y}`;
    const open = (tile: GridPosition): boolean =>
      !this.isBlocked(tile) && !sameTile(tile, this.currentTile) && !sameTile(tile, OAK_AT_THE_RAIL);
    if (!open(stand)) {
      return null;
    }
    // From the rail outwards, so the walk found is a shortest one into it.
    const towardsRail = new Map<string, GridPosition | null>([[key(stand), null]]);
    let frontier: GridPosition[] = [stand];
    for (let reach = 0; reach < steps && frontier.length > 0; reach += 1) {
      const next: GridPosition[] = [];
      for (const tile of frontier) {
        for (const delta of Object.values(DIRECTION_DELTAS)) {
          const there = { x: tile.x + delta.x, y: tile.y + delta.y };
          if (towardsRail.has(key(there)) || !open(there)) {
            continue;
          }
          towardsRail.set(key(there), tile);
          next.push(there);
        }
      }
      if (next.length === 0) {
        break;
      }
      frontier = next;
    }
    // Down the hall, towards its door: the farthest of the last ring, lowest first.
    const start = [...frontier].sort((a, b) => b.y - a.y || a.x - b.x)[0];
    if (!start || sameTile(start, stand)) {
      return null;
    }
    const walk: GridPosition[] = [start];
    for (let at = towardsRail.get(key(start)); at; at = towardsRail.get(key(at))) {
      walk.push(at);
    }
    return walk;
  }

  /** How many times its own size a partner stands on the rail, in what the box along the foot leaves of the screen. */
  private railPartnersStandAt(): number {
    const box = speechBox(this.scale);
    return standsAt(this.scale.width, this.scale.height - (box.height + box.margin * 2));
  }

  /** Whoever is in the ball looked at, out of it and looking back: the one asked about, else pointed at, else faced. */
  private settleRailPartners(deltaMs: number): void {
    if (!this.railPartners) {
      return;
    }
    const faced = this.dialogBox.visible || this.targetTile ? null : ballLookedAt(this.currentTile, nextTileFromDirection(this.currentTile, this.facing));
    const looking = this.askedBall ?? (this.canTakeAPointer() ? (this.pointedBall ?? faced) : null);
    this.railPartners.update(looking, deltaMs);
    for (const [starter, image] of this.railBalls) {
      image.setVisible(this.railPartners.inItsBall(starter));
    }
  }

  /**
   * For a playtest driver that is testing something else: takes this partner off
   * the table and goes straight out into the yard, past Oak's handing it over.
   * `tools/playtest/starterBalls.mjs` plays the real walk.
   */
  public takeStarterForDriver(starter: string): boolean {
    const chosen = STARTER_SPECIES.find(({ id }) => id === starter)?.id;
    const started = this.ready && this.choosing && chosen ? startNewGame(this.saveManager, chosen) : null;
    if (!started) {
      return false;
    }
    // A driver goes to the harbour's doors to measure what is behind them, so
    // its game starts with the cloud gone (`base/harbourCloud.ts`); a check of
    // the cloud itself seeds a save that has it.
    const savedGame = {
      ...started,
      raidProgress: { ...started.raidProgress, cloudEarned: CLOUD_BANK_COUNT, cloudLifted: CLOUD_BANK_COUNT },
    };
    this.saveManager.save(savedGame);
    this.ready = false;
    this.scene.start('base', { savedGame });
    return true;
  }

  /** The save as it stands now, for anybody about to name a price: another tab may have moved it on. */
  /**
   * THE BOLTHOLE's garden (`base/homeGarden.ts`): who the PC put out, on the
   * lawn beside the house, on ground nobody else stands on.
   */
  private plantGarden(): void {
    this.garden?.destroy();
    this.garden = new HomeGardenFigures(
      this,
      gardenPokemon(this.savedGame),
      (tile) =>
        this.collision[tile.y]?.[tile.x] === false &&
        !sameTile(tile, this.currentTile) &&
        !sameTile(tile, DAY_CARE_KEEPER.position) &&
        !(this.harbourLife?.holds(tile) ?? false),
    );
  }

  /**
   * One of the garden's Pokémon, faced: its cry, who it is and which box it is
   * kept in, and whether to take it on the next raid - YES writes it onto the
   * team the hall's bench opens on, as TEAM on P does.
   */
  private meetGardenPokemon(stored: StashedPokemon, at: GridPosition): void {
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.garden?.cry(stored);
    this.say(gardenLines(stored), [at], () =>
      this.askInBox(gardenQuestion(stored.pokemon.name), (yes) => {
        if (!yes) return;
        const flow = flowForGame(this.freshGame());
        const refusal = flow.togglePokemon(stored.id);
        if (refusal) {
          audioManager.play('denied');
          this.say([refusal], [at]);
          return;
        }
        if (!this.saveManager.chooseBench(flow.party.map((one) => one.id))) {
          audioManager.play('denied');
          this.say(['The team could not be saved.'], [at]);
          return;
        }
        audioManager.play('select');
        // Whoever comes out instead comes out away from the player, not onto the tile just left in front of them.
        this.garden?.settle(
          gardenPokemon(this.freshGame()),
          (tile) => this.someoneElseOn(tile) || Math.abs(tile.x - this.currentTile.x) + Math.abs(tile.y - this.currentTile.y) <= 2,
        );
        this.say([`${stored.pokemon.name} will go on the next raid. See it on TEAM (P).`], [at]);
      }),
    );
  }

  // -- THE TREASURE MAP (`treasure/treasureMap.ts`) -------------------------------

  /**
   * The hunt as the save stands, how many of a thing the vault holds, and
   * whether the save can walk into SMUGGLERS' COVE yet: MISTY holds THE COAST
   * until she is beaten (or her door stands open, as in the explorer run).
   */
  private treasureNow(): { readonly hunt: TreasureHunt; readonly held: (itemId: string) => number; readonly coastOpen: boolean } {
    const game = this.freshGame();
    return {
      hunt: game.raidProgress.treasureHunt ?? NO_TREASURE_HUNT,
      held: (itemId) => game.stash.itemCount(itemId),
      coastOpen: openedDoors(game.raidProgress).includes(MISTY_BOSS_ID),
    };
  }

  /** The partner's name, said in MARLOW's story, if the save still has one. */
  private partnerName(): string | undefined {
    return this.savedGame.stash.partner()?.pokemon.name.toUpperCase();
  }

  /** The name of a Pokémon at base short of its HP or with a status, the partner first: who Oak says needs Joy. */
  private hurtAtBase(): string | undefined {
    const hurt = (stored: StashedPokemon | undefined): stored is StashedPokemon =>
      stored !== undefined && (stored.pokemon.currentHp < stored.pokemon.maxHp || stored.pokemon.primaryStatus !== null);
    const partner = this.savedGame.stash.partner();
    const found = hurt(partner) ? partner : this.savedGame.stash.listPokemon().find((stored) => hurt(stored));
    return found?.pokemon.name.toUpperCase();
  }

  /** The name of the one Pokémon at base short of its HP or with a status, when only one is: who Joy takes to her machine. */
  private onlyOneHurt(): string | undefined {
    const hurt = this.savedGame.stash
      .listPokemon()
      .filter((stored) => stored.pokemon.currentHp < stored.pokemon.maxHp || stored.pokemon.primaryStatus !== null);
    return hurt.length === 1 ? hurt[0].pokemon.name.toUpperCase() : undefined;
  }

  /** The name of a Pokémon at base that has fainted, the partner first: what Joy at the shore sees to. */
  private faintedAtBase(): string | undefined {
    const partner = this.savedGame.stash.partner();
    const fainted = partner?.pokemon.isFainted ? partner : this.savedGame.stash.listPokemon().find((stored) => stored.pokemon.isFainted);
    return fainted?.pokemon.name.toUpperCase();
  }

  /**
   * The bottle on THE BEACH, while it lies there (`BEACH_BOTTLE`): the chart's
   * first piece, drawn as itself on the sand with a glint now and then. It is
   * not solid, so the yard's walks are what they were.
   */
  private placeBeachBottle(): void {
    const { hunt, held } = this.treasureNow();
    if (this.visit || !bottleOnTheBeach(hunt, held) || !this.textures.exists(iconTextureKey('bottled-chart'))) {
      return;
    }
    const x = BEACH_BOTTLE.x * TILE_SIZE;
    const y = BEACH_BOTTLE.y * TILE_SIZE;
    const bottle = this.add
      .image(x, y + 2, iconTextureKey('bottled-chart'))
      .setOrigin(0, 0)
      .setDepth(atRow(MARKER_BAND, BEACH_BOTTLE.y));
    this.beachBottle = [bottle];
    // After dark the glint is a light, over the night's wash as a lit window
    // is, and catches the eye twice as often: under the wash the bottle was a
    // small grey shape at the tide line, found only because MARLOW said where
    // it was (playtest 51, finding 10).
    const night = lightsAreOn(new Date());
    const glintDepth = night ? WASH_DEPTH + 0.02 : atRow(MARKER_BAND, BEACH_BOTTLE.y) + 0.0001;
    const glint = this.add
      .image(x, y + 2, iconTextureKey('bottled-chart'))
      .setCrop(3, 4, 6, 1)
      .setOrigin(0, 0)
      .setTintFill(0xffffff)
      .setAlpha(this.still ? (night ? 0.8 : 0) : 0)
      .setDepth(glintDepth);
    this.beachBottle.push(glint);
    if (!this.still) {
      // A glint off the glass now and then: the bottle's own highlight, lit white.
      this.tweens.add({ targets: glint, alpha: { from: 0, to: 1 }, duration: 260, yoyo: true, repeat: -1, repeatDelay: night ? 1000 : 2200 });
    }
  }

  /**
   * Picks the bottle up, faced or stepped on: its chart into the vault, and
   * the words that say what it is and who would want to see it.
   */
  private pickUpBottle(tile: GridPosition): boolean {
    if (!sameTile(tile, BEACH_BOTTLE) || this.beachBottle.length === 0) {
      return false;
    }
    if (!this.saveManager.takeBottledChart()) {
      return false;
    }
    this.freshGame();
    for (const sprite of this.beachBottle) sprite.destroy();
    this.beachBottle = [];
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    audioManager.play('itemObtained');
    this.say(BOTTLE_FOUND_LINES, [BEACH_BOTTLE]);
    return true;
  }

  /**
   * MARLOW, by the library's end bookcase or in THE CHART ROOM: what he says
   * is where the hunt has got to (`huntStage`). Shown the bottled chart in the
   * library, he opens the bookcase and takes the player through; shown the
   * chest in his room, he opens it.
   */
  private speakToMarlow(room: BaseRoom, about: readonly GridPosition[]): void {
    const { hunt, held, coastOpen } = this.treasureNow();
    const stage = huntStage(hunt, held);
    this.figures
      .get(MARLOW.id)
      ?.setFrame(worldCharacterIdleFrame(getWorldCharacterAppearance('npc', MARLOW.design), directionBetween(about[0], this.currentTile) ?? 'left'));
    if (room.id === 'great-library') {
      if (stage !== 'first-chart') {
        this.say(marlowLibraryLines(stage), about);
        return;
      }
      const lines = marlowLibraryLines(stage);
      const goThrough = (said: readonly string[]): void =>
        this.goTo({ savedGame: this.saveManager.load() ?? this.savedGame, room: 'chart-room', stairsFrom: 'great-library', said }, 'interiorEnter');
      this.say(
        lines,
        about,
        () => {
          if (!this.saveManager.openChartRoom()) {
            this.bookcase?.shown.destroy();
            this.bookcase = undefined;
            this.say(['The bookcase will not budge: the game could not be saved.'], about);
            return;
          }
          this.sticksAtTheBookcase();
          if (!this.bookcase) {
            goThrough(CHART_ROOM_ARRIVAL_LINES);
            return;
          }
          // Seen to open, so not told it did.
          this.bookcase.whenOpen = () => goThrough(CHART_ROOM_ARRIVAL_LINES.slice(1));
          this.bookcase.shown.gives();
        },
        (index) => {
          if (index === lines.length - 1) {
            this.sticksAtTheBookcase();
          }
        },
      );
      return;
    }
    if (stage === 'chest') {
      if (!this.saveManager.openSeaChest()) {
        this.say(['The lock will not give: the game could not be saved.'], about);
        return;
      }
      const comesOut = getSpeciesById(CHEST_POKEMON.speciesId);
      const lines = chestOpenedLines((itemId) => getItemById(itemId)?.displayName ?? itemId, comesOut?.name.toUpperCase());
      const onShow = (said: readonly string[]): void =>
        this.goTo({ savedGame: this.saveManager.load() ?? this.savedGame, room: 'chart-room', at: { ...this.currentTile }, facing: this.facing, said, saidBy: { x: SEA_CHEST_AT.x, y: SEA_CHEST_AT.y + 1 } }, 'confirm');
      if (!CHEST_OPENS || !comesOut) {
        audioManager.play('itemObtained');
        onShow(lines);
        return;
      }
      // Put down in his own words, opened where it can be seen, and then on show.
      const [gently, ...opened] = lines;
      const stays = opened.splice(CHEST_BEATS.length);
      this.say([gently], about, () => {
        // In the favours list's slot, as the board is: one screen over the harbour at a time, held still under it.
        this.favoursScreen = openChestMoment(this, { comesOut, isShiny: CHEST_POKEMON.shiny, holds: CHEST_CONTENTS.map(({ itemId }) => itemId), said: opened }, this.still, () => {
          this.favoursScreen = null;
          this.input.keyboard?.resetKeys();
          onShow(stays);
        });
        if (!this.favoursScreen) {
          audioManager.play('itemObtained');
          onShow([...opened, ...stays]);
        }
      });
      return;
    }
    // A piece in hand is the one thing to do next, so it is the one thing he says.
    this.say(
      piecesToPin(hunt, held).length > 0
        ? ['MARLOW: Is that a piece in your things? Pin it on the board, go on!']
        : marlowRoomLines(stage, hunt, coastOpen, chartLeads(hunt)),
      about,
    );
  }

  /** MARLOW with his shoulder to the library's end bookcase, and whoever is at the player's heel to have a go after him (`feel/bookcaseGives.ts`). */
  private sticksAtTheBookcase(): void {
    const marlow = this.figures.get(MARLOW.id);
    // There is one place to stand and talk to him, right before it; from anywhere else it is the cut there was.
    if (!BOOKCASE_GIVES || this.bookcase || !marlow || !sameTile(this.currentTile, { x: LIBRARY_CHART_STAIR.x, y: LIBRARY_CHART_STAIR.y + 1 })) {
      return;
    }
    marlow.setFrame(worldCharacterIdleFrame(getWorldCharacterAppearance('npc', MARLOW.design), 'up'));
    const { partner } = this;
    const texture = partner?.figureTexture;
    const stands = partner?.standingTile();
    const dexId = partnerOf(this.savedGame.stash)?.pokemon.base.dexId;
    const { x, y } = this.player;
    this.bookcase = {
      shown: new BookcaseGives(
        this,
        {
          tile: END_BOOKCASE,
          marlow,
          partner:
            partner && texture && stands && dexId !== undefined
              ? { texture, dexId, at: { x: stands.x * TILE_SIZE + TILE_SIZE / 2, y: (stands.y + 1) * TILE_SIZE }, hide: () => partner.setOutOfSight(true) }
              : null,
          steps: (share) => {
            this.setPlayerPosition(x - Math.round(share * TILE_SIZE), y);
            this.player.setFrame(share > 0 && share < 1 ? getWalkFrames(this.facing)[share < 0.5 ? 0 : 2] : getIdleFrame(this.facing));
          },
        },
        this.still,
      ),
      whenOpen: undefined,
    };
  }

  /** The bookcase, a frame at a time. Answers whether it has the player watching: any press then is straight through it. */
  private tendTheBookcase(deltaMs: number): boolean {
    const { bookcase } = this;
    if (!bookcase) {
      return false;
    }
    if (bookcase.shown.listens && (this.isInteractionPressed() || this.anyKeyPressed())) {
      bookcase.shown.straightThrough();
    } else if (bookcase.shown.update(deltaMs)) {
      return bookcase.shown.isGiving;
    }
    const { whenOpen } = bookcase;
    bookcase.whenOpen = undefined;
    whenOpen?.();
    return true;
  }

  /** The chart, a frame at a time. Answers whether it has the player watching: any press then has the piece up at once. */
  private tendTheChart(deltaMs: number): boolean {
    const { chartGoesUp } = this;
    if (!chartGoesUp) {
      return false;
    }
    if (chartGoesUp.shown.listens && (this.isInteractionPressed() || this.anyKeyPressed())) {
      chartGoesUp.shown.straightUp();
    } else if (!chartGoesUp.isOver && !chartGoesUp.shown.update(deltaMs)) {
      chartGoesUp.isOver = true;
      chartGoesUp.shown.destroy();
    }
    // The whole of the board for the pin, as much of it as leaves room for the words while MARLOW talks, and back to the player.
    const { shown, look, whenPinned } = chartGoesUp;
    const looksAt = !shown.isUp ? look.whole : whenPinned || this.dialogBox.visible ? look.talking : 0;
    chartGoesUp.looking = looksTowards(chartGoesUp.looking, looksAt, deltaMs);
    this.cameras.main.setFollowOffset(FOLLOW_TILE.x, FOLLOW_TILE.y + Math.round(chartGoesUp.looking));
    if (whenPinned && !shown.isGoingUp && Math.round(chartGoesUp.looking) <= look.talking) {
      chartGoesUp.whenPinned = undefined;
      whenPinned();
    } else if (chartGoesUp.isOver && chartGoesUp.looking === 0 && looksAt === 0) {
      this.chartGoesUp = undefined;
    }
    return whenPinned !== undefined;
  }

  /**
   * THE CHART ROOM's board: a piece the vault holds is pinned up on YES, one at
   * a time, and MARLOW says what he sees on it. With nothing to pin it says
   * how the chart stands.
   */
  private workChartWall(about: readonly GridPosition[]): void {
    const { hunt, held, coastOpen } = this.treasureNow();
    const piece = piecesToPin(hunt, held)[0];
    if (!piece) {
      this.say(chartBoardLines(hunt, coastOpen), about);
      return;
    }
    const name = getItemById(piece.itemId)?.displayName ?? piece.itemId;
    // The piece is named on a line of its own, because a question must fit one
    // line or it lies over its own answers, and a piece's name is long.
    const ask = (): void => this.askInBox(PIN_QUESTION, (yes) => {
      if (!yes) {
        audioManager.play('cancel');
        return;
      }
      const after = this.saveManager.pinChartPiece(piece.id);
      if (!after) {
        this.say(['It could not be pinned: the game could not be saved.'], about);
        return;
      }
      const lines = pinnedLines(piece, after, name, this.partnerName(), coastOpen, chartLeads(after));
      if (!CHART_PINNED || this.still) {
        audioManager.play(chartWhole(after) ? 'itemObtained' : 'confirm');
        this.goTo({ savedGame: this.saveManager.load() ?? this.savedGame, room: 'chart-room', at: { ...this.currentTile }, facing: this.facing, said: lines }, 'confirm');
        return;
      }
      audioManager.play('confirm');
      // Seen to go up, so not told it did.
      const said = lines.slice(1);
      const isWhole = said.length - wholeChartLines(coastOpen).length;
      this.chartGoesUp?.shown.destroy();
      const { worldView, zoom, followOffset } = this.cameras.main;
      const viewTop = worldView.y + followOffset.y - FOLLOW_TILE.y;
      this.chartGoesUp = {
        isOver: false,
        look: boardLook({ viewTop, boardTop: CHART_WALL.y * TILE_SIZE, feet: (this.currentTile.y + 1) * TILE_SIZE, boxTop: viewTop + speechBox(this.scale).y / zoom }),
        looking: this.chartGoesUp?.looking ?? 0,
        shown: new ChartPinned(this, {
          board: CHART_WALL,
          hands: { x: this.player.x + TILE_SIZE / 2, y: this.player.y + TILE_SIZE },
          piece: loosePiece(piece, after, CHART_WALL),
          course: chartWhole(after) ? courseOnBoard(CHART_WALL) : null,
          pinned: () => this.redrawRoom(this.freshGame()),
          glad: () => this.figures.get(MARLOW.id),
        }),
        whenPinned: () =>
          this.say(said, about, undefined, (index) => {
            if (index === isWhole) {
              this.chartGoesUp?.shown.lineRuns();
            }
          }),
      };
    });
    // The explorer run's kit put every piece in the vault: it says so before
    // the first goes up, so nobody thinks the hunt was done for them by accident.
    const fromTheKit = isPlaytestRun() && hunt.pinned.length === 0;
    this.say([...(fromTheKit ? [PLAYTEST_PIECES_LINE] : []), `The ${name.toUpperCase()} is in your things.`], about, ask);
  }

  /**
   * Today's rumour from a source about the vale's secrets (`world/rumours.ts`),
   * recorded as heard; undefined when the source has none still true. A keeper
   * says theirs `once`, so it is not the first thing every visit.
   */
  private hearRumour(source: RumourSource, { once = false } = {}): string | undefined {
    const { raidProgress } = this.freshGame();
    const rumour = rumourFrom(
      source,
      { secretsFound: raidProgress.secretsFound ?? [], giftsReceived: raidProgress.giftsReceived },
      dayNumber(new Date()),
    );
    if (!rumour || (once && (raidProgress.rumoursHeard ?? []).includes(rumour.id))) {
      return undefined;
    }
    if (!this.visit && !isPlaytestRun()) {
      this.saveManager.recordRumoursHeard([rumour.id]);
      this.freshGame();
    }
    return rumour.line;
  }

  /**
   * Oak's fossil machine (`hub/fossils.ts`): what is on it, a fossil from the
   * vault put on it on YES, or what woke taken off it into the vault.
   */
  private workFossilMachine(about: readonly GridPosition[]): void {
    const game = this.freshGame();
    const fossil = game.raidProgress.fossil;
    const awake = fossil ? fossilAwake(fossil, game.raidProgress, game.raidInFlight) : false;
    const held = fossilsForTheMachine((itemId) => game.stash.itemCount(itemId), game.raidProgress);
    const lines = fossilMachineLines(fossil, awake, held, amberWeeps(game.raidProgress));
    if (fossil && awake) {
      const woken = this.saveManager.takeRevivedFossil();
      if (!woken) {
        this.say(['The machine will not open: the game could not be saved.'], about);
        return;
      }
      const backInTheLab = (said: readonly string[]): void => {
        this.goTo(
          { savedGame: this.saveManager.load() ?? this.savedGame, room: 'oaks-lab', at: { ...this.currentTile }, facing: this.facing, said: [...said, `${woken.base.name.toUpperCase()} went home to THE CHEST.`] },
          'confirm',
        );
      };
      const [moving, woke] = lines;
      // In the favours list's slot, as the board is: one screen over the harbour at a time, held still under it.
      this.favoursScreen = openFossilMoment(this, { wakes: woken.base, isAmber: fossil.itemId === 'old-amber', said: [moving, woke] }, this.still, () => {
        this.favoursScreen = null;
        this.input.keyboard?.resetKeys();
        backInTheLab([]);
      });
      if (!this.favoursScreen) {
        audioManager.play('itemObtained');
        audioManager.play('cry', { species: woken.base.dexId });
        backInTheLab(lines);
      }
      return;
    }
    if (!fossil && held.length > 0) {
      const itemId = held[0];
      const name = (getItemById(itemId)?.displayName ?? itemId).toUpperCase();
      this.say(lines, about, () =>
        this.askInBox(`Put the ${name} on the machine?`, (yes) => {
          if (!yes) {
            audioManager.play('cancel');
            return;
          }
          if (!this.saveManager.leaveFossil(itemId)) {
            this.say(['It could not be put on: the game could not be saved.'], about);
            return;
          }
          audioManager.play('confirm');
          this.goTo(
            { savedGame: this.saveManager.load() ?? this.savedGame, room: 'oaks-lab', at: { ...this.currentTile }, facing: this.facing, said: [`The ${name} is on the machine. It hums.`, 'OAK: Go on a raid. It will be awake when you get back.'] },
            'confirm',
          );
        }),
      );
      return;
    }
    this.say(lines, about);
  }

  private freshGame(): RestoredGame {
    this.savedGame = this.saveManager.load() ?? this.savedGame;
    return this.savedGame;
  }

  /**
   * BROCK'S WORKSHOP (`scenes/WorkshopScene.ts`), over his room where the
   * player stands in it, on one machine or on the next he would build. BUILD
   * and MOVE go out into the yard, where it is put down and paid for
   * (`base/fixturePlacing.ts`), the first of all by itself. Put away, the room
   * carries on: what he has to say, and Oak waiting outside.
   */
  private openWorkshop(upgradeId?: string): void {
    this.workshopOpens = false;
    if (this.leaving) {
      return;
    }
    // Not shown it by him - walked out on, or come back to since: his crate is opened now.
    const theirs = this.saveManager.openBrocksCrate();
    const noneYet = this.freshGame().raidProgress.workshopUpgrades.length === 0;
    const firstTime = this.saveManager.workshopHasBeenShown() && noneYet;
    this.player.stop();
    this.showHint('');
    audioManager.play('menuOpen');
    const room = this.place.room?.room;
    let placing: PlacingAsk | undefined;
    this.events.once(Phaser.Scenes.Events.RESUME, () => {
      this.input.keyboard?.resetKeys();
      this.spentPresses.spendHeld(this.directionKeys());
      if (placing) {
        this.goTo({ savedGame: this.freshGame(), placing }, 'interiorLeave');
        return;
      }
      if (oakWaitsOutside?.door === room?.id) {
        this.showTheWayOutToOak();
      }
      this.favourOwedIn(room)?.();
    });
    this.scene.pause();
    this.scene.launch('workshop', {
      pausedBase: true,
      game: () => {
        const { stash, raidProgress } = this.freshGame();
        return { stash, built: raidProgress.workshopUpgrades };
      },
      // The pack is off their back while they are in with him.
      you: lookTexture(this, readLook(this.savedGame.raidProgress.look), null, this.wornHonours()),
      ...(theirs ? { build: BROCKS_FIRST } : upgradeId === undefined ? {} : { build: upgradeId }),
      ...(firstTime ? { firstTime } : {}),
      places: (ask) => {
        placing = noneYet && ask.upgradeId === BROCKS_FIRST ? { ...ask, byItself: true } : ask;
      },
    } satisfies WorkshopSceneData);
  }

  /**
   * BILL'S shop (`scenes/BillScene.ts`), over his room where the player stands
   * in it. A deal that changes what is on his shelves or in his cabinet has the
   * room drawn again for it as the shop is put away; any other leaves it as it
   * was.
   */
  private openBillsShop(): void {
    if (this.leaving || !billIsOpen(traderCounterFor(this.freshGame()))) {
      return;
    }
    const room = this.place.room?.room;
    const onShow = (): string => {
      const game = this.freshGame();
      return JSON.stringify([goodsOnShelves(traderCounterFor(game)), game.raidProgress.traderCabinet]);
    };
    const before = onShow();
    this.player.stop();
    this.showHint('');
    audioManager.play('menuOpen');
    this.events.once(Phaser.Scenes.Events.RESUME, () => {
      this.input.keyboard?.resetKeys();
      this.spentPresses.spendHeld(this.directionKeys());
      if (onShow() !== before) {
        this.goTo({ savedGame: this.freshGame(), room: room?.id, at: { ...this.currentTile }, facing: this.facing }, 'confirm');
        return;
      }
      this.favourOwedIn(room)?.();
    });
    this.scene.pause();
    this.scene.launch('bill', {
      pausedBase: true,
      counter: () => traderCounterFor(this.freshGame()),
      pack: flowForGame(this.freshGame()).packItemId,
      deal: (good, gives) => this.billDeals(good, gives),
    } satisfies BillSceneData);
  }

  /** Strikes one of his deals, and what he lets go of is in the player's bag (`base/boughtIntoBag.ts`). */
  private billDeals(good: BillGood, gives: GoodShown['gives']): ReturnType<BillSceneData['deal']> {
    const had = gives ? inTheBag(this.freshGame(), gives.itemId) : 0;
    const struck =
      good.kind === 'stock'
        ? this.saveManager.buyTraderStock(good.itemId)
        : good.kind === 'barter'
          ? this.saveManager.takeTraderBarter(good.barterId)
          : this.saveManager.buyTraderBerth();
    if (!struck.ok || !struck.saved) {
      return { ok: false, message: struck.ok ? DEAL_NOT_SAVED_LINE : struck.message };
    }
    if (!gives) {
      return { ok: true, message: struck.message };
    }
    const inBag = packWhatWasBought(this.saveManager, gives.itemId, gives.quantity, had) ? had + gives.quantity : null;
    return { ok: true, message: struck.message, inBag };
  }

  /**
   * Bill on the mat, after his greeting: whether they want his whole list.
   * Everything on it is on his shelves too, a walk away. He cannot keep quiet
   * about anything old, once (`world/rumours.ts`) - but as the player turns to
   * go, never in the middle of his welcome, where it sat between the shop and
   * its prices (the harbour critic tour, 26 Nov 2026). With his shop shut
   * (`billIsOpen`) there is nothing to ask.
   */
  private billOffersHisList(room: BaseRoom, about: readonly GridPosition[]): void {
    const seeIt = (answer: (yes: boolean) => void): void =>
      billIsOpen(traderCounterFor(this.freshGame())) ? this.askInBox(SEE_THE_LIST_QUESTION, answer) : answer(false);
    seeIt((yes) => {
      if (yes) {
        this.oweFavour(room, 'trader');
        this.openBillsShop();
        return;
      }
      const rumour = this.hearRumour('bill', { once: true });
      const favour = (): void => this.sayFavourIfAny('trader', about);
      if (rumour) {
        this.say([rumour], about, favour);
      } else {
        favour();
      }
    });
  }

  /**
   * Bill on a thing on his shelves (`hub/billTalk.ts`): the deal in his own words,
   * and YES or NOT NOW if it can be struck. A barter takes the thing off the shelf
   * and puts what it cost on the cabinet, so the room is drawn again for it; a
   * purchase changes nothing to look at, and he can sell another at once.
   */
  private billNames(good: BillGood, about: readonly GridPosition[]): void {
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    const { lines, question, spendsForGood } = billQuote(traderCounterFor(this.freshGame()), good);
    if (question === undefined) {
      this.say(lines, about);
      return;
    }
    this.say(lines, about, () =>
      this.askInBox(question, (yes) => this.billStrikes(good, yes, about), spendsForGood ? { spendsForGood } : {}),
    );
  }

  private billStrikes(good: BillGood, yes: boolean, about: readonly GridPosition[]): void {
    if (!yes) {
      audioManager.play('cancel');
      this.say([NOT_DEALT_LINE], about);
      return;
    }
    const shelvesBefore = JSON.stringify(goodsOnShelves(traderCounterFor(this.freshGame())));
    const struck =
      good.kind === 'stock'
        ? this.saveManager.buyTraderStock(good.itemId)
        : good.kind === 'barter'
          ? this.saveManager.takeTraderBarter(good.barterId)
          : this.saveManager.buyTraderBerth();
    if (!struck.ok) {
      this.say([struck.message], about);
      return;
    }
    if (!struck.saved) {
      this.say([DEAL_NOT_SAVED_LINE], about);
      return;
    }
    // A deal that changes what is on his shelves - a trade struck, the last of a
    // ration, the berth taken - has the room drawn again for it.
    if (good.kind === 'barter' || JSON.stringify(goodsOnShelves(traderCounterFor(this.freshGame()))) !== shelvesBefore) {
      this.goTo(
        {
          savedGame: this.saveManager.load() ?? this.savedGame,
          room: this.place.room?.room.id,
          at: { ...this.currentTile },
          facing: this.facing,
          said: [dealtLine(good)],
        },
        'confirm',
      );
      return;
    }
    this.freshGame();
    audioManager.play('confirm');
    this.say([dealtLine(good)], about);
  }

  /** What this person tells a newcomer, the first time and never again; recorded as it is said. */
  private sayFirstWords(id: FirstWordsId, about: readonly GridPosition[], then: () => void): void {
    if (hasHeard(this.savedGame.raidProgress.firstWordsHeard, id)) {
      then();
      return;
    }
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.hearFirstWords(id);
    this.say(spokenLines(FIRST_WORDS[id], houseName()), about, then);
  }

  /**
   * Oak after his greeting, as FireRed's Oak in his lab: shall he look at the
   * Pokédex? YES hands over the next milestone's reward if one is due
   * (`hub/pokedex.ts`), and otherwise is his count and the next milestone. His
   * favour, if he has one, comes after either answer.
   */
  private oakAsksAfterThePokedex(about: readonly GridPosition[]): void {
    this.askInBox(OAK_POKEDEX_QUESTION, (yes) => {
      // His own favour if he has one, or else the mission open, in one line (`oakRemindsOf`).
      const favour = (): void => {
        if (this.favourHere('lab')) {
          this.sayFavourIfAny('lab', about);
          return;
        }
        const open = missionAskedFor(this.savedGame.raidProgress);
        if (open) {
          this.say([oakRemindsOf(open.errand, this.savedGame.stash.itemCount(open.errand.itemId) > 0)], about);
        }
      };
      if (!yes) {
        favour();
        return;
      }
      const progress = this.freshGame().raidProgress;
      const owned = pokedexOwned(progress.pokedexOwned, this.savedGame.stash).length;
      if (dueMilestone(owned, progress.pokedexRewards)) {
        this.oakGives(about, favour);
        return;
      }
      this.say(pokedexLookLines(owned), about, favour);
    });
  }

  /**
   * Professor Oak hands over the next milestone's reward, if one is due.
   * Written into the vault and recorded in one save before he says a word, so
   * it is given once however the room is left; two crossed at once are said one
   * after the other.
   */
  private oakGives(about: readonly GridPosition[], then: () => void, continuing = false): void {
    const progress = this.savedGame.raidProgress;
    if (!dueMilestone(pokedexOwned(progress.pokedexOwned, this.savedGame.stash).length, progress.pokedexRewards)) {
      then();
      return;
    }
    const given = this.saveManager.claimPokedexReward();
    if (!given) {
      then();
      return;
    }
    this.savedGame = this.saveManager.load() ?? this.savedGame;
    // Oak's last reward is the Hauler frame: it goes straight on.
    this.dressPlayer();
    audioManager.play('itemObtained');
    this.say(
      milestoneWords(given.milestone, given.owned, continuing).lines,
      about,
      () => {
        this.handed?.putAway();
        this.oakGives(about, then, true);
      },
      (index) => {
        // "Here, take ...", after what he makes of the count.
        if (index === (continuing ? 1 : 2)) {
          this.handAcross(given.milestone.reward, about[0]);
        }
      },
    );
  }

  /**
   * The cork board (`base/corkBoard.ts`): walked up to on the lab's wall, or
   * shown by Oak at the rail after whatever he has to say first.
   */
  private readTheBoard(about: readonly GridPosition[], lead: readonly string[] = []): void {
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    // Oak says what his signposts are the first time his board pins THREE
    // POSTS up, which it holds back until he has: heard once they are read, so
    // a page that goes in the middle is told again (`labBoard.ts`,
    // `oakBeforeHisBoard`). Then the board is looked at close, and nothing on
    // it is read out (`corkBoard.ts`).
    const posts = oakBeforeHisBoard(this.savedGame);
    const job = surveyOakGives(this.savedGame.raidProgress);
    const words = [...lead, ...posts];
    // Shown by Oak at the rail, it is his board and not his lab's wall.
    const look = (): void => this.lookAtTheBoard(lead.length > 0 ? 'Professor Oak' : undefined);
    if (words.length === 0) {
      look();
      return;
    }
    this.say(words, about, () => {
      if (job !== undefined) {
        this.saveManager.giveJob(job);
        this.hearFirstWords('stakes');
      }
      look();
    });
  }

  /** Oak's cork board up close: every job and favour a slip with a picture on it. */
  private lookAtTheBoard(place?: string): void {
    if (this.leaving || this.favoursScreen || this.choosing) {
      return;
    }
    this.showHint('');
    audioManager.play('menuOpen');
    const game = this.savedGame;
    // It stands in the favours list's slot: one screen over the harbour at a
    // time, held still under it the same way.
    this.favoursScreen = openCorkBoard(
      this,
      corkBoard(game),
      (mapId, room) => wallMapPicture(game, mapId, fitPicture(mapPictureSize(mapId), room).step),
      () => {
        this.favoursScreen = null;
        this.input.keyboard?.resetKeys();
        this.spentPresses.spendHeld(this.directionKeys());
        audioManager.play('menuClose');
        this.showMoment();
      },
      place,
    );
  }

  /**
   * THE RAID ARENA's sign-up board, faced (`base/rooms.ts`, `opens: 'friend'`):
   * the room of starting blocks, there and then (`ui/FriendRoomPage.ts`). It
   * asked "Going to raid with a friend?" first, of somebody who had walked up
   * to the board for raiding with a friend and pressed.
   */
  private askAtTheFriendBoard(): void {
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    if (this.namePrompt) {
      return;
    }
    if (raidName()) {
      this.openFriendRoom();
      return;
    }
    // A friend has only a name to find you by, so the board asks for one
    // itself: its screen had four sentences saying where to go and be asked
    // (Olly, 22 Dec 2026, of the words on every screen).
    this.standStill();
    this.namePrompt = openNameScreen(this, { where: 'friend', service: nameService(), takenName: givenUpPlayerName() }, (end) => {
      this.nameScreenEnded();
      if (typeof end === 'object') {
        this.takeTheName(end.name);
        this.openFriendRoom();
        return;
      }
      this.showMoment();
    });
  }

  /** RAID WITH A FRIEND, on the hall's own floor, which stands still while it is up. */
  private openFriendRoom(): void {
    const [rooms, name] = [friendRoom(), raidName()];
    if (this.leaving || this.favoursScreen || this.choosing || !rooms || !name) {
      return;
    }
    this.placeSign?.takeDown();
    this.showHint('');
    audioManager.play('menuOpen');
    const maps = [...new Set(offeredInsertions(this.savedGame.raidProgress).map(({ mapId }) => mapId))];
    const askedFor = new Set<string>();
    let going = false;
    this.favoursScreen = openFriendRoom(
      this,
      {
        rooms,
        name,
        maps: maps.map((mapId) => ({ mapId, name: worldMapName(mapId) })),
        ready: () => this.readyForFriends(),
        refuses: (mapId) => roomRefused(mapId, maps),
        dressed: ({ look, pack, honours }) => lookTexture(this, look, pack, honours),
        heel: (species, shiny) => heelTexture(this, species, shiny, askedFor),
        go: () => {
          going = true;
        },
      },
      // The hall's stone, wherever they read the board from: from the runner it was a floor of carpet edges.
      this.hereWithYou({ x: ARENA_FRIEND_BOARD.x - 1, y: ARENA_FRIEND_BOARD.y }),
      () => {
        this.favoursScreen = null;
        // As FAVOURS does: a key held as it opened never came back up here.
        this.input.keyboard?.resetKeys();
        this.spentPresses.spendHeld(this.directionKeys());
        this.backFromTheFriendRoom(going);
      },
    );
  }

  /**
   * The room shut: straight up to the gate for whoever said LET'S GO, over the
   * room's own map. The pit shows one map at a time, so a room on another is the
   * hall opened again where they stand.
   */
  private backFromTheFriendRoom(going: boolean): void {
    const { arena } = this;
    const held = heldRoomMapId();
    if (arena && held && held !== arena.mapId) {
      this.leaving = true;
      this.scene.start('base', { room: this.place.room?.room.id, at: going ? RUNNER_AT_THE_RAIL : { ...this.currentTile }, facing: going ? 'up' : this.facing } satisfies BaseSceneData);
      return;
    }
    if (going && arena) {
      this.toTheRail(arena, true);
      return;
    }
    audioManager.play('menuClose');
    this.showMoment();
  }

  /** How this player looks and who is with them, for the others in their room. */
  private readyForFriends(): ReadyLook {
    const { partner } = this;
    return {
      look: readLook(this.savedGame.raidProgress.look),
      pack: this.wornPack(),
      honours: this.wornHonours(),
      partner: partner ? { species: partner.species, shiny: partner.pokemon.shiny } : null,
    };
  }

  /**
   * Nurse Joy at her counter, after her greeting (`hub/centerCounter.ts`): she
   * asks, with who she would heal and what it costs in the question, and YES
   * or NOT NOW. Her favour, if she has one, comes after the answer - except
   * her own bag brought home, which she sees and thanks you for first: asked
   * to heal and sent off before a word about it, a newcomer carrying it was
   * thanked last (fresh-player playtest, 2 Dec 2026). Brought home to a team
   * with nobody hurt, she then asks nothing about healing Pokémon she has
   * just seen are fit (the menus hunt, 2 Dec 2026: she healed CHARMANDER at
   * the shore, and the MEDICINE BAG walked in to "Shall I heal your Pokémon?").
   */
  private joyOffers(about: readonly GridPosition[], thanked = false): void {
    this.savedGame = this.saveManager.load() ?? this.savedGame;
    const brought = thanked ? undefined : this.favourHere('stash');
    if (brought?.kind === 'thanks') {
      this.sayFavour(brought, about, () => this.joyOffers(about, true), () => this.clearKeeperMark());
      return;
    }
    const free = isPlaytestRun();
    const offer = centerOffer(this.savedGame, free);
    const favour = (): void => this.sayFavourIfAny('stash', about);
    if (offer.allFit && thanked) {
      return;
    }
    joyHasAsked = true;
    this.askInBox(
      offer.question,
      (yes) => {
        if (!yes) {
          audioManager.play('cancel');
          this.say([NOT_HEALED_LINE], about, favour);
          this.showTheWayOutToOak();
          return;
        }
        if (!offer.heals) {
          this.say(offer.lines, about, favour);
          return;
        }
        const outcome = this.saveManager.healAtCenter();
        const room = this.place.room?.room;
        if (!outcome || !room) {
          this.say(['I’m so sorry. Your game could not be saved, so nobody has been treated.'], about, favour);
          return;
        }
        // The room is drawn again, without the Poké Balls waiting on her
        // counter, and she turns back with her favour once she has said so.
        this.oweFavour(room, 'stash');
        this.goTo(
          {
            savedGame: this.saveManager.load() ?? this.savedGame,
            room: room.id,
            at: { ...this.currentTile },
            facing: this.facing,
            said: [healedLine(outcome.chargedMs, outcome.pendingRecoveryMs, free), ...offer.lines],
          },
          'heal',
        );
      },
      offer.spendsForGood ? { spendsForGood: true } : {},
    );
  }

  /**
   * The Day-Care Man at his fence (`hub/dayCare.ts`): somebody with nobody in
   * his care is asked in his own words and then sends somebody over his fence
   * (`openDayCare`), unless there is only one Pokémon at base, when he says so in the yard
   * (`dayCareTurnedAway`); somebody he is raising a Pokémon for is told how it
   * has grown, and asked.
   */
  private speakToDayCareMan(at: GridPosition): void {
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    // His feed sack first, as anybody's favour comes first (`hub/errands.ts`).
    const favour = this.favourHere(harbourGiver(DAY_CARE_KEEPER.id));
    if (favour) {
      this.sayFavour(favour, [at], () => undefined, () => this.clearHarbourMark(DAY_CARE_KEEPER.id));
      return;
    }
    const game = this.savedGame;
    const stay = game.stash.dayCare();
    const turnedAway = dayCareTurnedAway(game.stash);
    if (turnedAway) {
      this.say(turnedAway, [at]);
      return;
    }
    if (!stay) {
      this.say(DAY_CARE_OFFER_LINES, [at], () => this.openDayCare());
      return;
    }
    const report = dayCareReport(stay, raidsCompleted(game.raidProgress, game.raidInFlight));
    this.say(checkOnLines(report), [at], () =>
      this.askInBox(takeBackQuestion(stay.pokemon.name), (yes) => {
        if (!yes) {
          audioManager.play('cancel');
          this.say([NOT_TAKEN_BACK_LINE], [at]);
          return;
        }
        const taken = this.saveManager.takeBackFromDayCare();
        if (!taken) {
          // Two tabs share one save: the other may have fetched it while this
          // one stood at his fence, and then nothing failed - he has nobody.
          const now = this.saveManager.load();
          if (now && now.stash.dayCare()?.id !== stay.id) {
            this.goTo({ savedGame: now, at: { ...this.currentTile }, said: [takenElsewhereLine(stay.pokemon.name)] }, 'interiorLeave');
            return;
          }
          this.say(['It could not be taken back: the game could not be saved.'], [at]);
          return;
        }
        audioManager.play('confirm');
        // The yard is drawn again, with nobody in the pen. A move it has no room
        // for is asked the next time a screen opens (`hub/pendingMoves.ts`).
        this.goTo(
          {
            savedGame: this.saveManager.load() ?? this.savedGame,
            at: { ...this.currentTile },
            said: takenBackReport(taken),
            cameBack: { speciesId: stay.pokemon.base.id, isShiny: stay.pokemon.shiny },
          },
          'interiorLeave',
        );
      }),
    );
  }

  /**
   * His yard, from in front of the fence (`ui/DayCarePage.ts`). He says he will
   * look after whoever went over it out here, where they are walking about in
   * the pen behind him by then.
   */
  private openDayCare(): void {
    if (this.leaving || this.favoursScreen || this.choosing) {
      return;
    }
    this.standStill();
    this.placeSign?.takeDown();
    audioManager.play('menuOpen');
    this.favoursScreen = openDayCare(this, { saves: this.saveManager }, (left) => {
      this.favoursScreen = null;
      // As FAVOURS does: a key held as it opened never came back up here.
      this.input.keyboard?.resetKeys();
      this.spentPresses.spendHeld(this.directionKeys());
      const now = this.saveManager.load();
      if (left !== undefined && now) {
        this.goTo({ savedGame: now, at: { ...this.currentTile }, said: leftLines(left) }, 'interiorLeave');
        return;
      }
      this.showMoment();
    });
  }

  /**
   * THE TRADER's mat (`ui/TraderPage.ts`), over the lawn he is stood on: the
   * harbour behind him is the harbour as this save has it, in the light there is.
   * A trade made is seen out here, as he says so (`sayTraded`).
   */
  private openTrader(): void {
    if (this.leaving || this.favoursScreen || this.choosing) {
      return;
    }
    this.standStill();
    this.placeSign?.takeDown();
    audioManager.play('menuOpen');
    const { raidProgress } = this.savedGame;
    const harbour = { ...getBaseMapFor(raidProgress), sources: BASE_TILESET.sources, cloudOver: (area: TileRect) => paintCloudLying(cloudBanksLifted(raidProgress), area) };
    this.favoursScreen = openTrader(this, { saves: this.saveManager, ground: this.hereWithYou().ground, harbour, hour: harbourWash(new Date()) }, (struck) => {
      this.favoursScreen = null;
      // As FAVOURS does: a key held as it opened never came back up here.
      this.input.keyboard?.resetKeys();
      this.spentPresses.spendHeld(this.directionKeys());
      const now = this.saveManager.load();
      if (struck && now) {
        if (!TRADED_ACROSS) {
          audioManager.play('itemObtained');
        }
        this.goTo({ savedGame: now, at: { ...this.currentTile }, said: struck.lines, saidBy: TRADER_POSITION, ...(TRADED_ACROSS ? { traded: struck.traded } : {}) }, 'interiorLeave');
        return;
      }
      this.showMoment();
    });
  }

  /**
   * Somebody about the harbour, spoken to: if they have a favour to ask, a
   * thing to take or a loss to hear about, they turn and say it - the same
   * conversation a keeper has, with nothing to open after it. Says whether
   * they had anything to say about one.
   */
  private speakForFavour(person: HarbourPerson, at: GridPosition): boolean {
    const beat = this.favourHere(harbourGiver(person.id));
    if (!beat) {
      return false;
    }
    this.harbourLife?.face(person.id, this.towardThePlayer(at));
    this.sayFavour(beat, [at], () => undefined, () => this.clearHarbourMark(person.id));
    return true;
  }

  /**
   * A favour said in the dialogue box: asked, ending on its question; handed
   * over and paid for in one write before a word is said, so it is paid once
   * however the box is left; or a loss heard. `then` follows the last line,
   * and `answered` takes the "!" down once there is nothing more to say.
   */
  private sayFavour(
    beat: ErrandBeat,
    about: readonly GridPosition[],
    then: () => void,
    answered: () => void,
    spoken?: (line: string) => string,
  ): void {
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    const { errand } = beat;
    if (beat.kind === 'ask') {
      const asked = beat.errand;
      this.say(errandLines(beat, undefined, spoken), about, () => this.askFavour(asked, about, then, answered));
      return;
    }
    answered();
    if (beat.kind === 'thanks') {
      const done = this.saveManager.completeErrand(errand.id);
      if (!done) {
        then();
        return;
      }
      this.savedGame = this.saveManager.load() ?? this.savedGame;
      this.stopThinkingOf(errand);
      // What was paid: an HM already owned comes as its worth at Bill's.
      const lines = errandLines(beat, done.reward, spoken, done.heldBy);
      // The last mission's thing handed over in the yard with Oak not walking
      // them: the harbour's ending
      // follows the thanks, Oak on the radio. On his walk he says it himself
      // (`oakGoesBack`); in a room it waits for the yard.
      const ending = !this.escort && !this.place.room && harbourAwakeDue(this.savedGame.raidProgress);
      const goOn = ending
        ? (): void => {
            then();
            this.theEnding(() => this.beginHarbourAwake());
          }
        : then;
      // Walked home by Oak, it waits for his lab to wake (`joyWokeTheSquare`).
      const after = (): void => {
        this.handed?.putAway();
        this.giftTold();
        if (this.escort) {
          goOn();
        } else {
          this.showTheBoss(errand.id, goOn);
        }
      };
      // The jingle and the thing itself on the line that names it, and not on what it is for after.
      const receivedAt = lines.length - rewardLines(done.reward, (said) => said, done.heldBy).length;
      const friend = done.reward.pokemon?.[0]?.speciesId;
      this.say(lines, about, after, (index) => {
        if (index === 0) {
          this.handAcross([{ itemId: errand.itemId, quantity: 1 }], about[0], 'them');
          if (errand.itemId === SUN_HAT) {
            // Off their head, and into the hands of whoever wanted it.
            this.dressPlayer();
          }
        }
        if (index === receivedAt - 1) {
          this.friendComesOut(friend, about[0]);
        }
        if (index === receivedAt) {
          this.handAcross(done.reward.items, about[0], done.heldBy === undefined ? 'player' : 'partner');
          this.friendJumpsUp(friend, about[0]);
          audioManager.play('itemObtained');
        }
      });
      return;
    }
    this.saveManager.hearErrandLoss(errand.id);
    this.savedGame = this.saveManager.load() ?? this.savedGame;
    this.say(errandLines(beat, undefined, spoken), about, then);
  }

  /**
   * A question in the dialogue box's own frame, with YES first as FireRed's box
   * is; ESC is NOT NOW. One whose YES cannot be taken back opens on NOT NOW and
   * ignores clicks for a moment, because the key or the click that finished the
   * last line is still in the player's hand (`HubScene.armedDeal`'s rule);
   * `keysArmingMs` ignores OK from the keys and the pad for as long. One
   * answer alone is a go-ahead, and ESC is the only no.
   */
  private askInBox(
    question: string,
    answer: (yes: boolean) => void,
    {
      spendsForGood = false,
      startOnNotNow = false,
      options = FAVOUR_ANSWERS,
      picture,
      keysArmingMs = 0,
    }: {
      spendsForGood?: boolean;
      startOnNotNow?: boolean;
      options?: readonly [string, string] | readonly [string];
      picture?: ChoicePromptOptions['picture'];
      keysArmingMs?: number;
    } = {},
  ): void {
    audioManager.play('menuOpen');
    this.showHint('');
    const answered = (yes: boolean): void => {
      this.boxQuestion?.prompt.destroy();
      this.boxQuestion = null;
      // The keys of the question were spent on it, not on a step, and so was a finger.
      this.spendAnsweringTap();
      this.spentPresses.spendHeld(this.directionKeys());
      answer(yes);
    };
    this.boxQuestion = {
      answer: answered,
      ...(keysArmingMs > 0 ? { keysFrom: this.time.now + keysArmingMs } : {}),
      prompt: new ChoicePrompt(this, {
        ...speechBox(this.scale),
        // With nothing asked the answers stand alone (`ChoicePrompt`): in the
        // foot of the screen's corner, wherever the last line was seated.
        ...(question || picture ? { y: this.dialogBox.y } : {}),
        lines: question ? [question] : [],
        options,
        picture,
        selected: spendsForGood || startOnNotNow ? 1 : 0,
        // Every answer: the click that moved the box on to the question stands
        // where YES may now be drawn.
        clickArmingMs: RELEASE_ARMING_MS,
        onChoose: (index) => answered(index === 0),
      }),
    };
  }

  /** The favour's question, once what they had to say about it is read. */
  private askFavour(errand: AskedErrand, about: readonly GridPosition[], then: () => void, answered: () => void): void {
    this.askInBox(errand.question, (yes) => this.answerFavour(errand, yes, about, then, answered));
  }

  /**
   * YES takes the favour - recorded at once, so it is laid on the next raid
   * however the room is left - and NOT NOW leaves it to be asked again after
   * the next raid. Either way the giver says one line about it.
   */
  private answerFavour(
    errand: AskedErrand,
    yes: boolean,
    about: readonly GridPosition[],
    then: () => void,
    answered: () => void,
  ): void {
    answered();
    if (yes) {
      const progress = this.savedGame.raidProgress;
      this.savedGame = this.saveManager.askErrand(errand.id)
        ? (this.saveManager.load() ?? this.savedGame)
        : { ...this.savedGame, raidProgress: { ...progress, errands: withErrandAsked(progress.errands, errand.id) } };
      audioManager.play('confirm');
      this.say([errand.accepted], about, then);
      return;
    }
    declineErrand(errand.id, raidsDeployed(this.savedGame.raidProgress));
    audioManager.play('cancel');
    this.say([errand.declined], about, then);
  }

  /**
   * A "!" over the keeper while they have something to say about their favour,
   * as a FireRed trainer's mark goes up over somebody who wants a word. It is
   * the room's own say-so: the door's caption has already said it from the yard.
   */
  private markKeeper(room: BaseRoom): void {
    const keeper = room.keeper;
    // Nobody has a favour to ask of somebody with no partner yet.
    if (this.choosing) {
      return;
    }
    if (!keeper || room.screen === null) {
      return;
    }
    // A mission's keeper thinks of their thing until it is home, and never wears a "!".
    const wanted = missionWantedBy(room.screen, this.savedGame.raidProgress);
    if (wanted) {
      const thought = this.thinkingOf(wanted.itemId, CANOPY_BAND + 0.15);
      this.seatThought(thought, { x: keeper.position.x * TILE_SIZE, y: keeper.position.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET }, keeper.design);
      this.thoughts.set(ROOM_THOUGHT, thought);
      return;
    }
    // Only a favour wants a word: a greeting is said to anybody, so it marks nobody.
    if (this.favourHere(room.screen) === undefined) {
      return;
    }
    const head = getCharacterDesign(keeper.design).headPixelY;
    this.keeperMark = drawEmoteBubble(this, 'exclaim').setPosition(
      Math.round(keeper.position.x * TILE_SIZE + TILE_SIZE / 2 - BUBBLE_WIDTH / 2),
      keeper.position.y * TILE_SIZE + PLAYER_SPRITE_Y_OFFSET + head - BUBBLE_HEIGHT,
    );
  }

  private clearKeeperMark(): void {
    this.keeperMark?.destroy();
    this.keeperMark = null;
  }

  /**
   * THE BATTLE ARENA's counter (`scenes/DojoCounterScene.ts`): who to fight and
   * who to bring, up over the paused room. Choosing FIGHT comes back here, and the
   * bout starts on copies (`arena/boutRules.ts`), writing nothing.
   */
  private openDojoCounter(mode?: DojoRunMode): void {
    if (this.leaving) {
      return;
    }
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    audioManager.play('menuOpen');
    let chosen: DojoChoice | null = null;
    this.events.once(Phaser.Scenes.Events.RESUME, () => {
      this.input.keyboard?.resetKeys();
      if (chosen) {
        this.startDojoBout(chosen);
        return;
      }
      // Her counter closes back into the room rather than starting it again,
      // so what she owes (`oweFavour`) is said here, as a room started afresh
      // says it: the BATTLE ARENA's belt was never taken back otherwise.
      const turnsToYou = this.favourOwedIn(this.place.room?.room);
      if (turnsToYou) {
        turnsToYou();
        return;
      }
      this.showMoment();
    });
    this.scene.pause();
    this.scene.launch('dojo-counter', {
      pausedBase: true,
      ...(mode ? { mode } : {}),
      fight: (choice: DojoChoice) => {
        chosen = choice;
      },
    } satisfies DojoCounterSceneData);
  }

  /** On to the mat: flat-level copies of the team chosen, no bag, against the regular chosen. */
  private startDojoBout(choice: DojoChoice): void {
    if (choice.run) {
      // A cup or rental bout: the mat is the run's (`arena/arenaRuns.ts`).
      const record = this.freshGame().raidProgress.dojo;
      const now = new Date();
      // Stamped with when it starts, and with the bout the counter said it was.
      const run = stampRun(choice.run, record, now);
      const bout = runBout(run, choice.team, record, now);
      if (!bout) {
        return;
      }
      this.leaving = true;
      audioManager.play('battleStart');
      const boutId = this.markBout((id) => ({ id, kind: 'dojo', opponent: choice.opponent, run }));
      const stake = dojoYieldStake(record, run, now);
      const data: BattleSceneData = {
        party: new PokemonParty(bout.party),
        bag: dojoBag(),
        trainer: bout.trainer,
        hunterBattle: true,
        weather: bout.weather,
        exhibition: { dojo: choice.opponent, at: { ...this.currentTile }, run, ...(boutId ? { boutId } : {}), ...(stake ? { stake } : {}) },
      };
      this.cameras.main.fadeOut(220, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('battle', data));
      return;
    }
    const record = this.freshGame().raidProgress.dojo;
    const foe = dojoFoe(choice.opponent, classOf(record));
    if (!foe || choice.team.length === 0) {
      return;
    }
    const boutId = this.markBout((id) => ({ id, kind: 'dojo', opponent: foe.id }));
    const stake = dojoYieldStake(record, undefined, new Date());
    const data: BattleSceneData = {
      party: new PokemonParty(dojoParty(choice.team)),
      bag: dojoBag(),
      trainer: foeTrainer(foe, choice.team.length),
      hunterBattle: true,
      exhibition: { dojo: foe.id, at: { ...this.currentTile }, ...(boutId ? { boutId } : {}), ...(stake ? { stake } : {}) },
    };
    this.leaving = true;
    audioManager.play('battleStart');
    this.cameras.main.fadeOut(220, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('battle', data));
  }

  /**
   * THE GAME CORNER's POKéMON JUMP cabinet or its prize window: a screen over
   * the paused harbour (`scenes/GameCornerScene.ts`). Coming back, the room is
   * drawn again, so the cabinet's caption says the new best.
   */
  private openGameCorner(mode: GameCornerSceneData['mode'], after?: () => void): void {
    if (this.leaving) {
      return;
    }
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    audioManager.play('menuOpen');
    this.events.once(Phaser.Scenes.Events.RESUME, () => {
      this.input.keyboard?.resetKeys();
      this.savedGame = this.saveManager.load() ?? this.savedGame;
      this.redrawRoom(this.savedGame);
      this.showMoment();
      after?.();
    });
    this.scene.pause();
    this.scene.launch('game-corner', { mode, pausedBase: true } satisfies GameCornerSceneData);
  }

  /**
   * BERRY PICKING or THE FIELD-MOVE COURSE: a game of its own over the paused
   * harbour (`scenes/BerryPickingScene.ts`, `scenes/FieldCourseScene.ts`), as
   * POKéMON JUMP is. Coming back, the place is drawn again, so a cabinet's or
   * the course's caption says the new best.
   */
  private openMinigame(scene: 'berry-picking' | 'field-course' | OutdoorGameId): void {
    if (this.leaving) {
      return;
    }
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    audioManager.play('menuOpen');
    this.events.once(Phaser.Scenes.Events.RESUME, () => {
      this.input.keyboard?.resetKeys();
      this.savedGame = this.saveManager.load() ?? this.savedGame;
      if (this.place.room) {
        this.redrawRoom(this.savedGame);
      } else {
        // Out on the promenade the doors' second lines (the PRIZE WINDOW's
        // tickets) are captions of the yard's own, so they are made again.
        this.worldLabels.forEach((label) => label.destroy());
        this.worldLabels = [];
        this.createCaptions();
      }
      this.showMoment();
    });
    this.scene.pause();
    this.scene.launch(scene, { pausedBase: true });
  }

  /**
   * A book in THE GREAT LIBRARY, read full screen on its plinth
   * (`scenes/LibraryBookScene.ts`), over the paused harbour; closing it puts
   * the player back in front of its lectern.
   */
  private openBook(bookId: string): void {
    if (this.leaving) {
      return;
    }
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    this.events.once(Phaser.Scenes.Events.RESUME, () => {
      this.input.keyboard?.resetKeys();
      this.showMoment();
    });
    this.scene.pause();
    this.scene.launch('library-book', { bookId, pausedBase: true } satisfies LibraryBookSceneData);
  }

  /**
   * THE HARBOUR BOUTIQUE, or the wardrobe at home: a screen over the paused
   * harbour (`scenes/BoutiqueScene.ts`). Coming back, the player is redrawn
   * in whatever they walked out in.
   */
  private openBoutique(mode: BoutiqueSceneData['mode']): void {
    if (this.leaving) {
      return;
    }
    this.player.stop();
    this.player.setFrame(getIdleFrame(this.facing));
    this.showHint('');
    audioManager.play('menuOpen');
    this.events.once(Phaser.Scenes.Events.RESUME, () => {
      this.input.keyboard?.resetKeys();
      this.savedGame = this.saveManager.load() ?? this.savedGame;
      this.dressPlayer();
      this.showMoment();
    });
    this.scene.pause();
    this.scene.launch('boutique', { mode, pausedBase: true } satisfies BoutiqueSceneData);
  }

  /**
   * The pack on the player's back about the base: the one the rack has out while
   * they are in the hall, and otherwise the one it would open on, which is the
   * best the vault holds. Nothing until a game has begun and the player has
   * stepped off the rail with their partner (`handingOver`), and nothing if the
   * vault holds no pack at all.
   */
  private wornPack(): PackItemId | null {
    if (this.choosing || this.handingOver) {
      return null;
    }
    return (this.kit ? this.kit.flow.packItemId : bestPackIn(this.savedGame.stash.listItems())) ?? null;
  }

  /** The gym honours the player wears (`look/gymHonours.ts`): every one earned that they have not taken off. */
  private wornHonours(): readonly HonourId[] {
    return this.choosing ? [] : honoursWorn(this.savedGame.raidProgress);
  }

  /** The little girl's sun hat, brought home on their head, until it is handed over (`feel/hatWorn.ts`). */
  private wearsTheHat(): boolean {
    return HAT_WORN && !this.choosing && this.savedGame.stash.itemCount(SUN_HAT) > 0;
  }

  /** Draws the player in what the save says they wear, with the pack they have on, and tells the harbour. */
  private dressPlayer(): void {
    const look = readLook(this.savedGame.raidProgress.look);
    const pack = this.wornPack();
    const honours = this.wornHonours();
    harbour()?.link.wear(look, pack, honours);
    const texture = lookTexture(this, look, pack, honours, this.wearsTheHat());
    if (texture === this.playerTexture) {
      return;
    }
    this.playerTexture = texture;
    this.player.setTexture(texture, getIdleFrame(this.facing));
    this.setPlayerPosition(this.player.x, this.player.y);
  }

  /**
   * The same "!" over everybody out in the harbour with something to say
   * about a favour, and over the porter while he has the bottle on THE BEACH
   * to tell of (`porterHasNews`), so a player walking the yard can see who
   * wants a word from across it. It walks their beat with them
   * (`placeHarbourMarks`). Never over the Gym Guide: he turns to watch the
   * player instead (`guideWatching`).
   */
  private markHarbourGivers(life: readonly HarbourFigure[]): void {
    for (const figure of life) {
      const news = figure.id === PORTER_ID && porterHasNews(this.beachBottle.length > 0, this.raidsGoneOn());
      if (figure.kind !== 'person') {
        continue;
      }
      const wanted = missionWantedBy(harbourGiver(figure.id), this.savedGame.raidProgress);
      if (wanted) {
        this.thoughts.set(figure.id, this.thinkingOf(wanted.itemId, CANOPY_BAND + 0.15));
      } else if (news || this.favourHere(harbourGiver(figure.id))) {
        this.harbourMarks.set(figure.id, drawEmoteBubble(this, 'exclaim'));
      }
    }
    this.placeHarbourMarks();
  }

  /** How many raids this save has gone out on, on every map. */
  private raidsGoneOn(): number {
    return Object.values(this.savedGame.raidProgress.raidRecord ?? {}).reduce((sum, record) => sum + record.deployed, 0);
  }

  private placeHarbourMarks(): void {
    for (const [id, mark] of this.harbourMarks) {
      const at = this.harbourLife?.spriteAt(id);
      const person = HARBOUR_PEOPLE.find((each) => each.id === id);
      if (!at || !person) {
        continue;
      }
      const x = Math.round(at.x + TILE_SIZE / 2 - BUBBLE_WIDTH / 2);
      const y = at.y + getCharacterDesign(person.design).headPixelY - BUBBLE_HEIGHT;
      mark.setPosition(x, y);
      // Spoken to from the tile above, the "!" would sit on the player's own
      // head; it has done its job by then, so it steps aside until they move.
      // (The marks are put up before the player is, and a restarted scene
      // still holds the last visit's destroyed sprite.)
      const player = this.player as Phaser.GameObjects.Sprite | undefined;
      mark.setVisible(
        !player?.active ||
          !Phaser.Geom.Intersects.RectangleToRectangle(
            new Phaser.Geom.Rectangle(x, y, BUBBLE_WIDTH, BUBBLE_HEIGHT),
            player.getBounds(),
          ),
      );
    }
    for (const [id, thought] of this.thoughts) {
      const at = id === ROOM_THOUGHT ? undefined : this.harbourLife?.spriteAt(id);
      const person = HARBOUR_PEOPLE.find((each) => each.id === id);
      if (!at || !person) {
        continue;
      }
      this.seatThought(thought, at, person.design);
    }
  }

  /**
   * A thought bubble over a figure whose sprite's top left is `at`: its tail
   * on their head and the bubble off to their right, as FireRed's thinking is
   * drawn. It steps aside from the player's head as the "!" does.
   */
  private seatThought(thought: Phaser.GameObjects.Container, at: { readonly x: number; readonly y: number }, design: CharacterDesignId): void {
    const x = at.x + THOUGHT_LEFT;
    const y = at.y + getCharacterDesign(design).headPixelY - THOUGHT_HEIGHT;
    thought.setPosition(x, y);
    const player = this.player as Phaser.GameObjects.Sprite | undefined;
    thought.setVisible(
      !player?.active ||
        !Phaser.Geom.Intersects.RectangleToRectangle(new Phaser.Geom.Rectangle(x, y, THOUGHT_WIDTH, THOUGHT_HEIGHT), player.getBounds()),
    );
  }

  /**
   * A thought bubble stands over its thinker's head, which is where the player
   * stands to talk to somebody facing up: there it went over the player's own
   * head and their marker (the veteran hunt, 2 Dec 2026). It fades while the
   * player is under it, every frame, as the player walks up to it - and while
   * the floor arrow is, so the spot to stand on shows: before the DOCK WORKER
   * and the ATTENDANT, faced from the tile above them, the arrow was wholly
   * under their bubble (the missions 8-14 phone run, 10 Dec 2026).
   */
  private clearThoughtsOffThePlayer(): void {
    const player = this.player as Phaser.GameObjects.Sprite | undefined;
    if (!player?.active) {
      return;
    }
    const body = player.getBounds();
    const spot = this.yardWayMark?.spot;
    const arrow = spot ? new Phaser.Geom.Rectangle(spot.x * TILE_SIZE, spot.y * TILE_SIZE, TILE_SIZE, TILE_SIZE) : null;
    for (const thought of [...this.thoughts.values(), ...(this.shoreKeeper ? [this.shoreKeeper.bubble] : [])]) {
      const bubble = new Phaser.Geom.Rectangle(thought.x, thought.y, THOUGHT_WIDTH, THOUGHT_HEIGHT);
      const over = Phaser.Geom.Intersects.RectangleToRectangle(bubble, body) || (arrow !== null && Phaser.Geom.Intersects.RectangleToRectangle(bubble, arrow));
      thought.setAlpha(over ? 0 : 1);
    }
  }

  /**
   * Nobody standing out of the cloud is cut by it (the veteran hunt of 2 Dec
   * 2026). The cloud is drawn over every figure, to bury what stands in a shut
   * place, so a picture reaching over a shut bank - a Pokémon wider than its
   * tile, a head over the row behind - lost a slice to it (`cutByCloud`). Such a
   * figure is drawn over the cloud for the frame, whole, in its row's order; the
   * row is the one its depth was given (`atRow`), and whoever stands in front of
   * it and over its picture goes with it (`figuresOverTheCloud`). Put back first,
   * so a figure its owner did not move this frame is asked again where it stands.
   */
  private keepFiguresWholeAtTheCloud(): void {
    for (const [figure, depths] of this.wholeAtTheCloud) {
      if (figure.active && figure.depth === depths.lifted) figure.setDepth(depths.was);
    }
    this.wholeAtTheCloud.clear();
    if (this.place.room || this.cloudOpen >= CLOUD_BANK_COUNT || this.cloud?.busy) {
      return;
    }
    const figures: (Phaser.GameObjects.Sprite | Phaser.GameObjects.Image)[] = [];
    const pictures: FigureAtTheCloud[] = [];
    for (const object of this.children.list) {
      if (!(object instanceof Phaser.GameObjects.Sprite || object instanceof Phaser.GameObjects.Image)) continue;
      if (!object.visible || object.alpha === 0 || !(object.depth >= FIGURE_BAND && object.depth < CANOPY_BAND)) continue;
      figures.push(object);
      pictures.push({
        left: object.x - object.displayOriginX * Math.abs(object.scaleX),
        top: object.y - object.displayOriginY * Math.abs(object.scaleY),
        width: object.displayWidth,
        height: object.displayHeight,
        row: Math.round((object.depth - FIGURE_BAND) * 1000),
        depth: object.depth,
      });
    }
    for (const index of figuresOverTheCloud(pictures, this.cloudOpen, TILE_SIZE)) {
      const object = figures[index];
      const lifted = HARBOUR_CLOUD_DEPTH + FIGURES_OVER_THE_CLOUD + (object.depth - FIGURE_BAND) / 100;
      this.wholeAtTheCloud.set(object, { was: object.depth, lifted });
      object.setDepth(lifted);
    }
  }

  /** A thought bubble with a thing in it: what somebody is waiting to have carried home. */
  private thinkingOf(itemId: string, depth: number): Phaser.GameObjects.Container {
    return thoughtBubble(this, itemId, depth).bubble;
  }

  /** The thing is home: whoever was thinking of it stops. */
  private stopThinkingOf(errand: Errand): void {
    const room = this.place.room?.room;
    const key = room && room.screen === errand.giver ? ROOM_THOUGHT : errand.giver.startsWith('harbour:') ? errand.giver.slice('harbour:'.length) : null;
    if (key === null) {
      return;
    }
    this.thoughts.get(key)?.destroy();
    this.thoughts.delete(key);
  }

  private clearHarbourMark(id: string): void {
    this.harbourMarks.get(id)?.destroy();
    this.harbourMarks.delete(id);
  }

  /** The keeper's screen, which is what the room is the way to. */
  /** Writes down that these first words have been said, in storage and in this scene's copy of the game. */
  /** Writes down that the rail has asked about a Pokemon, in storage and in this scene's copy (`hub/benchOffer.ts`). */
  private noteBenchAsked(pokemonId: string): void {
    this.saveManager.noteBenchAsked(pokemonId);
    const { raidProgress } = this.savedGame;
    const known = raidProgress.benchKnown ?? this.savedGame.stash.listPokemon().map(({ id }) => id);
    this.savedGame = {
      ...this.savedGame,
      raidProgress: { ...raidProgress, benchKnown: known.includes(pokemonId) ? known : [...known, pokemonId] },
    };
  }

  private hearFirstWords(id: FirstWordsId): void {
    this.saveManager.hearFirstWords(id);
    const { raidProgress } = this.savedGame;
    this.savedGame = {
      ...this.savedGame,
      raidProgress: { ...raidProgress, firstWordsHeard: [...(raidProgress.firstWordsHeard ?? []), id] },
    };
  }

  /**
   * Writes down that the Gym Guide has had his word on the raid logged at
   * `at`, in storage and in this scene's copy of the game, so he stops
   * watching the player go by (`gymGuideWatches`).
   */
  private welcomeHome(at: string): void {
    this.saveManager.welcomeHome(at);
    this.savedGame = { ...this.savedGame, raidProgress: { ...this.savedGame.raidProgress, welcomedHomeFrom: at } };
  }

  /**
   * Who of the harbour's people is watching the player this frame, and where
   * the player stands: the Gym Guide, while he has a word on a raid he has not
   * yet had, or a gym honour he has not yet seen (`gymGuideWatches`). It is
   * the one sign he has something to say, since he wears no "!".
   */
  private guideWatching(): { readonly id: string; readonly tile: GridPosition } | undefined {
    return gymGuideWatches(this.savedGame.raidProgress) ? { id: GYM_GUIDE_ID, tile: this.currentTile } : undefined;
  }

  /** The Gym Guide closes the trailer, so he is who runs it again, once it has been seen. */
  private offerTheReel(): void {
    if (!ARENA_INTRO_SHOWN || arenaIntroViewing(this.savedGame.raidProgress) === 'first') {
      return;
    }
    this.askInBox(
      GYM_GUIDE_REEL_QUESTION,
      (yes) => {
        if (yes) {
          this.openArenaIntro({ savedGame: this.savedGame, hall: { savedGame: this.savedGame, room: ARENA_INTRO_ENDS_ON } });
        }
      },
      { spendsForGood: true },
    );
  }

  /** Into THE RAID ARENA: its trailer, which hands over to the great hall. */
  private openArenaIntro(payload: ArenaIntroSceneData): void {
    if (this.leaving) {
      return;
    }
    this.leaving = true;
    this.player.stop();
    this.showHint('');
    audioManager.play('interiorEnter');
    this.cameras.main.fadeOut(140, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
      this.scene.start('arenaIntro', payload),
    );
  }

  private openHub(payload: HubSceneData): void {
    if (this.leaving) {
      return;
    }
    this.leaving = true;
    this.player.stop();
    this.showHint('');
    audioManager.play('menuOpen');
    this.cameras.main.fadeOut(140, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
      this.scene.start('hub', payload),
    );
  }
}

/** How far a station's art rises above its own row: where its caption has to clear. */
const STATION_RISE = 16;
/** A thing's tiles and the art rising `rise` pixels above them, as the rectangle a caption must keep off. */
const risenRect = (tiles: readonly GridPosition[], rise: number): Rect => ({ ...tilesRect(tiles), y: tilesRect(tiles).y - rise, height: TILE_SIZE + rise });
/** How many steps off a station still names itself. */
const STATION_NAMED_WITHIN = 3;

/** How near a way in's light a pointer is on it, in hall pixels: a fingertip's width on a phone. */
const LIGHT_REACH = 16;

/** Whether a point of the hall is inside the fence. */
function insideThePit(x: number, y: number): boolean {
  return acrossOval(PIT_RIM, x, y) < 1;
}

/** Offered on the controls bar while somebody has more to say (`showTalkHint`). */
const TALK_SKIP_HINT = '[ESC] skip';
/** Drawn while a watched beat can be cut short (`showBeatSkip`); any key does it, and ESC is the one named. */
export const BEAT_SKIP_HINT = '[ESC] skip';

/** The longest walk to a way mark that is searched for, in tiles: the harbour corner to corner, and round the bay. */
const WAY_MARK_WALK_LIMIT = 400;
/** How often the free way mark is worked out again (`settleTheWayOn`): soon enough to follow a word said, seldom enough to cost nothing. */
const WAY_ON_CHECK_MS = 200;
/** What SPACE does at THE RAID ARENA's rail, from every stretch of it but the gate. */
export const RAIL_HINT = '[SPACE] look down';
/** And in front of the gate, which is there to be jumped from: the look down's own word for its one press. */
export const GATE_HINT = '[SPACE] jump';
/** How long standing at the rail with nothing pressed is before what to do there is shown again, on every raid. */
export const RAIL_STOOD_MS = 1500;
/** How many jumps the rail's SPACE is drawn on the screen for at once, the second one included. */
export const RAIL_HINT_DRAWN_THROUGH_RAIDS = 2;

/**
 * The name the player gave, for this sitting. It is kept on the device
 * (`console/playerName.ts`), and this is only what a browser that cannot store
 * anything still knows: without it, the house would lose its name on the
 * stairs and the first-raid hall would ask again.
 */
let nameThisSitting: string | null = null;

/**
 * Everybody else walking about the harbour, as the knock list shows a house:
 * in if they are standing in their own (`housePlace`), out anywhere else.
 */
function playersAbout(
  present: ReadonlyMap<string, { readonly name: string; readonly place: HarbourPlace }> | undefined,
): HarbourHouse[] {
  return [...(present ?? [])].map(([id, { name, place }]) => ({
    id,
    name,
    atHome: place === housePlace(id) || place === housePlace(id, true),
  }));
}

/** The player's name: the device's, else this sitting's. */
function houseName(): string | null {
  return loadPlayerName() ?? nameThisSitting;
}

/** The moment of going over the rail: a flash the colour of the fires, and the floor shaking. */
const LEAP_FLASH_MS = 140;
const LEAP_SHAKE_MS = 260;
const LEAP_SHAKE_PX = 3;

/** How often the Pokemon in the Day-Care's pen thinks about taking a step, and how much that wanders. */
/** A Pokemon walking about the Day-Care Man's pen. */
interface PenPokemon {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly species: Trader['species'];
  readonly isShiny: boolean;
  /** Whether it is the player's, left with him, rather than one of his own (`PEN_RESIDENTS`). */
  readonly lodger: boolean;
  /** Its glints, if it is shiny (`base/shinyGlint.ts`). */
  readonly glints: ShinyGlints | null;
  tile: GridPosition;
  /** The way it last walked, and how long it has been up and down on its feet. */
  facing: Direction;
  bobMs: number;
  nextStepMs: number;
  /** One of his own: its side of the FEED SACK, and how many more steps it potters about for before it goes back. */
  readonly sack: { readonly tile: GridPosition; readonly facing: Direction } | undefined;
  potters: number;
}

const PEN_STEP_EVERY_MS = 1800;
const PEN_STEP_SPREAD_MS = 2400;
/** How long one of his own is at the FEED SACK for, and how many steps it goes off for in between. */
const PEN_EATS_FOR_MS = 9000;
const PEN_POTTERS_FOR = 4;

/** How long the screen takes to go dark for a sleep, and how long it stays dark. */
const SLEEP_FADE_MS = 450;
const SLEEP_DARK_MS = 600;

/**
 * A thought bubble, as FireRed's people wonder: a cream box with a dark rim,
 * corners cut, and two small rounds trailing down to the head it rises from.
 * Room in it for one 16-pixel icon. Made once.
 */
/** How long BLUE takes over a tile of the hall: brisker than anybody's walk, because he is in a hurry. */
const RIVAL_STEP_MS = 170;
/** How long BLUE looks down at the pit, out of it, before he says what he read there. */
const RIVAL_READS_MS = 700;
/** Out of the hall behind Oak, a moment to see where they are before he sets off. */
const ESCORT_SET_OFF_MS = 450;
/** What is called after a player who has gone past somebody with the next thing to ask: FireRed's Oak, at the edge of PALLET TOWN. */
export const COMES_AFTER_YOU = 'Hey! Wait!';
/** The key turning in THE BOLTHOLE's door and the door going up, before Oak speaks. */
const KEY_TURN_MS = 900;

/** One of the harbour's own people, by the giver an errand names (`harbourGiver`). */
function harbourPersonOf(giver: ErrandGiver): HarbourFigure | undefined {
  const prefix = 'harbour:';
  return giver.startsWith(prefix) ? HARBOUR_PEOPLE.find((person) => person.id === giver.slice(prefix.length)) : undefined;
}

/** Joy's healing: her jingle and the partner's hop, before she says it is done. */
const ESCORT_HEAL_MS = 1_300;
/** The square stands grey after the breath this long before her healing wakes it. */
const ESCORT_GREY_MS = 450;
/** The square awake, a moment to see it before Joy goes home to it. */
const ESCORT_AWAKE_MS = 900;
/** How long the harbour takes to come back up out of what a film ends in. */
const FILM_BACK_MS = 260;
/** A yard that opens on a film is seen this long before it starts. */
const FILM_AFTER_LOADING_MS = 700;

/** Every sign and board the harbour stands, which the way mark's edge arrow stands clear of: pointing west along the beach it hid THE DIG's (playtest 51, finding 12). */
function harbourSigns(): ScreenRect[] {
  return HARBOUR_LANDMARKS.filter((landmark) => !landmark.floats).map((landmark) => {
    const rect = propsRect(landmark.props);
    return { left: rect.x, top: rect.y, width: rect.width, height: rect.height };
  });
}

/** The middle tile of a door, which is where it is met from below. */
function middleDoorway(id: string): GridPosition | undefined {
  const door = doorNamed(id);
  return door?.tiles[Math.floor(door.tiles.length / 2)];
}

/** Where Oak takes the player from the rail: his walk to the keeper whose thing came home, in full or short, or to Joy with the partner fainted. */
type OutWithOak = 'shore' | 'tour' | JoyFor;

/** Oak walking the player to Joy's door (`BaseScene.walkToJoysDoor`). */
interface DoorEscort {
  /** A pause running down, and what comes after it. */
  pause: { leftMs: number; readonly then: () => void } | null;
  /** Oak, beside them - or Joy, ahead of them, leading them in. */
  readonly oak: ScriptedWalker | null;
  /** The player's tiles still to step, beside Oak and then into the doorway. */
  readonly trail: GridPosition[];
  /** The door's tile the player steps up into. */
  readonly doorway: GridPosition;
  /** Oak has said "In you go" - or nobody is to: following Joy in, the doorway is on the trail from the start. */
  sentIn: boolean;
  /** Whether it is Oak walking them, who tells his tale of THE RAID ARENA as they go (`tellTheTale`): Joy leading them in does not. */
  readonly tells: boolean;
  /** Whether they have her bag for her, taken at her counter, and Oak waits outside (`oakWalksYouInWithHerBag`). */
  readonly withHerBag?: boolean;
  /** Whether Oak waits outside while she heals the partner, his walk not over (`oakMeetsYouAtTheDoor`). */
  readonly waits?: boolean;
}

/** The view in close out in the yard, and back (`BaseScene.lookAtThePlate`): on the plate over the player's own door, or on PIKACHU come home. */
interface PlateLook {
  close: CloseUp | null;
  /** The middle of the view it is on its way to, and how close: null, and it steps back. */
  on: { readonly x: number; readonly y: number } | null;
  zoom: number;
  /** The yard's own view, which it came from. */
  own: CloseView;
  /** How long it stays now that it has been answered. */
  staysMs?: number;
  readonly then: () => void;
}

/** Whose PIKACHU it is, by the name the harbour knows her by (`base/harbourLife.ts`). */
const HIS_GIRL = 'beach-girl';

/** How long a name just put up is looked at, before OAK sends them in. */
const NAME_UP_MS = 1100;

/** Oak walking the player to Joy, and what follows it (`BaseScene.walkToJoy`, `base/oakEscort.ts`). */
interface Escort {
  /** A game come back to: they turn to him where he stands to say his line, rather than keep their back to him (`oakIsAtTheirSide`). */
  readonly meets?: boolean;
  phase: 'walking' | 'talking' | 'healing' | 'breath' | 'flash' | 'awake' | 'farewell' | 'show' | 'stamp';
  /** A pause running down, and what comes after it. */
  pause: { leftMs: number; readonly then: () => void } | null;
  /** Oak, or null when the player found Joy on their own. */
  readonly oak: ScriptedWalker | null;
  /**
   * Where the player is to stand, walked to behind Oak (`oakWalksThePlayer`),
   * or on their own feet up to him where he waits, the floor arrow on it
   * (`walkingWithOak`); null on a beat that is no walk.
   */
  readonly spot: GridPosition | null;
  /** Beside the spot, where the partner is to stand in the line Oak makes before the keeper (`EscortPlan.beside`). */
  readonly heel?: GridPosition;
  /** On the spot, or speaking to whoever they were walking to: the walk is over once Oak is there too (`thereWithOak`). */
  reached?: boolean;
  /**
   * Where the player stood as the walk became theirs (`setOffWithOak`): unset
   * while Oak says his line, when the frame is not theirs yet.
   */
  from?: GridPosition;
  /**
   * With his place on the player's way in to the spot, Oak's way waits a step
   * off it (`oakStandsAside`): this is his step into his place, taken once they
   * are on the spot (`thereWithOak`).
   */
  stepIn?: readonly GridPosition[] | null;
  /**
   * Oak leading them (`oakStepsOutInFront`): his way on along their walk once
   * he is out in front of them, where he is to stand at its end, and whether
   * he is out in front yet. Null where he goes straight to his place, and
   * unset until his way is worked out.
   */
  lead?: { readonly on: readonly GridPosition[]; readonly to: GridPosition; atTheFront: boolean } | null;
  /** His way straight to where he stands, where he does not lead, until he sets off along it (`setOffWithOak`). */
  oakWay?: readonly GridPosition[] | null;
  /**
   * The player's steps still to take to the spot, taken for them as Oak walks
   * them there (`oakWalksThePlayer`). Unset where they walk to him themselves,
   * to where he waits for them (`oakWaitsThere`).
   */
  trail?: GridPosition[];
  /** What happens when the walk is over: Joy, the POLICEMAN, the next keeper, or THE BOLTHOLE's door. */
  readonly arrive: () => void;
  readonly mission: BankMission;
  /** Joy, once she is somebody walking rather than the keeper at the shore. */
  joy: ScriptedWalker | null;
  /**
   * Only mending: a Pokémon at base fainted before any raid has come home, so
   * Joy heals it and the square's cloud stays for the raid that lifts it.
   */
  readonly mendingOnly?: boolean;
}
/** Oak's own door, which he goes home through once his lab is out of the cloud. */
const OAK_LAB_DOOR = 'oaks-lab';
/** How far down the hall BLUE comes from, in steps. */
const RIVAL_WALK_STEPS = 8;

/** How far right of a figure's sprite a thought sits, so its tail is on their head (`ui/thoughtBubble.ts`). */
const THOUGHT_LEFT = 3;
/** The key in `thoughts` of the keeper of the room the player is in. */
const ROOM_THOUGHT = 'room';

