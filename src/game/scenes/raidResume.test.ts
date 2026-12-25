import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false, KeyCodes: new Proxy({}, { get: () => 0 }) } },
    Scale: { Events: { RESIZE: 'resize' } },
  },
}));

/** The battle's text box, as the lines it was handed: the one a player reads is the last. */
vi.mock('../ui/DialogBox', () => ({
  DialogBox: class {
    public static readonly shown: string[] = [];
    public visible = true;
    public isCurrentMessageComplete = true;
    public shownText = '';
    public showMessage(line: string): void {
      this.shownText = line;
      (this.constructor as unknown as { shown: string[] }).shown.push(line);
    }
    public showMessages(lines: readonly string[]): void {
      lines.forEach((line) => this.showMessage(line));
    }
    public holdWithNote(): void {}
    public setVisible(): this {
      return this;
    }
    public advance(): void {}
    public skip(): void {}
    public update(): void {}
  },
}));

import { Bag } from '../items';
import { CHARMANDER, PIDGEY, Pokemon, PokemonParty, experienceForLevel } from '../pokemon';
import { getSpeciesById } from '../pokemon/species';
import { RELEASE_ARMING_MS } from '../ui/spatialFocus';
import { createBattleState, type BattleState } from '../pokemon/battle/battleEngine';
import { createHunterState } from '../world/hunter';
import { DialogBox } from '../ui/DialogBox';
import { activeRunManager, RunPhase } from '../run';
import type { RaidCarriage } from '../run/raidCarriage';
import { raidHeartbeat } from '../run/raidInFlight';
import { elsewhereFacts, RAID_RESUME_VERSION, takenUpStart, takeUpRaid, writeFightOverResume, writeRaidResume } from '../run/raidResume';
import { createStartingStash } from '../stash';
import type { DeploymentFlow } from '../hub';
import { RAID_RESUME_SUFFIX, SAVE_KEY, SaveManager, type StorageLike } from '../save/SaveManager';
import { HubScene } from './HubScene';
import { arrivalSettlesAFight, raidTakenUpLine, WorldScene } from './WorldScene';
import { BattleScene, FIGHT_TAKEN_UP_LINE } from './BattleScene';
import type { ActiveRunSession, RaidLocation } from '../run/RunSession';
import type { WorldEntity } from '../world/npcs';
import { FIRST_CATCH_SPECIES, firstCatchAgainLine } from '../world/firstCatch';
import { wordsOf, type RaidCutOff, type WorldLine } from '../run/cutOffTalk';
import { RAID_CONTRACTS } from '../objectives/contracts';
import { objectivesForContract } from '../objectives/RunObjectives';

/**
 * A raid survives the page it is played in (`run/raidResume.ts`): written down
 * as it is played, taken up where it stood, and never a way back to before
 * anything. Each case deploys through the hub's own `startRun` and reads only
 * what the next page could - the storage.
 */

class MemoryStorage implements StorageLike {
  public readonly values = new Map<string, string>();
  public refuse: ((key: string) => boolean) | null = null;

  public getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    if (this.refuse?.(key)) {
      throw new Error('QuotaExceededError');
    }
    this.values.set(key, value);
  }

  public removeItem(key: string): void {
    this.values.delete(key);
  }
}

interface HubInternals {
  init(): void;
  startRun(): void;
  readonly flow: DeploymentFlow;
}

function seedSave(storage: MemoryStorage, level = 9): void {
  const stash = createStartingStash();
  const charmander = new Pokemon(CHARMANDER, level);
  charmander.takeDamage(6);
  stash.addPokemon(charmander, 'charmander-1');
  stash.addItem('potion', 5);
  new SaveManager(storage).save({
    party: new PokemonParty(),
    mapId: 'pallet-town',
    position: { x: 6, y: 8 },
    bag: new Bag(),
    stash,
  });
}

/** Deploys a Charmander with four Potions, and hands back the world the jump starts. */
function deploy(storage: MemoryStorage, plansItsOwn = false): RaidCarriage {
  const start = vi.fn();
  const hub = Object.create(HubScene.prototype) as HubInternals;
  Object.assign(hub as unknown as Record<string, unknown>, {
    cameras: { main: { fadeIn: vi.fn(), fadeOut: vi.fn(), once: (_event: string, then: () => void) => then() } },
    scene: { start },
    saveManager: new SaveManager(storage),
    counterCounts: new Map<string, number>(),
    time: { delayedCall: vi.fn() },
    overlay: {
      root: { innerHTML: '', classList: { toggle: () => false, add: () => undefined, remove: () => undefined, contains: () => false }, querySelector: () => null, querySelectorAll: () => [] },
      focus: vi.fn(),
      refocus: vi.fn(),
      redraw(markup: string) {
        this.root.innerHTML = markup;
      },
    },
  });
  hub.init();
  hub.flow.togglePokemon('charmander-1');
  hub.flow.setItemQuantity('poke-ball', 0);
  hub.flow.setItemQuantity('potion', 4);
  for (let step = 0; step < 8 && hub.flow.step !== 'confirm'; step += 1) {
    if (hub.flow.advance() !== undefined) {
      break;
    }
  }
  hub.startRun();
  // Written as the jump began, the plan once and for good: a case here that
  // sends its own plan out has the world write the raid down from nothing.
  if (plansItsOwn) {
    new SaveManager(storage).clearRaidResume();
  }
  const world = start.mock.calls.find(([key]) => key === 'world')?.[1] as Partial<RaidCarriage> | undefined;
  expect(world?.runSession?.raidId).toBeTruthy();
  // The world packs the rest of the carriage as it is built.
  return {
    party: world!.party!,
    bag: world!.bag!,
    caughtPokemonStash: [],
    runSession: world!.runSession,
    defeatedTrainerIds: [],
    unclaimedBossGear: [],
    collectedLootIds: [],
    seenPrizeIds: [],
    activatedPoiIds: [],
    hunterState: { spawned: false, defeated: false },
    rivalAceShown: false,
    packedCatch: null,
    joy: null,
    returnLocation: { mapId: 'floodplain-relay', position: { x: 4, y: 5 }, facing: 'up' },
  };
}

const nobodyElse = (): boolean => false;
const recordKey = `${SAVE_KEY}${RAID_RESUME_SUFFIX}`;

