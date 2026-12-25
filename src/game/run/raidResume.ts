import type { SaveManager } from '../save/SaveManager';
import { raidResumePlanPrefix } from '../save/SaveManager';
import type { WrittenField } from '../pokemon/battle/fieldWritten';
import type { PrimaryStatus } from '../pokemon/battle/status';
import type { ActiveRunSession } from './RunSession';
import type { RaidCarriage } from './raidCarriage';
import type { RaidCutOff } from './cutOffTalk';
import { raidHeartbeat, takenUpRaidId } from './raidInFlight';
import { objectivesForContract } from '../objectives/RunObjectives';
import type { RunPlan } from './runGeneration';
import { decodeRaidSnapshot, encodeRaidSnapshot, type RaidSnapshotGraph } from './raidSnapshot';

/**
 * A raid survives the page it is played in.
 *
 * A raid used to live only in memory, so a reload, a crash or a tab the browser
 * threw away to save memory was settled as abandoned and cost the pack (the
 * critic's review, problem 2) - and the same gap was a way out of anything going
 * wrong, a losing fight included, for anybody who pressed F5 (problem 44). Now
 * the raid is written down as it is played and taken up again where it stood.
 *
 * The rules, which are what make it impossible to use as an undo:
 *
 * 1. **What is written is the whole raid**: everything a fight carries through
 *    (`RaidCarriage`, the run session, the clock, the hunters) and the raid's
 *    own random streams where they have got to, so a step retraced after a
 *    reload meets what it met before. It is written beside the save, never in
 *    it, and only while the save still holds that raid in flight.
 * 2. **It is never behind anything that cannot be taken back.** A fight is
 *    written as it starts - or as it is promised behind a line, a standing
 *    Pokemon's cry or a bite - so a reload puts the player back in that fight,
 *    never on the tile before it. Each turn is written the moment it is
 *    resolved, before a line of it is shown, with every foe as last seen and
 *    whoever was out, so a turn seen going badly cannot be chosen again and a
 *    foe knocked out stays knocked out. A turn that loses the fight is written
 *    as lost, and taken up it is the wipe it was; one that wins it is written
 *    as won, and taken up it is that win, its experience paid once and any
 *    evolution it set going asked again. A catch, a legend's one throw and a
 *    getaway are written as the world they hand back to, the getaway's price
 *    paid and what the fight beat or caught marked so, and taken up the world
 *    settles that fight as it would have on the way back. The walk between is written about once
 *    a second and whenever the page is hidden, reloaded or frozen, so the most a
 *    crash costs is a second of walking - and it costs the clock that second
 *    back with it, so nothing is gained.
 * 3. **One page plays a raid.** A raid being played in another window is left
 *    to that window, as before; a page that takes a raid up gives it a new id,
 *    so a window that was only frozen and wakes finds its raid settled
 *    elsewhere and stops, rather than playing it twice.
 * 4. **A record that cannot be trusted is not taken up.** One from another
 *    version of the record, for another raid, that will not read back, or that
 *    could not be brought up to date when it was last written (it is taken away
 *    then) is settled as abandoned, exactly as before there was a record.
 *
 * What was being said as the page went is written with the raid (`RaidCutOff`),
 * and it is said again from the line that was cut off.
 *
 * It is written first as JUMP is pressed (`writeFallResume`), because the raid
 * is the save's from then on and the map is five seconds away: a page that went
 * on the way down used to leave a raid nothing had written, settled as
 * abandoned, and cost a new player the pack on a raid they never set foot in
 * (the veteran of 22 Dec 2026). Taken up, they come down where they were falling to.
 *
 * A fight taken up is the fight as its last resolved turn left it, the field
 * included (`pokemon/battle/fieldWritten.ts`): stat stages, confusion, a seed
 * sown, a FOCUS BAND spent, a turn owed to HYPER BEAM, how many getaways were
 * tried and who has faced whom. It let those go until 25 Dec 2026, because both
 * sides lost them alike; but whoever reloads picks when. And time away from the
 * page is not charged to the clock, as time in the pack or the team screen is not.
 */

/** The shape of the record. A record of any other shape is not taken up. */
export const RAID_RESUME_VERSION = 1;

