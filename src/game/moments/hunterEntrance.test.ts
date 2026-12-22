import { describe, expect, it } from 'vitest';
import { SOUND_EFFECTS, soundEffectLength } from '../audio/soundEffects';
import { HUNTER_SIGNS } from '../world/hunterSigns';
import { hunterRival } from '../world/hunters';
import { CAMERA_MOMENTS } from './cameraMoments';
import { EYES_SHUT, eyesAlone } from './agathaEyes';
import { layScan, scanLeft } from './blueScan';
import { splitGround, splitLeft } from './brunoCracks';
import { GETS_THERE_MS, SETS_OFF_MS, type LeftBehind } from './entrance';
import { HUNTER_ENTRANCES, type OwnEntrance } from './hunterEntrance';
import { BEAT_MS, FLIES, SPAN, lanceEntrance, poseAt, wingAt } from './lanceWings';
import { LookPainter, lookMs, type LookKit, type Standing } from './hunterEyes';
import { HUNTER_PLATES } from './hunterPlate';
import type { Inked } from './inks';
import { standLandUp, type LandSource } from './landStanding';
import { crystalsUp, iceLeft, iceOnGround, layIce } from './loreleiIce';

const SCREENS = [{ width: 400, height: 240 }, { width: 360, height: 464 }];
const SIZE = 56;
const layer = (value: number) => ({ tiles: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => value)), flips: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => false)) }) as never;
const LAND = standLandUp(
  {
    outdoors: { x: 0, y: 0, width: SIZE, height: SIZE }, layers: { ground: layer(1), overlay: layer(-1), detail: layer(-1) },
    terrain: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => 'grass')), planted: [], underTheWood: 0xff204020,
  } as unknown as LandSource,
  0, 0, SIZE, SIZE, () => new Uint32Array(256).fill(0xff80c080),
);
const figure = (ink: number, width = 16, height = 24): Inked => ({ width, height, inks: new Uint32Array(width * height).fill(ink) });
const YOU = 0xff0000ff;
const HUNTER = 0xffff0000;
const FACE = 0xff00ffff;
const standing = (x: number, y: number, ink: number): Standing => ({ foot: { x, y }, facing: 'up', from: () => figure(ink) });
const MIDDLE = { x: 440, y: 440 };
const THEM = { x: 328, y: 448 };
const ME = { x: 440, y: 448 };
const whose = Object.keys(HUNTER_ENTRANCES) as OwnEntrance[];

const look = (screen: { width: number; height: number }, who: OwnEntrance | null) => {
  const plate = who && HUNTER_PLATES[who];
  const entrance = plate ? HUNTER_ENTRANCES[who]({ screen, light: 'day', name: hunterRival(who).name, face: figure(FACE, plate.face.width, plate.face.height), plate, hunter: THEM, you: ME, open: () => true }) : null;
  const kit: LookKit = { screen, whole: true, land: LAND, sky: 'day', hunter: standing(THEM.x, THEM.y, HUNTER), you: standing(ME.x, ME.y, YOU), partner: null, others: [], entrance };
  const painter = new LookPainter(kit);
  return (ms: number): Uint32Array => {
    const inks = new Uint32Array(screen.width * screen.height);
    painter.paint(inks, ms, MIDDLE);
    return inks;
  };
};
const count = (inks: Uint32Array, ink: number): number => inks.reduce((sum, each) => sum + (each === ink ? 1 : 0), 0);

