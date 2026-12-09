import { errandForItem } from '../hub/errands';
import { describeGroup, describeLoss, waitingLine, type ExtractionReport, type ReportItem } from './extractionReport';
import { fireRedCaps } from '../ui/fireRedCaps';

/**
 * The three beats a lost raid opens on, before the result screen's accounting:
 * a raid lost in a fight opens on its party falling, and one lost to the clock
 * on the clock ringing out over a party still standing.
 *
 * A defeat is the only moment in the loop where the secure-slot decision is
 * finally paid, so the sequence is built to answer that decision rather than to
 * announce a death: who was standing when the party ran out, what was taken off
 * the body, and what the slot held anyway. Every word is here rather than in the
 * scene, so the tone is one file to re-read and one file to change, and so it is
 * testable without Phaser.
 *
 * Nothing in it advances by itself. The player is being shown what a raid cost,
 * and a screen that moves on while they are still reading takes that away at the
 * moment they most want to sit with it, so each beat holds until a key or a
 * click moves it on and each beat carries the prompt that says so. It stays as
 * skippable as it ever was - every key advances, from the first frame - because
 * skipping ahead and being pushed ahead are different things.
 *
 * Tone: the player is knocked out and stripped, not killed. That is what an
 * extraction raid does to you, it is what the rest of this game's wipe copy
 * already says ("You went down", "You blacked out"), and it is the reading that
 * survives a Pokemon game aimed at anyone. The darker version is a rewrite of
 * the strings below and nothing else.
 */

/** What the raid did with a figure standing on the field when it ended. */
/**
 * What became of a figure: taken for good, held by THE LOCKER or the partner's
 * place, or waiting where the raid fell for one raid (`run/lostHaul.ts`).
 */
export type DefeatFate = 'taken' | 'held' | 'waits';

export interface DefeatFigure {
  readonly kind: 'pokemon' | 'item';
  readonly label: string;
  /** Present for Pokemon, and how their sprite is found. */
  readonly dexId?: number;
  /** Set only for a shiny Pokemon, which is drawn in its shiny colours. */
  readonly shiny?: true;
  /**
   * Present for Pokemon. The level is what makes a line-up personal: it is the
   * difference between "a Charmander" and the one carried through six raids.
   */
  readonly level?: number;
  /** Present for items, which stack rather than stand alone. */
  readonly quantity?: number;
  /** Present for items, and how their icon is found. */
  readonly itemId?: string;
  readonly fate: DefeatFate;
  /** The Pokemon that was out when the party ran out, drawn front and centre. */
  readonly lastStand: boolean;
}

export type DefeatBeatId = 'fall' | 'clock' | 'taken' | 'held';

export interface DefeatBeat {
  readonly id: DefeatBeatId;
  /** Shouted in the battle font. Kept to a few words at chunky sizes. */
  readonly headline: string;
  /** The sentence under it, which is where the specifics live. */
  readonly detail: string;
  /**
   * How the player is told to move this beat on. Nothing here advances by
   * itself, so a beat without a prompt on screen would be a dead end.
   */
  readonly prompt: string;
}

export interface DefeatSequence {
  /** What lost the raid: a fight, whose line-up falls, or the clock, whose stands. */
  readonly cause: 'defeated' | 'timer';
  /** The party and the supplies at stake, in the order they are drawn. */
  readonly figures: readonly DefeatFigure[];
  readonly beats: readonly DefeatBeat[];
  /**
   * A held instant on the line-up still standing, before the first beat drops
   * it. Without it the party is already on the ground when the screen opens and
   * there is nothing to recognise as having fallen.
   *
   * It is the screen arriving rather than the screen proceeding: it carries no
   * words, and a key pressed inside it is swallowed - see `holdMs`.
   */
  readonly leadInMs: number;
  /**
   * How long a beat stands before a key can move it on, and before it says
   * PRESS SPACE. The player arrives here pressing SPACE: it is how they read
   * "Squirtle fainted!" off the battle screen a moment ago, and two ordinary
   * presses of that same rhythm used to carry them from the faint to the final
   * beat without having seen one. A beat that answers a press it was never
   * shown for is not waiting for the player, so each one holds for a breath
   * first, and the prompt appears when it has started listening - never before.
   */
  readonly holdMs: number;
  /**
   * The blinking glyph drawn after every prompt. It is the battle dialogue's own
   * continue indicator, kept separate from the words because only the glyph
   * blinks - a prompt that blinks out entirely is unreadable half the time.
   */
  readonly promptIndicator: string;
}

