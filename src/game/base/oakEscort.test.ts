import { describe, expect, it } from 'vitest';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { errandThingSaid, getErrand } from '../hub/errands';
import { BANK_MISSIONS } from './bankMissions';
import { CHAPTER_MISSIONS } from './firstChapter';
import { LEAD_REACH } from './scriptedWalker';
import { getBaseMapFor } from './baseMap';
import { doorAt, doorNamed } from './doors';
import { CLOUD_BANK_COUNT, cloudBankIndexAt, isUnderCloud } from './harbourCloud';
import {
  ESCORT_RUN_MS,
  ESCORT_STEP_MS,
  escortPaceMs,
  JOY_HOME,
  OAK_FREE_TO_EXPLORE,
  OAK_GOES_BACK,
  joyComeWithMe,
  joyHasHerBag,
  joyHealed,
  joySeesToIt,
  joyTakesThemForTheMachine,
  joyWelcomesYouBack,
  saidBy,
  oakAtJoysDoor,
  oakAtTheRail,
  oakComeAndSee,
  oakGoodbye,
  OAK_TO_THE_RAIL,
  oakShortTourDue,
  oakTakesYouOn,
  oakTourDue,
  thingOakHails,
  OAK_GOODBYES,
  OAK_FOUND_THE_KEY,
  OAK_TOURS,
  oakTakesYou,
  oakTakesYouToTheCenter,
  OAK_WAITS_OFF,
  leadWay,
  oakStandsAside,
  planEscort,
  straightestPath,
  waysIn,
} from './oakEscort';

const same = (a: GridPosition, b: GridPosition): boolean => a.x === b.x && a.y === b.y;
const neighbours = (a: GridPosition, b: GridPosition): boolean => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;

/** How many times a walk changes direction. */
function turns(path: readonly GridPosition[]): number {
  let count = 0;
  for (let index = 2; index < path.length; index += 1) {
    const before = { x: path[index - 1].x - path[index - 2].x, y: path[index - 1].y - path[index - 2].y };
    const after = { x: path[index].x - path[index - 1].x, y: path[index].y - path[index - 1].y };
    if (before.x !== after.x || before.y !== after.y) {
      count += 1;
    }
  }
  return count;
}

describe('how fast Oak walks the player', () => {
  it('is a walk to JOY the first time, a run on every walk after it, and the same after a reload', () => {
    expect(escortPaceMs({})).toBe(ESCORT_STEP_MS);
    expect(escortPaceMs({ cloudEarned: 1 })).toBe(ESCORT_STEP_MS);
    for (let lifted = 1; lifted <= CLOUD_BANK_COUNT; lifted += 1) {
      expect(escortPaceMs({ cloudEarned: lifted, cloudLifted: lifted })).toBe(ESCORT_RUN_MS);
    }
    expect(ESCORT_RUN_MS * 2).toBe(ESCORT_STEP_MS);
  });
});

describe('when Oak takes the player to Joy', () => {
  it('is due once a mission has come home whose piece nobody has watched wake, for the first two', () => {
    expect(OAK_TOURS).toBe(2);
    expect(oakTourDue({})).toBe(false);
    expect(oakTourDue({ cloudEarned: 1 })).toBe(true);
    expect(oakTourDue({ cloudEarned: 2, cloudLifted: 0 })).toBe(true);
    expect(oakTourDue({ cloudEarned: 1, cloudLifted: 1 })).toBe(false);
    // Home with the key: the second walk round.
    expect(oakTourDue({ cloudEarned: 2, cloudLifted: 1 })).toBe(true);
    expect(oakTourDue({ cloudEarned: 2, cloudLifted: 2 })).toBe(false);
    // From the third on, the piece wakes as the player walks out.
    expect(oakTourDue({ cloudEarned: 3, cloudLifted: 2 })).toBe(false);
  });

  it('walks them round short from the third on, until the last piece has lifted', () => {
    expect(oakShortTourDue({ cloudEarned: 2, cloudLifted: 1 })).toBe(false);
    expect(oakShortTourDue({ cloudEarned: 2, cloudLifted: 2 })).toBe(false);
    expect(oakShortTourDue({ cloudEarned: 3, cloudLifted: 2 })).toBe(true);
    expect(oakShortTourDue({ cloudEarned: 14, cloudLifted: 13 })).toBe(true);
    expect(oakShortTourDue({ cloudEarned: 14, cloudLifted: 14 })).toBe(false);
  });

  it("sets off to Joy the first time, and to the key's owner the second", () => {
    expect(oakAtTheRail({}, undefined)).toContain('JOY');
    expect(oakAtTheRail({ cloudEarned: 2, cloudLifted: 1 }, undefined)).toBe(OAK_FOUND_THE_KEY);
  });

  it('is Joy at the square: the first bank of cloud is hers, and she goes home through her own door', () => {
    const [first] = BANK_MISSIONS;
    expect(first.bank).toBe('center');
    expect(first.errand.name).toBe('Joy');
    // The door she goes home through is the one to the room she gives from.
    expect(doorNamed(JOY_HOME)?.screen).toBe(first.errand.giver);
  });
});

