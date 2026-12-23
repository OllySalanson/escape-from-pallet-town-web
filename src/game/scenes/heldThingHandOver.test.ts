import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import { ERRANDS, errandLoot } from '../hub/errands';
import { heldTrainerId, holderEncounter } from '../world/heldThings';
import type { WorldLoot } from '../world/loot';
import { WorldScene } from './WorldScene';

const belt = ERRANDS.find((errand) => errand.id === 'champion-belt')!;
const HERE = { x: 98, y: 82 };
const HIS = { x: 99, y: 82 };
const BELT = { ...errandLoot(belt), position: HIS } as WorldLoot;
const RUFUS = holderEncounter(BELT.id, belt.heldBy!, 'greystone-vale', HIS, 'left');

interface Driven {
  tryInteract(): void;
  handOverHeldThing(): void;
  defeatedTrainerIds: Set<string>;
  dialogBox: { visible: boolean };
}

/**
 * The player at THE GREY STONES, facing SORE LOSER RUFUS where he stands on
 * the CHAMPION BELT (the missions phone test, 10 Dec 2026) - or, `standing:
 * false`, on a raid planned before anybody held it, the belt on the ground.
 */
function facingRufus(options: { readonly beaten?: boolean; readonly standing?: boolean } = {}) {
  const said: string[] = [];
  const asked: string[] = [];
  const handed: { id: string; stepped: boolean; handedOver: boolean }[] = [];
  const collected = new Set<string>();
  const defeated = new Set<string>(options.beaten ? [RUFUS.trainer.id] : []);
  const encounters = options.standing === false ? [] : [RUFUS];
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentMap: { id: 'greystone-vale', warps: [], entities: [], gates: [] },
    currentTile: HERE,
    idleFigures: [],
    facing: 'right',
    collectedLootIds: collected,
    defeatedTrainerIds: defeated,
    trainerEncounters: encounters,
    cutscene: null,
    isWarping: false,
    isLootAvailable: () => true,
    lootForCurrentMap: () => [BELT],
    collectLootHere: (loot: WorldLoot, stepped = false, handedOver = false) => {
      collected.add(loot.id);
      handed.push({ id: loot.id, stepped, handedOver });
      return [`You ${handedOver ? 'got' : 'found'} the CHAMPION BELT! Get it home to the RECEPTIONIST!`];
    },
    dialogBox: {
      visible: false,
      showMessage: (line: string) => said.push(line),
      showMessages: (lines: string[]) => said.push(...lines),
    },
    tryGuardCharge: () => false,
    tryBoard: () => false,
    tryRideLift: () => false,
    tryActivatePoiAt: () => null,
    tryFieldMoveAt: () => null,
    tryOpenBarredExitAt: () => null,
    barredExitAt: () => undefined,
    switchesHere: () => [],
    poisHere: () => [],
    guardsHere: () => [],
    guardGroundBlocked: () => false,
    openedDoorKeys: () => new Set(),
    trainersForCurrentMap: () => encounters.filter((encounter) => !defeated.has(encounter.trainer.id)),
    entityHolds: () => false,
    raceHere: () => null,
    faceFigure: () => undefined,
    askForTrainerChallenge: (encounter: { trainer: { name: string } }) => asked.push(encounter.trainer.name),
    courseOfPerson: () => undefined,
    hunterRival: () => ({ name: 'BLUE' }),
    defeatedBosses: [],
    tryFishAt: () => undefined,
  });
  return { scene: scene as unknown as Driven, said, asked, handed, collected };
}

describe('a thing somebody holds, in the raid', () => {
  it('is never lifted off him: OK at RUFUS speaks to him, and the belt stays his', () => {
    const { scene, said, asked, collected } = facingRufus();
    scene.tryInteract();
    expect(asked).toEqual(['SORE LOSER RUFUS']);
    expect(collected.has(BELT.id)).toBe(false);
    expect(said).toEqual([]);
    // Nor handed over while he stands.
    scene.handOverHeldThing();
    expect(collected.has(BELT.id)).toBe(false);
  });

  it('is handed over once he is beaten, with nothing to say for himself, once', () => {
    const { scene, said, handed } = facingRufus({ beaten: true });
    scene.handOverHeldThing();
    expect(handed).toEqual([{ id: BELT.id, stepped: false, handedOver: true }]);
    expect(said).toEqual(['You got the CHAMPION BELT! Get it home to the RECEPTIONIST!']);
    scene.handOverHeldThing();
    expect(handed).toHaveLength(1);
  });

  it('is thrown by his own MANKEY, once it has been seen with it', () => {
    const { scene, said, handed } = facingRufus({ beaten: true });
    const give = vi.fn();
    const mankey = { gives: false, hands: { x: 100, y: 60 }, give };
    Object.assign(scene as object, { hisMankey: mankey, toHoldUp: [{ itemId: 'champion-belt', line: '', from: null }] });
    scene.handOverHeldThing();
    expect([handed, said]).toEqual([[], []]);
    mankey.gives = true;
    scene.handOverHeldThing();
    expect(handed).toHaveLength(1);
    expect(give).toHaveBeenCalledOnce();
    // Out of its hands, and not his.
    const [{ from }] = (scene as unknown as { toHoldUp: { from: { x: number; y: number } }[] }).toHoldUp;
    expect([(from.x + 0.5) * 16, from.y * 16 + 4]).toEqual([100, 60]);
  });

  it('is thrown at a press while his MANKEY has it up, and is not on the ground to be found', () => {
    const { scene, said, handed } = facingRufus({ beaten: true });
    const mankey = { gives: false, hands: { x: 100, y: 60 }, hurry: () => { mankey.gives = true; }, give: vi.fn() };
    Object.assign(scene as object, { hisMankey: mankey, toHoldUp: [] });
    // Facing the very tile he stood on, where the belt was laid.
    scene.tryInteract();
    expect([handed, said]).toEqual([[], []]);
    scene.handOverHeldThing();
    expect(handed).toEqual([{ id: BELT.id, stepped: false, handedOver: true }]);
    expect(mankey.give).toHaveBeenCalledOnce();
  });

  it('waits for the box in front of it to be read', () => {
    const { scene, handed } = facingRufus({ beaten: true });
    scene.dialogBox.visible = true;
    scene.handOverHeldThing();
    expect(handed).toEqual([]);
    scene.dialogBox.visible = false;
    scene.handOverHeldThing();
    expect(handed).toHaveLength(1);
  });

  it('lies on the ground, taken with OK, on a raid planned before anybody held it', () => {
    const { scene, said, asked, collected } = facingRufus({ standing: false });
    scene.tryInteract();
    expect(asked).toEqual([]);
    expect(collected.has(BELT.id)).toBe(true);
    expect(said).toEqual(['You found the CHAMPION BELT! Get it home to the RECEPTIONIST!']);
    expect(heldTrainerId(BELT.id)).toBe(RUFUS.trainer.id);
  });
});
