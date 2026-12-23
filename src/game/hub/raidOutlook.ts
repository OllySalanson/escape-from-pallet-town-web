import { cloudBankIndex, cloudBanksEarned } from '../base/harbourCloud';
import { missionToFollow } from '../base/bankMissions';
import { isFreeRoam } from '../base/firstChapter';
import { gymLeads, gymOnTheGlass } from '../base/firstGym';
import { windowLight, type WindowLight } from '../base/homeClock';
import { clockAfterWaiting, raidSky, waitableSkies } from '../base/raidSky';
import { isPlaytestRun, PLAYTEST_RAID_DURATION_MS } from '../dev/playtestMode';
import { jobsForMap, type RaidContract } from '../objectives';
import { jobFitsTheRaid, jobsTheChestCanFillFirst, jobsThatFitFirst } from '../objectives/standingBoard';
import { getSpeciesById } from '../pokemon/species';
import { requireInsertion, type RunInsertionId } from '../run/runGeneration';
import { raidsDeployed, spareAtBase, type RestoredGame } from '../save/SaveManager';
import { getWorldMap } from '../worldMap';
import { errandsInHand, errandsToLay, type Errand, type MissionErrand } from './errands';
import { isFirstRaid, isOpeningRaid, raidClockFor } from './firstRaid';
import { pidgeyStep } from './pidgeyMission';
import { pokedexOwned } from './pokedex';
import { aimChoiceOf, aimChoices, aimChosen, type AimGym, type AimMission, type RaidAim } from './raidAim';
import { clampPendingRecoveryMs, raidClockAfterRecovery } from './recovery';

/**
 * What the next raid would be, read off the save and what has been picked for
 * it: what it is out for from each way in, the sky it will have and the clock it
 * will start with. The view over the player's shoulder shows it
 * (`base/overTheShoulderView.ts`) and `HubScene.startRun` starts it, and both ask
 * here, so what was seen before a jump is what is jumped into.
 *
 * Phaser-free, and it changes nothing: a pick is a new `RaidPicks`.
 */

/** The next of `choices` from `current`, `by` along, round from the end to the start. */
export function cycleChoice<T>(choices: readonly T[], current: T, by: -1 | 1): T {
  if (choices.length === 0) {
    return current;
  }
  const at = Math.max(0, choices.indexOf(current));
  return choices[(at + by + choices.length) % choices.length];
}

/**
 * What was picked for the raid being got ready, beside who and what goes
 * (`DeploymentFlow`). It lasts as long as the visit to the hall, as those do.
 */
export interface RaidPicks {
  /** A darker sky to wait for (`base/raidSky.ts`), or none: the player's own clock. */
  readonly sky?: WindowLight;
  /** The mission, a job's id, or nothing (`hub/raidAim.ts`); undefined for the job Oak has just given, else the mission in hand and else the board's own job. */
  readonly aim?: string;
}

/** What `aimAt` hands back for a mission: with the errand it is. */
export type MissionAt = AimMission & { readonly errand: MissionErrand };

export class RaidOutlook {
  private readonly game: RestoredGame;
  private readonly picks: RaidPicks;
  private readonly now: () => Date;

  public constructor(game: RestoredGame, picks: RaidPicks, now: () => Date = () => new Date()) {
    this.game = game;
    this.picks = picks;
    this.now = now;
  }

  // -- the sky and the clock ----------------------------------------------------

  /** Whether this raid waits on the rim for a darker sky, and can. */
  public get waitingForSky(): boolean {
    return this.picks.sky !== undefined && this.darkerSkies.includes(this.picks.sky);
  }

  /** The sky a raid jumped now will have: the one waited for, else the player's own clock. */
  public get light(): WindowLight {
    return this.waitingForSky ? raidSky(this.now(), this.picks.sky) : windowLight(this.now());
  }

  /** What Joy's healing takes off it, clamped as the clock clamps it, so what is said was taken off is what was. */
  public get pendingRecoveryMs(): number {
    return clampPendingRecoveryMs(this.game.pendingRecoveryMs);
  }

