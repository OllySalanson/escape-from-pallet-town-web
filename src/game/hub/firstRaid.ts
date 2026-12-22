import { OPENING_RAID_DURATION_MS, RAID_DURATION_MS } from '../run/raidClock';

/**
 * A new save's way into its first raid, which is the one thing it has come for.
 *
 * Everything a raid can be got ready with is still in THE RAID ARENA, and all of
 * it has a default good enough to go on: so until a save has been on a raid,
 * nothing stands between the title and the fall that the fall does not need. No
 * name asked for, no trailer, no favours, no job on the board, no words at the
 * rail and no card to read. All of that is one raid later, when somebody knows
 * what it is about. What it does add is a fright: a hunter comes for the player
 * once, when the mission's thing is picked up (`RunPlan.stagedChase`, `liftChaseDue`).
 *
 * It is read off what the save has done rather than kept, so a save written before
 * any of this, which has raids behind it or a contract banked, is simply past it.
 */
export function isFirstRaid(progress: FirstRaidProgress): boolean {
  return raidsBegun(progress) === 0 && (progress.completedContracts?.length ?? 0) === 0 && (progress.standingContractsBanked ?? 0) === 0;
}

/** What `isFirstRaid` and `showsTheWayToTheArena` read off a save. */
export interface FirstRaidProgress {
  readonly raidRecord?: Readonly<Record<string, { readonly deployed: number }>>;
  readonly completedContracts?: readonly string[];
  readonly standingContractsBanked?: number;
}

/**
 * Whether this save is about to go on its second raid, and no further: the rim's
 * card is short for it - LAND, FOR, TEAM and JUMP IN, the rest behind MORE - and
 * whole from the third (`HubScene.rimView`). The first raid has no card at all,
 * and the second's opened on the whole planner, eleven things where the first
 * had one button (missions first-hour playtest, 6 Dec 2026). A save that has
 * raided past this keeps the whole planner.
 */
export function isSecondRaid(progress: FirstRaidProgress): boolean {
  return raidsBegun(progress) === 1;
}

/** How many raids this save has jumped into, on every map. */
function raidsBegun(progress: FirstRaidProgress): number {
  return Object.values(progress.raidRecord ?? {}).reduce((total, record) => total + record.deployed, 0);
}

/**
 * The yard's way mark to THE RAID ARENA's door (`base/wayMark.ts`) stands
 * until this many raids have begun. Before the first it is the way to the first
 * raid; after it, a newcomer home from a raid - healed by Joy at the shore,
 * with Oak gone back up the avenue - stood in the harbour with nothing saying
 * where the next one starts, and found the arena by guessing at the red carpet
 * (the non-gamer playtest, 3 Dec 2026). Two homecomings later the way is known.
 */
export const WAY_MARK_RAIDS = 3;

/** Whether the yard still shows the way to THE RAID ARENA, with no words. */
export function showsTheWayToTheArena(progress: FirstRaidProgress): boolean {
  if (isFirstRaid(progress)) {
    return true;
  }
  // A save past its first raid by a banked contract alone was written before
  // raids were counted, and is no newcomer.
  const begun = raidsBegun(progress);
  return begun >= 1 && begun < WAY_MARK_RAIDS;
}

/**
 * Which door that way mark stands before. THE RAID ARENA's, unless nobody at base
 * can fight and Joy's Center is out of the cloud: then the rim only refuses
 * ("NOBODY CAN JUMP YET ... Joy can revive them"), so the way on is Joy's door.
 * Under the cloud Oak brings the team round in the hall
 * (`SaveManager.reviveWhileTheCenterIsShut`), and the Arena is the way on
 * after all. A newcomer who lost mission 2 with everybody fainted and closed
 * the tab during Oak's walk to Joy was pointed up the carpet to a rim that sent
 * them back down it (the softlock-picker pass, 6 Dec 2026).
 */
export function yardWayMarkDoor(nobodyCanFight: boolean, centerOpen: boolean): 'arena' | 'stash' {
  return nobodyCanFight && centerOpen ? 'stash' : 'arena';
}

/**
 * Whether SPACE at the rail goes straight over, with no card: the first raid, with
 * one way in to choose from and nothing wrong with the raid being got ready. A
 * card that offered no choice and said nothing that could change the answer was a
 * press spent on reading what had just been decided.
 */
export function goesStraightOver(firstRaid: boolean, waysIn: number, notReady: string | undefined, inARoom: boolean): boolean {
  return firstRaid && waysIn <= 1 && notReady === undefined && !inARoom;
}

/**
 * Whether the raid this save is about to go on is one of its first two, which
 * run on the short clock.
 */
export function isOpeningRaid(progress: FirstRaidProgress): boolean {
  return isFirstRaid(progress) || isSecondRaid(progress);
}

