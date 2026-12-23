import { describe, expect, it } from 'vitest';
import { FriendGoings, GOING_FADE_MS, HOME_WAVE_MS, LIFTED_MS, goingPose } from './friendGoing';
import type { NamedFigure } from '../harbour/harbourLink';
import { ARRIVAL_FALL_HEIGHT } from '../world/raidArrival';
import { mapPlace, type RaidPlace } from './raidProtocol';

const HERE = mapPlace('greystone-vale');
const jo: NamedFigure<RaidPlace> = { id: 'jo', name: 'JO', place: HERE, tile: { x: 5, y: 5 }, toward: null, progress: 0, facing: 'left', behind: { x: 6, y: 5 } };

describe('how a friend goes', () => {
  it('home: a hand up, and then gone', () => {
    expect(goingPose('home', 0)).toMatchObject({ waving: true, fade: 1, lift: 0 });
    expect(goingPose('home', HOME_WAVE_MS + GOING_FADE_MS / 2)).toMatchObject({ waving: false, fade: 0.5 });
    expect(goingPose('home', HOME_WAVE_MS + GOING_FADE_MS)).toBeNull();
  });

  it('lost: up off the ground, faster and faster, and out of sight; with less motion they only go', () => {
    const lifts = [0, 0.25, 0.5, 0.75].map((part) => goingPose('lost', LIFTED_MS * part)!.lift);
    expect(lifts).toEqual([...lifts].sort((a, b) => a - b));
    expect(lifts[3] - lifts[2]).toBeGreaterThan(lifts[1] - lifts[0]);
    expect(lifts[3]).toBeLessThan(ARRIVAL_FALL_HEIGHT);
    expect(goingPose('lost', LIFTED_MS)).toBeNull();
    expect(goingPose('lost', GOING_FADE_MS / 2, true)).toMatchObject({ lift: 0, fade: 0.5 });
  });

  it('asleep: on their feet where they were, for as long as it takes', () => {
    expect(goingPose('asleep', 3_600_000)).toMatchObject({ sleeping: true, fade: 1, lift: 0 });
  });

  it('stands them on the tile they were stepping to, their partner behind them, until they are seen again', () => {
    const goings = new FriendGoings();
    goings.see([{ ...jo, toward: { x: 4, y: 5 }, progress: 0.5, saying: 'THANKS!' }]);
    goings.went('jo', 'quiet', 1_000);
    goings.went('jo', 'asleep', 4_000);
    const [{ figure, how }] = goings.on(HERE, 4_000);
    expect(how).toBe('asleep');
    expect(figure).toMatchObject({ tile: { x: 4, y: 5 }, behind: { x: 5, y: 5 }, toward: null, progress: 0 });
    expect(figure.saying).toBeUndefined();
    expect(goings.on(mapPlace('route-1'), 4_000)).toEqual([]);
    goings.see([jo]);
    expect(goings.on(HERE, 4_000)).toEqual([]);
  });

  it('draws nobody going who was never seen here', () => {
    const goings = new FriendGoings();
    goings.went('jo', 'lost', 0);
    expect(goings.on(HERE, 0)).toEqual([]);
  });
});
