import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { letterShortcut } from '../input/touchShortcuts';
import { BAR_FIT_STEPS, BAR_MIN_FIT_UNIT, controlsBarMarkup, keycapOf, menuOverTheGame, keyPicture, splitRoundTeam, teamFrom, type BarTeamMember } from './controlsBar';

const yard = [
  letterShortcut('L', 'LOOK'),
  letterShortcut('O', 'FAVOURS'),
  letterShortcut('B', 'THINGS'),
  letterShortcut('P', 'TEAM'),
  letterShortcut('X', 'DEX'),
  letterShortcut('M', 'MAP'),
  letterShortcut('T', 'SAY'),
];

const squirtle: BarTeamMember = { name: 'Squirtle', base: { id: 'squirtle' }, currentHp: 25, maxHp: 25, isFainted: false };

describe('the controls bar', () => {
  it('stands the team in the middle, the screen\'s other keys either side of it', () => {
    const { before, after, team } = splitRoundTeam(yard);
    expect(team?.code).toBe('KeyP');
    expect(before.map((key) => key.label)).toEqual(['LOOK', 'FAVOURS', 'THINGS']);
    expect(after.map((key) => key.label)).toEqual(['DEX', 'MAP', 'SAY']);
  });

  it('puts the keys a moment adds after the standing ones, never between them', () => {
    const { after } = splitRoundTeam([...yard, { ...letterShortcut('H', 'DECORATE'), extra: true }]);
    expect(after.at(-1)?.label).toBe('DECORATE');
  });

  it('splits a screen whose keys are all its own round the team, rather than all after it', () => {
    const decorating = ['< BOX', 'BOX >', 'TURN', 'PUT AWAY'].map((label, index) => ({ ...letterShortcut('QERX'[index], label), extra: true }));
    const { before, after } = splitRoundTeam([...decorating, letterShortcut('P', 'TEAM')]);
    expect(before.map((key) => key.label)).toEqual(['< BOX', 'BOX >']);
    expect(after.map((key) => key.label)).toEqual(['TURN', 'PUT AWAY']);
  });

  it('presses a key only where the screen says it can be pressed', () => {
    const markup = controlsBarMarkup([...yard.slice(0, 2), { ...letterShortcut('B', 'PACK'), inert: true }], []);
    expect(markup).toContain('data-key="KeyL"');
    expect(markup).not.toContain('data-key="KeyB"');
    expect(markup).toContain('is-inert');
  });

  it('shows the team as the party\'s icons, and pressing it is P', () => {
    const markup = controlsBarMarkup(yard, [squirtle, { ...squirtle, name: 'Pikachu', base: { id: 'pikachu' }, currentHp: 0, isFainted: true }]);
    expect(markup).toContain('class="cb-team" data-key="KeyP"');
    expect(markup.match(/class="cb-mon /g)).toHaveLength(2);
    expect(markup).toContain('cb-mon is-out');
    // A fainted one stands still, never at a healthy one's pace, over an empty bar.
    const out = markup.slice(markup.indexOf('cb-mon is-out'));
    expect(out).toMatch(/^cb-mon is-out" title="Pikachu"><span class="px-mon-icon is-still"/);
    expect(out).toContain('<i style="width:0%">');
  });

  it('always offers SETTINGS and HELP', () => {
    const markup = controlsBarMarkup([], []);
    expect(markup).toContain('data-open="settings"');
    expect(markup).toContain('data-open="help"');
  });

  it('offers FULL SCREEN beside SETTINGS where the browser can, and says which way it goes', () => {
    expect(controlsBarMarkup([], [])).not.toContain('data-open="full-screen"');
    const off = controlsBarMarkup([], [], 'off');
    expect(off).toContain('data-open="full-screen"');
    expect(off).toContain('cb-expand');
    expect(off).toContain('aria-pressed="false"');
    expect(off.indexOf('full-screen')).toBeLessThan(off.indexOf('data-open="settings"'));
    const on = controlsBarMarkup([], [], 'on');
    expect(on).toContain('cb-shrink');
    expect(on).toContain('aria-pressed="true"');
    expect(on).toContain('Leave full screen (ALT ENTER)');
  });

  it('reads the team off the topmost scene that has one', () => {
    const base = { barTeam: () => [squirtle] };
    expect(teamFrom([base, {}])).toEqual([squirtle]);
    expect(teamFrom([{}])).toEqual([]);
  });

  it('writes a key as its keycap and pictures what has a picture', () => {
    expect(keycapOf('KeyB')).toBe('B');
    expect(keycapOf('Digit1')).toBe('1');
    expect(keycapOf('Escape')).toBe('ESC');
    expect(keycapOf('Enter')).toBe('Enter');
    expect(keycapOf('ArrowLeft')).toBe('<');
    expect(keyPicture('PACK')).toBe('raid-pack');
    expect(keyPicture('LOOK')).toBeUndefined();
  });
});

describe('the controls bar under a full-screen menu', () => {
  const running = (extra: object = {}) => ({ sys: { isActive: () => true }, ...extra });
  const paused = (extra: object = {}) => ({ sys: { isActive: () => false }, ...extra });
  const harbour = { touchShortcuts: () => [letterShortcut('L', 'LOOK')] };

  it('offers no keys of the harbour under a menu that has none of its own', () => {
    expect(menuOverTheGame([paused(harbour), running()])).toBe(true);
  });

  it('offers the harbour its keys while the harbour is what is running', () => {
    expect(menuOverTheGame([running(harbour)])).toBe(false);
    expect(menuOverTheGame([running(harbour), paused()])).toBe(false);
  });

  it('offers none of them under a screen drawn over a paused scene, THE MAP', () => {
    expect(menuOverTheGame([paused(harbour)])).toBe(true);
    expect(menuOverTheGame([])).toBe(false);
  });

  it('leaves a fight to dim the raid keys rather than take them away', () => {
    expect(menuOverTheGame([paused(harbour), running({ dimsTouchTray: true })])).toBe(false);
  });
});

describe('the controls bar short of room', () => {
  // What each step does is the stylesheet's, so it is read as text here.
  const css = readFileSync(new URL('../../style.css', import.meta.url), 'utf8');
  const rulesFor = (step: string): string[] =>
    [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(([, selector]) => selector.includes('.controls-bar') && selector.includes(`.${step}`)).map(([rule]) => rule);

  it('gives up its gaps, the SETTINGS and HELP words, its pixel, the team\'s spacing and last a second row, in that order', () => {
    expect(BAR_FIT_STEPS).toEqual(['is-tight', 'is-tighter', 'is-tightest', 'is-wrapped']);
    expect(BAR_MIN_FIT_UNIT).toBe(2);
    for (const step of BAR_FIT_STEPS) {
      expect(rulesFor(step), step).not.toEqual([]);
    }
  });

  it('never hides a key\'s word or picture at any step (the captain, 28 Nov 2026: "Please revert this menu bar to the old version")', () => {
    for (const step of BAR_FIT_STEPS) {
      for (const rule of rulesFor(step).filter((each) => /display:\s*none/.test(each))) {
        const selector = rule.slice(0, rule.indexOf('{'));
        expect(selector, rule).not.toMatch(/item-icon/);
        expect(selector.split(',').every((each) => !each.includes('.cb-word') || /cb-settings|cb-help/.test(each)), rule).toBe(true);
      }
    }
  });
});
