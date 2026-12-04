import { afterEach, describe, expect, it } from 'vitest';
import { baseGame } from './baseGames.testkit';
import { BARE_CORK_LINE, corkBoard, corkBoardMarkup, pinnedOutdoors, type BoardSlip } from './corkBoard';
import { boardNotices } from './labBoard';
import { ERRANDS, getErrand, oakRemindsOf, withErrandAsked } from '../hub/errands';
import { BANK_MISSIONS } from './bankMissions';
import { linkTable } from '../movement/gridMovement';
import { boardContracts } from '../objectives/standingBoard';
import { extractionPointsOn } from '../world/extractionPoints';
import { pictureSize } from '../hub/dropIn';
import { RETIRED_MAPS, retireMapsForTests } from '../world/mapRoster';
import { getWorldMap } from '../worldMap';

/** A raid behind it: nothing is pinned up for anybody yet to go on one. */
const BEEN_OUT = { raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } } };
const TOLD = { firstWordsHeard: ['stakes'] };
/** A save that has raided, `round` standing jobs down the board, on the vale as shipped. */
const atRound = (round: number, more: Record<string, unknown> = {}) =>
  baseGame({ progress: { ...BEEN_OUT, ...TOLD, standingContractsBanked: round, ...more } });
/** Every job of the board's first sixteen rounds, each with its slip. */
const rounds = () =>
  Array.from({ length: 16 }, (_, round) => {
    const game = atRound(round);
    const { slips } = corkBoard(game);
    return boardContracts(game.raidProgress).map((contract) => ({ round, game, contract, slip: slips.find((slip) => slip.id === `job-${contract.id}`)! }));
  }).flat();
/**
 * The longest line that sits in two rows of Oak's box at the smallest screen:
 * the box is 300 game pixels of words across and a letter a little over four.
 */
const TWO_ROWS = 110;
/** Words nobody was taught (the captain, 25 Nov and 3 Dec 2026). */
const JARGON = /survey|stake|dispatch|outpost|resupply|sealed|\bcache\b|contract/i;

