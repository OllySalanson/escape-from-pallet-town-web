import { readdir, readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { FEEDBACK_TAB_LENGTH } from './game/display/menuStage';

const stylesheet = await readFile(new URL('./style.css', import.meta.url), 'utf8');

/** Every module of the game, so the classes the markup pairs with a shared one can be read off it. */
const gameSources = await Promise.all(
  (await readdir(new URL('./game', import.meta.url), { recursive: true }))
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .map((file) => readFile(new URL(`./game/${file}`, import.meta.url), 'utf8')),
);
/** Every module that draws a scrolling pane, so the panes' own classes can be read off the markup. */
const scrollPaneMarkup = gameSources.filter((source) => source.includes('px-scroll'));

/**
 * The bottom padding a rule gives, if it gives one that is not zero - from
 * `padding-bottom` or from the third (or only) value of the `padding` shorthand.
 */
function footOf(body: string): string | null {
  const longhand = /padding-bottom:\s*([^;]+);/.exec(body)?.[1]?.trim();
  if (longhand !== undefined) {
    return longhand === '0' ? null : `padding-bottom: ${longhand}`;
  }
  const shorthand = /(?:^|[\s;])padding:\s*([^;]+);/.exec(body)?.[1]?.trim();
  if (shorthand === undefined) {
    return null;
  }
  // Split on spaces outside brackets, so `calc(var(--u) * 2)` is one value.
  const values: string[] = [''];
  let depth = 0;
  for (const character of shorthand) {
    depth += character === '(' ? 1 : character === ')' ? -1 : 0;
    if (depth === 0 && /\s/.test(character)) {
      if (values.at(-1) !== '') values.push('');
    } else {
      values[values.length - 1] += character;
    }
  }
  const bottom = values[2] ?? values[0];
  return bottom === '0' ? null : `padding: ${shorthand}`;
}

/** Everything from the pixel-ui banner to the end of the file is that system. */
const pixelUi = stylesheet.slice(
  stylesheet.lastIndexOf('/*', stylesheet.indexOf('Pixel UI: the DOM screens')),
);
/** The drawn cursor and tick are SVG data, which is full of numbers that are not lengths. */
const pixelUiRules = pixelUi.replace(/url\("data:[^"]*"\)/g, 'url()').replace(/\/\*[\s\S]*?\*\//g, '');

describe('the two boxes', () => {
  const rule = (selector: string): string =>
    new RegExp(`\\n${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`).exec(stylesheet)?.[1] ?? '';

  it('lays the DOM screens out against the window, not against the canvas', () => {
    // The whole fault this split exists for: `#app` was a container and the
    // screens measured themselves against it, so a stash on a 4K display got
    // exactly the room a stash gets on a laptop, only magnified.
    expect(rule('#app')).not.toMatch(/container-type/);
    const screens = rule('#screens');
    expect(screens).toMatch(/position:\s*fixed;/);
    expect(screens).toMatch(/container-type:\s*inline-size;/);
  });

  it('leaves the canvas its own box, so nothing anchored to a tile moves', () => {
    const app = rule('#app');
    expect(app).toMatch(/position:\s*relative;/);
    // The canvas is still the only thing sized to the stage, and the frame is
    // still drawn outside the layout box so it costs the art no pixels: two
    // pixels, or one game pixel where that is less, so at 1x it leaves the
    // ring's red line showing (`--stage-fu`, set by the stage frame).
    expect(app).toMatch(/box-shadow:\s*0 0 0 min\(2px, var\(--stage-fu, 2px\)\)/);
    expect(rule('#app > canvas')).toMatch(/image-rendering:\s*pixelated;/);
  });

  it('gives the empty layer back to whatever is under it', () => {
    expect(rule('#screens')).toMatch(/pointer-events:\s*none;/);
    expect(rule('#screens .menu-overlay')).toMatch(/pointer-events:\s*auto;/);
    // Including its frame: an empty layer drew a rectangle round the raid.
    expect(rule('#screens')).not.toMatch(/box-shadow/);
    expect(rule('#screens:not(:empty)')).toMatch(/box-shadow:\s*0 0 0 min\(2px, var\(--stage-fu, 2px\)\)/);
  });
});

describe('the pixel-ui stylesheet', () => {
  it('is there at all', () => {
    expect(pixelUi.length).toBeGreaterThan(1000);
  });

  it('never hides a help bar while the game is saying no on it', () => {
    // The status line stands in the help bar (`pixelScreen`), so a screen with
    // no help bar of its own still shows one while a refusal lasts. The rim's
    // was hidden whole, and JUMP IN refused with the denied sound and no word.
    const rules = [...stylesheet.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    const hiding = rules
      .filter(([, , body]) => /display:\s*none/.test(body))
      .flatMap(([, selectors]) => selectors.split(',').map((selector) => selector.trim()))
      // A rule about the help bar itself, not about something inside it.
      .filter((selector) => /\.px-help(?:[:.]\S*)?$/.test(selector));
    expect(hiding.length).toBeGreaterThan(0);
    expect(hiding.filter((selector) => !selector.includes('.px-help:not(.has-status)'))).toEqual([]);
  });

  it('measures everything in game pixels, so nothing lands between two of them', () => {
    // `--u` itself falls back to two CSS pixels before the stage scaler has run.
    const lengths = pixelUiRules
      // ...on a screen's root and on the controls bar's, which has a pixel of its own.
      .replaceAll('--u: var(--px, 2px);', '')
      // A container query's condition sizes nothing: it asks how wide a box
      // is, in its own text (THE CHEST's card, 6 Dec 2026), and `var()` cannot be asked there.
      .replace(/@container[^{]*\{/g, '')
      .match(/\b\d*\.?\d+(?:px|vw|vh|cqw|cqh|em|rem|ch)\b/g);
    expect(lengths ?? []).toEqual([]);
  });

  // The phone hunt, 6 Dec 2026: at 360x740 and 412x915 THE CHEST's card is a
  // column under eight of its own letters wide, and two figures a row ran
  // ATTACK into its 12 and DEFENSE into its 15. There each figure has a row.
  it('gives THE CHEST\'s figures a row each where the card is too narrow for two', () => {
    expect(pixelUiRules).toMatch(/\.chest-card\s*\{\s*container: chest-card \/ inline-size;/);
    const narrow = /@container chest-card \(width < (\d+)em\)\s*\{([\s\S]*?)\}\s*\}/.exec(pixelUiRules);
    expect(narrow?.[2]).toMatch(/\.chest-card-body\s*\{\s*grid-template-columns: minmax\(0, 1fr\);/);
    // 375x667's card is 8em wide, where two a row fit and a row each would push its buttons off a screen that short.
    expect(Number(narrow?.[1])).toBe(8);
    // Three digits do not fit two a row in a card that narrow: a figure a row
    // for a Pokémon with one, below 11em (375x667's MEWTWO, the phone hunt).
    const long = /@container chest-card \(width < (\d+)em\)\s*\{\s*[^{]*\.chest-card-body\.has-long-figures\s*\{\s*grid-template-columns: minmax\(0, 1fr\);/.exec(pixelUiRules);
    expect(Number(long?.[1])).toBe(11);
  });

  it('only ever multiplies the game pixel by a whole number, except for the one type size', () => {
    const multiples = [...pixelUiRules.matchAll(/var\(--u\) \* (-?[\d.]+)/g)].map((match) => match[1]);
    expect(multiples.length).toBeGreaterThan(50);
    // The type size, set once on a screen's root and once on the controls bar's.
    expect(new Set(multiples.filter((value) => !/^-?\d+$/.test(value)))).toEqual(new Set(['12.5']));
  });

  it('has one type size: hierarchy is caps, ink and position', () => {
    // THE BATTLE ARENA's cup and rentals are the boutique's Big and Bold look,
    // Champion Red (Olly's pick of 26 Nov 2026): the one place the face is drawn
    // big, and then only at a whole multiple of the one size, so its stems stay
    // whole pixels. Every other rule keeps the one size.
    const rules = [...pixelUiRules.matchAll(/([^{}]+)\{([^}]*)\}/g)];
    const sizesWhere = (bold: boolean): string[] =>
      rules
        .filter(([, selector]) => /\.bold-/.test(selector) === bold)
        .flatMap(([, , body]) => [...body.matchAll(/font-size:\s*([^;]+);/g)].map((match) => match[1]));
    expect(new Set(sizesWhere(false))).toEqual(new Set(['calc(var(--u) * 12.5)', 'inherit']));
    for (const size of sizesWhere(true)) {
      expect(['calc(var(--u) * 25)', 'calc(var(--u) * 50)', 'inherit']).toContain(size);
    }
  });

  it('draws square windows: no radius, no soft shadow', () => {
    const radii = [...pixelUiRules.matchAll(/border-radius:\s*([^;]+);/g)].map((match) => match[1]);
    expect(radii.filter((value) => value !== '0')).toEqual([]);
    // A blur radius is the third length of a shadow; every shadow here is a hard edge.
    const shadows = [...pixelUiRules.matchAll(/box-shadow:\s*([^;]+);/g)].map((match) => match[1]);
    expect(shadows.filter((value) => /var\(--shadow\)|\dpx/.test(value))).toEqual([]);
  });

  it('is scoped: no rule reaches a screen that has not opted in', () => {
    // The older rounded screens share class names with the lobby (`confirm-bar`,
    // `loadout-layout`), and a view that has not been redrawn yet must be able to
    // stand beside one that has. `:where()` scopes without adding weight, so the
    // cascade inside the system reads exactly as it is written.
    // Whatever stands directly before an opening brace is a selector list or an
    // at-rule's prelude.
    const selectors = [...pixelUiRules.matchAll(/([^{}]+)\{/g)]
      .map((match) => match[1].trim())
      .filter((prelude) => !prelude.startsWith('@'))
      // Top-level commas only: `:where(h1, h2)` is one selector.
      .flatMap((list) => list.split(/,(?![^()]*\))/))
      .map((selector) => selector.trim());
    expect(selectors.length).toBeGreaterThan(100);
    // The scope may carry a state - `:where(.pixel-ui[data-room='narrow'])` is
    // how the one rule that needs to know how much room the screen has asks -
    // but it is still the screen's own class that it hangs from.
    expect(selectors.filter((selector) => !/^(:where\(\.pixel-ui(\[[^\]]*\])?\)|\.pixel-ui|\.menu-overlay\.pixel-ui)[ .:]/.test(`${selector} `))).toEqual([]);
  });

  it('ranks a heading above its own body: the face has no bold cut and one size', () => {
    // Weight and size are both off the table (`strong` is 400, one font-size),
    // so a heading is told from the sentences under it by inversion and ink.
    // Plain ink over a `--paper-sunk` hairline is what the captain read as a
    // wall of equal text, and it must not come back. The strip is the rim's
    // shade, a step lighter than the title bar's navy, so the two ranks differ.
    const heading = /:where\(\.pixel-ui\) \.px-heading \{([^}]*)\}/.exec(pixelUiRules)?.[1] ?? '';
    expect(heading).toMatch(/background:\s*var\(--heading\);/);
    expect(heading).toMatch(/color:\s*var\(--bar-text\);/);
    expect(heading).not.toMatch(/--paper-sunk/);
    // A note is whole or it is not drawn: the strip wraps a note that does not
    // fit onto a line it clips away, and never shrinks or clips the note itself.
    expect(heading).toMatch(/flex-wrap:\s*wrap;/);
    expect(heading).toMatch(/overflow:\s*hidden;/);
    const note = /:where\(\.pixel-ui\) \.px-heading small \{([^}]*)\}/.exec(pixelUiRules)?.[1] ?? '';
    expect(note).toMatch(/flex:\s*0 0 auto;/);
    expect(note).not.toMatch(/overflow/);
    const subheading = /:where\(\.pixel-ui\) \.px-subheading \{([^}]*)\}/.exec(pixelUiRules)?.[1] ?? '';
    // Never `--ink-soft`: that is de-emphasis, and a heading is not that.
    expect(subheading).toMatch(/color:\s*var\(--ink\);/);
    // More room above than below, so it binds to what follows.
    const [, above, below] = /margin:\s*calc\(var\(--u\) \* (\d+)\) 0 (var\(--u\)|calc\(var\(--u\) \* (\d+)\));/.exec(subheading) ?? [];
    expect(Number(above)).toBeGreaterThan(Number(below === 'var(--u)' ? 1 : below));
  });

  it('never rules a divider in an ink that cannot be seen on cream', () => {
    // `--paper-sunk` on `--paper` is a twelve per cent step: it reads as a fill
    // (the in-list band is one) and never as a line.
    const shadows = [...pixelUiRules.matchAll(/box-shadow:\s*([^;]+);/g)].map((match) => match[1]);
    expect(shadows.filter((value) => value.includes('--paper-sunk'))).toEqual([]);
  });

  it('lets no child resize the screen it is drawn on', () => {
    // A grid's `auto` column takes its floor from the widest child's
    // min-content, and the title bar's back label and aside are both `nowrap`:
    // at the smallest stage the lobby pushed the whole screen past the canvas
    // and clipped its own count off the right edge.
    const screen = /:where\(\.pixel-ui\) \.px-screen \{([^}]*)\}/.exec(pixelUiRules)?.[1] ?? '';
    expect(screen).toMatch(/grid-template-columns:\s*minmax\(0, 1fr\);/);
    const aside = /:where\(\.pixel-ui\) \.px-title-aside \{([^}]*)\}/.exec(pixelUiRules)?.[1] ?? '';
    expect(aside).toMatch(/min-width:\s*0;/);
    expect(aside).toMatch(/overflow:\s*hidden;/);
  });

  it('says how much is below the fold of a pane, in words, over a drawn track', () => {
    // "There is more" and "there are fifteen more" are different answers, and
    // only the second tells a player whether what they want is one row down or
    // off the end of a list they cannot see the size of.
    const strip = /:where\(\.pixel-ui\) \.px-scroll\[data-more\]::after \{([^}]*)\}/.exec(pixelUiRules)?.[1] ?? '';
    expect(strip).toMatch(/content:\s*attr\(data-more\);/);
    // A whole line of the one type size, so the count is never half drawn.
    expect(strip).toMatch(/height:\s*var\(--more-cover, calc\(var\(--u\) \* 13\)\);/);
    const track = /::-webkit-scrollbar-track \{([^}]*)\}/.exec(pixelUiRules)?.[1] ?? '';
    expect(track).not.toMatch(/background:\s*transparent;/);
    expect(track).toMatch(/background:\s*var\(--paper-sunk\);/);
  });

  it('gives no scrolling pane a foot of its own, whatever else it is', () => {
    // `.px-scroll` sets `padding-bottom: 0` because a sticky MORE strip sticks
    // to the *content* edge: a pane with bottom padding draws the tops of the
    // next line's letters in the gap under its own cue. The dossier re-added
    // two pixels of it further down the file and had exactly that at 640x480.
    // Bill's shop pane did the same thing again, two pixels that showed a red
    // stub of the next line under his MORE strip. So every class the markup
    // ever puts beside `px-scroll` is held to it, read off the markup rather
    // than listed here, and the `padding` shorthand is read as well as the
    // longhand.
    expect(/:where\(\.pixel-ui\) \.px-scroll \{([^}]*)\}/.exec(pixelUiRules)?.[1] ?? '').toMatch(
      /padding-bottom:\s*0;/,
    );
    const paneClasses = new Set(
      scrollPaneMarkup.flatMap((source) =>
        [...source.matchAll(/(?:class="|className: ')([^"']*\bpx-scroll\b[^"']*)["']/g)].flatMap((match) =>
          match[1].split(/\s+/).filter((name) => name !== '' && name !== 'px-scroll'),
        ),
      ),
    );
    expect([...paneClasses]).toEqual(expect.arrayContaining(['px-list', 'px-detail', 'px-dossier', 'shop-detail']));
    const feet = [...pixelUiRules.matchAll(/([^{}]+)\{([^}]*)\}/g)].flatMap(([, selector, body]) => {
      const subjects = selector.split(',').map((one) => one.trim().split(/\s+/).at(-1) ?? '');
      const pane = [...paneClasses].find((name) =>
        subjects.some((subject) => new RegExp(`\\.${name}(?![\\w-])`).test(subject)),
      );
      return pane && footOf(body) ? [`${selector.trim()} { ${footOf(body)} }`] : [];
    });
    expect(feet).toEqual([]);
  });

  it('never pads a window from a rule the window itself outranks', () => {
    // `.pixel-ui .px-window` sets the padding every window has, two classes
    // deep, and nearly everything else here is scoped through `:where()` and
    // weighs one. So a rule that pads a class the markup always draws as a
    // window - `:where(.pixel-ui[data-room='tight']) .trader-standing` - loses
    // to it and is simply never applied. That one sat dead for a whole release:
    // Bill's standing kept a blank band under its strip at 320x240 and both of
    // his lists lost their only whole row to it. The window classes are read off
    // the markup, every class that stands beside `px-window` or is handed to
    // `pixelWindow` as its `className`.
    const windowClasses = new Set(
      gameSources.flatMap((source) => [
        ...[...source.matchAll(/class="([^"]*\bpx-window\b[^"]*)"/g)].flatMap((match) => match[1].split(/\s+/)),
        ...[...source.matchAll(/pixelWindow\([\s\S]*?className: ['`]([^'`$]*)/g)].flatMap((match) => match[1].split(/\s+/)),
      ].filter((name) => /^[\w-]+$/.test(name) && name !== 'px-window')),
    );
    expect([...windowClasses]).toEqual(expect.arrayContaining(['trader-standing', 'trader-shelf', 'objectives-panel']));
    const dead = [...pixelUiRules.matchAll(/([^{}]+)\{([^}]*)\}/g)].flatMap(([, selectors, body]) => {
      if (!/(?:^|[\s;])padding(?:-top|-right|-bottom|-left)?\s*:/.test(body)) return [];
      return selectors.split(',').map((one) => one.trim()).filter((one) => {
        if (!one.startsWith(':where(')) return false;
        const weighed = one.replace(/:where\((?:[^()]|\([^()]*\))*\)/g, '');
        const weight = (weighed.match(/\.[\w-]+|\[[^\]]*\]|:(?!:)[\w-]+/g) ?? []).length;
        const subject = weighed.trim().split(/\s+/).at(-1) ?? '';
        return weight < 2 && [...windowClasses].some((name) => new RegExp(`\\.${name}(?![\\w-])`).test(subject));
      });
    });
    // One that was already dead when this was written, on a screen that is not
    // Bill's, left for its own change rather than restyled in passing: the
    // one-Pokemon reselect message (`px-window px-empty`). The workshop's
    // "Materials spent" window was the second, and went with Brock's payment
    // screen when the ladder stopped taking Pokemon.
    expect(dead).toEqual([':where(.pixel-ui) .px-empty']);
  });

  it('lets wrapped copy break inside a narrow window instead of widening it', () => {
    expect(pixelUi).toMatch(
      /\.px-wrap\s*\{[^}]*white-space:\s*normal;[^}]*overflow-wrap:\s*break-word;[^}]*\}/,
    );
  });

  it('draws each stat as a row of its own: its name, a bar and its number', () => {
    // Pairs side by side read `Defense7 Sp. Atk 8` when their gaps were too
    // tight; a row each, with the bar between name and number, cannot.
    const stat = /:where\(\.pixel-ui\) \.px-stat \{([^}]*)\}/.exec(pixelUiRules)?.[1] ?? '';
    // The number has what it needs and no less than its column: a way to the next level in the thousands ran out of the card.
    expect(stat).toMatch(/grid-template-columns:\s*calc\(var\(--u\) \* \d+\) minmax\(0, 1fr\) minmax\(calc\(var\(--u\) \* \d+\), auto\);/);
    expect(pixelUiRules).toMatch(/:where\(\.pixel-ui\) \.px-stats \{/);
  });
});

describe('the box strip that leads a list of Pokemon', () => {
  // The strip's lines are centred against each other on one row wherever they
  // fit (`align-items: center` on `.box-bar`), so a line with a foot of its own
  // is a taller box and its chips sit higher than its neighbours'. The naming
  // line carried the padding it had as a row of the list (#127) into the strip,
  // and RENAME and NEW BOX stood a game pixel above PREV, NEXT, SORT and FIND
  // on the Pokemon Center at 1280x800 - and indented three when it wrapped.
  const lineClasses = [
    ...new Set(
      gameSources.flatMap((source) =>
        [...source.matchAll(/class="box-line([^"]*)"/g)].flatMap((match) => match[1].trim().split(/\s+/).filter(Boolean)),
      ),
    ),
  ];

  it('pads no line of its own, so every chip in the strip stands on one line', () => {
    const padded = ['box-line', ...lineClasses].flatMap((name) =>
      [...pixelUiRules.matchAll(new RegExp(`([^{}]*\\.${name}(?![\\w-])[^{}]*)\\{([^}]*)\\}`, 'g'))]
        .filter((match) => /(?:^|[\s;])padding(?:-[a-z]+)?:\s*(?!0;)/.test(match[2]))
        .map((match) => match[1].trim()),
    );
    expect(padded).toEqual([]);
  });
});

describe("the drop-in's facts about a place", () => {
  // Five label-and-value facts laid across the pane in tracks. Pushed to the
  // far end of its track, a value stood a gap from the next fact's label and a
  // whole track from its own: at 1366x657 the strip read "Wild ... Lv 3-7
  // Fights ... 7 · Lv 13 Doors ... 5 held Raids ... none yet Known".
  const rulesFor = (selector: string): string =>
    [...pixelUiRules.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .filter((match) => match[1].split(',').some((part) => part.trim().endsWith(selector)))
      .map((match) => match[2])
      .join(';');

  it('sets each value beside its own label, never at the far end of its track', () => {
    const fact = rulesFor('.dropin-facts > div');
    expect(fact).not.toMatch(/justify-content:\s*space-between/);
    expect(rulesFor('.dropin-facts dd')).not.toMatch(/text-align:\s*right/);
    // The labels are one width, so the values still stand in a column when
    // the facts are stacked one to a line at the smallest stage.
    expect(fact).toMatch(/grid-template-columns:\s*calc\(var\(--u\) \* \d+\) minmax\(0, 1fr\);/);
  });
});

describe('a card on the teaching screen', () => {
  // At 1280x800 a card listed its four moves one a line, which made each card
  // so tall that a party of four showed two cards, a blank band and "2 MORE"
  // over the other two - one of them the Seel the disc was meant for. Short of
  // the room for a band the moves stand two abreast, and a move too long to
  // share half the card keeps a line of its own rather than being clipped.
  const bodiesFor = (room: 'narrow' | 'tight', selector: string): string[] =>
    [...pixelUiRules.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .filter(([, selectors]) =>
        selectors.split(',').some((one) => one.trim() === `:where(.pixel-ui[data-room='${room}']) ${selector}`),
      )
      .map(([, , body]) => body);

  it.each(['narrow', 'tight'] as const)('stands its moves two abreast in %s room', (room) => {
    const list = bodiesFor(room, '.teach-moves').join(';');
    expect(list).toMatch(/display:\s*flex;/);
    expect(list).toMatch(/flex-wrap:\s*wrap;/);
    const move = bodiesFor(room, '.teach-moves > li').join(';');
    const basis = Number(/flex:\s*1 0 (\d+)%;/.exec(move)?.[1]);
    expect(basis).toBeGreaterThan(25);
    expect(basis).toBeLessThan(50);
    expect(move).toMatch(/min-width:\s*max-content;/);
  });
});

describe('a row of wrapped copy', () => {
  // A pane's fold may fall between such a row's lines (`rowPieces`), so its icon
  // stands beside the first line rather than centred down all of them, where
  // the result screen's contract lost it to the MORE strip.
  it('keeps its icon beside its first line', () => {
    const body = [...pixelUiRules.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .filter(([, selectors]) =>
        selectors.split(',').some((one) => one.trim() === ':where(.pixel-ui) .px-row.has-icon:has(.px-wrap) > .item-icon'),
      )
      .map(([, , rule]) => rule)
      .join(';');
    expect(body).toMatch(/align-self:\s*start;/);
  });

  // RAID LOST at 1280x720 ran its sentences on to "Potions." alone under a
  // full line (the first session's look, 9 Dec 2026).
  it("evens out a raid result's sentences over their lines", () => {
    const body = [...pixelUiRules.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .filter(([, selectors]) => selectors.split(',').some((one) => one.trim() === ':where(.pixel-ui) .extraction-verdict > .px-wrap'))
      .map(([, , rule]) => rule)
      .join(';');
    expect(body).toMatch(/text-wrap:\s*balance;/);
  });
});

describe('the defeat line-up', () => {
  // The line-up in front of a lost raid's report is not a pixel-ui screen, but
  // it is set in the same face, and the face has two limits that hold anywhere
  // it is drawn: there is no bold cut, so a weight above 400 is the browser
  // smearing the letters sideways, and below twelve pixels `W` reads `V`.
  const block = stylesheet
    .slice(stylesheet.indexOf('.defeat-stage {'), stylesheet.indexOf('@media (prefers-reduced-motion: reduce)'))
    .replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = (selector: string): string =>
    new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`).exec(block)?.[1] ?? '';
  const declared = (body: string, property: string): string | undefined =>
    new RegExp(`(?:^|[\\s;])${property}:\\s*([^;]+);`).exec(body)?.[1]?.trim();

  it('never asks the face for a bold it does not have', () => {
    const weights = [...block.matchAll(/font-weight:\s*([^;]+);/g)].map((match) => match[1].trim());
    expect(weights.filter((weight) => weight !== '400')).toEqual([]);
    // A plate's name is a `<b>`, which the browser draws bold unless told not to.
    expect(declared(rule('.defeat-plate b'), 'font-weight')).toBe('400');
  });

  it('writes a plate at one readable size: the level, the count and the verdict as large as the name', () => {
    // Orange Kid's own grid is 12.5 pixels: at that size a stem is one pixel.
    expect(declared(rule('.defeat-plate'), 'font-size')).toBe('12.5px');
    for (const selector of ['.defeat-meta', '.defeat-tag', '.defeat-plate b']) {
      expect({ selector, size: declared(rule(selector), 'font-size') }).toEqual({ selector, size: undefined });
    }
    // The level and the count are a `<small>`, which the browser draws a size
    // down unless told to keep its parent's.
    expect(declared(rule('.defeat-meta small'), 'font-size')).toBe('inherit');
  });

  /**
   * The player is the first column of the line-up, and slumped at full size
   * they lay half out of it - with a full line-up, half off the screen
   * (playtest 47). This lays the drawn figure out frame by frame, as the
   * stepped animation shows it, at real window sizes, and holds it inside its
   * own column: never past the column's left edge, which is the line-up's, and
   * never further right than the gap to the next column.
   */
  it('lays the fallen player inside their own column at every window size', () => {
    const keyframes = /@keyframes defeat-slump \{([\s\S]*?)\n\}/.exec(block)?.[1] ?? '';
    const tall = String.raw`calc\(var\(--defeat-tall\) \* (-?[\d.]+)\)`;
    const frame = new RegExp(
      String.raw`(\d+)% \{\s*transform: translate\((?:${tall}|0), (?:${tall}|0)\) rotate\((-?[\d.]+)deg\) scale\(([\d.]+)\);`,
      'g',
    );
    const frames = [...keyframes.matchAll(frame)].map((match) => ({
      at: Number(match[1]) / 100,
      x: Number(match[2] ?? 0),
      degrees: Number(match[4]),
      scale: Number(match[5]),
    }));
    // Every frame says the same functions, so the browser interpolates each
    // number rather than a matrix, and this can do the same.
    expect(frames.map((one) => one.at)).toEqual([0, 0.55, 1]);
    const steps = Number(/defeat-slump \d+ms steps\((\d+)\)/.exec(block)?.[1]);
    const shown = Array.from({ length: steps + 1 }, (_, index) => index / steps).map((at) => {
      const next = frames.findIndex((one) => one.at >= at);
      const from = frames[Math.max(0, next - 1)];
      const to = frames[next];
      const part = to.at === from.at ? 1 : (at - from.at) / (to.at - from.at);
      const mix = (key: 'x' | 'degrees' | 'scale') => from[key] + (to[key] - from[key]) * part;
      return { x: mix('x'), degrees: mix('degrees'), scale: mix('scale') };
    });
    const clampTo = (low: number, value: number, high: number) => Math.min(high, Math.max(low, value));
    for (const [width, height] of [[640, 480], [800, 600], [1024, 768], [1280, 800], [1366, 768], [1920, 1080], [2560, 1440]]) {
      // `.defeat-figure`'s column, and the trainer's `--defeat-tall`.
      const column = clampTo(72, width * 0.105, 116);
      const figure = clampTo(126, height * 0.23, 182);
      // `.defeat-cast`'s gap, which is empty ground between two columns.
      const gap = clampTo(4, width * 0.014, 16);
      for (const { x, degrees, scale } of shown) {
        // The drawn figure, from the middle of its feet: 12 of 22 rows wide.
        const half = (figure * 12) / 22 / 2;
        const radians = (degrees * Math.PI) / 180;
        const across = [
          [-half, 0],
          [half, 0],
          [-half, -figure],
          [half, -figure],
        ].map(([px, py]) => (px * Math.cos(radians) - py * Math.sin(radians)) * scale + x * figure);
        expect({ width, height, degrees, left: Math.min(...across) >= -column / 2 }).toEqual({
          width,
          height,
          degrees,
          left: true,
        });
        expect({ width, height, degrees, right: Math.max(...across) <= column / 2 + gap }).toEqual({
          width,
          height,
          degrees,
          right: true,
        });
      }
    }
  });

  it('fits a full line-up in the window rather than scrolling it sideways (playtest 42)', () => {
    // Nine figures (you, six Pokemon, two kinds of ball) at their roomy widths
    // are wider than a 1280 window: every column has to be able to give way,
    // and nothing inside one may hold it open at a fixed width.
    expect(declared(rule('.defeat-stage'), 'grid-template-columns')).toBe('minmax(0, 1fr)');
    expect(declared(rule('.defeat-figure'), 'min-width')).toBe('0');
    expect(declared(rule('.defeat-figure'), 'flex')).toBe('0 1 auto');
    expect(declared(rule('.defeat-cast'), 'width')).toBe('100%');
    expect(declared(rule('.defeat-item-glyph'), 'width')).toMatch(/^min\(.*100%\)$/);
    expect(declared(rule('.defeat-trainer'), 'width')).toMatch(/^min\(100%,/);
    // A margin either side keeps the end figures off the window's edge.
    expect(declared(rule('.defeat-cast'), 'padding-inline')).toBeDefined();
  });

  it('keeps a ten-letter name whole in a full line-up on a 900-pixel window (playtest 42)', () => {
    // Measured in the browser: at 900x600 nine columns came out 67 pixels
    // wide, a plate's inside 61, and CHARMANDER is 62 - so it broke as
    // CHARMANDE / R. A crowded line-up (seven figures or more after you)
    // closes the gaps, stops widening the last stand and lets a supply's
    // column give way first; it came out 83 at 900 and 71 at 800.
    const crowded = '.defeat-cast:has(> .defeat-figure:nth-child(7))';
    const roomyGap = declared(rule('.defeat-cast'), 'gap') ?? '';
    const crowdedGap = declared(rule(crowded), 'gap') ?? '';
    const middle = (value: string) => Number(/,\s*([\d.]+)cqw/.exec(value)?.[1]);
    expect(middle(crowdedGap)).toBeLessThan(middle(roomyGap));
    expect(declared(rule(`${crowded} .defeat-figure.is-last-stand`), 'width')).toBe(
      declared(rule('.defeat-figure'), 'width'),
    );
    const supply = rule(`${crowded} .defeat-figure[data-kind='item']`);
    expect(Number(declared(supply, 'flex-shrink'))).toBeGreaterThan(1);
    expect(declared(rule('.defeat-meta'), 'white-space')).toBe('nowrap');
  });

  it("gives way no further than a name in a full line-up, so POKÉDOLLARS stays whole at 800x600", () => {
    // Measured in the browser: at 800x600 a supply's column gave way to 59
    // pixels and printed POKÉDOLLARS - 62 pixels of one word - as POKÉDOLLAR / S.
    // On a stage wider than the narrow rows, a full line-up's columns stop at
    // their longest word, which only breaks between words, and a supply's at
    // its count and verdict on one line.
    const wide = /@container \(width > 600px\) \{([\s\S]*?)\n\}/.exec(stylesheet.replace(/\/\*[\s\S]*?\*\//g, ''))?.[1] ?? '';
    const within = (selector: string): string =>
      [...wide.matchAll(/([^{}]+)\{([^}]*)\}/g)].find(([, selectors]) => selectors.split(',').some((one) => one.trim() === selector))?.[2] ?? '';
    const crowded = '.defeat-cast:has(> .defeat-figure:nth-child(7))';
    expect(within(`${crowded} .defeat-figure`)).toContain('min-width: min-content;');
    expect(within(`${crowded} .defeat-figure[data-kind='item']`)).toContain('min-width: min-content;');
    expect(within(`${crowded} .defeat-plate`)).toContain('overflow-wrap: normal;');
    expect(within(`${crowded} .defeat-plate`)).toContain('word-break: keep-all;');
    expect(within(`${crowded} .defeat-figure[data-kind='item'] .defeat-meta`)).toContain('flex-wrap: nowrap;');
  });
});

describe('the ghost of a carried piece', () => {
  // Playtest 40: carried over a seat another piece already holds, the ghost was
  // marked "will not fit" and nothing red showed. A block is positioned (its
  // stack count is pinned to its corner), and a positioned box paints over every
  // box that is not, whatever the order of the markup - so the ghost was drawn
  // under the very block it collides with, the one place "no" is ever needed.
  const bodyOf = (selector: string): string =>
    [...pixelUiRules.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .filter(([, selectors]) => selectors.split(',').some((one) => one.trim() === selector))
      .map(([, , rule]) => rule)
      .join(';');
  const declared = (body: string, property: string): string | undefined =>
    new RegExp(`(?:^|[\\s;])${property}:\\s*([^;]+);`).exec(body)?.[1]?.trim();

  it('is drawn over the blocks it lands on, not under them', () => {
    expect(declared(bodyOf(':where(.pixel-ui) .px-grid-block'), 'position')).toBe('relative');
    const ghost = bodyOf(':where(.pixel-ui) .px-grid-ghost');
    expect(declared(ghost, 'position')).toMatch(/^(relative|absolute)$/);
    expect(Number(declared(ghost, 'z-index'))).toBeGreaterThan(0);
  });

  it('says "will not fit" with a heavier edge as well as a red one, so it is not colour alone', () => {
    const good = declared(bodyOf(':where(.pixel-ui) .px-grid-ghost'), 'box-shadow') ?? '';
    const bad = declared(bodyOf(':where(.pixel-ui) .px-grid-ghost.is-bad'), 'box-shadow') ?? '';
    expect(good).toMatch(/var\(--u\) var\(--ink\)/);
    expect(bad).toMatch(/calc\(var\(--u\) \* 2\) var\(--red\)/);
  });
});

describe('the map maker check marks', () => {
  // Playtest 40 #6: a check still waiting and a check that failed were both a
  // plain 5x5 square, grey or red - the same square to anybody who cannot tell
  // those two apart. Each state is its own drawn shape now, as passed is a tick.
  const bodyOf = (selector: string): string =>
    [...pixelUiRules.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .filter(([, selectors]) => selectors.split(',').some((one) => one.trim() === selector))
      .map(([, , rule]) => rule)
      .join(';');
  const maskOf = (state: string): string | undefined =>
    /(?:^|[\s;])mask:\s*([^;]+);/.exec(bodyOf(state === '' ? ':where(.pixel-ui) .maker-check-mark' : `:where(.pixel-ui) .maker-check${state} .maker-check-mark`))?.[1]?.trim();

  it('draws passed, waiting and failed as three different shapes, not one square in two colours', () => {
    const passed = maskOf('') ?? '';
    const waiting = maskOf('.is-waiting') ?? '';
    const failed = maskOf('.is-failed') ?? '';
    for (const mask of [passed, waiting, failed]) {
      expect(mask).toMatch(/^var\(--px-[a-z-]+\)/);
    }
    expect(new Set([passed, waiting, failed].map((mask) => /var\((--px-[a-z-]+)\)/.exec(mask)?.[1])).size).toBe(3);
  });

  it('declares every shape it draws', () => {
    for (const state of ['', '.is-waiting', '.is-failed']) {
      const name = /var\((--px-[a-z-]+)\)/.exec(maskOf(state) ?? '')?.[1];
      expect(stylesheet).toMatch(new RegExp(`${name}: url\\("data:image/svg\\+xml`));
    }
  });
});

describe('the map maker chosen tool, brush, place and zoom', () => {
  // Playtest 40 #8: which tool, brush, place and zoom were chosen was a pale
  // teal wash and nothing else, the same as cream to an eye that sees no
  // colour, and once the cursor left for the map nothing else said it. Each
  // chosen one carries the drawn tick; one not chosen keeps the tick's room
  // and draws nothing in it, so choosing never moves a button along its row.
  const bodyOf = (selector: string): string =>
    [...pixelUiRules.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .filter(([, selectors]) => selectors.split(',').some((one) => one.trim() === selector))
      .map(([, , rule]) => rule)
      .join(';');

  it.each(['.maker-tool', '.maker-area', '.maker-zoom', '.maker-choice'])(
    'draws a tick on a chosen %s and none on one not chosen',
    (control) => {
      const every = bodyOf(`:where(.pixel-ui) ${control}[aria-pressed]::after`);
      expect(every).toMatch(/content:\s*''/);
      expect(every).toMatch(/mask:\s*var\(--px-tick\)/);
      expect(every).toMatch(/background:\s*transparent/);
      expect(bodyOf(`:where(.pixel-ui) ${control}[aria-pressed='true']::after`)).toMatch(
        /background:\s*currentColor/,
      );
    },
  );
});

describe("the map maker's zoom buttons", () => {
  // In a window under about 1100 pixels wide the map's window is narrower than
  // its row of zoom buttons, and OVERVIEW ran out of it over the checks beside
  // it. The row wraps instead, and keeps to its own window.
  it('wrap onto a second row rather than run out of the map window', () => {
    const body = [...pixelUiRules.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .filter(([, selectors]) => selectors.trim() === ':where(.pixel-ui) .maker-zooms')
      .map(([, , rule]) => rule)
      .join(';');
    expect(body).toMatch(/display:\s*flex/);
    expect(body).toMatch(/flex-wrap:\s*wrap/);
  });
});

describe('a type tag', () => {
  /** WCAG 2.x relative luminance of a `#rrggbb` colour. */
  function luminance(hex: string): number {
    const [r, g, b] = [1, 3, 5].map((at) => {
      const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function contrast(a: string, b: string): number {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
  }
  const chip = /:where\(\.pixel-ui\) \.px-type \{([^}]*)\}/.exec(stylesheet)?.[1] ?? '';
  const token = (name: string): string => new RegExp(`--${name}:\\s*(#[0-9a-f]{6});`, 'i').exec(stylesheet)?.[1] ?? '';
  const fills = [...stylesheet.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter(([, selectors]) => /\.px-type-[a-z]+/.test(selectors))
    .map(([, selectors, rule]) => ({
      selectors: selectors.trim(),
      fill: /--type:\s*(#[0-9a-f]{6})/i.exec(rule)?.[1],
    }))
    .filter((entry): entry is { selectors: string; fill: string } => entry.fill !== undefined);

  it('is an ink chip lettered in white, its colour a square beside the word', () => {
    expect(chip).toMatch(/background:\s*var\(--ink-2\);/);
    // White itself, not the paper: on the wood floor the paper is a board, and
    // a chip's letters are white whatever it stands on.
    expect(chip).toMatch(/color:\s*#ffffff;/);
    expect(fills.length).toBeGreaterThanOrEqual(8);
  });

  it('can be read by everybody: white on the chip holds WCAG AA, 4.5 to 1 (playtest 40)', () => {
    expect(contrast('#ffffff', token('ink-2'))).toBeGreaterThanOrEqual(4.5);
  });

  it('tells every one of the seventeen types apart by its own fill', async () => {
    const { PokemonType } = await import('./game/pokemon/PokemonType');
    const fillOf = (type: string): string | undefined =>
      fills.find(({ selectors }) =>
        selectors.split(',').some((selector) => selector.trim().endsWith(`.px-type-${type.toLowerCase()}`)),
      )?.fill;
    const types = Object.values(PokemonType);
    expect(types.filter((type) => fillOf(type) === undefined)).toEqual([]);
    const shared = types.filter(
      (type, index) => types.findIndex((other) => fillOf(other)?.toLowerCase() === fillOf(type)?.toLowerCase()) !== index,
    );
    expect(shared).toEqual([]);
  });
});

describe("the map maker's passed-check tick", () => {
  // Teal on cream was 1.46 to 1, so a passed check and a waiting one read as
  // the same faint square (playtest 39 D1). A mark that means something has to
  // hold 3 to 1 against the cream it stands on.
  function luminance(hex: string): number {
    const [r, g, b] = [1, 3, 5].map((at) => {
      const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const colourOf = (value: string): string => {
    const name = /var\((--[a-z-]+)\)/.exec(value)?.[1];
    if (!name) return value;
    return new RegExp(`${name}:\\s*(#[0-9a-f]{6});`, 'i').exec(stylesheet)?.[1] ?? '';
  };

  it('stands out from the cream it is drawn on, at 3 to 1 or better', () => {
    const rule = [...stylesheet.matchAll(/([^{}]+)\{([^}]*)\}/g)].find(
      ([, selectors]) => selectors.trim() === ':where(.pixel-ui) .maker-check-mark',
    )?.[2];
    const mark = colourOf(/background:\s*([^;]+);/.exec(rule ?? '')?.[1]?.trim() ?? '');
    const cream = colourOf('var(--paper)');
    expect(mark).toMatch(/^#[0-9a-f]{6}$/i);
    const [light, dark] = [luminance(mark), luminance(cream)].sort((x, y) => y - x);
    expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(3);
  });
});

describe('a refused button', () => {
  // The gyms playtest of 14 Nov 2026: with the whole team fainted the rim's
  // JUMP IN took the cursor lit teal, because `.is-primary:focus` outranked the
  // dim fill a refused button is given, and pressed nothing.
  it('stays dim with the cursor on it, whatever kind of button it is', () => {
    const focusedKinds = [...stylesheet.matchAll(/\.pixel-ui \.px-button((?:\.[\w-]+)*):focus\s*\{([^}]*)\}/g)]
      .filter(([, , body]) => body.includes('--fill'))
      .map(([, kind]) => kind);
    expect(focusedKinds).toContain('.is-primary');
    for (const kind of focusedKinds) {
      const refused = new RegExp(
        `\\.pixel-ui \\.px-button${kind.replace(/\./g, '\\.')}\\[aria-disabled='true'\\]:focus[^{]*\\{[^}]*--fill: var\\(--paper-sunk\\)`,
      );
      expect(stylesheet, `a refused ${kind || 'plain'} button with the cursor on it`).toMatch(refused);
    }
  });
});

/**
 * THE HARBOUR BOUTIQUE and the wardrobe went onto the wood floor on 27 Nov
 * 2026 (`docs/screens/wood-floor/`), and three things that were only right on
 * paper went with them.
 */
describe('the boutique on the wood floor', () => {
  const plain = stylesheet.replace(/\/\*[\s\S]*?\*\//g, '');
  const body = (selector: string): string => {
    const found = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, selectors]) => selectors.trim() === selector);
    if (!found) throw new Error(`no rule for ${selector}`);
    return found[2];
  };

  it('is made on it', async () => {
    const scene = await readFile(new URL('./game/scenes/BoutiqueScene.ts', import.meta.url), 'utf8');
    expect(scene).toContain("'boutique-screen pixel-ui wood-floor'");
  });

  it("puts SETTINGS' keys column away with its keys on the touch pad, so each name stands by the cursor", () => {
    // Kept, the empty column stood every name in the middle of its row on a phone (the phone hunt, 7 Dec 2026).
    expect(body(':where(.pixel-ui) .cs-settings:has(.cs-cap[data-touch-gone]) .cs-setting-keys')).toContain('display: none;');
    expect(body(':where(.pixel-ui) .cs-setting-keys')).toContain('width: calc(var(--u) * 52);');
  });

  it("shows the pager's letters to a keyboard and its arrows to a thumb", () => {
    expect(body(':where(.pixel-ui) .bq-step-arrow')).toContain('display: none;');
    expect(body(':where(.pixel-ui) .bq-step-key[data-touch-gone] + .bq-step-arrow')).toContain('display: inline;');
  });

  it('keeps a carried thing\'s card to three lines, CARRYING over its name and one line of what it does', () => {
    expect(body('.pixel-ui .things-hand-words:has(.things-carrying) > small')).toContain('-webkit-line-clamp: 1;');
  });

  it("draws a key's cap and a slot's head in what no floor remaps", () => {
    // `--ink` and `--paper` are white and wood on that floor: a cap lettered in them was brown on brown.
    expect(body(':where(.pixel-ui) .px-keycap')).toMatch(/background: var\(--plate-ink\);\s*color: var\(--plate\);/);
    expect(body(':where(.pixel-ui) .bq-slot-head')).toMatch(/background: var\(--bar\);\s*color: var\(--bar-text\);/);
  });

  it('letters a lit card, a worn honour and a HAVE tag in the ink of the plate they are', () => {
    expect(body('.pixel-ui.wood-floor .px-body .boutique-card:is(:focus, .is-honour)')).toContain('--ink: var(--raised-ink);');
    expect(body('.pixel-ui.wood-floor .px-body .bq-take.is-enough .bq-have')).toContain('color: var(--raised-ink);');
  });

  it('gives the shelves their pager a row of its own in every room', () => {
    // A tight room gave the window two rows for three things, and the cards were drawn over the pager.
    expect(body(':where(.pixel-ui) .boutique-panes > .boutique-shelves-window')).toContain('grid-template-rows: auto auto minmax(0, 1fr);');
    expect(plain).not.toMatch(/data-room='tight'\]\) \.boutique-panes > \.boutique-shelves-window/);
  });
});

/**
 * The cabinets' and the promenade games' screens went onto the wood floor with
 * their line-ups on 27 Nov 2026 (`ui/pickerLineUp.ts`).
 */
describe("the games' screens on the wood floor", () => {
  it.each(['BerryPickingScene', 'FieldCourseScene', 'OutdoorGameScene'])('%s is made on it', async (scene) => {
    expect(await readFile(new URL(`./game/scenes/${scene}.ts`, import.meta.url), 'utf8')).toContain("'game-corner-screen pixel-ui wood-floor'");
  });

  it('has no line-up in a small room, where the window is the list it was', () => {
    // 800x600: a line-up left the list no row at all.
    const plain = stylesheet.replace(/\/\*[\s\S]*?\*\//g, '');
    const body = (selector: string): string => {
      const found = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, selectors]) => selectors.trim() === selector);
      if (!found) throw new Error(`no rule for ${selector}`);
      return found[2];
    };
    const small = ".pixel-ui:is([data-room='tight'], [data-short])";
    expect(body(`${small} .game-corner-layout .lineup-places`)).toContain('display: none;');
    expect(body(`${small} .game-corner-layout > .px-window.has-lineup`)).toContain('grid-template-rows: auto minmax(0, 1fr);');
    // And everywhere, a row keeps its two lines under its icon.
    expect(body(':where(.pixel-ui) .game-corner-layout .px-row.has-icon > .px-mon-icon')).toMatch(/margin: calc\(var\(--u\) \* -4\) 0;/);
  });

  it('THE GAME CORNER is on it at its cabinet and not at its prize window, which is drawn as shelves of its own', async () => {
    const scene = await readFile(new URL('./game/scenes/GameCornerScene.ts', import.meta.url), 'utf8');
    expect(scene).toContain("this.overlay.root.classList.toggle('wood-floor', this.mode === 'jump');");
  });
});

/**
 * Bill's Cottage, Brock's Workshop and HELP went onto the wood floor on 27 Nov
 * 2026. Their blocks of ink lettered in white were drawn in `--ink` and
 * `--paper`, which that floor remaps, and came out white lettered in brown.
 */
describe('the shops and HELP on the wood floor', () => {
  const plain = stylesheet.replace(/\/\*[\s\S]*?\*\//g, '');
  const body = (selector: string): string => {
    const found = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, selectors]) => selectors.trim() === selector);
    if (!found) throw new Error(`no rule for ${selector}`);
    return found[2];
  };

  it.each(['.shop-pick .px-count > b', '.shop-head', '.shop-count', '.ws-picture', '.trader-rank'])('draws %s as a strip no floor remaps', (selector) => {
    expect(body(`:where(.pixel-ui) ${selector}`)).toMatch(/background: var\(--bar\);\s*color: var\(--bar-text\);/);
  });

  it("draws a key's cap as ink lettered in white, and the key on a green button as white lettered in ink", () => {
    expect(body(':where(.pixel-ui) .cs-cap')).toMatch(/background: var\(--plate-ink\);\s*color: var\(--plate\);/);
    expect(body(':where(.pixel-ui) .shop-key')).toMatch(/background: var\(--plate\);\s*color: var\(--plate-ink\);/);
  });

  it('letters gold in ink: a price and a gold head strip', () => {
    expect(body(':where(.pixel-ui) .price-tag')).toContain('color: var(--plate-ink);');
    expect(body(':where(.pixel-ui) .shop-head.is-gold')).toContain('color: var(--plate-ink);');
  });

  it('letters whatever is lit or washed on that floor in the ink of the plate it is', () => {
    expect(body('.pixel-ui.wood-floor .px-body :is(.trader-card, .workshop-card):is(:focus, .is-secured)')).toContain('--ink: var(--raised-ink);');
    expect(body('.pixel-ui.wood-floor .px-body :is(.part-tag, .workshop-cost):not(.is-short)')).toContain('color: var(--raised-ink);');
    expect(body('.pixel-ui.wood-floor .px-body .px-arming')).toContain('--ink: var(--raised-ink);');
    expect(body('.pixel-ui.wood-floor .px-body .px-arming .px-warning')).toContain('color: var(--wash-red-ink);');
  });

  // With no parts brought home Bill has no shelf for parts, and the shelf for
  // money stood two cards tall over a black void the rest of its column (the
  // first session's look, 9 Dec 2026).
  it("stands Bill's shelf for money the whole height of its column when it is the only shelf", () => {
    expect(body('.pixel-ui .trader-goods > .trader-shelf:only-child')).toMatch(/grid-row: 1 \/ -1;\s*align-self: stretch;/);
    expect(body('.pixel-ui .trader-goods > .trader-table')).toContain('align-self: stretch;');
  });

  // The padlock on a card that waits for another build hung at the card's left
  // edge, a gap away from NEEDS / LOCKER I centred in the rest of the card (the
  // first session's look, 9 Dec 2026).
  it("stands a locked build's padlock beside its words, which are as wide as their widest line", () => {
    expect(body('.pixel-ui .workshop-card .workshop-after-words')).toContain('width: min-content;');
  });

  it('HELP and SETTINGS are both on it, and a switch that is on is lettered in white', async () => {
    // SETTINGS was left on paper at first; drawn in the world's pixel, its one sheet was 16% of the screen.
    const scene = await readFile(new URL('./game/scenes/ControlsScene.ts', import.meta.url), 'utf8');
    expect(scene).toContain("overlay.root.classList.add('wood-floor');");
    expect(body(':where(.pixel-ui) .cs-switch.is-on')).toContain('color: var(--bar-text);');
  });
});

/**
 * The small-window pass of 27 Nov 2026 (`docs/screens/small-window/`): four
 * screens were broken in an 800x600 window, whose body is about 400x210 game
 * pixels. What each gets there is held here, because nothing else in the suite
 * opens a screen at a size.
 */
describe('a small window', () => {
  const plain = stylesheet.replace(/\/\*[\s\S]*?\*\//g, '');
  const body = (selector: string): string => {
    const found = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, selectors]) => selectors.trim() === selector);
    if (!found) throw new Error(`no rule for ${selector}`);
    return found[2];
  };
  const small = ".pixel-ui:is([data-room='tight'], [data-short])";

  it("gives Bill's two shelves half the height each, so the second is never pushed off the screen", () => {
    expect(body(`${small} .trader-goods`)).toContain('grid-template-rows: minmax(0, 1fr) minmax(0, 1fr);');
    expect(body(`${small} .trader-standing > .room-pic`)).toContain('display: none;');
  });

  it("stands Brock's builds in one row, without their pictures", () => {
    expect(body(`${small} .workshop-skyline`)).toContain('grid-auto-flow: column;');
    expect(body(`${small} .workshop-skyline .workshop-stage`)).toContain('display: none;');
  });

  it("never makes a build's card narrower than its words, nor breaks a count across lines (the phone hunt, 6 Dec 2026)", () => {
    // Shared out evenly, HEALING II stood over its card's edge at 360x740, and "0 of 4" read "0 of" over a lone "4".
    expect(body(`${small} .workshop-skyline`)).toContain('grid-auto-columns: minmax(min-content, 1fr);');
    // Every window's rule for the row, the last of them being what stands.
    const everyWindow = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selectors]) => selectors.trim() === ':where(.pixel-ui) .workshop-skyline');
    expect(everyWindow.at(-1)?.[2]).toContain('grid-auto-columns: minmax(min-content, 1fr);');
    expect(everyWindow.map(([, , rule]) => rule).join('')).not.toContain('minmax(0, 1fr)');
    expect(body(':where(.pixel-ui) .workshop-cost small')).toContain('white-space: nowrap;');
  });

  it("gives the chest its eight squares across: the locker stands beside the team, over the pack", () => {
    // The chest does not scroll sideways, so what was past its third square could not be seen at all.
    // A wider window takes the same arrangement wherever its chest would be cut (1920x1080: `chestIsSqueezed`).
    const areas = body(".pixel-ui.things-menu:is([data-room='tight'], [data-chest-squeezed]) .things-layout").replace(/\s+/g, ' ');
    expect(areas).toContain("grid-template-areas: 'team team locker' 'stash pack pack' 'hand hand hand';");
  });

  it("stands ROOM FOR A FIND beside the locker's squares in a small window", () => {
    const tight = ".pixel-ui.things-menu:is([data-room='tight'], [data-chest-squeezed])";
    expect(body(`${tight} .things-locker-body`)).toContain('grid-template-columns: auto minmax(0, 1fr);');
  });

  it('keeps every card of HELP whole inside its pane, which scrolls', () => {
    expect(body(':where(.pixel-ui) .cs-help')).toContain('grid-auto-rows: max-content;');
    expect(body(':where(.pixel-ui) .cs-help-layout')).toContain('grid-template-rows: minmax(0, 1fr);');
  });

  // The second pass, the same day: the Day-Care, the Trader and THE CHEST's POKéMON.
  it("gives the Day-Care's and the Trader's list the height it asks for, and the stage the rest", () => {
    // A stage that kept 150 left the tiles standing out of their pane, over the help line.
    expect(body(`${small} :is(.dc-layout, .tr-layout)`)).toContain('grid-template-rows: minmax(0, 1fr) auto;');
    expect(body(':where(.pixel-ui) .dc-layout')).toContain('grid-template-rows: minmax(calc(var(--u) * 150), 1fr) auto;');
  });

  it('gives that list room for its bar and one row of tiles, in any window', () => {
    // 18 and 58: at 62 a list of one row scrolled for nothing, and the MORE strip pushed the row under the cursor out of the top.
    for (const who of ['dc', 'tr']) expect(body(`:where(.pixel-ui) .${who}-who .px-mon-tiles`)).toContain('max-height: calc(var(--u) * 76);');
    // Tall enough for that row; wide enough for CHARMANDER, 59.7 (the veteran hunt, 2 Dec 2026).
    expect(body('.pixel-ui .px-mon-tile:is(.team-box-tile, .dc-tile, .is-named)')).toMatch(/width: calc\(var\(--u\) \* 62\);\s*height: calc\(var\(--u\) \* 58\);/);
  });

  it("stands who the Trader shows at the art's own size, and NEW IN THE POKéDEX on top of its plate", () => {
    expect(body(`${small} .tr-stand .px-portrait img`)).toContain('transform: scale(var(--zoom, 2));');
    expect(body(`${small} .tr-stand .tr-new`)).toContain('bottom: calc(100% + var(--u));');
  });

  it("draws THE CHEST's Pokémon three across, the garden under them, and the card as tall as the next raid and the grid", () => {
    const areas = body(`${small} .chest-mons-layout`).replace(/\s+/g, ' ');
    expect(areas).toContain("grid-template-areas: 'team card' 'mons card' 'garden give';");
    expect(body(`${small} .chest-mon-grid`)).toContain('grid-template-columns: repeat(3, calc(var(--u) * 65));');
  });

  // The third pass: YOUR TEAM and the hall's bench.
  it('stands YOUR TEAM beside its list, not over it: the team down the left, the card over the chest on the right', () => {
    const areas = body(`${small} .team-layout`).replace(/\s+/g, ' ');
    expect(areas).toContain("grid-template-areas: 'line cards' 'line boxes';");
    expect(body(`${small} .team-layout > .team-stage`)).toContain('display: contents;');
    // Three abreast at the art's own size want 200: the card's column is its own 176.
    expect(body(`${small} .team-layout`)).toContain('grid-template-columns: minmax(0, 1fr) calc(var(--u) * 176);');
  });

  it('stands every one of the team in its own cell, as `ui/teamStage.ts` lays them, on a platform cut to it', () => {
    // No row lifted back with its plate hidden: that was four drawing two plates (bug B4).
    expect(plain).not.toContain('.team-stand.is-back');
    expect(body(':where(.pixel-ui) .team-line')).toContain('display: grid;');
    // The field stops at the card's side, so the card covers nobody.
    expect(body(':where(.pixel-ui) .team-line')).toContain('right: calc(var(--u) * 184);');
    // The platform is its two ends, as wide as the cell lets it be.
    expect(body(':where(.pixel-ui) .team-mound')).toContain('width: calc(var(--team-art) * var(--team-platform));');
    expect(body(':where(.pixel-ui) .team-mound::after')).toContain('background-position: right top;');
    // The sprite is drawn at the plan's whole-number zoom, centred on its platform.
    expect(body('.pixel-ui .team-stand .px-portrait img')).toContain('transform: scale(var(--team-zoom));');
    expect(body('.pixel-ui .team-stand .px-portrait')).toContain('left: calc(50% - var(--team-art) * 32);');
    // Pointing at one lights its plate, never a frame round its cell.
    expect(body(':where(.pixel-ui) .team-stand:hover:not(:focus)')).toContain('box-shadow: none;');
  });

  it("gives YOUR TEAM's card two long moves side by side, and a number the room it needs", () => {
    expect(body(':where(.pixel-ui) .team-cards .team-moves')).toContain('grid-template-columns: repeat(2, max-content);');
    // Over the mounds: the last one's ran in over the card's first letters.
    expect(body(':where(.pixel-ui) .team-cards')).toContain('z-index: 3;');
    expect(body(':where(.pixel-ui) .team-card-foot')).toContain('flex-wrap: wrap;');
    expect(body(':where(.pixel-ui) .px-stat')).toContain('minmax(calc(var(--u) * 34), auto);');
  });

  it("keeps on that card what choosing needs: no picture, numbers two abreast, and its keys (the cynic's row 30)", () => {
    // A window as shallow as 1920x1080's closes the card up the same way: its
    // seven rows of numbers stood its keys on its foot (the chest card hunt, 2 Dec 2026).
    const closed = ".pixel-ui:is([data-room='tight'], [data-short], [data-shallow])";
    const gone = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, selectors]) => selectors.includes(`${closed} .chest-card-side > .px-portrait`));
    expect(gone?.[2]).toContain('display: none;');
    expect(gone?.[1]).not.toContain(`${closed} .chest-card-foot`);
    expect(body(`${closed} .chest-card-foot`)).toContain('grid-column: 1 / -1;');
    expect(body(`${closed} .chest-card-figures`)).toContain('display: contents;');
    expect(body(`${closed} .chest-card-side`)).toContain('order: 2;');
    expect(body(`${closed} .chest-card`)).toContain('padding-top: calc(var(--u) * 2);');
    // NEXT LV's fraction has the card's width, or its label broke over two
    // lines at 390x844; HOLDING fills the half beside SPEED it leaves.
    expect(body(`${closed} .chest-card-figures > .px-stat:last-of-type`)).toContain('grid-column: 1 / -1;');
    expect(body(`${closed} .chest-card-body`)).toContain('grid-auto-flow: row dense;');
    // And a card with still more than its window holds gives up its keys rather than standing them past its foot.
    expect(body(':where(.pixel-ui) .chest-card[data-crowded] .chest-card-foot')).toContain('display: none;');
  });
});

/**
 * The last of the white screens went onto the wood floor on 27 Nov 2026:
 * YOUR TEAM, the favours and the knock at a door, the Battle Arena's counter,
 * the feedback panel and the console's games.
 */
describe('the last white screens on the wood floor', () => {
  const plain = stylesheet.replace(/\/\*[\s\S]*?\*\//g, '');
  const body = (selector: string): string => {
    const found = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, selectors]) => selectors.trim() === selector);
    if (!found) throw new Error(`no rule for ${selector}`);
    return found[2];
  };

  it.each([
    ['scenes/TeamScene', 'team-menu pixel-ui wood-floor'],
    ['scenes/DojoCounterScene', 'dojo-counter side-panel is-hugging pixel-ui wood-floor'],
    ['scenes/FeedbackScene', 'feedback-panel side-panel pixel-ui wood-floor'],
    ['scenes/ConsoleScene', 'console-menu pixel-ui wood-floor'],
    ['ui/FavourListOverlay', 'favour-menu side-panel is-hugging pixel-ui wood-floor'],
    ['ui/KnockOverlay', 'knock-menu side-panel is-hugging pixel-ui wood-floor'],
    // The raid's own panels, which the menu audit never opens.
    ['scenes/BagScene', 'bag-menu side-panel is-hugging pixel-ui wood-floor'],
    ['scenes/PartyScene', 'party-menu side-panel pixel-ui wood-floor'],
  ])('%s is made on it', async (file, classes) => {
    expect(await readFile(new URL(`./game/${file}.ts`, import.meta.url), 'utf8')).toContain(`'${classes}'`);
  });

  it("draws the key on a green button as white lettered in ink, at the Day-Care, the Trader and YOUR TEAM", () => {
    for (const selector of ['.pixel-ui .dc-leave .px-keycap', '.pixel-ui .tr-go .px-keycap', ':where(.pixel-ui) .team-key.is-go .px-keycap']) {
      expect(body(selector)).toMatch(/background: var\(--plate\);\s*color: var\(--plate-ink\);/);
    }
  });

  it('letters a lit tile, a chosen one, one in hand, a lit name plate and a field being typed in with the ink of the plate they are', () => {
    // One in hand is YOUR TEAM's swap (#1111), washed red as a chosen one is washed green.
    const tiles = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, selectors]) =>
      selectors.includes('.pixel-ui.wood-floor .px-body .px-mon-tile:is(:focus, .is-selected, .is-in-hand)'),
    );
    expect(tiles?.[1]).toContain('.team-stand:focus .team-plate');
    expect(tiles?.[2]).toContain('--ink: var(--raised-ink);');
    expect(body('.pixel-ui.wood-floor .px-body .px-field:focus')).toContain('--ink: var(--raised-ink);');
    // And a field is one plank: a seam ran through what was typed.
    expect(body('.pixel-ui:is(.wood-floor, .dex-floor) .px-body .px-window:is(button, .px-plate, .px-field)')).toContain('--grain: initial;');
  });

  it.each([
    ['ui/PlayerNameOverlay', 'naming-menu player-name-menu pixel-ui wood-floor'],
    ['ui/NamingScreenOverlay', 'naming-menu pixel-ui wood-floor'],
    ['scenes/StatsScene', 'stats-menu pixel-ui wood-floor'],
    ['scenes/StarterScene', 'starter-menu pixel-ui wood-floor'],
  ])('%s, found by photographing what the audit never opens, is made on it', async (file, classes) => {
    expect(await readFile(new URL(`./game/${file}.ts`, import.meta.url), 'utf8')).toContain(`'${classes}'`);
  });

  it('stands a screen with no place behind it against a wall of darker boards, not on black', async () => {
    // The swap of a last Pokémon, RAID WITH A FRIEND and the stats page: the hub and the stats scene have nothing under them.
    const wall = body('.pixel-ui.wood-floor .px-body:is(.starter-shell, .stats-layout, .stats-message-layout, .friend-layout)');
    expect(wall).toContain('background: repeating-linear-gradient(180deg, var(--paper-sunk) 0 calc(var(--u) * 15), var(--line) calc(var(--u) * 15) calc(var(--u) * 16));');
    expect(await readFile(new URL('./game/scenes/HubScene.ts', import.meta.url), 'utf8')).toContain("const WOOD_FLOOR_VIEWS: readonly HubView[] = ['workshop', 'trader', 'daycare', 'trades', 'reselect', 'rim', 'friend'];");
    // And the starter under the cursor or the pointer is lit: lettered in the plate's ink.
    expect(body('.pixel-ui.wood-floor .px-body .starter-card:is(.is-selected, :hover)')).toContain('--ink: var(--raised-ink);');
  });

  it('makes the map maker and the PLAYTEST BOARD on it, and says what is wrong in a red that reads on boards', async () => {
    expect(await readFile(new URL('./game/scenes/MapMakerScene.ts', import.meta.url), 'utf8')).toContain("'map-maker pixel-ui wood-floor'");
    expect(await readFile(new URL('./game/dev/PlaytestBoardOverlay.ts', import.meta.url), 'utf8')).toContain("'playtest-board favour-menu side-panel pixel-ui wood-floor'");
    // The page's red is dark on dark there: a fault is the light red of a title strip's warning.
    expect(body('.pixel-ui.wood-floor .px-body :is(.maker-check small, .px-row.maker-fault, .maker-fault-text)')).toContain('color: #ffa090;');
    expect(body(':where(.pixel-ui) .px-heading .px-tag-risk')).toContain('color: #ffa090;');
    // The tool in hand is a chip washed green: lettered in the plate's ink.
    expect(body('.pixel-ui.wood-floor .px-body .px-chip:is(.maker-tool, .maker-area).is-selected')).toContain('--ink: var(--raised-ink);');
  });

  it("letters the rim card's lit windows in ink, and its warnings on the boards in a red that reads", () => {
    // The card every raid starts from: LAND, JOB and SKY are lit windows beside their labels.
    expect(body('.pixel-ui.wood-floor .px-body .rim-choice > :not(.rim-choice-label)')).toContain('--ink: var(--raised-ink);');
    const warnings = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, selectors]) => selectors.includes('.pixel-ui.wood-floor .px-body .rim-card .px-warning,'));
    expect(warnings?.[1]).toContain('.rim-walk.is-warn .rim-walk-time');
    expect(warnings?.[2]).toContain('color: #ffa090;');
    // One inside a lit window is on a plate, and keeps the page's red.
    expect(body('.pixel-ui.wood-floor .px-body .rim-card .rim-choice .px-warning')).toContain('color: var(--red);');
  });

  it("gives the rim card's buttons their row evenly, and no share to DETAILS where it is not drawn (the first session's look, 9 Dec 2026)", () => {
    // Two fixed columns stood a lone JUMP IN in the left one, a hole beside it.
    const actions = body(':where(.pixel-ui) .rim-actions');
    expect(actions).toContain('grid-auto-flow: column;');
    expect(actions).toContain('grid-auto-columns: minmax(0, 1fr);');
    expect(actions).not.toContain('grid-template-columns');
  });

  it("breaks the result slip's line between its sentences before it breaks one", () => {
    const sentence = body(':where(.pixel-ui) .moment-next-sentence');
    expect(sentence).toContain('display: inline-block;');
    expect(sentence).toContain('max-width: 100%;');
    expect(sentence).toContain('text-wrap: balance;');
  });

  it("sets a mission's ribbon into the rim card's row, its trim on the row's edge and its tails inside", () => {
    // The row is 18u; the ribbon's body 14u, with 2u of trim round it. With 2u
    // of room each side the trim stands on the row's own top and bottom lines,
    // and the tails are as tall as the body, not hung 5u down out of the row.
    expect(body('.pixel-ui .rim-choice')).toContain('height: calc(var(--u) * 18);');
    expect(body('.pixel-ui .mission-ribbon-body')).toContain('line-height: calc(var(--u) * 12);');
    expect(body('.pixel-ui .rim-choice-value .mission-ribbon')).toContain('margin: calc(var(--u) * 2) 0;');
    expect(body('.pixel-ui .rim-choice-value .mission-ribbon-tail')).toContain('top: 0;');
  });

  it('makes the move chooser on it wherever it opens, beside a raid or over the chest', async () => {
    const chooser = await readFile(new URL('./game/ui/MoveChooserOverlay.ts', import.meta.url), 'utf8');
    expect(chooser).toContain("`move-chooser-menu${view.beside ? ' side-panel' : ''} pixel-ui wood-floor`");
  });

  it("letters the raid panels' lit and washed parts as plates", () => {
    // A slot under the cursor, the leader's, one picked up, and the pack's tile under the cursor: the plate's ink.
    const slots = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, selectors]) => selectors.includes('.pixel-ui.wood-floor .px-body .px-party-slot:is(:focus, .is-lead, .is-holding)'));
    expect(slots?.[1]).toContain('.pixel-ui.wood-floor .px-body .px-item-tile:is(:focus, .is-riding)');
    expect(slots?.[2]).toContain('--ink: var(--raised-ink);');
    // The move being learned, one marked to forget and a bar turned green carry coloured tags: whole plates of the page's palette.
    const plates = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selectors]) => selectors.includes('.move-chooser-new .px-row.move-card, button.px-row.move-card.is-forgetting, .confirm-bar.teach-bar.is-armed, .confirm-bar.move-chooser-actions.is-armed'));
    expect(plates).toHaveLength(2);
    expect(plates[0][1]).toContain(':root');
    // And an empty place is ruled in the floor's line, not in soft ink, which is pale on wood.
    expect(body('.pixel-ui.wood-floor .px-body .px-party-slot.is-empty')).toContain('--edge: var(--line);');
    // The leader's is a raised plate, so lit gold is the cursor's alone: washed
    // gold, it was the cursor's own colour (the non-gamer pass, 6 Dec 2026).
    expect(body('.pixel-ui.wood-floor .px-body .px-party-slot.is-lead:not(:focus, .is-holding)')).toContain('--fill: var(--paper-raised);');
  });

  it("letters the Trader's gold heading in ink", () => {
    expect(body(':where(.pixel-ui) .tr-card > .px-heading')).toContain('color: var(--plate-ink);');
  });
});

