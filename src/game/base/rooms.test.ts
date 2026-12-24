import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { WORKSHOP_UPGRADES } from '../hub/workshop';
import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH } from '../display/stage';
import { PIDGEY, Pokemon } from '../pokemon';
import { TILE_SIZE } from '../worldMap';
import { BASE_DOORS, PLACES_TO_GO } from './doors';
import {
  BASE_ROOMS,
  BILLS_PC_LINES,
  MY_PC_LINES,
  LIBRARY_CHART_STAIR,
  CENTER_DISPLAY,
  ERRAND_DISPLAY,
  COUNTER_BALLS,
  OAK_WALL_MAP,
  LADDER_TALLY,
  WORKSHOP_DISPLAY,
  buildRoom,
  flightAt,
  propTiles,
  WALL_MAP_TILES,
  restingBalls,
  restingSeats,
  roomNamed,
  stairArrival,
  BADGE_CASE_WALL,
  PENNANT_WALL,
  PUMPKIN_SPOT,
  wallTiles,
  type BaseRoom,
} from './rooms';
import type { BaseKeeper } from './doors';
import { ARENA_STATIONS } from './arenaHall';
import { BAG_SEAT } from './joysCounter';
import { BASE_PIECES } from './generated/basePieces';
import { stepsFrom, stepsTo, servingTiles, walksToKeepers, BASE_STARTS } from './baseWalks';
import { baseGame } from './baseGames.testkit';
import { ERRANDS } from '../hub/errands';
import { CABINET_UNITS, CABINET_UNITS_AT_START, CABINET_UNIT_SIZE, unitTiles } from './cabinet';
import { SHELF_TILES } from './billGoods';

const EVERY_RUNG = WORKSHOP_UPGRADES.map((upgrade) => upgrade.id);
const room = (id: string): BaseRoom => roomNamed(id)!;
const keeperOf = (each: BaseRoom): BaseKeeper => each.keeper!;
const matOf = (each: BaseRoom): GridPosition => each.mat!;
/** The rooms a keeper serves from, which is every room but the player's own house. */
const KEEPER_ROOMS = BASE_ROOMS.filter((each) => each.keeper !== null);
/** Where a player comes into a room: its mat, or the foot of its stairs. */
const entrancesOf = (each: BaseRoom): GridPosition[] => [
  ...(each.mat ? [each.mat] : []),
  ...each.stairs.map((stair) => stair.tile),
];
const key = (tile: GridPosition) => `${tile.x},${tile.y}`;

/** The states a room can be in that change what stands in it. */
const STATES = [
  { built: [], hurt: 0 },
  { built: EVERY_RUNG, hurt: 0 },
  { built: EVERY_RUNG, hurt: 12 },
  { built: ['recovery-bay-1', 'quarantine-ward'], hurt: 3 },
  // Bill's cabinet: a first deal, the second pair of units carried in, and
  // every shelf and every crate full.
  { built: [], hurt: 0, traded: 1 },
  { built: [], hurt: 0, traded: 60 },
  { built: EVERY_RUNG, hurt: 0, traded: 400 },
] as const;

