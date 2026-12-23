import { escapeAttribute } from '../ui/pixelUi';
import type { LoggedAction } from './actionLog';
import type { FeedbackDetail } from './feedbackContext';
import { MAX_FEEDBACK_TEXT } from './feedbackNote';
import { MAX_VOICE_MS, tapeIsLow, tapeTime } from './voiceTape';
import {
  KEEP_WRITING,
  MIC_MISSING_LINE,
  ON_AIR,
  STOP_TALKING,
  TALK,
  TALK_MORE,
  PANEL_ASK,
  PANEL_HINTS,
  PANEL_PAUSED,
  SCRAP_IT,
  SCRAP_QUESTION,
  TAG_NOTE,
  RETRYING_WORDS,
  TRY_THE_CHECK_AGAIN,
  canTryTheCheckAgain,
  outcomeWords,
  type FeedbackOutcome,
} from './feedbackWords';

/**
 * The feedback panel's markup, and nothing else: the scene owns what happens.
 *
 * It is a letter (23 Dec 2026): a desk down the right of the window, the shape
 * the owner's review tool has, with the paper on it, so the player writes beside
 * the thing they are writing about. What goes with the letter is lying there to
 * be seen and pushed aside - the picture clipped to it, the cartridge with their
 * save in - and the receipt lists every line of the rest before anything is
 * sent. A PIDGEY waits for it. The things are `letterArt.ts`'s, the pictures and
 * the flight `letterDesk.ts`'s.
 */
export interface PanelView {
  /** An object URL for the picture, or null when the game could not take one. */
  readonly pictureUrl: string | null;
  /** True when no picture was taken because a menu screen covered the game. */
  readonly pictureSkipped?: boolean;
  readonly includePicture: boolean;
  readonly includeSave: boolean;
  /** Whether there is a save at all; with none, its row says so and does nothing. */
  readonly hasSave: boolean;
  readonly seeAll: boolean;
  readonly details: readonly FeedbackDetail[];
  readonly actions: readonly LoggedAction[];
  readonly voice: VoiceView;
}

/** The voice row, as the panel draws it. */
export interface VoiceView {
  /** Whether this browser can record at all. */
  readonly supported: boolean;
  readonly recording: boolean;
  /** Every clip so far, plus the one being recorded. */
  readonly totalMs: number;
  readonly clips: number;
  readonly playing: boolean;
}

/** How many bars the level meter has. */
export const METER_BARS = 5;

export function countLine(length: number): string {
  return `${length.toLocaleString('en-GB')} / ${MAX_FEEDBACK_TEXT.toLocaleString('en-GB')}`;
}

/** One of the things painted for it (`letterDesk.ts` hands the page their pictures). */
const thing = (name: string): string => `<i class="letter-thing is-${name}" aria-hidden="true"></i>`;

export function panelMarkup(view: PanelView, touch = false): string {
  const paper = `<section class="letter-paper"><label class="letter-ask" for="feedback-text">${PANEL_ASK}</label>${pictureRow(view)}<textarea id="feedback-text" class="px-field feedback-text" maxlength="${MAX_FEEDBACK_TEXT}" spellcheck="true" autocomplete="off"></textarea><span class="letter-count" data-count>${countLine(0)}</span></section>`;
  return deskMarkup(
    `${paper}${voiceRow(view.voice)}<div class="letter-foot"><div class="letter-with">${saveRow(view)}${seeAllRow(view)}</div><div class="letter-post" data-commit>${commitBar('writing')}</div></div>${allLines(view)}`,
    touch,
    PANEL_HINTS,
  );
}

/** The desk, the way out of it, and the strip along the foot that says what the thing you are on does. */
function deskMarkup(on: string, touch: boolean, hints: string): string {
  return `<main class="kit-room letter-room${touch ? ' is-touch' : ''}"><div class="letter-desk"><p class="letter-paused">${PANEL_PAUSED}</p>${on}<p class="px-help letter-help"><span data-help-text data-help-default="${escapeAttribute(hints)}">${hints}</span></p></div><button type="button" class="kit-close" data-close aria-label="Close"></button></main>`;
}

/**
 * TALK and what it has recorded: a tape recorder. One button that starts and
 * stops (the owner's ruling: press once, not hold), the tape's time between its
 * reels, which go round while it runs, and once there is something on the tape,
 * PLAY and DELETE.
 */
