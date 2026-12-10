import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { CHARACTER_FEET_PIXEL_Y, CHARACTER_HEAD_PIXEL_Y } from '../playerFrames';
import { TILE_SIZE } from '../worldMap';
import { placeCaptions, type Rect } from '../ui/labelPlacement';
import { tabOverGame } from '../feedback/feedbackTabCover';
import { FEEDBACK_TAB_LENGTH } from '../display/menuStage';
import { WorldLabel } from '../ui/WorldLabel';
import { BASE_DOORS, doorFace, type BaseDoor } from './doors';
import { BASE_MAP_HEIGHT, BASE_MAP_WIDTH, BASE_SPAWN } from './baseMap';
import type { GridPosition } from '../movement/gridMovement';
import { FIRST_CONTRACT_ID } from '../objectives';
import { doorStatusLine } from './doorStatus';
import { baseGame } from './baseGames.testkit';

/**
 * The harbour's door captions, seated the way `BaseScene.updateCaptions` seats
 * them: a real `WorldLabel` per door, told where the player is, asked for its
 * request and handed `placeCaptions`' answer. The scene is a stand-in that
 * draws nothing; the one thing it has to get right is how wide each caption is,
 * and those are the widths the real yard measured at 1200x768 on a save with
 * one Pokémon (`POKÉMON CENTER / Your last partner can be swapped here` is the
 * widest), in the game's own face.
 */
const MEASURED_WIDTH: Record<string, number> = {
  'raid-arena': 118,
  'oaks-lab': 123,
  'pokemon-centre': 203,
  'brocks-workshop': 110,
  'bills-cottage': 124,
  bolthole: 81,
  boutique: 134,
  'game-corner': 152,
  'prize-window': 170,
  'battle-arena': 124,
  'great-library': 92,
};
const MEASURED_HEIGHT = 33;
/**
 * Wider second lines, measured the same way: the whole caption's width with
 * that line under the door's name, in the real yard at 1200x768.
 */
const MEASURED_LINE_WIDTH: Record<string, number> = {
  'Professor Oak wants a favour': 161,
  'Prof. Oak wants a favour': 135,
  'Joy wants a favour': 138,
  // 91 pixels of words by the baked glyphs (`wirelessTextWidth` at the caption's
  // size, which gives the three above to within two), under OAK'S LAB's 123: the
  // name is the wider line, so the caption is the name's width.
  '1 job on the board': 123,
};
/** `WorldLabel`'s own padding, which its window adds round the text. */
const PADDING_X = 3;
const PADDING_Y = 2;
const VIEW = { width: 400, height: 256 };

function standInScene(): Phaser.Scene {
  const chain: unknown = new Proxy(() => chain, { get: () => () => chain });
  const text = (width: number) => {
    const label = {
      x: 0,
      y: 0,
      width: width - PADDING_X * 2,
      height: MEASURED_HEIGHT - PADDING_Y * 2,
      visible: true,
      setOrigin: () => label,
      setDepth: () => label,
      setScale: () => label,
      setVisible: (visible: boolean) => {
        label.visible = visible;
        return label;
      },
      setPosition: (x: number, y: number) => {
        label.x = x;
        label.y = y;
        return label;
      },
    };
    return label;
  };
  return {
    add: {
      graphics: () => chain,
      text: (_x: number, _y: number, words: string) => {
        const [id, line] = words.split('\n');
        return text(MEASURED_LINE_WIDTH[line] ?? MEASURED_WIDTH[id]);
      },
    },
  } as unknown as Phaser.Scene;
}

/** The whole building, as `BaseScene` names a door (`doorFace`). */
function building(door: BaseDoor): Rect {
  const face = doorFace(door);
  return {
    x: face.x * TILE_SIZE,
    y: face.y * TILE_SIZE,
    width: face.width * TILE_SIZE,
    height: face.height * TILE_SIZE,
  };
}

/** The player's figure, as `BaseScene.figureRect` has it. */
function figure(tile: GridPosition): Rect {
  return {
    x: tile.x * TILE_SIZE,
    y: tile.y * TILE_SIZE + TILE_SIZE - CHARACTER_FEET_PIXEL_Y + CHARACTER_HEAD_PIXEL_Y,
    width: TILE_SIZE,
    height: CHARACTER_FEET_PIXEL_Y - CHARACTER_HEAD_PIXEL_Y + 1,
  };
}

/** The camera following the player, held inside the map as `BaseScene` holds it. */
function viewOn(tile: GridPosition): Rect {
  const clampTo = (centre: number, size: number, span: number) =>
    Math.min(Math.max(0, centre - size / 2), span - size);
  return {
    x: clampTo(tile.x * TILE_SIZE + TILE_SIZE / 2, VIEW.width, BASE_MAP_WIDTH * TILE_SIZE),
    y: clampTo(tile.y * TILE_SIZE + TILE_SIZE / 2, VIEW.height, BASE_MAP_HEIGHT * TILE_SIZE),
    ...VIEW,
  };
}

interface Seated {
  readonly door: BaseDoor;
  readonly at: Rect;
}