  /**
   * The clock the next raid starts with, once recovery is taken out of it.
   *
   * An explorer run gets `PLAYTEST_RAID_DURATION_MS` instead, and gets it
   * whole: recovery is priced as a share of a raid, and a mode whose point is
   * an unhurried look at a map must not be able to be pulled out of one.
   */
  public get clockMs(): number {
    return isPlaytestRun()
      ? PLAYTEST_RAID_DURATION_MS
      : clockAfterWaiting(raidClockAfterRecovery(raidClockFor(this.game.raidProgress), this.pendingRecoveryMs), this.waitingForSky);
  }

  /** The skies there are to pick from: now, and each darker one that can be waited for. */
  public get skies(): readonly (WindowLight | undefined)[] {
    return [undefined, ...this.darkerSkies];
  }

  /** The darker skies this raid can be held back for: none on a save's first few, whose short clock has no minute to spare, nor for an explorer. */
  private get darkerSkies(): readonly WindowLight[] {
    return isPlaytestRun() || isOpeningRaid(this.game.raidProgress) ? [] : waitableSkies(this.now());
  }

  /** The next sky along, picked. */
  public skyStepped(by: -1 | 1): RaidPicks {
    return { ...this.picks, sky: cycleChoice(this.skies, this.waitingForSky ? this.picks.sky : undefined, by) };
  }

  // -- what it is for -----------------------------------------------------------

  /**
   * The jobs a raid inserting here may carry (`jobsForMap`), none on a first
   * raid, with one the chest can fill and that fits this raid from this
   * landing offered first (`jobsTheChestCanFillFirst`, `jobsThatFitFirst`). Until Oak's Lab wakes, Oak reads one job at the
   * rail; his cork board is where the rest are pinned (the guided-missions
   * plan, "Free play after mission 2").
   */
  public jobsAt(insertionId: RunInsertionId): readonly RaidContract[] {
    const progress = this.game.raidProgress;
    // The first raid is for finding out what a raid is (`hub/firstRaid.ts`), and
    // until JOY has said what she wants there is nothing else to be out for.
    if (isFirstRaid(progress) || pidgeyStep(progress) !== null) {
      return [];
    }
    const landing = requireInsertion(insertionId);
    const jobs = jobsTheChestCanFillFirst(
      jobsThatFitFirst(jobsForMap(landing.mapId, progress), landing.position, progress, this.clockMs),
      (itemId) => spareAtBase(this.game, itemId),
    );
    return this.labAwake ? jobs : jobs.slice(0, 1);
  }

  /** Whether Oak's Lab, and his cork board in it, is out of the harbour's cloud: its mission is home. */
  public get labAwake(): boolean {
    return isPlaytestRun() || cloudBanksEarned(this.game.raidProgress) > cloudBankIndex('lab');
  }

  /**
   * The mission a raid inserting here can be out for (`missionToFollow`): the
   * one in hand whose thing this raid lays, on the map it lands on. The
   * explorer's walk and a maker's try are out for none.
   */
  public missionAt(insertionId: RunInsertionId): MissionAt | undefined {
    if (isPlaytestRun()) {
      return undefined;
    }
    const mapId = requireInsertion(insertionId).mapId;
    // A thing lost with the last raid waits in its bag where the player fell,
    // and the mission goes on there: the rim offered THE CASE once MISSION 2's
    // key went down with the pack, and the compass went to the job (missions
    // first-hour playtest, 6 Dec 2026).
    const waiting = this.errandsWaitingInTheHaul(mapId);
    const mission = missionToFollow(this.game.raidProgress, [...this.errandsLaidOn(mapId), ...waiting]);
    if (!mission || mission.errand.mapId !== mapId) {
      return undefined;
    }
    const inTheLostHaul = waiting.some((errand) => errand.id === mission.errand.id) ? { inTheLostHaul: mission.errand.itemId } : {};
    const alone = isFreeRoam(this.game.raidProgress) ? {} : { alone: true as const };
    return { errandId: mission.errand.id, held: mission.held, errand: mission.errand, ...alone, ...inTheLostHaul };
  }

