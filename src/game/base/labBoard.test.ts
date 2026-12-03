import { afterEach, describe, expect, it } from 'vitest';
import { baseGame } from './baseGames.testkit';
import {
  SCRAP_HEIGHT,
  SCRAP_WIDTH,
  boardNote,
  boardNotices,
  boardPoster,
  oakBeforeHisBoard,
  oakExplainsStakes,
  scrapSeats,
  slipSeats,
} from './labBoard';
import { BARE_CORK_LINE, corkBoard, corkBoardMarkup } from './corkBoard';
import { BOARD_TILES, OAK_BOARD, OAK_CHART_TABLE, OAK_WALL_MAP, buildRoom, roomNamed } from './rooms';
import { RUMOURS } from '../world/rumours';
import { RUMOUR_BOUGHT_LINE } from '../minigames/tickets';
import { SECRETS, rewardKey } from '../world/secrets';
import { buildContractBoard } from '../hub/contractBoard';
import { withErrandAsked } from '../hub/errands';
import { FIRST_WORDS } from '../hub/firstWords';
import { boardContracts } from '../objectives/standingBoard';
import { RETIRED_MAPS, retireMapsForTests } from '../world/mapRoster';

const lab = roomNamed('oaks-lab')!;
/** A raid behind it: nothing is pinned up for anybody yet to go on one. */
const BEEN_OUT = { raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } } };

/**
 * No survey job is dealt until somebody has said what a survey stake is: the
 * captain was asked to "read all 3 survey stakes" from his second raid and only
 * heard what one was on his fifth (25 Nov 2026). The stakes are Oak's, so Oak
 * says it, as his board is walked up to, the first time it would pin one up.
 */
describe('Oak on his signposts', () => {
  afterEach(() => retireMapsForTests([]));

  /** A save that has raided and banked `round` standing jobs, on the vale as shipped. */
  const atRound = (round: number, heard: readonly string[] = []) =>
    baseGame({ progress: { ...BEEN_OUT, standingContractsBanked: round, firstWordsHeard: heard } });
  const pinsASurvey = (round: number): boolean =>
    boardContracts(atRound(round, ['stakes']).raidProgress).some((contract) => contract.standingTemplate === 'survey');

  it('says what one is the first time his board would pin THREE POSTS up, and the board is looked at with it there', () => {
    retireMapsForTests(RETIRED_MAPS);
    const rounds = Array.from({ length: 16 }, (_, round) => round);
    const survey = rounds.find(pinsASurvey);
    const other = rounds.find((round) => !pinsASurvey(round));
    expect(survey).toBeDefined();
    expect(other).toBeDefined();

    const untold = atRound(survey!);
    expect(oakExplainsStakes(untold.raidProgress)).toBe(true);
    // Held back on the wall until he has said it.
    expect(boardNotices(untold).map((notice) => notice.line)).not.toContain('THREE POSTS');
    expect(oakBeforeHisBoard(untold)).toEqual(FIRST_WORDS.stakes.lines.map((line) => `OAK: "${line}"`));
    // Looked at close straight after, the job is on it.
    expect(corkBoard(untold).slips.map((slip) => slip.name)).toContain('THREE POSTS');
    expect(corkBoard(untold)).toEqual(corkBoard(atRound(survey!, ['stakes'])));

    // Once: told, he says nothing before his board, and the wall has it too.
    const told = atRound(survey!, ['stakes']);
    expect(oakExplainsStakes(told.raidProgress)).toBe(false);
    expect(oakBeforeHisBoard(told)).toEqual([]);
    expect(boardNotices(told).map((notice) => notice.line)).toContain('THREE POSTS');
    // And never with no THREE POSTS there to look at.
    expect(oakExplainsStakes(atRound(other!).raidProgress)).toBe(false);
  });

  it('says nothing of stakes before the first raid, when nothing is pinned up', () => {
    retireMapsForTests(RETIRED_MAPS);
    expect(oakExplainsStakes(baseGame().raidProgress)).toBe(false);
    expect(oakBeforeHisBoard(baseGame())).toEqual([]);
  });
});

