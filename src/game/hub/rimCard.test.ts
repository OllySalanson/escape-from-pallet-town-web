import { describe, expect, it } from 'vitest';
import { cycleChoice, FINGERTIP_HALF_PX, foldRimCard, JUMP_IN_HELP, jumpInHelp, tallestFoot, rimArrowDirection, rimChoiceRow, rimHunterTile, rimLandingOrder, rimLandingToward, rimPackTile, rimPressStepsBack, rimSkyValue, rimTabStep } from './rimCard';

const way = (id: string, x: number, y: number, mapId = 'vale') => ({ id, mapId, position: { x, y } });
// Five lights as the vale's lie in the pit: two up top, one left, the middle, one down right.
const WAYS = [way('moor', 40, 10), way('quarry', 80, 12), way('mill', 20, 40), way('square', 50, 45), way('dam', 85, 80)];

describe('the jump-in card keys: the arrows move between the drop-ins, and only that (the captain, 26 Nov 2026)', () => {
  it('goes to the nearest light that lies the way the arrow points', () => {
    expect(rimLandingToward(WAYS, 'square', 'up')).toBe('moor');
    expect(rimLandingToward(WAYS, 'square', 'left')).toBe('mill');
    expect(rimLandingToward(WAYS, 'square', 'down')).toBe('dam');
    expect(rimLandingToward(WAYS, 'moor', 'right')).toBe('quarry');
    expect(rimLandingToward(WAYS, 'mill', 'right')).toBe('square');
  });

  it('counts a step to the side as twice a step straight on, so Right goes to the light beside, not one a little nearer but further off the line', () => {
    const ways = [way('here', 0, 0), way('beside', 10, 4), way('up-a-bit', 8, -7)];
    expect(rimLandingToward(ways, 'here', 'right')).toBe('beside');
  });

  it('is a bump when nothing lies that way, and never leaves the map the light is on', () => {
    expect(rimLandingToward(WAYS, 'moor', 'up')).toBeNull();
    expect(rimLandingToward(WAYS, 'dam', 'right')).toBeNull();
    // MILL SQUARE's case on the vale: the moor is a little left of it but far above, so it is Up's, not Left's.
    expect(rimLandingToward([way('mill', 20, 40), way('moor', 18, 10)], 'mill', 'left')).toBeNull();
    expect(rimLandingToward([way('mill', 20, 40), way('moor', 18, 10)], 'mill', 'up')).toBe('moor');
    expect(rimLandingToward([...WAYS, way('elsewhere', 99, 45, 'other')], 'dam', 'right')).toBeNull();
  });

  it('takes W, A, S and D as the arrows, and nothing else as one', () => {
    expect(['w', 'a', 's', 'd'].map(rimArrowDirection)).toEqual(['up', 'left', 'down', 'right']);
    expect(rimArrowDirection('ArrowRight')).toBe('right');
    expect(rimArrowDirection('Enter')).toBeNull();
    expect(rimArrowDirection('Tab')).toBeNull();
  });

  it('takes Tab round the rows and JUMP IN, and Shift+Tab back, round from either end', () => {
    expect(rimTabStep(4, -1, false)).toBe(0);
    expect(rimTabStep(4, -1, true)).toBe(3);
    expect(rimTabStep(4, 3, false)).toBe(0);
    expect(rimTabStep(4, 0, true)).toBe(3);
    expect(rimTabStep(0, 0, false)).toBe(-1);
  });
});