describe('the rooms behind the base doors', () => {
  it('puts one room behind every door that opens onto one, under the same name, opening the same screen', () => {
    for (const door of BASE_DOORS) {
      const inside = room(door.id);
      expect([door.id, inside.name, inside.screen]).toEqual([door.id, door.name, door.screen]);
    }
    // And every room is behind a door, or up the stairs from a room that is.
    for (const each of BASE_ROOMS) {
      const reached =
        BASE_DOORS.some((door) => door.id === each.id) ||
        BASE_ROOMS.some(
          (other) =>
            BASE_DOORS.some((door) => door.id === other.id) &&
            other.stairs.some((stair) => stair.to === each.id),
        );
      expect([each.id, reached]).toEqual([each.id, true]);
    }
  });

  /** A room with nobody in it opens no screen: what it is for is what stands in it. */
  it('gives a screen to every room with a keeper, and to no other', () => {
    for (const each of BASE_ROOMS) {
      expect([each.id, each.screen === null]).toEqual([each.id, each.keeper === null]);
    }
  });

  /**
   * FireRed rooms stand still in the middle of the screen, and the smallest
   * stage the game is authored against is 320x240: a room that did not fit it
   * would scroll, and would not look like the room it is dressed as.
   */
  it('fits every room on the smallest stage', () => {
    // The great hall is the one room walked with the camera following, as the yard is.
    for (const each of BASE_ROOMS.filter((candidate) => candidate.id !== 'raid-arena')) {
      expect([each.id, each.width * TILE_SIZE <= BASE_STAGE_WIDTH]).toEqual([each.id, true]);
      expect([each.id, each.height * TILE_SIZE <= BASE_STAGE_HEIGHT]).toEqual([each.id, true]);
    }
  });

  it('lays the mat on the bottom row, so a push south from it is the way out', () => {
    for (const each of BASE_ROOMS.filter((candidate) => candidate.mat !== null)) {
      const built = buildRoom(each, baseGame());
      const mat = matOf(each);
      expect([each.id, mat.y]).toEqual([each.id, each.height - 1]);
      expect([each.id, built.collision[mat.y][mat.x]]).toEqual([each.id, false]);
    }
  });

  /**
   * The keeper is who the room is for, so they can always be walked up to -
   * and nothing they stand on or beside is a wall anybody else needs. Asked in
   * every state a room can be in, because what Brock builds stands in rooms.
   */
  it('reaches the keeper and every tile of every room from the mat, whatever is built', () => {
    for (const state of STATES) {
      const game = baseGame(state);
      for (const each of KEEPER_ROOMS) {
        const built = buildRoom(each, game);
        const keeper = keeperOf(each).position;
        expect([each.id, built.collision[keeper.y][keeper.x]]).toEqual([each.id, false]);
        expect([each.id, key(keeper) === key(matOf(each))]).toEqual([each.id, false]);
        const steps = stepsFrom(built.collision, matOf(each), (tile) => key(tile) === key(keeper));
        expect([each.id, stepsTo(steps, servingTiles(each, built.collision)) < Infinity]).toEqual([
          each.id,
          true,
        ]);
        for (let y = 0; y < each.height; y += 1) {
          for (let x = 0; x < each.width; x += 1) {
            if (built.collision[y][x] || key({ x, y }) === key(keeper)) continue;
            expect([each.id, state.built.length, x, y, steps[y][x] < Infinity]).toEqual([
              each.id,
              state.built.length,
              x,
              y,
              true,
            ]);
          }
        }
      }
    }
  });

  /**
   * The captain's rule for the base: walking must never become a toll for a
   * player re-kitting many times an hour. The screen is one key from the mat,
   * so the toll is the yard; the room only asks a few steps of a player who
   * wants to walk up to the keeper and look at what is standing there.
   */
  it('keeps every keeper a short walk from the door, and every door where it was', () => {
    const game = baseGame({ built: EVERY_RUNG });
    // A walk from where the game opens, on FOSSIL AVENUE under THE RAID
    // ARENA, and from the quay at the other end of the harbour (measured with
    // every rung built: 39 and 42). The Arena stood beside the jetty with the
    // keepers' doors seven to eighteen steps off; it is the middle of the
    // harbour now (the captain's pick, 30 Nov 2026), with Joy and the house
    // at the avenue's foot and Oak, Brock and Bill at the quay's west end.
    const limits: Record<string, number> = { 'the yard': 40, 'the quay': 43 };
    for (const start of BASE_STARTS) {
      for (const walk of walksToKeepers(start.tile, game)) {
        // THE HARBOUR BOUTIQUE and THE GAME CORNER are somewhere to go, not a
        // keeper a raid re-kits at: their own walks are held in `baseMap.test.ts`.
        const limit = PLACES_TO_GO.includes(walk.door.id) ? Infinity : limits[start.name];
        expect([start.name, walk.door.id, walk.yard <= limit]).toEqual([
          start.name,
          walk.door.id,
          true,
        ]);
        // Bill's goods stand between him and the door. Nobody has to cross them
        // to hear him: the key on the mat speaks to him all the same.
        // The marshal stands through the gate from the Arena's door, at the end of
        // the tunnel under the stands (#805): nobody has to go to her.
        // THE GAME CORNER's attendant is across the arcade, behind the coin
        // counter on its back wall, and the prize clerk across the prize room:
        // the key on the mat speaks to them too.
        // THE BATTLE ARENA's receptionist is up the tatami from the door, at the head of the hall.
        const across = { 'bills-cottage': 7, 'raid-arena': 11, 'game-corner': 9, 'prize-window': 6, 'battle-arena': 8 }[walk.door.id] ?? 4;
        expect([walk.door.id, walk.acrossTheRoom <= across]).toEqual([walk.door.id, true]);
      }
    }
  });

  it('gives every thing in a room a tile to stand beside and read it from', () => {
    for (const state of STATES) {
      const game = baseGame(state);
      for (const each of BASE_ROOMS) {
        const built = buildRoom(each, game);
        for (const thing of built.things) {
          // A thing faced across a counter (`alsoFaced`) is read from there: the
          // librarian is spoken to across her desk, with nobody behind it.
          const beside =
            [...thing.tiles, ...(thing.alsoFaced ?? [])].some((tile) =>
              [
                [0, -1],
                [0, 1],
                [-1, 0],
                [1, 0],
              ].some(([dx, dy]) => built.collision[tile.y + dy]?.[tile.x + dx] === false),
            );
          expect([each.id, thing.name, beside]).toEqual([each.id, thing.name, true]);
          for (const tile of thing.tiles) {
            expect([each.id, thing.name, built.collision[tile.y][tile.x]]).toEqual([
              each.id,
              thing.name,
              true,
            ]);
          }
        }
      }
    }
  });
});

