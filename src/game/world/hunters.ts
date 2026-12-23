import type { CastCharacterDesignId } from './characterDesigns';

/**
 * Who is hunting you this raid.
 *
 * The captain, 2026-09-23: "we should have Blue to start with and then there
 * should be someone else and then someone else ... let's just make 5 hunters
 * to begin with ... all the same apart from their names and their
 * personalities and their art and their lines when they speak to you. But keep
 * all mechanics of how they fight the same for now." And, the same day, that
 * all five must be Pokemon characters people remember - the rule the base's
 * four people were chosen by, a person everyone knows over a clever fit.
 *
 * So a hunter is a name, a figure, four lines and one Pokemon of their own.
 * The levels, the arrival and the pursuit are the one ladder in `hunter.ts`,
 * and every rival fights on it. What a rival changes about a fight is only
 * its `signature`: the captain, 2026-10-11, answering playtest 33 - "each
 * rival leads with a signature Pokemon instead of the shared Rattata", because
 * five rivals who all sent out the same Rattata were one hunter with five
 * names. The signature leads, and the rival's own `escorts` follow it (the
 * captain, 22 Nov 2026: "give each hunter its own type-true second Pokemon",
 * because a shared Raticate behind every lead was the same enemy in a
 * different hat - the 20 Nov playtest met it behind three hunters
 * alike). An escort is typed like the person, which a signature may not be:
 * it never meets a lone starter, only the party's second strongest and on.
 *
 * A signature has to be two things, and the second is measured
 * (`tools/hunter/measure.mts`): somebody's own Pokemon, and no starter's
 * lottery. The lead meets a lone starter alone, so a lead whose type answers
 * one starter's own type is the fight `hunter.ts` keeps the Normal lead for.
 * So the five are:
 *
 * - **Blue's Eevee**, the partner he takes off Oak's table in Yellow. Normal,
 *   so it answers nobody; it never evolves here, because no FireRed trainer
 *   fields any of its evolutions and which stone it would be is a choice
 *   nobody made.
 * - **Lorelei's Shellder**, the first stage of her FireRed Cloyster. It
 *   Tackles, then Icicle Spear from 8. Not her Seel (a lone Lv 8 Squirtle won
 *   5%) nor her Slowpoke (Water Gun at 13 took a Lv 16 Charmeleon to 10%).
 * - **Bruno's Mankey**, Scratch, Low Kick from 6 and Karate Chop from 11, which
 *   answer no starter: all three are light, so Low Kick hits them softly.
 * - **Agatha's Zubat**, the first stage of her FireRed Golbat. Not her Gastly:
 *   a Ghost cannot be touched by the Tackle and Scratch a Lv 5 starter has.
 * - **Lance's Ekans**, a serpent for the dragon tamer: his Dratini has only
 *   Wrap and Leer below 15, and his Horsea's Bubble took a lone Lv 8
 *   Charmander to 9%.
 *
 * The four after Blue were the gym leaders MISTY, LT. SURGE, KOGA and SABRINA
 * until 22 Nov 2026, when 13 of 19 first-time players in that day's playtest
 * met a Lv 2 "MISTY" on their first raid, beat her, and took the real Misty at
 * Cerulean Gym for somebody they had already beaten. Two of the four are the
 * vale's gym leaders and the others will be, so the hunters are now the Elite
 * Four: people everyone remembers, whom no gym in the vale will ever be.
 *
 * Each rival's ladder is measured on its own, and `hunter.test.ts` holds every
 * one to the floor a lone starter must clear on the last ordinary rung.
 *
 * The first time a rival catches a save is a new player's first hour, and they
 * may bring something else to it (`firstMeeting`), because a fight that asks
 * nothing teaches a new player that fights ask nothing. Each asks one thing,
 * never the same one, and the answer is something the player already has:
 * LORELEI's is their PIDGEY, BRUNO's their partner's other move, AGATHA's
 * calling the partner back, and LANCE's a POTION in the breath he leaves.
 *
 * The other field that changes a fight is `temperament`: the five are
 * `ordinary`, and `GIOVANNI` below is the one `hard` hunter, who fights on a
 * ladder of his own (`HARD_HUNTER_TIERS` in `hunter.ts`) and is the one
 * exception to the captain's rule that a hunter is easy ("keep everyone else
 * easy").
 *
 * Blue leads because the captain named him. The other four are the Elite Four
 * of FireRed/LeafGreen, whose own lines already read as somebody who hunts
 * you - the ice queen, a fighter, an old woman with a grudge and a dragon
 * tamer. Giovanni was kept back on purpose, for the harder hunter, and is
 * that hunter now (`GIOVANNI`).
 */
