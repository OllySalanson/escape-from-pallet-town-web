import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStubAudioContext, type StubSource } from '../audioTestStub';
import { LOOK_AHEAD_S, MusicPlayer } from './MusicPlayer';
import { barSeconds, loopSeconds } from './score';
import { quietSamples, testTune } from './testTune.testkit';

const TICK_S = 0.2;

function band() {
  const stub = createStubAudioContext();
  const samples = quietSamples();
  const player = new MusicPlayer(stub.context, stub.context.destination, samples.make);
  /** The clock going on, with the player's own timer standing in for itself. */
  const wait = (seconds: number): void => {
    for (let gone = 0; gone < seconds - 1e-9; gone += TICK_S) {
      stub.advance(TICK_S);
      player.pump();
    }
  };
  /** What was heard: handed over, and not taken back before it was due. */
  const heard = (): StubSource[] => stub.sources.filter((source) => source.started && (source.stopAt === null || source.stopAt > source.startAt!));
  return { stub, samples, player, wait, heard, now: () => stub.context.currentTime };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the music player', () => {
  it('hands over only what is nearly due', async () => {
    const { player, stub } = band();
    await player.play(testTune());
    expect(stub.sources.length).toBeGreaterThan(0);
    expect(stub.sources.every((source) => source.startAt! <= LOOK_AHEAD_S)).toBe(true);
  });

  it('goes round for as long as it is asked to, a whole loop later each time and none of it missed', async () => {
    const { player, wait, heard } = band();
    const tune = testTune();
    const starts = await player.play(tune);
    wait(loopSeconds(tune) * 3);
    const times = (round: number): number[] =>
      heard()
        .map((source) => source.startAt! - starts!)
        .filter((at) => at >= round * loopSeconds(tune) - 0.001 && at < (round + 1) * loopSeconds(tune) - 0.001)
        .map((at) => at - round * loopSeconds(tune));
    expect(times(0).length).toBe(tune.notes.filter((note) => tune.parts[note.part].name !== 'bell').length);
    for (const round of [1, 2]) {
      expect(times(round)).toHaveLength(times(0).length);
      times(round).forEach((at, index) => expect(at).toBeCloseTo(times(0)[index], 6));
    }
  });

  it('goes round to after the opening flourish, not to the flourish', async () => {
    const { player, wait } = band();
    const tune = testTune('flourish', { loopFrom: 1 });
    await player.play(tune);
    wait(barSeconds(tune) * 4 + 1);
    expect(player.bar).toBe(2);
  });

  it('changes tune on the bar line of the one that is playing, and takes back what it had handed over past it', async () => {
    const { player, stub, wait } = band();
    const first = testTune('first');
    const from = (await player.play(first))!;
    // Half a second short of the second bar: its first notes have been handed over.
    wait(1.6);
    const old = [...stub.sources];
    const line = from + barSeconds(first);
    expect(old.some((source) => source.startAt! >= line - 0.02)).toBe(true);

    const at = await player.play(testTune('second'));

    expect(at).toBeCloseTo(line, 6);
    for (const source of old.filter((each) => each.startAt! >= line - 0.02)) {
      expect(source.stopAt).toBeLessThan(source.startAt!);
    }
    const fresh = stub.sources.slice(old.length);
    expect(fresh.length).toBeGreaterThan(0);
    expect(Math.min(...fresh.map((source) => source.startAt!))).toBeGreaterThanOrEqual(line);
  });

  it('cuts in at once where the moment cannot wait for the bar', async () => {
    const { player, wait, now } = band();
    await player.play(testTune('first'));
    wait(1);
    expect(await player.play(testTune('second'), { when: 'now' })).toBeLessThan(now() + 0.1);
  });

  it('spends nothing on a layer nobody can hear, and fades it in from nothing when it is let in', async () => {
    const { player, stub, wait } = band();
    const tune = testTune();
    await player.play(tune, { state: { bell: 0 } });
    wait(1);
    const before = stub.gains.length;
    player.setState({ bell: 1 });
    const bell = stub.gains[before];
    expect(bell.events[0]).toMatchObject({ kind: 'set', value: 0 });
    expect(bell.events.at(-1)).toMatchObject({ kind: 'target', value: 1 });
    const sounding = stub.sources.length;
    wait(barSeconds(tune));
    // The tune's two and the bell's two of the second bar, and what the horn has by then.
    expect(stub.sources.length - sounding).toBeGreaterThanOrEqual(4);
  });

  it('has a part up from the start when its first note comes late', async () => {
    // Made at its first note, it was made at nothing and nothing ever turned it up.
    const { player, stub, wait } = band();
    const tune = testTune();
    await player.play(tune);
    wait(barSeconds(tune) * 1.4);
    const before = stub.gains.length;
    wait(barSeconds(tune));
    const levels = stub.gains.slice(before).filter((gain) => gain.events[0]?.kind === 'set' && gain.events.length === 1);
    expect(levels.map((gain) => gain.events[0].value)).toContain(1);
  });

  it('carries on where it was after something else has played, or a raid would be its first bars after every fight', async () => {
    const { player, wait, now } = band();
    const raid = testTune('raid', { comesBack: 'where it was', chords: 'C | F | G | C | C | F | G | C', parts: [{ name: 'tune', on: 'flute', db: 0, line: 'c4:4 | d4:4 | e4:4 | f4:4 | g4:4 | a4:4 | b4:4 | c5:4' }] });
    await player.play(raid);
    wait(barSeconds(raid) * 5);
    await player.play(testTune('fight'));
    wait(4);
    const back = (await player.play(raid))!;
    wait(back - now() + 0.1);
    // Back to the top of the phrase it was in, bars five to eight.
    expect(player.bar).toBe(5);
  });

  it('comes in by another way each time where a tune has several', async () => {
    const { player, wait, now } = band();
    const fight = testTune('fight', { comesBack: 'another way in', waysIn: [0, 2] });
    const bars: (number | null)[] = [];
    for (let time = 0; time < 3; time += 1) {
      const at = (await player.play(fight))!;
      wait(at - now() + 0.1);
      bars.push(player.bar);
      player.stop();
      wait(1);
    }
    expect(bars).toEqual([1, 3, 1]);
  });

  it('leaves out what it is too late for, after the page was held up, rather than play it in a heap', async () => {
    const { player, stub } = band();
    await player.play(testTune());
    const before = stub.sources.length;
    stub.advance(3);
    player.pump();
    expect(stub.sources.slice(before).every((source) => source.startAt! >= 3 - 0.03)).toBe(true);
  });

  it('plays nothing that was given up on while its samples were being made', async () => {
    const { player, stub } = band();
    const asked = player.play(testTune());
    player.stop();
    expect(await asked).toBeNull();
    expect(stub.sources).toHaveLength(0);
    expect(player.playing).toBeNull();
  });

  it('makes a sample once, however many notes and tunes share it', async () => {
    const { player, samples } = band();
    await player.play(testTune('first'));
    await player.play(testTune('second'));
    expect(new Set(samples.made).size).toBe(samples.made.length);
  });
});
