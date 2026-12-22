import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } } },
}));

import { MenuOverlay } from './MenuOverlay';

/**
 * A card that stays on the last thing looked at keeps only what the screen
 * answered for. A finger's tap beside a packed Potion reaches the page as a
 * mouse over the Potion too: with a ball in hand THE CHEST answered nothing for
 * it, and the card said POTION all the same once the ball was down.
 */
describe('what a card that stays put goes back to', () => {
  interface Looking {
    stickyPreview: boolean;
    onPointed: (control: unknown) => boolean | void;
    look: { key: string | null } | null;
    lookAt(control: unknown): void;
  }
  const thing = (name: string) => ({ id: name, dataset: {}, getAttribute: () => null, closest: () => null });
  const overlay = (listening: { now: boolean }) => {
    const menu = Object.create(MenuOverlay.prototype) as Looking;
    menu.stickyPreview = true;
    menu.look = null;
    menu.onPointed = () => listening.now;
    return menu;
  };

  it('is the last thing the screen answered for, not one a carried thing passed over', () => {
    const listening = { now: true };
    const menu = overlay(listening);
    menu.lookAt(thing('ball'));
    const ball = menu.look;
    expect(ball).not.toBeNull();
    listening.now = false;
    menu.lookAt(thing('potion'));
    expect(menu.look).toBe(ball);
  });

  it('is the thing pointed at where the screen gives no answer either way', () => {
    const menu = overlay({ now: true });
    menu.onPointed = () => undefined;
    menu.lookAt(thing('ball'));
    expect(menu.look).not.toBeNull();
  });
});