describe.each(whose)('the first time %s ever sees you', (who) => {
  it('is counted by their own name, and is known by a sound of their own ever after', () => {
    expect(CAMERA_MOMENTS).toContain(who);
    expect(HUNTER_PLATES[who]).toBeDefined();
    const sign = HUNTER_SIGNS[who]!;
    const entrance = HUNTER_ENTRANCES[who]({ screen: SCREENS[0], light: 'day', name: hunterRival(who).name, face: figure(FACE), plate: HUNTER_PLATES[who]!, hunter: THEM, you: ME, open: () => true });
    const heard = entrance.sounds.map(([, sound]) => sound);
    expect(heard).toContain(sign.sound);
    // As their name goes up, so the name and the sound are one thing.
    expect(entrance.sounds.find(([, sound]) => sound === sign.sound)![0]).toBe(GETS_THERE_MS);
    expect(SOUND_EFFECTS[sign.sound].channel).toBe('hunter');
    expect(soundEffectLength(SOUND_EFFECTS[sign.sound] as never)).toBeLessThan(1.5);
  });

  it.each(SCREENS)('starts on the map as it stands, on a $width by $height screen', (screen) => {
    expect(look(screen, who)(0)).toEqual(look(screen, null)(0));
  });

  it.each(SCREENS)('puts their name and their face up without covering either of you, on a $width by $height screen', (screen) => {
    const painted = look(screen, who);
    const before = painted(GETS_THERE_MS - 20);
    const named = painted(GETS_THERE_MS + 320);
    expect(count(before, FACE)).toBe(0);
    const { width, height } = HUNTER_PLATES[who]!.face;
    expect(count(named, FACE)).toBe(width * height * 4);
    // You are seen to the waist at least, whatever comes up round your feet, and so are they.
    const plain = look(screen, null)(GETS_THERE_MS + 320);
    const darkest = (inks: Uint32Array, ink: number): number => count(inks, ink);
    expect(darkest(named, YOU)).toBeGreaterThan(0);
    // AGATHA is by you by then, and so further off.
    expect(darkest(named, HUNTER)).toBeGreaterThan(darkest(plain, HUNTER) * (who === 'agatha' ? 0.25 : 0.5));
  });

  it('is gone again before the look is over', () => {
    const inks = look(SCREENS[0], who)(lookMs(true) - 1);
    expect(count(inks, FACE)).toBe(0);
  });
});

describe('LORELEI’s ice', () => {
  const ice = layIce(THEM, ME);
  const there = (upTo: number): number => ice.when.reduce((sum, when, at) => sum + (ice.picture.inks[at] !== 0 && when <= upTo ? 1 : 0), 0);

  it('sets off from their feet and gets to yours as their name goes up', () => {
    expect(there(-1)).toBe(0);
    expect(there(ice.long / 2)).toBeGreaterThan(0);
    const underYou = (ME.y - 4 - ice.top) * ice.picture.width + ME.x - ice.left;
    expect(ice.picture.inks[underYou]).not.toBe(0);
    expect(ice.when[underYou]).toBeGreaterThan(ice.long * 0.9);
    expect(ice.when[underYou]).toBeLessThanOrEqual(ice.long + 20);
    expect(iceOnGround(ice, ice.whole).upTo).toBe(ice.whole);
    expect(there(ice.whole)).toBe(ice.picture.inks.reduce((sum, ink) => sum + (ink === 0 ? 0 : 1), 0));
    expect(SETS_OFF_MS).toBeLessThan(GETS_THERE_MS);
  });

  it('comes up out of the ground as it passes, and all round you at the end of it', () => {
    expect(crystalsUp(ice, 0)).toHaveLength(0);
    const all = crystalsUp(ice, ice.whole);
    expect(all).toHaveLength(ice.crystals.length);
    expect(all.filter(({ x, y }) => Math.hypot(x - ME.x, y - ME.y) < 28).length).toBeGreaterThanOrEqual(8);
    // Nobody is stood on.
    all.forEach(({ x, y }) => expect(Math.min(Math.hypot(x - ME.x, y - ME.y), Math.hypot(x - THEM.x, y - THEM.y))).toBeGreaterThan(9));
  });

  it('never lies over a wall or water', () => {
    const wall = (x: number, y: number): boolean => y >= 27 || x === 24;
    const kept = layIce(THEM, ME, wall);
    kept.picture.inks.forEach((ink, at) => {
      const tile = { x: Math.floor((kept.left + (at % kept.picture.width)) / 16), y: Math.floor((kept.top + Math.floor(at / kept.picture.width)) / 16) };
      if (ink !== 0 && !wall(tile.x, tile.y)) {
        throw new Error(`ice on ${tile.x},${tile.y}`);
      }
    });
    kept.crystals.forEach(({ x, y }) => expect(wall(Math.floor(x / 16), Math.floor((y - 1) / 16))).toBe(true));
    expect(kept.crystals.length).toBeLessThan(ice.crystals.length);
  });

  it('is left on the ground as it was, and goes', () => {
    const inks = new Uint32Array(ice.picture.inks.length);
    const left = (gone: number): number => {
      iceLeft(inks, ice, gone);
      return inks.reduce((sum, ink) => sum + (ink === 0 ? 0 : 1), 0);
    };
    expect(left(0)).toBeGreaterThanOrEqual(there(ice.whole));
    expect(left(0.5)).toBeLessThan(left(0));
    expect(left(0.5)).toBeGreaterThan(0);
    expect(left(1)).toBe(0);
  });
});

