import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
    Scale: { Events: { RESIZE: 'resize' } },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

/** The question as the dialogue box would draw it, with the answer the cursor rests on. */
interface AskedQuestion {
  readonly lines: readonly string[];
  readonly options: readonly string[];
  readonly selected: number;
  readonly onChoose: (index: number) => void;
  destroyed: boolean;
}
const questions = vi.hoisted(() => [] as AskedQuestion[]);
vi.mock('../ui/ChoicePrompt', () => ({
  ChoicePrompt: class {
    public readonly asked: AskedQuestion;
    public constructor(_scene: unknown, options: Omit<AskedQuestion, 'destroyed'>) {
      this.asked = { ...options, destroyed: false };
      questions.push(this.asked);
    }
    public confirm(): void {
      this.asked.onChoose(this.asked.selected);
    }
    public destroy(): void {
      this.asked.destroyed = true;
    }
  },
}));

// The shared harbour is nobody's here: nobody to wave at.
vi.mock('../harbour/harbour', () => ({ harbour: () => null, harbourHouses: () => null }));

import { BaseScene } from './BaseScene';
import { KEEPER_GREETINGS } from '../hub/keeperGreetings';
import { Bag } from '../items';
import { CHARMANDER, PokemonParty } from '../pokemon';
import { createStartingStash } from '../stash';
import { FIRST_CONTRACT_ID } from '../objectives/contracts';
import {
  CONTRACT_REWARD_INSERTIONS,
  DEFAULT_RAID_PROGRESS,
  SaveManager,
  type RaidProgress,
  type StorageLike,
} from '../save/SaveManager';
import { roomNamed } from '../base/rooms';
import { errandOf, forgetDeclinedErrands, harbourGiver, type AskedErrand, type Errand, type ErrandRecord } from '../hub/errands';
import { HARBOUR_PEOPLE } from '../base/harbourLife';
import { KOGA_BOSS_ID, MISTY_BOSS_ID } from '../world/valeQuarters';

class MemoryStorage implements StorageLike {
  private readonly values = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
  public removeItem(key: string): void {
    this.values.delete(key);
  }
}

/** A favour asked with a question: never one of the harbour's missions, which are given. */
function asked(errand: Errand | undefined): AskedErrand {
  if (!errand || errand.mission !== undefined) {
    throw new Error(`${errand?.id ?? 'nobody'} is not asked`);
  }
  return errand;
}

const BROCK = errandOf('workshop')!;
const GREETING = [KEEPER_GREETINGS.workshop];
/**
 * Bill's amber, the favour these ask about: Brock's crate is THE QUAY's
 * mission now, given as its bank of the harbour's cloud comes next and never
 * asked (`base/bankMissions.ts`), and its hand-over and its loss are his still.
 */
const AMBER = asked(errandOf('trader'));
const BILL_GREETING = [KEEPER_GREETINGS.trader];

/**
 * Brock's workshop with the player on its mat: a save that has opened his
 * crate's map, these favours in hand and this much in the vault. Saying and the
 * question are caught rather than drawn.
 */
