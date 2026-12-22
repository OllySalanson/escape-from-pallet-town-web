import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; }, Linear: (from: number, to: number, t: number) => from + (to - from) * t },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

import { BANK_MISSIONS, type BankMission } from '../base/bankMissions';
import { BASE_DOORS, doorstep } from '../base/doors';
import { withErrandTold, type ErrandRecord } from '../hub/errands';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { BaseScene } from './BaseScene';

interface Driven {
  theWayOnWhenFree(): { readonly spot: GridPosition; readonly face: Direction } | null;
  speakToShoreKeeper(mission: BankMission, at: GridPosition): void;
}

const ahead = (tile: GridPosition, face: Direction): GridPosition =>
  ({ up: { x: tile.x, y: tile.y - 1 }, down: { x: tile.x, y: tile.y + 1 }, left: { x: tile.x - 1, y: tile.y }, right: { x: tile.x + 1, y: tile.y } })[face];

const arenaDoor = ((): GridPosition => {
  const tiles = BASE_DOORS.find((door) => door.screen === 'arena')!.tiles;
  return doorstep(tiles[Math.floor((tiles.length - 1) / 2)]);
})();

/**
 * The yard, free: nobody leading the player, a keeper at the shore. Raids
 * begun decides whether a newcomer's way to THE RAID ARENA's door is shown
 * behind it (`showsTheWayToTheArena`).
 */
function inTheYard(mission: BankMission | null, raidsBegun: number, thingHome = false) {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const said: string[] = [];
  const savedGame = {
    raidProgress: {
      raidRecord: { harbour: { deployed: raidsBegun } },
      errands: mission ? [{ id: mission.errand.id, status: 'started' as const, found: 0, lossesHeard: 0 }] : ([] as readonly ErrandRecord[]),
    },
    stash: { listPokemon: () => [{ id: 'partner', pokemon: { isFainted: false } }] },
  };
  Object.assign(scene as object, {
    saveManager: {
      tellErrand: (id: string) => {
        savedGame.raidProgress.errands = withErrandTold(savedGame.raidProgress.errands, id);
        return true;
      },
      load: () => savedGame,
    },
    place: { room: null },
    arena: null,
    choosing: false,
    visit: null,
    escort: null,
    still: true,
    currentTile: { x: 20, y: 30 },
    shoreKeeper: mission ? { mission, sprite: { visible: true, setFrame: () => undefined }, bubble: { setVisible: () => undefined } } : null,
    savedGame,
    favourHere: () => (thingHome ? { kind: 'thanks' } : undefined),
    isBlocked: () => false,
    underCloud: () => false,
    player: { stop: () => undefined, setFrame: () => undefined },
    walkingWithOak: () => null,
    towardThePlayer: () => 'up',
    tourKeeperWaits: () => false,
    faintedAtBase: () => null,
    say: (lines: readonly string[], _about: unknown, then?: () => void) => {
      said.push(...lines);
      then?.();
    },
    stampTheMission: (_escort: unknown, then: () => void) => then(),
  });
  return { scene: scene as unknown as Driven, said };
}

/**
 * The fresh-player usability test, 12 Dec 2026: out of THE BOLTHOLE, Oak said
 * "You're free to explore now!" and went to stand at his lab's cloud with the
 * parcel, and the floor arrow pointed at THE RAID ARENA's door - five
 * newcomers "stood there", and nobody walked up to him. Whoever has the next
 * mission is the next thing shown.
 */
describe('the way mark while the player is free in the yard', () => {
  const parcel = BANK_MISSIONS.find((mission) => mission.errand.id === 'oaks-parcel')!;
  const keepers = BANK_MISSIONS.filter((mission) => mission !== parcel);

  it('stands before Oak at his lab with the parcel not yet told, ahead of the way to THE RAID ARENA', () => {
    const { scene } = inTheYard(parcel, 2);
    const way = scene.theWayOnWhenFree();
    expect(way).not.toBeNull();
    expect(ahead(way!.spot, way!.face)).toEqual(parcel.shore);
  });

  it('once he has said it, goes back to THE RAID ARENA door: the parcel is out in the vale', () => {
    const { scene, said } = inTheYard(parcel, 2);
    scene.speakToShoreKeeper(parcel, parcel.shore);
    expect(said.length).toBeGreaterThan(0);
    expect(scene.theWayOnWhenFree()).toEqual({ spot: arenaDoor, face: 'up' });
  });

  /**
   * "My PARCEL's lost on HIGH MOOR." came with no name on it, where every
   * other line of Oak's starts "OAK:", and two of five first-hour players took
   * him for a stranger (the usability re-test, 15 Dec 2026).
   */
  it("says Oak's own want with his name on it, and a keeper's at their own door as they say it", () => {
    const oak = inTheYard(parcel, 2);
    oak.scene.speakToShoreKeeper(parcel, parcel.shore);
    expect(oak.said).toEqual(parcel.errand.asks.map((line) => `OAK: "${line}"`));
    const keeper = keepers.find((each) => each.errand.speaker !== parcel.errand.speaker)!;
    const theirs = inTheYard(keeper, 9);
    theirs.scene.speakToShoreKeeper(keeper, keeper.shore);
    expect(theirs.said).toEqual(keeper.errand.asks);
  });

  it('for a veteran, shows nothing once the keeper has had their word', () => {
    const { scene } = inTheYard(parcel, 9);
    expect(scene.theWayOnWhenFree()).not.toBeNull();
    scene.speakToShoreKeeper(parcel, parcel.shore);
    expect(scene.theWayOnWhenFree()).toBeNull();
  });

  it('stands before a keeper told already whose thing has come home', () => {
    const keeper = keepers[keepers.length - 1];
    const { scene } = inTheYard(keeper, 9);
    scene.speakToShoreKeeper(keeper, keeper.shore);
    expect(scene.theWayOnWhenFree()).toBeNull();
    const home = inTheYard(keeper, 9, true).scene.theWayOnWhenFree();
    expect(home && ahead(home.spot, home.face)).toEqual(keeper.shore);
  });

  it('is not shown in a room, nor on a visit', () => {
    const { scene } = inTheYard(parcel, 2);
    Object.assign(scene as object, { place: { room: {} } });
    expect(scene.theWayOnWhenFree()).toBeNull();
    Object.assign(scene as object, { place: { room: null }, visit: {} });
    expect(scene.theWayOnWhenFree()).toBeNull();
  });

  it('with no keeper drawn, is a newcomer\'s way to THE RAID ARENA as before', () => {
    expect(inTheYard(null, 1).scene.theWayOnWhenFree()).toEqual({ spot: arenaDoor, face: 'up' });
  });
});
