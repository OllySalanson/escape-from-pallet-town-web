import { describe, expect, it } from 'vitest';
import { RaidHud, SEEN_THROUGH_ALPHA, SEEN_THROUGH_HALO, instrumentScale, type RaidHudState } from './RaidHud';
import { toCssColor } from './pixelWindow';
import { UI } from './uiPalette';
import { overlaps, type Rect } from './labelPlacement';
import { COMPASS_SIZE } from '../world/raidCompass';
import { iconTextureKey } from './icons';
import { PLACE_BOARD_RULE, PLACE_BOARD_WOOD } from './placeBoard';
import { stubScene } from './RaidHud.testkit';
import { POKEMON_ICON_TEXTURE, pokemonIconFrames } from '../world/pokemonFigures';
import { silhouetteFromMask, type Silhouette } from './figureSilhouette';

const STATE: RaidHudState = {
  clock: { label: 'RAID 4:55', tone: 'calm', pulses: false },
  compass: { mode: 'job', point: 2 },
  place: { name: 'THE LAMMAS', drop: 1 },
  weather: 'RAIN',
};

/** The dial among what the HUD covers: the one square the compass's size across. */
const dialIn = (hud: RaidHud, unit = 1) => hud.occupied.find((rect) => rect.width === COMPASS_SIZE * unit && rect.height === COMPASS_SIZE * unit)!;
/** The plate of what the compass is after: the square twenty pixels across. */
const plateIn = (hud: RaidHud, unit = 1) => hud.occupied.find((rect) => rect.width === 20 * unit && rect.height === 20 * unit)!;

describe('RaidHud under a raised dialogue box', () => {
  // The world's box at the top of a 400-wide screen: 304 wide, centred, 8 down.
  const box: Rect = { x: 48, y: 8, width: 304, height: 80 };

  it('draws every chip when nothing is over it', () => {
    const { scene, texts } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0);

    expect(texts.filter((text) => text.visible)).toHaveLength(3);
    // The clock, the weather, the plate and the compass.
    expect(hud.occupied).toHaveLength(4);
  });

  it('draws no chip the box cuts through, rather than half of one either side of it', () => {
    // Playtest 24 P1: `▸FIND LO` / `AID 4:55` / `RAIN` stuck out past both ends
    // of the box on every trainer approach and hunter catch from below.
    const { scene, fills, texts } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0, box);

    expect(fills.filter((fill) => overlaps(fill, box))).toEqual([]);
    expect(hud.occupied.filter((chip) => overlaps(chip, box))).toEqual([]);
    const shown = texts.filter((text) => text.visible).map((text) => text.lines[0]);
    // RAIN is narrow enough to sit in the corner the box leaves free, and stays.
    expect(shown).toEqual(['RAIN']);
  });

  it('puts every chip back where it was once the box has gone', () => {
    const { scene } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0);
    const before = [...hud.occupied];
    hud.render(STATE, 0, box);
    hud.render(STATE, 0, null);

    expect(hud.occupied).toEqual(before);
  });

  it('keeps a chip the box does not reach', () => {
    // The box at the bottom of the screen is clear of every corner chip.
    const { scene, texts } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0, { x: 48, y: 168, width: 304, height: 80 });

    expect(texts.filter((text) => text.visible)).toHaveLength(3);
  });
});

describe('RaidHud over a figure', () => {
  /** The opacity of every fill inside a chip: its paper and its line. */
  const alphasIn = (fills: (Rect & { alpha: number })[], chip: Rect) =>
    [...new Set(fills.filter((fill) => overlaps(fill, chip)).map((fill) => fill.alpha))];

  it('draws the clock see-through while somebody stands behind it, and only the clock', () => {
    // Contest quiet-1: a townsperson stood under the clock showed only their feet beneath it.
    const { scene, fills, texts } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0);
    const clock = hud.occupied.find((chip) => chip.x > 200 && chip.y < 20)!;
    const weather = hud.occupied.find((chip) => chip.x < 20 && chip.y < 20)!;
    const before = [...hud.occupied];
    hud.render({ ...STATE, behind: [{ x: clock.x + 4, y: clock.y + clock.height - 4, width: 16, height: 24 }] }, 0);

    expect(alphasIn(fills, clock)).toEqual([SEEN_THROUGH_ALPHA]);
    expect(alphasIn(fills, weather)).toEqual([1]);
    // The words stay solid, so the time is still read at a glance.
    expect(texts.find((text) => text.lines[0] === 'RAID 4:55')?.alpha).toBe(1);
    // Seen through, not moved: nothing jumps in the corner of the eye.
    expect(hud.occupied).toEqual(before);
  });

  // Bev, usability test, 15 Dec 2026: the clock's black 3:23 over an old
  // man's face ran into his lines, and could not be read.
  it("rims the clock's words in their own paper while it is seen through, without moving them", () => {
    const { scene, texts } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0);
    const words = texts.find((text) => text.lines[0] === 'RAID 4:55')!;
    const at = { x: words.x, y: words.y };
    const clock = hud.occupied.find((chip) => chip.x > 200 && chip.y < 20)!;
    const before = [...hud.occupied];
    const someone = { behind: [{ x: clock.x + 4, y: clock.y + clock.height - 4, width: 16, height: 24 }] };

    expect(words.strokeThickness).toBe(0);
    hud.render({ ...STATE, ...someone }, 0);
    expect(words.strokeThickness).toBe(SEEN_THROUGH_HALO);
    expect(words.stroke).toBe(toCssColor(UI.paper.value));
    expect(words.alpha).toBe(1);
    // Phaser sets outlined words in by half the outline; the clock sets them
    // back by as much, so the time does not jump as somebody walks under it.
    const inset = Math.round(SEEN_THROUGH_HALO / 2);
    expect({ x: words.x + inset, y: words.y + inset }).toEqual(at);
    expect(hud.occupied).toEqual(before);
    // Drawn again once for the outline, never on every frame it is worn.
    const restyled = words.restyled;
    hud.render({ ...STATE, ...someone }, 16);
    expect(words.restyled).toBe(restyled);
    // And it is taken off as they walk on.
    hud.render(STATE, 32);
    expect(words.strokeThickness).toBe(0);
    expect({ x: words.x, y: words.y }).toEqual(at);
    expect(hud.occupied).toEqual(before);
  });

  it('keeps a chip of two lines its height while its words wear the rim', () => {
    const state: RaidHudState = { ...STATE, weather: null, race: ['RACE 0:12', 'BEAT EVA HOME'] };
    const { scene, texts } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render(state, 0);
    const race = hud.occupied.find((chip) => chip.x < 20 && chip.y < 20)!;
    const before = [...hud.occupied];
    hud.render({ ...state, behind: [{ x: race.x + 2, y: race.y + 2, width: 16, height: 24 }] }, 0);

    expect(texts.find((text) => text.lines[0] === 'RACE 0:12')?.strokeThickness).toBe(SEEN_THROUGH_HALO);
    expect(hud.occupied).toEqual(before);
  });

  it('draws it whole again once they have walked on', () => {
    const { scene, fills } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render({ ...STATE, behind: [{ x: 380, y: 0, width: 16, height: 24 }] }, 0);
    hud.render({ ...STATE, behind: [{ x: 10, y: 200, width: 16, height: 24 }] }, 0);
    const clock = hud.occupied.find((chip) => chip.x > 200 && chip.y < 20)!;

    expect(alphasIn(fills, clock)).toEqual([1]);
  });
});

