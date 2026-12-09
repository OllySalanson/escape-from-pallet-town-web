import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {}, Graphics: class {}, Image: class {} },
    Math: { Clamp: (value: number, min: number, max: number) => Math.min(max, Math.max(min, value)) },
  },
}));

import { ArenaView } from './arenaView';

interface Shown {
  visible: boolean;
  setVisible(visible: boolean): Shown;
}

const shown = (): Shown => ({
  visible: true,
  setVisible(visible: boolean) {
    this.visible = visible;
    return this;
  },
});

interface Driven {
  coveredByThePortal(covered: boolean): void;
}

/** An arena with what its pit marks drawn, every one of it showing. */
function arena() {
  const marks = { memoryLayer: shown(), townLightLayer: shown(), newestMark: shown(), haulGlow: shown(), look: shown() };
  const light = { landing: { id: 'mill-square', tile: { x: 0, y: 0 } }, image: shown(), halo: shown() };
  const view = Object.create(ArenaView.prototype) as ArenaView;
  Object.assign(view as object, { ...marks, lights: [light] });
  return { view: view as unknown as Driven, marks, light };
}

describe("the hall's pit under the portal", () => {
  it('draws none of its marks while the portal stands over the rail, which marks the pit itself (the first session\'s look, 9 Dec 2026)', () => {
    const { view, marks, light } = arena();
    view.coveredByThePortal(true);
    for (const [name, mark] of Object.entries(marks)) {
      expect(mark.visible, name).toBe(false);
    }
    expect(light.image.visible).toBe(false);
    expect(light.halo.visible).toBe(false);
  });

  it('draws the trail and the lights of the towns again once it is gone, and leaves each way in\'s light to the next frame', () => {
    const { view, marks } = arena();
    view.coveredByThePortal(true);
    view.coveredByThePortal(false);
    expect(marks.memoryLayer.visible).toBe(true);
    expect(marks.townLightLayer.visible).toBe(true);
    expect(marks.newestMark.visible).toBe(true);
    expect(marks.haulGlow.visible).toBe(true);
  });
});
