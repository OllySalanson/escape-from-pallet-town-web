import { formatMoney, getItemById, isCurrency, itemCountTag, itemNameFor } from '../items';
import { STARTING_PACK_ID } from '../items/packs';
import { levelText } from '../pokemon/levelText';
import { withArticle } from '../ui/article';
import { fireRedCaps } from '../ui/fireRedCaps';
import type { ExtractionReport, ReportItem, ReportPokemon, ReportProgress } from './extractionReport';

/**
 * What is on the floor of THE RAID ARENA when a raid that got out tips its bag
 * out (Olly, 22 Dec 2026): FULL REPORT was a ledger, and is now the things
 * themselves, the team that walked out, and whoever was caught stepped forward.
 *
 * Read off the same report the ledger was, so it can claim nothing the save did
 * not receive. What it leaves out is what went in and came back unchanged - what
 * was at stake, what was safe, the pack - which is nothing to show anybody.
 * Pure, so what is said of each is held by tests.
 */
export interface TippedThing {
  readonly id: string;
  /** The picture of it, by its name in `ui/icons.ts`. */
  readonly itemId: string;
  /** Its picture where it is no item's: a job's (`objectives/jobPicture.ts`). */
  readonly icon?: string;
  readonly name: string;
  /** On its corner where there is more than one of it: "×3", or money's sum. */
  readonly count: string;
  /** The one line said of it when it is pointed at, or nothing where the thing itself says it (`does` of the item). */
  readonly does?: string;
  /** Stamped as Oak stamps it: a mission's thing HOME, a job DONE. */
  readonly stamp?: 'HOME' | 'DONE';
}

export interface TippedMate {
  readonly dexId: number;
  readonly name: string;
  readonly level: number;
  readonly shiny: boolean;
  readonly fainted: boolean;
  /** Called over their head: a new level, or that they are new. */
  readonly cry: string;
  readonly does: string;
}

export interface TippedOutShown {
  /** The bag it all came out of, by item id. */
  readonly pack: string;
  /** What came out of it, in the order it falls: what somebody is waiting for first, and the money last. */
  readonly things: readonly TippedThing[];
  readonly team: readonly TippedMate[];
  /** Whoever came home who had not gone. */
  readonly caught: readonly TippedMate[];
  /** What the raid was, until something is pointed at. */
  readonly raid: { readonly name: string; readonly does: string };
}

const thingOf = ({ itemId, label, quantity }: ReportItem, more: Partial<TippedThing> = {}): TippedThing => ({
  id: itemId,
  itemId,
  name: isCurrency(itemId) ? formatMoney(quantity) : fireRedCaps(getItemById(itemId)?.displayName ?? label),
  count: isCurrency(itemId) || quantity > 1 ? itemCountTag(itemId, quantity) : '',
  ...more,
});

/** Everything that came out of the bag: each kind once, however many and whoever paid it. */
function thingsOut(report: ExtractionReport): readonly TippedThing[] {
  // MISSION 1's is a PIDGEY and no item: the ball it came home in, as its row on the card is (`ExtractionScene`, `missionRow`).
  const missions = (report.missionsHome ?? []).map(
    ({ itemId, title }): TippedThing =>
      itemId === undefined ? { id: 'pidgey', itemId: '', icon: 'poke-ball', name: title, count: '', stamp: 'HOME' } : thingOf({ itemId, label: title, quantity: 1 }, { name: title, stamp: 'HOME' }),
  );
  const { contract } = report;
  const job: readonly TippedThing[] =
    contract?.complete && contract.name && contract.icon ? [{ id: 'job', itemId: '', icon: contract.icon, name: contract.name, count: '', does: contract.reward, stamp: 'DONE' }] : [];
  const gear = report.gear
    .filter(({ fate }) => fate === 'found')
    .map(({ itemId, label, holder }) => ({ ...thingOf({ itemId, label, quantity: 1 }), id: `held:${itemId}:${holder}` }));
  const stamped = new Set(missions.map(({ itemId }) => itemId));
  const paid = new Map(report.ledgerPaid.items.map(({ itemId, quantity }) => [itemId, quantity]));
  const found = report.ledgerFound.items.filter(({ itemId }) => !stamped.has(itemId));
  const both = found.map((item) => {
    const wage = paid.get(item.itemId) ?? 0;
    return thingOf({ ...item, quantity: item.quantity + wage }, wage > 0 ? { does: `${itemCountTag(item.itemId, wage)} of it for the job.` } : {});
  });
  const only = report.ledgerPaid.items.filter(({ itemId }) => !found.some((item) => item.itemId === itemId)).map((item) => thingOf(item, { does: 'For the job.' }));
  const all = [...both, ...only];
  return [...missions, ...job, ...gear, ...all.filter(({ itemId }) => !isCurrency(itemId)), ...all.filter(({ itemId }) => isCurrency(itemId))];
}

