import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));
vi.mock('../audio/AudioManager', () => ({ audioManager: { play: vi.fn(), stopTheme: vi.fn() } }));
/** BLUE has had his own way in already, as he has by the time he makes a promise. */
vi.mock('../save/SaveManager', async (original) => ({
  ...(await original<object>()),
  SaveManager: class {
    public load(): object {
      return { raidProgress: { momentsSeen: { blue: 1 } } };
    }
    public sawMoment(): void {}
  },
}));
interface Look {
  readonly first: string | null;
  readonly beside: { readonly sprite: unknown } | null;
  readonly greyed: number;
}
const { looks } = vi.hoisted((): { readonly looks: Look[] } => ({ looks: [] }));
vi.mock('../moments/hunterLook', async (original) => ({
  ...(await original<object>()),
  hunterLook: (_scene: unknown, look: Look) => {
    looks.push(look);
    return {};
  },
}));
vi.mock('../moments/raidMoment', async (original) => ({ ...(await original<object>()), RaidMoment: class {} }));

import { COLOUR_GOES_MS, NOTHING_MS } from '../feel/zeroHour';
import { RunPhase } from '../run/RunManager';
import { WorldScene } from './WorldScene';

const SQUIRTLE = { visible: true };
type Somebody = { id: string; rivalId: string; mode: string; position: { x: number; y: number }; facing: string };
const somebody = (rivalId: string, mode: string, x = 14): Somebody => ({ id: `the-${rivalId}`, rivalId, mode, position: { x, y: 10 }, facing: 'left' });

/** A raid at 0:00, with BLUE's word given in it unless it was not. */
function atZero({ hunters = [somebody('blue', 'waiting')], said = true, firstRaid = true }: { hunters?: Somebody[]; said?: boolean; firstRaid?: boolean } = {}) {
  const pack = { hunters, enrageAnswered: false, waiting: () => false, advance: vi.fn((): unknown[] => []), lead: () => undefined };
  const sent = vi.fn(() => {
    pack.enrageAnswered = true;
  });
  const drawn: { gone: number; round: number }[] = [];
  const scene = Object.create(WorldScene.prototype) as Record<string, unknown> & {
    zeroHour?: object | null;
    raidEnding: number;
    eyesDue: string | null;
    moment: unknown;
    runSession: { rivalAceCame?: boolean; manager: { snapshot(): unknown } };
    drawLastSeconds(snapshot: unknown, painted: object): void;
    advanceHunterPack(clockMs: number, elapsedMs: number): void;
    waitAtZero(held: object, deltaMs: number): boolean;
    seeHimKeepHisWord(): void;
    lookThroughTheirEyes(): void;
  };
  Object.assign(scene, {
    time: { now: 60_000 },
    currentTile: { x: 10, y: 10 },
    rivalAceShown: said,
    raidEnding: 0.7,
    runSession: {
      manager: { isEnraged: true, phase: RunPhase.InRun, snapshot: () => ({ remainingMs: 0, isEnraged: true, enrageGraceRemainingMs: 15_000 }) },
      plan: { stagedChase: firstRaid, hunter: {} },
      stagedChaseCome: true,
    },
    npcSprites: new Map(hunters.map(({ id }) => [id, { visible: true }])),
    npcAppearances: new Map(hunters.map(({ id }) => [id, {}])),
    signsGiven: new Set<string>(),
    packMarks: new Map(),
    aceAtHeel: { hunterId: 'the-blue', sprite: SQUIRTLE },
    partner: null,
    player: { x: 160, y: 160, height: 24 },
    raidHud: { painted: {} },
    colourDrain: { render: (gone: number, kept: { radius: number }[]) => kept[0] && drawn.push({ gone, round: kept[0].radius }) },
    wayOutLights: [],
    extractionMarkers: [],
    cameras: { main: { worldView: { x: 0, y: 0 }, zoom: 1 } },
    collisionData: [],
    hunterPackHere: () => pack,
    packWorld: () => ({ width: 60, opaque: () => false }),
    mayLookUp: () => true,
    // The camera has only just been somewhere else, which a promise does not wait for.
    cameraHasRested: () => false,
    placeToStandUp: () => ({}),
    ridePlace: () => 'outdoors',
    giveSign: vi.fn(),
    callOffTappedWalk: vi.fn(),
    noteTheChase: vi.fn(),
    sendHunterForEnrage: sent,
  });
  return { scene, pack, sent, drawn };
}

beforeEach(() => {
  looks.length = 0;
});

