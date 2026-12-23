import { DeploymentFlow } from '../hub/deploymentFlow';
import { DEFAULT_SECURE_PREFERENCE } from '../hub/secureAutofill';
import { secureGrowthLeft } from '../hub/secureGrowth';
import type { RaidPicks } from '../hub/raidOutlook';
import { EMPTY_ARRANGEMENT } from '../items';
import { availableContracts, FIRST_CONTRACT_ID, secureGrid, securePokemonLimit } from '../objectives';
import { FIRST_CONTRACT, availableInsertionIds, runInsertions, type RunInsertion } from '../run/runGeneration';
import { activeSaveSlot, isPlaytestRun } from '../dev/playtestMode';
import { cloudOver, cloudOverLanding } from '../world/valeCloud';
import { guidedMission, missionAskedFor } from './bankMissions';
import type { Errand } from '../hub/errands';
import { friendRoom } from '../raidRoom/friendRoom';
import type { Pokemon } from '../pokemon';
import { withFaintedKept, type RaidProgress, type RestoredGame } from '../save/SaveManager';
import type { WorldMapId } from '../worldMap';
import type { WorldSceneData } from '../scenes/WorldScene';

/**
 * What a player is getting ready with while they walk about THE RAID ARENA's
 * hall: the save as they read it, and what they have chosen so far.
 *
 * The hall owns it and every panel opened from the hall shares it, because a
 * panel is a look at one corner of one set of choices: who is on the bench, what
 * is on the rack and in the locker, and where they are stood over. It lives as
 * long as the visit, so walking from the bench to the rim forgets nothing, and
 * like the screens it replaced it is gone when the player walks out of the door.
 */
export interface ArenaKit {
  game: RestoredGame;
  readonly flow: DeploymentFlow;
  /** The sky the raid waits for and what it is out for, as picked at the rail (`hub/raidOutlook.ts`). */
  picks: RaidPicks;
  /** Back out of a panel, onto the tile it was opened from. */
  close(): void;
  /** Over the fence: the raid is committed to, and this is what it starts with. */
  jump(world: WorldSceneData): void;
  /** Nobody goes over after all, and why. */
  refused(line: string): void;
  /** Another pack was chosen at the rack: it is on the player's back at once. */
  dress(): void;
}

/**
 * Every way into a raid this save may take, in authored order: the ones the
 * contracts unlocked and the ones walked to, narrowed to the active contract's
 * own area while one is running, so a first raid can never be deployed somewhere
 * its objective cannot be reached - and on a guided mission's map, to the way in
 * it lands by (`Errand.landsAt`), walked to or not. Any other mission in hand
 * has the way in it lands by among them.
 */
export function offeredInsertions(progress: RaidProgress): readonly RunInsertion[] {
  const available = availableInsertionIds(progress);
  const first = availableContracts(progress.completedContracts).some((contract) => contract.id === FIRST_CONTRACT_ID);
  // A guided mission that lands somewhere of its own is the one way into its
  // map while it is out (`Errand.landsAt`); every other map is as it was.
  const guided = guidedMission(progress);
  const clouded = cloudOver(progress.cloudEarned ?? 0);
  const itsOwn = (errand: Pick<Errand, 'landsAt'> | undefined): RunInsertion | undefined =>
    runInsertions().find(({ id }) => id === errand?.landsAt && !clouded.includes(cloudOverLanding(id) ?? ''));
  const held = itsOwn(guided);
  const next = guided ? undefined : itsOwn(missionAskedFor(progress)?.errand);
  return runInsertions().filter((insertion) =>
    held && insertion.mapId === held.mapId
      ? insertion.id === held.id
      : (available.includes(insertion.id) || insertion.id === next?.id) && (!first || insertion.mapId === FIRST_CONTRACT.mapId),
  );
}

/** The map of the raid room this browser holds, while raiding with a friend is offered here at all. */
export function heldRoomMapId(): WorldMapId | null {
  const held = activeSaveSlot() === 'normal' && !isPlaytestRun() ? friendRoom()?.room : null;
  return held ? (held.mapId as WorldMapId) : null;
}

