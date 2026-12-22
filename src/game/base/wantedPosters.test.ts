import { describe, expect, it } from 'vitest';
import { blank } from '../film/pixels';
import { moustached, posterFar } from '../film/wanted';
import { BANK_MISSIONS } from './bankMissions';
import { BASE_SIGNS, getBaseMapWithEveryPlace } from './baseMap';
import { doorAt } from './doors';
import { CLOUD_BANK_COUNT, isUnderCloud } from './harbourCloud';
import { HARBOUR_LANDMARKS, landmarkFaced } from './landmarks';
import { bossFilmOwed, missionsDone, POSTER_FALL_MS, posterDrop, posterOn, postersAreUp, TURN_AT, WANTED_POSTERS } from './wantedPosters';

const errands = (count: number) =>
  BANK_MISSIONS.slice(0, count).map(({ errand }) => ({ id: errand.id, status: 'completed' as const, found: 1, lossesHeard: 1 }));

describe('the film of whoever sent TEAM PLANET', () => {
  it("is owed from OAK'S PARCEL coming home until it has been seen, and then the next from half of the ring, and never with all of it home", () => {
    const parcel = BANK_MISSIONS.findIndex(({ errand }) => errand.id === 'oaks-parcel') + 1;
    for (let home = 0; home <= CLOUD_BANK_COUNT; home += 1) {
      const owed = home >= CLOUD_BANK_COUNT ? null : home >= TURN_AT ? 'turn' : home >= parcel ? 'boss' : null;
      expect(bossFilmOwed({ errands: errands(home) }), `${home} home`).toBe(owed);
      expect(bossFilmOwed({ errands: errands(home), filmsSeen: ['boss'] }), `${home} home, the first seen`).toBe(owed === 'turn' ? 'turn' : null);
      expect(bossFilmOwed({ errands: errands(home), filmsSeen: ['boss', 'turn'] }), `${home} home, both seen`).toBeNull();
    }
  });
});

describe("TEAM PLANET's posters of the player on the town's walls", () => {
  it('go up when half of the ring is home, and not a mission sooner', () => {
    expect(TURN_AT * 2).toBe(CLOUD_BANK_COUNT);
    for (let home = 0; home <= CLOUD_BANK_COUNT; home += 1) {
      const progress = { errands: errands(home) };
      expect(missionsDone(progress)).toBe(home);
      expect(postersAreUp(progress), `${home} home`).toBe(home >= TURN_AT);
    }
  });

  it('hang on a wall, each read from open ground below it, and never where something else answers', () => {
    const { collision } = getBaseMapWithEveryPlace();
    for (const { id, tile } of WANTED_POSTERS) {
      expect(collision[tile.y][tile.x], `${id}: a wall`).toBe(true);
      expect(collision[tile.y + 1][tile.x], `${id}: ground below`).toBe(false);
      expect(doorAt(tile), `${id}: no door`).toBeUndefined();
      expect(BASE_SIGNS.some((sign) => sign.x === tile.x && sign.y === tile.y), `${id}: no sign`).toBe(false);
      expect(HARBOUR_LANDMARKS.some((each) => landmarkFaced(each, tile)), `${id}: no landmark`).toBe(false);
      expect(posterOn(tile)?.id).toBe(id);
    }
  });

  it('are drawn on the tile they are read off', () => {
    const { width, height } = posterFar({ sheet: blank(64, 128) });
    for (const { id, at, tile } of WANTED_POSTERS) {
      const middle = { x: at.x * 16 + width / 2, foot: at.y * 16 + height };
      expect(Math.floor(middle.x / 16), id).toBe(tile.x);
      expect(middle.foot, id).toBeGreaterThan(tile.y * 16);
      expect(middle.foot, id).toBeLessThanOrEqual((tile.y + 1) * 16);
    }
  });

  it('are nearly all out of the cloud the day they land', () => {
    expect(WANTED_POSTERS.filter(({ tile }) => !isUnderCloud(tile, TURN_AT)).length).toBeGreaterThanOrEqual(6);
  });

  it('come down on to the wall and are flat', () => {
    let last = Number.POSITIVE_INFINITY;
    for (let ms = 0; ms <= POSTER_FALL_MS; ms += 10) {
      expect(posterDrop(ms)).toBeLessThanOrEqual(last);
      last = posterDrop(ms);
    }
    expect(posterDrop(POSTER_FALL_MS)).toBe(0);
  });

  it('draws a moustache on a copy, and leaves the player as they are', () => {
    const sheet = blank(64, 128);
    const before = sheet.data.slice();
    expect(moustached(sheet).data).not.toEqual(before);
    expect(sheet.data).toEqual(before);
  });
});