describe('the FEEDBACK tab', () => {
  // The captain, 10 Dec 2026: "instead of the label saying feedback, it should
  // say \"feedback plz\"" - the tab reads his words as written, in every window.
  // Innermost rules only, so one inside an @media is read by its own selector, not the query's.
  const rules = [...stylesheet.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{([^{}]*)\}/g)].filter(([, selectors]) =>
    selectors.includes('.feedback-tab'),
  );
  const ruleFor = (selector: string) => rules.find(([, selectors]) => selectors.trim() === selector)?.[2] ?? '';

  it('shows its words as they are written, in every window, and never in capitals', () => {
    expect(rules.length).toBeGreaterThan(6);
    expect(ruleFor('.feedback-tab')).toContain('text-transform: none;');
    expect(rules.filter(([, , body]) => /text-transform:\s*uppercase/.test(body)).map(([, selectors]) => selectors.trim())).toEqual([]);
  });

  it('is as long as the tests that ask what it stands over draw it, centred on whichever edge it stands', () => {
    // On the right, standing up; under a menu with no room beside it, lying down.
    const [onTheRight, underneath] = rules.filter(([, selectors]) => selectors.trim() === '.feedback-tab').map(([, , body]) => body);
    expect(onTheRight).toContain(`height: ${FEEDBACK_TAB_LENGTH}px;`);
    expect(onTheRight).toContain(`top: calc(50% - ${FEEDBACK_TAB_LENGTH / 2}px);`);
    expect(underneath).toContain(`width: ${FEEDBACK_TAB_LENGTH}px;`);
    expect(underneath).toContain(`right: calc(50% - ${FEEDBACK_TAB_LENGTH / 2}px);`);
  });

  it("keeps a screen's keys line short of the tab in the corner of a window with room on no edge", () => {
    // 640x480: YOUR THINGS' keys ran on under the tab, "P Pokemon" cut in half there.
    const noRoom = /@media \(max-width: 671px\) and \(max-height: 511px\) and \(orientation: landscape\) \{([\s\S]*?)\n\}/.exec(
      stylesheet.replace(/\/\*[\s\S]*?\*\//g, ''),
    )?.[1];
    expect(noRoom).toMatch(/--feedback-corner-tab: \d+px;/);
    expect(noRoom).toMatch(/\.feedback-tab \{[^}]*width: var\(--feedback-corner-tab\);/);
    expect(noRoom).toMatch(/#screens > \.pixel-ui \.px-keys \{\s*margin-right: calc\(var\(--feedback-corner-tab\) \+ 4px - var\(--u\) \* 6\);/);
  });
});

describe("the touch pad's FULL SCREEN corner", () => {
  const corner = /\n\.tp-corner \{([^}]*)\}/.exec(stylesheet)?.[1] ?? '';

  it('stands over the trays, so the iPhone card it opens is never drawn under a key', () => {
    // The corner comes before the trays in the pad (`touchPad.ts`), so at the
    // same level they paint over it, and on its side the card is under them.
    expect(Number(/z-index:\s*(\d+)/.exec(corner)?.[1] ?? 0)).toBeGreaterThan(0);
    const pad = /^\.touch-pad \.tp-tray \{([^}]*)\}/m.exec(stylesheet)?.[1] ?? '';
    expect(pad).not.toMatch(/z-index/);
  });
});

