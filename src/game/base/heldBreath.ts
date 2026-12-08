
/**
 * The moment on the rail, before a jump: the player stands on the portal's edge,
 * the fires drop low, nothing is heard, the house gets to its feet as far as the
 * bet deserves, and what is going over with them stamps across the screen a line
 * at a time - its pictures under AT RISK, with what is SAFE below it. Then the horn, and they go.
 * The fear of a raid was one row of a small panel and then gone at a key press
 * (the third Arena sweep), and this is the same row, felt. Six strangers read the
 * stamp with no heading as an inventory, and one word fixed that.
 *
 * It asks no third press and any key cuts it short, because the two presses from
 * home to the fall are what going again costs. And it says everything only for a
 * team's first raids: after that it stops for one thing, a Pokémon that would not
 * come back or a pack that would be missed, and with neither there is no hold at
 * all, so when it does stop it means something. Phaser-free, so all of it can be
 * asked of a number.
 */

/** How many raids in a row a team has everything shown. */
export const RAIDS_NAMED_IN_FULL = 3;
/**
 * The most lines the screen is asked to hold: AT RISK over a row of what is,
 * and SAFE over a row of what is not. Each row is pictures, one line however
 * many things are in it (`fitStakeThings` says how many fit).
 */
export const MOST_LINES = 4;

/** The key that jumped is still on its way up as this starts, and is not a request to skip it. */
export const BREATH_LISTENS_AFTER_MS = 240;
/** How long before the first line: the view comes back to the player first. */
const WORDS_FROM_MS = 260;
/** How long each line is on its own before the next. */
const WORD_MS = 170;
/** How long it all holds, after the last line. */
const HOLD_MS = 420;

/** How a thing at stake is drawn: a Pokémon by its party icon, anything else by its item icon. */
export type StakePicture = { readonly pokemon: string } | { readonly icon: string };

/**
 * One thing at stake, shown as its picture with its count. Since the captain,
 * playing new (1 Dec 2026), could not read the first jump's words, the breath
 * shows what the question at the rail showed, in the same pictures: RAID PACK
 * and CHARMANDER (YOUR PARTNER) were stamped in words a newcomer had no use for.
 */
export interface StakeThing {
  /** What it is called, for what reads rather than looks (test mode, a driver). */
  readonly name: string;
  readonly picture: StakePicture;
  /** How many: one for a Pokémon or a pack. */
  readonly count: number;
}

/** What goes if the raid does: the same things the rim's panel lists as lost. */
export interface AtRisk {
  /**
   * Most at stake first. Never the partner: it has a place of its own that no
   * wipe can touch (`DeploymentFlow.partnerOnRaid`), so it is only ever `safe`.
   */
  readonly pokemon: readonly { readonly name: string; readonly level: number; readonly species: string }[];
  /** The pack worn, unless it is the Satchel nobody is ever left without. */
  readonly pack: { readonly name: string; readonly icon: string } | null;
  /** Whether that pack is more than the one a new save is issued, and would be missed. */
  readonly packIsBetter: boolean;
  /** The supplies at risk, biggest stack first. */
  readonly items: readonly StakeThing[];
  /** What a lost raid would not take, Pokémon first. */
  readonly safe?: readonly StakeThing[];
}

/** One line of the stamp: a heading in words, or a row of things in pictures, and which lettering it goes up in. */
export interface RailStamp {
  readonly kind: 'risk' | 'safe';
  readonly text?: string;
  readonly things?: readonly StakeThing[];
}

const NOTHING_TO_LOSE = 'NOTHING TO LOSE';
/**
 * What heads the pictures, or a row of a pack and some Poké Balls reads as an
 * inventory rather than as what is about to be bet. It is the rim's own word.
 */
const AT_RISK = 'AT RISK';
const SAFE = 'SAFE';

