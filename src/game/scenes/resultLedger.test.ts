import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
  },
}));
vi.mock('../audio/AudioManager', () => ({ audioManager: { play: vi.fn(), startTheme: vi.fn(), stopTheme: vi.fn() } }));

import sampleLane from '../../maps/sample/sample-lane.json';
import { setActiveSaveSlot, setTryItRules } from '../dev/playtestMode';
import { beginTry, endTry } from '../maker/tryIt';
import type { ExtractionReport } from '../run/extractionReport';
import type { MapFile } from '../world/mapFile';
import { CHARMANDER, Pokemon } from '../pokemon';
import {
  fitsItsBox,
  foldedRows,
  hasMoreBelow,
  moreLabel,
  READ_STEP_UNITS,
  readOn,
  rowPieces,
  SCROLL_ROWS,
  scrollCoverHeight,
  scrollEntries,
  scrollPastTopCutBy,
  scrollTopCoverHeight,
  settledScrollTop, standsOnARowOf } from '../ui/MenuOverlay';
import { pokemonDossier } from '../ui/pokemonDossier';
import { inkStampMarkup } from '../ui/inkStamp';
import { KOGA_BOSS_ID } from '../world/valeQuarters';
import { ExtractionScene, jobRow } from './ExtractionScene';

/**
 * Playtest 4: the first level-up of a save was below the fold of the result
 * screen's ledger, under a four-line contract row, in a pane with nothing to say
 * it scrolled.
 */
