import { fallFacing } from '../base/arenaDive';
import { WAVE_SHOWN_MS } from '../harbour/harbourLink';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { ARRIVAL_FALL_FROM_MS, TOUCH_DOWN_MS, arrivalPose } from '../world/raidArrival';

/**
 * Friends coming down into one raid, side by side.
 *
 * Every raid comes down on its landing's own tile, so two friends who jumped
 * together stood one on top of the other and each saw one person (two friends
 * on their first night, 23 Dec 2026). Now each has a seat of their own beside
 * the landing, and a friend is the first thing noticed: one who comes after
 * this player drops out of the sky beside them, one who was there already is
 * stood there, and either way they turn to this player with a hand up.
 *
 * Nothing new is sent for any of it. Each browser works its own seat out from
 * who is in the room, the same way round in every browser, and the greeting is
 * drawn from a friend having come, which each browser sees for itself.
 *
 * Phaser-free; `WorldScene` seats the player and draws the friends.
 */

/**
 * The seats, from the landing's own tile. A player's partner stands at their
 * right, or their left when that is taken, so the second player is at the
 * first one's left with the two partners on the outsides, and the third a tile
 * past the first one's partner: all in a row while there is room for one.
 */
const SEATS: readonly GridPosition[] = [
  { x: 0, y: 0 },
  { x: -1, y: 0 },
  { x: 2, y: 0 },
  { x: 0, y: 2 },
  { x: -1, y: 2 },
  { x: 2, y: 2 },
  { x: 0, y: -2 },
  { x: -1, y: -2 },
  { x: 2, y: -2 },
];

/** How many steps from the landing a seat may be: past this it is not beside anybody. */
const SEAT_STEPS = 4;

/** How near a landing somebody has to be to have just come down on to it. */
const LANDED_WITHIN = SEAT_STEPS;

const same = (a: GridPosition, b: GridPosition): boolean => a.x === b.x && a.y === b.y;

/**
 * Whether a tile is one of the seats beside a landing: where a partner never waits,
 * as a friend still on their way down would come down on top of it.
 */
export function isSeat(tile: GridPosition, landings: readonly GridPosition[]): boolean {
  return landings.some((landing) => SEATS.some((seat) => same(tile, { x: landing.x + seat.x, y: landing.y + seat.y })));
}

/** Every tile within `SEAT_STEPS` of the landing on foot, nearest first. */
function walkedTo(landing: GridPosition, open: (tile: GridPosition) => boolean): readonly GridPosition[] {
  const reached: GridPosition[] = [landing];
  const seen = new Set([`${landing.x},${landing.y}`]);
  let edge: GridPosition[] = [landing];
  for (let step = 0; step < SEAT_STEPS; step += 1) {
    const next: GridPosition[] = [];
    for (const { x, y } of edge) {
      for (const tile of [{ x: x - 1, y }, { x: x + 1, y }, { x, y: y + 1 }, { x, y: y - 1 }]) {
        const key = `${tile.x},${tile.y}`;
        if (!seen.has(key) && open(tile)) {
          seen.add(key);
          next.push(tile);
        }
      }
    }
    reached.push(...next);
    edge = next;
  }
  return reached;
}

export interface Landing {
  /** The tile the raid comes down on. */
  readonly at: GridPosition;
  /** This player, and everybody else in the room, by id. */
  readonly me: string;
  readonly others: readonly string[];
  /** Where the others already on the map stand. */
  readonly standing: readonly GridPosition[];
  /** Ground that can be walked over. */
  readonly open: (tile: GridPosition) => boolean;
  /** Ground somebody can come down on: open, with nothing there a raid is for. */
  readonly clear: (tile: GridPosition) => boolean;
}

/**
 * Where this player comes down. Two browsers jumping in the same moment have
 * not heard of each other's landing yet, so the seat goes by everybody's ids
 * in order, which is the same order in both; and a seat somebody is already
 * standing on is passed over for the next. With nowhere to stand beside the
 * landing it is the landing itself, as it always was.
 */