describe("Oak's cork board, up close", () => {
  afterEach(() => retireMapsForTests([]));

  it('is a slip for every job and every favour in hand, in the order they hang on the wall', () => {
    retireMapsForTests(RETIRED_MAPS);
    const game = atRound(0, { errands: withErrandAsked(undefined, 'brocks-crate') });
    const board = corkBoard(game);

    expect(board.slips.map((slip) => slip.kind)).toEqual([...boardContracts(game.raidProgress).map(() => 'job'), 'favour']);
    expect(board.slips.map((slip) => slip.name)).toEqual(
      boardNotices(game)
        .filter((notice) => notice.kind !== 'rumour')
        .map((notice) => notice.line),
    );
    expect(new Set(board.slips.map((slip) => slip.id)).size).toBe(board.slips.length);
  });

  it('has nothing on it for a save that has yet to jump', () => {
    expect(corkBoard(baseGame())).toEqual({ slips: [], scraps: [] });
    expect(corkBoardMarkup(corkBoard(baseGame()))).toContain(BARE_CORK_LINE);
  });

  it('draws a job as the thing it is about, and how many of it', () => {
    retireMapsForTests(RETIRED_MAPS);
    const dealt = rounds();
    const posts = dealt.find(({ contract }) => contract.standingTemplate === 'survey')!;
    const theCase = dealt.find(({ contract }) => contract.standingTemplate === 'dispatch')!;
    const run = dealt.find(({ contract }) => contract.standingTemplate === 'resupply')!;

    expect(posts.slip).toMatchObject({ name: 'THREE POSTS', icon: 'oak-post', count: 3 });
    expect(posts.slip.pins).toHaveLength(3);
    expect(theCase.slip).toMatchObject({ name: 'THE CASE', icon: 'field-kit' });
    expect(theCase.slip.count).toBeUndefined();
    // A delivery is drawn as what it asks for out of the player's own pack.
    const asked = run.contract.markers[0].carriedIn![0];
    expect(run.slip.name).toMatch(/ RUN$/);
    expect(run.slip.icon).toBe(asked.itemId);
    expect(run.slip.count).toBe(asked.quantity);
  });

  it('names the one ride that carries a job home, and pins where it stands', () => {
    retireMapsForTests(RETIRED_MAPS);
    const carried = rounds().filter(({ contract }) => contract.requiredExitLabel);
    expect(carried.length).toBeGreaterThan(0);
    for (const { contract, slip } of carried) {
      const exit = extractionPointsOn(contract.mapId).find((point) => point.label === contract.requiredExitLabel)!;
      expect(slip.ride?.noun).toMatch(/^(boat|bike|PIDGEOT|minecart)$/);
      expect(slip.ride?.at).toEqual(pinnedOutdoors(getWorldMap(contract.mapId), exit.position));
      // Said as the thing standing there, never as a gate's name nobody has
      // learned. A box behind a boss's gate spends its one line on the boss,
      // and its ride is on the slip's tag.
      if (!contract.sealedBehind) {
        expect(slip.say).toContain(`Only one ${slip.ride!.noun} can carry it home!`);
      }
      expect(slip.say).not.toContain(contract.requiredExitLabel!);
    }
    for (const { slip } of rounds().filter(({ contract }) => !contract.requiredExitLabel)) {
      expect(slip.ride).toBeUndefined();
    }
  });

  it('pays in things: every item and Pokémon the job banks', () => {
    retireMapsForTests(RETIRED_MAPS);
    for (const { contract, slip } of rounds()) {
      expect(slip.pay.length).toBeGreaterThan(0);
      expect(slip.pay.filter((pay) => pay.kind === 'item').map((pay) => (pay.kind === 'item' ? [pay.itemId, pay.quantity] : []))).toEqual(
        contract.reward.items.map(({ itemId, quantity }) => [itemId, quantity]),
      );
      expect(slip.pay.filter((pay) => pay.kind === 'pokemon')).toHaveLength(contract.reward.pokemon?.length ?? 0);
      expect(slip.tougher).toBe(Math.min(2, contract.hunterPressure ?? 0));
    }
  });

  it('keeps every pin on the picture of the place, a thing indoors at the door it is gone in by', () => {
    retireMapsForTests(RETIRED_MAPS);
    for (const { contract, slip } of rounds()) {
      const { width, height } = pictureSize(getWorldMap(contract.mapId));
      for (const pin of [...slip.pins, ...(slip.ride ? [slip.ride.at] : [])]) {
        expect(pin.x).toBeGreaterThanOrEqual(0);
        expect(pin.y).toBeGreaterThanOrEqual(0);
        expect(pin.x).toBeLessThan(width);
        expect(pin.y).toBeLessThan(height);
      }
    }
  });

  it('pins a tile in a room at the door outside it, however many rooms in', () => {
    // Outdoors 10 wide; a hall beside it, and a cellar under the hall.
    const areas = [
      { id: undefined, name: 'Out', kind: 'outdoors' as const, rect: { x: 0, y: 0, width: 10, height: 10 }, hides: false },
      { id: 'hall', name: 'Hall', kind: 'building' as const, rect: { x: 12, y: 0, width: 4, height: 4 }, hides: false },
      { id: 'cellar', name: 'Cellar', kind: 'building' as const, rect: { x: 12, y: 6, width: 4, height: 4 }, hides: false },
    ];
    const width = 16;
    const links = linkTable(
      [
        { from: { x: 3, y: 4 }, toward: 'up', to: { x: 13, y: 3 } },
        { from: { x: 13, y: 3 }, toward: 'down', to: { x: 3, y: 4 } },
        { from: { x: 15, y: 1 }, toward: 'right', to: { x: 12, y: 7 } },
        { from: { x: 12, y: 7 }, toward: 'left', to: { x: 15, y: 1 } },
      ],
      width,
    );
    const map = { width, areas, links } as unknown as Parameters<typeof pinnedOutdoors>[0];

    expect(pinnedOutdoors(map, { x: 5, y: 5 })).toEqual({ x: 5, y: 5 });
    expect(pinnedOutdoors(map, { x: 14, y: 2 })).toEqual({ x: 3, y: 4 });
    expect(pinnedOutdoors(map, { x: 14, y: 8 })).toEqual({ x: 3, y: 4 });
    // A map that is one place has no rooms to come out of.
    expect(pinnedOutdoors({ width: 10 }, { x: 5, y: 5 })).toEqual({ x: 5, y: 5 });
  });

  it("says one line of Oak's about a slip, two rows at most, in words a player was taught", () => {
    retireMapsForTests(RETIRED_MAPS);
    const said = new Set<string>();
    for (const { slip } of rounds()) {
      expect(slip.say).not.toMatch(JARGON);
      expect(slip.name).not.toMatch(JARGON);
      expect(slip.say.length).toBeLessThanOrEqual(TWO_ROWS);
      said.add(slip.say.replace(/\d+/g, 'N'));
    }
    // A handful of sentences, never one a job: nothing here is filled in by hand.
    expect(said.size).toBeLessThanOrEqual(8);
  });

  it('pins a favour on blue paper where its thing was last seen, and at home says who it goes to', () => {
    const errand = getErrand('brocks-crate')!;
    const out = baseGame({ progress: { errands: withErrandAsked(undefined, 'brocks-crate') } });
    const [away] = corkBoard(out).slips;
    expect(away).toMatchObject({ kind: 'favour', name: "BROCK'S CRATE", icon: 'brocks-crate', say: oakRemindsOf(errand, false) });
    expect(away.pins).toHaveLength(1);
    expect(away.pay.length).toBeGreaterThan(0);

    const back = baseGame({ progress: { errands: withErrandAsked(undefined, 'brocks-crate') } });
    back.stash.addItem(errand.itemId, 1);
    const [home] = corkBoard(back).slips;
    expect(home.pins).toEqual([]);
    expect(home.say).toBe(oakRemindsOf(errand, true));
    // Home, its slip shows a house where the map was.
    expect(corkBoardMarkup(corkBoard(back))).toContain('cork-map is-home');
    expect(corkBoardMarkup(corkBoard(back))).not.toContain('data-cork-map');
  });

  // The captain, 4 Dec 2026: a mission is Oak's red ribbon wherever it appears.
  it("seals a mission in red wax and names it on Oak's ribbon, and nothing else", () => {
    const [crate] = corkBoard(baseGame({ progress: { errands: withErrandAsked(undefined, 'brocks-crate') } })).slips;
    const number = BANK_MISSIONS.findIndex(({ errand }) => errand.id === 'brocks-crate') + 1;
    expect(crate.mission).toEqual({ number, title: "BROCK'S CRATE" });
    const markup = corkBoardMarkup(corkBoard(baseGame({ progress: { errands: withErrandAsked(undefined, 'brocks-crate') } })));
    expect(markup).toContain('class="cork-slip is-favour is-mission"');
    expect(markup).toContain('cork-pin is-seal');
    expect(markup).toContain(`<small class="mission-ribbon-number">MISSION ${number}</small>`);
    expect(markup).toContain(`aria-label="BROCK'S CRATE, mission ${number}.`);

    // A favour that is no harbour piece's mission.
    const favour = ERRANDS.find((errand) => errand.mission === undefined)!.id;
    const [plainSlip] = corkBoard(baseGame({ progress: { errands: withErrandAsked(undefined, favour) } })).slips;
    expect(plainSlip.mission).toBeUndefined();
    const plain = corkBoardMarkup(corkBoard(baseGame({ progress: { errands: withErrandAsked(undefined, favour) } })));
    expect(plain).not.toContain('mission-ribbon');
    expect(plain).not.toContain('is-seal');
  });

  describe('as a screen', () => {
    const slip = (over: Partial<BoardSlip> = {}): BoardSlip => ({
      id: 'job-one',
      kind: 'job',
      name: 'THE CASE',
      icon: 'field-kit',
      mapId: 'greystone-vale',
      pins: [{ x: 4, y: 4 }],
      tougher: 0,
      pay: [{ kind: 'item', itemId: 'potion', name: 'Potion', quantity: 2 }],
      say: 'A blue case is lost out there. Bring it home!',
      ...over,
    });

    it('starts the cursor on the first slip, and shows only its line', () => {
      const markup = corkBoardMarkup({ slips: [slip(), slip({ id: 'job-two', name: 'THREE POSTS' })], scraps: ['A red one in THE TARN.'] });
      expect(markup.match(/data-cursor-start/g)).toHaveLength(1);
      expect(markup.indexOf('data-cursor-start')).toBeLessThan(markup.indexOf('job-two'));
      expect(markup.match(/class="px-detail cork-says" data-shown-by="[^"]+" hidden/g)).toHaveLength(2);
      expect(markup).toContain('data-shown-by="job-one"><span class="px-wrap">A blue case is lost out there. Bring it home!</span>');
      expect(markup).toContain('data-shown-by="scrap-0" hidden><span class="px-wrap">A red one in THE TARN.</span>');
    });

    it('writes no sentence on a slip: a name, pictures, the ride and REWARD', () => {
      const markup = corkBoardMarkup({
        slips: [slip({ count: 3, tougher: 2, ride: { noun: 'bike', at: { x: 9, y: 9 } }, pay: [{ kind: 'item', itemId: 'potion', name: 'Potion', quantity: 2 }, { kind: 'pokemon', speciesId: 'meowth', name: 'Meowth', level: 3 }] })],
        scraps: [],
      });
      const button = /<button class="cork-slip"[^>]*>(.*?)<\/button>/.exec(markup)![1];
      const words = button
        .replace(/<span class="visually-hidden">.*?<\/span>/g, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      expect(words).toBe('THE CASE ×3 BY BIKE ONLY REWARD ×2');
      expect(button).toContain('<span class="cork-tougher" aria-hidden="true"><i></i><i></i></span>');
      expect(button).toContain('data-cork-map="job-one"');
    });

    it('tells a screen reader everything the pictures say', () => {
      const markup = corkBoardMarkup({
        slips: [slip({ tougher: 1 }), slip({ id: 'favour-x', kind: 'favour', name: "BROCK'S CRATE", say: 'Take it to "Brock" & co.' })],
        scraps: [],
      });
      expect(markup).toContain('aria-label="THE CASE. A blue case is lost out there. Bring it home! The hunter is tougher. Reward: 2 Potion."');
      expect(markup).toContain('aria-label="BROCK\'S CRATE, a favour. Take it to &quot;Brock&quot; &amp; co. Reward: 2 Potion."');
      expect(markup).toContain('class="cork-slip is-favour"');
    });

    it('is a scrap for every rumour, with the cursor on the first when nothing else is pinned up', () => {
      const markup = corkBoardMarkup({ slips: [], scraps: ['One.', 'Two.'] });
      expect(markup.match(/cork-scrap/g)).toHaveLength(2);
      expect(markup.match(/data-cursor-start/g)).toHaveLength(1);
      expect(markup).not.toContain(BARE_CORK_LINE);
    });

    it("says where it hangs: Oak's lab, or with Oak at the rail", () => {
      expect(corkBoardMarkup({ slips: [], scraps: [] })).toContain("Oak's lab");
      expect(corkBoardMarkup({ slips: [], scraps: [] }, 'Professor Oak')).toContain('Professor Oak');
    });
  });
});
