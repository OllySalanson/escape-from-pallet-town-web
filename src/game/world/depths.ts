/**
 * What is drawn over what on the overworld, decided once.
 *
 * The rule is about who the picture is for. A caption explains the map, so it
 * belongs over the art it explains and under everyone standing on it: captions
 * used to sit at depth 3-5 against a player at 2.007, which meant standing on
 * the Floodplain ranger station hid the character completely under the caption
 * naming it. So: scenery and markers, then captions, then every figure - the
 * player, an NPC, and above all the hunter, none of which may ever be covered
 * by writing.
 *
 * Each band carries a `tileY / 1000` offset, so within a band the southern
 * object is drawn in front - the same y-sort every figure on the map already
 * uses. On a map tens of tiles tall an offset never reaches the next band
 * (`depths.test.ts` pins that). The vale is hundreds, and there it does: two
 * things in bands with rows are never far enough apart on one screen for it to
 * show, but anything with rows does pass what has one depth for the whole map.
 * What is over the trees goes through `overTheTrees` for that.
 */

/** Tall grass and the detail layer: still terrain, but over the ground. */
export const TERRAIN_DEPTH = 1;

/**
 * A mat or a rug the player has put down in their house (`home/furniture.ts`):
 * over the floor it lies on, under everything that stands on it.
 */
export const FLOOR_FURNITURE_DEPTH = 1.1;

/** A trainer's watched lane, shaded under everything that stands on it. */
export const WATCH_SHADING_DEPTH = 1.5;

/** Map art: exits, caches, landmarks, contract stops, signs. */
export const MARKER_BAND = 1.6;

/** Captions. Over the art they explain, under every figure on the map. */
export const CAPTION_BAND = 1.8;

/**
 * A raid's night (`world/raidNight.ts`): the harbour's wash for the hour the
 * raid was deployed at, over the ground, the buildings and everything else
 * drawn in the map's own tiles, and under everything the raid says - a
 * trainer's watched lane, its marks, its captions and its figures. Lower than
 * the harbour lays its wash, under its captions, because a mark is
 * `MARKER_BAND` plus its row (`atRow`) and the vale is hundreds of rows tall:
 * laid where the harbour's is, the finds in its north were washed and those
 * south of its 150th row stood bright. A warning stays a warning in the dark,
 * as a name stays a name.
 */
export const RAID_NIGHT_DEPTH = WATCH_SHADING_DEPTH - 0.02;

/** The windows a raid's night lights from dusk, over its wash and under every mark. */
export const RAID_NIGHT_LIGHTS_DEPTH = RAID_NIGHT_DEPTH + 0.01;

/**
 * How far over its own art something drawn above the night's wash - a crown,
 * a brim, a lid, the cloud - takes the same wash again, as a copy of itself
 * filled with the wash's colour (`HarbourNight.washBrims`). At dusk a tile has
 * no copy: it is drawn in the evening's light (`tintInLight`).
 */
export const NIGHT_WASH_OVER = 0.001;

/** Figures: the player, townsfolk, trainers, the hunter. */
export const FIGURE_BAND = 2;

/** Sorts an object within its band by the tile row it stands on. */
export const atRow = (band: number, tileY: number): number => band + tileY / 1000;

/**
 * The crown of a tree, and anything else a figure passes behind.
 *
 * It is the one band above the figures, which is what gives a wood an inside:
 * walk under a canopy and you are covered by it. The player's own head chevron
 * is above even this, so a covered player is still findable.
 */
export const CANOPY_BAND = 2.5;

/**
 * What is said in a bubble (`base/speechBubble.ts`), and felt in one over a
 * partner's head: over every light and mark on the map, so no word is ever
 * dotted by one.
 */
export const SPEECH_DEPTH = CANOPY_BAND + 0.15;

/**
 * A light or a mark that shows over the trees, by the row it is on: a prize's
 * gleam, the glints on the shining patch, a ride whose way out is open; and
 * `over` them, the "!" and the "?" over a head. Always under the words: past
 * the vale's 150th row a gleam was over them, and PLUTO said "After+YOU!"
 * (22 Dec 2026).
 */
export const overTheTrees = (tileY: number, over = 0): number => Math.min(atRow(CANOPY_BAND, tileY) + over, SPEECH_DEPTH - 0.002 + over / 100);

/**
 * The lid over an interior (`interiors.ts`): above even the canopy, because a
 * hillside is over the trees growing on it as well as over the people under it.
 * It is the one layer the scene ever hides, and it hides while the player is
 * inside what it covers.
 */
export const ROOF_BAND = 2.6;

/**
 * The name plate over another player in a raid room (`raidRoom/`): above the
 * canopy and the lid, because a friend is somebody to find - their name is
 * what says where they went when a wood or a hillside has them - and under the
 * dark round a place, so nobody next door is named through it.
 */
export const RAID_NAME_PLATE_DEPTH = 2.88;

