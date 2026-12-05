/**
 * Draws the base exactly as the game draws it, at any stage of building - the
 * yard, or any of the four rooms inside it.
 *
 * The point of the walkable base is that it fills up with the things you earn,
 * and that is a thing to look at rather than reason about:
 *
 *   npx vite-node tools/base/renderBase.mts -- out.png 3 --built=all
 *   npx vite-node tools/base/renderBase.mts -- out.png 3 --built=radio-mast,beacon
 *   npx vite-node tools/base/renderBase.mts -- out.png 3 --room=brocks-workshop --built=all
 *   npx vite-node tools/base/renderBase.mts -- out.png 3 --room=pokemon-centre --hurt=5
 *   npx vite-node tools/base/renderBase.mts -- out.png 3 --room=bills-cottage --traded=40
 *   npx vite-node tools/base/renderBase.mts -- out.png 3 --room=oaks-lab --beaten=overlook-warden --survey=save.json
 *   npx vite-node tools/base/renderBase.mts -- out.png 3 --room=bolthole-upstairs --raids=route-1:3:2 --starter=squirtle
 *   npx vite-node tools/base/renderBase.mts -- out.png 3 --room=bolthole --date=2026-12-24T22:00
 *   npx vite-node tools/base/renderBase.mts -- out.png 3 --room=bolthole --layout=home.json --dex=25,143 --found=surf-mat
 *
 * `--built=` is a list of rung ids from Brock's ladder, `all` or `none` (the
 * default). `--room=` draws the room behind that door instead of the yard, with
 * its keeper standing in it; `--hurt=N` puts that many Pokémon in the Center's
 * care, and `--traded=N` puts at least that many things on Bill's shelves
 * (`tradedBook` in `baseGames.testkit.ts`), with `--inspect=I` framing the
 * Ith of them the way looking at it in the game does, and `--spent=N` is that
 * many Pokédollars across his counter, which is what takes the sheets off his
 * goods (5200 is every tier). `--beaten=bossId,..`
 * and `--survey=path.json` (a save's `raidProgress.surveyed`) are what the
 * wall map in Oak's Lab draws: the keepers' signs, and the ground a raid has
 * walked. `--everywhere` stands every build in every place it may be put at
 * once (`everyPlaceFilled`). `--marks` names the doors, the mat, the keeper and every fixture,
 * `--collision` hatches what is solid, `--beats` hatches in blue every tile a
 * person or Pokémon in the yard may stand on (`harbourLife.ts`, by day) and the
 * Day-Care Man's, which together are what a player walking it meets
 * (`harbourWalkable.test.ts`), which is what says whether something
 * built has quietly walled a corner off, and `--walks` prints the one number
 * the base is designed against: how many steps each keeper is from where the
 * player is put down (`src/game/base/baseWalks.ts`). In THE BOLTHOLE,
 * `--layout=path.json` is a save's `raidProgress.homeLayout` (the furniture
 * and where it stands), `--dex=` the Pokédex numbers whose dolls the save owns
 * and `--found=id,..` the furniture in its vault (`src/game/home/`).
 * `--pinned=shore,moor` (or `all`) opens THE CHART ROOM with those pieces of
 * the treasure map on its board, and `--chest` opens the chest too
 * (`src/game/treasure/`): `--room=chart-room --pinned=all --chest`.
 * `--heard=board-long-shadow,..` (or `all`) is the rumours heard, which Oak's
 * cork board and chart table show: `--room=oaks-lab --pinned=shore --heard=all
 * --found=chart-piece-1` is the lab with one piece home and the rest rumoured.
 */
