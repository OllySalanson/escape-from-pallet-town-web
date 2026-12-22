import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

import { BaseScene, BEAT_SKIP_HINT } from './BaseScene';
import { baseGame } from '../base/baseGames.testkit';
import { OAK_AT_THE_RAIL } from '../base/starterTable';
import { FOG_LIFT_MS } from '../base/arenaDive';
import { PORTAL_OPEN_MS, REPLAY_ZOOM_MS } from '../base/arenaPortal';
import { isAtRim } from '../base/arenaRim';
import { FILM_ARMING_MS } from '../film/film';
import { districtsForMap } from '../world/districts';
import { REPLAY_MS, type RaidMemory } from '../world/raidMemory';
import type { RestoredGame } from '../save/SaveManager';

type Hall = Record<string, unknown> & {
  replay: { elapsedMs: number; heldMs: number; readonly downAtMs: number; readonly listensAfterMs: number } | null;
  fogLift: object | null;
  savedGame: RestoredGame;
};

const prototype = BaseScene.prototype as unknown as Record<string, (this: Hall, ...args: never[]) => unknown>;

/** A walk through the first tile of two of the vale's places, with the times it was walked, and BLUE a step behind. */
function memory(): RaidMemory {
  const [first, second] = districtsForMap('greystone-vale').filter((district) => district.areas.length > 0);
  const points = [first.areas[0].x, first.areas[0].y, second.areas[0].x, second.areas[0].y];
  return {
    marks: [],
    trail: { mapId: 'greystone-vale', points, times: [0, 4_000] },
    chase: { points, times: [2_000, 4_000], by: 'blue', gasped: true },
  };
}

/**
 * Home from a raid on a stand-in of the hall: a replay under way, from its
 * start, with the keys pressed as told, Oak at the rail or not, and what was
 * said and who climbed out of the pit written down.
 */
function homeFromARaid(options: { pressed?: 'interact' | 'other'; lifting?: boolean; oak?: boolean; heard?: readonly string[] } = {}) {
  const played: (number | null)[] = [];
  const said: { readonly lines: readonly string[]; readonly then?: () => void }[] = [];
  const read: string[] = [];
  const base = baseGame();
  const hall: Hall = {
    replay: { elapsedMs: 0, heldMs: 0, downAtMs: options.lifting ? 2_000 : PORTAL_OPEN_MS, listensAfterMs: 200 },
    fogLift: options.lifting
      ? { elapsedMs: 0, steps: 0, sign: { show: () => undefined, update: () => undefined, destroy: () => undefined }, heldMs: 0, line: '+1%' }
      : null,
    crowdLookMs: 0,
    savedGame: { ...base, raidProgress: { ...base.raidProgress, raidMemory: memory(), firstWordsHeard: [...(options.heard ?? [])] } },
    saveManager: { hearFirstWords: () => undefined },
    place: { room: { people: options.oak === false ? [] : [{ id: 'prof-oak', tile: OAK_AT_THE_RAIL }] } },
    arena: {
      mapId: 'greystone-vale',
      endFog: () => undefined,
      thinTheFog: () => undefined,
      liftTheRest: () => null,
      playReplay: (ms: number | null) => played.push(ms),
    },
    portal: null,
    isInteractionPressed: () => options.pressed === 'interact',
    anyKeyPressed: () => options.pressed !== undefined,
    say: (lines: readonly string[], _about: unknown, then?: () => void) => said.push({ lines, then }),
    rivalReadsTheReplay: (reading: string) => read.push(reading),
  };
  for (const name of ['advanceHomecoming', 'advanceFogLift', 'advanceReplay', 'endReplay', 'afterTheReplay', 'hearFirstWords']) {
    hall[name] = prototype[name];
  }
  Object.defineProperty(hall, 'homecomingListensAfterMs', Object.getOwnPropertyDescriptor(BaseScene.prototype, 'homecomingListensAfterMs')!);
  const frame = (deltaMs: number) => (hall.advanceHomecoming as (deltaMs: number) => unknown).call(hall, deltaMs);
  return { hall, frame, played, said, read };
}

/**
 * Home from a raid, the pit plays it back (the first-hour plan Olly picked on
 * 30 Nov 2026: "the pit replays the raid from above: Sam's route in yellow,
 * and a red one a step behind it all the way. Oak: 'That gasp was him.' BLUE
 * climbs out of the pit and reads it like homework ... That is the only
 * warning.").
 */