describe("Oak's cork board", () => {
  it('pins a notice for every job, by its name, and one for a favour in hand, by its thing', () => {
    const game = baseGame({ progress: { ...BEEN_OUT, errands: withErrandAsked(undefined, 'brocks-crate') } });
    const rows = buildContractBoard(game.raidProgress).rows;
    const notices = boardNotices(game);

    expect(rows.length).toBeGreaterThan(0);
    expect(notices.filter((notice) => notice.kind === 'contract').map((notice) => notice.line)).toEqual(
      rows.map((row) => row.name.toUpperCase()),
    );
    expect(notices.filter((notice) => notice.kind === 'errand').map((notice) => notice.line)).toEqual(["BROCK'S CRATE"]);
    // The wall and the board up close hold the same things, in the same order.
    expect(corkBoard(game).slips.map((slip) => slip.name)).toEqual(
      notices.filter((notice) => notice.kind !== 'rumour').map((notice) => notice.line),
    );
  });

  it('says so on its caption when nothing is pinned up', () => {
    expect(boardNotices(baseGame())).toEqual([]);
    expect(boardNote(baseGame())).toBe('Nothing pinned up');
  });

  it('counts its notices on its caption', () => {
    const game = baseGame({ progress: BEEN_OUT });
    const count = boardNotices(game).length;
    expect(boardNote(game)).toBe(`${count} ${count === 1 ? 'notice' : 'notices'} pinned up`);
  });

  it('hangs on the lab wall beside the map, and is read like it from the floor in front', () => {
    const built = buildRoom(lab, baseGame());
    const thing = built.things.find((each) => each.reads === 'board');

    expect(thing?.tiles).toEqual(BOARD_TILES);
    expect(built.posters).toEqual([
      { kind: 'cork-board', area: OAK_BOARD },
      { kind: 'chart-table', area: OAK_CHART_TABLE },
    ]);
    expect(OAK_BOARD.x).toBeGreaterThanOrEqual(OAK_WALL_MAP.x + OAK_WALL_MAP.width);
    // Its foot is wall, and there is floor under every tile of it to stand on.
    const foot = OAK_BOARD.y + OAK_BOARD.height - 1;
    for (let x = OAK_BOARD.x; x < OAK_BOARD.x + OAK_BOARD.width; x += 1) {
      expect(built.collision[foot][x]).toBe(true);
      expect(built.collision[foot + 1][x]).toBe(false);
    }
  });

  it('paints a slip for every notice it has a seat for, on a picture exactly its stretch of wall', () => {
    const game = baseGame({ progress: { errands: withErrandAsked(undefined, 'brocks-crate') } });
    const poster = boardPoster(game, OAK_BOARD);

    expect(poster.width).toBe(OAK_BOARD.width * 16);
    expect(poster.height).toBe(OAK_BOARD.height * 16);
    expect(poster.data.length).toBe(poster.width * poster.height * 4);
    // Every pixel is opaque: it hangs over plain wall and shows none of it.
    for (let at = 3; at < poster.data.length; at += 4) {
      expect(poster.data[at]).toBe(255);
    }
    const seats = slipSeats(poster.width, poster.height);
    expect(seats.length).toBeGreaterThanOrEqual(boardNotices(game).length);
    for (const seat of seats) {
      expect(seat.x + 10).toBeLessThanOrEqual(poster.width - 2);
      expect(seat.y + 11).toBeLessThanOrEqual(poster.height - 2);
    }
  });

  describe('rumour slips', () => {
    const shadow = SECRETS.find((secret) => secret.id === 'the-long-shadow')!;
    const heard = ['board-long-shadow', 'angler-red-one', 'spyglass-lost-fold'];

    it('is where the prize window says a bought rumour went, and it is there', () => {
    const game = baseGame({ progress: { rumoursHeard: ['angler-red-one'] } });
    expect(boardNotices(game).some((notice) => notice.kind === 'rumour')).toBe(true);
    expect(RUMOUR_BOUGHT_LINE).toContain('THE BOARD');
    expect(RUMOUR_BOUGHT_LINE).toContain('OAK’S LAB');
  });

  it('pins every rumour heard as a scrap of its own, after the work, in the words it was heard in', () => {
      const game = baseGame({ progress: { ...BEEN_OUT, rumoursHeard: heard } });
      const rumours = boardNotices(game).filter((notice) => notice.kind === 'rumour');
      expect(rumours).toHaveLength(3);
      // The rumour's own heading is dropped: a scrap is headed RUMOUR on the board.
      expect(rumours[0].line).not.toMatch(/^RUMOUR:/);
      expect(rumours[0].line).toContain('THE GREY STONES');
      expect(boardNotices(game).slice(-3)).toEqual(rumours);
      expect(corkBoard(game).scraps).toEqual(rumours.map((notice) => notice.line));
      expect(boardNote(game)).toContain('3 rumours');
    });

    it('takes a scrap down once its secret has nothing left to find', () => {
      const game = baseGame({
        progress: { ...BEEN_OUT, rumoursHeard: heard, secretsFound: [rewardKey(shadow, shadow.rewards[0])] },
      });
      const rumours = boardNotices(game).filter((notice) => notice.kind === 'rumour');
      expect(rumours.map((notice) => notice.line).join(' ')).not.toContain('THE GREY STONES');
      expect(rumours).toHaveLength(2);
    });

    it('is rumours alone when nothing else is pinned up, never the bare board', () => {
      const game = baseGame({ progress: { rumoursHeard: ['angler-red-one'] } });
      expect(corkBoard(game).slips).toEqual([]);
      expect(corkBoard(game).scraps).toHaveLength(1);
      expect(corkBoardMarkup(corkBoard(game))).not.toContain(BARE_CORK_LINE);
      expect(boardNote(game)).toBe('1 rumour');
    });

    it('has a corner for every rumour there is, clear of the slips beside it and inside the frame', () => {
      const width = OAK_BOARD.width * 16;
      const height = OAK_BOARD.height * 16;
      const scraps = scrapSeats(width, height, RUMOURS.length);
      const slips = slipSeats(width, height, RUMOURS.length);
      expect(scraps.length).toBeGreaterThanOrEqual(RUMOURS.length);
      expect(slips.length).toBeGreaterThanOrEqual(4);
      const slipsEnd = Math.max(...slips.map((seat) => seat.x + 10));
      for (const scrap of scraps) {
        expect(scrap.x).toBeGreaterThan(slipsEnd);
        expect(scrap.x + SCRAP_WIDTH).toBeLessThanOrEqual(width - 2);
        expect(scrap.y + SCRAP_HEIGHT).toBeLessThanOrEqual(height - 2);
      }
      // And no scrap is pinned over another.
      scraps.forEach((a, i) =>
        scraps.slice(i + 1).forEach((b) =>
          expect(a.x + SCRAP_WIDTH <= b.x || b.x + SCRAP_WIDTH <= a.x || a.y + SCRAP_HEIGHT <= b.y || b.y + SCRAP_HEIGHT <= a.y).toBe(true),
        ),
      );
      // Without rumours the slips keep the whole board, as they always had it,
      // and a dozen rumours take one column of it, as they always did.
      expect(slipSeats(width, height).length).toBeGreaterThan(slipSeats(width, height, 12).length);
      expect(scrapSeats(width, height, 12)).toEqual(scrapSeats(width, height, 1));
      expect(slipSeats(width, height, 12).length).toBeGreaterThan(slips.length);
    });

    it('paints a green-pinned scrap for each, on the same opaque board', () => {
      const game = baseGame({ progress: { rumoursHeard: heard } });
      const poster = boardPoster(game, OAK_BOARD);
      const pins = scrapSeats(poster.width, poster.height, heard.length).map(({ x, y }) => {
        const at = (y * poster.width + x + 2) * 4;
        return [poster.data[at], poster.data[at + 1], poster.data[at + 2]].join(',');
      });
      expect(pins.filter((pin) => pin === '56,160,72')).toHaveLength(3);
      for (let at = 3; at < poster.data.length; at += 4) {
        expect(poster.data[at]).toBe(255);
      }
    });
  });
});
