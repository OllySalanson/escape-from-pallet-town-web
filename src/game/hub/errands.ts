import type { BaseScreen } from '../base/doors';
import type { CloudBankId } from '../base/harbourCloud';
import { getItemById, itemAmountsFor, type ErrandItemId, type ItemId } from '../items';
import { MACHINES } from '../pokemon/machines';
import { TRADER_BARTERS } from './trader';
import { isFirstRaid } from './firstRaid';
import type { ContractPokemon } from '../objectives/contracts';
import { availableInsertionIds, frontDoorFor, type RunInsertionId } from '../run/runGeneration';
import type { RaidProgress } from '../save/SaveManager';
import type { CharacterDesignId } from '../world/characterDesigns';
import { districtsForMap, type MapDistrict } from '../world/districts';
import { openedDoors } from '../world/gates';
import { findName, type WorldLoot } from '../world/loot';
import type { LootHolder } from '../world/heldThings';
import { withArticle } from '../ui/article';
import { quarterOfPlace, type ValeQuarter } from '../world/valeQuarters';
import { HANDED_OVER } from '../feel/handedOver';
import { worldMapName, type BuiltInMapId } from '../worldMap';


/**
 * Errands: a favour somebody at base asks of you, by name - one of the four
 * keepers in their own building, or somebody out about THE HARBOUR.
 *
 * The contract board is work from nobody in particular. An errand is the
 * opposite on purpose - Professor Oak wants his parcel, Brock wants his crate
 * - and what makes it a *raid* decision rather than a fetch quest is that the
 * thing is real: it lies in one place on one map, it takes its squares in the
 * pack like any find, so doing the favour means leaving loot on the ground to
 * carry it, and it is lost with the pack like everything else. A wipe with it
 * on your back is something you then tell them about, because they ask.
 *
 * The shape is the tutorial's quest (`Quests/QuestBase.cs`: a name, words for
 * starting, for being in progress and for completing, the item required and
 * the item rewarded; `Quest.cs`: a status of none, started or completed, saved
 * by name). What is taken is that model, not its code, and two things are
 * added because a raid can lose what a Unity inventory never does: the place
 * the thing lies, and words for when it was found and lost. The save keeps one
 * small record per errand (`ErrandRecord`) - started or done, and how often its
 * thing has been picked up and how many of those losses the giver has already
 * been told of - and everything else is derived: whether there is anything to
 * say on a screen, whether the thing is laid on a raid, what a door says.
 */

/** What an errand pays, once, when its thing is handed over. */
export interface ErrandReward {
  /** Into the vault. Any item, gear included: an errand is done once and never repeats. */
  readonly items: readonly { readonly itemId: ItemId; readonly quantity: number }[];
  /** Into the vault, fit, as a contract's Pokemon arrive. */
  readonly pokemon?: readonly ContractPokemon[];
  /** What is said as it is handed over, in FireRed's own form: "You received ...". */
  readonly received: string;
  /**
   * What the giver says after it, where the thing is used somewhere the player
   * has not been shown: Joy's LEFTOVERS were "A Pokémon holding them heals every
   * turn" and nothing of how one comes to hold them, which is on the POKéMON tab
   * of YOUR THINGS (missions first-hour playtest, 6 Dec 2026). In the giver's
   * own voice, as their thanks are.
   */
  readonly use?: string;
  /**
   * Put straight on the partner by the giver, when its slot is empty, rather
   * than into the vault: one box in the giver's voice, naming who holds it, in
   * place of `received` and `use` (`SaveManager.completeErrand` says who).
   * Joy's LEFTOVERS ended the first homecoming's heal on three boxes and a
   * job to do in YOUR THINGS, a second new idea on the homecoming whose one
   * new thing is the town waking (first-session critic, 7 Dec 2026; the pick:
   * she heals your Pokémon, then gives the LEFTOVERS, and the next fight shows
   * them working). A partner already holding something has it in the vault,
   * said as `received` and `use` are.
   */
  readonly putOnThePartner?: (holder: string) => string;
  /** The reward in a few words, for the drop-in screen and the favours list. */
  readonly summary: string;
}

/**
 * What an errand pays this save. An HM is never used up, so a second copy does
 * nothing: Captain Hale's HM01 handed to a player who had bartered one off Bill
 * was a reward that was no reward (the 20 Nov AI playtest, #92). Olly's pick of
 * 22 Nov: a swap reward when the HM is already owned. The swap is what the disc
 * is worth across Bill's counter - the materials his barter for it asks
 * (`trader.ts`) - so a favour done is never worth less for being done late.
 * `holds` is whether the vault has one, as Bill reads it for his own HMs.
 */
export function errandRewardFor(errand: Errand, holds: (itemId: ItemId) => boolean): ErrandReward {
  const owned = errand.reward.items.filter(({ itemId }) => MACHINES[itemId]?.reusable === true && holds(itemId));
  if (owned.length === 0) {
    return errand.reward;
  }
  const worth = (itemId: ItemId) => TRADER_BARTERS.find((barter) => barter.gives.itemId === itemId)?.takes ?? [];
  const items = errand.reward.items.flatMap((stack) => (owned.includes(stack) ? worth(stack.itemId) : [stack]));
  const had = owned.map(({ itemId }) => getItemById(itemId)?.displayName ?? itemId).join(' and ');
  const instead = itemAmountsFor(items);
  // The box names things as every box does, as its "You received HM01 from the
  // CAPTAIN." would have: "You already have HM01 Cut, so the CAPTAIN gave you
  // 1 Linen Roll and 1 Parts Crate instead." was the one mixed-case gift (the
  // AI-stank hunt, 7 Dec 2026). The favours list keeps its own sentence case.
  const hadSaid = owned.map(({ itemId }) => MACHINES[itemId]?.number ?? findName(itemId, 1)).join(' and ');
  const insteadSaid = items
    .map(({ itemId, quantity }) => (quantity === 1 ? withArticle(findName(itemId, 1)) : findName(itemId, quantity)))
    .join(' and ');
  // The swap is materials, which nobody holds: the thing's own use is not said.
  return {
    items,
    ...(errand.reward.pokemon ? { pokemon: errand.reward.pokemon } : {}),
    received: `You already have ${hadSaid}, so ${errandKeeperSaid(errand)} gave you ${insteadSaid} instead.`,
    summary: `${instead}, as you already have ${had}`,
  };
}

/**
 * Who asks a favour: a keeper, by the screen they keep (`base/doors.ts`), or
 * somebody out about THE HARBOUR, by their id there (`base/harbourLife.ts`) -
 * the captain's ask of 29 Oct, "people walking around ... and they can give
 * you missions". Either is spoken to the same way, in the dialogue box.
 */
export type ErrandGiver = BaseScreen | `harbour:${string}`;

/** The giver that is somebody about THE HARBOUR, by their id in `harbourLife.ts`. */
export function harbourGiver(personId: string): ErrandGiver {
  return `harbour:${personId}`;
}