export type HunterTemperament = 'ordinary' | 'hard';

/** A hunter: one of the five who take turns, or `GIOVANNI`. */
/**
 * What a hunter brings the first time they catch a save, instead of the
 * signature and its escorts: one Pokemon, whoever the player has with them, at the level
 * the ladder has for its lead, or `most` of the partner's own where that is
 * lower. `opens` is what it does first, a move a turn, with no more of any in
 * it than that; `then` is all it knows afterwards. Moves are FireRed's own for
 * that Pokemon at any level, by their identifiers.
 */
export interface HunterFirstMeeting {
  readonly species: string;
  readonly opens: readonly string[];
  readonly then: readonly string[];
  /** The most levels it comes at, as a share of the strongest Pokemon it faces, where their lead's own level would be a loss. */
  readonly most?: number;
}

export interface HunterRival {
  readonly id: HunterRivalId;
  /** As the dialogue prints it, in the games' own capitals. */
  readonly name: string;
  /** Their figure on the map - `characterDesigns.ts`, cut from FireRed/LeafGreen. */
  readonly design: CastCharacterDesignId;
  /** Who they are, for whoever writes their next line. Never printed. */
  readonly personality: string;
  /** `ordinary` for the five who take turns; `hard` for `GIOVANNI` alone (see the header). */
  readonly temperament: HunterTemperament;
  /** Whose their Pokémon are, as Oak says it on the wireless once the player has met them: 'Her best is Lv 9.' */
  readonly possessive: 'His' | 'Her';
  /**
   * The species id of the first stage of the Pokemon they lead with. It
   * evolves with the level it is fielded at, like the rest of the team
   * (`hunterSpeciesAt` in `hunter.ts`).
   */
  readonly signature: string;
  /**
   * The first stages that follow the signature, in order: a team of N is the
   * signature and the first N - 1 of these. Five, so a full party of six is
   * met one for one. Each is the person's own type, and the first is one
   * they field in FireRed or another Kanto game where there is one. All of
   * them can attack by Lv 8, and none needs a stone
   * `HUNTER_STONE_EVOLUTION_LEVELS` has no row for (`hunter.test.ts`).
   */
  readonly escorts: readonly string[];
  /** What they bring instead the first time they catch a save (`isFirstMeeting`); never past 0:00. */
  readonly firstMeeting?: HunterFirstMeeting;
  /**
   * Said as they catch you, before the fight: always two lines, like the beat
   * it replaced, and the first of them is about your loot. Nothing else a rival
   * says is said out loud until then - the arrival is a red glow at the screen's
   * edge and the chip naming them (`hunterWarning.ts`), never a box that stops
   * the player - so the catch is where they get to gloat (the captain,
   * 2026-10-29: "whatever you found, loser, it's mine").
   */
  readonly caught: readonly [string, string];
  /**
   * What they say instead when they catch you after the raid clock has hit
   * 0:00, when every hunter comes stronger (`RunManager.isEnraged`). Said in the
   * caught lines, a hunter beaten earlier in the raid came back with a team
   * twice the level and the same words, and nothing said why (the overnight
   * retest, 23 Nov 2026). About the clock, never "I'm back", because the
   * hunter who catches you then may be one you never met.
   */
  readonly lateCaught: readonly [string, string];
  /**
   * The one line they say instead when they catch you again in the same raid,
   * after you paid to get away: they pick up where they left off, with the
   * Pokemon you hurt (`run/hunterTeams.ts`). GIOVANNI said "I am not the
   * others" twice in two minutes, over a MEOWTH seven levels smaller than the
   * one before (a veteran, 22 Dec 2026).
   */
  readonly caughtAgain: readonly [string];
  /** Shouted after a player breaking away, in THE RAID ARENA's trailer. In a raid they say nothing: they are left standing with a "?" (`WorldScene.drawSearchMark`). */
  readonly getaway: string;
  /** What they say when their last Pokemon faints. */
  readonly defeat: string;
}

