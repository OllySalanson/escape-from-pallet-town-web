import type { GridPosition } from '../movement/gridMovement';
import { getItemById } from '../items';
import type { RaidContract } from '../objectives';
import { getSpeciesById } from '../pokemon/species';
import type { WildEncounterTable } from '../pokemon/encounters';
import {
  frontDoorFor,
  insertionDescription,
  isDropInPoint,
  type RunInsertion,
  type RunInsertionId,
  requireInsertion,
} from '../run/runGeneration';
import type { MapRaidRecord } from '../save/SaveManager';
import { districtAt, districtsForMap, type MapDistrict } from '../world/districts';
import { builtInFileMap } from '../world/playerMaps';
import { extractionPointsOn, extractionRequirementText, type ExtractionPoint } from '../world/extractionPoints';
import { FIELD_MOVES } from '../world/fieldMoves';
import { gatesForMap, isGateOpen, openedDoors, type MapGate } from '../world/gates';
import { districtEncounterTables, encounterTableAt, stepRolls } from '../world/localEncounters';
import { stepDistances } from '../world/mapStructure';
import { trainersOn } from '../world/mapTrainers';
import { buildMinimap, type Minimap, type MinimapMark } from '../world/minimap';
import { districtTableFor, forTheHour } from '../world/nightRaids';
import { isPrize } from '../world/loot';
import { surveyedTiles, type SurveyRecord } from '../world/survey';
import { bossEncounters, createRunTrainerEncounters, withoutDefeatedBosses } from '../world/trainers';
import { exitsOpenForGood, withWorkedExitsOpen, workedLandmarksOn } from '../world/workedLandmarks';
import {
  getWorldMap,
  isLazyMap,
  type WorldMapDefinition,
  type WorldMapId,
  worldMapName,
} from '../worldMap';

/**
 * Everything the drop-in screen says about a place, worked out without Phaser.
 *
 * Choosing where to go is a decision, and it was a list of four names in the
 * corner of the loadout. This is what a player would actually want to know
 * about a place before they commit a party to it, and every line of it is
 * derived from the same data the raid itself is built from - the map in the
 * gate state this save has earned, the trainers still standing on it, the
 * wildlife authored beside each district's name - so a redrawn map, a beaten
 * boss or a retuned encounter table changes this screen with nothing to update
 * here.
 *
 * # How hard a place is, and why it is not typed in
 *
 * A place is graded on four rungs of level, `PLACE_GRADE_LEVELS`, by the
 * highest level of opposition met on the ground a raid reaches from the map's
 * front door before its first door - the top of the wildlife rolled there and
 * the top of any trainer standing there, never a keeper (`entryGround`). The
 * whole map used to be graded, which put the starting map a rung above the
 * maps it unlocks: the Floodplain's far reaches are behind three keepers, and
 * the first number a new player read said the tutorial was the second-hardest
 * place in the game (playtest 6, D3; the captain chose this reading). What the
 * rest of the map fields is still said, as the facts beside the grade. The
 * rungs are the levels the hunter ladder used to open on (Lv 6, 9, 12 and 15)
 * and were kept when that ladder became a mirror of the party
 * (`world/hunter.ts`): the hunter no longer has absolute levels to share, and a
 * place still does.
 *
 * What is deliberately *not* done here is play the fights out.
 * `world/encounterMeasure.ts` gives the real number - the share of encounters a
 * given partner actually wins over the real engine - and `tools/encounters/`
 * prints it while a table is being tuned, but it is two hundred battles per
 * level of every entry of every table, which is minutes rather than a frame.
 * So the screen states the levels, which are facts, and the mean level of what
 * is met, which is arithmetic over the table's own weights, and leaves the
 * measured win rate to the tool that can afford it.
 */

export interface PlaceGrade {
  /** Where this place sits on the four grades, one-based, read off `entry`. */
  readonly rung: number;
  readonly rungs: number;
  /** The highest level of anything still standing here. */
  readonly opposition: number;
  /**
   * The highest level met on the ground reached from the front door before
   * any door - wildlife rolled there and trainers standing there, no keeper.
   * This is what the grade is read off (`entryGround`).
   */
  readonly entry: number;
  /** The level band of the wildlife, and what is met on average. */
  readonly wild: { readonly min: number; readonly max: number; readonly mean: number };
  /** The toughest party a trainer still on this map fields, or 0 for none. */
  readonly trainer: number;
  readonly trainers: number;
  readonly bossesHeld: number;
  readonly bossesBeaten: number;
  /** The strongest Pokemon in the loadout, for the line that compares the two. */
  readonly yourBest: number;
}

