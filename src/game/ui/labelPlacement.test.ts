import { describe, expect, it } from 'vitest';
import {
  captionBoundsOverRoom,
  NEIGHBOUR_GAP,
  ROOM_OVERHANG,
  SUBJECT_GAP,
  VIEW_INSET,
  explainSeats,
  placeCaptions,
  placeDialog,
  rectsMeet,
  resolveGroups,
  seatingOrder,
  type CaptionRequest,
  type CaptionSurroundings,
  type Rect,
} from './labelPlacement';

/** The base screen: the smallest view any caption has to survive. */
const VIEW: Rect = { x: 0, y: 0, width: 320, height: 240 };
/** Roughly the raid clock, in the corner it always takes. */
const CLOCK: Rect = { x: 264, y: 4, width: 52, height: 16 };
const TILE = 16;

const tile = (x: number, y: number): Rect => ({ x, y, width: TILE, height: TILE });

const request = (overrides: Partial<CaptionRequest> = {}): CaptionRequest => ({
  subject: tile(152, 112),
  width: 60,
  height: 14,
  preferred: 'above',
  ...overrides,
});

const around = (overrides: Partial<CaptionSurroundings> = {}): CaptionSurroundings => ({
  bounds: VIEW,
  furniture: [],
  keepClear: [],
  canopy: [],
  ...overrides,
});

const seat = (one: Partial<CaptionRequest> = {}, surroundings: Partial<CaptionSurroundings> = {}) =>
  placeCaptions([request(one)], around(surroundings))[0];

const rectOf = (placement: { x: number; y: number }, width = 60, height = 14): Rect => ({
  x: placement.x,
  y: placement.y,
  width,
  height,
});

const inside = (rect: Rect, bounds: Rect): boolean =>
  rect.x >= bounds.x &&
  rect.y >= bounds.y &&
  rect.x + rect.width <= bounds.x + bounds.width &&
  rect.y + rect.height <= bounds.y + bounds.height;

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const grown = (rect: Rect, by: number): Rect => ({
  x: rect.x - by,
  y: rect.y - by,
  width: rect.width + by * 2,
  height: rect.height + by * 2,
});

