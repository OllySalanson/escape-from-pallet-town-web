import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

import { ARENA_MAT, ARENA_TELESCOPES, railBeside } from '../base/arenaHall';
import { isAtRim } from '../base/arenaRim';
import { nextTileFromDirection, type GridPosition } from '../movement/gridMovement';
import { buildRoom, roomNamed } from '../base/rooms';
import { baseGame } from '../base/baseGames.testkit';
import { BaseScene } from './BaseScene';
import { ValeOverviewView } from '../base/valeOverviewView';
import { YARD_KEY_WORDS } from '../input/keyBindings';

const atTelescope = (standing: GridPosition, facing: GridPosition, visit: unknown = null): boolean =>
  (BaseScene.prototype as unknown as { atTelescope(this: unknown, facing: GridPosition): boolean }).atTelescope.call(
    { arena: {}, visit, currentTile: standing },
    facing,
  );

describe("THE RAID ARENA's telescopes", () => {
  const [west, east] = ARENA_TELESCOPES;

  it('answer whoever stands on their plate, whichever way they happen to be facing', () => {
    for (const telescope of ARENA_TELESCOPES) {
      for (const direction of ['up', 'down', 'left', 'right'] as const) {
        expect(atTelescope(telescope.stance, nextTileFromDirection(telescope.stance, direction))).toBe(true);
      }
    }
  });

  it('answer somebody who has walked up the rail and turned to them', () => {
    const beside = { x: east.tile.x + 1, y: east.tile.y };
    expect(isAtRim(beside)).toBe(true);
    expect(atTelescope(beside, east.tile)).toBe(true);
  });

  it('leave somebody at the rail looking the other way to the rail: the two presses to a raid never go through one', () => {
    const beside = { x: west.tile.x - 1, y: west.tile.y };
    expect(atTelescope(beside, { x: beside.x, y: beside.y - 1 })).toBe(false);
    const head = { x: ARENA_MAT.x, y: west.stance.y };
    expect(isAtRim(head)).toBe(true);
    expect(atTelescope(head, { x: head.x, y: head.y - 1 })).toBe(false);
  });

  it('have the rail either side of them, for going round to from the glass', () => {
    for (const telescope of ARENA_TELESCOPES) {
      for (const tile of railBeside(telescope)) {
        expect(isAtRim(tile), `${tile.x},${tile.y}`).toBe(true);
      }
    }
  });

  it('are nothing to look through in somebody else\'s house', () => {
    expect(atTelescope(east.stance, east.tile, { name: 'somebody' })).toBe(false);
  });

  it('stand in the hall as things that open, named, and solid', () => {
    const built = buildRoom(roomNamed('raid-arena')!, baseGame());
    const things = built.things.filter((thing) => thing.opens === 'telescope');
    expect(things.map((thing) => thing.tiles)).toEqual([[west.tile], [east.tile]]);
    for (const telescope of ARENA_TELESCOPES) {
      expect(built.collision[telescope.tile.y][telescope.tile.x]).toBe(true);
      expect(built.collision[telescope.stance.y][telescope.stance.x]).toBe(false);
    }
  });
});

/**
 * The navigation audit (25 Nov 2026): the glass took SPACE as BACK and only
 * ENTER dropped, so the pad - whose one OK is SPACE - could not drop at all, and
 * offered the yard's LOOK, FAVOURS and the rest, dead, with no ZOOM or NEXT.
 * OK (SPACE or ENTER) drops and BACK (ESC) steps back, as everywhere else.
 */
