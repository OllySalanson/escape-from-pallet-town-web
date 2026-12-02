import type { HonourId } from '../look/gymHonours';
import type { DojoClassId } from '../arena/dojoRecord';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { STEP_DURATION_MS } from '../movement/stepClock';
import type { FollowerSpeciesId } from '../base/partner';
import type { PackItemId } from '../items/items';
import type { DressedLook } from '../look/look';
import type { HarbourMove, HarbourPlace } from './harbourProtocol';

/**
 * Everybody else in THE HARBOUR, as this browser has heard them: where each one
 * is, the steps they have taken that have not been walked on this screen yet,
 * and where they are on the way between two tiles.
 *
 * Steps arrive a few at a time (`HARBOUR_SEND_EVERY_MS`), so a figure is walked
 * through them at the game's own pace - one tile a `STEP_DURATION_MS` - rather
 * than jumping to the last one, and walked faster while it is more than a
 * couple of steps behind, so it never falls further behind than a message.
 * Anything that is not a step - a tile that is not next to the last, a long
 * backlog, a different place - is a jump: the figure is simply there.
 *
 * Each figure also remembers the last tile it walked off, which is where the
 * partner at its heel stands (`base/partner.ts`: a partner only ever steps onto
 * the tile its player has just left), so another player's Pokemon walks the
 * same trail behind them on this screen as it does on theirs.
 *
 * Phaser-free, so it is tested on its own; `harbourFigures.ts` draws it.
 */

/** Steps behind beyond which a figure walks twice as fast to catch up. */
export const CATCH_UP_AFTER_STEPS = 2;

/** Steps behind beyond which it stops walking and is just there. */
export const JUMP_AFTER_STEPS = 12;

/** One other player, as drawn this frame. */
export interface HarbourFigure<P extends string = HarbourPlace> {
  readonly id: string;
  readonly place: P;
  /** The tile it stands on, or is leaving. */
  readonly tile: GridPosition;
  /** The tile it is walking onto, if it is between two. */
  readonly toward: GridPosition | null;
  /** How far along the step it is, 0 to 1. */
  readonly progress: number;
  readonly facing: Direction;
  /** The kind of Pokemon at its heel, if it has one. */
  readonly partner?: FollowerSpeciesId;
  /** Whether that partner is shiny. */
  readonly partnerShiny?: boolean;
  /** What it wears, if it is not the classic look. */
  readonly look?: DressedLook;
  /** The pack on its back, if it has one. */
  readonly pack?: PackItemId;
  /** The gym honours it wears (`../look/gymHonours`), if any. */
  readonly honours?: readonly HonourId[];
  /** Its class in THE BATTLE ARENA, if it has fought there. */
  readonly dojoClass?: DojoClassId;
  /** The tile it last walked off - where its partner stands - or null since it was last put somewhere. */
  readonly behind: GridPosition | null;
}

interface Walker<P extends string> {
  id: string;
  place: P;
  tile: GridPosition;
  queue: GridPosition[];
  progress: number;
  facing: Direction;
  /** The facing to turn to once the queue is walked. */
  endFacing: Direction;
  partner?: FollowerSpeciesId;
  partnerShiny?: boolean;
  look?: DressedLook;
  pack?: PackItemId;
  honours?: readonly HonourId[];
  dojoClass?: DojoClassId;
  behind: GridPosition | null;
  /** Refused its next step this frame (`advance`): standing still, not walking on the spot. */
  waiting?: boolean;
}

const adjacent = (a: GridPosition, b: GridPosition): boolean => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
const same = (a: GridPosition, b: GridPosition): boolean => a.x === b.x && a.y === b.y;

function directionOf(from: GridPosition, to: GridPosition): Direction | null {
  if (to.x > from.x) return 'right';
  if (to.x < from.x) return 'left';
  if (to.y > from.y) return 'down';
  if (to.y < from.y) return 'up';
  return null;
}

export class HarbourCrowd<P extends string = HarbourPlace> {
  private readonly walkers = new Map<string, Walker<P>>();

  /** Somebody walked: their steps are queued, or they are put where a jump puts them. */
  public hear(move: HarbourMove<P>): void {
    const walker = this.walkers.get(move.from);
    const [first] = move.path;
    if (!walker || walker.place !== move.place || !first) {
      const last = move.path[move.path.length - 1] ?? first ?? { x: 0, y: 0 };
      this.walkers.set(move.from, {
        id: move.from,
        place: move.place,
        tile: { ...last },
        queue: [],
        progress: 0,
        facing: move.facing,
        endFacing: move.facing,
        partner: move.partner,
        partnerShiny: move.partnerShiny,
        look: move.look,
        pack: move.pack,
        honours: move.honours,
        dojoClass: move.dojoClass,
        behind: null,
      });
      return;
    }
    walker.partner = move.partner;
    walker.partnerShiny = move.partnerShiny;
    walker.look = move.look;
    walker.pack = move.pack;
    walker.honours = move.honours;
    walker.dojoClass = move.dojoClass;
    // The newest tile already queued (or stood on), which the path continues from.
    let end = walker.queue[walker.queue.length - 1] ?? walker.tile;
    for (const tile of move.path) {
      if (same(tile, end)) {
        continue;
      }
      if (!adjacent(tile, end)) {
        // Not a step from where they were: a jump, to the end of what was said.
        const last = move.path[move.path.length - 1];
        walker.tile = { ...last };
        walker.queue = [];
        walker.progress = 0;
        walker.facing = move.facing;
        walker.endFacing = move.facing;
        walker.behind = null;
        return;
      }
      walker.queue.push({ ...tile });
      end = tile;
    }
    if (walker.queue.length > JUMP_AFTER_STEPS) {
      // On to the last tile said, with the one before it the tile it walked off.
      walker.behind = walker.queue[walker.queue.length - 2] ?? null;
      walker.tile = walker.queue[walker.queue.length - 1]!;
      walker.queue = [];
      walker.progress = 0;
      walker.facing = move.facing;
    }
    walker.endFacing = move.facing;
    if (walker.queue.length === 0) {
      walker.facing = move.facing;
    }
  }