export interface DoorLine {
  readonly label: string;
  /**
   * Whether the player has found it: walked to any of its tiles, or opened
   * it. A door nobody has walked to is counted on the screen and not named -
   * naming every door of a map you have never been to hands over in words
   * what the dark picture is there to keep (playtest 6, D2).
   */
  readonly known: boolean;
  /** Who or what holds it: a keeper's name, or the move that opens it. */
  readonly bossName: string;
  /** Which of the two that name is, so the row can word it. */
  readonly heldBy: 'boss' | 'move';
  readonly open: boolean;
}

/**
 * What a shut door's row says beside its name. A keeper holds a door and a
 * move opens one: "held by CUT" made a hedge of growth sound like a person.
 */
export function doorHolder(door: DoorLine): string {
  return door.heldBy === 'move' ? `needs ${door.bossName}` : `held by ${door.bossName}`;
}

/**
 * What a list of ways out or doors says about the ones not found yet: how many,
 * and nothing else (playtest 6, D2 - the captain's "and 17 more to find").
 * Empty when there are none left to find.
 */
export function stillToFind(hidden: number, found: number, what: 'way out' | 'door'): string {
  if (hidden === 0) {
    return '';
  }
  if (found > 0) {
    return `And ${hidden} more to find.`;
  }
  const things = what === 'way out' ? (hidden === 1 ? 'way out' : 'ways out') : hidden === 1 ? 'door' : 'doors';
  // "Each is named here once you have walked to it." said Each of one door, and
  // read as a rulebook's line (the AI-stank hunt, 7 Dec 2026).
  return `${hidden} ${things} to find. Walk to ${hidden === 1 ? 'it' : 'one'}, and it's named here.`;
}

/** What the drop-in screen promises about a door, open or shut. */
export function doorPromise(door: DoorLine): string {
  if (door.heldBy === 'move') {
    return door.open
      ? `${door.label} stands open on every raid from now on, because you opened it with ${door.bossName}.`
      : `${door.label} needs ${door.bossName}. Open it once with a Pokémon that knows ${door.bossName} and it stays open for good.`;
  }
  return door.open
    ? `${door.label} stands open on every raid from now on, because you beat the keeper who held it.`
    : `${door.label} is held by ${door.bossName}. Beat them once and it stays open for good.`;
}

export interface ExitLine {
  readonly label: string;
  /**
   * Whether the player has found it: walked to its tile, or held it open for
   * good with a finished landmark. Counted rather than named until then, for
   * the reason a door is (`DoorLine.known`).
   */
  readonly known: boolean;
  /** OPEN, OPENS IN 25s, WORK THE SLUICE WHEEL - the map's own words. */
  readonly opens: string;
  /** Open because a contract finished the landmark that used to seal it. */
  readonly worked?: boolean;
}

export interface WildlifeLine {
  readonly place: string;
  /**
   * Whether the player has walked any of it. What lives in a place you have
   * never been is not something base could tell you, and a screen that listed
   * it would hand over the answer the vast maps are built to make you go and
   * find. The count of unknown places is said instead, which is the invitation.
   */
  readonly known: boolean;
  readonly species: readonly { readonly name: string; readonly min: number; readonly max: number }[];
}

/**
 * A rare find this map can hold, and where on it.
 *
 * This is what makes "what am I going out for today" a sentence a player can
 * say at base. It is a fact about the *map*, never about the coming raid: a
 * prize is rolled on its own odds when the raid is generated and is on the
 * ground about one raid in five, so this is where to look for one rather than a
 * promise that one is there. Telling the player which raid holds what would
 * take the going and finding out of it.
 *
 * It obeys the same dark the wildlife pane does: a place nobody has walked
 * keeps what is in it, and the count of those is the invitation.
 */
export interface PrizeLine {
  /** The item's own name, as the catalogue gives it. */
  readonly name: string;
  /** The district it is seated in, by name. */
  readonly place: string;
  /** Whether the player has walked any of that place. */
  readonly known: boolean;
  /** Roughly how often it is on the ground, 0 to 1. */
  readonly chance: number;
}

