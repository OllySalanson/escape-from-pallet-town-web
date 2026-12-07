import { describe, expect, it, vi } from 'vitest';
import {
  HP_BAR_WIDTH,
  MONEY_ROLL_STEPS,
  PIXEL_STATUS_SELECTOR,
  escapeAttribute,
  pixelCommitBar,
  pixelHpBar,
  pixelScreen,
  pixelTag,
  pixelWindow,
  putUpPixelStatus,
  rollMoneyBox,
  takeDownPixelStatus,
} from './pixelUi';

const fillOf = (bar: string): number => Number(/--fill:(\d+)/.exec(bar)?.[1]);

describe('pixelHpBar', () => {
  it('fills a whole number of game pixels, never a percentage', () => {
    for (let hp = 0; hp <= 23; hp += 1) {
      const bar = pixelHpBar(hp, 23);
      expect(bar).not.toContain('%');
      expect(Number.isInteger(fillOf(bar))).toBe(true);
    }
    expect(fillOf(pixelHpBar(23, 23))).toBe(HP_BAR_WIDTH);
  });

  it('shows anyone still standing at least one pixel, and only the fainted none', () => {
    expect(fillOf(pixelHpBar(1, 400))).toBe(1);
    expect(fillOf(pixelHpBar(0, 400))).toBe(0);
    expect(fillOf(pixelHpBar(0, 0))).toBe(0);
  });

  it('colours the bar by the same thresholds the rest of the game uses', () => {
    expect(pixelHpBar(11, 20)).toContain('healthy');
    expect(pixelHpBar(10, 20)).toContain('warning');
    expect(pixelHpBar(4, 20)).toContain('critical');
  });

  it('still says the number to a screen reader', () => {
    expect(pixelHpBar(7, 22)).toContain('aria-label="HP 7 of 22"');
  });
});

describe('pixelScreen', () => {
  const screen = (status?: string): string =>
    pixelScreen({ title: 'Base', body: '<main></main>', hints: 'ARROWS move', status });

  it('keeps the keys on a line of their own under the help, which never goes', () => {
    // The navigation audit (25 Nov 2026): the help for the control under the
    // cursor took the keys line's place from the first frame, so every hall
    // panel hid its keys. The help now has the line above them.
    // Its key a keycap, as the controls bar draws one (the cynic's row 9).
    expect(screen()).toContain('<span class="px-keys" data-keys="ARROWS move"><span class="px-keycap">ARROWS</span> move</span>');
    expect(screen()).toContain('data-help-text data-help-default=""');
    expect(pixelScreen({ title: 'Raid', body: '', hints: 'ENTER on', helpDefault: 'Banked.' })).toContain(
      'data-help-text data-help-default="Banked.">Banked.</span>',
    );
  });

  it('hands the help bar to a status message while there is one', () => {
    const withStatus = screen('Charmander recovered.');

    expect(withStatus).toContain('role="status">Charmander recovered.');
    // The help text stays underneath, hidden by `has-status`, so the message can
    // be taken down without rebuilding the screen under the pointer.
    expect(withStatus).toContain('class="px-help has-status has-keys"');
    expect(withStatus).toContain('data-keys="ARROWS move"><span class="px-keycap">ARROWS</span> move');
    expect(withStatus).toContain('data-help-text');
  });

  it('draws the strip as the keys line alone for a screen that says its help in a card of its own', () => {
    // YOUR THINGS: two lines kept for help it never had were the chest's second row at 800x600 (the cynic's row 18).
    const keysOnly = pixelScreen({ title: 'Your things', body: '<main></main>', hints: 'ESC back', keysOnly: true });
    expect(keysOnly).toContain('<p class="px-help has-keys is-keys-only"><span class="px-keys"');
    expect(keysOnly).not.toContain('data-help-text');
  });

  it('takes a status line down in place, leaving the help text it stood over', () => {
    const classes = new Set(['px-help', 'has-status']);
    const line = {
      parentElement: { classList: { remove: (name: string) => classes.delete(name) } },
      remove: vi.fn(),
    };
    const root = {
      querySelector: (selector: string) => (selector === PIXEL_STATUS_SELECTOR ? line : null),
    } as unknown as ParentNode;

    takeDownPixelStatus(root);

    expect(line.remove).toHaveBeenCalledOnce();
    expect([...classes]).toEqual(['px-help']);
    // And a screen with no status is left alone rather than throwing.
    expect(() => takeDownPixelStatus({ querySelector: () => null })).not.toThrow();
  });

  it('keeps the place and the screen name two words for anything reading the text', () => {
    const titled = pixelScreen({ title: 'THE HARBOUR BOUTIQUE', place: 'THE DOCKS', body: '', hints: '' });
    const heading = /<h1>(.*)<\/h1>/.exec(titled)?.[1] ?? '';
    const text = heading.replace(/<[^>]+>/g, '');

    expect(text).toBe('THE DOCKS - THE HARBOUR BOUTIQUE');
  });

  it('only draws a way back on a screen that has one', () => {
    expect(screen()).not.toContain('px-back');
    expect(
      pixelScreen({
        title: 'Stash',
        body: '',
        hints: '',
        back: { label: 'Base', attribute: 'data-back' },
      }),
    ).toContain('<button class="px-back" data-back>Base</button>');
  });

  it('puts the way out at the right end of the title bar as a little X, after everything else on it', () => {
    const markup = pixelScreen({ title: 'Stash', aside: '3 of 6', body: '', hints: '', close: { attribute: 'data-close' } });
    const bar = markup.slice(0, markup.indexOf('</header>'));
    expect(bar).toMatch(/<button class="px-close" data-close aria-label="Close"><\/button>$/);
    expect(bar.indexOf('px-title-aside')).toBeLessThan(bar.indexOf('px-close'));
    expect(screen()).not.toContain('px-close');
  });

  it("stands a shop's MONEY box where the aside would, before the X, with the amount a buy rolls", () => {
    const markup = pixelScreen({ title: 'Shop', aside: '3 of 6', money: 640, body: '', hints: '', close: { attribute: 'data-close' } });
    const bar = markup.slice(0, markup.indexOf('</header>'));
    expect(bar).toContain('<div class="px-money"><span class="px-money-label">Money</span><span class="px-money-amount" data-money-roll>₽640</span></div>');
    expect(bar).not.toContain('px-title-aside');
    expect(bar.indexOf('px-money')).toBeLessThan(bar.indexOf('px-close'));
  });

  it('rolls the MONEY box from one amount to the other in steps, ending on the amount left', () => {
    const amount = { textContent: '' };
    const root = { querySelector: () => amount } as unknown as ParentNode;
    const shown: string[] = [];
    const queued: Array<[number, () => void]> = [];
    rollMoneyBox(root, 640, 550, (delay, run) => queued.push([delay, run]));
    shown.push(amount.textContent);
    for (const [, run] of queued.sort(([a], [b]) => a - b)) {
      run();
      shown.push(amount.textContent);
    }
    expect(shown[0]).toBe('₽640');
    expect(shown.at(-1)).toBe('₽550');
    expect(queued).toHaveLength(MONEY_ROLL_STEPS);
    expect(shown.map((text) => Number(text.slice(1)))).toEqual([...shown.map((text) => Number(text.slice(1)))].sort((a, b) => b - a));
  });
});