describe('a raid taken up after the page it was in went', () => {
  beforeEach(() => {
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
  });

  afterEach(() => {
    raidHeartbeat.stop();
  });

  it('comes back as it stood, under a new id, with nothing settled', () => {
    const storage = new MemoryStorage();
    seedSave(storage);
    const raid = deploy(storage);
    const before = new SaveManager(storage).load()!;
    // A few things happen out there: a Potion drunk, the lead hurt, a minute gone.
    raid.bag.remove('potion', 1);
    raid.party.pokemon[0].takeDamage(3);
    raid.runSession!.manager.tick(60_000);
    const hpOut = raid.party.pokemon[0].currentHp;
    expect(writeRaidResume(new SaveManager(storage), 'world', raid)).toBe(true);

    const taken = takeUpRaid(new SaveManager(storage), nobodyElse);

    expect(taken?.scene).toBe('world');
    expect(taken?.data.returnLocation).toEqual(raid.returnLocation);
    expect(taken?.data.bag?.count('potion')).toBe(3);
    expect(taken?.data.party?.pokemon[0]?.currentHp).toBe(hpOut);
    expect(taken?.data.runSession.manager.snapshot().elapsedMs).toBe(60_000);
    const after = new SaveManager(storage).load()!;
    expect(after.raidInFlight?.id).toBe(taken?.data.runSession.raidId);
    expect(after.raidInFlight?.id).not.toBe(raid.runSession!.raidId);
    // Nothing was settled: the vault is the vault the raid left.
    expect(after.stash.listItems()).toEqual(before.stash.listItems());
    expect(after.raidInFlight?.pokemonIds).toEqual(['charmander-1']);
  });

  it('carries a contract, whose objectives are read back from it rather than written', () => {
    const storage = new MemoryStorage();
    seedSave(storage);
    const deployed = deploy(storage, true);
    const contract = RAID_CONTRACTS[0];
    const session = { ...deployed.runSession!, plan: { ...deployed.runSession!.plan!, contract }, objectives: objectivesForContract(contract) };
    expect(writeRaidResume(new SaveManager(storage), 'world', { ...deployed, runSession: session })).toBe(true);
    const taken = takeUpRaid(new SaveManager(storage), nobodyElse);
    expect(taken?.data.runSession.plan?.contract?.id).toBe(contract.id);
    expect(taken?.data.runSession.objectives.map((objective) => objective.id)).toEqual(session.objectives.map((objective) => objective.id));
    expect(taken?.data.runSession.objectives[0]?.progress(taken.data.runSession.manager.snapshot())).toBeDefined();
  });

  it('knows the raid room it was played in (two friends on their first night, 23 Dec 2026)', () => {
    const storage = new MemoryStorage();
    seedSave(storage);
    const raid = deploy(storage);
    const room = { code: 'BHRK', mapId: 'greystone-vale', role: 'guest' as const, me: '11111111-1111-4111-8111-111111111111', hostName: 'ASH', seed: 7 };
    raid.runSession!.room = room;
    writeRaidResume(new SaveManager(storage), 'world', raid);
    expect(takeUpRaid(new SaveManager(storage), nobodyElse)?.data.runSession.room).toEqual(room);
  });

  it('takes a raid up again and again, never settling it', () => {
    const storage = new MemoryStorage();
    seedSave(storage);
    writeRaidResume(new SaveManager(storage), 'world', deploy(storage));
    const first = takeUpRaid(new SaveManager(storage), nobodyElse);
    const second = takeUpRaid(new SaveManager(storage), nobodyElse);
    expect(second?.data.returnLocation).toEqual(first?.data.returnLocation);
    expect(new SaveManager(storage).load()?.raidInFlight?.id).toBe(second?.data.runSession.raidId);
  });

  it('leaves the page it was taken from holding nothing: no write, no ending', () => {
    const storage = new MemoryStorage();
    seedSave(storage);
    const raid = deploy(storage);
    const oldId = raid.runSession!.raidId!;
    writeRaidResume(new SaveManager(storage), 'world', raid);
    const taken = takeUpRaid(new SaveManager(storage), nobodyElse)!;
    const record = storage.getItem(recordKey);

    // The old page wakes - it was only frozen - and plays on: it writes for its
    // own id, which the save no longer holds, and its ending is not the raid's.
    expect(raid.runSession!.raidId).toBe(oldId);
    expect(writeRaidResume(new SaveManager(storage), 'world', raid)).toBe(false);
    expect(storage.getItem(recordKey)).toBe(record);
    expect(new SaveManager(storage).ownsRaid(oldId)).toBe(false);
    expect(new SaveManager(storage).ownsRaid(taken.data.runSession.raidId)).toBe(true);
    // And its result screen says the raid went on elsewhere, not that it was lost.
    expect(elsewhereFacts(true, oldId, new SaveManager(storage))).toEqual({ settledElsewhere: true, takenUpElsewhere: true });
    new SaveManager(storage).settleAbandonedRaid();
    expect(elsewhereFacts(true, oldId, new SaveManager(storage))).toEqual({ settledElsewhere: true });
    expect(elsewhereFacts(false, oldId, new SaveManager(storage))).toEqual({});
  });

  it('is not taken up while another window is playing it', () => {
    const storage = new MemoryStorage();
    seedSave(storage);
    const raid = deploy(storage);
    writeRaidResume(new SaveManager(storage), 'world', raid);
    expect(takeUpRaid(new SaveManager(storage), () => true)).toBeNull();
    expect(new SaveManager(storage).load()?.raidInFlight?.id).toBe(raid.runSession!.raidId);
  });

  it('writes a fight down as its own, the other side as the last turn left it', () => {
    const storage = new MemoryStorage();
    seedSave(storage);
    const raid = deploy(storage);
    const fight = { foes: [{ hp: 4, status: 'poison' as const, sleepTurns: 0, pp: [30, 20] }], lead: 1, rewarded: true };
    writeRaidResume(new SaveManager(storage), 'battle', { ...raid, wild: { speciesId: 'pidgey', level: 3, shiny: false } } as RaidCarriage, fight);
    const taken = takeUpRaid(new SaveManager(storage), nobodyElse);
    expect(taken?.scene).toBe('battle');
    expect((taken?.data as { wild?: unknown }).wild).toEqual({ speciesId: 'pidgey', level: 3, shiny: false });
    expect(taken?.fight).toEqual(fight);
  });

  it('is not taken up from a record it cannot trust, which is taken away', () => {
    const cases: Record<string, (storage: MemoryStorage) => void> = {
      garbled: (storage) => storage.setItem(recordKey, '{"v":1,"raidId":'),
      'another version': (storage) => {
        const record = JSON.parse(storage.getItem(recordKey)!) as Record<string, unknown>;
        storage.setItem(recordKey, JSON.stringify({ ...record, v: RAID_RESUME_VERSION + 1 }));
      },
      'another raid': (storage) => {
        const record = JSON.parse(storage.getItem(recordKey)!) as Record<string, unknown>;
        storage.setItem(recordKey, JSON.stringify({ ...record, raidId: 'an-earlier-raid' }));
      },
    };
    for (const [what, spoil] of Object.entries(cases)) {
      if (activeRunManager.phase === RunPhase.InRun) {
        activeRunManager.resolveEscape();
      }
      const storage = new MemoryStorage();
      seedSave(storage);
      const raid = deploy(storage);
      writeRaidResume(new SaveManager(storage), 'world', raid);
      spoil(storage);
      expect(takeUpRaid(new SaveManager(storage), nobodyElse), what).toBeNull();
      expect(storage.getItem(recordKey), what).toBeNull();
      // And so it is the base's to settle as abandoned, as before.
      expect(new SaveManager(storage).load()?.raidInFlight?.id, what).toBe(raid.runSession!.raidId);
    }
  });

  it('takes a record that could not be brought up to date away, rather than leave an old one', () => {
    const storage = new MemoryStorage();
    seedSave(storage);
    const raid = deploy(storage);
    expect(writeRaidResume(new SaveManager(storage), 'world', raid)).toBe(true);
    // Later, storage refuses the next write - after a fight went badly, say.
    storage.refuse = (key) => key === recordKey;
    raid.party.pokemon[0].takeDamage(5);
    expect(writeRaidResume(new SaveManager(storage), 'world', raid)).toBe(false);
    storage.refuse = null;
    expect(storage.getItem(recordKey)).toBeNull();
    expect(takeUpRaid(new SaveManager(storage), nobodyElse)).toBeNull();
  });

  it('writes nothing for a raid with no mark, and nothing once the raid is over', () => {
    const storage = new MemoryStorage();
    seedSave(storage);
    const raid = deploy(storage);
    const unmarked = { ...raid, runSession: { ...raid.runSession!, raidId: undefined } };
    expect(writeRaidResume(new SaveManager(storage), 'world', unmarked)).toBe(false);
    new SaveManager(storage).settleAbandonedRaid();
    expect(writeRaidResume(new SaveManager(storage), 'world', raid)).toBe(false);
    expect(takeUpRaid(new SaveManager(storage), nobodyElse)).toBeNull();
  });
});

