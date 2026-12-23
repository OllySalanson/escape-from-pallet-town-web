import { describe, expect, it } from 'vitest';
import { aimToFollow, encodeAim, readAim, type RoomAim } from './friendAims';

const JO = '22222222-2222-4222-8222-222222222222';
const at = (landing: string, hold: RoomAim['hold']): RoomAim => ({ landing, hold });

describe('where everybody in a raid room comes down (two friends on their first night, 23 Dec 2026)', () => {
  it('says a way in and what keeps somebody to it, and reads nothing else', () => {
    const aim = { from: JO, landing: 'greystone-vale-stepping-stones', hold: 'sent' } as const;
    expect(readAim(encodeAim(aim))).toEqual(aim);
    expect(readAim({ ...encodeAim(aim), u: 'jo' })).toBeNull();
    expect(readAim({ ...encodeAim(aim), i: '<b>x</b>' })).toBeNull();
    expect(readAim({ ...encodeAim(aim), i: 'a'.repeat(200) })).toBeNull();
    expect(readAim({ ...encodeAim(aim), h: 'boss' })).toBeNull();
    expect(readAim({ k: 'o', u: JO, h: 'home' })).toBeNull();
    expect(readAim(null)).toBeNull();
  });

  it('brings whoever is free to the friend who cannot choose, whoever made the room', () => {
    const friends = [at('mill', 'free'), at('crossing', 'sent')];
    expect(aimToFollow('host', friends)).toBe('crossing');
    expect(aimToFollow('free', friends)).toBe('crossing');
  });

  it('brings a guest to the host when nobody is sent anywhere, and the host to nobody', () => {
    expect(aimToFollow('free', [at('moor', 'host')])).toBe('moor');
    expect(aimToFollow('host', [at('moor', 'free')])).toBeNull();
    expect(aimToFollow('free', [at('moor', 'free')])).toBeNull();
  });

  it('never moves somebody a mission sends somewhere', () => {
    expect(aimToFollow('sent', [at('crossing', 'sent'), at('mill', 'host')])).toBeNull();
  });
});