describe("THE PRIZE WINDOW's held berries", () => {
  it('stand on one plank in a small room, giving a little each rather than wrapping', () => {
    // Seven at 46 are 322 game pixels, and a 360x740 phone's shelf is 314: the
    // seventh stood alone on a plank of its own (the phone hunt, 6 Dec 2026).
    const room = String.raw`\.pixel-ui:is\(\[data-room='tight'\], \[data-room='narrow'\], \[data-short\], \[data-shallow\]\) \.prize-group\.is-berries`;
    expect(new RegExp(`${room} \\.prize-things \\{\\s*flex-wrap: nowrap;`).test(stylesheet)).toBe(true);
    const thing = new RegExp(`${room} \\.prize-thing \\{\\s*flex: 0 1 auto;\\s*min-width: calc\\(var\\(--u\\) \\* (\\d+)\\);`).exec(stylesheet);
    // No narrower than a berry's 32-pixel picture with a little plank either side.
    expect(Number(thing?.[1])).toBeGreaterThan(32);
  });

  it('are as narrow as the things for raids and the rumour mill, so those two share a plank on a phone', () => {
    // At 54 a prize the two groups were 328 game pixels with the gap between
    // them, and a 360x740 phone's shelf 322: the rumour mill went down a line,
    // and the Pokémon shelf went under the MORE strip whole, an empty band of
    // wall over 20 MORE (the first session's look, 9 Dec 2026).
    const room = String.raw`\.pixel-ui:is\(\[data-room='tight'\], \[data-room='narrow'\], \[data-short\], \[data-shallow\]\)`;
    const narrow = new RegExp(`${room} \\.prize-group:is\\(\\.is-berries, \\.is-raids, \\.is-rumours\\) \\.prize-thing \\{\\s*width: calc\\(var\\(--u\\) \\* (\\d+)\\);`).exec(stylesheet);
    const width = Number(narrow?.[1]);
    const gap = Number(/\n\.pixel-ui \.prize-shelf \{[^}]*gap: calc\(var\(--u\) \* \d+\) calc\(var\(--u\) \* (\d+)\);/.exec(stylesheet)?.[1]);
    // Four things for raids, the rumour mill's plate (102 wide at 360x740), and the gap.
    expect(width * 4 + gap + 102).toBeLessThanOrEqual(322);
    expect(width).toBeGreaterThan(32);
  });
});

