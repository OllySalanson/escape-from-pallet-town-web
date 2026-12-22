import type { GridPosition } from '../movement/gridMovement';
import type { WorldMapId } from '../worldMap';
import { FIELD_MOVES, SMALL_TREE_OBSTACLE, type FieldMoveId } from './fieldMoves';
import type { MapSketch, PlantedProp } from './mapGrid';
import { MATERIAL_CHARS, type Material } from './tileset/materials';
import { fileMap } from './playerMaps';
import { cloudStates } from './valeCloud';
import { gymInFrontOf, gymsBefore, quarterHeldBy } from './valeQuarters';

/**
 * How a gate looks in one of its two states, in the same two words a map is
 * drawn in: a material for the gate's own tiles, and any landmarks planted
 * while the gate is in this state - a gatehouse across a shut door, a pair of
 * posts left standing either side of an open one. Nothing here is a tile
 * number, so a gate survives a change of sheet exactly as the map around it
 * does; which tile draws a `fence` or a named prop is the catalogue's business.
 */
export interface GateAppearance {
  /** What every tile of the gate is drawn as in this state. */
  readonly material: Material;
  /**
   * Landmarks that stand only while the gate is in this state, by the name the
   * map's own tileset catalogue knows them under. A prop's solid cells block
   * like any planted landmark's, so they must stay on the gate's own tiles or
   * on ground that is solid in both states - `gates.test.ts` holds that.
   */
  readonly props?: readonly PlantedProp[];
}

/**
 * A door in the map, and what opens it.
 *
 * A gate is plain authored data, like a landmark: a set of tiles that are solid
 * until the door has been opened and ground for good after that. The author
 * supplies both states - what the door is made of and what is left when it is
 * gone - and the gate, not the sketch, is the authority for its own tiles in
 * both, so nothing drawn underneath it can leave a door that looks shut and
 * walks open.
 *
 * **Two keys, one door.** A gate is either held by a boss, whose defeat opens
 * it, or by a **field move** - a `MapGate` with a `fieldMove` instead of a
 * `bossId`, opened by walking up to it with a Pokemon that knows Cut or Surf
 * and pressing the interact key (`fieldMoves.ts`, `WorldScene.tryFieldMove`).
 * The two are one type rather than two because everything downstream of a gate
 * - the collision it writes, the map `getWorldMap` builds per state, the
 * caption, the structure rules, the drop-in screen's dark - cares only that a
 * door is shut or open and never about which key turned it. A sibling type
 * would have meant a second `applyGates`, a second `gateStateKey`, a second
 * list in every rule that walks a map in every state, and the first thing
 * anybody would have written is a function that turned one into the other.
 *
 * So what a gate carries is a **key**: a string that has to be in the list of
 * doors this save has opened. For a boss gate it is the `bossId`, which is why
 * one fight opens a door at each end of a region and why nothing about the boss
 * half changed; for a field-move gate it is the gate's own id, recorded in
 * `raidProgress.openedGates` on the step that opened it.
 */
interface MapGateBase {
  readonly id: string;
  readonly mapId: WorldMapId;
  /** What the door is called on the map, in the capitals every caption uses. */
  readonly label: string;
  readonly tiles: readonly GridPosition[];
  /** Every tile of the gate must come out solid in this state. */
  readonly closed: GateAppearance;
  /** Every tile of the gate must come out walkable in this state. */
  readonly open: GateAppearance;
}

/**
 * One boss per gate. Several gates may name the same boss, which is how one
 * fight opens a door at each end of a region.
 */
export interface BossGate extends MapGateBase {
  /** The `bossId` of the trainer whose defeat opens this gate. */
  readonly bossId: string;
  readonly fieldMove?: undefined;
  readonly obstacle?: undefined;
  readonly night?: undefined;
  readonly cloud?: undefined;
}

/**
 * A door opened by what a Pokemon knows. One gate per door here - a field move
 * is spent on the lock in front of it and nothing else - and the gate's own id
 * is the key, so two doors of the same kind on one map are two separate things
 * to go and open.
 */
export interface FieldMoveGate extends MapGateBase {
  readonly fieldMove: FieldMoveId;
  /**
   * What is in the way, where it is not the move's own words: a ride grown
   * shut is the Cut door's default, and a small tree in a fence gap says
   * FireRed's own line instead (`SMALL_TREE_OBSTACLE`).
   */
  readonly obstacle?: string;
  readonly bossId?: undefined;
  readonly night?: undefined;
  readonly cloud?: undefined;
}

