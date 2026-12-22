import { describe, expect, it } from 'vitest';
import { SEND_OUT_BURST_MS } from '../base/partnerSendOut';
import type { StarterSpeciesId } from '../stash';
import { MOVE_ART } from './moveArt';
import { ARRIVAL_INKS, GOES_DOWN_MS, LINE_AFTER_MS, SETTLED_MS, arrivalAt, arrivalScale, stampsAt } from './partnerArrives';

const THREE = Object.keys(ARRIVAL_INKS);

describe.each(THREE)('%s out of its ball', (who) => {
  it('comes up from the ball to the middle, white and then in its own colours, and hangs there as itself', () => {
    expect(arrivalAt(who, 0)).toMatchObject({ along: 0, dusk: 0, lit: true });
    expect(arrivalAt(who, 0)!.size).toBeLessThan(0.2);
    for (const ms of [SETTLED_MS, 4000, 20000]) {
      const { size, wide, tall, ...now } = arrivalAt(who, ms)!;
      expect(now).toMatchObject({ along: 1, x: 0, up: 0, turns: 0, flip: false, lit: false, rays: 1 });
      expect([size, wide, tall].every((each) => Math.abs(each - 1) < 0.001)).toBe(true);
    }
  });

  it('is there, in its own colours and the right way up, before its line has been read', () => {
    expect(arrivalAt(who, LINE_AFTER_MS + 40)).toMatchObject({ lit: false, turns: 0 });
    // And its line is up sooner than it was.
    expect(LINE_AFTER_MS).toBeLessThan(SEND_OUT_BURST_MS + 160);
  });

  it('has its own pictures round it the whole time, all of them drawn, and clear of its face once it is still', () => {
    for (let ms = 0; ms < 6000; ms += 20) {
      for (const { art, frame, x, y } of arrivalAt(who, ms)!.bits) {
        expect(MOVE_ART[art][frame]).toBeDefined();
        expect(Math.abs(x)).toBeLessThanOrEqual(56);
        if (ms > SETTLED_MS) {
          expect(Math.abs(x)).toBeGreaterThanOrEqual(8);
        }
        expect(Math.abs(y)).toBeLessThanOrEqual(50);
      }
    }
    expect(arrivalAt(who, 3000)!.bits.length).toBeGreaterThan(2);
  });

  it('goes down to the heel the moment it is read, from wherever it had got to, and leaves the lights up', () => {
    for (const read of [120, 1500]) {
      const way = Array.from({ length: GOES_DOWN_MS / 10 }, (_each, step) => arrivalAt(who, read + step * 10, read)!);
      expect(way[0].along).toBeCloseTo(arrivalAt(who, read)!.along);
      way.slice(1).forEach((now, index) => {
        expect(now.along).toBeLessThanOrEqual(way[index].along);
        expect(now.dusk).toBeLessThanOrEqual(way[index].dusk);
      });
      // White as the big picture is swapped for the one that follows you.
      expect(way.at(-1)!.lit).toBe(true);
      expect(arrivalAt(who, read + GOES_DOWN_MS, read)).toBeNull();
    }
    expect(GOES_DOWN_MS).toBeLessThan(400);
  });
});

describe('the three of them', () => {
  it('each arrive their own way: one stamps, one spins, one grows', () => {
    const way = (who: StarterSpeciesId) => Array.from({ length: SETTLED_MS / 10 }, (_each, step) => arrivalAt(who, step * 10)!);
    expect(THREE.filter((who) => stampsAt(who) !== null)).toEqual(['charmander']);
    expect(THREE.filter((who) => way(who).some(({ turns }) => turns > 0))).toEqual(['squirtle']);
    expect(THREE.filter((who) => way(who).some(({ x }) => x !== 0))).toEqual(['bulbasaur']);
    const arts = THREE.map((who) => new Set(way(who).flatMap(({ bits }) => bits.map(({ art }) => art))));
    expect([...arts[0]].filter((art) => arts[1].has(art) || arts[2].has(art))).toEqual([]);
    expect([...arts[1]].filter((art) => arts[2].has(art))).toEqual([]);
  });

  it('are drawn a whole number of times their size, as big as the space takes', () => {
    // The hall's own stage less the box along its foot: a laptop's, a tall phone's, the smallest phone's.
    expect(arrivalScale(402, 168)).toBe(2);
    expect(arrivalScale(412, 408)).toBe(4);
    expect(arrivalScale(375, 213)).toBe(2);
    expect(arrivalScale(60, 60)).toBe(1);
  });
});