/**
 * What is said over a head in a raid: over a ride home that is open, which is
 * drawn in the canopy's band by its row, so south of the vale's 150th row a
 * boat covered the words of whoever stood by it.
 */
export const RAID_SPEECH_DEPTH = 2.87;

/**
 * The pit's beam on a player who is on air (`world/onAir.ts`), from the sky down
 * to their head: over every canopy and lid north of them, because a column of
 * light standing on the player is in front of whatever stands behind them, and
 * under the speech bubbles and the marks over heads (`CANOPY_BAND + 0.15`), so
 * no word or "!" is ever dotted by it. The part of the beam behind the
 * player's own body is drawn just under them, in the figures' band, so they
 * stand in it.
 */
export const ON_AIR_BEAM_DEPTH = 2.63;

/**
 * The rain over a place that rains (`ui/rainOverlay.ts`): pinned to the
 * screen, over the canopy and the roofs it falls on, and under another
 * player's name plate and the dark over the rooms laid beside the map, so it
 * never falls on the black where a room is.
 */
export const RAIN_DEPTH = 2.7;

/**
 * The red cross a tap on a spot nobody can get to is answered with
 * (`world/walkMarker.ts`): over the canopy, the lids, a statue and the cloud,
 * because those are where taps are refused and it is up for half a second;
 * under the rain and anybody's name plate.
 */
export const TAP_REFUSED_DEPTH = 2.66;

/**
 * The veil that makes an interior dim. Over the ground and under every figure,
 * so the floor is dark and whoever is standing on it is not.
 */
export const INTERIOR_DIM_DEPTH = 1.55;

/**
 * The dark round the place the player is in, on a map made of several places
 * laid side by side (`mapAreas.ts`): over every layer of the map, so a room is
 * a room on black the way a FireRed room is, and the house next door in the
 * same grid is never seen through the gap. Under everything that belongs to the
 * screen rather than the map - the corner chips and the dialogue box.
 */
export const AREA_DARK_DEPTH = 2.9;

/**
 * The yard's celebration for every gym beaten (`base/cheerView.ts`):
 * the badges over the player's head and the fireworks in the sky, over the
 * roofs and the rain and under the dark round a place and the dialogue box.
 */
export const CHEER_DEPTH = 2.75;

/**
 * The portal's cloud over THE HARBOUR's shut places (`base/harbourCloud.ts`):
 * over every layer of the town - its figures, crowns and roofs, and the night's
 * wash - so nothing under it is seen but what pokes up through it, and under
 * the rain, the cheer and the screen's own furniture. Just under a partner's
 * bubble, which only ever stands on open ground, and the player's head chevron
 * is over it, so a player at its very edge is never lost.
 */
export const HARBOUR_CLOUD_DEPTH = 2.64;

/**
 * A figure standing out of the cloud whose picture reaches over a shut bank -
 * a Pokémon wider than its tile, a head over the row behind - is drawn this far
 * over the cloud, whole, rather than cut by it (`harbourCloud.ts`'s
 * `cutByCloud`; the veteran hunt of 2 Dec 2026). Over the cloud's teases, under
 * its breath.
 */
export const FIGURES_OVER_THE_CLOUD = 0.005;

/**
 * The cloud's edge where it spills out over open ground: over the map's art,
 * the night's wash and its lit windows, and under every caption and figure, so
 * nobody standing at the cloud's edge is ever lost in it - it laps round their
 * feet. Under the captions too, so a name seated by the edge stays read.
 */
export const HARBOUR_CLOUD_SPILL_DEPTH = 1.78;

/**
 * The grey a bank of cloud leaves behind on the first breath, until the flash
 * runs through it: over the people standing frozen in it, under the cloud.
 */
export const HARBOUR_FREEZE_DEPTH = 2.62;

/**
 * The portal's cloud over a raid on the vale (`world/raidCloud.ts`): the
 * harbour's cloud seen from the other side, drawn where the harbour's is - over
 * the trees, the roofs and Oak's beam, under the rain and the screen's
 * furniture - so the places still held are never seen.
 */
export const RAID_CLOUD_DEPTH = HARBOUR_CLOUD_DEPTH;

/** Its edge, spilt out over open ground under every caption and figure, as the harbour's is. */
export const RAID_CLOUD_SPILL_DEPTH = HARBOUR_CLOUD_SPILL_DEPTH;

/**
 * A mission's ribbon as it is given, stamped onto the screen
 * (`base/missionStamp.ts`): over the whole harbour - its roofs, its cloud and
 * the dark round a place - because it belongs to the screen, and under the
 * dialogue box, which is never up while it is.
 */
export const MISSION_STAMP_DEPTH = 2.95;

/**
 * A door opening in a building drawn on the map (`base/boltholeDoor.ts`): its
 * panel and the dark behind it, over the building's own tiles and under
 * everything that stands in front of it.
 */
export const DOOR_OPENING_DEPTH = TERRAIN_DEPTH + 0.01;