/** What every errand has, asked with a question or given as a mission. */
interface ErrandCommon {
  readonly id: string;
  /** Who asks it: a keeper's screen, or somebody about THE HARBOUR (`harbourGiver`). */
  readonly giver: ErrandGiver;
  readonly speaker: CharacterDesignId;
  /** The giver's name, as their first words name them. */
  readonly name: string;
  /**
   * What the door caption calls them, when the name is too long for the yard.
   * Oak's Lab sits a row lower than its neighbours, so a caption over it has
   * the 176 pixels between the Pokémon Center's roof and THE BOLTHOLE's, and
   * at the spawn the player stands under it: "Professor Oak has a favour to
   * ask" fitted neither, and the lab two steps away went unnamed. FireRed's
   * own short form is PROF. OAK.
   */
  readonly called?: string;
  /**
   * Its mission's title, where the giver's name before the thing is too long
   * for the ribbon's line on Oak's wireless with how far beside it: THE
   * WATERING CAN, not GARDENER'S WATERING CAN.
   */
  readonly titled?: string;
  /**
   * Whose the thing is, in a person's capitals, when it is somebody else's
   * than the giver's: Bram asks for his girl's SUN HAT, and "BRAM's SUN HAT"
   * on the ribbon argued with his "Her hat!" at the hand-over (the missions
   * tester, 6 Dec 2026). She is the LITTLE GIRL on the beach; "the LITTLE
   * GIRL's SUN HAT" left Oak's wireless no room to say how far.
   */
  readonly whose?: string;
  /** The thing: what lies on the map, what takes the squares, what is handed over. */
  readonly itemId: ErrandItemId;
  readonly mapId: BuiltInMapId;
  /**
   * The place it lies in, as its district's plate names it (`errandDistrict`).
   * It is laid as a prize is, on a tile of that place that moves every raid,
   * because the giver tells you the place and a place is what a player can walk
   * to. Named rather than given by id because Greystone Vale is a stitched file
   * whose district ids are only their order in it (`filePrizes.ts` names its
   * places the same way).
   */
  readonly place: string;
  /**
   * Kept rather than lying about: the landmark of `place`, by name, whose
   * search holds the thing while it is wanted, beside one of `keepsakes` - and
   * one raid in two, a second. They are rolled as the raid is generated, on a
   * stream of their own (`generateRunPlan`), so a reload never rolls them again.
   * THE BOLTHOLE KEY is in MEOWTH'S HOARD with the house's own furniture: the
   * MEOWTH took what it fancied, and what comes home is luck (the
   * guided-missions plan, mission 2: "one or two things depending on luck").
   */
  readonly keptIn?: { readonly landmark: string; readonly keepsakes: readonly ItemId[] };
  /**
   * Somebody has hold of it: the giver said who, and there he is, standing on
   * it in its place, and it is had from him by beating him
   * (`world/heldThings.ts`). THE BATTLE ARENA's RECEPTIONIST said a sore loser
   * was hiding at THE GREY STONES with the CHAMPION BELT, and the belt lay
   * there on the ground with nobody near it (the missions phone test, 10 Dec
   * 2026).
   */
  readonly heldBy?: LootHolder;
  /**
   * Oak's word as the raid out for it lands, while it is the raid's guided
   * mission (`base/bankMissions.ts` `guidedMission`). A raid with a job, or a
   * new save's first, is told what those are instead.
   */
  readonly landing?: readonly string[];
  /**
   * Where a raid out for it lands, walked to before or not, so the ladder goes
   * somewhere: the first fourteen came down on two squares out of the six there
   * are, and from the eighth on it felt like the same raid (nine players filmed,
   * 23 Dec 2026). No two in a row are the same, and each is one a save on that
   * mission may come down on (`base/bankMissions.test.ts`), picked from every
   * landing's walk to the thing and out. The hall opens on it
   * (`base/edgeShown.ts` `landingToOpenOn`), beside every other way in this
   * save has, and it is one of them from then on.
   *
   * While it is the raid's guided mission it is the only one the rim offers on
   * its map (`base/arenaKit.ts` `offeredInsertions`), so the whole rim is over
   * it and the rail keeps its shape. THE BOLTHOLE KEY's raid
   * landed at Millbrook again, on the square raid 1 had, and its ride came to
   * WESTWARD ROAD, 86 steps back past the landing: THE CROSSING has no way out
   * of its own (first-session critic, 7 Dec 2026). From THE HERON HIDE the
   * raid runs one way west - the hoard, BRIDGE ROAD, Millbrook - to the ride.
   * With none, the map's ways in as ever.
   */
  readonly landsAt?: RunInsertionId;
  /**
   * What Oak says as he walks the player on to this keeper, the last
   * mission's piece just awake (`base/oakEscort.ts` `oakTakesYouOn`): his own
   * word for each of them. Every walk from the third said "X wants a word.
   * This way!", eleven times over, a few steps after "Come on, this way!" at
   * the rail (the later-missions hunt, 7 Dec 2026). Without one, he says that.
   */
  readonly oakOnward?: string;
  /**
   * Said in the dialogue box when the giver is spoken to and the errand can be
   * done: the scene, then what to fetch, where and how big it is - a box each,
   * which is all a favour gets before it is answered (`errandLines`). A
   * mission's keeper says the same at the shore while it is in hand.
   */
  readonly asks: readonly string[];
  /** Said when the thing is handed over, before the reward. */
  readonly thanks: readonly string[];
  /**
   * Said the first time the giver is spoken to after the thing was found and
   * not brought home. Never that the pack went down: the same words follow a
   * raid that walked out after dropping the thing for room.
   */
  readonly lost: readonly string[];
  /**
   * Said in place of the last line of `lost` while the thing waits in the bag
   * where the player fell, by a giver whose voice `LOST_THING_WAITS_LINE` is not.
   */
  readonly lostWaits?: string;
  readonly reward: ErrandReward;
  /**
   * The thing goes on being laid in its place once the favour is done, while
   * the Pokédex lacks the kind it wakes into: Bill keeps the amber on his desk
   * and PINE HOLLOW still weeps, and the next lump is a fossil for Oak's
   * machine (`fossils.ts`) - FireRed's Old Amber, the one way to an Aerodactyl.
   */
  readonly afterwards?: { readonly whileUnowned: string };
}

/** A favour asked in the dialogue box, YES and NOT NOW beneath its question. */
export interface AskedErrand extends ErrandCommon {
  /** The question the favour ends on, asked with YES and NOT NOW beneath it. */
  readonly question: string;
  /** Said to a YES. */
  readonly accepted: string;
  /** Said to a NOT NOW: it will be asked again after the next raid. */
  readonly declined: string;
  readonly mission?: undefined;
}

/**
 * One of the harbour's missions (`base/bankMissions.ts`): the want of the
 * people of a bank of the cloud, given as that bank comes next and handed over
 * once it wakes. It is never asked, so it has no question to end on.
 */
export interface MissionErrand extends ErrandCommon {
  readonly mission: CloudBankId;
}

export type Errand = AskedErrand | MissionErrand;

/**
 * The first four, one for each person at base, each in a different country
 * and each a different weight in the pack: Oak's parcel is two squares out of
 * the village, Joy's bag two off a farm, Brock's crate four - the whole base
 * secure container - out of a quarry, and Bill's amber one out of the wood.
 * They lie on Greystone Vale, the map in play: they were first laid on the
 * maps retired on 22 Oct, which left every one closed to a new save and a
 * favour already taken with nowhere to be finished. Then two from people out
 * about THE HARBOUR, each FireRed's own errand with FireRed's own reward: the
 * captain's (the S.S. Anne's captain gives HM01) and the Safari Zone Warden's
 * gold teeth (he gives HM04). Every line that names a place or a size is held
 * to the data by `errands.test.ts`, so the words cannot drift from where the
 * thing is.
 */
