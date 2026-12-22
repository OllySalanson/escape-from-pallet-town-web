import { describe, expect, it } from 'vitest';
import {
  BREATH_LISTENS_AFTER_MS,
  MOST_LINES,
  RAIDS_NAMED_IN_FULL,
  RAIL_STAMP_EDGE,
  STAMP_HOLE_MARGIN,
  STAMP_HOLE_REACH,
  betOf,
  breathMs,
  fitStakeThings,
  railStampRoom,
  railStamps,
  stakeThings,
  stakeWords,
  stampHoleRoom,
  stampsTopInHole,
  wordsUpAt,
  type AtRisk,
  type StakeThing,
  type StampHole,
} from './heldBreath';
import { portalPlace, portalShapeFor } from './arenaPortal';
import { tabOverGame } from '../feedback/feedbackTabCover';
import { FEEDBACK_TAB_LENGTH } from '../display/menuStage';
import { BASE_STAGE_WIDTH, computeStage } from '../display/stage';

const item = (name: string, count: number): StakeThing => ({ name: name.toUpperCase(), picture: { icon: name.toLowerCase().replaceAll(' ', '-') }, count });
const charmeleon = { name: 'Charmeleon', level: 19, species: 'charmeleon' };
const pidgeotto = { name: 'Pidgeotto', level: 17, species: 'pidgeotto' };
const team: AtRisk = {
  pokemon: [pidgeotto, charmeleon],
  pack: { name: 'Ranger Pack', icon: 'ranger-pack' },
  packIsBetter: true,
  items: [item('Potion', 2), item('Super Potion', 2)],
};
const names = (things: readonly StakeThing[] | null) => things?.map(({ name, count }) => (count > 1 ? `${name} ×${count}` : name)) ?? null;