describe('where a map caption is allowed to sit', () => {
  it('sits centred over what it names, a gap clear of it, on the side it prefers', () => {
    expect(seat()).toMatchObject({ x: 130, y: 112 - SUBJECT_GAP - 14, seat: 'above', visible: true });
    expect(seat({ preferred: 'below' })).toMatchObject({
      x: 130,
      y: 128 + SUBJECT_GAP,
      seat: 'below',
    });
  });

  it('slides along its row rather than running off either edge of the view', () => {
    const east = seat({ subject: tile(302, 112) });
    const west = seat({ subject: tile(0, 112) });

    expect(east).toMatchObject({ seat: 'above', x: VIEW.width - VIEW_INSET - 60 });
    expect(west).toMatchObject({ seat: 'above', x: VIEW_INSET });
  });

  it('stays inside the view on a scrolled camera, not inside an assumed origin', () => {
    const scrolled: Rect = { x: 448, y: 96, width: 320, height: 240 };

    const placement = seat({ subject: tile(750, 100) }, { bounds: scrolled });

    expect(placement.visible).toBe(true);
    expect(inside(rectOf(placement), scrolled)).toBe(true);
  });

  it('moves to the other side rather than slide under a HUD chip, or show a sliver beside one', () => {
    // A landmark in the top-right corner: captioned above, it lands under the
    // raid clock and is simply unreadable there.
    const placement = seat({ subject: tile(292, 24) }, { furniture: [CLOCK] });

    expect(placement.seat).toBe('below');
    expect(overlaps(rectOf(placement), grown(CLOCK, NEIGHBOUR_GAP))).toBe(false);
  });

  it('keeps the authored side when moving would gain nothing', () => {
    // A trainer watching north is captioned south of themselves so the caption
    // never covers the watched lane. Nothing here is in the way, so it stays.
    expect(seat({ preferred: 'below' }, { furniture: [CLOCK] }).seat).toBe('below');
    expect(seat({}, { furniture: [CLOCK] }).seat).toBe('above');
  });

  it('never covers what it names, or what its neighbour names', () => {
    // The Floodplain's first screen: the ranger station, and the exit it opens
    // one tile down and to the right. The exit's caption used to sit on the
    // station, flush under the station's own caption.
    const station = request({ subject: tile(160, 64), width: 76, height: 26 });
    const exit = request({ subject: tile(176, 80), width: 140, height: 14 });

    const placements = placeCaptions([station, exit], around());
    const [stationRect, exitRect] = [
      rectOf(placements[0], 76, 26),
      rectOf(placements[1], 140, 14),
    ];

    expect(placements.every((placement) => placement.visible)).toBe(true);
    for (const caption of [stationRect, exitRect]) {
      expect(overlaps(caption, station.subject)).toBe(false);
      expect(overlaps(caption, exit.subject)).toBe(false);
    }
    expect(overlaps(stationRect, grown(exitRect, NEIGHBOUR_GAP))).toBe(false);
  });

  it('never covers map art or a person that has no caption of its own', () => {
    // A cache whose caption, hung above it, would cover the warning sign there.
    const sign = tile(152, 92);
    const figure: Rect = { x: 152, y: 131, width: 16, height: 23 };

    const placement = seat({}, { keepClear: [sign, figure] });

    expect(placement.visible).toBe(true);
    expect(overlaps(rectOf(placement), sign)).toBe(false);
    expect(overlaps(rectOf(placement), figure)).toBe(false);
  });

  /**
   * Writing is drawn beneath figures and a canopy above them, so a caption
   * seated under a crown or a roof is hidden by it. The Floodplain's gatehouse
   * is walked under, and its shut gate's caption read `SLUICE GA` on one side
   * of it and `PER DANE` on the other.
   */
  describe('under a canopy', () => {
    const subject = tile(160, 120);
    // Everything above the subject is roof, as it is over a gatehouse's arch.
    const roof: Rect = { x: 96, y: 40, width: 144, height: 78 };

    it('takes the other side rather than sit under a roof', () => {
      const placement = seat({ subject }, { canopy: [roof] });
      expect(placement.visible).toBe(true);
      expect(placement.seat).toBe('below');
      expect(overlaps(rectOf(placement), roof)).toBe(false);
    });

    it('goes beside its subject when a person stands below it and a roof is above', () => {
      // The gate's own keeper, standing under the gate he holds.
      const keeper: Rect = { x: 160, y: 138, width: 16, height: 23 };
      const placement = seat({ subject, preferred: 'below' }, { canopy: [roof], keepClear: [keeper] });
      expect(placement.visible).toBe(true);
      expect(['left', 'right']).toContain(placement.seat);
      expect(overlaps(rectOf(placement), roof)).toBe(false);
      expect(overlaps(rectOf(placement), keeper)).toBe(false);
    });

    it('slides along its row to clear a single crown, rather than leave the row', () => {
      // One tree's crown over the left of the row above. The centred seat runs
      // under it; the seat slid to line up with the subject's left edge is clear.
      const crown: Rect = { x: 120, y: 96, width: 30, height: 16 };
      const centred = seat({ subject, width: 60 });
      expect(overlaps(rectOf(centred), crown)).toBe(true);

      const placement = seat({ subject, width: 60 }, { canopy: [crown] });
      expect(placement.visible).toBe(true);
      expect(placement.seat).toBe('above');
      expect(placement.x).toBe(subject.x);
      expect(overlaps(rectOf(placement), crown)).toBe(false);
    });

    it('is not drawn rather than cover a person, even when every other seat is under canopy', () => {
      const everywhereElse: Rect[] = [
        roof,
        { x: 0, y: 118, width: 158, height: 40 },
        { x: 178, y: 118, width: 142, height: 40 },
      ];
      const crowd: Rect = { x: 120, y: 138, width: 96, height: 60 };
      expect(seat({ subject }, { canopy: everywhereElse, keepClear: [crowd] }).visible).toBe(false);
    });
  });

  it('can say why each seat was refused, so a missing caption is read rather than guessed at', () => {
    const subject = tile(160, 120);
    const roof: Rect = { x: 96, y: 40, width: 144, height: 78 };
    const keeper: Rect = { x: 160, y: 138, width: 16, height: 23 };
    const seats = explainSeats(request({ subject }), around({ canopy: [roof], keepClear: [keeper, subject] }));
    expect(seats).toHaveLength(12);
    // The authored side is under the roof and nothing else is wrong with it...
    expect(seats[0].seat).toBe('above');
    expect(seats[0].underCanopy).toBeGreaterThan(0);
    expect(seats[0].overMapArt + seats[0].outsideView + seats[0].underHud).toBe(0);
    // ...the other row is over the keeper, not under the roof...
    const below = seats.find((one) => one.seat === 'below')!;
    expect(below.overMapArt).toBeGreaterThan(0);
    expect(below.underCanopy).toBe(0);
    // ...and the seat that placeCaptions takes is the first with nothing against it.
    const clear = seats.findIndex(
      (one) => one.outsideView + one.underHud + one.overMapArt + one.underCanopy + one.againstCaption === 0,
    );
    expect(placeCaptions([request({ subject })], around({ canopy: [roof], keepClear: [keeper] }))[0].candidate).toBe(clear);
  });

  it('is never drawn cut by the edge of the screen, wherever the camera is', () => {
    const subject = tile(400, 300);
    for (let x = 60; x <= 420; x += 7) {
      for (let y = 40; y <= 320; y += 7) {
        const bounds: Rect = { x, y, width: 320, height: 240 };
        const placement = seat({ subject }, { bounds });
        if (placement.visible) {
          expect(inside(rectOf(placement), bounds)).toBe(true);
          expect(overlaps(rectOf(placement), subject)).toBe(false);
        }
      }
    }
  });

  it('leaves with the landmark it names', () => {
    // Pinned to the edge instead, the view fills up with captions for things
    // that are no longer on screen.
    expect(seat({ subject: tile(152, 400) }).visible).toBe(false);
    expect(seat({ subject: tile(900, 112) }).visible).toBe(false);
  });

  it('slides along a row past a crown or a player on the doorstep, when that is all the room it has left', () => {
    // The Pokémon Center from its own step: trees over the roof, the player under the door.
    const building: Rect = { x: 120, y: 60, width: 80, height: 80 };
    const player: Rect = { x: 152, y: 136, width: 16, height: 20 };
    const [placed] = placeCaptions(
      [request({ subject: building, width: 120, height: 33 })],
      around({
        canopy: [{ x: 60, y: 20, width: 200, height: 12 }],
        keepClear: [
          { x: 40, y: 60, width: 70, height: 80 },
          { x: 210, y: 60, width: 70, height: 80 },
          { x: 100, y: 170, width: 70, height: 40 },
        ],
        player: [player],
      }),
    );
    expect(placed.visible).toBe(true);
    expect(placed.x).toBe(player.x + player.width + SUBJECT_GAP);
    expect(placed.y).toBe(building.y + building.height + SUBJECT_GAP);
    // With a crown only part of the way along the roof, over the roof beside it comes first.
    const [overRoof] = placeCaptions(
      [request({ subject: building, width: 120, height: 33 })],
      around({ canopy: [{ x: 60, y: 20, width: 100, height: 12 }], keepClear: [{ x: 40, y: 60, width: 70, height: 80 }, { x: 210, y: 60, width: 70, height: 80 }, { x: 100, y: 170, width: 70, height: 40 }], player: [player] }),
    );
    expect(overRoof.visible).toBe(true);
    expect(overRoof.x).toBe(160 + SUBJECT_GAP);
    expect(overRoof.y).toBe(building.y - SUBJECT_GAP - 33);
  });

  it('is not drawn at all when nowhere around its subject is clear', () => {
    const wall: Rect = { x: 0, y: 0, width: 320, height: 240 };

    expect(seat({}, { furniture: [wall] }).visible).toBe(false);
    expect(seat({ width: 400 }).visible).toBe(false);
  });

  /**
   * A boss stands at the gate they hold. Seated in the order they were made,
   * the gate's name took the one clear seat and `CANNOT BE FLED` went undrawn -
   * on two of the Floodplain's three doors.
   */
  describe('a warning and a name that want the same ground', () => {
    // Two subjects side by side, walled in below and beside: the only clear
    // ground is the row above them, and it holds one caption.
    const gate = tile(136, 112);
    const keeper = tile(168, 112);
    const walledIn = { keepClear: [{ x: 0, y: 110, width: 320, height: 130 }] };

    it('seats the warning first, whatever order they were asked for in', () => {
      const [name, warning] = placeCaptions(
        [request({ subject: gate }), request({ subject: keeper, warns: true })],
        around(walledIn),
      );

      expect(warning.visible).toBe(true);
      expect(warning.seat).toBe('above');
      expect(name.visible).toBe(false);
    });

    it('is decided by order alone between two names, as it always was', () => {
      const [first, second] = placeCaptions(
        [request({ subject: gate }), request({ subject: keeper })],
        around(walledIn),
      );

      expect(first.visible).toBe(true);
      expect(second.visible).toBe(false);
    });

    it('hands the placements back in the order they were asked for', () => {
      const [name, warning] = placeCaptions(
        [request({ subject: gate }), request({ subject: keeper, warns: true })],
        around(),
      );

      // The warning is centred over the keeper, and it is the name that gave
      // up the row to fit around it - so each answer is its own request's.
      expect(warning.seat).toBe('above');
      expect(warning.x + 30).toBe(keeper.x + TILE / 2);
      expect(name.seat).toBe('below');
      expect(name.x + 30).toBe(gate.x + TILE / 2);
      expect(overlaps(rectOf(name), grown(rectOf(warning), NEIGHBOUR_GAP))).toBe(false);
    });

    it('keeps the order they were asked for in within warnings and within names', () => {
      const asked = [request(), request({ warns: true }), request(), request({ warns: true })];

      expect(seatingOrder(asked)).toEqual([1, 3, 0, 2]);
    });

    it('seats the name the player is nearest first, and keeps warnings ahead of every name', () => {
      const asked = [
        request({ nearness: 7 }),
        request(),
        request({ nearness: 1 }),
        request({ warns: true, nearness: 9 }),
        request({ nearness: 1 }),
      ];

      expect(seatingOrder(asked)).toEqual([3, 2, 4, 0, 1]);
    });

    it('buys a warning no ground a name could not have: it is still never drawn over a person', () => {
      const everyone: Rect = { x: 0, y: 0, width: 320, height: 240 };

      expect(seat({ warns: true }, { keepClear: [everyone] }).visible).toBe(false);
      expect(seat({ warns: true }, { canopy: [everyone] }).visible).toBe(false);
    });

    describe('between two named bands, as Viridian City’s Lass Ada stands', () => {
      // She watches north up the road between the upper and lower terrace
      // ledges, each captioned across its whole brow and bank, and her watch
      // fills the ground above her. Kept clear of both bands, every seat round
      // her was taken and the toll's price was never drawn at all.
      const lass = { x: 152, y: 110, width: 16, height: 23 };
      const watch: Rect = { x: 152, y: 64, width: 16, height: 46 };
      const upperBand: Rect = { x: 0, y: 32, width: 320, height: 32 };
      const lowerBand: Rect = { x: 0, y: 144, width: 320, height: 32 };
      const ledgeName = (subject: Rect, speaks: boolean): CaptionRequest =>
        request({ subject, width: 90, height: 27, speaks });
      const warning = request({ subject: lass, width: 90, height: 48, preferred: 'below', warns: true });
      // Trees either side of the road, down to the lower band's brow.
      const woods: Rect[] = [
        { x: 0, y: 64, width: 140, height: 70 },
        { x: 180, y: 64, width: 140, height: 70 },
      ];
      const scene = around({ keepClear: [lass, watch, ...woods] });

      it('sits over a name’s ground rather than vanish', () => {
        for (const speaks of [false, true]) {
          const [placement] = placeCaptions(
            [warning, ledgeName(upperBand, speaks), ledgeName(lowerBand, speaks)],
            scene,
          );
          expect(`${speaks}: ${placement.visible}`).toBe(`${speaks}: true`);
          const drawn = rectOf(placement, 90, 48);
          expect(overlaps(drawn, lass)).toBe(false);
          expect(overlaps(drawn, watch)).toBe(false);
        }
      });

      it('leaves that ground to the name when it is only a name', () => {
        const [placement] = placeCaptions(
          [{ ...warning, warns: false }, ledgeName(upperBand, true), ledgeName(lowerBand, true)],
          scene,
        );
        expect(placement.visible).toBe(false);
      });

      it('never sits on another warning’s subject', () => {
        const [placement] = placeCaptions(
          [warning, { ...ledgeName(upperBand, true), warns: true }, { ...ledgeName(lowerBand, true), warns: true }],
          scene,
        );
        expect(placement.visible).toBe(false);
      });
    });
  });

  /**
   * One boss, two doors, one screen. Seated separately the second door's name
   * lost its ground to the first door's and to their keeper's warning, so a
   * stranger drew Route 1's Overlook Steps as a wall.
   */
  describe('two doors held by one keeper', () => {
    const gate = tile(136, 112);
    const steps = tile(184, 128);
    const doors = (overrides: Partial<CaptionRequest> = {}): CaptionRequest[] => [
      request({ subject: gate, group: 'wren' }),
      request({ subject: steps, group: 'wren' }),
      request({ subject: gate, width: 90, speaksFor: 'wren', ...overrides }),
    ];

    it('names both in one caption, seated against the first of them, while both are on screen', () => {
      const [first, second, both] = placeCaptions(doors(), around());

      expect(first.visible).toBe(false);
      expect(second.visible).toBe(false);
      expect(both.visible).toBe(true);
      expect(both.x + 45).toBe(gate.x + TILE / 2);
      expect(both.y).toBe(gate.y - SUBJECT_GAP - 14);
    });

    it('lets each door speak for itself while it is the only one in view', () => {
      const scrolled: Rect = { ...VIEW, x: 176 };
      const [first, second, both] = placeCaptions(doors(), around({ bounds: scrolled }));

      expect(first.visible).toBe(false);
      expect(second.visible).toBe(true);
      expect(both.visible).toBe(false);
    });

    it('is seated against whichever door is in view first, not against the one it was made beside', () => {
      const third = tile(280, 128);
      const scrolled: Rect = { ...VIEW, x: 176 };
      const asked = [...doors(), request({ subject: third, group: 'wren' })];
      const resolved = resolveGroups(asked, scrolled);

      expect(resolved.map((tries) => tries.map((one) => one.subject))).toEqual([[], [], [steps, third], []]);
    });

    it('sits by the back door when the keeper\'s warning has the front door walled in', () => {
      // Everything round the gate is taken; the steps have open ground.
      const walled = { keepClear: [{ x: 60, y: 60, width: 110, height: 120 }] };
      const [, , both] = placeCaptions(doors(), around(walled));

      expect(both.visible).toBe(true);
      // Slid along the steps' own row, its left end on theirs: a seat the gate never offers.
      expect(both.x).toBe(steps.x);
      expect(both.y).toBe(steps.y - SUBJECT_GAP - 14);

      // And it stays by the door it chose, rather than flicker back, while that seat is clear.
      const [, , again] = placeCaptions(doors({ held: both.candidate }), around());
      expect(rectOf(again, 90)).toEqual(rectOf(both, 90));
    });

    it('still keeps every caption off a door whose own caption is silent', () => {
      const [, , both, other] = placeCaptions(
        [...doors(), request({ subject: tile(184, 150), width: 60 })],
        around(),
      );

      expect(both.visible).toBe(true);
      expect(other.visible).toBe(true);
      expect(overlaps(rectOf(other), steps)).toBe(false);
      expect(overlaps(rectOf(both, 90), steps)).toBe(false);
    });

    it('leaves captions in no group exactly as they were', () => {
      const asked = [request(), request({ subject: tile(40, 40) })];

      expect(resolveGroups(asked, VIEW)).toEqual(asked.map((one) => [one]));
    });

    it('names both even when only one of them has been walked up to', () => {
      // Both doors are on screen, one near enough to have spoken
      // (`captionReveal.ts`) and one not. Left to speak alone, the near door's
      // caption has to win the ground its keeper's warning is already on, and
      // on Route 1's east edge it loses; one sentence about both can be seated
      // against the far door instead.
      const [first, second, both] = placeCaptions(
        [
          request({ subject: gate, group: 'wren', speaks: false }),
          request({ subject: steps, group: 'wren' }),
          request({ subject: gate, width: 90, speaksFor: 'wren', speaks: true }),
        ],
        around(),
      );

      expect(first.visible).toBe(false);
      expect(second.visible).toBe(false);
      expect(both.visible).toBe(true);
    });

    it('says nothing at all about doors nobody has walked up to', () => {
      const [first, second, both] = placeCaptions(
        [
          request({ subject: gate, group: 'wren', speaks: false }),
          request({ subject: steps, group: 'wren', speaks: false }),
          request({ subject: gate, width: 90, speaksFor: 'wren', speaks: false }),
        ],
        around(),
      );

      expect([first.visible, second.visible, both.visible]).toEqual([false, false, false]);
    });

    it('does not silence both doors when the joint caption is itself silent', () => {
      const [first, second, both] = placeCaptions(
        [
          request({ subject: gate, group: 'wren' }),
          request({ subject: steps, group: 'wren' }),
          request({ subject: gate, width: 90, speaksFor: 'wren', speaks: false }),
        ],
        around(),
      );

      expect(both.visible).toBe(false);
      expect(first.visible || second.visible).toBe(true);
    });
  });

  /**
   * Almost every caption is silent almost all the time - `captionReveal.ts` is
   * the rule, and this is all the seating has to know about it. A permanent
   * window over everything on the map is what a map editor draws; playing it,
   * seven of them left no map on a 400x256 screen.
   */
  describe('a caption that is not speaking this frame', () => {
    it('is not seated at all, however clear the ground around it is', () => {
      expect(seat({ speaks: false }).visible).toBe(false);
      expect(seat({ speaks: true }).visible).toBe(true);
      expect(seat({}).visible).toBe(true);
    });

    it('still keeps every other caption off the thing it names', () => {
      // The silent one names the tile a metre from the speaking one. Its
      // subject is still drawn there, so it is still ground no caption may take.
      const silent = request({ subject: tile(152, 112), speaks: false });
      const speaking = request({ subject: tile(152, 150), width: 90 });

      const [, spoken] = placeCaptions([silent, speaking], around());

      expect(spoken.visible).toBe(true);
      expect(overlaps(rectOf(spoken, 90), silent.subject)).toBe(false);
    });

    it('leaves the seat it was taking to a caption that is speaking', () => {
      // Two names whose captions want the same band of screen between them.
      // Seated first, the lower one takes it and the upper is pushed off its
      // own preferred row; silence the lower one and the row is free again.
      const below = request({ subject: tile(152, 150), width: 90 });
      const above = request({ subject: tile(152, 112), width: 90, preferred: 'below' });

      const [, crowded] = placeCaptions([below, above], around());
      const [, alone] = placeCaptions([{ ...below, speaks: false }, above], around());

      expect(alone.seat).toBe('below');
      expect(alone.y).toBe(112 + TILE + SUBJECT_GAP);
      expect(crowded.seat).not.toBe('below');
    });
  });

  it('keeps the seat it holds while that seat is clear, so a walking camera cannot make it flicker', () => {
    const below = seat({ subject: tile(292, 24) }, { furniture: [CLOCK] });
    expect(below.seat).toBe('below');

    // The chip is gone, so above is clear again - and it stays where it is.
    expect(seat({ subject: tile(292, 24), held: below.candidate }).seat).toBe('below');
    // Once the held seat is blocked it moves like any other caption.
    const blocked = seat(
      { subject: tile(292, 24), held: below.candidate },
      { keepClear: [rectOf(below)] },
    );
    expect(blocked.visible).toBe(true);
    expect(overlaps(rectOf(blocked), rectOf(below))).toBe(false);
  });

  /**
   * Playtest 4: `DROP-IN READ▼`, `▼ROP-IN POINT`, `TOLL BRIDGE / OPEN` through
   * the hair, `EXTRACT OPEN` across the head. The figure wins the depth fight,
   * so nobody was hidden - the caption was seated on its own reader.
   */
  describe('around the player', () => {
    // Standing on the tile the caption names: taller than the tile, chevron over the head.
    const subject = tile(152, 112);
    const player: Rect = { x: 152, y: 94, width: 16, height: 35 };

    it('gives up the seat over the head of someone standing on what it names', () => {
      const placement = seat({ subject }, { player: [player] });
      expect(placement.visible).toBe(true);
      expect(placement.seat).toBe('below');
      expect(overlaps(rectOf(placement), player)).toBe(false);
    });

    it('is clear of the player wherever they stand around it, while anywhere is', () => {
      for (let dx = -3; dx <= 3; dx += 1) {
        for (let dy = -3; dy <= 3; dy += 1) {
          const walker: Rect = { ...player, x: player.x + dx * TILE, y: player.y + dy * TILE };
          const placement = seat({ subject, height: 36, warns: true }, { player: [walker] });
          expect(placement.visible).toBe(true);
          expect(`${dx},${dy}: ${overlaps(rectOf(placement), walker)}`).toBe(`${dx},${dy}: false`);
        }
      }
    });

    it('moves once when walked under, and stays where it went', () => {
      const before = seat({ subject });
      expect(before.seat).toBe('above');
      const under = seat({ subject, held: before.candidate }, { player: [player] });
      expect(under.seat).toBe('below');
      // The player has walked on: the seat it moved to is still clear, so it keeps it.
      expect(seat({ subject, held: under.candidate }).candidate).toBe(under.candidate);
    });

    // Hemmed in everywhere a caption could go, including over the player's
    // head, so the only seat left is the one across them.
    const hemmedIn: Rect[] = [
      { x: 0, y: 0, width: 320, height: 92 },
      { x: 0, y: 131, width: 320, height: 109 },
      { x: 0, y: 110, width: 149, height: 25 },
      { x: 171, y: 110, width: 149, height: 25 },
    ];

    it('keeps a warning under the player rather than vanish, when that is the only seat', () => {
      const placement = seat({ subject, warns: true }, { keepClear: hemmedIn, player: [player] });
      expect(placement.visible).toBe(true);
      expect(placement.seat).toBe('above');
      expect(overlaps(rectOf(placement), player)).toBe(true);
    });

    it('hides a name with nowhere but the reader to sit, rather than write across them', () => {
      // The same corner, but a name. On Route 1's station apron `STATION RELAY
      // / EXTRACT SEALED / ACTIVATE OAK'S FIELD STATION` was drawn straight
      // across the player standing beside it. A name only speaks once the
      // player has walked up to the thing (`captionReveal.ts`), which is
      // exactly when they are in its way, and stepping on it says what it is in
      // a dialogue - so the seat under them has nothing left to buy.
      expect(seat({ subject }, { keepClear: hemmedIn, player: [player] }).visible).toBe(false);
    });

    it('lifts over the head of a player beside it before it will sit on them', () => {
      // The Radio Exit: forest to the west, its notice below, and the player
      // in the lane to the east - every ordinary seat is taken or crosses them.
      const beside: Rect = { ...player, x: player.x + TILE };
      const walls: Rect[] = [
        { x: 0, y: 0, width: 149, height: 240 },
        { x: 152, y: 128, width: 16, height: 16 },
      ];
      const placement = seat(
        { subject, width: 81, height: 27, warns: true },
        { keepClear: walls, player: [beside] },
      );
      expect(placement.visible).toBe(true);
      expect(placement.seat).toBe('above');
      expect(overlaps(rectOf(placement, 81, 27), beside)).toBe(false);
      expect(placement.y + 27).toBeLessThanOrEqual(beside.y - SUBJECT_GAP);
    });

    it('says so when asked why a seat was refused', () => {
      const seats = explainSeats(request({ subject }), around({ player: [player] }));
      expect(seats[0].overPlayer).toBeGreaterThan(0);
      expect(seats.find((one) => one.seat === 'below')!.overPlayer).toBe(0);
    });
  });

  describe('around the Pokemon at the player\'s heel', () => {
    const subject = tile(152, 112);
    // Where the caption sits with nothing about, and a follower standing in it.
    const first = rectOf(seat({ subject }));
    const follower: Rect = { x: first.x + 20, y: first.y - 4, width: 16, height: 15 };

    it('sits clear of it while anywhere is', () => {
      const placement = seat({ subject }, { follower: [follower] });
      expect(placement.visible).toBe(true);
      expect(overlaps(rectOf(placement), follower)).toBe(false);
    });

    it('never gives up a seat for it: a name with nowhere else is seated behind it, not hidden', () => {
      // Everything but that first seat is taken.
      const walls: Rect[] = [
        { x: 0, y: 0, width: 320, height: first.y },
        { x: 0, y: first.y + first.height, width: 320, height: 240 - first.y - first.height },
        { x: 0, y: first.y, width: first.x, height: first.height },
        { x: first.x + first.width, y: first.y, width: 320 - first.x - first.width, height: first.height },
      ];
      const alone = seat({ subject }, { keepClear: walls });
      const withCompany = seat({ subject }, { keepClear: walls, follower: [follower] });
      expect(alone.visible).toBe(true);
      expect(withCompany).toEqual(alone);
      expect(overlaps(rectOf(withCompany), follower)).toBe(true);
    });
  });

  it('rounds to whole pixels, because a half-pixel caption is a blurred caption', () => {
    const placement = seat({ subject: { x: 152.5, y: 112, width: 16, height: 16 }, width: 61, height: 15 });

    expect(Number.isInteger(placement.x)).toBe(true);
    expect(Number.isInteger(placement.y)).toBe(true);
  });
});