describe('the card values', () => {
  it('cycles round both ends', () => {
    expect(cycleChoice(['a', 'b', 'c'], 'c', 1)).toBe('a');
    expect(cycleChoice(['a', 'b', 'c'], 'a', -1)).toBe('c');
    expect(cycleChoice([undefined, 'dusk'], undefined, 1)).toBe('dusk');
  });

  it('orders the landings map by map and west to east, as the pit lies', () => {
    const order = rimLandingOrder([way('mill', 96, 0), way('moor', 86, 0), way('dam', 286, 0), way('quay', 1, 0, 'other')]);
    expect(order.map((each) => each.id)).toEqual(['moor', 'mill', 'dam', 'quay']);
  });

  it('draws a row as one control, its arrows dim with only one value', () => {
    const row = rimChoiceRow({ id: 'sky', label: 'Sky', value: 'Night', choices: 1, help: "It's night by your own clock" });
    expect(row.match(/<button/g)).toHaveLength(1);
    expect(row).toContain('is-fixed');
    expect(row).toContain('data-rim-row="sky"');
  });

  // The FOR row on a 360-wide phone: the row from 24 to 206, its left arrow 3 pixels wide at 59 to 62.
  const arrow = { left: 59, right: 62 };

  it('steps back on a finger anywhere left of a fingertip past the left arrow (the phone hunt, 9 Dec 2026)', () => {
    const tap = (x: number) => rimPressStepsBack({ x, onBackArrow: false, finger: true }, arrow);
    // The row's name, the arrow's own neighbourhood, and the value's first fingertip.
    expect([30, 50, 58, 65, 82].map(tap)).toEqual([true, true, true, true, true]);
    expect(tap(60.5 + FINGERTIP_HALF_PX + 1)).toBe(false);
    // The value's middle and the right arrow go on, as they always did.
    expect([120, 196].map(tap)).toEqual([false, false]);
  });

  it('keeps a pointer to the arrow itself, and a key to its own step', () => {
    expect(rimPressStepsBack({ x: 70, onBackArrow: false, finger: false }, arrow)).toBe(false);
    expect(rimPressStepsBack({ x: 60, onBackArrow: true, finger: false }, arrow)).toBe(true);
    expect(rimPressStepsBack({ x: 0, onBackArrow: false, finger: false }, arrow)).toBe(false);
    // A row drawn with no arrow (one choice) has nothing to go back to.
    expect(rimPressStepsBack({ x: 30, onBackArrow: false, finger: true }, null)).toBe(false);
  });

  it("names the morning's twilight DAWN, as the raid's clock does, and the evening's DUSK", () => {
    // Missions first-hour playtest, 6 Dec 2026: the rim said DUSK · DAY 7AM, and the raid jumped from it said DAWN.
    expect(rimSkyValue('dusk', false, 'DAY 7AM', true)).toContain('<strong>Dawn</strong>');
    expect(rimSkyValue('dusk', false, 'DARK 9PM')).toContain('<strong>Dusk</strong>');
    expect(rimSkyValue('night', false, 'TILL 5AM', true)).toContain('<strong>Night</strong>');
  });
});

describe('the hunters tile', () => {
  const base = { name: 'BLUE', design: 'blue' as const, pack: true, rung: 1, rungs: 4, count: 1, lead: { theirs: 6, yours: 10 }, soonerSeconds: 0, help: 'Hunters' };

  /** From a save's fifth raid GIOVANNI is drawn under the pack, his lead in the warning colour, and the tile reads as a risk. */
  it('draws GIOVANNI under the pack when he is out, and nothing of him when he is not', () => {
    const quiet = rimHunterTile(base);
    expect(quiet).not.toContain('data-rim-hard');
    expect(quiet).not.toContain('is-risk');
    const hard = rimHunterTile({ ...base, hard: { name: 'GIOVANNI', design: 'giovanni', lead: { theirs: 11, yours: 10 } } });
    expect(hard).toContain('data-rim-hard');
    expect(hard).toContain('GIOVANNI');
    expect(hard).toContain('<b class="px-level">Lv 11</b> ·</span> <span class="rim-half">YOURS <span class="px-level">Lv 10</span>');
    expect(hard).toContain('is-risk');
  });

  /**
   * A raid alone meets a hunter a district. The tile said one name and "+1 PER
   * DISTRICT", and a new friend met BLUE at Lv 6 under a card that promised
   * AGATHA at Lv 3 (fresh-player playtest, 2 Dec 2026): it draws every face
   * of the pack and the lead's level from first to last rung.
   */
  it("draws the pack's other faces and the level their lead climbs to, and never says PER DISTRICT", () => {
    const tile = rimHunterTile({
      ...base,
      name: 'AGATHA',
      design: 'agatha',
      lead: { theirs: 3, yours: 7, latest: 6 },
      others: [
        { name: 'BLUE', design: 'blue' },
        { name: 'BRUNO', design: 'bruno' },
      ],
    });
    expect(tile).not.toContain('PER DISTRICT');
    expect(tile).toContain('<b class="px-level">Lv 3-6</b>');
    expect(tile).toContain('aria-label="and BLUE, BRUNO"');
    expect(tile.match(/class="px-figure"/g)).toHaveLength(3);
    // On a line of their own under the hunter, not in the words' column beside
    // the figure, where four faces ran past a phone's tile (6 Dec 2026).
    expect(tile).toMatch(/<div class="rim-hunter-words">(?:(?!<\/div>).)*<\/div><\/div><span class="rim-pack"/);
    // A room's one shared hunter has no pack to draw.
    expect(rimHunterTile({ ...base, pack: false, others: [{ name: 'BLUE', design: 'blue' }] })).not.toContain('rim-pack');
  });
});