/**
 * A door the hour opens: shut by day and open on a night raid, by the player's
 * own clock (`world/nightRaids.ts`, `RunPlan.night`). Nobody opens it and
 * nothing about it is saved - the raid is a night raid or it is not, decided
 * when it deploys - so its key is the one word every night door shares,
 * `NIGHT_KEY`, handed in with the doors a save has opened only while the raid
 * is played after dark. Built per state as every other door is, so the hunter's
 * search, the checks and the picture all read it as a door.
 */
export interface NightGate extends MapGateBase {
  readonly night: true;
  readonly bossId?: undefined;
  readonly fieldMove?: undefined;
  readonly obstacle?: undefined;
  readonly cloud?: undefined;
}

/**
 * A door the portal's cloud holds (`valeCloud.ts`): shut while the cloud is
 * over the place behind it and open for good once a mission home has lifted
 * it. Its key turns the other way from every other door's: it is in the list
 * of doors while the cloud is *over* it (`RunPlan.clouded`), so a list that
 * names no cloud - a test, a tool, the map as it was before the cloud - leaves
 * it open. `isGateOpen` is the one place that knows.
 */
export interface CloudGate extends MapGateBase {
  /** The cloud's key (`VALE_CLOUD_STEPS`), shared by every door of one step. */
  readonly cloud: string;
  readonly bossId?: undefined;
  readonly fieldMove?: undefined;
  readonly obstacle?: undefined;
  readonly night?: undefined;
}

export type MapGate = BossGate | FieldMoveGate | NightGate | CloudGate;

/** The key every night door shares: in the opened list exactly while the raid is a night raid. */
export const NIGHT_KEY = 'night';

/**
 * What a night track says to a player who presses at it by daylight: why there
 * is no way through, and when there is one.
 */
export const NIGHT_TRACK_LINES: readonly string[] = [
  'Fog hangs in the trees here, and the track is lost in it.',
  'Whatever way there is through the wood shows only after dark.',
];

/** The keys the hour turns: the night's on a night raid, none by day. */
export function nightDoors(night: boolean | undefined): readonly string[] {
  return night === true ? [NIGHT_KEY] : [];
}

/**
 * What has to have been done for this door to stand open, as one string: the
 * boss's id, or the gate's own. Everything that asks whether a door is open
 * asks it of one flat list of these, so a save's beaten bosses and its opened
 * field gates are the same kind of fact by the time a map is built.
 */
export function gateKey(gate: MapGate): string {
  return gate.bossId ?? gate.cloud ?? (gate.night === true ? NIGHT_KEY : gate.id);
}

/** The cloud door on this tile, if one of these gates is one there. */
export function cloudGateAt(gates: readonly MapGate[], tile: GridPosition): CloudGate | undefined {
  return gates
    .filter((gate): gate is CloudGate => gate.cloud !== undefined)
    .find((gate) => gate.tiles.some((own) => own.x === tile.x && own.y === tile.y));
}

/**
 * What the cloud says to a player who walks into it: nothing, in words a sign
 * would use. It gives, and it is cloud.
 */
export const CLOUD_DOOR_LINES: readonly string[] = [
  "The portal's cloud lies over the road, thick as wool.",
  'Nothing of the vale shows through it. Not yet.',
];

/** The night door on this tile, if one of these gates is one there. */
export function nightGateAt(gates: readonly MapGate[], tile: GridPosition): NightGate | undefined {
  return gates
    .filter((gate): gate is NightGate => gate.night === true)
    .find((gate) => gate.tiles.some((own) => own.x === tile.x && own.y === tile.y));
}

/** The field-move door on these tiles, if one of them is a tile of one. */
export function fieldMoveGateAt(
  gates: readonly MapGate[],
  tile: GridPosition,
): FieldMoveGate | undefined {
  return gates
    .filter((gate): gate is FieldMoveGate => gate.fieldMove !== undefined)
    .find((gate) => gate.tiles.some((own) => own.x === tile.x && own.y === tile.y));
}