describe('where the dialogue box sits', () => {
  const box = { x: 8, width: 304, height: 80 };
  const figure = (y: number): Rect => ({ x: 152, y, width: 16, height: 23 });

  it('stays at the bottom when it covers no one it is about', () => {
    expect(placeDialog({ viewHeight: 240, box, margin: 8, about: [figure(100)] })).toEqual({
      y: 152,
      edge: 'bottom',
    });
    expect(placeDialog({ viewHeight: 240, box, margin: 8, about: [] }).edge).toBe('bottom');
  });

  it('goes to the top rather than cover the hunter it is announcing', () => {
    expect(placeDialog({ viewHeight: 240, box, margin: 8, about: [figure(180)] })).toEqual({
      y: 8,
      edge: 'top',
    });
  });

  it('does not move when the top would cover just as many', () => {
    expect(
      placeDialog({ viewHeight: 240, box, margin: 8, about: [figure(180), figure(20)] }).edge,
    ).toBe('bottom');
  });
});

/**
 * Playtest 45: a landmark's name drawn across the hunter standing beside it,
 * and a trainer's CANNOT BE FLED half under the drop-in briefing. Both are
 * ordinary obstacles once the scene hands them over - the hunter as a figure
 * in `keepClear`, an open dialogue box as `furniture` - and a seat held from an
 * earlier frame is given up the moment either arrives in it.
 */
