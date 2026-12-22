import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import type { WorldEntity } from './npcs';
import { PURSUIT_STRIDE_MS, PURSUIT_TILE_MS, pursuitStep, type Pursuit } from './fledPursuit';

/**
 * Townsfolk who shift and turn on their own small schedules.
 *
 * Four figures standing perfectly still is the clearest "this is a mock-up"
 * tell the overworld has left, and the fix is small - but it is the one kind of
 * small change that can quietly break a map, because a figure blocks its own
 * tile and a map is judged as a network of passages. So a beat is authored
 * rather than wandered: `NpcIdle.roam` is the whole set of tiles a person may
 * ever stand on besides the one they were placed on, `mapStructure.testkit.ts`
 * holds every map with **all** of them solid at once - which is stricter than
 * any single position the game can actually be in - and this module never
 * invents a tile that is not on that list.
 *
 * Trainers deliberately have no beat. A watch is authored from a trainer's
 * position and facing and is the price on a route; a trainer who turned would
 * move the ground the player is being charged for.
 *
 * Nothing here knows about Phaser or about time of day: it is handed a frame's
 * milliseconds and answers with where everybody now stands, so the rules are
 * held in `npcIdle.test.ts` rather than watched on a screen. That is the same
 * shape `cutscene/cutscene.ts` has, and deliberately so - but it is not a
 * cutscene and could not be one. A cutscene is a finite authored list that owns
 * the frame, locks the player out and stops the raid clock until it is `done`,
 * and `checkCutscene` caps its self-running time at two seconds. A beat is
 * endless, runs *while* the player walks, and must never take the frame or a
 * millisecond of the clock. What the two do share is how a figure is put on the
 * map: `idleFrames()` answers in fractional tiles exactly as `CutsceneActorFrame`
 * does, and `WorldScene.placeFigure()` is the one place either of them is drawn.
 */

export interface NpcIdle {
  /**
   * Tiles besides the authored one this person drifts onto. Each must be one
   * orthogonal step from another tile of the beat, because a beat is walked.
   */
  readonly roam?: readonly GridPosition[];
  /** The ways they look while standing. The authored facing is always one of them. */
  readonly glances?: readonly Direction[];
  /**
   * Milliseconds between beats. Authored per person, and never a round number
   * shared with a neighbour: two townsfolk on the same beat march in step, and
   * a street of people moving together reads as a machine rather than a place.
   */
  readonly beatMs: number;
}

export interface IdleFigure {
  readonly id: string;
  readonly position: GridPosition;
  readonly facing: Direction;
  readonly idle: NpcIdle;
  /** Every tile this figure may stand on, the authored one first. */
  readonly beat: readonly GridPosition[];
  /** Every way this figure may look, the authored one first. */
  readonly glances: readonly Direction[];
  /** Milliseconds left before the next beat. */
  readonly untilBeatMs: number;
  /**
   * The step being walked: the tile behind the figure, and how far through the
   * stride it is. A figure owns both ends of its step until it is over, which
   * is what stops the player being let through the tile it is crossing.
   */
  readonly walk: { readonly from: GridPosition; readonly elapsedMs: number } | null;
  /** Where a figure the player walked into is stepping aside to, on its next beat (`giveWay`). */
  readonly stepAsideTo?: GridPosition;
  /**
   * A standing Pokemon the player ran from, following them on its lead and
   * then going home (`fledPursuit.ts`); gone once it is home again.
   */
  readonly pursuit?: Pursuit;
  /** How long one stride takes this figure, when it is not `IDLE_STEP_MS`. */
  readonly stepMs?: number;
}

/**
 * One figure this instant, in fractional tiles - the same answer
 * `CutsceneActorFrame` gives, so the scene draws both the same way.
 */
export interface IdleFigureFrame {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly facing: Direction;
  /** True while the figure is between two tiles, so it is drawn mid-stride. */
  readonly striding: boolean;
}

