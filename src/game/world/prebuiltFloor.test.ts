import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { paintPitFloor, paintedPitFloor } from '../base/arenaPit';
import { cloudBanksEarned } from '../base/harbourCloud';
import type { WindowLight } from '../base/homeClock';
import { heldFrom, pitHeld, pitHeldField } from '../base/pitHeldCloud';
import { groundKey, wallGroundPicture, wallMapPicture } from '../base/wallMap';
import { groundPicture } from '../hub/dropIn';
import { gameBeforeChoosing } from '../save/newGame';
import { DEFAULT_RAID_PROGRESS } from '../save/SaveManager';
import { getWorldMap } from '../worldMap';
import { RETIRED_MAPS, retireMapsForTests } from './mapRoster';
import {
  forgetPrebuiltCompositions,
  offerPrebuiltFloor,
  takePrebuiltGround,
  takePrebuiltPitFloor,
  takePrebuiltPitHeld,
  type PaintedFloor,
  type PrebuildAnswer,
} from './prebuiltCompositions';

/**
 * A new game's pit floor painted in the vale's worker (`valeWorker.ts`), with
 * the portal's cloud over it and the vale's ground under it, must be what the
 * hall makes for itself as it opens for a new game, pixel for pixel and number
 * for number - and none of it is ever taken for another hour or gate state.
 * Apart from `prebuiltCompositions.test.ts`, because the worker's own modules
 * hold a vale of their own, and two files hold half each.
 *
 * The worker's modules are its own, so they have the shipped roster rather
 * than the suite's nothing retired (`mapRoster.testkit.ts`): the page's side
 * here has it too, as a player's page does. The pictures are compared as
 * booleans, because a failure that printed two floors' million pixels side
 * by side was gigabytes.
 */

const VALE = 'greystone-vale';

/** The worker, with modules of its own as a real one has: asks it for a new game's floor at an hour, copied as a message is. */
let askTheWorker: (light: WindowLight) => PaintedFloor | null;

beforeAll(async () => {
  let painted: PaintedFloor | null = null;
  const scope: { onmessage?: (event: { data: unknown }) => void; postMessage: (message: PrebuildAnswer) => void } = {
    postMessage: (message) => {
      if ('floor' in message) {
        painted = structuredClone(message.floor);
      }
    },
  };
  vi.stubGlobal('self', scope);
  vi.resetModules();
  await import('./valeWorker');
  askTheWorker = (light) => {
    painted = null;
    scope.onmessage!({ data: { floor: light === null ? null : { light, progress: DEFAULT_RAID_PROGRESS } } });
    return painted;
  };
}, 120_000);

beforeAll(() => retireMapsForTests(RETIRED_MAPS));
afterEach(() => forgetPrebuiltCompositions());
afterAll(() => {
  vi.unstubAllGlobals();
  retireMapsForTests([]);
});

describe("a new game's pit floor painted in the worker", () => {
  it.each<WindowLight>(['day', 'night'])("is the floor, cloud and ground the hall makes for a new game, each taken when its key is the page's: %s", (light) => {
    const painted = askTheWorker(light)!;
    offerPrebuiltFloor(painted);
    // The hall as it opens for a new game (`ArenaView`): its cloud, its ground, its floor.
    const game = gameBeforeChoosing();
    const held = pitHeld(VALE, cloudBanksEarned(game.raidProgress))!;
    const ground = wallGroundPicture(game, VALE);
    const floor = paintedPitFloor(wallMapPicture(game, VALE), light, { ground, held });
    expect(held.key).toBe(painted.held!.key);
    expect(ground === painted.ground).toBe(true);
    expect(floor === painted.floor).toBe(true);
    // Each is what the page makes itself, number for number and pixel for pixel.
    expect(JSON.stringify(ground) === JSON.stringify(groundPicture(getWorldMap(VALE, [])))).toBe(true);
    const madeHere = pitHeldField(VALE, cloudBanksEarned(game.raidProgress))!;
    expect(painted.held!.deepest).toBe(madeHere.deepest);
    expect(Buffer.from(painted.held!.field.away.buffer).equals(Buffer.from(madeHere.field.away.buffer))).toBe(true);
    const paintedHere = paintPitFloor(wallMapPicture(game, VALE), light, { ground: groundPicture(getWorldMap(VALE, [])), held: pitHeld(VALE, 0) });
    expect(Buffer.from(floor.data.buffer).equals(Buffer.from(paintedHere.data.buffer))).toBe(true);
    // Taken once: the page makes its own from there.
    expect(takePrebuiltPitFloor(painted.key)).toBeUndefined();
    expect(takePrebuiltGround(painted.groundKey)).toBeUndefined();
    expect(takePrebuiltPitHeld(painted.held!.key)).toBeUndefined();
  }, 240_000);

  it('is never taken at another hour, in another gate state or under another cloud', () => {
    const painted = askTheWorker('day')!;
    offerPrebuiltFloor(painted);
    const game = gameBeforeChoosing();
    const dusk = paintedPitFloor(wallMapPicture(game, VALE), 'dusk', { ground: painted.ground, held: heldFrom(painted.held!) });
    expect(dusk === painted.floor).toBe(false);
    expect(takePrebuiltGround(groundKey(VALE, ['vale-gym-misty']))).toBeUndefined();
    expect(takePrebuiltPitHeld(pitHeld(VALE, 1)!.key)).toBeUndefined();
    // Each is still there for the floor it was made for.
    expect(takePrebuiltPitFloor(painted.key) === painted.floor).toBe(true);
    expect(takePrebuiltGround(painted.groundKey) === painted.ground).toBe(true);
    expect(takePrebuiltPitHeld(painted.held!.key) === painted.held).toBe(true);
  }, 240_000);

  it('is answered with none when the worker cannot paint one, so the hall paints its own', () => {
    expect(askTheWorker(null as unknown as WindowLight)).toBeNull();
  });
});
