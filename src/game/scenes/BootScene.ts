import { PUNT_PATH, PUNT_TEXTURE } from '../world/sailing';
import Phaser from 'phaser';
import {
  EXIT_VEHICLE_PATH,
  EXIT_VEHICLE_TEXTURE,
  PIDGEOT_RIDE_PATH,
  PIDGEOT_RIDE_TEXTURE,
  RIDE_FRAME,
} from '../world/exitVehicles';
import { SHINY_SPARKLE_TEXTURE } from '../ui/shinySparkle';
import type { Direction } from '../movement/gridMovement';
import {
  CHARACTER_FRAME_HEIGHT,
  CHARACTER_FRAME_WIDTH,
  getWalkAnimationKey,
  getWalkFrames,
} from '../playerFrames';
import { SPECIES_BY_ID } from '../pokemon/species';
import { pokemonSpritePath, pokemonTextureKey } from '../pokemon/pokemonSprites';
import {
  CHARACTER_DESIGN_IDS,
  CHARACTER_DESIGN_SHEET_COLUMNS,
  characterDesignAssetPath,
  characterDesignTextureKey,
} from '../world/characterDesigns';
import { TRAINER_FRONT_PIC_IDS, trainerFrontPicPath, trainerFrontPicTextureKey } from '../pokemon/battle/trainerFrontPics';
import { BLUE_POKEDEX_SHEET, BLUE_WATCHING_SHEET } from '../ui/BlueWatches';
import { AGATHA_SHADOW_SHEET } from '../ui/AgathaStands';
import { BRUNO_UNMOVED_SHEET } from '../ui/BrunoSits';
import { RUFUS_SHEET } from '../ui/RufusRefuses';
import { DRAGON_SHEET, LANCE_SHEET } from '../ui/LanceWaits';
import { LORELEI_FREEZING_SHEET } from '../ui/LoreleiFreezes';
import { FOLLOWER_SPECIES, PARTNER_FRAME, followerAssetPath, followerTextureKey } from '../base/partner';
import { HARBOUR_SPECIES, harbourPokemonAssetPath, harbourPokemonTextureKey } from '../base/harbourLife';
import { HARBOUR_BIRD_PATH, HARBOUR_BIRD_TEXTURE } from '../base/harbourBird';
import { PLANET_SHIP_PATH, PLANET_SHIP_TEXTURE, PLANET_THINGS_PATH, PLANET_THINGS_TEXTURE } from '../base/planetHeist';
import { RAID_ARENA_CROWD_SHEET } from '../base/raidArenaSheet';
import { SHARED_CHARACTER_TEXTURE } from '../world/characterPresentation';
import {
  POKEMON_ICON_PATH,
  POKEMON_ICON_SIZE,
  POKEMON_ICON_TEXTURE,
} from '../world/pokemonFigures';
import {
  BERRY_TREE_FRAME_HEIGHT,
  BERRY_TREE_FRAME_WIDTH,
  BERRY_TREE_PATH,
  BERRY_TREE_TEXTURE,
} from '../world/berries';
import { FURNITURE_PATH, FURNITURE_TEXTURE, STORAGE_CHEST_PATH, STORAGE_CHEST_TEXTURE } from '../base/furnitureArt';
import { STORAGE_CHEST_SHEET } from '../home/furniture';
import { isTestLabRequested } from '../dev/testLabAccess';
import { ICON_NAMES, iconTextureKey } from '../ui/icons';
import { OAK_WIRELESS_FRAME, OAK_WIRELESS_PATH, OAK_WIRELESS_TEXTURE } from '../ui/OakWireless';
import { askAgainForFailedPictures, keepPicturesLoaded, menuPictureUrls, standInUntilDrawn } from '../ui/menuPictures';
import { awaitGameFont } from '../ui/gameFont';
import { builtPackFiles } from '../assets/assetPacks';
import { PackedLoad } from '../assets/packedLoad';
import { keepTrying } from '../assets/steadyLoading';
import { drawLoadingBar } from '../ui/loadingBar';
import { bringInLaterScenes } from '../laterScenes';
import { requestedTestMode } from '../dev/testMode';
import { TILE_SOURCES } from '../world/tileset/sheets';
import {
  BIKE_ASSET_PATH,
  BIKE_FRAME_RATE,
  BIKE_FRAME_SIZE,
  BIKE_SHEET_COLUMNS,
  BIKE_TEXTURE,
} from '../world/bicycle';

