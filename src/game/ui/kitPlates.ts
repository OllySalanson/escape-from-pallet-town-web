import type Phaser from 'phaser';
import { PLATE_WORDS, layKitPlates, type KitPlate, type KitPlateKind, type KitThing } from '../hub/firstRaid';
import { POKEMON_ICON_FRAME_MS, POKEMON_ICON_SIZE, POKEMON_ICON_TEXTURE, isFigureSpecies, pokemonIconFrames } from '../world/pokemonFigures';
import { GAME_FONT } from './gameFont';
import { ICON_SIZE, iconTextureKey } from './icons';
import { prefersReducedMotion } from './reducedMotion';
import { CHIP_FONT_SIZE } from './screenType';
import { UI } from './uiPalette';

/**
 * The kit asked about at the rail, as a picture (`hub/firstRaid.ts`, asked
 * with the catch offered at the second jump, `hub/benchOffer.ts`): a row of plates
 * in the question box's paper, each led by what holds it - the padlock, the
 * pack, the house - and carrying its things as icons with their counts. The
 * plates are YOUR THINGS' own colours, so the screen that later says the same
 * thing in full is already familiar: green for what comes back whatever
 * happens, a red rim for what a lost raid takes, the sunk grey of an empty
 * slot for what stays at home.
 *
 * The things are packed on to their plates one after another as the box comes
 * up, which is the picture's one piece of motion, and all at once under reduced
 * motion.
 */

/** Paper inside a plate's edge: a count's last digit a pixel clear of even the red plate's two-pixel rim. */
const INSET = 4;
/** Between the lead and a thing, and between things. */
const GAP = 3;
/** Between two plates. */
const BETWEEN = 8;
/** A Pokémon's party icon is drawn this wide: its frame less the clear columns either side. */
const POKEMON_WIDTH = 26;
/** Between an icon and its count. */
const COUNT_GAP = 1;
/** How tall a plate is: room for a Pokémon's icon, which stands taller than an item's. */
const PLATE_HEIGHT = 28;
/** How long after the box comes up the first thing lands, and how long between each after it. */
const PACK_FROM_MS = 90;
const PACK_EVERY_MS = 70;

const PLATE_COLOURS: Readonly<Record<KitPlateKind, { readonly fill: number; readonly line: number; readonly lineWidth: number }>> = {
  // `--safe-wash` and `--safe`, as YOUR THINGS draws a kept member.
  safe: { fill: 0xd7f5dc, line: 0x2f9e46, lineWidth: 1 },
  // The paper, ringed in `--red` twice as thick, as YOUR THINGS draws a member at risk.
  risk: { fill: UI.paper.value, line: UI.seam.value, lineWidth: 2 },
  // An empty slot's sunk grey, in the frame's own ink.
  home: { fill: UI.paperSunk.value, line: UI.inkSoft.value, lineWidth: 1 },
};

/** The word under each plate (`PLATE_WORDS`) in its plate's own line colour; dropped where the box is too short to hold it. */
const WORD_COLOURS: Readonly<Record<KitPlateKind, string>> = { safe: '#2f9e46', risk: UI.seam.css, home: UI.inkSoft.css };
/** Between a plate and its word. */
const WORD_GAP = 2;

const countLabel = (count: number): string => `×${count}`;

/**
 * Draws the plates centred in `room` (the box's paper, in the box's own space)
 * and hands back everything it made, for the box to hold.
 */
