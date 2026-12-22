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

import { audioManager } from '../audio/AudioManager';
import { TRADER_POSITION } from '../base/harbourLife';
import type { TradeMade } from '../hub/trades';
import { BaseScene } from './BaseScene';

const LINES = ['KADABRA went over to the TRADER’s game, and came straight back.', 'Congratulations! Your KADABRA evolved into ALAKAZAM!'];
const kadabra: TradeMade = { gave: { speciesId: 'kadabra', isShiny: true }, got: { speciesId: 'alakazam', isShiny: true }, comesBack: true, isPartner: true };

/** What he says on the lawn after a trade, with the box's own two calls kept to be made by hand. */
function onTheLawn(traded: TradeMade) {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const partner = { setOutOfSight: vi.fn() };
  const [tradeStands, friendJumpsUp, putAway, then] = [vi.fn(), vi.fn(), vi.fn(), vi.fn()];
  const box: { shown?: (index: number) => void; read?: () => void } = {};
  Object.assign(scene as object, {
    partner,
    tradeStands,
    friendJumpsUp,
    handed: { putAway },
    say: (_lines: readonly string[], _about: unknown, read: () => void, shown: (index: number) => void) => Object.assign(box, { read, shown }),
  });
  (scene as unknown as { sayTraded(said: readonly string[], him: unknown, traded: TradeMade, then: () => void): void }).sayTraded(LINES, TRADER_POSITION, traded, then);
  return { partner, tradeStands, friendJumpsUp, putAway, then, box };
}

describe('a trade with THE TRADER, on the lawn', () => {
  it('is seen from the first word, and whoever came is held up on the last line', () => {
    const play = vi.spyOn(audioManager, 'play').mockImplementation(() => undefined);
    const { tradeStands, friendJumpsUp, putAway, then, box } = onTheLawn(kadabra);
    expect(tradeStands).toHaveBeenCalledWith(TRADER_POSITION, kadabra);
    box.shown!(0);
    expect(friendJumpsUp).not.toHaveBeenCalled();
    box.shown!(1);
    expect(friendJumpsUp).toHaveBeenCalledWith('alakazam', TRADER_POSITION, true);
    expect(play).toHaveBeenLastCalledWith('evolved');
    box.read!();
    expect(putAway).toHaveBeenCalledOnce();
    expect(then).toHaveBeenCalledOnce();
    play.mockRestore();
  });

  it('is not also stood at your heel while it is in the air, and is there again after', () => {
    const { partner, box } = onTheLawn(kadabra);
    expect(partner.setOutOfSight).toHaveBeenLastCalledWith(true);
    box.read!();
    expect(partner.setOutOfSight).toHaveBeenLastCalledWith(false);
    expect(onTheLawn({ ...kadabra, isPartner: false }).partner.setOutOfSight).toHaveBeenLastCalledWith(false);
  });
});