const mateOf = (pokemon: ReportPokemon, cry: string, does: string): TippedMate => ({
  dexId: pokemon.dexId,
  name: fireRedCaps(pokemon.name),
  level: pokemon.level,
  shiny: pokemon.shiny === true,
  fainted: pokemon.currentHp <= 0,
  cry,
  does,
});

/** Everybody who went, with what the raid taught each of them. */
function teamHome(report: ExtractionReport): readonly TippedMate[] {
  const left: ReportProgress[] = [...report.progress];
  return (report.team ?? []).map((mate) => {
    const at = left.findIndex(({ dexId, name, toLevel, fromLevel }) => dexId === mate.dexId && name === mate.name && toLevel === mate.level && fromLevel === mate.fromLevel);
    const [learned] = at < 0 ? [] : left.splice(at, 1);
    const grew = mate.level > mate.fromLevel;
    const said = [
      grew ? `Up from ${levelText(mate.fromLevel)}.` : learned ? `${learned.experienceGained} XP.${learned.experienceToNextLevel > 0 ? ` ${learned.experienceToNextLevel} more to ${levelText(mate.level + 1)}.` : ''}` : '',
      mate.currentHp <= 0 ? 'Fainted.' : '',
    ];
    return mateOf(mate, grew ? `${levelText(mate.level)}!` : '', said.filter(Boolean).join(' '));
  });
}

const times = (count: number): string => (count === 1 ? '' : count === 2 ? ' twice' : ` ${count} times`);

/** "a POTION", "2 POTIONS", or of more than one kind "5 things". */
function thingsSaid(items: readonly ReportItem[]): string {
  const [{ itemId, quantity }] = items;
  if (items.length > 1) {
    return `${items.reduce((sum, each) => sum + each.quantity, 0)} things`;
  }
  const name = fireRedCaps(itemNameFor(itemId, quantity));
  return quantity === 1 ? withArticle(name) : `${quantity} ${name}`;
}

/** What was done out there, in one sentence of the two things most worth saying; or, on a raid nothing happened on, how that went. */
function whatWasDone({ spent = [], handedOver = [], did, ledgerFound, ledgerPaid }: ExtractionReport): string {
  const deeds = [
    did && did.escapes > 0 ? `got away from the hunter${times(did.escapes)}` : '',
    handedOver.length > 0 ? `handed over ${thingsSaid(handedOver)}` : '',
    did && did.trainers > 0 ? `beat ${did.trainers === 1 ? 'a trainer' : `${did.trainers} trainers`}` : '',
    spent.length > 0 ? `used ${thingsSaid(spent)}` : '',
  ].filter(Boolean);
  if (deeds.length > 0) {
    return `You ${deeds.slice(0, 2).join(' and ')}.`;
  }
  return [ledgerFound, ledgerPaid].some(({ pokemon, items }) => pokemon.length + items.length > 0) ? 'Nobody stopped you.' : 'The bag is empty.';
}

/**
 * The floor after `report`, or null where the account is still words: a raid
 * that was lost, or one another window settled. `clock` is what is said of the
 * raid's clock where it was not close, and `news` anything about the save or
 * the base that has to be read before what the raid was.
 */
export function tippedOutOf(report: ExtractionReport, { clock, news }: { readonly clock: string; readonly news: string }): TippedOutShown | null {
  if (report.outcome !== 'ESCAPED' || report.settledElsewhere) {
    return null;
  }
  return {
    pack: report.pack?.itemId ?? STARTING_PACK_ID,
    things: thingsOut(report),
    team: teamHome(report),
    caught: [
      ...report.ledgerFound.pokemon.map((pokemon) => mateOf(pokemon, pokemon.cameBack ? '' : 'NEW!', pokemon.cameBack ? 'Back from where they fell.' : 'Yours now.')),
      ...report.ledgerPaid.pokemon.map((pokemon) => mateOf(pokemon, 'NEW!', 'For the job.')),
    ],
    // MISSION 1 has no clock anywhere, so it is called by what it brought home.
    raid: { name: report.closeCall ?? (report.noClock ? (report.missionsHome?.[0]?.title ?? 'HOME') : clock), does: news || whatWasDone(report) },
  };
}