/**
 * One of the five who take turns. They also wait on the Raid Arena's far floor
 * for a bout for show; Giovanni does not, because he is nobody's sparring
 * partner.
 */
export interface OrdinaryHunterRival extends HunterRival {
  readonly id: OrdinaryRivalId;
  /** What they say on the far floor of the Raid Arena, where they wait for a bout for show (`base/arenaBouts.ts`). */
  readonly hall: {
    /** Before there has been a raid to talk about. */
    readonly first: string;
    /** About a raid that was lost. */
    readonly afterLoss: string;
    /** About a raid that got out. */
    readonly afterOut: string;
    /** What they ask, in their own words, before the box asks YES or NOT NOW. */
    readonly offer: string;
    /** To a NOT NOW. */
    readonly later: string;
    /** Their last Pokemon fainting, in a bout. */
    readonly beaten: string;
    /** Back on the floor, having won. */
    readonly gloat: string;
    /** Back on the floor, having lost. */
    readonly sulk: string;
  };
}

/** The five who take turns, one raid each (`rivalForRaid`). */
export type OrdinaryRivalId = 'blue' | 'lorelei' | 'bruno' | 'agatha' | 'lance';

/** Anybody who can hunt a patch: the five, and the one hard hunter. */
export type HunterRivalId = OrdinaryRivalId | 'giovanni';

/**
 * The five, in the order they come round. Lines stay short enough for one
 * dialogue box each, and each borrows the person's own voice from FireRed where
 * it can ("Smell ya later!", "frozen solid", "Hoo hah!", "that old duff", "Dragons are mythical").
 * Each catch opens on the pack in a sentence of its own: BLUE keeps the
 * captain's "whatever you found ... it's mine", and the other four, and
 * GIOVANNI, said it after him in turn ("Whatever you found out here is mine
 * now", "That loot you found? It's mine now!") until the AI-stank hunt of
 * 8 Dec 2026.
 */
