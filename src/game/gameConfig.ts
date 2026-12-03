import Phaser from 'phaser';
import { ArenaIntroScene } from './scenes/ArenaIntroScene';
import { BaseScene } from './scenes/BaseScene';
import { BattleScene } from './scenes/BattleScene';
import { BagScene } from './scenes/BagScene';
import { BootScene } from './scenes/BootScene';
import { ConsoleScene } from './scenes/ConsoleScene';
import { BoutiqueScene } from './scenes/BoutiqueScene';
import { ThingsScene } from './scenes/ThingsScene';
import { TeamScene } from './scenes/TeamScene';
import { ChestPokemonScene } from './scenes/ChestPokemonScene';
import { PokedexScene } from './scenes/PokedexScene';
import { DojoCounterScene } from './scenes/DojoCounterScene';
import { GameCornerScene } from './scenes/GameCornerScene';
import { BerryPickingScene } from './scenes/BerryPickingScene';
import { FieldCourseScene } from './scenes/FieldCourseScene';
import { DerbyScene } from './scenes/DerbyScene';
import { DigScene } from './scenes/DigScene';
import { FishingDerbyScene } from './scenes/FishingDerbyScene';
import { ExtractionScene } from './scenes/ExtractionScene';
import { LibraryBookScene } from './scenes/LibraryBookScene';
import { ControlsScene } from './scenes/ControlsScene';
import { FeedbackScene } from './scenes/FeedbackScene';
import { HubScene } from './scenes/HubScene';
import { MapMakerScene } from './scenes/MapMakerScene';
import { ObjectivesScene } from './scenes/ObjectivesScene';
import { PartyScene } from './scenes/PartyScene';
import { StarterScene } from './scenes/StarterScene';
import { StatsScene } from './scenes/StatsScene';
import { TitleScene } from './scenes/TitleScene';
import { WorldScene } from './scenes/WorldScene';
import { TEST_MODE_LOOP, requestedTestMode, type TestMode } from './dev/testMode';
import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH, computeStage } from './display/stage';
import { viewportSize } from './display/viewport';
import { STEADY_LOADING_PLUGIN } from './assets/steadyLoadingPlugin';

const BASE_SCENES = [
  BootScene,
  TitleScene,
  StarterScene,
  BaseScene,
  ArenaIntroScene,
  HubScene,
  WorldScene,
  BattleScene,
  PartyScene,
  BagScene,
  ObjectivesScene,
  ConsoleScene,
  BoutiqueScene,
  ThingsScene,
  TeamScene,
  ChestPokemonScene,
  PokedexScene,
  DojoCounterScene,
  GameCornerScene,
  BerryPickingScene,
  FieldCourseScene,
  DerbyScene,
  DigScene,
  FishingDerbyScene,
  LibraryBookScene,
  ExtractionScene,
  MapMakerScene,
  StatsScene,
  // HELP and SETTINGS, from the controls bar: above every game scene.
  ControlsScene,
  // Last, so the panel is above every other scene whatever it opens over.
  FeedbackScene,
];

export function createGameConfig(
  developmentScenes: Phaser.Types.Scenes.SceneType[] = [],
  testMode: TestMode = requestedTestMode(),
): Phaser.Types.Core.GameConfig {
  // Sized once here so the first frame is already correct; `watchViewport` owns
  // it from then on. FIT is deliberately not used: it keeps one backing-store
  // size and resamples it, which is what blurred the art in a short window and
  // pinned the game to 960x720 in a tall one.
  const viewport = typeof window === 'undefined' ? null : viewportSize();
  const stage = viewport
    ? computeStage(viewport.width, viewport.height, window.devicePixelRatio || 1)
    : { width: BASE_STAGE_WIDTH, height: BASE_STAGE_HEIGHT, zoom: 3 };

  return {
    // Test mode changes how often and how the game is drawn, and nothing else. A
    // headless browser on a machine with no GPU runs WebGL in software, which was
    // most of the cost of a frame; `pixels` pays it, because Canvas draws no tints.
    type: testMode === 'logic' ? Phaser.CANVAS : Phaser.AUTO,
    ...(testMode === 'off' ? {} : { fps: { ...TEST_MODE_LOOP } }),
    parent: 'app',
    width: stage.width,
    height: stage.height,
    backgroundColor: '#000000',
    pixelArt: true,
    render: {
      antialias: false,
      roundPixels: true,
    },
    scale: {
      mode: Phaser.Scale.NONE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      zoom: stage.zoom,
    },
    loader: {
      // Phaser asks an Android phone for six files at a time, a rule from
      // HTTP/1.1, where a browser opened six connections to a site. GitHub
      // Pages speaks HTTP/2, which carries every request down one connection,
      // so six at a time only added round trips (`assets/assetPacks.ts`).
      maxParallelDownloads: 32,
    },
    // Every scene's downloads are watched, and a stalled or failed one asked
    // for again (`assets/steadyLoading.ts`).
    plugins: { scene: [{ ...STEADY_LOADING_PLUGIN }] },
    scene: [...BASE_SCENES, ...developmentScenes],
  };
}

export const gameConfig = createGameConfig();