describe('a figure or a dialogue box arriving in a held seat', () => {
  const stake = tile(152, 112);
  /** A figure as the scene measures one: a tile wide, taller than its tile. */
  const figureOn = (x: number, y: number): Rect => ({ x, y: y - 8, width: TILE, height: 24 });

  it('gives up the seat the hunter has walked into, and never draws across it', () => {
    const first = seat({ subject: stake });
    expect(first.visible).toBe(true);
    const caption = rectOf(first);
    // The hunter steps onto the tile under the caption it was seated on.
    const hunter = figureOn(stake.x, caption.y + 4);
    expect(overlaps(caption, hunter)).toBe(true);

    const after = seat({ subject: stake, held: first.candidate }, { keepClear: [hunter] });
    expect(after.visible).toBe(true);
    expect(overlaps(rectOf(after), hunter)).toBe(false);
  });

  it('moves a warning off the dialogue box rather than drawing it half under', () => {
    const trainer = tile(152, 176);
    const box = { x: 8, y: 184, width: 304, height: 48 };
    const warning = { subject: trainer, preferred: 'below' as const, warns: true, height: 40 };

    const before = seat(warning);
    expect(overlaps(rectOf(before, 60, 40), box)).toBe(true);

    const after = seat({ ...warning, held: before.candidate }, { furniture: [box] });
    expect(after.visible).toBe(true);
    expect(overlaps(rectOf(after, 60, 40), box)).toBe(false);
  });
});

