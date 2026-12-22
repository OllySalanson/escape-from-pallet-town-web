import { describe, expect, it } from 'vitest';
import { tippedOut } from '../base/tippedOutArt';
import type { TippedMate, TippedOutShown } from '../run/tippedOut';
import { pointsAt, tippedOutScreen, tippedSaid } from './tippedOutView';

const mate = (name: string, dexId: number, more: Partial<TippedMate> = {}): TippedMate => ({ name, dexId, level: 6, shiny: false, fainted: false, cry: '', does: '', ...more });
const shown: TippedOutShown = {
  pack: 'raid-pack',
  things: [
    { id: 'medicine-bag', itemId: 'medicine-bag', name: "JOY'S MEDICINE BAG", count: '', stamp: 'HOME' },
    { id: 'potion', itemId: 'potion', name: 'POTION', count: '×2' },
    { id: 'money', itemId: 'money', name: '₽107', count: '₽107' },
  ],
  team: [mate('SQUIRTLE', 7, { cry: 'Lv 6!', does: 'Up from Lv 5.' }), mate('GEODUDE', 74, { fainted: true, does: 'Fainted.' })],
  caught: [mate('PIDGEY', 16, { cry: 'New!', does: 'Yours now.', shiny: true })],
  raid: { name: 'OUT WITH 4:15 LEFT', does: 'You beat a trainer.' },
};
const room = (touch: boolean) => tippedOut({ width: 1280, height: 720, ratio: 1, world: 3, touch, things: 3, team: 2, caught: 1 });
const screen = (touch = false): string => tippedOutScreen({ room: room(touch), shown, touch, goesTo: 'Back to the Arena' });

describe('the bag tipped out on the arena floor', () => {
  it('has every thing and everybody on it, and one way on', () => {
    const html = screen();
    expect([...html.matchAll(/data-tipped="([^"]+)"/g)].map(([, on]) => on).sort()).toEqual(['caught:0', 'team:0', 'team:1', 'thing:0', 'thing:1', 'thing:2']);
    expect(html.match(/data-continue/g)).toHaveLength(1);
    expect(html).not.toContain('data-close');
    expect(html).not.toContain('kit-sign');
    expect(html).toContain('<span class="tipped-cry">New!</span>');
    expect(html.match(/tipped-stamp/g)).toHaveLength(1);
    expect(html.match(/is-fainted/g)).toHaveLength(1);
  });

  it('names a key on a laptop and none to a finger', () => {
    expect(screen()).toContain('<kbd class="kit-cap">ENTER</kbd>');
    expect(screen(true)).not.toContain('<kbd');
  });

  it('says what the raid was until something is pointed at, and then what that is', () => {
    expect(tippedSaid(shown, undefined)).toContain('OUT WITH 4:15 LEFT');
    expect(tippedSaid(shown, pointsAt('thing', 1))).toContain('POTION <small>×2</small>');
    expect(tippedSaid(shown, pointsAt('thing', 1))).toContain('Restores 20 HP.');
    // Its sum is its name: not said twice.
    expect(tippedSaid(shown, pointsAt('thing', 2)).match(/₽107/g)).toHaveLength(1);
    expect(tippedSaid(shown, pointsAt('team', 0))).toContain('SQUIRTLE <small>Lv 6</small>');
    expect(tippedSaid(shown, pointsAt('caught', 0))).toContain('Yours now.');
  });
});
