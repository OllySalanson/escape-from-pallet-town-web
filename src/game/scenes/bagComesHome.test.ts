import { describe, expect, it, vi } from 'vitest';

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

import { BANK_MISSIONS } from '../base/bankMissions';
import { joyHasHerBag, joyWelcomesYouBack } from '../base/oakEscort';
import { DOWN_MS, HER_JUMPS } from '../feel/bagComesHome';
import { BaseScene } from './BaseScene';

const mission = BANK_MISSIONS.find(({ bank }) => bank === 'center')!;
const STANDS_AT = 640;

/** The player just above JOY at the shore, her bag brought home or handed over long ago. */
function atHerShore({ bag, still = false }: { readonly bag: boolean; readonly still?: boolean }) {
  const graphics = { setDepth: () => graphics, clear: () => graphics, fillStyle: () => graphics, fillRect: () => graphics, destroy: () => undefined };
  const joy = { y: STANDS_AT, frames: 0, setY(y: number) { this.y = y; }, setFrame() { this.frames += 1; } };
  const said: { readonly lines: readonly string[]; readonly then: () => void }[] = [];
  const held: unknown[] = [];
  const putAway = vi.fn();
  const gladOf = vi.fn();
  const hopFigure = vi.fn();
  const wakes = vi.fn();
  const scene = Object.create(BaseScene.prototype) as object;
  Object.assign(scene, {
    still,
    add: { graphics: () => graphics },
    currentTile: { x: mission.shore.x, y: mission.shore.y - 1 },
    shoreKeeper: { mission, sprite: joy, bubble: { setVisible: () => undefined } },
    partner: { gladOf },
    favourHere: () => (bag ? { kind: 'thanks', errand: mission.errand } : undefined),
    handAcross(stacks: unknown) {
      held.push(stacks);
      (this as { handed?: unknown }).handed = { putAway };
    },
    hopFigure,
    say: (lines: readonly string[], _about: unknown, then: () => void) => said.push({ lines, then }),
    keeperWakesThePlace: wakes,
  });
  const driven = scene as { talkWithJoy(escort: unknown): void; joyIsGlad?: { update(ms: number): boolean } };
  driven.talkWithJoy({ mission, mendingOnly: false, oak: null });
  return { driven, joy, said, held, putAway, gladOf, hopFigure, wakes };
}

describe("JOY's bag brought home to her", () => {
  it('is held up as she says so, and she jumps at it, till she is read', () => {
    const { driven, joy, said, held, putAway, gladOf, wakes } = atHerShore({ bag: true });
    expect(said[0].lines).toEqual([joyHasHerBag()]);
    expect(held).toEqual([[{ itemId: 'medicine-bag', quantity: 1 }]]);
    expect(gladOf).toHaveBeenCalledWith({ emote: 'heart', quiet: true });

    const [, big] = HER_JUMPS;
    driven.joyIsGlad!.update(big.at + big.ms / 2);
    expect(joy.y).toBe(STANDS_AT - big.high);
    expect(putAway).not.toHaveBeenCalled();

    // Read about in the middle of it: the bag is put away, the cloud goes, and she is down on her feet.
    said[0].then();
    expect(putAway).toHaveBeenCalledOnce();
    expect(wakes).toHaveBeenCalledOnce();
    expect(driven.joyIsGlad!.update(DOWN_MS)).toBe(false);
    expect(joy.y).toBe(STANDS_AT);
  });

  it('leaves her stood where she was once she has had her jump', () => {
    const { driven, joy } = atHerShore({ bag: true });
    let steps = 0;
    while (driven.joyIsGlad!.update(1000 / 60)) steps += 1;
    expect(steps).toBeGreaterThan(60);
    expect(joy.y).toBe(STANDS_AT);
    expect(joy.frames).toBeGreaterThanOrEqual(4);
  });

  it('is held up and nobody jumps, with less motion asked for', () => {
    const { driven, held, hopFigure } = atHerShore({ bag: true, still: true });
    expect(held).toHaveLength(1);
    expect(driven.joyIsGlad).toBeUndefined();
    expect(hopFigure).not.toHaveBeenCalled();
  });

  it('is nowhere to be seen when she had it back long ago', () => {
    const { driven, said, held, hopFigure } = atHerShore({ bag: false });
    expect(said[0].lines).toEqual([joyWelcomesYouBack()]);
    expect(held).toEqual([]);
    expect(driven.joyIsGlad).toBeUndefined();
    expect(hopFigure).toHaveBeenCalledOnce();
  });
});