import { RUMOURS } from '../../src/game/world/rumours';
import { readFileSync } from 'node:fs';
import { readPng, writePng, TILE_SIZE } from '../tileset/tileSheet.mjs';
import { blit, box, canvas, drawTile, label, plot, upscale } from '../tileset/draw.mjs';
import { WORKSHOP_UPGRADES } from '../../src/game/hub/workshop';
import { BASE_TILESET } from '../../src/game/base/baseTileset';
import { BASE_SHEET_SOURCE } from '../../src/game/base/baseSheet';
import { BASE_PIECES } from '../../src/game/base/generated/basePieces';
import { BASE_DOORS } from '../../src/game/base/doors';
import { BASE_FIXTURES, everyPlaceFilled, standingFixtures } from '../../src/game/base/fixtures';
import { BASE_LANDING, BASE_SPAWN, getBaseMap, getBaseMapWithEveryPlace } from '../../src/game/base/baseMap';
import { BASE_ROOMS, buildRoom, roomNamed } from '../../src/game/base/rooms';
import { wallMapPoster } from '../../src/game/base/wallMap';
import { roomPosterPicture } from '../../src/game/base/roomPosters';
import { BASE_STARTS, walkHome, walksToKeepers } from '../../src/game/base/baseWalks';
import { baseGame } from '../../src/game/base/baseGames.testkit';
import { ODDITY_INK, oddityArt } from '../../src/game/base/cabinet';
import { ERRANDS } from '../../src/game/hub/errands';
import { itemIconName } from '../../src/game/ui/icons';
import type { TileSource } from '../../src/game/world/tileset/catalogue';
import type { MapLayers } from '../../src/game/world/tiles';
import { furnitureDepth } from '../../src/game/base/furnitureArt';
import { readHomeLayout } from '../../src/game/home/arrangement';
import { FURNITURE_PIECES } from '../../src/game/home/generated/furniturePieces';
import { STORAGE_CHEST_SHEET } from '../../src/game/home/furniture';
import { POKEMON_ICON_SHEET } from '../../src/game/pokemon/generated/pokemonIcons';
import { pokemonIconFrames, pokemonSoleDrop } from '../../src/game/world/pokemonFigures';
import { CHART_PIECES } from '../../src/game/treasure/treasureMap';
import { harbourBeatTiles, harbourLifeAt, onLand } from '../../src/game/base/harbourLife';
import { DAY_CARE_KEEPER } from '../../src/game/base/dayCarePen';
import { CLOUD_BANKS } from '../../src/game/base/harbourCloud';
import { cloudGrid, paintCloudBank } from '../../src/game/base/harbourCloudPaint';

const args = process.argv.slice(2).filter((value) => value !== '--');
const flags = new Set(args.filter((value) => value.startsWith('--')));
const option = (name: string) =>
  args.find((value) => value.startsWith(`--${name}=`))?.slice(name.length + 3);
const builtFlag = option('built');
const roomFlag = option('room');
const hurt = Number(option('hurt') ?? '0');
const traded = Number(option('traded') ?? '0');
const spent = Number(option('spent') ?? '0');
const inspected = option('inspect') === undefined ? undefined : Number(option('inspect'));
const [target = 'base.png', zoomArgument = '3'] = args.filter((value) => !value.startsWith('--'));
const zoom = Number(zoomArgument);

const built =
  builtFlag === 'all'
    ? WORKSHOP_UPGRADES.map((upgrade) => upgrade.id)
    : builtFlag && builtFlag !== 'none'
      ? builtFlag.split(',')
      : [];