describe('the walk to Joy, on the harbour as it stands after the first raid', () => {
  const map = getBaseMapFor({ workshopUpgrades: [] });
  const [square] = BANK_MISSIONS;
  const arena = doorNamed('raid-arena')!;
  const outside = arena.returnTo;
  const blocked = (tile: GridPosition): boolean =>
    (map.collision[tile.y]?.[tile.x] ?? true) || isUnderCloud(tile, 0) || doorAt(tile) !== undefined || same(tile, square.shore) || same(tile, outside);
  const tall = (tile: GridPosition): boolean =>
    (map.layers.canopy.tiles[tile.y]?.[tile.x] ?? -1) >= 0 || (map.layers.brimDepth[tile.y]?.[tile.x] ?? 0) > 0;
  const oakFrom = { x: outside.x, y: outside.y + 1 };
  const plan = planEscort(outside, oakFrom, square.shore, square.facing, blocked, tall);

  it('has a way down the avenue to her', () => {
    expect(plan).not.toBeNull();
  });

  it('walks both of them a tile at a time over open ground, never onto the same tile', () => {
    const { oak, player } = plan!;
    expect(oak[0]).toEqual(oakFrom);
    for (const [walk, from] of [
      [oak.slice(1), oak[0]],
      [player, outside],
    ] as const) {
      [from, ...walk].slice(1).forEach((tile, index) => {
        expect(neighbours([from, ...walk][index], tile), JSON.stringify(tile)).toBe(true);
        expect(blocked(tile), JSON.stringify(tile)).toBe(false);
      });
    }
    // Beside him, a pace behind: no tile of his walk is one of theirs.
    expect(player.some((tile) => oak.some((step) => same(step, tile)))).toBe(false);
  });

  it('stands them in a line before her on her open side: the player, their partner at their heel, and Oak', () => {
    const { oak, player, front, beside, aside } = plan!;
    expect(neighbours(front, square.shore)).toBe(true);
    expect(cloudBankIndexAt(front)).toBeNull();
    // She looks out over the square; they come to her from behind, down the avenue.
    expect(front).toEqual({ x: square.shore.x, y: square.shore.y - 1 });
    expect(player[player.length - 1]).toEqual(front);
    expect(player[player.length - 2]).toEqual(beside);
    expect(oak[oak.length - 1]).toEqual(aside);
    expect([beside.y, aside.y]).toEqual([front.y, front.y]);
    expect(beside.x - front.x).toBe(aside.x - beside.x);
    expect(Math.abs(beside.x - front.x)).toBe(1);
  });

  it('stops nobody where a fire bowl or a crown would hide them', () => {
    const { front, beside, aside } = plan!;
    for (const tile of [front, beside, aside]) {
      expect(tall(tile), JSON.stringify(tile)).toBe(false);
    }
    // The fire bowl beside her hides the tile behind it, so the line runs the other way.
    expect(tall({ x: square.shore.x - 1, y: square.shore.y - 1 })).toBe(true);
  });

  it('has Oak walk straight down the carpet, and the player turn no more than they must', () => {
    expect(turns(plan!.oak)).toBe(0);
    expect(turns([outside, ...plan!.player])).toBeLessThanOrEqual(2);
  });

  it('finds no way when somebody stands on every tile before her', () => {
    const crowded = (tile: GridPosition): boolean =>
      blocked(tile) || Math.abs(tile.x - square.shore.x) + Math.abs(tile.y - square.shore.y) === 1;
    expect(planEscort(outside, oakFrom, square.shore, square.facing, crowded, tall)).toBeNull();
  });
});

describe("when Oak walks the player to Joy's door", () => {
  it("names the partner at the rail and at her door, in Oak's own words", () => {
    expect(oakTakesYouToTheCenter('SQUIRTLE')).toBe('OAK: "SQUIRTLE needs JOY first. I\'ll walk you!"');
    expect(oakAtJoysDoor('SQUIRTLE')).toBe('OAK: "In you go. JOY will see to SQUIRTLE!"');
  });
});

describe("the walk to Joy's door, from THE RAID ARENA, on the harbour after the square has lifted", () => {
  const map = getBaseMapFor({ workshopUpgrades: [] });
  const arena = doorNamed('raid-arena')!;
  const center = doorNamed(JOY_HOME)!;
  const outside = arena.returnTo;
  const doorway = center.tiles[Math.floor(center.tiles.length / 2)];
  const blocked = (tile: GridPosition): boolean =>
    (map.collision[tile.y]?.[tile.x] ?? true) || isUnderCloud(tile, 1) || doorAt(tile) !== undefined || same(tile, outside);
  const tall = (tile: GridPosition): boolean =>
    (map.layers.canopy.tiles[tile.y]?.[tile.x] ?? -1) >= 0 || (map.layers.brimDepth[tile.y]?.[tile.x] ?? 0) > 0;
  const oakFrom = { x: outside.x, y: outside.y + 1 };
  const plan = planEscort(outside, oakFrom, doorway, 'up', blocked, tall);

  it('is out of the cloud once the square has lifted', () => {
    expect(center.tiles.some((tile) => isUnderCloud(tile, 1))).toBe(false);
  });

  it('ends with the player on the tile below her door, Oak beside them, nobody hidden', () => {
    expect(plan).not.toBeNull();
    const { oak, player, front, beside, aside } = plan!;
    expect(front).toEqual({ x: doorway.x, y: doorway.y + 1 });
    expect(player[player.length - 1]).toEqual(front);
    expect(oak[oak.length - 1]).toEqual(aside);
    for (const tile of [front, beside, aside]) {
      expect(tall(tile), JSON.stringify(tile)).toBe(false);
    }
    expect(player.some((tile) => oak.some((step) => same(step, tile)))).toBe(false);
  });
});