export const ERRANDS: readonly Errand[] = [
  {
    id: 'oaks-parcel',
    mission: 'lab',
    giver: 'lab',
    speaker: 'prof-oak',
    name: 'Professor Oak',
    called: 'Prof. Oak',
    itemId: 'oaks-parcel',
    mapId: 'greystone-vale',
    landsAt: 'greystone-vale',
    // FireRed's errand, where FireRed sends the player for it: the next place
    // up the road out of the first town. The parcel lay in MILLBROOK (#391),
    // which made the first raid after the vale opens - the plan's "the whole
    // map just opened" - a walk of a median 28 steps (as few as 1) from Mill
    // Square on raid 1's own ground, home by raid 1's own ride. On the moor it
    // is the climb out of the village by the drove road's ledges, past the
    // drovers' fold, with kinds raids 1 and 2 never met in the grass, a median
    // 65 steps, and on to the MOOR GATE, a ride home neither of them took, the
    // nearest on 386 raids in 400 (first-session critic, 7 Dec 2026).
    place: 'HIGH MOOR',
    // One line: "A parcel for me never made it from Millbrook." then "It's
    // somewhere in MILLBROOK." said one place two ways in two boxes back to
    // back (the first-missions hunt, 6 Dec 2026).
    // His thing as the giver names their own ("my PARCEL", `errandThingSaid`):
    // "My Mart parcel's" named a shop in neither case the game writes one in,
    // beside the ribbon's OAK'S PARCEL (the AI-stank hunt, 7 Dec 2026).
    // Said as the player walks up to him at his lab's cloud, not called after
    // them off THE BOLTHOLE's doorstep: its "Wait!" went with the calling (the
    // captain's homecoming, 10 Dec 2026).
    // Who has it, since 22 Dec 2026: "My PARCEL's lost on HIGH MOOR." made a
    // player think Oak had lost it, and blame nobody. Eight words with his
    // name, as every box of the first two missions is (`firstHourWords.test.ts`).
    asks: ["HIGH MOOR! TEAM PLANET's got my PARCEL!"],
    // The first line is FireRed's own, when the parcel is delivered ("Ah! This
    // is the custom POKé BALL I ordered! Thank you!"), in eight words. It was
    // "Ah! It’s the custom Poké Ball! I had it on order. Thank you!", its
    // POKé BALL unlike the box after it (the later-missions hunt, 7 Dec 2026).
    // "Now, these are for you." came a box before his walk's "Now - BROCK wants
    // a word.", one Now on top of another (the first-missions hunt, 6 Dec 2026).
    thanks: ['Ah! The custom POKé BALL I ordered! Thank you!', 'And these are for you!'],
    lost: [
      // Each keeper takes a loss in their own way: six of them opened "My parcel
      // never made it home?", "The key never made it home?" and the like, and
      // three said the thing was lost but you came back (6 Dec 2026).
      // His PARCEL as his ask names it, said once: it was "My parcel, lost? ...
      // than a parcel.", then "The Mart will send another. It'll be in
      // MILLBROOK again.", a new parcel somehow lying where the old one was
      // (the AI-stank hunt, 7 Dec 2026).
      "My PARCEL, lost? Never mind. I'd sooner have you home safe.",
      "It'll turn up on HIGH MOOR again, mark my words.",
    ],
    // FireRed pays the parcel with the Pokédex and five Poké Balls. The
    // Pokédex is already in hand; the five are its own.
    reward: {
      items: [{ itemId: 'poke-ball', quantity: 5 }],
      received: 'You received five POKé BALLS.',
      summary: 'Five Poké Balls',
    },
  },
  {
    id: 'medicine-bag',
    mission: 'center',
    giver: 'stash',
    speaker: 'nurse-joy',
    name: 'Joy',
    itemId: 'medicine-bag',
    mapId: 'greystone-vale',
    // The village every first raid lands in: Joy's is the square's want, the
    // first bank of the harbour's cloud (`base/bankMissions.ts`), so her bag
    // lies where a first raid can find it.
    place: 'MILLBROOK',
    // Where it really is: laid on the ground somewhere in the village, not on a shelf.
    asks: [
      // The place said once, in the last line - the one said again from where
      // the player fell - never one place two ways in two boxes back to back (the
      // AI-stank hunt, 7 Dec 2026).
      // Who has it is said by whoever they robbed, in their own words, for every
      // thing TEAM PLANET took (22 Dec 2026): eight keepers and the item cards
      // still told the stories from before there were robbers, so the bell on
      // their ship's ring had been "lost in a squall". Three things were never
      // theirs to take: BILL's amber, the hermit's book and RUFUS's belt.
      'TEAM PLANET took our MEDICINE BAG!',
      'They ran off with it to MILLBROOK!',
    ],
    thanks: ['Our MEDICINE BAG! Thank you so much - everything is still in it.'],
    lost: [
      // Each keeper takes a loss in their own way (Oak's note above): Joy and
      // BILL were the two still asking "You had it, and it never made it
      // back?" (the AI-stank hunt, 7 Dec 2026).
      'Oh dear, my poor bag!',
      "As long as you're safe. It'll be lying in MILLBROOK again.",
    ],
    // Not FireRed's - no Joy there gives anything - but it is the one piece of
    // gear that does her job: it heals, a little, every turn.
    reward: {
      items: [{ itemId: 'leftovers', quantity: 1 }],
      received: 'You received LEFTOVERS.',
      use: 'Pick a holder on your TEAM (P).',
      // On the partner as she hands them back, and the next fight shows what
      // they do: "These LEFTOVERS heal a little each turn." and the pick of a
      // holder were the homework it replaces (first-session critic, 7 Dec 2026).
      putOnThePartner: (holder) => `Here - LEFTOVERS for ${holder} to hold!`,
      summary: 'Leftovers, to hold',
    },
  },
  {
    id: 'brocks-crate',
    mission: 'workshop',
    giver: 'workshop',
    speaker: 'brock',
    name: 'Brock',
    itemId: 'brocks-crate',
    mapId: 'greystone-vale',
    landsAt: 'greystone-vale-moor-top',
    // The pass climbs past quarry benches to the caves: Brock's kind of rock.
    place: 'GREYSTONE PEAKS',
    oakOnward: "BROCK asking for help? That's a first!",
    asks: [
      // Named as the pack names it, and told apart from the PARTS CRATEs the
      // ground holds: a newcomer took one of those for his (AI playtest, 22 Nov 2026).
      // Who took it comes first: his crate is on TEAM PLANET's ring in the pit,
      // and "My tools are in BROCK'S CRATE" had a newcomer ask whether they were
      // pinched or left up a hill (a non-gamer's playtest, 22 Dec 2026).
      "TEAM PLANET took my tools! BROCK'S CRATE, stencilled PEWTER.",
      "It's up at the quarry in GREYSTONE PEAKS. Heavy, mind.",
    ],
    // What it is and who it is for, in one breath: "GEODUDE, ONIX, MACHOP and
    // SANDSHREW can learn it. No starter can." was four strangers' names and a no
    // (a player who does not play games, 22 Dec 2026). Which of theirs can read
    // it is on the disc's own screen (`ui/teachScreen.ts`).
    thanks: [
      'My crate! Not a bolt missing. This is for you.',
      'TM39 teaches ROCK TOMB. ROCK POKéMON love it!',
    ],
    lost: [
      "Lost it? Don't worry about the crate. You're in one piece.",
      "There's another crate of mine up in GREYSTONE PEAKS.",
    ],
    // FireRed's own: Brock hands TM39 to whoever beats him.
    reward: {
      items: [{ itemId: 'tm39-rock-tomb', quantity: 1 }],
      // A giver named as the game names people (`errandKeeperSaid`): "from Brock"
      // and "from Angler Ned" sat under BROCK: and ANGLER: (6 Dec 2026).
      received: 'You received TM39 from BROCK.',
      summary: 'TM39 Rock Tomb',
    },
  },
  {
    id: 'old-amber',
    mission: 'bills',
    giver: 'trader',
    speaker: 'bill',
    name: 'Bill',
    itemId: 'old-amber',
    mapId: 'greystone-vale',
    landsAt: 'greystone-vale-the-quarry',
    // Amber is old tree resin, and this is the vale's pine wood.
    place: 'PINE HOLLOW',
    oakOnward: "BILL's after something very old. Follow me!",
    // The first job on the ladder nobody had stolen, and two new players asked where TEAM
    // PLANET had got to (22 Dec 2026). They are where they ran to (`world/planetHole.ts`).
    asks: [
      'TEAM PLANET ran into PINE HOLLOW with a lump of OLD AMBER.',
      "They never came out again! It'd make my cabinet, man!",
    ],
    thanks: [
      "That's it! There's something inside! It's going right on my desk.",
      // Its name in capitals, as the box after it says it: "This Eevee has
      // been with me for years." came a box before "You received an EEVEE."
      // (the later-missions hunt, 7 Dec 2026).
      "A deal's a deal. Look after my EEVEE!",
    ],
    lost: [
      'Aw, man... lost it out there?',
      "There's more amber where that came from. PINE HOLLOW still weeps.",
    ],
    // Not FireRed's, but Bill's all the same: in HeartGold and SoulSilver he
    // hands the player an Eevee, at level 5.
    reward: {
      items: [],
      pokemon: [{ speciesId: 'eevee', level: 5 }],
      received: 'You received an EEVEE.',
      summary: 'An Eevee',
    },
    afterwards: { whileUnowned: 'aerodactyl' },
  },
  {
    id: 'ships-log',
    giver: harbourGiver('ss-anne-captain'),
    speaker: 'captain',
    name: 'Captain Hale',
    called: 'Captain',
    itemId: 'ships-log',
    mapId: 'greystone-vale',
    // The wreck off the vale's coast, which a captain would have known afloat.
    place: 'THE WRECK',
    asks: [
      'My first ship went down, and her log with her.',
      "It's still out at THE WRECK.",
    ],
    question: 'Will you bring it home to me?',
    accepted: "Thank you. I'd know her pages anywhere.",
    declined: "Aye, no hurry. I'll ask again after your next raid.",
    // FireRed's captain hands over HM01 once he is feeling better. He names
    // the move, as the box after ("You received HM01 ...") does not, and names
    // it first: it was a definition tacked on after his story, "... through
    // anything once. HM01 is CUT." (the AI-stank hunt, 7 Dec 2026).
    thanks: [
      'Her log! Every voyage, in my own hand. Thank you, truly.',
      "Here's HM01, CUT. It cut me a way through anything, once.",
    ],
    lost: ['Lost to the sea twice over? Ah, well. The sea keeps what it likes.', 'Her log is still out there, somewhere at THE WRECK.'],
    reward: {
      items: [{ itemId: 'hm01-cut', quantity: 1 }],
      received: 'You received HM01 from the CAPTAIN.',
      summary: 'HM01 Cut',
    },
  },
  {
    id: 'gold-teeth',
    giver: harbourGiver('safari-warden'),
    speaker: 'hiker',
    name: 'Warden Fenwick',
    called: 'Warden',
    itemId: 'gold-teeth',
    mapId: 'greystone-vale',
    // FireRed's Safari Zone Warden lost his teeth in the Safari Zone, and the
    // vale has its own.
    place: 'SAFARI MARSH',
    // His first line is FireRed's own, and so is not being understood.
    asks: [
      'Hif fuff hefifoo! Ha lof ha feef ee hafahi ho!',
      '(His GOLD TEETH are lost in SAFARI MARSH.)',
    ],
    question: 'Will you find his teeth for him?',
    accepted: 'Hank hoo! Hank hoo!',
    declined: 'Hoh... (He will ask again after your next raid.)',
    // FireRed's own, as he gets his teeth back and gives HM04.
    thanks: [
      'Ah, now I can talk! Thanks! No one could understand a word I said.',
      'Have this as a token of thanks. HM04 contains STRENGTH.',
    ],
    lost: ['Hoh hoh! Hoo hoff hem? (You lost them?)', '(He sighs, and points to SAFARI MARSH again.)'],
    lostWaits: '(He points at you, then down at the vale: where you fell, then.)',
    reward: {
      items: [{ itemId: 'hm04-strength', quantity: 1 }],
      received: 'You received HM04 from the WARDEN.',
      summary: 'HM04 Strength',
    },
  },
  // The harbour's missions (`base/bankMissions.ts`): what the people of each
  // bank of the cloud want carried home, given as their bank comes next.
  {
    // The second rung: home. A MEOWTH has been in and out of the empty house,
    // and the key went with it over the river.
    id: 'bolthole-key',
    mission: 'bolthole',
    giver: harbourGiver('harbour-policeman'),
    speaker: 'policeman',
    name: 'the Policeman',
    called: 'Policeman',
    itemId: 'bolthole-key',
    mapId: 'greystone-vale',
    place: 'THE CROSSING',
    keptIn: {
      landmark: 'Meowth’s Hoard',
      // The small pieces from the empty house, each a square or two, so any
      // one rides home beside the key in the smallest pack. Never the BALL
      // CUSHION: that is the POLICEMAN's, off the step (`reward`), and the
      // partner's bed. Rolled here too, a raid home with it held two of them,
      // and the house's one reward came out of the hoard first (first-session
      // critic, round 3, 9 Dec 2026).
      keepsakes: ['pika-cushion', 'fire-cushion', 'water-cushion', 'tropical-plant', 'pretty-flowers'],
    },
    // Said at THE HERON HIDE (`landsAt`), already over the bridge and in.
    // One box, the thing and the way to it: the landing's card says THE
    // CROSSING, and "The cloud's off THE CROSSING!" said it again before the
    // compass did (the AI-stank hunt, 7 Dec 2026). The hoard is out of sight
    // from the stones, so the compass is named.
    landing: ["OAK: The key's with MEOWTH. Follow the compass!"],
    landsAt: 'greystone-vale-stepping-stones',
    // Where the thief is, and that it has the key: "It took the key to THE
    // CROSSING.", just after the pit's "THE CROSSING IS OPEN", was read by two
    // of five first-hour players as the key *of* THE CROSSING (the usability
    // re-test, 15 Dec 2026). Eight words with his name, as every first-hour box is.
    // Whose MEOWTH it is, since 22 Dec 2026: the cat works for them. And whose
    // house: "robbed THE BOLTHOLE!" kept the best reason to jump until the key
    // was home ("It is MY house! Nobody told me that when I went.", a non-gamer's
    // playtest, the same day). What is in it is the surprise left.
    asks: ["TEAM PLANET's MEOWTH robbed your house!", "It's in THE CROSSING with the key."],
    // Oak has just said "The BOLTHOLE KEY!" and goes on to "In you go - it's
    // yours!": the POLICEMAN said all three first (the first-missions hunt, 6 Dec 2026).
    // The key is handed over and still turns in the door a moment later, so his
    // second line says whose the house is and where the cushion was: "Keep it -
    // and this, off the step." was read by three of five first-hour players as
    // keeping the key they had just handed him ("Keep what? I just gave it to
    // you.", the usability test, 12 Dec 2026).
    thanks: ['Well I never - you found it!', 'Your house! This was on its step.'],
    // The last line is where the key will be: said only once the bag where the
    // player fell is past (`LOST_THING_WAITS_LINE`), so the first says nothing of it.
    lost: ["Lost the key? Well, I've seen worse on this beat.", 'That MEOWTH will have it back in its hoard in THE CROSSING.'],
    // The house is the reward; what stood on its step comes with it.
    reward: {
      items: [{ itemId: 'ball-cushion', quantity: 1 }],
      received: 'You received a BALL CUSHION.',
      summary: 'THE BOLTHOLE, and a BALL CUSHION',
    },
  },
  {
    id: 'pattern-book',
    mission: 'boutique',
    giver: 'boutique',
    speaker: 'clerk',
    name: 'the Boutique',
    // The SHOPKEEPER, as their own counter names them: unnamed, the shop
    // itself spoke - THE BOUTIQUE: "Our patterns!" - and Oak said THE
    // BOUTIQUE wanted a word (the later-missions hunt, 6 Dec 2026).
    called: 'Shopkeeper',
    itemId: 'pattern-book',
    mapId: 'greystone-vale',
    landsAt: 'greystone-vale',
    place: 'THE LAST HOUSE',
    oakOnward: "The SHOPKEEPER can't sew a stitch. Come on!",
    asks: ['TEAM PLANET took our PATTERN BOOK! Every look is in it.', 'They left it at THE LAST HOUSE.'],
    // It pays money: "Take this. It's our first sale!" called the shop paying
    // you a sale (the first-missions hunt, 6 Dec 2026).
    // Thanked in their own words: eleven of the fourteen keepers opened on the
    // thing they had just been handed, "Our patterns!", "My can!", "My
    // tackle!" (the AI-stank hunt, 7 Dec 2026). `errands.test.ts` holds it.
    thanks: ["Now we can sew again! You've saved the shop.", "Here - the till's first takings, for you!"],
    lost: ["Our book, lost again? Oh, we'll manage.", 'Look again at THE LAST HOUSE, would you?'],
    reward: {
      // The four jobs from here to the DAY-CARE's paid ₽1000, nothing, nothing and
      // nothing: rich once, with the next hat always too dear after it. The same
      // ₽1000 is shared among them (the balance plan's line 9, 22 Dec 2026).
      items: [{ itemId: 'money', quantity: 400 }],
      received: 'You received ₽400.',
      summary: '₽400',
    },
  },
  {
    id: 'library-book',
    mission: 'library',
    giver: harbourGiver('library-reader'),
    speaker: 'old-woman',
    name: 'Reader Maud',
    called: 'Reader',
    titled: 'the LIBRARY BOOK',
    itemId: 'library-book',
    mapId: 'greystone-vale',
    landsAt: 'greystone-vale-farmhouse',
    place: 'THE HERMIT’S GLADE',
    // The second line of a favour says where in the keeper's own words: seven
    // of them said "It's at THE PLACE." (6 Dec 2026).
    oakOnward: 'The READER wants a word. Quietly, now!',
    asks: ['The hermit borrowed a LIBRARY BOOK forty years ago!', "He never brought it back from THE HERMIT'S GLADE."],
    thanks: ['Forty years! And not a page torn.', 'This was pressed inside. Have it!'],
    lost: ['Gone again? Forty-one years overdue, then.', "THE HERMIT'S GLADE kept it forty years. It can wait."],
    reward: {
      items: [{ itemId: 'moon-stone', quantity: 1 }, { itemId: 'money', quantity: 200 }],
      received: 'You received a MOON STONE and ₽200.',
      summary: 'A MOON STONE, and ₽200',
    },
  },
  {
    id: 'feed-sack',
    mission: 'day-care',
    giver: harbourGiver('day-care-man'),
    speaker: 'gentleman',
    name: 'the Day-Care Man',
    called: 'Day-Care Man',
    itemId: 'feed-sack',
    mapId: 'greystone-vale',
    landsAt: 'greystone-vale-stepping-stones',
    place: 'THE DROVERS’ REST',
    oakOnward: "The DAY-CARE MAN's little ones are hungry!",
    asks: ["TEAM PLANET tipped my FEED SACK off the drovers' cart!", "Somewhere by THE DROVERS' REST. It's a heavy one!"],
    // Two keepers echoed each other's thanks: "will drink tonight" after "will eat
    // tonight", and "Have it!" after the READER's (6 Dec 2026).
    thanks: ['The little ones will eat tonight, thanks to you.', "One of them dug this up. It's yours!"],
    lost: ['No sack? The little ones can graze a day longer.', "Too heavy to wander off. Try THE DROVERS' REST."],
    reward: {
      items: [{ itemId: 'quick-claw', quantity: 1 }, { itemId: 'money', quantity: 200 }],
      received: 'You received a QUICK CLAW and ₽200.',
      summary: 'A QUICK CLAW, to hold, and ₽200',
    },
  },
  {
    id: 'tackle-box',
    mission: 'cove',
    giver: harbourGiver('cove-angler'),
    speaker: 'fisherman',
    name: 'Angler Ned',
    called: 'Angler',
    itemId: 'tackle-box',
    mapId: 'greystone-vale',
    landsAt: 'greystone-vale-stepping-stones',
    place: 'THE ANGLERS’ STAGE',
    oakOnward: "Down to the cove! The ANGLER's waiting.",
    asks: ['TEAM PLANET pinched my TACKLE BOX, lures and all!', "On the boards at THE ANGLERS' STAGE, last I saw."],
    thanks: ["Back in business! The fish won't know what hit 'em.", 'Have my GOOD ROD. It finds the bigger bites.'],
    lost: ['My tackle box, gone again? Well, the fish will keep.', "Back to THE ANGLERS' STAGE, then. Mind the loose boards!"],
    // FireRed's Good Rod comes from a fisherman too, in Fuchsia.
    reward: {
      items: [{ itemId: 'good-rod', quantity: 1 }],
      received: 'You received a GOOD ROD from the ANGLER.',
      summary: 'A GOOD ROD',
    },
  },
  {
    id: 'watering-can',
    mission: 'green',
    giver: harbourGiver('green-gardener'),
    speaker: 'straw-hat',
    name: 'Gardener Ivy',
    called: 'Gardener',
    titled: 'the WATERING CAN',
    itemId: 'watering-can',
    mapId: 'greystone-vale',
    landsAt: 'greystone-vale-the-strand',
    place: 'THE KITCHEN GARDEN',
    oakOnward: "The GARDENER's beds are parched. Over here!",
    asks: ["My WATERING CAN's still out under TEAM PLANET's cloud.", 'I left it by the beans at THE KITCHEN GARDEN.'],
    thanks: ['The library beds have been gasping for this!', 'Here, three SITRUS BERRIES off my own bush.'],
    lost: ['Lost my can? Never mind. The rain will do for now.', 'Look by the beans at THE KITCHEN GARDEN.'],
    reward: {
      items: [{ itemId: 'sitrus-berry', quantity: 3 }, { itemId: 'money', quantity: 200 }],
      received: 'You received three SITRUS BERRIES and ₽200.',
      summary: 'Three SITRUS BERRIES, and ₽200',
    },
  },
  {
    id: 'ships-bell',
    mission: 'long-pier',
    giver: harbourGiver('dock-worker'),
    speaker: 'worker',
    name: 'Dock Worker Sid',
    called: 'Dock worker',
    itemId: 'ships-bell',
    mapId: 'greystone-vale',
    landsAt: 'greystone-vale-farmhouse',
    place: 'GULL STRAND',
    oakOnward: 'The DOCK WORKER has a heavy job going!',
    // The ship as every box names her, THE S.S. ANNE, and her bell by the name
    // it is carried home under (the AI-stank hunt, 7 Dec 2026).
    asks: ["TEAM PLANET took the S.S. ANNE's SHIP'S BELL!", 'Too heavy for them! They dropped it on GULL STRAND.'],
    thanks: ["Her bell! Polish her up, and she'll ring again.", 'Take these GREAT BALLS. The captain had a crate going spare.'],
    lost: ['You dropped it too? That bell was never lucky.', "The tide'll have it back at GULL STRAND."],
    reward: {
      items: [{ itemId: 'great-ball', quantity: 5 }],
      received: 'You received five GREAT BALLS.',
      summary: 'Five GREAT BALLS',
    },
  },
  {
    id: 'champion-belt',
    mission: 'battle-arena',
    giver: 'battle-arena',
    speaker: 'black-belt',
    name: 'the Battle Arena',
    called: 'Receptionist',
    itemId: 'champion-belt',
    mapId: 'greystone-vale',
    landsAt: 'greystone-vale',
    place: 'THE GREY STONES',
    oakOnward: 'Trouble at the BATTLE ARENA. Come on!',
    // Run once, and the place on one row: "ran off with ..." then "He ran it
    // all the way up to THE / GREY STONES!", the name broken over the box's
    // two rows (the AI-stank hunt, 7 Dec 2026).
    asks: ['A sore loser ran off with our CHAMPION BELT!', "He's hiding at THE GREY STONES!"],
    // And he is: a spoilt boy who lost the final, with the one MANKEY that
    // lost it for him. Measured against the team a ladder player took to
    // this, the twelfth mission (BULBASAUR 6, PIDGEY 3, EEVEE 6, the missions
    // phone test's save): at 6, and up again with 0.2 of its health, it wins
    // 99.8 fights in 100 in 7.1 turns for 0.8 Potions, where the one MANKEY at 7
    // that did not get up was 99.8 in 7.2 for 0.95 (2,000 fights each, 23 Dec
    // 2026). At 7 and up with half, it lost three in 100. And somebody who only
    // presses OK and never drinks a Potion wins more than they did: with
    // BULBASAUR 6, 54 in 100 for 38, where up with 0.25 it was 32; at 8, 97 for 92.
    heldBy: {
      name: 'SORE LOSER RUFUS',
      look: 'rich-boy',
      party: [['mankey', 6]],
      pic: 'rufus',
      again: { says: "That one didn't count!", health: 0.2 },
      says: "This belt's MINE! The ref blinked, so that final doesn't count!",
      beaten: "That one doesn't count either!",
    },
    thanks: ['Back on its hook, where it belongs!', 'Take this FOCUS BAND. It keeps a fighter on their feet.'],
    lost: ['You had the belt, and lost it? That stings.', "That sore loser's back up at THE GREY STONES."],
    reward: {
      items: [{ itemId: 'focus-band', quantity: 1 }],
      received: 'You received a FOCUS BAND.',
      summary: 'A FOCUS BAND, to hold',
    },
  },
  {
    id: 'coin-case',
    mission: 'game-corner',
    giver: 'game-corner',
    speaker: 'beauty',
    name: 'the Game Corner',
    called: 'Attendant',
    itemId: 'coin-case',
    mapId: 'greystone-vale',
    landsAt: 'greystone-vale-the-strand',
    place: 'THE HONESTY BOX',
    oakOnward: "The GAME CORNER's ATTENDANT needs us. Hurry!",
    asks: ['TEAM PLANET walked off with our COIN CASE!', 'Last seen at THE HONESTY BOX, of all places!'],
    thanks: ['Ha! They never even opened it.', 'Here, a share of what was in it, for your trouble.'],
    lost: ['The case went missing again? Coins do roll away.', 'Try THE HONESTY BOX. It always ends up there.'],
    reward: {
      items: [{ itemId: 'money', quantity: 1500 }],
      received: 'You received ₽1500.',
      summary: '₽1500',
    },
  },
  {
    id: 'sun-hat',
    mission: 'promenade',
    giver: harbourGiver('course-keeper'),
    speaker: 'hiker',
    name: 'Course Keeper Bram',
    called: 'Course keeper',
    whose: 'the GIRL',
    itemId: 'sun-hat',
    mapId: 'greystone-vale',
    landsAt: 'greystone-vale-the-quarry',
    place: 'THE LOST PICNIC',
    // The little girl on the beach by day is his.
    oakOnward: "Last one! The COURSE KEEPER's girl is upset.",
    // The picnic said once, where it is: it was "left her SUN HAT at the
    // picnic, ..." and then "She thinks it was at THE LOST PICNIC." (the
    // AI-stank hunt, 7 Dec 2026).
    asks: ['My girl dropped her SUN HAT running from TEAM PLANET.', "She thinks it's still at THE LOST PICNIC."],
    thanks: ["Her hat! She'll be over the moon.", 'She wants you to have her PIKA CUSHION. Go on.'],
    lost: ["The hat's gone again? She'll cry, but she'll live.", 'Somebody will find it at THE LOST PICNIC.'],
    reward: {
      items: [{ itemId: 'pika-cushion', quantity: 1 }],
      received: 'You received a PIKA CUSHION.',
      summary: 'A PIKA CUSHION, for the house',
    },
  },
];

