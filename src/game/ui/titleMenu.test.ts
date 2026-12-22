import { describe, expect, it } from 'vitest';
import type { SaveSummary } from '../save/SaveManager';
import {
  eraseMenu,
  giveUpMenu,
  layoutTitleMenu,
  moveTitleChoice,
  moveTitleChoiceAcross,
  needsEraseConfirmation,
  playtestMenu,
  RAID_ELSEWHERE,
  RESTART_NOTICE,
  sandboxMenu,
  SANDBOX_QUESTION,
  saveDetail,
  titleHint,
  titleMenu,
} from './titleMenu';
import { CHASE_LANE } from './titleScenery';

const NONE: SaveSummary = { kind: 'none' };
const GAME: SaveSummary = { kind: 'game', pokemon: 5, badges: 2, raids: 9 };
const BROKEN: SaveSummary = { kind: 'unreadable' };

describe('the title menu', () => {
  it('does not offer a continue to someone who has never played, not even a dim one', () => {
    const menu = titleMenu(NONE);

    // FireRed's title has no CONTINUE before there is a save. A greyed-out
    // NO SAVED GAME was the biggest thing on a newcomer's first screen.
    expect(menu.choices.map((choice) => choice.id)).toEqual(['new', 'maker', 'playtest']);
    expect(menu.choices.every((choice) => choice.enabled)).toBe(true);
    expect(menu.initial).toBe('new');
    expect(menu.choices[0]).toMatchObject({ label: 'NEW GAME' });
    expect(menu.choices[0].detail).toBeUndefined();
  });

  it('starts on continue for someone with a game, and says whose it is', () => {
    const menu = titleMenu(GAME);

    expect(menu.initial).toBe('continue');
    expect(menu.choices[0]).toMatchObject({ enabled: true, detail: '5 POKÉMON · 2 BADGES' });
    // The other choice says what it costs before it is chosen.
    expect(menu.choices[1].detail).toBe('ERASES THE SAVE');
  });

  it('counts one of a thing in the singular', () => {
    expect(saveDetail({ kind: 'game', pokemon: 1, badges: 1, raids: 0 })).toBe('1 POKÉMON · 1 BADGE');
  });

  it('counts badges rather than contracts, from none won', () => {
    expect(saveDetail({ kind: 'game', pokemon: 1, badges: 0, raids: 0 })).toBe('1 POKÉMON · 0 BADGES');
  });

  it('names the mission in hand in place of the badges, while there is one', () => {
    expect(saveDetail({ kind: 'game', pokemon: 2, badges: 0, raids: 4, mission: 3 })).toBe('2 POKÉMON · MISSION 3');
    expect(saveDetail({ kind: 'game', pokemon: 6, badges: 1, raids: 30, mission: 14 })).toBe('6 POKÉMON · MISSION 14');
    expect(saveDetail({ kind: 'game', pokemon: 6, badges: 1, raids: 40 })).toBe('6 POKÉMON · 1 BADGE');
  });

  it('names a save it cannot read rather than calling it empty', () => {
    const menu = titleMenu(BROKEN);

    expect(menu.choices[0]).toMatchObject({ enabled: false, detail: 'SAVE UNREADABLE' });
    expect(menu.choices[1].detail).toBe('REPLACES THE SAVE');
    expect(needsEraseConfirmation(BROKEN)).toBe(true);
  });

  it('has Oak say over NEW GAME that the game started over, while the reset owes the player word of it', () => {
    const menu = titleMenu(NONE, true);

    expect(menu.notice).toBe(RESTART_NOTICE);
    expect(menu.notice).toMatch(/^OAK: /);
    // News, not a question: the keys line and the choices are a first visit's.
    expect(menu.question).toBeUndefined();
    expect(menu.choices).toEqual(titleMenu(NONE).choices);
    expect(titleHint(menu, menu.initial)).toBe(titleHint(titleMenu(NONE), 'new'));
    // Nothing to say once there is a game again, nor to a device never reset.
    expect(titleMenu(GAME, true).notice).toBeUndefined();
    expect(titleMenu(NONE).notice).toBeUndefined();
  });

  it('asks before erasing, and only when there is something to erase', () => {
    expect(needsEraseConfirmation(NONE)).toBe(false);
    expect(needsEraseConfirmation(GAME)).toBe(true);
  });

  it('starts the erase question on keeping the game', () => {
    const menu = eraseMenu();

    expect(menu.initial).toBe('keep');
    expect(menu.choices.map((choice) => choice.id)).toEqual(['keep', 'erase']);
    expect(menu.question).toMatch(/ERASE/);
  });

  it('offers a raid still out to be given up beside NEW GAME, and says on CONTINUE that it goes back into it', () => {
    const menu = titleMenu(GAME, false, 'out');

    expect(menu.initial).toBe('continue');
    expect(menu.choices.map((choice) => choice.id)).toEqual(['continue', 'new', 'give-up-raid', 'maker', 'playtest']);
    expect(menu.choices[0].detail).toBe('2 BADGES · RAID STILL ON');
    // Half a row is not room for ERASES THE SAVE with air round it.
    expect(menu.choices[1].detail).toBe('ERASES SAVE');
    // Never under the cursor by the arrow that goes down the menu: it is asked for sideways.
    expect(moveTitleChoice(menu, 'continue', 1)).toBe('new');
    expect(moveTitleChoiceAcross(menu, 'new', 1)).toBe('give-up-raid');
    // No raid out, or no game to have one in, is the menu it always was.
    expect(titleMenu(GAME, false, null)).toEqual(titleMenu(GAME));
    expect(titleMenu(BROKEN, false, 'out')).toEqual(titleMenu(BROKEN));
    expect(titleMenu(NONE, false, 'out')).toEqual(titleMenu(NONE));
  });

  it('says a raid is on in another tab, and offers it to nobody here', () => {
    const menu = titleMenu(GAME, false, 'elsewhere');

    expect(menu.choices[0]).toMatchObject({ id: 'continue', detail: RAID_ELSEWHERE, enabled: true });
    expect(menu.choices.map((choice) => choice.id)).toEqual(titleMenu(GAME).choices.map((choice) => choice.id));
    expect(titleMenu(BROKEN, false, 'elsewhere')).toEqual(titleMenu(BROKEN));
    expect(titleMenu(NONE, false, 'elsewhere')).toEqual(titleMenu(NONE));
  });

  it('asks once before a raid is given up, starting on keeping it, and says what it costs', () => {
    const menu = giveUpMenu();

    expect(menu.question).toBe('GIVE UP YOUR RAID?');
    expect(menu.initial).toBe('keep-raid');
    expect(menu.choices.map((choice) => choice.id)).toEqual(['keep-raid', 'give-up']);
    expect(menu.choices[1].detail).toBe('COSTS THE SAME AS LOSING IT');
    expect(titleHint(menu, menu.initial)).toBe('[ESC] keeps it');
  });

  it('moves the cursor up and down by rows, over enabled choices only, and stops at the ends', () => {
    const fresh = titleMenu(NONE);
    expect(moveTitleChoice(fresh, 'new', -1)).toBe('new');
    expect(moveTitleChoice(fresh, 'new', 1)).toBe('maker');
    // PLAYTEST stands beside MAKE A MAP, not under it: Down never goes sideways
    // (the navigation audit, 25 Nov 2026); Right is the way there.
    expect(moveTitleChoice(fresh, 'maker', 1)).toBe('maker');
    expect(moveTitleChoice(fresh, 'playtest', 1)).toBe('playtest');

    const played = titleMenu(GAME);
    expect(moveTitleChoice(played, 'continue', 1)).toBe('new');
    expect(moveTitleChoice(played, 'new', 1)).toBe('maker');
    expect(moveTitleChoice(played, 'new', -1)).toBe('continue');
    expect(moveTitleChoice(played, 'playtest', -1)).toBe('new');
    expect(moveTitleChoice(played, 'maker', -1)).toBe('new');
  });

  it('moves left and right only between the two choices that share a row', () => {
    const menu = titleMenu(GAME);
    expect(moveTitleChoiceAcross(menu, 'maker', 1)).toBe('playtest');
    expect(moveTitleChoiceAcross(menu, 'playtest', -1)).toBe('maker');
    expect(moveTitleChoiceAcross(menu, 'playtest', 1)).toBe('playtest');
    expect(moveTitleChoiceAcross(menu, 'maker', -1)).toBe('maker');
    expect(moveTitleChoiceAcross(menu, 'new', 1)).toBe('new');
    expect(moveTitleChoiceAcross(menu, 'continue', 1)).toBe('continue');
    expect(moveTitleChoiceAcross(eraseMenu(), 'keep', 1)).toBe('keep');
  });

  it('gives the map maker a button of its own, with the explorer run beside it rather than inside it', () => {
    for (const summary of [NONE, GAME, BROKEN]) {
      const menu = titleMenu(summary);
      const maker = menu.choices.find((choice) => choice.id === 'maker')!;
      const playtest = menu.choices.find((choice) => choice.id === 'playtest')!;

      expect(maker).toMatchObject({ label: 'MAKE A MAP', enabled: true });
      expect(playtest).toMatchObject({ label: 'EXPLORE', enabled: true, beside: true });
      // Buttons, never a detail line: the sentence about each is the hint below.
      expect(maker.detail).toBeUndefined();
      expect(playtest.detail).toBeUndefined();
      expect(menu.initial).not.toBe('maker');
      expect(menu.initial).not.toBe('playtest');
    }
  });

  it('promises the saved game is untouched, where the promise fits', () => {
    const menu = titleMenu(GAME);

    expect(titleHint(menu, 'playtest')).toMatch(/UNTOUCHED/);
    expect(titleHint(menu, 'maker')).toBe('Draw your own raid map.');
    expect(titleHint(menu, 'continue')).toBe('[ARROWS] choose · [SPACE] select');
    expect(titleHint(eraseMenu(), 'keep')).toBe('[ESC] keeps it');
    expect(titleHint(playtestMenu(), 'resume-playtest')).toBe('[ESC] goes back');
  });

  it('says what the explorer run is before a browser that has never played one starts it, starting on BACK', () => {
    const menu = sandboxMenu();

    expect(menu.question).toBe(SANDBOX_QUESTION);
    expect(menu.question).toMatch(/NOT THE GAME/);
    expect(menu.initial).toBe('back');
    expect(menu.choices.map((choice) => choice.id)).toEqual(['fresh-playtest', 'back']);
    expect(titleHint(menu, 'fresh-playtest')).toBe('A Lv 99 team, the whole map, and nothing counts.');
    expect(titleHint(menu, 'back')).toBe('[ARROWS] choose · [SPACE] select');
  });

  it('asks which explorer run, starting on the one already going', () => {
    const menu = playtestMenu();

    expect(menu.initial).toBe('resume-playtest');
    expect(menu.choices.map((choice) => choice.id)).toEqual([
      'resume-playtest',
      'fresh-playtest',
    ]);
    // Neither answer can reach the ordinary save, so neither is a warning.
    expect(menu.question).not.toMatch(/ERASE/);
  });
});