import { PLANET_FISHING_CELL, PLANET_FISHING_PATH, PLANET_FISHING_TEXTURE } from '../world/planetFishingView';
import { PLANET_NET_CELL, PLANET_NET_PATH, PLANET_NET_TEXTURE } from '../world/planetNet';
import { PLANET_TUG_CELL, PLANET_TUG_PATH, PLANET_TUG_TEXTURE } from '../world/planetTugView';
import { PLANET_GRANNY_CELL, PLANET_GRANNY_PATH, PLANET_GRANNY_TEXTURE } from '../world/planetGranny';
import { HERMIT_HUT_CELL, HERMIT_HUT_PATH, HERMIT_HUT_TEXTURE } from '../world/hermitHut';
import { PLANET_HAT_CELL, PLANET_HAT_PATH, PLANET_HAT_TEXTURE } from '../world/planetHat';
import { PLANET_HOLE_PATH, PLANET_HOLE_TEXTURE } from '../world/planetHoleView';
import { PLANET_SCARECROWS_CELL, PLANET_SCARECROWS_PATH, PLANET_SCARECROWS_TEXTURE } from '../world/planetScarecrowsView';
import { PLANET_LAUNCH_CELL, PLANET_LAUNCH_PATH, PLANET_LAUNCH_TEXTURE } from '../world/planetLaunchView';
import { WEARABLES_ASSET_PATH, WEARABLES_TEXTURE } from '../look/lookTexture';
import { ARENA_STILL_TEXTURES, arenaStillPath } from '../base/arenaStillArt';

const DIRECTIONS: readonly Direction[] = ['down', 'left', 'up', 'right'];

export class BootScene extends Phaser.Scene {
  public constructor() {
    super('boot');
  }

