import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadPlayerName } from '../console/playerName';
import { NAME_CHECK_AFTER_MS, NameAsking } from './nameAsking';
import type { NameCheck, NameClaim, NameService } from './nameService';

function asked(service: Partial<Record<'check' | 'claim', string>> | null) {
  const happened: string[] = [];
  const names: NameService | null = service && {
    check: (name) => {
      happened.push(`check ${name}`);
      return Promise.resolve((service.check ?? 'free') as NameCheck);
    },
    claim: (name) => {
      happened.push(`claim ${name}`);
      return service.claim === 'throws' ? Promise.reject(new Error('no answer')) : Promise.resolve((service.claim ?? 'claimed') as NameClaim);
    },
    keep: () => Promise.resolve('claimed'),
  };
  const asking = new NameAsking({
    service: names,
    heard: (typed, answer) => happened.push(`${typed} ${String(answer)}`),
    claiming: () => happened.push('claiming'),
    refused: (why) => happened.push(`refused ${why}`),
    named: (name) => happened.push(`named ${name}`),
  });
  return { asking, happened };
}

describe('asking for a name', () => {
  beforeEach(() => {
    const kept = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => kept.get(key) ?? null,
        setItem: (key: string, value: string) => kept.set(key, value),
        removeItem: (key: string) => kept.delete(key),
      },
    });
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('asks whose it is once typing stops, and only of the last thing typed', async () => {
    const { asking, happened } = asked({ check: 'taken' });
    asking.typed('A');
    await vi.advanceTimersByTimeAsync(NAME_CHECK_AFTER_MS - 1);
    asking.typed('AS');
    await vi.advanceTimersByTimeAsync(NAME_CHECK_AFTER_MS);
    expect(happened).toEqual(['AS asking', 'check AS', 'AS taken']);
  });

  it('keeps a name on this device once it is theirs, and not before', async () => {
    const { asking, happened } = asked({});
    asking.submit(' MISTY ');
    expect(loadPlayerName()).toBeNull();
    // A second press while it is being asked is not a second name.
    asking.submit('SAM');
    await vi.advanceTimersByTimeAsync(0);
    expect(happened).toEqual(['claiming', 'claim MISTY', 'named MISTY']);
    expect(loadPlayerName()).toBe('MISTY');
  });

  it.each([['taken'], ['refused'], ['offline']])('says %s and can be asked again', async (claim) => {
    const { asking, happened } = asked({ claim });
    asking.submit('ASH');
    await vi.advanceTimersByTimeAsync(0);
    asking.submit('ASH');
    await vi.advanceTimersByTimeAsync(0);
    expect(happened.filter((each) => each === `refused ${claim}`)).toHaveLength(2);
    expect(loadPlayerName()).toBeNull();
  });

  it('takes no answer as no answer', async () => {
    const { asking, happened } = asked({ claim: 'throws' });
    asking.submit('ASH');
    await vi.advanceTimersByTimeAsync(0);
    expect(happened.at(-1)).toBe('refused offline');
  });

  it('turns an empty line away without asking anybody', () => {
    const { asking, happened } = asked({});
    asking.submit('  ');
    expect(happened).toEqual(['refused empty']);
  });

  it('keeps a name the rules allow where there is nobody to ask', () => {
    const { asking, happened } = asked(null);
    asking.submit('MISTY');
    expect(happened).toEqual(['named MISTY']);
  });

  it('hears nothing once it is put away', async () => {
    const { asking, happened } = asked({});
    asking.typed('ASH');
    asking.stop();
    await vi.advanceTimersByTimeAsync(NAME_CHECK_AFTER_MS * 2);
    asking.submit('ASH');
    expect(happened).toEqual([]);
  });
});
