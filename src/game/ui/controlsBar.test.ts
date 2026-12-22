import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { letterShortcut } from '../input/touchShortcuts';
import { ICON_FIGURE } from './monIcon';
import { BAR_FIT_STEPS, BAR_MIN_FIT_UNIT, controlsBarMarkup, keycapOf, menuOverTheGame, keyPicture, ringingKey, splitRoundTeam, teamFrom, type BarTeamMember } from './controlsBar';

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

  it('lights a key that is ringing, and shakes it only for the second it rings', () => {
    const ringing = controlsBarMarkup([{ ...letterShortcut('O', 'OAK'), ringing: 'ring' }, letterShortcut('L', 'LOOK')], []);
    expect(ringing).toMatch(/class="cb-tile is-ringing is-ring-now" data-key="KeyO"/);
    expect(ringing).toMatch(/class="cb-tile" data-key="KeyL"/);
    const lit = controlsBarMarkup([{ ...letterShortcut('O', 'OAK'), ringing: 'lit' }], []);
    expect(lit).toMatch(/class="cb-tile is-ringing" data-key="KeyO"/);
    // It wears his face while he has news, in place of the radio mast, and only then.
    expect(lit).toContain('ringer-face');
    expect(lit).not.toContain('radio-mast');
    const calm = controlsBarMarkup([letterShortcut('O', 'OAK')], []);
    expect(calm).not.toContain('ringer-face');
    expect(calm).toContain('radio-mast');
  });

  it('leaves PACK its own picture while a hurt partner has it lit beside a ringing Oak', () => {
    const markup = controlsBarMarkup([{ ...letterShortcut('O', 'OAK'), ringing: 'lit' }, { ...letterShortcut('B', 'PACK'), ringing: 'lit' }], []);
    const pack = markup.slice(markup.indexOf('data-key="KeyB"'));
    expect(markup.match(/is-ringing/g)).toHaveLength(2);
    expect(markup.match(/ringer-face/g)).toHaveLength(1);
    expect(pack).toContain('raid-pack');
    expect(pack).not.toContain('ringer-face');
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
    expect(keycapOf('Space')).toBe('SPACE');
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

describe('the key that rings, for the frame where no bar stands', () => {
  const running = (extra: object = {}) => ({ sys: { isActive: () => true }, ...extra });
  const paused = (extra: object = {}) => ({ sys: { isActive: () => false }, ...extra });
  const raid = (ringing?: 'ring' | 'lit') => ({ touchShortcuts: () => [{ ...letterShortcut('O', 'OAK'), ...(ringing ? { ringing } : {}) }, letterShortcut('L', 'LOOK')] });

  it('is Oak\'s key while he rings, shaking and then lit', () => {
    expect(ringingKey([running(raid('ring'))])).toEqual({ code: 'KeyO', label: 'OAK', ringing: 'ring' });
    expect(ringingKey([running(raid('lit'))])).toEqual({ code: 'KeyO', label: 'OAK', ringing: 'lit' });
  });

  it('is PACK while a hurt partner wants what is in it, whatever Oak has to say', () => {
    const both = { touchShortcuts: () => [{ ...letterShortcut('O', 'OAK'), ringing: 'lit' as const }, { ...letterShortcut('B', 'PACK'), ringing: 'lit' as const }] };
    expect(ringingKey([running(both)])).toEqual({ code: 'KeyB', label: 'PACK', ringing: 'lit' });
  });

  it('is none while he has no news', () => {
    expect(ringingKey([running(raid())])).toBeNull();
  });

  it('is none in a fight or under a menu, where the bar shows no keys either', () => {
    expect(ringingKey([paused(raid('lit')), running({ dimsTouchTray: true })])).toBeNull();
    expect(ringingKey([paused(raid('lit')), running()])).toBeNull();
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

describe('the team chip stands its party whole inside the bar', () => {
  // Read off the stylesheet, in game pixels (`--u`): the chip's 32-pixel
  // icon box, how far each icon is stood up in it, and where the health pip is.
  const css = readFileSync(new URL('../../style.css', import.meta.url), 'utf8');
  const ruleOf = (selector: string): string => {
    const at = css.indexOf(`${selector} {`);
    expect(at, selector).toBeGreaterThan(-1);
    return css.slice(at, css.indexOf('}', at));
  };
  const units = (rule: string, property: string): number => {
    const match = new RegExp(`\\n\\s*${property}: (?:calc\\(var\\(--u\\) \\* (-?\\d+)\\)|(0))`).exec(rule);
    expect(match, property).not.toBeNull();
    return Number(match![1] ?? match![2]);
  };
  const box = units(ruleOf('.pixel-ui.controls-bar .cb-mon'), 'height');
  const raised = -units(ruleOf('.pixel-ui.controls-bar .cb-mon .px-mon-icon'), 'top');
  const pip = ruleOf('.pixel-ui.controls-bar .cb-hp');
  const pipBottom = units(pip, 'bottom');
  const pipHeight = units(pip, 'height');
  // The pip's ink is one game pixel round it (`box-shadow: 0 0 0 var(--u)`).
  expect(pip).toContain('box-shadow: 0 0 0 var(--u) var(--line)');

  it('keeps a pixel of white between the pip\'s ink and the chip\'s frame (the fresh-player playtest, 2 Dec 2026: its health was cut off at 1280x800)', () => {
    expect(pipBottom - 1).toBeGreaterThanOrEqual(1);
  });

  it('stands every Pokémon\'s feet clear of the pip, and its head inside the chip', () => {
    // The lowest row any figure is drawn in, and the highest (`ICON_FIGURE`, proven against the sheet).
    const lowest = ICON_FIGURE.top + ICON_FIGURE.rows;
    const feet = box - 32 - raised + lowest;
    const pipInkTop = box - pipBottom - pipHeight - 1;
    expect(feet).toBeLessThanOrEqual(pipInkTop);
    expect(ICON_FIGURE.top - raised).toBeGreaterThanOrEqual(0);
  });
});