  public preload(): void {
    // The boot's every picture is needed, so a download that fails or stalls
    // is asked for again until it comes (`assets/steadyLoading.ts`); and the
    // small ones come a folder to a request (`assets/assetPacks.ts`).
    keepTrying(this.load);
    const art = new PackedLoad(this.load, builtPackFiles(import.meta.env.VITE_ASSET_PACKS));
    this.drawLoading(art);
    art.spritesheet(SHARED_CHARACTER_TEXTURE, 'assets/character.png', {
      frameWidth: CHARACTER_FRAME_WIDTH,
      frameHeight: CHARACTER_FRAME_HEIGHT,
    });
    // Every registered design, at the same frame size as the shared sheet, so a
    // figure that names one is a change of texture key and nothing else.
    for (const design of CHARACTER_DESIGN_IDS) {
      art.spritesheet(
        characterDesignTextureKey(design),
        characterDesignAssetPath(design),
        {
          frameWidth: CHARACTER_FRAME_WIDTH,
          frameHeight: CHARACTER_FRAME_HEIGHT,
        },
      );
    }
    // FireRed's Bicycle, ridden: the figure the player becomes on it.
    art.spritesheet(BIKE_TEXTURE, BIKE_ASSET_PATH, {
      frameWidth: BIKE_FRAME_SIZE,
      frameHeight: BIKE_FRAME_SIZE,
    });
    // HeartGold's walking art, for every Pokemon that can walk at the player's
    // heel: the partner round the harbour, and on a raid whoever leads the
    // party (`world/raidFollower.ts`), which can be any of Kanto's 151 - and
    // changes mid-raid with a faint, a catch or an evolution. Small sheets, all
    // of them, as the battle sprites are; a shiny's colours are fetched by the
    // raid that walks one (`WorldScene.preload`).
    for (const species of FOLLOWER_SPECIES) {
      art.spritesheet(followerTextureKey(species), followerAssetPath(species), {
        frameWidth: PARTNER_FRAME,
        frameHeight: PARTNER_FRAME,
      });
    }
    // The bird that glides over the harbour (`base/harbourBird.ts`).
    art.image(HARBOUR_BIRD_TEXTURE, HARBOUR_BIRD_PATH);
    // THE RAID ARENA's crowd in its stands, a frame for each of its three
    // houses (`base/raidArenaSheet.ts`).
    art.spritesheet(RAID_ARENA_CROWD_SHEET.textureKey, RAID_ARENA_CROWD_SHEET.imagePath, {
      frameWidth: RAID_ARENA_CROWD_SHEET.frameWidth,
      frameHeight: RAID_ARENA_CROWD_SHEET.frameHeight,
    });
    // TEAM PLANET's ship, and what they carry the town off in (`base/planetHeist.ts`).
    art.image(PLANET_SHIP_TEXTURE, PLANET_SHIP_PATH);
    art.image(PLANET_THINGS_TEXTURE, PLANET_THINGS_PATH);
    art.spritesheet(PLANET_LAUNCH_TEXTURE, PLANET_LAUNCH_PATH, { frameWidth: PLANET_LAUNCH_CELL, frameHeight: PLANET_LAUNCH_CELL });
    art.image(PLANET_HOLE_TEXTURE, PLANET_HOLE_PATH);
    art.spritesheet(PLANET_SCARECROWS_TEXTURE, PLANET_SCARECROWS_PATH, PLANET_SCARECROWS_CELL);
    art.spritesheet(PLANET_FISHING_TEXTURE, PLANET_FISHING_PATH, { frameWidth: PLANET_FISHING_CELL, frameHeight: PLANET_FISHING_CELL });
    art.spritesheet(PLANET_NET_TEXTURE, PLANET_NET_PATH, { frameWidth: PLANET_NET_CELL, frameHeight: PLANET_NET_CELL });
    art.spritesheet(PLANET_TUG_TEXTURE, PLANET_TUG_PATH, { frameWidth: PLANET_TUG_CELL, frameHeight: PLANET_TUG_CELL });
    art.spritesheet(PLANET_GRANNY_TEXTURE, PLANET_GRANNY_PATH, { frameWidth: PLANET_GRANNY_CELL, frameHeight: PLANET_GRANNY_CELL });
    art.spritesheet(HERMIT_HUT_TEXTURE, HERMIT_HUT_PATH, HERMIT_HUT_CELL);
    art.spritesheet(PLANET_HAT_TEXTURE, PLANET_HAT_PATH, { frameWidth: PLANET_HAT_CELL, frameHeight: PLANET_HAT_CELL });
    // THE RAID ARENA's stands, and its pit's podium and rings of steps: the
    // same for every save, so painted once by a script rather than by the hall
    // as the player walks in (`base/arenaStillArt.ts`).
    for (const texture of ARENA_STILL_TEXTURES) {
      art.image(texture, arenaStillPath(texture));
    }
    art.image(PUNT_TEXTURE, PUNT_PATH);
    // The rides that stand on a raid's ways out (`world/exitVehicles.ts`): the
    // boat, the bicycle and the minecart on one strip, and Pidgeot on its own.
    art.spritesheet(EXIT_VEHICLE_TEXTURE, EXIT_VEHICLE_PATH, {
      frameWidth: RIDE_FRAME,
      frameHeight: RIDE_FRAME,
    });
    art.spritesheet(PIDGEOT_RIDE_TEXTURE, PIDGEOT_RIDE_PATH, {
      frameWidth: RIDE_FRAME,
      frameHeight: RIDE_FRAME,
    });
    // The harbour's own Pokemon (`base/harbourLife.ts`), cut the same way.
    for (const species of HARBOUR_SPECIES) {
      art.spritesheet(harbourPokemonTextureKey(species), harbourPokemonAssetPath(species), {
        frameWidth: PARTNER_FRAME,
        frameHeight: PARTNER_FRAME,
      });
    }
    // Oak's wireless (`ui/OakWireless.ts`): the set with its plain aerial, and with Brock's mast.
    art.spritesheet(OAK_WIRELESS_TEXTURE, OAK_WIRELESS_PATH, OAK_WIRELESS_FRAME);
    // FireRed's party icons, for the Pokemon a map maker stands in the world.
    art.spritesheet(POKEMON_ICON_TEXTURE, POKEMON_ICON_PATH, {
      frameWidth: POKEMON_ICON_SIZE,
      frameHeight: POKEMON_ICON_SIZE,
    });
    // Emerald's berry trees, for the ones a map maker plants.
    art.spritesheet(BERRY_TREE_TEXTURE, BERRY_TREE_PATH, {
      frameWidth: BERRY_TREE_FRAME_WIDTH,
      frameHeight: BERRY_TREE_FRAME_HEIGHT,
    });
    // The furniture a player arranges in their house: Emerald's Secret Base
    // decorations and the house's own plants and table (`home/furniture.ts`).
    art.image(FURNITURE_TEXTURE, FURNITURE_PATH);
    art.spritesheet(STORAGE_CHEST_TEXTURE, STORAGE_CHEST_PATH, {
      frameWidth: STORAGE_CHEST_SHEET.frameWidth,
      frameHeight: STORAGE_CHEST_SHEET.frameHeight,
    });
    // Every piece the boutique sells, cut from FireRed's people
    // (`look/generated/wearablePieces.ts`): a look is composed from it.
    art.image(WEARABLES_TEXTURE, WEARABLES_ASSET_PATH);
    // Every sheet a map might be drawn from. A catalogue is chosen per map and
    // may draw from more than one sheet at a time, so the loader takes the list
    // rather than naming any of them: `frlg-tiles.png` for the ground, and
    // ArMM1998's CC0 `Overworld.png` for the objects standing on it.
    for (const source of TILE_SOURCES) {
      art.image(source.textureKey, source.imagePath);
    }
    art.image(
      'battle-background-grass',
      'assets/battle/background-grass.png',
    );

    // The raid's markers are pixel art rather than tinted rectangles. They are
    // all one tile square, so a marker drawn at the centre of a tile lands on
    // whole pixels; `iconAssets.test.ts` enforces both facts.
    for (const name of ICON_NAMES) {
      art.image(iconTextureKey(name), `assets/icons/${name}.png`);
    }

    // Every species sprite is a PNG. A per-species file-format exception is how
    // Squirtle shipped as a dimensionless SVG that rasterised to a 150x150
    // block and covered the battle screen, so there is deliberately no escape
    // hatch here: new art must match, and `spriteAssets.test.ts` enforces it.
    // Named by the battle's own functions, so what is loaded is what is drawn;
    // one that fails to arrive is asked for again by the fight that needs it
    // (`pokemon/battleTextures.ts`).
    for (const species of Object.values(SPECIES_BY_ID)) {
      for (const side of ['front', 'back'] as const) {
        art.image(pokemonTextureKey(side, species.dexId), pokemonSpritePath(side, species.dexId));
      }
    }
    // FireRed's gold stars, for the sparkle a shiny lands with. A shiny's own
    // colours are fetched by the fight that meets one (`BattleScene.preload`).
    art.image(SHINY_SPARKLE_TEXTURE, 'assets/battle/shiny-sparkle.png');
    // FireRed's pictures of the hunters, stood on the field as they challenge.
    for (const id of TRAINER_FRONT_PIC_IDS) {
      art.image(trainerFrontPicTextureKey(id), trainerFrontPicPath(id));
    }
    // And the hunters' who stay for their fight (`ui/whoStays.ts`).
    for (const { key, path, size } of [BLUE_WATCHING_SHEET, BLUE_POKEDEX_SHEET, LORELEI_FREEZING_SHEET, BRUNO_UNMOVED_SHEET, RUFUS_SHEET]) {
      art.spritesheet(key, path, { frameWidth: size, frameHeight: size });
    }
    for (const { key, path, width, height } of [AGATHA_SHADOW_SHEET, LANCE_SHEET, DRAGON_SHEET]) {
      art.spritesheet(key, path, { frameWidth: width, frameHeight: height });
    }
  }