export const WORLD_GATES: readonly MapGate[] = [
  {
    // The proving ground for the mechanic: one fence panel across the spur off
    // Route 1's east road, with the Overlook loop, its landing and its own exit
    // behind it.
    id: 'route-1-overlook-gate',
    mapId: 'route-1',
    bossId: 'overlook-warden',
    label: 'OVERLOOK GATE',
    tiles: [{ x: 26, y: 7 }],
    closed: { material: 'fence' },
    open: { material: 'grass' },
  },
  {
    // Wren's second door, as every boss on the Floodplain has one: the Overlook
    // stands on a bank above Oak's field station, and the way down it is choked
    // with rock until the warden gives the place up. The way in is the long
    // walk up the east road to the gate; the way back lands in the station
    // yard, a few steps from the relay exit.
    id: 'route-1-overlook-steps',
    mapId: 'route-1',
    bossId: 'overlook-warden',
    label: 'OVERLOOK STEPS',
    tiles: [{ x: 29, y: 8 }, { x: 29, y: 9 }],
    closed: { material: 'cliff' },
    open: { material: 'grass' },
  },
  {
    // The second door on Route 1, and the only one no fight opens. The mouth of
    // a ride into a hollow in the wood above the orchard, grown shut: what is
    // behind it is the hollow and nothing else, so a Cut here shortens no walk
    // the map already had and what it buys is twenty-five tiles nobody has
    // stood on. A dead stool either side of the mouth in both states, as the
    // forest's own Cut door has, because a hedge tile in a lattice of broadleaf
    // is the same green as the wall it is in and a door nobody can see is a
    // wall.
    id: 'route-1-thorn-gate',
    mapId: 'route-1',
    fieldMove: 'cut',
    label: 'THORN GATE',
    tiles: [{ x: 51, y: 9 }],
    closed: {
      material: 'hedge',
      props: [{ name: 'deadStump', x: 50, y: 9 }, { name: 'deadStump', x: 52, y: 9 }],
    },
    open: {
      material: 'grass',
      props: [{ name: 'deadStump', x: 50, y: 9 }, { name: 'deadStump', x: 52, y: 9 }],
    },
  },

  // -- Pallet Town -----------------------------------------------------------
  // The far bank of the millpond is a towpath with an end at each end: the head
  // of it, off the pond lane a dozen steps from the square, and the foot of it,
  // on the sluice apron the east ford lands on. Shut at both, it is the one part
  // of the town nobody walks - and the Mill Stair, the only way out that never
  // crosses the leat, is on it. Miller Vance holds the head, standing on the
  // lane in front of it; beating him opens the foot as well, and the town turns
  // out to be a ring: square to South Gate without crossing the water once.
  {
    id: 'pallet-towpath-gate',
    mapId: 'pallet-town',
    bossId: 'pallet-mill-keeper',
    label: 'TOWPATH GATE',
    tiles: [{ x: 27, y: 13 }, { x: 28, y: 13 }],
    closed: { material: 'fence' },
    open: { material: 'earth' },
  },
  {
    id: 'pallet-towpath-steps',
    mapId: 'pallet-town',
    bossId: 'pallet-mill-keeper',
    label: 'TOWPATH STEPS',
    // Rock off the race wall, choking the last two rows of the towpath above
    // the sluice apron - the same door the Overlook's steps are, and for the
    // same reason: what is behind it is ground the player already stood on.
    tiles: [{ x: 26, y: 28 }, { x: 27, y: 28 }],
    closed: { material: 'cliff' },
    open: { material: 'earth' },
  },

  // The headland is a place of its own: one neck onto it from the old fields,
  // and a flight of steps cut down its west face onto the hard. Salter Cobb
  // keeps the neck, standing on it; beating her opens the steps as well, and
  // the whole south turns out to be a ring - the Gate Lane down through the
  // meadows, the marsh, the strand, the hard, the headland, the old fields and
  // the drove back up to the sluice apron, without going through the town once.
  {
    id: 'pallet-cobb-gate',
    mapId: 'pallet-town',
    bossId: 'pallet-salt-keeper',
    label: 'COBB GATE',
    tiles: [{ x: 54, y: 67 }, { x: 55, y: 67 }],
    closed: { material: 'fence' },
    open: { material: 'earth' },
  },
  {
    id: 'pallet-cobb-steps',
    mapId: 'pallet-town',
    bossId: 'pallet-salt-keeper',
    label: 'COBB STEPS',
    // Cut down the headland's west face onto the stone of the hard - ground a
    // player coming the long way round has already walked.
    tiles: [{ x: 44, y: 72 }, { x: 45, y: 72 }],
    closed: { material: 'cliff' },
    open: { material: 'turf' },
  },

  // -- Viridian Forest -------------------------------------------------------
  // The rock the fire tower is built against runs east along the top of the
  // wood to the head of the Tower Steps. The way up is the nub at the tower's
  // foot, which until now went nowhere; the way down is the rake of steps into
  // the stair clearing. Lookout Pell holds the ridge, and beating him is the
  // forest turning out to be a fifth as wide as it walks: light the tower and
  // the exit it opens is a dozen steps along the top rather than the long way
  // round the whole map.
  {
    id: 'forest-ridge-gate',
    mapId: 'viridian-forest',
    bossId: 'forest-ridge-keeper',
    label: 'RIDGE GATE',
    tiles: [{ x: 19, y: 4 }],
    closed: { material: 'fence' },
    open: { material: 'grass' },
  },
  {
    id: 'forest-ridge-stair',
    mapId: 'viridian-forest',
    bossId: 'forest-ridge-keeper',
    label: 'RIDGE STAIR',
    tiles: [{ x: 25, y: 6 }, { x: 25, y: 7 }],
    closed: { material: 'cliff' },
    open: { material: 'grass' },
  },

  {
    // The mouth of an old ride off the trail under DEEP STAND, grown shut.
    // Nothing is behind it but the coppice it leads to, which is the point: a
    // cut here buys four steps at most (the wood is two-connected throughout),
    // so what it is worth is the twelve tiles of clearing nobody has walked.
    //
    // A stool either side of the mouth, in **both** states, and the growth
    // between them is the door. The same answer the Orchard Ford needed and for
    // the same reason: this wood is drawn as a lattice of bushes, so a hedge
    // tile in it is the same green as the wall it is in, and a door nobody can
    // see is a wall. Two brown stumps are the one thing on that row that is an
    // object - the mark a coppicer leaves - and after the cut they are what the
    // gap is still between.
    id: 'forest-coppice-ride',
    mapId: 'viridian-forest',
    fieldMove: 'cut',
    label: 'COPPICE RIDE',
    tiles: [{ x: 15, y: 27 }],
    closed: {
      material: 'hedge',
      props: [{ name: 'stump', x: 14, y: 27 }, { name: 'stump', x: 16, y: 27 }],
    },
    open: {
      material: 'grass',
      props: [{ name: 'stump', x: 14, y: 27 }, { name: 'stump', x: 16, y: 27 }],
    },
  },

  {
    // The quarry mouth, and the only way in from the wood. Quarryman Mott
    // stands in the lane above it - which a boss may, because a beaten one is
    // never rebuilt and the tile comes back for good.
    id: 'forest-quarry-gate',
    mapId: 'viridian-forest',
    bossId: 'forest-quarry-keeper',
    label: 'QUARRY GATE',
    tiles: [{ x: 37, y: 51 }],
    closed: { material: 'fence' },
    open: { material: 'gravel' },
  },
  {
    // His second door, and the same shape every boss in this game holds: the
    // stair cut out of the floor at the back of the working, coming out on
    // Beech Flat - which is a dozen steps from the road out, where the way in
    // by the gate is thirty-eight from the sawpit. Beaten, the quarry stops
    // being a pocket you have to come back out of and becomes the short way
    // from the south of the wood to the SOUTH GATE.
    id: 'forest-quarry-stair',
    mapId: 'viridian-forest',
    bossId: 'forest-quarry-keeper',
    label: 'QUARRY STAIR',
    tiles: [{ x: 38, y: 64 }],
    closed: { material: 'cliff' },
    open: { material: 'gravel' },
  },

  // -- Floodplain Relay ------------------------------------------------------
  // Three bosses, two doors each. The first of each pair is the door in front
  // of the player; the second is somewhere they have already stood, and opens
  // onto it, so the way back from a won district is always shorter than the
  // way in was - and one of them is the map turning out to be a ring.
  {
    // The towered bridge off Market Isle. Its deck is a landmark laid over the
    // river, and a landmark is the last word on its own tiles, so a fence drawn
    // under it would look shut and walk open: what shuts this door is the
    // barricade standing on the deck, which is also the only way to see it.
    id: 'floodplain-toll-bridge',
    mapId: 'floodplain-relay',
    bossId: 'floodplain-toll-keeper',
    label: 'TOLL BRIDGE',
    tiles: [
      { x: 32, y: 30 }, { x: 33, y: 30 }, { x: 34, y: 30 },
      { x: 32, y: 31 }, { x: 33, y: 31 }, { x: 34, y: 31 },
    ],
    closed: {
      material: 'fence',
      props: [
        { name: 'cratePair', x: 32, y: 30 },
        { name: 'barrel', x: 34, y: 30 },
      ],
    },
    open: { material: 'stone' },
  },
  {
    id: 'floodplain-orchard-ford',
    mapId: 'floodplain-relay',
    bossId: 'floodplain-toll-keeper',
    label: 'ORCHARD FORD',
    tiles: [{ x: 38, y: 37 }, { x: 39, y: 37 }, { x: 40, y: 37 }],
    // Shut, a ford is deep water, and deep water with nothing in it is just
    // river: a stranger touring the map read this door's caption as the
    // fountain's. So the chain Briggs keeps across it hangs from a post at each
    // end while it is shut, and goes with him.
    closed: {
      material: 'water',
      props: [
        { name: 'mooringPost', x: 38, y: 36 },
        { name: 'mooringPost', x: 40, y: 36 },
      ],
    },
    open: { material: 'ford' },
  },
  {
    // The arch of the gatehouse. Its passage is drawn over whoever is under it
    // and blocks nothing, so here the material is the door: bars in the arch.
    id: 'floodplain-sluice-gate',
    mapId: 'floodplain-relay',
    bossId: 'floodplain-sluice-keeper',
    label: 'SLUICE GATE',
    tiles: [{ x: 46, y: 20 }, { x: 47, y: 20 }, { x: 48, y: 20 }],
    closed: { material: 'fence' },
    open: { material: 'stone' },
  },
  {
    // The drowned causeway. Deep while the sluice is held shut; once it is let
    // go the river drops and the stones are out of the water - the quay's own
    // paving, running straight across to the keep. It was a ford at first, and
    // in the game a ford is a small pool with a bank all round it: the reveal
    // read as a pond appearing rather than as a way across.
    id: 'floodplain-relay-causeway',
    mapId: 'floodplain-relay',
    bossId: 'floodplain-sluice-keeper',
    label: 'RELAY CAUSEWAY',
    tiles: [
      { x: 40, y: 7 }, { x: 41, y: 7 }, { x: 42, y: 7 },
      { x: 40, y: 8 }, { x: 41, y: 8 }, { x: 42, y: 8 },
    ],
    closed: { material: 'water' },
    open: { material: 'stone' },
  },
  {
    // The one door on this map that no fight opens. The bar under Market Isle's
    // south treeline can be seen from Old Town's reeds on a fresh save's first
    // raid and there is no way to it on foot at all - two rows of deep water in
    // front of it, and the unfelled wood at its back. Swum once, the shoal is a
    // crossing the player knows, and the map draws the shallow it shelves on.
    //
    // Deep water shut and a ford open is the same pair the Relay Causeway
    // uses, and for the same reason: shut, a ford reads as somewhere you could
    // already wade, and open, plain water would look like a door that had not
    // moved.
    id: 'floodplain-shoal-crossing',
    mapId: 'floodplain-relay',
    fieldMove: 'surf',
    label: 'SHOAL CROSSING',
    tiles: [
      { x: 25, y: 45 }, { x: 26, y: 45 },
      { x: 25, y: 46 }, { x: 26, y: 46 },
    ],
    closed: { material: 'water' },
    open: { material: 'ford' },
  },
  {
    // The self-acting incline down the quarry face. Shut it is bare rock, and
    // the whole of the workings below - the floor, the pit, the level through
    // the hill - is a place a player can stand on the bench and look into.
    id: 'floodplain-quarry-incline',
    mapId: 'floodplain-relay',
    bossId: 'floodplain-quarry-foreman',
    label: 'INCLINE HEAD',
    tiles: [{ x: 64, y: 12 }, { x: 65, y: 12 }],
    closed: { material: 'cliff' },
    open: { material: 'gravel' },
  },
  {
    // The foreman's second door, and the reason the quarry is not a spur: the
    // level driven through the hillside comes out on Hollow Beck, which is the
    // mill's own water and a road the player walked to get here.
    id: 'floodplain-quarry-adit',
    mapId: 'floodplain-relay',
    bossId: 'floodplain-quarry-foreman',
    label: 'THE ADIT',
    tiles: [{ x: 88, y: 23 }, { x: 89, y: 23 }],
    closed: { material: 'cliff' },
    open: { material: 'stone' },
  },
  {
    // The stile onto the crest of the sea wall. The crest is the only dry road
    // along the bottom of the map and the only way down onto the sands, so one
    // panel of fence holds the breach, the muds and the whole south shore.
    id: 'floodplain-wall-stile',
    mapId: 'floodplain-relay',
    bossId: 'floodplain-sea-wall-keeper',
    label: 'WALL STILE',
    tiles: [{ x: 98, y: 109 }, { x: 98, y: 110 }],
    closed: { material: 'fence' },
    open: { material: 'earth' },
  },
  {
    // And the banksman's second door, at the other end of the sands: the hard
    // cut through the wharf's quay wall. Beaten, the walk from the breach back
    // to the Staithe is along the bottom of the map at low water, and the
    // Staithe is ground a fresh save already knows. Called the WHARF HARD and
    // not the ferry hard because Pallet Town's valley has a FERRY HARD of its
    // own, and two things with one name in one game is a thing a player
    // notices before a reviewer does.
    id: 'floodplain-wharf-hard',
    mapId: 'floodplain-relay',
    bossId: 'floodplain-sea-wall-keeper',
    label: 'WHARF HARD',
    tiles: [{ x: 24, y: 111 }, { x: 25, y: 111 }],
    closed: { material: 'cliff' },
    open: { material: 'sand' },
  },
  {
    // The second CUT door in the game, and the same shape as the first: one
    // bed at the corner of the withy grounds whose ride grew over, with the
    // cutter's store still standing in it. A dead end on purpose - a field
    // move on this map opens ground, never a short cut.
    id: 'floodplain-osier-ride',
    mapId: 'floodplain-relay',
    fieldMove: 'cut',
    label: 'OSIER RIDE',
    tiles: [{ x: 90, y: 88 }],
    closed: {
      material: 'hedge',
      props: [{ name: 'stump', x: 90, y: 87 }, { name: 'stump', x: 90, y: 89 }],
    },
    open: {
      material: 'ford',
      props: [{ name: 'stump', x: 90, y: 87 }, { name: 'stump', x: 90, y: 89 }],
    },
  },
  {
    id: 'floodplain-vault-fence',
    mapId: 'floodplain-relay',
    bossId: 'floodplain-orchard-warden',
    label: 'ORCHARD FENCE',
    tiles: [{ x: 53, y: 45 }, { x: 54, y: 45 }],
    closed: { material: 'fence' },
    open: { material: 'earth' },
  },
  {
    id: 'floodplain-vault-causeway',
    mapId: 'floodplain-relay',
    bossId: 'floodplain-orchard-warden',
    label: 'VAULT CAUSEWAY',
    tiles: [{ x: 31, y: 54 }, { x: 31, y: 55 }],
    closed: { material: 'fence' },
    open: { material: 'stone' },
  },

  // -- Viridian City ---------------------------------------------------------
  // The Pokemon League's forecourt is fenced all round, and Gatekeeper Ross
  // holds both ways into it. The front is the fence at the head of the League
  // road, where he stands; the side is the gate onto the high path along the
  // top of Route 2, which a fresh save walks up to and looks through. Beaten,
  // he opens both, and the north of the map turns out to be a ring: town, the
  // League road, the forecourt, the high path, the Forest road, town.
  {
    id: 'viridian-league-fence',
    mapId: 'viridian-city',
    bossId: 'viridian-league-gatekeeper',
    label: 'LEAGUE FENCE',
    tiles: [{ x: 8, y: 14 }, { x: 9, y: 14 }],
    closed: { material: 'fence' },
    open: { material: 'paving' },
  },
  {
    id: 'viridian-high-gate',
    mapId: 'viridian-city',
    bossId: 'viridian-league-gatekeeper',
    label: 'HIGH GATE',
    tiles: [{ x: 21, y: 9 }, { x: 21, y: 10 }],
    closed: { material: 'fence' },
    open: { material: 'paving' },
  },
  {
    // FireRed's own Cut door: the small tree standing in a gap of a fence. The
    // trade house garden is behind it and nothing else is, so a Cut here buys a
    // place rather than a short cut (`fieldMoves.test.ts`).
    id: 'viridian-trade-tree',
    mapId: 'viridian-city',
    fieldMove: 'cut',
    label: 'TRADE HOUSE TREE',
    obstacle: SMALL_TREE_OBSTACLE,
    tiles: [{ x: 57, y: 13 }],
    closed: { material: 'grass', props: [{ name: 'cutTree', x: 57, y: 13 }] },
    open: { material: 'grass' },
  },
];