describe("Brock's workshop, where the whole ladder can be seen", () => {
  it('has a bay for every rung, and one only', () => {
    expect(WORKSHOP_DISPLAY.map((display) => display.upgradeId).sort()).toEqual(
      [...EVERY_RUNG].sort(),
    );
  });

  it('keeps every bay to itself, clear of the keeper and the mat', () => {
    const workshop = room('brocks-workshop');
    const taken = new Map<string, string>([
      [key(keeperOf(workshop).position), 'keeper'],
      [key(matOf(workshop)), 'mat'],
    ]);
    for (const display of WORKSHOP_DISPLAY) {
      for (const tile of propTiles(display.props)) {
        expect([key(tile), taken.get(key(tile)) ?? display.upgradeId]).toEqual([
          key(tile),
          display.upgradeId,
        ]);
        taken.set(key(tile), display.upgradeId);
      }
    }
  });

  it("has RESCUE in the hall's looking glass once there is somebody besides the partner to choose", () => {
    const opens = (game: ReturnType<typeof baseGame>) => buildRoom(room('raid-arena'), game).things.flatMap((thing) => (thing.opens === 'locker' ? [thing.name] : []));
    const alone = baseGame();
    alone.stash.listPokemon().slice(1).forEach(({ id }) => alone.stash.removePokemon(id));
    expect(alone.stash.listPokemon().length).toBeLessThan(2);
    expect(opens(alone)).toEqual([]);
    const two = baseGame();
    while (two.stash.listPokemon().length < 2) {
      two.stash.addPokemon(new Pokemon(PIDGEY, 5), `friend-${two.stash.listPokemon().length}`);
    }
    expect(opens(two)).toEqual(['RESCUE']);
    // Its name over the glass comes and goes with it: the wall is bare there, and nothing else in the hall is different.
    const wall = (game: ReturnType<typeof baseGame>) => buildRoom(room('raid-arena'), game).layers.ground.tiles;
    const [bare, named] = [wall(alone), wall(two)];
    const changed = named.flatMap((row, y) => row.flatMap((tile, x) => (tile === bare[y][x] ? [] : [{ x, y }])));
    const glass = ARENA_STATIONS.find(({ id }) => id === 'locker')!.tiles;
    expect(changed.length).toBeGreaterThan(0);
    for (const { x, y } of changed) {
      expect(glass.some((tile) => Math.abs(tile.x - x) <= 1 && tile.y - y >= 1 && tile.y - y <= 3)).toBe(true);
    }
  });

  /** A rung you cannot see is the bookkeeping the rooms exist to replace. */
  it('stands something new in the room for every rung built, and nothing before', () => {
    const workshop = room('brocks-workshop');
    const empty = buildRoom(workshop, baseGame());
    expect(empty.things.filter((thing) => thing.upgradeId)).toEqual([]);
    for (const upgrade of WORKSHOP_UPGRADES) {
      const built = buildRoom(workshop, baseGame({ built: [upgrade.id] }));
      let changed = 0;
      for (let y = 0; y < workshop.height; y += 1) {
        for (let x = 0; x < workshop.width; x += 1) {
          if (built.layers.detail.tiles[y][x] !== empty.layers.detail.tiles[y][x]) changed += 1;
        }
      }
      expect([upgrade.id, changed > 0]).toEqual([upgrade.id, true]);
      expect(built.things.flatMap((thing) => thing.upgradeId ?? [])).toEqual([upgrade.id]);
    }
  });

  it('chalks out every rung not yet built, on the tiles the thing will stand on', () => {
    const workshop = room('brocks-workshop');
    for (const display of WORKSHOP_DISPLAY) {
      const without = buildRoom(workshop, baseGame({ built: EVERY_RUNG.filter((id) => id !== display.upgradeId) }));
      const chalked = without.things.filter((thing) => thing.chalked);
      expect(chalked.map((thing) => thing.chalked)).toEqual([display.upgradeId]);
      const built = buildRoom(workshop, baseGame({ built: EVERY_RUNG }));
      expect(built.things.find((thing) => thing.upgradeId === display.upgradeId)?.tiles).toEqual(chalked[0].tiles);
      expect(without.posters.filter((poster) => poster.kind === 'chalk-bay')).toHaveLength(1);
    }
  });

  /** So the walks `baseMap.test.ts` holds are held however little is built, and a bay is walked into and faced. */
  it('walks the same whatever is built: chalk is as solid as the thing', () => {
    const workshop = room('brocks-workshop');
    const none = buildRoom(workshop, baseGame());
    const all = buildRoom(workshop, baseGame({ built: EVERY_RUNG }));
    expect(none.collision).toEqual(all.collision);
  });

  it('keeps the tally on bare wall, with the floor in front of it open', () => {
    const workshop = room('brocks-workshop');
    const all = buildRoom(workshop, baseGame({ built: EVERY_RUNG }));
    const taken = new Set(WORKSHOP_DISPLAY.flatMap((display) => propTiles(display.props)).map(key));
    const walks = stepsFrom(all.collision, matOf(workshop));
    for (let dx = 0; dx < LADDER_TALLY.width; dx += 1) {
      for (let dy = 0; dy < LADDER_TALLY.height; dy += 1) {
        expect(taken.has(key({ x: LADDER_TALLY.x + dx, y: LADDER_TALLY.y + dy }))).toBe(false);
      }
      expect(Number.isFinite(walks[LADDER_TALLY.y + LADDER_TALLY.height][LADDER_TALLY.x + dx])).toBe(true);
    }
  });
});