/**
 * The prompt under every beat, and the only way out of one.
 *
 * A defeat is where the secure-slot gamble is finally paid, so the screen waits
 * for the player rather than reading itself out at them; the price of waiting is
 * that it must say so, unmistakably, in the same words the rest of the game uses
 * for the same key. The battle dialogue's continue indicator is `SPACE \u25bc`, so
 * this is that indicator said out loud, with the same glyph blinking after it.
 *
 * The key is advertised rather than enforced: any key and any click advance,
 * because a player on their tenth defeat must never have to find the right one.
 */
const ADVANCE_PROMPT = 'PRESS SPACE';

/** The last beat says where it is going, because it leaves the sequence. */
const FINAL_PROMPT = 'PRESS SPACE FOR THE RESULT';

const PROMPT_INDICATOR = '\u25bc';

const LEAD_IN_MS = 260;

const BEAT_HOLD_MS = 650;

/** Past this many, the line-up stops reading as a line-up and starts as a list. */
const MAX_FIGURES = 8;

/**
 * Builds the sequence for a report, or null when the report is not a loss.
 *
 * A raid lost to the clock stands its party up too: what the raid kept is
 * the whole point of losing one, and a loss read off a ledger went unseen - a
 * player came home from one sure they still had the Pidgey and Magikarp it
 * took (Olly, 25 Nov 2026). An extraction is not a failure at all, and goes
 * straight to the accounting.
 */
export function buildDefeatSequence(report: ExtractionReport): DefeatSequence | null {
  const fallen = report.fallen ?? [];
  if (report.outcome !== 'WIPED' || fallen.length === 0) {
    return null;
  }

  const figures = buildFigures(report);
  const takenNames = describeLoss(report);
  // What the raid had found waits where it fell (`run/lostHaul.ts`), and is said apart from what is gone for good.
  const waits = waitingLine(report.waiting);
  const heldNames = describeGroup(report.secured);
  // The partner in the capitals the report's own sentences name a Pokémon in (`describeGroup`).
  const held = heldBeat(heldNames, report.partner && fireRedCaps(report.partner.name), report.secureFilledForYou === true);
  if (report.cause === 'timer') {
    return {
      cause: 'timer',
      figures,
      beats: [
        {
          id: 'clock',
          headline: 'THE CLOCK RAN OUT.',
          detail: 'Every exit shut with you still inside.',
          prompt: ADVANCE_PROMPT,
        },
        keptByTheRaid(takenNames, report.kitAtBase, waits),
        held,
      ],
      leadInMs: LEAD_IN_MS,
      holdMs: BEAT_HOLD_MS,
      promptIndicator: PROMPT_INDICATOR,
    };
  }
  if (report.cause !== 'defeated') {
    return null;
  }
  const standing = fallen.find((member) => member.lastStand) ?? fallen[fallen.length - 1];

  const beats: DefeatBeat[] = [
    {
      id: 'fall',
      headline: `${standing.name.toUpperCase()} FAINTED.`,
      // Where you fell is not said: it was "in the grass", read by someone lying
      // on the paving of a market square.
      detail:
        fallen.length === 1
          ? 'The only one you brought. You went down beside it.'
          // Not 'the last of 3 still standing', which over 'FAINTED.' read as
          // though it still stood (AI playtest, 22 Nov 2026).
          : `The last of your ${fallen.length} to fall. You went down beside it.`,
      prompt: ADVANCE_PROMPT,
    },
    report.lostTo === 'wild' ? lostToTheWild(takenNames, report.kitAtBase, waits) : strippedByTrainer(takenNames, report.kitAtBase, waits),
    held,
  ];

  return { cause: 'defeated', figures, beats, leadInMs: LEAD_IN_MS, holdMs: BEAT_HOLD_MS, promptIndicator: PROMPT_INDICATOR };
}

/** The clock ran out: nobody went through the bag, the raid simply kept what was not protected. */
function keptByTheRaid(takenNames: string | null, kitAtBase: string | undefined, waits: string | null = null): DefeatBeat {
  return {
    id: 'taken',
    headline: takenNames === null ? 'NOTHING WAS LOST.' : 'THE RAID KEPT THEM.',
    detail:
      takenNames === null
        ? waits ?? 'Everything you carried out was already protected.'
        : `${capitalise(takenNames)} stayed behind, gone for good.${waitsLine(waits)}${kitLine(kitAtBase)}`,
    prompt: ADVANCE_PROMPT,
  };
}

/**
 * What came home anyway: the secure slot, and the partner beside it. The
 * partner has a place of its own that no wipe can touch, so it is said whether
 * or not the container held anything - an empty container never means the
 * partner was lost. It is said as what happened, never as the rule: "CHARMANDER
 * is your partner, and a wipe never takes your partner." read the rule out
 * under a headline that had already said YOUR PARTNER CAME HOME, partner twice
 * in a sentence (the first-missions hunt, 9 Dec 2026).
 */