export interface PlaceRecord {
  readonly deployed: number;
  readonly extracted: number;
  readonly wiped: number;
  /** Districts with any walked tile in them, and how many the map has. */
  readonly districtsKnown: number;
  readonly districts: number;
  /** Share of the map's walkable ground that has been walked, 0 to 1. */
  readonly surveyed: number;
}

export interface DropInBriefing {
  readonly insertion: RunInsertion;
  /** The place's own words, less any door its beaten keeper no longer holds. */
  readonly description: string;
  readonly mapId: WorldMapId;
  readonly mapName: string;
  /** A second entrance on a map, which does not carry the map's own name. */
  readonly isDropIn: boolean;
  readonly grade: PlaceGrade;
  readonly record: PlaceRecord;
  readonly doors: readonly DoorLine[];
  readonly exits: readonly ExitLine[];
  readonly wildlife: readonly WildlifeLine[];
  /** Whether that wildlife is the night's, which the pane says in its heading. */
  readonly night: boolean;
  /** What this map is worth going to: its rare finds, and where they lie. */
  readonly prizes: readonly PrizeLine[];
  readonly contract: RaidContract | undefined;
}

/** What a briefing is worked out against: this save, and this loadout. */
export interface DropInContext {
  readonly map: WorldMapDefinition;
  readonly defeatedBosses: readonly string[];
  /** Contracts banked, which is what keeps a landmark worked (`workedLandmarks`). */
  readonly completedContracts: readonly string[];
  /**
   * The field-move doors this save has worked open. Kept beside the boss list
   * rather than merged into it because the screen names a keeper for one and a
   * move for the other; `openedDoors()` is what turns the two into the one list
   * the gate rules read.
   */
  readonly openedGates: readonly string[];
  readonly raidRecord: Readonly<Record<string, MapRaidRecord>> | undefined;
  readonly surveyed: SurveyRecord | undefined;
  readonly insertionIds: readonly RunInsertionId[];
  readonly partyLevels: readonly number[];
  readonly contract: RaidContract | undefined;
  /**
   * Whether a raid leaving now would be a night raid (`world/nightRaids.ts`):
   * the wildlife pane names what is out at this hour, because that is what
   * the raid about to be chosen will meet.
   */
  readonly night: boolean;
}

/**
 * Every table a raid on this map can roll on, with the place it belongs to. A
 * place with no table of its own rolls on the map's fallback, but only where a
 * step there rolls at all (`stepRolls`): a gym or a cottage with no grass in
 * it holds nothing, and Oak's wall listed CERULEAN GYM and FUCHSIA GYM with
 * the same four wild Pokémon living in them (the harbour critic tour).
 */
function wildlifeOf(
  map: WorldMapDefinition,
  dayFallback: WildEncounterTable | undefined,
  night: boolean,
): readonly {
  readonly district: MapDistrict | undefined;
  readonly table: WildEncounterTable;
}[] {
  const districts = districtsForMap(map.id);
  const fallback = dayFallback && forTheHour(dayFallback, night);
  if (districts.length === 0) {
    return fallback ? [{ district: undefined, table: fallback }] : [];
  }
  return districts
    .map((district) => ({ district, table: districtTableFor(district, night) ?? (rollsAnywhere(map, district) ? fallback : undefined) }))
    .filter((entry): entry is { district: MapDistrict; table: WildEncounterTable } => entry.table !== undefined);
}

/** Whether a step anywhere in a place rolls for wildlife. */
function rollsAnywhere(map: WorldMapDefinition, district: MapDistrict): boolean {
  return district.areas.some((area) => {
    for (let y = area.y; y < area.y + area.height; y += 1) {
      for (let x = area.x; x < area.x + area.width; x += 1) {
        if (stepRolls(map, { x, y }) && districtAt(map.id, { x, y })?.id === district.id) return true;
      }
    }
    return false;
  });
}

/** The encounter-weighted mean level of one table: arithmetic, not a battle. */
function meanLevelOf(table: WildEncounterTable): number {
  const total = table.entries.reduce((sum, entry) => sum + entry.weight, 0);
  if (total === 0) {
    return 0;
  }
  return table.entries.reduce(
    (sum, entry) => sum + ((entry.minLevel + entry.maxLevel) / 2) * (entry.weight / total),
    0,
  );
}

