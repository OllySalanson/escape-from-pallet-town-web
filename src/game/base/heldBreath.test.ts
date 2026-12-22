import { describe, expect, it } from 'vitest';
import {
  BREATH_LISTENS_AFTER_MS,
  JUMPS_BEFORE_SHOWN,
  JUMPS_HELD_TO_READ,
  JUMPS_SHOWN,
  MOST_LINES,
  QUIET_BREATH_MS,
  RAIL_STAMP_EDGE,
  betOf,
  breathTimes,
  fitStakeThings,
  railStampRoom,
  railStamps,
  stakeThings,
  stakeWords,
  wordsUpAt,
  type AtRisk,
  type StakeThing,
} from './heldBreath';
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
const names = (things: readonly StakeThing[]) => things.map(({ name, count }) => (count > 1 ? `${name} ×${count}` : name));

describe('the held breath', () => {
  // The best picture in the game, and a list over it about three balls somebody
  // had just been given (the judge of the first ten minutes, 22 Dec 2026).
  it("says nothing at all on a save's very first jump, and holds the quiet for a second and a half", () => {
    expect(railStamps({ ...team, safe: [item('Pidgey', 1)] }, 0)).toEqual([]);
    const quiet = breathTimes([], 0);
    expect(quiet).toEqual({ lines: [], overMs: QUIET_BREATH_MS });
    expect(quiet.overMs).toBeGreaterThanOrEqual(1000);
    expect(quiet.overMs).toBeLessThanOrEqual(2000);
    expect(BREATH_LISTENS_AFTER_MS).toBeLessThan(quiet.overMs);
    expect(wordsUpAt(quiet.overMs, quiet).count).toBe(0);
    // Any other jump with nothing to say is not held up for it.
    expect(breathTimes([], JUMPS_BEFORE_SHOWN + JUMPS_SHOWN).overMs).toBe(0);
  });

  it('shows everything at risk on the three jumps after it, whoever is most at stake first, as pictures', () => {
    expect(names(stakeThings(team))).toEqual(['CHARMELEON', 'PIDGEOTTO', 'RANGER PACK', 'POTION ×2', 'SUPER POTION ×2']);
    expect(stakeThings(team).map(({ picture }) => picture)).toEqual([
      { pokemon: 'charmeleon' },
      { pokemon: 'pidgeotto' },
      { icon: 'ranger-pack' },
      { icon: 'potion' },
      { icon: 'super-potion' },
    ]);
    for (const jumpsBefore of [1, 2, 3]) {
      expect(railStamps(team, jumpsBefore).map(({ text }) => text)).toEqual(['AT RISK', undefined]);
    }
  });

  it('from the fifth jump on says nothing and stops for nothing, whatever is going over', () => {
    for (const jumpsBefore of [4, 200]) {
      expect(railStamps({ ...team, safe: [item('Pidgey', 1)] }, jumpsBefore)).toEqual([]);
    }
  });

  it("says so when there is nothing to lose, only on a save's first jumps", () => {
    const nothing: AtRisk = { pokemon: [], pack: null, packIsBetter: false, items: [] };
    expect(railStamps(nothing, 1)).toEqual([{ kind: 'risk', text: 'NOTHING TO LOSE' }]);
    expect(railStamps(nothing, 200)).toEqual([]);
  });

  /**
   * The captain, playing new on 1 Dec 2026, could not read the words at the
   * rail; the breath stamped RAID PACK and SAFE: CHARMANDER (YOUR PARTNER) right
   * after the question showed the same things as pictures.
   */
  it("is AT RISK over a row of pictures and SAFE over another, and a new save's jump names no pack and no partner in words", () => {
    const newSave: AtRisk = {
      pokemon: [],
      pack: { name: 'Raid Pack', icon: 'raid-pack' },
      packIsBetter: false,
      items: [item('Poké Ball', 3)],
      safe: [{ name: 'CHARMANDER', picture: { pokemon: 'charmander' }, count: 1 }, item('Potion', 3)],
    };
    const stamps = railStamps(newSave, 1);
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
    expect(names(stakeThings(risked))).toEqual(['PIDGEOTTO', 'CHARMANDER']);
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

  /** The stamp's lines, so many of them, half at stake and half safe, as `railStamps` puts them up. */
  const lines = (count: number) => Array.from({ length: count }, (_each, index) => ({ kind: index < Math.ceil(count / 2) ? ('risk' as const) : ('safe' as const) }));

  it('holds about a beat at raid two hundred, a little more for a new team, and every line gets its time', () => {
    const over = (count: number) => breathTimes(lines(count), 200).overMs;
    expect(over(1)).toBeLessThan(1000);
    expect(over(MOST_LINES)).toBeLessThan(2000);
    expect(BREATH_LISTENS_AFTER_MS).toBeLessThan(over(1));
    for (const jumpsBefore of [1, 200]) {
      for (const count of [1, 3, MOST_LINES]) {
        const times = breathTimes(lines(count), jumpsBefore);
        expect(wordsUpAt(0, times).count).toBe(0);
        expect(wordsUpAt(times.overMs - 1, times).count).toBe(count);
        let last = 0;
        for (let ms = 0; ms < times.overMs; ms += 10) {
          const { count: up, newestMs } = wordsUpAt(ms, times);
          expect(up - last).toBeLessThanOrEqual(1);
          expect(newestMs).toBeGreaterThanOrEqual(0);
          last = up;
        }
      }
    }
  });

  // "It had flashed past before I could read it": all four lines were up for
  // half a second, the newcomer's first jump and every one after (22 Dec 2026, finding 12).
  it('is held long enough to read on the first two jumps that show it, what could go before what could not, and then at its own pace', () => {
    const stamps = railStamps({ ...team, pokemon: [], safe: [item('Charmander', 1)] }, 1);
    expect(stamps.map(({ kind }) => kind)).toEqual(['risk', 'risk', 'safe', 'safe']);
    for (const jumpsBefore of [1, 2]) {
      const { lines: up, overMs } = breathTimes(stamps, jumpsBefore);
      // AT RISK is up two seconds and a half, on its own for the first of them, and the lot for well over one.
      expect(overMs - up[0]).toBeGreaterThanOrEqual(2500);
      expect(up[2] - up[1]).toBeGreaterThanOrEqual(900);
      expect(overMs - up[3]).toBeGreaterThanOrEqual(1300);
      // And it is a held breath still, not a card.
      expect(overMs).toBeLessThanOrEqual(3000);
    }
    expect(JUMPS_HELD_TO_READ).toBe(2);
    expect(breathTimes(stamps, 3).overMs).toBeLessThan(1500);
  });
});
