/**
 * Oak's tale of THE RAID ARENA, told a line at a time as he walks the player
 * round the harbour (the captain, 12 Dec 2026: "Oak should just walk you ...
 * he'd take you to the place, and then you chat with the person, then he takes
 * you back, and maybe along the way, he can explain a bit of the backstory of
 * why the Raid Arena is there and why you need to go in, and what you can do in
 * the raid arena. And you can just say it as you're walking along").
 *
 * Said over his head as they go, as the harbour's quick phrases are said
 * (`speechBubble.ts`), so nothing stops for it and no box is pressed through:
 * a line a few strides long, and the next after a breath. A walk tells what
 * fits in it and no more - a line is begun only while there is walk enough
 * left to read it - and the rest waits for his next walk, so no walk is a wall
 * of words and the first missions' walks tell it between them. Each line is
 * told once per save, counted as it is shown (`RaidProgress.arenaTaleTold`),
 * so a walk never says again what an earlier one said, a reload included.
 *
 * The tale is the game's own: why the pit and the cloud, why the arena stands
 * round it, why anybody goes in, and what is there for them. Every thing it
 * says the arena does, the arena does - two telescopes stand at the rail and
 * see the whole vale (`ARENA_TELESCOPES`), and a mission's thing home lifts a
 * bank of the cloud (`harbourCloud.ts`) - and what the missions fetch is what
 * TEAM PLANET took: Joy's bag, the Bolthole's key, Oak's own parcel. It was a
 * storm that opened the pit and a cloud that swallowed the town, all by itself,
 * until 22 Dec 2026, and nobody who heard it could say who the baddies were:
 * it is somebody's doing now, and his first two lines say whose.
 */
export const ARENA_TALE: readonly string[] = [
  // The first mission's four walks: to Joy, on to the POLICEMAN, back to the
  // arena's door (why it stands there) and up its hall to the rail (why you jump).
  'TEAM PLANET live in that pit!',
  'Their cloud hid our town!',
  'So we built THE RAID ARENA!',
  'Jump in, bring things back!',
  // The later missions' walks, one or two lines each: what there is to find.
  'Your finds lift the cloud!',
  "Down there's GREYSTONE VALE.",
  'All they took is down there.',
  'Its telescopes see it all.',
  'Ah, but I do go on!',
];

/** The longest a line of the tale may be, so it reads in one look over a walking man's head. */
export const TALE_LINE_MOST = 30;

/** How long a line stays up: a moment to see it is there, and then its letters read. */
export function taleLineMs(line: string): number {
  return TALE_LINE_BASE_MS + line.length * TALE_LETTER_MS;
}

const TALE_LINE_BASE_MS = 800;
const TALE_LETTER_MS = 50;

/** The breath between one line going and the next coming up, and before the first: he sets off first. */
export const TALE_BREATH_MS = 350;

/**
 * How much of a line's time the walk must still have in it for the line to be
 * begun: the last strides into the spot are still walking, and the box that
 * opens there takes the bubble away.
 */
export const TALE_FITS = 0.8;

/** How many of the tale's lines a save has heard, read from what it holds: a whole number, no more than there are. */
export function taleToldFrom(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return undefined;
  }
  const told = Math.min(Math.max(Math.floor(value), 0), ARENA_TALE.length);
  return told > 0 ? told : undefined;
}

/**
 * The tale on one walk: which line is up over Oak, and when the next is due.
 * Fed the walk's frames and how much of it is left; it begins a line only
 * while that line fits (`TALE_FITS`), and says how many lines the save has
 * now heard as each is begun.
 */
export class WalkingTale {
  private toldValue: number;
  private showing: { readonly line: string; leftMs: number } | null = null;
  private breathMs: number;

  /** `running`, there is no breath before the first line: he is telling it as he sets off, or a run is over before it fits. */
  public constructor(told: number, running = false) {
    this.toldValue = Math.min(Math.max(told, 0), ARENA_TALE.length);
    this.breathMs = running ? 0 : TALE_BREATH_MS;
  }

  /** How many lines of the tale have been begun, on this walk and before it. */
  public get told(): number {
    return this.toldValue;
  }

  /** The line up over Oak, or null between lines. */
  public get line(): string | null {
    return this.showing?.line ?? null;
  }

  /**
   * A frame of the walk: the line up runs down, and the next begins once a
   * breath has gone by, if the walk has `walkLeftMs` enough left for it.
   * True when a line was begun this frame.
   */
  public frame(deltaMs: number, walkLeftMs: number): boolean {
    if (this.showing) {
      this.showing.leftMs -= deltaMs;
      if (this.showing.leftMs > 0) {
        return false;
      }
      this.showing = null;
      this.breathMs = TALE_BREATH_MS;
      return false;
    }
    this.breathMs -= deltaMs;
    if (this.breathMs > 0) {
      return false;
    }
    return this.begin(walkLeftMs);
  }

  /** The press that is read as "go on": the line up goes, and the next comes at once if it fits. True when one was begun. */
  public skip(walkLeftMs: number): boolean {
    this.showing = null;
    return this.begin(walkLeftMs);
  }

  /** The walk is over: whatever was up goes with it, told. */
  public end(): void {
    this.showing = null;
  }

  private begin(walkLeftMs: number): boolean {
    const line = ARENA_TALE[this.toldValue];
    if (line === undefined || walkLeftMs < taleLineMs(line) * TALE_FITS) {
      return false;
    }
    this.showing = { line, leftMs: taleLineMs(line) };
    this.toldValue += 1;
    return true;
  }
}