/** What the save keeps about one errand: the tutorial's status, and the raid's losses. */
export interface ErrandRecord {
  readonly id: string;
  readonly status: 'started' | 'completed';
  /** How many times its thing has been picked up in a raid. Written at the moment it is. */
  readonly found: number;
  /** How many of those the giver has already said something about. */
  readonly lossesHeard: number;
  /** Whether its keeper has said what they want, to the end of it: until they have, Oak still has somebody to take the player to (`base/comingBack.ts`). */
  readonly told?: true;
}

export function getErrand(id: string): Errand | undefined {
  return ERRANDS.find((errand) => errand.id === id);
}

/**
 * The keeper an errand is for, named inside somebody else's line as the game
 * names people: in capitals, by what they are called with "the" before it -
 * the READER, the DAY-CARE MAN - or by their own name, BROCK or JOY, and Oak
 * as OAK. Oak's walk says it so ("The READER wants a word."), and the
 * find in a raid said "Walk out with it and Reader Maud gets it back." (the
 * later-missions hunt, 6 Dec 2026).
 */
export function errandKeeperSaid(keeper: Pick<Errand, 'name' | 'called'> & Partial<Pick<Errand, 'speaker'>>): string {
  if (keeper.speaker === 'prof-oak') {
    return 'OAK';
  }
  return keeper.called ? `the ${keeper.called.toUpperCase()}` : keeper.name.toUpperCase();
}

