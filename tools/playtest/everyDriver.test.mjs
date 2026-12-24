import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { needsOf, shareScript, startOf, wantsSource } from './everyDriver.mjs';

const startOfUsage = (usage) => startOf(needsOf('walk', `//   node tools/playtest/walk.mjs ${usage}`));

describe('which drivers can be played again unattended', () => {
  it('starts one that wants a page and a folder, whatever else it may be given', () => {
    expect(startOfUsage('<test-mode build url> <out dir> [--port=N] [--save=<save.json>]')).toEqual({ where: 'page', named: false });
    expect(startOfUsage('<url> <out-dir>')).toEqual({ where: 'page', named: false });
    expect(startOfUsage('<dev server url>')).toEqual({ where: 'page', named: false });
    expect(startOfUsage('<pixels test-mode build url> <out dir> <name>')).toEqual({ where: 'page', named: true });
    expect(startOfUsage('<test-mode build dir> <out dir>')).toEqual({ where: 'build', named: false });
  });

  it('leaves out one that wants something only a person has', () => {
    for (const usage of ['<test-mode build url> <storage.json>', '<cdp port> <dev server url> <out dir>', '<url> <out.png>', '<test-mode build url> <report.json> <out dir>', '']) {
      expect(startOfUsage(usage), usage).toBeUndefined();
    }
    expect(wantsSource("await page.evaluate(`import('/src/game/maker/supabaseClient.ts')`)")).toBe(true);
    expect(wantsSource("import { deploy } from './deploy.mjs';")).toBe(false);
  });

  it('reads a real one off its own first lines', () => {
    const source = readFileSync(new URL('./stackedFinds.mjs', import.meta.url), 'utf8');
    expect(startOf(needsOf('stackedFinds', source))).toEqual({ where: 'page', named: false });
  });

  it('plays nothing where the live service can be reached', () => {
    const script = shareScript([{ driver: 'walk', where: 'page', named: false }]);
    expect(script.indexOf('nothing is played')).toBeGreaterThan(-1);
    expect(script.indexOf('nothing is played')).toBeLessThan(script.indexOf('node "tools/playtest/$driver.mjs"'));
    expect(script).toContain('\nwalk:page:\n');
  });
});