  public create(): void {
    this.createPlayerAnimations();
    this.createDesignAnimations();
    // Phaser has just fetched every icon and species into its own textures,
    // which a menu's `<img>` cannot draw from: the same files are held for the
    // DOM too, from memory or the cache, so no menu's first open waits on its
    // pictures (`ui/menuPictures.ts`). Once the title is up and the page has a
    // moment, so the title is not kept waiting for a menu nobody has opened;
    // a menu opened before then is handed the same pictures from memory.
    whenIdle(() => {
      void keepPicturesLoaded(menuPictureUrls(Object.values(SPECIES_BY_ID).map((species) => species.dexId)));
    });
    // And a carried Pokemon whose sprite is not drawn yet shows its party icon
    // in its squares until it is, rather than nothing (`standInUntilDrawn`).
    if (typeof document !== 'undefined' && document.body) {
      standInUntilDrawn(document.body);
      // And a menu's picture whose download failed is asked for again until it
      // comes, never left blank until the screen happens to be drawn afresh.
      askAgainForFailedPictures(document, window);
    }
    // The game font is an asset like any other, so it is waited for here rather
    // than hoped for later: Phaser paints canvas text with whatever face is
    // ready at that instant and never repaints it, so a battle drawn before the
    // face arrives keeps the browser's monospace for the life of that screen.
    // `awaitGameFont` resolves either way, so a missing file delays boot by at
    // most `GAME_FONT_TIMEOUT_MS` instead of wedging it.
    //
    // Every scene past the title comes in the game's later script part, asked
    // for now that the bar is full and fetched while the title is up
    // (`laterScenes.ts`). Test mode waits for it here, so a driver that starts
    // a scene from the title finds the scene itself rather than its stand-in.
    const later = bringInLaterScenes(this.game);
    void Promise.all([awaitGameFont(), requestedTestMode() === 'off' ? null : later]).then(() => {
      this.scene.start(isTestLabRequested() ? 'test-lab' : 'title');
    });
  }