/**
 * The two lists a save keeps about doors, which every caller reads as one.
 *
 * Structural rather than `RaidProgress` so `gates.ts` stays at the bottom of
 * the import graph; `SaveManager`'s record satisfies it, and so does a run
 * plan's own copy of both lists.
 */
export interface OpenedDoorRecord {
  readonly defeatedBosses: readonly string[];
  readonly openedGates?: readonly string[];
}

/**
 * Every door this save has opened, as one flat list of gate keys.
 *
 * A beaten boss and a cut tree are the same fact by the time a map is built -
 * see `gateKey` - so this is what goes into `getWorldMap`, `isGateOpen` and
 * `gateStateKey`, and no caller downstream of it has to carry two lists.
 */
export function openedDoors(record: OpenedDoorRecord): readonly string[] {
  return [...record.defeatedBosses, ...(record.openedGates ?? [])];
}

/** A map's doors: the authored ones, or the Cut trees and Surf water a map file places. */
export function gatesForMap(mapId: WorldMapId): readonly MapGate[] {
  return [
    ...WORLD_GATES.filter((gate) => gate.mapId === mapId),
    ...(fileMap(mapId)?.gates ?? []),
  ];
}

/**
 * Whether this door stands open for a player who has done these things.
 *
 * `opened` is one flat list of gate keys - beaten boss ids and the ids of field
 * gates already worked open - because by the time a map is built the two are
 * the same fact. `openedDoors()` in `SaveManager` is what puts a save's two
 * lists together; nothing here needs to know which half a key came from.
 */