describe('the held breath', () => {
  it("shows everything at risk on a team's first raids, whoever is most at stake first, as pictures", () => {
    for (let raids = 1; raids <= RAIDS_NAMED_IN_FULL; raids += 1) {
      expect(names(stakeThings(team, raids))).toEqual(['CHARMELEON', 'PIDGEOTTO', 'RANGER PACK', 'POTION ×2', 'SUPER POTION ×2']);
    }
    expect(stakeThings(team, 1)!.map(({ picture }) => picture)).toEqual([
      { pokemon: 'charmeleon' },
      { pokemon: 'pidgeotto' },
      { icon: 'ranger-pack' },
      { icon: 'potion' },
      { icon: 'super-potion' },
    ]);
  });

  it('after that shows only what would hurt, so it never drags at raid two hundred', () => {
    expect(names(stakeThings(team, RAIDS_NAMED_IN_FULL + 1))).toEqual(['CHARMELEON']);
    expect(names(stakeThings(team, 200))).toEqual(['CHARMELEON']);
    expect(names(stakeThings({ ...team, pokemon: [] }, 200))).toEqual(['RANGER PACK']);
  });

  it('after that has nothing to show of the pack everybody is issued, or of a stack of Potions', () => {
    const everyday: AtRisk = { pokemon: [], pack: { name: 'Raid Pack', icon: 'raid-pack' }, packIsBetter: false, items: [item('Potion', 3)] };
    expect(names(stakeThings(everyday, RAIDS_NAMED_IN_FULL))).toEqual(['RAID PACK', 'POTION ×3']);
    expect(stakeThings(everyday, RAIDS_NAMED_IN_FULL + 1)).toBeNull();
    expect(stakeThings(everyday, 200)).toBeNull();
  });

  it("says so when there is nothing to lose, only on a team's first raids", () => {
    const nothing: AtRisk = { pokemon: [], pack: null, packIsBetter: false, items: [] };
    expect(railStamps(nothing, 1)).toEqual([{ kind: 'risk', text: 'NOTHING TO LOSE' }]);
    expect(railStamps(nothing, 200)).toEqual([]);
  });

  /**
   * The captain, playing new on 1 Dec 2026, could not read the words at the
   * rail; the breath stamped RAID PACK and SAFE: CHARMANDER (YOUR PARTNER) right
   * after the question showed the same things as pictures.
   */
  it("is AT RISK over a row of pictures and SAFE over another, and a new save's first jump names no pack and no partner in words", () => {
    const firstJump: AtRisk = {
      pokemon: [],
      pack: { name: 'Raid Pack', icon: 'raid-pack' },
      packIsBetter: false,
      items: [item('Poké Ball', 3)],
      safe: [{ name: 'CHARMANDER', picture: { pokemon: 'charmander' }, count: 1 }, item('Potion', 3)],
    };
    const stamps = railStamps(firstJump, 1);
    expect(stamps.map(stakeWords)).toEqual(['AT RISK', 'RAID PACK, POKÉ BALL ×3', 'SAFE', 'CHARMANDER, POTION ×3']);
    expect(stamps.map(({ kind, text }) => [kind, text ?? 'pictures'])).toEqual([
      ['risk', 'AT RISK'],
      ['risk', 'pictures'],
      ['safe', 'SAFE'],
      ['safe', 'pictures'],
    ]);
    expect(stamps).toHaveLength(MOST_LINES);
  });

  it('never asks the screen for more lines than it holds, however much is packed', () => {
    const items = Array.from({ length: 12 }, (_each, index) => item(`Thing ${index}`, 1));
    expect(railStamps({ ...team, items, safe: items }, 1)).toHaveLength(MOST_LINES);
  });

  it('fits a row across the screen by leaving off what is least at stake, said as how many, and always keeps the first', () => {
    const things = Array.from({ length: 6 }, (_each, index) => item(`Thing ${index}`, 1));
    // A stand-in for the stamped width: so many pictures, and a "+N", across the screen.
    const fitsFour = (shown: readonly StakeThing[], more: number) => shown.length + (more > 0 ? 1 : 0) <= 4;
    const fitted = fitStakeThings(things, fitsFour);
    expect(fitted.shown).toEqual(things.slice(0, 3));
    expect(fitted.more).toBe(3);
    expect(fitStakeThings(things, () => true)).toEqual({ shown: things, more: 0 });
    expect(fitStakeThings(things, () => false)).toEqual({ shown: things.slice(0, 1), more: 5 });
  });

  describe('the room a line has, beside the FEEDBACK tab', () => {
    // A window, the canvas `computeStage` fits into it, centred, and the tab as
    // `style.css` sizes it on a game screen (no pixel-ui menu up): 30 CSS pixels
    // by `FEEDBACK_TAB_LENGTH` half way down the right edge, and 58x14 in the corner at 480x360.
    const onWindow = (width: number, height: number) => {
      const stage = computeStage(width, height);
      const canvas = {
        left: (width - stage.width * stage.zoom) / 2,
        top: (height - stage.height * stage.zoom) / 2,
        width: stage.width * stage.zoom,
        height: stage.height * stage.zoom,
      };
      const tab =
        width <= 480 && height <= 360
          ? { left: width - 58, top: height - 14, width: 58, height: 14 }
          : { left: width - 30, top: height / 2 - FEEDBACK_TAB_LENGTH / 2, width: 30, height: FEEDBACK_TAB_LENGTH };
      return { stage, tab: tabOverGame(tab, canvas, stage) };
    };
    // The lowest the stamp can reach: two headings and two rows of pictures, from the top.
    const stampsBottom = 12 + MOST_LINES * 36;

    it('keeps every line, centred, clear of the tab at 640x480 and 960x720', () => {
      for (const [width, height] of [
        [640, 480],
        [960, 720],
      ]) {
        const { stage, tab } = onWindow(width, height);
        expect(tab!.y).toBeLessThan(stampsBottom);
        const room = railStampRoom(stage.width, tab, stampsBottom);
        expect((stage.width + room) / 2).toBeLessThanOrEqual(tab!.x - 1);
        expect((stage.width - room) / 2).toBeGreaterThanOrEqual(RAIL_STAMP_EDGE);
      }
    });

    it('asks nothing more of the stamp on the smallest window, where the tab is off the game, nor with no tab at all', () => {
      const { stage, tab } = onWindow(480, 360);
      expect(tab).toBeNull();
      expect(railStampRoom(stage.width, tab, stampsBottom)).toBe(stage.width - RAIL_STAMP_EDGE * 2);
      expect(railStampRoom(BASE_STAGE_WIDTH, { x: 300, y: 200, width: 20, height: 14 }, stampsBottom)).toBe(
        BASE_STAGE_WIDTH - RAIL_STAMP_EDGE * 2,
      );
    });
  });

  describe("where the stamp stands: over the pit, inside the portal's hole", () => {
    type Line = { readonly width: number; readonly height: number };
    // Each corner of each line, pushed out by the margin across, is inside the round of the hole.
    const standsInside = (lines: readonly Line[], gap: number, hole: StampHole, top: number): boolean => {
      let lineTop = top;
      return lines.every((line) => {
        const corners = [lineTop, lineTop + line.height].flatMap((y) => [hole.x - line.width / 2 - STAMP_HOLE_MARGIN, hole.x + line.width / 2 + STAMP_HOLE_MARGIN].map((x) => ({ x, y })));
        lineTop += line.height + gap;
        return corners.every(({ x, y }) => ((x - hole.x) / hole.rx) ** 2 + ((y - hole.y) / hole.ry) ** 2 <= 1);
      });
    };
    // AT RISK, a row of pictures, SAFE, and another row: the first raid's stamp.
    const firstRaid: readonly Line[] = [
      { width: 70, height: 17 },
      { width: 96, height: 36 },
      { width: 50, height: 17 },
      { width: 118, height: 36 },
    ];
    const hole: StampHole = { x: 240, y: 170, rx: 140, ry: 116 };

    it('stands every line inside the hole, clear of the steps, as high as that allows', () => {
      const top = stampsTopInHole(firstRaid, 1, hole);
      expect(top).not.toBeNull();
      expect(standsInside(firstRaid, 1, hole, top!)).toBe(true);
      // A pixel higher and a corner is over the steps.
      expect(standsInside(firstRaid, 1, hole, top! - 1)).toBe(false);
    });

    it('reaches no lower than half-way from the middle of the hole to its foot, where the player stands', () => {
      const top = stampsTopInHole(firstRaid, 1, hole)!;
      const tall = firstRaid.reduce((sum, line) => sum + line.height + 1, -1);
      expect(top + tall).toBeLessThanOrEqual(hole.y + hole.ry * STAMP_HOLE_REACH);
      // Too many lines for the hole above that, and it says so, for the stamp to be drawn smaller.
      expect(stampsTopInHole([...firstRaid, ...firstRaid], 1, hole)).toBeNull();
    });

    it('is not for a line wider than the hole holds, nor for nothing', () => {
      expect(stampsTopInHole([{ width: stampHoleRoom(hole) + 1, height: 17 }], 1, hole)).toBeNull();
      expect(stampsTopInHole([{ width: stampHoleRoom(hole) / 2, height: 17 }], 1, hole)).not.toBeNull();
      expect(stampsTopInHole([], 1, hole)).toBeNull();
    });

    it("holds the first raid's stamp at least at its own size in every portal a screen draws, from the smallest to the biggest", () => {
      // The smallest stage, the widest, a phone's room over its pad, and the tallest.
      for (const [width, height] of [
        [BASE_STAGE_WIDTH, 240],
        [400, 256],
        [320, 290],
        [400, 480],
      ]) {
        const region = { left: 0, top: 0, width, height };
        const shape = portalShapeFor(region)!;
        const place = portalPlace(shape, region);
        const onScreen = { x: place.x + shape.hole.x, y: place.y + shape.hole.y, rx: shape.hole.rx, ry: shape.hole.ry };
        const atOwnSize = firstRaid.map((line, index) => (index % 2 === 1 ? { width: line.width / 2, height: line.height / 2 } : line));
        expect(stampsTopInHole(atOwnSize, 1, onScreen), `${width}x${height}`).not.toBeNull();
      }
    });
  });

  it('stops for nothing when nothing is worth stopping for, heading and all', () => {
    expect(
      railStamps({ pokemon: [], pack: { name: 'Raid Pack', icon: 'raid-pack' }, packIsBetter: false, items: [item('Potion', 3)], safe: [item('Pidgey', 1)] }, 200),
    ).toEqual([]);
  });

  it('shows whoever is most at stake first, by level', () => {
    const risked: AtRisk = {
      pokemon: [
        { name: 'Charmander', level: 9, species: 'charmander' },
        { name: 'Pidgeotto', level: 30, species: 'pidgeotto' },
      ],
      pack: null,
      packIsBetter: false,
      items: [],
    };
    expect(names(stakeThings(risked, 1))![0]).toBe('PIDGEOTTO');
    expect(names(stakeThings(risked, 200))).toEqual(['PIDGEOTTO']);
  });

  it('tells the house how big a bet it is', () => {
    const none: AtRisk = { pokemon: [], pack: null, packIsBetter: false, items: [] };
    const pidgey = { name: 'Pidgey', level: 3, species: 'pidgey' };
    expect(betOf(none)).toBe('nothing');
    expect(betOf({ ...none, pack: { name: 'Raid Pack', icon: 'raid-pack' }, items: [item('Potion', 3)] })).toBe('some');
    expect(betOf({ ...none, pokemon: [pidgey] })).toBe('some');
    expect(betOf({ ...none, pack: { name: 'Ranger Pack', icon: 'ranger-pack' }, packIsBetter: true })).toBe('big');
    expect(betOf({ ...none, pokemon: [pidgey, { ...pidgey, name: 'Rattata', species: 'rattata' }] })).toBe('big');
  });

  it('holds about a beat at raid two hundred, a little more for a new team, and every line gets its time', () => {
    expect(breathMs(1)).toBeLessThan(1000);
    expect(breathMs(MOST_LINES)).toBeLessThan(2000);
    expect(BREATH_LISTENS_AFTER_MS).toBeLessThan(breathMs(1));
    for (const words of [1, 3, MOST_LINES]) {
      expect(wordsUpAt(0, words).count).toBe(0);
      expect(wordsUpAt(breathMs(words) - 1, words).count).toBe(words);
      let last = 0;
      for (let ms = 0; ms < breathMs(words); ms += 10) {
        const { count, newestMs } = wordsUpAt(ms, words);
        expect(count - last).toBeLessThanOrEqual(1);
        expect(newestMs).toBeGreaterThanOrEqual(0);
        last = count;
      }
    }
  });

});
