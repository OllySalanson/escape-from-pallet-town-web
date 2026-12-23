import { describe, expect, it } from 'vitest';
import { floorboards } from './roomGround';
import { FINGERTIP, nextOne, type Box } from './roomMeasures';
import { HELD_BY, paintSettingsRoom, paintThing, PICTURES, SETTLED, settingsRoom, type SettingsRoomAsk, type SettingsThing, type ThingLook } from './settingsRoomArt';

const DESK: readonly SettingsThing[] = ['names', 'sound', 'screen', 'feedback'];
const PHONE: readonly SettingsThing[] = ['names', 'sound', 'screen', 'rumble', 'feedback'];
const LAPTOP: SettingsRoomAsk = { width: 1280, height: 720, ratio: 1, world: 3, touch: false, things: DESK };
/** 412x915 and 375x667 as the game has the whole glass of them. */
const TALL: SettingsRoomAsk = { ...LAPTOP, width: 412, height: 855, ratio: 2.625, world: 2, touch: true, things: PHONE };
const WINDOWS: Readonly<Record<string, SettingsRoomAsk>> = {
  laptop: LAPTOP,
  'a big screen': { ...LAPTOP, width: 1920, height: 1080, world: 4 },
  'a small window': { ...LAPTOP, width: 640, height: 480, world: 1 },
  'a tall phone': TALL,
  'a small phone': { ...TALL, width: 375, height: 607, ratio: 2 },
  'the smallest phone': { ...TALL, width: 320, height: 508, ratio: 2, world: 1 },
  'a narrow phone': { ...TALL, width: 360, height: 680, ratio: 3 },
  'a phone on its side': { ...TALL, width: 915, height: 360 },
  'the lowest window there is': { ...TALL, width: 740, height: 308, ratio: 3 },
  'a small phone on its side': { ...TALL, width: 667, height: 375, ratio: 2 },
  'a tablet': { ...TALL, width: 768, height: 1024, ratio: 2 },
};
/** An iPhone cannot shake or fill its screen, and the music may be back one day. */
const OFFERED: Readonly<Record<string, readonly SettingsThing[]>> = {
  'at a desk': DESK,
  'on a phone': PHONE,
  'on an iPhone': ['names', 'sound', 'feedback'],
  'a phone that shakes and no more': ['names', 'sound', 'rumble', 'feedback'],
  'with music': ['names', 'music', 'sound', 'screen', 'feedback'],
  'all of them': ['names', 'music', 'sound', 'screen', 'rumble', 'feedback'],
};
const EVERY = Object.entries(WINDOWS).flatMap(([name, ask]) => Object.entries(OFFERED).map(([what, things]) => [`${name}, ${what}`, { ...ask, things }] as const));

const meet = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const upFrom = ({ x, y }: { readonly x: number; readonly y: number }, wide: number, tall: number): Box => ({ x: x - wide / 2, y: y + 1 - tall, width: wide, height: tall });

const painted = (thing: SettingsThing, look: Partial<ThingLook>): Uint8ClampedArray => {
  const { wide, tall } = PICTURES[thing];
  const into = new Uint8ClampedArray(wide * tall * 4);
  paintThing(into, thing, { on: true, since: SETTLED, beat: 0, looked: false, level: 0, ...look });
  return into;
};
const same = (one: Uint8ClampedArray, other: Uint8ClampedArray): boolean => one.every((byte, at) => byte === other[at]);

describe('where everything in SETTINGS stands', () => {
  it('has all of it on the glass, clear of the foot and of each other, with the two of you in front', () => {
    const faults: string[] = [];
    for (const [name, ask] of EVERY) {
      const room = settingsRoom(ask);
      if (room.places.map(({ thing }) => thing).sort().join() !== [...ask.things].sort().join()) {
        faults.push(`${name}: something is not there`);
      }
      if (room.width * room.unit > ask.width || room.height * room.unit > ask.height) {
        faults.push(`${name}: does not fit its window`);
      }
      // The notes over the radio cross nothing but the ground.
      const things = room.places.map(({ thing, at }) => upFrom(at, HELD_BY[thing].wide, HELD_BY[thing].tall));
      const people = [room.you, room.partner].map((feet) => upFrom(feet, 16, 21));
      const all = [...things, ...people];
      for (const { x, y, width, height } of all) {
        if (x < 0 || y < 0 || x + width > room.width || y + height > room.foot.y) {
          faults.push(`${name}: something is off the glass at ${x}, ${y}`);
        }
      }
      all.forEach((one, at) => all.slice(at + 1).forEach((other) => meet(one, other) && faults.push(`${name}: two of them stand in each other at ${other.x}, ${other.y}`)));
    }
    expect(faults).toEqual([]);
  });

  it('gives a finger a whole fingertip for each of them, and no other under it', () => {
    const faults: string[] = [];
    for (const [name, ask] of EVERY.filter(([, { touch }]) => touch)) {
      const { unit, places } = settingsRoom(ask);
      const tip = Math.ceil(FINGERTIP / unit - 0.01);
      const tips = places.map(({ thing, at }) => upFrom(at, Math.max(tip, HELD_BY[thing].wide), Math.max(tip, HELD_BY[thing].tall)));
      tips.forEach((one, at) => tips.slice(at + 1).forEach((other) => meet(one, other) && faults.push(`${name}: a finger is on two of them`)));
    }
    expect(faults).toEqual([]);
  });

  it('is drawn at the size the game is, and is one row on a laptop with the arrows going along it', () => {
    const { unit, places } = settingsRoom(LAPTOP);
    expect(unit).toBe(3);
    expect(places.map(({ thing }) => thing)).toEqual(['names', 'sound', 'screen', 'feedback']);
    const feet = places.map(({ at }) => at);
    expect([0, 1, 2].map((from) => nextOne(feet, from, 'ArrowRight'))).toEqual([1, 2, 3]);
    expect(nextOne(feet, 3, 'ArrowRight')).toBeUndefined();
    expect(nextOne(feet, 1, 'ArrowUp')).toBeUndefined();
  });

  it('can be gone round by the arrows wherever they stand', () => {
    for (const [name, ask] of EVERY) {
      const feet = settingsRoom(ask).places.map(({ at }) => at);
      const reached = new Set([0]);
      for (const from of reached) {
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].map((key) => nextOne(feet, from, key)).forEach((to) => to !== undefined && reached.add(to));
      }
      expect(reached.size, name).toBe(feet.length);
    }
  });
});