export const HUNTER_RIVALS: readonly OrdinaryHunterRival[] = [
  {
    id: 'blue',
    name: 'BLUE',
    design: 'blue',
    personality: 'Your rival. Cocky, always one step ahead in his own head, never lets you forget it.',
    temperament: 'ordinary',
    possessive: 'His',
    signature: 'eevee',
    // FireRed's own: his Rattata at Cerulean (the only hunter with one now)
    // and his Pidgey from Route 22, then the other birds and the Normal types a
    // rival with no type of his own fields.
    escorts: ['rattata', 'pidgey', 'spearow', 'doduo', 'meowth'],
    caught: ['BLUE: "Whatever you found, loser, it\'s mine!"', 'BLUE: "Hand it over, or I take it the hard way!"'],
    lateCaught: ['BLUE: "Time\'s up, loser! Now you get my best team."', 'BLUE: "Should\'ve left when you had the chance!"'],
    caughtAgain: ['BLUE: "Where were we, loser? Oh, right. I was winning!"'],
    getaway: 'BLUE: "Run, then! I\'ll catch you before the clock does!"',
    defeat: 'What?! Just warming up... Smell ya later!',
    hall: {
      first: 'BLUE: "First raid coming up? You\'ll be seeing me, loser."',
      afterLoss: 'BLUE: "Heard you went down out there. Can\'t say I\'m surprised."',
      afterOut: 'BLUE: "So you got out. That\'s luck, and luck runs out."',
      offer: 'BLUE: "A bout, then? No stakes. Just you losing in front of people."',
      later: 'BLUE: "Scared? Smart. Smell ya later."',
      beaten: 'What?! I was only warming up, and they all saw it...',
      gloat: 'BLUE: "And that\'s with nothing riding on it. Smell ya later!"',
      sulk: 'BLUE: "That doesn\'t count. Wait till there\'s a clock on it."',
    },
  },
  {
    id: 'lorelei',
    name: 'LORELEI',
    design: 'lorelei',
    personality: 'The ice queen of the Elite Four. Cool, poised, amused; freezes you out with a smile.',
    temperament: 'ordinary',
    possessive: 'Her',
    signature: 'shellder',
    // The rest of her FireRed team's first stages - Slowpoke, Seel, Jynx and
    // Lapras - then the sea she keeps them in.
    escorts: ['slowpoke', 'seel', 'jynx', 'lapras', 'krabby'],
    // SHELLDER's armour and a SLOWPOKE behind it were 33 to 57 seconds of one
    // button (22 Dec 2026). JYNX, the league's own and hers, falls in half the
    // hits and asks something first: LOVELY KISS puts the partner to sleep, and
    // from there every answer in the menu is a real one. Wait it out and LICK
    // costs health, which is what the POTION is for; send PIDGEY and LICK, a
    // Ghost's move, cannot touch it. Measured over 1,400 fights a starter:
    // pressing FIGHT all through still wins every one, in 5.3, 3.6 and 5.8
    // turns for BULBASAUR, CHARMANDER and SQUIRTLE, from 6.6, 7.6 and 9.5. One
    // kiss, because a second would put PIDGEY to sleep as well; and no POUND,
    // because a Lv 2 PIDGEY lost to that more often than not.
    firstMeeting: { species: 'jynx', opens: ['lovely-kiss'], then: ['lick'] },
    caught: ['LORELEI: "A full pack. I\'ll take that."', 'LORELEI: "Your POKéMON will be at my mercy when they are frozen solid!"'],
    lateCaught: ['LORELEI: "Your time ran out. I\'ve brought my coldest now."', 'LORELEI: "You should have left before the frost set in."'],
    caughtAgain: ['LORELEI: "Leaving halfway through? How cold of you."'],
    getaway: 'LORELEI: "Run along, then. You\'ll only catch a chill."',
    defeat: 'You\'re better than I thought! ...Go on, then. Off you go.',
    hall: {
      first: 'LORELEI: "A new face. I\'ll be waiting out there, where it\'s cold."',
      afterLoss: 'LORELEI: "Lost the lot, I heard. The cold gets everyone in the end."',
      afterOut: 'LORELEI: "You got out. How refreshing. Don\'t let it go to your head."',
      offer: 'LORELEI: "A bout, here and now? Nothing at stake but a little frostbite."',
      later: 'LORELEI: "Suit yourself. I can wait. Ice is patient."',
      beaten: 'You\'re better than I thought! ...With everyone watching, too.',
      gloat: 'LORELEI: "Frozen solid. Do warm up before you try again."',
      sulk: 'LORELEI: "Hmph. Lucky. It won\'t thaw like that out there."',
    },
  },
  {
    id: 'bruno',
    name: 'BRUNO',
    design: 'bruno',
    personality: 'The fighter of the Elite Four. Loud, trains without rest, respects anyone who stands their ground.',
    temperament: 'ordinary',
    possessive: 'His',
    signature: 'mankey',
    // A Poliwag for the Poliwrath he'd make of it, the Geodude a man who
    // trains in caves picks up, then his FireRed Hitmonchan, Onix and
    // Hitmonlee. A Hitmonchan second was a wall (a Lv 10 Squirtle with a
    // Rattata won 45% on rung 4), and Rock seconds wall a team of Normal and
    // Flying birds (a Lv 25 Charmander's four, 1%; `measure.mts`).
    escorts: ['poliwag', 'geodude', 'hitmonchan', 'onix', 'hitmonlee'],
    // MANKEY and a POLIWAG were the same button five turns running. SANDSHREW
    // curls up twice before it scratches, so TACKLE and SCRATCH do about three
    // quarters of what they did and then three fifths; DEFENSE CURL is only
    // DEFENSE, and the partner's other move (EMBER, BUBBLE, LEECH SEED, and
    // VINE WHIP after it) goes straight through the ball. Measured over 240
    // fights a starter at Lv 7 to 9: the first move all through wins every one,
    // in 4.9, 3.7 and 4.9 turns for BULBASAUR, CHARMANDER and SQUIRTLE, from
    // 5.6, 4.8 and 5.6; the other move wins in 4.5, 1.6 and 1.5. At its lead's
    // own level it was a loss: a BULBASAUR of Lv 10 to 12 on its own pressing
    // TACKLE won 45% without a single curl.
    firstMeeting: { species: 'sandshrew', opens: ['defense-curl', 'defense-curl'], then: ['scratch'], most: 0.4 },
    caught: ['BRUNO: "Hoo hah! That loot is mine!"', 'BRUNO: "We will grind you down with our superior power!"'],
    lateCaught: ['BRUNO: "Time\'s up! Now I fight at full strength! Hoo hah!"', 'BRUNO: "You stayed out too long. Brace yourself!"'],
    caughtAgain: ['BRUNO: "Good legs! Round two! Hoo hah!"'],
    getaway: 'BRUNO: "Running is training too! I\'ll catch you next lap!"',
    // FireRed's "Why? How could I lose?", then the respect he has for anyone
    // who stands their ground: "My job is done" read oddly from a hunter who
    // just lost (fresh-player playtest, 2 Dec 2026).
    defeat: 'Why? How could I lose? ...You stood your ground. Go!',
    hall: {
      first: 'BRUNO: "A new challenger! I\'ll be out there. Train hard!"',
      afterLoss: 'BRUNO: "You went down out there. Get up. Train harder. Hoo hah!"',
      afterOut: 'BRUNO: "You got out! Good legs. Now build the arms."',
      offer: 'BRUNO: "Spar with me! No stakes, just sweat! Hoo hah!"',
      later: 'BRUNO: "Rest, then. A fighter knows when to rest."',
      beaten: 'Why? How could I lose? ...In front of the whole hall!',
      gloat: 'BRUNO: "Superior power! Back to training with you! Hoo hah!"',
      sulk: 'BRUNO: "Hah! You have real strength. I must train harder."',
    },
  },
  {
    id: 'agatha',
    name: 'AGATHA',
    design: 'agatha',
    personality: "The oldest of the Elite Four. Cackling, cranky, calls you child, and has a lifelong grudge against Oak.",
    temperament: 'ordinary',
    possessive: 'Her',
    signature: 'zubat',
    // Her FireRed Arbok's Ekans, then poison and ghosts: the Gastly late,
    // because a Ghost is no fight for a team whose Pokemon only Tackle.
    escorts: ['ekans', 'koffing', 'grimer', 'gastly', 'venonat'],
    // ZUBAT and an EKANS were six turns of the same button. Now one ZUBAT
    // drains a little and then uses CONFUSE RAY, which never misses, and from
    // there the partner hits itself every other time it is told to fight.
    // Calling a Pokemon back clears its head: PIDGEY goes out, and the partner
    // comes in again as good as new. One ray, because a second would catch
    // PIDGEY, and second and not first, because a muddle at the start of a
    // fight has time to run. BITE after it: with LEECH LIFE it heals while the
    // partner hits itself, and the unluckiest fights outlasted today's; ASTONISH
    // cannot touch PIDGEY, which is LORELEI's answer. Two fifths of the
    // partner's level, as BRUNO's is. Measured over 1,200 fights a starter at Lv
    // 7 to 9: the first move all through wins 99, 100 and 99 in a hundred for
    // BULBASAUR, CHARMANDER and SQUIRTLE, from 100, in 3.7, 2.3 and 3.7 turns
    // from 6.9, 5.4 and 6.9, with 50, 71 and 52% of the partner's health left;
    // calling it back leaves 73, 76 and 64%, and it never faints.
    firstMeeting: { species: 'zubat', opens: ['leech-life', 'confuse-ray'], then: ['bite'], most: 0.4 },
    caught: ['AGATHA: "Hehehe! Is that pack for me? How kind!"', 'AGATHA: "That old duff OAK sent you out here alone? Hah!"'],
    lateCaught: ['AGATHA: "Hehehe! Out of time, child. Now you meet my nasty ones."', 'AGATHA: "Should\'ve gone home when the clock said so!"'],
    caughtAgain: ['AGATHA: "There you are, child! I wasn\'t finished. Hehehe!"'],
    getaway: 'AGATHA: "Run, child, run! I\'m old, not slow. Hehehe!"',
    defeat: 'Oh, my! You\'re something special, child! ...Shoo, then.',
    hall: {
      first: 'AGATHA: "So you\'re OAK\'s new pet. I\'ll be out there, child."',
      afterLoss: 'AGATHA: "Lost everything, did you? Hehehe! Just like OAK used to."',
      afterOut: 'AGATHA: "You got out, child. That old duff must be pleased."',
      offer: 'AGATHA: "A bout with an old woman? No stakes. I\'ll still win."',
      later: 'AGATHA: "Scared of a granny? Hehehe! Off you go, then."',
      beaten: 'Oh, my! You\'re something special, child! ...Don\'t tell OAK.',
      gloat: 'AGATHA: "Hehehe! Tell that old duff who taught you a lesson."',
      sulk: 'AGATHA: "Hmph! I see what the old duff sees in you, child."',
    },
  },
  {
    id: 'lance',
    name: 'LANCE',
    design: 'lance',
    personality: 'The dragon tamer who leads the Elite Four. Proud, grand, sure dragons are better than anything you own.',
    temperament: 'ordinary',
    possessive: 'His',
    signature: 'ekans',
    // Dragons are rare, and neither of his can lead: a Dratini has only Wrap
    // and Leer below 15, and a Horsea's Bubble is a Charmander's lottery. So a
    // serpent leads, then the Horsea whose line ends in a dragon, the sea and
    // sky a Gyarados keeps, and last his FireRed Aerodactyl, which second took
    // a Lv 10 Charmander with a Pidgey to 3% (`measure.mts`).
    escorts: ['horsea', 'goldeen', 'spearow', 'tentacool', 'aerodactyl'],
    // EKANS and a HORSEA were eight turns of the same button, the longest of
    // the five. A DRATINI can lead after all with the one move every Pokemon
    // on his FireRed team knows: HYPER BEAM takes a third of the partner, and
    // the turn after it the DRATINI has to rest. That turn is a free one, for
    // the POTION nobody opens the bag for. DRATINI shrugs off FIRE, WATER and
    // GRASS, so BRUNO's answer is no use here. Half the partner's level: at
    // six tenths one button loses one in twenty. Measured over 1,200 fights
    // a starter at Lv 7 to 9: the first move all through wins 98, 99 and 99 in a
    // hundred for BULBASAUR, CHARMANDER and SQUIRTLE, from 100, 99 and 96, in
    // 3.1, 2.9 and 3.0 turns from 8.0, 6.8 and 8.1, with half the partner's
    // health left; with a POTION in the breath it ends at four fifths or more.
    firstMeeting: { species: 'dratini', opens: ['hyper-beam'], then: ['hyper-beam'], most: 0.5 },
    caught: ['LANCE: "Every dragon keeps a hoard. Yours will do."', 'LANCE: "Dragons are mythical POKéMON! Their powers are superior!"'],
    lateCaught: ['LANCE: "Your time is up. Now my dragons fight for real."', 'LANCE: "You lingered too long. That was your mistake."'],
    caughtAgain: ['LANCE: "You can\'t outrun a dragon. Let us finish this."'],
    getaway: 'LANCE: "Fly, then. A dragon always finds its prey."',
    defeat: 'That\'s it! I hate to admit it, but you\'re good. Go!',
    hall: {
      first: 'LANCE: "So you\'re the new one. I\'ll be out there, with my dragons."',
      afterLoss: 'LANCE: "You lost everything. Dragons never forget a weakness."',
      afterOut: 'LANCE: "You got out. Impressive, for someone without a dragon."',
      offer: 'LANCE: "A bout, for nothing? Come and meet a dragon."',
      later: 'LANCE: "Wise. Not everyone is ready to face a dragon."',
      beaten: 'That\'s it! I hate to admit it... and in front of everyone.',
      gloat: 'LANCE: "Dragons are superior. Come back when you know it."',
      sulk: 'LANCE: "I hate to admit it, but you are a fine trainer."',
    },
  },
];