describe("a Pokémon card's name strip", () => {
  it('drops a level that does not fit whole, rather than cutting it through a digit', () => {
    // At 360x740 a level-100 BUTTERFREE's chest card read "Lv 10" (the phone hunt, 6 Dec 2026).
    const group = /\n:where\(\.pixel-ui\) \.team-card \.px-heading > span:first-child \{([^}]*)\}/.exec(stylesheet)?.[1] ?? '';
    expect(group).toMatch(/flex-wrap: wrap;/);
    expect(group).toMatch(/min-width: 0;/);
    // Each half one strip line tall, so a wrapped level lands wholly under the strip's clip.
    const halves = /\n:where\(\.pixel-ui\) \.team-card \.px-heading > span:first-child > :is\(\.px-name, \.team-card-level\) \{([^}]*)\}/.exec(stylesheet)?.[1] ?? '';
    expect(halves).toMatch(/height: calc\(var\(--u\) \* 14\);/);
  });
});

describe('the move chooser', () => {
  it('over a fight gives the moves it knows the room, so its bar stands at the foot of a tall phone', () => {
    // Sized to the four, the bar stood halfway down a 360x740 phone over a band
    // of the battle (the phone hunt, 6 Dec 2026).
    const rule = /^:where\(\.pixel-ui\) \.move-chooser \{([^}]*)\}/m.exec(stylesheet)?.[1] ?? '';
    expect(rule).toMatch(/height: 100%;/);
    const overAFight = /^\.pixel-ui\.move-chooser-menu:not\(\.side-panel\) \.move-chooser \{([^}]*)\}/m.exec(stylesheet)?.[1] ?? '';
    expect(overAFight).toMatch(/grid-template-rows: auto minmax\(0, 1fr\) auto;/);
  });

  it('stays sized to the moves beside the map, so a raid still shows it below on a phone', () => {
    // As the teaching screen does: a screen the raid opens stands at the side, with the map still there.
    const rule = /^:where\(\.pixel-ui\) \.move-chooser \{([^}]*)\}/m.exec(stylesheet)?.[1] ?? '';
    expect(rule).toMatch(/grid-template-rows: auto minmax\(0, auto\) auto;/);
  });
});

