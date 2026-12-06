import { describe, expect, it } from 'vitest';
import { TILE_SIZE } from '../worldMap';
import {
  BAG_ON_THE_COUNTER,
  BAG_SEAT,
  BEFORE_JOY,
  MACHINE_CHIME_MS,
  MACHINE_FLASH_MS,
  MACHINE_SLOTS,
  ballsOnTheMachine,
} from './joysCounter';
import { ERRAND_DISPLAY, roomNamed } from './rooms';

const center = roomNamed('pokemon-centre')!;
const joy = center.keeper!.position;
const key = (tile: { x: number; y: number }): string => `${tile.x},${tile.y}`;

describe("Joy's counter, where the first mission ends", () => {
  it('stands the player across the counter from her, on the floor', () => {
    expect(BEFORE_JOY).toEqual({ x: joy.x, y: joy.y + 2 });
    expect(center.counter.map(key)).toContain(key({ x: joy.x, y: joy.y + 1 }));
    expect(center.counter.map(key)).not.toContain(key(BEFORE_JOY));
  });

  it('sets her bag down on a cell of the counter, at her right hand, and it stays there drawn', () => {
    expect(center.counter.map(key)).toContain(key({ x: BAG_SEAT, y: joy.y + 1 }));
    expect(BAG_SEAT).toBeGreaterThan(joy.x);
    expect(Math.floor(BAG_ON_THE_COUNTER.x / TILE_SIZE)).toBe(BAG_SEAT);
    const shown = ERRAND_DISPLAY['medicine-bag'];
    expect(shown.room).toBe('pokemon-centre');
    expect({ x: shown.x, y: shown.y }).toEqual(BAG_ON_THE_COUNTER);
    expect(shown.tiles).toEqual([{ x: BAG_SEAT, y: joy.y + 1 }]);
  });

  it('puts a ball on the machine for each Pokémon at base, as many as it holds', () => {
    expect(ballsOnTheMachine(0)).toBe(1);
    expect(ballsOnTheMachine(1)).toBe(1);
    expect(ballsOnTheMachine(4)).toBe(4);
    expect(ballsOnTheMachine(20)).toBe(MACHINE_SLOTS.length);
  });

  it("seats each ball over one of the machine's six lights, none on another", () => {
    // The lights are the piece's 2x2 squares at x 92 and 98, y 27, 31 and 35; a ball is 5x5 from its top left.
    const lights = [92, 98].flatMap((x) => [27, 31, 35].map((y) => ({ x, y })));
    for (const slot of MACHINE_SLOTS) {
      const covered = lights.filter((light) => light.x >= slot.x && light.x + 1 < slot.x + 5 && light.y >= slot.y && light.y + 1 < slot.y + 5);
      expect(covered).toHaveLength(1);
    }
    expect(new Set(MACHINE_SLOTS.map(key)).size).toBe(MACHINE_SLOTS.length);
  });

  it('flashes the balls for longer than a 100ms frame, and stops before the next chime', () => {
    expect(MACHINE_FLASH_MS).toBeGreaterThan(100);
    expect(MACHINE_FLASH_MS).toBeLessThan(MACHINE_CHIME_MS);
  });
});
