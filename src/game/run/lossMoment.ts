import { errandForItem } from '../hub/errands';
import { STARTING_PACK_ID } from '../items/packs';
import type { GridPosition } from '../movement/gridMovement';
import type { WorldMapId } from '../worldMap';
import type { HunterRivalId } from '../world/hunters';
import type { ExtractionReport, ReportItem, ReportMission, ReportPokemon } from './extractionReport';

/**
 * What a lost raid opens on: one card, built like the one a raid that got out
 * opens on (`resultMoment.ts`), and the only screen between the last battle
 * line and the way home.
 *
 * It used to be four: three pages of line-up, each held for a key, then a
 * page of fourteen sentences with LOCKER, ENRAGED and WIPE in it. A newcomer
 * lost her first raid five minutes in and read all of it, and the best line
 * was buried in the middle, what beat her (the launch morning's MISSING 2, 11
 * Dec 2026). The
 * captain: "Yeah, we don't want any walls of text."
 *
 * So a loss is one picture. The team that came home stands beside THE CHEST,
 * carried home fainted; the raid's pack spills three ways - what THE LOCKER
 * held flies into the chest, what the raid found drops onto the ground where
 * the player fell, under the portal's cloud that keeps it one raid, and the
 * rest falls out of the pack grey and is gone. Over it all, in big words,
 * that it was lost; and beside the thing that beat them, who it was and one
 * thing to try. The sums are the full report's, one key away, as it is after a
 * win: "SHELLDER hit for about 7 a turn, you for about 2. You never used your 3
 * Potions, your Oran Berry or your Sitrus Berry." was arithmetic and then a
 * telling off (a player who does not play games, 22 Dec 2026).
 *
 * Pure, like `resultMoment.ts`, so what stands where is held by tests.
 */
export interface LossMoment {
  /** That it was lost, in a few big words. */
  readonly headline: string;
  /** Who knocked them out (`knockedOutLine`) and one thing to try next time, after any badge won before the fall; empty when there is none of it. */
  readonly line: string;
  /** The Pokémon out when the last of the team fell, standing over the line; absent for the clock, or a report written before it was named. */
  readonly foe?: ReportPokemon;
  /** The hunter whose it was: the card says who with their own plate (`moments/hunterEntrance.ts`), for one who has one. */
  readonly hunter?: HunterRivalId;
  /** Lost to the clock rather than in a fight: the clock is what beat them, and it stands where the foe would. */
  readonly timer: boolean;
  /** The Pokémon that came home - the partner, and any RESCUE held - carried as the fight left them. */
  readonly team: readonly ReportPokemon[];
  /** The pack the raid was carried in, by item id. */
  readonly packItemId: string;
  /** Whether the pack went down with the raid: it greys where it stands. */
  readonly packLost: boolean;
  /** What RESCUE brought home, flying into THE CHEST; null when it held nothing. */
  readonly home: LossPile | null;
  /**
   * The mission whose thing RESCUE brought home, its ribbon stamped HOME under
   * the chest it is in. Lost a raid with JOY's MEDICINE BAG kept, a player
   * read only that it was lost, and was thanked for it at her door as though
   * it had been won (a new player, 12, 22 Dec 2026).
   */
  readonly mission?: ReportMission;
  /** What waits where the player fell, one raid (`lostHaul.ts`); null when nothing does. */
  readonly waits: LossPile | null;
  /** The very place it waits, whose ground the card lays the bag on (`world/groundPatch.ts`); absent for a report that does not say. */
  readonly fell?: { readonly mapId: WorldMapId; readonly tile: GridPosition };
  /** What is gone for good, falling grey out of the pack; null when nothing is. */
  readonly gone: LossPile | null;
}

/** One thing on its way somewhere: a stack of an item, or a Pokémon. */
export type LossThing =
  | { readonly kind: 'item'; readonly itemId: string; readonly quantity: number; readonly label: string }
  | { readonly kind: 'pokemon'; readonly dexId: number; readonly shiny: boolean; readonly label: string };

/** Where some of it went: what is drawn going there, and how many more went that are not. */
export interface LossPile {
  readonly things: readonly LossThing[];
  /** How many more went there than are drawn, said as one "+N" in the last cell. */
  readonly more: number;
}

/**
 * The cells a pile draws under its place before the last says "+N": three,
 * one row under a picture, so the three places stand side by side even on a
 * phone held upright.
 */