describe("MAKE A MAP's tabs on a short phone", () => {
  // At 320x568 the checks' column, opened to the drafts, cut OVERVIEW in half,
  // and the band its scrolled pane masks out showed the map's title cut in
  // half under it (the phone hunt, 6 Dec 2026).
  it('stand the whole height of the map, and the map under them is not drawn', () => {
    const sheet = stylesheet.indexOf("body.touch-play .pixel-ui[data-room='tight'][data-short] .maker-shell > :is(.maker-tools, .maker-side) {");
    expect(sheet).toBeGreaterThan(0);
    const body = stylesheet.slice(sheet, stylesheet.indexOf('}', sheet));
    expect(body).toMatch(/align-self: stretch;/);
    expect(body).toMatch(/max-height: 100%;/);
    const hidden = /body\.touch-play \.pixel-ui\[data-room='tight'\]\[data-short\] \.maker-shell:is\(\[data-phone-tab='paint'\], \[data-phone-tab='checks'\]\) > \.maker-map \{([^}]*)\}/.exec(stylesheet)?.[1] ?? '';
    expect(hidden).toMatch(/visibility: hidden;/);
  });
});

describe('a keycap inside a button that cannot be pressed', () => {
  // Newcomer bug hunt, 6 Dec 2026: THE HARBOUR BOUTIQUE's disabled WEAR THIS
  // kept its primary button's bright white ENTER cap.
  it('sinks with the button: hollow, in its ink, after every rule that lights a cap', () => {
    const rule = ".pixel-ui .px-button:is(:disabled, [aria-disabled='true']) > .px-keycap {";
    const at = stylesheet.indexOf(rule);
    expect(at).toBeGreaterThan(0);
    const body = stylesheet.slice(at, stylesheet.indexOf('}', at));
    expect(body).toContain('background: transparent;');
    expect(body).toContain('color: inherit;');
    for (const lit of ['.pixel-ui .bq-key.is-primary .px-keycap {', '.pixel-ui .dc-leave .px-keycap {', '.pixel-ui .tr-go .px-keycap {']) {
      expect([lit, stylesheet.indexOf(lit) < at]).toEqual([lit, true]);
    }
  });
});