export function voiceRow(voice: VoiceView): string {
  const recorder = (state: string, inside: string): string => `<div class="feedback-voice${state}" data-voice>${inside}</div>`;
  if (!voice.supported) {
    return recorder('', `<button type="button" class="kit-press is-quiet" aria-disabled="true" data-help="${MIC_MISSING_LINE}">${thing('talk')}<span>${TALK}</span></button><small>${MIC_MISSING_LINE}</small>`);
  }
  const reels = `<span class="letter-reels"><span class="feedback-voice-time${tapeIsLow(voice.totalMs) ? ' is-low' : ''}" data-voice-time>${tapeTime(voice.totalMs)}</span></span>`;
  const press = (attribute: string, picture: string, word: string, help: string, quiet = true): string =>
    `<button type="button" class="kit-press${quiet ? ' is-quiet' : ''}" ${attribute} data-help="${help}">${thing(picture)}<span>${word}</span></button>`;
  if (voice.recording) {
    const bars = Array.from({ length: METER_BARS }, () => '<i></i>').join('');
    return recorder(
      ' is-recording',
      `${reels}${press('data-talk', 'stop', STOP_TALKING, 'Stop the tape. Your words are kept.')}<span class="feedback-on-air"><span class="feedback-dot"></span>${ON_AIR}</span><span class="feedback-meter" data-meter aria-hidden="true">${bars}</span>`,
    );
  }
  if (voice.clips === 0) {
    return recorder('', `${reels}${press('data-talk', 'talk', TALK, `Say it instead. Press again to stop; up to ${tapeTime(MAX_VOICE_MS)} in all.`)}`);
  }
  return recorder(
    voice.playing ? ' is-playing' : '',
    `${reels}${press('data-talk', 'talk', TALK_MORE, 'Say some more, onto the end.')}${press('data-play', voice.playing ? 'stop' : 'play', voice.playing ? 'Stop' : 'Play', voice.playing ? 'Stop playing it back.' : 'Hear what you said.')}${press('data-delete-voice', 'bin', 'Delete', 'Wipe the tape.')}`,
  );
}

/** The game's own picture of this moment, clipped to the letter; or slid out from under the clip, on its face. */
export function pictureRow(view: Pick<PanelView, 'pictureUrl' | 'includePicture' | 'pictureSkipped'>): string {
  const none = (said: string, help: string): string =>
    `<button type="button" class="letter-snap is-none" aria-disabled="true" aria-label="Picture of this moment: ${said}" data-help="${help}"><small>${said}</small></button>`;
  if (view.pictureSkipped) {
    return none('None on a menu screen', 'A menu is over the game, so a picture would only show what is behind it.');
  }
  if (!view.pictureUrl) {
    return none('None this time', 'The game could not take a picture this time.');
  }
  return `<button type="button" class="letter-snap${view.includePicture ? '' : ' is-left-out'}" data-picture aria-pressed="${view.includePicture}" aria-label="Picture of this moment" data-help="${
    view.includePicture ? 'The game as it was when you pressed FEEDBACK. Press to leave it out.' : 'Left out. Press to clip it back on.'
  }"><img class="feedback-thumb" src="${escapeAttribute(view.pictureUrl)}" alt="" />${thing('clip')}</button>`;
}

export function saveRow(view: Pick<PanelView, 'includeSave' | 'hasSave'>): string {
  if (!view.hasSave) {
    return `<button type="button" class="letter-save is-none" aria-disabled="true" aria-label="No save yet" data-help="No save yet, so none goes.">${thing('cartridge')}</button>`;
  }
  return `<button type="button" class="letter-save${view.includeSave ? '' : ' is-left-out'}" data-save aria-pressed="${view.includeSave}" aria-label="Include my save" data-help="${
    view.includeSave ? 'Your save goes too, so the lab can load your exact game. Press to leave it out.' : 'Your save stays here. Press to send it too.'
  }">${thing('cartridge')}</button>`;
}

/** ", your last 3 moves", ", your last move", or nothing before anything has happened. */
export function movesPhrase(count: number): string {
  return count === 0 ? '' : count === 1 ? ', your last move' : `, your last ${count} moves`;
}