describe('the straightest walk between two tiles', () => {
  const open = (tile: GridPosition): boolean => tile.x < 0 || tile.y < 0 || tile.x > 9 || tile.y > 9;

  it('goes straight on for as long as it can: one turn, not a staircase', () => {
    const path = straightestPath({ x: 0, y: 0 }, 'down', { x: 5, y: 5 }, open)!;
    expect(path).toHaveLength(11);
    expect(turns(path)).toBe(1);
    expect(path[1]).toEqual({ x: 0, y: 1 });
  });

  it('starts the way it is facing, when that way is as short', () => {
    const path = straightestPath({ x: 0, y: 0 }, 'right', { x: 5, y: 5 }, open)!;
    expect(path[1]).toEqual({ x: 1, y: 0 });
    expect(turns(path)).toBe(1);
  });

  it('goes round a wall, and says when there is no way at all', () => {
    const wall = (tile: GridPosition): boolean => open(tile) || (tile.x === 3 && tile.y < 9);
    const round = straightestPath({ x: 0, y: 0 }, 'right', { x: 6, y: 0 }, wall)!;
    expect(round.every((tile) => !wall(tile))).toBe(true);
    expect(round[round.length - 1]).toEqual({ x: 6, y: 0 });
    const shut = (tile: GridPosition): boolean => open(tile) || tile.x === 3;
    expect(straightestPath({ x: 0, y: 0 }, 'right', { x: 6, y: 0 }, shut)).toBeNull();
  });
});