export function drawKitPlates(
  scene: Phaser.Scene,
  plates: readonly KitPlate[],
  room: { readonly x: number; readonly y: number; readonly width: number; readonly height: number },
): Phaser.GameObjects.GameObject[] {
  const text = (words: string): Phaser.GameObjects.Text =>
    scene.add.text(0, 0, words, { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: UI.ink.css });
  const measure = (words: string): number => {
    const probe = text(words);
    const width = Math.ceil(probe.width);
    probe.destroy();
    return width;
  };
  const thingWidth = (thing: KitThing): number =>
    ('pokemon' in thing.picture ? POKEMON_WIDTH : ICON_SIZE) + (thing.count > 1 ? COUNT_GAP + measure(countLabel(thing.count)) : 0);
  const laid = layKitPlates(plates, room.width, {
    inset: INSET,
    gap: GAP,
    between: BETWEEN,
    lead: ICON_SIZE,
    thing: thingWidth,
    more: (count) => measure(`+${count}`),
  });
  const rowWidth = laid.length === 0 ? 0 : laid[laid.length - 1].x + laid[laid.length - 1].width;
  const left = room.x + Math.floor((room.width - rowWidth) / 2);
  const wordHeight = (() => {
    const probe = text(PLATE_WORDS.risk);
    const height = Math.ceil(probe.height);
    probe.destroy();
    return height;
  })();
  const worded = room.height >= PLATE_HEIGHT + WORD_GAP + wordHeight;
  const top = room.y + Math.floor((room.height - PLATE_HEIGHT - (worded ? WORD_GAP + wordHeight : 0)) / 2);
  const middle = top + PLATE_HEIGHT / 2;
  const made: Phaser.GameObjects.GameObject[] = [];
  /** Everything packed on to a plate after its lead, in the order it lands. */
  const landing: Phaser.GameObjects.GameObject[][] = [];

  for (const { plate, x, width, shown, more } of laid) {
    const colours = PLATE_COLOURS[plate.kind];
    const back = scene.add.graphics();
    back.fillStyle(colours.fill, 1);
    back.fillRect(left + x, top, width, PLATE_HEIGHT);
    back.lineStyle(colours.lineWidth, colours.line, 1);
    back.strokeRect(left + x + colours.lineWidth / 2, top + colours.lineWidth / 2, width - colours.lineWidth, PLATE_HEIGHT - colours.lineWidth);
    made.push(back);
    if (worded) {
      const word = text(PLATE_WORDS[plate.kind]).setColor(WORD_COLOURS[plate.kind]).setOrigin(0, 0);
      word.setPosition(left + x + Math.floor((width - Math.ceil(word.width)) / 2), top + PLATE_HEIGHT + WORD_GAP);
      made.push(word);
    }
    let at = left + x + INSET;
    made.push(scene.add.image(at, Math.round(middle - ICON_SIZE / 2), iconTextureKey(plate.lead)).setOrigin(0, 0));
    at += ICON_SIZE;
    const things: Phaser.GameObjects.GameObject[] = [];
    for (const thing of shown) {
      at += GAP;
      const picture = thing.picture;
      if ('pokemon' in picture) {
        const species = picture.pokemon;
        if (isFigureSpecies(species)) {
          const [first, second] = pokemonIconFrames(species);
          const key = `pokemon-icon-${species}`;
          if (!scene.anims.exists(key)) {
            scene.anims.create({
              key,
              frames: [
                { key: POKEMON_ICON_TEXTURE, frame: first },
                { key: POKEMON_ICON_TEXTURE, frame: second },
              ],
              frameRate: 1000 / POKEMON_ICON_FRAME_MS,
              repeat: -1,
            });
          }
          // Its frame is wider than it draws: hung so the drawn part sits in its room.
          const sprite = scene.add
            .sprite(at - (POKEMON_ICON_SIZE - POKEMON_WIDTH) / 2, Math.round(middle - POKEMON_ICON_SIZE / 2) - 2, POKEMON_ICON_TEXTURE, first)
            .setOrigin(0, 0)
            .play(key);
          things.push(sprite);
        }
        at += POKEMON_WIDTH;
      } else {
        things.push(scene.add.image(at, Math.round(middle - ICON_SIZE / 2), iconTextureKey(picture.icon)).setOrigin(0, 0));
        at += ICON_SIZE;
      }
      if (thing.count > 1) {
        const count = text(countLabel(thing.count)).setOrigin(0, 0);
        count.setPosition(at + COUNT_GAP, Math.round(middle - count.height / 2) + 2);
        things.push(count);
        at += COUNT_GAP + Math.ceil(count.width);
      }
    }
    if (more > 0) {
      const extra = text(`+${more}`).setOrigin(0, 0).setColor(UI.inkSoft.css);
      extra.setPosition(at + GAP, Math.round(middle - extra.height / 2) + 2);
      things.push(extra);
    }
    made.push(...things);
    landing.push(things);
  }

  // Packed on, a thing at a time, plate by plate.
  if (!prefersReducedMotion()) {
    let delay = PACK_FROM_MS;
    for (const things of landing) {
      for (const thing of things) {
        const shown = thing as unknown as Phaser.GameObjects.Components.Visible;
        shown.setVisible(false);
        scene.time.delayedCall(delay, () => {
          if (thing.active) {
            shown.setVisible(true);
          }
        });
        delay += PACK_EVERY_MS;
      }
    }
  }
  return made;
}
