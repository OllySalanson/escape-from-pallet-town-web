import { CAPITAL, FEET, LETTER_INK, PLATE, paintBoard, paintLetter, plateLetters, type Ink, type Put } from '../base/namePlateArt';

/**
 * Your name goes up over your own front door. It used to be asked on a brown
 * form that came down over JOY getting her bag back, with a line to type in and
 * five lines of small words: the one thing in the first ten minutes that looked
 * like a website (the judge, 22 Dec 2026).
 *
 * Now the plate on the house OAK has just given you is bare, and what you type
 * is nailed to it. A letter drops on with a knock and the board gives a pixel
 * under it; the ones already up shuffle along to make room; one taken back
 * falls off. A name somebody else has makes it shake its head, and it stays red
 * until it is changed. One that is yours has the light run along it.
 *
 * Pure: it is told the time and it draws. `base/namePlate.ts` hangs it.
 */

/** The picture round the board, so a letter can be seen coming and going. */
export const ROUND = { over: 14, under: 26, beside: 4 } as const;
export const PICTURE = { width: PLATE.width + ROUND.beside * 2, height: PLATE.height + ROUND.over + ROUND.under } as const;

/** One letter's drop, over before the next of somebody typing fast. */
const DROPS_FROM = 12;
export const DROP_MS = 110;
const KNOCK_MS = 55;
/** Chips of the wood, knocked out as it lands. */
const CHIPS_MS = 190;
/** One taken back, all the way down past the window boxes. */
export const FALL_MS = 320;
/** How fast the others shuffle along, a millisecond. */
const SHUFFLE = 0.03;
const SHAKE_MS = 300;
/** The light that runs along it. */
export const GLEAM_MS = 520;
const GLEAM_WIDE = 7;
/** A bare plate catches the sun now and then. */
export const GLINT_EVERY_MS = 4600;
/** Where the next letter goes: FireRed's own blink. */
const BLINK_MS = 420;

const CHIP: Ink = [200, 152, 88];
const TAKEN_INK: Ink = [208, 48, 40];
const GOLD: Ink = [224, 144, 16];
const MARK: Ink = [120, 120, 152];

interface Up {
  readonly char: string;
  x: number;
  to: number;
  width: number;
  ms: number;
}

interface Off {
  readonly char: string;
  readonly x: number;
  readonly ink: Ink;
  ms: number;
}

export class NameGoesUp {
  /** Being typed on: the mark shows where the next letter goes. */
  public asking = false;
  private up: Up[] = [];
  private off: Off[] = [];
  private knockMs = Infinity;
  private shakeMs = Infinity;
  private gleamMs = Infinity;
  private blinkMs = 0;
  private bareMs = 0;
  private taken = false;
  private changed = true;
  private readonly still: boolean;

  /** `still`: with less motion asked for everything is where it is going at once. */
  public constructor(name: string, still = false) {
    this.still = still;
    this.set(name);
  }

  public get name(): string {
    return this.up.map(({ char }) => char).join('');
  }

  /** The name as it stands, with nothing moving. */
  public set(name: string): void {
    this.up = plateLetters(name).map(({ char, x, width }) => ({ char, x, to: x, width, ms: Infinity }));
    this.off = [];
    this.taken = false;
    this.changed = true;
  }

  /** What has been typed now: how many letters more, or fewer. */
  public type(name: string): number {
    const before = this.up;
    let same = 0;
    const next = plateLetters(name);
    while (same < next.length && before[same]?.char === next[same].char) {
      same += 1;
    }
    if (same === next.length && same === before.length) {
      return 0;
    }
    if (!this.still) {
      this.off.push(...before.slice(same).map(({ char, x }) => ({ char, x, ink: this.ink, ms: 0 })));
    }
    this.up = next.map(({ char, x, width }, at) =>
      at < same ? { ...before[at], to: x, width, x: this.still ? x : before[at].x } : { char, x, to: x, width, ms: this.still ? Infinity : 0 },
    );
    this.taken = false;
    this.blinkMs = 0;
    this.changed = true;
    return next.length - before.length;
  }

  /** Not that one: it shakes its head, and is red until it is changed. */
  public refuse(): void {
    this.taken = this.up.length > 0;
    this.shakeMs = this.still ? Infinity : 0;
    this.changed = true;
  }

  /** It is yours: the light runs along it. */
  public shine(): void {
    this.gleamMs = this.still ? Infinity : 0;
    this.changed = true;
  }