/** The clock this save's next raid runs on, before Nurse Joy's healing is taken out of it. */
export function raidClockFor(progress: FirstRaidProgress): number {
  return isOpeningRaid(progress) ? OPENING_RAID_DURATION_MS : RAID_DURATION_MS;
}

/**
 * How much longer the raid just landed in is than the one before it, on the
 * one raid where the clock grows - the third, already counted as it lands
 * (`SaveManager.recordDeployment`) - and nothing on any other. The clock winds
 * up by it where the player can see (`ui/woundClock.ts`).
 */
export function clockGrownBy(progress: FirstRaidProgress, durationMs: number): number {
  return raidsBegun(progress) === 3 ? Math.max(0, durationMs - OPENING_RAID_DURATION_MS) : 0;
}

/**
 * What a new save is told as its first raid lands, in the dialogue box the
 * raids after it open with their job (`WorldScene.showFirstDeploymentBriefing`).
 * Nothing stands between the title and the fall, so this is the first time the
 * game says what a raid is: the 22 Nov 2026 AI playtest's newcomers jumped
 * without being told the job, the clock or the risk, which a first-time player
 * needs most (tester 3's confusing 9). Two short boxes, no more.
 */
export const FIRST_RAID_BRIEFING: readonly string[] = [
  'Your first raid! The compass under the clock points the way. Grab what you can, and get out before 0:00.',
  'Get out and you keep it all. Faint, or run out of time, and the pack is lost. And keep moving: a hunter is coming.',
];

/**
 * What is going over the rail and what stays home, as a picture: asked at the
 * second jump, over the catch the player chose to bring along
 * (`hub/benchOffer.ts`). It was asked at the first, which goes straight over
 * with no card (`goesStraightOver`), from when the overnight critic was thrown
 * into the valley by one SPACE with, as far as he knew, nothing packed (problem
 * 5, 25 Nov 2026), until the first-session critic's round 1 (7 Dec 2026): a
 * newcomer who owned nothing yet was asked about losing it, and the cursor on
 * NOT YET bounced the SPACE they had just been taught back to the hall. The
 * first look down is the pit and one JUMP IN now (`FIRST_JUMP_ANSWERS`).
 *
 * It first asked in words - "CHARMANDER off the BENCH, 3 POKÉ BALLS off the
 * RACK, 3 POTIONS safe in the LOCKER" - and the
 * captain, playing new (1 Dec 2026): "I have no idea what any of that means. How
 * can I make a decision off of something that I don't know what it means?" A
 * newcomer at the rail has never seen the bench, the rack or the locker, which
 * stand in the tunnel behind them. So the question is a picture: what is going
 * over the rail and what stays at home, each thing as its own icon with its
 * count, on three plates in the colours YOUR THINGS uses - green behind a
 * padlock for what a lost raid cannot take, red behind the pack for what it
 * can, and the house for what is not going. The bench, rack and locker are met
 * where they stand, holding the same things.
 */
export interface KitThing {
  /** A Pokémon by its kind, drawn as its party icon; or an item by its icon. */
  readonly picture: { readonly pokemon: string } | { readonly icon: string };
  /** How many: one for a Pokémon, the stack for an item. */
  readonly count: number;
  /** What it is called, for the words a test or a screen reader reads instead. */
  readonly name: string;
}

/** Which plate a thing stands on: kept whatever happens, lost with the raid, or not going. */
export type KitPlateKind = 'safe' | 'risk' | 'home';

export interface KitPlate {
  readonly kind: KitPlateKind;
  /** The icon the plate starts with: the padlock, the pack worn, or the house. */
  readonly lead: string;
  readonly things: readonly KitThing[];
}

interface Stack {
  readonly itemId: string;
  readonly quantity: number;
}

interface Member {
  readonly name: string;
  /** The kind it is (`pokemon.base.id`), which its party icon is drawn by. */
  readonly species: string;
}

/**
 * The plates, in the order they are read: what comes back whatever happens,
 * what a lost raid takes, and what stays at home. A plate with nothing on it is
 * left out, but the pack's plate stands whenever the pack worn would be lost
 * with the raid, because then the pack itself is at stake.
 */
