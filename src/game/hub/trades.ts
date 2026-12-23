import { Pokemon } from '../pokemon/Pokemon';
import type { PokemonBase } from '../pokemon/PokemonBase';
import { EVOLUTIONS } from '../pokemon/evolution';
import { getSpeciesById } from '../pokemon/species';
import { outOnRaidLine } from '../run/raidInFlight';
import type { Stash, StashedPokemon } from '../stash/Stash';
import { withArticle } from '../ui/article';

/**
 * THE TRADER on the lawn by the Pokémon Center: FireRed's in-game trades, and a
 * trade and back. Phaser-free, and the whole rule.
 *
 * **The trades are FireRed's own nine** (pret/pokefirered,
 * `src/data/ingame_trades.h`, FireRed's side of each, made on its ROUTE 2,
 * ROUTE 5, ROUTE 11 and ROUTE 18, in CERULEAN, VERMILION and on CINNABAR): the kind asked for, the
 * kind given and the nickname it comes with, each made once a save, as each
 * of FireRed's is made once. What comes back is at the level of what went, as
 * FireRed's `CreateInGameTradePokemon` makes it. Two of them are the only way
 * a save comes to own their kind - MIMIEN the Mr. Mime, for an Abra, and MARC
 * the Lickitung, for a Golduck (the endgame bug hunt, 12 Nov 2026: neither
 * could be had anywhere).
 *
 * **A trade and back** is what FireRed's four trade evolutions were made for:
 * a Kadabra, Machoke, Graveler or Haunter sent across and sent straight back
 * evolves on the way, as it does in the Cable Club. Nobody here has a second
 * cartridge but the trader, so it is his to offer, as often as asked; it was
 * the only way to an Alakazam or a Gengar.
 *
 * The save keeps only the ids of the trades made (`RaidProgress.tradesMade`);
 * everything else is derived.
 */

export interface InGameTrade {
  readonly id: string;
  /** The kind he asks for. */
  readonly wants: string;
  /** The kind he gives for it, under its FireRed nickname. */
  readonly gives: string;
  readonly nickname: string;
}

export const IN_GAME_TRADES: readonly InGameTrade[] = [
  { id: 'mimien', wants: 'abra', gives: 'mr-mime', nickname: 'MIMIEN' },
  { id: 'zynx', wants: 'poliwhirl', gives: 'jynx', nickname: 'ZYNX' },
  { id: 'ms-nido', wants: 'nidoran-m', gives: 'nidoran-f', nickname: 'MS. NIDO' },
  { id: 'chding', wants: 'spearow', gives: 'farfetchd', nickname: "CH'DING" },
  { id: 'nina', wants: 'nidorino', gives: 'nidorina', nickname: 'NINA' },
  { id: 'marc', wants: 'golduck', gives: 'lickitung', nickname: 'MARC' },
  { id: 'esphere', wants: 'raichu', gives: 'electrode', nickname: 'ESPHERE' },
  { id: 'tangeny', wants: 'venonat', gives: 'tangela', nickname: 'TANGENY' },
  { id: 'seelor', wants: 'ponyta', gives: 'seel', nickname: 'SEELOR' },
];

export const TRADER_NAME = 'TRADER';

/** His id among the people about THE HARBOUR (`base/harbourLife.ts`). */
export const TRADER_ID = 'trader';

/** Who went and who came, for the harbour to show (`feel/tradedAcross.ts`). */
export interface TradeMade {
  readonly gave: Traded;
  readonly got: Traded;
  /** Sent over and straight back, rather than swapped. */
  readonly comesBack: boolean;
  /** It is the one at the player's heel, which is not in two places while it is traded. */
  readonly isPartner: boolean;
}

export interface Traded {
  readonly speciesId: string;
  readonly isShiny: boolean;
}

/** The kind a trade and back turns this one into, if trading is what evolves it. */
export function tradeEvolution(speciesId: string): PokemonBase | undefined {
  const rule = EVOLUTIONS.find((candidate) => candidate.from === speciesId && candidate.trigger.kind === 'trade');
  return rule ? getSpeciesById(rule.to) : undefined;
}

/** What the trader would do with one Pokémon: a trade of his, or a trade and back. */
export type TradeDeal =
  | { readonly kind: 'swap'; readonly trade: InGameTrade; readonly gives: PokemonBase }
  | { readonly kind: 'and-back'; readonly into: PokemonBase };

/** His trade for this kind, if he still has one to make. */
export function openTradeFor(speciesId: string, tradesMade: readonly string[]): InGameTrade | undefined {
  return IN_GAME_TRADES.find((trade) => trade.wants === speciesId && !tradesMade.includes(trade.id));
}

/** What the trader would do with a Pokémon of this kind, if anything. */
export function tradeDealFor(speciesId: string, tradesMade: readonly string[]): TradeDeal | undefined {
  const trade = openTradeFor(speciesId, tradesMade);
  const gives = trade ? getSpeciesById(trade.gives) : undefined;
  if (trade && gives) {
    return { kind: 'swap', trade, gives };
  }
  const into = tradeEvolution(speciesId);
  return into ? { kind: 'and-back', into } : undefined;
}

/**
 * Why the trader will not take this Pokémon now, or undefined when he will.
 * `away` is who the raid in flight has out (`awayOnRaid`).
 */