/**
 * What a walked tile costs a townsperson, in game time.
 *
 * The player's own `STEP_DURATION_MS`, slowed by half: somebody drifting about
 * their own square should never look like they are going anywhere.
 */
export const IDLE_STEP_MS = 300;

export interface AdvanceIdleOptions {
  readonly deltaMs: number;
  /**
   * True while nothing in the world may move: a dialogue box is open, a
   * question is being asked, the map is fading. A person who walked away
   * mid-sentence would leave their own words hanging in the air.
   */
  readonly frozen: boolean;
  /** Whether a tile is free for this figure to step onto, asked of the live world. */
  readonly isTileFree: (tile: GridPosition) => boolean;
  readonly random: () => number;
  /** Where the player stands, for a figure following them (`pursuit`). */
  readonly player?: GridPosition;
  /**
   * Whether a figure following the player may stand on a tile: stricter than
   * `isTileFree`, since it walks off its authored beat (no exit, door or
   * thing to pick up, `WorldScene.boulderMayRest`'s list). `isTileFree` without it.
   */
  readonly mayFollowOnto?: (tile: GridPosition) => boolean;
  /**
   * Ground nobody's beat stops on just now: the tiles round a player's own
   * things, lying where they fell. A porter kept to his beat across the last
   * step to them (a new player, 22 Dec 2026). Somebody already there walks off
   * it along their beat, and one with nowhere else to stand is left as they are.
   */
  readonly keepsOff?: (tile: GridPosition) => boolean;
}

const sameTile = (left: GridPosition, right: GridPosition): boolean =>
  left.x === right.x && left.y === right.y;

/**
 * What a figure needs to keep a beat: the raid maps' `WorldEntity` is one, and
 * so is a harbour townsperson (`base/harbourLife.ts`), which is on no raid map.
 */
export type IdleSource = Pick<WorldEntity, 'id' | 'kind' | 'position' | 'facing' | 'idle'>;

/** Every tile an authored figure may stand on: where it was placed, plus its roam. */
export function idleBeatTiles(entity: IdleSource): readonly GridPosition[] {
  const roam = entity.idle?.roam ?? [];
  return [entity.position, ...roam.filter((tile) => !sameTile(tile, entity.position))];
}

/** The orthogonal step from one tile to another, or null if they are not neighbours. */
export function stepDirection(from: GridPosition, to: GridPosition): Direction | null {
  const found = (Object.keys(DIRECTION_DELTAS) as Direction[]).find((direction) => {
    const delta = DIRECTION_DELTAS[direction];
    return from.x + delta.x === to.x && from.y + delta.y === to.y;
  });
  return found ?? null;
}

const pick = <T>(items: readonly T[], random: () => number): T | undefined =>
  items[Math.min(items.length - 1, Math.floor(Math.max(0, Math.min(0.999999, random())) * items.length))];

/**
 * The figures a map starts with.
 *
 * The first beat is a random fraction of each person's own interval, so a map
 * that has just been built does not fire every one of them on the same frame -
 * which is what a street of people all turning at once looks like.
 */
export function createIdleFigures(
  entities: readonly IdleSource[],
  random: () => number,
): IdleFigure[] {
  return entities
    .filter((entity): entity is IdleSource & { idle: NpcIdle } =>
      entity.kind === 'npc' && entity.idle !== undefined,
    )
    .map((entity) => ({
      id: entity.id,
      position: entity.position,
      facing: entity.facing,
      idle: entity.idle,
      beat: idleBeatTiles(entity),
      glances: [entity.facing, ...(entity.idle.glances ?? []).filter((way) => way !== entity.facing)],
      untilBeatMs: Math.max(1, Math.round(entity.idle.beatMs * (0.3 + random() * 0.7))),
      walk: null,
    }));
}

