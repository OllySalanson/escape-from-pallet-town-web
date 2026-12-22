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
  hunterLook: (_scene: unknown, { first, seen: watched }: { first: string | null; seen: () => void }) => {
    looks.push(first);
    return { seen: watched };
  },
}));
/** Every one of them is watched to its end, unless it is tapped away. */
const taps = vi.hoisted(() => ({ away: false }));
vi.mock('../moments/raidMoment', async (original) => ({
  ...(await original<object>()),
  RaidMoment: class {
    public constructor(_scene: unknown, _depth: number, moment: { readonly seen?: () => void }) {
      if (!taps.away) {
        moment.seen?.();
      }
    }
  },
}));
/** The shadow that LANCE has in place of an edge of the screen. */
const { flown } = vi.hoisted((): { readonly flown: { over: (ms: number, towards: object | null) => void } } => ({ flown: { over: () => undefined } }));
vi.mock('../ui/WingsOver', async (original) => ({
  ...(await original<object>()),
  WingsOver: class {
    public constructor(_scene: unknown, _at: unknown, ms: number, towards?: object) {
      flown.over(ms, towards ?? null);
    }
    public destroy(): void {}
  },
}));

import { HUNTER_ENTRANCES, type OwnEntrance } from '../moments/hunterEntrance';
import { HUNTER_SIGNS, HUNTER_SIGN_RESTS_MS } from '../world/hunterSigns';
import { WorldScene } from './WorldScene';

/**
 * Who hunts you (Olly, 22 Dec 2026): the first time ever that one of them sees the
 * player is their own, and every time after it is a sound and the edge of the
 * screen, which stop nobody.
 */
function raid(rivalId: string, position = { x: 14, y: 10 }) {
  const edge = { come: vi.fn(), go: vi.fn() };
  flown.over = edge.come;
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
    hunterEdges: new Map(Object.values(HUNTER_SIGNS).flatMap((sign) => (sign.edge ? [[sign.edge, edge] as const] : []))),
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
  return { scene, hunter, edge, sees };
}

beforeEach(() => {
  played.length = 0;
  looks.length = 0;
  taps.away = false;
  Object.keys(seen).forEach((each) => delete seen[each]);
});

describe.each(Object.keys(HUNTER_ENTRANCES) as OwnEntrance[])('who hunts you: %s', (who) => {
  const { sound } = HUNTER_SIGNS[who]!;

  it('has a look of their own once a save, and only the sign ever after', () => {
    const { scene, edge, sees } = raid(who);
    sees();
    expect(looks).toEqual([who]);
    expect(seen[who]).toBe(1);
    expect(edge.come).not.toHaveBeenCalled();
    scene.time.now += HUNTER_SIGN_RESTS_MS;
    sees();
    expect(looks).toEqual([who]);
    expect(edge.come).toHaveBeenCalledWith(scene.time.now, null);
    expect(played).toEqual([sound]);
  });

  it('has it though another hunter has had this raid’s look already', () => {
    const { scene, sees } = raid(who);
    Object.assign(scene.runSession as object, { hunterLooked: true });
    sees();
    expect(looks).toEqual([who]);
  });

  it('keeps it for the next time when there is no room for it now', () => {
    const { scene, sees } = raid(who);
    scene.mayLookUp = () => false;
    sees();
    expect(looks).toEqual([]);
    expect(seen[who]).toBeUndefined();
    scene.mayLookUp = () => true;
    sees();
    expect(looks).toEqual([who]);
  });

  it('gives it again to somebody who tapped it away before they could have seen who it was', () => {
    const { sees } = raid(who);
    taps.away = true;
    sees();
    expect(seen[who]).toBeUndefined();
    taps.away = false;
    sees();
    sees();
    expect(looks).toEqual([who, who]);
    expect(seen[who]).toBe(1);
  });

  it('is near before they are on the screen, said once, from the side they are on', () => {
    const { scene, hunter, edge } = raid(who, { x: 40, y: 10 });
    scene.tendHunterSigns();
    expect(played).toEqual([]);
    hunter.position = { x: 24, y: 10 };
    scene.tendHunterSigns();
    scene.tendHunterSigns();
    expect(played).toEqual([sound]);
    expect(edge.come).toHaveBeenCalledTimes(1);
    expect(edge.come).toHaveBeenCalledWith(scene.time.now, { x: 14, y: 0 });
  });
});

it('leaves GIOVANNI as he was: the look any hunter gives, and no sign', () => {
  const { scene, edge, sees } = raid('giovanni');
  sees();
  expect(looks).toEqual([null]);
  scene.tendHunterSigns();
  expect(edge.come).not.toHaveBeenCalled();
  expect(played).toEqual([]);
});