/** How often the walk is written down, at most, while the raid is being played. */
export const RAID_RESUME_EVERY_MS = 1_000;

/** What a resolved turn left a Pokemon on the other side with. */
export interface FoeState {
  readonly hp: number;
  readonly status: PrimaryStatus | null;
  readonly sleepTurns: number;
  readonly pp: readonly number[];
}

/** A fight as the last resolved turn left it, beyond what its payload names. */
export interface FightState {
  /** The other side, in the order the fight holds it. */
  readonly foes: readonly FoeState[];
  /** Which of the party was out, when it was not the first that can stand. */
  readonly lead?: number;
  /** A won fight whose reward was already paid. */
  readonly rewarded?: boolean;
  /**
   * The party, by place, whose evolution a won fight set going and had not yet
   * seen through or been stopped on: asked again when the fight is taken up,
   * because FireRed asks only on a level gained and the level is already paid
   * (the reload hunt, 3 Dec 2026).
   */
  readonly evolving?: readonly number[];
  /** Everything the fight had on its field, for one still being fought. */
  readonly field?: WrittenField;
  /** How many times getting away from it has failed. */
  readonly getaways?: number;
  /** For each of the other side, which of the party had faced it and so shares what it pays. */
  readonly faced?: readonly (readonly number[])[];
}

/** Which screen the raid was on, and so which one it is taken up on. */
export type ResumeScene = 'world' | 'battle';

interface RaidResumeRecord {
  readonly v: number;
  readonly raidId: string;
  readonly scene: ResumeScene;
  readonly data: RaidSnapshotGraph;
  /** A fight's own state, for a record on the battle. */
  readonly fight?: FightState;
  /** A record on the world written by a fight as it ended, before the world came back from it. */
  readonly fightOver?: true;
  /** A record written as JUMP was pressed, before the world was there to write one. */
  readonly falling?: true;
}

/** What a record says of how it was written, beyond the raid itself. */
type RecordMarks = Pick<RaidResumeRecord, 'fight' | 'fightOver' | 'falling'>;

interface RaidPlanRecord {
  readonly raidId: string;
  readonly graph: RaidSnapshotGraph;
}

/** A scene's payload with a raid in it - the world's, or a fight's - and what the page going would cut short of it. */
type RaidPayload = Partial<RaidCarriage> & RaidCutOff;

/** A raid read back, ready to be started on the scene it was on. */
export interface TakenUpRaid {
  readonly scene: ResumeScene;
  readonly data: RaidPayload & { readonly runSession: ActiveRunSession };
  readonly fight?: FightState;
  /**
   * The world was written by a fight as it ended (`writeFightOverResume`): the
   * fight happened and the world never came back from it, so taken up, the
   * world settles it. Any other record on the world is the world as it was
   * walked, and taking it up settles no fight - a reload is not one.
   */
  readonly fightOver?: true;
  /** The page went during the jump (`writeFallResume`): taken up, they are still to land. */
  readonly falling?: true;
}

/**
 * Writes the raid down. False when nothing was written: no raid id (the
 * explorer's walk, a maker's try), the save no longer holds the raid, or
 * storage refused it. Never throws: a raid that cannot be written down is still
 * played, and settled as abandoned if the page goes.
 */
export function writeRaidResume(
  saves: SaveManager,
  scene: ResumeScene,
  data: RaidPayload,
  fight?: FightState,
): boolean {
  return writeRecord(saves, scene, data, fight === undefined ? {} : { fight });
}

/**
 * Writes the raid down as the world a fight hands back to, for an ending that
 * cannot be played again (a catch, a getaway, a legend's one throw), marked as
 * written by that fight: taken up, the world settles the fight - the pack hears
 * it - as it would have on the way back. Without the mark, a reload anywhere
 * on the map was a fight: the district's hunter came straight for the player
 * and the grass round them hid nobody for a minute (the reload hunt, 3 Dec 2026).
 */
export function writeFightOverResume(saves: SaveManager, data: RaidPayload): boolean {
  return writeRecord(saves, 'world', data, { fightOver: true });
}

/**
 * Writes the raid down as JUMP is pressed, before there is a world to write it:
 * what the world is about to be started with, marked as nobody having landed.
 * The world writes over it from its own first frame.
 */