describe('the result screen ledger', () => {
  it('lists field experience above a contract left unpaid', () => {
    const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
    const report = {
      outcome: 'ESCAPED',
      ledger: { pokemon: [], items: [] },
      ledgerFound: { pokemon: [], items: [] },
      ledgerPaid: { pokemon: [], items: [] },
      ledgerHeading: 'Brought home',
      ledgerEmptyText: 'Nothing.',
      contract: { description: 'Recover the lost field kit', complete: false, reward: 'It stays on the board.' },
      progress: [
        { name: 'Charmander', fromLevel: 5, toLevel: 6, experienceGained: 40, experienceToNextLevel: 20 },
      ],
      gear: [],
      gearSummary: null,
      pack: null,
      packSummary: null,
    } as unknown as ExtractionReport;
    Object.assign(scene as object, { report });

    const html = (scene as unknown as { ledgerPanel(): string }).ledgerPanel();

    // A level is Lv 6 wherever it stands, the capitals tag included (`levelText`, `.px-level`).
    expect(html).toContain('Lv 5 to Lv 6');
    expect(html).toContain('<span class="px-level">Lv 6</span>');
    expect(html.indexOf('Field experience')).toBeLessThan(html.indexOf('Job unpaid'));
    // News, not a warning: the page's red on the wood could hardly be read (the veteran hunt, 2 Dec 2026).
    expect(html).toContain('<small class="px-wrap">It stays on the board.</small>');
    expect(html).not.toContain('px-warning');
  });

  it('leads with a contract banked, so what it paid for good is never under the fold (playtest 47)', () => {
    const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
    const report = {
      outcome: 'ESCAPED',
      ledger: { pokemon: [], items: [{ itemId: 'mooring-rope', label: 'Mooring Rope', quantity: 1 }] },
      ledgerFound: { pokemon: [], items: [{ itemId: 'mooring-rope', label: 'Mooring Rope', quantity: 1 }] },
      ledgerPaid: { pokemon: [], items: [] },
      ledgerHeading: 'Brought home',
      ledgerEmptyText: 'Nothing.',
      contract: { description: 'Recover the lost field kit', complete: true, reward: 'Four more insertions are permanently unlocked.' },
      progress: [
        { name: 'Charmander', fromLevel: 5, toLevel: 6, experienceGained: 40, experienceToNextLevel: 20 },
      ],
      gear: [],
      gearSummary: null,
      pack: { itemId: 'satchel', name: 'Satchel', squares: 12, fate: 'kept' },
      packSummary: null,
    } as unknown as ExtractionReport;
    Object.assign(scene as object, { report });

    const html = (scene as unknown as { ledgerPanel(): string }).ledgerPanel();
    const at = (words: string) => html.indexOf(words);

    // The payoff first, the level gained in the field straight under it, and
    // then what was banked beside them - still under a heading of its own.
    expect(at('Job done')).toBeGreaterThan(-1);
    expect(at('Job done')).toBeLessThan(at('Field experience'));
    // A report from before a job had a name and a picture is still a sentence.
    expect(html).not.toContain('data-job-stamp');
    expect(at('Four more insertions')).toBeLessThan(at('Field experience'));
    expect(at('Field experience')).toBeLessThan(at('Mooring Rope'));
    expect(at('Field experience')).toBeLessThan(at('Satchel'));
  });

  /**
   * Home with mission 1's bag and a PIDGEY, the pane drew JOY's MEDICINE BAG
   * twice - its ribbon row, then a ×1 tile under it - and with no heading
   * after MISSION, the PIDGEY and the money read as part of the mission (the
   * AI-stank hunt, 8 Dec 2026).
   */
  it("draws a mission's thing once, on its ribbon, and heads what else came home FOUND", () => {
    const pane = (found: readonly object[], pokemon: readonly object[]) => {
      const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
      const items = [{ itemId: 'medicine-bag', label: 'Medicine Bag', quantity: 1 }, ...found];
      const report = {
        outcome: 'ESCAPED',
        ledger: { pokemon, items },
        ledgerFound: { pokemon, items },
        ledgerPaid: { pokemon: [], items: [] },
        ledgerHeading: 'Brought home',
        ledgerEmptyText: 'Nothing new.',
        missionsHome: [{ number: 1, title: "JOY'S MEDICINE BAG", itemId: 'medicine-bag' }],
        progress: [],
        gear: [],
        gearSummary: null,
        pack: null,
        packSummary: null,
      } as unknown as ExtractionReport;
      Object.assign(scene as object, { report, locked: false });
      return (scene as unknown as { ledgerPanel(): string }).ledgerPanel();
    };

    const withFinds = pane([{ itemId: 'money', label: 'Money', quantity: 32 }], [{ name: 'Pidgey', level: 2, currentHp: 7, maxHp: 13, dexId: 16 }]);
    expect(withFinds.match(/data-mission-stamp/g)).toHaveLength(1);
    expect(withFinds).not.toMatch(/result-tile[^>]*aria-label="Medicine Bag/);
    expect(withFinds).toMatch(/result-tile[^>]*aria-label="Money/);
    expect(withFinds.indexOf('Mission')).toBeLessThan(withFinds.indexOf('>Found<'));
    expect(withFinds.indexOf('>Found<')).toBeLessThan(withFinds.toUpperCase().indexOf('PIDGEY'));

    // Only the mission's thing home: its row is the news, and nothing says "Nothing new" under it.
    const alone = pane([], []);
    expect(alone).not.toContain('>Found<');
    expect(alone).not.toContain('Nothing new.');
    expect(alone).not.toContain('result-tile');
  });

  it('shows a job banked as the board pinned it up, stamped DONE, and never as a sentence', () => {
    const banked = jobRow({
      description: 'Find the blue case in Greystone Vale and carry it home',
      complete: true,
      reward: '2× Radio Valve, waiting at base.',
      name: 'THE CASE',
      icon: 'field-kit',
    });
    expect(banked).toContain('class="px-row has-icon is-secured job-row"');
    expect(banked).toContain('field-kit.png');
    expect(banked).toContain('<strong class="px-wrap">THE CASE</strong>');
    expect(banked).toContain('<small class="px-wrap">2× Radio Valve, waiting at base.</small>');
    // A rubber stamp's impression (`ui/inkStamp.ts`), with the word itself for anyone reading rather than looking.
    expect(banked).toContain(`<span class="job-stamp" data-job-stamp>${inkStampMarkup('DONE')}</span>`);
    expect(inkStampMarkup('DONE')).toContain('<span class="visually-hidden">DONE</span>');
    expect(banked).not.toContain('Find the blue case');
    expect(banked).not.toContain('Job done');
    // Drawn once the screen has answered, the stamp is already down.
    expect(jobRow({ description: '', complete: true, reward: '', name: 'THE CASE', icon: 'field-kit' }, true)).toContain(
      `<span class="job-stamp is-struck" data-job-stamp>${inkStampMarkup('DONE')}</span>`,
    );

    // Unpaid, it is still said which job and why: that is news, and nothing is stamped.
    const unpaid = jobRow({
      description: 'Find the blue case in Greystone Vale and carry it home',
      complete: false,
      reward: 'You had it, and DEER GAP is not PICKERS\' PATH. It came home unpaid.',
      name: 'THE CASE',
      icon: 'field-kit',
    });
    expect(unpaid).toContain('Job unpaid: Find the blue case in Greystone Vale and carry it home');
    expect(unpaid).not.toContain('data-job-stamp');
    expect(unpaid).not.toContain('is-secured');
  });

  it('stars a shiny in the field experience rows, as every list naming a Pokemon does', () => {
    const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
    const report = {
      outcome: 'ESCAPED',
      ledger: { pokemon: [], items: [] },
      ledgerFound: { pokemon: [], items: [] },
      ledgerPaid: { pokemon: [], items: [] },
      ledgerHeading: 'Brought home',
      ledgerEmptyText: 'Nothing.',
      progress: [
        { name: 'Charmander', fromLevel: 5, toLevel: 6, experienceGained: 40, experienceToNextLevel: 20, shiny: true },
        { name: 'Pidgey', fromLevel: 4, toLevel: 4, experienceGained: 10, experienceToNextLevel: 30 },
      ],
      gear: [],
      gearSummary: null,
      pack: null,
      packSummary: null,
    } as unknown as ExtractionReport;
    Object.assign(scene as object, { report });

    const html = (scene as unknown as { ledgerPanel(): string }).ledgerPanel();
    const rows = html.split('<div class="px-row').slice(1);

    expect(rows.find((row) => row.includes('Charmander'))).toContain('px-shiny');
    expect(rows.find((row) => row.includes('Pidgey'))).not.toContain('px-shiny');
  });

  it("says what a Pokemon that did not level is short of in the dossier's own words", () => {
    // "Level 5 · 1 to go" left a player to guess one what: a raid, a fight, a
    // level. The stash's dossier says the same fact as "1 XP to Lv 6".
    const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
    const report = {
      outcome: 'ESCAPED',
      ledger: { pokemon: [], items: [] },
      ledgerFound: { pokemon: [], items: [] },
      ledgerPaid: { pokemon: [], items: [] },
      ledgerHeading: 'Brought home',
      ledgerEmptyText: 'Nothing.',
      progress: [
        { name: 'Bulbasaur', fromLevel: 5, toLevel: 5, experienceGained: 43, experienceToNextLevel: 1 },
        { name: 'Charizard', fromLevel: 60, toLevel: 60, experienceGained: 900, experienceToNextLevel: 12345 },
      ],
      gear: [],
      gearSummary: null,
      pack: null,
      packSummary: null,
    } as unknown as ExtractionReport;
    Object.assign(scene as object, { report });

    const html = (scene as unknown as { ledgerPanel(): string }).ledgerPanel();

    expect(html).toContain('Lv 5 · 1 XP to Lv 6');
    expect(html).toContain('Lv 60 · 12,345 XP to Lv 61');
    expect(html).not.toContain('to go');
  });

  it('keeps a Pokemon\'s HP figure and its unit on one line in the gamble pane', () => {
    // At 1200 wide a level 99 Charizard's row read "Level 99 · 186/186" with
    // "HP" alone on the line under it (gnhf 20, out over Stormcrown's Cloud Stair).
    const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
    const report = {
      outcome: 'ESCAPED',
      secured: { pokemon: [], items: [] },
      securedEmptyText: 'Nothing.',
      risked: { pokemon: [{ name: 'Charizard', dexId: 6, level: 99, currentHp: 186, maxHp: 186 }], items: [] },
      gambleVerdict: 'It did not happen this time.',
    } as unknown as ExtractionReport;
    Object.assign(scene as object, { report });

    const html = (scene as unknown as { gamblePanel(): string }).gamblePanel();

    expect(html).toContain('186/186\u00a0HP');
    expect(html).not.toMatch(/\d HP/);
  });

  it('knows a pane has more below the fold, and that a rounding error is not more', () => {
    expect(hasMoreBelow({ scrollHeight: 180, clientHeight: 110, scrollTop: 0 })).toBe(true);
    expect(hasMoreBelow({ scrollHeight: 180, clientHeight: 110, scrollTop: 70 })).toBe(false);
    expect(hasMoreBelow({ scrollHeight: 110.6, clientHeight: 110, scrollTop: 0 })).toBe(false);
    // Rounding is a fraction of a *game* pixel, so how many screen pixels that
    // is depends on the scale: half a game pixel at 4x is two screen pixels and
    // is still not a row.
    expect(hasMoreBelow({ scrollHeight: 112, clientHeight: 110, scrollTop: 0 }, 4)).toBe(false);
    expect(hasMoreBelow({ scrollHeight: 126, clientHeight: 110, scrollTop: 0 }, 4)).toBe(true);
  });

  it('puts a pane that only overflows by its rounding back at the top', () => {
    // The Pokemon Center's list at 2x: 92 pixels of pane, a line of text one
    // pixel past its last row, and the cursor's scroll padding scrolling it by
    // that pixel - which cut the strip over the rows and hid its words.
    expect(settledScrollTop({ scrollHeight: 93, clientHeight: 92, scrollTop: 1 }, 2)).toBe(0);
    expect(settledScrollTop({ scrollHeight: 94, clientHeight: 92, scrollTop: 2 }, 4)).toBe(0);
    // A pane with a row out of sight stays wherever it was scrolled to.
    expect(settledScrollTop({ scrollHeight: 180, clientHeight: 92, scrollTop: 1 }, 2)).toBe(1);
    expect(settledScrollTop({ scrollHeight: 180, clientHeight: 92, scrollTop: 88 }, 2)).toBe(88);
    expect(settledScrollTop({ scrollHeight: 92, clientHeight: 92, scrollTop: 0 }, 2)).toBe(0);
  });

  it('draws no scrollbar for a pane that only overflows by its rounding, whatever scrollbars it has grown', () => {
    // The final check's LOST IF YOU WIPE at 2x, in a browser that draws its
    // scrollbars: three entries in three columns, 52 pixels of pane, and the
    // last line of text a pixel past it. The scrollbar it grew pushed the
    // columns 6 pixels past the pane and a second bar took 8 pixels of height -
    // and it is the box, not the room left inside the bars, that is asked.
    expect(fitsItsBox({ scrollHeight: 53, scrollWidth: 1484, boxHeight: 52, boxWidth: 1484 }, 2)).toBe(true);
    expect(fitsItsBox({ scrollHeight: 55, scrollWidth: 1484, boxHeight: 54, boxWidth: 1484 }, 2)).toBe(true);
    // The loadout's pack: its grid 206 pixels wide in a pane of 208 with a
    // scrollbar in it, and a pixel of the WEARING row's text below.
    expect(fitsItsBox({ scrollHeight: 237, scrollWidth: 206, boxHeight: 236, boxWidth: 208 }, 2)).toBe(true);
    // A pane with a row out of sight keeps its scrollbar, as does one whose
    // contents really are wider than it.
    expect(fitsItsBox({ scrollHeight: 181, scrollWidth: 1568, boxHeight: 180, boxWidth: 1568 }, 1)).toBe(true);
    expect(fitsItsBox({ scrollHeight: 260, scrollWidth: 200, boxHeight: 228, boxWidth: 200 }, 2)).toBe(false);
    expect(fitsItsBox({ scrollHeight: 52, scrollWidth: 230, boxHeight: 52, boxWidth: 200 }, 2)).toBe(false);
  });

  it('covers a row the pane would cut through, whole, and leaves a clean cut alone', () => {
    const pane = { top: 0, bottom: 168 };
    // The strip is thirteen game pixels of three screen pixels each - a line of
    // the one type size, plus its rule - so a row spanning the line 39px above
    // the edge is taken in full, to a whole game pixel.
    expect(scrollCoverHeight(pane, [{ top: 0, bottom: 78 }, { top: 81, bottom: 159 }], 3)).toBe(87);
    expect(scrollCoverHeight(pane, [{ top: 0, bottom: 78 }, { top: 81, bottom: 128 }], 3)).toBe(39);
    // A row that would swallow most of the pane is cut rather than hide it.
    expect(scrollCoverHeight(pane, [{ top: 20, bottom: 300 }], 3)).toBe(39);
  });

  it('never leaves a heading as the last thing above the strip', () => {
    // The drop-in screen at 1200x768, a save with errands in hand: the pane's
    // last whole line above the MORE strip was the ERRANDS band, with every
    // errand under the fold - a heading over nothing.
    const pane = { top: 0, bottom: 168 };
    const contract = { top: 40, bottom: 78 };
    const errands = { top: 104, bottom: 126, heading: true };
    const firstErrand = { top: 128, bottom: 176 };
    expect(scrollCoverHeight(pane, [contract, errands, firstErrand], 3)).toBe(66);
    // With a row of its own drawn under it, the heading stays.
    expect(scrollCoverHeight(pane, [contract, { ...errands, top: 80, bottom: 96 }, { top: 98, bottom: 126 }], 3)).toBe(39);
    // A row beside it in the other column is something of its part drawn too.
    expect(scrollCoverHeight(pane, [contract, errands, { top: 100, bottom: 124 }, firstErrand], 3)).toBe(42);
    // Two headings in a row go together.
    expect(scrollCoverHeight(pane, [contract, { top: 80, bottom: 100, heading: true }, errands, firstErrand], 3)).toBe(
      90,
    );
  });

  it("folds between the lines of a wrapped row rather than hiding the contract under the strip", () => {
    // The result screen at 1200x768 (2x), a Route 1 survey banked, measured off
    // the live screen: the contract row's reward runs four lines and the pane
    // overflowed by its last. Taken whole, the row and its CONTRACT heading went
    // under a blank strip the moment the MORE cue arrived.
    type Node = { name: string; wrap?: boolean; button?: boolean; children?: Node[] };
    const tree = {
      children: (node: Node) => node.children ?? [],
      wraps: (node: Node) => node.wrap === true,
      holdsWrap: function holds(node: Node): boolean {
        return (node.children ?? []).some((child) => child.wrap === true || holds(child));
      },
      isTextRow: (node: Node) => node.button !== true,
    };
    const icon = { name: 'icon' };
    const title = { name: 'title', wrap: true };
    const reward = { name: 'reward', wrap: true };
    const contract = { name: 'contract', children: [icon, { name: 'main', children: [title, reward] }] };
    expect(rowPieces(contract, tree).map((piece) => piece.name)).toEqual(['icon', 'title', 'reward']);
    // A control stays whole, and so does a row with no wrapped copy in it.
    const control = { name: 'board row', button: true, children: [{ name: 'main', children: [title] }] };
    expect(rowPieces(control, tree)).toEqual([control]);
    const potion = { name: 'potion', children: [icon, { name: 'main', children: [{ name: 'name' }] }] };
    expect(rowPieces(potion, tree)).toEqual([potion]);

    const pane = { top: 182, bottom: 610 };
    const heading = { top: 462, bottom: 490, heading: true };
    const lines = [
      { top: 496, bottom: 528 },
      { top: 496, bottom: 520 },
      { top: 520, bottom: 544 },
      { top: 544, bottom: 568 },
      { top: 568, bottom: 592 },
      { top: 592, bottom: 616 },
    ];
    expect(scrollCoverHeight(pane, [heading, { top: 494, bottom: 618 }], 2)).toBe(148);
    expect(scrollCoverHeight(pane, [heading, ...lines], 2)).toBe(42);
    expect(foldedRows(pane, lines, pane.bottom - 42)).toEqual([]);
  });

  it('leaves out the line beside a covered row that the fold would cut, in either column', () => {
    // Bill's shelf at 2x, measured off the live screen: the Poke Ball's pane
    // is two columns, and covering the price's second row whole (from 496)
    // put the strip's edge through "1 square in the pack." (488-512) on the
    // left, which was drawn with its bottom half missing.
    const shelf = { top: 408, bottom: 556 };
    const note = { top: 488, bottom: 512 };
    const shelfRows = [
      { top: 412, bottom: 436 },
      { top: 438, bottom: 462 },
      { top: 462, bottom: 486 },
      note,
      { top: 412, bottom: 436 },
      { top: 438, bottom: 494 },
      { top: 496, bottom: 544 },
    ];
    const shelfCover = scrollCoverHeight(shelf, shelfRows, 2);
    expect(shelfCover).toBe(60);
    expect(foldedRows(shelf, shelfRows, shelf.bottom - shelfCover)).toEqual([note]);
    // His barter table's lines interlock all the way up, so no fold short of
    // the labels is clean: the price row the fold falls in ("1x Cable coil" over
    // "1 in the vault") is the one left out.
    const table = { top: 468, bottom: 644 };
    const price = { top: 556, bottom: 612 };
    const tableRows = [
      { top: 498, bottom: 522 },
      { top: 522, bottom: 546 },
      { top: 546, bottom: 570 },
      { top: 572, bottom: 596 },
      { top: 596, bottom: 620 },
      { top: 498, bottom: 554 },
      price,
    ];
    const tableCover = scrollCoverHeight(table, tableRows, 2);
    expect(tableCover).toBe(48);
    expect(foldedRows(table, tableRows, table.bottom - tableCover)).toEqual([price]);
    // A clean fold leaves everything alone, and a row cut higher than the
    // strip may reach is the one the strip leaves cut rather than hide the pane.
    expect(foldedRows(shelf, [{ top: 412, bottom: 436 }, { top: 438, bottom: 462 }], 500)).toEqual([]);
    expect(foldedRows(shelf, [{ top: 420, bottom: 540 }], 500)).toEqual([]);
  });

  it("measures a dossier's stats as lines, so the fold never cuts one through", () => {
    const markup = pokemonDossier({
      pokemon: new Pokemon(CHARMANDER, 20),
      id: 'charmander-1',
      first: true,
      holding: 'Holding nothing',
      deeds: { label: 'Keeping', chips: () => '' },
    });
    // Each stat is a row of its own - its name, a bar and its number, with no
    // `small` for the fold to find - so the pane's foot once came to rest
    // across `Attack 7 Defense 16 Sp. Atk 8` in the Pokémon Center.
    expect(markup).toMatch(/<div class="px-stats"><span class="px-stat"><span>ATTACK<\/span><span class="px-stat-bar /);
    expect(SCROLL_ROWS).toContain('.px-dossier-body :is(small, .px-stats > .px-stat)');
  });

  it('hides a row the top of a scrolled pane cuts through, down to the first whole row', () => {
    // Brock's ladder, walked down with the arrow keys: the pane scrolled 188px
    // and left SECURE LOCKER I with 32 of its 56 pixels showing.
    const pane = { top: 200, bottom: 516 };
    const rows = [
      { top: 176, bottom: 232 },
      { top: 234, bottom: 314 },
    ];
    expect(scrollTopCoverHeight(pane, 0, rows, 3)).toBe(33);
    // A line that falls between two rows leaves nothing to hide.
    expect(scrollTopCoverHeight(pane, 0, [{ top: 120, bottom: 200 }, ...rows.slice(1)], 3)).toBe(0);
    // Under a sticky head, the cut is measured at the head's foot.
    expect(scrollTopCoverHeight(pane, 34, rows, 3)).toBe(0);
    expect(scrollTopCoverHeight(pane, 40, rows, 3)).toBe(75);
    // A row that would swallow most of the pane is cut rather than hide it.
    expect(scrollTopCoverHeight(pane, 0, [{ top: 100, bottom: 480 }], 3)).toBe(0);
    // A pane scrolled by one screen pixel at 3x has cut nothing: the box strip
    // over the Pokémon Center's list was hidden whole by that pixel.
    expect(scrollTopCoverHeight(pane, 0, [{ top: 199, bottom: 231 }, ...rows.slice(1)], 3)).toBe(0);
    // A whole game pixel off its top is a cut.
    expect(scrollTopCoverHeight(pane, 0, [{ top: 197, bottom: 231 }, ...rows.slice(1)], 3)).toBe(33);
  });

  it('scrolls on past a row the cursor left cut at the top, rather than hide it as a blank band', () => {
    // Bill's barter table at 1280x800, walked down to HM06 ROCK SMASH: the
    // browser scrolled just far enough to show it and left WATER STONE with 8
    // of its 104 pixels out of sight, so the whole row was hidden - a blank
    // band 96 pixels deep over LEAF STONE.
    const pane = { top: 126, bottom: 544 };
    const rows = [
      { top: 118, bottom: 222 },
      { top: 224, bottom: 304 },
      { top: 306, bottom: 410 },
      { top: 412, bottom: 516 },
    ];
    expect(scrollPastTopCutBy(pane, 0, rows, 2, { top: 412 })).toBe(96);
    // Nothing cut, nothing to scroll.
    expect(scrollPastTopCutBy(pane, 0, rows.slice(1), 2, { top: 412 })).toBe(0);
    // The cursor's own row would go under the edge, so the cut is covered instead.
    expect(scrollPastTopCutBy(pane, 0, rows, 2, { top: 150 })).toBe(0);
    // Under a sticky head the cursor must stay below the head.
    expect(scrollPastTopCutBy(pane, 40, rows, 2, { top: 200 })).toBe(0);
    expect(scrollPastTopCutBy(pane, 40, rows, 2, { top: 412 })).toBe(56);
  });

  it('hides the foot of a cut line that Orange Kid draws below its line box', () => {
    // The map maker's side column at 1200x768, scrolled to its name field: the
    // check above was cut through "...the first check that passes", and its
    // line box ended 22 screen pixels below the pane's top while the `g` of
    // that line was drawn down to 25 - a red sliver over the next line. Each
    // line's `ink` is its content area's foot, measured in the browser; the
    // next line's own letters start 5 game pixels below its box's top.
    const pane = { top: 48, bottom: 606 };
    const cutLine = { top: 46, bottom: 70, ink: 73 };
    const nextLine = { top: 70, bottom: 94, ink: 97 };
    expect(scrollTopCoverHeight(pane, 0, [cutLine, nextLine], 2)).toBe(26);
    // A line whose box is already above the edge still shows its descender.
    expect(scrollTopCoverHeight(pane, 0, [{ top: 24, bottom: 48, ink: 51 }, { top: 48, bottom: 72, ink: 75 }], 2)).toBe(4);
    // A row with nothing drawn past its box is covered to its box, as before.
    expect(scrollTopCoverHeight(pane, 0, [{ top: 46, bottom: 70 }, nextLine], 2)).toBe(22);
  });

  it('counts what is under the strip rather than only saying there is something', () => {
    // A pane whose fold is at 100: two rows are under it, and the third is the
    // one the strip is covering, so it is not yet read.
    expect(moreLabel([{ bottom: 40 }, { bottom: 80 }, { bottom: 120 }, { bottom: 160 }], 100)).toBe('2 MORE');
    expect(moreLabel([{ bottom: 40 }, { bottom: 100 }], 100)).toBe('MORE');
  });

  it('counts a row with a count selector in it once, not once a button (playtest 6 B6)', () => {
    // The loadout's supplies: seven rows, each a `.px-row` holding a minus and
    // a plus. Bill's shelf: a `.px-pair` of the row's own button and the pair.
    interface Node {
      readonly classes: readonly string[];
      readonly parent: Node | null;
      readonly bottom: number;
    }
    const node = (classes: readonly string[], parent: Node | null, bottom = 0): Node => ({ classes, parent, bottom });
    // The DOM's own rules: a node is its own closest match and contains itself.
    const lineage = (node: Node | null): Node[] => (node === null ? [] : [node, ...lineage(node.parent)]);
    const closest = (node: Node, selector: string) =>
      lineage(node).find((up) => up.classes.includes(selector.replace(/^\./, ''))) ?? null;
    const contains = (outer: Node, inner: Node) => lineage(inner).includes(outer);
    const pane = node(['px-list', 'px-scroll'], null);
    const controls: Node[] = [];
    for (let row = 0; row < 7; row += 1) {
      const supply = node(['px-row'], pane, 100 + row * 20);
      const stepper = node(['px-stepper'], supply);
      controls.push(node(['px-step'], stepper, supply.bottom), node(['px-step'], stepper, supply.bottom));
    }
    const pair = node(['px-pair'], pane, 300);
    controls.push(node(['px-row'], pair, 300), node(['px-step'], pair, 300), node(['px-step'], pair, 300));
    const back = node(['px-button'], pane, 320);
    controls.push(back);

    const entries = scrollEntries(controls, pane, closest, contains);
    expect(entries).toHaveLength(9);
    // Everything is below a fold at 90: seven supplies, the shelf row and the button.
    expect(moreLabel(entries, 90)).toBe('9 MORE');
  });
});

/**
 * Played to the end of a Route 1 raid at 1200x768: the BANKED pane ran past its
 * fold and held no control, so the arrow keys never reached it and the rest of
 * the contract could only be read with the mouse wheel.
 */
describe('reading the result screen with the keyboard', () => {
  const report = {
    outcome: 'ESCAPED',
    ledger: { pokemon: [], items: [] },
    ledgerFound: { pokemon: [], items: [] },
    ledgerPaid: { pokemon: [], items: [] },
    ledgerHeading: 'Brought home',
    ledgerEmptyText: 'Nothing.',
    contract: { description: 'Survey the braid', complete: true, reward: 'A long reward.' },
    secured: { pokemon: [], items: [] },
    risked: { pokemon: [], items: [] },
    securedEmptyText: 'Nothing secured.',
    gambleVerdict: 'Nothing was at risk.',
    progress: [],
    gear: [],
    gearSummary: null,
    pack: null,
    packSummary: null,
  } as unknown as ExtractionReport;

  it('marks both panes of words as ones the arrow keys read through', () => {
    const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
    Object.assign(scene as object, { report });
    const panels = scene as unknown as { ledgerPanel(): string; gamblePanel(): string };

    expect(panels.ledgerPanel()).toContain('px-scroll" data-reads');
    expect(panels.gamblePanel()).toContain('px-scroll" data-reads');
  });

  it('hands the arrow keys to the cursor once the screen answers, and leaves on Enter as before', () => {
    const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
    const moveCursor = vi.fn((key: string) => key.startsWith('Arrow'));
    const leave = vi.fn();
    Object.assign(scene as object, { report, locked: false, sequencePlaying: false, overlay: { moveCursor }, leave });
    const press = (key: string) => {
      const preventDefault = vi.fn();
      (scene as unknown as { handleKey(event: KeyboardEvent): void }).handleKey({ key, preventDefault } as unknown as KeyboardEvent);
      return preventDefault;
    };

    expect(press('ArrowDown')).toHaveBeenCalled();
    expect(moveCursor).toHaveBeenCalledWith('ArrowDown');
    expect(leave).not.toHaveBeenCalled();
    press('Enter');
    expect(leave).toHaveBeenCalledTimes(1);

    Object.assign(scene as object, { locked: true });
    moveCursor.mockClear();
    press('ArrowUp');
    expect(moveCursor).not.toHaveBeenCalled();
  });

  it('reads on a row at a time, and lets the cursor leave only at the end', () => {
    // The live BANKED pane: 439 pixels of rows in a 428-pixel window, at 2x.
    const unit = 2;
    const pane = { scrollTop: 0, scrollHeight: 439 * unit, clientHeight: 400 * unit };
    expect(readOn(pane, 'up', unit)).toBeNull();
    expect(readOn(pane, 'down', unit)).toBe(READ_STEP_UNITS * unit);
    expect(readOn({ ...pane, scrollTop: 32 * unit }, 'down', unit)).toBe(39 * unit);
    expect(readOn({ ...pane, scrollTop: 39 * unit }, 'down', unit)).toBeNull();
    expect(readOn({ ...pane, scrollTop: 39 * unit }, 'up', unit)).toBe(23 * unit);
    expect(readOn({ ...pane, scrollTop: 10 * unit }, 'up', unit)).toBe(0);
  });
});

/**
 * Playtest 46: a try of a map in the map maker ended on THE GAMBLE - "a wipe
 * would have cost you Charizard, Blastoise, Venusaur" - under a level 99 try
 * team in a save of its own, where nothing was ever at stake.
 */
describe('the result screen of a map maker try', () => {
  const gamble = (outcome: 'ESCAPED' | 'WIPED') => {
    const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
    const report = {
      outcome,
      secured: { pokemon: [], items: [] },
      risked: { pokemon: [], items: [{ itemId: 'potion', label: 'Potion', quantity: 5 }] },
      securedEmptyText: 'You protected nothing.',
      gambleVerdict: 'Had you gone down, you would have lost Charizard and 5 Potions.',
    } as unknown as ExtractionReport;
    Object.assign(scene as object, { report });
    return (scene as unknown as { gamblePanel(): string }).gamblePanel();
  };

  afterEach(() => {
    endTry();
    setTryItRules(false);
    setActiveSaveSlot('normal');
  });

  it('says whether the walk counts instead of what a wipe would have cost', () => {
    beginTry('draft-a', sampleLane as MapFile, 'walk');
    setActiveSaveSlot('try-it');

    const escaped = gamble('ESCAPED');
    expect(escaped).toContain('Your try');
    expect(escaped).toContain('The walk counts');
    expect(escaped).toContain("your saved game wasn't touched");
    expect(escaped).not.toContain('At stake');
    expect(escaped).not.toContain('Had you gone down');

    const lost = gamble('WIPED');
    expect(lost).toContain("The walk doesn't count yet");
    expect(lost).not.toContain('At stake');
  });

  it('says what happened on the map under the headline instead of what rode out unprotected', () => {
    const verdict = (outcome: 'ESCAPED' | 'WIPED', cause?: 'timer' | 'defeated') => {
      const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
      const report = {
        outcome,
        cause,
        summary: '3 Potions and your Raid Pack were at risk, and came home safe.',
      } as unknown as ExtractionReport;
      Object.assign(scene as object, { report });
      return (scene as unknown as { verdictSummary(): string }).verdictSummary();
    };
    expect(verdict('ESCAPED')).toContain('were at risk, and came home safe');

    beginTry('draft-a', sampleLane as MapFile, 'walk');
    setActiveSaveSlot('try-it');
    const name = (sampleLane as MapFile).name;

    expect(verdict('ESCAPED')).toBe(`You walked out of ${name} by an exit.`);
    expect(verdict('WIPED', 'defeated')).toBe(`The try team went down inside ${name}.`);
    expect(verdict('WIPED', 'timer')).toBe(`The clock ran out before you found a way out of ${name}.`);
  });

  it('says how long a walked try took rather than counting it against the eight-hour stand-in clock', () => {
    const aside = () => {
      const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
      const report = { clockLabel: '0:07 used of 480:00', elapsedMs: 7_600, durationMs: 480 * 60_000 } as unknown as ExtractionReport;
      Object.assign(scene as object, { report });
      return (scene as unknown as { clockAside(): string }).clockAside();
    };
    expect(aside()).toBe('Raid clock 479:53 left');

    beginTry('draft-a', sampleLane as MapFile, 'walk');
    setTryItRules(true);
    setActiveSaveSlot('try-it');
    expect(aside()).toBe('Time taken 0:07');

    // RAID IT plays under the game's own clock, so it still reads as one.
    setTryItRules(false);
    expect(aside()).toBe('Raid clock 479:53 left');
  });

  it("says the time left as the raid's clock does, on the stage and in the full report's corner alike", () => {
    // The first-missions hunt (6 Dec 2026): "4:15 left" on the stage beside
    // "0:44 used of 5:00" in the full report. Then the AI-stank hunt (8 Dec
    // 2026): one clock said two ways a press apart, the second a meter reading.
    const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
    const report = { clockLabel: '0:44 used of 5:00', elapsedMs: 44_600, durationMs: 300_000 } as unknown as ExtractionReport;
    Object.assign(scene as object, { report });
    expect((scene as unknown as { timeLeft(): string }).timeLeft()).toBe('4:16 left');
    expect((scene as unknown as { clockAside(): string }).clockAside()).toBe('Raid clock 4:16 left');
  });

  it('still lays out the gamble on a raid of the game', () => {
    const html = gamble('ESCAPED');
    expect(html).toContain('At stake');
    expect(html).toContain('Had you gone down, you would have lost Charizard');
  });

  // The 10 Dec playtest, fault 6: RAID LOST headed its partner and THE LOCKER
  // AT STAKE beside GONE FOR GOOD, a stake already lost.
  it('heads what a lost raid kept KEPT SAFE, never AT STAKE', () => {
    const html = gamble('WIPED');
    expect(html).toContain('Kept safe');
    expect(html).not.toContain('At stake');
  });

  // The same playtest: the pane folds at MORE, and "you would have lost 3
  // Potions, 4 Poké / Balls" stood over the fold as "4 Poké".
  it('keeps each thing the verdict names whole on a line', () => {
    const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
    const report = {
      outcome: 'ESCAPED',
      secured: { pokemon: [], items: [] },
      risked: { pokemon: [], items: [] },
      securedEmptyText: 'You protected nothing.',
      gambleVerdict: 'Had you gone down, you would have lost 3 Potions, 4 Poké Balls and your Raid Pack.',
    } as unknown as ExtractionReport;
    Object.assign(scene as object, { report });
    const html = (scene as unknown as { gamblePanel(): string }).gamblePanel();
    expect(html).toContain('lost 3\u00a0Potions, 4\u00a0Poké\u00a0Balls and your Raid\u00a0Pack.');
  });
});

/**
 * The playtest of PRs 490-508 (11 Nov 2026): a raid that won the SOUL BADGE
 * said only "1 trainer beaten". The badge is said in the verdict, under the
 * headline, where the raid is summed up.
 */
describe('the result screen of a raid that won a badge', () => {
  it('names the badge in the verdict', async () => {
    const { buildExtractionReport } = await import('../run/extractionReport');
    const { RunManager } = await import('../run/RunManager');
    const { RAID_DURATION_MS } = await import('../run/raidClock');
    const run = new RunManager();
    run.startRun({ party: [new Pokemon(CHARMANDER, 5)], items: [] }, { mapId: 'greystone-vale', durationMs: RAID_DURATION_MS });
    run.registerTrainerDefeat();
    run.resolveEscape();
    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: run.snapshot(),
      durationMs: RAID_DURATION_MS,
      bossesBeaten: [KOGA_BOSS_ID],
      saved: true,
    });
    const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
    Object.assign(scene as object, { report });
    // The moment heads it (`run/resultMoment.ts`), and the full report says it in full.
    expect((scene as unknown as { markup(): string }).markup()).toContain('YOU WON THE SOUL BADGE!');
    Object.assign(scene as object, { fullReport: true });
    const verdict = (scene as unknown as { markup(): string }).markup().split('extraction-verdict')[1]?.split('</section>')[0] ?? '';
    expect(verdict).toContain('You won the SOUL BADGE! Koga no longer holds every road into the Marsh.');
  });
});

/** The critic's fourth pass: "Everything above is on BILL'S PC" over one Pidgey, a name a first raid has never heard. */
describe("the moment's note", () => {
  it('says a raid that brought home only Pokemon left them waiting at base', () => {
    const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
    const pidgey = { name: 'Pidgey', dexId: 16, level: 3, currentHp: 5, maxHp: 15 };
    Object.assign(scene as object, { report: { saved: true, ledger: { pokemon: [pidgey], items: [] } } });
    expect((scene as unknown as { momentNote(): string }).momentNote()).toBe('PIDGEY is waiting at base.');
  });
});

/**
 * The captain, 26 Nov 2026, of the result: "and then the sentence 'in your
 * things, B at base'". The full report's last line names where the haul is by
 * the place's own name and no key: this screen answers to neither B nor P.
 */
describe("the full report's last line", () => {
  const note = (ledger: { pokemon: readonly object[]; items: readonly object[] }): string => {
    const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
    Object.assign(scene as object, { report: { saved: true, baseNote: null, haulTier: 'light', progress: [], ledger } });
    return (scene as unknown as { footerNote(): string }).footerNote();
  };
  const pidgey = { name: 'Pidgey', dexId: 16, level: 3, currentHp: 5, maxHp: 15 };
  const rope = { itemId: 'mooring-rope', label: 'Mooring Rope', quantity: 1 };

  it('says where the haul is without naming a key', () => {
    expect(note({ pokemon: [], items: [rope] })).toBe('What you brought home is in THE CHEST, ready for your next raid.');
    expect(note({ pokemon: [pidgey], items: [] })).toBe('PIDGEY is at home, on TEAM.');
    expect(note({ pokemon: [pidgey], items: [rope] })).toBe('Your finds are in THE CHEST, and PIDGEY is at home, on TEAM.');
    expect(note({ pokemon: [pidgey, pidgey], items: [rope] })).toBe('Your finds are in THE CHEST, and your new Pokémon are at home, on TEAM.');
    expect(note({ pokemon: [pidgey, pidgey], items: [] })).toBe('Your new Pokémon are at home, on TEAM.');
    for (const ledger of [{ pokemon: [], items: [rope] }, { pokemon: [pidgey], items: [rope] }]) {
      expect(note(ledger)).not.toMatch(/\(|at base/);
    }
  });
});

/**
 * A pane of words is read on through with the arrows, and holds the focus
 * itself while it is. It could be read down and never back up: every scroll
 * that left more below pushed it on again, because the pane was taken for a
 * row standing under its own MORE strip (HELP at 800x600, 27 Nov 2026).
 */
describe('a pane that is read on through', () => {
  const node = (inside: readonly object[] = []) => {
    const self = { contains: (other: object): boolean => other === self || inside.includes(other) };
    return self;
  };

  it('is not a row of itself, so it is never pushed on to clear its own strip', () => {
    const pane = node();
    // `Node.contains` counts a node as inside itself.
    expect(pane.contains(pane)).toBe(true);
    expect(standsOnARowOf(pane, pane)).toBe(false);
  });

  it('still keeps the row under the cursor clear of the strip', () => {
    const row = node();
    const pane = node([row]);
    expect(standsOnARowOf(pane, row)).toBe(true);
    expect(standsOnARowOf(pane, node())).toBe(false);
  });
});