describe('coming home to the pit playing the raid back', () => {
  it('is played of a raid that was lost, and never of one got out of', () => {
    const comesHome = (gotOut: boolean) => {
      const { hall } = homeFromARaid();
      Object.assign(hall, { replay: null, standStill: () => undefined });
      Object.assign(hall.arena as object, { hasReplay: true, prepareReplay: () => undefined });
      prototype.beginReplay.call(hall, gotOut as never);
      return hall.replay !== null;
    };
    expect(comesHome(true)).toBe(false);
    expect(comesHome(false)).toBe(true);
  });

  it('watches the whole vale open for longer than a walk clearing, and THE CROSSING, which cannot be seen to, for no longer', () => {
    const liftOf = (opened: { waiting: null; whole: boolean } | null, gotOut = false) => {
      const { hall } = homeFromARaid();
      // The board it might put up is drawn on nothing.
      const drawn: object = new Proxy({}, { get: () => () => drawn });
      Object.assign(hall, { standStill: () => undefined, add: drawn });
      Object.assign(hall.arena as object, { liftFogFromLastRaid: () => ({ gained: 3, opened, waitsAt: null }) });
      prototype.beginFogLift.call(hall, gotOut as never);
      return hall.fogLift as { ms: number } | null;
    };
    const lastsFor = (opened: { waiting: null; whole: boolean } | null) => liftOf(opened)?.ms;
    expect(lastsFor(null)).toBe(FOG_LIFT_MS);
    expect(lastsFor({ waiting: null, whole: false })).toBe(FOG_LIFT_MS);
    expect(lastsFor({ waiting: null, whole: true })).toBeGreaterThan(FOG_LIFT_MS);
    // Got out, a walk's own cloud is just gone from the floor, and the vale opening is still watched.
    expect(liftOf(null, true)).toBeNull();
    expect(liftOf({ waiting: null, whole: true }, true)).not.toBeNull();
  });

  it('goes down to the walk once the portal is open, and only then starts it', () => {
    const home = homeFromARaid();
    home.frame(PORTAL_OPEN_MS - 10);
    expect(home.played.at(-1)).toBeNull();
    home.frame(REPLAY_ZOOM_MS / 2);
    expect(home.played.at(-1)).toBeLessThan(0);
    home.frame(REPLAY_ZOOM_MS);
    expect(home.played.at(-1)).toBeGreaterThan(0);
  });

  it('plays under the cloud lifting, and a key cuts both short and is answered', () => {
    const home = homeFromARaid({ lifting: true, pressed: 'interact' });
    home.frame(100);
    expect(home.frame(300)).toBe('interact');
    expect(home.hall.fogLift).toBeNull();
    expect(home.hall.replay).toBeNull();
    expect(home.played.at(-1)).toBeNull();
    expect(home.said).toEqual([]);
  });

  it('lets a press still in the hand go by on a save\'s first, and then one press ends it, with nothing said of it until one is watched', () => {
    // Forty presses of SPACE in ten seconds did nothing to it at all (the non-gamer playtest, 22 Dec 2026).
    for (const lifting of [true, false]) {
      const home = homeFromARaid({ lifting, pressed: 'interact' });
      home.hall.replay = { ...home.hall.replay!, listensAfterMs: FILM_ARMING_MS };
      expect(home.frame(FILM_ARMING_MS)).toBeNull();
      expect(home.hall.replay).not.toBeNull();
      expect(home.frame(10)).toBe('interact');
      expect(home.hall.replay).toBeNull();
      expect(home.hall.fogLift).toBeNull();
      expect(home.said).toEqual([]);
      expect(home.hall.savedGame.raidProgress.firstWordsHeard).not.toContain('replay');
    }
  });

  it('played to its end the first time, has Oak name the red line and BLUE climb out to read it, once', () => {
    const home = homeFromARaid();
    for (let ms = 0; ms < PORTAL_OPEN_MS + REPLAY_ZOOM_MS + REPLAY_MS + 2_000 && home.hall.replay; ms += 100) {
      home.frame(100);
    }
    expect(home.hall.replay).toBeNull();
    expect(home.said.map(({ lines }) => lines)).toEqual([[`OAK: "BLUE was right behind you!"`]]);
    expect(home.read).toEqual([]);
    // The red line he names is still in the pit while he says it (the fresh-player
    // hunt, 2 Dec 2026: cleared first, "See the red?" was said of an empty floor).
    expect(home.played.at(-1)).toBeGreaterThanOrEqual(REPLAY_MS);
    expect(home.hall.redLineHeld).toBe(true);
    home.said[0].then?.();
    expect(home.played.at(-1)).toBeNull();
    expect(home.hall.redLineHeld).toBe(false);
    expect(home.read).toHaveLength(1);
    expect(home.read[0]).toMatch(/^BLUE: ".+\. Predictable\."$/);
    expect(home.hall.savedGame.raidProgress.firstWordsHeard).toContain('replay');
  });

  it('has BLUE read it straight away where Oak is not at the rail, and says nothing a second time', () => {
    const away = homeFromARaid({ oak: false });
    for (let ms = 0; ms < 10_000 && away.hall.replay; ms += 100) {
      away.frame(100);
    }
    expect(away.said).toEqual([]);
    expect(away.read).toHaveLength(1);
    expect(away.played.at(-1)).toBeNull();
    expect(away.hall.redLineHeld).toBe(false);
    const again = homeFromARaid({ heard: ['replay'] });
    for (let ms = 0; ms < 10_000 && again.hall.replay; ms += 100) {
      again.frame(100);
    }
    expect(again.said).toEqual([]);
    expect(again.read).toEqual([]);
  });

  it('draws the key that cuts it short while it can be, and puts it away with it', () => {
    const drawn: string[] = [];
    const skipShown = (hall: Hall, talking = false): string | undefined => {
      Object.assign(hall, {
        dialogBox: { visible: talking },
        hintFrame: { setDepth: () => undefined },
        showHint(this: Hall, line: string) {
          this.hintShown = line;
          drawn.push(line);
        },
      });
      Object.defineProperty(hall, 'beatCanBeCut', Object.getOwnPropertyDescriptor(BaseScene.prototype, 'beatCanBeCut')!);
      prototype.showBeatSkip.call(hall);
      return drawn.at(-1);
    };
    const lifting = homeFromARaid({ lifting: true });
    lifting.frame(100);
    expect(skipShown(lifting.hall)).toBe(BEAT_SKIP_HINT);
    const cutShort = homeFromARaid({ lifting: true, pressed: 'other' });
    cutShort.frame(100);
    cutShort.frame(300);
    expect(skipShown(cutShort.hall)).toBe('');
    // A save's first replay lets a press left over from the way in go by, and its SKIP comes with the first moment one works.
    const first = homeFromARaid();
    first.hall.replay = { ...first.hall.replay!, listensAfterMs: FILM_ARMING_MS };
    first.frame(FILM_ARMING_MS);
    expect(skipShown(first.hall)).toBe('');
    first.frame(10);
    expect(skipShown(first.hall)).toBe(BEAT_SKIP_HINT);
    const again = homeFromARaid({ heard: ['replay'] });
    again.frame(100);
    expect(skipShown(again.hall)).toBe(BEAT_SKIP_HINT);
    // While somebody is talking over it, the box has its own way past (`showTalkHint`).
    expect(skipShown(again.hall, true)).toBe('');
  });

  it('goes on at once where words said on arriving put off the look round at the crowd', () => {
    const home = homeFromARaid();
    home.hall.replay!.elapsedMs = -1_700;
    home.frame(16);
    expect(home.hall.replay!.elapsedMs).toBeGreaterThanOrEqual(0);
  });
});