describe('RaidHud beside a side panel', () => {
  it('moves the right column over, so the clock and the compass stay in sight', () => {
    const { scene } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0, null, 155);

    expect(hud.occupied).toHaveLength(4);
    for (const chip of hud.occupied) {
      expect(chip.x + chip.width).toBeLessThanOrEqual(245);
    }
  });

  it('puts the clock back in its corner once the panel has gone', () => {
    const { scene } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0);
    const before = [...hud.occupied];
    hud.render(STATE, 0, null, 155);
    hud.render(STATE, 0);

    expect(hud.occupied).toEqual(before);
  });
});

describe('RaidHud clock in the last minute', () => {
  // Playtest 40 #5: the caution clock was the calm clock in a yellower fill, so
  // in greyscale the last minute looked exactly like the first four. It has to
  // say so by shape as well: a frame twice as heavy.
  const ruleCount = (fills: readonly Rect[], chip: Rect) =>
    fills.filter(
      (fill) =>
        fill.height === 1 &&
        fill.x >= chip.x &&
        fill.x + fill.width <= chip.x + chip.width &&
        fill.y >= chip.y &&
        fill.y < chip.y + chip.height,
    ).length;

  it('draws the caution clock with a frame twice as heavy as the calm one', () => {
    const calm = stubScene(400);
    const calmHud = new RaidHud(calm.scene);
    calmHud.render(STATE, 0);
    const caution = stubScene(400);
    const cautionHud = new RaidHud(caution.scene);
    cautionHud.render({ ...STATE, clock: { label: 'RAID 0:55', tone: 'caution', pulses: false } }, 0);

    // First: nothing is seated before it.
    const calmClock = calmHud.occupied[0];
    const cautionClock = cautionHud.occupied[0];
    expect(calmClock.width).toBe(cautionClock.width);
    expect(ruleCount(calm.fills, calmClock)).toBe(2);
    expect(ruleCount(caution.fills, cautionClock)).toBe(4);
  });
});

