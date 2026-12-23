import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update', RESUME: 'resume' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

import { BASE_MAP_HEIGHT, BASE_MAP_WIDTH } from '../base/baseMap';
import { CLOUD_BANK_COUNT, CLOUD_BANKS } from '../base/harbourCloud';
import { BANK_MISSIONS, missionOfBank } from '../base/bankMissions';
import { chunkAt, chunkOf, holdsWith, RING_CHUNKS } from '../film/planetShip';
import { THINGS_TAKEN } from '../base/planetHeist';
import { BaseScene } from './BaseScene';
import type { FilmSceneData } from './FilmScene';

/** The harbour stood still, with a save that has brought these home and seen no film. */
function harbour(broughtHome: readonly string[], pictures = true) {
  const seen: string[] = [];
  const launched: FilmSceneData[] = [];
  let resumed: () => void = () => undefined;
  const savedGame = { raidProgress: { errands: broughtHome.map((id) => ({ id, status: 'completed' })), filmsSeen: seen } };
  const paused = vi.fn();
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  Object.assign(scene, {
    leaving: false,
    textures: { exists: () => pictures },
    savedGame,
    saveManager: { load: () => savedGame, hasSeenFilm: (id: string) => seen.includes(id), filmHasBeenSeen: (id: string) => !seen.includes(id) && seen.push(id) > 0 },
    putThePostersUp: () => undefined,
    // PIKACHU has nowhere to land here, and holds nobody up for it.
    pikachuComesHome: (then: () => void) => then(),
    player: { stop: () => undefined, setFrame: () => undefined },
    showHint: () => undefined,
    input: { keyboard: { resetKeys: () => undefined } },
    spentPresses: { spendHeld: () => undefined },
    directionKeys: () => [],
    cameras: { main: { fadeIn: () => undefined } },
    events: { once: (_event: string, listener: () => void) => { resumed = listener; } },
    scene: { pause: paused, resume: () => resumed(), launch: (_key: string, data: FilmSceneData) => launched.push(data) },
  });
  return { scene, resume: () => resumed(), show: (scene as unknown as { showTheBoss(id: string, then: () => void): void }).showTheBoss.bind(scene), launched, paused, seen };
}

describe('the boss, seen once', () => {
  it("is cut to when OAK'S PARCEL is home, with what is home gone off his ring, and the harbour goes on when it is over", () => {
    const { show, launched, paused, seen } = harbour(['medicine-bag', 'oaks-parcel']);
    const then = vi.fn();
    show('oaks-parcel', then);
    expect(paused).toHaveBeenCalledTimes(1);
    expect(launched).toHaveLength(1);
    expect(launched[0]).toMatchObject({ film: 'boss' });
    const { stillTaken } = launched[0].told as { stillTaken: readonly string[] };
    expect(stillTaken).toContain('brocks-crate');
    expect(stillTaken).not.toContain('oaks-parcel');
    expect(then, 'not while it plays').not.toHaveBeenCalled();
    expect(seen, 'nor counted as seen: a tab closed now shows it again').toEqual([]);
    const stop = vi.fn();
    launched[0].then({ scene: { stop } } as never);
    expect(seen).toEqual(['boss']);
    expect(stop).toHaveBeenCalledTimes(1);
    expect(then).toHaveBeenCalledTimes(1);

    show('oaks-parcel', then);
    expect(launched, 'once a save').toHaveLength(1);
    expect(then).toHaveBeenCalledTimes(2);
  });

  it('is kept for next time when its pictures have not come, and holds nobody up for them', () => {
    const { show, launched, seen } = harbour(['oaks-parcel'], false);
    const then = vi.fn();
    show('oaks-parcel', then);
    expect(launched).toHaveLength(0);
    expect(seen).toEqual([]);
    expect(then).toHaveBeenCalledTimes(1);
  });

  it('is nothing to do with anything else brought home', () => {
    const { show, launched } = harbour(['medicine-bag']);
    const then = vi.fn();
    show('medicine-bag', then);
    expect(launched).toHaveLength(0);
    expect(then).toHaveBeenCalledTimes(1);
  });
});

