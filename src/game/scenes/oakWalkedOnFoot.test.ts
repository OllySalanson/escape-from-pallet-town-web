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

import { BANK_MISSIONS } from '../base/bankMissions';
import { oakTakesYouOn } from '../base/oakEscort';
import type { GridPosition } from '../movement/gridMovement';
import { BaseScene } from './BaseScene';

interface Escorting {
  phase: string;
  pause: unknown;
  oak: unknown;
  spot: GridPosition | null;
  heel?: GridPosition;
  reached?: boolean;
  arrive: () => void;
  mission: unknown;
}

interface Driven {
  oakWalksYouOn(escort: unknown, oak: unknown): void;
  advanceEscort(deltaMs: number): boolean;
  advanceStep(deltaMs: number): void;
  speakToShoreKeeper(mission: unknown, at: GridPosition): void;
  partnerStepsBeside(heel: GridPosition | undefined): void;
  tendTheWayMarks(deltaMs: number): void;
  readonly watchingABeat: boolean;
  escort: Escorting | null;
  yardWayMark: unknown;
  stepCarryMs: number | null;
}

const policeman = BANK_MISSIONS.find((mission) => mission.bank === 'bolthole')!;
/** Before the POLICEMAN on his shore, where the player is to stand. */
const spot = { x: policeman.shore.x, y: policeman.shore.y - 1 };

function oakWalking() {
  return { tile: { x: spot.x + 6, y: spot.y - 4 }, standing: false, held: false, gone: false, patient: false, walk: vi.fn(), halt: vi.fn(), face: vi.fn() };
}

function aScene(fields: Record<string, unknown>) {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  Object.assign(scene as object, {
    escort: null,
    toJoysDoor: null,
    atJoysCounter: false,
    targetTile: null,
    partner: null,
    keyPresses: { justPressed: () => false },
    controls: {},
    isBlocked: () => false,
    standStill: () => undefined,
    showTheWayToTheArena: () => undefined,
    ...fields,
  });
  return scene as unknown as Driven;
}

/**
 * The first-session critic's rounds 4 to 6, 9 Dec 2026: three fresh-eyes
 * judges running named the first homecoming as where they would close the
 * tab - a minute of it after a minute of raid, Oak's two walks (to JOY, and on
 * to the POLICEMAN) some 33 seconds of watching the player's own figure walked
 * along beside him. Firstmate's call: both walks on the player's own feet, the
 * yard's chevron over where they are going, Oak walking alongside, every line
 * kept, as JOY's walk-in already is.
 */
