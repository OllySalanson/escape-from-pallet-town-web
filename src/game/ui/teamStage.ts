/**
 * Where YOUR TEAM's Pokémon stand on its stage (`teamView.ts`), worked out
 * from the room the stage has once it is drawn (`MenuOverlay.onMeasure`).
 *
 * Every one going gets a place of its own - a cell - and stands in the middle
 * of it on its own platform, with its plate under it. Cells never overlap, so
 * neither do the Pokémon, their platforms or their plates, and the field the
 * cells are laid in is the stage less the card's side, so the card covers
 * none of them. What is chosen, biggest first, is how big the team is drawn
 * (a whole number of screen pixels to the sprite's pixel, so it stays crisp),
 * then how few rows it stands in, then how much each plate says.
 *
 * The answer was a stylesheet that guessed: a fixed place per Pokémon a third
 * the width of its platform, so two ran their platforms together, three put the
 * first off the stage's side, and four or more stood every other one a row
 * back with its plate hidden (the captain's screenshot of 28 Nov 2026,
 * `docs/screens/team-platforms/`).
 */

/** The front sprites' box, in the sprite's own pixels. */
export const SPRITE_ART = 64;
/** The battle's platform (`public/assets/battle/platform.png`), in its own pixels. */
export const PLATFORM_ART_WIDTH = 131;
export const PLATFORM_ART_HEIGHT = 42;
/**
 * The narrowest a platform is cut to, in the sprite's pixels: a little wider
 * than the sprite, so it still reads as ground under it - or, squeezed, as wide
 * as the sprite. A platform is cut narrower by leaving out its middle columns
 * (`.team-mound`).
 */
export const PLATFORM_ART_NARROWEST = 72;
export const PLATFORM_ART_SQUEEZED = 64;
/** The narrowest a squeezed plate is cut to, in game pixels, its name ending in an ellipsis. */
export const PLATE_CUT_NARROWEST = 40;
/** How far above its platform's foot a Pokémon's feet are, in its own pixels: as the battle stands the foe. */
export const FOOT_ART = 17;
/** A plate's height in game pixels, and how far its top comes up over its platform's front rim. */
export const PLATE_HEIGHT = 14;
export const PLATE_OVER_PLATFORM = 8;
/**
 * Between two cells across, and between two rows, in game pixels. The field's
 * own padding (`.team-line`) keeps room at its foot for the plates' shade and
 * at its head for the chosen one's lift.
 */
export const CELL_GAP = 4;
export const ROW_GAP = 3;
/** The most a team is drawn at: twice the art, as big as a fight draws a foe. */
export const LARGEST_ART = 2;
/** The most rows a team stands in. */
export const MOST_ROWS = 3;

/**
 * How much a plate says: name, level and health; name and level; the name
 * alone; or the name cut to its cell. `cut` is the squeeze, tried at the art's
 * own size before the team is drawn any smaller than that: a long name beside
 * the partner's rosette is wider than a third of 800x600's field.
 */
export type PlateWords = 'full' | 'level' | 'name' | 'cut';
export const PLATE_WORDS: readonly PlateWords[] = ['full', 'level', 'name', 'cut'];
/** What is measured: a cut plate is as wide as its cell lets it be. */
export type MeasuredPlateWords = Exclude<PlateWords, 'cut'>;
export const MEASURED_PLATE_WORDS: readonly MeasuredPlateWords[] = ['full', 'level', 'name'];

export interface TeamStageRoom {
  /** The field the team stands in, in game pixels. */
  readonly width: number;
  readonly height: number;
  /** Screen pixels to a game pixel (`--u`). */
  readonly unit: number;
  /** Each plate's width, in game pixels, for each amount it may say. */
  readonly plates: Readonly<Record<MeasuredPlateWords, readonly number[]>>;
}

export interface TeamStagePlan {
  /** Screen pixels to one of the sprite's pixels: a whole number, so the art stays crisp. */
  readonly zoom: number;
  /** How many stand in each row, the back row first. */
  readonly rows: readonly number[];
  /** A cell's width, in screen pixels. */
  readonly cellWidth: number;
  /** A row's height, in screen pixels. */
  readonly rowHeight: number;
  /** The platform's width, in the sprite's pixels: an even number, as many columns kept from each end. */
  readonly platformArt: number;
  readonly plates: PlateWords;
  /** Whether it fits at all; a field too small for anything is given the smallest plan. */
  readonly fits: boolean;
}

/** A row's height in game pixels, for a team drawn at `art` game pixels to the sprite's pixel. */
export function rowHeight(art: number): number {
  return PLATE_HEIGHT - PLATE_OVER_PLATFORM + (FOOT_ART + SPRITE_ART) * art;
}