/**
 * **The one hard hunter: GIOVANNI, from a save's sixth raid.**
 *
 * The captain, 2026-09-23: the hunters are easy, like Tarkov's AI raiders,
 * and "later down the line in single player mode I'll introduce one who's
 * harder to beat and keep everyone else easy". The raid critic of 26 Nov 2026
 * asked for a hunter worth fearing by raid five - early parties beat every
 * ordinary rung 96-100%, so a hunter coming for you was a free fight - and the
 * captain said yes (28 Nov 2026): Giovanni, from raid five, and the five stay
 * easy. So he is the one exception to "every hunter sits below the party", and
 * nothing about him is a reason to raise anybody else.
 *
 * What makes him hard is only his ladder (`HARD_HUNTER_TIERS` in
 * `hunter.ts`): his Pokemon stand at your own levels where everybody else's
 * stand below them. Everything else is the pack's - he keeps one patch
 * (`rivalsForGrounds`), notices, chases, snags and gives up like the others,
 * his escape is the same purchase, and losing to him is the same wipe. What
 * he gets that they do not is warning: the telly names him before the raid,
 * the final check says he is out there, and the chip calls him by name and
 * bearing from `HARD_HUNTER_WARN_STEPS` off, before he has seen you, in its
 * danger colour (`raidHud.ts`).
 *
 * Meowth leads, TEAM ROCKET's own cat and the Persian at his side (it
 * evolves at 28 like anybody's). It is Normal like Blue's Eevee, so it
 * answers no starter's type: a Ground lead would be a lottery Charmander
 * always lost and Bulbasaur always won. Not his FireRed ace Kangaskhan, which
 * at your own level won 30% of the early fights measured and none of a lone
 * Lv 8 Squirtle's (`measure.mts`): a wall, not a hunter worth fearing. Behind
 * it, his FireRed first stages, the Poison and Ground he is known for, with
 * the Rock last: a Rhyhorn second shut out every party with a bird in it
 * (0% for a Lv 10 Charmander with a Pidgey).
 *
 * Not in the hall (`OrdinaryHunterRival`), not in the rotation and not in a
 * raid with a friend, whose one shared hunter is drawn from the five. He is
 * Kanto's Viridian leader too, which the "no hunter shares a gym leader's
 * name" rule exists to stop; the vale has no Viridian gym, and
 * `hunters.test.ts` holds that no vale gym is ever led by him.
 */
