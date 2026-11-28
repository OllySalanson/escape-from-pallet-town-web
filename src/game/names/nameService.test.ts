import { describe, expect, it, vi } from 'vitest';
import { LOCAL_TAKEN_KEY } from '../harbour/harbour';
import { localNameService, nameService } from './nameService';

describe('names, one each', () => {
  it('asks nothing in a test that did not ask for a harbour', () => {
    expect(nameService()).toBeNull();
  });

  it("holds the local stand-in to the console's own rules", async () => {
    const names = localNameService();
    expect(await names.check('ASH')).toBe('free');
    expect(await names.check('ash')).toBe('free');
    expect(await names.check('')).toBe('invalid');
    expect(await names.check('ARSE')).toBe('unkind');
    expect(await names.claim('ASH')).toBe('claimed');
    expect(await names.claim('ARSE')).toBe('refused');
    expect(await names.keep('ASH')).toBe('claimed');
  });

  it("tells the local stand-in's test which names are somebody else's, on the way in as on the name screen", async () => {
    const tab = new Map([[LOCAL_TAKEN_KEY, 'MATE, OAK']]);
    vi.stubGlobal('window', { sessionStorage: { getItem: (key: string) => tab.get(key) ?? null } });
    try {
      const names = localNameService();
      expect(await names.check('MATE')).toBe('taken');
      expect(await names.keep('MATE')).toBe('taken');
      expect(await names.claim('OAK')).toBe('taken');
      expect(await names.keep('MATE2')).toBe('claimed');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