interface LosingWorld {
  resolveExpiredRun(cause?: 'timer' | 'given-up'): void;
}

/** A raid with things found in it, taken up and lost where it stood: what the save holds after, and what its card is told. */
function lostAs(cause: 'timer' | 'given-up', found: (raid: RaidCarriage) => void = () => undefined) {
  // The raid taken up is a copy, so the page that deployed the last one still has it out.
  if (activeRunManager.phase === RunPhase.InRun) {
    activeRunManager.resolveEscape();
  }
  const storage = new MemoryStorage();
  seedSave(storage);
  const raid = deploy(storage);
  raid.bag.add('super-potion', 2);
  raid.party.pokemon[0].takeDamage(3);
  found(raid);
  writeRaidResume(new SaveManager(storage), 'battle', raid, { foes: [] });
  const start = takenUpStart(takeUpRaid(new SaveManager(storage), nobodyElse)!, cause === 'given-up');
  vi.stubGlobal('window', { localStorage: storage, addEventListener: vi.fn(), removeEventListener: vi.fn() });
  const showRunResult = vi.fn();
  const world = Object.create(WorldScene.prototype) as LosingWorld;
  Object.assign(world as object, {
    ...start.data,
    currentMap: { id: 'greystone-vale' },
    currentTile: { x: 9, y: 9 },
    pendingHubTransition: false,
    cameras: { main: { fadeOut: vi.fn() } },
    recordRaid: vi.fn(),
    bossesBeatenThisRaid: () => [],
    // The way they are lifted out of it is `theRise.test.ts`'s.
    wayUpFromHere: () => null,
    showRunResult,
  });
  world.resolveExpiredRun(cause);
  const saved = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: { raidLog: { ending: string }[] } };
  const [entry] = saved.raidProgress.raidLog;
  return { start, saved, entry, report: showRunResult.mock.calls[0][0] as { headline: string; cause?: string }, storage };
}

/**
 * The raid is the save's from the press of JUMP, and the map is five seconds
 * off: a page gone in between cost a new player the pack on a raid they never
 * set foot in (the veteran of 22 Dec 2026).
 */
describe('a page gone during the jump, before anybody has landed', () => {
  beforeEach(() => {
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
  });

  afterEach(() => {
    raidHeartbeat.stop();
  });

  it('comes down where it was falling to, with everything it packed, however often it goes', () => {
    const storage = new MemoryStorage();
    seedSave(storage);
    const raid = deploy(storage);
    const before = new SaveManager(storage).load()!;

    for (const page of ['the first', 'the second']) {
      const taken = takeUpRaid(new SaveManager(storage), nobodyElse)!;
      const start = takenUpStart(taken);
      expect(start.key, page).toBe('world');
      expect(start.data, page).toMatchObject({ droppedIn: true });
      expect(start.data, 'nobody has been anywhere to be back at').not.toHaveProperty('resumed');
      expect(start.data.returnLocation, page).toBeUndefined();
      expect(taken.data.runSession.plan?.insertion).toEqual(raid.runSession!.plan!.insertion);
      expect(taken.data.bag?.toJSON()).toEqual(raid.bag.toJSON());
      expect(taken.data.party?.pokemon.map((each) => each.currentHp)).toEqual(raid.party.pokemon.map((each) => each.currentHp));
      expect(taken.data.runSession.manager.snapshot().elapsedMs).toBe(0);
    }

    const after = new SaveManager(storage).load()!;
    expect(after.stash.listItems()).toEqual(before.stash.listItems());
    expect(after.raidProgress.raidLog).toEqual(before.raidProgress.raidLog);
    expect(new SaveManager(storage).settleAbandonedRaid((id) => id === after.raidInFlight?.id)).toBeNull();
  });

  it('can be given up from the title, which loses it as any raid is lost', () => {
    const storage = new MemoryStorage();
    seedSave(storage);
    deploy(storage);
    const start = takenUpStart(takeUpRaid(new SaveManager(storage), nobodyElse)!, true);
    expect(start.data).toMatchObject({ resumed: true, givenUp: true });
    expect(start.data).not.toHaveProperty('droppedIn');
  });

  it('is over once the world has written the raid down: that is taken up where it stood', () => {
    const storage = new MemoryStorage();
    seedSave(storage);
    writeRaidResume(new SaveManager(storage), 'world', deploy(storage));
    const taken = takeUpRaid(new SaveManager(storage), nobodyElse)!;
    expect(taken.falling).toBeUndefined();
    expect(takenUpStart(taken).data).toMatchObject({ resumed: true });
  });

  it('trusts a record that names no tile only from a jump', () => {
    const storage = new MemoryStorage();
    seedSave(storage);
    writeRaidResume(new SaveManager(storage), 'world', { ...deploy(storage), returnLocation: undefined });
    expect(takeUpRaid(new SaveManager(storage), nobodyElse)).toBeNull();
  });
});