describe("THE RAID ARENA's telescope keys", () => {
  const keys = ['space', 'enter', 'back', 'boxBack', 'boxNext', 'closer', 'left', 'right', 'up', 'down', 'w', 'a', 's', 'd'];
  /** The keys the glass is handed on a frame with `pressed` down. */
  const glassKeys = (pressed: string): Record<string, unknown> => {
    const key = (name: string) => ({ name, isDown: false });
    const controls = Object.fromEntries(keys.map((name) => [name, key(name)]));
    let handed: Record<string, unknown> = {};
    const scene = {
      telescope: { update: (_ms: number, given: Record<string, unknown>) => (handed = given), finished: null },
      controls: { ...controls, interact: [controls.space, controls.enter] },
      keyPresses: { justPressed: (each: { name: string }) => each.name === pressed },
    };
    (BaseScene.prototype as unknown as { advanceTelescope(this: unknown, ms: number): void }).advanceTelescope.call(scene, 16);
    return handed;
  };

  it('drops on OK, SPACE and ENTER alike', () => {
    expect(glassKeys('space')).toMatchObject({ go: true, stepBack: false });
    expect(glassKeys('enter')).toMatchObject({ go: true, stepBack: false });
  });

  it('steps back on BACK', () => {
    expect(glassKeys('back')).toMatchObject({ go: false, stepBack: true });
  });

  it('names ZOOM for the pad, and NEXT only while there is another way in', () => {
    const padKeys = (landings: number): string =>
      (ValeOverviewView.prototype as unknown as { padKeys(this: unknown): string }).padKeys.call({
        source: { landings: Array.from({ length: landings }, () => ({})) },
      });
    expect(padKeys(1)).toBe('[Z] zoom');
    expect(padKeys(3)).toBe('[Z] zoom  [Q][E] next');
  });

  it('gives the pad its own keys and none of the yard\'s while it is up', () => {
    const shortcuts = (BaseScene.prototype as unknown as { touchShortcuts(this: unknown): readonly { code: string; label: string }[] }).touchShortcuts.call({
      telescope: { padKeys: () => '[Z] zoom  [Q][E] next' },
    });
    expect(shortcuts.map(({ code, label }) => [code, label])).toEqual([
      ['KeyQ', '< NEXT'],
      ['KeyE', 'NEXT >'],
      ['KeyZ', 'ZOOM'],
    ]);
  });

  it('dims the yard\'s lists while something waits on an answer, and leaves LOOK live', () => {
    // A phone playtest (26 Nov 2026): with "Take PIDGEY along?" up, THINGS
    // on the pad stood lit and did nothing when tapped.
    const keys = (scene: Record<string, unknown>) =>
      (BaseScene.prototype as unknown as { touchShortcuts(this: unknown): readonly { label: string; inert?: boolean }[] }).touchShortcuts
        .call({ hintText: null, momentLine: '', yardKeysInUse: () => new Set(YARD_KEY_WORDS.map(([id]) => id)), ...scene })
        .map(({ label, inert }) => (inert ? `(${label})` : label));
    expect(keys({ dialogBox: { visible: false } })).toEqual(['LOOK', 'FAVOURS', 'BAG', 'TEAM', 'DEX', 'MAP', 'SAY']);
    const dimmed = ['LOOK', '(FAVOURS)', '(BAG)', '(TEAM)', '(DEX)', '(MAP)', '(SAY)'];
    expect(keys({ dialogBox: { visible: true } })).toEqual(dimmed);
    expect(keys({ dialogBox: { visible: false }, boxQuestion: { prompt: {} } })).toEqual(dimmed);
    expect(keys({ dialogBox: { visible: false }, fishing: {} })).toEqual(dimmed);
  });

  it('dims the yard\'s lists while the player is taken through a beat, and leaves LOOK live', () => {
    // The phone hunt, 8 Dec 2026: all through Oak's walk to the POLICEMAN,
    // THINGS stood lit on the pad and a finger on it opened nothing, because
    // every frame of the walk ends before the yard's lists are read.
    const keys = (beat: Record<string, unknown>) =>
      (BaseScene.prototype as unknown as { touchShortcuts(this: unknown): readonly { label: string; inert?: boolean }[] }).touchShortcuts
        .call(
          Object.assign(Object.create(BaseScene.prototype) as object, {
            hintText: null,
            momentLine: '',
            dialogBox: { visible: false },
            yardKeysInUse: () => new Set(YARD_KEY_WORDS.map(([id]) => id)),
            ...beat,
          }),
        )
        .map(({ label, inert }) => (inert ? `(${label})` : label));
    expect(keys({})).toEqual(['LOOK', 'FAVOURS', 'BAG', 'TEAM', 'DEX', 'MAP', 'SAY']);
    const dimmed = ['LOOK', '(FAVOURS)', '(BAG)', '(TEAM)', '(DEX)', '(MAP)', '(SAY)'];
    for (const beat of ['escort', 'toJoysDoor', 'atJoysCounter', 'rivalAtTheRail', 'sendOut', 'cloudLook', 'cheer']) {
      expect(keys({ [beat]: {} }), beat).toEqual(dimmed);
    }
    expect(keys({ leaving: true }), 'leaving').toEqual(dimmed);
    expect(keys({ resting: true }), 'resting').toEqual(dimmed);
  });

  it('offers a list only once it has something in it', () => {
    // The first-hour playtest of 2 Dec 2026: FAVOURS, DEX, MAP and SAY stood on the bar at minute one with nothing behind them.
    const labels = (inUse: readonly string[]) =>
      (BaseScene.prototype as unknown as { touchShortcuts(this: unknown): readonly { label: string }[] }).touchShortcuts
        .call({ hintText: null, momentLine: '', dialogBox: { visible: false }, yardKeysInUse: () => new Set(inUse) })
        .map(({ label }) => label);
    expect(labels(['walk', 'look', 'things', 'team'])).toEqual(['LOOK', 'BAG', 'TEAM']);
  });
});