/** Where everybody stands this instant, for the scene to draw. */
export function idleFrames(figures: readonly IdleFigure[]): IdleFigureFrame[] {
  return figures.map((figure) => {
    if (!figure.walk) {
      return { id: figure.id, x: figure.position.x, y: figure.position.y, facing: figure.facing, striding: false };
    }
    const gone = Math.min(1, figure.walk.elapsedMs / strideMs(figure));
    return {
      id: figure.id,
      x: figure.walk.from.x + (figure.position.x - figure.walk.from.x) * gone,
      y: figure.walk.from.y + (figure.position.y - figure.walk.from.y) * gone,
      facing: figure.facing,
      striding: true,
    };
  });
}

/**
 * The tiles a figure is standing on as far as anything walking into it is
 * concerned: where it is, and where it is still leaving.
 */
export function idleHeldTiles(figure: IdleFigure): readonly GridPosition[] {
  return figure.walk ? [figure.position, figure.walk.from] : [figure.position];
}

/**
 * Advances every figure by one frame.
 *
 * A beat is a step onto a neighbouring tile of the beat or a turn on the spot,
 * drawn from the two together: a person who steps on every beat is a
 * metronome, and one who turns as often as they walk reads as somebody waiting.
 * Nothing is ever forced - a figure whose only roam tile has the player
 * standing on it simply looks somewhere else and tries again next time.
 */
export function advanceIdleFigures(
  figures: readonly IdleFigure[],
  options: AdvanceIdleOptions,
): IdleFigure[] {
  if (options.frozen || options.deltaMs <= 0) {
    return [...figures];
  }
  return figures.map((figure) => {
    // A stride finishes whatever else is due: it is already under way, and a
    // beat that landed on top of it would take the figure off two tiles at once.
    if (figure.walk) {
      const elapsedMs = figure.walk.elapsedMs + options.deltaMs;
      return elapsedMs >= strideMs(figure)
        ? { ...figure, walk: null, untilBeatMs: figure.idle.beatMs }
        : { ...figure, walk: { ...figure.walk, elapsedMs } };
    }
    const untilBeatMs = figure.untilBeatMs - options.deltaMs;
    return untilBeatMs > 0 ? { ...figure, untilBeatMs } : beatFigure(figure, options);
  });
}

const strideMs = (figure: IdleFigure): number => figure.stepMs ?? IDLE_STEP_MS;

/**
 * A Pokemon the player ran from, standing on its own tile and facing them
 * (`fledPursuit.ts`): it keeps a beat a tile long, and every beat it either
 * steps after the player, turns to them, or goes home.
 */
export function pursuingFigure(id: string, home: GridPosition, at: GridPosition, facing: Direction): IdleFigure {
  return {
    id,
    position: at,
    facing,
    idle: { beatMs: PURSUIT_TILE_MS - PURSUIT_STRIDE_MS },
    beat: [home],
    glances: [facing],
    untilBeatMs: PURSUIT_TILE_MS - PURSUIT_STRIDE_MS,
    walk: null,
    pursuit: { home, phase: 'chase', chasedMs: 0 },
    stepMs: PURSUIT_STRIDE_MS,
  };
}

function beatPursuer(figure: IdleFigure & { pursuit: Pursuit }, options: AdvanceIdleOptions): IdleFigure {
  // Beats are a tile apart whatever the last one did: a stride and its pause,
  // or a whole tile's wait standing (`PURSUIT_TILE_MS`).
  const move = pursuitStep(figure.pursuit, figure.position, figure.facing, options.player ?? figure.position, PURSUIT_TILE_MS, options.mayFollowOnto ?? options.isTileFree);
  if (move.done) {
    return { ...figure, facing: move.facing, untilBeatMs: PURSUIT_TILE_MS, pursuit: undefined, glances: [move.facing] };
  }
  if (!move.to) {
    return { ...figure, facing: move.facing, untilBeatMs: PURSUIT_TILE_MS, pursuit: move.pursuit };
  }
  return {
    ...figure,
    position: move.to,
    facing: move.facing,
    untilBeatMs: figure.idle.beatMs,
    pursuit: move.pursuit,
    walk: { from: figure.position, elapsedMs: 0 },
  };
}

