import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import type { GridPosition } from '../movement/gridMovement';
import { getWorldMap } from '../worldMap';
import { PLANET_SIGHTINGS, WORDS_FOR_MS } from '../world/planetSightings';
import { PlanetPassView, PlanetSightingView } from '../world/planetSightingView';
import { WorldScene } from './WorldScene';

/**
 * TEAM PLANET are met for a few seconds a raid, so nothing else may be drawn
 * over them while they are. The newcomer of 22 Dec 2026 (finding 13) saw the
 * first thief's hat under the raid's clock and its bag, and "Baskets! Good
 * baskets!" stood on the pair as they ran off.
 */

const VIEW = { left: 0, top: 0, right: 400, bottom: 240, x: 0, y: 0, width: 400, height: 240 };
const RUN: readonly GridPosition[] = Array.from({ length: 4 }, (_each, step) => ({ x: 10 + step, y: 6 }));

/** A sprite as `ScriptedWalker` and the clock ask after one: where it stands, and its 16 by 32 frame. */
class Figure {
  public visible = true;
  public alpha = 1;
  public flipX = false;
  public readonly frame = { texture: { key: 'a-figure' }, name: 0, source: {}, cutX: 0, cutY: 0, cutWidth: 16, cutHeight: 32 };
  public x: number;
  public y: number;
  public constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }
  public setPosition(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }
  public setVisible(visible: boolean): this {
    this.visible = visible;
    return this;
  }
  public setAlpha(alpha: number): this {
    this.alpha = alpha;
    return this;
  }
  public getBounds(): object {
    return { x: this.x, y: this.y, width: 16, height: 32, centerX: this.x + 8, top: this.y };
  }
  public readonly setOrigin = (): this => this;
  public readonly setDepth = (): this => this;
  public readonly setFrame = (): this => this;
  public readonly setFlipX = (): this => this;
  public readonly setTint = (): this => this;
  public readonly destroy = (): void => undefined;
}

/** The pair overheard at MEOWTH'S HOARD, side by side at the first tile of `RUN`, and somebody in the street with a call. */
function raidWithThePair() {
  const drawn = (): unknown => new Proxy({}, { get: (_target, key) => (key === 'width' ? 84 : key === 'height' ? 12 : () => drawn()) });
  const scene = Object.create(WorldScene.prototype) as Record<string, unknown> & {
    planet: PlanetSightingView;
    villageCall: { saying: { words: string } | null };
    advanceVillageCalls(deltaMs: number): void;
    figuresOnScreen(): readonly { readonly x: number; readonly y: number }[];
    peopleUnderTheCorner(near: readonly object[]): readonly { readonly rect: { readonly x: number } }[];
  };
  const add = { graphics: drawn, text: drawn, sprite: (x: number, y: number) => new Figure(x, y) };
  const basketMaker = { id: 'basket-maker', kind: 'npc', position: { x: 11, y: 7 }, calls: ['Baskets! Good baskets!'], dialogLines: ['Baskets.'] };
  Object.assign(scene, {
    add,
    cameras: { main: { worldView: VIEW } },
    currentMap: { ...getWorldMap('viridian-forest'), entities: [basketMaker] },
    currentTile: { x: 12, y: 10 },
    npcSprites: new Map([[basketMaker.id, new Figure(11 * 16, 7 * 16 - 11)]]),
    npcAppearances: new Map(),
    pokemonSoles: new Map(),
    lootSprites: new Map(),
    poiSprites: new Map(),
    player: new Figure(12 * 16, 10 * 16 - 11),
    targetTile: null,
    isWarping: false,
    pendingHubTransition: false,
    trainerPrompt: undefined,
    dialogBox: { visible: false },
    villageBubble: null,
    judgeTiming: () => false,
    racerCalls: () => undefined,
    seatVillageBubble: () => undefined,
    villageCall: { saying: null, untilNextMs: 0, lastId: null },
  });
  scene.planet = new PlanetSightingView(scene as unknown as Phaser.Scene, {
    sighting: PLANET_SIGHTINGS.find(({ errandId }) => errandId === 'bolthole-key')!,
    stands: [RUN[0], { x: RUN[0].x - 1, y: RUN[0].y }],
    thing: undefined,
    raiseMark: () => drawn() as Phaser.GameObjects.Graphics,
    still: false,
  });
  return scene;
}

