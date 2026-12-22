import { describe, expect, it } from 'vitest';
import { getSpeciesById } from '../pokemon/species';
import { DEEP_WATER_SLOTS, FISHING_WATER_SLOTS } from '../world/generated/fishingWaters';
import { BASE_STAGE_HEIGHT, MAX_UPRIGHT_STAGE_HEIGHT } from '../display/stage';
import { orbiterReach } from '../film/orbiter';
import { OVERVIEW_BAR_HEIGHT } from './valeOverview';
import {
  BAND_ZOOM,
  FAR_SHOWS_FROM_ZOOM,
  FLY_SPEED,
  PANORAMA,
  GUTTER_MIN,
  HOLD_TO_SEE_MS,
  LOG_WELL,
  MORNING_ENDS_AT,
  MOST_OF_A_KIND,
  SEA_EDGE,
  SEA_HOURS,
  SEA_LIFE,
  SHIP_EVERY_MS,
  SIGHTINGS_PER_LOOK,
  SIGHTS_SLACK,
  SKY_LIFE,
  SKY_PASSES,
  SKY_ROUND_MS,
  ZOOM_STEPS,
  aimRange,
  closeEnoughAt,
  companyAt,
  crossingMs,
  heldFor,
  lensFor,
  logbookLayout,
  nextZoom,
  poseAt,
  rollSea,
  rollSky,
  seaHourAt,
  showsAt,
  swoopAt,
  travel,
  turnBehind,
  waterlineOf,
  type SeaSighting,
  shipAt,
} from './seaTelescope';