describe('a piece of the harbour come home', () => {
  /** The same, with the cloud over it and this much earned and lifted. */
  function clouded(earned: number, lifted: number, pictures = true) {
    const stood = harbour([], pictures);
    const cleared: (readonly number[])[] = [];
    const breathed: (readonly number[])[] = [];
    const said: string[] = [];
    const cloud = {
      clear: (banks: readonly number[], { opened, awake }: { opened: (banks: readonly number[]) => void; awake: (banks: readonly number[]) => void }) => {
        cleared.push(banks);
        opened(banks);
        awake(banks);
      },
      breathe: (banks: readonly number[]) => breathed.push(banks),
    };
    Object.assign((stood.scene.savedGame as { raidProgress: object }).raidProgress, { cloudEarned: earned, cloudLifted: lifted });
    Object.assign(stood.scene, {
      cloud,
      time: { delayedCall: (_ms: number, then: () => void) => then() },
      openTheCloud: (open: number) => said.push(`open ${open}`),
      wakeTheCloudedPlace: (banks: readonly number[]) => said.push(`awake ${banks.join()}`),
      afterTheLook: () => said.push('theirs again'),
      lookAtThePlace: () => 0,
      cloudLook: null,
      still: true,
    });
    (stood.scene.saveManager as Record<string, unknown>).recordCloudLifted = (count: number) => said.push(`written down ${count}`);
    const breathe = (woke: () => void): boolean => (stood.scene as unknown as { breatheTheCloudIn(woke: () => void): boolean }).breatheTheCloudIn(woke);
    return { ...stood, cleared, breathed, said, breathe };
  }

  it('is a film in place of the breath, every time there is one, and the harbour is awake when it is over', () => {
    const { breathe, launched, cleared, breathed, said } = clouded(3, 2);
    const woke = vi.fn();
    expect(breathe(woke)).toBe(true);
    expect(launched).toHaveLength(1);
    expect(launched[0]).toMatchObject({ film: 'homecoming', told: { bank: 2 } });
    expect(said, 'written down once it has been seen, and not before').toEqual([]);
    launched[0].then({ scene: { stop: () => undefined } } as never);
    expect(cleared).toEqual([[2]]);
    expect(breathed, 'not a second one on top of it').toEqual([]);
    expect(said).toEqual(['written down 3', 'open 3', 'awake 2', 'theirs again']);
    expect(woke).toHaveBeenCalledTimes(1);
    breathe(woke);
    expect(launched, 'and the next piece home has its own').toHaveLength(2);
  });

  /** The camera of a tall phone on a player at the POLICEMAN's side, half of the place come home off the edge of it. */
  const besideThePoliceman = (scene: Record<string, unknown>, said: string[]) => {
    const pans: { x: number; y: number; arrived: () => void }[] = [];
    const camera = {
      worldView: { x: 33.5 * 16 - 97, y: 37.5 * 16 - 120, width: 194, height: 240 },
      midPoint: { x: 33.5 * 16, y: 37.5 * 16 },
      followOffset: { x: -8, y: -12 },
      stopFollow: () => said.push('leaves the player'),
      startFollow: () => said.push('back on the player'),
      setFollowOffset: () => undefined,
      fadeIn: () => undefined,
      shake: () => undefined,
      pan: (x: number, y: number, _ms: number, _ease: string, _force?: boolean, done?: (camera: unknown, progress: number) => void) => pans.push({ x, y, arrived: () => done?.(camera, 1) }),
    };
    const player = { ...(scene.player as object), x: 33 * 16, y: 36.75 * 16 };
    Object.assign(scene, { cameras: { main: camera }, place: { room: null, width: BASE_MAP_WIDTH, height: BASE_MAP_HEIGHT }, player, still: false, standStill: () => undefined });
    delete scene.lookAtThePlace;
    return { pans, camera };
  };

  // The film shows it come out of the cloud: the view slid over to the same building again, three
  // seconds every time with nothing to press (the judge of the first ten minutes, 22 Dec 2026).
  it('once its film is over is theirs at once, wherever it stands: the view never leaves them for it', () => {
    const { scene, breathe, launched, said } = clouded(2, 1);
    const { pans } = besideThePoliceman(scene, said);
    const woke = vi.fn();
    breathe(woke);
    launched[0].then({ scene: { stop: () => undefined } } as never);
    expect(pans).toEqual([]);
    expect(scene.cloudLook).toBeNull();
    expect(said).toEqual(['written down 2', 'open 2', 'awake 1', 'theirs again']);
    expect(woke).toHaveBeenCalledOnce();
  });

  // An upright phone sees 12 tiles across: the house, the lab and the ANGLER's
  // shop were half off the edge of it (the new phone player of 22 Dec 2026, finding 7).
  it('with no film of it is gone and looked at where it is not all in the picture, and nobody goes on until the camera is back', () => {
    const { scene, breathe, launched, said } = clouded(2, 1, false);
    const { pans, camera } = besideThePoliceman(scene, said);
    const breaths: { opened(banks: readonly number[]): void; awake(banks: readonly number[]): void }[] = [];
    Object.assign(scene.cloud as object, { breathe: (_banks: readonly number[], callbacks: (typeof breaths)[number]) => breaths.push(callbacks) });
    const woke = vi.fn();
    breathe(woke);
    expect(launched).toEqual([]);

    const { stands } = CLOUD_BANKS[1];
    expect(pans[0]).toMatchObject({ x: (stands.x + stands.width / 2) * 16, y: (stands.y + stands.height / 2) * 16 });
    breaths[0].opened([1]);
    breaths[0].awake([1]);
    expect(said).toEqual(['leaves the player', 'written down 2', 'open 2', 'awake 1']);
    expect(pans[1], 'and home to where they stand').toMatchObject(camera.midPoint);
    expect(woke).not.toHaveBeenCalled();
    pans[1].arrived();
    expect(said.slice(-2)).toEqual(['back on the player', 'theirs again']);
    expect(woke).toHaveBeenCalledOnce();
  });

  it('is still looked at when the stage is measured again, as a phone has it the moment the film is over', () => {
    const { scene } = clouded(2, 1);
    const said: string[] = [];
    const camera = {
      zoom: 1,
      width: 400,
      height: 480,
      panEffect: { isRunning: false },
      setBackgroundColor: () => undefined,
      setBounds: () => undefined,
      setRoundPixels: () => undefined,
      setZoom: () => undefined,
      setFollowOffset: () => undefined,
      startFollow: () => said.push('on the player'),
      centerOn: (x: number, y: number) => said.push(`on ${x},${y}`),
    };
    const measure = (cloudLook: object | null, panning = false): string[] => {
      said.length = 0;
      camera.panEffect.isRunning = panning;
      Object.assign(scene, { cloudLook });
      (scene as unknown as { configureCamera(): void }).configureCamera();
      return [...said];
    };
    Object.assign(scene, {
      cameras: { main: camera },
      scale: { width: 400, height: 480 },
      place: { room: null, width: BASE_MAP_WIDTH, height: BASE_MAP_HEIGHT },
      panelLeanValue: { boundsWereSet: () => undefined },
      screenCamera: { fit: () => undefined },
    });
    expect(measure(null)).toEqual(['on the player']);
    expect(measure({ to: { x: 616, y: 536 }, back: false }), 'there, and in the middle of the new size').toEqual(['on 616,536']);
    expect(measure({ to: { x: 616, y: 536 }, back: false }, true), 'on its way there').toEqual([]);
    expect(measure({ to: { x: 616, y: 536 }, back: true }, true), 'on its way home').toEqual([]);
  });

  it('is the breath as it was when its pictures have not come', () => {
    const { breathe, launched, breathed } = clouded(1, 0, false);
    breathe(() => undefined);
    expect(launched).toHaveLength(0);
    expect(breathed).toEqual([[0]]);
  });

  it('snaps off one chunk of the ring for each place, and the one its own thing is riding on', () => {
    expect(RING_CHUNKS).toBe(CLOUD_BANKS.length);
    expect(new Set(CLOUD_BANKS.map((_bank, index) => chunkOf(index))).size).toBe(RING_CHUNKS);
    CLOUD_BANKS.forEach((_bank, index) => {
      const riding = THINGS_TAKEN.findIndex(({ icon }) => icon === missionOfBank(index)?.errand.itemId);
      if (riding >= 0) {
        expect(chunkAt(riding / THINGS_TAKEN.length), missionOfBank(index)!.errand.id).toBe(chunkOf(index));
      }
      expect(holdsWith(index)(chunkOf(index)), 'there until it is home').toBe(true);
      expect(holdsWith(index + 1)(chunkOf(index))).toBe(false);
    });
  });
});