/** The errand an item belongs to, if it is somebody's. */
export function errandForItem(itemId: string): Errand | undefined {
  return ERRANDS.find((errand) => errand.itemId === itemId);
}

/** The errand a keeper gives. One each, so far. */
/**
 * The favour a found thing is for, while that favour is still to be done. Once
 * it is done the thing is just a find: a second Old Amber after Bill had his
 * said 'Walk out with it and Bill gets it back' (AI playtest, 22 Nov 2026).
 */
export function openErrandForItem(itemId: string, records: readonly ErrandRecord[] | undefined): Errand | undefined {
  const errand = errandForItem(itemId);
  return errand && errandRecord(records, errand.id)?.status !== 'completed' ? errand : undefined;
}

/**
 * Which things are somebody's and still to be carried home to them. Nothing puts
 * one down: not X in the bag, not a hand, not a full pack in a fight. The BOLTHOLE
 * KEY dropped by one press lay in the valley while the arrow went on pointing
 * home and the bike took them, and the card said YOU GOT OUT (a tester, 22 Dec
 * 2026). FireRed has no TOSS on a KEY ITEM either.
 */
export const somebodysThings =
  (records: readonly ErrandRecord[] | undefined) =>
  (itemId: string): boolean =>
    openErrandForItem(itemId, records) !== undefined;