function beatFigure(figure: IdleFigure, options: AdvanceIdleOptions): IdleFigure {
  if (figure.pursuit) {
    return beatPursuer({ ...figure, pursuit: figure.pursuit }, options);
  }
  // The whole interval again, not the overflow: a frame that ran long must not
  // make the next beat arrive early, and test mode hands the world 100ms frames.
  const untilBeatMs = figure.idle.beatMs;
  // Walked into, and stepping aside: that step, if its tile is still free.
  const aside = figure.stepAsideTo;
  if (aside) {
    const facing = stepDirection(figure.position, aside);
    const settled: IdleFigure = { ...figure, stepAsideTo: undefined };
    return facing && options.isTileFree(aside)
      ? { ...settled, position: aside, facing, untilBeatMs, walk: { from: figure.position, elapsedMs: 0 } }
      : beatFigure(settled, options);
  }
  const inTheWay = options.keepsOff?.(figure.position) === true;
  const free = figure.beat
    .filter((tile) => !sameTile(tile, figure.position))
    .map((tile) => ({ tile, direction: stepDirection(figure.position, tile) }))
    .filter(
      (way): way is { tile: GridPosition; direction: Direction } =>
        way.direction !== null && options.isTileFree(way.tile),
    )
    .map((way) => ({ to: way.tile, facing: way.direction }));
  const clear = free.filter((way) => !options.keepsOff?.(way.to));
  // In the way, the step is taken and not put off with a look round: off it if
  // it can be in one, or along it to where it can.
  const goes = inTheWay && figure.beat.some((tile) => !options.keepsOff?.(tile));
  const steps = goes && clear.length === 0 ? free : clear;
  const turns = goes && steps.length > 0
    ? []
    : figure.glances.filter((glance) => glance !== figure.facing).map((facing) => ({ to: figure.position, facing }));
  const beat = pick([...steps, ...turns], options.random);
  if (!beat) {
    // Hemmed in and already looking the only way it looks: nothing happens.
    return { ...figure, untilBeatMs };
  }
  if (sameTile(beat.to, figure.position)) {
    return { ...figure, facing: beat.facing, untilBeatMs };
  }
  // The next beat is counted from the far side of the stride, not from here,
  // so a walk is never followed straight away by another one.
  return {
    ...figure,
    position: beat.to,
    facing: beat.facing,
    untilBeatMs,
    walk: { from: figure.position, elapsedMs: 0 },
  };
}

/** How soon a townsperson the player walks into steps aside, in game time: a beat of surprise, never a shove. */
export const GIVE_WAY_MS = 250;

/**
 * How long a standing Pokemon is leant on before it steps aside, in game time.
 * Walking up to one ends in a bump, and a figure bumped is off in
 * `GIVE_WAY_MS`: the ODDISH in MILLBROOK's garden hopped to its other spot as
 * SPACE was pressed, and the press met empty grass (a non-gamer's playtest,
 * 22 Dec 2026). A second is a press's worth of standing still, and still lets
 * by a player who only holds a direction.
 */
export const LEAN_MS = 1000;

/**
 * A townsperson the player has walked into, stepping aside along their own
 * beat. Two of Mill Square's people stood on the two tiles beside a newcomer
 * by the fountain, each on a tile of their beat, and every way the compass
 * asked for was a person: they turned on the spot as often as they stepped,
 * and the last forty seconds of a first raid ran out with the player walking
 * into them (the fresh-phone hunt, 2 Dec 2026, finding 3). Bumped, a figure
 * standing still has its next beat brought forward and that beat is a step
 * off the tile, to any free tile of its beat - never a turn. One mid-stride,
 * already going, or with nowhere of its beat to go, is left as it is.
 */
