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

import { ARENA_MAT, ARENA_TILE, arenaCollision, pitFrameFor, pitPointOf } from '../base/arenaHall';
import { ARENA_RIM, RUNNER_AT_THE_RAIL, landingBelow, shareTheRim, showsThroughTheHole, tileMiddle } from '../base/arenaRim';
import { GATE_FOOT_Y, GATE_MIDDLE_X } from '../base/railGate';
import type { GridPosition } from '../movement/gridMovement';
import { insertionsOn } from '../run/runGeneration';
import { BaseScene } from './BaseScene';

const BACK = { name: 'back' };

/**
 * The real walking frame on a stand-in of the hall: a click has planned a walk of
 * two steps ending in a panel, and each frame the step under way ends at once.
 */
function clickedWalk() {
  const opened: string[] = [];
  const begun: unknown[] = [];
  const pressed = new Set<object>();
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  Object.assign(scene, {
    stepCarryMs: null,
    targetTile: null,
    walkPlan: { steps: ['up', 'up'], then: () => opened.push('rack') },
    listAskedMidStep: null,
    leaving: false,
    resting: false,
    namePrompt: null,
    knockScreen: null,
    favoursScreen: null,
    arenaPanel: null,
    // The hall's great doors (#805): shut doors bar a tile; there are none here.
    hallDoors: null,
    telescope: null,
    fogLift: null,
    phrasePicker: null,
    knockPrompt: null,
    boxQuestion: null,
    fishing: null,
    inspecting: null,
    decor: null,
    pushingAgainst: null,
    lookMs: 0,
    facing: 'up',
    currentTile: { x: 5, y: 5 },
    bounds: { width: 10, height: 10 },
    place: { room: null },
    controls: { back: BACK, look: {}, favours: {}, talk: {}, decorate: {}, coin: {} },
    keyPresses: {
      justPressed: (key: object) => pressed.delete(key),
    },
    dialogBox: { visible: false, update: () => undefined },
    player: { stop: () => undefined, setFrame: () => undefined },
    learnKey: () => undefined,
    closePhrases: () => undefined,
    showHint: () => undefined,
    hintHere: () => '',
    isInteractionPressed: () => false,
    readInput: () => ({ up: false, down: false, left: false, right: false }),
    isBlocked: () => false,
    turnsToFacePartner: () => false,
    standStill: () => undefined,
    beginStep: (target: unknown) => {
      begun.push(target);
      scene.targetTile = target;
    },
    advanceStep: () => {
      scene.currentTile = scene.targetTile;
      scene.targetTile = null;
    },
  });
  const frame = () => (scene.updateWalking as (deltaMs: number) => void).call(scene, 16);
  return { scene, frame, opened, begun, pressEscape: () => pressed.add(BACK) };
}

describe('calling off a walk the pointer asked for', () => {
  it('opens what was clicked when nothing is pressed', () => {
    const walk = clickedWalk();
    for (let frames = 0; frames < 6; frames += 1) {
      walk.frame();
    }
    expect(walk.begun).toHaveLength(2);
    expect(walk.opened).toEqual(['rack']);
  });

  it('stops at the end of the step under way when ESC is pressed mid-step, and opens nothing', () => {
    const walk = clickedWalk();
    walk.frame();
    expect(walk.scene.targetTile).not.toBeNull();
    walk.pressEscape();
    for (let frames = 0; frames < 6; frames += 1) {
      walk.frame();
    }
    expect(walk.begun).toHaveLength(1);
    expect(walk.opened).toEqual([]);
    expect(walk.scene.walkPlan).toBeNull();
  });

  it('stops where the player stands when ESC is pressed between steps', () => {
    const walk = clickedWalk();
    walk.pressEscape();
    for (let frames = 0; frames < 6; frames += 1) {
      walk.frame();
    }
    expect(walk.begun).toEqual([]);
    expect(walk.opened).toEqual([]);
  });
});