describe('0:00 in a raid where BLUE said he would come', () => {
  it('stops the raid while the last of the colour goes, is still for half a second, and only then sends him', () => {
    const { scene, pack, sent, drawn } = atZero();
    scene.advanceHunterPack(16, 150_000);
    expect(sent).not.toHaveBeenCalled();
    expect(pack.advance).not.toHaveBeenCalled();
    let waited = 0;
    while (scene.waitAtZero(scene.zeroHour!, 50)) {
      waited += 50;
    }
    expect(waited).toBe(COLOUR_GOES_MS + NOTHING_MS - 50);
    expect(drawn.at(-1)!.gone).toBeGreaterThan(drawn[0].gone);
    expect(drawn.at(-1)!.round).toBeLessThan(drawn[0].round / 2);
    // The last half second of it is one picture.
    expect(new Set(drawn.slice(-10).map(({ gone, round }) => `${gone} ${round}`)).size).toBe(1);
    scene.advanceHunterPack(16, 150_000);
    expect(sent).toHaveBeenCalledTimes(1);
    // Nothing opens out again in the frame he is sent in, only once he has been seen.
    const closed = drawn.at(-1)!.round;
    scene.drawLastSeconds(scene.runSession.manager.snapshot(), {});
    expect(drawn.at(-1)!.round).toBe(closed);
    scene.runSession.rivalAceCame = true;
    scene.drawLastSeconds(scene.runSession.manager.snapshot(), {});
    expect(drawn.at(-1)!.round).toBeGreaterThan(closed * 2);
    scene.runSession.rivalAceCame = undefined;
    // And it is once.
    pack.enrageAnswered = false;
    scene.advanceHunterPack(16, 150_000);
    expect(sent).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['he never said it', { said: false }],
    ['somebody else is after you already, who is still the one who comes', { hunters: [somebody('blue', 'waiting'), somebody('lorelei', 'chase')] }],
    ['he is sent from out of sight, on any raid but the first', { firstRaid: false }],
  ])('goes by as it did where %s', (_why, of) => {
    const { scene, sent } = atZero(of);
    scene.advanceHunterPack(16, 150_000);
    expect(scene.zeroHour).toBeUndefined();
    expect(sent).toHaveBeenCalledTimes(1);
  });

  it('goes by as it did where there is no room to look up, or he is still blind from the last time', () => {
    const inside = atZero();
    inside.scene.mayLookUp = () => false;
    inside.scene.advanceHunterPack(16, 150_000);
    expect(inside.sent).toHaveBeenCalledTimes(1);
    const fled = atZero({ hunters: [somebody('blue', 'stunned')] });
    fled.scene.advanceHunterPack(16, 150_000);
    expect(fled.scene.zeroHour).toBeUndefined();
  });

  it('gives him his own big shot again, SQUIRTLE at his side in a valley with no colour left', () => {
    const { scene } = atZero({ hunters: [somebody('blue', 'alerted')] });
    scene.raidEnding = 1;
    scene.eyesDue = 'the-blue';
    scene.lookThroughTheirEyes();
    expect(looks).toHaveLength(1);
    expect(looks[0]).toMatchObject({ first: 'blue', greyed: 15 });
    expect(looks[0].beside!.sprite).toBe(SQUIRTLE);
    expect(scene.runSession.rivalAceCame).toBe(true);
    // Once a raid.
    scene.eyesDue = null;
    scene.seeHimKeepHisWord();
    expect(scene.eyesDue).toBeNull();
  });

  it('waits for him to come into sight on a later raid, and shows it then', () => {
    const blue = somebody('blue', 'chase', 40);
    const { scene } = atZero({ hunters: [blue], firstRaid: false });
    scene.eyesDue = null;
    scene.seeHimKeepHisWord();
    expect(scene.eyesDue).toBeNull();
    blue.position = { x: 20, y: 10 };
    scene.seeHimKeepHisWord();
    expect(scene.eyesDue).toBe('the-blue');
  });

  it('is not turned away by TEAM PLANET stood about on a tall screen, only by them doing something', () => {
    const { scene } = atZero();
    // The scene's own word on it, on a map whose woods stand up.
    delete scene.mayLookUp;
    const planet = { talking: false, inSight: () => true };
    Object.assign(scene, { currentMap: { tileset: { materials: { tree: { lattice: {} } } } }, dialogBox: { visible: false }, isWarping: false, planet });
    scene.advanceHunterPack(16, 150_000);
    expect(scene.zeroHour).toBeDefined();
    scene.zeroHour = undefined;
    planet.talking = true;
    scene.advanceHunterPack(16, 150_000);
    expect(scene.zeroHour).toBeUndefined();
  });

  it('leaves everybody else past 0:00 with their sign and nothing more', () => {
    for (const of of [{ hunters: [somebody('lorelei', 'chase')] }, { hunters: [somebody('blue', 'chase')], said: false }]) {
      const { scene } = atZero(of);
      scene.eyesDue = of.hunters[0].id;
      scene.lookThroughTheirEyes();
      expect(scene.giveSign).toHaveBeenCalledTimes(1);
    }
    expect(looks).toEqual([]);
  });
});
