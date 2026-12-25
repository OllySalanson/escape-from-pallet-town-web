import { MoveCategory, type MoveBase } from './MoveBase';

/**
 * FireRed's `sWeightToDamageTable`: a target lighter than this many hectograms
 * is hit with this much power, and one heavier than them all with 120.
 */
const POWER_BY_WEIGHT = [[100, 20], [250, 40], [500, 60], [1000, 80], [2000, 100]] as const;
const HEAVIEST = 120;

/** What a move hits this target with: its own power, or how heavy the target is (Low Kick). */
export const movePower = (move: MoveBase, target: { readonly weightHg: number }): number =>
  move.powerByWeight ? (POWER_BY_WEIGHT.find(([under]) => target.weightHg < under)?.[1] ?? HEAVIEST) : move.power;

/** The same move hitting this hard for once, as a rule of its own has it (`MoveRule`). */
export const withPower = (move: MoveBase, power: number): MoveBase =>
  power === move.power ? move : (Object.assign(Object.create(Object.getPrototypeOf(move) as object), move, { power }) as MoveBase);

/** The same with nobody in front of it yet, for ranking one move against another: the middle of the table, where most of Kanto weighs in. */
export const typicalPower = (move: MoveBase): number => (move.powerByWeight ? 60 : move.power);

/**
 * How a move's power is written where there is no foe to read it against.
 * FireRed writes three dashes for a power it cannot give, and its description
 * says the rest: "A low, tripping kick that inflicts more damage on heavier foes."
 */
export const powerWords = (move: MoveBase): string =>
  move.category === MoveCategory.Status || move.power <= 0 ? 'NO DAMAGE' : `POWER ${move.powerByWeight ? '---' : move.power}`;