describe('a status line put up on a screen already drawn', () => {
  it('stands over the keys line, where a drawn screen has it, and never under it (the phone hunt, 7 Dec 2026)', () => {
    // FEEDBACK said Transmitting... under its keys while every other screen said its news over them.
    const children: unknown[] = [];
    const keys = { className: 'px-keys' };
    const classes = new Set<string>();
    const help = {
      classList: { add: (name: string) => classes.add(name) },
      ownerDocument: { createElement: () => ({ className: '', textContent: '', setAttribute: () => undefined }) },
      querySelector: (selector: string) => (selector === ':scope > .px-keys' ? keys : null),
      insertBefore: (line: unknown, before: unknown) => {
        children.splice(before === null ? children.length : children.indexOf(before), 0, line);
      },
    };
    children.push({ className: 'help-text' }, keys);
    const root = { querySelector: (selector: string) => (selector === '.px-help' ? help : null) };
    putUpPixelStatus(root, 'Transmitting...');
    expect(children.map((child) => (child as { className: string }).className)).toEqual(['help-text', 'px-status-line', 'px-keys']);
    expect((children[1] as { textContent: string }).textContent).toBe('Transmitting...');
    expect(classes.has('has-status')).toBe(true);
  });
});

describe('pixelCommitBar', () => {
  it('is the full-width bar every committing screen ends on, with the title beside its actions', () => {
    const bar = pixelCommitBar({
      title: '1/6 packed',
      lines: ['<span>Charmander</span>'],
      actions: '<button data-advance>Go</button>',
      className: 'px-tone-secure',
    });

    expect(bar).toContain('class="px-window confirm-bar px-tone-secure"');
    expect(bar.indexOf('1/6 packed')).toBeLessThan(bar.indexOf('data-advance'));
    expect(bar.indexOf('data-advance')).toBeLessThan(bar.indexOf('Charmander'));
  });
});

describe('the small parts', () => {
  it('draws the tick rather than typing one', () => {
    expect(pixelTag('Added', 'good', true)).toBe('<span class="px-tag px-tag-good has-tick">Added</span>');
    expect(pixelTag('Add')).toBe('<span class="px-tag px-tag-plain">Add</span>');
  });

  it('frames a window with an optional heading and note', () => {
    expect(pixelWindow('x', { heading: 'Stash', note: '2 hurt', className: 'wide' })).toBe(
      '<section class="px-window wide"><header class="px-heading"><h2>Stash</h2><small>2 hurt</small></header>x</section>',
    );
    expect(pixelWindow('x', { tag: 'div' })).toBe('<div class="px-window">x</div>');
  });

  it('keeps a quoted name from closing the attribute it is written into', () => {
    expect(escapeAttribute('Farfetch"d <& co>')).toBe('Farfetch&quot;d &lt;&amp; co>');
  });
});