/** The levels a place's opposition crosses to climb a grade. */
export const PLACE_GRADE_LEVELS = [6, 9, 12, 15] as const;

/**
 * Where a place sits on the four grades: the highest rung whose level the
 * opposition is above. A wood whose wildlife tops out at Lv 10 and whose
 * lookout fields Lv 12 sits a rung above a town whose miller fields Lv 11,
 * because that is the rung the two of them cross.
 */
function gradeFor(opposition: number): number {
  return (
    PLACE_GRADE_LEVELS.reduce(
      (selected, level, index) => (opposition > level ? index : selected),
      0,
    ) + 1
  );
}

export function buildDropInBriefing(
  insertionId: RunInsertionId,
  context: DropInContext,
): DropInBriefing {
  const insertion = requireInsertion(insertionId);
  const mapId = insertion.mapId;
  const gates = gatesForMap(mapId);
  const opened = openedDoors(context);
  const standing = withoutDefeatedBosses(trainersOn(mapId), context.defeatedBosses);
  const trainerCeiling = standing.reduce(
    (best, encounter) =>
      Math.max(best, ...encounter.trainer.party.map((pokemon) => pokemon.level)),
    0,
  );

  const tables = wildlifeOf(context.map, context.map.encounters, context.night);
  const levels = tables.flatMap(({ table }) => table.entries.flatMap((entry) => [entry.minLevel, entry.maxLevel]));
  const wild = {
    min: levels.length === 0 ? 0 : Math.min(...levels),
    max: levels.length === 0 ? 0 : Math.max(...levels),
    mean:
      tables.length === 0
        ? 0
        : tables.reduce((sum, { table }) => sum + meanLevelOf(table), 0) / tables.length,
  };
  const opposition = Math.max(wild.max, trainerCeiling);
  const entry = entryGround(mapId);
  const bosses = bossEncounters(createRunTrainerEncounters()).filter((boss) => boss.mapId === mapId);
  const beaten = bosses.filter((boss) => context.defeatedBosses.includes(boss.bossId));

  const openedByWork = exitsOpenForGood(mapId, context.completedContracts);
  const districts = districtsForMap(mapId);
  const walked = surveyedTiles(context.surveyed?.[mapId], context.map.width);
  // Asked through `districtAt`, not off the rectangles: districts overlap and
  // the first listed wins, so a tile inside two of them has been walked in
  // exactly one place - the one whose name the plate raised when you stood on
  // it. Reading the rectangles instead credited the player with finding a
  // district they had only walked past the corner of.
  const reachedIds = new Set<string>();
  for (const index of walked) {
    const district = districtAt(mapId, {
      x: index % context.map.width,
      y: Math.floor(index / context.map.width),
    });
    if (district) {
      reachedIds.add(district.id);
    }
  }
  const reached = (district: MapDistrict): boolean => reachedIds.has(district.id);
  const districtsKnown = districts.filter(reached).length;
  let walkable = 0;
  let knownWalkable = 0;
  for (let y = 0; y < context.map.height; y += 1) {
    for (let x = 0; x < context.map.width; x += 1) {
      if (context.map.collision[y][x]) {
        continue;
      }
      walkable += 1;
      if (walked.has(y * context.map.width + x)) {
        knownWalkable += 1;
      }
    }
  }
  const held = context.raidRecord?.[mapId] ?? { deployed: 0, extracted: 0, wiped: 0 };

  // What this map is worth going to. Read off the map's own loot table rather
  // than off this raid's plan: the screen answers "where do I look for one",
  // and telling the player which raid is holding one would spend the finding.
  const prizes: PrizeLine[] = context.map.loot
    .filter(isPrize)
    .map((loot) => {
      const place = districts.find((district) => district.id === loot.district);
      return {
        name: getItemById(loot.itemId)?.displayName ?? loot.itemId,
        place: place?.name ?? worldMapName(mapId).toUpperCase(),
        known: place === undefined ? knownWalkable > 0 : reached(place),
        chance: loot.chance ?? 0,
      };
    })
    .sort((a, b) => a.chance - b.chance || a.name.localeCompare(b.name));

  return {
    insertion,
    description: insertionDescription(insertion, context.defeatedBosses),
    mapId,
    mapName: worldMapName(mapId),
    isDropIn: isDropInPoint(insertion),
    grade: {
      rung: gradeFor(entry.opposition),
      rungs: PLACE_GRADE_LEVELS.length,
      opposition,
      entry: entry.opposition,
      wild,
      trainer: trainerCeiling,
      trainers: standing.length,
      bossesHeld: bosses.length - beaten.length,
      bossesBeaten: beaten.length,
      yourBest: context.partyLevels.reduce((best, level) => Math.max(best, level), 0),
    },
    record: {
      ...held,
      districtsKnown,
      districts: districts.length,
      surveyed: walkable === 0 ? 0 : knownWalkable / walkable,
    },
    // A night track is the hour, not a door anybody holds, and nobody signs it;
    // nor the portal's cloud, which is no door to a save past its second mission.
    doors: gates.filter((gate) => gate.night !== true && gate.cloud === undefined).map((gate) => ({
      label: gate.label,
      // A door you opened is lit on the picture whether or not the survey
      // reached it (`mapPicture`), so it is found for the list too.
      known: isGateOpen(gate, opened) || gate.tiles.some((tile) => walked.has(tile.y * context.map.width + tile.x)),
      // A field-move door has no keeper: what it wants is a move, and the row
      // says so in the same place a boss's name would have gone.
      bossName:
        gate.fieldMove !== undefined
          ? FIELD_MOVES[gate.fieldMove].label
          : (bosses.find((boss) => boss.bossId === gate.bossId)?.trainer.name ?? 'SOMEBODY'),
      heldBy: gate.fieldMove !== undefined ? ('move' as const) : ('boss' as const),
      open: isGateOpen(gate, opened),
    })),
    exits: withWorkedExitsOpen(
      extractionPointsOn(mapId),
      context.completedContracts,
    ).map((point) => ({
      label: point.label,
      known:
        openedByWork.includes(point.label) ||
        walked.has(point.position.y * context.map.width + point.position.x),
      opens: extractionRequirementText(point, 0),
      // Named apart from an exit that was always open, because this one is the
      // player's own work and this screen is where they come to see it.
      ...(openedByWork.includes(point.label) ? { worked: true } : {}),
    })),
    prizes,
    night: context.night,
    wildlife: tables.map(({ district, table }) => ({
      place: district?.name ?? worldMapName(mapId).toUpperCase(),
      known: district === undefined || reached(district),
      species: [
        ...new Map(
          table.entries.map((entry) => [
            entry.speciesId,
            {
              name: getSpeciesById(entry.speciesId)?.name ?? entry.speciesId,
              min: entry.minLevel,
              max: entry.maxLevel,
            },
          ]),
        ).values(),
      ],
    })),
    contract: context.contract,
  };
}