export const GIOVANNI: HunterRival = {
  id: 'giovanni',
  name: 'GIOVANNI',
  design: 'giovanni',
  personality: 'The boss of TEAM ROCKET. Quiet, cold, all business; never raises his voice and never needs to.',
  temperament: 'hard',
  possessive: 'His',
  signature: 'meowth',
  // His FireRed teams' first stages, Rocket Hideout to Viridian Gym, Rock
  // last. The Nidoran take their stone at FireRed's own first Nidoking and
  // Nidoqueen (`HUNTER_STONE_EVOLUTION_LEVELS`).
  escorts: ['nidoran-m', 'nidoran-f', 'diglett', 'rhyhorn', 'onix'],
  caught: ['GIOVANNI: "Fwahahaha! TEAM ROCKET collects. Empty the pack."', 'GIOVANNI: "The others go easy on you. I am not the others."'],
  lateCaught: ['GIOVANNI: "Your time is up. Nobody leaves my vale after dark."', 'GIOVANNI: "You stayed too long. That was a business mistake."'],
  caughtAgain: ['GIOVANNI: "You ran. I walked. Here we are again."'],
  getaway: 'GIOVANNI: "Run, then. Every road out of here is mine."',
  defeat: 'WHAT! This cannot be! ...Go. TEAM ROCKET will remember you.',
};

