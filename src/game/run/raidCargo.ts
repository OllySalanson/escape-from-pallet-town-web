import { ITEM_DEFINITIONS, blocksFor, fitsInGrid, getItemById, lastBlockOf, stackSizeOf, type Bag, type GridCargo } from '../items';
import type { Pokemon } from '../pokemon';
import { cargoSquaresLabel, pokemonCargo, pokemonCargoCells } from '../pokemon/pokemonCargo';
import type { RunSnapshot } from './RunManager';

/**
 * The raid side of a Pokemon's footprint: what the pack is carrying home, and
 * what it says when the next one will not go in.
 *
 * The raid's own catch list (`RunSnapshot.caughtPokemon`, which gifts join) is
 * the single truth, and it already holds a caught Pokemon whether it went into
 * the party or into the raid's stash - both are cargo, because neither was
 * deployed. The pack is told this list rather than a piece at a time, so a
 * battle that rebuilds the world cannot charge for the same Pidgey twice.
 */

/** Every Pokemon this raid is carrying home, as squares of the pack. */
export function raidPackCargo(carried: readonly Pokemon[]): readonly GridCargo[] {
  return carried.map((pokemon, index) => pokemonCargo(`carried-${index}`, pokemon));
}

/** Points a raid pack at what the raid is carrying, all but a catch that walks (`RunSnapshot.walkingCatch`). Safe to call every frame. */
export function syncPackCargo(bag: Bag, snapshot: Pick<RunSnapshot, 'caughtPokemon' | 'walkingCatch'>): void {
  bag.setCargo(raidPackCargo(snapshot.caughtPokemon.filter((pokemon) => pokemon !== snapshot.walkingCatch)));
}

/** Whether one more Pokemon would go into the pack beside what is in it. */
export function packHasRoomForPokemon(bag: Bag, pokemon: Pokemon): boolean {
  return bag.fitsCargo(pokemonCargo('incoming', pokemon));
}

/** The pack's contents once one of `thrown` has left it: the ball the catch is thrown with. */
function contentsOnceThrown(bag: Bag, thrown: string | undefined): Readonly<Record<string, number>> {
  const contents = bag.toJSON();
  if (!thrown || !(contents[thrown] > 0)) {
    return contents;
  }
  return { ...contents, [thrown]: contents[thrown] - 1 };
}

/**
 * Whether the pack will have room for this Pokemon once the ball it is caught
 * with has been thrown. The ball is one of the pack's squares and is gone
 * before anything is caught, so it is room: counted in, a Pidgey needing four
 * squares beside three free and the ball made the player put a Pecha Berry
 * down for nothing (AI playtests, 22 Nov 2026).
 */
export function packHasRoomOnceThrown(bag: Bag, pokemon: Pokemon, thrown?: string): boolean {
  if (packHasRoomForPokemon(bag, pokemon)) {
    return true;
  }
  const capacity = bag.capacity;
  return (
    capacity === null ||
    (thrown !== undefined && fitsInGrid(contentsOnceThrown(bag, thrown), capacity, [...bag.cargo, pokemonCargo('incoming', pokemon)]))
  );
}

/**
 * Makes room for one more Pokemon where the squares are there and only the
 * arrangement is in the way.
 *
 * A refusal has to mean "there is no room", never "there is no room the way you
 * have packed it" - the second is a wall the player cannot get over from inside
 * a battle, which is the fault the make-room screen exists to answer and which
 * a re-pack answers for free. The pack gives up its arrangement rather than
 * keeping it, because the Pokemon is not in the contents the packer could seat
 * around yet; `reseated` is what the caller says out loud.
 *
 * @returns Whether the pack can now take it, and whether it had to re-pack.
 */
export function clearPackRoomForPokemon(
  bag: Bag,
  pokemon: Pokemon,
): { readonly fits: boolean; readonly reseated: boolean } {
  if (packHasRoomForPokemon(bag, pokemon)) {
    return { fits: true, reseated: false };
  }
  if (!bag.tidyWouldFitCargo(pokemonCargo('incoming', pokemon))) {
    return { fits: false, reseated: false };
  }
  bag.unarrange();
  return { fits: packHasRoomForPokemon(bag, pokemon), reseated: true };
}