function workshop(
  errands: readonly ErrandRecord[] = [],
  vault: Record<string, number> = {},
  raidProgress: Partial<RaidProgress> = {},
  where: 'workshop' | 'pier' | 'cottage' = 'workshop',
) {
  questions.length = 0;
  const storage = new MemoryStorage();
  const saves = new SaveManager(storage);
  const stash = createStartingStash(CHARMANDER);
  for (const [itemId, quantity] of Object.entries(vault)) {
    stash.addItem(itemId, quantity);
  }
  saves.save({
    party: new PokemonParty(),
    mapId: 'pallet-town',
    position: { x: 6, y: 8 },
    bag: new Bag(),
    stash,
    starterSpeciesId: 'charmander',
    raidProgress: {
      ...DEFAULT_RAID_PROGRESS,
      completedContracts: [FIRST_CONTRACT_ID],
      unlockedInsertions: ['floodplain-relay', ...CONTRACT_REWARD_INSERTIONS, 'greystone-vale'],
      errands: [...errands],
      ...raidProgress,
    },
  });
  const room = roomNamed(where === 'cottage' ? 'bills-cottage' : 'brocks-workshop')!;
  const captain = HARBOUR_PEOPLE.find((person) => person.id === 'ss-anne-captain')!;
  const faced: string[] = [];
  const said: string[][] = [];
  const opened: string[] = [];
  let afterSaid: (() => void) | null = null;
  let lineShown: ((index: number) => void) | undefined;
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  Object.assign(scene, {
    saveManager: saves,
    savedGame: saves.load()!,
    ...(where === 'workshop' || where === 'cottage'
      ? { place: { room: { room } }, currentTile: room.mat!, facing: 'up' }
      : {
          // On the long pier, just south of the captain and facing him.
          place: { room: undefined },
          currentTile: { x: captain.position.x, y: captain.position.y + 1 },
          facing: 'up',
          harbourLife: {
            at: (tile: { x: number; y: number }) =>
              tile.x === captain.position.x && tile.y === captain.position.y ? captain : undefined,
            face: (id: string) => faced.push(id),
          },
          harbourMarks: new Map(),
        }),
    partnerAt: () => false,
    dialogBox: { x: 44, y: 176 },
    player: { stop: () => undefined, setFrame: () => undefined },
    showHint: () => undefined,
    spentPresses: { spendHeld: () => undefined },
    directionKeys: () => [],
    keeperMark: null,
    thoughts: new Map(),
    leaving: false,
    visit: null,
    openHub: (payload: { view: string }) => opened.push(payload.view),
    say: (lines: readonly string[], _about: unknown, then?: () => void, onLine?: (index: number) => void) => {
      said.push([...lines]);
      afterSaid = then ?? null;
      lineShown = onLine;
    },
  });
  const talk = (): void => (scene.tryInteract as () => void).call(scene);
  /** Reads the box to its end, as the key does. */
  const read = (): void => {
    const then = afterSaid;
    afterSaid = null;
    then?.();
  };
  const answer = (choice: 'YES' | 'NOT NOW'): void => {
    const question = questions.at(-1)!;
    question.onChoose(question.options.indexOf(choice));
  };
  const stored = () => new SaveManager(storage).load()!;
  /** His screen closed, back into his room: the base starts there again (`BaseScene.favourOwedIn`). */
  const back = (): void => (scene.favourOwedIn as (room: unknown) => (() => void) | undefined).call(scene, room)?.();
  return { scene, said, faced, opened, talk, read, back, answer, stored, lineShown: () => lineShown };
}

/**
 * A favour is asked the way anybody in the harbour speaks: in the dialogue box
 * over the room, a few short lines, then a question with YES and NOT NOW under
 * it. It is asked after what the key was for, never in front of it: Brock
 * greets and his screen opens, and he asks as it closes back into his room.
 * Said first, it stacked three boxes and a question before the screen the
 * player came in for (the harbour audit, 27 Nov 2026).
 */