describe('the Pokémon Center, which shows who is being treated', () => {
  const center = room('pokemon-centre');

  it('sets a Poké Ball on the counter for everyone waiting, as many as it holds', () => {
    const count = (waiting: number) =>
      restingBalls(waiting).reduce((sum, sprite) => sum + (sprite.piece === 'ball.two' ? 2 : 1), 0);
    expect(count(0)).toBe(0);
    expect(count(1)).toBe(1);
    expect(count(5)).toBe(5);
    expect(count(COUNTER_BALLS + 4)).toBe(COUNTER_BALLS);
    for (const sprite of restingBalls(COUNTER_BALLS)) {
      expect(center.counter.some((tile) => key(tile) === key(sprite))).toBe(true);
      // Never on the cell of the counter Joy is served across.
      expect(sprite.x).not.toBe(keeperOf(center).position.x);
    }
  });

  it("gives her bag's cell of the counter up to it once it is home, and the waiting balls stand round it", () => {
    const out = baseGame({ hurt: COUNTER_BALLS });
    const home = baseGame({ hurt: COUNTER_BALLS, progress: { errands: [{ id: 'medicine-bag', status: 'completed', found: 1, lossesHeard: 0 }] } });
    expect(restingSeats(out)).toContain(BAG_SEAT);
    expect(restingSeats(home)).not.toContain(BAG_SEAT);
    expect(restingBalls(COUNTER_BALLS, restingSeats(home)).map((sprite) => sprite.x)).not.toContain(BAG_SEAT);
  });

  it('says how many are waiting over the counter, and says nothing when nobody is', () => {
    expect(buildRoom(center, baseGame()).things.map((thing) => thing.name)).toEqual(["BILL'S PC"]);
    const waiting = buildRoom(center, baseGame({ hurt: 3 }));
    expect(waiting.things.map((thing) => thing.name)).toEqual(["BILL'S PC", '3 POKÉ BALLS']);
    expect(waiting.sprites.length).toBeGreaterThan(0);
  });

  it('stands what Brock fitted there once it is built', () => {
    for (const display of CENTER_DISPLAY) {
      expect(EVERY_RUNG).toContain(display.upgradeId);
      const built = buildRoom(center, baseGame({ built: [display.upgradeId] }));
      expect(built.things.flatMap((thing) => thing.upgradeId ?? [])).toEqual([display.upgradeId]);
    }
  });

  it("has BILL'S PC say everything went home to THE CHEST, and open nothing", () => {
    const pc = buildRoom(center, baseGame()).things.find((thing) => thing.name === "BILL'S PC")!;
    expect(pc.opens).toBeUndefined();
    expect(pc.lines).toEqual(BILLS_PC_LINES);
    expect(pc.lines?.join(' ')).toContain('THE CHEST');
  });

  it("keeps BILL'S PC where it can be walked up to from the door, in front of the machine that is drawn there", () => {
    const built = buildRoom(center, baseGame());
    const pc = built.things.find((thing) => thing.name === "BILL'S PC")!;
    const [tile] = pc.tiles;
    expect(built.collision[tile.y][tile.x]).toBe(true);
    const seen = new Set([`${center.mat!.x},${center.mat!.y}`]);
    const walk = [center.mat!];
    for (const at of walk) {
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const next = { x: at.x + dx, y: at.y + dy };
        if (built.collision[next.y]?.[next.x] === false && !seen.has(`${next.x},${next.y}`)) {
          seen.add(`${next.x},${next.y}`);
          walk.push(next);
        }
      }
    }
    expect(seen.has(`${tile.x},${tile.y + 1}`)).toBe(true);
  });
});

/**
 * Two pieces of work fill these rooms - the wall map in Oak's Lab and the
 * oddities on Bill's shelves - and the room is built so that neither has to
 * move anything to do it. These hold the space they were promised.
 */
