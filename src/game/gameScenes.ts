/**
 * Every scene past the title: the game's later script part, imported once the
 * title is up (`laterScenes.ts`, `assets/laterScript.ts`). Nothing but the
 * first part may import this file or any scene in it as a value, or that scene
 * is back in the script the title waits for; `laterScenes.test.ts` holds the
 * keys here and in `LATER_SCENE_KEYS` to the same list in the same order.
 */
import { ArenaIntroScene } from './scenes/ArenaIntroScene';
import { BaseScene } from './scenes/BaseScene';
import { BattleScene } from './scenes/BattleScene';
import { BagScene } from './scenes/BagScene';
import { ConsoleScene } from './scenes/ConsoleScene';
import { BoutiqueScene } from './scenes/BoutiqueScene';
import { ThingsScene } from './scenes/ThingsScene';
import { TeamScene } from './scenes/TeamScene';
import { RescueScene } from './scenes/RescueScene';
import { WorkshopScene } from './scenes/WorkshopScene';
import { BillScene } from './scenes/BillScene';
import { PokedexScene } from './scenes/PokedexScene';
import { DojoCounterScene } from './scenes/DojoCounterScene';
import { GameCornerScene } from './scenes/GameCornerScene';
import { BerryPickingScene } from './scenes/BerryPickingScene';
import { FieldCourseScene } from './scenes/FieldCourseScene';
import { FilmScene } from './scenes/FilmScene';
import { DerbyScene } from './scenes/DerbyScene';
import { DigScene } from './scenes/DigScene';
import { FishingDerbyScene } from './scenes/FishingDerbyScene';
import { ExtractionScene } from './scenes/ExtractionScene';
import { LibraryBookScene } from './scenes/LibraryBookScene';
import { HubScene } from './scenes/HubScene';
import { MapMakerScene } from './scenes/MapMakerScene';
import { PartyScene } from './scenes/PartyScene';
import { RideHomeScene } from './scenes/RideHomeScene';
import { StarterScene } from './scenes/StarterScene';
import { StatsScene } from './scenes/StatsScene';
import { WorldScene } from './scenes/WorldScene';

/** In the order they stand, drawn bottom first, between the title and HELP, SETTINGS and FEEDBACK. */
export const GAME_SCENES = [
  StarterScene,
  BaseScene,
  ArenaIntroScene,
  HubScene,
  WorldScene,
  BattleScene,
  PartyScene,
  BagScene,
  ConsoleScene,
  BoutiqueScene,
  ThingsScene,
  TeamScene,
  RescueScene,
  WorkshopScene,
  BillScene,
  PokedexScene,
  DojoCounterScene,
  GameCornerScene,
  BerryPickingScene,
  FieldCourseScene,
  DerbyScene,
  DigScene,
  FishingDerbyScene,
  LibraryBookScene,
  RideHomeScene,
  ExtractionScene,
  MapMakerScene,
  StatsScene,
  FilmScene,
] as const;
