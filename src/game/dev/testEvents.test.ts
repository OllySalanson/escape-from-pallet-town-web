import { describe, expect, it } from 'vitest';
import { runProgress } from './runProgress';
import type { SceneDescription } from './testDescribe';
import { EventWatcher, TestEventLog, type EventProbe } from './testEvents';
import { MISTY_BOSS_ID } from '../world/valeQuarters';

const probe = (scenes: Record<string, SceneDescription>): EventProbe => ({
  scenes: Object.keys(scenes),
  describe: (key) => scenes[key],
});

const kinds = (log: TestEventLog) => log.since().map((event) => event.kind);

describe('TestEventLog', () => {
  it('numbers every event, keeps the newest and answers what came after a number', () => {
    const log = new TestEventLog(3, () => 1000);
    for (let i = 0; i < 5; i += 1) {
      log.record('talked', { text: `line ${i}` });
    }
    expect(log.last).toBe(5);
    expect(log.since().map((event) => event.n)).toEqual([3, 4, 5]);
    expect(log.since(4).map((event) => event.text)).toEqual(['line 4']);
    expect(log.since(4)[0]).toMatchObject({ kind: 'talked', at: 1000, frame: 0 });
  });
});

describe('EventWatcher', () => {
  it('writes down scenes starting and stopping and the player moving between places, not tiles', () => {
    const log = new TestEventLog();
    const watcher = new EventWatcher(log);
    watcher.observe(probe({ base: { place: 'KEEPERS ROW', tile: { x: 1, y: 1 } } }));
    watcher.observe(probe({ base: { place: 'KEEPERS ROW', tile: { x: 2, y: 1 } } }));
    watcher.observe(probe({ base: { place: 'THE PROMENADE', tile: { x: 3, y: 1 } } }));
    watcher.observe(probe({ world: { map: 'greystone-vale', place: 'MILLBROOK' } }));
    expect(kinds(log)).toEqual(['scene', 'moved', 'moved', 'scene', 'scene', 'moved']);
    expect(log.since().filter((event) => event.kind === 'moved').map((event) => event.place)).toEqual([
      'base / KEEPERS ROW',
      'base / THE PROMENADE',
      'world / greystone-vale / MILLBROOK',
    ]);
  });

  it('writes a line down once, when it has finished typing', () => {
    const log = new TestEventLog();
    const watcher = new EventWatcher(log);
    const say = (text: string, complete: boolean) => watcher.observe(probe({ world: { dialogue: { text, complete } } }));
    say('Hel', false);
    say('Hello there.', true);
    say('Hello there.', true);
    say('Bye.', true);
    watcher.observe(probe({ world: { dialogue: null } }));
    say('Bye.', true);
    watcher.observe(probe({ battle: { message: { text: 'A wild PIDGEY appeared!', complete: true } } }));
    expect(log.since().filter((event) => event.kind === 'talked').map((event) => event.text)).toEqual([
      'Hello there.',
      'Bye.',
      'Bye.',
      'A wild PIDGEY appeared!',
    ]);
  });

  it('writes down a find said in the corner once each, two alike as two, and a new raid counting again', () => {
    const log = new TestEventLog();
    const watcher = new EventWatcher(log);
    const world = (found: { words: string; n: number } | null) => probe({ world: { map: 'greystone-vale', place: 'MILLBROOK', found } });
    watcher.observe(world(null));
    watcher.observe(world({ words: '+ POTION', n: 1 }));
    watcher.observe(world({ words: '+ POTION', n: 1 }));
    watcher.observe(world({ words: '+ POTION', n: 2 }));
    // The next raid's scene starts again from nothing.
    watcher.observe(world(null));
    watcher.observe(world({ words: '+ ₽40', n: 1 }));
    expect(log.since().filter((event) => event.kind === 'found').map((event) => event.text)).toEqual(['+ POTION', '+ POTION', '+ ₽40']);
  });

  it('writes down the answer a prompt was confirmed with, and a menu press', () => {
    const log = new TestEventLog();
    const watcher = new EventWatcher(log);
    const asked = { question: 'Take it?', options: ['YES', 'NOT NOW'] };
    watcher.observe(probe({ base: { choice: { ...asked, selected: 0 }, answered: null } }));
    watcher.observe(probe({ base: { choice: { ...asked, selected: 1 }, answered: null } }));
    watcher.observe(probe({ base: { choice: null, answered: { n: 1, label: 'NOT NOW', options: asked.options } } }));
    watcher.pressed('JUMP IN', 'THE RIM');
    expect(log.since().filter((event) => event.kind === 'talked').map((event) => event.asks)).toEqual([['YES', 'NOT NOW']]);
    const chose = log.since().filter((event) => event.kind === 'chose');
    expect(chose.map((event) => [event.label, event.by])).toEqual([
      ['NOT NOW', 'prompt'],
      ['JUMP IN', 'menu'],
    ]);
  });

  it('writes down the answer a tap gave, not the one the cursor stood on the frame before (the phone hunt, 9 Dec 2026)', () => {
    // Oak asks whether to have the Pokédex; the cursor rests on YES, and a tap on
    // NOT NOW moves it and confirms in one frame, so no frame shows it on NOT NOW.
    const log = new TestEventLog();
    const watcher = new EventWatcher(log);
    const options = ['YES', 'NOT NOW'];
    watcher.observe(probe({ base: { choice: { question: 'Want the POKéDEX?', options, selected: 0 }, answered: null } }));
    watcher.observe(probe({ base: { choice: null, answered: { n: 1, label: 'NOT NOW', options } } }));
    // The answer stays in the scene's describe until the next one; it is written down once.
    watcher.observe(probe({ base: { choice: null, answered: { n: 1, label: 'NOT NOW', options } } }));
    // A scene stopped and started again keeps its count, and is not news.
    watcher.observe(probe({}));
    watcher.observe(probe({ base: { choice: null, answered: { n: 1, label: 'NOT NOW', options } } }));
    const chose = log.since().filter((event) => event.kind === 'chose');
    expect(chose.map((event) => event.label)).toEqual(['NOT NOW']);
  });

  it('says a question went unanswered when it closed with nothing confirmed, as BACK closes one', () => {
    const log = new TestEventLog();
    const watcher = new EventWatcher(log);
    watcher.observe(probe({ base: { choice: { question: 'Let them in?', options: ['YES', 'NO'], selected: 0 }, answered: null } }));
    watcher.observe(probe({ base: { choice: null, answered: null } }));
    const chose = log.since().filter((event) => event.kind === 'chose');
    expect(chose).toHaveLength(1);
    expect(chose[0]).toMatchObject({ label: null, unanswered: true, options: ['YES', 'NO'] });
  });

  it('writes down a fight starting and how it ended, and a raid ending', () => {
    const log = new TestEventLog();
    const watcher = new EventWatcher(log);
    watcher.observe(probe({ world: {} }));
    watcher.observe(probe({ world: {}, battle: { foe: { name: 'PIDGEY' }, trainer: null, outcome: 'active' } }));
    watcher.observe(probe({ world: {}, battle: { foe: { name: 'PIDGEY' }, trainer: null, outcome: 'victory' } }));
    watcher.observe(probe({ world: {} }));
    watcher.observe(probe({ extraction: { outcome: 'ESCAPED', exit: 'Out by Goat Track' } }));
    watcher.observe(probe({ extraction: { outcome: 'ESCAPED', exit: 'Out by Goat Track' } }));
    watcher.observe(probe({ base: {} }));
    watcher.observe(probe({ extraction: { outcome: 'WIPED' } }));
    const story = log.since().filter((event) => event.kind !== 'scene' && event.kind !== 'moved');
    expect(story.map((event) => event.kind)).toEqual(['battle-start', 'battle-end', 'extracted', 'wiped']);
    expect(story[0].foe).toBe('PIDGEY');
    expect(story[1].outcome).toBe('victory');
    expect(story[2].exit).toBe('Out by Goat Track');
  });

  it('writes down a milestone the first time the save reaches it, and not the ones it started with', () => {
    const log = new TestEventLog();
    const watcher = new EventWatcher(log);
    watcher.progress(runProgress({ firstContractExtracted: true }));
    watcher.progress(runProgress({ firstContractExtracted: true }));
    watcher.progress(runProgress({ firstContractExtracted: true, defeatedBosses: [MISTY_BOSS_ID] }));
    watcher.progress(null);
    const milestones = log.since().filter((event) => event.kind === 'milestone');
    expect(milestones.map((event) => event.milestone)).toEqual(['misty']);
    expect(milestones[0]).toMatchObject({ label: 'Misty beaten', finished: false });
  });
});