describe("the rim's card at the foot of the window", () => {
  // On a phone the card is narrower than its screen, and the screen's line of
  // ink round it ran across the pit as an empty ruled box.
  it('draws no line round its screen at the foot, and keeps it down the side', () => {
    const rule = "#screens .arena-panel.is-rim:not([data-rim-side]) .px-screen::after {";
    const at = stylesheet.indexOf(rule);
    expect(at).toBeGreaterThan(0);
    expect(stylesheet.slice(at, stylesheet.indexOf('}', at))).toContain('content: none;');
    expect(stylesheet.indexOf(':where(.pixel-ui) .px-screen::after {')).toBeGreaterThan(0);
  });

  // Down the side it stands under SETTINGS and HELP by the layer's own CSS
  // pixels (`cornerInsetTop`): counted in the menus' pixel, which at 1200x768
  // is 2 to the game's 3, its top line ran through both buttons.
  it('stands down the side under the corner buttons by a length, never by the menus\' pixel', () => {
    const rule = '#screens .arena-panel.is-rim[data-rim-side] {';
    const at = stylesheet.indexOf(rule);
    expect(at).toBeGreaterThan(0);
    const body = stylesheet.slice(at, stylesheet.indexOf('}', at));
    expect(body).toContain('top: max(var(--corner-inset-top, 0px), var(--game-inset-top, 0px));');
    expect(stylesheet).not.toContain('--corner-taken');
  });
});