for (const id of built) {
  if (!WORKSHOP_UPGRADES.some((upgrade) => upgrade.id === id)) {
    throw new Error(`no rung of Brock's ladder called '${id}'`);
  }
}
// What the wall map in Oak's Lab is a picture of: keepers beaten, and a real
// save's walked ground (`tools/playtest/raid.mjs --progress=` writes one).
const survey = option('survey');
const baseSave = baseGame({
  built,
  hurt,
  traded,
  progress: {
    traderMoneySpent: spent,
    defeatedBosses: (option('beaten') ?? '').split(',').filter(Boolean),
    // `--errands=all` or `--errands=oaks-parcel,old-amber`: errands done, whose
    // things stand in their givers' rooms (`ERRAND_DISPLAY`).
    errands: (option('errands') === 'all' ? ERRANDS.map((errand) => errand.id) : (option('errands') ?? '').split(','))
      .filter(Boolean)
      .map((id) => ({ id, status: 'completed' as const, found: 1, lossesHeard: 1 })),
    // `--pinned=shore,moor` (or `all`): THE CHART ROOM open with those pieces
    // of the treasure map on its board; `--chest` with the chest opened too.
    ...(option('pinned') === undefined
      ? {}
      : {
          treasureHunt: {
            roomOpen: true,
            pinned: option('pinned') === 'all' ? CHART_PIECES.map((piece) => piece.id) : option('pinned')!.split(',').filter(Boolean),
            chestOpened: args.includes('--chest'),
          },
        }),
    // `--heard=board-long-shadow,..` (or `all`): rumours heard, for Oak's cork
    // board and chart table. `--found=chart-piece-1` puts a piece in the vault.
    ...(option('heard') === undefined
      ? {}
      : { rumoursHeard: option('heard') === 'all' ? RUMOURS.map((rumour) => rumour.id) : option('heard')!.split(',').filter(Boolean) }),
    ...(option('layout') === undefined
      ? {}
      : { homeLayout: readHomeLayout(JSON.parse(readFileSync(option('layout')!, 'utf8'))) ?? [] }),
    ...(option('dex') === undefined
      ? {}
      : { pokedexOwned: option('dex')!.split(',').filter(Boolean).map(Number) }),
    // `--raids=mapId:deployed:extracted,..` - what THE BOLTHOLE's pennants,
    // PC and calendar read.
    raidRecord: Object.fromEntries(
      (option('raids') ?? '')
        .split(',')
        .filter(Boolean)
        .map((entry) => {
          const [mapId, deployed, extracted] = entry.split(':');
          return [
            mapId,
            { deployed: Number(deployed), extracted: Number(extracted), wiped: Number(deployed) - Number(extracted) },
          ];
        }),
    ),
    ...(survey === undefined
      ? {}
      : {
          surveyed:
            JSON.parse(readFileSync(survey, 'utf8')).surveyed ?? JSON.parse(readFileSync(survey, 'utf8')),
        }),
  },
});
// `--starter=bulbasaur|charmander|squirtle`: whose colour the upstairs rug is.
for (const itemId of (option('found') ?? '').split(',').filter(Boolean)) {
  baseSave.stash.addItem(itemId, 1);
}
const starterFlag = option('starter');
const game =
  starterFlag === undefined
    ? baseSave
    : { ...baseSave, starterSpeciesId: starterFlag as typeof baseSave.starterSpeciesId };

const room = roomFlag === undefined ? null : roomNamed(roomFlag);
if (roomFlag !== undefined && !room) {
  throw new Error(
    `no room called '${roomFlag}' - one of ${BASE_ROOMS.map((each) => each.id).join(', ')}`,
  );
}
// `--date=2026-10-31T22:00`: the moment THE BOLTHOLE is drawn at - its window
// follows the hour and its decorations the month (`homeClock.ts`).
const dateFlag = option('date');
const drawnAt = dateFlag === undefined ? new Date() : new Date(dateFlag);
const drawnRoom = room ? buildRoom(room, game, drawnAt) : null;
// `--everywhere`: every build in every place it may be put at once
// (`everyPlaceFilled`), which is the yard the regulars and the tests plan on.
const everywhere = process.argv.includes('--everywhere');
const yard = everywhere ? getBaseMapWithEveryPlace() : getBaseMap(built);
const place: {
  width: number;
  height: number;
  layers: MapLayers;
  collision: readonly boolean[][];
  sources: readonly TileSource[];
} =
  room && drawnRoom
    ? {
        width: room.width,
        height: room.height,
        layers: drawnRoom.layers,
        collision: drawnRoom.collision,
        sources: drawnRoom.sources,
      }
    : { ...yard, sources: BASE_TILESET.sources };