export function writeFallResume(saves: SaveManager, data: RaidPayload): boolean {
  return writeRecord(saves, 'world', data, { falling: true });
}

function writeRecord(
  saves: SaveManager,
  scene: ResumeScene,
  data: RaidPayload,
  extra: RecordMarks,
): boolean {
  const session = data.runSession;
  const raidId = session?.raidId;
  if (!session || raidId === undefined) {
    return false;
  }
  try {
    const plan = session.plan;
    // The plan is written once a raid, and the objectives - which carry the
    // rule each is measured by - are the plan's contract's, read back from it.
    if (!sameIds(session.objectives, objectivesOf(plan))) {
      throw new Error('This raid\'s objectives are not its contract\'s, and could not be read back.');
    }
    const named = new Map<object, string>([
      ...(plan ? [[plan, 'plan'] as const] : []),
      [session.objectives, 'objectives'] as const,
    ]);
    const record: RaidResumeRecord = {
      v: RAID_RESUME_VERSION,
      raidId,
      scene,
      data: encodeRaidSnapshot(data, named),
      ...extra,
    };
    return saves.writeRaidResume(raidId, JSON.stringify(record), () => {
      const written: RaidPlanRecord = { raidId, graph: encodeRaidSnapshot(plan ?? null) };
      return JSON.stringify(written);
    });
  } catch (error) {
    // Something in the raid nobody said how to write: it is played on, and the
    // stale record is not left to be taken up.
    console.error(error);
    saves.clearRaidResume();
    return false;
  }
}

/**
 * The scene a raid taken up is started on, and what it is started with: a
 * fight is handed its own state as `resumed`; the world is told it is taken
 * up, and whether a fight wrote it as it ended (`TakenUpRaid.fightOver`). One
 * whose page went during the jump is not taken up part-way through anything:
 * the world is started as the jump would have started it.
 *
 * `givenUp` is a raid the player gave up from the title: it is always the
 * world that is started, whatever the raid was in the middle of, and the
 * world's first and last act is to lose it (`WorldScene.resolveExpiredRun`).
 */
export function takenUpStart(
  taken: TakenUpRaid,
  givenUp = false,
):
  | { readonly key: 'battle'; readonly data: TakenUpRaid['data'] & { readonly resumed: Partial<FightState> } }
  | { readonly key: 'world'; readonly data: TakenUpRaid['data'] & { readonly resumed: true; readonly fightOver?: true; readonly givenUp?: true } }
  | { readonly key: 'world'; readonly data: TakenUpRaid['data'] & { readonly droppedIn: true } } {
  if (givenUp) {
    return { key: 'world', data: { ...taken.data, resumed: true, givenUp: true } };
  }
  if (taken.falling) {
    return { key: 'world', data: { ...taken.data, droppedIn: true } };
  }
  return taken.scene === 'battle'
    ? { key: 'battle', data: { ...taken.data, resumed: taken.fight ?? {} } }
    : { key: 'world', data: { ...taken.data, resumed: true, ...(taken.fightOver ? { fightOver: true } : {}) } };
}

/**
 * Reads the raid in flight back, if it was written down and can be trusted,
 * and hands it to this page: a new id for the raid, and this page's heartbeat
 * for it. Null when there is nothing to take up, and then the raid in flight
 * (if any) is the base's to settle as abandoned, as it always was.
 *
 * `liveElsewhere` is asked first: a raid another window is playing is that
 * window's.
 */
export function takeUpRaid(saves: SaveManager, liveElsewhere: (raidId: string) => boolean): TakenUpRaid | null {
  const raid = saves.load()?.raidInFlight;
  if (!raid) {
    saves.clearRaidResume();
    return null;
  }
  if (liveElsewhere(raid.id)) {
    return null;
  }
  const written = saves.readRaidResume();
  const read = written ? readRecords(written.record, written.plan, raid.id) : null;
  if (!read) {
    saves.clearRaidResume();
    return null;
  }
  const newId = takenUpRaidId(raid.id);
  if (!saves.handOverRaidInFlight(raid.id, newId)) {
    return null;
  }
  // The session is the raid's one object, carried through every fight: its id
  // is what every ending settles, so it is the new one from here.
  (read.data.runSession as { raidId?: string }).raidId = newId;
  raidHeartbeat.start(newId, () => saves.raidInFlightId() === newId);
  // Written again at once under the new id, so a second reload takes this up -
  // as what it was, so a fight it owed settling is still owed, and so is a landing.
  writeRecord(saves, read.scene, read.data, {
    ...(read.fight ? { fight: read.fight } : {}),
    ...(read.fightOver ? { fightOver: true } : {}),
    ...(read.falling ? { falling: true } : {}),
  });
  return read;
}

