import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Every action a workflow runs is named by the exact commit it runs, never by
 * a tag (the security review of 3 Dec 2026, F12). A tag such as `@v4` is moved
 * by whoever owns the action, so a step that holds the Pages deploy or the
 * project's service-role key would run whatever the tag points at next; a
 * commit cannot be moved. The release it is stays beside it as a comment, so a
 * person can still read which version it is and update it on purpose.
 */
const WORKFLOWS = new URL('../../.github/workflows/', import.meta.url);

const steps = readdirSync(WORKFLOWS)
  .filter((name) => /\.ya?ml$/.test(name))
  .flatMap((name) =>
    readFileSync(new URL(name, WORKFLOWS), 'utf8')
      .split('\n')
      .map((line, index) => ({ where: `${name}:${index + 1}`, line }))
      .filter(({ line }) => /^\s*(?:-\s+)?uses:/.test(line)),
  );

describe('the workflows', () => {
  it('run some actions', () => {
    expect(steps.length).toBeGreaterThan(0);
  });

  it('name every action by a whole commit, with its release beside it', () => {
    const loose = steps.filter(({ line }) => !/uses: [\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+\s*$/.test(line));
    expect(loose.map(({ where, line }) => `${where} ${line.trim()}`)).toEqual([]);
  });

  it('pin one action to one commit everywhere it is used', () => {
    const commits = new Map<string, Set<string>>();
    for (const { line } of steps) {
      const [, action, commit] = /uses: ([^@\s]+)@(\S+)/.exec(line) ?? [];
      commits.set(action, (commits.get(action) ?? new Set()).add(commit));
    }
    for (const [action, pinned] of commits) {
      expect([...pinned], action).toHaveLength(1);
    }
  });
});