describe("a keeper's favour, asked in the room", () => {
  beforeEach(() => forgetDeclinedErrands());

  it('waits for his screen to close, then sets the scene, says what to fetch, and asks - YES first, as FireRed asks', () => {
    const bill = workshop([], {}, {}, 'cottage');
    bill.talk();
    expect(bill.said).toEqual([BILL_GREETING]);
    bill.read();
    // Bill asks first whether to see his list, and YES opens it.
    expect(questions).toHaveLength(1);
    bill.answer('YES');
    expect(bill.opened).toEqual(['trader']);
    bill.back();
    expect(bill.said.at(-1)).toEqual(AMBER.asks);
    // Nothing is taken on until it is answered.
    expect(questions).toHaveLength(1);
    bill.read();
    expect(questions).toHaveLength(2);
    expect(questions[1].lines).toEqual([AMBER.question]);
    expect(questions[1].options).toEqual(['YES', 'NOT NOW']);
    expect(questions[1].selected).toBe(0);
    expect(bill.stored().raidProgress.errands).toEqual([]);
  });

  it('never asks for a mission: Brock waits for his crate without a word about it', () => {
    const brock = workshop();
    brock.talk();
    brock.read();
    brock.back();
    expect(brock.said).toEqual([GREETING]);
    expect(questions).toHaveLength(0);
  });

  it('is the keeper\'s key on the mat even with the partner standing in front, where it arrives', () => {
    const brock = workshop();
    const partnerTalks: number[] = [];
    Object.assign(brock.scene, { partnerAt: () => true, talkToPartner: () => partnerTalks.push(1) });
    brock.talk();
    expect(partnerTalks).toEqual([]);
    expect(brock.said).toEqual([GREETING]);
  });

  it('takes the favour on a YES and says so', () => {
    const bill = workshop([], {}, {}, 'cottage');
    bill.talk();
    bill.read();
    bill.answer('YES');
    bill.back();
    bill.read();
    bill.answer('YES');
    expect(questions[1].destroyed).toBe(true);
    expect(bill.said.at(-1)).toEqual([AMBER.accepted]);
    expect(bill.stored().raidProgress.errands).toEqual([
      { id: AMBER.id, status: 'started', found: 0, lossesHeard: 0 },
    ]);
  });

  it('leaves a NOT NOW untaken, and asks again only after the next raid', () => {
    const bill = workshop([], {}, {}, 'cottage');
    bill.talk();
    bill.read();
    bill.answer('YES');
    bill.back();
    bill.read();
    bill.answer('NOT NOW');
    expect(bill.said.at(-1)).toEqual([AMBER.declined]);
    expect(bill.stored().raidProgress.errands).toEqual([]);

    // Back at his counter before going anywhere: his greeting and his list, and no favour.
    bill.talk();
    expect(bill.said.at(-1)).toEqual(BILL_GREETING);
    bill.read();
    bill.answer('YES');
    bill.back();
    expect(bill.said.at(-1)).toEqual(BILL_GREETING);
    expect(bill.said.filter((lines) => lines[0] === AMBER.asks[0])).toHaveLength(1);

    // A raid later, the same save is asked again.
    const later = workshop([], {}, { raidRecord: { 'floodplain-relay': { deployed: 1, extracted: 1, wiped: 0 } } }, 'cottage');
    later.talk();
    later.read();
    later.answer('YES');
    later.back();
    expect(later.said).toEqual([BILL_GREETING, AMBER.asks]);
  });

  it('asks nothing of a favour already taken', () => {
    const brock = workshop([{ id: BROCK.id, status: 'started', found: 0, lossesHeard: 0 }]);
    brock.talk();
    brock.read();
    brock.back();
    expect(brock.said).toEqual([GREETING]);
  });

  it('greets the same on every visit, whatever the save has heard', () => {
    const bill = workshop([], {}, { firstWordsHeard: [] }, 'cottage');
    bill.talk();
    expect(bill.said[0]).toEqual(BILL_GREETING);
    bill.read();
    bill.answer('YES');
    bill.back();
    expect(bill.said[1]).toEqual(AMBER.asks);
  });

  it('takes the crate and pays as his screen closes, paid as it is said', () => {
    const brock = workshop([{ id: BROCK.id, status: 'started', found: 1, lossesHeard: 0 }], { [BROCK.itemId]: 1 });
    brock.talk();
    brock.read();
    // His screen is open on his ladder, and the crate is still the player's.
    expect(brock.stored().stash.itemCount(BROCK.itemId)).toBe(1);
    brock.back();
    expect(brock.said.at(-1)).toEqual(["You handed over BROCK'S CRATE.", ...BROCK.thanks, 'You received TM39 from Brock.']);
    // Paid before a word is read, so it is paid once however the room is left.
    const after = brock.stored();
    expect(after.stash.itemCount(BROCK.itemId)).toBe(0);
    expect(after.stash.itemCount('tm39-rock-tomb')).toBe(1);
    expect(after.raidProgress.errands?.[0].status).toBe('completed');
    expect(brock.lineShown()).toBeTypeOf('function');
  });

  it('asks after a crate that was found and lost, once', () => {
    const brock = workshop([{ id: BROCK.id, status: 'started', found: 1, lossesHeard: 0 }]);
    brock.talk();
    brock.read();
    brock.back();
    expect(brock.said.at(-1)).toEqual(BROCK.lost);
    expect(brock.stored().raidProgress.errands?.[0].lossesHeard).toBe(1);
    brock.talk();
    brock.read();
    brock.back();
    expect(brock.said.filter((lines) => lines[0] === BROCK.lost[0])).toHaveLength(1);
  });
});

/**
 * The captain's ask was for people walking about who give you missions: the
 * S.S. Anne's captain on the long pier asks his favour in the same box, and
 * with no counter behind him there is nothing to open after it.
 */
