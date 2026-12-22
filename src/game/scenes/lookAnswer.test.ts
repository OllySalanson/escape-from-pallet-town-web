import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
    Scale: { Events: { RESIZE: 'resize' } },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

// Map tooltips off, as a browser starts: nothing on the map names itself until LOOK.
vi.mock('../settings/mapTooltips', () => ({ mapTooltipsOn: () => false }));

import type Phaser from 'phaser';
import { BaseScene } from './BaseScene';
import { WorldScene } from './WorldScene';
import { LookAnswer, NOTHING_NAMED } from '../ui/lookAnswer';
import { WorldLabel } from '../ui/WorldLabel';
import { CAPTION_LOOK_MS } from '../ui/captionReveal';
import type { Rect } from '../ui/labelPlacement';
import { CHARACTER_HEAD_PIXEL_Y } from '../playerFrames';
import { PLAYER_MARKER_RISE } from '../world/characterPresentation';
import { TILE_SIZE } from '../worldMap';

/**
 * LOOK pressed on a stretch of ground with nothing on it: the button went down
 * and nothing whatever happened, so it read as a button that does not work
 * (the new-phone testers, 22 Dec 2026).
 */
const VIEW: Rect = { x: 160, y: 160, width: 320, height: 240 };
const PLAYER = { x: 20, y: 17 };
const FAR = { x: 200, y: 200 };

interface StandInText {
  words: string;
  visible: boolean;
  gone: boolean;
  x: number;
  y: number;
}

function standInScene() {
  const texts: StandInText[] = [];
  const chain: unknown = new Proxy(() => chain, { get: () => () => chain });
  const text = (x: number, y: number, words: string) => {
    const label = {
      words, x, y, width: 118, height: 12, visible: true, gone: false,
      setOrigin: () => label,
      setDepth: () => label,
      setColor: () => label,
      setScale: () => label,
      setVisible: (visible: boolean) => Object.assign(label, { visible }),
      setPosition: (nextX: number, nextY: number) => Object.assign(label, { x: nextX, y: nextY }),
      destroy: () => Object.assign(label, { visible: false, gone: true }),
    };
    texts.push(label);
    return label;
  };
  return {
    stage: { add: { graphics: () => chain, text } } as unknown as Phaser.Scene,
    /** Every caption that can be read this frame. */
    read: () => texts.filter(({ visible, gone }) => visible && !gone),
  };
}

type Driven = Record<string, unknown> & { lookMs: number; worldLabels: WorldLabel[] };

function stand(kind: 'harbour' | 'raid', named: { x: number; y: number }, over: Record<string, unknown> = {}) {
  const { stage, read } = standInScene();
  const caption = new WorldLabel(stage, {
    subject: { x: named.x * TILE_SIZE, y: named.y * TILE_SIZE, width: TILE_SIZE, height: TILE_SIZE },
    text: 'MILL SQUARE',
    tone: { fill: 0, border: 0, ink: '#fff' },
    depth: 0,
    speech: { voice: 'name', tiles: [named] },
  });
  const scene = Object.create(kind === 'raid' ? WorldScene.prototype : BaseScene.prototype) as Driven;
  Object.assign(scene, {
    worldLabels: [caption],
    lookAnswer: new LookAnswer(stage, 1),
    lookMs: 0,
    controls: { look: { isDown: false } },
    currentTile: PLAYER,
    targetTile: null,
    player: { x: PLAYER.x * TILE_SIZE, y: PLAYER.y * TILE_SIZE },
    partner: null,
    canopyInView: () => [VIEW],
    dialogBox: { visible: false },
    ...(kind === 'raid'
      ? {
          runSession: undefined,
          captionGround: () => VIEW,
          screenFurniture: () => [],
          captionKeepClear: () => [],
          captionPlayer: () => [],
          lidsInView: () => [],
          currentWeather: () => null,
          cameras: { main: { worldView: { left: VIEW.x, top: VIEW.y, width: VIEW.width, height: VIEW.height } } },
        }
      : {
          decor: null,
          inspectLabel: null,
          place: { room: null },
          hintShown: '',
          harbourMarks: new Map(),
          thoughts: new Map(),
          penPokemon: [],
          cameras: { main: { worldView: { ...VIEW, left: VIEW.x, top: VIEW.y } } },
        }),
    ...over,
  });
  const frame = () => (scene.containWorldLabels as () => void).call(scene);
  return {
    frame,
    read,
    /** A tap on LOOK, as either scene's update takes one, and the frames after it. */
    look: () => {
      scene.lookMs = CAPTION_LOOK_MS;
      (scene.lookAnswer as LookAnswer).ask();
      frame();
      frame();
    },
    over: () => {
      scene.lookMs = 0;
      frame();
    },
    scene,
  };
}

describe.each(['harbour', 'raid'] as const)('LOOK in the %s', (kind) => {
  it('says so where nothing has a name, over the player and under the trees, for as long as the glance lasts', () => {
    const { look, over, read, frame } = stand(kind, FAR);
    frame();
    expect(read()).toEqual([]);

    look();
    const [said, ...more] = read();
    expect(more).toEqual([]);
    expect(said.words).toBe(NOTHING_NAMED);
    expect(said.x).toBeGreaterThanOrEqual(VIEW.x);
    expect(said.x + 118).toBeLessThanOrEqual(VIEW.x + VIEW.width);
    expect(said.y + 12).toBeLessThanOrEqual(PLAYER.y * TILE_SIZE + 8);

    over();
    expect(read()).toEqual([]);
  });

  it("keeps off the mark over the player's head, which would stand on its words", () => {
    const { look, scene } = stand(kind, FAR);
    look();
    const box = (scene.lookAnswer as LookAnswer).shown();
    const mark = PLAYER.y * TILE_SIZE + CHARACTER_HEAD_PIXEL_Y - PLAYER_MARKER_RISE;
    expect(PLAYER_MARKER_RISE).toBe(7);
    expect(box).not.toBeNull();
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(mark);
  });

  it('names what there is and says nothing of its own where something has a name', () => {
    const { look, read } = stand(kind, { x: PLAYER.x + 4, y: PLAYER.y + 2 }, { canopyInView: () => [] });
    look();
    expect(read().map(({ words }) => words)).toEqual(['MILL SQUARE']);
  });

  it('answers in a place with no names in it at all', () => {
    const { look, read, scene } = stand(kind, FAR);
    scene.worldLabels = [];
    look();
    expect(read().map(({ words }) => words)).toEqual([NOTHING_NAMED]);
  });
});

describe('what else a look brings up', () => {
  it("is an answer: the raid's weather, and another player's name", () => {
    const raining = stand('raid', FAR, { currentWeather: () => 'rain' });
    raining.look();
    expect(raining.read()).toEqual([]);

    const plate = { x: VIEW.x + 40, y: VIEW.y + 40, width: 40, height: 13 };
    const figures = (plates: Rect[]) => ({ bubbleRects: () => [], heelRects: () => [], rects: () => [], veilUnder: () => undefined, plateRects: () => plates });
    const company = stand('harbour', FAR, { harbourFigures: figures([plate]) });
    company.look();
    expect(company.read()).toEqual([]);
    // Somebody off the screen is nobody to name.
    const alone = stand('harbour', FAR, { harbourFigures: figures([{ ...plate, x: VIEW.x - 200 }]) });
    alone.look();
    expect(alone.read().map(({ words }) => words)).toEqual([NOTHING_NAMED]);
  });
});