describe("Oak's walks home on the player's own feet", () => {
  it('after his line, Oak sets off for his place and the chevron stands over where the player is to stand', () => {
    const oak = oakWalking();
    const plan = { oak: [oak.tile, { x: spot.x + 2, y: spot.y }], player: [{ x: spot.x + 1, y: spot.y }, spot], front: spot, beside: { x: spot.x + 1, y: spot.y }, aside: { x: spot.x + 2, y: spot.y } };
    const said: string[] = [];
    const shown: GridPosition[] = [];
    const scene = aScene({
      currentTile: { x: spot.x + 5, y: spot.y - 4 },
      shoreKeeper: { mission: policeman },
      escortPlan: () => plan,
      say: (lines: readonly string[], _about: unknown, then: () => void) => {
        said.push(...lines);
        then();
      },
      showTheWayTo: (tile: GridPosition) => shown.push(tile),
    });

    scene.oakWalksYouOn({ short: false, mission: BANK_MISSIONS[0] }, oak);

    expect(said).toEqual([oakTakesYouOn(policeman.errand)]);
    expect(scene.escort).toMatchObject({ phase: 'walking', pause: null, spot, heel: plan.beside, mission: policeman });
    expect(oak.walk).toHaveBeenCalledWith(plan.oak);
    // He waits for a player in his way as long as they stand there, rather than giving up and going.
    expect(oak.patient).toBe(true);
    expect(shown).toEqual([spot]);
    // The frame is theirs: it goes on to their keys, and the yard's lists stay live.
    expect(scene.advanceEscort(16)).toBe(true);
    expect(scene.watchingABeat).toBe(false);
  });

  it('a step onto the spot stops them on it, and the walk is over once Oak stands beside them', () => {
    const oak = oakWalking();
    const arrive = vi.fn();
    const destroy = vi.fn();
    const showTheWayToTheArena = vi.fn();
    const scene = aScene({
      currentTile: { x: spot.x, y: spot.y - 1 },
      targetTile: { ...spot },
      stepProgress: 0.9,
      stepDurationMs: 150,
      stepStart: { x: 0, y: 0 },
      stepEnd: { x: 0, y: 0 },
      setPlayerPosition: () => undefined,
      place: { room: null },
      yardWayMark: { destroy },
      showTheWayToTheArena,
    });
    scene.escort = { phase: 'walking', pause: null, oak, spot, arrive, mission: policeman };

    // A key held down: the step ends on the spot and no next step begins in the same frame.
    scene.advanceStep(100);
    expect(scene.stepCarryMs).toBeNull();
    expect(scene.escort.reached).toBe(true);
    expect(arrive).not.toHaveBeenCalled();
    // Oak a step behind: they stand, and the frame is not theirs.
    expect(scene.advanceEscort(16)).toBe(false);
    expect(scene.watchingABeat).toBe(true);
    expect(arrive).not.toHaveBeenCalled();

    oak.standing = true;
    expect(scene.advanceEscort(16)).toBe(false);
    expect(arrive).toHaveBeenCalledOnce();
    expect(destroy).toHaveBeenCalledOnce();
    // The yard's own chevron, wherever it pointed before he came for them, is put back.
    expect(showTheWayToTheArena).toHaveBeenCalledOnce();
    expect(oak.patient).toBe(false);
  });

  it('goes on without Oak where somebody else stands in his way for good: he says his lines from where he is', () => {
    const oak = { ...oakWalking(), held: true };
    const arrive = vi.fn();
    const scene = aScene({ currentTile: { ...spot }, yardWayMark: null });
    scene.escort = { phase: 'walking', pause: null, oak, spot, arrive, mission: policeman };

    scene.advanceEscort(16);

    expect(oak.halt).toHaveBeenCalledOnce();
    expect(arrive).toHaveBeenCalledOnce();
  });

  it('the keeper they are walking to, spoken to from beside them, is them there; from any other walk, the keeper is spoken to as ever', () => {
    const arrive = vi.fn();
    const oak = { ...oakWalking(), standing: true };
    const asEver = (): never => {
      throw new Error('spoken to as ever');
    };
    const scene = aScene({ currentTile: { x: policeman.shore.x - 1, y: policeman.shore.y }, yardWayMark: null, towardThePlayer: asEver });
    scene.escort = { phase: 'walking', pause: null, oak, spot, arrive, mission: policeman };

    scene.speakToShoreKeeper(policeman, policeman.shore);
    expect(arrive).toHaveBeenCalledOnce();

    // Walking with Oak to THE BOLTHOLE's door, the same mission's keeper is somebody else's beat: no door turns its key from here.
    const scene2 = aScene({ currentTile: { x: policeman.shore.x - 1, y: policeman.shore.y }, yardWayMark: null, towardThePlayer: asEver });
    scene2.escort = { phase: 'walking', pause: null, oak, spot: { x: spot.x + 9, y: spot.y - 9 }, arrive, mission: policeman };
    expect(() => scene2.speakToShoreKeeper(policeman, policeman.shore)).toThrow('spoken to as ever');
    expect(arrive).toHaveBeenCalledOnce();
  });

  it("come straight down onto the spot, the partner on the player's head trots round to its place beside them", () => {
    const comeToHeel = vi.fn<(path: readonly GridPosition[]) => void>();
    const heel = { x: spot.x + 1, y: spot.y };
    const onTheirHead = aScene({ currentTile: { ...spot }, partner: { standingTile: () => ({ x: spot.x, y: spot.y - 1 }), comeToHeel } });
    onTheirHead.partnerStepsBeside(heel);
    expect(comeToHeel).toHaveBeenCalledOnce();
    const way = comeToHeel.mock.calls[0][0];
    expect(way.at(-1)).toEqual(heel);
    expect(way.some((tile) => tile.x === spot.x && tile.y === spot.y)).toBe(false);

    // Already beside them, it stays where it is.
    const besideThem = aScene({ currentTile: { ...spot }, partner: { standingTile: () => ({ x: spot.x - 1, y: spot.y }), comeToHeel } });
    besideThem.partnerStepsBeside(heel);
    expect(comeToHeel).toHaveBeenCalledOnce();
  });

  it("points the way clear of the hint's plate: on Oak's short walk it stood on the R of [ESC] YOUR OWN WAY", () => {
    const frame = vi.fn();
    const plate = { left: 200, top: 340, width: 170, height: 24 };
    const scene = aScene({
      currentTile: { x: spot.x, y: spot.y - 9 },
      yardWayMark: { frame },
      runnerWayMarks: null,
      wayMarkMs: 0,
      dialogBox: { visible: false },
      boxQuestion: null,
      leaving: false,
      sentIn: false,
      cloud: null,
      worldLabels: [],
      inspectLabel: null,
      player: { x: 0, y: 0 },
      hintPlate: plate,
      hintText: { visible: true },
      cameras: { main: { worldView: { left: 1000, top: 500 } } },
    });
    scene.escort = { phase: 'walking', pause: null, oak: oakWalking(), spot, arrive: () => undefined, mission: policeman };

    scene.tendTheWayMarks(16);

    expect(frame).toHaveBeenCalledOnce();
    const [, , hidden, keepOff] = frame.mock.calls[0] as [number, unknown, boolean, readonly unknown[]];
    // Shown while they walk with him, and kept off the plate where it stands over the world.
    expect(hidden).toBe(false);
    expect(keepOff).toContainEqual({ left: 1200, top: 840, width: 170, height: 24 });
  });
});