describe('a favour asked by somebody about the harbour', () => {
  beforeEach(() => forgetDeclinedErrands());
  const LOG = asked(errandOf(harbourGiver('ss-anne-captain')));

  it('waits to ask while the Marsh his ship lies in is shut behind Koga', () => {
    const pier = workshop([], {}, { defeatedBosses: [MISTY_BOSS_ID] }, 'pier');
    pier.talk();
    expect(pier.said).not.toContainEqual(LOG.asks);
    expect(pier.stored().raidProgress.errands ?? []).toEqual([]);
  });

  it('is spoken to past the partner when the partner stands between, and the partner when nobody wants a word', () => {
    // The fresh-player playtest of 2 Dec 2026 walked up to the Gym Guide's "!",
    // and CHARMANDER, at heel between them, answered the key.
    const pier = workshop([], {}, { defeatedBosses: [MISTY_BOSS_ID, KOGA_BOSS_ID] }, 'pier');
    const captain = HARBOUR_PEOPLE.find((person) => person.id === 'ss-anne-captain')!;
    const partnerTile = { x: captain.position.x, y: captain.position.y + 1 };
    const partnerTalks: number[] = [];
    Object.assign(pier.scene, {
      currentTile: { x: captain.position.x, y: captain.position.y + 2 },
      partnerAt: (tile: { x: number; y: number }) => tile.x === partnerTile.x && tile.y === partnerTile.y,
      talkToPartner: () => partnerTalks.push(1),
      harbourMarks: new Map([[captain.id, {}]]),
    });
    pier.talk();
    expect(partnerTalks).toEqual([]);
    expect(pier.faced).toEqual(['ss-anne-captain']);
    expect(pier.said).toEqual([LOG.asks]);

    const quiet = workshop([], {}, {}, 'pier');
    Object.assign(quiet.scene, {
      currentTile: { x: captain.position.x, y: captain.position.y + 2 },
      partnerAt: (tile: { x: number; y: number }) => tile.x === partnerTile.x && tile.y === partnerTile.y,
      talkToPartner: () => partnerTalks.push(1),
    });
    quiet.talk();
    expect(partnerTalks).toEqual([1]);
    expect(quiet.said).toEqual([]);
  });

  it('is spoken to past the partner at the Gym Guide while he watches for a word, and not once he has had it', () => {
    // He wears no "!" (`base/gymGuide.ts`): turning to watch the player is his
    // one sign, and the partner at heel took the key meant for him.
    const guide = HARBOUR_PEOPLE.find((person) => person.id === 'gym-guide')!;
    const past = (watching: boolean) => {
      const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
      Object.assign(scene, {
        place: { room: undefined },
        currentTile: { x: guide.position.x, y: guide.position.y + 2 },
        facing: 'up',
        partnerAt: (tile: { x: number; y: number }) => tile.x === guide.position.x && tile.y === guide.position.y + 1,
        harbourLife: { at: (tile: { x: number; y: number }) => (tile.x === guide.position.x && tile.y === guide.position.y ? guide : undefined) },
        harbourMarks: new Map(),
        thoughts: new Map(),
        shoreKeeper: null,
        guideWatching: () => (watching ? { id: guide.id, tile: { x: 0, y: 0 } } : undefined),
      });
      return (scene.waitingPastThePartner as () => unknown).call(scene);
    };
    expect(past(true)).toEqual(guide.position);
    expect(past(false)).toBeUndefined();
  });

  it('turns to the player, asks, and takes a YES with nothing opened after', () => {
    // THE WRECK is in the Marsh, so the log is asked for once Koga is beaten.
    const pier = workshop([], {}, { defeatedBosses: [MISTY_BOSS_ID, KOGA_BOSS_ID] }, 'pier');
    pier.talk();
    expect(pier.faced).toEqual(['ss-anne-captain']);
    expect(pier.said).toEqual([LOG.asks]);
    pier.read();
    expect(questions.at(-1)!.lines).toEqual([LOG.question]);
    pier.answer('YES');
    expect(pier.said.at(-1)).toEqual([LOG.accepted]);
    expect(pier.stored().raidProgress.errands).toEqual([{ id: LOG.id, status: 'started', found: 0, lossesHeard: 0 }]);
    pier.read();
    expect(pier.said.at(-1)).toEqual([LOG.accepted]);
  });

  it('hands the log over on the pier and pays HM01', () => {
    const pier = workshop([{ id: LOG.id, status: 'started', found: 1, lossesHeard: 0 }], { [LOG.itemId]: 1 }, {}, 'pier');
    pier.talk();
    expect(pier.said).toEqual([["You handed over the SHIP'S LOG.", ...LOG.thanks, 'You received HM01 from Captain Hale.']]);
    expect(pier.stored().stash.itemCount('hm01-cut')).toBe(1);
    expect(pier.stored().stash.itemCount(LOG.itemId)).toBe(0);
  });
});