export function isGateOpen(gate: MapGate, opened: readonly string[]): boolean {
  // A cloud's key names the cloud still over the door, so its door is open
  // when the key is missing (`CloudGate`).
  return opened.includes(gateKey(gate)) !== (gate.cloud !== undefined);
}

/** Whether a door stands open when nothing is named: only the cloud's do. */
function openByDefault(gate: MapGate): boolean {
  return gate.cloud !== undefined;
}

/**
 * Writes every gate onto a sketch in the state the player has earned. Done on
 * the sketch rather than on finished layers because a material is drawn from
 * what stands beside it: the autotiler gives a fence its end posts and a lane
 * its edges from the eight neighbours, so taking a panel out afterwards would
 * leave the run either side of it drawn as though it were still there.
 */
export function applyGates(
  sketch: MapSketch,
  gates: readonly MapGate[],
  opened: readonly string[],
): MapSketch {
  for (const gate of gates) {
    const appearance = isGateOpen(gate, opened) ? gate.open : gate.closed;
    for (const tile of gate.tiles) {
      sketch.raw(tile.x, tile.y, MATERIAL_CHARS[appearance.material]);
    }
    for (const prop of appearance.props ?? []) {
      sketch.plant(prop.x, prop.y, prop.name);
    }
  }
  return sketch;
}