/** A repeatable stand-in for Math.random. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe("THE POINT's coin telescope: what is out at sea", () => {
  const harbourSea = [
    ...FISHING_WATER_SLOTS.sea.oldRod,
    ...FISHING_WATER_SLOTS.sea.goodRod,
    ...DEEP_WATER_SLOTS.sea.superRod,
    ...DEEP_WATER_SLOTS.sea.surfing,
  ].map((slot) => slot.speciesId);

  it("holds every kind the harbour's own sea holds, out at every hour but the dark", () => {
    for (const kind of new Set(harbourSea)) {
      const row = SEA_LIFE.find((each) => each.speciesId === kind);
      expect(row, kind).toBeDefined();
      for (const hour of ['morning', 'day', 'evening'] as const) expect(row!.hours[hour] ?? 0, `${kind} in the ${hour}`).toBeGreaterThan(0);
    }
  });

  it('is all Kanto kinds the Pokédex counts, each once, and never a legend', () => {
    const legends = ['articuno', 'zapdos', 'moltres', 'mewtwo', 'mew'];
    const kinds = [...SEA_LIFE, ...SKY_LIFE].map((each) => each.speciesId);
    expect(new Set(kinds).size).toBe(kinds.length);
    for (const kind of kinds) {
      const species = getSpeciesById(kind);
      expect(species, kind).toBeDefined();
      expect(species!.dexId).toBeGreaterThan(0);
      expect(species!.dexId).toBeLessThanOrEqual(151);
      expect(legends).not.toContain(kind);
    }
  });

  it('keeps flyers in the sky and swimmers on the water', () => {
    for (const kind of SEA_LIFE) expect(['glide', 'flutter'], kind.speciesId).not.toContain(kind.motion);
    for (const kind of SKY_LIFE) expect(['glide', 'flutter']).toContain(kind.motion);
  });

  it('gives each hour a company of its own, busy enough for a mix', () => {
    const companies = SEA_HOURS.map((hour) => [...companyAt(SEA_LIFE, hour), ...companyAt(SKY_LIFE, hour)].map((kind) => kind.speciesId).sort().join());
    expect(new Set(companies).size).toBe(SEA_HOURS.length);
    for (const hour of SEA_HOURS) {
      expect(companyAt(SEA_LIFE, hour).filter((kind) => kind.band === 'near').length, hour).toBeGreaterThanOrEqual(7);
      expect(companyAt(SEA_LIFE, hour).filter((kind) => kind.band === 'far').length, hour).toBeGreaterThanOrEqual(3);
      expect(companyAt(SKY_LIFE, hour).length, hour).toBeGreaterThanOrEqual(2);
    }
    // At night the sleepers are asleep, and the stars are out.
    const night = companyAt(SEA_LIFE, 'night').map((kind) => kind.speciesId);
    expect(night).not.toContain('magikarp');
    expect(night).toContain('staryu');
    expect(companyAt(SKY_LIFE, 'night').map((kind) => kind.speciesId)).toContain('zubat');
    expect(companyAt(SKY_LIFE, 'day').map((kind) => kind.speciesId)).not.toContain('zubat');
  });

  it('tells the morning from the evening, by the clock', () => {
    const at = (hours: number): Date => new Date(2026, 10, 28, hours, 30);
    expect(seaHourAt(at(6))).toBe('morning');
    expect(seaHourAt(at(8))).toBe('morning');
    expect(seaHourAt(at(MORNING_ENDS_AT))).toBe('day');
    expect(seaHourAt(at(15))).toBe('day');
    expect(seaHourAt(at(19))).toBe('evening');
    expect(seaHourAt(at(23))).toBe('night');
    expect(seaHourAt(at(2))).toBe('night');
  });

  it('rolls a look of so many near and far, a mix of kinds across the whole width, with one near in the middle', () => {
    for (const hour of SEA_HOURS) {
      for (let seed = 1; seed <= 100; seed += 1) {
        const sea = rollSea(hour, seeded(seed));
        expect(sea.filter((each) => each.band === 'near')).toHaveLength(SIGHTINGS_PER_LOOK.near);
        expect(sea.filter((each) => each.band === 'far')).toHaveLength(SIGHTINGS_PER_LOOK.far);
        const counts = new Map<string, number>();
        for (const each of sea) {
          counts.set(each.speciesId, (counts.get(each.speciesId) ?? 0) + 1);
          expect(each.x).toBeGreaterThanOrEqual(0);
          expect(each.x).toBeLessThan(PANORAMA.width);
          expect(each.dexId).toBe(getSpeciesById(each.speciesId)?.dexId);
          expect(companyAt(SEA_LIFE, hour).some((kind) => kind.speciesId === each.speciesId && kind.band === each.band)).toBe(true);
        }
        expect(Math.max(...counts.values())).toBeLessThanOrEqual(MOST_OF_A_KIND);
        // Every kind out at the hour in a band is on the water before any is out twice.
        for (const band of ['near', 'far'] as const) {
          const pool = companyAt(SEA_LIFE, hour).filter((kind) => kind.band === band).length;
          const kinds = new Set(sea.filter((each) => each.band === band).map((each) => each.speciesId)).size;
          expect(kinds).toBe(Math.min(pool, SIGHTINGS_PER_LOOK[band]));
        }
        const lane = PANORAMA.width / sea.length;
        const middle = sea.find((each) => each.band === 'near')!;
        expect(Math.floor(middle.x / lane)).toBe(Math.floor(sea.length / 2));
      }
    }
  });

  it("shows every kind of the hour's company over enough looks, and nothing else", () => {
    for (const hour of SEA_HOURS) {
      const met = new Set<string>();
      const rng = seeded(7);
      for (let look = 0; look < 400; look += 1) {
        const sea = rollSea(hour, rng);
        [...sea, ...rollSky(hour, sea.length, rng)].forEach((each) => met.add(each.speciesId));
      }
      expect([...met].sort()).toEqual([...companyAt(SEA_LIFE, hour), ...companyAt(SKY_LIFE, hour)].map((kind) => kind.speciesId).sort());
    }
  });

  it('flies something across the sky now and then: a pass or two a round, never most of the time', () => {
    for (const hour of SEA_HOURS) {
      for (let seed = 1; seed <= 50; seed += 1) {
        const sky = rollSky(hour, 100, seeded(seed));
        expect(sky.length).toBeGreaterThan(0);
        expect(sky.every((each, index) => each.id === 100 + index && each.band === 'sky')).toBe(true);
        let flying = 0;
        let ticks = 0;
        for (let ms = 0; ms < SKY_ROUND_MS * 2; ms += 250) {
          ticks += 1;
          const inView = sky.some((each) => {
            const pose = poseAt(each, ms);
            // In a 1x glass held on the middle of the sea.
            return pose.shown > 0 && Math.abs(pose.x - PANORAMA.width / 2) < 200;
          });
          if (inView) flying += 1;
        }
        expect(flying / ticks, `${hour} ${seed}`).toBeGreaterThan(0.05);
        expect(flying / ticks, `${hour} ${seed}`).toBeLessThan(0.5);
      }
    }
  });

  it('flies a flyer clean across, in the sky, in at one end and out at the other, and back the next round', () => {
    const [flyer] = rollSky('day', 0, seeded(3));
    const span = crossingMs(flyer.motion);
    const along = Array.from({ length: 200 }, (_tick, index) => poseAt(flyer, flyer.startMs + (span * index) / 199));
    expect(along.every((pose) => pose.shown === 1 && pose.waterline < PANORAMA.horizon)).toBe(true);
    const [first, last] = [along[0], along[along.length - 1]];
    expect(Math.min(first.x, last.x)).toBeLessThan(0);
    expect(Math.max(first.x, last.x)).toBeGreaterThan(PANORAMA.width);
    expect(poseAt(flyer, flyer.startMs - 10).shown).toBe(0);
    const next = poseAt(flyer, SKY_ROUND_MS + flyer.startMs + 1000);
    expect(next.flip).toBe(!poseAt(flyer, flyer.startMs + 1000).flip);
  });
});

describe("THE POINT's coin telescope: the brass round the glass", () => {
  it('leaves room either side of the glass at every stage size', () => {
    for (const [width, height] of [[320, 240], [360, 240], [400, 256]]) {
      const lens = lensFor(width, height - 16);
      expect(lens.x - lens.radius, `${width}`).toBeGreaterThanOrEqual(GUTTER_MIN);
      expect(lens.y + lens.radius).toBeLessThanOrEqual(height - 16);
    }
  });

  it('fits a well for every kind on the page, inside the room left of the glass and above the keys', () => {
    for (const [width, height] of [[320, 240], [400, 256]]) {
      const lens = lensFor(width, height - 16);
      // The most kinds a look can have out, at its busiest hour.
      const most = Math.max(
        ...SEA_HOURS.map(
          (hour) =>
            Math.min(SIGHTINGS_PER_LOOK.near, companyAt(SEA_LIFE, hour).filter((kind) => kind.band === 'near').length) +
            Math.min(SIGHTINGS_PER_LOOK.far, companyAt(SEA_LIFE, hour).filter((kind) => kind.band === 'far').length) +
            Math.min(SKY_PASSES.length, companyAt(SKY_LIFE, hour).length),
        ),
      );
      const { page, wells } = logbookLayout(lens, most);
      expect(wells).toHaveLength(most);
      expect(page.x + page.width).toBeLessThanOrEqual(lens.x - lens.radius);
      expect(page.y + page.height).toBeLessThanOrEqual(height - 16);
      for (const well of wells) {
        expect(well.x).toBeGreaterThan(page.x);
        expect(well.x + LOG_WELL).toBeLessThan(page.x + page.width);
        expect(well.y + LOG_WELL).toBeLessThan(page.y + page.height);
      }
      const keys = new Set(wells.map((well) => `${well.x},${well.y}`));
      expect(keys.size).toBe(most);
    }
  });
});

describe("THE POINT's coin telescope: how each kind is seen", () => {
  const sighting = (motion: SeaSighting['motion'], band: SeaSighting['band'] = 'near'): SeaSighting => ({
    id: 0,
    speciesId: 'magikarp',
    dexId: 129,
    band,
    motion,
    x: 600,
    depth: 0.5,
    heading: 1,
    phaseMs: 0,
    startMs: 0,
  });

  it('keeps every pose on the sea, and never more than all of a body out of the water', () => {
    for (const motion of ['drift', 'leap', 'bob', 'breach', 'perch'] as const) {
      for (const band of ['near', 'far'] as const) {
        for (let ms = 0; ms < 60_000; ms += 37) {
          const pose = poseAt(sighting(motion, band), ms);
          expect(pose.shown, `${motion} at ${ms}`).toBeGreaterThanOrEqual(0);
          expect(pose.shown, `${motion} at ${ms}`).toBeLessThanOrEqual(1);
          expect(pose.x).toBeGreaterThanOrEqual(0);
          expect(pose.x).toBeLessThan(PANORAMA.width);
          expect(pose.waterline).toBeGreaterThan(PANORAMA.horizon);
          expect(pose.waterline).toBeLessThan(PANORAMA.height);
        }
      }
    }
  });

  it('brings every kind up out of the water within a cycle, so a look can always find it', () => {
    for (const motion of ['drift', 'leap', 'bob', 'breach', 'perch'] as const) {
      const up = Array.from({ length: 1100 }, (_tick, index) => poseAt(sighting(motion), index * 10).shown);
      expect(Math.max(...up), motion).toBeGreaterThanOrEqual(0.5);
    }
  });

  it('leaps a Magikarp clean out of the water, and breaches a Gyarados', () => {
    const leaps = Array.from({ length: 480 }, (_tick, index) => poseAt(sighting('leap'), index * 10));
    expect(leaps.some((pose) => pose.lift > 0 && pose.shown === 1)).toBe(true);
    expect(leaps.some((pose) => pose.splash?.kind === 'splash')).toBe(true);
    expect(leaps.some((pose) => pose.splash?.kind === 'ring')).toBe(true);
    const breach = Array.from({ length: 1000 }, (_tick, index) => poseAt(sighting('breach'), index * 10));
    expect(breach.some((pose) => pose.shown === 1 && pose.lift > 0)).toBe(true);
  });

  it('puts the far band by the horizon and the near band below it', () => {
    expect(waterlineOf('far', 1)).toBeLessThan(waterlineOf('near', 0));
    expect(waterlineOf('near', 0)).toBeLessThan(waterlineOf('near', 1));
  });

  it('brings the middle of the glass to anything it can hold, in a view of any height', () => {
    // Every height the stage can be, a wide window's to a phone held upright, less the keys along the foot.
    const views = [...Array(MAX_UPRIGHT_STAGE_HEIGHT - BASE_STAGE_HEIGHT + 1).keys()].map((index) => BASE_STAGE_HEIGHT + index - OVERVIEW_BAR_HEIGHT);
    const lives = SEA_HOURS.flatMap((hour) => [1, 2, 3].flatMap((seed) => {
      const sea = rollSea(hour, seeded(seed));
      return [...sea, ...rollSky(hour, sea.length, seeded(seed))];
    }));
    const missed: string[] = [];
    for (const zoom of ZOOM_STEPS) {
      // The highest and lowest foot of a body held at this zoom, where the glass's middle holds it whatever its size.
      const feet = lives
        .filter((each) => closeEnoughAt(each.band, zoom))
        .flatMap((life) => [...Array(SKY_ROUND_MS / 250).keys()].map((step) => poseAt(life, step * 250)).filter((pose) => pose.shown > 0).map((pose) => pose.waterline - pose.lift));
      if (feet.length === 0) continue;
      const [highest, lowest] = [Math.min(...feet), Math.max(...feet)];
      for (const view of views) {
        const { top, bottom } = aimRange(zoom, view / 2 / zoom);
        if (highest < top || lowest > bottom) missed.push(`zoom ${zoom}, ${view} tall: the glass's middle reaches ${top} to ${bottom}, the life held at it ${highest} to ${lowest}`);
      }
    }
    expect(missed.slice(0, 5)).toEqual([]);
    // With nothing to hold, the glass stays on the picture; and it never leaves it further than it must.
    for (const view of views) {
      const half = view / 2;
      expect(aimRange(1, half)).toEqual(half * 2 >= PANORAMA.height ? { top: PANORAMA.height / 2, bottom: PANORAMA.height / 2 } : { top: half, bottom: PANORAMA.height - half });
      expect(aimRange(2, half / 2).top).toBe(Math.min(half / 2, PANORAMA.height / 2));
    }
  });

  it('shows the far band only zoomed in, and counts each band only close enough', () => {
    expect(showsAt('near', 1)).toBe(true);
    expect(showsAt('far', 1)).toBe(false);
    expect(showsAt('far', FAR_SHOWS_FROM_ZOOM)).toBe(true);
    expect(showsAt('sky', 1)).toBe(true);
    expect(closeEnoughAt('sky', 2)).toBe(false);
    expect(closeEnoughAt('sky', BAND_ZOOM.sky)).toBe(true);
    expect(closeEnoughAt('near', 1)).toBe(false);
    expect(closeEnoughAt('near', BAND_ZOOM.near)).toBe(true);
    expect(closeEnoughAt('far', 2)).toBe(false);
    expect(closeEnoughAt('far', BAND_ZOOM.far)).toBe(true);
  });

  it('holds a sighting while it is in the sights, and lets it go twice as fast', () => {
    expect(heldFor(0, true, 100)).toBe(100);
    expect(heldFor(300, false, 100)).toBe(100);
    expect(heldFor(100, false, 100)).toBe(0);
  });

  it('steps the zoom in, round to the whole sea on Z, and stops at the ends on the wheel', () => {
    expect(ZOOM_STEPS).toEqual([1, 2, 4]);
    expect(nextZoom(1, 1, true)).toBe(2);
    expect(nextZoom(2, 1, true)).toBe(4);
    expect(nextZoom(4, 1, true)).toBe(1);
    expect(nextZoom(4, 1, false)).toBe(4);
    expect(nextZoom(1, -1, false)).toBe(1);
    expect(nextZoom(4, -1, false)).toBe(2);
  });
});

describe("THE POINT's coin telescope: the camera's way down", () => {
  it('starts as the harbour is and ends close in, turned right round behind somebody facing the sea', () => {
    const turn = turnBehind('down');
    expect(turn).toBeCloseTo(Math.PI);
    expect(swoopAt(0, turn)).toEqual({ zoom: 1, rotation: 0 });
    const end = swoopAt(1, turn);
    expect(end.zoom).toBe(4);
    expect(end.rotation).toBeCloseTo(Math.PI);
  });

  it('starts from the harbour drawn twice over on a phone held upright, and ends as close in as anywhere', () => {
    const turn = turnBehind('down');
    expect(swoopAt(0, turn, 2)).toEqual({ zoom: 2, rotation: 0 });
    expect(swoopAt(1, turn, 2).zoom).toBe(swoopAt(1, turn).zoom);
    let last = swoopAt(0, turn, 2);
    for (let step = 1; step <= 100; step += 1) {
      const now = swoopAt(step / 100, turn, 2);
      expect(now.zoom).toBeGreaterThanOrEqual(last.zoom);
      last = now;
    }
  });

  it('only ever comes in and round, never back', () => {
    let last = swoopAt(0, Math.PI);
    for (let step = 1; step <= 100; step += 1) {
      const now = swoopAt(step / 100, Math.PI);
      expect(now.zoom).toBeGreaterThanOrEqual(last.zoom);
      expect(now.rotation).toBeGreaterThanOrEqual(last.rotation);
      last = now;
    }
  });

  it('turns no way at all for somebody already facing up the screen', () => {
    expect(turnBehind('up')).toBe(0);
  });
});

describe("THE POINT's coin telescope: the ends of the sea", () => {
  it('turns a swimmer back at either end rather than losing it off one and bringing it in at the other', () => {
    let last = travel(600, 0).x;
    for (let distance = 1; distance < PANORAMA.width * 5; distance += 1) {
      const now = travel(600, distance);
      expect(now.x).toBeGreaterThanOrEqual(SEA_EDGE);
      expect(now.x).toBeLessThanOrEqual(PANORAMA.width - SEA_EDGE);
      expect(Math.abs(now.x - last)).toBeLessThanOrEqual(1.0001);
      last = now.x;
    }
    expect(travel(PANORAMA.width - SEA_EDGE - 1, 3).heading).toBe(-1);
    expect(travel(SEA_EDGE + 1, -3).heading).toBe(1);
  });
});

describe("THE POINT's coin telescope: TEAM PLANET, who cannot leave orbit", () => {
  const looks = Array.from({ length: SHIP_EVERY_MS / 100 }, (_look, index) => index * 100);

  it('takes them over the middle of the first look a few seconds in, and inside the glass', () => {
    const middle = looks.filter((ms) => Math.abs((shipAt(ms)?.x ?? 0) - PANORAMA.width / 2) < 20);
    expect(middle[0]).toBeGreaterThan(4000);
    expect(middle[0]).toBeLessThan(9000);
    // A small phone held upright has the smallest glass there is: 375 wide, and under 300 tall.
    const lens = lensFor(375, 280);
    expect(PANORAMA.horizon + 34 - shipAt(middle[0])!.y).toBeLessThan(lens.radius - 20);
  });

  it('keeps them clear of the hills all the way over, and brings them round again', () => {
    for (const ms of looks) {
      const at = shipAt(ms);
      expect(shipAt(ms + SHIP_EVERY_MS)).toEqual(at);
      if (at) expect(at.y).toBeLessThan(PANORAMA.horizon - 25);
    }
    expect(looks.some((ms) => shipAt(ms) === null)).toBe(true);
  });

  it('is quicker than anything that flies, and slower than the glass can be turned at its closest', () => {
    const speed = (shipAt(2000)!.x - shipAt(1000)!.x);
    expect(speed).toBeGreaterThan(Math.max(...Object.values(FLY_SPEED)));
    // 330 screen pixels a second held (`seaTelescopeView.ts`), at four screen pixels to one of the panorama.
    expect(speed).toBeLessThan(330 / 4 / 2);
  });

  it('is nearly held by a glass pointed ahead of it that never moves, and so by one that moves a little', () => {
    const reach = orbiterReach(2);
    const across = (reach.right - reach.left) / 4 + (SIGHTS_SLACK * 2) / 4;
    const passesIn = (across / (shipAt(2000)!.x - shipAt(1000)!.x)) * 1000;
    expect(passesIn).toBeGreaterThan(HOLD_TO_SEE_MS * 0.8);
    expect(passesIn).toBeLessThan(HOLD_TO_SEE_MS);
  });
});