/**
 * What the raid says when the pack has no room for a Pokemon.
 *
 * It names the Pokemon and its price in squares, because the grid's whole
 * promise is that a refusal tells the player exactly what they would have to
 * put down - "the pack is full" on its own is a wall, not a decision.
 */
export function packFullForPokemonLine(pokemon: Pokemon, bag?: Pick<Bag, 'layout'>): string {
  const squares = cargoSquaresLabel(pokemonCargoCells(pokemon.base.id));
  return `No room in the pack! ${pokemon.name.toUpperCase()} needs ${squares}${bag ? `, and ${freeSquaresLabel(bag, pokemonCargoCells(pokemon.base.id))}` : ''}.`;
}

/**
 * How many of the pack's squares are empty, as the refusal says it beside what
 * the catch needs. Without it a player putting things down one at a time could
 * not tell how far off they were, and dropped Potions they needed (AI
 * playtest, 20 Nov 2026). Free squares may still be the wrong shape, which the
 * rows below say drop by drop (`packRoomPrompt`).
 */
function freeSquaresLabel(bag: Pick<Bag, 'layout'>, needed: number): string {
  const { cellsUsed, cellsTotal } = bag.layout();
  const free = Math.max(0, cellsTotal - cellsUsed);
  const count = free === 0 ? 'none are free' : free === 1 ? '1 is free' : `${free} are free`;
  // Enough squares that are not in its shape: said, or "needs 4, and 4 are free" reads as a fault.
  return free >= needed ? `${count}, but not in its shape` : count;
}

/**
 * One thing in the pack that could be put down to make room, priced in squares.
 *
 * `freesEnough` is asked of the packer rather than reasoned about: four free
 * squares scattered around a Potion are not a seat for a 2x2 Pidgey, so whether
 * one Potion is the answer, or two, can only be found by taking them out and
 * re-packing.
 */
export interface PackRoomChoice {
  readonly itemId: string;
  /** What the row calls it, in the catalogue's own words. */
  readonly displayName: string;
  readonly carried: number;
  /**
   * How many one press puts down: as few as make the room, so one press is all
   * it takes; or, where all of them together would not, one of them. A first
   * PIDGEY needed three squares and each press put down one Potion, so a
   * player pressing on threw three away and never knew (22 Dec 2026). A find
   * that stacks on a square (money) goes down a square at a time - a single ₽1
   * out of a bundle of two hundred and fifty frees nothing at all.
   */
  readonly drops: number;
  /** The squares one of them stands on. */
  readonly squares: number;
  /** The squares putting `drops` down frees. */
  readonly frees: number;
  /** Whether putting `drops` down is room enough on its own. */
  readonly freesEnough: boolean;
}

/**
 * What the pack could put down to make room for a Pokemon, in catalogue order.
 *
 * Only supplies: what is already being carried home is what the raid was for,
 * and letting a fight talk a player out of a Pokemon they have already caught
 * is a decision for a screen with more room than a battle panel. An empty list
 * therefore means there is genuinely nothing here to trade, which is a fact the
 * refusal has to be able to state rather than a case it can ignore.
 *
 * `keepOne` is the thing the room is being made *for* - the ball waiting to be
 * thrown. The last of it is never offered, because a list that invites the
 * player to put down the ball that would make the catch is a second trap in
 * the same breath as the first. Nor is what `keeps` says is somebody's: one
 * press there threw a whole mission away (`hub/errands.ts`, `somebodysThings`).
 */