/**
 * A built map's walls as they stand once this keeper is beaten, read off the
 * walls already built rather than building the map again.
 *
 * A keeper's win changes what is solid on their own gate tiles and nowhere
 * else, and every gate tile is ground once open (`gates.test.ts` holds every
 * door on the game's maps to both, and a map file's keeper door is sandbags on
 * its own ground, so the same by construction). So the map built with the
 * keeper beaten is this one with those tiles walkable. Building Greystone Vale
 * again to ask cost the standing board two and a half seconds a keeper on a
 * phone at a quarter of a laptop's speed, and threw away the build of the
 * vale everything else was using (the phone hunt, 9 Dec 2026).
 */
export function wallsWithKeeperBeaten(
  collision: readonly (readonly boolean[])[],
  gates: readonly MapGate[],
  bossId: string,
): boolean[][] {
  const walls = collision.map((row) => [...row]);
  for (const gate of gates) {
    if (gate.bossId !== bossId) {
      continue;
    }
    for (const tile of gate.tiles) {
      if (walls[tile.y]?.[tile.x] !== undefined) {
        walls[tile.y][tile.x] = false;
      }
    }
  }
  return walls;
}

/**
 * Which of a map's gates are open, as one string. Two sets of opened doors that
 * leave the same gates open are the same map, so this - and not the key list -
 * is what a built map is remembered under.
 */