export const LOSS_PILE_SHOWN = 3;

/** How many caught and not kept stand by the bag where they fell, one on each side of it; a third is in the row with the things. */
export const LOSS_STANDING = 2;

/**
 * The words under the bag lying where the player fell: the one place on the
 * card that is not a picture they already know - the chest is THE CHEST, and
 * a red cross is gone - and the place the next raid can go back to.
 */
export const LOSS_WHERE = 'Where you fell';

/** The headline over a loss in a fight, and over one lost to the clock. */
export const LOSS_HEADLINE = { defeated: 'YOU WENT DOWN.', timer: 'THE CLOCK RAN OUT.', 'given-up': 'YOU GAVE IT UP.' } as const;

const itemThing = (item: ReportItem): LossThing => ({ kind: 'item', itemId: item.itemId, quantity: item.quantity, label: item.label });

const pokemonThing = (pokemon: ReportPokemon): LossThing => ({ kind: 'pokemon', dexId: pokemon.dexId, shiny: pokemon.shiny === true, label: pokemon.name });

/** Whether a thing is what somebody at base sent the raid for (`hub/errands.ts`). */
const isErrandThing = (thing: LossThing): boolean => thing.kind === 'item' && errandForItem(thing.itemId) !== undefined;

/**
 * A pile of things, three drawn at most - two and a "+N" for a longer one - or
 * null for none. Somebody's errand thing is drawn first: a mission's BOLTHOLE
 * KEY lost to the clock was folded into MORE behind five cards of Potions and
 * Balls, the one thing the raid went down for never seen (missions first-hour
 * playtest, 6 Dec 2026).
 */
function pileOf(all: readonly LossThing[]): LossPile | null {
  if (all.length === 0) {
    return null;
  }
  const things = [...all.filter(isErrandThing), ...all.filter((thing) => !isErrandThing(thing))];
  const shown = things.length <= LOSS_PILE_SHOWN ? things : things.slice(0, LOSS_PILE_SHOWN - 1);
  return { things: shown, more: things.length - shown.length };
}

/** The card a lost raid opens on, or null for a raid that was not lost. */
export function lossMoment(report: ExtractionReport): LossMoment | null {
  if (report.outcome !== 'WIPED' || report.settledElsewhere) {
    return null;
  }
  const timer = report.cause === 'timer';
  const packLost = report.pack?.fate === 'lost';
  // Gear goes down with the Pokémon holding it, whatever THE LOCKER held, so
  // it falls with the rest of what is gone; gear on the partner comes home on it.
  const lostGear = report.gear.filter((piece) => piece.fate === 'lost').map((piece) => itemThing({ itemId: piece.itemId, label: piece.label, quantity: 1 }));
  const waiting = report.waiting;
  // A badge won before the fall is still won, and the biggest thing a raid can do: said before what beat them.
  const badge = report.badgesWon?.[0]?.replace(/!.*/, '!');
  // A report kept from before it said who (`resultKept.ts`) still knows who was out.
  const beaten = timer ? '' : (report.knockedOutBy ?? (report.foe ? `Knocked out by ${report.foe.name.toUpperCase()}.` : ''));
  return {
    headline: LOSS_HEADLINE[report.cause ?? 'defeated'],
    line: [badge ?? '', beaten, timer ? '' : (report.nextTime ?? '')].filter((part) => part !== '').join(' '),
    ...(!timer && report.foe ? { foe: report.foe } : {}),
    ...(!timer && report.hunter ? { hunter: report.hunter } : {}),
    timer,
    team: [...(report.partner ? [report.partner] : []), ...report.secured.pokemon],
    packItemId: report.pack?.itemId ?? STARTING_PACK_ID,
    packLost,
    home: pileOf(report.secured.items.map(itemThing)),
    ...(report.missionsHome?.[0] ? { mission: report.missionsHome[0] } : {}),
    // A Pokémon caught on the way before the things: it is somebody.
    waits: waiting ? pileOf([...waiting.pokemon.map(pokemonThing), ...waiting.items.map(itemThing)]) : null,
    ...(waiting?.at ? { fell: waiting.at } : {}),
    gone: pileOf([...report.ledger.pokemon.map(pokemonThing), ...lostGear, ...report.ledger.items.map(itemThing)]),
  };
}