describe('a way in chosen on the way to the edge', () => {
  const share = shareTheRim(
    insertionsOn('greystone-vale').map((insertion) => ({ id: insertion.id, tile: insertion.position })),
    pitFrameFor(384, 384),
  );
  const rail = ARENA_RIM[0];
  const under = landingBelow(rail, share)!;
  const elsewhere = share.landings.find((landing) => landing.id !== under.id)!;

  function atTheRail(boxUp: boolean) {
    const flow = {
      insertionId: elsewhere.id,
      chooseInsertion(id: string) {
        flow.insertionId = id;
      },
    };
    const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
    Object.assign(scene, {
      arena: { share, aimAt: () => undefined, atTheRail: () => undefined },
      kit: { flow },
      telescope: null,
      arenaPanel: null,
      edge: null,
      fogLift: null,
      targetTile: null,
      aimed: null,
      currentTile: rail,
      dialogBox: { visible: boxUp },
    });
    const frame = () => (scene.settleAim as () => void).call(scene);
    return { scene, flow, frame };
  }

  /** What is up between choosing and jumping: the view over their shoulder, and the moves to learn asked before it (`askTheMoves`). */
  const UP_AT_THE_RAIL = [
    ['the view over their shoulder', { edge: {} }, { edge: null }],
    ['the moves somebody could learn', { arenaPanel: 'rim' }, { arenaPanel: null }],
  ] as const;

  it.each(UP_AT_THE_RAIL)('is still chosen while the marshal talks, and with %s up', (_what, up) => {
    const { scene, flow, frame } = atTheRail(true);
    frame();
    frame();
    expect(flow.insertionId).toBe(elsewhere.id);
    (scene.dialogBox as { visible: boolean }).visible = false;
    Object.assign(scene, up);
    frame();
    expect(flow.insertionId).toBe(elsewhere.id);
    expect(scene.aimed).toBe(elsewhere);
  });

  it('gives way to what is below once the player is simply standing at the rail', () => {
    const { flow, frame } = atTheRail(false);
    frame();
    expect(flow.insertionId).toBe(under.id);
  });

  it.each(UP_AT_THE_RAIL)('is still chosen after %s is put away, until the player takes a step', (_what, up, away) => {
    const { scene, flow, frame } = atTheRail(false);
    Object.assign(scene, up);
    frame();
    Object.assign(scene, away);
    frame();
    frame();
    expect(flow.insertionId).toBe(elsewhere.id);
    expect(scene.aimed).toBe(elsewhere);

    // Stepping off and back onto the very same tile counts as walking the rim.
    scene.targetTile = { x: rail.x + 1, y: rail.y };
    frame();
    scene.targetTile = null;
    frame();
    expect(flow.insertionId).toBe(under.id);
    expect(scene.aimed).toBe(under);
  });
});

describe('a tap on the pit', () => {
  const frame = pitFrameFor(384, 384);
  const share = shareTheRim(
    insertionsOn('greystone-vale').map((insertion) => ({ id: insertion.id, tile: insertion.position })),
    frame,
  );
  const STEPS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;

  /** Where a tap from this tile walks them, what it does there and the way in it is over. */
  function tapped(from: GridPosition, point: { readonly x: number; readonly y: number }) {
    const collision = arenaCollision();
    const flow = { insertionId: 'as it was', chooseInsertion: (id: string) => void (flow.insertionId = id) };
    let looks = 0;
    const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
    Object.assign(scene, {
      arena: { share, pointOfLanding: (landing: { readonly tile: GridPosition }) => pitPointOf(landing.tile, tileMiddle(from), frame) },
      kit: { flow },
      collision,
      jump: null,
      choosing: false,
      currentTile: { ...from },
      canTakeAPointer: () => true,
      stillTappingThrough: () => false,
      answersAPointer: () => false,
      isBlocked: (tile: GridPosition) => collision[tile.y]?.[tile.x] !== false,
      lookDown: () => void (looks += 1),
    });
    (scene.pointAtHall as (pointer: unknown, byTouch: boolean) => void).call(scene, { worldX: point.x, worldY: point.y }, true);
    const plan = scene.walkPlan as { readonly steps: readonly (keyof typeof STEPS)[]; readonly then: () => void };
    const ended = plan.steps.reduce((at, step) => ({ x: at.x + STEPS[step][0], y: at.y + STEPS[step][1] }), from);
    scene.currentTile = ended;
    plan.then();
    return { steps: plan.steps, ended, looks, wayIn: flow.insertionId };
  }

  const BALL = { x: GATE_MIDDLE_X, y: GATE_FOOT_Y - 14 };

  it.each([
    ['the great ball on its gate', BALL],
    ['a post of the gate', { x: GATE_MIDDLE_X - 33, y: GATE_FOOT_Y - 10 }],
    ['the cloud just past it', { x: GATE_MIDDLE_X + 40, y: GATE_FOOT_Y - 60 }],
  ])('from the door goes straight up the runner and looks down: %s', (_what, point) => {
    const { steps, ended, looks, wayIn } = tapped(ARENA_MAT, point);
    expect(new Set(steps)).toEqual(new Set(['up']));
    expect(ended).toEqual(RUNNER_AT_THE_RAIL);
    expect(looks).toBe(1);
    // The gate is over no one way in: it keeps the one last chosen.
    expect(wayIn).toBe('as it was');
  });

  it('on the gate goes to the gate from the far side of the hall, and on the cloud to the rail right there', () => {
    const farSide = ARENA_RIM.reduce((top, tile) => (tile.y < top.y ? tile : top));
    expect(tapped(farSide, BALL).ended.y).toBe(RUNNER_AT_THE_RAIL.y);
    const here = tapped(farSide, { x: farSide.x * ARENA_TILE, y: (farSide.y + 5) * ARENA_TILE });
    expect(here.steps).toEqual([]);
    expect(here.looks).toBe(1);
    expect(here.wayIn).toBe(landingBelow(farSide, share)!.id);
  });

  it('on the light of a way in still goes round to the rail over it', () => {
    const player = tileMiddle(RUNNER_AT_THE_RAIL);
    const seen = share.landings.filter(({ tile }) => showsThroughTheHole(tile, player, frame));
    expect(seen.length).toBeGreaterThan(share.landings.length / 2);
    for (const landing of seen) {
      const { ended, wayIn } = tapped(RUNNER_AT_THE_RAIL, pitPointOf(landing.tile, player, frame));
      expect(wayIn).toBe(landing.id);
      expect(landingBelow(ended, share)).toBe(landing);
    }
  });
});