  /** The gym a raid inserting here can be out for: the next to beat, on the map it lands on, with the missions done. */
  public gymAt(insertionId: RunInsertionId): AimGym | undefined {
    if (isPlaytestRun()) {
      return undefined;
    }
    const { raidProgress } = this.game;
    const gym = gymOnTheGlass(raidProgress, getWorldMap(requireInsertion(insertionId).mapId));
    return gym && { ...gym, leads: gymLeads(raidProgress) };
  }

  /** What a raid inserting here is out for, as picked (`hub/raidAim.ts`). */
  public aimAt(insertionId: RunInsertionId): RaidAim {
    return aimChosen(this.missionAt(insertionId), this.jobsAt(insertionId), this.picks.aim ?? this.jobJustGiven, this.gymAt(insertionId));
  }

  /** The job Oak gave since the last raid went down (`JobGiven`): what this one is for, unless something else is picked. */
  private get jobJustGiven(): string | undefined {
    const { jobGiven } = this.game.raidProgress;
    return jobGiven?.raids === raidsDeployed(this.game.raidProgress) ? jobGiven.id : undefined;
  }

  /** Whether what it is out for is a job longer than this raid's clock, from this landing. */
  public jobTooLong(insertionId: RunInsertionId): boolean {
    const aim = this.aimAt(insertionId);
    return (
      !isPlaytestRun() &&
      aim.kind === 'job' &&
      !jobFitsTheRaid(aim.contract, requireInsertion(insertionId).position, this.game.raidProgress, this.clockMs)
    );
  }

  /** Everything it could be out for (`aimChoices`): the mission in hand, each job on offer, and nothing. */
  public aimsAt(insertionId: RunInsertionId): readonly string[] {
    return aimChoices(this.missionAt(insertionId), this.jobsAt(insertionId), this.gymAt(insertionId));
  }

  /** The next thing along to be out for, picked. */
  public aimStepped(insertionId: RunInsertionId, by: -1 | 1): RaidPicks {
    const current = aimChoiceOf(this.aimAt(insertionId), this.missionAt(insertionId), this.jobsAt(insertionId)) ?? '';
    return { ...this.picks, aim: cycleChoice(this.aimsAt(insertionId), current, by) };
  }

  /** What a raid onto this map lays of what the people at base are waiting on (`errandsToLay`), as `startRun` hands it over. */
  public errandsLaidOn(mapId: string): readonly Errand[] {
    return errandsToLay(
      this.game.raidProgress,
      (itemId) => this.heldOrOnTheMachine(itemId) + this.waitingInTheHaul(itemId, mapId),
      (speciesId) => this.pokedexOwns(speciesId),
    );
  }

  /** The favours in hand whose thing lies in the last raid's lost haul on this map, and is not at base (`run/lostHaul.ts`). */
  private errandsWaitingInTheHaul(mapId: string): readonly Errand[] {
    return errandsInHand(this.game.raidProgress).filter(
      (errand) => this.waitingInTheHaul(errand.itemId, mapId) > 0 && this.heldOrOnTheMachine(errand.itemId) === 0,
    );
  }

  /** How many of a thing the save holds: the vault's, and one on Oak's fossil machine. */
  public heldOrOnTheMachine(itemId: string): number {
    return this.game.stash.itemCount(itemId) + (this.game.raidProgress.fossil?.itemId === itemId ? 1 : 0);
  }

  /** How many of a thing lie waiting where the last raid fell, if that is on this map (`run/lostHaul.ts`). */
  private waitingInTheHaul(itemId: string, mapId: string): number {
    const haul = this.game.raidProgress.lostHaul;
    return haul?.mapId === mapId ? (haul.items.find((piece) => piece.itemId === itemId)?.quantity ?? 0) : 0;
  }

  /** Whether the Pokédex owns a kind: the save's register and the vault's own. */
  private pokedexOwns(speciesId: string): boolean {
    const dexId = getSpeciesById(speciesId)?.dexId;
    return dexId !== undefined && pokedexOwned(this.game.raidProgress.pokedexOwned, this.game.stash).includes(dexId);
  }
}