describe('the ground BRUNO splits', () => {
  const split = splitGround(THEM, ME);

  it('is split from his feet to yours, and never through a wall or water', () => {
    const at = (x: number, y: number): number => (y - split.top) * split.picture.width + x - split.left;
    expect(split.picture.inks[at(ME.x, ME.y - 3)]).not.toBe(0);
    const reached = (upTo: number): number => Math.max(...split.picture.inks.reduce<number[]>((all, ink, each) => (ink !== 0 && split.when[each] <= upTo ? [...all, split.left + (each % split.picture.width)] : all), [THEM.x]));
    expect(reached(split.long / 2)).toBeLessThan(ME.x - 30);
    expect(reached(split.long)).toBeGreaterThan(ME.x - 6);
    const wall = (x: number, y: number): boolean => y >= 27 || x === 24;
    const kept = splitGround(THEM, ME, wall);
    expect(kept.picture.inks.every((ink, each) => ink === 0 || wall(Math.floor((kept.left + (each % kept.picture.width)) / 16), Math.floor((kept.top + Math.floor(each / kept.picture.width)) / 16)))).toBe(true);
  });

  it('stands up all round you and on nobody', () => {
    expect(split.slabs.filter(({ x, y }) => Math.hypot(x - ME.x, y - ME.y) < 30).length).toBeGreaterThanOrEqual(8);
    split.slabs.forEach(({ x, y }) => expect(Math.min(Math.hypot(x - ME.x, y - ME.y), Math.hypot(x - THEM.x, y - THEM.y))).toBeGreaterThan(9));
  });

  it('throws you off it as it gets to you, and puts you back where you were', () => {
    const { you, them } = HUNTER_ENTRANCES.bruno({ screen: SCREENS[0], light: 'day', name: 'BRUNO', face: figure(FACE), plate: HUNTER_PLATES.bruno!, hunter: THEM, you: ME, open: () => true });
    const highest = (who: (ms: number) => { readonly lift: number }, from: number, to: number): number => Math.max(...Array.from({ length: to - from }, (_, ms) => who(from + ms).lift));
    expect(highest(you, 0, GETS_THERE_MS)).toBe(0);
    expect(highest(you, GETS_THERE_MS, lookMs(true))).toBeGreaterThan(10);
    expect(you(lookMs(true)).lift).toBe(0);
    expect(highest(them!, 0, SETS_OFF_MS)).toBe(0);
    expect(highest(them!, SETS_OFF_MS, GETS_THERE_MS)).toBeGreaterThan(8);
    expect(them!(GETS_THERE_MS).lift).toBe(0);
  });

  it('is left on the ground as it was, and closes', () => {
    const inks = new Uint32Array(split.picture.inks.length);
    const left = (gone: number): number => {
      splitLeft(inks, split, gone);
      return inks.reduce((sum, ink) => sum + (ink === 0 ? 0 : 1), 0);
    };
    expect(left(0)).toBeGreaterThan(split.picture.inks.filter((ink) => ink !== 0).length);
    expect(left(0.6)).toBeLessThan(left(0.2));
    expect(left(0.6)).toBeGreaterThan(0);
    expect(left(1)).toBe(0);
  });
});

