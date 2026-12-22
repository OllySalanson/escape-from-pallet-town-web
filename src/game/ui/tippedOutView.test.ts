import { describe, expect, it } from 'vitest';
import { tippedOut } from '../base/tippedOutArt';
import type { TippedMate, TippedOutShown } from '../run/tippedOut';
import { headOver } from './teamView';
import { isWritten, pointsAt, tippedOutScreen, tippedSaid } from './tippedOutView';

const mate = (name: string, dexId: number, more: Partial<TippedMate> = {}): TippedMate => ({ name, dexId, level: 6, shiny: false, fainted: false, cry: '', does: '', ...more });
const shown: TippedOutShown = {
  pack: 'raid-pack',
  things: [
    { id: 'medicine-bag', itemId: 'medicine-bag', name: "JOY'S MEDICINE BAG", count: '', stamp: 'HOME' },
    { id: 'potion', itemId: 'potion', name: 'POTION', count: '×2' },
    { id: 'money', itemId: 'money', name: '₽107', count: '₽107' },
  ],
  team: [mate('SQUIRTLE', 7, { cry: 'Lv 6!', does: 'Up from Lv 5.' }), mate('GEODUDE', 74, { fainted: true, does: 'Fainted.' })],
  caught: [mate('PIDGEY', 16, { cry: 'NEW!', does: 'Yours now.', shiny: true })],
  raid: { name: 'OUT WITH 4:15 LEFT', does: 'You beat a trainer.' },
};
const room = (touch: boolean) => tippedOut({ width: 1280, height: 720, ratio: 1, world: 3, touch, things: shown.things.map(isWritten), team: 2, caught: 1 });
const screen = (touch = false): string => tippedOutScreen({ room: room(touch), shown, touch, goesTo: 'Back to the Arena' });

describe('the bag tipped out on the arena floor', () => {
  it('has every thing and everybody on it, and one way on', () => {
    const html = screen();
    expect([...html.matchAll(/data-tipped="([^"]+)"/g)].map(([, on]) => on).sort()).toEqual(['caught:0', 'team:0', 'team:1', 'thing:0', 'thing:1', 'thing:2']);
    expect(html.match(/data-continue/g)).toHaveLength(1);
    expect(html).not.toContain('data-close');
    expect(html).not.toContain('kit-sign');
    expect(html).toContain('<span class="tipped-cry">NEW!</span>');
    expect(html.match(/tipped-stamp/g)).toHaveLength(1);
    expect(html.match(/is-fainted/g)).toHaveLength(1);
  });

  it('has room beside what is stamped and beside the money, and calls NEW! only where it lies on nothing', () => {
    expect(shown.things.map(isWritten)).toEqual([true, false, true]);
    expect(screen().match(/tipped-thing is-written/g)).toHaveLength(2);
    const heaped = Array.from({ length: 14 }, (_, at) => ({ ...shown.things[1], id: `potion ${at}` }));
    const phone = tippedOut({ width: 375, height: 607, ratio: 2, world: 2, touch: true, things: heaped.map(isWritten), team: 6, caught: 1 });
    const crowd = { ...shown, things: heaped, caught: [mate('PONYTA', 77, { cry: 'NEW!' })] };
    const lowest = Math.max(...phone.things.map(({ y, height }) => y + height));
    const html = tippedOutScreen({ room: phone, shown: crowd, touch: true, goesTo: 'Back to the Arena' });
    expect(html.includes('NEW!')).toBe(phone.caught[0].y - headOver(77) - 13 >= lowest);
    expect(tippedOutScreen({ room: { ...phone, things: phone.things.map((box) => ({ ...box, y: phone.caught[0].y - 40 })) }, shown: crowd, touch: true, goesTo: '' })).not.toContain('NEW!');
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