  /** A frame. Whether there is anything new to draw. */
  public update(deltaMs: number): boolean {
    const was = this.changed || this.moving;
    const mark = this.markShows;
    for (const letter of this.up) {
      const landed = letter.ms >= DROP_MS;
      letter.ms += deltaMs;
      if (!landed && letter.ms >= DROP_MS) {
        this.knockMs = 0;
      }
      const left = (letter.to - letter.x) * Math.exp(-SHUFFLE * deltaMs);
      letter.x = Math.abs(left) < 0.5 ? letter.to : letter.to - left;
    }
    this.off = this.off.filter((letter) => (letter.ms += deltaMs) < FALL_MS);
    this.knockMs += deltaMs;
    this.shakeMs += deltaMs;
    this.gleamMs += deltaMs;
    this.blinkMs += deltaMs;
    this.bareMs = this.up.length || this.asking || this.still ? 0 : this.bareMs + deltaMs;
    if (this.bareMs >= GLINT_EVERY_MS) {
      this.bareMs = 0;
      this.gleamMs = 0;
    }
    this.changed = false;
    return was || this.moving || this.markShows !== mark;
  }

  /** Where the mark is, or null with no room for another letter or nobody typing. */
  private get markShows(): number | null {
    if (!this.asking || Math.floor(this.blinkMs / BLINK_MS) % 2 === 1) {
      return null;
    }
    const last = this.up.at(-1);
    const x = last ? Math.round(last.x) + last.width + 1 : Math.round(PLATE.width / 2) - 1;
    return x + 2 <= PLATE.width - 3 ? x : null;
  }

  private get moving(): boolean {
    return (
      this.off.length > 0 ||
      this.knockMs < CHIPS_MS ||
      this.shakeMs < SHAKE_MS ||
      this.gleamMs < GLEAM_MS ||
      this.up.some(({ x, to, ms }) => x !== to || ms < DROP_MS + CHIPS_MS)
    );
  }

  private get ink(): Ink {
    return this.taken ? TAKEN_INK : LETTER_INK;
  }

  /** How far the board is from where it hangs. */
  private get moved(): { readonly x: number; readonly y: number } {
    return {
      x: this.shakeMs < SHAKE_MS ? [2, -2, 2, -1, 1, 0][Math.floor((this.shakeMs / SHAKE_MS) * 6)] : 0,
      y: this.knockMs < KNOCK_MS ? 1 : 0,
    };
  }

  /** The picture, `PICTURE` in size, with the board `ROUND` in from its top left. */
  public draw(put: Put): void {
    const moved = this.moved;
    const inside: Put = (x, y, ink) => {
      if (x >= 0 && y >= 0 && x < PICTURE.width && y < PICTURE.height) {
        put(x, y, ink);
      }
    };
    const at = (dx: number, dy: number): Put => (x, y, ink) => inside(x + dx, y + dy, ink);
    const board = at(ROUND.beside + moved.x, ROUND.over + moved.y);
    const light = -GLEAM_WIDE + ((PLATE.width + GLEAM_WIDE * 2) * this.gleamMs) / GLEAM_MS;
    const lit = (x: number, y: number): boolean => this.gleamMs < GLEAM_MS && Math.abs(x + y / 2 - light) < GLEAM_WIDE / 2;
    const paler = (part: number): number => Math.round(part + (255 - part) * 0.7);
    paintBoard((x, y, ink) => board(x, y, lit(x, y) ? [paler(ink[0]), paler(ink[1]), paler(ink[2])] : ink));
    const mark = this.markShows;
    if (mark !== null) {
      for (let row = 0; row < CAPITAL * 2; row += 1) {
        board(mark + (row % 2), FEET - CAPITAL + Math.floor(row / 2), MARK);
      }
    }
    for (const { char, x, ms } of this.up) {
      const share = Math.min(1, ms / DROP_MS);
      const drop = Math.round(DROPS_FROM * (1 - share * share));
      paintLetter((px, py, ink) => board(px, py, lit(px, py) ? GOLD : ink), char, Math.round(x), drop, this.ink);
    }
    // In front of the house rather than on the board.
    const air = at(ROUND.beside, ROUND.over);
    for (const { x, width, ms } of this.up) {
      const since = (ms - DROP_MS) / CHIPS_MS;
      if (since > 0 && since < 1) {
        const out = 1 + Math.round(5 * since);
        const down = Math.round(6 * since * since - 3 * since);
        air(Math.round(x) - out, FEET + down, CHIP);
        air(Math.round(x) + width - 2 + out, FEET + down, CHIP);
      }
    }
    for (const { char, x, ink, ms } of this.off) {
      const share = ms / FALL_MS;
      paintLetter(air, char, Math.round(x + 2 * share), -Math.round((ROUND.under + CAPITAL) * share * share), ink);
    }
  }
}