export function seeAllRow(view: Pick<PanelView, 'seeAll' | 'actions'>): string {
  const word = view.seeAll ? 'Hide it' : 'See it all';
  return `<button type="button" class="letter-receipt" data-see-all aria-expanded="${view.seeAll}" data-help="Game version, where you are${movesPhrase(view.actions.length)}. ${view.seeAll ? 'Press to put it away.' : 'Press to read every line.'}">${thing('receipt')}<span>${word}</span></button>`;
}

/** Every line that rides along, on the receipt SEE IT ALL runs out over the letter. */
export function allLines(view: Pick<PanelView, 'seeAll' | 'details' | 'actions'>): string {
  // Each line is a row the cursor can rest on, though none does anything: a
  // pane with nothing focusable in it cannot be scrolled with the arrow keys.
  const line = (label: string, value: string): string =>
    `<button type="button" class="px-row feedback-line" aria-disabled="true"><span class="px-wrap"><span class="feedback-label">${escapeHtml(label)}</span> ${escapeHtml(value)}</span></button>`;
  const details = view.details.map((detail) => line(detail.label, detail.value)).join('');
  const moves = view.actions.length
    ? view.actions.map((action) => line(`${action.at.toFixed(1)}s`, action.what)).join('')
    : line('', 'Nothing yet.');
  return `<div class="px-list feedback-all px-scroll" data-all ${view.seeAll ? '' : 'hidden'}><p class="px-subheading">Where you are</p>${details}<p class="px-subheading">Last moves</p>${moves}</div>`;
}

/** Whoever is waiting to take it, holding it once it is theirs. */
const pidgey = (holding = false): string => `<i class="letter-pidgey${holding ? ' is-holding' : ''}" data-pidgey aria-hidden="true"></i>`;

export function commitBar(phase: 'writing' | 'scrapping' | 'sending'): string {
  if (phase === 'scrapping') {
    return `<p class="letter-question">${SCRAP_QUESTION}</p><button type="button" class="kit-press is-undoing" data-scrap data-help="Throw it away.">${SCRAP_IT}</button><button type="button" class="kit-press" data-keep data-help="Back to your letter.">${KEEP_WRITING}</button>`;
  }
  return phase === 'sending'
    ? pidgey(true)
    : `${pidgey()}<button type="button" class="kit-press letter-send" data-send data-help="Off to Oak's Lab with it.">${thing('envelope')}<span>Send</span></button>`;
}

/** The desk once the letter is away (or kept): the line, the tag, and the way back. */
export function outcomeMarkup(outcome: FeedbackOutcome, tag: string, retrying = false, touch = false): string {
  const words = retrying ? RETRYING_WORDS : outcomeWords(outcome);
  const retry = !canTryTheCheckAgain(outcome)
    ? ''
    : retrying
      ? `<button type="button" class="kit-press" data-retry-check aria-disabled="true" data-help="The bot check is being taken again.">${TRY_THE_CHECK_AGAIN}</button>`
      : `<button type="button" class="kit-press" data-retry-check data-help="Take the bot check again and send what is waiting in your pack.">${TRY_THE_CHECK_AGAIN}</button>`;
  // Gone, there is nobody on the desk: they are on their way over the game with it.
  const waiting = outcome === 'sent' && !retrying ? '' : pidgey(true);
  return deskMarkup(
    `<section class="letter-paper feedback-outcome is-${outcome}"><h2 class="px-heading">${words.headline}</h2><p>${words.line}</p>${retry}<p class="feedback-tag-row"><span class="feedback-tag">${tag}</span><span>${TAG_NOTE}</span></p></section><div class="letter-foot"><div class="letter-post">${waiting}</div></div>`,
    touch,
    'ESC back',
  );
}

function escapeHtml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

/**
 * Where TAB goes from the box and from TALK beside it (`FeedbackScene.tabBesideTheBox`):
 * TAB from the box is TALK, Shift+TAB from TALK the box, and anything else is
 * left to the screen's own hop from window to window.
 */
export function feedbackTabStep(from: 'box' | 'talk' | 'elsewhere', shift: boolean): 'box' | 'talk' | null {
  if (from === 'box' && !shift) {
    return 'talk';
  }
  if (from === 'talk' && shift) {
    return 'box';
  }
  return null;
}