export function errandOf(giver: ErrandGiver): Errand | undefined {
  return ERRANDS.find((errand) => errand.giver === giver);
}

export function errandRecord(
  records: readonly ErrandRecord[] | undefined,
  id: string,
): ErrandRecord | undefined {
  return records?.find((record) => record.id === id);
}

/** The district an errand's thing lies in, found on its map by name. */
export function errandDistrict(errand: Errand): MapDistrict | undefined {
  return districtsForMap(errand.mapId).find((district) => district.name === errand.place);
}

/**
 * The place an errand's thing lies, as a district plate names it, or nothing
 * if its map has no such place: with the apostrophe every line of the game is
 * written with. The vale's plates carry the curly one (THE ANGLERS’ STAGE).
 * The canvas draws either as one mark (`withPlainApostrophes`), but the rim's
 * FOR row and the favours list are the page's own lettering, where it was the
 * slanted tick beside an upright one: "NED'S TACKLE BOX brought home from THE
 * ANGLERS’ STAGE" (docs/screens/errand-one-apostrophe/).
 */
export function errandPlace(errand: Errand): string {
  return (errandDistrict(errand)?.name ?? '').replace(/\u2019/g, "'");
}

/** "GREYSTONE PEAKS, Greystone Vale". */
export function errandWhere(errand: Errand): string {
  return `${errandPlace(errand)}, ${worldMapName(errand.mapId)}`;
}

/** How many squares the thing takes. */
export function errandSquares(errand: Errand): number {
  const footprint = getItemById(errand.itemId)?.footprint;
  return footprint ? footprint.width * footprint.height : 1;
}

/** The thing's own name. */
export function errandThing(errand: Errand): string {
  return getItemById(errand.itemId)?.displayName ?? errand.itemId;
}

/**
 * The thing as the hand-over says it, as FireRed names an item: in capitals,
 * with "the" before it unless its name already says it is the giver's own
 * (BROCK'S CRATE, to Brock). "You handed over Champion belt." read as a
 * label stuck to the line, beside "our CHAMPION BELT" in the giver's own.
 */
export function thingHandedOver(errand: Errand): string {
  return `${isTheGiversOwn(errand) ? '' : 'the '}${errandThing(errand).toUpperCase()}`;
}

/** The hand-over in words, for where it is not seen. */
export function handedOverLine(errand: Errand): string {
  return `You handed over ${thingHandedOver(errand)}.`;
}

/**
 * Whether the thing's name already says whose it is, and it is the giver's:
 * BROCK'S CRATE, to Brock. Such a name takes no "the" in any line - "You found
 * the BROCK'S CRATE!" read as a mistake (the first session's look, 9 Dec
 * 2026) - while the SHIP'S BELL, a dock worker's errand, keeps it.
 */
export function isTheGiversOwn(errand: Errand): boolean {
  const owner = /^(\S+)'s /.exec(errandThing(errand))?.[1]?.toLowerCase();
  return owner !== undefined && errand.name.toLowerCase().split(/\s+/).includes(owner);
}

/**
 * Whose the thing is, as somebody at base says it of a favour that is not
 * theirs: the giver's own name for it ("JOY's MEDICINE BAG", "the ANGLER's
 * TACKLE BOX"), the name it already has ("BROCK'S CRATE"), or "the" for a place's
 * ("the CHAMPION BELT"). The giver's own, said by the giver: "my PARCEL".
 * The name is in capitals as FireRed writes a person's ("BILL's PC"): "Joy's
 * MEDICINE BAG" in the raid and "JOY!" at home named one nurse two ways (the
 * first-missions hunt, 6 Dec 2026).
 */
export function errandThingSaid(errand: Errand, byTheGiver = false): string {
  const name = errandThing(errand);
  if (errand.whose) {
    return `${errand.whose}'s ${name.toUpperCase()}`;
  }
  const owned = /^(\S+)'s (.*)$/.exec(name);
  if (byTheGiver && owned && errand.name.toLowerCase().split(/\s+/).includes(owned[1].toLowerCase())) {
    return `my ${owned[2].toUpperCase()}`;
  }
  if (owned || errand.name.startsWith('the ')) {
    return thingHandedOver(errand);
  }
  return `${giverCalled(errand)}'s ${name.toUpperCase()}`;
}

/**
 * The giver as somebody at base calls them, in a person's capitals: JOY, the
 * ANGLER, the POLICEMAN. "Take it to Nurse Joy." beside "JOY's MEDICINE BAG"
 * named her two ways in one box (the first-missions hunt, 6 Dec 2026), and
 * NED'S TACKLE BOX, the biggest words on the screen, was for a man every box
 * calls ANGLER: "Who's NED?" (a new player on a phone, 22 Dec 2026). So it is
 * what their own words are said under, never the name behind it.
 */
export function giverCalled(errand: Errand): string {
  const the = /^the (.*)$/i.exec(errand.name);
  return the ? `the ${the[1].toUpperCase()}` : errandKeeperSaid(errand);
}

/** Where the thing lies, as it is said: at a place called THE something, in anywhere else. */
export function errandWhereSaid(errand: Errand): string {
  const place = errandPlace(errand);
  return `${place.startsWith('THE ') ? 'at' : 'in'} ${place}`;
}

/** "it", or "them" for a thing that is more than one. */
export function errandIt(errand: Errand): string {
  return /teeth$/i.test(errandThing(errand)) ? 'them' : 'it';
}

const capitalFirst = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** The longest reminder that still sits in one dialogue box of two rows. */
const REMINDER_LONGEST = 72;

/**
 * Oak, spoken to again while a mission is open (the captain, 1 Dec 2026:
 * "my mind wandered and I've forgotten what to do ... just a one-liner if you
 * speak to Oak again"): what and where in one line of his, or, once it is home,
 * who it goes to.
 */
export function oakRemindsOf(errand: Errand, home: boolean): string {
  const thing = errandThingSaid(errand, errand.giver === 'lab');
  const it = errandIt(errand);
  if (home) {
    return errand.giver === 'lab'
      ? `${capitalFirst(thing)}! Hand ${it} over, then!`
      : `${capitalFirst(thing)} ${it === 'them' ? 'are' : 'is'} home! Take ${it} to ${giverCalled(errand)}.`;
  }
  // One box of two rows: a long place takes the short way of asking, and the
  // longest leaves whose it is to the keeper who asked.
  const lastSeen = (named: string): string => `${capitalFirst(named)} - last seen ${errandWhereSaid(errand)}.`;
  const itself = `the ${errandThing(errand).replace(/^\S+'s /, '').toUpperCase()}`;
  return [`${lastSeen(thing)} Bring ${it} home, would you?`, `${lastSeen(thing)} Bring ${it} home!`].find((line) => line.length <= REMINDER_LONGEST) ?? `${lastSeen(itself)} Bring ${it} home!`;
}