const sheets = new Map<string, ReturnType<typeof readPng>>();
const sheetOf = (source: TileSource) => {
  let sheet = sheets.get(source.imagePath);
  if (!sheet) {
    sheet = readPng(`public/${source.imagePath}`);
    sheets.set(source.imagePath, sheet);
  }
  return sheet;
};
const spans = place.sources.map((source) => ({
  sheet: sheetOf(source),
  from: source.firstIndex,
  to: source.firstIndex + source.columns * source.rows,
}));

const image = canvas(place.width * TILE_SIZE, place.height * TILE_SIZE, [0, 0, 0]);
const { ground, overlay, detail } = place.layers;
const drawLayer = (layer: MapLayers['ground']) => {
  for (let y = 0; y < place.height; y += 1) {
    for (let x = 0; x < place.width; x += 1) {
      const tile = layer.tiles[y][x];
      if (tile < 0) continue;
      const span = spans.find((candidate) => tile >= candidate.from && tile < candidate.to);
      if (!span) throw new Error(`tile ${tile} is on none of this place's sheets`);
      const tint = layer.tints[y][x];
      drawTile(
        image,
        span.sheet,
        tile - span.from,
        x,
        y,
        tint >= 0 ? tint : undefined,
        layer.flips[y][x],
      );
    }
  }
};
for (const layer of [ground, overlay, detail]) drawLayer(layer);