describe('what is said on the way', () => {
  it('names who needs JOY, and never a partner at full health', () => {
    expect(oakTakesYou('PIDGEY')).toBe(`OAK: "Let's get PIDGEY to JOY!"`);
    expect(oakTakesYou(undefined)).toBe(`OAK: "JOY's waiting. Come on!"`);
  });

  // FireRed's longest nickname.
  const longest = 'MMMMMMMMMM';

  it('fits every line in one box of two rows, with the longest name a partner can have', () => {
    for (const line of [
      oakTakesYou(longest),
      oakTakesYou(undefined),
      joyHasHerBag(),
      joyComeWithMe(),
      joyWelcomesYouBack(),
      joySeesToIt(longest, false),
      joyTakesThemForTheMachine(longest),
      joyHealed(false),
      joyHealed(true),
      // Her last word at the counter, with her name on it: the LEFTOVERS put on the partner.
      ...BANK_MISSIONS.filter(({ bank }) => bank === 'center').map(({ errand }) => saidBy('JOY', errand.reward.putOnThePartner!(longest))),
      OAK_GOES_BACK,
      OAK_FOUND_THE_KEY,
      ...OAK_GOODBYES,
      ...oakGoodbye({ cloudEarned: 4, cloudLifted: 4 }, true).lines,
      ...BANK_MISSIONS.map(({ errand }) => oakComeAndSee(errand)),
      ...BANK_MISSIONS.map(({ errand }) => oakTakesYouOn(errand)),
    ]) {
      expect(line.length, line).toBeLessThanOrEqual(72);
    }
  });

  it('hails a mission\'s thing in capitals, with any "the" or "my" before it a word of the sentence', () => {
    expect(oakComeAndSee(getErrand('coin-case')!)).toBe('OAK: "You\'ve got the COIN CASE! Come on, this way!"');
    // His own parcel is his, not a label read off the box (6 Dec 2026).
    expect(oakComeAndSee(getErrand('oaks-parcel')!)).toBe('OAK: "You\'ve got my PARCEL! Come on, this way!"');
    expect(oakComeAndSee(getErrand('tackle-box')!)).toBe('OAK: "You\'ve got the ANGLER\'S TACKLE BOX! Come on, this way!"');
    expect(thingOakHails(errandThingSaid(getErrand('library-book')!))).toBe("the READER'S LIBRARY BOOK");
    expect(thingOakHails("BROCK'S CRATE")).toBe("BROCK'S CRATE");
  });

  it('takes them on to a keeper by what they are called, or by their own name', () => {
    expect(oakTakesYouOn({ name: 'the Policeman', called: 'Policeman' })).toBe('OAK: "The POLICEMAN wants a word. This way!"');
    expect(oakTakesYouOn({ name: 'Brock' })).toBe('OAK: "BROCK wants a word. This way!"');
    // The boutique's mission is its SHOPKEEPER's, never the shop's own.
    expect(oakTakesYouOn({ name: 'the Boutique', called: 'Shopkeeper' })).toBe('OAK: "The SHOPKEEPER wants a word. This way!"');
  });

  /**
   * Every walk from the third said "X wants a word. This way!", eleven times
   * over, a few steps after "Come on, this way!" at the rail (the
   * later-missions hunt, 7 Dec 2026): from there on Oak has his own word for
   * each keeper, in a short box, and none of them is the rail's again.
   */
  it('has his own word for each keeper a short walk takes them on to', () => {
    const onward = BANK_MISSIONS.slice(OAK_TOURS + 1).map(({ errand }) => oakTakesYouOn(errand));
    expect(onward.length).toBeGreaterThan(0);
    expect(new Set(onward).size).toBe(onward.length);
    for (const line of onward) {
      expect(line, line).not.toMatch(/This way!"$/);
      expect(line.replace(/^OAK: /, '').split(/\s+/).length, line).toBeLessThanOrEqual(8);
    }
    expect(oakTakesYouOn(getErrand('brocks-crate')!)).toBe('OAK: "BROCK asking for help? That\'s a first!"');
    // The POLICEMAN, after JOY's walk, is the first-hour's, as it was.
    expect(oakTakesYouOn(BANK_MISSIONS[1].errand)).toBe('OAK: "The POLICEMAN wants a word. This way!"');
  });

  it('says who is talking while two are, as BLUE is told from Oak at the rail', () => {
    expect(joyHasHerBag()).toBe('JOY: "Oh, thank you - my MEDICINE BAG!"');
    expect(joyComeWithMe()).toBe('JOY: "Come with me!"');
    expect(joyWelcomesYouBack()).toBe('JOY: "Oh, welcome back!"');
    expect(joyTakesThemForTheMachine('PIDGEY')).toBe(`JOY: "I'll take PIDGEY for a moment."`);
    expect(joySeesToIt('CHARMANDER', true)).toBe('JOY: "Leave CHARMANDER with me!"');
    expect(joyHealed(true)).toBe('JOY: "We\'ve restored your Pokémon to full health."');
    // Alone with the player - or behind her own counter - Joy is the only one talking.
    expect(joyHealed(false)).toBe("We've restored your Pokémon to full health.");
  });
});

/**
 * The later-missions hunt, 6 Dec 2026: the board deals no THREE POSTS until
 * Oak has spoken of it, and he spoke of it only at his cork board, so a player
 * who never walked into his lab was never dealt one.
 */
describe('what Oak says as he leaves a walk', () => {
  const home = (lifted: number, firstWordsHeard: readonly string[] = ['lab']) => ({ cloudEarned: lifted, cloudLifted: lifted, firstWordsHeard });

  it('goes up to the rail while his lab is still in the cloud', () => {
    expect(oakGoodbye(home(1), false)).toEqual({ lines: [OAK_GOES_BACK] });
    // JOY's bag still the thing to find, nobody has heard of the POLICEMAN's MEOWTH.
    expect(oakGoodbye({}, false)).toEqual({ lines: [OAK_TO_THE_RAIL] });
  });

  // "Is that instead of the tools, or as well? What posts?" (a non-gamer's playtest, 22 Dec 2026).
  it("says nothing of his board while BROCK'S CRATE is the job just given", () => {
    expect(oakGoodbye(home(3, ['lab', 'freeToExplore']), true)).toEqual({ lines: [OAK_GOODBYES[0]] });
  });

  // Said a mission sooner, it sent Olly into the pit past OAK with his parcel still to ask for (22 Dec 2026).
  it('says once that they are free to explore, as the first chapter ends and not before', () => {
    expect(oakGoodbye(home(CHAPTER_MISSIONS), true)).toEqual({ lines: [OAK_FREE_TO_EXPLORE], hears: 'freeToExplore' });
    for (const lifted of Array.from({ length: CLOUD_BANK_COUNT + 1 }, (_, index) => index).filter((each) => each !== CHAPTER_MISSIONS)) {
      expect(oakGoodbye(home(lifted), lifted > CHAPTER_MISSIONS).lines).not.toContain(OAK_FREE_TO_EXPLORE);
    }
  });

  // "Fishing box, or signposts, or the lab?" (a new player on a phone, 22 Dec 2026).
  it("says once, in one line, that there is a job on his board too, with BROCK'S CRATE home", () => {
    expect(oakGoodbye(home(4), true)).toEqual({
      lines: ['OAK: "There\'s a job on my board too, whenever you like."'],
      hears: 'oaksBoard',
    });
    expect(oakGoodbye(home(5, ['lab', 'oaksBoard']), true)).toEqual({ lines: [OAK_GOODBYES[2]] });
    // Told what his signposts are at the board before then, there is nothing to point at.
    expect(oakGoodbye(home(4, ['stakes']), true)).toEqual({ lines: [OAK_GOODBYES[1]] });
  });

  // "He said back to the lab. Why am I here?" (the same player).
  it('goes home himself and sends nobody', () => {
    for (const line of OAK_GOODBYES) {
      expect(line).toMatch(/^OAK: "I'm off/);
    }
  });

  // The one goodbye ended ten walks (a veteran, 22 Dec 2026).
  it('never says the same goodbye two missions running, and has four', () => {
    const said = Array.from({ length: CLOUD_BANK_COUNT - 2 }, (_, index) => oakGoodbye(home(index + 3, ['oaksBoard', 'freeToExplore']), true).lines[0]);
    expect(said.every((line, index) => line !== said[index - 1])).toBe(true);
    expect(new Set(said)).toEqual(new Set(OAK_GOODBYES));
    expect(OAK_GOODBYES).toHaveLength(4);
  });
});

describe('the short walk, from the third mission on, on the harbour as each piece stands', () => {
  const map = getBaseMapFor({ workshopUpgrades: [] });
  const outside = doorNamed('raid-arena')!.returnTo;
  const tall = (tile: GridPosition): boolean =>
    (map.layers.canopy.tiles[tile.y]?.[tile.x] ?? -1) >= 0 || (map.layers.brimDepth[tile.y]?.[tile.x] ?? 0) > 0;
  const blockedAt = (lifted: number, ...standing: GridPosition[]) => (tile: GridPosition): boolean =>
    (map.collision[tile.y]?.[tile.x] ?? true) || isUnderCloud(tile, lifted) || doorAt(tile) !== undefined || standing.some((at) => same(tile, at));

  it.each(BANK_MISSIONS.slice(OAK_TOURS).map((mission, index) => [mission.bank, mission, index + OAK_TOURS] as const))(
    'goes from THE RAID ARENA to whoever wants %s, and on to the next',
    (_bank, mission, index) => {
      // Out of the arena to the keeper, the piece still under cloud.
      const there = planEscort(outside, { x: outside.x, y: outside.y + 1 }, mission.shore, mission.facing, blockedAt(index, mission.shore, outside), tall);
      expect(there, `to ${mission.bank}`).not.toBeNull();
      const next = BANK_MISSIONS[index + 1];
      if (!next || !there) return;
      // The piece awake, from where they stood before its keeper to the next one's shore.
      const { front, aside } = there;
      const on = planEscort(front, aside, next.shore, next.facing, blockedAt(index + 1, next.shore, front), tall);
      expect(on, `on to ${next.bank}`).not.toBeNull();
    },
  );
});

// The missions 8-14 phone run, 10 Dec 2026: on five of the last six hand-overs
// the line ran out along the row the player walked in on, and Oak, nearer, got
// to his place first and stood in their lane, 1 to 3 tiles short of the arrow.
describe('Oak is never in the lane the player walks in on', () => {
  const map = getBaseMapFor({ workshopUpgrades: [] });
  const outside = doorNamed('raid-arena')!.returnTo;
  const tall = (tile: GridPosition): boolean =>
    (map.layers.canopy.tiles[tile.y]?.[tile.x] ?? -1) >= 0 || (map.layers.brimDepth[tile.y]?.[tile.x] ?? 0) > 0;
  const blockedAt = (lifted: number, ...standing: GridPosition[]) => (tile: GridPosition): boolean =>
    (map.collision[tile.y]?.[tile.x] ?? true) || isUnderCloud(tile, lifted) || doorAt(tile) !== undefined || standing.some((at) => same(tile, at));
  const key = (tile: GridPosition): string => `${tile.x},${tile.y}`;

  /**
   * Where Oak stands while they walk in, and that the player's straightest walk
   * in, from where they stand the way they face, goes as it would with him
   * nowhere; and whether he is off every straight way in, as near tiles allow.
   */
  const walkIn = (player: GridPosition, oakFrom: GridPosition, facing: Direction, mission: (typeof BANK_MISSIONS)[number], lifted: number) => {
    const blocked = blockedAt(lifted, mission.shore);
    const plan = planEscort(player, oakFrom, mission.shore, mission.facing, (tile) => blocked(tile) || same(tile, player), tall);
    expect(plan, `to ${mission.bank}`).not.toBeNull();
    const aside = oakStandsAside(plan!, player, blocked, tall, facing);
    const waits = aside?.wait ?? plan!.aside;
    // His walk there ends where he waits, and his step in ends in his place, round the player and the partner's.
    if (aside) {
      expect(aside.oak.at(-1)).toEqual(aside.wait);
      expect(aside.stepIn[0]).toEqual(aside.wait);
      expect(aside.stepIn.at(-1)).toEqual(plan!.aside);
      expect(aside.stepIn.length - 1).toBeLessThanOrEqual(OAK_WAITS_OFF);
      expect(aside.stepIn.some((tile) => same(tile, plan!.front) || same(tile, plan!.beside))).toBe(false);
    }
    const without = straightestPath(player, facing, plan!.front, blocked)!;
    expect(without.some((tile) => same(tile, waits)), `Oak waits at ${key(waits)} on the walk in to ${mission.bank} at ${key(plan!.front)}`).toBe(false);
    const round = straightestPath(player, facing, plan!.front, (tile) => blocked(tile) || same(tile, waits))!;
    expect(round.length, `to ${mission.bank}`).toBe(without.length);
    expect(turns(round), `to ${mission.bank}`).toBe(turns(without));
    // Leading them: out in front onto their walk, round them, along it ahead of them, and off it to where he waits.
    const lead = leadWay(player, facing, plan!.front, oakFrom, waits, blocked, (tile) => same(tile, plan!.front) || same(tile, plan!.beside));
    if (lead) {
      const route = [...lead.toTheFront, ...lead.on.slice(1)];
      expect(route[0]).toEqual(oakFrom);
      route.slice(1).forEach((tile, index) => expect(neighbours(route[index], tile), `Oak's lead to ${mission.bank}`).toBe(true));
      expect(lead.toTheFront.at(-1)).toEqual(without[2]);
      expect(lead.toTheFront.some((tile) => same(tile, player) || without.slice(3).some((step) => same(step, tile)))).toBe(false);
      expect(lead.on.slice(0, 2)).toEqual(without.slice(2, 4));
      expect(lead.on.at(-1)).toEqual(waits);
      expect(lead.on.some((tile) => same(tile, plan!.front) || same(tile, without.at(-2)!))).toBe(false);
    }
    return { plan: plan!, lead, offEveryStraightWay: !waysIn(player, plan!.front, blocked, { straight: true }).has(key(waits)) };
  };

  it.each(BANK_MISSIONS.map((mission, index) => [mission.bank, mission, index] as const))(
    'out of THE RAID ARENA to whoever wants %s, and on to the next',
    (_bank, mission, index) => {
      const there = walkIn(outside, { x: outside.x, y: outside.y + 1 }, 'down', mission, index);
      // Out of THE RAID ARENA, every walk is long enough for him to lead, and he does.
      expect(there.lead, `Oak leads to ${mission.bank}`).not.toBeNull();
      const next = BANK_MISSIONS[index + 1];
      if (next) {
        walkIn(there.plan.front, there.plan.aside, mission.facing, next, index + 1);
      }
    },
  );

  // Missions 11 to 14 on the phone: the pier, THE BATTLE ARENA, THE GAME CORNER and THE PROMENADE.
  it.each(['long-pier', 'battle-arena', 'game-corner', 'promenade'])('off every straight way in to whoever wants %s, out of THE RAID ARENA and on from the last', (bank) => {
    const index = BANK_MISSIONS.findIndex((mission) => mission.bank === bank);
    const mission = BANK_MISSIONS[index];
    expect(walkIn(outside, { x: outside.x, y: outside.y + 1 }, 'down', mission, index).offEveryStraightWay).toBe(true);
    const last = BANK_MISSIONS[index - 1];
    const before = walkIn(outside, { x: outside.x, y: outside.y + 1 }, 'down', last, index - 1).plan;
    expect(walkIn(before.front, before.aside, last.facing, mission, index).offEveryStraightWay).toBe(true);
  });

  it('waits a step off the row they walk in on, before a keeper faced from the side down a lane', () => {
    // A lane two tiles wide running right to the keeper, faced from her left:
    // the line runs back down the lane, along the row the player walks in on.
    const ground = ['#########', '.......K#', '........#', '#########'];
    const keeper = { x: 7, y: 1 };
    const blocked = (tile: GridPosition): boolean => (ground[tile.y]?.[tile.x] ?? '#') !== '.';
    const player = { x: 0, y: 1 };
    const plan = planEscort(player, { x: 0, y: 2 }, keeper, 'right', (tile) => blocked(tile) || same(tile, player))!;
    expect(plan.front).toEqual({ x: 6, y: 1 });
    expect(waysIn(player, plan.front, blocked, { straight: true }).has(key(plan.aside))).toBe(true);
    const aside = oakStandsAside(plan, player, blocked)!;
    expect(aside).not.toBeNull();
    expect(waysIn(player, plan.front, blocked).has(key(aside.wait))).toBe(false);
    expect(aside.stepIn.at(-1)).toEqual(plan.aside);
  });

  it('goes straight to his place when it is off their way', () => {
    const ground = ['.....', '.....', '.....', '..K..'];
    const keeper = { x: 2, y: 3 };
    const blocked = (tile: GridPosition): boolean => (ground[tile.y]?.[tile.x] ?? '#') !== '.';
    const player = { x: 2, y: 0 };
    const plan = planEscort(player, { x: 3, y: 0 }, keeper, 'down', (tile) => blocked(tile) || same(tile, player))!;
    expect(waysIn(player, plan.front, blocked, { straight: true }).has(key(plan.aside))).toBe(false);
    expect(oakStandsAside(plan, player, blocked)).toBeNull();
  });
});

/**
 * The captain's homecoming, 10 Dec 2026: "Oak should lead you to the
 * policeman", a step ahead of them as firstmate picked. Beside them at their
 * own pace he was level with them or behind them on most of the way (the
 * first-session critic's tenth round): he steps out in front of them first.
 */
describe("Oak's way when he leads them", () => {
  const open = (width: number, height: number) => (tile: GridPosition): boolean => tile.x < 0 || tile.y < 0 || tile.x >= width || tile.y >= height;

  it('steps out in front of them onto their walk, round them, while they stand: never further than LEAD_REACH from them', () => {
    const player = { x: 5, y: 0 };
    const lead = leadWay(player, 'down', { x: 5, y: 9 }, { x: 6, y: 0 }, { x: 7, y: 9 }, open(11, 12))!;
    expect(lead.toTheFront).toEqual([{ x: 6, y: 0 }, { x: 6, y: 1 }, { x: 5, y: 1 }, { x: 5, y: 2 }]);
    for (const tile of lead.toTheFront) {
      expect(Math.abs(tile.x - player.x) + Math.abs(tile.y - player.y)).toBeLessThanOrEqual(LEAD_REACH);
    }
  });

  it('walks their walk ahead of them, and off it to where he stands from the tile of it nearest there, never onto the spot or the tile before it', () => {
    const lead = leadWay({ x: 5, y: 0 }, 'down', { x: 5, y: 9 }, { x: 6, y: 0 }, { x: 7, y: 9 }, open(11, 12))!;
    expect(lead.on.slice(0, 6)).toEqual([2, 3, 4, 5, 6, 7].map((y) => ({ x: 5, y })));
    expect(lead.on.at(-1)).toEqual({ x: 7, y: 9 });
    expect(lead.on.some((tile) => tile.x === 5 && tile.y >= 8)).toBe(false);
    lead.on.slice(1).forEach((tile, index) => expect(neighbours(lead.on[index], tile)).toBe(true));
  });

  it('before a keeper faced from the side, leads them down the lane and steps off it before their place in the line', () => {
    const ground = ['############', '..........K#', '...........#', '############'];
    const blocked = (tile: GridPosition): boolean => (ground[tile.y]?.[tile.x] ?? '#') !== '.';
    const player = { x: 0, y: 1 };
    const plan = planEscort(player, { x: 0, y: 2 }, { x: 10, y: 1 }, 'right', (tile) => blocked(tile) || same(tile, player))!;
    const aside = oakStandsAside(plan, player, blocked, () => false, 'right')!;
    const lead = leadWay(player, 'right', plan.front, { x: 0, y: 2 }, aside.wait, blocked, (tile) => same(tile, plan.front) || same(tile, plan.beside))!;
    expect(lead.toTheFront.at(-1)).toEqual({ x: 2, y: 1 });
    expect(lead.on[0]).toEqual({ x: 2, y: 1 });
    expect(lead.on.at(-1)).toEqual(aside.wait);
    expect(lead.on.some((tile) => same(tile, plan.front) || same(tile, plan.beside))).toBe(false);
  });

  it('is nothing where their walk is too short to lead along', () => {
    expect(leadWay({ x: 5, y: 0 }, 'down', { x: 5, y: 3 }, { x: 6, y: 0 }, { x: 7, y: 3 }, open(11, 12))).toBeNull();
  });
});

describe('every tile on a shortest way in', () => {
  it('is every tile some shortest walk crosses, and no other', () => {
    const open = (tile: GridPosition): boolean => tile.x >= 0 && tile.y >= 0 && tile.x < 3 && tile.y < 3;
    const ways = waysIn({ x: 0, y: 0 }, { x: 2, y: 0 }, (tile) => !open(tile));
    expect([...ways].sort()).toEqual(['0,0', '1,0', '2,0']);
    const square = waysIn({ x: 0, y: 0 }, { x: 1, y: 1 }, (tile) => !open(tile));
    expect([...square].sort()).toEqual(['0,0', '0,1', '1,0', '1,1']);
  });

  it('is empty when there is no way', () => {
    expect(waysIn({ x: 0, y: 0 }, { x: 5, y: 0 }, (tile) => tile.x === 2).size).toBe(0);
  });

  it('walked straight, is the ways in as few runs as there are: the two corners of a square, not its middle', () => {
    const open = (tile: GridPosition): boolean => tile.x >= 0 && tile.y >= 0 && tile.x < 4 && tile.y < 4;
    const ways = waysIn({ x: 0, y: 0 }, { x: 3, y: 3 }, (tile) => !open(tile), { straight: true });
    expect([...ways].sort()).toEqual(['0,0', '0,1', '0,2', '0,3', '1,0', '1,3', '2,0', '2,3', '3,0', '3,1', '3,2', '3,3']);
    expect(waysIn({ x: 0, y: 0 }, { x: 3, y: 3 }, (tile) => !open(tile)).size).toBe(16);
  });
});

// Missions first-hour playtest, 6 Dec 2026: before the POLICEMAN, faced from
// his side, the line ran up the screen and SQUIRTLE stood on the player's head.
describe('the line before a keeper never stands the partner over the player', () => {
  const map = getBaseMapFor({ workshopUpgrades: [] });
  const outside = doorNamed('raid-arena')!.returnTo;
  const tall = (tile: GridPosition): boolean =>
    (map.layers.canopy.tiles[tile.y]?.[tile.x] ?? -1) >= 0 || (map.layers.brimDepth[tile.y]?.[tile.x] ?? 0) > 0;
  const blockedAt = (lifted: number, ...standing: GridPosition[]) => (tile: GridPosition): boolean =>
    (map.collision[tile.y]?.[tile.x] ?? true) || isUnderCloud(tile, lifted) || doorAt(tile) !== undefined || standing.some((at) => same(tile, at));
  const onTheHead = (plan: { readonly front: GridPosition; readonly beside: GridPosition }): boolean =>
    plan.beside.x === plan.front.x && Math.abs(plan.beside.y - plan.front.y) === 1;

  it('from Joy on to the POLICEMAN, as mission 2 is given', () => {
    const [joy, policeman] = BANK_MISSIONS;
    const toJoy = planEscort(outside, { x: outside.x, y: outside.y + 1 }, joy.shore, joy.facing, blockedAt(0, joy.shore, outside), tall)!;
    const on = planEscort(toJoy.front, toJoy.aside, policeman.shore, policeman.facing, blockedAt(1, policeman.shore, toJoy.front), tall);
    expect(on).not.toBeNull();
    expect(onTheHead(on!), JSON.stringify(on)).toBe(false);
  });

  it.each(BANK_MISSIONS.map((mission, index) => [mission.bank, mission, index] as const))('from THE RAID ARENA to whoever wants %s', (_bank, mission, index) => {
    const plan = planEscort(outside, { x: outside.x, y: outside.y + 1 }, mission.shore, mission.facing, blockedAt(index, mission.shore, outside), tall);
    expect(plan === null || !onTheHead(plan), JSON.stringify(plan)).toBe(true);
  });
});

describe("the walk on to Joy's door, from whoever wants the next thing, with the partner home fainted", () => {
  const map = getBaseMapFor({ workshopUpgrades: [] });
  const outside = doorNamed('raid-arena')!.returnTo;
  const center = doorNamed(JOY_HOME)!;
  const doorway = center.tiles[Math.floor(center.tiles.length / 2)];
  const tall = (tile: GridPosition): boolean =>
    (map.layers.canopy.tiles[tile.y]?.[tile.x] ?? -1) >= 0 || (map.layers.brimDepth[tile.y]?.[tile.x] ?? 0) > 0;
  const blockedAt = (lifted: number, ...standing: GridPosition[]) => (tile: GridPosition): boolean =>
    (map.collision[tile.y]?.[tile.x] ?? true) || isUnderCloud(tile, lifted) || doorAt(tile) !== undefined || standing.some((at) => same(tile, at));

  // The newcomer bug hunt of 5 Dec 2026: home from mission 5 with CHARMANDER
  // fainted, Oak walked on to BILL and back to the rail, and mission 6 went
  // over with only the Pidgey.
  it.each(BANK_MISSIONS.slice(OAK_TOURS, -1).map((mission, index) => [mission.bank, index + OAK_TOURS] as const))(
    'goes from the keeper after %s to the tile below her door',
    (_bank, index) => {
      const mission = BANK_MISSIONS[index];
      const next = BANK_MISSIONS[index + 1];
      const there = planEscort(outside, { x: outside.x, y: outside.y + 1 }, mission.shore, mission.facing, blockedAt(index, mission.shore, outside), tall)!;
      const on = planEscort(there.front, there.aside, next.shore, next.facing, blockedAt(index + 1, next.shore, there.front), tall)!;
      const toJoy = planEscort(on.front, on.aside, doorway, 'up', blockedAt(index + 1, next.shore, on.front), tall);
      expect(toJoy, `from ${next.bank}`).not.toBeNull();
      expect(toJoy!.front).toEqual({ x: doorway.x, y: doorway.y + 1 });
    },
  );
});

describe('the walk to a keeper at the end of a path one tile wide', () => {
  // Bill's quay as the harbour stands with the cottage's yard about it: the
  // only way to him is a chain of single tiles, round a corner.
  const ground = ['.....', '.....', '##.##', '##.##', '##..K', '#####'];
  const keeper = { x: 4, y: 4 };
  const start = { x: 0, y: 0 };
  const blocked = (tile: GridPosition): boolean => ground[tile.y]?.[tile.x] !== '.' || same(tile, keeper) || same(tile, start);

  it('stands the partner behind the player along it, and Oak off it, clear of the way in', () => {
    const plan = planEscort(start, { x: 1, y: 0 }, keeper, 'up', blocked);
    expect(plan).not.toBeNull();
    const { front, beside, aside, player } = plan!;
    expect(front).toEqual({ x: 3, y: 4 });
    expect(beside).toEqual({ x: 2, y: 4 });
    // Oak waits in the yard, as near as leaves the chain clear: no nearer tile is off it.
    expect(aside.y).toBeLessThanOrEqual(1);
    expect(Math.abs(aside.x - beside.x) + Math.abs(aside.y - beside.y)).toBe(4);
    expect([front, beside].some((tile) => same(tile, aside))).toBe(false);
    expect(player.some((tile) => same(tile, aside))).toBe(false);
  });
});