describe('AGATHA, who is already there', () => {
  const { ground, them, standing: up, left: behind, unmarked } = HUNTER_ENTRANCES.agatha({ screen: SCREENS[0], light: 'day', name: 'AGATHA', face: figure(FACE), plate: HUNTER_PLATES.agatha!, hunter: THEM, you: ME, open: () => true });
  const shadows = (ms: number) => [ground(ms) ?? []].flat().filter(({ upTo }) => upTo >= 0);
  const middle = (ms: number): number => shadows(ms)[0].left + shadows(ms)[0].picture.width / 2;

  it('goes down where she stands, and comes up where she stands', () => {
    expect(them!(0)).toMatchObject({ sunk: 0 });
    expect(them!(0).at).toBeUndefined();
    expect(them!(SETS_OFF_MS).sunk).toBe(1);
    expect(them!(lookMs(true)).sunk).toBe(0);
    expect(them!(lookMs(true)).at).toBeUndefined();
  });

  it('comes a third of the way at every tap of the stick, and stands still between them', () => {
    const third = (ME.x - THEM.x) / 3;
    [[700, 1], [890, 2], [GETS_THERE_MS, 3]].forEach(([ms, thirds]) => expect(Math.abs(middle(ms) - THEM.x - third * thirds)).toBeLessThan(2));
    expect(middle(600)).toBe(middle(690));
    // Hers alone to begin with, and then one from either side as well.
    expect(shadows(SETS_OFF_MS - 60)).toHaveLength(1);
    expect(shadows(SETS_OFF_MS + 60)).toHaveLength(3);
  });

  it('is behind you at the third as the light comes back, looking back at you, with something behind her that looks and then grins', () => {
    const { at, turned, sunk } = them!(GETS_THERE_MS + 100);
    expect(at!.x).toBeGreaterThan(ME.x);
    expect(turned).toBe(true);
    expect(sunk).toBe(0);
    expect(up(GETS_THERE_MS - 100)).toHaveLength(0);
    // All of it at once, with the light: it does not come up out of anything.
    const [looking, grinning] = [GETS_THERE_MS, 1_400].map((ms) => up(ms)[0]);
    expect(looking.x).toBeGreaterThan(at!.x);
    expect(looking.picture.height).toBe(grinning.picture.height);
    const out = look(SCREENS[0], 'agatha')(GETS_THERE_MS - 40);
    expect(new Set(out).size).toBe(1);
    expect(grinning.picture.inks).not.toEqual(looking.picture.inks);
    // Nothing is over its face.
    expect(unmarked).toBeLessThanOrEqual(GETS_THERE_MS);
  });

  it('leaves her shadow under you, looking, and it goes', () => {
    const left = behind as LeftBehind;
    const inks = new Uint32Array(left.width * left.height);
    const there = (gone: number): number => {
      left.paint(inks, gone);
      return inks.reduce((sum, ink) => sum + (ink === 0 ? 0 : 1), 0);
    };
    expect(there(0.7)).toBeLessThan(there(0));
    expect(there(0.7)).toBeGreaterThan(0);
    expect(there(1)).toBe(0);
  });

  it('has eyes in the dark round the screen, more of them at each tap, that blink', () => {
    const inks = new Uint32Array(400 * 240);
    const RED = 0xff4028f0;
    const eyes = (grown: number): number => {
      eyesAlone(inks, { width: 400, height: 240 }, { walksOn: null }, { grown, towards: null });
      return count(inks, RED);
    };
    const [one, two, three] = [1 / 3, 2 / 3, 1].map(eyes);
    expect(one).toBeGreaterThan(0);
    expect(two).toBeGreaterThan(one);
    expect(three).toBeGreaterThan(two);
    expect(eyes(EYES_SHUT)).toBe(0);
  });
});