describe('the hooks the rooms leave for what comes next', () => {
  it("hangs the wall map on the stretch of Oak's wall kept bare for it", () => {
    const lab = room('oaks-lab');
    const game = baseGame({ built: EVERY_RUNG });
    const built = buildRoom(lab, game);
    const plain = buildRoom(lab, baseGame()).layers.ground;
    for (let y = OAK_WALL_MAP.y; y < OAK_WALL_MAP.y + OAK_WALL_MAP.height; y += 1) {
      for (let x = OAK_WALL_MAP.x; x < OAK_WALL_MAP.x + OAK_WALL_MAP.width; x += 1) {
        // Wall, both rows of it, with the plain wall drawn and no tile over
        // it: the map is painted there by the scene, from the save.
        expect([x, y, built.collision[y][x]]).toEqual([x, y, true]);
        expect([x, y, plain.tiles[y][x] >= 0]).toEqual([x, y, true]);
        expect([x, y, built.layers.detail.tiles[y][x]]).toEqual([x, y, -1]);
      }
    }
    expect(built.wallMap).toEqual(OAK_WALL_MAP);
    // The one room it hangs in.
    for (const other of BASE_ROOMS.filter((each) => each.id !== 'oaks-lab')) {
      expect(buildRoom(other, game).wallMap).toBeNull();
    }
  });

  it('opens the wall map from the floor in front of it, and captions the whole board', () => {
    const lab = room('oaks-lab');
    const built = buildRoom(lab, baseGame());
    const board = built.things.find((thing) => thing.opens === 'wall-map')!;
    expect(board.name).toBe('THE WALL MAP');
    expect(board.tiles).toEqual(WALL_MAP_TILES);
    // Every tile of the board's lower row can be faced from a floor tile in
    // front of it, so the key the hint names works wherever the player stands
    // under it - the trap is a board that answers only from its middle.
    const foot = OAK_WALL_MAP.y + OAK_WALL_MAP.height - 1;
    for (let x = OAK_WALL_MAP.x; x < OAK_WALL_MAP.x + OAK_WALL_MAP.width; x += 1) {
      expect(board.tiles.some((tile) => tile.x === x && tile.y === foot)).toBe(true);
      expect([x, built.collision[foot + 1][x]]).toEqual([x, false]);
      expect(Number.isFinite(stepsFrom(built.collision, matOf(lab))[foot + 1][x])).toBe(true);
    }
  });

  it("stands every deal he has on a shelf a player can walk up to, however full the cabinet", () => {
    const cottage = room('bills-cottage');
    // Every shelf seat and every crate taken: nothing in the room gets in the way of the goods.
    const full = buildRoom(cottage, baseGame({ traded: 500 }));
    const walks = stepsFrom(full.collision, matOf(cottage));
    for (const tile of SHELF_TILES) {
      expect([key(tile), full.collision[tile.y][tile.x]]).toEqual([key(tile), true]);
      const fronts = [
        { x: tile.x, y: tile.y - 1 },
        { x: tile.x, y: tile.y + 1 },
      ];
      expect([key(tile), fronts.some((front) => Number.isFinite(walks[front.y][front.x]))]).toEqual([key(tile), true]);
    }
  });

  it("stands Bill's cabinet empty until something is traded to him", () => {
    const cottage = room('bills-cottage');
    const built = buildRoom(cottage, baseGame());
    const shelf = BASE_PIECES['lab.shelvesEmpty'];
    expect(CABINET_UNIT_SIZE).toEqual({ width: shelf.width, height: shelf.height });
    expect(built.cabinet?.layout.units).toBe(CABINET_UNITS_AT_START);
    expect(built.cabinet?.layout.placed).toEqual([]);
    for (let unit = 0; unit < CABINET_UNITS_AT_START; unit += 1) {
      for (const tile of unitTiles(unit)) {
        expect([tile, built.collision[tile.y][tile.x], built.layers.detail.tiles[tile.y][tile.x] >= 0]).toEqual([
          tile,
          true,
          true,
        ]);
      }
    }
    // The floor the second pair is carried in onto is bare until it is.
    for (let unit = CABINET_UNITS_AT_START; unit < CABINET_UNITS.length; unit += 1) {
      for (const tile of unitTiles(unit)) {
        expect([tile, built.collision[tile.y][tile.x]]).toEqual([tile, false]);
      }
    }
  });
});