describe('RaidHud compass', () => {
  const clockOf = (hud: RaidHud) => hud.occupied[0];
  const compassOf = (hud: RaidHud) => dialIn(hud);

  it('stands under the clock, its right edge on the clock\'s, clear of it', () => {
    const { scene } = stubScene(320);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0);
    const clock = clockOf(hud);
    const compass = compassOf(hud);

    expect(compass.width).toBe(COMPASS_SIZE);
    expect(compass.x + compass.width).toBe(clock.x + clock.width);
    expect(compass.y).toBeGreaterThan(clock.y + clock.height);
    expect(overlaps(compass, clock)).toBe(false);
  });

  it('is drawn whole-pixel inside its square, and in another colour once it points the way out', () => {
    const job = stubScene(320);
    const jobHud = new RaidHud(job.scene);
    jobHud.render(STATE, 0);
    const out = stubScene(320);
    const outHud = new RaidHud(out.scene);
    outHud.render({ ...STATE, compass: { mode: 'out', point: 2 } }, 0);
    const square = compassOf(jobHud);
    const inSquare = (fills: (Rect & { colour: number })[]) => fills.filter((fill) => overlaps(fill, square));

    expect(inSquare(job.fills).every((fill) => fill.width === 1 && fill.height === 1)).toBe(true);
    const colours = (fills: (Rect & { colour: number })[]) => new Set(inSquare(fills).map((fill) => fill.colour));
    expect([...colours(out.fills)].filter((colour) => !colours(job.fills).has(colour)).length).toBeGreaterThan(0);
  });

  it('is not drawn with nowhere to point, nor under a box over the HUD', () => {
    const { scene } = stubScene(320);
    const hud = new RaidHud(scene);
    hud.render({ ...STATE, compass: null }, 0);
    expect(hud.occupied).toHaveLength(3);
    hud.render(STATE, 0, { x: 0, y: 0, width: 320, height: 80 });
    expect(hud.occupied).toEqual([]);
  });

  /** A person drawn as a solid 16x32 figure, but for a clear column down its middle. */
  const person = (x: number, y: number): Silhouette => {
    const opaque = new Uint8Array(16 * 32).map((_, index) => (index % 16 === 8 ? 0 : 1));
    return silhouetteFromMask({ x, y, width: 16, height: 32 }, { width: 16, height: 32, opaque });
  };

  it('is drawn round somebody standing under it, never over them (Rosa, 12 Dec 2026)', () => {
    const { scene, fills } = stubScene(320);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0);
    const compass = compassOf(hud);
    const all = fills.filter((fill) => overlaps(fill, compass)).length;
    // Over the dial's left half, the clear column through them two pixels in from its edge.
    const someone = person(compass.x - 6, compass.y - 6);
    fills.length = 0;
    hud.render({ ...STATE, behind: [{ ...someone.rect }], people: [someone] }, 0);
    const drawn = fills.filter((fill) => overlaps(fill, compass));
    // Not one pixel of the dial on the person's own ink...
    expect(drawn.length).toBeGreaterThan(0);
    expect(drawn.filter((fill) => someone.opaqueAt(fill.x, fill.y))).toEqual([]);
    // ...and the rest of it round them, the clear column through them included.
    expect(drawn.length).toBeLessThan(all);
    expect(drawn.some((fill) => fill.x === compass.x + 2 && fill.y >= compass.y && fill.y < compass.y + compass.height)).toBe(true);
    expect(drawn.some((fill) => fill.x >= someone.rect.x + 16)).toBe(true);
  });

  it('is drawn round somebody pixel for pixel when it is drawn twice over on a phone', () => {
    const { scene, fills } = stubScene(320, 0.9);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0);
    const compass = dialIn(hud, 2);
    const someone = person(compass.x + 3, compass.y + 5);
    fills.length = 0;
    hud.render({ ...STATE, people: [someone] }, 0);
    const onThem = fills.filter((fill) => overlaps(fill, compass) && overlaps(fill, someone.rect));
    for (const fill of onThem) {
      for (let y = fill.y; y < fill.y + fill.height; y += 1) {
        for (let x = fill.x; x < fill.x + fill.width; x += 1) {
          expect(someone.opaqueAt(x, y)).toBe(false);
        }
      }
    }
  });

  it('draws the whole dial when nobody is under it', () => {
    const { scene, fills } = stubScene(320);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0);
    const compass = compassOf(hud);
    const all = fills.filter((fill) => overlaps(fill, compass)).length;
    fills.length = 0;
    hud.render({ ...STATE, people: [person(0, 200)] }, 0);
    expect(fills.filter((fill) => overlaps(fill, compass))).toHaveLength(all);
  });

  it('is seen through over a figure, its needle still solid', () => {
    const { scene, fills } = stubScene(320);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0);
    const compass = compassOf(hud);
    hud.render({ ...STATE, behind: [{ ...compass }] }, 0);
    const alphas = new Set(fills.filter((fill) => overlaps(fill, compass)).map((fill) => fill.alpha));
    expect(alphas).toEqual(new Set([SEEN_THROUGH_ALPHA, 1]));
  });
});

describe('what is painted of the corner (the last ten seconds keep its colour, `ui/ColourDrain.ts`)', () => {
  const everything: RaidHudState = {
    ...STATE,
    clock: { label: 'GET OUT 0:15', tone: 'enraged', pulses: false },
    compass: { mode: 'out', point: 2, picture: { pin: 'red' } },
    place: null,
    weather: null,
  };
  const holds = (rect: Rect, x: number, y: number) => x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;

  it.each([undefined, 3, 1])('is the papers and the dial, and never the ground between them (a stage at %s)', (zoom) => {
    const { scene, fills } = stubScene(400, zoom);
    const hud = new RaidHud(scene);
    hud.render(everything, 0);
    const { papers, dial, unit } = hud.painted;
    expect(papers).toHaveLength(2);
    expect(unit).toBe(instrumentScale(zoom));
    const kept = (x: number, y: number) => papers.some((paper) => holds(paper, x, y)) || (dial !== null && holds(dial, x, y));
    expect(fills.length).toBeGreaterThan(0);
    for (const fill of fills) {
      expect(kept(fill.x, fill.y) && kept(fill.x + fill.width - 1, fill.y + fill.height - 1)).toBe(true);
    }
    // Under the clock and left of what the compass is after: open ground, inside a box round them all.
    const [clock, plate] = papers;
    expect(kept(clock.x + 2, plate.y + 2)).toBe(false);
    expect(clock.x + 2).toBeLessThan(plate.x);
  });

  it('says which paper is seen through and how much of it is there, so the ground under it loses its colour with the rest', () => {
    const { scene } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render(everything, 0);
    const [clock] = hud.painted.papers;
    expect(clock.through).toBeUndefined();
    hud.render({ ...everything, behind: [{ x: clock.x + 4, y: clock.y + 2, width: 16, height: 20 }] }, 0);
    expect(hud.painted.papers[0].through?.alpha).toBe(SEEN_THROUGH_ALPHA);
  });

  it('is nothing at all while the clock is under a box, or the HUD is put away', () => {
    const { scene } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render(everything, 0, { x: 0, y: 0, width: 400, height: 80 });
    expect(hud.painted).toMatchObject({ papers: [], dial: null });
    hud.render(everything, 0);
    hud.standAside();
    expect(hud.painted).toMatchObject({ papers: [], dial: null });
  });
});