/** Everybody who can hunt a patch: the five, then GIOVANNI. */
export const EVERY_HUNTER: readonly HunterRival[] = [...HUNTER_RIVALS, GIOVANNI];

/** The raid, counted from one, on which Giovanni first hunts a patch: the fifth that anybody hunts, the first being for a PIDGEY. */
export const HARD_HUNTER_FROM_RAID = 6;

/**
 * Whether the raid a save deploys next has Giovanni in it: every raid from the
 * sixth, counted in raids deployed as `rivalForRaid` counts them, so nothing
 * is stored and the telly and the final check can say so before it goes.
 */
export const hardHunterForRaid = (raidsDeployed: number): HunterRivalId | undefined =>
  Math.floor(raidsDeployed) + 1 >= HARD_HUNTER_FROM_RAID ? GIOVANNI.id : undefined;

/** A fresh save, and anything that does not know better, meets Blue. */
export const FIRST_HUNTER_RIVAL: OrdinaryRivalId = 'blue';

export function hunterRival(id: OrdinaryRivalId): OrdinaryHunterRival;
export function hunterRival(id: HunterRivalId): HunterRival;
export function hunterRival(id: HunterRivalId): HunterRival {
  return id === GIOVANNI.id ? GIOVANNI : (HUNTER_RIVALS.find((rival) => rival.id === id) ?? HUNTER_RIVALS[0]);
}