describe('THE BOLTHOLE, the player\'s own house', () => {
  const downstairs = room('bolthole');
  const upstairs = room('bolthole-upstairs');

  it('has MY PC upstairs say everything is in THE CHEST downstairs, and open nothing', () => {
    const pc = buildRoom(upstairs, baseGame()).things.find((thing) => thing.name === 'MY PC')!;
    expect(pc.opens).toBeUndefined();
    expect(pc.lines).toEqual(MY_PC_LINES);
  });

  it('is nobody\'s counter: no keeper, no screen, the door mat downstairs', () => {
    for (const each of [downstairs, upstairs]) {
      expect([each.id, each.keeper, each.screen]).toEqual([each.id, null, null]);
    }
    expect(downstairs.mat).not.toBeNull();
    // Upstairs is reached by the stairs and left by them.
    expect(upstairs.mat).toBeNull();
  });

  /**
   * FireRed's stairs: stepping onto the orange mat climbs them, and the
   * player arrives on the matching mat upstairs. Each stair has to lead to a
   * room with a stair back, or the player is stranded on the floor it took
   * them to.
   */
  it('joins its two floors with a stair each way, on ground the player can stand on', () => {
    // The library's way through to THE CHART ROOM stands shut behind its end
    // bookcase until MARLOW opens it (`treasure/treasureMap.test.ts` holds the
    // shut half), so every stair is asked of a save he has opened it for.
    const opened = baseGame({ progress: { treasureHunt: { roomOpen: true, pinned: [], chestOpened: false } } });
    for (const each of BASE_ROOMS) {
      const built = buildRoom(each, opened);
      for (const stair of each.stairs) {
        const to = room(stair.to);
        const arrival = stairArrival(each.id, to);
        expect([each.id, stair.to, arrival !== undefined]).toEqual([each.id, stair.to, true]);
        expect([each.id, built.collision[stair.tile.y][stair.tile.x]]).toEqual([each.id, false]);
        // Never the mat: the mat is the way out of the house.
        expect([each.id, each.mat !== null && key(each.mat) === key(stair.tile)]).toEqual([
          each.id,
          false,
        ]);
      }
    }
    expect(downstairs.stairs.map((stair) => stair.to)).toEqual(['bolthole-upstairs']);
    expect(upstairs.stairs.map((stair) => stair.to)).toEqual(['bolthole']);
  });

  /**
   * FireRed's houses go up the stairs they draw: Up at the foot of THE
   * BOLTHOLE's "did nothing, no word why", and a finger on their top did
   * nothing, for two of five first-hour players (the usability re-test, 15
   * Dec 2026). Each floor's drawn staircase is climbed by walking into it.
   */
  it('climbs either floor\'s drawn stairs by walking into them, from ground the player can stand on', () => {
    for (const each of [downstairs, upstairs]) {
      const built = buildRoom(each, baseGame());
      const steps = stepsFrom(built.collision, entrancesOf(each)[0]);
      const [stair] = each.stairs;
      expect(stair.flight?.length).toBeGreaterThan(0);
      for (const tile of stair.flight!) {
        expect([each.id, tile, built.collision[tile.y][tile.x]]).toEqual([each.id, tile, true]);
        expect(flightAt(each, tile)).toBe(stair);
      }
      // Walked into from the floor: some tile beside the flight is reached.
      const beside = stair.flight!.flatMap((tile) => [
        { x: tile.x, y: tile.y + 1 },
        { x: tile.x - 1, y: tile.y },
        { x: tile.x + 1, y: tile.y },
      ]);
      expect([each.id, beside.some((tile) => steps[tile.y]?.[tile.x] < Infinity)]).toEqual([each.id, true]);
    }
    expect(flightAt(downstairs, { x: 12, y: 2 })).toBeUndefined();
  });

  it('reaches every tile of both floors from where the player comes in', () => {
    for (const state of STATES) {
      const game = baseGame(state);
      for (const each of [downstairs, upstairs]) {
        const built = buildRoom(each, game);
        for (const entrance of entrancesOf(each)) {
          const steps = stepsFrom(built.collision, entrance);
          for (let y = 0; y < each.height; y += 1) {
            for (let x = 0; x < each.width; x += 1) {
              if (built.collision[y][x]) continue;
              expect([each.id, x, y, steps[y][x] < Infinity]).toEqual([each.id, x, y, true]);
            }
          }
        }
      }
    }
  });

  /**
   * The stairs are near the door, as the player's house in FireRed has them:
   * the house is somewhere to look round, not a walk.
   */
  it('keeps the stairs a short walk from the door mat', () => {
    const built = buildRoom(downstairs, baseGame());
    const steps = stepsFrom(built.collision, matOf(downstairs));
    expect(stepsTo(steps, downstairs.stairs.map((stair) => stair.tile))).toBeLessThanOrEqual(12);
  });

  it('gives everything in the house something to say or a screen to open when it is faced', () => {
    for (const each of [downstairs, upstairs]) {
      const built = buildRoom(each, baseGame());
      expect(built.things.length).toBeGreaterThan(0);
      for (const thing of built.things) {
        const answers = (thing.lines ?? []).length > 0 || thing.opens !== undefined;
        expect([each.id, thing.name, answers]).toEqual([each.id, thing.name, true]);
      }
    }
  });

  /**
   * The badge case and the pennants are pictures of the save painted on wall
   * the room keeps bare for them, as the wall map is in Oak's Lab: nothing
   * planted over that wall, the plain wall drawn under it, and each read from
   * the floor in front of it.
   */
  it.each([
    ['bolthole', BADGE_CASE_WALL, 'badge-case', 'THE BADGE CASE'],
    ['bolthole-upstairs', PENNANT_WALL, 'pennants', 'PENNANTS'],
  ] as const)('keeps a bare stretch of wall in %s for what hangs there', (id, wall, kind, name) => {
    const inside = room(id);
    const built = buildRoom(inside, baseGame({ built: EVERY_RUNG }));
    for (const tile of wallTiles(wall)) {
      expect([tile, built.collision[tile.y][tile.x]]).toEqual([tile, true]);
      expect([tile, built.layers.ground.tiles[tile.y][tile.x] >= 0]).toEqual([tile, true]);
      expect([tile, built.layers.detail.tiles[tile.y][tile.x]]).toEqual([tile, -1]);
    }
    expect(built.posters).toEqual([{ kind, area: wall }]);
    const thing = built.things.find((each) => each.name === name)!;
    expect(thing.tiles).toEqual(wallTiles(wall));
    // Every tile of its lower row can be faced from the floor under it.
    const foot = wall.y + wall.height - 1;
    const steps = stepsFrom(built.collision, entrancesOf(inside)[0]);
    for (let x = wall.x; x < wall.x + wall.width; x += 1) {
      expect([x, built.collision[foot + 1][x]]).toEqual([x, false]);
      expect([x, Number.isFinite(steps[foot + 1][x])]).toEqual([x, true]);
    }
  });

  it('hangs nothing on the walls of any other room', () => {
    // But Oak's cork board, which hangs in his lab (`labBoard.test.ts`), and
    // what Brock chalks and Bill puts out, which are held above, THE BATTLE
    // ARENA's class board (`arena/classes.test.ts`), and THE GAME CORNER's
    // HIGH SCORES board and cabinet lamps (`minigames/arcade.test.ts`), and THE
    // CHART ROOM's treasure map (`treasure/treasureMap.test.ts`).
    const hung = ['oaks-lab', 'brocks-workshop', 'bills-cottage', 'battle-arena', 'game-corner', 'chart-room'];
    for (const each of BASE_ROOMS.filter((candidate) => !candidate.id.startsWith('bolthole') && !hung.includes(candidate.id))) {
      expect([each.id, buildRoom(each, baseGame()).posters]).toEqual([each.id, []]);
    }
  });

  /** The rug is the colour of the partner: one piece drawn three ways. */
  it("lays the upstairs rug in the partner's colour", () => {
    const game = baseGame();
    const rugCell = (starterSpeciesId: 'bulbasaur' | 'charmander' | 'squirtle') =>
      buildRoom(upstairs, { ...game, starterSpeciesId }).layers.detail.tiles[5][6];
    const colours = new Set([rugCell('bulbasaur'), rugCell('charmander'), rugCell('squirtle')]);
    expect(colours.size).toBe(3);
  });

  it('sleeps in the bed and sits down at the console, and nothing else in the house does anything', () => {
    const things = [downstairs, upstairs].flatMap((each) => buildRoom(each, baseGame()).things);
    expect(things.filter((thing) => thing.does === 'sleep').map((thing) => thing.name)).toEqual(['YOUR BED']);
    expect(things.filter((thing) => thing.opens === 'games').map((thing) => thing.name)).toEqual(['THE CONSOLE']);
  });

  /**
   * The house follows the player's clock: a window for the hour and a
   * decoration for the month. Every combination has to leave the house as
   * walkable as it was, because the room is built from whatever time it is.
   */
  const MOMENTS = [
    new Date(2026, 5, 15, 12),
    new Date(2026, 5, 15, 19),
    new Date(2026, 5, 15, 23),
    new Date(2026, 9, 31, 22),
    new Date(2026, 11, 24, 18),
  ];

  it('stays walkable everywhere at every hour of every month it dresses up for', () => {
    for (const now of MOMENTS) {
      for (const each of [downstairs, upstairs]) {
        const built = buildRoom(each, baseGame(), now);
        for (const entrance of entrancesOf(each)) {
          const steps = stepsFrom(built.collision, entrance);
          for (let y = 0; y < each.height; y += 1) {
            for (let x = 0; x < each.width; x += 1) {
              if (built.collision[y][x]) continue;
              expect([now.toISOString(), each.id, x, y, steps[y][x] < Infinity]).toEqual([
                now.toISOString(),
                each.id,
                x,
                y,
                true,
              ]);
            }
          }
        }
        // And the stairs and the mat are never what a decoration is put on.
        for (const tile of entrancesOf(each)) {
          expect([now.toISOString(), each.id, built.collision[tile.y][tile.x]]).toEqual([
            now.toISOString(),
            each.id,
            false,
          ]);
        }
      }
    }
  });

  it('draws a different window for day, dusk and night', () => {
    const windowAt = (now: Date) => buildRoom(downstairs, baseGame(), now).layers.detail.tiles[1][6];
    const [day, dusk, night] = [12, 19, 23].map((hour) => windowAt(new Date(2026, 5, 15, hour)));
    expect(new Set([day, dusk, night]).size).toBe(3);
  });

  it('puts a pumpkin by the door all October and a tree in the corner all December', () => {
    const things = (now: Date) => buildRoom(downstairs, baseGame(), now).things.map((thing) => thing.name);
    expect(things(new Date(2026, 9, 1, 12))).toContain('A PUMPKIN');
    expect(things(new Date(2026, 9, 1, 12))).not.toContain('THE TREE');
    expect(things(new Date(2026, 11, 1, 12))).toContain('THE TREE');
    expect(things(new Date(2026, 11, 1, 12))).not.toContain('A PUMPKIN');
    for (const name of ['A PUMPKIN', 'THE TREE']) {
      expect(things(new Date(2026, 5, 1, 12))).not.toContain(name);
    }
    const october = buildRoom(downstairs, baseGame(), new Date(2026, 9, 31, 20));
    expect(october.collision[PUMPKIN_SPOT.y][PUMPKIN_SPOT.x]).toBe(true);
    const june = buildRoom(downstairs, baseGame(), new Date(2026, 5, 1, 12));
    expect(june.collision[PUMPKIN_SPOT.y][PUMPKIN_SPOT.x]).toBe(false);
  });

  it('stands every finished errand’s thing in its giver’s room, on furniture, and nowhere before', () => {
    const errands = ERRANDS.map((errand) => ({ id: errand.id, status: 'completed' as const, found: 1, lossesHeard: 1 }));
    // A keeper's thing stands in their room; somebody out in the harbour has no room.
    // And the CHAMPION BELT hangs outside, over the door, so there is not a second one indoors.
    const keepers = ERRANDS.filter((errand) => !errand.giver.startsWith('harbour:') && errand.id !== 'champion-belt');
    expect(Object.keys(ERRAND_DISPLAY).sort()).toEqual(keepers.map((errand) => errand.id).sort());
    for (const errand of keepers) {
      const display = ERRAND_DISPLAY[errand.id];
      const room = BASE_ROOMS.find((each) => each.id === display.room)!;
      // What else a room shows a fresh save (Bill's Potions and Poké Balls,
      // out for anybody) is there either way; the errand's thing is the change.
      const before = buildRoom(room, baseGame()).icons;
      expect(before).not.toContainEqual({ itemId: errand.itemId, x: display.x, y: display.y });
      const built = buildRoom(room, baseGame({ progress: { errands } }));
      expect(built.icons).toHaveLength(before.length + 1);
      expect(built.icons).toEqual(expect.arrayContaining([...before, { itemId: errand.itemId, x: display.x, y: display.y }]));
      // Set on something solid, which is what makes it a thing on a table.
      const tile = { x: Math.floor((display.x + 8) / TILE_SIZE), y: Math.floor((display.y + 8) / TILE_SIZE) };
      expect(built.collision[tile.y][tile.x], `${errand.id} stands on the floor`).toBe(true);
      for (const faced of display.tiles) expect(built.collision[faced.y][faced.x]).toBe(true);
      expect(built.things.some((thing) => thing.note === display.note)).toBe(true);
    }
  });
});