/** What a place is graded on: the highest level met before its first door. */
export interface EntryGround {
  readonly opposition: number;
  /** Tiles a raid reaches from the front door with every door shut. */
  readonly reached: number;
}

const entryGrounds = new WeakMap<WorldMapDefinition, EntryGround>();

/**
 * The ground a raid reaches from a map's front door with every door on it shut
 * - a keeper's and a field move's alike, because a fresh save can open
 * neither - and the highest level anything there fields: the wildlife of every
 * place a step there rolls on, and every trainer standing beside it who is not
 * a keeper. A keeper is the door, and what is behind the door is the rest of
 * the map, which the facts beside the grade still state.
 *
 * It is a fact of the map rather than of the save, so it is worked out once per
 * built map: the map with every door shut is built once and remembered
 * (`getWorldMap`), and a player's map rebuilt in the editor is a new one.
 */
export function entryGround(mapId: WorldMapId): EntryGround {
  const map = getWorldMap(mapId);
  const known = entryGrounds.get(map);
  if (known) {
    return known;
  }
  const door = frontDoorFor(mapId);
  const steps = door ? stepDistances(map.collision, door.position, undefined, map.links) : [];
  const reachedAt = (x: number, y: number): boolean => (steps[y]?.[x] ?? -1) >= 0;
  const tables = new Set<WildEncounterTable>();
  const localTables = districtEncounterTables(mapId);
  let reached = 0;
  for (let y = 0; y < map.height; y += 1) {
    for (let x = 0; x < map.width; x += 1) {
      if (!reachedAt(x, y)) {
        continue;
      }
      reached += 1;
      const tile = { x, y };
      const table = stepRolls(map, tile) ? encounterTableAt(mapId, tile, map.encounters, localTables) : undefined;
      if (table) {
        tables.add(table);
      }
    }
  }
  const wild = [...tables].reduce(
    (best, table) => Math.max(best, ...table.entries.map((entry) => entry.maxLevel)),
    0,
  );
  // A trainer stands on a tile of their own, so they are met from beside it.
  const met = trainersOn(mapId).filter(
    (encounter) =>
      encounter.bossId === undefined &&
      [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => reachedAt(encounter.position.x + dx, encounter.position.y + dy)),
  );
  const trainer = met.reduce(
    (best, encounter) => Math.max(best, ...encounter.trainer.party.map((pokemon) => pokemon.level)),
    0,
  );
  const ground = { opposition: Math.max(wild, trainer), reached };
  entryGrounds.set(map, ground);
  return ground;
}