describe('BLUE, who does not look up', () => {
  const scan = layScan(THEM, ME);
  const lit = (inks: Uint32Array): number => inks.reduce((sum, ink) => sum + (ink === 0 ? 0 : 1), 0);

  it('reads the way along the ground to your feet, and only then has you', () => {
    const to = (upTo: number): number => scan.when.reduce((sum, when, at) => sum + (scan.picture.inks[at] !== 0 && when <= upTo ? 1 : 0), 0);
    expect(to(0)).toBe(0);
    expect(to(scan.long / 2)).toBeGreaterThan(0);
    expect(to(scan.whole)).toBe(lit(scan.picture.inks));
    // The ground is still seen through it.
    expect(lit(scan.picture.inks)).toBeLessThan(scan.long * 24 * 0.75);
  });

  it('is never on a wall or on water', () => {
    const kept = layScan(THEM, ME, (x) => x < 24);
    kept.picture.inks.forEach((ink, at) => {
      if (ink !== 0 && Math.floor((kept.left + (at % kept.picture.width)) / 16) >= 24) {
        throw new Error('light on a wall');
      }
    });
  });

  it('has what is held up in it the whole time it looks, and closes on you', () => {
    const { standing: up } = HUNTER_ENTRANCES.blue({ screen: SCREENS[0], light: 'day', name: 'BLUE', face: figure(FACE), plate: HUNTER_PLATES.blue!, hunter: THEM, you: ME, open: () => true });
    expect(up(0)).toHaveLength(0);
    const [held] = up(SETS_OFF_MS);
    expect(Math.hypot(held.x - THEM.x, held.y - THEM.y)).toBeLessThan(16);
    expect(up(GETS_THERE_MS + 60)[0].picture).not.toBe(held.picture);
    expect(up(GETS_THERE_MS + 400)[0].picture).toBe(held.picture);
  });

  it('goes out from BLUE to you', () => {
    const inks = new Uint32Array(scan.picture.inks.length);
    const left = (gone: number): number => {
      scanLeft(inks, scan, gone);
      return lit(inks);
    };
    expect(left(0)).toBe(lit(scan.picture.inks));
    expect(left(0.4)).toBeLessThan(left(0));
    expect(left(0.4)).toBeGreaterThan(0);
    expect(left(1)).toBe(0);
  });
});

describe('LANCE, and what comes over first', () => {
  const { shade, left, unmarked } = lanceEntrance({ screen: SCREENS[0], light: 'day', name: 'LANCE', face: figure(FACE), plate: HUNTER_PLATES.lance!, hunter: THEM, you: ME, open: () => true });

  it('has a shadow that comes from behind, over LANCE and then over you as the name goes up', () => {
    expect(shade!(200)).toBeNull();
    const [behind, over, there] = [400, 640, GETS_THERE_MS].map((ms) => shade!(ms)!);
    expect(behind.x).toBeLessThan(THEM.x);
    expect(Math.abs(over.x - THEM.x)).toBeLessThan(16);
    expect(Math.abs(there.x - ME.x)).toBeLessThan(16);
    [behind, over, there].forEach(({ y }) => expect(y).toBeCloseTo(ME.y));
    // The whole of you, your partner and the ground all round you is in it.
    expect(there.wide).toBe(SPAN / 2);
    expect(SPAN).toBeGreaterThan(SCREENS[1].width / 2);
  });

  it('goes on, turns, and is over you again as the look ends, for the raid to take it from there', () => {
    expect(shade!(1_400)!.x).toBeGreaterThan(ME.x + 80);
    const [coming, last] = [1_600, lookMs(true)].map((ms) => shade!(ms)!);
    expect(coming.x - last.x).toBeCloseTo((lookMs(true) - 1_600) * FLIES);
    expect(left).toMatchObject({ x: last.x, y: last.y, yaw: last.yaw });
    expect(unmarked).toBeLessThanOrEqual(GETS_THERE_MS);
  });

  it('beats its wings, and is the same on both sides', () => {
    const wide = (out: number): number => Array.from({ length: 200 }, (_, each) => each / 200).filter((across) => wingAt(across, out)).length;
    expect(wide(1)).toBeGreaterThan(wide(0));
    expect(new Set(Array.from({ length: 26 }, (_, each) => poseAt((each * BEAT_MS) / 26))).size).toBeGreaterThan(3);
    for (let across = 0.08; across < 1; across += 0.07) {
      expect(wingAt(across, 0.6)).toEqual(wingAt(-across, 0.6));
      const [front, back] = wingAt(across, 1) ?? [-1, 1];
      expect(front).toBeLessThan(back);
    }
  });
});

