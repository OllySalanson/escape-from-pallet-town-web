import { describe, expect, it } from 'vitest';
import { consoleRoom } from '../base/consoleRoomArt';
import { CONSOLE_GAMES } from './consoleGames';
import { boardRows, consoleFoot, consoleRoomMarkup, scoreLine, waitingLine, type ConsoleThing, type GamesMenuState } from './gamesMenu';
import type { Board } from './leaderboard';

const blocks = CONSOLE_GAMES.find((game) => game.id === 'pallet-blocks')!;
const BOARD: Board = {
  where: 'pallet-town',
  entries: [
    { name: 'BROCK', score: 12_340, mine: false },
    { name: 'ASH', score: 900, mine: true },
  ],
};

const state = (overrides: Partial<GamesMenuState> = {}): GamesMenuState => ({ game: blocks, board: BOARD, playerName: 'ASH', naming: null, ...overrides });
const room = consoleRoom({ width: 1280, height: 720, ratio: 1, world: 3, touch: false });
const markup = (overrides: Partial<GamesMenuState> = {}, looked: ConsoleThing = 'telly', touch = false): string => consoleRoomMarkup(room, state(overrides), looked, {}, touch);
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

describe('THE CONSOLE', () => {
  it('is one telly for every game there is, and pressing it plays the game', () => {
    // A second game needs its own picture on the glass and a cartridge to put in.
    expect(CONSOLE_GAMES).toHaveLength(1);
    expect(markup().match(/data-play="pallet-blocks"/g)).toHaveLength(1);
    expect(markup()).toContain('aria-label="Play PALLET BLOCKS"');
    expect(markup()).toContain('data-close');
  });

  it('says along the foot what a press does, of whichever of the two the cursor is on', () => {
    expect(text(consoleFoot('telly', state(), false))).toBe('PALLET BLOCKS SPACE PLAY');
    expect(text(consoleFoot('sheet', state(), false))).toBe('YOU ARE ASH SPACE CHANGE IT');
    expect(text(consoleFoot('sheet', state({ playerName: null }), false))).toBe('WHO ARE YOU? SPACE WRITE IT');
  });

  it('names no key to somebody with none', () => {
    for (const naming of [null, { value: 'AS' }]) {
      expect(markup({ naming }, 'sheet', false)).toContain('<kbd');
      expect(markup({ naming }, 'sheet', true)).not.toContain('<kbd');
    }
  });

  it('has your name on the last line of the sheet, or a line with nobody on it', () => {
    expect(markup()).toMatch(/class="sheet-you"><span>You<\/span><b>ASH<\/b>/);
    expect(markup({ playerName: null })).toMatch(/class="sheet-you"><span>You<\/span><i class="sheet-blank">/);
    expect(markup({ playerName: null })).toContain('aria-label="Write your name"');
  });

  it('puts a clean slip over the sheet to write a name on, held to ten characters, with the old name on it', () => {
    const html = markup({ naming: { value: 'ASH' } });
    expect(html).toContain('data-name-form');
    expect(html).toMatch(/<input[^>]*value="ASH"[^>]*maxlength="10"/);
    expect(html).toContain('data-name-cancel');
    expect(text(html)).toMatch(/ENTER OK ESC Cancel/);
    // And nothing else to read or press by it: the board is under it, and the foot is put away.
    expect(html).not.toContain('BROCK');
    expect(html).not.toContain('data-press');
  });

  it('says what was wrong with a name on the slip it is written on, in place of the rule', () => {
    expect(markup({ naming: { value: 'A' } })).toContain('Up to ten: ');
    const refused = markup({ naming: { value: 'A', said: 'Not that name.' } });
    expect(refused).toContain('<p class="is-said" role="status">Not that name.</p>');
    expect(refused).not.toContain('Up to ten');
  });
});

describe('the sheet on the wall', () => {
  it('says it is still asking before Pallet Town answers', () => {
    expect(text(boardRows(undefined))).toBe("Pallet Town's best Asking...");
  });

  it("lists Pallet Town's board in order, with the player's own marked and nobody else's", () => {
    const html = boardRows(BOARD);
    expect(text(html)).toBe("Pallet Town's best BROCK 12,340 ASH 900");
    expect(html.match(/is-mine/g)).toHaveLength(1);
    expect(html).toMatch(/<li class="is-mine"><span>ASH/);
  });

  it("says plainly when it is only this console's board", () => {
    const html = text(boardRows({ where: 'device', entries: [{ name: 'ASH', score: 50, mine: true }] }));
    expect(html).toBe('This console only ASH 50');
    expect(html).not.toContain('Pallet Town');
  });

  it('is there to be written on while nobody has', () => {
    expect(text(boardRows({ where: 'pallet-town', entries: [] }))).toBe("Pallet Town's best No scores yet");
  });
});

describe('a score that did not reach Pallet Town, as the player is told it', () => {
  it('says nothing when it got there, and why it did not when it did not', () => {
    expect(scoreLine('pallet-town', 1200)).toBeUndefined();
    expect(scoreLine('bot-check', 1200)).toMatch(/bot check didn't pass.*1,200 is kept on this console.*next time/);
    expect(scoreLine('device', 1200)).toMatch(/didn't answer.*1,200 is kept on this console/);
    expect(scoreLine('not-postable', 1200)).toMatch(/won't take that score/);
  });

  it('says what became of the scores that were waiting', () => {
    expect(waitingLine({ sent: 0, left: 0 })).toBeUndefined();
    expect(waitingLine({ sent: 1, left: 0 })).toBe('Your waiting score is on the Pallet Town board now.');
    expect(waitingLine({ sent: 2, left: 0 })).toMatch(/2 waiting scores/);
    expect(waitingLine({ sent: 0, left: 1, stopped: 'bot-check' })).toMatch(/One score is still waiting: the bot check/);
    expect(waitingLine({ sent: 0, left: 3, stopped: 'device' })).toMatch(/3 scores are still waiting for Pallet Town to answer/);
  });

  it('says one waiting score goes up as "it", and several as "they"', () => {
    expect(waitingLine({ sent: 0, left: 1, stopped: 'bot-check' })).toBe(
      "One score is still waiting: the bot check didn't pass. It goes next time you sit down here.",
    );
    expect(waitingLine({ sent: 0, left: 1, stopped: 'device' })).toBe(
      'One score is still waiting for Pallet Town to answer. It goes next time you sit down here.',
    );
    expect(waitingLine({ sent: 1, left: 2, stopped: 'device' })).toBe(
      '2 scores are still waiting for Pallet Town to answer. They go next time you sit down here.',
    );
  });
});
