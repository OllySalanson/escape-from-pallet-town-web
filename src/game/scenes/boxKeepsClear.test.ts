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

import type { GridPosition } from '../movement/gridMovement';
import { speechBox } from '../ui/speechBox';
import { TILE_SIZE } from '../worldMap';
import { BaseScene } from './BaseScene';

interface Speaking {
  seatSpeech(about: readonly GridPosition[]): void;
  layoutForStage(): void;
}

/** A small phone's stage, the player stood low on it as they are at the pit's edge. */
function atTheEdge(visible: boolean) {
  const scale = { width: 375, height: 284, zoom: 1 };
  const box = speechBox(scale);
  const currentTile = { x: 20, y: 30 };
  const dialogBox = {
    visible,
    y: box.y,
    setY(y: number) {
      this.y = y;
    },
    // As `DialogBox.fit` stands it: along the foot.
    fit(to: { readonly y: number }) {
      this.y = to.y;
    },
  };
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  Object.assign(scene as object, {
    scale,
    currentTile,
    dialogBox,
    // Their feet a tile and a half off the foot of the screen.
    cameras: { main: { zoom: 1, preRender: () => undefined, worldView: { left: 13 * TILE_SIZE, top: (currentTile.y + 2) * TILE_SIZE - scale.height } } },
    hintShown: '',
    momentLine: null,
    showHint: () => undefined,
    configureCamera: () => undefined,
  });
  return { scene: scene as unknown as Speaking, dialogBox, box, currentTile };
}

// On a small phone OAK came running to the pit's edge and was never seen: the
// stage was laid out again under the box, which went back to the foot of the
// screen over the two of them (23 Dec 2026).
describe('the box somebody speaks in', () => {
  it('stays clear of the two of them when the stage is laid out again', () => {
    const { scene, dialogBox, box, currentTile } = atTheEdge(true);
    scene.seatSpeech([{ x: currentTile.x - 1, y: currentTile.y }]);
    expect(dialogBox.y).toBe(box.margin);
    scene.layoutForStage();
    expect(dialogBox.y).toBe(box.margin);
  });

  it('waits along the foot while nobody speaks', () => {
    const { scene, dialogBox, box } = atTheEdge(false);
    scene.layoutForStage();
    expect(dialogBox.y).toBe(box.y);
  });
});