describe("what the compass is after, beside the dial", () => {
  const dialOf = (hud: RaidHud) => dialIn(hud);
  const pictureOf = (hud: RaidHud) => plateIn(hud);

  it('draws the thing on the left of the dial, under the clock, and keeps captions out from under it', () => {
    const { scene, fills, images } = stubScene(320);
    const hud = new RaidHud(scene);
    hud.render({ ...STATE, compass: { mode: 'job', point: 2, picture: { icon: 'contract-recover' } } }, 0);
    const dial = dialOf(hud);
    const picture = pictureOf(hud);

    // On a plate of its own, as the clock stands on one: a pixel of line and a pixel of paper round the picture.
    expect(images).toEqual([expect.objectContaining({ visible: true, texture: iconTextureKey('contract-recover'), x: picture.x + 2, y: picture.y + 2, scale: 1 })]);
    expect(picture.width).toBe(20);
    expect(fills.some((fill) => fill.x === picture.x + 1 && fill.y === picture.y + 1 && fill.width === picture.width - 2 && fill.height === picture.height - 2)).toBe(true);
    expect(picture.x + picture.width).toBeLessThan(dial.x);
    // Its middle on the dial's, to the nearest whole pixel.
    expect(Math.abs(picture.y + picture.height / 2 - (dial.y + dial.height / 2))).toBeLessThanOrEqual(0.5);
    expect(overlaps(picture, dial)).toBe(false);
    expect(overlaps(picture, hud.occupied[0])).toBe(false);
  });

  it("cuts somebody's face from their figure, as Oak's wireless does", () => {
    const { scene, images } = stubScene(320);
    const hud = new RaidHud(scene);
    hud.render({ ...STATE, compass: { mode: 'hunter', point: 2, picture: { face: { key: 'agatha', frame: 0, headY: 5 } } } }, 0);
    // The face starts four rows down the figure, so the figure is drawn that much higher.
    expect(images).toEqual([expect.objectContaining({ visible: true, texture: 'agatha', y: pictureOf(hud).y + 2 - 4 })]);
  });

  it("is the pin's own shape for somebody not yet met, drawn a pixel at a time", () => {
    const { scene, fills, images } = stubScene(320);
    const hud = new RaidHud(scene);
    hud.render({ ...STATE, compass: { mode: 'hunter', point: 2, picture: { pin: 'red' } } }, 0);
    const picture = pictureOf(hud);
    expect(images).toEqual([]);
    expect(fills.filter((fill) => overlaps(fill, picture)).length).toBeGreaterThan(8);
  });

  it('stands aside while somebody is behind it, and comes back when they step off', () => {
    const { scene, fills, images } = stubScene(320);
    const hud = new RaidHud(scene);
    const withPicture = { ...STATE, compass: { mode: 'job' as const, point: 2, picture: { icon: 'contract-recover' } } };
    hud.render(withPicture, 0);
    const plate = pictureOf(hud);
    const someone = silhouetteFromMask({ x: plate.x + 4, y: plate.y - 10, width: 16, height: 32 }, { width: 1, height: 1, opaque: Uint8Array.of(1) });
    fills.length = 0;
    hud.render({ ...withPicture, people: [someone] }, 0);
    expect(images[0].visible).toBe(false);
    expect(fills.filter((fill) => overlaps(fill, plate))).toEqual([]);
    hud.render(withPicture, 0);
    expect(images[0].visible).toBe(true);
  });

  it('goes with the dial: no picture with nothing to point at, under a box, or once the compass has none', () => {
    const { scene, images } = stubScene(320);
    const hud = new RaidHud(scene);
    const withPicture = { ...STATE, compass: { mode: 'out' as const, point: 2, picture: { icon: 'extraction-open' } } };
    hud.render(withPicture, 0);
    expect(images[0].visible).toBe(true);
    hud.render({ ...STATE, compass: null }, 0);
    expect(images[0].visible).toBe(false);
    hud.render(withPicture, 0);
    hud.render(withPicture, 0, { x: 0, y: 0, width: 320, height: 80 });
    expect(images[0].visible).toBe(false);
    hud.render(withPicture, 0);
    hud.render(STATE, 0);
    expect(images[0].visible).toBe(false);
    hud.render(withPicture, 0);
    hud.standAside();
    expect(images[0].visible).toBe(false);
  });

  it('is red to a hunter, and neither the gold of the job nor the green of the way out', () => {
    const colours = (mode: 'job' | 'out' | 'hunter') => {
      const { scene, fills } = stubScene(320);
      const hud = new RaidHud(scene);
      hud.render({ ...STATE, compass: { mode, point: 2 } }, 0);
      const dial = dialOf(hud);
      return new Set(fills.filter((fill) => overlaps(fill, dial)).map((fill) => fill.colour));
    };
    const hunter = colours('hunter');
    expect([...hunter].filter((colour) => !colours('job').has(colour)).length).toBeGreaterThan(0);
    expect([...hunter].filter((colour) => !colours('out').has(colour)).length).toBeGreaterThan(0);
  });
});