describe('the title menu layout', () => {
  const stages = [
    ['the smallest stage', 320, 240],
    ['the largest stage', 400, 256],
  ] as const;

  it.each(stages)('fits between the name and the chase on %s, whatever it is asking', (_name, width, stageHeight) => {
    // Where the title scene puts it: under the logo and its tagline, in the
    // screen less the lane the chase runs in along the foot.
    const plateBottom = 84;
    const height = stageHeight - CHASE_LANE;
    const menus = [
      titleMenu(NONE),
      titleMenu(NONE, true),
      titleMenu(GAME),
      titleMenu(GAME, false, 'out'),
      titleMenu(GAME, false, 'elsewhere'),
      titleMenu(BROKEN),
      eraseMenu(),
      giveUpMenu(),
      playtestMenu(),
      sandboxMenu(),
    ];
    for (const menu of menus) {
      const layout = layoutTitleMenu(menu, width, height, plateBottom);

      let previousBottom = plateBottom;
      for (const row of layout.rows) {
        if (!menu.choices.find((choice) => choice.id === row.id)?.beside) {
          expect(row.y).toBeGreaterThanOrEqual(previousBottom);
        }
        expect(row.x).toBeGreaterThanOrEqual(0);
        expect(row.x + row.width).toBeLessThanOrEqual(width);
        expect(Number.isInteger(row.x) && Number.isInteger(row.y)).toBe(true);
        previousBottom = row.y + row.height;
      }
      // The hint is the last thing on the screen and still on it.
      expect(layout.hint.y).toBeGreaterThan(previousBottom - 1);
      expect(layout.hint.y + 6).toBeLessThanOrEqual(height);
      if (layout.question) {
        expect(layout.question.y).toBeGreaterThanOrEqual(plateBottom);
        expect(layout.question.y).toBeLessThan(layout.rows[0].y);
      }
    }
  });
});

describe('a row of two', () => {
  it.each([[320, 240], [400, 256]] as const)('shares the row its pair is on, edge to edge with the rows above, at %ix%i', (width, height) => {
    const layout = layoutTitleMenu(titleMenu(GAME), width, height, 100);
    const [carry, , maker, playtest] = layout.rows;

    expect(maker.y).toBe(playtest.y);
    expect(maker.height).toBe(playtest.height);
    expect(maker.x).toBe(carry.x);
    expect(playtest.x + playtest.width).toBe(carry.x + carry.width);
    expect(playtest.x).toBeGreaterThan(maker.x + maker.width);
    for (const row of layout.rows) {
      expect(Number.isInteger(row.width)).toBe(true);
    }
  });
});