describe('the things themselves', () => {
  it('each look another way when they are off, from across the room', () => {
    for (const thing of ['names', 'music', 'screen', 'rumble', 'sound'] as const) {
      const [on, off] = [painted(thing, { on: true, level: 4 }), painted(thing, { on: false, level: 0 })];
      const changed = Array.from({ length: on.length / 4 }, (_pixel, at) => at * 4).filter((at) => [0, 1, 2, 3].some((byte) => on[at + byte] !== off[at + byte]));
      expect(changed.length, thing).toBeGreaterThan(thing === 'music' ? 3 : 40);
    }
  });

  it('stand on the ground, whole, with room round them for the light the cursor puts there', () => {
    for (const [thing, { wide, tall }] of Object.entries(PICTURES) as [SettingsThing, { wide: number; tall: number }][]) {
      const there = (picture: Uint8ClampedArray, x: number, y: number): boolean => picture[(y * wide + x) * 4 + 3] > 0;
      const across = Array.from({ length: wide }, (_x, x) => x);
      // Its notes aside, which may leave the picture they are in.
      const [bare, lit] = [painted(thing, { on: thing !== 'sound', level: 3 }), painted(thing, { on: thing !== 'sound', level: 3, looked: true })];
      expect(across.some((x) => there(bare, x, tall - 2)), `${thing} is on the ground`).toBe(true);
      expect(across.some((x) => there(bare, x, tall - 1)), `${thing} is not under it`).toBe(false);
      expect(across.some((x) => there(bare, x, 0)), `${thing} has all its head`).toBe(false);
      const down = Array.from({ length: tall }, (_y, y) => y);
      expect(down.some((y) => there(bare, 0, y) || there(bare, wide - 1, y)), `${thing} has both its sides`).toBe(false);
      expect(across.some((x) => there(lit, x, tall - 1)), `${thing} is lit all round`).toBe(true);
    }
  });

  it('go from one to the other a step at a time, and end as they are when nothing moves', () => {
    for (const on of [true, false]) {
      for (const thing of ['names', 'screen'] as const) {
        const steps = [0, 1, 2, 3, 4, 5, SETTLED].map((since) => painted(thing, { on, since }));
        expect(same(steps[0], steps[6]), `${thing} is changed at once`).toBe(false);
        expect(same(steps[5], steps[6]), `${thing} has settled`).toBe(true);
      }
    }
  });

  it('has notes come up off the radio for as long as it is on, and none when it is off', () => {
    const { wide } = PICTURES.sound;
    // Over the top of its aerial there is only ever a note.
    const overIt = (look: Partial<ThingLook>): boolean => painted('sound', look).subarray(0, wide * 28 * 4).some((byte) => byte > 0);
    expect(Array.from({ length: 14 }, (_beat, beat) => overIt({ beat })).filter(Boolean).length).toBeGreaterThan(10);
    expect(Array.from({ length: 14 }, (_beat, beat) => overIt({ beat, on: false })).some(Boolean)).toBe(false);
  });
});

it('puts the ground and a shade under each of them, and nothing outside the light', () => {
  const room = settingsRoom(LAPTOP);
  const into = new Uint8ClampedArray(room.width * room.height * 4);
  paintSettingsRoom(into, room, floorboards(), { you: true, partner: true });
  const lit = ({ x, y }: { readonly x: number; readonly y: number }): number => into[(Math.round(y) * room.width + Math.round(x)) * 4 + 3];
  room.places.forEach(({ thing, at }) => expect(lit(at), thing).toBe(255));
  expect(lit({ x: 0, y: 0 })).toBe(0);
});