describe('TEAM PLANET in the clear', () => {
  it('has nobody else in the street call out while they are in sight, talking or not', () => {
    const scene = raidWithThePair();
    // They have come on to the screen and said nothing yet, with a call due this moment.
    expect(scene.planet.talking).toBe(false);
    expect(scene.planet.inSight(VIEW)).toBe(true);
    scene.advanceVillageCalls(16);
    expect(scene.villageCall.saying).toBeNull();

    // And as they run, their own words read and gone: it is then that the pair were covered.
    scene.planet.seeThePlayer(['down', 'down'], [RUN, RUN.map(({ x, y }) => ({ x: x - 1, y }))]);
    for (let ms = 0; ms < WORDS_FOR_MS + 400 && scene.planet.inSight(VIEW); ms += 50) {
      scene.planet.update(50, VIEW, () => []);
      scene.advanceVillageCalls(50);
      expect(scene.villageCall.saying).toBeNull();
    }
  });

  it('lets the street talk again once they are off the screen, or gone', () => {
    const scene = raidWithThePair();
    (scene as Record<string, unknown>).cameras = { main: { worldView: { ...VIEW, left: 176, x: 176, right: 576 } } };
    expect(scene.planet.inSight({ ...VIEW, left: 176, right: 576 })).toBe(false);
    scene.advanceVillageCalls(16);
    expect(scene.villageCall.saying?.words).toBe('Baskets! Good baskets!');

    const without = raidWithThePair() as unknown as Record<string, unknown> & { advanceVillageCalls(deltaMs: number): void; villageCall: { saying: { words: string } | null } };
    without.planet = null;
    without.advanceVillageCalls(16);
    expect(without.villageCall.saying?.words).toBe('Baskets! Good baskets!');
  });

  it("is what the clock's paper fades over and the compass is drawn round, as everybody else on the map is", () => {
    const scene = raidWithThePair();
    const theirs = [10 * 16, 9 * 16];
    expect(scene.figuresOnScreen().map(({ x }) => x)).toEqual(expect.arrayContaining(theirs));
    const corner = [{ x: 9 * 16, y: 5 * 16, width: 40, height: 40 }];
    expect(scene.peopleUnderTheCorner(corner).map(({ rect }) => rect.x)).toEqual(expect.arrayContaining(theirs));
  });

  it('is as true of the two who run by with the parcel, and of the parcel over their heads', () => {
    const scene = raidWithThePair();
    (scene as unknown as { planet: null }).planet = null;
    // Across the screen from its left, past somebody with a call due.
    const path = Array.from({ length: 24 }, (_each, step) => ({ x: step, y: 6 }));
    const parcel = new Figure(0, 0);
    const running = new PlanetPassView(scene as unknown as Phaser.Scene, {
      sighting: PLANET_SIGHTINGS.find(({ errandId }) => errandId === 'oaks-parcel')!,
      pass: { path, joins: 6 },
      says: 'That kid again! RUN!',
      thing: parcel as unknown as Phaser.GameObjects.Image,
      still: false,
    });
    Object.assign(scene, { planetPass: { view: running, left: 40 } });
    running.update(400, VIEW, () => []);

    const drawn = running.sprites.map(({ x }) => x);
    expect(drawn).toHaveLength(3);
    expect(drawn).toContain(parcel.x);
    expect(scene.figuresOnScreen().map(({ x }) => x)).toEqual(expect.arrayContaining(drawn));
    const top = [{ x: 0, y: 4 * 16, width: VIEW.width, height: 64 }];
    expect(scene.peopleUnderTheCorner(top).map(({ rect }) => rect.x)).toEqual(expect.arrayContaining(drawn));
    scene.advanceVillageCalls(16);
    expect(scene.villageCall.saying).toBeNull();

    // Off the far side of it: the parcel goes with them, and the street talks again.
    for (let ms = 0; ms < 12_000 && !running.gone; ms += 50) {
      running.update(50, VIEW, () => []);
    }
    expect(running.sprites).toEqual([]);
    Object.assign(scene, { planetPass: undefined });
    scene.advanceVillageCalls(16);
    expect(scene.villageCall.saying?.words).toBe('Baskets! Good baskets!');
  });
});