/** Which of them has this name, as a fight or a raid's log has it. */
export const hunterCalled = (name: string | undefined): HunterRivalId | undefined => [...HUNTER_RIVALS, GIOVANNI].find((rival) => rival.name === name)?.id;

/** Whether a hunter is the one who does not go easy (`GIOVANNI`). */
export const isHardHunter = (id: HunterRivalId): boolean => hunterRival(id).temperament === 'hard';

/**
 * What a hunter says as they catch you: past 0:00, their late lines
 * (`HunterRival.lateCaught`). BLUE, before then, says what he took off the rail
 * is waiting: he said "CHARMANDER beats that" as he took it and then fought
 * with an Eevee, which read as a promise broken (first-hour critic, 3 Dec 2026).
 * His starter leads only his best team, past 0:00 (`createHunterTrainer`), and
 * now he says so - the threat a player stays late against - as the number on
 * the clock over his head and what to do about it: "EEVEE's plenty. SQUIRTLE
 * comes at time's up!" was misread by all five players of the first-hour
 * usability test, and nobody after them knew whose time or what for (12, 15
 * and 22 Dec 2026).
 *
 * `bestTeam` is false past 0:00 on a new save's first raid alone, where the
 * late lines are cut to the one that promises no best team.
 */
export const caughtLines = (rival: HunterRival, enraged: boolean, rivalStarter?: string, again = false, bestTeam = enraged): readonly string[] =>
  again
    ? rival.caughtAgain
    : enraged
      ? bestTeam
        ? rival.lateCaught
        : rival.lateCaught.slice(1)
      : rivalStarter !== undefined && warnsOfAce(rival, enraged, rivalStarter)
        ? [rival.caught[0], `BLUE: "Stay past 0:00 and meet ${rivalStarter.toUpperCase()}!"`]
        : rival.caught;

/**
 * Whether this catch is BLUE saying his starter comes at 0:00. From
 * the catch on, the raid shows it with no words: the starter's face stands by
 * the clock (`scenes/raidHud.ts` `rivalAceView`), and at 0:00 it comes.
 */
export const warnsOfAce = (rival: HunterRival, enraged: boolean, rivalStarter?: string): boolean =>
  !enraged && rival.id === 'blue' && rivalStarter !== undefined;

/**
 * Who hunts the next raid: one each, in turn, counted in raids deployed.
 *
 * Per raid rather than per encounter, because the rival is somebody you are
 * told about before you go (the final check names them) and meet once inside;
 * a face that changed mid-raid would be a different hunter, not the same one
 * catching up. Derived from the raid count the save already keeps
 * (`raidProgress.raidRecord`), so nothing new is stored and a reload cannot
 * skip anybody. Nobody hunts the very first raid, which is for a PIDGEY
 * (`hub/pidgeyMission.ts`), so it is nobody's turn: Blue's is the second raid,
 * and the seventh again.
 */
export const rivalForRaid = (raidsDeployed: number): OrdinaryRivalId =>
  HUNTER_RIVALS[Math.max(0, Math.floor(raidsDeployed) - 1) % HUNTER_RIVALS.length].id;

/**
 * Whether this hunter has never caught the save (`raidProgress.huntersMet`),
 * when they may bring their `firstMeeting`. Asked of the catch and not of the
 * raid count: more than a raid in three is over before its hunter gets there,
 * and one who missed their first turn round still has theirs to come.
 */
export const isFirstMeeting = (rivalId: HunterRivalId, huntersMet: readonly string[] = []): boolean => !huntersMet.includes(rivalId);

/**
 * The four hunters after Blue were MISTY, LT. SURGE, KOGA and SABRINA until
 * 22 Nov 2026 (see the header), and a save written before then names them in
 * its bout record. Each is read as the hunter who took their turn, so a ladder
 * half climbed is still half climbed.
 */
const RENAMED_RIVALS: Readonly<Record<string, OrdinaryRivalId>> = {
  misty: 'lorelei',
  'lt-surge': 'bruno',
  koga: 'agatha',
  sabrina: 'lance',
};

/** A rival named in a save, under their name today, or undefined if it names nobody. */
export function storedRivalId(value: unknown): OrdinaryRivalId | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  return HUNTER_RIVALS.find((rival) => rival.id === value)?.id ?? RENAMED_RIVALS[value];
}
