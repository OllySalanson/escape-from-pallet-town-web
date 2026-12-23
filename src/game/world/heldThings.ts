import type { Direction, GridPosition } from '../movement/gridMovement';
import { Pokemon } from '../pokemon';
import { getSpeciesById } from '../pokemon/species';
import type { TrainerFrontPicId } from '../pokemon/battle/trainerFrontPics';
import type { CastCharacterDesignId } from './characterDesigns';
import type { WorldMapId } from '../worldMap';
import type { RunTrainerEncounter } from './trainers';

/**
 * A thing somebody has hold of, rather than one lying loose: a trainer stands
 * on its tile with it, and hands it over when beaten.
 *
 * THE BATTLE ARENA's RECEPTIONIST says a sore loser ran off with the CHAMPION
 * BELT and is hiding at THE GREY STONES, and for eleven days the belt lay on
 * the ground there with nobody near it (the missions phone test, 10 Dec 2026).
 * Now he is there, holding it: the compass points at him as it pointed at the
 * belt, he sees anybody who comes at him along his look as any trainer does,
 * and whoever beats him has it - though not from him. He will not have it that he
 * lost, so his own MANKEY takes it off him and hands it over
 * (`feel/rufusRefuses.ts`, `feel/hisMankey.ts`, `WorldScene.handOverHeldThing`). The pack makes room for it as it does for
 * any errand's thing found on the ground.
 *
 * He is seated by the raid as the thing is, a fresh tile of its place every
 * raid, and only where every tile round him is open ground
 * (`runGeneration.ts`, `openAllRound`): a figure is collision, so one stood in
 * the neck of a pocket walls it off, and one with a tile beside him nobody can
 * stand on may not be come at from that side at all.
 */
export interface LootHolder {
  /** As the fight names him, in capitals: his kind, then his name. */
  readonly name: string;
  readonly look: CastCharacterDesignId;
  /** His Pokémon, by species id and level. */
  readonly party: readonly (readonly [speciesId: string, level: number])[];
  /** His picture, stood on the field as he challenges and through the fight. */
  readonly pic: TrainerFrontPicId;
  /**
   * What he says once they are all down, and that did not count: the last of them gets
   * up again, there and then, with this share of its health (`TrainerBattle.again`).
   */
  readonly again: { readonly says: string; readonly health: number };
  /** Said as he comes at the player, or is spoken to. */
  readonly says: string;
  /** Said in the fight as he loses it. */
  readonly beaten: string;
}

/** How far down his look he sees somebody coming, in tiles. */
export const HOLDER_SIGHT = 3;

/** The id his fight is recorded under, beaten, from the id of the thing he holds. */
export function heldTrainerId(lootId: string): string {
  return `held-${lootId}`;
}

/** His name as a line is spoken with it: "SORE LOSER RUFUS" says it as RUFUS. */
export function holderCalled(holder: Pick<LootHolder, 'name'>): string {
  const words = holder.name.split(' ');
  return words[words.length - 1];
}

/** What he has to say for himself once it is gone: the same again, in his own voice, as a person speaks in a box. */
export function stillSays(holder: Pick<LootHolder, 'name' | 'beaten'>): string {
  return `${holderCalled(holder)}: "${holder.beaten}"`;
}

/** His Pokémon, and the last of them once more, as it is when it gets up. */
function partyOfHis({ party, again }: Pick<LootHolder, 'party' | 'again'>): readonly Pokemon[] {
  const made = [...party, party[party.length - 1]].map(([speciesId, level]) => new Pokemon(getSpeciesById(speciesId)!, level));
  const upAgain = made[made.length - 1];
  upAgain.currentHp = Math.max(1, Math.round(upAgain.maxHp * again.health));
  return made;
}

const STEPS: Readonly<Record<Direction, GridPosition>> = {
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
};

/**
 * Which way he looks: toward the tile beside him nearest the landing, the way
 * a raid out for his thing comes at him, so the one coming up the compass's
 * line walks into his look and is seen rather than talking to his back. With
 * no walk from the landing to him (another map), he looks down, as a figure
 * on a FireRed map faces the screen.
 */
export function holderFacing(position: GridPosition, stepsFromLanding: readonly Int32Array[] | undefined): Direction {
  if (!stepsFromLanding) {
    return 'down';
  }
  let best: Direction = 'down';
  let nearest = Number.POSITIVE_INFINITY;
  for (const way of ['down', 'left', 'right', 'up'] as const) {
    const step = STEPS[way];
    const walk = stepsFromLanding[position.y + step.y]?.[position.x + step.x] ?? -1;
    if (walk >= 0 && walk < nearest) {
      nearest = walk;
      best = way;
    }
  }
  return best;
}

/** The trainer holding a thing, as a raid stands him on its tile. */
export function holderEncounter(
  lootId: string,
  holder: LootHolder,
  mapId: WorldMapId,
  position: GridPosition,
  facing: Direction,
): RunTrainerEncounter {
  return {
    mapId,
    position: { ...position },
    facing,
    // Where the raid seated his thing, and nowhere else: never moved again.
    fixedPosition: true,
    sightRange: HOLDER_SIGHT,
    design: holder.look,
    introLines: [holder.says],
    trainer: {
      id: heldTrainerId(lootId),
      name: holder.name,
      party: partyOfHis(holder),
      frontPic: holder.pic,
      again: holder.again.says,
      defeatText: holder.beaten,
    },
  };
}