function heldBeat(heldNames: string | null, partnerName: string | undefined, filledForYou: boolean): DefeatBeat {
  if (heldNames === null) {
    return {
      id: 'held',
      headline: partnerName === undefined ? 'THE LOCKER WAS EMPTY.' : 'YOUR PARTNER CAME HOME.',
      detail:
        partnerName === undefined
          ? 'You jumped in with nothing in THE LOCKER, so nothing came back with you.'
          : 'THE LOCKER was empty.',
      prompt: FINAL_PROMPT,
    };
  }
  // The container filled itself and was never opened, so it was not the
  // player's call (playtest 43 B6); say what decided it instead, by the
  // name the hall gives it: 'the container' meant nothing to a newcomer (AI
  // playtest, 22 Nov 2026). Said as who chose: "THE LOCKER packed itself
  // before you jumped in." told a newcomer of a locker packing at a moment
  // they never saw, and never said it was a choice they could have made (the
  // first-missions hunt, 9 Dec 2026).
  const call = filledForYou
    ? 'THE LOCKER chose what to keep.'
    : 'That was the call you made before you jumped in.';
  // The partner last, apart from what THE LOCKER kept: it has a place of its own.
  return {
    id: 'held',
    headline: 'THE LOCKER HELD.',
    detail: `${capitalise(heldNames)} came home with you. ${call}${partnerName === undefined ? '' : ` ${partnerName} came home too.`}`,
    prompt: FINAL_PROMPT,
  };
}

/**
 * Said straight after "gone for good" when Oak's starter kit has put things
 * back at base (`ExtractionReport.kitAtBase`), so finding a Satchel and balls
 * at home is never the game contradicting itself.
 */
/**
 * What waits where the raid fell, said after what is gone for good
 * (`ExtractionReport.waiting`). The line-up stamps each one WAITS, so the
 * caption says it in four words rather than naming them again: named, the
 * beat ran to five lines and out of the frame on a phone held upright.
 */
const waitsLine = (waits: string | null): string => (waits === null ? '' : ' What you found waits where you fell, for one raid.');

const kitLine = (kitAtBase: string | undefined): string =>
  kitAtBase === undefined ? '' : ` Oak's starter kit puts ${kitAtBase} back at base.`;

/**
 * The caption with every name kept on one line: the words of a capitalised
 * name ("2 Poké Balls", "your Raid Pack", "THE LOCKER") are joined by no-break
 * spaces, so the balanced wrap breaks between things and never inside one.
 * "They took Pidgey, 2 Potions, 2 Poké / Balls" read as a Poké and some Balls
 * (the first-missions hunt, 6 Dec 2026). Only what is drawn is changed: the
 * report's words, and every line a test pins, stay plain.
 */
export function keepNamesWhole(line: string): string {
  return line.replace(/(?<=(?:^|\s)[\dA-ZÀ-Þ₽][^\s,.]*) (?=[\dA-ZÀ-Þ])/gu, '\u00a0');
}

/** A trainer won, so somebody was there to go through the bag. */
function strippedByTrainer(takenNames: string | null, kitAtBase: string | undefined, waits: string | null = null): DefeatBeat {
  return {
    id: 'taken',
    headline: takenNames === null ? 'NOTHING LEFT TO TAKE.' : 'THEY STRIPPED YOU.',
    detail:
      takenNames === null
        ? waits ?? 'Everything you carried out was already protected. They went through your bag for nothing.'
        // A sentence with a verb: "Charmander and 2 Potions lifted off you and
        // gone for good" had none (the first-missions hunt, 6 Dec 2026).
        : `They took ${takenNames} for good.${waitsLine(waits)}${kitLine(kitAtBase)}`,
    prompt: ADVANCE_PROMPT,
  };
}

/**
 * A wild Pokemon won, and a Rattata goes through nobody's bag (playtest 43
 * B6): the pack is simply lost with the raid, so nobody is blamed for it.
 */
function lostToTheWild(takenNames: string | null, kitAtBase: string | undefined, waits: string | null = null): DefeatBeat {
  return {
    id: 'taken',
    headline: takenNames === null ? 'NOTHING WAS LOST.' : 'YOUR PACK IS LOST.',
    detail:
      takenNames === null
        ? waits ?? 'Everything you carried out was already protected.'
        : `${capitalise(takenNames)} went down with you, gone for good.${waitsLine(waits)}${kitLine(kitAtBase)}`,
    prompt: ADVANCE_PROMPT,
  };
}

/**
 * The cast on the ground: the party as deployed, then the supplies at stake.
 *
 * Pokemon come first and are never dropped, because the party is the personal
 * half of the moment; a bag deep enough to overflow the line-up loses its tail
 * to the ledger below, which lists every last Potion anyway.
 */