export function gateStateKey(gates: readonly MapGate[], opened: readonly string[]): string {
  // The doors not as they stand when nothing is named, so the map with every
  // door as it stands then is still the empty key, and built once.
  return gates
    .filter((gate) => isGateOpen(gate, opened) !== openByDefault(gate))
    .map((gate) => gate.id)
    .sort()
    .join('+');
}

/**
 * Every boss that holds a gate on these gates' map, once each, in authored
 * order. Bosses only: this is what the standing board draws a sealed contract
 * from and what a tool means by "open this map up", and a field-move door has
 * no keeper to name.
 */
export function gateBossIds(gates: readonly MapGate[]): readonly string[] {
  return [...new Set(gates.flatMap((gate) => (gate.bossId === undefined ? [] : [gate.bossId])))];
}

/** Every key that opens something on this map, once each, in authored order. */
export function gateKeys(gates: readonly MapGate[]): readonly string[] {
  return [...new Set(gates.map(gateKey))];
}

/**
 * The keys that stand every door open: every key but the portal's cloud's,
 * which shuts its door when it is named (`CloudGate`).
 */
export function everyDoorOpen(gates: readonly MapGate[]): readonly string[] {
  return gateKeys(gates.filter((gate) => gate.cloud === undefined));
}

/**
 * The gate states a map is tested in: every door shut, each key turned alone,
 * and every door open. A map with no gates has the one state it always had.
 *
 * A field-move door is a state here exactly as a boss is, which is the whole
 * reason the two are one type: every rule a map is held to is asked again with
 * the wood cut and the reach swum, and again with neither.
 *
 * A keeper whose doors stand inside a gym's quarter (`valeQuarters.ts`,
 * `keepersInside`) is not asked alone: with the gym's doors shut nobody can
 * walk to his, so his opening changes nothing a raid can reach, and the state
 * that matters - his doors and the gym's both open - is the every-door-open
 * one. That is what keeps a map's count of states level as gyms are added in
 * front of keepers who were already there (the vale's sweeps ask every state
 * across eight files, `mapStructure.testkit.ts`).
 *
 * And a gym later in the order is asked with the gyms before it open too:
 * Koga will not fight a save without Misty's badge (`challengedAfter`), so his
 * doors open without hers is a state no save is ever in, and asking it would be
 * a whole sweep spent on nothing.
 *
 * The portal's cloud (`valeCloud.ts`) adds a state for each step of it still
 * over the vale and no more: MILLBROOK alone, and MILLBROOK with THE CROSSING.
 * Every other state is asked with the cloud gone, which is the only way a
 * save ever meets a gym's door or a night track.
 */
