import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH } from '../display/stage';
import { Bag } from '../items';
import { getContract } from '../objectives/contracts';
import { FIRST_RAID_BRIEFING } from '../hub/firstRaid';
import { WorldScene } from './WorldScene';
import { RUN_INSERTIONS } from '../run/runGeneration';
import { getWorldMap } from '../worldMap';
import { firstCatchFigures, FIRST_CATCH_LANDING_LINES } from '../world/firstCatch';
import { speechBox } from '../ui/speechBox';

/**
 * The raid's opening box. A delivery contract the pack cannot supply used to
 * open on the shortfall *instead of* the briefing, so the raid never said where
 * the drop was or what to press (playtest 47): the briefing comes first, the
 * warning after it.
 */
function openBriefing(
  potions: number,
  playerScreenRow = 6,
  plan: object = { contract: getContract('wardens-resupply')! },
  currentMap?: object,
  player: { readonly x: number; readonly y: number } = { x: 12, y: 70 },
  stage: { readonly width: number; readonly height: number; readonly zoom?: number } = { width: BASE_STAGE_WIDTH, height: BASE_STAGE_HEIGHT },
): { shown: string[][]; seatedAt: number[] } {
  const bag = new Bag();
  if (potions > 0) {
    bag.add('potion', potions);
  }
  const shown: string[][] = [];
  const seatedAt: number[] = [];
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    bag,
    currentTile: player,
    runSession: { plan, firstDeploymentBriefingShown: false },
    currentMap,
    idleFigures: [],
    // The first frame: `startFollow` has set the scroll, and the worldView is
    // still whatever it was before the camera was first drawn.
    cameras: {
      main: { scrollX: player.x * 16 + 8 - stage.width / 2, scrollY: (player.y - playerScreenRow) * 16, worldView: { left: 0, top: 0 } },
    },
    scale: stage,
    dialogBox: {
      x: 8,
      setY: (y: number) => seatedAt.push(y),
      showMessage: (text: string) => shown.push([text]),
      showMessages: (texts: string[]) => shown.push([...texts]),
    },
  });
  (scene as unknown as { showFirstDeploymentBriefing(): void }).showFirstDeploymentBriefing();
  return { shown, seatedAt };
}

function openingBoxes(potions: number): string[] {
  const { shown } = openBriefing(potions);
  expect(shown).toHaveLength(1);
  return shown[0];
}

describe('the opening briefing', () => {
  it('keeps the briefing and adds the shortfall after it (playtest 47)', () => {
    const contract = getContract('wardens-resupply')!;
    const boxes = openingBoxes(1);
    expect(boxes[0]).toBe(contract.deploymentBriefing);
    // Oak says what is short, and that the compass, which passes a drop the
    // pack cannot fill, will point to it once that is found.
    expect(boxes[1]).toBe("OAK: You're 1 POTION short, though! Find it on the way, and the compass will point to it.");
    expect(boxes).toHaveLength(2);
  });

  it('never says the compass points to a drop it passes by (free-play hunt, 6 Dec 2026)', () => {
    const contract = {
      ...getContract('wardens-resupply')!,
      deploymentBriefing: 'OAK: Take 2 Potions to my box. The compass points to it.',
      deploymentBriefingShort: 'OAK: Take 2 Potions to my box.',
    };
    const { shown } = openBriefing(0, 6, { contract });
    expect(shown).toEqual([
      ['OAK: Take 2 Potions to my box.', "OAK: You're 2 POTIONS short, though! Find them on the way, and the compass will point to it."],
    ]);
    expect(openBriefing(2, 6, { contract }).shown).toEqual([['OAK: Take 2 Potions to my box. The compass points to it.']]);
  });

  it('is only the briefing when the pack holds the drop', () => {
    const contract = getContract('wardens-resupply')!;
    expect(openingBoxes(2)).toEqual([contract.deploymentBriefing]);
  });

  it('stands clear of a player the camera cannot centre, so they are seen while it is read', () => {
    // THE STRAND lands three tiles from Pallet Town's bottom edge: the camera
    // stops at the edge and the player stands in the bottom of the screen,
    // under where the box is drawn.
    const nearTheFoot = openBriefing(2, 12).seatedAt;
    expect(nearTheFoot.at(-1)).toBeLessThan(BASE_STAGE_HEIGHT / 2);
    // In the middle of the screen the box stays where every line is said.
    const centred = openBriefing(2, 6).seatedAt;
    expect(centred.at(-1) ?? BASE_STAGE_HEIGHT).toBeGreaterThan(BASE_STAGE_HEIGHT / 2);
  });
});