/**
 * The first session's critic, round 2, item 10: on a phone, the hall's own
 * plate for the raid's way out, OUT BY WESTWARD ROAD, stood faintly through
 * the portal's dimming while Oak named the red line in the replay's last
 * frame, because the hall went back to naming marks the moment the replay
 * ended, with its last frame still held in the portal.
 */
describe('the hall under the portal', () => {
  function atTheRail(portalShowing: boolean | null, talking = true, asked = false) {
    const rim = Array.from({ length: 80 }, (_, y) => Array.from({ length: 80 }, (_, x) => ({ x, y })))
      .flat()
      .find((tile) => isAtRim(tile))!;
    const looking: boolean[] = [];
    const hall: Record<string, unknown> = {
      arena: { atTheRail: (look: boolean) => looking.push(look), aimAt: () => undefined, share: { landings: [], turn: 0 } },
      kit: { flow: {} },
      telescope: null,
      targetTile: null,
      choosing: false,
      arenaPanel: null,
      homecomingHeld: false,
      // Oak is saying "See the red?" over the kept frame.
      dialogBox: { visible: talking },
      boxQuestion: asked ? {} : null,
      railTileRead: null,
      aimed: null,
      currentTile: rim,
      portal: portalShowing === null ? null : { showing: portalShowing },
    };
    prototype.settleAim.call(hall as Hall);
    return looking.at(-1);
  }

  it('names nothing in the pit while the portal is down over it, the replay\'s last frame held in it', () => {
    expect(atTheRail(true)).toBe(false);
  });

  it('names what the rim looks down on again once the portal is gone', () => {
    expect(atTheRail(false, false)).toBe(true);
    expect(atTheRail(null, false)).toBe(true);
  });

  // Home from a loss on a tall phone, YOUR THINGS ARE HERE lay over the box he was asking in (22 Dec 2026).
  it('names nothing while somebody is talking, or waiting for an answer', () => {
    expect(atTheRail(null)).toBe(false);
    expect(atTheRail(null, false, true)).toBe(false);
  });
});
