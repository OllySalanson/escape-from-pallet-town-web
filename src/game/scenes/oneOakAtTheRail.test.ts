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

import { restoreBase } from '../base/baseGames.testkit';
import { BANK_MISSIONS, keeperAtTheShore } from '../base/bankMissions';
import { cloudBanksLifted, hasLifted, isUnderCloud } from '../base/harbourCloud';
import { harbourBeatTiles, harbourLifeAt } from '../base/harbourLife';
import { buildRoom, oakWaitsAtTheRail, roomNamed } from '../base/rooms';
import { CHOOSING_ROOM } from '../base/starterTable';
import type { ErrandRecord } from '../hub/errands';
import type { RestoredGame } from '../save/SaveManager';
import { createStartingStash, getStarterSpecies } from '../stash';
import { BaseScene } from './BaseScene';

const hall = roomNamed(CHOOSING_ROOM)!;
const OAK = 'prof-oak';

/**
 * A save with the first `home` missions handed over and the piece of each
 * lifted, and the next mission in hand: its keeper waiting at its cloud's
 * edge. `earned` more pieces are earned and not yet watched, as when a raid
 * has just brought that many missions' things home.
 */
function afterMission(home: number, { earned = 0 }: { readonly earned?: number } = {}): RestoredGame {
  const errands: ErrandRecord[] = BANK_MISSIONS.flatMap(({ errand }, index): ErrandRecord[] =>
    index < home
      ? [{ id: errand.id, status: 'completed', found: 1, lossesHeard: 1 }]
      : index === home
        ? [{ id: errand.id, status: 'started', found: earned > 0 ? 1 : 0, lossesHeard: 0 }]
        : [],
  );
  return restoreBase(createStartingStash(getStarterSpecies('charmander')), { cloudEarned: home + earned, cloudLifted: home, errands });
}

/** Every PROF. OAK the hall draws at the rail. */
const oaksAtTheRail = (game: RestoredGame): number => (buildRoom(hall, game, new Date(2026, 11, 12)).people ?? []).filter((person) => person.id === OAK).length;

/** Every PROF. OAK waiting at a cloud's edge in the yard (`BaseScene.placeShoreKeeper`). */
const oaksAtTheCloud = (game: RestoredGame): number => (keeperAtTheShore(game.raidProgress)?.errand.speaker === OAK ? 1 : 0);

interface Driven {
  oakStandsAtTheRail(data: { readonly arrival?: 'raid' }, game: RestoredGame, visiting: boolean): boolean;
}

/** The scene as it starts the hall on this save, asked only whether Oak stands at the rail. */
function hallScene(game: RestoredGame, { partnerFainted = false }: { readonly partnerFainted?: boolean } = {}): Driven {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const partner = game.stash.partner()!.pokemon;
  partner.currentHp = partnerFainted ? 0 : partner.maxHp;
  Object.assign(scene as object, { savedGame: game, choosing: false });
  return scene as unknown as Driven;
}

/**
 * The captain, 12 Dec 2026, playtesting the live game: "I've just returned
 * the key to the bolt hole, and it's confusing because Oak's at the rail, but
 * he's also in the cloud by the poker center." Home with THE BOLTHOLE's key,
 * Oak walks to his lab's cloud with his parcel in his thoughts and waits
 * there; the hall went on drawing him at the rail too, because it asked only
 * whether his lab was still under the cloud.
 */
describe('one PROF. OAK, after every mission handed over', () => {
  it.each(BANK_MISSIONS.map((mission, index) => [index, mission.errand.id] as const))(
    'with %i missions home and %s in hand, Oak stands at the rail or at his cloud, never both',
    (home) => {
      const game = afterMission(home);
      const drawn = oaksAtTheRail(game) + oaksAtTheCloud(game);
      expect(drawn).toBeLessThanOrEqual(1);
      // While his lab is under the cloud he is somewhere the player can find him.
      if (!hasLifted('lab', cloudBanksLifted(game.raidProgress))) {
        expect(drawn).toBe(1);
      }
    },
  );

  it('waits at his lab\'s cloud with the parcel once THE BOLTHOLE\'s key is home, not at the rail', () => {
    const game = afterMission(2);
    expect(keeperAtTheShore(game.raidProgress)?.errand.id).toBe('oaks-parcel');
    expect(oakWaitsAtTheRail(game)).toBe(false);
    expect(oaksAtTheRail(game)).toBe(0);
    // Walked back into the hall, or home from a raid with nothing for him: the rail is empty.
    expect(hallScene(game).oakStandsAtTheRail({}, game, false)).toBe(false);
    expect(hallScene(game).oakStandsAtTheRail({ arrival: 'raid' }, game, false)).toBe(false);
  });

  it('still meets a raid at the rail when he has somewhere to take them, his place at his cloud put away while he walks', () => {
    // Home with his parcel: "You've got my PARCEL! Come on, this way!"
    const parcelHome = afterMission(2, { earned: 1 });
    expect(hallScene(parcelHome).oakStandsAtTheRail({ arrival: 'raid' }, parcelHome, false)).toBe(true);
    // A reload in the hall with it: nobody walks them, and he is at his cloud.
    expect(hallScene(parcelHome).oakStandsAtTheRail({}, parcelHome, false)).toBe(false);
    // Home with the partner fainted: he walks them to Joy's door (`oakLeavesHisShore`).
    const lost = afterMission(2);
    expect(hallScene(lost, { partnerFainted: true }).oakStandsAtTheRail({ arrival: 'raid' }, lost, false)).toBe(true);
  });

  it('meets a raid that brings the partner home fainted at the rail after his lab has woken too, rather than speaking from an empty one', () => {
    const later = afterMission(5);
    expect(hasLifted('lab', cloudBanksLifted(later.raidProgress))).toBe(true);
    expect(hallScene(later, { partnerFainted: true }).oakStandsAtTheRail({ arrival: 'raid' }, later, false)).toBe(true);
    expect(hallScene(later).oakStandsAtTheRail({ arrival: 'raid' }, later, false)).toBe(false);
  });

  it.each(BANK_MISSIONS.map((mission, index) => [index, mission.errand.id] as const))(
    'with %i missions home and %s in hand, nobody waiting at the cloud is also on their beat in the yard',
    (home) => {
      const game = afterMission(home);
      const keeper = keeperAtTheShore(game.raidProgress);
      const lifted = cloudBanksLifted(game.raidProgress);
      // The harbour's people out of the cloud, as `BaseScene.harbourLifeOutOfTheCloud` stands them.
      for (const light of ['day', 'dusk', 'night'] as const) {
        const about = harbourLifeAt(light).filter((figure) => !harbourBeatTiles(figure).some((tile) => isUnderCloud(tile, lifted)));
        expect(about.filter((figure) => `harbour:${figure.id}` === keeper?.errand.giver)).toEqual([]);
      }
    },
  );
});
