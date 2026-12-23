import { describe, expect, it } from 'vitest';
import { DAY_CARE_KEEPER } from '../base/dayCarePen';
import { getItemById, isErrandItem, isFoundOnly, ITEMS, type ItemId } from '../items';
import { packGrid } from '../items/packs';
import { getSpeciesById } from '../pokemon';
import { availableInsertionIds, frontDoorFor, generateRunPlan } from '../run/runGeneration';
import { FIRST_CONTRACT_ID } from '../objectives/contracts';
import { CONTRACT_REWARD_INSERTIONS, DEFAULT_RAID_PROGRESS } from '../save/SaveManager';
import { retireMapsForTests, RETIRED_MAPS } from '../world/mapRoster';
import { HARBOUR_PEOPLE, harbourLifeAt } from '../base/harbourLife';
import { stepDistances } from '../world/mapStructure';
import { heldTrainerId } from '../world/heldThings';
import { getWorldMap } from '../worldMap';
import { gymsBefore, KOGA_BOSS_ID, MISTY_BOSS_ID } from '../world/valeQuarters';
import {
  clampErrandRecords,
  declineErrand,
  ERRANDS,
  errandBeat,
  errandDistrict,
  errandLines,
  LOST_THING_WAITS_LINE,
  saidWhereItIs,
  errandToSay,
  FAVOUR_ANSWERS,
  forgetDeclinedErrands,
  harbourGiver,
  mayAskAFavour,
  errandForItem,
  errandLoot,
  errandOf,
  errandOpen,
  openErrandForItem,
  somebodysThings,
  errandKeeperSaid,
  errandPlace,
  errandQuarter,
  errandRewardFor,
  errandSquares,
  errandsToLay,
  getErrand,
  withErrandAsked,
  withErrandCompleted,
  withErrandFound,
  withErrandLossesHeard,
  oakRemindsOf,
  thingHandedOver,
  errandSpeakerName,
  errandThingSaid,
  giverCalled,
  type ErrandProgress,
} from './errands';
import { askedFor } from './errands.testkit';
import { BANK_MISSIONS, missionTitle } from '../base/bankMissions';
import { MACHINES } from '../pokemon/machines';
import { fireRedCaps } from '../ui/fireRedCaps';
import { TRADER_BARTERS } from './trader';
import { GENERATED_SPECIES } from '../pokemon/generated/speciesCatalogue';

const FRESH: ErrandProgress = DEFAULT_RAID_PROGRESS;
/** A new save with one raid behind it. */
const BEEN_OUT: ErrandProgress = { ...DEFAULT_RAID_PROGRESS, raidRecord: { 'greystone-vale': { deployed: 1, extracted: 0, wiped: 1 } } };
/** The same save with its first job banked, which is when anybody first asks a favour. */
const FIRST_JOB_DONE: ErrandProgress = { ...BEEN_OUT, standingContractsBanked: 1 };
/** A save that can drop into Greystone Vale, where every favour lies. */
const OPENED: ErrandProgress = {
  ...DEFAULT_RAID_PROGRESS,
  completedContracts: [FIRST_CONTRACT_ID],
  unlockedInsertions: ['floodplain-relay', ...CONTRACT_REWARD_INSERTIONS, 'greystone-vale'],
  // Every gym beaten, so a favour behind one is as open as any other.
  defeatedBosses: [MISTY_BOSS_ID, KOGA_BOSS_ID],
};
/** The doors a save has to have opened before an errand's place can be walked to: its gym's, and the gyms' before it. */
const gymDoorsFor = (errand: (typeof ERRANDS)[number]): readonly string[] => {
  const gym = errandQuarter(errand)?.gym;
  return gym ? [...gymsBefore(gym.bossId), gym.bossId] : [];
};
const nothing = (): number => 0;

