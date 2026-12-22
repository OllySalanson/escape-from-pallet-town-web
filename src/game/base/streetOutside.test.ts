import { describe, expect, it } from 'vitest';
import { getBaseMap } from './baseMap';
import { BASE_DOORS, doorNamed, doorstep } from './doors';
import { BASE_ROOMS, roomNamed } from './rooms';
import { cutRoomOut, doorwayOf, furtherOut, isInTheStreet, streetReach, streetUnder, WALL_THICK } from './streetOutside';

/** Every room but THE RAID ARENA's hall, whose front is its own. */
const ROOMS = BASE_ROOMS.filter(({ id }) => id !== 'raid-arena');

describe('the street outside a room', () => {
  it('is the one its own mat goes out to: a step down off the mat is the step before its door', () => {
    for (const room of ROOMS.filter(({ mat }) => mat !== null)) {
      const door = doorNamed(room.id)!;
      const under = streetUnder(room, roomNamed)!;
      const doorway = door.tiles[Math.floor(door.tiles.length / 2)];
      expect({ x: under.x + room.mat!.x, y: under.y + room.height }, room.id).toEqual(doorstep(doorway));
      expect(getBaseMap([]).collision[doorstep(doorway).y][doorstep(doorway).x], room.id).toBe(false);
    }
  });

  it('is there for a room with no door of its own too, from the house its stairs go down into', () => {
    expect(ROOMS.filter(({ id }) => !BASE_DOORS.some((door) => door.id === id)).map(({ id }) => id).sort()).toEqual(['bolthole-upstairs', 'chart-room']);
    for (const room of ROOMS) {
      expect(streetUnder(room, roomNamed), room.id).not.toBeNull();
    }
  });

  // Fifteen by ten tiles: 240 by 160 pixels.
  it('is painted as far as the camera can see past each side, and never less than the wall stands on', () => {
    const house = { width: 15, height: 10 };
    expect(streetReach(house, { x: -32, y: 0, width: 304, height: 232 })).toEqual({ left: 2, right: 2, up: 1, down: 5 });
    expect(streetReach(house, { x: 0, y: 0, width: 240, height: 160 })).toEqual({ left: 1, right: 1, up: 1, down: 1 });
    expect(furtherOut({ left: 2, right: 2, up: 1, down: 5 }, { left: 1, right: 14, up: 3, down: 4 })).toEqual({ left: 2, right: 14, up: 3, down: 5 });
  });

  it('starts past the front wall, and is no part of the floor', () => {
    const house = roomNamed('bolthole')!;
    expect(isInTheStreet(house, { x: 0, y: house.height })).toBe(true);
    expect(isInTheStreet(house, { x: 0, y: house.height - 1 })).toBe(false);
  });
});

describe('the shape cut out of it', () => {
  /** A room of these rows, `#` its floor and `.` black. */
  const art = (rows: readonly string[]): Uint8ClampedArray => new Uint8ClampedArray(rows.flatMap((row) => [...row].flatMap((each) => (each === '#' ? [200, 180, 90, 255] : [0, 0, 0, 255]))));
  const shape = (cells: Uint8Array, width: number): string[] => Array.from({ length: cells.length / width }, (_row, y) => [...cells.slice(y * width, (y + 1) * width)].join(''));

  it('is the room less the corners FireRed cuts off with black, and not less a black thing in it', () => {
    const rows = ['..####..', '.######.', '###..###', '########', '.######.'];
    expect(shape(cutRoomOut(art(rows), 8, 5, null).outside, 8)).toEqual(['11000011', '10000001', '00000000', '00000000', '10000001']);
  });

  it('has a wall round it a few pixels thick, its shadow outermost, open at the mat', () => {
    const rows = ['##########', '##########'];
    const wall = shape(cutRoomOut(art(rows), 10, 2, { from: 3, to: 7 }).wall, 10 + WALL_THICK * 2);
    expect(wall[0]).toBe('2'.repeat(16));
    expect(wall[3]).toBe('2110000000000112');
    expect(wall[5]).toBe('2111110000111112');
    expect(wall[7]).toBe('2222220000222222');
    expect(cutRoomOut(art(rows), 10, 2, null).wall.slice(-16).every((each) => each === 2)).toBe(true);
  });

  it('stands open as wide as the mat is drawn, and nowhere in a room with none', () => {
    expect(doorwayOf(roomNamed('bolthole')!)).toEqual({ from: 108, to: 132 });
    expect(doorwayOf(roomNamed('bolthole-upstairs')!)).toBeNull();
  });
});
