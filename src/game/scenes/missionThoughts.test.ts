import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; }, Intersects: { RectangleToRectangle: () => false } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
    Scale: { Events: { RESIZE: 'resize' } },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));
vi.mock('../harbour/harbour', () => ({ harbour: () => null, harbourHouses: () => null }));

import { BaseScene } from './BaseScene';
import { Bag } from '../items';
import { CHARMANDER, PokemonParty } from '../pokemon';
import { createStartingStash } from '../stash';
import { FIRST_CONTRACT_ID } from '../objectives/contracts';
import { DEFAULT_RAID_PROGRESS, type RaidProgress, type RestoredGame } from '../save/SaveManager';
import { roomNamed } from '../base/rooms';
import { HARBOUR_PEOPLE } from '../base/harbourLife';
import type { ErrandRecord } from '../hub/errands';

/** A drawn thing as the stub hands it out: where it was put, and which kind of mark it is. */
interface Drawn {
  kind: 'thought' | 'mark' | 'image';
  x: number;
  y: number;
}

/**
 * The harbour's scene with nothing drawn but what it is asked to draw: each
 * "!" (a graphics) and each thought (a container) is recorded, so a test can
 * say who wears which.
 */
/** `place` is a room's id, or the yard. */
function harbourWith(errands: readonly ErrandRecord[], vault: Record<string, number> = {}, place = 'yard') {
  const stash = createStartingStash(CHARMANDER);
  for (const [itemId, quantity] of Object.entries(vault)) {
    stash.addItem(itemId, quantity);
  }
  const raidProgress: RaidProgress = {
    ...DEFAULT_RAID_PROGRESS,
    completedContracts: [FIRST_CONTRACT_ID],
    unlockedInsertions: ['greystone-vale'],
    errands: [...errands],
    cloudEarned: 8,
    cloudLifted: 8,
  };
  const savedGame = {
    party: new PokemonParty(),
    mapId: 'pallet-town',
    position: { x: 6, y: 8 },
    bag: new Bag(),
    stash,
    starterSpeciesId: 'charmander',
    raidProgress,
  } as unknown as RestoredGame;
  const drawn: Drawn[] = [];
  const thing = (kind: Drawn['kind']) => {
    const made = {
      kind,
      x: 0,
      y: 0,
      setPosition(x: number, y: number) {
        made.x = x;
        made.y = y;
        return made;
      },
      setOrigin: () => made,
      setDepth: () => made,
      setVisible: () => made,
      fillStyle: () => made,
      fillRect: () => made,
      destroy: () => undefined,
    };
    if (kind !== 'image') {
      drawn.push(made);
    }
    return made;
  };
  const room = place === 'yard' ? undefined : roomNamed(place);
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  Object.assign(scene, {
    savedGame,
    choosing: false,
    place: { room: room ? { room } : undefined },
    beachBottle: [],
    keeperMark: null,
    harbourMarks: new Map(),
    thoughts: new Map(),
    harbourLife: { spriteAt: () => ({ x: 0, y: 0 }) },
    player: undefined,
    add: { graphics: () => thing('mark'), container: () => thing('thought'), image: () => thing('image') },
    textures: { exists: () => true },
  });
  return { scene, drawn, room };
}

const person = (id: string) => HARBOUR_PEOPLE.find((each) => each.id === id)!;
const started = (id: string, found = 0): ErrandRecord => ({ id, status: 'started', found, lossesHeard: 0 });

/**
 * A mission's giver - the want of a bank of the harbour's cloud - thinks of
 * their thing in a thought bubble while it is in hand, at home as at the
 * shore. The bubble is the want, so they wear no "!" on top of it; the
 * favours that are asked keep theirs.
 */
describe('what a mission’s giver wears', () => {
  it('thinks of the tackle box out on the cove, home or not, and never wears a "!"', () => {
    for (const vault of [{}, { 'tackle-box': 1 }] as Record<string, number>[]) {
      const { scene, drawn } = harbourWith([started('tackle-box', Object.keys(vault).length)], vault);
      (scene.markHarbourGivers as (life: unknown) => void).call(scene, [person('cove-angler')]);
      expect(drawn.map((each) => each.kind)).toEqual(['thought']);
      expect((scene.harbourMarks as Map<string, unknown>).size).toBe(0);
      expect([...(scene.thoughts as Map<string, unknown>).keys()]).toEqual(['cove-angler']);
    }
  });

  it('keeps the "!" for a favour that is asked', () => {
    const { scene, drawn } = harbourWith([started('ships-log', 1)], { 'ships-log': 1 });
    (scene.markHarbourGivers as (life: unknown) => void).call(scene, [person('ss-anne-captain')]);
    expect(drawn.map((each) => each.kind)).toEqual(['mark']);
    expect([...(scene.harbourMarks as Map<string, unknown>).keys()]).toEqual(['ss-anne-captain']);
  });

  it('has Brock think of his crate in his workshop, with it home, rather than wear a "!"', () => {
    const { scene, drawn, room } = harbourWith([started('brocks-crate', 1)], { 'brocks-crate': 1 }, 'brocks-workshop');
    (scene.markKeeper as (room: unknown) => void).call(scene, room);
    expect(drawn.map((each) => each.kind)).toEqual(['thought']);
    expect(scene.keeperMark).toBeNull();
  });

  it('has Bill think of his amber in his cottage, with it home, now that it is a mission', () => {
    const { scene, drawn, room } = harbourWith([started('old-amber', 1)], { 'old-amber': 1 }, 'bills-cottage');
    (scene.markKeeper as (room: unknown) => void).call(scene, room);
    expect(drawn.map((each) => each.kind)).toEqual(['thought']);
  });

  it('wears nothing once the thing is handed over', () => {
    const done: ErrandRecord = { id: 'tackle-box', status: 'completed', found: 1, lossesHeard: 1 };
    const { scene, drawn } = harbourWith([done]);
    (scene.markHarbourGivers as (life: unknown) => void).call(scene, [person('cove-angler')]);
    expect(drawn).toEqual([]);
  });
});
