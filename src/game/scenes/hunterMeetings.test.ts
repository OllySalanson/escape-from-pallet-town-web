import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));
const played = vi.hoisted((): string[] => []);
vi.mock('../audio/AudioManager', () => ({ audioManager: { play: (name: string) => played.push(name) } }));
/** What the save has seen, and every look that was given: whose own it was, or null for the one any hunter gives. */
const { seen, looks } = vi.hoisted((): { readonly seen: Record<string, number>; readonly looks: (string | null)[] } => ({ seen: {}, looks: [] }));
vi.mock('../save/SaveManager', async (original) => ({
  ...(await original<object>()),
  SaveManager: class {
    public load(): object {
      return { raidProgress: { momentsSeen: seen } };
    }
    public sawMoment(moment: string, upTo: number): void {
      seen[moment] = Math.min(upTo, (seen[moment] ?? 0) + 1);
    }
  },
}));
vi.mock('../moments/hunterLook', async (original) => ({
  ...(await original<object>()),
  hunterLook: (_scene: unknown, { first }: { first: string | null }) => {
    looks.push(first);
    return {};
  },
}));
vi.mock('../moments/raidMoment', async (original) => ({ ...(await original<object>()), RaidMoment: class {} }));

import { HUNTER_SIGN_RESTS_MS } from '../world/hunterSigns';
import { WorldScene } from './WorldScene';

/**
 * Who hunts you (Olly, 22 Dec 2026): the first time ever that LORELEI sees the
 * player is LORELEI's own, and every time after it is a sound and an edge of
 * frost, which stop nobody.
 */
function raid(rivalId: string, position = { x: 14, y: 10 }) {
  const frost = { come: vi.fn(), go: vi.fn() };
  const hunter = { id: 'the-hunter', rivalId, mode: 'chase', position, facing: 'left' };
  const scene = Object.create(WorldScene.prototype) as Record<string, unknown> & {
    eyesDue: string | null;
    moment: unknown;
    time: { now: number };
    lookThroughTheirEyes(): void;
    tendHunterSigns(): void;
  };
  Object.assign(scene, {
    time: { now: 60_000 },
    currentTile: { x: 10, y: 10 },
    runSession: { manager: { isEnraged: false } },
    npcSprites: new Map([[hunter.id, { visible: true }]]),
    npcAppearances: new Map([[hunter.id, {}]]),
    signsGiven: new Set<string>(),
    packMarks: new Map(),
    hunterFrost: frost,
    partner: null,
    player: {},
    collisionData: [],
    hunterPackHere: () => ({ hunters: [hunter] }),
    mayLookUp: () => true,
    cameraHasRested: () => true,
    packWorld: () => ({ width: 60, opaque: () => false }),
    placeToStandUp: () => ({}),
  });
  /** The hunter sees them, and the frame after it comes. */
  const sees = (): void => {
    scene.moment = undefined;
    scene.eyesDue = hunter.id;
    scene.lookThroughTheirEyes();
  };
  return { scene, hunter, frost, sees };
}

beforeEach(() => {
  played.length = 0;
  looks.length = 0;
  Object.keys(seen).forEach((each) => delete seen[each]);
});

describe('who hunts you', () => {
  it('gives LORELEI a look of their own once a save, and only the sign ever after', () => {
    const { scene, frost, sees } = raid('lorelei');
    sees();
    expect(looks).toEqual(['lorelei']);
    expect(seen.lorelei).toBe(1);
    expect(frost.come).not.toHaveBeenCalled();
    scene.time.now += HUNTER_SIGN_RESTS_MS;
    sees();
    expect(looks).toEqual(['lorelei']);
    expect(frost.come).toHaveBeenCalledWith(scene.time.now, null);
    expect(played).toEqual(['loreleiNear']);
  });

  it('gives it though another hunter has had this raid’s look already', () => {
    const { scene, sees } = raid('lorelei');
    Object.assign(scene.runSession as object, { hunterLooked: true });
    sees();
    expect(looks).toEqual(['lorelei']);
  });

  it('keeps it for the next time when there is no room for it now', () => {
    const { scene, sees } = raid('lorelei');
    scene.mayLookUp = () => false;
    sees();
    expect(looks).toEqual([]);
    expect(seen.lorelei).toBeUndefined();
    scene.mayLookUp = () => true;
    sees();
    expect(looks).toEqual(['lorelei']);
  });

  it('leaves GIOVANNI as he was: the look any hunter gives, and no sign', () => {
    const { scene, frost, sees } = raid('giovanni');
    sees();
    expect(looks).toEqual([null]);
    scene.tendHunterSigns();
    expect(frost.come).not.toHaveBeenCalled();
    expect(played).toEqual([]);
  });

  it('says LORELEI is near before they are on the screen, once, from the side they are on', () => {
    const { scene, hunter, frost } = raid('lorelei', { x: 40, y: 10 });
    scene.tendHunterSigns();
    expect(played).toEqual([]);
    hunter.position = { x: 24, y: 10 };
    scene.tendHunterSigns();
    scene.tendHunterSigns();
    expect(played).toEqual(['loreleiNear']);
    expect(frost.come).toHaveBeenCalledTimes(1);
    expect(frost.come).toHaveBeenCalledWith(scene.time.now, { x: 14, y: 0 });
  });
});
