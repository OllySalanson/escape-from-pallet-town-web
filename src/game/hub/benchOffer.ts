import type { StashedPokemon } from '../stash';
import { hasHeard } from './firstWords';
import { isFirstRaid } from './firstRaid';
import { MAX_RUN_PARTY } from './deploymentFlow';

/**
 * A catch carried home waits at base, off the BENCH, and nothing said so. The
 * overnight critic's raid-2 card read "Pidgey stays home: pick who comes at THE
 * BENCH", and a newcomer with one Pokemon on the bench is one faint from losing
 * the raid (problems 6 and 26, 25 Nov 2026). So at the rail, once per save, the
 * first time a lone Pokemon is about to go over with a fit one at base, the
 * hall asks, with the reason first, because without it a newcomer says no (the
 * critic's second pass), and asks with a picture of what the raid would put at
 * risk with the catch along.
 *
 * Asked at the rail rather than in the tunnel after raid one, because the
 * decision belongs to the next jump. Phaser-free; `BaseScene.lookDown` asks it.
 *
 * And asked of every Pokemon received, not only the first catch: Bill's EEVEE,
 * mission 6's reward, waited in THE CHEST through every raid after it, because
 * the one question had been spent on PIDGEY before mission 5 and nothing at the
 * rim named EEVEE (the mid-game look, 9 Dec 2026). So the rail asks once for
 * each fit Pokemon at base that has never raided and never been asked about
 * (`RaidProgress.benchKnown`), the strongest first, while the team has room.
 * A save from before that list asks as it always did: the one catch beside a
 * lone Pokemon, once.
 */
export interface BenchOffer {
  readonly id: string;
  readonly name: string;
}

export function benchOffer(
  progress: {
    readonly firstWordsHeard?: readonly string[];
    readonly benchKnown?: readonly string[];
    readonly raidRecord?: Readonly<Record<string, { readonly deployed: number }>>;
    readonly completedContracts?: readonly string[];
    readonly standingContractsBanked?: number;
  },
  party: readonly StashedPokemon[],
  atBase: readonly StashedPokemon[],
): BenchOffer | undefined {
  if (isFirstRaid(progress) || party.length >= MAX_RUN_PARTY) {
    return undefined;
  }
  const known = progress.benchKnown;
  if (known === undefined && (hasHeard(progress.firstWordsHeard, 'benchCatch') || party.length !== 1)) {
    return undefined;
  }
  const asked = new Set(known ?? []);
  const benched = new Set(party.map(({ id }) => id));
  const waiting = atBase
    .filter(({ id, pokemon }) => !benched.has(id) && !asked.has(id) && !pokemon.isFainted)
    .sort((one, other) => other.pokemon.level - one.pokemon.level)[0];
  return waiting ? { id: waiting.id, name: waiting.pokemon.name } : undefined;
}

/**
 * The answers. The question itself is a picture rather than words: the kit as
 * it would go over with the catch taken along (`BaseScene.lookDown`, the first
 * jump's plates). The locker fills itself with Pokemon first
 * (`secureAutofill.ts`), so the catch that says YES can push the medicine the
 * locker was keeping out into the pack, and "Take PIDGEY along?" said nothing
 * of it: a newcomer saw three Potions SAFE in YOUR THINGS, said YES, and lost
 * them on the wipe (the menus hunt, 2 Dec 2026). The plates show the catch on
 * SAFE and the Potions on AT RISK before the answer, not after it.
 */
export function benchOfferAnswers(offer: BenchOffer): readonly [string, string] {
  return [`TAKE ${offer.name.toUpperCase()}`, 'NOT NOW'];
}