function buildFigures(report: ExtractionReport): DefeatFigure[] {
  const pokemon: DefeatFigure[] = (report.fallen ?? []).map((member) => ({
    kind: 'pokemon',
    label: member.name,
    dexId: member.dexId,
    ...(member.shiny ? { shiny: true as const } : {}),
    level: member.level,
    fate: member.secured ? 'held' : member.waits ? 'waits' : 'taken',
    lastStand: member.lastStand,
  }));
  // The pack and the gear a lost Pokemon was holding go down with the raid
  // whatever the secure slot held, so they stand in the line-up as taken.
  const lostPack: ReportItem[] =
    report.pack?.fate === 'lost' ? [{ itemId: report.pack.itemId, label: report.pack.name, quantity: 1 }] : [];
  const lostGear: ReportItem[] = report.gear
    .filter((piece) => piece.fate === 'lost')
    .map((piece) => ({ itemId: piece.itemId, label: piece.label, quantity: 1 }));
  // A spare of the pack that went down, kept in the secure container, is
  // called a spare: two tiles both reading RAID PACK, one HELD and one TAKEN,
  // read as the screen contradicting its own sentence (AI playtest, 22 Nov 2026).
  const spare = (item: ReportItem): ReportItem =>
    lostPack.some((pack) => pack.itemId === item.itemId) ? { ...item, label: `Spare ${item.label}` } : item;
  const items: DefeatFigure[] = [
    ...[...lostPack, ...lostGear].map((item) => toItemFigure(item, 'taken')),
    ...report.ledger.items.map((item) => toItemFigure(item, 'taken')),
    ...(report.waiting?.items ?? []).map((item) => toItemFigure(item, 'waits')),
    ...report.secured.items.map((item) => toItemFigure(spare(item), 'held')),
  ];
  const room = Math.max(pokemon.length, MAX_FIGURES) - pokemon.length;
  if (items.length <= room) {
    return [...pokemon, ...items];
  }
  // Too many to stand in a line: somebody's errand stands first, then what is
  // taken, and the last place says how many more there are, rather than a Lamp
  // oil the sentence underneath names simply never standing up (AI playtest,
  // 22 Nov 2026). A mission's BOLTHOLE KEY, lost to the clock, was folded into
  // MORE x2 WAITS behind five cards of Potions and Balls, the one thing the raid
  // went down for never named on the screen (missions first-hour playtest, 6 Dec 2026).
  const errandsFirst = [...items.filter(isErrandThing), ...items.filter((figure) => !isErrandThing(figure))];
  const shown = errandsFirst.slice(0, Math.max(0, room - 1));
  const rest = errandsFirst.slice(shown.length);
  const more: DefeatFigure = {
    kind: 'item',
    label: 'More',
    quantity: rest.length,
    fate: rest.some((figure) => figure.fate === 'taken') ? 'taken' : rest.some((figure) => figure.fate === 'waits') ? 'waits' : 'held',
    lastStand: false,
  };
  return [...pokemon, ...shown, ...(room > 0 ? [more] : [])];
}

/** Whether a figure is the thing somebody at base sent the raid for (`hub/errands.ts`). */
const isErrandThing = (figure: DefeatFigure): boolean => figure.itemId !== undefined && errandForItem(figure.itemId) !== undefined;

function toItemFigure(item: ReportItem, fate: DefeatFate): DefeatFigure {
  return {
    kind: 'item',
    label: item.label,
    quantity: item.quantity,
    itemId: item.itemId,
    fate,
    lastStand: false,
  };
}

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Decides whether a press moves the sequence on. Phaser-free, so the rule that
 * a carried-over press skips nothing is a test rather than a playtest.
 *
 * Two kinds of press are not the player answering the beat in front of them: a
 * key still held down from the battle, which the browser repeats, and a press
 * that lands before the beat has stood for `holdMs`.
 */
export interface BeatGate {
  /** Call when a beat lands. */
  beatEntered(nowMs: number): void;
  /** True once the beat on screen is listening, which is when its prompt shows. */
  isListening(nowMs: number): boolean;
  accepts(press: { readonly nowMs: number; readonly repeat: boolean }): boolean;
}

export function createBeatGate(holdMs: number): BeatGate {
  let listeningFrom = Number.POSITIVE_INFINITY;
  const isListening = (nowMs: number): boolean => nowMs >= listeningFrom;
  return {
    beatEntered(nowMs) {
      listeningFrom = nowMs + holdMs;
    },
    isListening,
    accepts: ({ nowMs, repeat }) => !repeat && isListening(nowMs),
  };
}