  /** Somebody said where they are without walking there: a jump if it is somewhere else. */
  public at(id: string, place: P): void {
    const walker = this.walkers.get(id);
    if (walker && walker.place === place) {
      return;
    }
    if (walker) {
      // Gone to another place: drawn nowhere until they say where they stand in it.
      this.walkers.delete(id);
    }
  }

  /**
   * Somebody stops where they are: the step they are on is finished, the rest
   * of what was heard dropped, and they turn to face this way.
   */
  public halt(id: string, facing: Direction): void {
    const walker = this.walkers.get(id);
    if (!walker) {
      return;
    }
    walker.queue = walker.queue.slice(0, 1);
    walker.endFacing = facing;
    if (walker.queue.length === 0) {
      walker.facing = facing;
    }
  }

  /**
   * Somebody this browser walks itself goes another way: what was queued is
   * dropped for these steps from where they stand. Not between two tiles, where
   * the step they are on has to finish first.
   */
  public reroute(id: string, path: readonly GridPosition[]): void {
    const walker = this.walkers.get(id);
    if (walker && walker.progress === 0) {
      walker.queue = path.map((tile) => ({ ...tile }));
      walker.waiting = false;
    }
  }

  /** Somebody left the harbour. */
  public forget(id: string): void {
    this.walkers.delete(id);
  }

  /** Everybody, when this browser stops listening. */
  public clear(): void {
    this.walkers.clear();
  }

  /** The tile somebody is walking to in the end - the last step heard - or null for somebody not heard of. */
  public headingTo(id: string): GridPosition | null {
    const walker = this.walkers.get(id);
    if (!walker) {
      return null;
    }
    return { ...(walker.queue[walker.queue.length - 1] ?? walker.tile) };
  }

  /** How many steps somebody has queued and not yet walked: none for somebody not heard of. */
  public queued(id: string): number {
    return this.walkers.get(id)?.queue.length ?? 0;
  }

  /** Everybody this browser knows of, by id. */
  public ids(): readonly string[] {
    return [...this.walkers.keys()];
  }

  /**
   * Moves every figure on by a frame. `mayStep`, for figures this browser walks
   * itself, is asked before a figure sets foot on a new tile; one it refuses
   * waits where it stands for the frame. Nobody's real steps are ever refused.
   */
  public advance(deltaMs: number, mayStep: ((id: string, tile: GridPosition) => boolean) | null = null): void {
    for (const walker of this.walkers.values()) {
      let left = deltaMs;
      while (left > 0 && walker.queue.length > 0) {
        const pace = walker.queue.length > CATCH_UP_AFTER_STEPS ? 2 : 1;
        const next = walker.queue[0];
        walker.waiting = walker.progress === 0 && mayStep !== null && !mayStep(walker.id, next);
        if (walker.waiting) {
          break;
        }
        walker.facing = directionOf(walker.tile, next) ?? walker.facing;
        const needed = ((1 - walker.progress) * STEP_DURATION_MS) / pace;
        if (left >= needed) {
          left -= needed;
          walker.behind = walker.tile;
          walker.tile = next;
          walker.queue.shift();
          walker.progress = 0;
        } else {
          walker.progress += (left * pace) / STEP_DURATION_MS;
          left = 0;
        }
      }
      if (walker.queue.length === 0) {
        walker.facing = walker.endFacing;
      }
    }
  }

  /** The figures standing in one place, to be drawn there. */
  public figuresIn(place: P): readonly HarbourFigure<P>[] {
    return [...this.walkers.values()]
      .filter((walker) => walker.place === place)
      .map((walker) => ({
        id: walker.id,
        place: walker.place,
        tile: { ...walker.tile },
        toward: walker.queue[0] && !walker.waiting ? { ...walker.queue[0] } : null,
        progress: walker.queue[0] && !walker.waiting ? walker.progress : 0,
        facing: walker.facing,
        ...(walker.partner ? { partner: walker.partner } : {}),
        ...(walker.partner && walker.partnerShiny ? { partnerShiny: true } : {}),
        ...(walker.look ? { look: walker.look } : {}),
        ...(walker.pack ? { pack: walker.pack } : {}),
        ...(walker.honours && walker.honours.length > 0 ? { honours: walker.honours } : {}),
        ...(walker.dojoClass ? { dojoClass: walker.dojoClass } : {}),
        behind: walker.behind ? { ...walker.behind } : null,
      }));
  }
}