describe('a raid given up from the title', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-22T12:00:00Z'), toFake: ['Date'] });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    raidHeartbeat.stop();
  });

  it('starts the world to be lost in, even from the middle of a fight', () => {
    const { start } = lostAs('given-up');
    expect(start.key).toBe('world');
    expect(start.data).toMatchObject({ resumed: true, givenUp: true });
  });

  it('costs exactly what the same raid costs lost: the save is the same but for how it says the raid ended', () => {
    const givenUp = lostAs('given-up');
    const lost = lostAs('timer');
    expect(givenUp.entry.ending).toBe('walked-away');
    expect(lost.entry.ending).toBe('clock');
    const settled = ({ saved }: ReturnType<typeof lostAs>) => JSON.parse(JSON.stringify(saved, (key, value: unknown) => (key === 'ending' ? undefined : value))) as unknown;
    expect(settled(givenUp)).toEqual(settled(lost));
    expect(new SaveManager(givenUp.storage).raidInFlightId()).toBeNull();
    expect(givenUp.report.headline).toBe('You gave the raid up.');
    expect({ ...givenUp.report, cause: 'timer', headline: lost.report.headline }).toEqual(lost.report);
  });

  it('leaves what was caught where the player fell, and a gift with whoever gave it', () => {
    // The foreman's MACHAMP waited in the lost things and was offered again as
    // well: two for losing one.
    const { saved, report } = lostAs('timer', ({ runSession }) => {
      runSession!.manager.registerGiftedPokemon('foreman-machamp', new Pokemon(getSpeciesById('machamp')!, 40));
      runSession!.manager.registerCaughtPokemon(new Pokemon(PIDGEY, 4));
    });
    const { lostHaul, giftsReceived } = saved.raidProgress as unknown as { lostHaul: { pokemon: { speciesId: string }[] }; giftsReceived?: string[] };
    expect(lostHaul.pokemon.map(({ speciesId }) => speciesId)).toEqual(['pidgey']);
    expect(giftsReceived ?? []).toEqual([]);
    // The card says the same of what waits.
    expect(JSON.stringify((report as { waiting?: unknown }).waiting ?? '')).not.toMatch(/machamp/i);
  });
});

interface ArrivingWorld {
  sayOnArrival(data: { resumed?: boolean; returnLocation?: RaidCarriage['returnLocation'] } & RaidCutOff, openedGates: readonly string[]): void;
  nameSettled(): void;
  cutOffNow(): RaidCutOff;
  pendingGiftNickname: Pokemon | undefined;
  firstCatchFigure(): WorldEntity | undefined;
}

/**
 * A new save's first raid, written down after the square's nearer Pidgey was
 * met and the fight ended - caught, or not - and before the world came back
 * from it, then taken up as the next page would.
 */
function firstCatchTakenUp(caught: boolean, cut: RaidCutOff = {}) {
  const storage = new MemoryStorage();
  seedSave(storage);
  const raid = deploy(storage, true);
  raid.bag.add('poke-ball', 1);
  const deployed = raid.runSession!;
  const landing = deployed.plan!.insertion;
  const pidgey = (id: string, dx: number): WorldEntity =>
    ({
      id,
      mapId: landing.mapId,
      kind: 'pokemon',
      pokemon: FIRST_CATCH_SPECIES,
      position: { x: landing.position.x + dx, y: landing.position.y },
      facing: 'down',
      dialogLines: ['PIDGEY: Pijji!'],
    }) as unknown as WorldEntity;
  const session: ActiveRunSession = {
    ...deployed,
    plan: { ...deployed.plan!, catchLesson: true },
    // Its opening word was said as it landed, before any fight.
    firstDeploymentBriefingShown: true,
    // As `meetPokemon` leaves it as the fight is promised.
    firstCatch: { tried: ['pidgey-near'], caughtBefore: 0, answered: false, caught: false },
  };
  if (caught) {
    session.manager.registerCaughtPokemon(new Pokemon(PIDGEY, 2));
  }
  expect(writeRaidResume(new SaveManager(storage), 'world', { ...raid, runSession: session, ...cut })).toBe(true);
  const taken = takeUpRaid(new SaveManager(storage), nobodyElse)!;
  const said: WorldLine[][] = [];
  const world = Object.create(WorldScene.prototype) as ArrivingWorld;
  Object.assign(world as object, {
    runSession: taken.data.runSession,
    bag: taken.data.bag,
    currentMap: { id: landing.mapId, entities: [pidgey('pidgey-near', 1), pidgey('pidgey-far', 4)] },
    currentTile: { x: landing.position.x + 1, y: landing.position.y + 1 },
    bagLines: [],
    cutscene: null,
    dialogBox: { linesLeft: [] },
    interrupt: (lines: readonly WorldLine[]) => said.push([...lines]),
    nearestExitCue: () => ({ label: 'Westward Road' }),
  });
  return { world, said, session: taken.data.runSession, data: { ...taken.data, resumed: true } };
}