/**
 * The picture of a place: the map dark everywhere nobody has walked, with your
 * own doors and the ones you have opened lit.
 *
 * A front door and a drop-in point you have reached are lit whether or not the
 * survey has reached them, because they are yours - which is also what stops a
 * fresh save opening on a black square. A door a boss was holding lights when
 * it opens, so beating one changes this picture at base: that is the payoff the
 * whole screen is built around.
 *
 * `step` is how many tiles a pixel of the picture stands for, which is the
 * screen's to decide from the room it has (`fitPicture`).
 */
export function placePicture(
  insertionId: RunInsertionId,
  context: DropInContext,
  step = 1,
): Minimap {
  return mapPicture(requireInsertion(insertionId).mapId, context, { chosen: insertionId, step });
}

/**
 * The biggest of these maps, in tiles, which is what a picture's frame is sized
 * against so a screen does not move when the picture in it changes. A screen
 * asks it of the maps it shows - the drop-in screen of the maps it offers, the
 * wall map of the maps it hangs - so Greystone Vale, six Floodplains of
 * ground, sets the frame only for a save that can go there, and every other
 * save's pictures are drawn as big as they ever were.
 */
export function largestMapSize(mapIds: readonly WorldMapId[]): { readonly width: number; readonly height: number } {
  return [...new Set(mapIds)].map(mapPictureSize).reduce(
    (biggest, size) => ({
      width: Math.max(biggest.width, size.width),
      height: Math.max(biggest.height, size.height),
    }),
    { width: 0, height: 0 },
  );
}

/**
 * How big a map's picture is, in tiles, without building a vast map to ask it:
 * a map built only when asked for (`LAZY_MAPS`) is a file whose outdoors is
 * the file's own size.
 */
export function mapPictureSize(mapId: WorldMapId): { readonly width: number; readonly height: number } {
  const file = isLazyMap(mapId) ? builtInFileMap(mapId)?.file : undefined;
  return file ? { width: file.width, height: file.height } : pictureSize(getWorldMap(mapId));
}

/**
 * How big a map's picture is, in tiles: its outdoors, which is all a picture
 * of a map made of several places shows (`mapPicture`) - the rooms laid out
 * beside it in the grid it is played on are not on any map anybody draws.
 */
export function pictureSize(
  map: Pick<WorldMapDefinition, 'width' | 'height' | 'areas'>,
): { readonly width: number; readonly height: number } {
  const outdoors = map.areas?.[0]?.rect;
  return outdoors
    ? { width: outdoors.width, height: outdoors.height }
    : { width: map.width, height: map.height };
}

/** What a picture of a map is drawn from: the map in this save's gate state, and the save. */
export type MapPictureContext = Pick<
  DropInContext,
  'map' | 'defeatedBosses' | 'completedContracts' | 'openedGates' | 'surveyed' | 'insertionIds'
>;

/**
 * The picture of a whole map, with no one way in singled out - which is how it
 * hangs on the wall in Oak's Lab. The drop-in screen's picture is this with the
 * chosen way in drawn apart from the rest.
 */