describe('errands', () => {
  it('gives one errand to each of the four people at base and to two counters on the bay, and some to people about the harbour', () => {
    const keepers = ERRANDS.map((errand) => errand.giver).filter((giver) => !giver.startsWith('harbour:'));
    // THE BATTLE ARENA's and THE GAME CORNER's are two of the harbour's missions (`base/bankMissions.ts`).
    expect(keepers.sort()).toEqual(['battle-arena', 'boutique', 'game-corner', 'lab', 'stash', 'trader', 'workshop']);
    expect(new Set(ERRANDS.map((errand) => errand.id)).size).toBe(ERRANDS.length);
    for (const errand of ERRANDS) {
      expect(errandOf(errand.giver)).toBe(errand);
      expect(errandForItem(errand.itemId)).toBe(errand);
    }
  });

  /**
   * The captain's ask: "people walking around ... and they can give you
   * missions". A harbour giver is a person who is out at every hour, so a
   * favour can always be answered and its thing always handed over.
   */
  it('is asked by somebody about the harbour only if they are a person who is out day and night', () => {
    // The Day-Care Man is out by his pen at every hour, and is not one of the harbour's walkers.
    const harbour = ERRANDS.filter((errand) => errand.giver.startsWith('harbour:') && errand.giver !== harbourGiver(DAY_CARE_KEEPER.id));
    expect(harbour.map((errand) => errand.giver).sort()).toEqual([
      harbourGiver('course-keeper'),
      harbourGiver('cove-angler'),
      harbourGiver('dock-worker'),
      harbourGiver('green-gardener'),
      harbourGiver('harbour-policeman'),
      harbourGiver('library-reader'),
      harbourGiver('safari-warden'),
      harbourGiver('ss-anne-captain'),
    ]);
    expect(getErrand('feed-sack')!.giver).toBe(harbourGiver(DAY_CARE_KEEPER.id));
    expect(getErrand('feed-sack')!.speaker).toBe(DAY_CARE_KEEPER.design);
    for (const errand of harbour) {
      const person = HARBOUR_PEOPLE.find((each) => harbourGiver(each.id) === errand.giver);
      expect(person, errand.giver).toBeDefined();
      expect(person!.byDayOnly, errand.giver).toBeUndefined();
      expect(harbourLifeAt('night').some((figure) => figure.id === person!.id), errand.giver).toBe(true);
      expect(errand.speaker).toBe(person!.design);
    }
  });

  it('asks for a real thing that is found, never packed, and takes squares in the smallest pack', () => {
    const satchel = packGrid('satchel')!;
    for (const errand of ERRANDS) {
      const item = getItemById(errand.itemId);
      expect(item?.effect.type).toBe('errand');
      expect(isErrandItem(errand.itemId)).toBe(true);
      // Found-only: lost with the pack, kept only if the container held room.
      expect(isFoundOnly(errand.itemId)).toBe(true);
      expect(item!.footprint.width).toBeLessThanOrEqual(satchel.width);
      expect(item!.footprint.height).toBeLessThanOrEqual(satchel.height);
    }
    // Different weights, so each favour costs the pack something different.
    expect(new Set(ERRANDS.map(errandSquares))).toEqual(new Set([1, 2, 4]));
  });

  it('says where the thing is in the giver’s own words, truly, and never how big: the favours list shows that', () => {
    for (const errand of ERRANDS) {
      const place = errandPlace(errand);
      expect(place, `${errand.id} lies in no district`).not.toBe('');
      expect(errand.asks.join(' '), `${errand.id} asks without naming ${place}`).toContain(place);
      expect(errand.lost.join(' '), `${errand.id} is lost without naming ${place}`).toContain(place);
      // The page's lettering draws a curly mark as a slanted tick, beside the straight one every line uses.
      expect(place, `${errand.id}'s place keeps the plate's curly apostrophe`).not.toContain('\u2019');
      // The captain, 1 Dec 2026, of "two squares of your pack": "It's just not very human, is it?"
      expect(errand.asks.join(' '), `${errand.id} says its size`).not.toMatch(/\bsquares?\b/i);
    }
  });

  it("says TEAM PLANET took what they took, and never tells another story of it", () => {
    // The bell on their ship's ring had been "lost in a squall" (22 Dec 2026).
    // Never theirs to take: the hermit's book and RUFUS's belt.
    const neverTheirs = ['library-book', 'champion-belt'];
    for (const errand of ERRANDS.filter(({ mission }) => mission !== undefined)) {
      expect(errand.asks.join(' ').includes('TEAM PLANET'), `${errand.id}: ${errand.asks.join(' ')}`).toBe(!neverTheirs.includes(errand.id));
    }
  });

  it("has Oak remind a player of a mission in one line of his, whose and where, or who it goes to once it is home", () => {
    const joy = getErrand('medicine-bag')!;
    expect(oakRemindsOf(joy, false)).toBe("JOY's MEDICINE BAG - last seen in MILLBROOK. Bring it home, would you?");
    expect(oakRemindsOf(joy, true)).toBe("JOY's MEDICINE BAG is home! Take it to JOY.");
    expect(oakRemindsOf(getErrand('brocks-crate')!, false)).toBe("BROCK'S CRATE - last seen in GREYSTONE PEAKS. Bring it home, would you?");
    // A long place takes the short way of asking, so the line keeps to one box.
    expect(oakRemindsOf(getErrand('champion-belt')!, false)).toBe('The CHAMPION BELT - last seen at THE GREY STONES. Bring it home!');
    // And the longest leaves whose it is to the keeper who asked.
    expect(oakRemindsOf(getErrand('tackle-box')!, false)).toBe("The TACKLE BOX - last seen at THE ANGLERS' STAGE. Bring it home!");
    expect(oakRemindsOf(getErrand('gold-teeth')!, true)).toBe("The WARDEN's GOLD TEETH are home! Take them to the WARDEN.");
    for (const errand of ERRANDS) {
      for (const home of [false, true]) {
        // One dialogue box of two rows.
        expect(oakRemindsOf(errand, home).length, `${errand.id}: ${oakRemindsOf(errand, home)}`).toBeLessThanOrEqual(72);
      }
    }
  });

  it('lies in a place that can be walked to from its map’s front door with every door still shut but its gym’s', () => {
    for (const errand of ERRANDS) {
      const map = getWorldMap(errand.mapId, gymDoorsFor(errand));
      const door = frontDoorFor(errand.mapId)!;
      const steps = stepDistances(map.collision, door.position, new Set(), map.links);
      const areas = errandDistrict(errand)!.areas;
      const standing = areas.flatMap((area) =>
        Array.from({ length: area.width * area.height }, (_, index) => ({
          x: area.x + (index % area.width),
          y: area.y + Math.floor(index / area.width),
        })),
      ).filter(
        ({ x, y }) => (steps[y]?.[x] ?? -1) >= 0 && map.layers.canopy.tiles[y][x] < 0,
      );
      expect(standing.length, `${errand.id} has nowhere to lie`).toBeGreaterThan(0);
    }
  });

  /**
   * A favour is said in the dialogue box, one box a line, before it is
   * answered: the captain's ask was that it be "a normal Pokémon chat", where
   * the old overlay was two or three long sentences over a screen of numbers.
   * The box holds two rows of about 38 characters; 68 leaves room for where
   * the words happen to break.
   */
  it('is said with the straight apostrophe every line uses, and POKé BALL as the battle says it', () => {
    for (const errand of ERRANDS) {
      const answers = errand.mission === undefined ? [errand.question, errand.accepted, errand.declined] : [];
      for (const line of [...errand.asks, ...answers, ...errand.thanks, ...errand.lost, ...(errand.landing ?? []), errand.reward.received]) {
        expect(line, errand.id).not.toContain('\u2019');
        expect(line, errand.id).not.toMatch(/Poké Ball|POKÉ BALL/);
      }
    }
  });

  it('is said in a few short lines and ends on a question, as a normal Pokémon chat is', () => {
    for (const errand of ERRANDS) {
      for (const lines of [errand.asks, errand.thanks, errand.lost]) {
        expect(lines.length, errand.id).toBeGreaterThan(0);
        expect(lines.length, errand.id).toBeLessThanOrEqual(2);
      }
      const answers = errand.mission === undefined ? [errand.question, errand.accepted, errand.declined] : [];
      for (const line of [...errand.asks, ...answers, ...errand.thanks, ...errand.lost]) {
        expect(line.length, `${errand.id}: ${line}`).toBeLessThanOrEqual(68);
      }
      // One of the harbour's missions is given, never asked: it has no question.
      if (errand.mission !== undefined) {
        continue;
      }
      expect(errand.question, errand.id).toMatch(/\?$/);
      // The question shares its box with YES and NOT NOW, on the row under it,
      // so it is one row of the box (about 38 characters) or it runs into them.
      expect(errand.question.length, `${errand.id}: ${errand.question}`).toBeLessThanOrEqual(34);
      // NOT NOW says when it will be asked again, which is the rule it keeps.
      expect(errand.declined, errand.id).toContain('after your next raid');
    }
    expect(FAVOUR_ANSWERS).toEqual(['YES', 'NOT NOW']);
  });

  // "You handed over the MEDICINE BAG." stood under a picture of it being handed
  // over (the judge of the first ten minutes, 22 Dec 2026).
  it('says the hand-over as the thanks and what came back, and leaves what went across to be seen', () => {
    const brock = errandOf('workshop')!;
    expect(errandLines({ kind: 'thanks', errand: brock })).toEqual([
      ...brock.thanks,
      'You received TM39 from BROCK.',
    ]);
    const captain = errandOf(harbourGiver('ss-anne-captain'));
    if (!captain || captain.mission !== undefined) {
      throw new Error('the captain asks his favour');
    }
    expect(errandLines({ kind: 'ask', errand: captain })).toBe(captain.asks);
    expect(errandLines({ kind: 'lost', errand: brock })).toBe(brock.lost);
    // Where Oak has just spoken, the giver's own words are named; what came back is not.
    const named = errandLines({ kind: 'thanks', errand: brock }, brock.reward, (line) => `BROCK: "${line}"`);
    expect(named).toEqual([...brock.thanks.map((line) => `BROCK: "${line}"`), 'You received TM39 from BROCK.']);
  });

  // The usability test, 12 Dec 2026: "Keep it - and this, off the step." was
  // read by three of five first-hour players as keeping the key they had just
  // handed over ("Keep what? I just gave it to you."). Before "You received a
  // BALL CUSHION." he says the house is theirs and where the cushion was, and
  // tells them to keep nothing.
  it("has the POLICEMAN say the house is the player's as the key is handed over, and the cushion was on its step", () => {
    const key = ERRANDS.find((errand) => errand.id === 'bolthole-key')!;
    const named = (line: string) => `POLICEMAN: "${line}"`;
    expect(errandLines({ kind: 'thanks', errand: key }, key.reward, named)).toEqual([
      'POLICEMAN: "Well I never - you found it!"',
      'POLICEMAN: "Your house! This was on its step."',
      'You received a BALL CUSHION.',
    ]);
    for (const line of key.thanks) {
      expect(line).not.toMatch(/\bkeep\b/i);
    }
  });

  // The first-session critic, 7 Dec 2026: the heal ended on three boxes and a
  // job in YOUR THINGS. Put on the partner, they are one box of hers, and the
  // next fight shows what they do.
  it("puts Joy's LEFTOVERS on the partner in one box of hers, and says where they are given only when they went to the vault", () => {
    const joy = ERRANDS.find((errand) => errand.id === 'medicine-bag')!;
    const named = (line: string) => `JOY: "${line}"`;
    expect(errandLines({ kind: 'thanks', errand: joy }, joy.reward, named, 'CHARMANDER')).toEqual([
      'JOY: "Our MEDICINE BAG! Thank you so much - everything is still in it."',
      'JOY: "Here - LEFTOVERS for CHARMANDER to hold!"',
    ]);
    // The partner already holding something: into the vault, and where they are given.
    const lines = errandLines({ kind: 'thanks', errand: joy }, joy.reward, named);
    expect(lines.slice(-2)).toEqual(['You received LEFTOVERS.', 'JOY: "Pick a holder on your TEAM (P)."']);
    for (const errand of ERRANDS.filter((each) => each.id !== 'medicine-bag')) {
      expect(errand.reward.putOnThePartner, errand.id).toBeUndefined();
    }
    // Only a thing used somewhere unshown says so.
    for (const errand of ERRANDS.filter((each) => each.id !== 'medicine-bag')) {
      expect(errand.reward.use, errand.id).toBeUndefined();
    }
  });

  it("names what went across as FireRed names an item, with 'the' unless it is the giver's own", () => {
    expect(Object.fromEntries(ERRANDS.map((errand) => [errand.id, thingHandedOver(errand)]))).toEqual({
      'oaks-parcel': "OAK'S PARCEL",
      'medicine-bag': 'the MEDICINE BAG',
      'brocks-crate': "BROCK'S CRATE",
      'old-amber': 'the OLD AMBER',
      'ships-log': "the SHIP'S LOG",
      'gold-teeth': 'the GOLD TEETH',
      'tackle-box': 'the TACKLE BOX',
      'watering-can': 'the WATERING CAN',
      'ships-bell': "the SHIP'S BELL",
      'champion-belt': 'the CHAMPION BELT',
      'coin-case': 'the COIN CASE',
      'sun-hat': 'the SUN HAT',
      'bolthole-key': 'the BOLTHOLE KEY',
      'pattern-book': 'the PATTERN BOOK',
      'library-book': 'the LIBRARY BOOK',
      'feed-sack': 'the FEED SACK',
    });
  });

  it("calls everybody who gives a mission what their own words are said under", () => {
    for (const { errand } of BANK_MISSIONS) {
      // A place is called by its own name, and whoever stands in it speaks for it.
      if (!/^the /.test(errand.name)) {
        expect(giverCalled(errand).replace(/^the /, ''), errand.id).toBe(errandSpeakerName(errand));
      }
    }
  });

  it("names a thing as whose it is: the giver's own, or the GIRL's for Bram's daughter's hat", () => {
    const said = (id: string) => errandThingSaid(ERRANDS.find((errand) => errand.id === id)!);
    expect(said('medicine-bag')).toBe("JOY's MEDICINE BAG");
    // Every box he speaks in calls him ANGLER: "Who's NED?" (a new player on a phone, 22 Dec 2026).
    expect(said('tackle-box')).toBe("the ANGLER's TACKLE BOX");
    expect(missionTitle({ id: 'tackle-box' })?.title).toBe("ANGLER'S TACKLE BOX");
    // Bram asks for it, but it is his girl's: "Her hat!" at the hand-over.
    expect(said('sun-hat')).toBe("the GIRL's SUN HAT");
  });

  it('asks again after the next raid when the favour is turned down, and only the favour', () => {
    forgetDeclinedErrands();
    const giver = harbourGiver('ss-anne-captain');
    const other = harbourGiver('safari-warden');
    const captain = errandOf(giver)!;
    expect(errandToSay(giver, OPENED, nothing, 3)).toEqual({ kind: 'ask', errand: captain });
    declineErrand(captain.id, 3);
    expect(errandToSay(giver, OPENED, nothing, 3)).toBeUndefined();
    // The door still says there is a favour to ask: it is not withdrawn.
    expect(errandBeat(giver, OPENED, nothing)).toEqual({ kind: 'ask', errand: captain });
    expect(errandToSay(giver, OPENED, nothing, 4)).toEqual({ kind: 'ask', errand: captain });
    // A turn-down holds nothing else back: a thing home is still taken.
    const errands = withErrandFound(withErrandAsked(undefined, captain.id), captain.id);
    const inVault = (itemId: ItemId): number => (itemId === captain.itemId ? 1 : 0);
    expect(errandToSay(giver, { ...OPENED, errands }, inVault, 3)).toEqual({ kind: 'thanks', errand: captain });
    // Nor does it touch anybody else's favour.
    expect(errandToSay(other, OPENED, nothing, 3)).toEqual({ kind: 'ask', errand: errandOf(other)! });
    forgetDeclinedErrands();
  });

  it('pays something that exists, and says what it paid', () => {
    for (const errand of ERRANDS) {
      expect(errand.reward.items.length + (errand.reward.pokemon?.length ?? 0)).toBeGreaterThan(0);
      for (const { itemId } of errand.reward.items) {
        expect(ITEMS[itemId], itemId).toBeDefined();
        expect(isErrandItem(itemId)).toBe(false);
      }
      for (const { speciesId } of errand.reward.pokemon ?? []) {
        expect(getSpeciesById(speciesId), speciesId).toBeDefined();
      }
      expect(errand.reward.received).toMatch(/^You received /);
      // What is received is named in the capitals every box names a thing in, as
      // FireRed's own line does: "You received five Poké Balls." and "an Eevee"
      // stood beside "five GREAT BALLS" and "a MOON STONE" (the AI-stank hunt,
      // 7 Dec 2026). Only the counting word stays small.
      // Two things are joined by a small "and", as the CAPTAIN's "a LINEN ROLL and a PARTS CRATE" is.
      const things = errand.reward.received.replace(/^You received /, '').replace(/ from .*|\.$/g, '').split(' and ');
      for (const thing of things.map((each) => each.replace(/^(an? |one |two |three |four |five )/, ''))) {
        expect(thing, errand.id).toBe(fireRedCaps(thing));
      }
    }
  });

  // ₽1000 off the SHOPKEEPER and nothing for the three jobs after it left the
  // next hat out of reach every time (the balance plan, 22 Dec 2026).
  it('shares the shop’s first takings over four jobs, and the first of them buys a hat', () => {
    const paid = ['pattern-book', 'watering-can', 'library-book', 'feed-sack'].map(
      (id) => ERRANDS.find((errand) => errand.id === id)!.reward.items.find(({ itemId }) => itemId === 'money')?.quantity ?? 0,
    );
    expect(paid.every((money) => money > 0)).toBe(true);
    expect(paid.reduce((sum, money) => sum + money, 0)).toBe(1000);
    expect(paid[0]).toBeGreaterThanOrEqual(380);
  });

  it('names the move on a gift disc in the capitals the battle says it in', () => {
    // FireRed's own "HM04 contains STRENGTH.", beside a battle's "learned
    // ROCK TOMB!": "Rock Tomb hurls boulders" and "HM01 is Cut." were the
    // only moves a box named in sentence case (the AI-stank hunt, 7 Dec 2026).
    let named = 0;
    for (const errand of ERRANDS) {
      for (const { itemId } of errand.reward.items) {
        const move = MACHINES[itemId]?.move.name;
        for (const line of move ? errand.thanks : []) {
          if (line.toLowerCase().includes(move.toLowerCase())) {
            named += 1;
            expect(line, errand.id).toContain(move.toUpperCase());
          }
        }
      }
    }
    expect(named).toBeGreaterThan(0);
  });

  it('is only asked once its map can be dropped into', () => {
    for (const errand of ERRANDS) {
      expect(errandOpen(errand, FRESH)).toBe(false);
      expect(errandOpen(errand, OPENED)).toBe(true);
      expect(availableInsertionIds(OPENED)).toContain(frontDoorFor(errand.mapId)!.id);
      expect(errandBeat(errand.giver, FRESH, nothing)).toBeUndefined();
    }
  });

  /**
   * Every favour was first laid on a map retired on 22 Oct, which left all
   * four closed to a new save and a favour already taken with nowhere to be
   * finished. With the roster as shipped, a new save is asked every one.
   */
  it('is asked of a new save with the shipped roster, on the one map in play', () => {
    retireMapsForTests(RETIRED_MAPS);
    try {
      for (const errand of ERRANDS) {
        expect(errand.mapId).toBe('greystone-vale');
        // A favour behind a gym is asked once its doors are open, and every
        // other one straight away.
        const out = { ...FIRST_JOB_DONE, defeatedBosses: gymDoorsFor(errand) };
        expect(errandOpen(errand, out), errand.id).toBe(true);
        // One of the harbour's missions is given as its bank comes next, never asked (`base/bankMissions.ts`).
        if (errand.mission) {
          expect(errandBeat(errand.giver, out, nothing), errand.id).toBeUndefined();
          continue;
        }
        expect(errandBeat(errand.giver, out, nothing)).toEqual({ kind: 'ask', errand });
        // Not before the first job is banked (`mayAskAFavour`).
        expect(errandBeat(errand.giver, { ...out, standingContractsBanked: 0 }, nothing)).toBeUndefined();
        // Nobody asks a favour of somebody on their way to their first raid.
        expect(errandOpen(errand, FRESH), errand.id).toBe(false);
      }
    } finally {
      retireMapsForTests([]);
    }
  });

  it('asks one favour at a time, and only once a job has been banked', () => {
    retireMapsForTests(RETIRED_MAPS);
    try {
      oneAtATime();
    } finally {
      retireMapsForTests([]);
    }
  });

  const oneAtATime = (): void => {
    // Every favour still asked rather than given lies past the gyms.
    const [first, second] = ERRANDS.filter((errand) => errand.mission === undefined);
    const out = { ...FIRST_JOB_DONE, defeatedBosses: [...gymDoorsFor(first), ...gymDoorsFor(second)] };
    expect(mayAskAFavour(BEEN_OUT)).toBe(false);
    expect(mayAskAFavour(out)).toBe(true);
    expect(errandBeat(second.giver, out, nothing)).toEqual({ kind: 'ask', errand: second });
    // With the first taken, nobody else asks until it is done.
    const taking = { ...out, errands: withErrandAsked(out.errands, first.id) };
    expect(mayAskAFavour(taking)).toBe(false);
    expect(errandBeat(second.giver, taking, nothing)).toBeUndefined();
    // ... and the one in hand still answers to its own giver.
    expect(errandBeat(first.giver, taking, (itemId) => (itemId === first.itemId ? 1 : 0))).toEqual({ kind: 'thanks', errand: first });
    const done = { ...taking, errands: withErrandCompleted(taking.errands, first.id) };
    expect(errandBeat(second.giver, done, nothing)).toEqual({ kind: 'ask', errand: second });
  };

  /**
   * The captain's log lies at THE WRECK and the Warden's teeth in SAFARI
   * MARSH, both past Koga's doors: asked of a save that cannot walk there, a
   * favour would be a promise the game cannot keep (the gyms plan, 1.4).
   */
  it('asks a favour in the Marsh only once Koga is beaten', () => {
    const marsh = ERRANDS.filter((errand) => errandQuarter(errand)?.gym?.bossId === KOGA_BOSS_ID);
    expect(marsh.map((errand) => errand.id).sort()).toEqual(['gold-teeth', 'ships-log']);
    for (const errand of marsh) {
      const misty = { ...OPENED, defeatedBosses: [MISTY_BOSS_ID] };
      expect(errandOpen(errand, misty), errand.id).toBe(false);
      expect(errandBeat(errand.giver, misty, nothing)).toBeUndefined();
      expect(errandOpen(errand, { ...OPENED, defeatedBosses: [MISTY_BOSS_ID, KOGA_BOSS_ID] }), errand.id).toBe(true);
      // The explorer run opens every door, and so every favour.
      expect(errandOpen(errand, { ...OPENED, defeatedBosses: [], openedGates: [KOGA_BOSS_ID] }), errand.id).toBe(true);
    }
    // Nothing else in the vale waits on a gym.
    for (const errand of ERRANDS.filter((one) => !marsh.includes(one))) {
      expect(errandQuarter(errand)?.gym, errand.id).toBeUndefined();
    }
  });

  it('names a place its map has, and lays it in that place by its id', () => {
    for (const errand of ERRANDS) {
      const district = errandDistrict(errand);
      expect(district?.name, errand.id).toBe(errand.place);
      expect(errandLoot(errand).district).toBe(district!.id);
    }
  });

  it('asks, then waits, thanks when the thing is home, and asks after it when it was found and lost', () => {
    const brock = errandOf('workshop')!;
    // Brock's crate is THE QUAY's mission (`base/bankMissions.ts`): given, never asked.
    expect(errandBeat('workshop', OPENED, nothing)).toBeUndefined();

    let errands = withErrandAsked(undefined, brock.id);
    // Asked twice is asked once.
    expect(withErrandAsked(errands, brock.id)).toBe(errands);
    expect(errandBeat('workshop', { ...OPENED, errands }, nothing)).toBeUndefined();

    // Picked up in a raid that did not bring it home.
    errands = withErrandFound(errands, brock.id);
    expect(errandBeat('workshop', { ...OPENED, errands }, nothing)).toEqual({ kind: 'lost', errand: brock });
    errands = withErrandLossesHeard(errands, brock.id);
    expect(errandBeat('workshop', { ...OPENED, errands }, nothing)).toBeUndefined();

    // Picked up again and banked: it is in the vault.
    errands = withErrandFound(errands, brock.id);
    const inVault = (itemId: ItemId): number => (itemId === brock.itemId ? 1 : 0);
    expect(errandBeat('workshop', { ...OPENED, errands }, inVault)).toEqual({ kind: 'thanks', errand: brock });

    errands = withErrandCompleted(errands, brock.id);
    expect(errandBeat('workshop', { ...OPENED, errands }, inVault)).toBeUndefined();
    expect(errandBeat('workshop', { ...OPENED, errands }, nothing)).toBeUndefined();
  });

  // Missions first-hour playtest, 6 Dec 2026: the POLICEMAN said the MEOWTH
  // had the key back in its hoard while the next raid landed to Oak's "YOUR
  // THINGS are where you fell, BOLTHOLE KEY and all".
  it('says a lost thing waits where the player fell while the bag there holds it', () => {
    const policeman = ERRANDS.find((errand) => errand.id === 'bolthole-key')!;
    const errands = withErrandFound(withErrandAsked(undefined, policeman.id), policeman.id);
    const haul = (itemId: ItemId, mapId = policeman.mapId) => ({ mapId, position: { x: 1, y: 1 }, items: [{ itemId, quantity: 1 }], pokemon: [] });
    const waiting = errandBeat(policeman.giver, { ...OPENED, errands, lostHaul: haul(policeman.itemId) }, nothing);
    expect(waiting).toEqual({ kind: 'lost', errand: policeman, waits: true });
    expect(errandLines(waiting!)).toEqual([policeman.lost[0], LOST_THING_WAITS_LINE]);
    // A bag that holds something else, or lies on another map, is not where the key is.
    for (const other of [haul('potion'), haul(policeman.itemId, 'pallet-town')]) {
      const beat = errandBeat(policeman.giver, { ...OPENED, errands, lostHaul: other }, nothing);
      expect(beat).toEqual({ kind: 'lost', errand: policeman });
      expect(errandLines(beat!)).toBe(policeman.lost);
    }
    // No giver says where the thing is in the line that is kept: the last line is the one that changes.
    for (const errand of ERRANDS) {
      expect(errand.lost.length, errand.id).toBeGreaterThanOrEqual(2);
    }
    // Each keeper says where in their own words: six of them once said
    // "It'll still be at THE PLACE." with only the place changed (7 Dec 2026).
    const shapes = ERRANDS.flatMap((errand) => errand.lost.map((line) => line.replace(errandPlace(errand), 'THE PLACE')));
    expect(new Set(shapes).size, shapes.join('\n')).toBe(shapes.length);
    // The SAFARI WARDEN has lost his teeth, and says it his own way.
    const warden = ERRANDS.find((errand) => errand.lostWaits !== undefined)!;
    expect(errandLines({ kind: 'lost', errand: warden, waits: true }).at(-1)).toBe(warden.lostWaits);
    // Said again at the shore while it is in hand, the POLICEMAN's ask ends where the key is.
    expect(saidWhereItIs(policeman.asks, policeman, { lostHaul: haul(policeman.itemId) })).toEqual([policeman.asks[0], LOST_THING_WAITS_LINE]);
    expect(saidWhereItIs(policeman.asks, policeman, {})).toBe(policeman.asks);
    // Each fits a box, as every other line a giver says does.
    for (const line of [LOST_THING_WAITS_LINE, warden.lostWaits!]) {
      expect(line.length, line).toBeLessThanOrEqual(68);
    }
  });

  it("thanks in the keeper's own words, never mostly the thing's name said back", () => {
    // Eleven of the fourteen thank-yous opened "My can!", "Our patterns!", as
    // it is seen to go to them (the AI-stank hunt, 7 Dec 2026).
    const echoes = ERRANDS.filter((errand) => /^(?:My|Our|Her|His|The)(?: [\w']+){1,3}!/.test(errand.thanks[0]));
    expect(echoes.length, echoes.map((errand) => errand.thanks[0]).join('\n')).toBeLessThanOrEqual(Math.floor(ERRANDS.length / 3));
  });

  it('names a Pokémon in capitals, as the box after it does', () => {
    const kinds = new RegExp(`\\b(${GENERATED_SPECIES.map((species) => species.name).join('|')})\\b`, 'gi');
    for (const errand of ERRANDS) {
      const answers = errand.mission === undefined ? [errand.question, errand.accepted, errand.declined] : [];
      for (const line of [...errand.asks, ...answers, ...errand.thanks, ...errand.lost, ...(errand.landing ?? []), errand.reward.received]) {
        for (const [name] of line.matchAll(kinds)) {
          expect(name, `${errand.id}: ${line}`).toBe(name.toUpperCase());
        }
      }
    }
  });

  it('lays only the things still out there: asked, not done, and not already home', () => {
    const [oak, joy, brock] = ERRANDS;
    let errands = askedFor(oak.id, joy.id, brock.id);
    errands = withErrandCompleted(errands, oak.id);
    const joyHome = (itemId: ItemId): number => (itemId === joy.itemId ? 1 : 0);
    expect(errandsToLay({ errands }, joyHome, () => false)).toEqual([brock]);
    // Nor what nobody has asked for yet: BROCK stood at his shore with it still to say (Olly's rule, 22 Dec 2026).
    expect(errandsToLay({ errands: withErrandAsked(undefined, brock.id) }, () => 0, () => false)).toEqual([]);
    // JOY no differently, on a save from before she ran in with it: hers used to be out there first.
    expect(errandsToLay({ errands: withErrandAsked(undefined, 'medicine-bag') }, () => 0, () => false)).toEqual([]);
    // A find is only counted for an errand in hand.
    expect(withErrandFound(errands, oak.id)).toEqual(errands);
  });

  /**
   * The endgame bug hunt (12 Nov 2026), finding 1: nothing woke an Aerodactyl.
   * Bill keeps the first lump of amber on his desk, and PINE HOLLOW goes on
   * weeping it - each lump after his a fossil for Oak's machine - until the
   * Pokédex owns one, and only while the save holds none.
   */
  it('lays the amber again once Bill has his, until an Aerodactyl is owned', () => {
    const amber = getErrand('old-amber')!;
    const done = withErrandCompleted(withErrandAsked(undefined, amber.id), amber.id);
    const none = (): number => 0;
    expect(errandsToLay({ errands: done }, none, () => false)).toEqual([amber]);
    expect(errandsToLay({ errands: done }, (itemId) => (itemId === 'old-amber' ? 1 : 0), () => false)).toEqual([]);
    expect(errandsToLay({ errands: done }, none, (speciesId) => speciesId === 'aerodactyl')).toEqual([]);
    // Never before Bill has asked for his.
    expect(errandsToLay({ errands: undefined }, none, () => false)).toEqual([]);
  });

  it('is laid by the raid in its own place, as a prize, without moving any other roll', () => {
    const brock = errandOf('workshop')!;
    const without = generateRunPlan(7, undefined, 'greystone-vale', undefined);
    const withIt = generateRunPlan(
      7, undefined, 'greystone-vale', undefined, undefined, [], {}, [], [], false, [], [errandLoot(brock)],
    );
    const laid = withIt.loot['greystone-vale'].filter((piece) => piece.itemId === brock.itemId);
    expect(laid).toHaveLength(1);
    const areas = errandDistrict(brock)!.areas;
    expect(
      areas.some(
        (area) =>
          laid[0].position.x >= area.x &&
          laid[0].position.x < area.x + area.width &&
          laid[0].position.y >= area.y &&
          laid[0].position.y < area.y + area.height,
      ),
    ).toBe(true);
    expect(laid[0].chance).toBe(1);
    expect(withIt.loot['greystone-vale'].filter((piece) => piece.itemId !== brock.itemId)).toEqual(
      without.loot['greystone-vale'],
    );
    expect(withIt.trainers).toEqual(without.trainers);
    expect(withIt.hunter).toEqual(without.hunter);
  });

  it('moves nothing else on the ground whichever tile it lands on: the stake, the trail and the shimmering grass stand where they would', () => {
    // The seed above was one where it did: with High Moor redrawn, Brock's
    // crate was seated, a step ahead of the stake, on one of the tiles the
    // stake chooses among, and the same roll put the stake a tile over. Asked
    // of a spread of seeds and of every errand on the vale, so it is not one
    // seed's luck either way.
    const moved: string[] = [];
    for (const errand of ERRANDS.filter((each) => each.mapId === 'greystone-vale')) {
      for (let seed = 1; seed <= 12; seed += 1) {
        const without = generateRunPlan(seed, undefined, 'greystone-vale', undefined);
        const withIt = generateRunPlan(
          seed, undefined, 'greystone-vale', undefined, undefined, [], {}, [], [], false, [], [errandLoot(errand)],
        );
        const others = withIt.loot['greystone-vale'].filter((piece) => piece.itemId !== errand.itemId);
        if (JSON.stringify(others) !== JSON.stringify(without.loot['greystone-vale'])) moved.push(`${errand.id} seed ${seed}: loot`);
        if (JSON.stringify(withIt.shimmer) !== JSON.stringify(without.shimmer)) moved.push(`${errand.id} seed ${seed}: shimmer`);
        // Whoever holds it (`world/heldThings.ts`) is the one trainer more.
        const holder = heldTrainerId(`errand-${errand.id}`);
        const otherTrainers = withIt.trainers.filter((trainer) => trainer.trainer.id !== holder);
        if (JSON.stringify(otherTrainers) !== JSON.stringify(without.trainers)) moved.push(`${errand.id} seed ${seed}: trainers`);
        // And it shares a tile with nothing.
        const laid = withIt.loot['greystone-vale'].find((piece) => piece.itemId === errand.itemId);
        if (laid) {
          const at = `${laid.position.x},${laid.position.y}`;
          if (others.some((piece) => `${piece.position.x},${piece.position.y}` === at)) moved.push(`${errand.id} seed ${seed}: shares ${at}`);
          if (withIt.shimmer && `${withIt.shimmer.position.x},${withIt.shimmer.position.y}` === at) moved.push(`${errand.id} seed ${seed}: on the shimmer`);
          if (otherTrainers.some((trainer) => `${trainer.position.x},${trainer.position.y}` === at)) moved.push(`${errand.id} seed ${seed}: under a trainer`);
        }
      }
    }
    expect(moved).toEqual([]);
  });

  it('reads a save back as errands that exist, once each, never more heard than found', () => {
    expect(clampErrandRecords(undefined)).toEqual([]);
    expect(
      clampErrandRecords([
        { id: 'brocks-crate', status: 'started', found: 2, lossesHeard: 9, told: 'yes' },
        { id: 'gold-teeth', status: 'started', found: 0, lossesHeard: 0, told: true },
        { id: 'brocks-crate', status: 'completed', found: 0, lossesHeard: 0 },
        { id: 'nobody', status: 'started', found: 0, lossesHeard: 0 },
        { id: 'old-amber', status: 'lost', found: 0, lossesHeard: 0 },
        { id: 'oaks-parcel', status: 'completed', found: -1, lossesHeard: 'x' },
        'nonsense',
      ]),
    ).toEqual([
      { id: 'brocks-crate', status: 'started', found: 2, lossesHeard: 2 },
      { id: 'gold-teeth', status: 'started', found: 0, lossesHeard: 0, told: true },
      { id: 'oaks-parcel', status: 'completed', found: 0, lossesHeard: 0 },
    ]);
  });

  it('has Brock say what his present teaches and what kind it is for, with no list of names', () => {
    const brock = ERRANDS.find((errand) => errand.id === 'brocks-crate')!;
    expect(brock.thanks.at(-1)).toBe('TM39 teaches ROCK TOMB. ROCK POKéMON love it!');
    // As he says: the two of his own team read it, and every ROCK kind a raid meets.
    const learners = MACHINES['tm39-rock-tomb'].learners;
    for (const his of ['geodude', 'onix']) {
      expect(learners).toContain(his);
    }
  });
});

/**
 * An HM is never used up, so a second copy does nothing: Captain Hale's HM01
 * handed to a player who already had one off Bill was no reward at all (the
 * 20 Nov AI playtest, #92). An HM already owned is paid as its worth at Bill's.
 */
describe('a favour that pays an HM already owned', () => {
  const captain = getErrand('ships-log')!;
  const warden = getErrand('gold-teeth')!;

  it('pays the HM to a save without one', () => {
    expect(errandRewardFor(captain, () => false)).toBe(captain.reward);
  });

  it('pays what Bill asks for the HM instead, and says so', () => {
    const bill = TRADER_BARTERS.find((barter) => barter.gives.itemId === 'hm01-cut')!;
    const reward = errandRewardFor(captain, (itemId) => itemId === 'hm01-cut');
    expect(reward.items).toEqual(bill.takes);
    expect(reward.received).toBe('You already have HM01, so the CAPTAIN gave you a LINEN ROLL and a PARTS CRATE instead.');
    expect(reward.summary).toBe('1 Linen Roll and 1 Parts Crate, as you already have HM01 Cut');
    // Only the HM held is swapped: another HM in the vault changes nothing here.
    expect(errandRewardFor(warden, (itemId) => itemId === 'hm01-cut')).toBe(warden.reward);
  });

  it('swaps only a disc that is never used up', () => {
    for (const errand of ERRANDS) {
      for (const { itemId } of errand.reward.items) {
        const swapped = errandRewardFor(errand, (held) => held === itemId);
        expect(swapped === errand.reward, `${errand.id}: ${itemId}`).toBe(!itemId.startsWith('hm'));
      }
    }
  });
});

describe('a keeper named inside somebody else\'s line', () => {
  // The later-missions hunt, 6 Dec 2026: a mission's find said "Walk out with
  // it and Reader Maud gets it back.", where Oak's walk says "the READER".
  it('is in capitals, by what they are called or by their own name, and Oak is OAK', () => {
    expect(errandKeeperSaid(getErrand('library-book')!)).toBe('the READER');
    expect(errandKeeperSaid(getErrand('brocks-crate')!)).toBe('BROCK');
    expect(errandKeeperSaid(getErrand('medicine-bag')!)).toBe('JOY');
    expect(errandKeeperSaid(getErrand('oaks-parcel')!)).toBe('OAK');
    for (const errand of ERRANDS) {
      expect(errandKeeperSaid(errand).replace(/^the /, ''), errand.id).toBe(errandKeeperSaid(errand).replace(/^the /, '').toUpperCase());
    }
  });
});

describe('a favour\'s thing found again once the favour is done', () => {
  // AI playtest, 22 Nov 2026: a second Old Amber after Bill had his said 'Walk
  // out with it and Bill gets it back'.
  it('is just a find: no favour claims it', () => {
    expect(openErrandForItem('old-amber', undefined)?.id).toBe('old-amber');
    expect(openErrandForItem('old-amber', [{ id: 'old-amber', status: 'started', found: 0, lossesHeard: 0 }])?.id).toBe('old-amber');
    expect(openErrandForItem('old-amber', [{ id: 'old-amber', status: 'completed', found: 1, lossesHeard: 0 }])).toBeUndefined();
    expect(openErrandForItem('potion', undefined)).toBeUndefined();
  });

  it('is not put down until it is home, and may be after', () => {
    const key = (status: 'started' | 'completed') => somebodysThings([{ id: 'bolthole-key', status, found: 1, lossesHeard: 0 }]);
    expect(key('started')('bolthole-key')).toBe(true);
    expect(key('completed')('bolthole-key')).toBe(false);
    expect(key('started')('potion')).toBe(false);
  });
});