export function giveWay(
  figures: readonly IdleFigure[],
  tile: GridPosition,
  isTileFree: (tile: GridPosition) => boolean,
  random: () => number,
): IdleFigure[] {
  return figures.map((figure) => {
    if (figure.walk || figure.stepAsideTo || !sameTile(figure.position, tile)) {
      return figure;
    }
    const aside = figure.beat
      .filter((other) => !sameTile(other, figure.position))
      .map((other) => ({ to: other, facing: stepDirection(figure.position, other) }))
      .filter((way): way is { to: GridPosition; facing: Direction } => way.facing !== null && isTileFree(way.to));
    const way = pick(aside, random);
    if (!way) {
      return figure;
    }
    return { ...figure, untilBeatMs: Math.min(figure.untilBeatMs, GIVE_WAY_MS), stepAsideTo: way.to };
  });
}

/**
 * The figures a frame has moved on, with one held as it stood: a figure that
 * must stay put - the first raid's Pidgey to catch, which the compass points
 * at - starts no step and turns no way, and one caught mid-step finishes it
 * first, so it is never left between two tiles.
 */
export function holdingStill(before: readonly IdleFigure[], after: IdleFigure[], id: string | undefined): IdleFigure[] {
  const standing = id === undefined ? undefined : before.find((figure) => figure.id === id && figure.walk === null);
  return standing ? after.map((figure) => (figure.id === standing.id ? standing : figure)) : after;
}

/**
 * How far off a figure still watches somebody go by, in tiles across and
 * down: about half of FireRed's screen each way from where it stands, so the
 * turn to look is made where the player can see it.
 */
export const WATCH_REACH = { across: 7, down: 5 } as const;

/**
 * The way to look from one tile at another: along whichever way it is further
 * off, sideways when it is as far both ways. Undefined from a tile to itself.
 */
export function facingTowards(from: GridPosition, to: GridPosition): Direction | undefined {
  const across = to.x - from.x;
  const down = to.y - from.y;
  if (across === 0 && down === 0) {
    return undefined;
  }
  if (Math.abs(across) >= Math.abs(down)) {
    return across > 0 ? 'right' : 'left';
  }
  return down > 0 ? 'down' : 'up';
}

/**
 * The figures a frame has moved on, with one watching a tile within
 * `WATCH_REACH`: held where it stood (`holdingStill`) and turned on the spot to
 * look at it, as the Gym Guide follows the player with his eyes while he has
 * something to say (`base/gymGuide.ts`). One out of reach keeps its beat, and
 * one caught mid-step finishes the step before it looks.
 */
export function watching(before: readonly IdleFigure[], after: IdleFigure[], id: string, tile: GridPosition): IdleFigure[] {
  const watcher = before.find((figure) => figure.id === id);
  if (
    !watcher ||
    watcher.walk !== null ||
    Math.abs(tile.x - watcher.position.x) > WATCH_REACH.across ||
    Math.abs(tile.y - watcher.position.y) > WATCH_REACH.down
  ) {
    return after;
  }
  const facing = facingTowards(watcher.position, tile) ?? watcher.facing;
  return holdingStill(before, after, id).map((figure) => (figure.id === id ? { ...figure, facing } : figure));
}

/**
 * The figures a frame has moved on, with each of `ids` - the standing Pokemon
 * on a tile beside the player - stood still and looking at them (`watching`),
 * so OK pressed at one meets it. One told to step aside (`giveWay`) goes, and
 * one following the player keeps its own pace (`fledPursuit.ts`).
 */
export function waitingBeside(before: readonly IdleFigure[], after: IdleFigure[], ids: readonly string[], player: GridPosition): IdleFigure[] {
  return ids.reduce((figures, id) => {
    const figure = before.find((candidate) => candidate.id === id);
    return !figure || figure.stepAsideTo || figure.pursuit ? figures : watching(before, figures, id, player);
  }, after);
}