/**
 * Greystone Vale's Bunker, B1F: facing the dead lift raises "The elevator
 * doesn't work..." at the foot of the screen, and the hall's Grunt stands four
 * tiles south of the player - under the box. Every seat near him was under
 * the box too, so the last resort lifted his GRUNT / CANNOT BE FLED over the
 * player's head, naming an empty corridor with nobody in it.
 */
describe('a subject the dialogue box covers', () => {
  const box = { x: 48, y: 168, width: 304, height: 80 };
  const player: Rect = { x: 192, y: 120, width: TILE, height: 32 };
  const grunt: Rect = { x: 144, y: 200, width: TILE, height: 24 };
  const warning = { subject: grunt, warns: true, width: 88, height: 46 };

  it('goes with its subject rather than being seated far from it', () => {
    expect(seat(warning, { furniture: [box], player: [player] }).visible).toBe(false);
  });

  it('comes back once the box is put away', () => {
    expect(seat(warning, { player: [player] }).visible).toBe(true);
  });

  it('still speaks for a subject the box only partly covers', () => {
    const atTheEdge: Rect = { x: 144, y: 160, width: TILE, height: 24 };
    expect(seat({ ...warning, subject: atTheEdge }, { furniture: [box], player: [player] }).visible).toBe(true);
  });
});