export function tradeRefusal(
  stash: Stash,
  pokemonId: string,
  away: ReadonlySet<string>,
  tradesMade: readonly string[],
): string | undefined {
  const stored = stash.listPokemon().find((entry) => entry.id === pokemonId);
  if (!stored) {
    return 'That Pokémon isn’t at base.';
  }
  if (away.has(pokemonId)) {
    return outOnRaidLine(stored.pokemon.name);
  }
  const deal = tradeDealFor(stored.pokemon.base.id, tradesMade);
  if (!deal) {
    const done = IN_GAME_TRADES.find((trade) => trade.wants === stored.pokemon.base.id);
    return done ? `I've had my ${stored.pokemon.base.name.toUpperCase()} from you already!` : `I've no trade for a ${stored.pokemon.base.name.toUpperCase()}.`;
  }
  if (deal.kind === 'swap' && stash.partnerId() === pokemonId) {
    return `${stored.pokemon.name.toUpperCase()} is your partner, and stays with you.`;
  }
  return undefined;
}

/**
 * What he says on the lawn before his mat is up: FireRed's own trade line
 * (`Trade_Text_LookingForMonWannaTradeForMon`) for the first trade he still
 * has, how many more there are, and the trade and back.
 */
export function traderLines(tradesMade: readonly string[]): readonly string[] {
  const open = IN_GAME_TRADES.filter((trade) => !tradesMade.includes(trade.id));
  const name = (id: string): string => getSpeciesById(id)?.name.toUpperCase() ?? id;
  const first = open[0];
  return [
    ...(first
      ? [
          `I'm looking for the POKéMON ${name(first.wants)}! Wanna trade one for my ${name(first.gives)}?`,
          ...(open.length > 1 ? [`I'm after ${open.length - 1} more besides.`] : []),
        ]
      : // Said as he says the rest ("I'm looking for", "I'm after"): "I have
        // made every trade I came here to make. Thanks, you are a pal!" was the
        // one line of his left uncontracted (the AI-stank hunt, 7 Dec 2026).
        ["That's every trade I came here for. Thanks, you're a pal!"]),
    'And a KADABRA, MACHOKE, GRAVELER or HAUNTER traded to my game and back evolves on the way.',
  ];
}

/** Somebody sat on THE TRADER's mat (`ui/tradingMat.ts`). */
export interface MatSeat {
  readonly id: string;
  /**
   * One of his nine, for a kind he is after; one of the four that evolve on the
   * way to his game and back; or the one you gave him, which is his now and sits
   * where the one you had for it sat.
   */
  readonly kind: 'swap' | 'and-back' | 'settled';
  readonly sits: PokemonBase;
  /** What he calls his. */
  readonly nickname: string;
  /** The kind it takes. */
  readonly wants: PokemonBase;
  /** Yours of that kind, the first he would be shown first. */
  readonly yours: readonly StashedPokemon[];
}

/** Yours of a kind, as they would be shown him: one that may go before your partner, a plain one before a rare one, and the highest of them first. */
function shownHim(stash: Stash, speciesId: string, stays: (id: string) => boolean): readonly StashedPokemon[] {
  const last = ({ id, pokemon }: StashedPokemon): number => (stays(id) ? 2 : 0) + (pokemon.shiny ? 1 : 0);
  return stash
    .listPokemon()
    .filter(({ pokemon }) => pokemon.base.id === speciesId)
    .sort((one, other) => last(one) - last(other) || other.pokemon.level - one.pokemon.level);
}

/**
 * Everybody on his mat: his nine, always in the same nine places, and after them
 * a place for each kind at home that only a trade evolves. What he wants is read
 * off whoever is sat there, so his list is them.
 */
export function matSeats(stash: Stash, away: ReadonlySet<string>, tradesMade: readonly string[]): readonly MatSeat[] {
  const stays = (id: string): boolean => tradeRefusal(stash, id, away, tradesMade) !== undefined;
  const his = IN_GAME_TRADES.flatMap((trade): MatSeat[] => {
    const [wants, gives] = [getSpeciesById(trade.wants), getSpeciesById(trade.gives)];
    if (!wants || !gives) {
      return [];
    }
    return tradesMade.includes(trade.id)
      ? [{ id: trade.id, kind: 'settled', sits: wants, nickname: trade.nickname, wants, yours: [] }]
      : [{ id: trade.id, kind: 'swap', sits: gives, nickname: trade.nickname, wants, yours: shownHim(stash, trade.wants, stays) }];
  });
  const overAndBack = EVOLUTIONS.filter(({ trigger }) => trigger.kind === 'trade').flatMap((rule): MatSeat[] => {
    const [wants, into] = [getSpeciesById(rule.from), getSpeciesById(rule.to)];
    const yours = shownHim(stash, rule.from, stays);
    return wants && into && yours.length > 0 ? [{ id: `back:${rule.from}`, kind: 'and-back', sits: into, nickname: into.name, wants, yours }] : [];
  });
  return [...his, ...overAndBack];
}

/** The Pokémon a trade of his hands back, at the level of the one that went: FireRed's own rule. */
export function tradedPokemon(trade: InGameTrade, level: number): Pokemon {
  const species = getSpeciesById(trade.gives);
  if (!species) {
    throw new Error(`The trader gives a species the game does not have: ${trade.gives}.`);
  }
  const pokemon = new Pokemon(species, level);
  pokemon.giveNickname(trade.nickname);
  return pokemon;
}

/** What is said back in the yard once a trade is made: FireRed's own lines. */
export function tradeMadeLines(given: string, deal: TradeDeal, received: string): readonly string[] {
  if (deal.kind === 'swap') {
    return [`${given} went to the TRADER. ${received} came back!`, 'Hey, thanks! It went into THE CHEST.'];
  }
  return [`${given} went over to the TRADER's game, and came straight back.`, `Congratulations! Your ${given} evolved into ${received}!`];
}

/** The trades made, as a save keeps them: known ids, once each. */
export function clampTradesMade(value: unknown): readonly string[] {
  return Array.isArray(value)
    ? [...new Set(value.filter((id): id is string => typeof id === 'string' && IN_GAME_TRADES.some((trade) => trade.id === id)))]
    : [];
}