describe('a new save\'s first catch, its page gone before the world came back from the fight', () => {
  beforeEach(() => {
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
  });

  afterEach(() => {
    raidHeartbeat.stop();
  });

  it('is settled as the raid is taken up, so the compass turns from the Pidgey already caught', () => {
    // Taken up with the Pidgey in the team, the compass said CATCH THE PIDGEY
    // at the square's other Pidgey, held back because a catch was made: an
    // empty tile, for the rest of the raid (the softlock hunt, 3 Dec 2026).
    const { world, session } = firstCatchTakenUp(true);
    expect(session.firstCatch).toMatchObject({ answered: false, caught: false });
    expect(world.firstCatchFigure()?.id).toBe('pidgey-far');

    world.sayOnArrival({ resumed: true }, []);

    expect(session.firstCatch).toMatchObject({ answered: true, caught: true });
    expect(session.firstCatch?.caughtAt).toEqual({ x: session.plan!.insertion.position.x + 1, y: session.plan!.insertion.position.y + 1 });
    expect(world.firstCatchFigure()).toBeUndefined();
  });

  it('is said by Oak after where the raid stands: the page went before he could', () => {
    // It was settled without a word, so nobody ever said what the raid was
    // for (the veteran of 22 Dec 2026, finding 5).
    const { world, said, session } = firstCatchTakenUp(true);
    world.sayOnArrival({ resumed: true }, []);
    expect(said).toHaveLength(1);
    expect(said[0][0]).toBe(raidTakenUpLine(session.manager.snapshot().remainingMs));
    expect(said[0][1]).toMatch(/^OAK: Got PIDGEY! Out by WESTWARD ROAD!/);
  });

  it('is asked for its name first when the page went on the question, and Oak calls it by that name', () => {
    const caught = new Pokemon(PIDGEY, 2);
    const { world, said, session, data } = firstCatchTakenUp(true, { unnamed: caught });
    expect(data.unnamed?.base.name).toBe('Pidgey');

    world.sayOnArrival(data, []);

    expect(said).toEqual([[raidTakenUpLine(session.manager.snapshot().remainingMs)]]);
    expect(world.pendingGiftNickname).toBe(data.unnamed);
    // Closed again on the question, both are still owed.
    const again = world.cutOffNow();
    expect(again.unnamed).toBe(data.unnamed);
    expect(again.cutOff?.map(wordsOf)[0]).toMatch(/^OAK: Got PIDGEY!/);

    world.pendingGiftNickname = undefined;
    world.nameSettled();
    expect(said[1].map(wordsOf)[0]).toMatch(/^OAK: Got PIDGEY! Out by WESTWARD ROAD!/);
    expect(world.cutOffNow()).toEqual({});
  });

  it('is not asked for a name twice', () => {
    const named = new Pokemon(PIDGEY, 2);
    named.giveNickname('PIP');
    const { world, said, data } = firstCatchTakenUp(true, { unnamed: named });
    world.sayOnArrival(data, []);
    expect(world.pendingGiftNickname).toBeUndefined();
    expect(said[0]).toHaveLength(2);
  });

  it('leaves the retry standing when the first was knocked out, and Oak says there is another', () => {
    const { world, said, session } = firstCatchTakenUp(false);
    world.sayOnArrival({ resumed: true }, []);
    expect(session.firstCatch).toMatchObject({ answered: true, caught: false });
    expect(world.firstCatchFigure()?.id).toBe('pidgey-far');
    expect(said).toEqual([[raidTakenUpLine(session.manager.snapshot().remainingMs), firstCatchAgainLine(true)]]);
  });

  it('is still said by Oak on the ordinary way back from the fight', () => {
    const { world, said, session } = firstCatchTakenUp(true);
    world.sayOnArrival({ returnLocation: { mapId: 'greystone-vale', position: { x: 0, y: 0 }, facing: 'up' } }, []);
    expect(session.firstCatch).toMatchObject({ answered: true, caught: true });
    expect(said[0]?.[0]).toMatch(/^OAK: Got PIDGEY! Out by WESTWARD ROAD!/);
  });
});

interface PackStub {
  hunters: never[];
  engagedId: string | null;
  afterFight: ReturnType<typeof vi.fn>;
  heardFight: ReturnType<typeof vi.fn>;
}

/**
 * The world, as `create` settles its district's pack on arrival, with the pack
 * standing in: what it is told, and only that.
 */
function settlingWorld(raid: Partial<Pick<RaidCarriage, 'runSession' | 'returnLocation'>>) {
  const pack: PackStub = { hunters: [], engagedId: null, afterFight: vi.fn(), heardFight: vi.fn(() => []) };
  const world = Object.create(WorldScene.prototype) as { settlePackAfterFight(fromBattle: boolean): void };
  Object.assign(world as object, {
    runSession: raid.runSession,
    hunterState: createHunterState(),
    currentTile: { ...raid.returnLocation!.position },
    hunterPackHere: () => pack,
    packWorld: () => ({}),
    onPackEvent: vi.fn(),
  });
  return { world, pack };
}

/** A raid taken up as the next page takes it up, and the world settling its pack as `create` does. */
function takeUpAndSettle(storage: MemoryStorage) {
  const taken = takeUpRaid(new SaveManager(storage), nobodyElse)!;
  const start = takenUpStart(taken);
  if (start.key !== 'world') {
    throw new Error('A raid written on the world was taken up on a fight.');
  }
  const { world, pack } = settlingWorld(start.data);
  world.settlePackAfterFight(arrivalSettlesAFight(start.data));
  return { pack, start };
}

describe('a reload is not a fight', () => {
  beforeEach(() => {
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
  });

  afterEach(() => {
    raidHeartbeat.stop();
  });

  it('leaves the district\'s hunters as they were when the raid is taken up from the walk', () => {
    // Settled as a fight, a reload sent Tanglewood's AGATHA from her round
    // straight to a player standing still, who was caught twelve seconds
    // later, and the grass round them hid nobody for a minute (the reload
    // hunt, 3 Dec 2026).
    const storage = new MemoryStorage();
    seedSave(storage);
    expect(writeRaidResume(new SaveManager(storage), 'world', deploy(storage))).toBe(true);

    const { pack, start } = takeUpAndSettle(storage);

    expect(start.data).not.toHaveProperty('fightOver');
    expect(pack.heardFight).not.toHaveBeenCalled();
    expect(pack.afterFight).not.toHaveBeenCalled();
  });

  it('settles the fight a getaway or a catch wrote as it ended, however often it is taken up', () => {
    const storage = new MemoryStorage();
    seedSave(storage);
    const raid = deploy(storage);
    expect(writeFightOverResume(new SaveManager(storage), raid)).toBe(true);

    const first = takeUpAndSettle(storage);
    expect(first.pack.heardFight).toHaveBeenCalledWith(raid.returnLocation!.position);
    // Taken up again before the world wrote itself: still that fight's to settle.
    const second = takeUpAndSettle(storage);
    expect(second.start.data).toMatchObject({ resumed: true, fightOver: true });
    expect(second.pack.heardFight).toHaveBeenCalledTimes(1);
  });

  it('settles a fight on the ordinary way back from one, as before', () => {
    const returnLocation: RaidLocation = { mapId: 'greystone-vale', position: { x: 3, y: 4 }, facing: 'up' };
    expect(arrivalSettlesAFight({ returnLocation })).toBe(true);
    expect(arrivalSettlesAFight({})).toBe(false);
    expect(arrivalSettlesAFight({ returnLocation, resumed: true })).toBe(false);
    expect(arrivalSettlesAFight({ returnLocation, resumed: true, fightOver: true })).toBe(true);
  });
});

interface CatchingBattle {
  storeCaughtPokemon(): void;
  settleGuard(): void;
}

