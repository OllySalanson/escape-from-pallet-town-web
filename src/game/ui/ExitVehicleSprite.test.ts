import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { LOCKED_RIDE_ALPHA, RIDE_ARRIVAL_MS, type ExitRide } from '../world/exitVehicles';
import { RAID_CLOUD_DEPTH } from '../world/depths';
import { ExitVehicleSprite } from './ExitVehicleSprite';

/** A drawn thing whose setters chain and remember where it was put. */
interface Drawn {
  x: number;
  y: number;
  [method: string]: unknown;
}

function drawn(): Drawn & { setPosition(x: number, y: number): Drawn } {
  const object = { x: 0, y: 0 } as Drawn & { setPosition(x: number, y: number): Drawn };
  const chain = (name: string, apply?: (...args: number[]) => void) => {
    object[name] = (...args: number[]) => {
      apply?.(...args);
      return object;
    };
  };
  chain('setPosition', (x, y) => {
    object.x = x;
    object.y = y;
  });
  for (const name of ['setAlpha', 'setFrame', 'setFlipX', 'setDepth', 'setVisible', 'fillStyle', 'fillEllipse', 'destroy']) {
    chain(name);
  }
  return object;
}

const scene = {
  add: {
    image: (x: number, y: number) => drawn().setPosition(x, y),
    graphics: () => drawn(),
  },
} as unknown as Phaser.Scene;

/** A bicycle parked on an exit, facing west, the way out. */
const BIKE: ExitRide = { vehicle: 'bike', facing: 'left', at: { x: 10, y: 10 } };

function ride(open: boolean) {
  const sprite = new ExitVehicleSprite(scene, BIKE, { open, depth: { waiting: 1, open: 2 } });
  const image = (sprite as unknown as { image: { x: number } }).image;
  const rest = (sprite as unknown as { restX: number }).restX;
  return { sprite, away: () => image.x - rest };
}

// The first-session critic, 7 Dec 2026: Oak called the bike while the player
// was across the village, it came in where nobody was looking, and the player
// ran out to a bike already parked - the escape never had its ride arrive.
describe("a ride called while it is out of sight", () => {
  it('waits out where it comes in from until its exit is seen, then comes in where the player is watching', () => {
    const { sprite, away } = ride(false);
    sprite.setOpen(true);
    expect(sprite.onItsWay).toBe(true);

    expect(sprite.update(1_000, false)).toBe(false);
    expect(away()).toBeLessThan(0);
    // Still waiting however long nobody looks.
    expect(sprite.update(60_000, false)).toBe(false);
    expect(away()).toBeLessThan(0);

    expect(sprite.update(61_000, true)).toBe(true);
    expect(sprite.onItsWay).toBe(false);
    expect(away()).toBeLessThan(0);
    expect(sprite.update(61_000 + RIDE_ARRIVAL_MS / 2, true)).toBe(false);
    expect(sprite.update(61_000 + RIDE_ARRIVAL_MS, true)).toBe(false);
    expect(away()).toBe(0);
  });

  it('comes in once only: looked away from and back at, it is already there', () => {
    const { sprite, away } = ride(false);
    sprite.setOpen(true);
    expect(sprite.update(0, true)).toBe(true);
    sprite.update(RIDE_ARRIVAL_MS, false);
    expect(sprite.update(RIDE_ARRIVAL_MS + 100, true)).toBe(false);
    expect(away()).toBe(0);
  });

  it('is simply there when its exit was open from the start', () => {
    const { sprite, away } = ride(true);
    expect(sprite.onItsWay).toBe(false);
    expect(sprite.update(0, false)).toBe(false);
    expect(away()).toBe(0);
  });

  it('is still on its way when the world is built again round it, after a fight', () => {
    const sprite = new ExitVehicleSprite(scene, BIKE, { open: true, coming: true, depth: { waiting: 1, open: 2 } });
    expect(sprite.onItsWay).toBe(true);
    expect(sprite.update(0, false)).toBe(false);
    expect(sprite.update(100, true)).toBe(true);
  });

  it('is not on its way once its exit shuts again', () => {
    const { sprite } = ride(false);
    sprite.setOpen(true);
    sprite.setOpen(false);
    expect(sprite.onItsWay).toBe(false);
    expect(sprite.update(0, true)).toBe(false);
  });
});

// Walked on to too early at WESTWARD ROAD, the bike was faint under the
// player's feet and under the mission's cloud: nobody could see it shake.
describe('a ride that says no', () => {
  function waiting() {
    const { sprite, away } = ride(false);
    const image = (sprite as unknown as { image: Record<string, unknown> }).image;
    const seen = { alpha: 0, depth: 0 };
    image.setAlpha = (alpha: number) => {
      seen.alpha = alpha;
      return image;
    };
    image.setDepth = (depth: number) => {
      seen.depth = depth;
      return image;
    };
    return { sprite, away, seen };
  }

  it('stands whole over the cloud in front of the player while it does, shaken, and waits again after', () => {
    const { sprite, away, seen } = waiting();
    sprite.refuse(1_000, 900, { still: false, onIt: true });
    expect(seen.depth).toBeGreaterThan(RAID_CLOUD_DEPTH);
    sprite.update(1_400);
    expect(seen.alpha).toBe(1);
    const out = away();
    expect(out).toBeLessThanOrEqual(-16);
    sprite.shaken.x = 1;
    sprite.update(1_410);
    expect(away()).toBe(out + 1);
    sprite.shaken.x = 0;
    sprite.update(1_900);
    expect(away()).toBe(0);
    expect(seen).toEqual({ alpha: LOCKED_RIDE_ALPHA, depth: 1 });
  });

  it('comes in as it always does when it is called in the middle of saying no', () => {
    const { sprite, away, seen } = waiting();
    sprite.refuse(1_000, 900, { still: false, onIt: true });
    sprite.setOpen(true);
    expect(seen.depth).toBe(2);
    expect(sprite.update(1_100, true)).toBe(true);
    sprite.update(1_100 + RIDE_ARRIVAL_MS, true);
    expect(away()).toBe(0);
    expect(seen.alpha).toBe(1);
  });
});