/** Where every door's caption is drawn with the player on `tile`, the look key held or not. */
function seatedFrom(
  tile: GridPosition,
  looking = true,
  onScreen: readonly Rect[] = [],
  status: (door: BaseDoor) => string = () => 'status',
): Seated[] {
  const scene = standInScene();
  const labels = BASE_DOORS.map(
    (door) =>
      new WorldLabel(scene, {
        subject: building(door),
        text: `${door.id}\n${status(door)}`,
        tone: { fill: 0, border: 0, ink: '#fff' },
        depth: 0,
        speech: { voice: 'name', tiles: door.tiles },
      }),
  );
  labels.forEach((label) => label.describe({ player: tile, looking, raidRemainingMs: Infinity }));
  const requests = labels.map((label) => label.request());
  const placements = placeCaptions(
    requests,
    {
      bounds: viewOn(tile),
      // Screen furniture is pinned to the screen; the scene moves it into the world.
      furniture: onScreen.map((piece) => ({ ...piece, x: piece.x + viewOn(tile).x, y: piece.y + viewOn(tile).y })),
      keepClear: [],
      canopy: [],
      player: [figure(tile)],
    },
  );
  return BASE_DOORS.flatMap((door, index) => {
    const placed = placements[index];
    const { width, height } = requests[index];
    return placed.visible ? [{ door, at: { x: placed.x, y: placed.y, width, height } }] : [];
  });
}

/** Which doors are named with the player standing on `tile`, the look key held. */
function namedFrom(tile: GridPosition): string[] {
  return seatedFrom(tile).map(({ door }) => door.id);
}

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('the harbour door captions', () => {
  it.each(BASE_DOORS.map((door) => [door.id, door.returnTo] as const))(
    'names %s to a player standing on its doorstep',
    (id, doorstep) => {
      // Seated in the order the doors were made, OAK'S LAB took the row its
      // neighbours wanted, and BROCK'S WORKSHOP went unnamed with the player
      // standing under its own door.
      expect(namedFrom(doorstep)).toContain(id);
    },
  );

  it.each([['the spawn', BASE_SPAWN] as const, ...BASE_DOORS.map((door) => [`${door.id}'s doorstep`, door.returnTo] as const)])(
    'covers no building with a caption, walking from %s (playtest 47)',
    (_where, tile) => {
      // Seated against a building's bottom row, OAK'S LAB was drawn over the
      // lab's own front as the player arrived.
      const covering = seatedFrom(tile, false).flatMap(({ door, at }) =>
        BASE_DOORS.filter((other) => overlaps(at, building(other))).map((other) => `${door.id} over ${other.id}`),
      );
      expect(covering).toEqual([]);
    },
  );

  it('names OAK’S LAB from its doorstep with what its board holds under it', () => {
    // The lab sits a row below its neighbours, so a caption over it has only
    // the gap between the Pokémon Center's roof and the workshop's, and on its
    // doorstep the player stands under it. "Professor Oak has a favour to ask"
    // once fitted neither, and the lab two steps away had no name on it. His
    // parcel is a mission now, given and never asked (`base/bankMissions.ts`),
    // so his line is the board's.
    const opened = {
      completedContracts: [FIRST_CONTRACT_ID],
      unlockedInsertions: ['floodplain-relay', 'greystone-vale'],
    };
    const game = baseGame({ progress: opened });
    const line = doorStatusLine(BASE_DOORS.find((door) => door.id === 'oaks-lab')!, game);
    expect(line).toMatch(/on the board/);
    expect(MEASURED_LINE_WIDTH[line], `measure "${line}" in the yard and add it above`).toBeDefined();
    const doorstep = BASE_DOORS.find((door) => door.id === 'oaks-lab')!.returnTo;
    const named = seatedFrom(doorstep, false, [], (door) => doorStatusLine(door, game)).map(({ door }) => door.id);
    expect(named).toContain('oaks-lab');
  });

  it('writes no door name under the FEEDBACK tab, from the spawn, any doorstep or the way east', () => {
    // The yard at 1200x768, drawn three to the pixel: the tab stands half way
    // down the window's right edge, 30 by `FEEDBACK_TAB_LENGTH` (`style.css`), over the map. THE
    // BOLTHOLE's name was seated against the screen's edge and read THE BOLTHOL.
    const tab = tabOverGame(
      { left: 1170, top: 768 / 2 - FEEDBACK_TAB_LENGTH / 2, width: 30, height: FEEDBACK_TAB_LENGTH },
      { left: 0, top: 0, width: 1200, height: 768 },
      VIEW,
    );
    expect(tab).toEqual({ x: 390, y: 108, width: 10, height: 40 });
    const onScreen = (tile: GridPosition) => {
      const view = viewOn(tile);
      return { ...tab!, x: tab!.x + view.x, y: tab!.y + view.y };
    };
    // And every step along the straight way east, past every door on the front.
    const alongTheFront = Array.from({ length: 99 }, (_, index) => ({ x: 14 + index, y: 37 }));
    const walks = [BASE_SPAWN, ...BASE_DOORS.map((door) => door.returnTo), ...alongTheFront];
    const underTheTab = (withTab: boolean) =>
      walks.flatMap((tile) =>
        seatedFrom(tile, true, withTab ? [tab!] : [])
          .filter(({ at }) => overlaps(at, onScreen(tile)))
          .map(({ door }) => `${door.id} from ${tile.x},${tile.y}`),
      );
    // Told nothing of the tab, the seating does put a name under it - which is
    // what makes the next line a test of something.
    expect(underTheTab(false)).not.toEqual([]);
    expect(underTheTab(true)).toEqual([]);
  });
});