describe('a guard caught just before the page went', () => {
  beforeEach(() => {
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
  });

  afterEach(() => {
    raidHeartbeat.stop();
    vi.unstubAllGlobals();
  });

  it('is gone from its hoard when the raid is taken up, its catch in the team', () => {
    // Marked only as the fight closed, a reload on "Gotcha! WEEDLE was caught!"
    // put the same Weedle back on HIVE ROW, to be fought - and caught - again
    // (the reload hunt, 3 Dec 2026).
    const storage = new MemoryStorage();
    // A fight writes to the page's own storage.
    vi.stubGlobal('window', { localStorage: storage, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    seedSave(storage);
    const raid = deploy(storage);
    const weedle = new Pokemon(getSpeciesById('weedle')!, 4);
    const battle = Object.create(BattleScene.prototype) as CatchingBattle;
    Object.assign(battle as object, {
      ...raid,
      defeatedTrainerIds: new Set(),
      collectedLootIds: new Set(),
      seenPrizeIds: new Set(),
      activatedPoiIds: new Set(),
      guardId: 'hive-row-weedle',
      state: { ...createBattleState(raid.party.pokemon[0], weedle, null), outcome: 'caught' },
    });

    battle.storeCaughtPokemon();
    const taken = takeUpRaid(new SaveManager(storage), nobodyElse)!;

    expect(taken.fightOver).toBe(true);
    expect(taken.data.party?.pokemon.map((pokemon) => pokemon.base.id)).toEqual(['charmander', 'weedle']);
    expect(taken.data.runSession.pokemonMet).toEqual(['hive-row-weedle']);
    // And the world says what it gave up, once the box is free.
    expect(taken.data.runSession.guardBeaten).toBe('hive-row-weedle');
    // The way back, when the page stays, finds it done and marks it once.
    battle.settleGuard();
    expect(raid.runSession!.pokemonMet).toEqual(['hive-row-weedle']);
  });
});

interface TalkingWorld {
  sayOnArrival(data: object, openedGates: readonly string[]): void;
  writeRaid(): void;
  cutscene: object | null;
  dialogBox: { linesLeft: readonly string[] };
  raised: readonly WorldLine[];
  briefingSaid: readonly string[];
}

/** A raid on the map with `left` still to be read of what was raised, its page gone there, and what the next page says. */
function talkTakenUp(raised: readonly WorldLine[], left: readonly string[], raid: { readonly landed?: boolean; readonly cutscene?: boolean } = {}) {
  const storage = new MemoryStorage();
  seedSave(storage);
  const deployed = deploy(storage, true);
  // A raid out for the PIDGEY, which opens on Oak's word about it.
  const carried = { ...deployed, runSession: { ...deployed.runSession!, plan: { ...deployed.runSession!.plan!, pidgeyMission: true as const, catchLesson: true } } };
  carried.runSession.firstDeploymentBriefingShown = raid.landed !== false;
  const before = Object.create(WorldScene.prototype) as TalkingWorld & { cutOffNow(): RaidCutOff };
  Object.assign(before as object, { cutscene: raid.cutscene ? {} : null, dialogBox: { linesLeft: left }, raised, briefingSaid: [] });
  writeRaidResume(new SaveManager(storage), 'world', { ...carried, ...before.cutOffNow() });
  const taken = takeUpRaid(new SaveManager(storage), nobodyElse)!;
  const said: WorldLine[][] = [];
  const world = Object.create(WorldScene.prototype) as TalkingWorld;
  Object.assign(world as object, {
    runSession: taken.data.runSession,
    party: taken.data.party,
    bag: taken.data.bag,
    currentMap: { id: carried.returnLocation!.mapId, entities: [] },
    keysLearned: new Set(['bag']),
    bagLines: [],
    interrupt: (lines: readonly WorldLine[]) => said.push([...lines]),
  });
  world.sayOnArrival({ ...taken.data, resumed: true }, []);
  return { said, stands: raidTakenUpLine(taken.data.runSession.manager.snapshot().remainingMs), session: taken.data.runSession };
}

describe('what Oak was saying as the page went, on the raid taken up', () => {
  beforeEach(() => {
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
  });

  afterEach(() => {
    raidHeartbeat.stop();
  });

  const call: readonly WorldLine[] = [
    { text: "OAK: Caught it! Let's get PIDGEY to JOY!", caller: 'prof-oak' },
    { text: "JOY: I can't heal without my MEDICINE BAG!", caller: 'nurse-joy' },
    { text: "JOY: It's lost in MILLBROOK - please find it!", caller: 'nurse-joy', gives: { number: 2, title: "JOY'S MEDICINE BAG", icon: 'medicine-bag' } },
  ];

  it('goes on from the line that was cut off, with who was on the call and what they give, and nothing said before it', () => {
    const { said, stands } = talkTakenUp(call, call.slice(1).map(wordsOf));
    expect(said).toEqual([[stands, call[1], call[2]]]);
  });

  it('says nothing again that was read to the end', () => {
    const { said, stands } = talkTakenUp(call, []);
    expect(said).toEqual([[stands]]);
  });

  it('leaves a find or a signpost, which is in the pack or still there to be read', () => {
    const { said, stands } = talkTakenUp(['You found a POTION!'], ['You found a POTION!']);
    expect(said).toEqual([[stands]]);
  });

  it('leaves the lines of a beat with people in it, which plays again from its start', () => {
    const { said, stands } = talkTakenUp(call, call.map(wordsOf), { cutscene: true });
    expect(said).toEqual([[stands]]);
  });

  it('says the word the raid opens on when the page went on the way down, once', () => {
    const { said, stands, session } = talkTakenUp([], [], { landed: false });
    expect(session.firstDeploymentBriefingShown).toBe(true);
    expect(said[0][0]).toBe(stands);
    expect(said[0].length).toBeGreaterThan(1);
  });
});

/** Anything a battle draws with, or on, answering with itself. */
const chainable = (): never => {
  const members: Record<string | symbol, unknown> = {};
  const proxy: unknown = new Proxy(members, {
    get: (target, property) => {
      if (property === 'then' || property === 'parentContainer') return undefined;
      if (property === 'height' || property === 'width') return 10;
      if (property === 'text') return '';
      if (!(property in target)) {
        target[property] = vi.fn(() => proxy);
      }
      return target[property];
    },
  });
  return proxy as never;
};

/** Something every member of which is a factory of stand-ins. */
const factory = (): never => new Proxy({}, { get: () => () => chainable() }) as never;

interface DrivenBattle {
  create(data: object): void;
  onMessagesComplete(): void;
  goBack(): void;
  mode: string;
  time: { now: number };
  state: { outcome: string; enemy: { currentHp: number } };
  party: PokemonParty;
}

/** What a test reaches into a fight for, past what it is driven by. */
interface LiveFight {
  state: BattleState;
  wildEscapeAttempts: number;
  foesFacedBy: Map<Pokemon, Set<Pokemon>>;
  writeFight(): void;
}

const linesShown = (): string[] => (DialogBox as unknown as { shown: string[] }).shown;

/**
 * The real battle screen, started as the world or a reload starts it, on stubs
 * that draw nothing; the evolution's own wait is held for the test to run out.
 */
function startBattle(data: object) {
  const battle = new BattleScene() as unknown as DrivenBattle;
  const waits: (() => void)[] = [];
  Object.assign(battle as object, {
    // Every factory makes a stand-in, whose own `text` reads as a string.
    add: factory(),
    make: factory(),
    tweens: chainable(),
    textures: chainable(),
    anims: chainable(),
    sound: chainable(),
    load: chainable(),
    input: new Proxy({}, { get: (_input, member) => (member === 'keyboard' ? factory() : () => chainable()) }),
    events: chainable(),
    sys: chainable(),
    game: chainable(),
    cameras: { main: chainable() },
    scale: { width: 480, height: 320, on: vi.fn(), off: vi.fn() },
    scene: { start: vi.fn(), manager: { keys: {} } },
    time: {
      now: 0,
      delayedCall: (ms: number, then: () => void) => {
        if (ms >= 3000) {
          waits.push(then);
        } else {
          then();
        }
        return chainable();
      },
    },
  });
  battle.create(data);
  return { battle, waits };
}

/** Reads lines as pressing through them does, until the battle is evolving or has finished. */
function readOn(battle: DrivenBattle, until: string): void {
  for (let step = 0; step < 40 && battle.mode !== until; step += 1) {
    battle.onMessagesComplete();
  }
  expect(battle.mode).toBe(until);
}

describe('an evolution a won fight set going, its page gone before it was seen through', () => {
  beforeEach(() => {
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
    linesShown().length = 0;
  });

  afterEach(() => {
    raidHeartbeat.stop();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** A Charmander one point of experience short of 16 knocks out a wild Pidgey, and the page goes on "is evolving!". */
  function evolvingWhenThePageWent(storage: MemoryStorage) {
    vi.stubGlobal('window', { localStorage: storage, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    seedSave(storage, 15);
    const raid = deploy(storage);
    const charmander = raid.party.pokemon[0];
    charmander.experience = experienceForLevel(16, CHARMANDER.growthRate) - 1;
    const { battle, waits } = startBattle({ ...raid, wild: { speciesId: 'pidgey', level: 3, shiny: false }, teachingBattle: false, weather: null });
    // Knocked out by the first turn, as the engine leaves it.
    battle.state.enemy.currentHp = 0;
    battle.state = { ...battle.state, outcome: 'victory' };
    readOn(battle, 'evolving');
    expect(linesShown().at(-1)).toBe('What? CHARMANDER is evolving!');
    return { battle, waits };
  }

  it('is asked again when the fight is taken up, rather than put off a whole level', () => {
    // Taken up, the win was paid and said "The fight was already won.", and the
    // Charmander stayed a Charmander until 17 (the reload hunt, 3 Dec 2026).
    const storage = new MemoryStorage();
    evolvingWhenThePageWent(storage);

    const taken = takeUpRaid(new SaveManager(storage), nobodyElse)!;
    const start = takenUpStart(taken);
    expect(start.key).toBe('battle');
    expect(taken.fight).toMatchObject({ rewarded: true, evolving: [0] });
    linesShown().length = 0;
    const { battle, waits } = startBattle(start.data);
    expect(linesShown()).toEqual(['The fight was already won.']);
    // The Pidgey that fell is not stood back up on the field to watch it.
    const drawn = battle as unknown as { sprites: Map<string, { setVisible: ReturnType<typeof vi.fn> }>; plates: Map<string, { container: { setVisible: ReturnType<typeof vi.fn> } }> };
    expect(drawn.sprites.get('enemy0')?.setVisible).toHaveBeenLastCalledWith(false);
    expect(drawn.plates.get('enemy0')?.container.setVisible).toHaveBeenLastCalledWith(false);
    readOn(battle, 'evolving');
    expect(linesShown().at(-1)).toBe('What? CHARMANDER is evolving!');
    waits.forEach((wait) => wait());

    expect(battle.party.pokemon[0].base.id).toBe('charmeleon');
    expect(linesShown()).toContain('Congratulations! Your CHARMANDER evolved into CHARMELEON!');
    // Seen through, it is owed no longer: taken up again, the win is all there is.
    const again = takeUpRaid(new SaveManager(storage), nobodyElse)!;
    expect(again.fight?.evolving).toBeUndefined();
    expect(again.data.party?.pokemon[0].base.id).toBe('charmeleon');
  });

  it('is the same fight when it is taken up: what was on the field, the getaways tried and who shares what it pays', () => {
    const storage = new MemoryStorage();
    vi.stubGlobal('window', { localStorage: storage, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    seedSave(storage, 15);
    const raid = deploy(storage);
    raid.party.pokemon.push(new Pokemon(PIDGEY, 12));
    const { battle } = startBattle({ ...raid, wild: { speciesId: 'tauros', level: 20, shiny: false }, teachingBattle: false, weather: null });
    const live = battle as unknown as LiveFight;
    // TAUROS's INTIMIDATE has cut the CHARMANDER once, as it opened.
    expect(live.state.player.statStages.attack).toBe(-1);
    live.state = {
      ...live.state,
      turnsPlayed: 4,
      player: { ...live.state.player, heldItemSpent: true, confusionTurns: 2 },
      enemy: { ...live.state.enemy, statStages: { ...live.state.enemy.statStages, attack: 2 } },
    };
    live.wildEscapeAttempts = 3;
    live.foesFacedBy.get(live.state.enemy.pokemon)!.add(raid.party.pokemon[1]);
    live.writeFight();

    linesShown().length = 0;
    const again = startBattle(takenUpStart(takeUpRaid(new SaveManager(storage), nobodyElse)!).data).battle as unknown as LiveFight;
    expect(again.state.turnsPlayed).toBe(4);
    expect(again.state.player.statStages.attack, 'cowed once, not twice').toBe(-1);
    expect(again.state.player).toMatchObject({ heldItemSpent: true, confusionTurns: 2 });
    expect(again.state.enemy.statStages.attack).toBe(2);
    expect(again.wildEscapeAttempts).toBe(3);
    expect([...again.foesFacedBy.get(again.state.enemy.pokemon)!].map((pokemon) => pokemon.base.id)).toEqual(['charmander', 'pidgey']);
    expect(linesShown()).toEqual([FIGHT_TAKEN_UP_LINE]);
  });

  it('still pays a trainer’s prize once a fight taken up is won, and never twice', () => {
    const storage = new MemoryStorage();
    vi.stubGlobal('window', { localStorage: storage, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    seedSave(storage, 15);
    const raid = deploy(storage);
    const trainer = { id: 'brock', name: 'BROCK', party: [new Pokemon(PIDGEY, 3)] };
    startBattle({ ...raid, trainer, prizeMoney: 1_400, weather: null });

    // The page goes in the middle of it.
    const { battle } = startBattle(takenUpStart(takeUpRaid(new SaveManager(storage), nobodyElse)!).data);
    battle.state.enemy.currentHp = 0;
    battle.state = { ...battle.state, outcome: 'victory' };
    linesShown().length = 0;
    const PAID = 'You got ₽1400 for winning!';
    for (let step = 0; step < 10 && !linesShown().includes(PAID); step += 1) {
      battle.onMessagesComplete();
    }
    expect(linesShown()).toContain(PAID);

    // And again on the words of the win, which are paid by now.
    const taken = takeUpRaid(new SaveManager(storage), nobodyElse)!;
    expect(taken.data.bag?.count('money')).toBe(1_400);
    expect(taken.data).not.toHaveProperty('prizeMoney');
  });

  it('takes a fight up straight at the choice it stood at, without its opening said again (the veteran, 10 Dec 2026)', () => {
    const storage = new MemoryStorage();
    vi.stubGlobal('window', { localStorage: storage, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    seedSave(storage, 15);
    const raid = deploy(storage);
    startBattle({ ...raid, wild: { speciesId: 'pidgey', level: 3, shiny: false }, teachingBattle: false, weather: null });
    expect(linesShown()).toContain('Wild PIDGEY appeared!');

    const start = takenUpStart(takeUpRaid(new SaveManager(storage), nobodyElse)!);
    expect(start.key).toBe('battle');
    linesShown().length = 0;
    const { battle } = startBattle(start.data);
    expect(linesShown()).toEqual([FIGHT_TAKEN_UP_LINE]);
    // Read on, it is the turn's own choice - FIGHT, BAG, BALL, RUN - and nothing more is said.
    const commands = vi.fn();
    Object.assign(battle as object, { openTurnCommands: commands });
    battle.onMessagesComplete();
    expect(commands).toHaveBeenCalledOnce();
    expect(linesShown()).toEqual([FIGHT_TAKEN_UP_LINE]);
  });

  it('is not asked again once B stopped it, which waits for the next level as FireRed\'s does', () => {
    const storage = new MemoryStorage();
    const { battle } = evolvingWhenThePageWent(storage);
    // B once the evolution is taking it: its first half second takes none.
    battle.time.now += RELEASE_ARMING_MS;
    battle.goBack();
    expect(linesShown().at(-1)).toBe('Huh? CHARMANDER stopped evolving!');

    const taken = takeUpRaid(new SaveManager(storage), nobodyElse)!;
    expect(taken.fight?.evolving).toBeUndefined();
    linesShown().length = 0;
    const resumed = startBattle(takenUpStart(taken).data);
    expect(linesShown()).toEqual(['The fight was already won.']);
    resumed.battle.onMessagesComplete();
    expect(resumed.battle.mode).not.toBe('evolving');
    expect(resumed.battle.party.pokemon[0].base.id).toBe('charmander');
  });

  it('is asked again with the fight still on, for a trainer’s first Pokemon pays its level too', () => {
    const storage = new MemoryStorage();
    vi.stubGlobal('window', { localStorage: storage, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    seedSave(storage, 15);
    const raid = deploy(storage);
    const trainer = { id: 'gary', name: 'BLUE', party: [new Pokemon(PIDGEY, 3), new Pokemon(PIDGEY, 3)] };
    const { battle } = startBattle({ ...raid, trainer, weather: null });
    // The first of theirs has paid the level, and the page goes on "is evolving!".
    const [charmander] = battle.party.pokemon;
    charmander.gainExperience(experienceForLevel(16, CHARMANDER.growthRate) - charmander.experience, { evolve: false });
    Object.assign(battle as object, { evolutionsOwed: [charmander] });
    (battle as unknown as { writeFight(): void }).writeFight();

    linesShown().length = 0;
    const resumed = startBattle(takenUpStart(takeUpRaid(new SaveManager(storage), nobodyElse)!).data);
    expect(linesShown()).toEqual([FIGHT_TAKEN_UP_LINE]);
    readOn(resumed.battle, 'evolving');
    resumed.waits.forEach((wait) => wait());
    expect(resumed.battle.party.pokemon[0].base.id).toBe('charmeleon');
    // And the fight goes on from there.
    const commands = vi.fn();
    Object.assign(resumed.battle as object, { openTurnCommands: commands });
    for (let step = 0; step < 6 && commands.mock.calls.length === 0; step += 1) {
      resumed.battle.onMessagesComplete();
    }
    expect(commands).toHaveBeenCalled();
    expect(takeUpRaid(new SaveManager(storage), nobodyElse)!.fight?.evolving).toBeUndefined();
  });
});

interface ThrowingBattle extends DrivenBattle {
  throwBall(ballIndex: number): void;
  resumeWriter(): void;
  sprites: Map<string, { setVisible: ReturnType<typeof vi.fn> }>;
}

describe('a legend beaten, and the page gone round its one throw', () => {
  beforeEach(() => {
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
    linesShown().length = 0;
  });

  afterEach(() => {
    raidHeartbeat.stop();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** ARTICUNO beaten and its ball list open, with this many balls in the pack. */
  function oneThrow(storage: MemoryStorage, balls: number) {
    vi.stubGlobal('window', { localStorage: storage, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    seedSave(storage, 50);
    const raid = deploy(storage);
    if (balls > 0) {
      raid.bag.add('poke-ball', balls);
    }
    const battle = startBattle({ ...raid, wild: { speciesId: 'articuno', level: 50, shiny: false, legendary: true }, teachingBattle: false, weather: null }).battle as ThrowingBattle;
    battle.state.enemy.currentHp = 0;
    battle.state = { ...battle.state, outcome: 'victory' };
    readOn(battle, balls > 0 ? 'balls' : 'finished');
    return battle;
  }

  const takenUp = (storage: MemoryStorage) => takenUpStart(takeUpRaid(new SaveManager(storage), nobodyElse)!);

  it('stands back up to be thrown at, rather than the ball going to empty grass', () => {
    const storage = new MemoryStorage();
    oneThrow(storage, 3);
    const start = takenUp(storage);
    expect(start.key).toBe('battle');
    const battle = startBattle(start.data).battle as ThrowingBattle;
    expect(battle.sprites.get('enemy0')!.setVisible).toHaveBeenLastCalledWith(false);
    readOn(battle, 'balls');
    expect(battle.sprites.get('enemy0')!.setVisible).toHaveBeenLastCalledWith(true);
  });

  it.each([
    { how: 'a miss', balls: 3 },
    { how: 'no ball to throw', balls: 0 },
  ])('is gone after $how, however often the page is loaded again', ({ balls }) => {
    // It was back at its ball list, to be thrown at again for as long as there were balls.
    const storage = new MemoryStorage();
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const battle = oneThrow(storage, balls);
    if (balls > 0) {
      battle.throwBall(0);
      const free = 'Oh, no! The POKéMON broke free!';
      for (let step = 0; step < 6 && !linesShown().includes(free); step += 1) {
        battle.onMessagesComplete();
      }
      expect(linesShown()).toContain(free);
    }
    // What a page does as it goes.
    battle.resumeWriter();

    const start = takenUp(storage);
    expect(start.key).toBe('world');
    expect(start.data).toMatchObject({ fightOver: true });
    expect(start.data.bag?.count('poke-ball') ?? 0).toBe(Math.max(0, balls - 1));
  });
});