export function gateStatesToVerify(gates: readonly MapGate[]): readonly (readonly string[])[] {
  // The cloud's doors are asked as the cloud lifts, in front of every other
  // state: with them all named the map is MILLBROOK alone, and the states
  // after it are the vale as every save past its second mission plays it.
  const clouds = gateKeys(gates.filter((gate) => gate.cloud !== undefined));
  const keys = gateKeys(gates.filter((gate) => gate.cloud === undefined));
  return [...cloudStates(clouds), ...keyStatesToVerify(keys)];
}

/** The states the doors other than the cloud's are asked in (`gateStatesToVerify`). */
function keyStatesToVerify(keys: readonly string[]): readonly (readonly string[])[] {
  if (keys.length === 0) {
    return [[]];
  }
  const behindAGym = (key: string): boolean => {
    const gym = gymInFrontOf(key);
    return gym !== undefined && keys.includes(gym);
  };
  const withGymsBefore = (key: string): readonly string[] => [
    ...gymsBefore(key).filter((gym) => keys.includes(gym)),
    key,
  ];
  const states: (readonly string[])[] = [[], ...keys.filter((key) => !behindAGym(key)).map(withGymsBefore)];
  if (keys.length > 1) {
    states.push(keys);
  }
  return states;
}

/**
 * What the map says over a gate. A shut door says what would open it, because
 * that is the whole instruction - a keeper's name, or the move it wants; an
 * open one says so, because a door the player opened three raids ago is
 * otherwise one more gap in a fence.
 */
export function gateCaption(gate: MapGate, open: boolean, bossName: string | undefined): string {
  if (open) {
    return `${gate.label}\nOPEN`;
  }
  if (gate.fieldMove) {
    return `${gate.label}\n${FIELD_MOVES[gate.fieldMove].doorNote}`;
  }
  return `${gate.label}\n${heldNote(gate.bossId, bossName)}`;
}

/**
 * What a shut keeper's door says it wants: a gym's door the badge that opens it,
 * as FireRed's Route 23 gates ask for one, and any other keeper's door the
 * keeper who holds it.
 */
function heldNote(bossId: string | undefined, bossName: string | undefined): string {
  const badge = bossId === undefined ? undefined : quarterHeldBy(bossId)?.gym?.badge;
  if (badge) {
    return badge;
  }
  return bossName ? `HELD BY ${bossName}` : 'SHUT';
}

/**
 * The doors of a map, keeper by keeper, in authored order - which is front door
 * first. A keeper with one door is a group of one.
 */
export function gatesByKeeper(gates: readonly MapGate[]): readonly (readonly MapGate[])[] {
  return gateKeys(gates).map((key) => gates.filter((gate) => gateKey(gate) === key));
}

/**
 * Several doors named in one breath. Doors that share their first words say
 * them once - OVERLOOK GATE + STEPS - and doors that share none take a line
 * each, because a caption is read at a glance and TOLL BRIDGE + ORCHARD FORD on
 * one line is wider than the ground either door has beside it.
 */
export function jointGateLabel(gates: readonly MapGate[]): string {
  const [first, ...rest] = gates.map((gate) => gate.label.split(' '));
  if (!first) {
    return '';
  }
  let shared = 0;
  while (
    shared < first.length - 1 &&
    rest.every((words) => shared < words.length - 1 && words[shared] === first[shared])
  ) {
    shared += 1;
  }
  const names = [first.join(' '), ...rest.map((words) => words.slice(shared).join(' '))];
  return names.join(shared > 0 ? ' + ' : ' +\n');
}

/**
 * What the map says when two or more of one keeper's doors are on screen at
 * once: one caption naming them all, in place of each door's own. One boss per
 * gate and one fight for all of that boss's gates, so they are always in the
 * same state.
 */
export function jointGateCaption(
  gates: readonly MapGate[],
  open: boolean,
  bossName: string | undefined,
): string {
  const label = jointGateLabel(gates);
  if (open) {
    return `${label}\nOPEN`;
  }
  return `${label}\n${heldNote(gates[0]?.bossId, bossName)}`;
}

/** The line spoken once, on the return from the fight that opened these gates. */
export function gatesOpenedLines(opened: readonly MapGate[]): readonly string[] {
  if (opened.length === 0) {
    return [];
  }
  const names = opened.map((gate) => gate.label);
  const listed =
    names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return [
    `${listed} ${names.length === 1 ? 'is' : 'are'} open - and ${names.length === 1 ? 'stays' : 'stay'} open on every raid from now on.`,
  ];
}
