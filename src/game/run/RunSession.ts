import type { HonourId } from '../look/gymHonours';
import type { OakNews } from '../objectives/oakRings';
import type { LostHaul } from './lostHaul';
import type { RaceState } from '../world/races';
import type { RepelState } from '../world/repel';
import type { EncounterCooldownState } from '../world/encounterCooldown';
import type { RaidWalk } from '../world/raidMemory';
import type { DressedLook } from '../look/look';
import type { SecureSlot as StashSecureSlot } from '../stash';
import type { RunObjective } from '../objectives';
import type { SecureSlot, ItemStack } from './RunManager';
import type { Pokemon } from '../pokemon';
import type { RunManager } from './RunManager';
import type { RunPlan } from './runGeneration';
import type { HeldRoom } from '../raidRoom/roomService';
import { createSeededRng, type SeededRng } from './rng';
import type { Direction, GridPosition } from '../movement/gridMovement';
import type { WorldMapId } from '../worldMap';
import type { CacheSearchState } from '../world/cacheSearch';
import type { WorldLoot } from '../world/loot';
import type { HunterPack } from '../world/hunterPack';
import type { HunterTeams } from './hunterTeams';
import type { TrainerBag } from '../world/trainerBags';

export interface RaidLocation {
  readonly mapId: WorldMapId;
  readonly position: GridPosition;
  readonly facing: Direction;
}

/** Copies a scene location so battle transitions cannot fall back to a spawn. */
export function createBattleReturnLocation(location: RaidLocation): RaidLocation {
  return {
    mapId: location.mapId,
    position: { ...location.position },
    facing: location.facing,
  };
}

/**
 * Scene data for an active raid. The hub creates this after starting the
 * manager, then passes the same object through WorldScene and BattleScene.
 *
 * The stash needs IDs to delete deployed Pokemon on a wipe, while RunManager
 * keeps the actual Pokemon references needed to resolve the secure slot.
 */