export function packRoomChoices(
  bag: Bag,
  pokemon: Pokemon,
  keepOne?: string,
  keeps: (itemId: string) => boolean = () => false,
): readonly PackRoomChoice[] {
  const incoming = pokemonCargo('incoming', pokemon);
  const contents = bag.toJSON();
  // What is put down is weighed against the pack the throw leaves behind.
  const afterThrow = contentsOnceThrown(bag, keepOne);
  const capacity = bag.capacity;
  return ITEM_DEFINITIONS.filter(
    (item) => (contents[item.id] ?? 0) > (item.id === keepOne ? 1 : 0) && !keeps(item.id),
  ).map((item) => {
    const carried = contents[item.id];
    const toGive = afterThrow[item.id] ?? 0;
    const dropsOf = (blocks: number): number => lastBlockOf(item.id, toGive) + (blocks - 1) * stackSizeOf(item.id);
    const makesRoom = (blocks: number): boolean =>
      capacity === null || fitsInGrid({ ...afterThrow, [item.id]: toGive - dropsOf(blocks) }, capacity, [...bag.cargo, incoming]);
    const all = blocksFor(item.id, toGive);
    const freesEnough = makesRoom(all);
    // Putting more down never takes room away, so the least is found by halving.
    let blocks = 1;
    for (let high = freesEnough ? all : 1; blocks < high; ) {
      const middle = Math.floor((blocks + high) / 2);
      if (makesRoom(middle)) {
        high = middle;
      } else {
        blocks = middle + 1;
      }
    }
    const squares = item.footprint.width * item.footprint.height;
    return { itemId: item.id, displayName: item.displayName, carried, drops: dropsOf(blocks), squares, frees: squares * blocks, freesEnough };
  });
}

/**
 * What a player would miss least of what the list could put down, in
 * Pokédollars or thereabouts: the workshop's parts first, as the pack chooses
 * for itself (`world/roomForErrand.ts`), then money and medicine by what Bill
 * asks for them, and the balls after those, because a catch is what is being
 * tried for. Null is never opened on: somebody's lost thing, a key, a disc, a
 * piece of gear, a stone.
 */
function missedBy({ itemId, drops }: PackRoomChoice): number | null {
  const effect = getItemById(itemId)?.effect;
  switch (effect?.type) {
    case 'material':
      return drops / 100;
    case 'currency':
      return drops;
    case 'heal':
      // A Potion's ₽120 for its 20 HP.
      return effect.amount * 6 * drops;
    case 'cure-status':
      return 80 * drops;
    case 'capture-modifier':
      return 10_000 * effect.multiplier * drops;
    default:
      return null;
  }
}

/**
 * The row the list opens on: the one that makes the room in one press and would
 * be missed least, so a steady press gives up the least it can and catches.
 * Where no one kind makes it, the kind that would be missed least.
 */
export function packRoomOpening(choices: readonly PackRoomChoice[]): number {
  const ranked = choices
    .map((choice, index) => ({ index, enough: choice.freesEnough, missed: missedBy(choice) }))
    .filter((row): row is { index: number; enough: boolean; missed: number } => row.missed !== null)
    .sort((a, b) => Number(b.enough) - Number(a.enough) || a.missed - b.missed || a.index - b.index);
  return ranked[0]?.index ?? Math.max(0, choices.findIndex((choice) => choice.freesEnough));
}

/**
 * Whether the pack could hold this Pokemon at all, with everything that can be
 * put down put down: only the Pokemon already carried and what is somebody's
 * (`keeps`), and the one ball being thrown gone, as it is by the time anything is caught. When it cannot, the make-room panel has nothing
 * to offer - a 12-square Satchel carrying a 6-square Ivysaur can never seat a
 * 9-square Alakazam, and the panel took four items off a veteran one at a
 * time before the throw was given up (playtest, 20 Nov 2026).
 */
export function packCouldEverHoldPokemon(bag: Bag, pokemon: Pokemon, keeps: (itemId: string) => boolean = () => false): boolean {
  const capacity = bag.capacity;
  const kept = Object.fromEntries(Object.entries(bag.toJSON()).filter(([itemId]) => keeps(itemId)));
  return (
    capacity === null ||
    // The ball kept for the throw has left the pack by the time anything is caught.
    fitsInGrid(kept, capacity, [...bag.cargo, pokemonCargo('incoming', pokemon)])
  );
}

/** What the raid says when no amount of putting things down would make room. */
export function packNeverFitsPokemonLine(pokemon: Pokemon): string {
  return `${packFullForPokemonLine(pokemon)} Even with everything else put down, this pack cannot hold it.`;
}
