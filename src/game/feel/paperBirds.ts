import type { ItemId } from '../items/items';
import type { Doing, DrawsBit, Place } from './handedOver';

/**
 * MAUD has waited forty years on a book, and nobody has opened it since. Picked
 * up in the glade it was held over your head and put away, like everything else.
 *
 * Now it falls open, and every page in it folds itself into a paper bird. They
 * come up out of it in a rush, go round you once in a ring, behind you and in
 * front, and fly back in between the covers one after another, the last of them
 * late and hurrying. The covers are bare while they are out. "Forty years!" says
 * MAUD when she has it. "And not a page torn."
 *
 * It is there beside the words and takes no time of its own: read on, and they
 * are all in at once. With less motion asked for the book is held up and that is
 * all. Pure: `ui/HandedOver.ts` draws it. `PAPER_BIRDS` false is a book.
 */
export const PAPER_BIRDS: boolean = true;

export const LIBRARY_BOOK: ItemId = 'library-book';

export const BIRDS = 22;
/** Held up shut for a moment, and then it falls open. */
export const FALLS_OPEN_MS = 140;
const OUT_FROM_MS = 220;
const OUT_EVERY_MS = 26;
const OUT_MS = 460;
const ROUND_MS = 1_750;
const HOME_FROM_MS = 1_750;
const HOME_EVERY_MS = 38;
const HOME_MS = 420;
/** The last one has not noticed. */
const LATE_MS = 420;
const FLAP_MS = 70;
/** Every page is back, and it shuts. */
export const ALL_HOME_MS = HOME_FROM_MS + (BIRDS - 1) * HOME_EVERY_MS + LATE_MS + HOME_MS;

export interface PaperBird {
  /** From the middle of the book, in whole pixels. */
  readonly x: number;
  readonly y: number;
  /** Wings up, level or down. */
  readonly wings: 0 | 1 | 2;
  readonly left: boolean;
  /** Going round the back of whoever has the book. */
  readonly behind: boolean;
}

/** A number of its own for each of them, the same every time. */
const own = (index: number, salt: number): number => {
  const turned = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return turned - Math.floor(turned);
};

const ring = (index: number, ms: number): { readonly x: number; readonly y: number; readonly angle: number } => {
  const angle = (ms / ROUND_MS + index / BIRDS + own(index, 1) * 0.04) * Math.PI * 2;
  // Two rings, one a little inside the other, and nobody quite level with the next.
  const far = index % 2 === 0 ? 1 : 0.7;
  return { x: Math.cos(angle) * 62 * far, y: 14 + Math.sin(angle) * 27 * far + Math.sin(ms / 130 + index * 2) * 2.5, angle };
};

const eased = (share: number): number => share * share * (3 - 2 * share);

/** Every bird in the air `ms` after the book was caught. */
export function paperBirdsAt(ms: number): readonly PaperBird[] {
  return Array.from({ length: BIRDS }, (_each, index) => index).flatMap((index) => {
    const left = ms - OUT_FROM_MS - index * OUT_EVERY_MS;
    const homes = ms - HOME_FROM_MS - index * HOME_EVERY_MS - (index === BIRDS - 1 ? LATE_MS : 0);
    if (left < 0 || homes >= HOME_MS) {
      return [];
    }
    const at = ring(index, ms);
    const away = homes > 0 ? 1 - eased(homes / HOME_MS) : eased(Math.min(1, left / OUT_MS));
    // Out by the top, whichever way it is going.
    const lift = homes > 0 ? 0 : -16 * Math.sin(Math.PI * Math.min(1, left / OUT_MS));
    const flap = Math.floor((ms + index * 37) / FLAP_MS) % 4;
    const goesLeft = Math.sin(at.angle) > 0;
    return [
      {
        x: Math.round(at.x * away),
        y: Math.round(at.y * away + lift),
        wings: (flap === 3 ? 1 : flap) as 0 | 1 | 2,
        left: homes > 0 ? at.x > 0 : goesLeft,
        behind: Math.sin(at.angle) < 0,
      },
    ];
  });
}

/** One of them, going right: `o` its edge, `w` the paper, `s` the fold in it. */
export const PAPER_BIRD: Readonly<Record<0 | 1 | 2, readonly string[]>> = {
  0: ['...oo....', '...owo...', 'oo.owwo..', 'owoowwwoo', '.owwwwwwo', '..osssoo.', '...ooo...'],
  1: ['.........', '..oooo...', 'oo.owwwo.', 'owooowwoo', '.owwwwwwo', '..osssoo.', '...ooo...'],
  2: ['.........', '.........', 'oo....oo.', 'owoooowwo', '.owwwwwoo', '..owwso..', '...oso...'],
};
export const PAPER_INKS: Readonly<Record<string, number>> = { o: 0x3a3048, w: 0xfffcf0, s: 0xc0b8cc };

/** The book lying open, from its middle: `o` its edge, `c` a cover, `b` the bare inside of one, and a page where a page is. */
export const OPEN_BOOK: readonly string[] = [
  '..ooooo...ooooo..',
  '.opppppo.opppppo.',
  'copppppsospppppoc',
  'coplllpsosplllpoc',
  'copppppsospppppoc',
  'coplllpsosplllpoc',
  'copppppsospppppoc',
  'coooooopopooooooc',
  'ccccccccocccccccc',
  'ooooooooooooooooo',
];
const BOOK_INKS: Readonly<Record<string, number>> = { o: 0x241f2e, c: 0xc08a4e, b: 0x8f6131, p: 0xfbf8ef, l: 0xb0a8b8, s: 0xd8d0d8 };
const PAGE_ROWS = 7;

/** How it is drawn with `out` of its pages, 0 to 1, in the air: bare from the top of it down. */
export function openBook(out: number): readonly string[] {
  return OPEN_BOOK.map((row, down) => (down < PAGE_ROWS && down < out * PAGE_ROWS ? row.replace(/[pls]/g, 'b') : row));
}

/** One picture of rows, a run of one ink at a time: a bird is a dozen rectangles and not sixty. */
function drawRows(bit: DrawsBit, rows: readonly string[], inks: Readonly<Record<string, number>>, left: number, top: number, turned = false): void {
  rows.forEach((row, down) => {
    for (let from = 0; from < row.length; ) {
      let to = from + 1;
      while (row[to] === row[from]) to += 1;
      if (row[from] !== '.') {
        bit(turned ? left + row.length - to : left + from, top + down, to - from, 1, inks[row[from]], 1);
      }
      from = to;
    }
  });
}

/** What the book does, held up (`feel/handedOver.ts`). */
export function bookFallsOpen(): Doing {
  const isOpen = (up: number, left: number): boolean => left === 1 && up >= FALLS_OPEN_MS && up < ALL_HOME_MS;
  return {
    hides: isOpen,
    draws: (bit, at: Place, up, left, behind) => {
      const birds = paperBirdsAt(up);
      if (isOpen(up, left)) {
        drawRows(bit, openBook(birds.length / BIRDS), BOOK_INKS, Math.round(at.x) - 8, Math.round(at.y) - 5);
      }
      for (const { x, y, wings, left: turned, behind: isBehind } of birds) {
        // Read on, they are all in at once.
        drawRows(isBehind ? behind : bit, PAPER_BIRD[wings], PAPER_INKS, Math.round(at.x + x * left) - 4, Math.round(at.y + y * left) - 3, turned);
      }
    },
  };
}