export interface ActiveRunSession {
  readonly manager: RunManager;
  readonly secureSlot: SecureSlot;
  readonly stashSecureSlot: StashSecureSlot;
  readonly broughtPokemonIds: readonly string[];
  readonly broughtItems: readonly ItemStack[];
  /**
   * The pack worn into this raid, which a lost raid destroys along with
   * everything that was in it.
   *
   * It rides on the session for the same reason `broughtPokemonIds` does: the
   * pack is never in the bag - it *is* the bag - so nothing in the supply
   * accounting can name it, and only the session remembers what was risked.
   */
  readonly packItemId?: string;
  /**
   * The save's mark for this raid (`run/raidInFlight.ts`), which every ending
   * hands the save so that it settles this raid and no other: a raid settled
   * as abandoned by another tab while this one was frozen comes home to
   * nothing. Absent where no mark was written - the explorer run, the map
   * maker's try - and then the endings are not held to one.
   */
  readonly raidId?: string;
  /**
   * The save's partner - the starter it picked, by the stash's own mark
   * (`Stash.partner()`) - when it came on this raid. The raid follower walks
   * the lead, and the partner when the lead has no walking art
   * (`world/raidFollower.ts`); the party alone cannot say which Pokemon was
   * the starter, because a caught lookalike is the same species.
   */
  readonly partner?: Pokemon;
  /**
   * What the player wears on this raid (`../look/look`), read once at the
   * door so the figure is the same through every rebuild of the world. Absent
   * is the classic figure.
   */
  readonly look?: DressedLook;
  /**
   * The gym honours the player wore out of the door (`../look/gymHonours`),
   * read once as the look is. An honour won on this raid goes on at once
   * besides (`WorldScene.walkingTexture`).
   */
  readonly honours?: readonly HonourId[];
  /**
   * The raid room this raid is played in (`raidRoom/friendRoom.ts`), if any: a
   * page that goes in the middle of the raid takes it up in the same room.
   */
  room?: HeldRoom;
  readonly objectives: readonly RunObjective[];
  /** The deterministic world configuration generated when this raid begins. */
  readonly plan?: RunPlan;
  /**
   * The workshop upgrades standing at base when this raid deployed. The raid
   * derives what they mean from the ids, exactly as the lobby does, so the two
   * cannot describe the same base differently.
   */
  readonly workshopUpgrades: readonly string[];
  /** The seed and runtime stream keep world events reproducible after generation. */
  readonly seed?: number;
  readonly rng?: SeededRng;
  /**
   * The stream a wild encounter's shininess is rolled on (`pokemon/shiny.ts`),
   * apart from `rng` so the rare roll moves no other roll of the raid.
   */
  readonly shinyRng?: SeededRng;
  /** Kept in the live session so battle returns do not replay onboarding. */
  firstDeploymentBriefingShown?: boolean;
  /** Set once the authored teaching encounter has been handed to BattleScene. */
  teachingEncounterUsed?: boolean;
  /**
   * Set once a fight in this raid has said what ITEM does
   * (`world/teachingEncounter.ts`, `owesItemLesson`).
   */
  itemLessonSaid?: boolean;
  /**
   * Steps walked this raid, which is how the hunter's first arrival tells a
   * player who has set off from one still reading the insertion screen - see
   * `world/hunterArrival.ts`.
   */
  stepsTaken?: number;
  /**
   * The raid's hunters, one to a district (`world/hunterPack.ts`), by the
   * map they hunt: where each stands, what it is doing and who it has seen.
   * Built the first time the world is made on a map, so a fight hands back
   * the same hunters it took the player from.
   */
  hunterPacks?: Map<WorldMapId, HunterPack>;
  /** Whether this raid's clock has struck its last minute (`WorldScene.strikeTheMinute`). */
  enrageWarned?: boolean;
  /**
   * The fight the raid ends in when the enrage's fifteen seconds run out
   * (`WorldScene.makeLastStand`): begun, then won (out by the nearest open
   * exit) or not (lost to the clock, as it always was). Only while the last
   * stand is on (`run/lastStand.ts`); as the game ships it never begins.
   */
  lastStand?: 'fighting' | 'won' | 'lost';
  /** A new save's first chase has come (`RunPlan.stagedChase`), so a fight does not bring it twice. */
  stagedChaseCome?: boolean;
  /**
   * The guided mission's thing was picked up, which is heard on every mission
   * (`world/firstCatch.ts`'s `liftChaseDue`, `world/liftChase.ts`): a hunter comes
   * for the player once the lines about it are read, and `liftChaseCome` says it has.
   */
  liftHeard?: boolean;
  liftChaseCome?: boolean;
  /** This raid has been seen through a hunter's eyes, which is once (`moments/hunterEyes.ts`). */
  hunterLooked?: boolean;
  /** BLUE's starter has been seen coming past 0:00, as he said it would, which is once (`WorldScene.seeHimKeepHisWord`). */
  rivalAceCame?: boolean;
  /** When TEAM PLANET's ship goes over this raid, on its clock (`moments/shipOver.ts`): null for never, or not again. */
  shipAtMs?: number | null;
  /** The legendary birds that have come down on to their perches this raid, by who they are on the map (`moments/legendLands.ts`). */
  legendsLanded?: string[];
  /**
   * The ride home has been called on a guided mission's raid (`RunPlan.guidedMission`):
   * its thing was picked up, or the clock came down to a minute. Until then
   * every ride waits at anchor. Kept once called, so a thing put down for room
   * does not send the ride away again.
   */
  missionRideCalled?: boolean;
  /**
   * The exits, as `map:x,y`, whose ride was called this raid while out of
   * sight and has not yet come in where the player could see it
   * (`ExitVehicleSprite.update`'s `seen`). Kept here rather than on the ride,
   * because a fight rebuilds the world and every ride with it: the bike Oak
   * called came in unseen behind BLUE's fight, and the player ran out to one
   * already parked.
   */
  ridesComing?: string[];
  /**
   * Where the guided mission's thing was first seen in the pack, on a mission
   * followed in free play: the compass offers the way out first, with the
   * stake beside it, until the player walks towards the money
   * (`WorldScene.choosingAfterTheThing`).
   */
  missionThingTakenAt?: GridPosition;
  /**
   * A new save's first catch (`world/firstCatch.ts`): which of the square's
   * Pidgey have been fought, how many catches the raid held before the last
   * fight began (so the return from it can tell a catch), whether that fight
   * is still to be answered, whether it ended with the Pidgey knocked out
   * (`BattleScene.noteFirstCatchFight`: Oak says it fainted only when it did),
   * and whether and where the catch was made. On the session
   * because the world is rebuilt after the fight.
   */
  firstCatch?: { tried: string[]; caughtBefore: number; answered: boolean; caught: boolean; knockedOut?: boolean; hangsOn?: true; caughtAtStep?: number; caughtAt?: GridPosition; settledAtMs?: number };
  /**
   * Beaten trainers whose watch has already been seen to lift. The world is
   * rebuilt on every return from a fight, so the payoff for a win - the shading
   * letting go of the route - must be played once, on the return from *that*
   * fight, and not again after every wild encounter that follows.
   */
  watchesLifted?: string[];
  /**
   * The gates won this raid whose sandbags have been seen to go
   * (`feel/wayOpens.ts`), by gate id: once each, whatever fight is come back from.
   */
  waysSeenToOpen?: string[];
  /**
   * The Pokemon a map maker stood in the world that this raid has already
   * fought, by entity id. The world is rebuilt after the fight, so the one that
   * was met has to be left out of every rebuild after it, or it would stand up
   * again on the return from its own battle.
   */
  pokemonMet?: string[];
  /**
   * The guards (`world/guards.ts`) that have come at the player this raid, by
   * entity id: one met again, after a fight the player ran from, comes at them
   * with only its lunge and a line rather than the whole introduction.
   */
  guardsCharged?: string[];
  /**
   * The guard the fight just ended beat or caught, by entity id, for the world
   * to say what it has given up on the way back (`WorldScene.sayGuardBeaten`).
   */
  guardBeaten?: string;
  /** And whether it was caught, and so has not gone anywhere. */
  guardCaught?: true;
  /**
   * The standing Pokemon a fight was just begun with (`WorldScene.meetPokemon`),
   * by entity id, and the tile it stood on then: beaten or caught, the fight
   * records it in `pokemonMet`; run from, the world rebuilt after the fight
   * stands it there and it follows the player a little way and goes home
   * (`world/fledPursuit.ts`).
   */
  standingFought?: { readonly id: string; readonly at: { readonly x: number; readonly y: number } };
  /**
   * Whether this raid's patch of shimmering grass has been stepped into
   * (`world/shimmer.ts`): met once, win, lose or run, and the grass stops
   * glittering - which the world, rebuilt after the fight, has to be told.
   */
  shimmerMet?: boolean;
  /**
   * Whether TEAM PLANET, over the thing this raid is out for, have seen the
   * player and run (`world/planetSightings.ts`): they are not back at it in the
   * world rebuilt after a fight, or after a reload.
   */
  planetSeen?: boolean;
  /** Where TEAM PLANET left the poles they were being scarecrows on (`world/planetScarecrows.ts`): they are there for the rest of the raid. */
  planetPoles?: { readonly mapId: WorldMapId; readonly at: readonly GridPosition[] };
  /**
   * Where somebody beaten out of the thing they held has stayed, to be a sore
   * loser about it (`feel/tantrum.ts`): beside the fight, which only the world
   * rebuilt straight after it can tell. `from` is where he has his last say,
   * before he stamps off there.
   */
  soreLoserAt?: { readonly mapId: WorldMapId; readonly x: number; readonly y: number; readonly from: GridPosition };
  /** What the townspeople have called out this raid, and when, so that nobody says it again a fight later (`world/villageCalls.ts`). */
  callsSaid?: Readonly<Record<string, number>>;
  /**
   * The steps there were left to that thing each time they ran by with it on
   * the way there (`passDue`), so a fight or a reload does not bring them by
   * again.
   */
  planetPassed?: readonly number[];
  /** Whether TEAM PLANET, beaten, have gone up in the air (`world/planetLaunch.ts`): once a raid, whatever the world is rebuilt for. */
  planetLaunched?: boolean;
  /** Where their net came down (`world/planetNet.ts`), which is where it lies for the rest of the raid. */
  planetNetAt?: { readonly x: number; readonly y: number };
  /**
   * Whether this raid has lifted what it went down for - its stake, a prize,
   * or a thing somebody at home is waiting on - and so is on air: the pit's
   * beam stays on the player and the stands are heard on the radio
   * (`world/onAir.ts`). Kept here because a fight rebuilds the world.
   */
  onAir?: boolean;
  /**
   * What the last raid lost, waiting where the player fell on this raid's map
   * (`run/lostHaul.ts`): taken off the save as this raid deployed, and this
   * raid's alone, found or not. Its things lie in a bag (`trainerBags` under
   * `LOST_HAUL_BAG_ID`); its Pokemon are taken off it as they come back.
   */
  lostHaul?: LostHaul;
  /**
   * Oak's wireless this raid (`WorldScene.callOak`): how many times he has been
   * called - the set sweeps its dial on the first - the thing it was last
   * tuned to, which it comes up on again, and the thing the player tuned it to
   * and put it away on, which the compass under the clock then follows
   * (`compassThing`). `rang` is every piece of news he has rung about this
   * raid, each once, and `ringing` the one whose ring is still unanswered
   * (`objectives/oakRings.ts`). On the session because a fight rebuilds the world.
   */
  oak?: { calls: number; asked?: string; follows?: string; rang?: readonly OakNews[]; ringing?: OakNews };
  /**
   * Whether this raid's omen has crossed the sky (`world/omens.ts`): seen
   * once, and from then on Oak's wireless says which way it went - which the
   * world, rebuilt after every fight, has to be told.
   */
  omenSeen?: boolean;
  /**
   * Whether this raid has set foot in tall grass (`WorldScene.advanceStep`):
   * what a secret that waits for dry boots is asked (`world/secrets.ts`), and
   * what the world, rebuilt after every fight, has to be told.
   */
  wadedGrass?: boolean;
  /**
   * The berry trees this raid has picked, by entity id: bare until the next
   * raid, for the reason a met Pokemon stays met - the world is rebuilt after
   * every fight.
   */
  berriesPicked?: string[];
  /**
   * What the player put down out of the pack this raid, by map id, each piece
   * on the tile it was dropped on (`world/loot.ts`, `droppedPiece`). It lies
   * there for the rest of the raid as ordinary ground loot, and lives here
   * because the world is rebuilt after every fight.
   */
  droppedOnTheGround?: Record<string, WorldLoot[]>;
  /**
   * How far this raid has searched each cache it opened, and what it took out,
   * by landmark id (`world/cacheSearch.ts`). A search walked away from or cut
   * short by a fight carries on where it stopped, and the world is rebuilt
   * after every fight, so it lives here rather than on the scene.
   */
  cachesSearched?: Record<string, CacheSearchState>;
  /**
   * The bags beaten trainers and hunters dropped this raid, by bag id
   * (`world/trainerBags.ts`), each on the tile its owner fell on; null for an
   * owner who had none on them, so they are rolled once. Searched as a cache
   * is (`cachesSearched`), and kept here because the world is rebuilt after
   * every fight - the fight that dropped the bag first of all.
   */
  trainerBags?: Record<string, TrainerBag | null>;
  /**
   * Whether this raid has already been paid for beating a hunter
   * (`world/prizeMoney.ts`): only the first one pays, because there is one in
   * every district.
   */
  hunterPrizePaid?: boolean;
  /** The team each hunter has shown this raid, as the player last left it (`run/hunterTeams.ts`). */
  hunterTeams?: HunterTeams;
  /**
   * The trainers who have paid this raid their prize money, by trainer id.
   * Written into the save's `raidProgress.trainersPaid` only when the raid is
   * banked: a lost raid loses the prize with the pack, so the trainer who paid
   * it pays again, and a newcomer who wipes beside the first trainers has not
   * burned their purse for good (the fresh critic, 25 Nov 2026).
   */
  trainersPaid?: string[];
  /**
   * Where this raid has pushed each Strength boulder it moved, by entity id.
   * A boulder stands where the map put it at the start of every raid, so this
   * is raid state and nothing else.
   */
  bouldersMoved?: Record<string, GridPosition>;
  /**
   * The switches this raid has thrown, by id (`world/switches.ts`): a floor
   * switch a boulder came to rest on, or a lever pulled. Thrown stays thrown,
   * and the barriers they open stay open, for the rest of the raid only.
   */
  switchesThrown?: string[];
  /**
   * The jetty this raid last put out to sea from, while the player is across
   * the water from it (`shoreLeftBehind`): the hunter cannot sail, so it
   * comes in on this shore rather than beside a player on an island. On the
   * map named, since a boat never leaves its map; gone once they sail back.
   */
  shoreLeftBehind?: { readonly mapId: string; readonly position: GridPosition };
  /**
   * Whether the player is riding the Bicycle (`world/bicycle.ts`). The world is
   * rebuilt after every fight, and getting back on after each one is FireRed's
   * rule nowhere, so it rides here; it is re-asked on every rebuild, so a
   * Bicycle dropped in a fight to make room for a catch is not ridden.
   */
  riding?: boolean;
  /**
   * A Repel sprayed this raid (`world/repel.ts`): the steps it has left, and
   * zero until its wearing off has been said. On the raid rather than the world
   * because a fight rebuilds the world and a Repel lasts across it.
   */
  repel?: RepelState;
  /**
   * FireRed's breather between wild fights (`world/encounterCooldown.ts`): the
   * steps that rolled since a step last started one, and the rate buff of the
   * rolls that found nothing. On the raid because a fight rebuilds the world
   * and a trainer's fight must leave the count where it was - but for a raid
   * out for a mission, where any fight leaves the grass quiet (`MISSION_BREATHER`).
   */
  wildCooldown?: EncounterCooldownState;
  /**
   * The barred exits this raid has opened - dug out with a Pickaxe or unlocked
   * with their key - by label (`ExtractionPoint.label`).
   */
  exitsOpened?: string[];
  /**
   * The ground this raid has walked, as row-major tile indices at the map's own
   * width - what the drop-in screen's picture of the place is drawn from.
   *
   * It lives on the session rather than on `WorldScene` because the world is
   * torn down and rebuilt for every fight, and a raid that walked half a map
   * and then met the hunter would otherwise remember only the half after the
   * battle. It is written to the save once, when the raid ends: a save is the
   * whole game serialised, and a write per step is a write per 150ms.
   */
  surveyed?: Set<number>;
  /** The tiles this raid has stood on, for THE MAP on M (`world/trodden.ts`). On the session for the same reason. */
  trodden?: Set<number>;
  /** Where this raid has walked, for the pit to remember (`world/raidMemory.ts`). On the session for the same reason. */
  walk?: RaidWalk;
  /** Where the hunter after the player walked while one was, for the pit's replay to run behind the walk. */
  chased?: RaidWalk;
  /** Which rival was last after the player (`world/hunters.ts`), for the pit's replay. */
  chasedBy?: string;
  /** Whether the player beat that rival after its last step after them, so Oak at home does not say it was behind them all the way. */
  chaserBeaten?: boolean;
  /** Whether the stands gasped this raid, a rival spotting the player on air (`world/onAir.ts`). */
  gasped?: boolean;
  /**
   * This raid's race against a townsperson (`world/races.ts`), once one has been
   * agreed: once a raid, and carried through a fight, whose minutes it is charged.
   */
  race?: RaceState;
}