describe('a long press on a phone', () => {
  it("puts no iOS callout over the game, and leaves a field's own", () => {
    // Android's menu is cancelled by the page (`withholdBrowserMenu`); iOS
    // raises no event for a long press, so its callout is the stylesheet's.
    const page = /body\.touch-play \{([^}]*)\}/.exec(stylesheet)?.[1] ?? '';
    expect(page).toContain('-webkit-touch-callout: none;');
    const fields = /body\.touch-play :is\(input, textarea, \[contenteditable\]\) \{([^}]*)\}/.exec(stylesheet)?.[1] ?? '';
    expect(fields).toContain('-webkit-touch-callout: default;');
  });
});

describe('SETTINGS on a phone', () => {
  it('stands each setting a fingertip tall, with the cursor level with its words (the phone hunt, 9 Dec 2026)', () => {
    // They were 14 CSS pixels on a 360-wide phone: a third of a thumb.
    const row = /body\.touch-play \.pixel-ui \.cs-setting \{([^}]*)\}/.exec(stylesheet)?.[1] ?? '';
    // A row and the pixel under it are whole planks of the window, 16 game pixels each.
    expect(row).toContain('min-height: calc(round(up, 40px + var(--u), var(--u) * 16) - var(--u));');
    const cursor = /body\.touch-play \.pixel-ui \.cs-setting:focus::before \{([^}]*)\}/.exec(stylesheet)?.[1] ?? '';
    expect(cursor).toContain('top: calc(50% - var(--u) * 2);');
  });
});