/**
 * What a raid's ending tells its result screen when the save no longer holds
 * it: settled elsewhere, and whether that was another window taking it up
 * where this one left it rather than settling it as abandoned.
 */
export function elsewhereFacts(
  settledElsewhere: boolean,
  raidId: string | undefined,
  saves: SaveManager,
): { settledElsewhere?: true; takenUpElsewhere?: true } {
  if (!settledElsewhere) {
    return {};
  }
  return saves.raidTakenUpElsewhere(raidId) ? { settledElsewhere: true, takenUpElsewhere: true } : { settledElsewhere: true };
}

function objectivesOf(plan: RunPlan | undefined): ActiveRunSession['objectives'] {
  return plan?.contract ? objectivesForContract(plan.contract) : [];
}

function sameIds(a: readonly { readonly id: string }[], b: readonly { readonly id: string }[]): boolean {
  return a.length === b.length && a.every((each, index) => each.id === b[index]?.id);
}

function readRecords(recordText: string, planText: string, raidId: string): TakenUpRaid | null {
  try {
    if (!planText.startsWith(raidResumePlanPrefix(raidId))) {
      return null;
    }
    const record = JSON.parse(recordText) as Partial<RaidResumeRecord>;
    if (
      record.v !== RAID_RESUME_VERSION ||
      record.raidId !== raidId ||
      (record.scene !== 'world' && record.scene !== 'battle') ||
      typeof record.data !== 'object' ||
      record.data === null
    ) {
      return null;
    }
    const plan = JSON.parse(planText) as RaidPlanRecord;
    const decodedPlan = decodeRaidSnapshot(plan.graph) as RunPlan | null;
    const data = decodeRaidSnapshot(record.data, {
      plan: decodedPlan,
      objectives: objectivesOf(decodedPlan ?? undefined),
    }) as RaidPayload;
    const session = data.runSession;
    const falling = record.scene === 'world' && record.falling === true;
    // Nobody still falling has stood anywhere: they land where the plan says.
    if (!session || session.raidId !== raidId || !data.party || !data.bag || !(falling ? session.plan : data.returnLocation)) {
      return null;
    }
    return {
      scene: record.scene,
      data: data as TakenUpRaid['data'],
      ...(record.fight && Array.isArray(record.fight.foes) ? { fight: record.fight } : {}),
      ...(record.scene === 'world' && record.fightOver === true ? { fightOver: true } : {}),
      ...(falling ? { falling: true } : {}),
    };
  } catch (error) {
    console.error(error);
    return null;
  }
}

/**
 * Whoever is playing the raid in this page, asked to write it down when the
 * page is about to go: hidden (where a browser may throw it away to save
 * memory), frozen, or unloaded.
 */
let writer: (() => void) | null = null;
let listening = false;

/** Stops `write` being asked, if it is still the one asked: a scene going hands over to the next. */
export function clearRaidResumeWriter(write: () => void): void {
  if (writer === write) {
    writer = null;
  }
}

/**
 * Writes the raid down now, if one is being played in this page: what the
 * flight recorder asks just before it copies the game's storage, so the copy
 * holds the raid as it stands rather than as it stood up to a second ago
 * (`feedback/flightRecorder.ts`). Writing it down changes nothing in the raid.
 */
export function writeRaidNow(): void {
  writer?.();
}

/** Says who writes the raid down when the page goes; null when nobody is playing one here. */
export function setRaidResumeWriter(write: (() => void) | null): void {
  writer = write;
  if (listening || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  listening = true;
  const now = (): void => writer?.();
  window.addEventListener('pagehide', now);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      now();
    }
  });
  document.addEventListener('freeze', now);
}