describe("BLUE's starter by the clock (the first-hour usability test, 12 Dec 2026)", () => {
  const ace = { species: 'charmander', frameMs: 100, hops: false, tone: 'calm' } as const;

  it('stands on the clock\'s left, as tall as the clock, clear of the compass and what it is after', () => {
    const { scene, images } = stubScene(320);
    const hud = new RaidHud(scene);
    hud.render({ ...STATE, compass: { mode: 'job', point: 2, picture: { icon: 'contract-recover' } }, ace }, 0);
    const [clock, face] = hud.occupied;
    expect(face.x + face.width).toBeLessThan(clock.x);
    expect([face.y, face.height]).toEqual([clock.y, clock.height]);
    expect(hud.occupied.slice(2).filter((rect) => overlaps(rect, face))).toEqual([]);
    const picture = images.find((image) => image.texture === POKEMON_ICON_TEXTURE)!;
    expect(picture).toEqual(expect.objectContaining({ visible: true, frame: pokemonIconFrames('charmander')[0] }));
    // A tap on it is a tap on the clock's corner, never on the ground beneath.
    expect(hud.holds({ x: face.x + 1, y: face.y + 1 })).toBe(true);
  });

  it('flaps between its two frames at its pace, and hops a pixel once it has come', () => {
    const { scene, images } = stubScene(320);
    const hud = new RaidHud(scene);
    hud.render({ ...STATE, ace }, 150);
    const picture = images.find((image) => image.texture === POKEMON_ICON_TEXTURE)!;
    expect(picture.frame).toBe(pokemonIconFrames('charmander')[1]);
    const still = picture.y;
    hud.render({ ...STATE, ace: { ...ace, hops: true, tone: 'enraged' } }, 150);
    expect(picture.y).toBe(still - 1);
  });

  it('flies off BLUE to its plate as his line closes, the plate coming up only as it lands (usability re-test, 15 Dec 2026)', () => {
    const { scene, images, fills } = stubScene(320);
    const hud = new RaidHud(scene);
    hud.render({ ...STATE, ace }, 0);
    const picture = images.find((image) => image.texture === POKEMON_ICON_TEXTURE)!;
    const landed = { x: picture.x, y: picture.y };
    const plate = hud.occupied[1];
    const plateFills = () => fills.filter((fill) => overlaps(fill, plate));
    expect(plateFills().length).toBeGreaterThan(0);

    // Off BLUE's head, in the middle of the screen: the face's middle is on it.
    const from = { x: 160, y: 120 };
    hud.render({ ...STATE, ace, aceArriving: { from, progress: 0 } }, 0);
    const width = picture.crop!.width;
    const height = picture.crop!.height;
    expect(picture.visible).toBe(true);
    expect(Math.abs(picture.x + picture.crop!.x + width / 2 - from.x)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(picture.y + picture.crop!.y + height / 2 - from.y)).toBeLessThanOrEqual(0.5);
    expect(plateFills()).toEqual([]);
    const start = { x: picture.x, y: picture.y };
    // Half way, it is between the two, and above the straight line: thrown.
    hud.render({ ...STATE, ace, aceArriving: { from, progress: 0.5 } }, 0);
    expect(picture.x).toBeGreaterThan(start.x);
    expect(picture.x).toBeLessThan(landed.x);
    expect(picture.y).toBeLessThan(start.y + ((landed.y - start.y) * (picture.x - start.x)) / (landed.x - start.x));
    expect(plateFills()).toEqual([]);
    // Landed, it is on its plate.
    hud.render({ ...STATE, ace, aceArriving: { from, progress: 1 } }, 0);
    expect({ x: picture.x, y: picture.y }).toEqual(landed);
    expect(plateFills().length).toBeGreaterThan(0);
  });

  it('is not there before BLUE has said it, nor under a box over the HUD', () => {
    const { scene, images } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render({ ...STATE, ace }, 0);
    const picture = images.find((image) => image.texture === POKEMON_ICON_TEXTURE)!;
    hud.render({ ...STATE, ace: null }, 0);
    expect(picture.visible).toBe(false);
    hud.render({ ...STATE, ace }, 0, { x: 0, y: 0, width: 400, height: 80 });
    expect(picture.visible).toBe(false);
  });
});

describe('RaidHud under THE MAP (the fresh-phone hunt, 2 Dec 2026, finding 18)', () => {
  it('draws nothing while the map stands over the whole screen', () => {
    const { scene, fills, texts } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0, { x: 0, y: 0, width: 400, height: 240 });
    expect(texts.filter((text) => text.visible)).toEqual([]);
    expect(fills).toEqual([]);
    expect(hud.occupied).toEqual([]);
  });

  it('stands aside at once for a place coming up, which renders nothing until it goes', () => {
    const { scene, texts } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0);
    hud.standAside();
    expect(texts.filter((text) => text.visible)).toEqual([]);
    expect(hud.occupied).toEqual([]);
  });
});

describe('RaidHud stands crowd (the first session\'s look, 7 Dec 2026)', () => {
  const SKIN = 0xf8c8a0;
  /** Each of the three people's pixels by row, from the top of their own head down: the loud ones jump a pixel in turn. */
  const crowdRows = (cry: 'hush' | 'ooh' | 'gasp' | 'roar') => {
    const { scene, fills } = stubScene(400);
    const hud = new RaidHud(scene);
    // No compass: the stand-in's one graphics is cleared for the compass's plate.
    hud.render({ ...STATE, compass: null, weather: null, place: null, stands: { cry, ageMs: 1_000 } }, 0);
    const chip = hud.occupied[1];
    // The crowd is drawn a pixel at a time, seven wide a person with a pixel between, from the chip's padding.
    const pixels = fills.filter((fill) => fill.width === 1 && fill.height === 1 && overlaps(fill, chip));
    return [0, 1, 2].map((person) => {
      const left = chip.x + 4 + person * 8;
      const own = pixels.filter((pixel) => pixel.x >= left && pixel.x < left + 7);
      const top = Math.min(...own.map((pixel) => pixel.y));
      return Array.from({ length: 7 }, (_, row) => own.filter((pixel) => pixel.y === top + row).map((pixel) => pixel.colour));
    });
  };

  it('throws its arms up on a roar, a hand either side of every head', () => {
    for (const person of crowdRows('roar')) {
      expect(person[0].filter((colour) => colour === SKIN)).toHaveLength(2);
    }
    for (const person of crowdRows('ooh')) {
      expect(person[0].filter((colour) => colour === SKIN)).toHaveLength(0);
    }
  });

  it('has every mouth open on an ooh and a gasp, and shut in a hush', () => {
    const mouths = (cry: 'hush' | 'ooh' | 'gasp') => crowdRows(cry).map((person) => person[3].filter((colour) => colour !== SKIN).length);
    expect(mouths('ooh')).toEqual([1, 1, 1]);
    expect(mouths('gasp')).toEqual([1, 1, 1]);
    expect(mouths('hush')).toEqual([0, 0, 0]);
  });
});

