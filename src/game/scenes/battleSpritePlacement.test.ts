import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH } from '../display/stage';
import { BATTLE_PIC_COORDS } from '../pokemon/generated/battlePicCoords';
import { ALL_SPECIES } from '../pokemon/species';
import {
  PANEL_COVER,
  battlePicture,
  coversFor,
  covered,
  fieldExtent,
  forEachDrawnPixel,
  pictureBounds,
  picturePath,
  platformExtent,
  platformsFor,
  seatPicture,
  type Side,
} from './battleField.testkit';
import { BATTLE_PANEL, combatantSpot, statusPlateLayout } from './battlePresentation';

/**
 * Every Pokémon's battle pictures, front and back, shiny too, measured where
 * the fight stands them - in a single battle and in both slots of a double -
 * against the pixels of the platform under them, the plates and the panel
 * drawn over them, and the edges of the smallest screen. "My Wartortle is
 * halfway through the platform ... these animation bugs of the Pokemon. They
 * can't be wrong" (the captain, 1 Dec 2026). Nothing here is looked at: the
 * contact sheets in `docs/screens/battle-sprite-placement/` are the same
 * drawing (`tools/battle/contactSheet.mts`) for a person to look through.
 *
 * Desktop and phone are one case: the fight is composed 320x240 and every
 * window shows all of that composition, a larger one only more margin round
 * it, so a picture whole inside 320x240 is whole at every size.
 */
const SPECIES = ALL_SPECIES.map((each) => [each.dexId, each.name] as const).sort((a, b) => a[0] - b[0]);
const FIGHTS = [
  { name: 'a single battle', unitCount: 1 },
  { name: 'a double battle', unitCount: 2 },
] as const;
/** Floating-point slack on a measured edge, far under a pixel. */
const EPSILON = 1e-6;
/**
 * How far under the panel or its plates a back picture's straight cut may be
 * tucked: past this, a row of the Pokémon itself is hidden, and it reads as
 * sunk into the panel rather than standing on its edge.
 */
const TUCK_LIMIT = 2.5;

const slotsOf = (unitCount: number): readonly { side: Side; slot: number }[] =>
  (['enemy', 'player'] as const).flatMap((side) => Array.from({ length: unitCount }, (_, slot) => ({ side, slot })));

describe("every Pokémon's battle pictures", () => {
  it('ships all 151, front, back and shiny', () => {
    expect(SPECIES).toHaveLength(151);
  });

  it.each(SPECIES)('#%i %s has a whole front, back, shiny front and shiny back, the shiny drawn on the same pixels', (dexId) => {
    for (const view of ['front', 'back'] as const) {
      for (const shiny of [false, true]) {
        expect(existsSync(picturePath(view, dexId, shiny))).toBe(true);
        const picture = battlePicture(view, dexId, shiny);
        expect({ width: picture.width, height: picture.height }).toEqual({ width: 64, height: 64 });
        expect(pictureBounds(picture).drawn).toBeGreaterThan(200);
      }
      // A shiny is FireRed's other palette on the same drawing, so it stands
      // exactly where its plain picture stands.
      const plain = battlePicture(view, dexId);
      const shiny = battlePicture(view, dexId, true);
      let differ = 0;
      for (let y = 0; y < 64; y += 1) {
        for (let x = 0; x < 64; x += 1) {
          differ += Number(plain.at(x, y)[3] > 0 !== shiny.at(x, y)[3] > 0);
        }
      }
      expect(differ).toBe(0);
    }
  });

  it.each(SPECIES)("#%i %s is seated by its own picture's empty rows, as the seating table says", (dexId) => {
    // The table is FireRed's (`scripts/fetch-frlg-pic-coords.mjs`); the pictures
    // are PokeAPI's rip of the same art. A picture redrawn or swapped without
    // its row would stand its Pokémon sunk into its platform or off it.
    const [feet, base, , head] = BATTLE_PIC_COORDS[dexId];
    const front = pictureBounds(battlePicture('front', dexId));
    const back = pictureBounds(battlePicture('back', dexId));
    expect({ feet: 63 - front.bottom, head: front.top, base: 63 - back.bottom }).toEqual({ feet, head, base });
  });
});