const pokemonThing = ({ name, species }: { readonly name: string; readonly species: string }): StakeThing => ({
  name: name.toUpperCase(),
  picture: { pokemon: species },
  count: 1,
});

/**
 * What is shown at risk. On a team's first raids everything, whoever is most
 * at stake first; after that whoever is most at stake, else a pack worth more
 * than the one everybody is issued, else nothing - and nothing is no hold
 * (null). An empty list is a first raid with nothing to lose.
 */
export function stakeThings(risk: AtRisk, raidsWithThisTeam: number): readonly StakeThing[] | null {
  const pokemon = [...risk.pokemon].sort((one, other) => other.level - one.level).map(pokemonThing);
  const pack = risk.pack ? [{ name: risk.pack.name.toUpperCase(), picture: { icon: risk.pack.icon }, count: 1 }] : [];
  if (raidsWithThisTeam <= RAIDS_NAMED_IN_FULL) {
    return [...pokemon, ...pack, ...risk.items];
  }
  const hurts = [...pokemon, ...(risk.packIsBetter ? pack : [])];
  return hurts.length === 0 ? null : [hurts[0]];
}

/**
 * The stamp as it goes up: AT RISK over a row of what is, and SAFE over a row
 * of what is not. Nothing at all when there is nothing worth stopping for,
 * which is no hold.
 */
export function railStamps(risk: AtRisk, raidsWithThisTeam: number): readonly RailStamp[] {
  const things = stakeThings(risk, raidsWithThisTeam);
  if (things === null) {
    return [];
  }
  const safe = risk.safe ?? [];
  return [
    ...(things.length === 0
      ? [{ kind: 'risk' as const, text: NOTHING_TO_LOSE }]
      : [
          { kind: 'risk' as const, text: AT_RISK },
          { kind: 'risk' as const, things },
        ]),
    ...(safe.length > 0
      ? [
          { kind: 'safe' as const, text: SAFE },
          { kind: 'safe' as const, things: safe },
        ]
      : []),
  ];
}

/**
 * How many of a row's things fit across the screen, the rest said as "+N" at
 * its end: things go from the end of the row, which is least at stake, and the
 * first always stays. `fits` is whether so many things, and so many left off,
 * are narrow enough as they would be stamped.
 */
export function fitStakeThings(
  things: readonly StakeThing[],
  fits: (shown: readonly StakeThing[], more: number) => boolean,
): { readonly shown: readonly StakeThing[]; readonly more: number } {
  let shown = things.length;
  while (shown > 1 && !fits(things.slice(0, shown), things.length - shown)) {
    shown -= 1;
  }
  return { shown: things.slice(0, shown), more: things.length - shown };
}

/** A row in words, for test mode's `describe()` and a driver's log. */
export function stakeWords(stamp: RailStamp): string {
  return stamp.text ?? (stamp.things ?? []).map(({ name, count }) => (count > 1 ? `${name} ×${count}` : name)).join(', ');
}

/** The least a stamp keeps clear of each edge of the screen, in game pixels. */
export const RAIL_STAMP_EDGE = 8;
/** How far a stamp keeps clear of the FEEDBACK tab's frame, beyond the tab itself. */
const TAB_CLEARANCE = 3;

/**
 * How wide a line of the stamp may be on a screen `width` across. Each line is
 * centred, so what the FEEDBACK tab takes of the right edge is kept clear of on
 * the left as well - when the tab stands beside the stamp at all, which is down
 * to `stampsBottom`, the lowest a stamp can reach. The tab is in game pixels,
 * as `tabOverGame` hands it, or null when it is not over the game.
 */
export function railStampRoom(
  width: number,
  tab: { readonly x: number; readonly y: number; readonly width: number; readonly height: number } | null,
  stampsBottom: number,
): number {
  const beside = tab !== null && tab.y < stampsBottom && tab.x < width;
  const edge = beside ? Math.max(RAIL_STAMP_EDGE, width - tab.x + TAB_CLEARANCE) : RAIL_STAMP_EDGE;
  return width - edge * 2;
}

