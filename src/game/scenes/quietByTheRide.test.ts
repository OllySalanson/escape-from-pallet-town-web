import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import type { GridPosition } from '../movement/gridMovement';
import { extractionPointsOn } from '../world/extractionPoints';
import { CALL_EVERY_MS, NO_CALL, type CallState } from '../world/villageCalls';
import { getWorldMap } from '../worldMap';
import { WorldScene } from './WorldScene';

/**
 * "Nothing here. Keep walking.", said over the ride home the compass had just
 * brought a newcomer to (the non-gamer playtest, 22 Dec 2026). It is the old
 * collier's joke, and it stands: he keeps it for somebody passing.
 */

const map = getWorldMap('greystone-vale');
const gate = (label: string): GridPosition => extractionPointsOn('greystone-vale').find((each) => each.label === label)!.position;

/** Stood a step from a gate with the compass on `target`, green for a way out: what the people there call. */
function heardAt(label: string, compass: { readonly target: GridPosition; readonly out: boolean } | null, saying: CallState = NO_CALL): string | null {
  const at = gate(label);
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  const centre = (tile: GridPosition): GridPosition => ({ x: tile.x * 16 + 8, y: tile.y * 16 + 8 });
  const people = map.entities.filter((entity) => entity.calls && Math.hypot(entity.position.x - at.x, entity.position.y - at.y) <= 5);
  Object.assign(scene as object, {
    currentMap: { ...map, entities: people },
    currentTile: at,
    npcSprites: new Map(people.map((entity) => [entity.id, { x: entity.position.x * 16, y: entity.position.y * 16 }])),
    judgeTiming: () => false,
    racerCalls: () => undefined,
    raidWay: () => ({ mark: compass && { ...compass, target: centre(compass.target) } }),
    villageCall: saying,
    dialogBox: { visible: false },
    seatVillageBubble: () => undefined,
  });
  const driven = scene as unknown as { advanceVillageCalls(deltaMs: number): void; villageCall: CallState };
  driven.advanceVillageCalls(CALL_EVERY_MS);
  return driven.villageCall.saying?.words ?? null;
}

describe('the people standing by a ride home', () => {
  const GATES = [['CHARCOAL TRACK', 'Nothing here. Keep walking.'], ['LOW WATER STAIR', 'Not yet. Not yet.']] as const;

  it('keep quiet while the compass is bringing the player to it', () => {
    for (const [label] of GATES) {
      expect(heardAt(label, { target: gate(label), out: true })).toBeNull();
    }
  });

  it('call out as ever to somebody passing, or on the way to another gate', () => {
    for (const [label, words] of GATES) {
      expect(heardAt(label, null)).toBe(words);
      // A job that happens to lie there is not the way home.
      expect(heardAt(label, { target: gate(label), out: false })).toBe(words);
      expect(heardAt(label, { target: gate('WESTWARD ROAD'), out: true })).toBe(words);
    }
  });

  it('stop at once when the compass turns to it, half way through a call', () => {
    const collier = map.entities.find((entity) => entity.calls?.includes('Nothing here. Keep walking.'))!;
    const calling: CallState = { saying: { id: collier.id, words: 'Nothing here. Keep walking.', leftMs: 60_000 }, untilNextMs: 0, lastId: collier.id };
    expect(heardAt('CHARCOAL TRACK', null, calling)).toBe('Nothing here. Keep walking.');
    expect(heardAt('CHARCOAL TRACK', { target: gate('CHARCOAL TRACK'), out: true }, calling)).toBeNull();
  });
});
