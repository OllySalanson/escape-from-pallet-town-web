import { describe, expect, it } from 'vitest';
import { SAVE_KEY, SaveManager, type StorageLike } from '../save/SaveManager';
import newcomer from '../save/realSave.newcomer.fixture.json';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { ESCORT_RUN_MS } from './oakEscort';
import { ARENA_TALE, TALE_BREATH_MS, TALE_FITS, TALE_LINE_MOST, WalkingTale, taleLineMs, taleToldFrom } from './arenaTale';

class MemoryStorage implements StorageLike {
  private readonly values = new Map<string, string>();

  public getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  public removeItem(key: string): void {
    this.values.delete(key);
  }
}

/** Plays a walk of `steps` tiles at the walk's own pace, frame by frame, and gives back every line begun on it. */
function walk(tale: WalkingTale, steps: number, frameMs = 16): string[] {
  const begun: string[] = [];
  const walkMs = steps * STEP_DURATION_MS;
  for (let ms = 0; ms < walkMs; ms += frameMs) {
    if (tale.frame(frameMs, walkMs - ms)) {
      begun.push(tale.line!);
    }
  }
  tale.end();
  return begun;
}

/**
 * The captain, 12 Dec 2026: "along the way, he can explain a bit of the
 * backstory of why the Raid Arena is there and why you need to go in, and what
 * you can do in the raid arena. And you can just say it as you're walking
 * along". The brief: a short line at a time while walking, spread across
 * the first missions' walks, no walk a wall of words, never a line again.
 */
describe("Oak's tale of THE RAID ARENA", () => {
  it('is short lines, each read in one look over his head, and none said twice', () => {
    for (const line of ARENA_TALE) {
      expect(line.length).toBeLessThanOrEqual(TALE_LINE_MOST);
      expect(line).not.toMatch(/[—–]/);
    }
    expect(new Set(ARENA_TALE).size).toBe(ARENA_TALE.length);
  });

  it('says why the arena is there, why you go in, and what is there for you', () => {
    const tale = ARENA_TALE.join(' ');
    expect(tale).toMatch(/pit/);
    expect(tale).toMatch(/THE RAID ARENA/);
    expect(tale).toMatch(/GREYSTONE VALE/);
    expect(tale).toMatch(/lift the cloud/);
    expect(tale).toMatch(/Jump in/);
    expect(tale).toMatch(/telescopes/);
  });

  it('begins nothing until he has set off, and then a line at a time with a breath between', () => {
    const tale = new WalkingTale(0);
    expect(tale.frame(TALE_BREATH_MS - 1, 60_000)).toBe(false);
    expect(tale.line).toBeNull();
    expect(tale.frame(1, 60_000)).toBe(true);
    expect(tale.line).toBe(ARENA_TALE[0]);
    expect(tale.told).toBe(1);
    // Up for its time, then a breath with nothing up, then the next.
    expect(tale.frame(taleLineMs(ARENA_TALE[0]) - 1, 60_000)).toBe(false);
    expect(tale.line).toBe(ARENA_TALE[0]);
    expect(tale.frame(1, 60_000)).toBe(false);
    expect(tale.line).toBeNull();
    expect(tale.frame(TALE_BREATH_MS, 60_000)).toBe(true);
    expect(tale.line).toBe(ARENA_TALE[1]);
  });

  it('on a run begins as they set off, so the longer runs still have time for a line', () => {
    const tale = new WalkingTale(0, true);
    expect(tale.frame(0, 60_000)).toBe(true);
    expect(tale.line).toBe(ARENA_TALE[0]);
    // The street from JOY's door to the POLICEMAN's cloud, 25 tiles at a run: time for one of them, and one only.
    const run = (line: number): number => {
      const teller = new WalkingTale(line, true);
      let begun = 0;
      for (let leftMs = 25 * ESCORT_RUN_MS; leftMs > 0; leftMs -= 16) {
        begun += teller.frame(16, leftMs) ? 1 : 0;
      }
      return begun;
    };
    expect(ARENA_TALE.some((_line, index) => run(index) === 1)).toBe(true);
    expect(ARENA_TALE.every((_line, index) => run(index) <= 1)).toBe(true);
  });

  it('begins a line only while the walk has time enough left to read it, and a short walk says nothing', () => {
    const line = ARENA_TALE[0];
    const tale = new WalkingTale(0);
    expect(tale.frame(TALE_BREATH_MS, taleLineMs(line) * TALE_FITS - 1)).toBe(false);
    expect(tale.line).toBeNull();
    expect(tale.told).toBe(0);
    expect(walk(new WalkingTale(0), 3)).toEqual([]);
  });

  it('is told across walks, where the last one stopped, and never again once heard', () => {
    let told = 0;
    const heard: string[] = [];
    // Walks of a few seconds each, as the harbour's are: none is a wall of words.
    for (let walks = 0; walks < 40 && told < ARENA_TALE.length; walks += 1) {
      const tale = new WalkingTale(told);
      const said = walk(tale, 25);
      expect(said.length).toBeLessThanOrEqual(2);
      heard.push(...said);
      told = tale.told;
    }
    expect(heard).toEqual(ARENA_TALE);
    expect(walk(new WalkingTale(told), 200)).toEqual([]);
  });

  it('puts the next line up at once on OK, if the walk can hold it', () => {
    const tale = new WalkingTale(0);
    tale.frame(TALE_BREATH_MS, 60_000);
    expect(tale.skip(60_000)).toBe(true);
    expect(tale.line).toBe(ARENA_TALE[1]);
    expect(tale.skip(0)).toBe(false);
    expect(tale.line).toBeNull();
    expect(tale.told).toBe(2);
  });

  it('is read from a save as a whole count no bigger than the tale, and kept as it is told', () => {
    expect(taleToldFrom(undefined)).toBeUndefined();
    expect(taleToldFrom('3')).toBeUndefined();
    expect(taleToldFrom(0)).toBeUndefined();
    expect(taleToldFrom(-4)).toBeUndefined();
    expect(taleToldFrom(2.7)).toBe(2);
    expect(taleToldFrom(9_999)).toBe(ARENA_TALE.length);

    const storage = new MemoryStorage();
    storage.setItem(SAVE_KEY, JSON.stringify(newcomer));
    const saves = new SaveManager(storage);
    expect(saves.load()!.raidProgress.arenaTaleTold).toBeUndefined();
    expect(saves.tellArenaTale(3)).toBe(true);
    expect(new SaveManager(storage).load()!.raidProgress.arenaTaleTold).toBe(3);
    // Never fewer than before: a walk begun from an older count does not take a line back.
    expect(saves.tellArenaTale(2)).toBe(false);
    expect(new SaveManager(storage).load()!.raidProgress.arenaTaleTold).toBe(3);
  });
});