describe("a new save's first raid", () => {
  it('is told what a raid is as it lands, in two short boxes, where there is no catch to begin with', () => {
    // The 22 Nov 2026 AI playtest: the first jump said nothing of the job, the
    // clock or the risk, and the second raid's briefing was the first word.
    const { shown } = openBriefing(0, 6, { stagedChase: true });
    expect(shown).toEqual([[...FIRST_RAID_BRIEFING]]);
    expect(FIRST_RAID_BRIEFING).toHaveLength(2);
    for (const line of FIRST_RAID_BRIEFING) {
      expect(line.length).toBeLessThanOrEqual(120);
    }
    expect(FIRST_RAID_BRIEFING.join(' ')).toMatch(/compass/);
    expect(FIRST_RAID_BRIEFING.join(' ')).toMatch(/clock/);
    expect(FIRST_RAID_BRIEFING.join(' ')).toMatch(/pack is lost/);
  });

  it("opens on the catch where the landing has the square's Pidgey: one box, the one thing to do", () => {
    const vale = getWorldMap('greystone-vale');
    const insertion = RUN_INSERTIONS['greystone-vale'];
    const { shown } = openBriefing(0, 6, { pidgeyMission: true, catchLesson: true, insertion }, vale);
    expect(shown).toEqual([[...FIRST_CATCH_LANDING_LINES]]);
  });

  // The laptop, a tall phone, a small one and one on its side: 22 Dec 2026, the
  // box saying "There's a PIDGEY!" was drawn over the bottom half of it.
  it.each([
    ['a laptop', { width: BASE_STAGE_WIDTH, height: BASE_STAGE_HEIGHT }],
    ['a tall phone', { width: 402, height: 482, zoom: 1 }],
    ['a small phone', { width: 375, height: 482, zoom: 1 }],
    ['a phone on its side', { width: 600, height: 340, zoom: 1 }],
  ] as const)('never says it over the PIDGEY it means, on %s', (_, stage) => {
    const vale = getWorldMap('greystone-vale');
    const insertion = RUN_INSERTIONS['greystone-vale'];
    const [pidgey] = firstCatchFigures(vale.entities, insertion.position);
    const middle = stage.height / 2 / 16 - 0.5;
    const { seatedAt } = openBriefing(0, middle, { pidgeyMission: true, catchLesson: true, insertion }, vale, insertion.position, stage);
    const box = speechBox(stage);
    const y = seatedAt.at(-1)!;
    const feet = (middle + pidgey.position.y - insertion.position.y + 1) * 16;
    expect(y + box.height <= feet - 24 || y >= feet, `box ${y} to ${y + box.height}, PIDGEY ${feet - 24} to ${feet}`).toBe(true);
    // And never over the player either.
    expect(y + box.height <= stage.height / 2 - 16 || y >= stage.height / 2 + 8).toBe(true);
  });

  it('says nothing on a later raid without a job', () => {
    expect(openBriefing(0, 6, {}).shown).toEqual([]);
  });
});

// The missions first-hour playtest, 6 Dec 2026: lost without a catch, the next
// raid landed on mission 1 in silence, the compass straight to JOY's bag.
describe('a later raid that teaches the catch again', () => {
  const vale = getWorldMap('greystone-vale');
  const insertion = RUN_INSERTIONS['greystone-vale'];

  it("opens on the catch, in Oak's same one box, even out for a mission", () => {
    expect(openBriefing(0, 6, { catchLesson: true, insertion }, vale).shown).toEqual([[...FIRST_CATCH_LANDING_LINES]]);
    const mission2 = { catchLesson: true, insertion, guidedMission: { errandId: 'bolthole-key', itemId: 'bolthole-key', cache: 'x' } };
    expect(openBriefing(0, 6, mission2, vale).shown).toEqual([[...FIRST_CATCH_LANDING_LINES]]);
  });

  it("says the catch before a job's briefing, because the compass goes to it first", () => {
    const contract = getContract('wardens-resupply')!;
    const { shown } = openBriefing(2, 6, { catchLesson: true, insertion, contract }, vale);
    expect(shown).toEqual([[...FIRST_CATCH_LANDING_LINES, contract.deploymentBriefing]]);
  });

  it('is said nothing of the catch where the landing has no PIDGEY', () => {
    expect(openBriefing(0, 6, { catchLesson: true }).shown).toEqual([]);
  });
});