// What a room sets on its furniture, and who is standing in it - drawn the way
// the scene draws them, above the tiles and below the canopy.
if (room && drawnRoom) {
  const baseSheet = sheetOf(BASE_SHEET_SOURCE.source);
  for (const sprite of drawnRoom.sprites) {
    const piece = BASE_PIECES[sprite.piece];
    blit(
      image,
      baseSheet,
      piece.column * TILE_SIZE,
      piece.row * TILE_SIZE,
      piece.width * TILE_SIZE,
      piece.height * TILE_SIZE,
      sprite.x * TILE_SIZE,
      sprite.y * TILE_SIZE,
    );
  }
  // Finished errands' things, each its own 16px icon on the furniture.
  const drawIcons = (standing: boolean): void => {
    for (const icon of drawnRoom.icons.filter((each) => (each.standsOnRow !== undefined) === standing)) {
      const art = readPng(new URL(`../../public/assets/icons/${icon.icon ?? itemIconName(icon.itemId)}.png`, import.meta.url));
      blit(image, art, 0, 0, 16, 16, icon.x, icon.y);
    }
  };
  drawIcons(false);
  // Bill's oddities, each painted from its pixel table as the scene paints it.
  for (const placed of drawnRoom.cabinet?.layout.placed ?? []) {
    oddityArt(placed.oddity.itemId).forEach((row, y) =>
      [...row].forEach((ink, x) => {
        if (ink === '.') return;
        const colour = ODDITY_INK[ink];
        plot(image, placed.x + x, placed.y + y, [colour >> 16, (colour >> 8) & 0xff, colour & 0xff]);
      }),
    );
    if (placed.index === inspected) {
      for (let x = -1; x <= placed.width; x += 1) {
        plot(image, placed.x + x, placed.y - 1, [0xf7, 0xd3, 0x6b]);
        plot(image, placed.x + x, placed.y + placed.height, [0xf7, 0xd3, 0x6b]);
      }
      for (let y = 0; y < placed.height; y += 1) {
        plot(image, placed.x - 1, placed.y + y, [0xf7, 0xd3, 0x6b]);
        plot(image, placed.x + placed.width, placed.y + y, [0xf7, 0xd3, 0x6b]);
      }
    }
  }
  // The wall map, painted from the save exactly as `BaseScene.drawWallMap` does.
  if (drawnRoom.wallMap) {
    const poster = wallMapPoster(game, drawnRoom.wallMap);
    const { x, y } = drawnRoom.wallMap;
    blit(image, poster, 0, 0, poster.width, poster.height, x * TILE_SIZE, y * TILE_SIZE);
  }
  // And THE BOLTHOLE's badge case and pennants, the same way.
  for (const poster of drawnRoom.posters) {
    const picture = roomPosterPicture(game, poster);
    blit(image, picture, 0, 0, picture.width, picture.height, poster.area.x * TILE_SIZE, poster.area.y * TILE_SIZE);
  }
  // Bill's goods stand on the shelves just painted.
  drawIcons(true);
  // The player's furniture, in the order the scene draws it: rugs first, then
  // everything that stands, back to front (`base/furnitureArt.ts`).
  const placed = drawnRoom.home?.placed ?? [];
  const furnitureSheet = readPng('public/assets/home-furniture.png');
  const iconSheet = readPng(`public/${POKEMON_ICON_SHEET.imagePath}`);
  const chestSheet = readPng(`public/${STORAGE_CHEST_SHEET.imagePath}`);
  for (const piece of [...placed].sort((a, b) => furnitureDepth(a, placed) - furnitureDepth(b, placed))) {
    const art = piece.definition.facings[piece.facing];
    if (art.kind === 'icon') {
      const frame = pokemonIconFrames(art.species)[0];
      const size = POKEMON_ICON_SHEET.frameSize;
      blit(
        image,
        iconSheet,
        (frame % POKEMON_ICON_SHEET.columns) * size,
        Math.floor(frame / POKEMON_ICON_SHEET.columns) * size,
        size,
        size,
        piece.x * TILE_SIZE + TILE_SIZE / 2 - size / 2,
        (piece.y + 1) * TILE_SIZE + pokemonSoleDrop(art.species) - size,
        undefined,
        art.flip,
      );
      continue;
    }
    if (art.kind === 'chest') {
      // THE CHEST's own picture, shut, standing on its tiles' last row with its lid over the row behind.
      blit(
        image,
        chestSheet,
        STORAGE_CHEST_SHEET.shut * STORAGE_CHEST_SHEET.frameWidth,
        0,
        STORAGE_CHEST_SHEET.frameWidth,
        STORAGE_CHEST_SHEET.frameHeight,
        piece.x * TILE_SIZE,
        (piece.y + 1) * TILE_SIZE - STORAGE_CHEST_SHEET.frameHeight,
      );
      continue;
    }
    const at = FURNITURE_PIECES[art.piece];
    blit(
      image,
      furnitureSheet,
      at.column * TILE_SIZE,
      at.row * TILE_SIZE,
      at.width * TILE_SIZE,
      at.height * TILE_SIZE,
      piece.x * TILE_SIZE,
      piece.y * TILE_SIZE,
      undefined,
      art.flip,
    );
  }
  if (room.keeper) {
    const figure = readPng(`public/assets/characters/${room.keeper.design}.png`);
    // The down-idle frame: 16x32, soles on row 27, the tile's foot on row 31.
    blit(
      image,
      figure,
      0,
      0,
      16,
      32,
      room.keeper.position.x * TILE_SIZE,
      room.keeper.position.y * TILE_SIZE - 11,
    );
  }
}
drawLayer(place.layers.canopy);
drawLayer(place.layers.brim);

// `--cloud=N` is THE HARBOUR under the portal's cloud once N banks have lifted
// (`base/harbourCloud.ts`): 0 is a new game, 8 none left. Over everything, as
// the game draws it.
const cloud = option('cloud');
if (cloud !== undefined && !room) {
  const lifted = Number(cloud);
  const grid = cloudGrid(lifted);
  CLOUD_BANKS.forEach((_bank, index) => {
    const picture = paintCloudBank(index, lifted, grid);
    if (!picture) return;
    for (let y = 0; y < picture.height; y += 1) {
      for (let x = 0; x < picture.width; x += 1) {
        const at = (y * picture.width + x) * 4;
        const alpha = picture.data[at + 3];
        if (alpha > 0) plot(image, picture.x + x, picture.y + y, [picture.data[at], picture.data[at + 1], picture.data[at + 2]], alpha);
      }
    }
  });
}