/** The portal's hole on the screen, in game pixels: the round of cloud and vale the stamp stands over. */
export interface StampHole {
  readonly x: number;
  readonly y: number;
  readonly rx: number;
  readonly ry: number;
}

/** How far every line of the stamp keeps inside the portal's hole, clear of the steps round it, in game pixels. */
export const STAMP_HOLE_MARGIN = 4;
/** How far below the hole's middle the stamp may reach, as a share of the way to its foot, where the player stands. */
export const STAMP_HOLE_REACH = 0.5;

/** How wide a row of the stamp may be to stand in the hole at all: across its middle, clear of the steps each side. */
export function stampHoleRoom(hole: StampHole): number {
  return Math.floor((hole.rx - STAMP_HOLE_MARGIN) * 2);
}

/**
 * Where the stamp's first line goes so that every line stands over the pit,
 * inside the portal's hole and clear of the steps round it by
 * `STAMP_HOLE_MARGIN`, each line centred on the hole: as high as that allows,
 * and reaching no lower than `STAMP_HOLE_REACH` of the way from the hole's
 * middle to its foot, where the player stands. Stamped from the top of the
 * screen instead, on a phone it ran across the portal's rim: SAFE on the
 * steps and the partner's picture over them, the round of the hole cutting
 * through the pictures (the first session's look, 8 Dec 2026). Null when the
 * lines will not stand in the hole however they are placed.
 */
export function stampsTopInHole(lines: readonly { readonly width: number; readonly height: number }[], gap: number, hole: StampHole): number | null {
  if (lines.length === 0) {
    return null;
  }
  const halfAcross = (y: number): number => {
    const down = (y - hole.y) / hole.ry;
    return Math.abs(down) >= 1 ? 0 : hole.rx * Math.sqrt(1 - down * down);
  };
  const tall = lines.reduce((sum, line) => sum + line.height, 0) + gap * (lines.length - 1);
  const lowest = Math.floor(hole.y + hole.ry * STAMP_HOLE_REACH);
  for (let top = Math.ceil(hole.y - hole.ry + STAMP_HOLE_MARGIN); top + tall <= lowest; top += 1) {
    let lineTop = top;
    const inside = lines.every((line) => {
      // A line is a box, and the hole is round: it is inside if its four corners are.
      const half = line.width / 2 + STAMP_HOLE_MARGIN;
      const fits = half <= halfAcross(lineTop) && half <= halfAcross(lineTop + line.height);
      lineTop += line.height + gap;
      return fits;
    });
    if (inside) {
      return top;
    }
  }
  return null;
}

/** How big a bet the house reckons this is. */
export type RailBet = 'nothing' | 'some' | 'big';

/**
 * What the crowd makes of it. A pack better than the one everybody is issued or
 * a whole team going over is big; a bag of Potions is some; a raid with
 * everything in the locker is nothing, and gets polite hands.
 */
export function betOf(risk: AtRisk): RailBet {
  if ((risk.pack !== null && risk.packIsBetter) || risk.pokemon.length >= 2) {
    return 'big';
  }
  return risk.pokemon.length === 0 && risk.pack === null && risk.items.length === 0 ? 'nothing' : 'some';
}

/** How long the breath is held, for so many lines. */
export function breathMs(words: number): number {
  return WORDS_FROM_MS + words * WORD_MS + HOLD_MS;
}

/** How many of the lines are up, and how long the newest has been: it pops in by whole steps of scale. */
export function wordsUpAt(elapsedMs: number, words: number): { readonly count: number; readonly newestMs: number } {
  const count = Math.max(0, Math.min(words, Math.floor((elapsedMs - WORDS_FROM_MS) / WORD_MS) + 1));
  return { count, newestMs: count === 0 ? 0 : elapsedMs - WORDS_FROM_MS - (count - 1) * WORD_MS };
}