describe('RaidHud stands crowd over a figure', () => {
  it('stays solid, as the word does: only the paper fades', () => {
    const { scene, fills } = stubScene(400);
    const hud = new RaidHud(scene);
    const state = { ...STATE, compass: null, weather: null, place: null, stands: { cry: 'ooh' as const, ageMs: 1_000 } };
    hud.render(state, 0);
    const chip = hud.occupied[1];
    hud.render({ ...state, behind: [{ x: chip.x + 2, y: chip.y + 2, width: 16, height: 24 }] }, 0);
    const people = fills.filter((fill) => fill.width === 1 && fill.height === 1 && overlaps(fill, chip));
    expect(people.length).toBeGreaterThan(0);
    expect(new Set(people.map((pixel) => pixel.alpha))).toEqual(new Set([1]));
    expect(fills.some((fill) => fill.width > 1 && overlaps(fill, chip) && fill.alpha === SEEN_THROUGH_ALPHA)).toBe(true);
  });
});

describe('RaidHud place board (the first session\'s look, 7 Dec 2026)', () => {
  const found = { words: '+ POTION', icon: 'potion', ageMs: 1_000 };
  const render = (drop: number) => {
    const stub = stubScene(400);
    const hud = new RaidHud(stub.scene);
    hud.render({ ...STATE, weather: null, place: { name: 'THE LAMMAS', drop }, found }, 0);
    // The clock is seated first, and the compass under it; then the column: the board, and the find under it.
    const [, board, find] = hud.occupied.filter((rect) => rect !== dialIn(hud));
    return { ...stub, board, find };
  };

  it('names the place on the harbour\'s map-name board: its wood, and the pale rule a pixel inside it', () => {
    const { fills, board } = render(1);
    expect(board.y).toBe(4);
    const wood = fills.filter((fill) => fill.colour === PLACE_BOARD_WOOD && overlaps(fill, board));
    const rule = fills.filter((fill) => fill.colour === PLACE_BOARD_RULE && overlaps(fill, board));
    expect(wood).toHaveLength(4);
    expect(rule).toEqual([
      { x: board.x + 2, y: board.y + 2, width: board.width - 4, height: 1, alpha: 1, colour: PLACE_BOARD_RULE },
      { x: board.x + 2, y: board.y + board.height - 3, width: board.width - 4, height: 1, alpha: 1, colour: PLACE_BOARD_RULE },
      { x: board.x + 2, y: board.y + 3, width: 1, height: board.height - 6, alpha: 1, colour: PLACE_BOARD_RULE },
      { x: board.x + board.width - 3, y: board.y + 3, width: 1, height: board.height - 6, alpha: 1, colour: PLACE_BOARD_RULE },
    ]);
  });

  it('drops in from above the screen to its seat, and nothing under it moves while it does', () => {
    const rested = render(1);
    const dropping = render(0.5);
    expect(dropping.board.y).toBeLessThan(rested.board.y);
    expect(dropping.board.y + dropping.board.height).toBeGreaterThan(0);
    expect(dropping.find).toEqual(rested.find);
  });

  it('stays solid over a figure, as the harbour\'s board does, where the clock beside it fades', () => {
    const stub = stubScene(400);
    const hud = new RaidHud(stub.scene);
    hud.render({ ...STATE, weather: null, place: { name: 'THE WEST BANK', drop: 1 }, found }, 0);
    const [clock, board] = hud.occupied.filter((rect) => rect !== dialIn(hud));
    hud.render({ ...STATE, weather: null, place: { name: 'THE WEST BANK', drop: 1 }, found, behind: [{ ...board }, { ...clock }] }, 0);
    expect(new Set(stub.fills.filter((fill) => overlaps(fill, board)).map((fill) => fill.alpha))).toEqual(new Set([1]));
    expect(stub.fills.some((fill) => overlaps(fill, clock) && fill.alpha === SEEN_THROUGH_ALPHA)).toBe(true);
  });

  it('is not drawn at all before it has begun to drop', () => {
    const { texts } = render(0);
    expect(texts.find((text) => text.lines[0] === 'THE LAMMAS')?.visible).toBe(false);
  });
});