  /** The boot's bar (`ui/loadingBar.ts`), filled by the pictures as they come. */
  private drawLoading(art: PackedLoad): void {
    const showProgress = drawLoadingBar(this);
    this.load.on('progress', () => showProgress(art.progress()));
  }

  private createPlayerAnimations(): void {
    this.createWalkAnimations(SHARED_CHARACTER_TEXTURE, (direction) => ({
      key: getWalkAnimationKey(direction),
      frames: getWalkFrames(direction),
    }));
    // The pedalling cycle, at twice the pace because the ride is twice as fast.
    this.createWalkAnimations(
      BIKE_TEXTURE,
      (direction) => ({
        key: getWalkAnimationKey(direction, BIKE_TEXTURE),
        frames: getWalkFrames(direction, BIKE_SHEET_COLUMNS),
      }),
      BIKE_FRAME_RATE,
    );
  }

  /**
   * The designs carry the same walk cycle as the shared sheet, so it is
   * registered for each of them here even though nothing placed today walks:
   * whoever first moves an NPC plays `getWalkAnimationKey(direction, textureKey)`
   * and finds it there.
   */
  private createDesignAnimations(): void {
    for (const design of CHARACTER_DESIGN_IDS) {
      const textureKey = characterDesignTextureKey(design);
      this.createWalkAnimations(textureKey, (direction) => ({
        key: getWalkAnimationKey(direction, textureKey),
        frames: getWalkFrames(direction, CHARACTER_DESIGN_SHEET_COLUMNS),
      }));
    }
  }

  private createWalkAnimations(
    textureKey: string,
    cycle: (direction: Direction) => { key: string; frames: number[] },
    frameRate = 10,
  ): void {
    for (const direction of DIRECTIONS) {
      const { key, frames } = cycle(direction);
      this.anims.create({
        key,
        frames: this.anims.generateFrameNumbers(textureKey, { frames }),
        frameRate,
        repeat: -1,
      });
    }
  }
}

/** Runs `work` when the page next has a moment to spare, or within two seconds whatever happens. */
function whenIdle(work: () => void): void {
  const idle = (globalThis as { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number }).requestIdleCallback;
  if (typeof idle === 'function') {
    idle(work, { timeout: 2000 });
  } else {
    setTimeout(work, 500);
  }
}