describe('captions in a room', () => {
  it('stay over the room and a tile either side, never out to the screen edge (playtest 51, finding 10)', () => {
    // THE GREAT LIBRARY: 15 tiles wide, centred in a 400-pixel view.
    const view = { left: -80, top: -20, width: 400, height: 256 };
    const bounds = captionBoundsOverRoom(view, 240);
    expect(bounds).toEqual({ x: -ROOM_OVERHANG, y: -20, width: 240 + ROOM_OVERHANG * 2, height: 256 });
    // THE END BOOKCASE's caption, seated as wide as it is at the room's right wall, stays a tile past it at most.
    const [seat] = placeCaptions(
      [{ subject: { x: 208, y: 0, width: 16, height: 16 }, width: 150, height: 24, preferred: 'above' }],
      { bounds, furniture: [], keepClear: [], canopy: [], player: [] },
    );
    expect(seat.x + 150).toBeLessThanOrEqual(240 + ROOM_OVERHANG);
    // A room wider than the view keeps the view.
    expect(captionBoundsOverRoom(view, 2000)).toEqual({ x: -16, y: -20, width: 336, height: 256 });
  });
});

describe('what a seat is asked about', () => {
  /** The same rolls every run: a seating that changed would be a different seating, not a flaky one. */
  const rolls = (seed: number) => {
    let state = seed;
    return (below: number): number => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return state % below;
    };
  };
  /** A scene of captions round a view that has moved over the map, with things kept clear of in and about it. */
  const scene = (seed: number) => {
    const roll = rolls(seed);
    const bounds: Rect = { x: roll(400), y: roll(300), width: 320, height: 240 };
    const near = (): Rect => tile(bounds.x - 48 + roll(bounds.width + 96), bounds.y - 48 + roll(bounds.height + 96));
    const requests = Array.from({ length: 1 + roll(10) }, () =>
      request({ subject: near(), width: 30 + roll(90), height: 14, preferred: roll(2) === 0 ? 'above' : 'below', warns: roll(5) === 0 }),
    );
    const surroundings = around({
      bounds,
      furniture: [{ ...CLOCK, x: bounds.x + CLOCK.x, y: bounds.y + CLOCK.y }],
      keepClear: Array.from({ length: roll(30) }, near),
      canopy: Array.from({ length: roll(4) }, near),
      player: [near()],
    });
    // Wholly off the view, and hard against it on every side, where a seat
    // beside a subject at the edge hangs over.
    const off: Rect[] = Array.from({ length: 40 }, () => {
      const along = roll(4);
      const x = along === 0 ? bounds.x - TILE - roll(40) : along === 1 ? bounds.x + bounds.width + roll(40) : bounds.x - 40 + roll(bounds.width + 80);
      const y = along === 2 ? bounds.y - TILE - roll(40) : along === 3 ? bounds.y + bounds.height + roll(40) : bounds.y - 40 + roll(bounds.height + 80);
      return tile(x, y);
    }).filter((rect) => rect.x + rect.width <= bounds.x || rect.x >= bounds.x + bounds.width || rect.y + rect.height <= bounds.y || rect.y >= bounds.y + bounds.height);
    return { requests, surroundings, off };
  };

  it('seats a caption only wholly inside the view, short of its edge, and over nothing it is kept clear of', () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const { requests, surroundings } = scene(seed);
      const view = surroundings.bounds;
      placeCaptions(requests, surroundings).forEach((placement, index) => {
        if (!placement.visible) {
          return;
        }
        const seat = { x: placement.x, y: placement.y, width: requests[index].width, height: requests[index].height };
        expect(surroundings.keepClear.filter((rect) => rectsMeet(rect, seat))).toEqual([]);
        expect(placement.x).toBeGreaterThanOrEqual(view.x + VIEW_INSET);
        expect(placement.y).toBeGreaterThanOrEqual(view.y + VIEW_INSET);
        expect(placement.x + requests[index].width).toBeLessThanOrEqual(view.x + view.width - VIEW_INSET);
        expect(placement.y + requests[index].height).toBeLessThanOrEqual(view.y + view.height - VIEW_INSET);
      });
    }
  });

  it('seats every caption the same whatever is kept clear of wholly off the view', () => {
    let seated = 0;
    for (let seed = 1; seed <= 300; seed += 1) {
      const { requests, surroundings, off } = scene(seed);
      expect(off.length).toBeGreaterThan(10);
      const placements = placeCaptions(requests, surroundings);
      seated += placements.filter((placement) => placement.visible).length;
      expect(placeCaptions(requests, { ...surroundings, keepClear: [...surroundings.keepClear, ...off] })).toEqual(placements);
    }
    expect(seated).toBeGreaterThan(300);
  });
});