/** A new set of choices for this save, opening on the way in it is offered first. */
export function flowForGame(game: RestoredGame): DeploymentFlow {
  return new DeploymentFlow(
    game.stash,
    offeredInsertions(game.raidProgress)[0]?.id,
    {
      pokemon: securePokemonLimit(game.raidProgress.workshopUpgrades),
      secureGrid: secureGrid(game.raidProgress.completedContracts, game.raidProgress.workshopUpgrades, game.traderBerthPaid),
      secureGrowth: secureGrowthLeft(
        game.raidProgress.completedContracts,
        game.raidProgress.workshopUpgrades,
        game.traderBerthPaid,
      ),
    },
    // The container fills itself from what it held last raid, so a player
    // deploying again and again is not re-picking from scratch.
    game.raidProgress.securePreference ?? DEFAULT_SECURE_PREFERENCE,
    // The pack comes back laid out the way it was left, at base and in the
    // field alike; an empty pair is a save that has never arranged one.
    {
      bag: game.raidProgress.packArrangement ?? EMPTY_ARRANGEMENT,
      secure: game.raidProgress.secureArrangement ?? EMPTY_ARRANGEMENT,
    },
    // The partner has its own place; the starter's line leads the container
    // only for a save whose partner was lost before that place existed.
    game.starterSpeciesId,
    // Whoever went down last raid is back on the bench.
    game.raidProgress.lastBench,
    // And the counts the player set in the pack are packed again.
    game.raidProgress.lastPackChosen,
    // And what was taken out of it stays out.
    game.raidProgress.packLeftOut,
    // And what was packed for the player is packed again, no less of it.
    game.raidProgress.packFilled,
    // In the pack they last put on.
    game.raidProgress.packWorn,
  );
}

/**
 * The team as the controls bar shows it at base: the next raid's, as the hall
 * would stand it, with whoever on the team has fainted kept in their place. The
 * bar showed only who could go, so a team home from a raid with two fainted
 * came back two short, and looked whole again only once Nurse Joy had healed
 * them (the captain, 1 Dec 2026, home with the Soul Badge). A fainted one stands
 * there still, grey and with its bar empty (`ui/controlsBar.ts`), as in a raid.
 */
export function teamOnTheBar(game: RestoredGame, hall?: Pick<DeploymentFlow, 'party'>): readonly Pokemon[] {
  // In the hall, the bench being chosen is the next raid's, before it is
  // written back: TAKE PIDGEY at the rim left the bar on CHARMANDER alone,
  // under a card with both (the menus hunt, 2 Dec 2026).
  const flow = hall ?? benchOrSomebody(flowForGame(game));
  const going = flow.party.map((stored) => stored.id);
  const held = new Map(game.stash.listPokemon().map((stored) => [stored.id, stored.pokemon]));
  return withFaintedKept(game.raidProgress.lastBench ?? [], going, game.stash).flatMap((id) => held.get(id) ?? []);
}

/** Nobody chosen yet is somebody going, as TEAM and the hall stand it. */
function benchOrSomebody(flow: DeploymentFlow): DeploymentFlow {
  flow.packSomebodyIfBenchEmpty();
  return flow;
}

/**
 * The team the hall's bench should write back to the save as it is put away,
 * or null when the save already holds exactly that team in that order. The
 * hall builds its bench from `lastBench` each time it is walked into, so a
 * bench left unwritten came back without whoever was added (veteran
 * playtest, 20 Nov 2026).
 */
export function benchToKeep(
  flow: Pick<DeploymentFlow, 'party' | 'benchIsStandIn'>,
  saved: readonly string[] | undefined,
): readonly string[] | null {
  // Somebody stood on an empty bench by the hall is not the player's team, and
  // written back it replaced the fainted partner for good (playtests of 22 Nov 2026).
  if (flow.benchIsStandIn) {
    return null;
  }
  const chosen = flow.party.map((one) => one.id);
  const before = saved ?? [];
  const same = chosen.length === before.length && chosen.every((id, index) => id === before[index]);
  return same ? null : chosen;
}