export function firstJumpPlates(packed: {
  /** The partner and whoever is in the locker. */
  readonly safePokemon: readonly Member[];
  readonly riskedPokemon: readonly Member[];
  /** Whether a lost raid takes the pack worn: every pack but the Satchel nobody is left without. */
  readonly packAtRisk: boolean;
  /** The pack's icon, for its plate's lead. */
  readonly packIcon: string;
  readonly secured: readonly Stack[];
  readonly risked: readonly Stack[];
  readonly homePokemon: readonly Member[];
  readonly home: readonly Stack[];
  readonly itemName: (itemId: string) => string;
  readonly itemIcon: (itemId: string) => string;
}): readonly KitPlate[] {
  const pokemon = ({ name, species }: Member): KitThing => ({ picture: { pokemon: species }, count: 1, name: name.toUpperCase() });
  const items = (stacks: readonly Stack[]): KitThing[] =>
    [...stacks]
      .filter(({ quantity }) => quantity > 0)
      .sort((one, other) => other.quantity - one.quantity)
      .map(({ itemId, quantity }) => ({ picture: { icon: packed.itemIcon(itemId) }, count: quantity, name: packed.itemName(itemId).toUpperCase() }));
  const plates: KitPlate[] = [
    { kind: 'safe', lead: 'padlock', things: [...packed.safePokemon.map(pokemon), ...items(packed.secured)] },
    {
      kind: 'risk',
      lead: packed.packIcon,
      things: [...packed.riskedPokemon.map(pokemon), ...items(packed.risked)],
    },
    { kind: 'home', lead: 'home', things: [...packed.homePokemon.map(pokemon), ...items(packed.home)] },
  ];
  return plates.filter((plate) => plate.things.length > 0 || (plate.kind === 'risk' && packed.packAtRisk));
}

/**
 * Each plate's one word, YOUR THINGS' own for the same colours (its LOCKER says
 * SAFE, its RAID PACK AT RISK). Drawn under each plate (`ui/kitPlates.ts`):
 * the red plate said "at risk" by colour alone, and a newcomer's first card had
 * no word on it at all (first-hour critic, 3 Dec 2026).
 */
export const PLATE_WORDS: Readonly<Record<KitPlateKind, string>> = { safe: 'SAFE', risk: 'AT RISK', home: 'AT HOME' };

/**
 * The picture in words, for the places that read rather than look: test mode's
 * `describe()`, a driver's log, a screen reader.
 */
export function kitWords(plates: readonly KitPlate[], packAtRisk: string | null): string {
  return plates
    .map((plate) => {
      const things = plate.things.map(({ name, count }) => (count > 1 ? `${name} ×${count}` : name));
      const named = plate.kind === 'risk' && packAtRisk ? [packAtRisk.toUpperCase(), ...things] : things;
      return `${PLATE_WORDS[plate.kind]}: ${named.join(', ')}`;
    })
    .join(' · ');
}

/** One plate laid out: where it starts, how wide it is, what fits on it and how many did not. */
export interface LaidPlate {
  readonly plate: KitPlate;
  readonly x: number;
  readonly width: number;
  readonly shown: readonly KitThing[];
  /** Things the room could not take, said as "+N" at the plate's end. */
  readonly more: number;
}

/** The measures a laid-out row is made of, in game pixels. */
export interface KitMeasures {
  /** Paper inside a plate's edge, each side. */
  readonly inset: number;
  /** Between the lead and the first thing, and between things. */
  readonly gap: number;
  /** Between two plates. */
  readonly between: number;
  /** The lead icon's width. */
  readonly lead: number;
  /** A thing's width, its count included. */
  readonly thing: (thing: KitThing) => number;
  /** The width of "+N". */
  readonly more: (count: number) => number;
}

/**
 * Lays the plates along a row `room` wide, from its left. A row that would not
 * fit gives up things from the end of its fullest plate first, each plate
 * keeping at least one and saying how many it left off, so a heavy kit still
 * shows a thing on every plate and never runs past the box.
 */
export function layKitPlates(plates: readonly KitPlate[], room: number, measures: KitMeasures): readonly LaidPlate[] {
  const shown = plates.map((plate) => [...plate.things]);
  const widthOf = (index: number): number => {
    const things = shown[index];
    const more = plates[index].things.length - things.length;
    return (
      measures.inset * 2 +
      measures.lead +
      things.reduce((total, thing) => total + measures.gap + measures.thing(thing), 0) +
      (more > 0 ? measures.gap + measures.more(more) : 0)
    );
  };
  const total = (): number => plates.reduce((sum, _, index) => sum + widthOf(index), 0) + Math.max(0, plates.length - 1) * measures.between;
  while (total() > room) {
    const fullest = shown.reduce((best, things, index) => (things.length > shown[best].length ? index : best), 0);
    if (shown[fullest].length <= 1) {
      break;
    }
    shown[fullest].pop();
  }
  let x = 0;
  return plates.map((plate, index) => {
    const laid = { plate, x, width: widthOf(index), shown: shown[index], more: plate.things.length - shown[index].length };
    x += laid.width + measures.between;
    return laid;
  });
}

/**
 * The first look down's one answer: the pit is the picture, and BACK steps
 * away from the rail, so there is no NOT YET for a pressed SPACE to land on.
 */
export const FIRST_JUMP_ANSWERS = ['JUMP IN'] as const;