/** MISTY picked through the glass, and the pit still said THREE POSTS (playtest, 22 Dec 2026). */
describe('the gym picked through the glass', () => {
  const landings = [{ id: 'old-quay', tile: { x: 0, y: 0 } }, { id: 'mill-square', tile: { x: 90, y: 90 } }];
  /** The glass with its cursor out over the country, on the gym's badge unless told. */
  const glass = (onGym = true) => {
    const cursor = { wayIn: null as string | null, hop: (id: string) => (cursor.wayIn = id) };
    const view = Object.create(ValeOverviewView.prototype) as { goOrRefuse(): void; hopWay(by: number): void; finished: unknown };
    Object.assign(view, { source: { landings }, gym: { door: { x: 80, y: 80 } }, view: cursor, still: true, ending: null });
    Object.defineProperty(view, 'onGym', { get: () => onGym && cursor.wayIn === null });
    return { view, cursor };
  };

  it('is what the raid is for, gone down by the way in OK on its badge goes to', () => {
    const { view, cursor } = glass();
    view.goOrRefuse();
    expect(cursor.wayIn).toBe('mill-square');
    view.goOrRefuse();
    expect(view.finished).toEqual({ kind: 'go', landing: landings[1], forTheGym: true });
  });

  it('is not, by a way in picked for itself, before the badge or after it', () => {
    const straight = glass(false);
    straight.cursor.wayIn = 'mill-square';
    straight.view.goOrRefuse();
    expect(straight.view.finished).toMatchObject({ forTheGym: false });

    const after = glass();
    after.view.goOrRefuse();
    after.view.hopWay(1);
    after.view.goOrRefuse();
    expect(after.view.finished).toMatchObject({ kind: 'go', landing: landings[0], forTheGym: false });
  });

  it.each([
    ['the gym', true, 'none'],
    ['the job they had, by any other way in', false, 'three-posts'],
  ] as const)('stands them at the edge with the raid out for %s', (_what, forTheGym, aim) => {
    const chosen: string[] = [];
    const lookDown = vi.fn();
    const key = { isDown: false };
    const scene = {
      telescope: { update: () => undefined, finished: { kind: 'go', landing: landings[1], forTheGym }, destroy: () => undefined },
      controls: { up: key, down: key, left: key, right: key, w: key, a: key, s: key, d: key, interact: [key, key] },
      keyPresses: { justPressed: () => false },
      spentPresses: { spendHeld: () => undefined },
      directionKeys: () => [],
      arena: null,
      currentTile: { x: 1, y: 1 },
      adjacent: () => false,
      walkThen: (_rail: unknown, _facing: unknown, then: () => void) => then(),
      kit: { flow: { chooseInsertion: (id: string) => chosen.push(id) }, picks: { aim: 'three-posts', sky: 'night' } },
      lookDown,
    };
    (BaseScene.prototype as unknown as { advanceTelescope(this: unknown, ms: number): void }).advanceTelescope.call(scene, 16);
    expect(chosen).toEqual(['mill-square']);
    expect(scene.kit.picks).toEqual({ aim, sky: 'night' });
    expect(lookDown).toHaveBeenCalledOnce();
  });
});