/** The part of the save an errand reads. */
export interface ErrandProgress {
  readonly unlockedInsertions: readonly string[];
  readonly reachedInsertions: readonly string[];
  readonly completedContracts: readonly string[];
  readonly errands?: readonly ErrandRecord[];
  /** Nobody asks a favour of somebody who has yet to go on a raid (`hub/firstRaid.ts`). */
  readonly raidRecord?: RaidProgress['raidRecord'];
  /**
   * The keepers beaten and the doors opened another way: a favour whose thing
   * lies in a gym's quarter is asked only once that gym's doors are open.
   */
  readonly defeatedBosses?: readonly string[];
  readonly openedGates?: readonly string[];
  readonly standingContractsBanked?: number;
  /** What the last raid lost waits in its bag where the player fell, for one raid (`run/lostHaul.ts`). */
  readonly lostHaul?: RaidProgress['lostHaul'];
}

/**
 * Whether an errand can be done from where the player stands: its map has to
 * be one they can deploy to, by its front door. Asking for a crate on a map
 * nobody can drop into would be the one kind of request this game refuses to
 * make (`errands.test.ts` holds the other half - that the place is reachable
 * from that door with every gate still shut, or with its gym's doors open). And
 * a thing past a gym's doors is not asked for until they are open.
 */
export function errandOpen(errand: Errand, progress: ErrandProgress): boolean {
  if (isFirstRaid(progress)) {
    return false;
  }
  const gym = errandQuarter(errand)?.gym;
  if (gym && !openedDoors({ defeatedBosses: progress.defeatedBosses ?? [], openedGates: progress.openedGates }).includes(gym.bossId)) {
    return false;
  }
  const door = frontDoorFor(errand.mapId);
  return door !== undefined && availableInsertionIds(progress).includes(door.id);
}

/**
 * The quarter of the vale an errand's thing lies in (`world/valeQuarters.ts`),
 * if its place lies in one: the captain's log at THE WRECK and the Warden's
 * teeth in SAFARI MARSH are both behind Koga's doors, so neither is asked of a
 * save that cannot walk there (`errandOpen`).
 */
export function errandQuarter(errand: Errand): ValeQuarter | undefined {
  const district = errandDistrict(errand);
  return district ? quarterOfPlace(district, districtsForMap(errand.mapId)) : undefined;
}

/**
 * Whether anybody may ask a new favour of this save: once it has banked a job,
 * and only while it has no favour in hand. The critic came home from a first
 * raid to four keepers each asking one, on top of a job, a stake and a gym
 * (problem 9, 25 Nov 2026); one at a time, after the first job, is a path
 * rather than a pile. A favour already in hand is kept, whatever this says.
 * One of the harbour's missions in hand is not the favour: it was given with
 * its bank of the cloud rather than asked (`base/bankMissions.ts`), and a save
 * always has one until the cloud is gone.
 */
export function mayAskAFavour(progress: ErrandProgress): boolean {
  return (
    (progress.completedContracts?.length ?? 0) + (progress.standingContractsBanked ?? 0) > 0 &&
    errandsInHand(progress).filter((errand) => errand.mission === undefined).length === 0
  );
}

/** What a giver has to say when spoken to, if anything. */
export type ErrandBeat =
  | { readonly kind: 'ask'; readonly errand: AskedErrand }
  | { readonly kind: 'thanks'; readonly errand: Errand }
  | {
      readonly kind: 'lost';
      readonly errand: Errand;
      /** The thing waits in the last raid's bag where the player fell, not wherever its giver last saw it. */
      readonly waits?: true;
    };

/**
 * The one thing a giver says when spoken to, in the order it matters: the
 * thing is home, so they take it and pay; it was found and lost, so they ask
 * about it; or they have not asked yet and the errand can be done, so they
 * ask. An errand in hand and in progress says nothing - Oak's board, the
 * drop-in screen and his wireless carry it from there, and a giver who
 * repeated the request every visit would be a nag rather than a person.
 */
export function errandBeat(
  giver: ErrandGiver,
  progress: ErrandProgress,
  held: (itemId: ItemId) => number,
): ErrandBeat | undefined {
  const errand = errandOf(giver);
  if (!errand) {
    return undefined;
  }
  const record = errandRecord(progress.errands, errand.id);
  if (record?.status === 'completed') {
    return undefined;
  }
  if (record === undefined) {
    // One of the harbour's missions is given as its bank comes next, never asked (`base/bankMissions.ts`).
    return errand.mission === undefined && errandOpen(errand, progress) && mayAskAFavour(progress) ? { kind: 'ask', errand } : undefined;
  }
  if (held(errand.itemId) > 0) {
    return { kind: 'thanks', errand };
  }
  if (record.found <= record.lossesHeard) {
    return undefined;
  }
  return { kind: 'lost', errand, ...(waitsWhereYouFell(errand, progress) ? { waits: true as const } : {}) };
}

/** Whether an errand's thing went down with the last raid and waits in its bag where the player fell (`run/lostHaul.ts`). */
export function waitsWhereYouFell(errand: Errand, progress: Pick<ErrandProgress, 'lostHaul'>): boolean {
  const haul = progress.lostHaul;
  return haul?.mapId === errand.mapId && haul.items.some((piece) => piece.itemId === errand.itemId);
}

/**
 * A giver's words that end on where their thing is (their `lost`, or a
 * mission's `asks` said again at the shore while it is in hand), with that
 * last line saying where it really is while it waits where the player fell.
 */
export function saidWhereItIs(lines: readonly string[], errand: Errand, progress: Pick<ErrandProgress, 'lostHaul'>): readonly string[] {
  return waitsWhereYouFell(errand, progress) ? [...lines.slice(0, -1), errand.lostWaits ?? LOST_THING_WAITS_LINE] : lines;
}

/**
 * Where a giver says their thing is, when it went down with a lost raid and
 * waits in the bag where the player fell (`run/lostHaul.ts`): said in place of
 * the last line of their `lost`, which is where it will be once that raid is
 * past. The POLICEMAN said "That MEOWTH will have it again." and "It'll be back
 * in its hoard in THE CROSSING." while the next raid landed to Oak's "YOUR
 * THINGS are where you fell, BOLTHOLE KEY and all" (missions first-hour
 * playtest, 6 Dec 2026).
 */
export const LOST_THING_WAITS_LINE = "It'll be with YOUR THINGS where you fell, for one raid.";

/**
 * A favour turned down is asked again after the next raid, and not before:
 * the giver was just told no, and asking again from the same counter on the
 * way back out of their screen would be a nag. Nothing is stored, in the
 * manner of `pendingMoves.ts`'s "decide later": a turn-down is keyed by the
 * raid count the save already keeps (`raidsDeployed`), so it lapses by itself
 * once the save has deployed again, and a reload asks once more - the honest
 * reading of a question nobody wrote down an answer to.
 */
const declinedAt = new Map<string, number>();

/** NOT NOW to a favour: asked again once the save has deployed again. */
export function declineErrand(id: string, raidsDeployed: number): void {
  declinedAt.set(id, raidsDeployed);
}

/** Forgets every turn-down, as a reload does. For the suite. */
export function forgetDeclinedErrands(): void {
  declinedAt.clear();
}

/**
 * What a giver says when spoken to (`errandBeat`), less a favour turned down
 * since the last raid - which is the whole of what saying NOT NOW does.
 */
export function errandToSay(
  giver: ErrandGiver,
  progress: ErrandProgress,
  held: (itemId: ItemId) => number,
  raidsDeployed: number,
): ErrandBeat | undefined {
  const beat = errandBeat(giver, progress, held);
  return beat?.kind === 'ask' && declinedAt.get(beat.errand.id) === raidsDeployed ? undefined : beat;
}

/** The two answers to a favour, the one that takes it first, as FireRed's YES/NO box has. */
export const FAVOUR_ANSWERS = ['YES', 'NOT NOW'] as const;

/**
 * A beat as it is said in the dialogue box, a box a line: the favour (its
 * question follows with the answers under it), the hand-over with what came
 * back for it, or the loss. "You handed over the MEDICINE BAG." is the picture's
 * to say (`feel/handedOver.ts`): a box of it was the scene read aloud (the judge
 * of the first ten minutes, 22 Dec 2026), so it is there only without one.
 */