/** `count` split into `rows` as evenly as can be, the shorter rows at the back. */
export function rowsOf(count: number, rows: number): number[] {
  const each = Math.floor(count / rows);
  const longer = count % rows;
  return Array.from({ length: rows }, (_, row) => each + (row >= rows - longer ? 1 : 0));
}

/** The plan for `count` Pokémon in `room`, or the smallest one when nothing fits. */
export function planTeamStage(count: number, room: TeamStageRoom): TeamStagePlan {
  const { unit } = room;
  const largestZoom = Math.max(1, Math.floor(LARGEST_ART * unit));
  let smallest: TeamStagePlan | undefined;
  for (let zoom = largestZoom; zoom >= 1; zoom -= 1) {
    const art = zoom / unit;
    // Squeezed only at the art's own size, never to keep it bigger than that.
    const words = PLATE_WORDS.filter((each) => each !== 'cut' || zoom === Math.round(unit));
    for (const plates of words) {
      const squeezed = plates === 'cut';
      const widest = squeezed ? PLATE_CUT_NARROWEST : Math.max(0, ...room.plates[plates].slice(0, count));
      const narrowest = squeezed ? PLATFORM_ART_SQUEEZED : PLATFORM_ART_NARROWEST;
      for (let rows = 1; rows <= Math.min(MOST_ROWS, Math.max(1, count)); rows += 1) {
        const across = rowsOf(Math.max(1, count), rows);
        const columns = Math.max(...across);
        const high = rows * rowHeight(art) + (rows - 1) * ROW_GAP;
        // Whole screen pixels, so no edge falls between two: a cell is two
        // grid columns and the gap between them (`fitTeamStage`).
        const half = Math.floor(((room.width - (columns - 1) * CELL_GAP) * unit / columns - CELL_GAP * unit) / 2);
        const cellWidth = 2 * half + CELL_GAP * unit;
        const platformArt = Math.min(PLATFORM_ART_WIDTH - 1, 2 * Math.floor(cellWidth / (2 * zoom)));
        const plan: TeamStagePlan = {
          zoom,
          rows: across,
          cellWidth,
          rowHeight: Math.ceil(rowHeight(art) * unit),
          platformArt: Math.max(narrowest, platformArt),
          plates,
          fits: false,
        };
        smallest = plan;
        if (high <= room.height && platformArt >= narrowest && widest * unit <= cellWidth) {
          return { ...plan, fits: true };
        }
      }
    }
  }
  return smallest!;
}

/**
 * Lays YOUR TEAM's stage out for the room it has: measures the field and each
 * plate, asks `planTeamStage`, and writes the plan as the stage's grid, every
 * stand's place in it, and the zoom and platform width the stylesheet draws
 * them at. Asked on every measure, so a window resized is laid out again.
 */
export function fitTeamStage(root: HTMLElement, unit: number): void {
  const line = root.querySelector<HTMLElement>('.team-line');
  if (!line || unit <= 0) {
    return;
  }
  const stands = [...line.querySelectorAll<HTMLElement>(':scope > .team-stand')];
  const style = getComputedStyle(line);
  const width = (line.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) / unit;
  const height = (line.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)) / unit;
  if (stands.length === 0 || width <= 0 || height <= 0) {
    return;
  }
  const plates = {} as Record<MeasuredPlateWords, number[]>;
  for (const words of MEASURED_PLATE_WORDS) {
    line.dataset.plates = words;
    plates[words] = stands.map((stand) => (stand.querySelector<HTMLElement>('.team-plate')?.offsetWidth ?? 0) / unit);
  }
  const plan = planTeamStage(stands.length, { width, height, unit, plates });
  line.dataset.plates = plan.plates;
  const columns = Math.max(...plan.rows);
  // Two grid columns a cell, so a shorter row stands centred under a longer one.
  const half = (plan.cellWidth - CELL_GAP * unit) / 2;
  line.style.columnGap = `${CELL_GAP * unit}px`;
  line.style.rowGap = `${ROW_GAP * unit}px`;
  line.style.gridTemplateColumns = `repeat(${columns * 2}, ${half}px)`;
  line.style.gridAutoRows = `${plan.rowHeight}px`;
  line.style.setProperty('--team-zoom', String(plan.zoom));
  line.style.setProperty('--team-art', `${plan.zoom}px`);
  line.style.setProperty('--team-platform', String(plan.platformArt));
  let index = 0;
  plan.rows.forEach((across, row) => {
    for (let place = 0; place < across; place += 1) {
      const stand = stands[index];
      index += 1;
      stand.style.gridRow = String(row + 1);
      stand.style.gridColumn = `${1 + columns - across + place * 2} / span 2`;
    }
  });
}
