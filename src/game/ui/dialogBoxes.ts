/**
 * How a line too long for one dialogue box is shared out between boxes.
 *
 * Cut a whole box of rows at a time, a line three rows long was read 2 + 1,
 * and its last box held one stray word - "spine.", "THINGS.", "boat shed." -
 * on the golden plinth, the bottle and MARLOW's chart (playtest 51, finding 4).
 * So a line is cut where a reader would pause: in as many boxes as the plain
 * cut takes, never more, at a sentence's end where one falls near enough the
 * middle, and otherwise with the words shared out evenly, so no box is left
 * holding the tail of a sentence on its own.
 *
 * Pure, and handed the box's own word-wrap, so what it decides is what the
 * box draws, and a test can ask it with a wrap of its own.
 */

/** A word that ends a sentence: a full stop, a question or an exclamation, a closing quote or bracket after it allowed. */
const SENTENCE_END = /[.!?…]["'’”)]*$/;
/**
 * Letters each with its stop, as a name's first half is written: the S.S. of
 * the S.S. ANNE. Its last stop ends nothing - the harbour's map board was cut
 * "THE LONG PIER out to the S.S." and the next box began "ANNE." (the
 * usability re-test, 15 Dec 2026).
 */
const INITIALS = /^["'‘“(]*(?:\p{L}\.){2,}$/u;
/** Whether a word ends a sentence, which a word of initials never does. */
const endsASentence = (word: string): boolean => SENTENCE_END.test(word) && !INITIALS.test(word);
/** A word that ends a clause: a pause, though a weaker one. */
const CLAUSE_END = /[,;:-]["'’”)]*$/;
/** A colon, semicolon or dash: a firmer pause than a comma, so a cut prefers it when the two cost the same otherwise. */
const STRONG_CLAUSE_END = /[;:-]["'’”)]*$/;

/** A box shorter than this that does not hold a sentence of its own is a stray tail, in characters. */
export const STRAY_BOX_CHARACTERS = 16;

/** What a cut costs, by where it falls: nothing at a sentence's end, a little at a clause's, more mid-clause, and most inside a name. */
const CUT_COST = { sentence: 0, strongClause: 1, clause: 2, word: 4, joiningWord: 8, name: 12 } as const;
/**
 * Words that lean on the word after them: a box ending on one reads broken -
 * the ice cream seller's 'The lad with the' (AI playtest, 22 Nov 2026).
 */
const JOINING_WORDS = new Set(['a', 'an', 'the', 'of', 'to', 'with', 'in', 'on', 'at', 'for', 'from', 'by', 'and', 'or', 'my', 'your', 'his', 'her', 'its', 'their', 'our']);
/** A word that starts with a capital: one half of a name like 'Greystone Vale' or 'Deer Gap'. */
const CAPITALISED = /^["'‘“(]*\p{Lu}/u;
/** What a box left as a stray tail costs: more than any other way of cutting the line. */
const STRAY_COST = 50;

/**
 * The boxes a line is read in, each a run of whole words that wraps to no
 * more than `rows` rows. A line that fits one box is that box; one with its
 * own line breaks is cut a box of rows at a time, as written.
 */
export function shareLine(text: string, rows: number, wrap: (text: string) => readonly string[]): string[] {
  const wrapped = wrap(text);
  if (wrapped.length <= rows) {
    return [text];
  }
  const plain = (): string[] => {
    const boxes: string[] = [];
    for (let first = 0; first < wrapped.length; first += rows) {
      boxes.push(
        wrapped
          .slice(first, first + rows)
          .map((row) => row.trimEnd())
          .join('\n'),
      );
    }
    return boxes;
  };
  if (text.includes('\n') || !Number.isFinite(rows)) {
    return plain();
  }
  const words = text.split(' ').filter((word) => word.length > 0);
  const boxCount = Math.ceil(wrapped.length / rows);
  const count = words.length;

  // How many rows the words from `from` up to `to` take, as one box; Infinity past a box.
  const rowsOf = new Map<number, number>();
  const rowsFor = (from: number, to: number): number => {
    const key = from * (count + 1) + to;
    let known = rowsOf.get(key);
    if (known === undefined) {
      known = wrap(words.slice(from, to).join(' ')).length;
      rowsOf.set(key, known);
    }
    return known;
  };
  const endsSentence = (index: number): boolean => index === 0 || endsASentence(words[index - 1]);
  const boxCost = (from: number, to: number, used: number): number => {
    const length = words.slice(from, to).join(' ').length;
    // A short box is fine only if it is a sentence of its own: "Go on." is a line, "boat shed." is a tail.
    const stray = length < STRAY_BOX_CHARACTERS && !(endsSentence(from) && endsSentence(to)) ? STRAY_COST : 0;
    // Boxes filled alike: a box of two rows and a box of one cost the one row's slack, squared.
    return (rows - used) ** 2 + stray;
  };
  const cutCost = (at: number): number => {
    if (at === count) return 0;
    const word = words[at - 1];
    if (endsASentence(word)) return CUT_COST.sentence;
    // A colon before a comma: Nurse Joy's welcome read 'Poison, paralysis,'
    // alone and then the rest, when 'Poison, paralysis, a burn:' was the pause
    // (AI playtest, 22 Nov 2026).
    if (STRONG_CLAUSE_END.test(word)) return CUT_COST.strongClause;
    if (CLAUSE_END.test(word)) return CUT_COST.clause;
    // Two capitals with nothing between them are one name, read as one: Oak's
    // board was cut 'in Greystone' / 'Vale out through Deer Gap' (AI
    // playtests, 22 Nov 2026).
    if (JOINING_WORDS.has(word.toLowerCase())) return CUT_COST.joiningWord;
    return CAPITALISED.test(word) && CAPITALISED.test(words[at]) ? CUT_COST.name : CUT_COST.word;
  };

  // best[boxes][end]: the cheapest way to read the first `end` words in `boxes` boxes.
  const best: { cost: number; from: number }[][] = Array.from({ length: boxCount + 1 }, () =>
    Array.from({ length: count + 1 }, () => ({ cost: Number.POSITIVE_INFINITY, from: -1 })),
  );
  best[0][0] = { cost: 0, from: -1 };
  for (let boxes = 1; boxes <= boxCount; boxes += 1) {
    for (let from = 0; from < count; from += 1) {
      const before = best[boxes - 1][from].cost;
      if (!Number.isFinite(before)) continue;
      for (let to = from + 1; to <= count; to += 1) {
        const used = rowsFor(from, to);
        if (used > rows) break;
        const cost = before + boxCost(from, to, used) + cutCost(to);
        if (cost < best[boxes][to].cost) best[boxes][to] = { cost, from };
      }
    }
  }
  if (!Number.isFinite(best[boxCount][count].cost)) {
    return plain();
  }
  const boxes: string[] = [];
  let end = count;
  for (let box = boxCount; box > 0; box -= 1) {
    const from = best[box][end].from;
    boxes.unshift(words.slice(from, end).join(' '));
    end = from;
  }
  return boxes;
}

/**
 * A box whose last row would hold one word alone - "Only TAILRACE PATH will
 * take / it." (fresh-player playtest, 2 Dec 2026) - with the word before it
 * carried down to keep it company, so the box ends on a pair. Rows are then
 * broken where the box's own wrap broke them, written out as line breaks.
 * Left as it is when it already has its own breaks, when the row above would
 * be left a pair or less, or when the pair would not fit a row.
 */
export function withoutWidow(box: string, wrap: (text: string) => readonly string[]): string {
  if (box.includes('\n')) {
    return box;
  }
  const rows = wrap(box)
    .map((row) => row.trim())
    .filter((row) => row.length > 0);
  const last = rows.at(-1);
  if (rows.length < 2 || last === undefined || last.includes(' ')) {
    return box;
  }
  const above = rows[rows.length - 2].split(' ');
  if (above.length < 3) {
    return box;
  }
  const carried = above.pop();
  // Never the end of a name carried away from the rest of it ("THE GREY / STONES it.").
  if (carried === undefined || inOneName(above[above.length - 1], carried)) {
    return box;
  }
  const pair = `${carried} ${last}`;
  if (wrap(pair).length !== 1) {
    return box;
  }
  return [...rows.slice(0, -2), above.join(' '), pair].join('\n');
}

/**
 * The space inside a name, which a row is never broken at. It is only ever
 * handed to the wrap, to keep a name's words on one row; what is drawn has a
 * plain space there.
 */
const NAME_SPACE = ' ';
/** A word that ends on a pause: a name never runs on past one. */
const PAUSED = /[.!?…,;:-]["'’”)]*$/;
/**
 * A word in the capitals a name is written in: THE, KITCHEN, POKéMON, HM01,
 * BROCK'S or JOY's, an opening quote or bracket before it and a closing mark
 * after it allowed.
 */
const IN_CAPITALS = /^["'‘“(]*\p{Lu}[\p{Lu}\p{N}é'’&.-]*(?:['’]s)?["'’”)!?.,;:]*$/u;

/** Whether a row may not be broken between these two words: inside a name in capitals, or between a name and the THE before it. */
function inOneName(word: string, next: string): boolean {
  if ((PAUSED.test(word) && !INITIALS.test(word)) || !IN_CAPITALS.test(next)) {
    return false;
  }
  return word === 'the' || IN_CAPITALS.test(word);
}

/**
 * A wrap that keeps a name's words on one row: the gardener's "I left it by
 * the beans at THE / KITCHEN GARDEN." and the reader's "back from THE /
 * HERMIT'S GLADE." broke a place in two (the AI-stank hunt, 7 Dec 2026).
 * Where keeping a name whole would take the line another row, or a row it
 * makes would not fit as drawn, the wrap breaks it as it always did.
 */
export function keepingNamesWhole(wrap: (text: string) => readonly string[]): (text: string) => readonly string[] {
  return (text) => {
    const plain = wrap(text);
    const glued = text
      .split('\n')
      .map((line) => {
        const words = line.split(' ');
        return words.map((word, index) => (index === 0 ? word : `${inOneName(words[index - 1], word) ? NAME_SPACE : ' '}${word}`)).join('');
      })
      .join('\n');
    if (glued === text) {
      return plain;
    }
    const kept = wrap(glued).map((row) => row.split(NAME_SPACE).join(' '));
    const fits = kept.length <= plain.length && kept.every((row) => wrap(row.trim()).length <= 1);
    return fits ? kept : plain;
  };
}

/**
 * A box written out row by row where keeping its names whole moved a break,
 * so the box draws the rows it was measured in. Left as it is when it already
 * has its own breaks, or when the names already sit whole.
 */
export function withNamesWhole(box: string, wrap: (text: string) => readonly string[]): string {
  if (box.includes('\n')) {
    return box;
  }
  const rows = (wrapped: readonly string[]): string =>
    wrapped
      .map((row) => row.trim())
      .filter((row) => row.length > 0)
      .join('\n');
  const plain = rows(wrap(box));
  const kept = rows(keepingNamesWhole(wrap)(box));
  return kept === plain ? box : kept;
}