/** Mixed into a raid's seed for its shiny stream, so the two streams never meet. */
const SHINY_STREAM = 0x5a17e5;

export function createActiveRunSession(
  manager: RunManager,
  secureSlot: SecureSlot,
  stashSecureSlot: StashSecureSlot,
  broughtPokemonIds: readonly string[],
  broughtItems: readonly ItemStack[],
  objectives: readonly RunObjective[] = [],
  plan?: RunPlan,
  workshopUpgrades: readonly string[] = [],
  packItemId?: string,
  partner?: Pokemon,
  look?: DressedLook,
  raidId?: string,
  honours: readonly HonourId[] = [],
): ActiveRunSession {
  return {
    ...(raidId === undefined ? {} : { raidId }),
    workshopUpgrades: [...workshopUpgrades],
    manager,
    secureSlot,
    stashSecureSlot,
    broughtPokemonIds: [...broughtPokemonIds],
    broughtItems: [...broughtItems],
    ...(packItemId === undefined ? {} : { packItemId }),
    ...(partner === undefined ? {} : { partner }),
    ...(look === undefined ? {} : { look }),
    ...(honours.length === 0 ? {} : { honours: [...honours] }),
    objectives: [...objectives],
    ...(plan === undefined
      ? {}
      : {
        plan,
        seed: plan.seed,
        rng: createSeededRng(plan.seed ^ 0x9e3779b9),
        shinyRng: createSeededRng(plan.seed ^ SHINY_STREAM),
      }),
  };
}

export function registerCaughtPokemon(session: ActiveRunSession | undefined, pokemon: Pokemon): void {
  session?.manager.registerCaughtPokemon(pokemon);
}