describe('the name of the place that woke', () => {
  /** The heart of THE PROMENADE, and a picture 20 tiles wide with it in the middle or nowhere near. */
  const bank = CLOUD_BANKS.length - 1;
  const { look, name } = CLOUD_BANKS[bank];
  const namedWith = (fields: object, away = 0): readonly string[] => {
    const { scene } = harbour([]);
    const signs: string[] = [];
    const left = (look.x - 10 + away) * 16;
    const top = (look.y - 6) * 16;
    Object.assign(scene, {
      escort: null,
      cloudLook: null,
      placeSign: { show: (words: string) => signs.push(words) },
      cameras: { main: { worldView: { x: left, y: top, right: left + 320, bottom: top + 192 } } },
      harbourLifeOutOfTheCloud: () => [],
      placeHarbourMarks: () => undefined,
      ...fields,
    });
    (scene as unknown as { wakeTheCloudedPlace(banks: readonly number[]): void }).wakeTheCloudedPlace([bank]);
    return signs;
  };

  // THE PROMENADE's was up over a player stood on FOSSIL AVENUE, 78 tiles away (a veteran, 22 Dec 2026, finding 10).
  it('goes up where it is in the picture, the camera is taken to it or Oak has walked them there, and nowhere else', () => {
    expect(namedWith({})).toEqual([name]);
    expect(namedWith({}, -78)).toEqual([]);
    expect(namedWith({ cloudLook: {} }, -78)).toEqual([name]);
    expect(namedWith({ escort: {} }, -78)).toEqual([name]);
  });
});

