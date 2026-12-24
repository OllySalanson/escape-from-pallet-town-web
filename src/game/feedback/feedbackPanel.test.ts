import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { allLines, commitBar, countLine, movesPhrase, outcomeMarkup, panelMarkup, voiceRow, type PanelView } from './feedbackPanel';
import { MAX_FEEDBACK_TEXT } from './feedbackNote';

const view: PanelView = {
  pictureUrl: 'blob:picture',
  includePicture: true,
  includeSave: true,
  hasSave: true,
  seeAll: false,
  details: [{ label: 'Map', value: 'Route <1>' }],
  actions: [{ at: 12.5, what: 'Pressed <b>Use</b> Potion' }],
  voice: { supported: true, recording: false, totalMs: 0, clips: 0, playing: false },
};

describe('the feedback panel', () => {
  it('will not take more than the limit, and counts toward it', () => {
    expect(panelMarkup(view)).toContain(`maxlength="${MAX_FEEDBACK_TEXT}"`);
    expect(countLine(1940)).toBe('1,940 / 2,000');
  });

  it('names its keys as keycaps along the foot, as every other screen does, until there is help to give', () => {
    const markup = panelMarkup(view);
    const foot = /<p class="px-help letter-help">(.*?)<\/p>/.exec(markup)?.[1] ?? '';
    expect(foot).toContain('<span data-help-text data-help-default=""></span><span class="px-keys" data-keys="TYPE or TALK · TAB to the buttons · ESC back">');
    expect([...foot.matchAll(/class="px-keycap">([^<]*)</g)].map((cap) => cap[1])).toEqual(['TAB', 'ESC']);
    const css = readFileSync(new URL('../../style.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.letter-help > \[data-help-text\]:not\(:empty\) ~ \.px-keys,\s*\.pixel-ui \.letter-help\.has-status > \.px-keys \{\s*display: none;/);
  });

  it('shows the picture, the save and everything else before anything is sent', () => {
    const markup = panelMarkup(view);
    expect(markup).toContain('src="blob:picture"');
    expect(markup).toContain('data-save aria-pressed="true"');
    expect(markup).toContain('data-see-all aria-expanded="false"');
    expect(markup).toContain('where you are, your last move.');
  });

  it('says plainly when there is no picture or no save, rather than offering one', () => {
    const markup = panelMarkup({ ...view, pictureUrl: null, hasSave: false });
    expect(markup).not.toContain('data-picture');
    expect(markup).not.toContain('data-save');
    expect(markup).toContain('None this time');
    expect(markup).toContain('No save yet');
  });

  it('writes what the game logged as text, never as markup', () => {
    const lines = allLines({ ...view, seeAll: true });
    expect(lines).toContain('Pressed &lt;b&gt;Use&lt;/b&gt; Potion');
    expect(lines).toContain('Route &lt;1&gt;');
    expect(lines).not.toContain('Never sent');
    expect(allLines(view)).toContain('hidden');
  });

  it('asks before scrapping words, with the cursor on the safe answer last', () => {
    const bar = commitBar('scrapping');
    expect(bar.indexOf('data-scrap')).toBeLessThan(bar.indexOf('data-keep'));
  });

  it('ends on the tag, whatever became of the message, because the tag is what a player quotes back', () => {
    for (const outcome of ['sent', 'queued', 'held', 'refused', 'check-failed', 'check-missing'] as const) {
      expect(outcomeMarkup(outcome, 'FB-7K2Q')).toContain('<span class="feedback-tag">FB-7K2Q</span>');
    }
    expect(outcomeMarkup('sent', 'FB-7K2Q')).toContain('Message extracted.');
  });

  it('offers TRY AGAIN beside the way back only when the bot check kept the message', () => {
    expect(outcomeMarkup('check-failed', 'FB-7K2Q')).toContain('data-retry-check');
    expect(outcomeMarkup('check-missing', 'FB-7K2Q')).toContain('data-retry-check');
    expect(outcomeMarkup('queued', 'FB-7K2Q')).not.toContain('data-retry-check');
    expect(outcomeMarkup('sent', 'FB-7K2Q')).not.toContain('data-retry-check');
  });

  it('says the check is being taken again while TRY AGAIN runs, never that it jammed', () => {
    for (const outcome of ['check-failed', 'check-missing'] as const) {
      const retrying = outcomeMarkup(outcome, 'FB-7K2Q', true);
      expect(retrying).not.toContain('Bot check jammed.');
      expect(retrying).not.toContain("Bot check won't load.");
      expect(retrying).toContain('Taking the check again.');
      // Still where the cursor was, but pressing it again does nothing.
      expect(retrying).toMatch(/data-retry-check aria-disabled="true"/);
      expect(retrying).toContain('<span class="feedback-tag">FB-7K2Q</span>');
    }
  });
});

describe('the voice row', () => {
  const idle = { supported: true, recording: false, totalMs: 0, clips: 0, playing: false };

  it('is one button that says TALK, then STOP while it records, then TALK MORE', () => {
    expect(voiceRow(idle)).toContain('<span>Talk</span></button>');
    const recording = voiceRow({ ...idle, recording: true, totalMs: 12_000 });
    expect(recording).toContain('<span>Stop</span></button>');
    expect(recording).toContain('On air');
    expect(recording).toContain('data-meter');
    expect(recording).toContain('>0:12<');
    const recorded = voiceRow({ ...idle, clips: 1, totalMs: 42_000 });
    expect(recorded).toContain('<span>Talk more</span></button>');
    expect(recorded).toContain('data-play');
    expect(recorded).toContain('data-delete-voice');
  });

  it('turns the time red with thirty seconds of tape left', () => {
    expect(voiceRow({ ...idle, recording: true, totalMs: 271_000 })).toContain('feedback-voice-time is-low');
    expect(voiceRow({ ...idle, recording: true, totalMs: 200_000 })).not.toContain('is-low');
  });

  it('says so, rather than offering a button that cannot work, in a browser that cannot record', () => {
    const row = voiceRow({ ...idle, supported: false });
    expect(row).toContain('aria-disabled="true"');
    expect(row).not.toContain('data-talk');
  });
});

it('says why there is no picture on a menu screen, rather than sending a black one', () => {
  const row = panelMarkup({ ...view, pictureUrl: null, pictureSkipped: true });
  expect(row).toContain('None on a menu screen');
  expect(row).not.toContain('data-picture');
});

it('counts the last moves in English', () => {
  expect(movesPhrase(0)).toBe('');
  expect(movesPhrase(1)).toBe(', your last move');
  expect(movesPhrase(30)).toBe(', your last 30 moves');
});

describe('the letter on its desk', () => {
  it('has whatever is not going lying to one side, and says how to put it back', () => {
    const markup = panelMarkup({ ...view, includePicture: false, includeSave: false });
    expect(markup).toContain('letter-snap is-left-out" data-picture aria-pressed="false"');
    expect(markup).toContain('letter-save is-left-out" data-save aria-pressed="false"');
    expect(markup).toContain('Press to clip it back on.');
  });

  it('puts TALK straight after the box, so one TAB from writing is the tape', () => {
    const buttons = [...panelMarkup(view).matchAll(/<(?:button|textarea)[^>]*?(data-[a-z-]+(?=[ >=])|id="feedback-text")/g)].map(([, name]) => name);
    expect(buttons.indexOf('data-talk')).toBe(buttons.indexOf('id="feedback-text"') + 1);
  });

  it('has PIDGEY on the desk until the letter is away, and holding it for as long as it is not', () => {
    expect(commitBar('writing')).toContain('letter-pidgey"');
    expect(commitBar('sending')).toContain('letter-pidgey is-holding');
    expect(outcomeMarkup('sent', 'FB-7K2Q')).not.toContain('letter-pidgey');
    expect(outcomeMarkup('sent', 'FB-7K2Q', true)).toContain('letter-pidgey is-holding');
    for (const outcome of ['queued', 'held', 'refused', 'check-failed', 'check-missing'] as const) {
      expect(outcomeMarkup(outcome, 'FB-7K2Q')).toContain('letter-pidgey is-holding');
    }
  });
});