describe('the clock and the compass on a phone (the launch morning, 11 Dec 2026: under 3 mm on an upright phone)', () => {
  it('are drawn twice over wherever a game pixel is under two CSS pixels, and once where it is not', () => {
    // An upright phone's stage is one CSS pixel a game pixel, one on its side a third more.
    expect(instrumentScale(1)).toBe(2);
    expect(instrumentScale(4 / 3)).toBe(2);
    expect(instrumentScale(0.8)).toBe(2);
    // A desktop's is two or more.
    expect(instrumentScale(2)).toBe(1);
    expect(instrumentScale(3)).toBe(1);
    expect(instrumentScale(undefined)).toBe(1);
  });

  it('draws the dial twice the size on an upright phone, every pixel of it a whole two by two, its right edge still on the clock\'s', () => {
    const { scene, fills, texts } = stubScene(390, 1);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0);
    const clock = hud.occupied[0];
    const dial = dialIn(hud, 2);

    expect(dial).toBeDefined();
    expect(dial.x + dial.width).toBe(clock.x + clock.width);
    expect(dial.y).toBeGreaterThan(clock.y + clock.height);
    // The corner's margin doubles with it, so the instrument stands as far in, by its own measure, as on a desktop.
    expect(clock.x + clock.width).toBe(390 - 8);
    const inDial = fills.filter((fill) => overlaps(fill, dial));
    expect(inDial.length).toBeGreaterThan(0);
    expect(inDial.every((fill) => fill.width === 2 && fill.height === 2 && fill.x % 2 === 0 && fill.y % 2 === 0)).toBe(true);
    // The time is set twice over, on whole pixels, and the left column's words are not.
    const clockText = texts.find((text) => text.lines[0] === STATE.clock.label)!;
    expect(clockText.scale).toBe(2);
    expect(clockText.x % 2).toBe(0);
    expect(texts.find((text) => text.lines[0] === 'RAIN')!.scale).toBe(1);
  });

  it('draws the plate of what it is after twice over too, the picture on it scaled with it', () => {
    const { scene, images } = stubScene(390, 1);
    const hud = new RaidHud(scene);
    hud.render({ ...STATE, compass: { mode: 'job', point: 2, picture: { icon: 'contract-recover' } } }, 0);
    const plate = plateIn(hud, 2);
    expect(plate).toBeDefined();
    expect(images).toEqual([expect.objectContaining({ visible: true, x: plate.x + 4, y: plate.y + 4, scale: 2 })]);
    expect(overlaps(plate, dialIn(hud, 2))).toBe(false);
  });

  it('is the size it always was on a desktop', () => {
    const { scene } = stubScene(400, 3);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0);
    expect(dialIn(hud)).toBeDefined();
    expect(hud.occupied[0].x + hud.occupied[0].width).toBe(400 - 4);
  });

  it('keeps every chip of the left column clear of it: one that would reach across steps down past it', () => {
    const { scene } = stubScene(320, 1);
    const hud = new RaidHud(scene);
    // Four friends' names, the widest of them most of the way across the smallest stage.
    const friend = ['WITH ' + 'A'.repeat(50), 'B', 'C', 'D'];
    hud.render({ ...STATE, compass: { mode: 'job', point: 2, picture: { icon: 'contract-recover' } }, friend }, 0);
    const corner = [hud.occupied[0], dialIn(hud, 2), plateIn(hud, 2)];
    const column = hud.occupied.filter((rect) => !corner.includes(rect));
    expect(column.length).toBeGreaterThanOrEqual(3);
    for (const chip of column) {
      for (const taken of corner) {
        expect(overlaps(chip, taken)).toBe(false);
      }
    }
    // And they still read down in order, none over another.
    for (let index = 1; index < column.length; index += 1) {
      expect(overlaps(column[index], column[index - 1])).toBe(false);
    }
  });
});

describe('the pack on a find\'s chip, filling like a jar (usability re-test, 15 Dec 2026)', () => {
  const rawState: RaidHudState = { ...STATE, compass: null, weather: null, place: null };
  const jarImages = (images: ReturnType<typeof stubScene>['images']) =>
    images.filter((image) => image.texture === iconTextureKey('raid-pack') && image.visible);
  const flyer = (images: ReturnType<typeof stubScene>['images']) =>
    images.find((image) => image.texture === iconTextureKey('potion'));

  it('throws the find off the head into the pack, then fills the pack to its new level', () => {
    const { scene, images } = stubScene(320);
    const hud = new RaidHud(scene);
    const jar = { pack: 'raid-pack' as const, fill: { before: 0, after: 0.5 }, from: { x: 160, y: 100 } };
    const found = (ageMs: number) => ({ words: '+ POTION', icon: 'potion', ageMs, jar });

    hud.render({ ...rawState, found: found(0) }, 0);
    // In the air at the head; the pack, empty, is all room.
    expect(flyer(images)).toEqual(expect.objectContaining({ visible: true, x: 152, y: 92 }));
    const [room] = jarImages(images);
    expect(jarImages(images)).toHaveLength(1);
    expect(room.alpha).toBeLessThan(1);
    const seat = { x: room.x, y: room.y };

    hud.render({ ...rawState, found: found(1_000) }, 1_000);
    // Landed: gone from the air, and the pack half bright - seven of the
    // thirteen painted rows (1 to 13), from the bottom up.
    expect(flyer(images)?.visible).toBe(false);
    const shown = jarImages(images);
    expect(shown).toHaveLength(2);
    const fill = shown.find((image) => image.alpha === 1)!;
    expect(fill.crop).toEqual({ x: 0, y: 7, width: 16, height: 9 });
    expect(shown.find((image) => image.alpha < 1)!.crop).toEqual({ x: 0, y: 0, width: 16, height: 7 });
    expect({ x: fill.x, y: fill.y }).toEqual(seat);
  });

  it('shakes its head at a find it has no room for, and nothing flies', () => {
    const { scene, images } = stubScene(320);
    const hud = new RaidHud(scene);
    const jar = { pack: 'raid-pack' as const, fill: { before: 1, after: 1 }, refused: true };
    const refused = (ageMs: number) => ({ words: 'NO ROOM FOR POTION: [B] PACK', icon: 'potion', ageMs, jar });
    const xs = [0, 60, 120, 1_000].map((ageMs) => {
      hud.render({ ...rawState, found: refused(ageMs) }, ageMs);
      expect(flyer(images)?.visible ?? false).toBe(false);
      // Full to the top: all bright.
      expect(jarImages(images).map((image) => image.alpha)).toEqual([1]);
      return jarImages(images)[0].x;
    });
    expect(new Set(xs.slice(0, 3)).size).toBe(2);
    expect(xs[3]).toBe((xs[0] + xs[1]) / 2);
  });

  it('flies a caught Pokémon in as its party icon', () => {
    const { scene, images } = stubScene(320);
    const hud = new RaidHud(scene);
    const jar = { pack: 'raid-pack' as const, fill: { before: 0.25, after: 0.5 }, from: { x: 160, y: 100 } };
    hud.render({ ...rawState, found: { words: '+ MEOWTH', icon: '', pokemon: 'meowth', ageMs: 0, jar } }, 0);
    const meowth = images.find((image) => image.texture === POKEMON_ICON_TEXTURE && image.visible);
    expect(meowth).toEqual(expect.objectContaining({ frame: pokemonIconFrames('meowth')[0], x: 144, y: 84 }));
  });

  it('shows the find\'s own icon where there is no pack to show', () => {
    const { scene, images } = stubScene(320);
    const hud = new RaidHud(scene);
    hud.render({ ...rawState, found: { words: '+ POTION', icon: 'potion', ageMs: 1_000 } }, 0);
    expect(images.filter((image) => image.visible).map((image) => image.texture)).toEqual([iconTextureKey('potion')]);
  });
});