export function seatAmongFriends({ at, me, others, standing, open, clear }: Landing): GridPosition {
  if (others.length === 0) {
    return at;
  }
  const near = walkedTo(at, open);
  const wanted = SEATS.map((seat) => ({ x: at.x + seat.x, y: at.y + seat.y })).filter((seat) => near.some((tile) => same(tile, seat)));
  const seats = [...wanted, ...near.filter((tile) => !wanted.some((seat) => same(seat, tile)))].filter(
    (tile) => same(tile, at) || clear(tile),
  );
  const mine = [me, ...others].sort().indexOf(me);
  const free = (tile: GridPosition): boolean => !standing.some((other) => same(other, tile));
  return seats.slice(mine).find(free) ?? seats.find(free) ?? at;
}

/** Whether somebody standing here can have just come down on one of these landings. */
export const justLandedAt = (tile: GridPosition, landings: readonly GridPosition[]): boolean =>
  landings.some((landing) => Math.abs(landing.x - tile.x) + Math.abs(landing.y - tile.y) <= LANDED_WITHIN);

/** How a friend is drawn while they come down and say hello. */
export interface FriendPose {
  /** How far above their tile they are, and their partner above its own. */
  readonly lift: number;
  readonly heelLift: number;
  /** Which way they are turned, over what the room says: over and over in the air, then to this player. */
  readonly facing: Direction | null;
  /** Whether their hand is up. */
  readonly waving: boolean;
  /** How long since they touched down, for the dust of it: null in the air, and for whoever was there first. */
  readonly sinceLanding: number | null;
}

/** The way from one tile to another, by the longer side of it; null on the one tile. */
function towards(from: GridPosition, to: GridPosition): Direction | null {
  const across = to.x - from.x;
  const down = to.y - from.y;
  if (across === 0 && down === 0) {
    return null;
  }
  return Math.abs(across) >= Math.abs(down) ? (across > 0 ? 'right' : 'left') : down > 0 ? 'down' : 'up';
}

/**
 * Who has come to this raid, and when. Kept with the room and not in the
 * world, which is built again after every fight: a friend stood beside this
 * player all through one would otherwise come down out of the sky again.
 */
export class FriendLandings {
  /** When each friend here touches down, or did. */
  private readonly downAt = new Map<string, number>();
  private readonly down = new Set<string>();
  /** Who came down out of the sky, rather than being there first. */
  private readonly fell = new Set<string>();
  private looked = false;

  /**
   * Who is on the map this frame. Whoever is there at this player's first look
   * was there before them, and is stood there; anybody after that comes down,
   * where `falls` says they can have. Answers who touched down this frame.
   */
  public see(ids: readonly string[], nowMs: number, falls: (id: string) => boolean): readonly string[] {
    for (const id of this.downAt.keys()) {
      if (!ids.includes(id)) {
        this.downAt.delete(id);
        this.down.delete(id);
        this.fell.delete(id);
      }
    }
    for (const id of ids) {
      if (!this.downAt.has(id)) {
        const fall = this.looked && falls(id);
        this.downAt.set(id, fall ? nowMs + TOUCH_DOWN_MS - ARRIVAL_FALL_FROM_MS : nowMs);
        (fall ? this.fell : this.down).add(id);
      }
    }
    this.looked = true;
    const landed = ids.filter((id) => !this.down.has(id) && nowMs >= this.downAt.get(id)!);
    landed.forEach((id) => this.down.add(id));
    return landed;
  }

  /** How this friend is drawn now, or null once they have come and said hello. */
  public poseOf(id: string, tile: GridPosition, player: GridPosition, nowMs: number): FriendPose | null {
    const downAt = this.downAt.get(id);
    if (downAt === undefined || nowMs >= downAt + WAVE_SHOWN_MS) {
      return null;
    }
    const sinceLanding = nowMs - downAt;
    if (sinceLanding < 0) {
      const pose = arrivalPose(TOUCH_DOWN_MS + sinceLanding);
      return { lift: pose.height, heelLift: pose.partnerHeight, facing: fallFacing(TOUCH_DOWN_MS + sinceLanding), waving: false, sinceLanding: null };
    }
    const heelLift = this.fell.has(id) ? arrivalPose(TOUCH_DOWN_MS + sinceLanding).partnerHeight : 0;
    return { lift: 0, heelLift, facing: towards(tile, player), waving: true, sinceLanding: this.fell.has(id) ? sinceLanding : null };
  }

  /** Out of the room: the next raid with friends is a new one. */
  public clear(): void {
    this.downAt.clear();
    this.down.clear();
    this.fell.clear();
    this.looked = false;
  }
}