describe('THE END BOOKCASE, open', () => {
  it('sends the player to the gap on its left, which is the way through, and not into its solid door', () => {
    const opened = baseGame({ progress: { treasureHunt: { roomOpen: true, pinned: [], chestOpened: false } } });
    const built = buildRoom(roomNamed('great-library')!, opened);
    const bookcase = built.things.find((thing) => thing.name === 'THE END BOOKCASE');
    const door = bookcase?.tiles[0];
    expect(door).toBeDefined();
    expect(built.collision[door!.y][door!.x]).toBe(true);
    expect(LIBRARY_CHART_STAIR).toEqual({ x: door!.x - 1, y: door!.y });
    expect(built.collision[LIBRARY_CHART_STAIR.y][LIBRARY_CHART_STAIR.x]).toBe(false);
    expect([bookcase?.note, ...(bookcase?.lines ?? [])].every((words) => /gap on its left/.test(words ?? ''))).toBe(true);
  });
});

/** The Center's signs said each build's own price and a full ward, whatever was built and used (the harbour re-critic, 26 Nov 2026). */
describe("THE POKéMON CENTER's signs", () => {
  it('say the revive the machines built really give, and the ward beds left', () => {
    const game = baseGame({ built: ['recovery-bay-1', 'recovery-bay-2', 'quarantine-ward'] });
    const notes = (wardUsed: number) =>
      buildRoom(roomNamed('pokemon-centre')!, { ...game, wardTreatmentsUsed: wardUsed }).things.map((thing) => `${thing.name}: ${thing.note}`);
    expect(notes(0).join(' | ')).toContain('HEALING MACHINE I: Joined by machine II: revive for 0:05');
    expect(notes(0).join(' | ')).toContain('3 beds free');
    expect(notes(2).join(' | ')).toContain('1 bed free');
    expect(notes(3).join(' | ')).toContain('Beds full till your next raid');
  });
});