describe('RaidHud when something is done to the clock (ui/reactions.ts)', () => {
  const clockOf = (hud: RaidHud): Rect => hud.occupied.find((chip) => chip.x > 200 && chip.y < 20)!;

  it('swells its paper out past its edge for a thump, and moves nothing', () => {
    const { scene, fills, texts } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0);
    const before = [...hud.occupied];
    const clock = clockOf(hud);
    const words = texts.find((text) => text.lines[0] === 'RAID 4:55')!;
    const at = { x: words.x, y: words.y };
    expect(fills.some((fill) => fill.x < clock.x && fill.x + fill.width > clock.x + clock.width)).toBe(false);
    hud.render({ ...STATE, clockBlow: { swell: 2 } }, 0);
    expect(fills.some((fill) => fill.x < clock.x && fill.x + fill.width > clock.x + clock.width)).toBe(true);
    expect({ x: words.x, y: words.y }).toEqual(at);
    expect(hud.occupied).toEqual(before);
  });

  it('drops the price down past the compass to clear ground, and takes it away with the blow', () => {
    const { scene, texts } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render({ ...STATE, clockBlow: { red: true, price: { words: '-0:40', fallen: 0 } } }, 0);
    const price = texts.find((text) => text.lines[0] === '-0:40')!;
    const from = price.y;
    const clock = clockOf(hud);
    expect(from).toBeGreaterThan(clock.y);
    expect(from).toBeLessThan(clock.y + clock.height);
    hud.render({ ...STATE, clockBlow: { red: true, price: { words: '-0:40', fallen: 1 } } }, 16);
    const dial = dialIn(hud);
    expect(price.y).toBeGreaterThan(dial.y + dial.height);
    expect(price.y).toBeLessThan(dial.y + dial.height + 10);
    hud.render(STATE, 32);
    expect(price.visible).toBe(false);
  });

  it('is solid while it lasts, whoever stands behind the clock, and seen through again after', () => {
    const { scene, fills } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render(STATE, 0);
    const clock = clockOf(hud);
    const faint = () => fills.some((fill) => overlaps(fill, clock) && fill.alpha < 1);
    const behind = [{ x: clock.x + 4, y: clock.y + clock.height - 4, width: 16, height: 24 }];
    hud.render({ ...STATE, behind, clockBlow: { swell: 1 } }, 0);
    expect(faint()).toBe(false);
    hud.render({ ...STATE, behind }, 16);
    expect(faint()).toBe(true);
  });

  it('stands its few words on the clock\'s left, clear of BLUE\'s starter', () => {
    const { scene, texts } = stubScene(400);
    const hud = new RaidHud(scene);
    hud.render({ ...STATE, clockBlow: { words: 'OUT BY 0:00!' } }, 0);
    const clock = clockOf(hud);
    const words = hud.occupied.at(-1)!;
    const beside = hud.occupied.filter((chip) => chip !== clock && chip.y === clock.y && chip.x > 60 && chip.x < clock.x);
    expect(texts.some((text) => text.visible && text.lines[0] === 'OUT BY 0:00!')).toBe(true);
    expect(beside).toHaveLength(1);
    expect(beside[0].x + beside[0].width).toBeLessThan(clock.x);
    expect(words).toBeDefined();
    hud.render(STATE, 16);
    expect(texts.some((text) => text.visible && text.lines[0] === 'OUT BY 0:00!')).toBe(false);
  });
});

/** Raid three's clock taking in the time it has gained (`ui/woundClock.ts`). */
describe('the clock being wound up', () => {
  const state: RaidHudState = { ...STATE, compass: null, weather: null, place: null };
  const from = { x: 160, y: 100 };

  it('is given its time off the head, and it lands on its own last digit', () => {
    const { scene, texts } = stubScene(320);
    const hud = new RaidHud(scene);
    const gift = (flown: number) => ({ gained: false, swell: 0, gift: { words: '+2:30', from, flown } });
    hud.render({ ...state, clockWound: gift(0) }, 0);
    const words = texts.at(-1)!;
    expect(words.lines).toEqual(['+2:30']);
    // Stood on the head, its middle over it.
    expect(words.x).toBeLessThan(from.x);
    expect(words.y).toBeLessThan(from.y);
    hud.render({ ...state, clockWound: gift(1) }, 900);
    const clock = texts[0];
    expect(words.y).toBe(clock.y);
    const right = (text: (typeof texts)[number]) => text.x + text.lines[0].length * 5 + text.strokeThickness;
    expect(Math.abs(right(words) - right(clock))).toBeLessThanOrEqual(2);
    hud.render({ ...state, clockWound: { gained: true, swell: 0, gift: null } }, 1_000);
    expect(words.visible).toBe(false);
  });

  it('stands out past its own edge as it is wound, its digits never moving', () => {
    const { scene, texts, fills } = stubScene(320);
    const hud = new RaidHud(scene);
    const drawn = (swell: number) => {
      hud.render({ ...state, clockWound: { gained: true, swell, gift: null } }, 0);
      return { left: Math.min(...fills.map((fill) => fill.x)), x: texts[0].x, y: texts[0].y };
    };
    const still = drawn(0);
    expect(drawn(2)).toEqual({ ...still, left: still.left - 2 });
  });
});
