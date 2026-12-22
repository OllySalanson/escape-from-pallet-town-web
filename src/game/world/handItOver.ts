import { CURRENCY_ITEM_ID, ItemCategory, MATERIAL_IDS, getItemById, type ItemId } from '../items/items';

/**
 * Hand something over, or fight: what a hunter who has caught the player asks
 * for (the balance plan's line 4, 22 Dec 2026). BLUE has said "Hand it over, or
 * I take it the hard way!" since the first day, and there was never anything to
 * hand over: a raid's chase ended in a fight, won with most of its health left,
 * that cost the player half a minute they had no say in.
 *
 * One thing, that the player can see is one thing. It is never what the raid
 * went down for, nor anybody else's errand, a key, a tool the raid is being
 * walked with, or what the secure container holds; and it is never the only
 * POTION of somebody already hurt. Asked for nothing they can take, a hunter
 * fights as before.
 *
 * Phaser-free, so the choice is tested without a scene.
 */
export interface PackAskedOf {
  readonly items: Readonly<Record<string, number>>;
  /** What this raid found: asked for before what the player packed at home. */
  readonly found: readonly string[];
  /** Never asked for: the mission's thing, another's errand, what is kept safe. */
  readonly keep: (itemId: string) => boolean;
  /** Whether anybody in the party has lost health. */
  readonly hurt: boolean;
}

/** Raids out for these stay as they are: the ones that teach the chase and the fight at the end of it. By its thing, because the ladder's numbers move. */
const LESSONS: ReadonlySet<string> = new Set(['medicine-bag', 'bolthole-key']);

/** Whether a hunter asks at all: not on a raid that is still a lesson, and never once the clock has run out, when BLUE's best team is the price of staying. */
export function asksFirst(errandId: string | undefined, pastTime: boolean): boolean {
  return !pastTime && !(errandId !== undefined && LESSONS.has(errandId));
}

/** The dearest first: a find somebody would rue, then medicine, then a ball, then what the workshop takes. */
function dearness(itemId: string): number | null {
  const item = getItemById(itemId);
  if (!item || itemId === CURRENCY_ITEM_ID) {
    return null;
  }
  switch (item.effect.type) {
    case 'errand':
    case 'key':
    case 'pack':
    case 'bike':
    case 'rod':
    case 'pickaxe':
    case 'flute':
      return null;
    case 'evolution-stone':
    case 'machine':
    case 'furniture':
    case 'wearable':
      return 0;
    default:
      break;
  }
  if (item.category === ItemCategory.Held) {
    return 0;
  }
  if (item.category === ItemCategory.Medicine) {
    return 1;
  }
  if (item.category === ItemCategory.PokeBall) {
    return 2;
  }
  return MATERIAL_IDS.includes(item.id as never) ? 4 : 3;
}

/** The one thing asked for, or null when there is nothing to ask for. */
export function whatTheyWant({ items, found, keep, hurt }: PackAskedOf): ItemId | null {
  const medicine = Object.entries(items).reduce(
    (total, [id, count]) => total + (getItemById(id)?.category === ItemCategory.Medicine ? count : 0),
    0,
  );
  const [wanted] = Object.entries(items)
    .filter(([id, count]) => count > 0 && !keep(id))
    .filter(([id]) => !(hurt && medicine <= 1 && getItemById(id)?.category === ItemCategory.Medicine))
    .flatMap(([id, count]) => {
      const dear = dearness(id);
      return dear === null ? [] : [{ id, count, dear, found: found.includes(id) }];
    })
    // Of two as dear: what was found here before what came from home, and then what there is most of, so the most is left.
    .sort((a, b) => a.dear - b.dear || Number(b.found) - Number(a.found) || b.count - a.count || a.id.localeCompare(b.id));
  return wanted ? (wanted.id as ItemId) : null;
}

/** The answers, the one that costs nothing first. BACK is the second: it backs out of the fight, as it does of a trainer's. */
export const HAND_OVER_ANSWERS = ['FIGHT', 'HAND IT OVER'] as const;
export const HANDS_IT_OVER = 1;

export function handOverQuestion(hunter: string, thing: string): string {
  return `Fight ${hunter} for your ${thing}?`;
}