export function mapPicture(
  mapId: WorldMapId,
  context: MapPictureContext,
  options: { readonly chosen?: RunInsertionId; readonly step?: number } = {},
): Minimap {
  const ours = context.insertionIds
    .map((id) => requireInsertion(id))
    .filter((entry) => entry.mapId === mapId);
  const open = openedDoors(context);
  const opened = gatesForMap(mapId).filter((gate) => gate.cloud === undefined && isGateOpen(gate, open));
  // A landmark this save finished with. It is lit and glyphed whether or not
  // the survey has reached it, for the same reason a door you opened is: it is
  // yours, and watching the map carry your own work is what this screen is for.
  const worked = workedLandmarksOn(mapId, context.completedContracts)
    .map((work) => context.map.pois.find((poi) => poi.id === work.poiId))
    .filter((poi): poi is (typeof context.map.pois)[number] => poi !== undefined);
  const marks: MinimapMark[] = [
    ...ours.map((entry) => ({
      position: entry.position,
      char: entry.id === options.chosen ? 'i' : 'I',
      always: true,
    })),
    ...gatesForMap(mapId).filter((gate) => gate.cloud === undefined).flatMap((gate) =>
      gate.tiles.map((tile) => ({
        position: tile,
        char: isGateOpen(gate, open) ? 'O' : 'H',
        always: isGateOpen(gate, open),
      })),
    ),
    ...extractionPointsOn(mapId).map((point) => ({
      position: point.position,
      char: 'X',
    })),
    ...worked.map((poi) => ({ position: poi.position, char: 'K', always: true })),
  ];
  // A map made of several places is pictured as its outdoors, the way a town
  // map is: the insides of its buildings are laid out beside it in the grid it
  // is played on (`mapAreas.ts`), and a room drawn as an island off the coast
  // would be a place nobody can find. The outdoors is always at the origin.
  const outdoors = context.map.areas?.[0]?.rect;
  const map = outdoors ? outdoorsOnly(context.map, outdoors) : context.map;
  const onMap = (tile: GridPosition): boolean => tile.x < map.width && tile.y < map.height;
  const surveyed = surveyedTiles(context.surveyed?.[mapId], context.map.width);
  return buildMinimap({
    map,
    surveyed: outdoors ? reindexed(surveyed, context.map.width, map) : surveyed,
    lit: [
      ...ours.map((entry) => entry.position),
      ...opened.flatMap((gate) => gate.tiles),
      ...worked.map((poi) => poi.position),
    ].filter(onMap),
    marks: marks.filter((mark) => onMap(mark.position)),
    step: options.step,
  });
}

/**
 * A map's ground as if every tile of it had been walked, with nothing marked on
 * it: what shows through a gap in the cloud on THE RAID ARENA's floor
 * (`arenaPit.ts`), which is the vale's own ground glimpsed, where a picture of
 * what has been walked shows only its mass and coastline.
 */
export function groundPicture(map: WorldMapDefinition): Minimap {
  const outdoors = map.areas?.[0]?.rect;
  const ground = outdoors ? outdoorsOnly(map, outdoors) : map;
  const every = new Set<number>();
  for (let index = 0; index < ground.width * ground.height; index += 1) {
    every.add(index);
  }
  return buildMinimap({ map: ground, surveyed: every });
}

function outdoorsOnly(
  map: WorldMapDefinition,
  rect: { readonly width: number; readonly height: number },
): Pick<WorldMapDefinition, 'width' | 'height' | 'terrain' | 'collision'> {
  return {
    width: rect.width,
    height: rect.height,
    terrain: map.terrain.slice(0, rect.height).map((row) => row.slice(0, rect.width)),
    collision: map.collision.slice(0, rect.height).map((row) => row.slice(0, rect.width)),
  };
}

/** Walked tiles numbered at one width, as tiles of a picture cut to a narrower one. */
function reindexed(
  tiles: ReadonlySet<number>,
  width: number,
  picture: { readonly width: number; readonly height: number },
): ReadonlySet<number> {
  const kept = new Set<number>();
  for (const tile of tiles) {
    const x = tile % width;
    const y = (tile - x) / width;
    if (x < picture.width && y < picture.height) {
      kept.add(y * picture.width + x);
    }
  }
  return kept;
}

/** Re-exported so the screen can name the pieces it is drawing. */
export type { ExtractionPoint, MapGate, Minimap };
