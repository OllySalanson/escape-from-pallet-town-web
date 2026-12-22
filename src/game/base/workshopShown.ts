import type { SupplyItemId } from '../items';
import { nearestBuild, spendableSupply, workshopOffers, type WorkshopVault } from '../hub/workshop';
import { canBeMoved } from './fixtures';

/**
 * What BROCK'S WORKSHOP shows (`base/workshopRoomArt.ts` is the room,
 * `ui/workshopScreen.ts` what stands in it, `scenes/WorkshopScene.ts` what
 * answers a press): every machine he can build, how much of each there are
 * parts for, and the one press there is for it. What a machine takes, and
 * whether it can be paid for, is `hub/workshop.ts`'s to say. Phaser-free.
 */

/** Standing in the yard; every part in; still short of some; or waiting on the one before it. */
export type MachineState = 'built' | 'ready' | 'short' | 'waits';

export interface MachinePart {
  readonly itemId: SupplyItemId;
  readonly quantity: number;
  /** How many of them there are to spare, and never more than it takes. */
  readonly held: number;
}

export interface MachineShown {
  readonly id: string;
  /** In capitals, as every name is. */
  readonly name: string;
  /** What it does for them, in one line. */
  readonly does: string;
  readonly state: MachineState;
  /** What it takes, while that is the question. */
  readonly parts: readonly MachinePart[];
  /** How much of it there is, 0 to 1: its parts in, or all of it once it stands. */
  readonly share: number;
  /** The one that has to stand first. */
  readonly after?: string;
  /** Stands somewhere it could be moved from. */
  readonly moves: boolean;
}

export interface WorkshopShown {
  readonly machines: readonly MachineShown[];
  /** The one he would build next. */
  readonly next: string;
}

export function workshopShown(vault: WorkshopVault, builtIds: readonly string[]): WorkshopShown {
  const offers = workshopOffers(vault, builtIds);
  const machines = offers.map(({ upgrade, state, requires, affordable }): MachineShown => {
    const parts = upgrade.cost.supplies.map(({ itemId, quantity }) => ({ itemId, quantity, held: Math.max(0, Math.min(quantity, spendableSupply(vault, itemId))) }));
    const asked = parts.reduce((sum, { quantity }) => sum + quantity, 0);
    const built = state === 'built';
    const waits = state === 'locked';
    return {
      id: upgrade.id,
      name: upgrade.name.toUpperCase(),
      does: upgrade.effect,
      state: built ? 'built' : waits ? 'waits' : affordable ? 'ready' : 'short',
      parts: built || waits ? [] : parts,
      share: built ? 1 : waits ? 0 : parts.reduce((sum, { held }) => sum + held, 0) / Math.max(1, asked),
      ...(waits && requires ? { after: requires.name.toUpperCase() } : {}),
      moves: built && canBeMoved(upgrade.id),
    };
  });
  return { machines, next: (nearestBuild(offers) ?? offers[0]).upgrade.id };
}

export interface MachinePress {
  /** What the big button says. */
  readonly word: string;
  /** Out into the yard, to build it or to move it; nothing to press for otherwise. */
  readonly goes: 'build' | 'move' | null;
  /** How far the button has filled with the green of one that can be pressed, 0 to 1. */
  readonly filled: number;
}

/** The one press there is for a machine. */
export function machinePress({ state, share, after, moves }: MachineShown): MachinePress {
  switch (state) {
    case 'built':
      return { word: moves ? 'Move' : 'Built', goes: moves ? 'move' : null, filled: moves ? 1 : 0 };
    case 'waits':
      return { word: `After ${after ?? 'the last'}`, goes: null, filled: 0 };
    default:
      return { word: 'Build', goes: state === 'ready' ? 'build' : null, filled: share };
  }
}
