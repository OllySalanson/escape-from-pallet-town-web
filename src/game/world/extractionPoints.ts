import { ITEMS, type SupplyItemId } from '../items';
import type { GridPosition } from '../movement/gridMovement';
import type { WorldMapId } from '../worldMap';
import { builtInFileMaps, fileMap, playerMaps } from './playerMaps';

// Outer exits invite committed routes without making players wait out the opening.
export const EXTRACTION_UNLOCK_DELAY_MS = 25_000;

export type ExtractionRequirement =
  | { readonly kind: 'always' }
  | { readonly kind: 'elapsed'; readonly unlockAtMs: number }
  | {
      readonly kind: 'poi-activated';
      readonly poiId: string;
      /** Named on the marker so a sealed exit says what opens it. */
      readonly poiLabel: string;
    }
  /**
   * Behind rubble a Pickaxe digs out, for this raid only - a map maker's exit
   * (`MapFileOpens`). Until it is dug the rubble is a wall (`WorldScene.isBlocked`).
   */
  | { readonly kind: 'dug' }
  /**
   * Behind a gate only its own key opens, for this raid only: the Tarkov key
   * exit. A Lockpick will not turn it - most locks open with one, an exit with
   * a key of its own does not - and like rubble it is a wall until it is
   * opened (`WorldScene.isBlocked`), so it can never be stood on and waited at.
   */
  | { readonly kind: 'key'; readonly keyId: SupplyItemId };

export interface ExtractionPoint {
  readonly mapId: WorldMapId;
  readonly position: GridPosition;
  readonly label: string;
  readonly unlockAtMs: number;
  /**
   * A visible condition for this route. unlockAtMs remains for backwards
   * compatible generated exits and is mirrored by elapsed requirements.
   */
  readonly requirement?: ExtractionRequirement;
}

export function isExtractionAvailable(
  point: ExtractionPoint,
  elapsedMs: number,
  activatedPoiIds: ReadonlySet<string>,
  /** The labels of the barred exits opened this raid: dug out, or unlocked. */
  openedExitLabels: ReadonlySet<string> = new Set(),
): boolean {
  const requirement =
    point.requirement ??
    (point.unlockAtMs === 0
      ? { kind: 'always' as const }
      : { kind: 'elapsed' as const, unlockAtMs: point.unlockAtMs });
  switch (requirement.kind) {
    case 'always':
      return true;
    case 'elapsed':
      return elapsedMs >= requirement.unlockAtMs;
    case 'poi-activated':
      return activatedPoiIds.has(requirement.poiId);
    case 'dug':
    case 'key':
      return openedExitLabels.has(point.label);
  }
}

/** Whether this exit is one a Pickaxe digs out. */
export function isDugExit(point: ExtractionPoint): boolean {
  return point.requirement?.kind === 'dug';
}

/**
 * The item that opens a barred exit - the Pickaxe for rubble, its own key for a
 * locked gate - or undefined for an exit anybody can use without bringing
 * anything. A barred exit is a wall until a raid carrying that item opens it,
 * so nothing that promises a way out (a contract's required exit, the reach of
 * a drop-in, the hunter's lane) may count one.
 */
export function itemThatOpens(point: ExtractionPoint): SupplyItemId | undefined {
  const requirement = point.requirement;
  if (requirement?.kind === 'dug') {
    return 'pickaxe';
  }
  return requirement?.kind === 'key' ? requirement.keyId : undefined;
}

/** Whether this exit needs something carried to open it: rubble or a locked gate. */
export function isBarredExit(point: ExtractionPoint): boolean {
  return itemThatOpens(point) !== undefined;
}

/** A key's name as a caption writes it: `WEIR KEY`. */
function keyCaptionName(keyId: SupplyItemId): string {
  return ITEMS[keyId].displayName.toUpperCase();
}