export function errandLines(
  beat: ErrandBeat,
  reward: ErrandReward = beat.errand.reward,
  /** How the giver's own words are said: as they are in their room, or named where somebody else is talking too. */
  spoken?: (line: string) => string,
  /** Who the reward was put on (`ErrandReward.putOnThePartner`), by name; absent when it went into the vault. */
  heldBy?: string,
): readonly string[] {
  const { errand } = beat;
  const said = (lines: readonly string[]): readonly string[] => (spoken ? lines.map(spoken) : lines);
  switch (beat.kind) {
    case 'ask':
      return said(errand.asks);
    case 'thanks':
      return [...(HANDED_OVER ? [] : [handedOverLine(errand)]), ...said(errand.thanks), ...rewardLines(reward, said, heldBy)];
    case 'lost':
      return said(beat.waits ? [...errand.lost.slice(0, -1), errand.lostWaits ?? LOST_THING_WAITS_LINE] : errand.lost);
  }
}

/**
 * What is said as a favour's reward is handed over: one box in the giver's
 * voice when it was put on somebody (`ErrandReward.putOnThePartner`), else
 * FireRed's "You received", and where it is used when that is somewhere unshown.
 */
export function rewardLines(
  reward: ErrandReward,
  said: (lines: readonly string[]) => readonly string[],
  heldBy?: string,
): readonly string[] {
  if (heldBy !== undefined && reward.putOnThePartner) {
    return said([reward.putOnThePartner(heldBy)]);
  }
  return [reward.received, ...said(reward.use ? [reward.use] : [])];
}

/**
 * A reward given and not yet said (`RaidProgress.giftUntold`): whose, and how
 * it came - put on the partner, or as an HM's worth because the vault had one.
 */
export interface GiftUntold {
  readonly errand: string;
  readonly as?: 'held' | 'swapped';
}

/** Who a keeper is called where somebody else is talking too: `JOY: "..."`. */
export const errandSpeakerName = (errand: Pick<Errand, 'speaker' | 'called' | 'name'>): string =>
  errand.speaker === 'prof-oak' ? 'OAK' : (errand.called ?? errand.name).toUpperCase();

/**
 * That reward as it is said to somebody come back to the game: the keeper's
 * thanks and what they gave, the very lines the closed tab was on its way to,
 * in the giver's name. Of a game closed on "You handed over the TACKLE BOX."
 * only the rod was said, and the ANGLER never got to say thank you (22 Dec
 * 2026). `partner` is who was given it to hold.
 */
export function giftUntoldLines(gift: GiftUntold, partner: string | undefined, spoken: (name: string, line: string) => string): readonly string[] {
  const errand = getErrand(gift.errand);
  if (!errand) {
    return [];
  }
  const reward = gift.as === 'swapped' ? errandRewardFor(errand, () => true) : errand.reward;
  const name = errandSpeakerName(errand);
  const theirs = (lines: readonly string[]): readonly string[] => lines.map((line) => spoken(name, line));
  return [...theirs(errand.thanks), ...rewardLines(reward, theirs, gift.as === 'held' ? partner?.toUpperCase() : undefined)];
}

/**
 * Whether the player has been asked for an errand's thing. A favour is only ever
 * in hand because they said YES to it. A mission is in hand as soon as its piece of
 * the harbour comes next, which stands whoever wants it at their shore, and is
 * asked for once they have said so (`ErrandRecord.told`) - or long ago, by a save
 * from before that was written down, if its thing has ever been picked up.
 */
export function hasAsked(errand: Errand, record: Pick<ErrandRecord, 'told' | 'found'>): boolean {
  return errand.mission === undefined || record.told === true || record.found > 0;
}

/**
 * Errands asked and not yet done, in catalogue order. One nobody has asked for is
 * nowhere: not laid in the vale, not on a list, not on Oak's wireless
 * (`base/firstChapter.ts`; Olly, 22 Dec 2026, sent for OAK'S PARCEL with OAK still
 * waiting to be spoken to).
 */
export function errandsInHand(progress: Pick<ErrandProgress, 'errands'>): readonly Errand[] {
  return ERRANDS.filter((errand) => {
    const record = errandRecord(progress.errands, errand.id);
    return record?.status === 'started' && hasAsked(errand, record);
  });
}

/** The ids of the favours in hand, which is what a raid's report asks of a thing it found (`extractionReport.ts`). */
export function favoursInHand(progress: Pick<ErrandProgress, 'errands'> | undefined): readonly string[] {
  return progress ? errandsInHand(progress).map((errand) => errand.id) : [];
}

/**
 * The errands whose thing goes on the ground this raid: asked, not done, and
 * not already sitting in the vault waiting to be handed over - there is one
 * parcel, not a parcel a raid. And a thing that is laid `afterwards`, once its
 * favour is done, while the save has a use for it and holds none: `held` counts
 * one on Oak's machine as held, and `owns` is the Pokédex.
 */
export function errandsToLay(
  progress: Pick<ErrandProgress, 'errands'>,
  held: (itemId: ItemId) => number,
  owns: (speciesId: string) => boolean,
): readonly Errand[] {
  const stillLaid = ERRANDS.filter(
    (errand) =>
      errand.afterwards !== undefined &&
      errandRecord(progress.errands, errand.id)?.status === 'completed' &&
      !owns(errand.afterwards.whileUnowned),
  );
  return [...errandsInHand(progress), ...stillLaid].filter((errand) => held(errand.itemId) === 0);
}

/** The loot row an errand's thing is laid as: a prize, seated in its place. */
export function errandLoot(errand: Errand): WorldLoot {
  return {
    id: `errand-${errand.id}`,
    // Only a fallback, as every authored loot position is; `generateRunPlan`
    // seats it on a tile of its district.
    position: { x: 0, y: 0 },
    itemId: errand.itemId,
    quantity: 1,
    // A prize (`world/loot.ts`): drawn with a light on it, named from across a
    // clearing and on the HUD once seen. It is always laid, so the odds are one.
    chance: 1,
    district: errandDistrict(errand)?.id ?? errand.place,
    ...(errand.keptIn ? { keptIn: errand.keptIn } : {}),
    ...(errand.heldBy ? { heldBy: errand.heldBy } : {}),
  };
}

/** Records an errand as asked. Asking twice changes nothing. */
export function withErrandAsked(records: readonly ErrandRecord[] | undefined, id: string): readonly ErrandRecord[] {
  const list = records ?? [];
  return errandRecord(list, id) ? list : [...list, { id, status: 'started', found: 0, lossesHeard: 0 }];
}

/** Records that an errand's keeper has said what they want. Only an errand in hand has been. */
export function withErrandTold(records: readonly ErrandRecord[] | undefined, id: string): readonly ErrandRecord[] {
  return (records ?? []).map((record) => (record.id === id && record.status === 'started' ? { ...record, told: true as const } : record));
}

/** Records an errand's thing as picked up in a raid. Only an errand in hand counts. */
export function withErrandFound(records: readonly ErrandRecord[] | undefined, id: string): readonly ErrandRecord[] {
  return (records ?? []).map((record) =>
    record.id === id && record.status === 'started' ? { ...record, found: record.found + 1 } : record,
  );
}

/** Records that the giver has said their piece about every loss so far. */
export function withErrandLossesHeard(
  records: readonly ErrandRecord[] | undefined,
  id: string,
): readonly ErrandRecord[] {
  return (records ?? []).map((record) => (record.id === id ? { ...record, lossesHeard: record.found } : record));
}

/** Records an errand as done. */
export function withErrandCompleted(
  records: readonly ErrandRecord[] | undefined,
  id: string,
): readonly ErrandRecord[] {
  return (records ?? []).map((record) =>
    record.id === id ? { ...record, status: 'completed' as const, lossesHeard: record.found } : record,
  );
}

const count = (value: unknown): number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : 0;

/** The errand records read back out of a save: errands that still exist, once each. */
export function clampErrandRecords(value: unknown): readonly ErrandRecord[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const seen = new Set<string>();
  const records: ErrandRecord[] = [];
  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) {
      continue;
    }
    const { id, status, found, lossesHeard, told } = entry as Record<string, unknown>;
    if (typeof id !== 'string' || !getErrand(id) || seen.has(id)) {
      continue;
    }
    if (status !== 'started' && status !== 'completed') {
      continue;
    }
    seen.add(id);
    const times = count(found);
    records.push({ id, status, found: times, lossesHeard: Math.min(times, count(lossesHeard)), ...(told === true ? { told: true as const } : {}) });
  }
  return records;
}