describe('A WIPE TAKES (the fresh-phone hunt, 2 Dec 2026, finding 12)', () => {
  it('sets what the locker keeps apart under SAFE, so it never reads as more a wipe takes', () => {
    const tile = rimPackTile({
      risked: [{ itemId: 'poke-ball', name: 'Poke Ball', quantity: 2 }],
      kept: [{ itemId: 'potion', name: 'Potion', quantity: 3 }],
      lostPokemon: [],
      help: '',
    });
    const [taken, kept] = tile.split('rim-line is-kept');
    expect(taken).toContain('Poke Ball');
    expect(taken).not.toContain('Potion');
    expect(kept).toContain('SAFE');
    expect(kept).toContain('Potion');
  });
});

describe("the rim card's foot (the fresh-phone fixes, 2 Dec 2026)", () => {
  it('is as tall as the longest thing it can say, so a shorter one never drops the card under a finger', () => {
    const lines = new Map([
      ['Mill Square in Millbrook, where every road starts', 50],
      ['Who comes, what a wipe takes', 26],
    ]);
    const tried: string[] = [];
    const height = tallestFoot([...lines.keys(), 'Who comes, what a wipe takes'], (sentence) => {
      tried.push(sentence);
      return lines.get(sentence) ?? 0;
    });
    expect(height).toBe(50);
    expect(tried).toHaveLength(2);
    expect(tallestFoot([], () => 10)).toBe(0);
  });
});

describe('the JUMP IN help line', () => {
  // The longest each pressing sentence runs: a hurt team with Joy's price, two
  // Pokémon a wipe would lose, a job longer than the clock.
  const hurt = 'Charmander is at 8/22. Joy can heal them for 1:30 of your next raid.';
  const lost = 'A wipe loses Charmander and Bulbasaur for good.';
  const long = 'The job needs 4:30 of your 3:00.';

  it('says the warning alone when nothing is pressing', () => {
    expect(jumpInHelp([])).toBe(JUMP_IN_HELP);
  });

  it('says the one most pressing thing, never two, so the line holds in its card (the fresh-player playtest, 2 Dec 2026)', () => {
    const line = jumpInHelp([hurt, lost, long]);
    expect(line.startsWith(hurt)).toBe(true);
    expect(line).not.toContain(lost);
    expect(line).not.toContain(long);
    expect(line).toContain('no way back');
  });

  it('fits the three lines it has down the side, whatever is pressing', () => {
    // The warning alone is what the card's lines were sized for; three lines
    // down the side hold about 150 letters.
    for (const pressing of [hurt, lost, long]) {
      expect(jumpInHelp([pressing]).length).toBeLessThanOrEqual(130);
    }
  });
});

describe('foldRimCard (the veteran hunt, 2 Dec 2026)', () => {
  /** A panel as the browser measures it: the attributes it holds, how tall its card is and how tall it is. */
  const panel = (attributes: string[], scrollHeight: number, clientHeight: number, card = true) => {
    const held = new Set(attributes);
    return {
      held,
      scrollHeight,
      clientHeight,
      hasAttribute: (name: string) => held.has(name),
      toggleAttribute: (name: string, force?: boolean) => {
        const on = force ?? !held.has(name);
        if (on) held.add(name);
        else held.delete(name);
        return on;
      },
      querySelector: () => (card ? ({} as Element) : null),
    };
  };

  it('folds a card down the side that is taller than the window, as 1280x800 drew it', () => {
    const root = panel(['data-rim-side'], 814, 720);
    foldRimCard(root);
    expect(root.held.has('data-rim-folded')).toBe(true);
  });

  it('leaves a card that stands whole, and unfolds one that has room again', () => {
    const root = panel(['data-rim-side', 'data-rim-folded'], 700, 720);
    foldRimCard(root);
    expect(root.held.has('data-rim-folded')).toBe(false);
  });

  it('never folds the card along the foot, nor a panel that is not the rim', () => {
    const foot = panel([], 900, 720);
    foldRimCard(foot);
    expect(foot.held.has('data-rim-folded')).toBe(false);
    const bench = panel(['data-rim-side', 'data-rim-folded'], 900, 720, false);
    foldRimCard(bench);
    expect(bench.held.has('data-rim-folded')).toBe(false);
  });
});