export function extractionRequirementText(point: ExtractionPoint, elapsedMs: number): string {
  const requirement =
    point.requirement ??
    (point.unlockAtMs === 0
      ? { kind: 'always' as const }
      : { kind: 'elapsed' as const, unlockAtMs: point.unlockAtMs });
  if (requirement.kind === 'always') {
    return 'OPEN';
  }
  if (requirement.kind === 'poi-activated') {
    return `ACTIVATE ${requirement.poiLabel}`;
  }
  if (requirement.kind === 'dug') {
    return 'NEEDS A PICKAXE';
  }
  if (requirement.kind === 'key') {
    return `NEEDS THE ${keyCaptionName(requirement.keyId)}`;
  }
  const seconds = Math.max(0, Math.ceil((requirement.unlockAtMs - elapsedMs) / 1_000));
  return seconds === 0 ? 'OPEN' : `OPENS IN ${seconds}s`;
}

/**
 * What the map says over an exit: its name, then whether it can be left by.
 *
 * Every exit used to be captioned `EXTRACT OPEN`, so six authored names - Mill
 * Race, Signal Fire, Vault Culvert - were good names nobody playing ever read. A
 * stranger asked to draw the Floodplain from memory placed all six exits and
 * could name two, both from text elsewhere. A map lives in people's heads as the
 * names of its ways out, so the name goes first, the way a gate's does.
 */
export function extractionCaption(point: ExtractionPoint, isOpen: boolean, elapsedMs: number, waitsFor?: string): string {
  // A ride held for a guided mission's thing (`WorldScene.missionRideHeld`) says what it waits for.
  if (!isOpen && waitsFor !== undefined) {
    return `${point.label}\nAFTER THE ${waitsFor.toUpperCase()}`;
  }
  // An exit a landmark has to open says so on a line of its own. On one line it
  // was `EXTRACT ACTIVATE RANGER STATION` - two verbs in a row, and a caption
  // twelve tiles wide lying across the ground it was meant to be beside.
  //
  // `WORK` rather than the sentence's `ACTIVATE`, because it is the word the
  // rest of the game uses for a landmark and it is four characters shorter:
  // `ACTIVATE OAK'S FIELD STATION` made a 171px window, which is more than
  // half the base stage, and on Route 1's station apron there was nowhere on
  // the screen it fitted - so the one exit a player standing beside it most
  // needed named went undrawn. Every line here is held to a caption's width in
  // `extractionPoints.test.ts`.
  if (!isOpen && point.requirement?.kind === 'poi-activated') {
    return `${point.label}\nEXTRACT SEALED\nWORK ${point.requirement.poiLabel}`;
  }
  // Rubble is a wall until it is dug, so it says what it is before what it is for.
  if (!isOpen && point.requirement?.kind === 'dug') {
    return `${point.label}\nUNDER RUBBLE\nNEEDS A PICKAXE`;
  }
  // A locked gate is a wall too, and says whose key turns it - on two lines,
  // not three: seated in a fence beside a yard, a third line was the one that
  // left it nowhere to sit, and in the game it went undrawn.
  if (!isOpen && point.requirement?.kind === 'key') {
    return `${point.label}\nLOCKED: ${keyCaptionName(point.requirement.keyId)}`;
  }
  return `${point.label}\nEXTRACT ${isOpen ? 'OPEN' : extractionRequirementText(point, elapsedMs)}`;
}