describe('the ending', () => {
  const ending = (pictures = true) => {
    const stood = harbour(['medicine-bag'], pictures);
    const postersPutUp = vi.fn();
    const takenDown = vi.fn();
    Object.assign(stood.scene, { posters: { destroy: takenDown }, partner: { figureTexture: 'follower-charmander' }, playerTexture: 'character', putThePostersUp: postersPutUp });
    const theEnding = (stood.scene as unknown as { theEnding(then: () => void): void }).theEnding.bind(stood.scene);
    return { ...stood, theEnding, postersPutUp, takenDown };
  };

  it('is seen once a save, with the player and whoever is with them in it, and the harbour has its own say after it', () => {
    const { theEnding, launched, postersPutUp, takenDown } = ending();
    const then = vi.fn();
    theEnding(then);
    expect(launched[0]).toMatchObject({ film: 'ending', told: { player: 'character', partner: { kind: 'player', textureKey: 'follower-charmander' } } });
    expect(then, 'not while it plays').not.toHaveBeenCalled();
    launched[0].then({ scene: { stop: () => undefined } } as never);
    expect(then).toHaveBeenCalledTimes(1);
    expect([takenDown.mock.calls.length, postersPutUp.mock.calls.length], 'and the posters are the town\'s now').toEqual([1, 1]);
    theEnding(then);
    expect(launched).toHaveLength(1);
    expect(then).toHaveBeenCalledTimes(2);
  });

  it('waits for PIKACHU to be home first, and he and his girl are stood there when it is over', () => {
    const { scene, theEnding, launched } = ending();
    const together = vi.fn();
    const configured = vi.fn();
    let home: () => void = () => undefined;
    Object.assign(scene, {
      pikachuComesHome: (then: () => void) => {
        Object.assign(scene, { pikachuHome: { view: { together } }, plateLook: { close: null } });
        home = then;
      },
      configureCamera: configured,
    });
    const then = vi.fn();
    theEnding(then);
    expect(launched, 'not over the top of him').toHaveLength(0);
    home();
    expect(launched[0]).toMatchObject({ film: 'ending' });
    expect(together).not.toHaveBeenCalled();
    launched[0].then({ scene: { stop: () => undefined } } as never);
    expect([together.mock.calls.length, configured.mock.calls.length, then.mock.calls.length]).toEqual([1, 1, 1]);
    expect(scene.plateLook, 'and the view has stepped back').toBeUndefined();
  });

  it('steps the view back from PIKACHU by itself where there is no film to do it behind', () => {
    const { scene, theEnding } = ending(false);
    Object.assign(scene, { plateLook: { close: null, zoom: 3 } });
    const then = vi.fn();
    theEnding(then);
    expect(then, 'not until it has').not.toHaveBeenCalled();
    expect(scene.plateLook).toMatchObject({ zoom: 3, staysMs: 0, then });
  });

  it('comes out in the yard to whoever has everything home and has not seen it, and never in a room', () => {
    const comesTo = (progress: object, place: object = {}, home: readonly string[] = BANK_MISSIONS.map(({ errand }) => errand.id), continued = false) => {
      const stood = harbour(home);
      const awake = vi.fn();
      Object.assign((stood.scene.savedGame as { raidProgress: object }).raidProgress, { cloudEarned: CLOUD_BANK_COUNT, cloudLifted: CLOUD_BANK_COUNT }, progress);
      Object.assign(stood.scene, { place, visit: null, playerTexture: 'character', beginHarbourAwake: awake });
      const shown = (stood.scene as unknown as { theEndIfItHasCome(continued: boolean): boolean }).theEndIfItHasCome(continued);
      stood.launched[0]?.then({ scene: { stop: () => undefined } } as never);
      return { shown, films: stood.launched.map(({ film }) => film), awake: awake.mock.calls.length };
    };
    expect(comesTo({})).toEqual({ shown: true, films: ['ending'], awake: 1 });
    // Finished before there was an ending: the film, and not the celebration again.
    expect(comesTo({ firstWordsHeard: ['harbourAwake'] })).toEqual({ shown: true, films: ['ending'], awake: 0 });
    expect(comesTo({ firstWordsHeard: ['harbourAwake'], filmsSeen: ['ending'] })).toEqual({ shown: false, films: [], awake: 0 });
    expect(comesTo({}, { room: {} })).toEqual({ shown: false, films: [], awake: 0 });
    expect(comesTo({}, {}, ['medicine-bag'])).toEqual({ shown: false, films: [], awake: 0 });
    // Come back to with CONTINUE, Oak is on his way to their side for it (`oakAtTheirSide.test.ts`); the film alone is not his to bring.
    expect(comesTo({}, {}, undefined, true)).toEqual({ shown: true, films: [], awake: 0 });
    expect(comesTo({ firstWordsHeard: ['harbourAwake'] }, {}, undefined, true)).toEqual({ shown: true, films: ['ending'], awake: 0 });
  });

  it('holds nobody up when its pictures have not come', () => {
    const { theEnding, launched, seen } = ending(false);
    const then = vi.fn();
    theEnding(then);
    expect(launched).toHaveLength(0);
    expect(then).toHaveBeenCalledTimes(1);
    expect(seen, 'it is still there to be seen').toEqual([]);
  });
});