describe.each(FIGHTS)('$name', ({ unitCount }) => {
  const covers = coversFor(unitCount);
  const platforms = platformsFor(unitCount);

  it("stands the foe's spots on the foe's platform, and runs the player's platform on under what hides the cut", () => {
    const foe = platformExtent(platforms.enemy);
    for (let slot = 0; slot < unitCount; slot += 1) {
      const spot = combatantSpot('enemy', slot, unitCount);
      expect(foe.contains(spot.x, spot.ground - 0.5)).toBe(true);
    }
    const own = platformExtent(platforms.player);
    const cut = combatantSpot('player', 0, unitCount).ground;
    // Its back rim stands clear above the cut, so the Pokémon is seen on it;
    // its front rim is behind the panel or the plates, with the rest of the
    // Pokémon, so nothing shows under the cut for it to be sunk into.
    expect(own.rimTop).toBeLessThan(cut - 8);
    expect(own.rimBottom).toBeGreaterThan(cut);
  });

  describe.each(slotsOf(unitCount))('$side slot $slot', ({ side, slot }) => {
    it.each(SPECIES)('#%i %s stands whole on the smallest screen and under nothing but its own cut', (dexId) => {
      for (const shiny of [false, true]) {
        const seated = seatPicture(side, slot, unitCount, dexId, shiny);
        const extent = fieldExtent(seated);
        // Inside the 320x240 composition every window shows.
        expect(extent.top).toBeGreaterThanOrEqual(-EPSILON);
        expect(extent.left).toBeGreaterThanOrEqual(0);
        expect(extent.right).toBeLessThanOrEqual(BASE_STAGE_WIDTH);
        expect(extent.bottom).toBeLessThanOrEqual(BASE_STAGE_HEIGHT);
        // No plate is drawn over any of it: a foe's head under its own plate
        // was a double battle's Gyarados, Articuno and sixty-two more.
        let hidden = 0;
        forEachDrawnPixel(seated, (x, y) => {
          const cut = side === 'player' && y >= extent.bottom - TUCK_LIMIT - 1;
          if (!cut && covered(covers, x, y)) {
            hidden += 1;
          }
        });
        expect(hidden).toBe(0);
      }
    });

    if (side === 'enemy') {
      it.each(SPECIES)('#%i %s stands on its platform, or is lifted off it by its own elevation and no further', (dexId) => {
        const seated = seatPicture(side, slot, unitCount, dexId);
        const extent = fieldExtent(seated);
        const { spot } = seated;
        const [, , elevation] = BATTLE_PIC_COORDS[dexId];
        const lifted = (spot.ground - extent.bottom) / spot.scale;
        if (elevation === 0) {
          // On the line, neither sunk into the platform nor standing off it.
          expect(Math.abs(lifted)).toBeLessThan(EPSILON);
          const platform = platformExtent(platforms.enemy);
          const { lowestRow } = pictureBounds(seated.picture);
          const onIt = lowestRow.filter((u) => platform.contains(seated.frameLeft + (u + 0.5) * spot.scale, extent.bottom - 0.5));
          expect(onIt.length).toBeGreaterThan(0);
        } else {
          // Geodude and Gastly float by their kind, by FireRed's own elevation,
          // and only as far as the top of the field lets them stay whole.
          expect(lifted).toBeGreaterThan(-EPSILON);
          expect(lifted).toBeLessThanOrEqual(elevation + EPSILON);
          if (lifted < elevation - EPSILON) {
            // Held down by the ceiling, its head within a row of it.
            expect(extent.top - spot.ceiling).toBeLessThan(spot.scale);
          }
        }
      });
    } else {
      it.each(SPECIES)('#%i %s has its straight cut hidden on the edge of what is drawn over it, never above it nor sunk under it', (dexId) => {
        const seated = seatPicture(side, slot, unitCount, dexId);
        const extent = fieldExtent(seated);
        // FireRed's back pictures end in a straight cut where the body goes on
        // below the frame. A row of field under it reads as the Pokémon sunk
        // into its platform; more than a row or two hidden, as sunk into the panel.
        const plate = statusPlateLayout('player', slot, unitCount);
        const edge = unitCount > 1 ? plate.y : BATTLE_PANEL.y;
        expect(extent.bottom).toBeGreaterThanOrEqual(edge);
        expect(extent.bottom - edge).toBeLessThanOrEqual(TUCK_LIMIT);
        let shown = 0;
        forEachDrawnPixel(seated, (x, y) => {
          if (y >= extent.bottom - 1 && !covered(covers, x, y)) {
            shown += 1;
          }
        });
        expect(shown).toBe(0);
      });
    }
  });
});

describe('the panel', () => {
  it('is what a single battle stands the player’s cut on, across the whole of the widest screen', () => {
    expect(PANEL_COVER.y).toBe(BATTLE_PANEL.y);
    expect(combatantSpot('player', 0, 1).ground - BATTLE_PANEL.y).toBeLessThanOrEqual(TUCK_LIMIT);
  });
});