export const EXTRACTION_POINTS: readonly ExtractionPoint[] = [
  {
    mapId: 'pallet-town',
    position: { x: 15, y: 42 },
    label: 'SOUTH GATE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    mapId: 'pallet-town',
    position: { x: 29, y: 21 },
    label: 'MILL STAIR',
    unlockAtMs: EXTRACTION_UNLOCK_DELAY_MS,
  },
  {
    mapId: 'pallet-town',
    position: { x: 5, y: 37 },
    label: 'WEST CULVERT',
    unlockAtMs: 0,
    requirement: { kind: 'poi-activated', poiId: 'pallet-sluice-wheel', poiLabel: 'SLUICE WHEEL' },
  },
  {
    // The stone road out of the east hills, in a nook off the quarry floor.
    // Always open, because a raid that drops into the quarry is the whole
    // valley from every other way home.
    mapId: 'pallet-town',
    position: { x: 62, y: 15 },
    label: 'QUARRY TRACK',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    // The pier head off the hard. It is a boat, so it is not there yet: the
    // one timed exit in the south, and the nearest way home from the shore.
    mapId: 'pallet-town',
    position: { x: 35, y: 75 },
    label: 'FERRY HARD',
    unlockAtMs: 45_000,
    requirement: { kind: 'elapsed', unlockAtMs: 45_000 },
  },
  {
    // The south tip of the headland, behind both of Salter Cobb's doors and
    // open from the first second - a way out you have to beat somebody for.
    mapId: 'pallet-town',
    position: { x: 52, y: 74 },
    label: 'HEADLAND STEPS',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    // The cart road the burnt lime went out by, in the corner of the kiln
    // floor under the quarry's rock. The whole east arm of the valley - the drove, the
    // kilns, the old fields and the headland - had no way out of its own, so
    // its far corner was a hundred and four tiles from one and a flee bought a
    // player less than the walk home (`hunterFlee.test.ts` is what said so).
    mapId: 'pallet-town',
    position: { x: 51, y: 33 },
    label: 'LIME ROAD',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    mapId: 'route-1',
    position: { x: 3, y: 29 },
    label: 'WEST GATE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    mapId: 'route-1',
    position: { x: 16, y: 30 },
    label: 'ROUTE OUTPOST',
    unlockAtMs: EXTRACTION_UNLOCK_DELAY_MS,
  },
  {
    mapId: 'route-1',
    position: { x: 30, y: 17 },
    label: 'STATION RELAY',
    unlockAtMs: 0,
    requirement: {
      kind: 'poi-activated',
      poiId: 'oak-field-station-relay',
      poiLabel: "OAK'S FIELD STATION",
    },
  },
  {
    // Behind the Overlook Gate, and open from the first second: a raid that
    // drops in at the Overlook Landing must never depend on a door to get home.
    // It stands two tiles in from the map's north edge, not in its corner: a
    // caption seated hard against an edge the camera stops at has nowhere to
    // go, and a stranger placed this one from the road and never learned its
    // name.
    mapId: 'route-1',
    position: { x: 28, y: 2 },
    label: 'OVERLOOK STILE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    // The arch in the orchard's north wall, in a pocket of its own off the
    // garden. The Orchard landing's own door: a drop-in is never more than a
    // dozen steps from a way home it does not have to wait for.
    mapId: 'route-1',
    position: { x: 45, y: 7 },
    label: 'ORCHARD GATE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    // The gate out the back of the steading's yard, a step off its gravel.
    mapId: 'route-1',
    position: { x: 48, y: 42 },
    label: 'STEADING YARD',
    unlockAtMs: EXTRACTION_UNLOCK_DELAY_MS,
  },
  {
    // The rake of steps cut into the bank at the top of the water meadows, on
    // the wet side of the drove. The whole south-west's way home.
    mapId: 'route-1',
    position: { x: 3, y: 57 },
    label: 'BROOK STAIR',
    unlockAtMs: EXTRACTION_UNLOCK_DELAY_MS,
  },
  {
    // Where the two roads meet again and the route goes on to Viridian. Always
    // open, and the length of the map from the Route Head: the south country's
    // own front door, and the reason a raid can commit to going that far.
    mapId: 'route-1',
    position: { x: 22, y: 69 },
    label: 'SOUTH GATE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    // The cart road out of the charcoal burn, in a nook in the rock at its east
    // side. Sealed until the kiln is drawn, which is at the other end of the
    // burn - the same bargain Oak's field station makes at the other end of the
    // map.
    mapId: 'route-1',
    position: { x: 61, y: 57 },
    label: 'KILN ROAD',
    unlockAtMs: 0,
    requirement: {
      kind: 'poi-activated',
      poiId: 'route-1-charcoal-kiln',
      poiLabel: 'THE CHARCOAL KILN',
    },
  },
  {
    mapId: 'viridian-forest',
    position: { x: 1, y: 20 },
    label: 'BROOK FORD',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    mapId: 'viridian-forest',
    position: { x: 20, y: 30 },
    label: 'FOREST CLEARING',
    unlockAtMs: EXTRACTION_UNLOCK_DELAY_MS * 2,
  },
  {
    mapId: 'viridian-forest',
    position: { x: 29, y: 6 },
    label: 'TOWER STEPS',
    unlockAtMs: 0,
    requirement: { kind: 'poi-activated', poiId: 'forest-fire-tower', poiLabel: 'FIRE TOWER' },
  },
  {
    // The ridge's own way off, in a pocket at the east end of the shelf above
    // the Tower Steps - always open, because a raid that drops in on the ridge
    // must never depend on the door it came through. It is the far side of the
    // rock the stair is cut into: two exits within sight of each other and a
    // whole ridge's walk between them.
    mapId: 'viridian-forest',
    position: { x: 28, y: 3 },
    label: 'RIDGE GAP',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    // The far end of the ridge, on the point of Raven Crag. The ridge is a road
    // with a door at each end and no way down in between, so this is what makes
    // dropping in on top of the wood a raid rather than a one-way walk.
    mapId: 'viridian-forest',
    position: { x: 61, y: 8 },
    label: 'CRAG PATH',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    // The cart nook off the collier's yard. Timed, because the kilns are a
    // drop-in of their own and a landing must never also be an instant exit.
    mapId: 'viridian-forest',
    position: { x: 62, y: 31 },
    label: 'KILN ROAD',
    unlockAtMs: EXTRACTION_UNLOCK_DELAY_MS,
  },
  {
    // The stone staith the mere's timber was floated off, in the south-west.
    mapId: 'viridian-forest',
    position: { x: 3, y: 58 },
    label: 'MERE STAITH',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    // The way to Viridian City, and the one tile of this map's own edge anybody
    // may stand on. Always open: the south of the wood is a long way from the
    // north landing and nothing down there may depend on a door.
    mapId: 'viridian-forest',
    position: { x: 28, y: 71 },
    label: 'SOUTH GATE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    // The adit at the back of the quarry, behind Quarryman Mott. The same shape
    // the Ridge Gap has: an exit inside a boss's ground, so beating him buys a
    // way home as well as the ground itself.
    mapId: 'viridian-forest',
    position: { x: 44, y: 63 },
    label: 'QUARRY ADIT',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  // The Floodplain is played a piece at a time, so every piece has a way out
  // inside it: three on the home bank on three different rules, and one behind
  // each door a boss holds. `hunterFlee.test.ts` holds the other half of that -
  // no tile on the map is further from its nearest exit than a flee buys.
  {
    mapId: 'floodplain-relay',
    position: { x: 17, y: 60 },
    label: 'SOUTH GATE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    mapId: 'floodplain-relay',
    position: { x: 32, y: 12 },
    label: 'FERRY DOCK',
    unlockAtMs: 45_000,
    requirement: { kind: 'elapsed', unlockAtMs: 45_000 },
  },
  {
    mapId: 'floodplain-relay',
    position: { x: 4, y: 23 },
    label: 'RADIO EXIT',
    unlockAtMs: 0,
    requirement: {
      kind: 'poi-activated',
      poiId: 'floodplain-ranger-radio',
      poiLabel: 'RANGER STATION',
    },
  },
  {
    mapId: 'floodplain-relay',
    position: { x: 51, y: 25 },
    label: 'MILL RACE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    mapId: 'floodplain-relay',
    position: { x: 48, y: 11 },
    label: 'SIGNAL FIRE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    mapId: 'floodplain-relay',
    position: { x: 48, y: 58 },
    label: 'VAULT CULVERT',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  // The ground the map grew into. Six more ways out, one for each region the
  // new districts make, because an exit is what stops a piece of a vast map
  // being somewhere you can only leave by dying: the quarry's old road, the
  // kilns' stair, the cider yard's cart lodge, the drove's west gate, the
  // steps off the wharf and the head of the light's pier.
  {
    mapId: 'floodplain-relay',
    position: { x: 93, y: 3 },
    label: 'QUARRY ROAD',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    mapId: 'floodplain-relay',
    position: { x: 121, y: 3 },
    label: 'KILN ROAD',
    unlockAtMs: EXTRACTION_UNLOCK_DELAY_MS,
  },
  {
    mapId: 'floodplain-relay',
    position: { x: 73, y: 58 },
    label: 'CIDER ROAD',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    mapId: 'floodplain-relay',
    position: { x: 1, y: 84 },
    label: 'DROVE GATE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    // The second landmark-held door on this map, and the first that a fresh
    // save can walk to: the crane is at the far end of the quay from the steps.
    mapId: 'floodplain-relay',
    position: { x: 30, y: 92 },
    label: 'STAITHE STEPS',
    unlockAtMs: 0,
    requirement: {
      kind: 'poi-activated',
      poiId: 'floodplain-staithe-crane',
      poiLabel: 'STAITHE CRANE',
    },
  },
  {
    mapId: 'floodplain-relay',
    position: { x: 114, y: 124 },
    label: 'PIER HEAD',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  // And seven more for the ground the map grew into, which is the part of this
  // that is a number rather than a taste. A flee buys the player a blind window
  // and the window has to cover the walk to a way out from the worst tile on
  // the map (`hunterFlee.test.ts`); on four times the ground that is not a
  // longer window - `raidClock.test.ts` caps it at what a hunter rung can
  // spare - it is more doors. Each of these is the tile that most shortened
  // that walk when it was put there, which is why two of them are on the same
  // fen: the drove is long and the fields either side of it are longer.
  {
    mapId: 'floodplain-relay',
    position: { x: 41, y: 64 },
    label: 'HUNDRED GATE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    mapId: 'floodplain-relay',
    position: { x: 81, y: 64 },
    label: 'WITHY GATE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    mapId: 'floodplain-relay',
    position: { x: 122, y: 55 },
    label: 'FEN LANE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    mapId: 'floodplain-relay',
    position: { x: 124, y: 62 },
    label: 'BANK STEPS',
    unlockAtMs: EXTRACTION_UNLOCK_DELAY_MS,
  },
  {
    mapId: 'floodplain-relay',
    position: { x: 51, y: 96 },
    label: 'MARSH GATE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    mapId: 'floodplain-relay',
    position: { x: 96, y: 114 },
    label: 'THE GUTWAY',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    mapId: 'floodplain-relay',
    position: { x: 89, y: 71 },
    label: 'CUTTER\'S GATE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    mapId: 'floodplain-relay',
    position: { x: 93, y: 19 },
    label: 'QUARRY SUMP',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    // The far end of the sands, and the only thing standing on them. With the
    // wharf hard shut this corner is 118 steps from anything else that opens,
    // which is half again what the hunter's blind window covers - so the walk
    // out of the muds is shortened by a door rather than by a longer window.
    mapId: 'floodplain-relay',
    position: { x: 5, y: 121 },
    label: 'THE GRIDIRON',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },

  // -- Viridian City: the crossroads, so every way out is a road out -------
  {
    // Route 1's own mouth, at the foot of the terraces: home to Pallet Town,
    // and the one every raid can count on.
    mapId: 'viridian-city',
    position: { x: 37, y: 75 },
    label: 'PALLET ROAD',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    // The gatehouse on the road north, through its door: out into Viridian
    // Forest. A doorway is a pocket, so the steps in front of it stay a place
    // to stand.
    mapId: 'viridian-city',
    position: { x: 37, y: 6 },
    label: 'FOREST GATE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    // The Pokemon League's front gate, behind the keeper and his fence. Open
    // from the first second, so a raid that reaches it never waits on it.
    mapId: 'viridian-city',
    position: { x: 8, y: 5 },
    label: 'LEAGUE GATE',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    // The quiet one: the end of the woodcutter's trail through the east wood,
    // which nobody watches and nobody paved.
    mapId: 'viridian-city',
    position: { x: 71, y: 44 },
    label: 'EAST TRAIL',
    unlockAtMs: 0,
    requirement: { kind: 'always' },
  },
  {
    // The stile over the border fence at the west edge of Route 22. The
    // ranger leaves it chained until the first round of the day is walked.
    mapId: 'viridian-city',
    position: { x: 0, y: 44 },
    label: 'WEST STILE',
    unlockAtMs: 90_000,
    requirement: { kind: 'elapsed', unlockAtMs: 90_000 },
  },
  {
    // Diglett's Cave, in the foot of the hill north-east of the town: the
    // tunnel under the mountains to Vermilion, with a grate across it whose
    // key is in the ranger's lockbox at the other corner of the map.
    mapId: 'viridian-city',
    position: { x: 56, y: 9 },
    label: "DIGLETT'S CAVE",
    unlockAtMs: 0,
    requirement: {
      kind: 'poi-activated',
      poiId: 'viridian-ranger-lockbox',
      poiLabel: "RANGER'S LOCKBOX",
    },
  },
  /* --- Barred exits ---------------------------------------------------------
     Ways out that a raid has to bring something to open, each a wall until it
     does (`WorldScene.tryOpenBarredExitAt`) and open for that raid only. Every
     one stands in a pocket off the ground it is reached from, so as a wall it
     shuts no lane, and none of them is any landing's way home: nothing that
     promises a way out counts one (`isBarredExit`).

     A locked gate - one a map - opens only to its own key, found on the same
     map in a place of its own (`../worldMap.ts`): the Tarkov key exit, and the
     reason a key is worth carrying in at the risk of losing it. Rubble is the
     map maker's Pickaxe exit on the shipped maps: a way out under a cliff that
     anybody with a Pickaxe can dig. Viridian City has no rubble, because it has
     no pocket under its rock that is not under a tree.
     ---------------------------------------------------------------------- */
  {
    // The sluice gate at the foot of the water meadows, in the fence where the
    // meadows drain to the tide: forty-four steps from any other way home.
    mapId: 'pallet-town',
    position: { x: 32, y: 57 },
    label: 'WEIR GATE',
    unlockAtMs: 0,
    requirement: { kind: 'key', keyId: 'weir-key' },
  },
  {
    // A fall of rock in the cliff nook off the north field, a short walk from
    // the town and twenty-five steps from the next way out.
    mapId: 'pallet-town',
    position: { x: 23, y: 8 },
    label: 'ROCKFALL',
    unlockAtMs: 0,
    requirement: { kind: 'dug' },
  },
  {
    // The gate at the east end of the paddocks, out onto the drove beyond.
    mapId: 'route-1',
    position: { x: 61, y: 24 },
    label: 'PADDOCK GATE',
    unlockAtMs: 0,
    requirement: { kind: 'key', keyId: 'paddock-key' },
  },
  {
    // The cutting the charcoal carts used before the kiln road, fallen in.
    mapId: 'route-1',
    position: { x: 53, y: 54 },
    label: 'FALLEN CUT',
    unlockAtMs: 0,
    requirement: { kind: 'dug' },
  },
  {
    // The forester's own gate out of the west of the wood at Brook Foot.
    mapId: 'viridian-forest',
    position: { x: 5, y: 38 },
    label: "FORESTER'S GATE",
    unlockAtMs: 0,
    requirement: { kind: 'key', keyId: 'forester-key' },
  },
  {
    // A slip of scree at the foot of Stone Row's rock.
    mapId: 'viridian-forest',
    position: { x: 29, y: 47 },
    label: 'SCREE GAP',
    unlockAtMs: 0,
    requirement: { kind: 'dug' },
  },
  {
    // The garden gate at the end of Garden Row: forty-six steps from any other
    // way out of the town, and twenty-one from its front gate.
    mapId: 'viridian-city',
    position: { x: 42, y: 53 },
    label: 'GARDEN GATE',
    unlockAtMs: 0,
    requirement: { kind: 'key', keyId: 'garden-key' },
  },
  {
    // The water stairs at the back of the market isle, down to a boat.
    mapId: 'floodplain-relay',
    position: { x: 26, y: 33 },
    label: 'MARKET STAIRS',
    unlockAtMs: 0,
    requirement: { kind: 'key', keyId: 'market-key' },
  },
  {
    // The old working at the back of the quarry, behind its keeper's door.
    mapId: 'floodplain-relay',
    position: { x: 75, y: 10 },
    label: 'QUARRY FALL',
    unlockAtMs: 0,
    requirement: { kind: 'dug' },
  },
];

/**
 * Every way out on one map: the authored list above for a shipped map, the
 * file's own exits for a map drawn as a file - a player's, or a shipped map
 * drawn by the game's own tools (`playerMaps.ts`).
 */
export function extractionPointsOn(mapId: WorldMapId): readonly ExtractionPoint[] {
  const authored = EXTRACTION_POINTS.filter((point) => point.mapId === mapId);
  return authored.length > 0 ? authored : (fileMap(mapId)?.exits ?? []);
}

/** Every way out on every map, shipped and file alike. */
export function allExtractionPoints(): readonly ExtractionPoint[] {
  return [
    ...EXTRACTION_POINTS,
    ...builtInFileMaps().flatMap((map) => map.exits),
    ...playerMaps().flatMap((map) => map.exits),
  ];
}