if (flags.has('--collision')) {
  for (let y = 0; y < place.height; y += 1) {
    for (let x = 0; x < place.width; x += 1) {
      if (!place.collision[y][x]) continue;
      for (let py = 0; py < TILE_SIZE; py += 1) {
        for (let px = 0; px < TILE_SIZE; px += 1) {
          if ((px + py) % 6 !== 0) continue;
          plot(image, x * TILE_SIZE + px, y * TILE_SIZE + py, [255, 80, 80], 150);
        }
      }
    }
  }
}

if (flags.has('--beats') && !room) {
  const beats = [...harbourLifeAt('day').filter(onLand).flatMap((figure) => harbourBeatTiles(figure)), DAY_CARE_KEEPER.position];
  for (const { x, y } of beats) {
    for (let py = 0; py < TILE_SIZE; py += 1) {
      for (let px = 0; px < TILE_SIZE; px += 1) {
        if ((px + TILE_SIZE - py) % 6 !== 0) continue;
        plot(image, x * TILE_SIZE + px, y * TILE_SIZE + py, [70, 130, 255], 200);
      }
    }
  }
}

const drawn = upscale(image, zoom);

if (flags.has('--marks')) {
  const mark = (x: number, y: number, text: string, colour: [number, number, number]) => {
    const left = x * TILE_SIZE * zoom;
    const top = y * TILE_SIZE * zoom;
    box(drawn, left, top, text.length * 6 * 2 + 4, 12, [12, 13, 17]);
    label(drawn, text, left + 2, top + 2, 2, colour);
  };
  if (room && drawnRoom) {
    if (room.mat) mark(room.mat.x, room.mat.y, 'MAT', [120, 240, 255]);
    for (const stair of room.stairs) mark(stair.tile.x, stair.tile.y, 'STAIR', [120, 240, 255]);
    for (const thing of drawnRoom.things) {
      mark(
        thing.tiles[0].x,
        thing.tiles[0].y,
        thing.name.replace('THE ', '').slice(0, 6),
        [190, 140, 255],
      );
    }
  } else {
    mark(BASE_SPAWN.x, BASE_SPAWN.y, 'SPAWN', [120, 240, 255]);
    mark(BASE_LANDING.x, BASE_LANDING.y, 'LAND', [120, 240, 255]);
    for (const door of BASE_DOORS) {
      for (const tile of door.tiles) mark(tile.x, tile.y, 'DOOR', [255, 214, 92]);
    }
    for (const fixture of everywhere ? everyPlaceFilled() : standingFixtures(built)) {
      mark(
        fixture.at.x,
        fixture.at.y,
        fixture.name.replace('THE ', '').slice(0, 6),
        [190, 140, 255],
      );
    }
  }
}

if (flags.has('--walks')) {
  for (const start of BASE_STARTS) {
    const walks = walksToKeepers(start.tile, game).map(
      (walk) => `${walk.door.name} ${walk.yard} (+${walk.acrossTheRoom} across the room)`,
    );
    console.log(`from ${start.name}: ${walks.join(' · ')} · THE BOLTHOLE ${walkHome(start.tile, game)}`);
  }
}

writePng(target, drawn);
const walkable = place.collision.flat().filter((solid) => !solid).length;
console.log(
  `${target}  ${drawn.width}x${drawn.height}  ${place.width}x${place.height}  ${walkable} walkable  ` +
    `${built.length}/${BASE_FIXTURES.length} built`,
);
