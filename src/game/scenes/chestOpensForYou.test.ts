import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; }, Linear: (from: number, to: number, t: number) => from + (to - from) * t },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));
const opened = vi.hoisted((): { is: boolean; view?: unknown; done?: () => void } => ({ is: true }));
vi.mock('../ui/ChestMoment', () => ({
  openChestMoment: (_scene: unknown, view: unknown, _still: boolean, onDone: () => void) => {
    Object.assign(opened, { view, done: onDone });
    return opened.is ? {} : null;
  },
}));

import { audioManager } from '../audio/AudioManager';
import { CHEST_BEATS } from '../feel/chestOpens';
import { getItemById } from '../items/items';
import { CHART_PIECES, CHEST_CONTENTS, CHEST_ITEM_ID, chestOpenedLines } from '../treasure/treasureMap';
import { BaseScene } from './BaseScene';

const LINES = chestOpenedLines((itemId) => getItemById(itemId)?.displayName ?? itemId);

/** Before MARLOW with the chest dug up, and what is said and where it goes next kept to be read. */
function beforeMarlow(saves = true) {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const [goTo, openSeaChest] = [vi.fn(), vi.fn(() => saves)];
  const box: { said?: readonly string[]; read?: () => void } = {};
  Object.assign(scene as object, {
    savedGame: {},
    saveManager: { openSeaChest, load: () => null },
    treasureNow: () => ({ hunt: { roomOpen: true, pinned: CHART_PIECES.map(({ id }) => id), chestOpened: false }, held: (itemId: string) => (itemId === CHEST_ITEM_ID ? 1 : 0), coastOpen: true }),
    figures: new Map(),
    currentTile: { x: 11, y: 4 },
    facing: 'up',
    still: false,
    favoursScreen: null,
    input: {},
    goTo,
    say: (said: readonly string[], _about: unknown, read?: () => void) => Object.assign(box, { said, read }),
  });
  (scene as unknown as { speakToMarlow(room: { id: string }, about: readonly unknown[]): void }).speakToMarlow({ id: 'chart-room' }, [{ x: 11, y: 3 }]);
  return { scene: scene as unknown as { favoursScreen: unknown }, goTo, openSeaChest, box };
}

const said = (goTo: ReturnType<typeof vi.fn>): unknown => (goTo.mock.calls[0]?.[0] as { said?: unknown } | undefined)?.said;

describe('the sea chest carried to MARLOW', () => {
  beforeEach(() => {
    opened.is = true;
    vi.spyOn(audioManager, 'play').mockImplementation(() => true);
  });

  it('is put down in his words, opened where it can be seen, and only then on show in his room', () => {
    const { scene, goTo, openSeaChest, box } = beforeMarlow();
    // What is in it is the player's before any of it is shown.
    expect(openSeaChest).toHaveBeenCalledOnce();
    expect(box.said).toEqual([LINES[0]]);
    box.read?.();
    expect(opened.view).toMatchObject({ comesOut: { id: 'eevee' }, isShiny: true, holds: CHEST_CONTENTS.map(({ itemId }) => itemId), said: LINES.slice(1, 1 + CHEST_BEATS.length) });
    expect(scene.favoursScreen).not.toBeNull();
    expect(goTo).not.toHaveBeenCalled();
    opened.done?.();
    expect(scene.favoursScreen).toBeNull();
    expect(goTo).toHaveBeenCalledOnce();
    expect(said(goTo)).toEqual(LINES.slice(1 + CHEST_BEATS.length));
  });

  it('is told in the box where it cannot be shown, and nothing he says is lost', () => {
    opened.is = false;
    const { goTo, box } = beforeMarlow();
    box.read?.();
    expect([...(box.said ?? []), ...(said(goTo) as readonly string[])]).toEqual(LINES);
  });

  it('stays locked when the game could not be saved', () => {
    const { goTo, box } = beforeMarlow(false);
    expect(box.said?.[0]).toContain('could not be saved');
    expect(goTo).not.toHaveBeenCalled();
  });
});
