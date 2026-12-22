import type Phaser from 'phaser';
import { paintPixelArt } from '../base/shinyGlint';
import type { GridPosition } from '../movement/gridMovement';

/**
 * A find lying hidden catches the light now and then.
 *
 * FireRed hides an item in a tile and leaves it to the Itemfinder. Here a
 * hidden find is picked up by stepping onto it, and with nothing at all drawn
 * there it read as a thing out of thin air (Olly, 9 Dec 2026: "I keep finding
 * items when they're not actually on the ground"). So each one glints: one
 * small silver star on its tile, there and gone in under half a second, every
 * few seconds. Most of the time there is nothing, so it is found by somebody
 * looking and is never pointed at.
 *
 * It is told apart from the map's other lights at a glance. A shiny's stars
 * are gold, three at a time, round a head (`base/shinyGlint.ts`); the
 * shimmering grass is three white crosses that never go out; a prize's light
 * is a gold star that never goes out, with its name beside it. This is one
 * silver star, the smallest of them, on the ground, and mostly not there.
 *
 * Each spot keeps a beat of its own, worked out from where it lies, so two
 * lying near each other never wink together. A secret's nook never glints,
 * because its clue is how it is found (`secrets.ts`); and no spot glints with
 * reduced motion asked for (`WorldScene.createLoot`).
 */

/** The two pictures of a glint, in `HIDDEN_GLINT_INKS`: `.` is nothing. Each is square and odd, so it has a middle pixel. */
export const HIDDEN_GLINT_ART = {
  spark: [
    '..k..',
    '.ksk.',
    'kswsk',
    '.ksk.',
    '..k..',
  ],
  star: [
    '....k....',
    '...ksk...',
    '...ksk...',
    '.kkswskk.',
    'ksswwwssk',
    '.kkswskk.',
    '...ksk...',
    '...ksk...',
    '....k....',
  ],
} as const satisfies Record<string, readonly string[]>;

export type HiddenGlintFrame = keyof typeof HIDDEN_GLINT_ART;

/**
 * A dark rim, silver and a white heart. The rim is the shimmering grass's,
 * because a light with no rim was lost on the vale's pale grass, sand and
 * snow; the silver is what tells it from a shiny's gold.
 */
export const HIDDEN_GLINT_INKS: Readonly<Record<string, number>> = {
  k: 0x1e3a5f,
  s: 0xc8dcf0,
  w: 0xffffff,
};

/** A spot glints this often. */
export const HIDDEN_GLINT_EVERY_MS = 4_800;
/** How long one glint lives: a spark, a star, a spark, a third of it each. Longer than a test-mode frame, so the star is drawn on every beat. */
export const HIDDEN_GLINT_LIFE_MS = 420;

/** As many glints as fit end to end in one beat: a spot winks in one of these turns. */
const TURNS = Math.floor(HIDDEN_GLINT_EVERY_MS / HIDDEN_GLINT_LIFE_MS);

/**
 * Where in the beat a spot at `position` winks, from the map's first frame.
 * Its turn steps two on for every tile east and three for every tile south,
 * which no number of tiles up to two either way brings back round to the same
 * turn: two spots that close are never lit at once.
 */
export function hiddenGlintBeat(position: GridPosition): number {
  const turn = (((position.x * 2 + position.y * 3) % TURNS) + TURNS) % TURNS;
  return Math.floor((turn * HIDDEN_GLINT_EVERY_MS) / TURNS);
}

/** What a spot on `beatMs` shows `ms` into the map: nothing, most of the time. */
export function hiddenGlintAt(ms: number, beatMs: number): HiddenGlintFrame | null {
  const into = (((ms + beatMs) % HIDDEN_GLINT_EVERY_MS) + HIDDEN_GLINT_EVERY_MS) % HIDDEN_GLINT_EVERY_MS;
  if (into >= HIDDEN_GLINT_LIFE_MS) {
    return null;
  }
  return Math.floor((into * 3) / HIDDEN_GLINT_LIFE_MS) === 1 ? 'star' : 'spark';
}

interface Spot {
  readonly x: number;
  readonly y: number;
  readonly depth: number;
  readonly beatMs: number;
  graphics?: Phaser.GameObjects.Graphics;
  frame: HiddenGlintFrame | null;
}

/**
 * The glints of a map's hidden finds, drawn. The scene adds a spot as it lays
 * the find, takes it off when the find is picked up, and tells it every frame
 * how long has passed. A spot's picture is made the first time it glints.
 */
export class HiddenGlints {
  private readonly spots = new Map<string, Spot>();
  private readonly scene: Phaser.Scene;
  private ms = 0;

  public constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** A find lying hidden at the middle of a tile, `x`, `y` in world pixels, drawn at `depth`. */
  public add(id: string, position: GridPosition, x: number, y: number, depth: number): void {
    this.remove(id);
    this.spots.set(id, { x, y, depth, beatMs: hiddenGlintBeat(position), frame: null });
  }

  /** The find was picked up: it never glints again. */
  public remove(id: string): void {
    this.spots.get(id)?.graphics?.destroy();
    this.spots.delete(id);
  }

  public update(deltaMs: number): void {
    this.ms += deltaMs;
    for (const spot of this.spots.values()) {
      const frame = hiddenGlintAt(this.ms, spot.beatMs);
      if (frame === spot.frame) {
        continue;
      }
      spot.frame = frame;
      if (!frame) {
        spot.graphics?.setVisible(false);
        continue;
      }
      const graphics = spot.graphics ?? (spot.graphics = this.scene.add.graphics().setPosition(spot.x, spot.y).setDepth(spot.depth));
      paintPixelArt(graphics, HIDDEN_GLINT_ART[frame], HIDDEN_GLINT_INKS);
      graphics.setVisible(true);
    }
  }

  /** What is glinting this frame and where its middle is, for a playtest driver. */
  public get lit(): readonly { readonly id: string; readonly x: number; readonly y: number; readonly frame: HiddenGlintFrame }[] {
    return [...this.spots].flatMap(([id, spot]) => (spot.frame ? [{ id, x: spot.x, y: spot.y, frame: spot.frame }] : []));
  }

  public destroy(): void {
    for (const spot of this.spots.values()) {
      spot.graphics?.destroy();
    }
    this.spots.clear();
  }
}