describe('the cursor on a piece of a container the player arranges', () => {
  // The phone hunt of 9 Dec 2026: the ring and the arrow were THE CHEST's
  // alone, and the raid pack's pieces are lit plates already, so the d-pad
  // walked a cursor nobody could see across the raid pack's squares.
  const bodyOf = (selector: string): string | undefined =>
    [...stylesheet.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)].find(([, selectors]) => selectors.trim() === selector)?.[2];

  it('is drawn in every arranged container, the raid pack too, as a red edge and the red arrow', () => {
    const ring = bodyOf('.pixel-ui .px-grid.is-arranging button.px-grid-block:focus');
    expect(ring).toMatch(/box-shadow:\s*inset 0 0 0 var\(--u\) var\(--red\);/);
    const arrow = bodyOf('.pixel-ui .px-grid.is-arranging button.px-grid-block:focus:not(.is-carried)::after');
    expect(arrow).toContain("content: '';");
    expect(arrow).toContain('background: var(--red);');
  });

  it('leaves THE CHEST its gold ring on its raised plates', () => {
    expect(bodyOf('.pixel-ui.things-menu .px-grid button.px-grid-block:focus')).toMatch(/box-shadow:\s*inset 0 0 0 calc\(var\(--u\) \* 2\) var\(--gold\);/);
  });
});

describe("the defeat's stage on a window too short for its line-up", () => {
  // The phone hunt of 9 Dec 2026: nine figures stood three to a row on a phone
  // held upright, and lost the first row's pictures above the stage and the
  // caption's PRESS OK below it. `fitDefeatStage` takes these steps in order.
  const bodyOf = (selector: string): string =>
    [...stylesheet.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)].find(([, selectors]) => selectors.trim() === selector)?.[2] ?? '';

  it('is centred only while it fits, so what cannot fit loses its foot and never the head of the line-up', () => {
    expect(bodyOf('.defeat-stage')).toContain('align-content: safe center;');
  });

  it('stands five a row on a narrow stage once asked, each column no narrower than its own name', () => {
    expect(bodyOf('.defeat-stage.is-five')).toContain('--defeat-column-least: min-content;');
    const narrowColumns = /\.defeat-figure,\s*\.defeat-figure\.is-last-stand,[^{]*\{([^}]*)\}/.exec(stylesheet)?.[1] ?? '';
    expect(narrowColumns).toContain('width: var(--defeat-column, 76px);');
    expect(narrowColumns).toContain('min-width: var(--defeat-column-least, 0px);');
  });

  it('stands the clock of a raid lost to the clock beside the line-up, and only that kind of loss', () => {
    // A phone on its side, 308 high: the clock above the line-up took the
    // room the caption's last lines needed, and THE LOCKER HELD. lost its
    // words and PRESS OK under the stage's edge.
    const timer = ".defeat-stage[data-cause='timer'].is-aside";
    expect(bodyOf(timer)).toContain('grid-template-columns: auto minmax(0, 1fr);');
    expect(bodyOf(`${timer} .defeat-clock`)).toContain('grid-area: 1 / 1;');
    expect(bodyOf(`${timer} .defeat-field`)).toContain('grid-area: 1 / 2;');
    expect(bodyOf(`${timer} .defeat-caption-room`)).toContain('grid-area: 2 / 1 / 3 / 3;');
    expect(bodyOf('.defeat-stage.is-aside')).toBe('');
  });

  it("is sized by the box the screens are drawn in, never by the window's width", () => {
    // A phone on its side is a window 740 wide round a stage 384 wide: asked
    // the window, the line-up stood in one row wider than the stage, cut off
    // at both ends, under a caption sized for twice its width.
    const rules = [...stylesheet.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(([, selectors]) =>
      selectors.includes('.defeat-'),
    );
    expect(rules.length).toBeGreaterThan(20);
    expect(rules.filter(([, , body]) => /\dvw\b/.test(body)).map(([, selectors]) => selectors.trim())).toEqual([]);
    expect(stylesheet).not.toMatch(/@media \(width <= 600px\) \{\s*\.defeat-/);
    expect(stylesheet).toMatch(/@container \(width <= 600px\) \{\s*\.defeat-cast,/);
  });
});

describe("the rim card's DETAILS in a narrow window", () => {
  // The first session's look, 9 Dec 2026: on a phone held upright (and at
  // 800x600) DETAILS laid the four tiles beside the rows, which kept 150
  // pixels, and FOR's ribbon read BROC... - whole a press before. Over the
  // tiles, the rows each button's help line says it leaves behind give way.
  const bodyOf = (selector: string): string =>
    [...pixelUiRules.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .filter(([, selectors]) => selectors.split(/,(?![^()]*\))/).some((one) => one.trim() === selector))
      .map(([, , rule]) => rule)
      .join(';');
  const narrow = ".pixel-ui:is([data-room='tight'][data-rim-narrow]) .rim-card.is-detailed";

  it('shows the tiles alone under DETAILS, the card wide, and the second raid\'s MORE keeps its sky and clock', () => {
    expect(bodyOf(`${narrow}:not(.is-shortened) .rim-controls > :not(.rim-actions)`)).toContain('display: none;');
    expect(bodyOf(`${narrow}.is-shortened .rim-controls > :is([data-rim-row='landing'], [data-rim-row='job'])`)).toContain('display: none;');
    expect(bodyOf(`${narrow} .rim-grid`)).toContain('grid-template-columns: minmax(0, 1fr);');
  });

  it("keeps a hurt team's tile out, alone, on a card whose tiles wait behind DETAILS", () => {
    // The first session's look, 9 Dec 2026: CHARMANDER at 6/18, and the landing the first place HP showed.
    for (const card of [
      ".pixel-ui:is([data-room='tight']):not([data-rim-side]) .rim-card.is-hurt:not(.is-detailed)",
      ".pixel-ui:is([data-rim-side][data-rim-folded]) .rim-card.is-hurt:not(.is-detailed)",
    ]) {
      expect(bodyOf(`${card} .rim-board`)).toContain('display: grid;');
      expect(bodyOf(`${card} .rim-board > :not([data-rim-tile='team'])`)).toContain('display: none;');
    }
  });

  it("has the window's width folded too, as it has with DETAILS open", () => {
    // Held to 190 pixels, half a 390 phone, FOR's ribbon read BILL'S OLD AM...
    const folded = ".pixel-ui:is([data-room='tight'][data-rim-narrow]) .rim-card:not(.is-detailed)";
    expect(bodyOf(folded)).toContain('width: auto;');
    // It overrides the small window's 190 by coming after it at the same weight.
    const held = ".pixel-ui:is([data-room='tight']):not([data-rim-side]) .rim-card:not(.is-detailed)";
    expect(bodyOf(held)).toContain('width: calc(var(--u) * 190);');
    expect(pixelUiRules.indexOf(`${folded} {`)).toBeGreaterThan(pixelUiRules.indexOf(`${held} {`));
  });

  it('keeps its keys line in keyboard play, and gives it up only under the touch pad', () => {
    // The laptop look, 10 Dec 2026: at 1366x643 the game is drawn at 2x, where the
    // card is always narrow, and on a card that never said ENTER JUMP IN a
    // newcomer pressed SPACE 120 times and never jumped in.
    const rules = [...stylesheet.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)];
    const hiding = rules.filter(([, selectors, body]) => selectors.includes('[data-rim-narrow]') && selectors.includes('.rim-keys') && body.includes('display: none'));
    expect(hiding.length).toBeGreaterThan(0);
    for (const [, selectors] of hiding) {
      for (const selector of selectors.split(/,(?![^()]*\))/)) {
        expect(selector.trim().startsWith('body.touch-play ')).toBe(true);
      }
    }
  });

  it('names rows the card still draws, so the rule cannot quietly stop matching', () => {
    const card = gameSources.find((source) => source.includes('class="rim-controls"')) ?? '';
    expect(card).toContain("id: 'landing'");
    expect(card).toContain("id: 'job'");
    expect(gameSources.some((source) => source.includes('data-rim-row="${options.id}"'))).toBe(true);
  });
});

describe("FAVOURS' notebook", () => {
  // The phone hunt of 9 Dec 2026: a block window never stopped its list, so a
  // save with more favours done than the window held ran them on past its frame
  // and under the help line, unscrollable - seven of fourteen unread on a phone.
  const rulesFor = (selector: string): string =>
    [...stylesheet.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .filter(([, selectors]) => selectors.split(',').some((one) => one.trim() === selector))
      .map(([, , body]) => body)
      .join('');

  it('stops at the screen and scrolls its list inside its own frame, its detail pane under the list', () => {
    const window = rulesFor(':where(.pixel-ui) .favour-list > .px-window');
    expect(window).toMatch(/display:\s*grid;/);
    expect(window).toMatch(/grid-template-columns:\s*minmax\(0, 1fr\);/);
    expect(window).toMatch(/max-height:\s*100%;/);
    expect(rulesFor('.pixel-ui .favour-list > .px-window:has(.px-detail)')).toMatch(/grid-template-rows:\s*auto minmax\(0, 1fr\) auto;/);
  });
});

describe("a narrow column's Pokémon rows", () => {
  // A bar beside a short name and under a long one made rows of two shapes:
  // RAID LOST's AT STAKE stood CHARMANDER's bar under its name and EEVEE's
  // beside it (the first session's look, 9 Dec 2026). The health is in figures
  // on the line below, so the bar is left out where the column is narrow.
  it("leave the health bar out in THE LOCKER's list and a raid result's AT STAKE", () => {
    const plain = stylesheet.replace(/\/\*[\s\S]*?\*\//g, '');
    const hidden = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, , body]) => /(?:^|[\s;])display:\s*none;/.test(body))
      .map(([, selector]) => selector.trim());
    for (const column of ['.secure-group', '.extraction-gamble']) {
      expect(
        hidden.some((selector) => selector.includes(column) && selector.endsWith('.px-row-line > .px-hp')),
        column,
      ).toBe(true);
    }
  });
});

describe("a raid result's row of plates", () => {
  // The first session's look, 9 Dec 2026: the clock's plate stood 12 pixels
  // shorter than the money's beside it, on every result.
  it('stands every plate as tall as the money, its figures and its rim', () => {
    const plain = stylesheet.replace(/\/\*[\s\S]*?\*\//g, '');
    const units = (selector: string, property: string): number => {
      const body = new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`).exec(plain)?.[1] ?? '';
      return Number(new RegExp(`(?:^|[\\s;])${property}:\\s*calc\\(var\\(--u\\) \\* (\\d+)\\);`).exec(body)?.[1]);
    };
    const figures = units(':where(.pixel-ui) .bold-moment-money', 'line-height');
    expect(figures).toBeGreaterThan(0);
    // The rim is one unit, top and bottom.
    expect(plain).toMatch(/:where\(\.pixel-ui\) \.moment-stat \{[^}]*border: var\(--u\) solid/);
    expect(units(':where(.pixel-ui) .moment-stat', 'min-height')).toBe(figures + 2);
  });
});