describe('BLUE past 0:00, with who he said he would bring', () => {
  const ACE = 0xffffff00;
  const LAND_INK = 0xff80c080;
  const kit = (screen: { width: number; height: number }, more: Partial<LookKit> = {}): LookKit => ({
    screen, whole: true, land: LAND, sky: 'day', hunter: standing(THEM.x, THEM.y, HUNTER), you: standing(ME.x, ME.y, YOU), partner: null, others: [],
    entrance: HUNTER_ENTRANCES.blue({ screen, light: 'day', name: 'BLUE', face: figure(FACE), plate: HUNTER_PLATES.blue!, hunter: THEM, you: ME, open: () => true }),
    ...more,
  });
  const painted = (of: LookKit, ms: number): Uint32Array => {
    const inks = new Uint32Array(of.screen.width * of.screen.height);
    new LookPainter(of).paint(inks, ms, MIDDLE);
    return inks;
  };
  /** Where on the screen the middle of everything of one colour is, across. */
  const across = (inks: Uint32Array, ink: number, width: number): number => {
    let [sum, of] = [0, 0];
    inks.forEach((each, at) => {
      if (each === ink) {
        sum += at % width;
        of += 1;
      }
    });
    return sum / of;
  };
  // It follows him on the map from the tile behind.
  const beside = standing(THEM.x - 16, THEM.y, ACE);

  it.each(SCREENS)('has it whole at his free side while the view is down, covering neither of you, on a $width by $height screen', (screen) => {
    const [without, withIt] = [painted(kit(screen), GETS_THERE_MS + 330), painted(kit(screen, { beside }), GETS_THERE_MS + 330)];
    expect(count(withIt, ACE)).toBeGreaterThan(300);
    expect(count(withIt, YOU)).toBe(count(without, YOU));
    expect(count(withIt, HUNTER)).toBeGreaterThan(count(without, HUNTER) * 0.9);
    expect(across(withIt, ACE, screen.width)).toBeLessThan(across(withIt, HUNTER, screen.width));
  });

  it('is off its feet as the name goes up, and at his heels where the raid has it as the view comes back', () => {
    const [screen] = SCREENS;
    const top = (ms: number): number => Math.floor(painted(kit(screen, { beside }), ms).indexOf(ACE) / screen.width);
    expect(top(GETS_THERE_MS + 80)).toBeLessThan(top(GETS_THERE_MS + 330) - 6);
    const before = painted(kit(screen, { beside: null, others: [{ x: THEM.x - 16, y: THEM.y, picture: figure(ACE) }] }), 0);
    expect(painted(kit(screen, { beside }), 0)).toEqual(before);
  });

  it('takes the colour out of the valley and out of nobody it is about', () => {
    const [screen] = SCREENS;
    const [full, grey] = [painted(kit(screen, { beside }), 800), painted(kit(screen, { beside, greyed: 15 }), 800)];
    expect(count(full, LAND_INK)).toBeGreaterThan(1_000);
    expect(count(grey, LAND_INK)).toBe(0);
    for (const ink of [YOU, HUNTER, ACE]) {
      expect(count(grey, ink)).toBe(count(full, ink));
    }
  });
});
